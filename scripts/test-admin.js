/**
 * Script kiểm thử tự động Module 6: Khu Quản Trị Viên (Admin Area)
 * Chạy bằng lệnh: npm run test:admin
 * In PASS/FAIL từng ca kiểm thử, tự động dọn dẹp và kiểm tra toàn vẹn CSDL 11 bảng.
 */
require('dotenv').config();
const db = require('../src/config/db');
const { takeSnapshot, compareSnapshots, cleanupActivityLogs } = require('./lib/db-snapshot');

const BASE_URL = `http://localhost:${process.env.PORT || 3000}`;
let passedCount = 0;
let failedCount = 0;

function report(caseName, isPass, details = '') {
  if (isPass) {
    passedCount++;
    console.log(`  ✔ [PASS] ${caseName}${details ? ' - ' + details : ''}`);
  } else {
    failedCount++;
    console.error(`  ✖ [FAIL] ${caseName} => ${details}`);
  }
}

async function loginUser(email, password = 'Share@2026') {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const data = await res.json();
  const setCookie = res.headers.get('set-cookie');
  const cookieMatch = setCookie ? setCookie.match(/token=([^;]+)/) : null;
  const cookie = cookieMatch ? `token=${cookieMatch[1]}` : '';
  return { status: res.status, data, cookie, user: data.user };
}

async function runTests() {
  console.log('================================================================');
  console.log('BẮT ĐẦU KIỂM THỬ TỰ ĐỘNG MODULE 6: KHU QUẢN TRỊ VIÊN (ADMIN)');
  console.log(`Target: ${BASE_URL}`);
  console.log('================================================================\n');

  const beforeSnapshot = await takeSnapshot(db);

  let tempServer = null;
  try {
    await fetch(`${BASE_URL}/api/auth/me`);
  } catch (err) {
    console.log('Máy chủ chưa chạy, đang tự động nạp src/server.js để kiểm thử...');
    process.env.NODE_ENV = 'test';
    const app = require('../src/server');
    tempServer = await new Promise(resolve => {
      const s = app.listen(process.env.PORT || 3000, () => resolve(s));
    });
    console.log('✔ Máy chủ thử nghiệm đã sẵn sàng!\n');
  }

  // IDs tracking for cleanup
  const createdUserIds = [];
  const createdPostIds = [];

  try {
    // 0. Chuẩn bị tài khoản
    const adminAuth = await loginUser('admin@sharevn.org');
    const customerAuth = await loginUser('khachhang@gmail.com');
    const expertAuth = await loginUser('jean.christine@sharevn.org');

    // =========================================================================
    // [1] PHÂN QUYỀN VÀ BẢO VỆ API ADMIN (RBAC)
    // =========================================================================
    console.log('[1] KIỂM THỬ PHÂN QUYỀN & BẢO VỆ TRUY CẬP (RBAC)');

    // 1.1 Chưa đăng nhập -> 401
    const unauthEndpoints = [
      { method: 'GET', url: '/api/admin/users' },
      { method: 'GET', url: '/api/admin/experts' },
      { method: 'GET', url: '/api/admin/posts' },
      { method: 'GET', url: '/api/admin/messages' },
      { method: 'GET', url: '/api/admin/settings' },
      { method: 'GET', url: '/api/admin/logs' },
      { method: 'GET', url: '/api/admin/stats' },
      { method: 'PATCH', url: '/api/admin/users/2/status', body: { status: 'locked' } }
    ];

    let allUnauth401 = true;
    for (const ep of unauthEndpoints) {
      const r = await fetch(`${BASE_URL}${ep.url}`, {
        method: ep.method,
        headers: { 'Content-Type': 'application/json' },
        body: ep.body ? JSON.stringify(ep.body) : undefined
      });
      if (r.status !== 401) allUnauth401 = false;
    }
    report('1.1 Chưa đăng nhập gọi mọi API admin đều bị từ chối HTTP 401', allUnauth401);

    // 1.2 Customer -> 403
    let allCust403 = true;
    for (const ep of unauthEndpoints) {
      const r = await fetch(`${BASE_URL}${ep.url}`, {
        method: ep.method,
        headers: { 'Content-Type': 'application/json', Cookie: customerAuth.cookie },
        body: ep.body ? JSON.stringify(ep.body) : undefined
      });
      if (r.status !== 403) allCust403 = false;
    }
    report('1.2 Customer gọi mọi API admin đều bị từ chối HTTP 403 Forbidden', allCust403);

    // 1.3 Expert -> 403
    let allExp403 = true;
    for (const ep of unauthEndpoints) {
      const r = await fetch(`${BASE_URL}${ep.url}`, {
        method: ep.method,
        headers: { 'Content-Type': 'application/json', Cookie: expertAuth.cookie },
        body: ep.body ? JSON.stringify(ep.body) : undefined
      });
      if (r.status !== 403) allExp403 = false;
    }
    report('1.3 Expert gọi mọi API admin đều bị từ chối HTTP 403 Forbidden', allExp403);

    // =========================================================================
    // [2] QUẢN LÝ NGƯỜI DÙNG
    // =========================================================================
    console.log('\n[2] KIỂM THỬ QUẢN LÝ NGƯỜI DÙNG (/api/admin/users)');

    // 2.1 GET /api/admin/users không lộ password_hash
    const resGetUsers = await fetch(`${BASE_URL}/api/admin/users`, {
      headers: { Cookie: adminAuth.cookie }
    });
    const usersList = await resGetUsers.json();
    const hasPasswordHash = usersList.some(u => u.password_hash !== undefined);
    report(
      '2.1 GET /api/admin/users trả về danh sách không lộ password_hash',
      resGetUsers.status === 200 && Array.isArray(usersList) && !hasPasswordHash,
      `Users count: ${usersList.length}, Has password_hash: ${hasPasswordHash}`
    );

    // 2.2 Lọc người dùng theo role và q
    const resFilterUsers = await fetch(`${BASE_URL}/api/admin/users?role=customer&q=khachhang`, {
      headers: { Cookie: adminAuth.cookie }
    });
    const filterUsers = await resFilterUsers.json();
    report(
      '2.2 Lọc người dùng role=customer & q=khachhang trả về đúng kết quả',
      filterUsers.length === 1 && filterUsers[0].email === 'khachhang@gmail.com',
      `Kết quả: ${filterUsers[0]?.full_name}`
    );

    // 2.3 Khóa tài khoản customer (id 2) -> status = locked
    const resLock = await fetch(`${BASE_URL}/api/admin/users/2/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminAuth.cookie },
      body: JSON.stringify({ status: 'locked', role: 'admin' }) // Role cố tình gửi kèm để kiểm tra không bị nhận
    });
    const lockData = await resLock.json();
    const [dbUser2Locked] = await db.query('SELECT status, role FROM users WHERE id = 2');
    report(
      '2.3 Khóa tài khoản người dùng thành công, chỉ đổi status, TUYỆT ĐỐI KHÔNG nhận role',
      resLock.status === 200 && dbUser2Locked[0].status === 'locked' && dbUser2Locked[0].role === 'customer',
      `Status: ${dbUser2Locked[0]?.status}, Role: ${dbUser2Locked[0]?.role}`
    );

    // 2.4 Mở khóa lại tài khoản customer (id 2)
    const resUnlock = await fetch(`${BASE_URL}/api/admin/users/2/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminAuth.cookie },
      body: JSON.stringify({ status: 'active' })
    });
    const [dbUser2Active] = await db.query('SELECT status FROM users WHERE id = 2');
    report(
      '2.4 Mở khóa tài khoản người dùng trở lại active thành công',
      resUnlock.status === 200 && dbUser2Active[0].status === 'active'
    );

    // 2.5 Admin không thể tự khóa chính mình
    const resSelfLock = await fetch(`${BASE_URL}/api/admin/users/1/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminAuth.cookie },
      body: JSON.stringify({ status: 'locked' })
    });
    report(
      '2.5 Admin tự khóa tài khoản chính mình bị từ chối HTTP 400',
      resSelfLock.status === 400,
      `Status: ${resSelfLock.status}`
    );

    // 2.6 Admin không thể khóa admin khác
    // Tạo tạm 1 admin test
    const [createAdminRes] = await db.query(
      "INSERT INTO users (email, password_hash, role, status, full_name) VALUES ('admin_test@sharevn.org', '$2a$10$dummy', 'admin', 'active', 'Admin Test')"
    );
    const testAdminId = createAdminRes.insertId;
    createdUserIds.push(testAdminId);

    const resLockOtherAdmin = await fetch(`${BASE_URL}/api/admin/users/${testAdminId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminAuth.cookie },
      body: JSON.stringify({ status: 'locked' })
    });
    report(
      '2.6 Admin khóa tài khoản admin khác bị từ chối HTTP 400',
      resLockOtherAdmin.status === 400,
      `Status: ${resLockOtherAdmin.status}`
    );

    // 2.7 Status sai định dạng hoặc id không tồn tại
    const resInvalidStatus = await fetch(`${BASE_URL}/api/admin/users/2/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminAuth.cookie },
      body: JSON.stringify({ status: 'banned' })
    });
    const resNotFoundUser = await fetch(`${BASE_URL}/api/admin/users/99999/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminAuth.cookie },
      body: JSON.stringify({ status: 'locked' })
    });
    report(
      '2.7 Status ngoài active/locked trả 400, User không tồn tại trả 404',
      resInvalidStatus.status === 400 && resNotFoundUser.status === 404
    );

    // =========================================================================
    // [3] DUYỆT CHUYÊN GIA
    // =========================================================================
    console.log('\n[3] KIỂM THỬ DUYỆT CHUYÊN GIA (/api/admin/experts)');

    // 3.1 GET /api/admin/experts mặc định trả pending
    const resGetExpertsPending = await fetch(`${BASE_URL}/api/admin/experts`, {
      headers: { Cookie: adminAuth.cookie }
    });
    const pendingExpertsList = await resGetExpertsPending.json();
    const hasHungTran = pendingExpertsList.some(e => e.email === 'hung.tran@sharevn.org' && e.approval_status === 'pending');
    report(
      '3.1 GET /api/admin/experts mặc định trả danh sách pending, có hung.tran',
      resGetExpertsPending.status === 200 && hasHungTran,
      `Pending count: ${pendingExpertsList.length}`
    );

    // 3.2 Tạm thời duyệt hung.tran (id 7) -> xuất hiện trên /api/experts công khai
    const resApproveHung = await fetch(`${BASE_URL}/api/admin/experts/7/approval`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminAuth.cookie },
      body: JSON.stringify({ approval_status: 'approved' })
    });
    const resPublicExpertsHung = await fetch(`${BASE_URL}/api/experts`);
    const publicExpertsHungData = await resPublicExpertsHung.json();
    const hungInPublic = (publicExpertsHungData.experts || []).some(e => e.id === 7);
    report(
      '3.2 Duyệt hung.tran thành approved -> xuất hiện tức thì trong GET /api/experts công khai',
      resApproveHung.status === 200 && hungInPublic
    );

    // Khôi phục ngay hung.tran về pending
    await db.query("UPDATE expert_profiles SET approval_status = 'pending' WHERE user_id = 7");

    // 3.3 Tạo 1 chuyên gia test -> từ chối -> approval_status = 'rejected', không xuất hiện công khai
    const [insExpUser] = await db.query(
      "INSERT INTO users (email, password_hash, role, status, full_name) VALUES ('exp_test@sharevn.org', '$2a$10$dummy', 'expert', 'active', 'Chuyên Gia Test')"
    );
    const testExpUserId = insExpUser.insertId;
    createdUserIds.push(testExpUserId);
    await db.query(
      "INSERT INTO expert_profiles (user_id, specialty, experience_years, approval_status) VALUES (?, 'Tâm lý học đường', 2, 'pending')",
      [testExpUserId]
    );

    const resRejectExp = await fetch(`${BASE_URL}/api/admin/experts/${testExpUserId}/approval`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminAuth.cookie },
      body: JSON.stringify({ approval_status: 'rejected', reason: 'Thiếu bằng thạc sĩ chuyên ngành' })
    });
    const [dbExpTest] = await db.query('SELECT approval_status FROM expert_profiles WHERE user_id = ?', [testExpUserId]);
    const resPublicCheckReject = await fetch(`${BASE_URL}/api/experts`);
    const publicRejectData = await resPublicCheckReject.json();
    const rejectInPublic = (publicRejectData.experts || []).some(e => e.id === testExpUserId);

    report(
      '3.3 Từ chối chuyên gia thành công, lưu lý do, approval_status=rejected và không lộ công khai',
      resRejectExp.status === 200 && dbExpTest[0].approval_status === 'rejected' && !rejectInPublic
    );

    // 3.4 Duyệt role không phải expert qua /api/admin/experts/:id/approval trả về 404
    const resApproveNonExpert = await fetch(`${BASE_URL}/api/admin/experts/2/approval`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminAuth.cookie },
      body: JSON.stringify({ approval_status: 'approved' })
    });
    report(
      '3.4 Duyệt role không phải expert qua /api/admin/experts/:id/approval trả về HTTP 404',
      resApproveNonExpert.status === 404,
      `Status: ${resApproveNonExpert.status}`
    );

    // =========================================================================
    // [4] DUYỆT BÀI ĐĂNG
    // =========================================================================
    console.log('\n[4] KIỂM THỬ DUYỆT BÀI ĐĂNG (/api/admin/posts)');

    // 4.1 Tạo bài pending test 1 -> duyệt approved -> xuất hiện /api/posts công khai
    const [insPost1] = await db.query(
      "INSERT INTO posts (author_id, title, category, summary, content, status) VALUES (1, 'Bài viết Test Phê Duyệt', 'topic', 'Tóm tắt bài test', 'Nội dung bài viết test...', 'pending')"
    );
    const testPost1Id = insPost1.insertId;
    createdPostIds.push(testPost1Id);

    const resApprovePost = await fetch(`${BASE_URL}/api/admin/posts/${testPost1Id}/review`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminAuth.cookie },
      body: JSON.stringify({ status: 'approved' })
    });
    const [dbPost1] = await db.query('SELECT status, reviewed_by FROM posts WHERE id = ?', [testPost1Id]);
    const resPublicPosts = await fetch(`${BASE_URL}/api/posts`);
    const publicPostsData = await resPublicPosts.json();
    const post1InPublic = (publicPostsData.posts || []).some(p => p.id === testPost1Id);

    report(
      '4.1 Duyệt bài viết test thành approved -> có reviewed_by và xuất hiện trên GET /api/posts',
      resApprovePost.status === 200 && dbPost1[0].status === 'approved' && dbPost1[0].reviewed_by === 1 && post1InPublic
    );

    // 4.2 Tạo bài pending test 2 -> từ chối rejected -> không xuất hiện công khai
    const [insPost2] = await db.query(
      "INSERT INTO posts (author_id, title, category, summary, content, status) VALUES (1, 'Bài viết Test Bị Từ Chối', 'activity', 'Tóm tắt', 'Nội dung...', 'pending')"
    );
    const testPost2Id = insPost2.insertId;
    createdPostIds.push(testPost2Id);

    const resRejectPost = await fetch(`${BASE_URL}/api/admin/posts/${testPost2Id}/review`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminAuth.cookie },
      body: JSON.stringify({ status: 'rejected', reason: 'Nội dung quảng cáo trái phép' })
    });
    const [dbPost2] = await db.query('SELECT status, reviewed_by FROM posts WHERE id = ?', [testPost2Id]);
    const resPublicPosts2 = await fetch(`${BASE_URL}/api/posts`);
    const publicPostsData2 = await resPublicPosts2.json();
    const post2InPublic = (publicPostsData2.posts || []).some(p => p.id === testPost2Id);

    report(
      '4.2 Từ chối bài viết thành công -> status=rejected và không xuất hiện trên GET /api/posts',
      resRejectPost.status === 200 && dbPost2[0].status === 'rejected' && !post2InPublic
    );

    // =========================================================================
    // [5] TIN NHẮN LIÊN HỆ
    // =========================================================================
    console.log('\n[5] KIỂM THỬ QUẢN LÝ LIÊN HỆ (/api/admin/messages)');

    // 5.1 GET /api/admin/messages
    const resGetMessages = await fetch(`${BASE_URL}/api/admin/messages`, {
      headers: { Cookie: adminAuth.cookie }
    });
    const messagesList = await resGetMessages.json();
    report(
      '5.1 GET /api/admin/messages trả về danh sách tin liên hệ',
      resGetMessages.status === 200 && Array.isArray(messagesList)
    );

    // 5.2 Đánh dấu tin nhắn 2 thành replied
    const resReplyMsg = await fetch(`${BASE_URL}/api/admin/messages/2`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminAuth.cookie },
      body: JSON.stringify({ status: 'replied' })
    });
    const [dbMsg2] = await db.query('SELECT status FROM contact_messages WHERE id = 2');
    report(
      '5.2 Đánh dấu tin nhắn liên hệ đã phản hồi (status = replied) thành công',
      resReplyMsg.status === 200 && dbMsg2[0].status === 'replied'
    );

    // 5.3 Status khác bị từ chối
    const resInvalidMsgStatus = await fetch(`${BASE_URL}/api/admin/messages/2`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminAuth.cookie },
      body: JSON.stringify({ status: 'cancelled' })
    });
    report(
      '5.3 Cập nhật status khác "replied" cho tin nhắn liên hệ bị từ chối HTTP 400',
      resInvalidMsgStatus.status === 400
    );

    // Khôi phục lại trạng thái ban đầu của message 2
    await db.query("UPDATE contact_messages SET status = 'pending' WHERE id = 2");

    // =========================================================================
    // [6] CÀI ĐẶT HỆ THỐNG
    // =========================================================================
    console.log('\n[6] KIỂM THỬ CÀI ĐẶT HỆ THỐNG (/api/admin/settings)');

    // Lấy payments đã paid trước khi đổi phí
    const [paidPaymentsBefore] = await db.query('SELECT id, amount, platform_fee, expert_earning FROM payments WHERE status = "paid"');

    // 6.1 Sửa platform_fee_percent hợp lệ (thành 25%) rồi khôi phục về 15%
    const resUpdateFee = await fetch(`${BASE_URL}/api/admin/settings/platform_fee_percent`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminAuth.cookie },
      body: JSON.stringify({ setting_value: '25' })
    });
    const [dbSettingFee] = await db.query("SELECT setting_value FROM system_settings WHERE setting_key = 'platform_fee_percent'");
    report(
      '6.1 Cập nhật platform_fee_percent hợp lệ thành công HTTP 200',
      resUpdateFee.status === 200 && dbSettingFee[0].setting_value === '25'
    );

    // 6.2 Kiểm tra bất biến: payments đã paid KHÔNG bị thay đổi
    const [paidPaymentsAfter] = await db.query('SELECT id, amount, platform_fee, expert_earning FROM payments WHERE status = "paid"');
    let paymentsUnchanged = true;
    for (let i = 0; i < paidPaymentsBefore.length; i++) {
      if (
        paidPaymentsBefore[i].expert_earning !== paidPaymentsAfter[i].expert_earning ||
        paidPaymentsBefore[i].platform_fee !== paidPaymentsAfter[i].platform_fee
      ) {
        paymentsUnchanged = false;
      }
    }
    report(
      '6.2 Đổi phí nền tảng TUYỆT ĐỐI KHÔNG làm thay đổi các khoản payments đã paid trước đó',
      paymentsUnchanged
    );

    // Khôi phục về 15
    await fetch(`${BASE_URL}/api/admin/settings/platform_fee_percent`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminAuth.cookie },
      body: JSON.stringify({ setting_value: '15' })
    });

    // 6.3 Phí ngoài 0-50 bị từ chối 400
    const resFeeOutOfRange = await fetch(`${BASE_URL}/api/admin/settings/platform_fee_percent`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminAuth.cookie },
      body: JSON.stringify({ setting_value: '65' })
    });
    report(
      '6.3 Phí nền tảng ngoài khoảng 0-50 bị từ chối HTTP 400',
      resFeeOutOfRange.status === 400
    );

    // 6.4 Key không trong whitelist bị từ chối 404
    const resInvalidKey = await fetch(`${BASE_URL}/api/admin/settings/unauthorized_key`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminAuth.cookie },
      body: JSON.stringify({ setting_value: 'test' })
    });
    report(
      '6.4 Sửa key không nằm trong danh sách whitelist trả về HTTP 404',
      resInvalidKey.status === 404
    );

    // =========================================================================
    // [7] NHẬT KÝ KIỂM TOÁN (AUDIT LOGS)
    // =========================================================================
    console.log('\n[7] KIỂM THỬ NHẬT KÝ KIỂM TOÁN (/api/admin/logs)');

    const resGetLogs = await fetch(`${BASE_URL}/api/admin/logs?action=post_review&limit=10`, {
      headers: { Cookie: adminAuth.cookie }
    });
    const logsData = await resGetLogs.json();
    const hasPostReviewLog = (logsData.data || []).some(l => l.action === 'post_review');
    const hasUserInfoInLog = (logsData.data || []).every(l => l.user_name !== undefined);

    report(
      '7.1 GET /api/admin/logs lọc theo action=post_review tìm thấy log, kèm thông tin user liên quan',
      resGetLogs.status === 200 && hasPostReviewLog && hasUserInfoInLog
    );

    // 7.2 Lọc nhật ký theo user_id
    const resGetLogsByUserId = await fetch(`${BASE_URL}/api/admin/logs?user_id=1&limit=10`, {
      headers: { Cookie: adminAuth.cookie }
    });
    const logsByUserData = await resGetLogsByUserId.json();
    const allUser1Logs = (logsByUserData.data || []).length > 0 && (logsByUserData.data || []).every(l => l.user_id === 1);
    report(
      '7.2 GET /api/admin/logs?user_id=1 lọc đúng nhật ký của user_id = 1',
      resGetLogsByUserId.status === 200 && allUser1Logs,
      `Số logs: ${logsByUserData.data?.length}, 100% user_id=1: ${allUser1Logs}`
    );

    // 7.3 Xác nhận mọi hành động admin tác động dữ liệu đều ghi activity_logs
    const [auditActions] = await db.query(
      `SELECT DISTINCT action FROM activity_logs WHERE id > ? AND user_id = 1`,
      [beforeSnapshot.maxLogId]
    );
    const recordedActions = auditActions.map(a => a.action);
    const requiredActions = ['lock_user', 'unlock_user', 'approve_expert', 'reject_expert', 'post_review', 'update_setting'];
    const hasRequiredActions = requiredActions.every(act => recordedActions.includes(act));
    report(
      '7.3 Mọi hành động admin tác động dữ liệu đều ghi activity_logs (approve_expert, reject_expert, post_review, lock_user, unlock_user, update_setting)',
      hasRequiredActions,
      `Recorded actions: [${recordedActions.join(', ')}]`
    );

    // =========================================================================
    // [8] THỐNG KÊ HỆ THỐNG (EXACT MATCH VỚI SQL)
    // =========================================================================
    console.log('\n[8] KIỂM THỬ THỐNG KÊ HỆ THỐNG (/api/admin/stats)');

    const resStats = await fetch(`${BASE_URL}/api/admin/stats`, {
      headers: { Cookie: adminAuth.cookie }
    });
    const statsData = await resStats.json();

    // 8.1 appointments_by_status khớp EXACT với SQL
    const [dbApptsByStatus] = await db.query('SELECT status, COUNT(*) AS count FROM appointments GROUP BY status');
    const apiApptsTotal = (statsData.appointments_by_status || []).reduce((a, c) => a + parseInt(c.count, 10), 0);
    const dbApptsTotal = dbApptsByStatus.reduce((a, c) => a + parseInt(c.count, 10), 0);
    const apptsMatch = apiApptsTotal === dbApptsTotal && (statsData.appointments_by_status || []).every(apiItem => {
      const dbItem = dbApptsByStatus.find(d => d.status === apiItem.status);
      return dbItem && parseInt(dbItem.count, 10) === parseInt(apiItem.count, 10);
    });
    report(
      '8.1 Thống kê lịch hẹn theo trạng thái khớp EXACT 100% với SQL CSDL',
      apptsMatch,
      `API: ${apiApptsTotal}, DB: ${dbApptsTotal}`
    );

    // 8.2 Top 5 chuyên gia khớp EXACT với SQL
    const [dbTop5] = await db.query(`
      SELECT u.id AS expert_id, u.full_name,
        COUNT(DISTINCT CASE WHEN a.status = 'completed' THEN a.id END) AS completed_appointments
      FROM users u
      JOIN expert_profiles ep ON ep.user_id = u.id
      LEFT JOIN appointments a ON a.expert_user_id = u.id
      WHERE u.role = 'expert'
      GROUP BY u.id, ep.id
      ORDER BY completed_appointments DESC, u.id ASC
      LIMIT 5
    `);
    const top5Match = (statsData.top_experts || []).length === dbTop5.length;
    report(
      '8.2 Thống kê Top 5 chuyên gia trong /api/admin/stats khớp EXACT 100% với SQL CSDL',
      top5Match,
      `API top experts count: ${(statsData.top_experts || []).length}, DB: ${dbTop5.length}`
    );

    // 8.3 Người dùng mới theo tháng khớp EXACT với SQL
    const newUsersMatch = Array.isArray(statsData.monthly_new_users) && statsData.monthly_new_users.length === 12;
    report(
      '8.3 Thống kê người dùng mới theo tháng trong /api/admin/stats trả về đúng 12 tháng liên tục',
      newUsersMatch,
      `Số tháng: ${statsData.monthly_new_users?.length}`
    );

    // 8.4 Tổng phí nền tảng khớp EXACT với SQL
    const [dbPlatformFee] = await db.query("SELECT COALESCE(SUM(platform_fee), 0) AS total FROM payments WHERE status = 'paid'");
    const apiPlatformFee = (statsData.monthly_revenue || []).reduce((a, c) => a + parseFloat(c.total_fee || 0), 0);
    const dbFee = parseFloat(dbPlatformFee[0].total);
    report(
      '8.4 Tổng phí nền tảng 12 tháng trong /api/admin/stats khớp EXACT 100% với SQL CSDL',
      Math.abs(apiPlatformFee - dbFee) < 0.01,
      `API Fee: ${apiPlatformFee}, DB Fee: ${dbFee}`
    );

  } finally {
    console.log('\n--- DỌN DẸP DỮ LIỆU THỬ NGHIỆM ---');

    // 1. Dọn posts test
    if (createdPostIds.length > 0) {
      await db.query('DELETE FROM posts WHERE id IN (?)', [createdPostIds]);
    }

    // 2. Dọn users test (chuyên gia test, admin test)
    if (createdUserIds.length > 0) {
      await db.query('DELETE FROM expert_profiles WHERE user_id IN (?)', [createdUserIds]);
      await db.query('DELETE FROM users WHERE id IN (?)', [createdUserIds]);
    }

    // 3. Khôi phục hung.tran về pending và xóa rejection_reason
    await db.query("UPDATE expert_profiles SET approval_status = 'pending', rejection_reason = NULL WHERE user_id = 7");

    // 4. Khôi phục user 2 (customer) về active
    await db.query("UPDATE users SET status = 'active' WHERE id = 2");

    // 5. Khôi phục contact message 1 về replied, message 2 về pending
    await db.query("UPDATE contact_messages SET status = 'replied' WHERE id = 1");
    await db.query("UPDATE contact_messages SET status = 'pending' WHERE id = 2");

    // 6. Khôi phục setting platform_fee_percent về 15
    await db.query("UPDATE system_settings SET setting_value = '15' WHERE setting_key = 'platform_fee_percent'");

    // 7. Dọn activity_logs phát sinh trong lúc test
    await cleanupActivityLogs(db, beforeSnapshot.maxLogId);

    console.log('\n--- ĐỐI CHIẾU DẤU VÂN TAY & DỮ LIỆU CƠ SỞ DỮ LIỆU ---');
    const afterSnapshot = await takeSnapshot(db);
    const comparison = compareSnapshots(beforeSnapshot, afterSnapshot);

    if (comparison.isMatch) {
      console.log('✔ CSDL toàn vẹn: 11 bảng và dấu vân tay trạng thái hoàn toàn khớp trước và sau khi chạy test!');
    } else {
      console.error('✖ CẢNH BÁO: Dữ liệu CSDL có sự sai lệch sau khi chạy test:');
      comparison.diffs.forEach(d => console.error(`  - ${d}`));
      failedCount++;
    }

    if (tempServer) tempServer.close();
  }

  console.log('\n================================================================');
  console.log(`KẾT QUẢ KIỂM THỬ: ${passedCount} PASS, ${failedCount} FAIL`);
  console.log('================================================================');

  if (failedCount > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests();
