/**
 * Script kiểm thử tự động toàn diện Module 2: Xác thực & Phân quyền (Auth & RBAC)
 * Chạy bằng lệnh: npm run test:auth
 * Sử dụng native fetch của Node.js, tự quản lý cookie, tự động dọn dẹp sau khi kiểm thử.
 */
require('dotenv').config();
const db = require('../src/config/db');
const { takeSnapshot, compareSnapshots, cleanupActivityLogs } = require('./lib/db-snapshot');

const BASE_URL = `http://localhost:${process.env.PORT || 3000}`;
const TEST_CUSTOMER_EMAIL = 'test_customer_autotest@sharevn.org';
const TEST_EXPERT_EMAIL = 'test_expert_autotest@sharevn.org';
const TEST_PASSWORD = 'TestPassword@2026';

let passedCount = 0;
let failedCount = 0;

/**
 * In kết quả từng ca kiểm thử
 */
function report(caseName, isPass, details = '') {
  if (isPass) {
    passedCount++;
    console.log(`  ✔ [PASS] ${caseName}${details ? ' - ' + details : ''}`);
  } else {
    failedCount++;
    console.error(`  ✖ [FAIL] ${caseName} => ${details}`);
  }
}

/**
 * Quản lý cookie jar thủ công cho native fetch
 */
class CookieJar {
  constructor() {
    this.cookies = new Map();
  }

  getCookieHeader() {
    const pairs = [];
    for (const [k, v] of this.cookies.entries()) {
      pairs.push(`${k}=${v}`);
    }
    return pairs.join('; ');
  }

  saveFromHeaders(headers) {
    let setCookieHeaders = [];
    if (typeof headers.getSetCookie === 'function') {
      setCookieHeaders = headers.getSetCookie();
    } else {
      const single = headers.get('set-cookie');
      if (single) setCookieHeaders = [single];
    }

    for (const header of setCookieHeaders) {
      const parts = header.split(';')[0].trim();
      const eqIdx = parts.indexOf('=');
      if (eqIdx !== -1) {
        const key = parts.slice(0, eqIdx).trim();
        const val = parts.slice(eqIdx + 1).trim();
        // Nếu cookie bị clear (Max-Age=0 hoặc rỗng)
        if (header.includes('Max-Age=0') || val === '') {
          this.cookies.delete(key);
        } else {
          this.cookies.set(key, val);
        }
      }
    }
  }

  has(key) {
    return this.cookies.has(key);
  }

  clear() {
    this.cookies.clear();
  }
}

/**
 * Gửi HTTP Request và xử lý Cookie
 */
async function sendRequest(path, options = {}, jar = null) {
  const url = `${BASE_URL}${path}`;
  const reqHeaders = { ...(options.headers || {}) };

  if (jar) {
    const cookieHeader = jar.getCookieHeader();
    if (cookieHeader) {
      reqHeaders['Cookie'] = cookieHeader;
    }
  }

  if (options.body && typeof options.body === 'object') {
    reqHeaders['Content-Type'] = 'application/json';
    options.body = JSON.stringify(options.body);
  }

  const response = await fetch(url, { ...options, headers: reqHeaders });

  if (jar) {
    jar.saveFromHeaders(response.headers);
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  } else {
    data = await response.text();
  }

  return {
    status: response.status,
    headers: response.headers,
    data
  };
}

/**
 * Dọn dẹp dữ liệu thử nghiệm trong CSDL để đảm bảo bảng users luôn trở về 7 dòng
 */
async function cleanupTestData() {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    // 1. Tìm ID của các user thử nghiệm
    const [testUsers] = await connection.query(
      'SELECT id FROM users WHERE email IN (?, ?)',
      [TEST_CUSTOMER_EMAIL, TEST_EXPERT_EMAIL]
    );

    if (testUsers.length > 0) {
      const userIds = testUsers.map(u => u.id);

      // Xóa trong bảng con trước (do FK RESTRICT)
      await connection.query('DELETE FROM activity_logs WHERE user_id IN (?)', [userIds]);
      await connection.query('DELETE FROM customer_profiles WHERE user_id IN (?)', [userIds]);
      await connection.query('DELETE FROM expert_profiles WHERE user_id IN (?)', [userIds]);
      await connection.query('DELETE FROM users WHERE id IN (?)', [userIds]);
    }

    // 2. Mở khóa lại tất cả tài khoản seed
    await connection.query("UPDATE users SET status = 'active' WHERE status = 'locked'");

    await connection.commit();
  } catch (err) {
    await connection.rollback();
    console.error('Lỗi khi dọn dẹp dữ liệu test:', err.message);
  } finally {
    connection.release();
  }
}

async function getTableCounts() {
  const [u] = await db.query('SELECT COUNT(*) AS total FROM users');
  const [a] = await db.query('SELECT COUNT(*) AS total FROM appointments');
  const [s] = await db.query('SELECT COUNT(*) AS total FROM availability_slots');
  const [p] = await db.query('SELECT COUNT(*) AS total FROM payments');
  return {
    users: Number(u[0].total),
    appointments: Number(a[0].total),
    slots: Number(s[0].total),
    payments: Number(p[0].total)
  };
}

/**
 * Kịch bản kiểm thử tự động
 */
async function runTests() {
  console.log('================================================================');
  console.log('BẮT ĐẦU KIỂM THỬ TỰ ĐỘNG MODULE 2: AUTHENTICATION & RBAC');
  console.log(`Target: ${BASE_URL}`);
  console.log('================================================================\n');

  // Đảm bảo dọn dẹp trước khi chạy
  await cleanupTestData();
  const beforeSnapshot = await takeSnapshot(db);
  await cleanupTestData();

  let tempServer = null;
  // Kiểm tra xem server đã lắng nghe chưa, nếu chưa thì tự chạy server
  try {
    await fetch(`${BASE_URL}/api/auth/me`);
  } catch (err) {
    console.log('Máy chủ chưa khởi chạy, đang tự động nạp src/server.js để kiểm thử...');
    process.env.NODE_ENV = 'test';
    const app = require('../src/server');
    tempServer = await new Promise((resolve) => {
      const s = app.listen(process.env.PORT || 3000, () => resolve(s));
    });
    console.log('✔ Máy chủ thử nghiệm đã sẵn sàng!\n');
  }

  const adminJar = new CookieJar();
  const customerJar = new CookieJar();

  try {
    // -------------------------------------------------------------------------
    // NHÓM A: KIỂM THỬ ĐĂNG KÝ (POST /api/auth/register)
    // -------------------------------------------------------------------------
    console.log('[NHÓM A] KIỂM THỬ ĐĂNG KÝ TÀI KHOẢN');

    // a.1 Đăng ký customer hợp lệ
    const resA1 = await sendRequest('/api/auth/register', {
      method: 'POST',
      body: {
        email: TEST_CUSTOMER_EMAIL,
        password: TEST_PASSWORD,
        full_name: 'Nguyễn Khách Hàng Test',
        phone: '0988776655',
        role: 'customer'
      }
    });
    const [custProfile] = await db.query(
      'SELECT c.id FROM customer_profiles c JOIN users u ON c.user_id = u.id WHERE u.email = ?',
      [TEST_CUSTOMER_EMAIL]
    );
    report(
      'a.1 Đăng ký customer thành công (HTTP 201 + tạo customer_profiles)',
      resA1.status === 201 && resA1.data.user && resA1.data.user.role === 'customer' && custProfile.length > 0,
      `Status: ${resA1.status}`
    );

    // a.2 Đăng ký trùng email (409)
    const resA2 = await sendRequest('/api/auth/register', {
      method: 'POST',
      body: {
        email: TEST_CUSTOMER_EMAIL,
        password: TEST_PASSWORD,
        full_name: 'Người Trùng Email',
        role: 'customer'
      }
    });
    report(
      'a.2 Đăng ký trùng email bị từ chối (HTTP 409 Conflict)',
      resA2.status === 409,
      `Status: ${resA2.status}, Message: "${resA2.data?.message}"`
    );

    // a.3 Đăng ký vai trò admin bị từ chối (400)
    const resA3 = await sendRequest('/api/auth/register', {
      method: 'POST',
      body: {
        email: 'hacker_admin@sharevn.org',
        password: TEST_PASSWORD,
        full_name: 'Hacker Admin',
        role: 'admin'
      }
    });
    report(
      'a.3 Đăng ký với role="admin" bị từ chối (HTTP 400 Bad Request)',
      resA3.status === 400,
      `Status: ${resA3.status}, Message: "${resA3.data?.message}"`
    );

    // a.4 Đăng ký với mật khẩu quá ngắn (400)
    const resA4 = await sendRequest('/api/auth/register', {
      method: 'POST',
      body: {
        email: 'shortpass@sharevn.org',
        password: '123',
        full_name: 'Mật Khẩu Ngắn',
        role: 'customer'
      }
    });
    report(
      'a.4 Đăng ký mật khẩu < 6 ký tự bị từ chối (HTTP 400)',
      resA4.status === 400,
      `Status: ${resA4.status}, Message: "${resA4.data?.message}"`
    );

    // a.5 Đăng ký expert tạo hồ sơ pending
    const resA5 = await sendRequest('/api/auth/register', {
      method: 'POST',
      body: {
        email: TEST_EXPERT_EMAIL,
        password: TEST_PASSWORD,
        full_name: 'Th.S Chuyên Gia Mới',
        phone: '0977665544',
        role: 'expert'
      }
    });
    const [expProfile] = await db.query(
      'SELECT e.approval_status FROM expert_profiles e JOIN users u ON e.user_id = u.id WHERE u.email = ?',
      [TEST_EXPERT_EMAIL]
    );
    report(
      'a.5 Đăng ký expert thành công và approval_status="pending"',
      resA5.status === 201 && expProfile.length > 0 && expProfile[0].approval_status === 'pending',
      `Status: ${resA5.status}, Approval: "${expProfile[0]?.approval_status}"`
    );

    // -------------------------------------------------------------------------
    // NHÓM B: KIỂM THỬ ĐĂNG NHẬP (POST /api/auth/login)
    // -------------------------------------------------------------------------
    console.log('\n[NHÓM B] KIỂM THỬ ĐĂNG NHẬP VÀ THIẾT LẬP COOKIE');

    // b.1 Đăng nhập tài khoản seed admin@sharevn.org đúng mật khẩu
    const resB1 = await sendRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'admin@sharevn.org',
        password: 'Share@2026'
      }
    }, adminJar);

    const setCookieRaw = resB1.headers.get('set-cookie') || '';
    const hasHttpOnly = /httponly/i.test(setCookieRaw);
    const hasSameSiteLax = /samesite=lax/i.test(setCookieRaw);
    const hasTokenCookie = adminJar.has('token');

    report(
      'b.1 Đăng nhập seed admin thành công 200, có Set-Cookie (HttpOnly, SameSite=Lax)',
      resB1.status === 200 && hasTokenCookie && hasHttpOnly && hasSameSiteLax,
      `Status: ${resB1.status}, HttpOnly: ${hasHttpOnly}, SameSite: ${hasSameSiteLax}`
    );

    // b.2 Sai mật khẩu trả 401
    const resB2 = await sendRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'admin@sharevn.org',
        password: 'SaiMatKhau@123'
      }
    });
    report(
      'b.2 Sai mật khẩu trả về HTTP 401',
      resB2.status === 401,
      `Status: ${resB2.status}, Message: "${resB2.data?.message}"`
    );

    // b.3 Email không tồn tại trả 401 với thông báo GIỐNG HỆT sai mật khẩu
    const resB3 = await sendRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'email_khong_ton_tai_123456@sharevn.org',
        password: 'Share@2026'
      }
    });
    const messageMatch = resB2.data?.message === resB3.data?.message;
    report(
      'b.3 Email không tồn tại trả 401 và cùng thông báo bảo mật với sai mật khẩu',
      resB3.status === 401 && messageMatch,
      `Status: ${resB3.status}, Msg khớp: ${messageMatch} ("${resB3.data?.message}")`
    );

    // -------------------------------------------------------------------------
    // NHÓM C: KIỂM THỬ XÁC THỰC HIỆN TẠI (GET /api/auth/me)
    // -------------------------------------------------------------------------
    console.log('\n[NHÓM C] KIỂM THỬ XÁC THỰC THÔNG TIN NGƯỜI DÙNG (/me)');

    // c.1 Có cookie hợp lệ trả 200
    const resC1 = await sendRequest('/api/auth/me', { method: 'GET' }, adminJar);
    report(
      'c.1 Gọi /api/auth/me có cookie hợp lệ trả 200 đúng user',
      resC1.status === 200 && resC1.data.user?.email === 'admin@sharevn.org',
      `User: ${resC1.data.user?.full_name} (${resC1.data.user?.role})`
    );

    // c.2 Không có cookie trả 401
    const resC2 = await sendRequest('/api/auth/me', { method: 'GET' });
    report(
      'c.2 Gọi /api/auth/me không có cookie bị từ chối 401',
      resC2.status === 401,
      `Status: ${resC2.status}, Message: "${resC2.data?.message}"`
    );

    // -------------------------------------------------------------------------
    // NHÓM D: KIỂM THỬ PHÂN QUYỀN RBAC (/api/admin/ping)
    // -------------------------------------------------------------------------
    console.log('\n[NHÓM D] KIỂM THỬ PHÂN QUYỀN ADMIN (/api/admin/ping)');

    // Đăng nhập tài khoản customer để lấy customerJar
    await sendRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: TEST_CUSTOMER_EMAIL,
        password: TEST_PASSWORD
      }
    }, customerJar);

    // d.1 Admin gọi /api/admin/ping trả 200
    const resD1 = await sendRequest('/api/admin/ping', { method: 'GET' }, adminJar);
    report(
      'd.1 Tài khoản Admin truy cập /api/admin/ping thành công (HTTP 200)',
      resD1.status === 200 && resD1.data?.message === 'pong',
      `Status: ${resD1.status}, Message: "${resD1.data?.message}"`
    );

    // d.2 Customer gọi /api/admin/ping bị từ chối 403
    const resD2 = await sendRequest('/api/admin/ping', { method: 'GET' }, customerJar);
    report(
      'd.2 Tài khoản Customer truy cập /api/admin/ping bị từ chối (HTTP 403 Forbidden)',
      resD2.status === 403,
      `Status: ${resD2.status}, Message: "${resD2.data?.message}"`
    );

    // d.3 Khách chưa đăng nhập gọi /api/admin/ping trả 401
    const resD3 = await sendRequest('/api/admin/ping', { method: 'GET' });
    report(
      'd.3 Chưa đăng nhập truy cập /api/admin/ping bị từ chối (HTTP 401)',
      resD3.status === 401,
      `Status: ${resD3.status}`
    );

    // -------------------------------------------------------------------------
    // NHÓM E: KIỂM THỬ KHÓA TÀI KHOẢN VÀ CƠ CHẾ BẢO MẬT
    // -------------------------------------------------------------------------
    console.log('\n[NHÓM E] KIỂM THỬ KHÓA TÀI KHOẢN (LOCKED STATUS)');

    // e.1 Khóa customer bằng UPDATE trực tiếp trong DB
    await db.query("UPDATE users SET status = 'locked' WHERE email = ?", [TEST_CUSTOMER_EMAIL]);

    // e.2 Gọi /me bằng cookie cũ phải nhận 403 và cookie bị xóa khỏi trình duyệt
    const resE2 = await sendRequest('/api/auth/me', { method: 'GET' }, customerJar);
    const isCookieCleared = !customerJar.has('token');
    report(
      'e.1 Tài khoản bị khóa gọi /me bằng cookie cũ nhận 403 và cookie bị xóa',
      resE2.status === 403 && isCookieCleared,
      `Status: ${resE2.status}, Cookie đã xóa: ${isCookieCleared}`
    );

    // e.3 Đăng nhập lại tài khoản đang bị khóa nhận 403
    const resE3 = await sendRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: TEST_CUSTOMER_EMAIL,
        password: TEST_PASSWORD
      }
    });
    report(
      'e.2 Đăng nhập tài khoản đang bị khóa bị từ chối (HTTP 403)',
      resE3.status === 403,
      `Status: ${resE3.status}, Message: "${resE3.data?.message}"`
    );

    // e.4 Mở khóa tài khoản và đăng nhập lại thành công 200
    await db.query("UPDATE users SET status = 'active' WHERE email = ?", [TEST_CUSTOMER_EMAIL]);
    const resE4 = await sendRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: TEST_CUSTOMER_EMAIL,
        password: TEST_PASSWORD
      }
    }, customerJar);
    report(
      'e.3 Mở khóa tài khoản và đăng nhập lại thành công (HTTP 200)',
      resE4.status === 200 && customerJar.has('token'),
      `Status: ${resE4.status}`
    );

    // -------------------------------------------------------------------------
    // NHÓM F: KIỂM THỬ ĐĂNG XUẤT (POST /api/auth/logout)
    // -------------------------------------------------------------------------
    console.log('\n[NHÓM F] KIỂM THỬ ĐĂNG XUẤT');

    // f.1 Logout xóa cookie
    const resF1 = await sendRequest('/api/auth/logout', { method: 'POST' }, customerJar);
    const isLoggedOut = !customerJar.has('token');
    report(
      'f.1 Đăng xuất thành công 200 và xóa cookie',
      resF1.status === 200 && isLoggedOut,
      `Status: ${resF1.status}, Cookie đã xóa: ${isLoggedOut}`
    );

    // f.2 Gọi lại /me trả về 401
    const resF2 = await sendRequest('/api/auth/me', { method: 'GET' }, customerJar);
    report(
      'f.2 Gọi lại /me sau khi logout bị từ chối (HTTP 401)',
      resF2.status === 401,
      `Status: ${resF2.status}`
    );

    // -------------------------------------------------------------------------
    // NHÓM G: KIỂM THỬ NHẬT KÝ HOẠT ĐỘNG (ACTIVITY_LOGS)
    // -------------------------------------------------------------------------
    console.log('\n[NHÓM G] KIỂM THỬ NHẬT KÝ HOẠT ĐỘNG (ACTIVITY_LOGS)');
    const [regLogs] = await db.query(
      "SELECT id, action, details FROM activity_logs WHERE action = 'register' ORDER BY id DESC LIMIT 1"
    );
    const [loginLogs] = await db.query(
      "SELECT id, action, details FROM activity_logs WHERE action = 'login' ORDER BY id DESC LIMIT 1"
    );

    report(
      'g.1 Bảng activity_logs có ghi nhận hành vi "register"',
      regLogs.length > 0,
      `Action: ${regLogs[0]?.action}, Details: ${regLogs[0]?.details}`
    );
    report(
      'g.2 Bảng activity_logs có ghi nhận hành vi "login"',
      loginLogs.length > 0,
      `Action: ${loginLogs[0]?.action}, Details: ${loginLogs[0]?.details}`
    );

  } finally {
    // -------------------------------------------------------------------------
    // DỌN DẸP DỮ LIỆU VÀ ĐÓNG KẾT NỐI
    // -------------------------------------------------------------------------
    console.log('\n--- KIỂM TRA TÍNH TOÀN VẸN CƠ SỞ DỮ LIỆU ---');
    await cleanupTestData();
    await cleanupActivityLogs(db, beforeSnapshot.maxLogId);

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
