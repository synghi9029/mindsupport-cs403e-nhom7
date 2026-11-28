/**
 * Script kiểm thử tự động Module 3A: Public APIs (Experts & Posts)
 * Chạy bằng lệnh: npm run test:public
 * In PASS/FAIL từng ca kiểm thử, không để lại dữ liệu trong CSDL.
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

async function runTests() {
  console.log('================================================================');
  console.log('BẮT ĐẦU KIỂM THỬ TỰ ĐỘNG MODULE 3A: PUBLIC APIS (EXPERTS & POSTS)');
  console.log(`Target: ${BASE_URL}`);
  console.log('================================================================\n');

  const beforeSnapshot = await takeSnapshot(db);

  let tempServer = null;
  try {
    await fetch(`${BASE_URL}/api/experts`);
  } catch (err) {
    console.log('Máy chủ chưa chạy, đang tự động nạp src/server.js để kiểm thử...');
    process.env.NODE_ENV = 'test';
    const app = require('../src/server');
    tempServer = await new Promise(resolve => {
      const s = app.listen(process.env.PORT || 3000, () => resolve(s));
    });
    console.log('✔ Máy chủ thử nghiệm đã sẵn sàng!\n');
  }

  try {
    // -------------------------------------------------------------------------
    // 1. KIỂM THỬ GET /api/experts
    // -------------------------------------------------------------------------
    console.log('[1] KIỂM THỬ API CHUYÊN GIA (GET /api/experts)');

    const resExp = await fetch(`${BASE_URL}/api/experts`);
    const dataExp = await resExp.json();
    const experts = dataExp.experts || [];

    // 1.1 Kiểm tra số lượng chuyên gia approved
    // Trong seed có 6 approved (id: 3, 4, 5, 6, 9, 10), id 7 là pending, id 8 là rejected
    const hasPendingExpert = experts.some(e => e.id === 7 || (e.full_name && e.full_name.includes('Trần Quang Hùng')));
    report(
      '1.1 GET /api/experts trả đúng chuyên gia approved, KHÔNG chứa chuyên gia pending',
      resExp.status === 200 && experts.length === 6 && !hasPendingExpert,
      `Status: ${resExp.status}, Số lượng: ${experts.length}, Có pending: ${hasPendingExpert}`
    );

    // 1.2 Truy cập trực tiếp chuyên gia pending bằng ID phải trả 404
    const resPendingExp = await fetch(`${BASE_URL}/api/experts/7`);
    report(
      '1.2 GET /api/experts/7 (chuyên gia pending) trả về HTTP 404',
      resPendingExp.status === 404,
      `Status: ${resPendingExp.status}`
    );

    // 1.3 Response không chứa email, phone, password_hash
    const exposesSensitiveData = experts.some(e => 
      e.email !== undefined || e.phone !== undefined || e.password_hash !== undefined
    );
    report(
      '1.3 Response chuyên gia TUYỆT ĐỐI KHÔNG chứa email, phone, password_hash',
      !exposesSensitiveData,
      `Lộ dữ liệu nhạy cảm: ${exposesSensitiveData}`
    );

    // 1.4 Tìm kiếm theo tên hoặc chuyên môn tiếng Việt
    const resSearch1 = await fetch(`${BASE_URL}/api/experts?q=${encodeURIComponent('tâm lý')}`);
    const dataSearch1 = await resSearch1.json();
    const hasTamLy = (dataSearch1.experts || []).length > 0;
    report(
      '1.4 Tìm kiếm q="tâm lý" trả về kết quả chính xác',
      resSearch1.status === 200 && hasTamLy,
      `Số kết quả: ${(dataSearch1.experts || []).length}`
    );

    const resSearch2 = await fetch(`${BASE_URL}/api/experts?q=${encodeURIComponent('Hương')}`);
    const dataSearch2 = await resSearch2.json();
    const hasHuong = (dataSearch2.experts || []).some(e => e.full_name.includes('Hương'));
    report(
      '1.5 Tìm kiếm q="Hương" tìm thấy đúng Th.S Đoàn Thị Hương',
      resSearch2.status === 200 && hasHuong,
      `Tìm thấy: ${hasHuong}`
    );

    // 1.6 Chặn limit tối đa 50 khi client truyền limit=1000
    const resLimit = await fetch(`${BASE_URL}/api/experts?limit=1000`);
    const dataLimit = await resLimit.json();
    report(
      '1.6 Tham số limit=1000 bị chặn an toàn xuống 50',
      dataLimit.limit === 50,
      `Limit nhận được: ${dataLimit.limit}`
    );

    // 1.7 ID không hợp lệ (/api/experts/abc) trả 400
    const resInvalidId = await fetch(`${BASE_URL}/api/experts/abc`);
    report(
      '1.7 GET /api/experts/abc trả về HTTP 400 Bad Request',
      resInvalidId.status === 400,
      `Status: ${resInvalidId.status}`
    );

    // 1.8 Slots của chuyên gia chỉ chứa available và start_at ở tương lai
    const resSlots = await fetch(`${BASE_URL}/api/experts/3/slots`);
    const dataSlots = await resSlots.json();
    const slots = dataSlots.slots || [];
    const now = new Date();
    const validSlots = slots.every(s => s.status === 'available' && new Date(s.start_at) > now);
    report(
      '1.8 GET /api/experts/3/slots chỉ chứa slot available ở thời điểm tương lai',
      resSlots.status === 200 && slots.length > 0 && validSlots,
      `Số slots tương lai: ${slots.length}, Hợp lệ: ${validSlots}`
    );

    // -------------------------------------------------------------------------
    // 2. KIỂM THỬ GET /api/posts
    // -------------------------------------------------------------------------
    console.log('\n[2] KIỂM THỬ API BÀI VIẾT (GET /api/posts)');

    const resPosts = await fetch(`${BASE_URL}/api/posts`);
    const dataPosts = await resPosts.json();
    const posts = dataPosts.posts || [];

    // 2.1 Không chứa bài pending (id: 8)
    const hasPendingPost = posts.some(p => p.id === 8 || (p.title && p.title.includes('trầm cảm sau sinh')));
    report(
      '2.1 GET /api/posts trả đúng bài approved, KHÔNG chứa bài pending',
      resPosts.status === 200 && posts.length === 7 && !hasPendingPost,
      `Status: ${resPosts.status}, Tổng bài approved: ${posts.length}, Có pending: ${hasPendingPost}`
    );

    // 2.2 GET /api/posts/8 (bài pending) trả 404
    const resPendingPost = await fetch(`${BASE_URL}/api/posts/8`);
    report(
      '2.2 GET /api/posts/8 (bài pending) trả về HTTP 404',
      resPendingPost.status === 404,
      `Status: ${resPendingPost.status}`
    );

    // 2.3 Lọc theo category=topic chỉ trả về bài chuyên đề
    const resTopic = await fetch(`${BASE_URL}/api/posts?category=topic`);
    const dataTopic = await resTopic.json();
    const topicPosts = dataTopic.posts || [];
    const allTopics = topicPosts.length > 0 && topicPosts.every(p => p.category === 'topic');
    report(
      '2.3 GET /api/posts?category=topic chỉ trả về bài viết chuyên đề',
      resTopic.status === 200 && allTopics,
      `Số bài: ${topicPosts.length}, 100% là topic: ${allTopics}`
    );

    // 2.4 /api/posts?q= lọc đúng bài theo tiêu đề hoặc tóm tắt
    const resSearchQ = await fetch(`${BASE_URL}/api/posts?q=${encodeURIComponent('hôn nhân')}`);
    const dataSearchQ = await resSearchQ.json();
    const qPosts = dataSearchQ.posts || [];
    const qMatches = qPosts.length > 0 && qPosts.every(p => 
      (p.title && p.title.toLowerCase().includes('hôn nhân')) || 
      (p.summary && p.summary.toLowerCase().includes('hôn nhân'))
    );
    report(
      '2.4 GET /api/posts?q= lọc đúng bài viết có tiêu đề hoặc tóm tắt khớp từ khóa',
      resSearchQ.status === 200 && qMatches,
      `Khớp từ khóa: ${qMatches}, Số kết quả: ${qPosts.length}`
    );

    // 2.5 Phân trang limit / offset hoạt động chính xác
    const resPage1 = await fetch(`${BASE_URL}/api/posts?limit=3&offset=0`);
    const dataPage1 = await resPage1.json();
    const resPage2 = await fetch(`${BASE_URL}/api/posts?limit=3&offset=3`);
    const dataPage2 = await resPage2.json();
    const page1Ids = (dataPage1.posts || []).map(p => p.id);
    const page2Ids = (dataPage2.posts || []).map(p => p.id);
    const hasOverlap = page1Ids.some(id => page2Ids.includes(id));
    report(
      '2.5 GET /api/posts phân trang limit / offset hoạt động chính xác không trùng lặp',
      resPage1.status === 200 && resPage2.status === 200 && page1Ids.length === 3 && page2Ids.length === 3 && !hasOverlap,
      `Page 1 IDs: [${page1Ids}], Page 2 IDs: [${page2Ids}], Trùng lặp: ${hasOverlap}`
    );

    // 2.6 Response bài viết TUYỆT ĐỐI KHÔNG chứa email/phone của tác giả
    const exposesAuthorContact = (dataPosts.posts || []).some(p => 
      p.email !== undefined || p.phone !== undefined || p.author_email !== undefined || p.author_phone !== undefined
    );
    report(
      '2.6 Response danh sách bài viết TUYỆT ĐỐI KHÔNG chứa email hoặc số điện thoại của tác giả',
      !exposesAuthorContact,
      `Lộ thông tin liên hệ tác giả: ${exposesAuthorContact}`
    );

    // -------------------------------------------------------------------------
    // 3. KIỂM THỬ BẢO MẬT: /api/auth/me KHÔNG CHỨA password_hash
    // -------------------------------------------------------------------------
    console.log('\n[3] KIỂM THỬ BẢO MẬT TÀI KHOẢN (/api/auth/me)');

    // Đăng nhập tài khoản admin seed
    const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@sharevn.org',
        password: 'Share@2026'
      })
    });

    const setCookie = loginRes.headers.get('set-cookie') || '';
    const tokenMatch = setCookie.match(/token=([^;]+)/);
    const token = tokenMatch ? tokenMatch[1] : '';

    const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { 'Cookie': `token=${token}` }
    });
    const meData = await meRes.json();
    const hasPasswordHash = meData.user && meData.user.password_hash !== undefined;

    report(
      '3.1 Sau khi đăng nhập, GET /api/auth/me TUYỆT ĐỐI KHÔNG chứa password_hash',
      meRes.status === 200 && !hasPasswordHash,
      `Status: ${meRes.status}, Chứa password_hash: ${hasPasswordHash}`
    );

    // Đăng xuất dọn dẹp
    await fetch(`${BASE_URL}/api/auth/logout`, {
      method: 'POST',
      headers: { 'Cookie': `token=${token}` }
    });

  } finally {
    await cleanupActivityLogs(db, beforeSnapshot.maxLogId);

    // Kiểm tra tính toàn vẹn CSDL bằng snapshot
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

    if (tempServer) {
      tempServer.close();
    }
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
