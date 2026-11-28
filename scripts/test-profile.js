/**
 * Kịch bản kiểm thử tự động Module 4B: Hồ sơ cá nhân & Đổi mật khẩu (Profile)
 * Chạy bằng lệnh: npm run test:profile
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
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

async function getTableCounts() {
  const [u] = await db.query('SELECT COUNT(*) AS total FROM users');
  const [c] = await db.query('SELECT COUNT(*) AS total FROM customer_profiles');
  const [e] = await db.query('SELECT COUNT(*) AS total FROM expert_profiles');
  return {
    users: Number(u[0].total),
    customer_profiles: Number(c[0].total),
    expert_profiles: Number(e[0].total)
  };
}

async function loginUser(email, password) {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const setCookie = res.headers.get('set-cookie') || '';
  const tokenMatch = setCookie.match(/token=([^;]+)/);
  const token = tokenMatch ? tokenMatch[1] : '';
  const data = await res.json();
  return { status: res.status, token, data };
}

async function runTests() {
  console.log('================================================================');
  console.log('BẮT ĐẦU KIỂM THỬ TỰ ĐỘNG MODULE 4B: USER PROFILE & PASSWORD');
  console.log(`Target: ${BASE_URL}`);
  console.log('================================================================\n');

  const beforeSnapshot = await takeSnapshot(db);

  let tempServer = null;
  try {
    await fetch(`${BASE_URL}/api/experts`);
  } catch (err) {
    process.env.NODE_ENV = 'test';
    const app = require('../src/server');
    tempServer = await new Promise(resolve => {
      const s = app.listen(process.env.PORT || 3000, () => resolve(s));
    });
  }

  const initialCounts = await getTableCounts();

  const testUserIds = [];

  try {
    // 1. Tạo 1 customer thử nghiệm riêng để kiểm thử cập nhật và đổi mật khẩu an toàn
    const hashedPwd = await bcrypt.hash('Share@2026', 10);
    const [cRes] = await db.query(
      `INSERT INTO users (email, password_hash, role, status, full_name, phone, created_at)
       VALUES (?, ?, 'customer', 'active', 'User Profile Test', '0912345678', NOW())`,
      ['test.profile.cust@sharevn.org', hashedPwd]
    );
    const custTestId = cRes.insertId;
    testUserIds.push(custTestId);
    await db.query(
      `INSERT INTO customer_profiles (user_id, date_of_birth, gender, address, bio, created_at)
       VALUES (?, '1996-05-10', 'male', 'Hà Nội', 'Tiểu sử ban đầu', NOW())`,
      [custTestId]
    );

    const custLogin = await loginUser('test.profile.cust@sharevn.org', 'Share@2026');
    const tokenCust = custLogin.token;

    // 2. Đăng nhập chuyên gia (Th.S Đoàn Thị Hương - user id: 4)
    const expLogin = await loginUser('huong.doan@sharevn.org', 'Share@2026');
    const tokenExp = expLogin.token;

    // Lưu lại giá ban đầu của chuyên gia 4 để khôi phục sau test
    const [origExp4] = await db.query('SELECT price_per_session FROM expert_profiles WHERE user_id = 4');
    const originalExp4Price = origExp4[0]?.price_per_session;

    // -------------------------------------------------------------------------
    // [1] KIỂM THỬ LẤY HỒ SƠ (GET /api/profile)
    // -------------------------------------------------------------------------
    console.log('[1] KIỂM THỬ LẤY THÔNG TIN HỒ SƠ (GET /api/profile)');

    const resGetProfile = await fetch(`${BASE_URL}/api/profile`, {
      headers: { 'Cookie': `token=${tokenCust}` }
    });
    const profileData = await resGetProfile.json();

    const hasNoPasswordHash = profileData.user && profileData.user.password_hash === undefined;
    const hasProfileDetails = profileData.profile && profileData.profile.gender === 'male';

    report(
      '1.1 GET /api/profile trả đầy đủ thông tin user và profile, KHÔNG chứa password_hash',
      resGetProfile.status === 200 && hasNoPasswordHash && hasProfileDetails,
      `User ID: ${profileData.user?.id}, Role: ${profileData.user?.role}, password_hash: ${profileData.user?.password_hash}`
    );

    // -------------------------------------------------------------------------
    // [2] KIỂM THỬ CẬP NHẬT HỒ SƠ CUSTOMER (PUT /api/profile)
    // -------------------------------------------------------------------------
    console.log('\n[2] KIỂM THỬ CẬP NHẬT HỒ SƠ KHÁCH HÀNG (PUT /api/profile)');

    // 2.1 Cập nhật hợp lệ + cố tình gửi trường ngoài whitelist (email, role, status, approval_status)
    const resPutCust = await fetch(`${BASE_URL}/api/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust}` },
      body: JSON.stringify({
        full_name: 'Nguyễn Văn Đã Đổi Tên',
        phone: '0987654321',
        date_of_birth: '1998-12-25',
        gender: 'female',
        address: 'Số 100 Phố Huế, Hai Bà Trưng, Hà Nội',
        bio: 'Tiểu sử sau khi cập nhật thông tin.',
        // Các trường cố tình tấn công đặc quyền
        email: 'hacked@sharevn.org',
        role: 'admin',
        status: 'locked',
        approval_status: 'approved'
      })
    });

    const [updatedUserDb] = await db.query('SELECT email, role, status, full_name, phone FROM users WHERE id = ?', [custTestId]);
    const [updatedProfileDb] = await db.query('SELECT date_of_birth, gender, address, bio FROM customer_profiles WHERE user_id = ?', [custTestId]);

    const isWhitelistProtected = (
      updatedUserDb[0].email === 'test.profile.cust@sharevn.org' &&
      updatedUserDb[0].role === 'customer' &&
      updatedUserDb[0].status === 'active' &&
      updatedUserDb[0].full_name === 'Nguyễn Văn Đã Đổi Tên' &&
      updatedUserDb[0].phone === '0987654321' &&
      updatedProfileDb[0].gender === 'female'
    );

    report(
      '2.1 Cập nhật thông tin khách hàng thành công (200), các trường ngoài whitelist (email, role, status) bị bỏ qua tuyệt đối',
      resPutCust.status === 200 && isWhitelistProtected,
      `Full name: ${updatedUserDb[0]?.full_name}, Email giữ nguyên: ${updatedUserDb[0]?.email}, Role: ${updatedUserDb[0]?.role}`
    );

    // 2.2 Số điện thoại sai định dạng bị 400
    const resBadPhone = await fetch(`${BASE_URL}/api/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust}` },
      body: JSON.stringify({ phone: '123abc456' })
    });
    report('2.2 Số điện thoại sai định dạng bị từ chối HTTP 400 Bad Request', resBadPhone.status === 400, `Status: ${resBadPhone.status}`);

    // 2.3 Ngày sinh ở tương lai bị 400
    const resFutureDob = await fetch(`${BASE_URL}/api/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust}` },
      body: JSON.stringify({ date_of_birth: '2099-01-01' })
    });
    report('2.3 Ngày sinh ở tương lai bị từ chối HTTP 400 Bad Request', resFutureDob.status === 400, `Status: ${resFutureDob.status}`);

    // 2.4 Giới tính không hợp lệ bị 400
    const resBadGender = await fetch(`${BASE_URL}/api/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust}` },
      body: JSON.stringify({ gender: 'unknown_gender' })
    });
    report('2.4 Giới tính không nằm trong enum bị từ chối HTTP 400 Bad Request', resBadGender.status === 400, `Status: ${resBadGender.status}`);

    // -------------------------------------------------------------------------
    // [3] KIỂM THỬ CẬP NHẬT HỒ SƠ CHUYÊN GIA (PUT /api/profile)
    // -------------------------------------------------------------------------
    console.log('\n[3] KIỂM THỬ CẬP NHẬT HỒ SƠ CHUYÊN GIA (PUT /api/profile)');

    // 3.1 Giá tham vấn ngoài khoảng (< 50.000 hoặc > 10.000.000) bị 400
    const resBadPriceLow = await fetch(`${BASE_URL}/api/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenExp}` },
      body: JSON.stringify({ price_per_session: 20000 })
    });
    report('3.1a Giá tham vấn < 50.000 bị từ chối HTTP 400 Bad Request', resBadPriceLow.status === 400, `Status: ${resBadPriceLow.status}`);

    const resBadPriceHigh = await fetch(`${BASE_URL}/api/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenExp}` },
      body: JSON.stringify({ price_per_session: 50000000 })
    });
    report('3.1b Giá tham vấn > 10.000.000 bị từ chối HTTP 400 Bad Request', resBadPriceHigh.status === 400, `Status: ${resBadPriceHigh.status}`);

    // 3.2 Chuyên gia sửa giá hợp lệ (750.000 đ), sau đó khôi phục lại giá cũ
    const resGoodPrice = await fetch(`${BASE_URL}/api/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenExp}` },
      body: JSON.stringify({ price_per_session: 750000 })
    });
    const [checkExp4Price] = await db.query('SELECT price_per_session FROM expert_profiles WHERE user_id = 4');
    const isPriceUpdated = Number(checkExp4Price[0]?.price_per_session) === 750000;

    // Khôi phục lại giá gốc
    await db.query('UPDATE expert_profiles SET price_per_session = ? WHERE user_id = 4', [originalExp4Price]);

    report(
      '3.2 Chuyên gia cập nhật giá tham vấn hợp lệ thành công và khôi phục giá gốc',
      resGoodPrice.status === 200 && isPriceUpdated,
      `Giá cập nhật thử nghiệm: ${checkExp4Price[0]?.price_per_session}, Đã khôi phục: ${originalExp4Price}`
    );

    // -------------------------------------------------------------------------
    // [4] KIỂM THỬ ĐỔI MẬT KHẨU (PATCH /api/profile/password)
    // -------------------------------------------------------------------------
    console.log('\n[4] KIỂM THỬ ĐỔI MẬT KHẨU (PATCH /api/profile/password)');

    // 4.1 Sai mật khẩu hiện tại bị 400
    const resWrongPass = await fetch(`${BASE_URL}/api/profile/password`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust}` },
      body: JSON.stringify({ current_password: 'WrongPassword123', new_password: 'NewPassword@2026' })
    });
    report('4.1 Sai mật khẩu hiện tại bị từ chối HTTP 400 Bad Request', resWrongPass.status === 400, `Status: ${resWrongPass.status}`);

    // 4.2 Mật khẩu mới trùng mật khẩu cũ bị 400
    const resSamePass = await fetch(`${BASE_URL}/api/profile/password`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust}` },
      body: JSON.stringify({ current_password: 'Share@2026', new_password: 'Share@2026' })
    });
    report('4.2 Mật khẩu mới trùng mật khẩu cũ bị từ chối HTTP 400 Bad Request', resSamePass.status === 400, `Status: ${resSamePass.status}`);

    // 4.3 Mật khẩu mới quá ngắn (< 6 ký tự) bị 400
    const resShortPass = await fetch(`${BASE_URL}/api/profile/password`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust}` },
      body: JSON.stringify({ current_password: 'Share@2026', new_password: '123' })
    });
    report('4.3 Mật khẩu mới < 6 ký tự bị từ chối HTTP 400 Bad Request', resShortPass.status === 400, `Status: ${resShortPass.status}`);

    // 4.4 Đổi mật khẩu thành công và đăng nhập lại bằng mật khẩu mới
    const resChangePassSuccess = await fetch(`${BASE_URL}/api/profile/password`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust}` },
      body: JSON.stringify({ current_password: 'Share@2026', new_password: 'NewShare@2026' })
    });
    const reLogin = await loginUser('test.profile.cust@sharevn.org', 'NewShare@2026');
    report(
      '4.4 Đổi mật khẩu thành công 200, đăng nhập lại được với mật khẩu mới',
      resChangePassSuccess.status === 200 && reLogin.status === 200,
      `Re-login status: ${reLogin.status}`
    );

  } finally {
    console.log('\n--- DỌN DẸP DỮ LIỆU THỬ NGHIỆM ---');
    if (testUserIds.length > 0) {
      await db.query('DELETE FROM customer_profiles WHERE user_id IN (?)', [testUserIds]);
      await db.query('DELETE FROM activity_logs WHERE user_id IN (?)', [testUserIds]);
      await db.query('DELETE FROM users WHERE id IN (?)', [testUserIds]);
    }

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
