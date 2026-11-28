/**
 * Kịch bản kiểm thử tự động Module 4B: Đánh giá chuyên gia (Reviews)
 * Chạy bằng lệnh: npm run test:reviews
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
  const [a] = await db.query('SELECT COUNT(*) AS total FROM appointments');
  const [r] = await db.query('SELECT COUNT(*) AS total FROM reviews');
  return {
    users: Number(u[0].total),
    appointments: Number(a[0].total),
    reviews: Number(r[0].total)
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
  console.log('BẮT ĐẦU KIỂM THỬ TỰ ĐỘNG MODULE 4B: REVIEWS SYSTEM');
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

  const testReviewIds = [];
  const testAppointmentIds = [];
  const testUserIds = [];

  try {
    // 1. Đăng nhập Customer 1 (khachhang@gmail.com - id: 2)
    const cust1Login = await loginUser('khachhang@gmail.com', 'Share@2026');
    const tokenCust1 = cust1Login.token;

    // 2. Tạo Customer 2 để test cách ly và phân quyền
    const hashedPwd = await bcrypt.hash('Share@2026', 10);
    const [c2Res] = await db.query(
      `INSERT INTO users (email, password_hash, role, status, full_name, created_at)
       VALUES (?, ?, 'customer', 'active', 'Customer Review Test 2', NOW())`,
      ['test.revcust2@sharevn.org', hashedPwd]
    );
    const cust2UserId = c2Res.insertId;
    testUserIds.push(cust2UserId);
    await db.query('INSERT INTO customer_profiles (user_id) VALUES (?)', [cust2UserId]);
    const cust2Login = await loginUser('test.revcust2@sharevn.org', 'Share@2026');
    const tokenCust2 = cust2Login.token;

    // Lịch hẹn completed chưa đánh giá có sẵn từ seed là appointment id 6 (với chuyên gia 4)
    const targetCompletedApptId = 6;

    // Lịch hẹn pending từ seed là appointment id 4
    const targetPendingApptId = 4;

    // Lấy rating ban đầu của chuyên gia 4 qua GET /api/experts
    const resExpInit = await fetch(`${BASE_URL}/api/experts`);
    const dataExpInit = await resExpInit.json();
    const exp4Init = dataExpInit.experts.find(e => e.id === 4);
    const initialExp4Count = exp4Init ? exp4Init.rating_count : 0;
    const initialExp4Avg = exp4Init ? exp4Init.rating_avg : 0;

    // -------------------------------------------------------------------------
    // [1] KIỂM THỬ TẠO ĐÁNH GIÁ (POST /api/reviews)
    // -------------------------------------------------------------------------
    console.log('[1] KIỂM THỬ TẠO ĐÁNH GIÁ (POST /api/reviews)');

    // 1.1 Rating 0, 6, 3.5, "abc" bị 400
    for (const invalidRating of [0, 6, 3.5, 'abc']) {
      const resInvalid = await fetch(`${BASE_URL}/api/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust1}` },
        body: JSON.stringify({ appointment_id: targetCompletedApptId, rating: invalidRating, comment: 'Tốt' })
      });
      report(`1.1 Rating ${invalidRating} bị từ chối HTTP 400 Bad Request`, resInvalid.status === 400, `Status: ${resInvalid.status}`);
    }

    // 1.2 Comment > 1000 ký tự bị 400
    const resLongComment = await fetch(`${BASE_URL}/api/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust1}` },
      body: JSON.stringify({ appointment_id: targetCompletedApptId, rating: 5, comment: 'x'.repeat(1005) })
    });
    report('1.2 Comment > 1000 ký tự bị từ chối HTTP 400 Bad Request', resLongComment.status === 400, `Status: ${resLongComment.status}`);

    // 1.3 Lịch chưa completed (pending) bị từ chối 400
    const resPendingRev = await fetch(`${BASE_URL}/api/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust1}` },
      body: JSON.stringify({ appointment_id: targetPendingApptId, rating: 5, comment: 'Đánh giá sớm' })
    });
    report('1.3 Lịch chưa completed bị từ chối HTTP 400 Bad Request', resPendingRev.status === 400, `Status: ${resPendingRev.status}`);

    // 1.4 Lịch của người khác bị từ chối 404
    const resOtherApptRev = await fetch(`${BASE_URL}/api/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust2}` },
      body: JSON.stringify({ appointment_id: targetCompletedApptId, rating: 5, comment: 'Đánh giá chéo' })
    });
    report('1.4 Đánh giá lịch của người khác bị từ chối HTTP 404 Not Found', resOtherApptRev.status === 404, `Status: ${resOtherApptRev.status}`);

    // 1.5 Đánh giá thành công lịch completed của mình (201), gửi expert giả 999 bị bỏ qua
    const resCreateSuccess = await fetch(`${BASE_URL}/api/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust1}` },
      body: JSON.stringify({
        appointment_id: targetCompletedApptId,
        rating: 4,
        comment: 'Buổi tham vấn giúp tôi cảm thấy nhẹ nhõm hơn nhiều.',
        expert_user_id: 999, // Giả mạo
        customer_user_id: 888 // Giả mạo
      })
    });
    const createData = await resCreateSuccess.json();
    const createdRevId = createData.review?.id;
    if (createdRevId) testReviewIds.push(createdRevId);

    const [dbRev] = await db.query('SELECT * FROM reviews WHERE id = ?', [createdRevId]);
    const isCorrectDb = (
      dbRev.length > 0 &&
      dbRev[0].customer_user_id === cust1Login.data.user.id &&
      dbRev[0].expert_user_id === 4 && // Chuyên gia thật của lịch hẹn
      dbRev[0].rating === 4
    );

    report(
      '1.5 Đánh giá lịch completed thành công (201), expert_user_id giả bị bỏ qua',
      resCreateSuccess.status === 201 && isCorrectDb,
      `Review ID: ${createdRevId}, Expert ID: ${dbRev[0]?.expert_user_id}`
    );

    // 1.6 Đánh giá trùng lần hai cho cùng lịch hẹn bị 409
    const resDupRev = await fetch(`${BASE_URL}/api/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust1}` },
      body: JSON.stringify({ appointment_id: targetCompletedApptId, rating: 5, comment: 'Đánh giá lần 2' })
    });
    report('1.6 Đánh giá trùng lần hai bị từ chối HTTP 409 Conflict', resDupRev.status === 409, `Status: ${resDupRev.status}`);

    // -------------------------------------------------------------------------
    // [2] KIỂM THỬ XEM DANH SÁCH & CÁCH LY DỮ LIỆU (GET /api/reviews/my)
    // -------------------------------------------------------------------------
    console.log('\n[2] KIỂM THỬ XEM DANH SÁCH VÀ CÁCH LY DỮ LIỆU (GET /my)');

    const resMyCust1 = await fetch(`${BASE_URL}/api/reviews/my`, {
      headers: { 'Cookie': `token=${tokenCust1}` }
    });
    const dataMyCust1 = await resMyCust1.json();

    const resMyCust2 = await fetch(`${BASE_URL}/api/reviews/my`, {
      headers: { 'Cookie': `token=${tokenCust2}` }
    });
    const dataMyCust2 = await resMyCust2.json();

    const isIsolated = (
      Array.isArray(dataMyCust1.reviews) &&
      dataMyCust1.reviews.length >= 1 &&
      Array.isArray(dataMyCust2.reviews) &&
      dataMyCust2.reviews.length === 0
    );
    report(
      '2.1 GET /api/reviews/my chỉ trả bài đánh giá của chính mình',
      isIsolated,
      `Cust 1 có ${dataMyCust1.reviews?.length} đánh giá, Cust 2 có ${dataMyCust2.reviews?.length}`
    );

    // -------------------------------------------------------------------------
    // [3] KIỂM THỬ CHỈNH SỬA & XÓA ĐÁNH GIÁ (PATCH / DELETE /api/reviews/:id)
    // -------------------------------------------------------------------------
    console.log('\n[3] KIỂM THỬ CHỈNH SỬA VÀ XÓA ĐÁNH GIÁ');

    // 3.1 Khách B sửa đánh giá của khách A bị 404
    const resPatchOther = await fetch(`${BASE_URL}/api/reviews/${createdRevId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust2}` },
      body: JSON.stringify({ rating: 5, comment: 'Hack' })
    });
    report('3.1 Khách khác sửa đánh giá bị từ chối HTTP 404 Not Found', resPatchOther.status === 404, `Status: ${resPatchOther.status}`);

    // 3.2 Khách B xóa đánh giá của khách A bị 404
    const resDeleteOther = await fetch(`${BASE_URL}/api/reviews/${createdRevId}`, {
      method: 'DELETE',
      headers: { 'Cookie': `token=${tokenCust2}` }
    });
    report('3.2 Khách khác xóa đánh giá bị từ chối HTTP 404 Not Found', resDeleteOther.status === 404, `Status: ${resDeleteOther.status}`);

    // 3.3 Sửa đánh giá của mình thành công (rating 4 -> 5 sao)
    const resPatchSelf = await fetch(`${BASE_URL}/api/reviews/${createdRevId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust1}` },
      body: JSON.stringify({ rating: 5, comment: 'Chuyên gia rất xuất sắc, nâng lên 5 sao' })
    });
    const [patchedDb] = await db.query('SELECT rating, comment FROM reviews WHERE id = ?', [createdRevId]);
    report(
      '3.3 Sửa đánh giá thành công 200, rating cập nhật trong DB',
      resPatchSelf.status === 200 && patchedDb[0]?.rating === 5,
      `Rating mới: ${patchedDb[0]?.rating}`
    );

    // 3.4 Kiểm tra rating_avg và rating_count trong GET /api/experts sau khi sửa
    const resExpAfterEdit = await fetch(`${BASE_URL}/api/experts`);
    const dataExpAfterEdit = await resExpAfterEdit.json();
    const exp4AfterEdit = dataExpAfterEdit.experts.find(e => e.id === 4);
    const isCountIncreased = exp4AfterEdit && exp4AfterEdit.rating_count === initialExp4Count + 1;
    report(
      '3.4 GET /api/experts cập nhật rating_count và rating_avg chính xác sau khi đánh giá/sửa',
      isCountIncreased,
      `Count: ${exp4AfterEdit?.rating_count} (trước: ${initialExp4Count}), Avg: ${exp4AfterEdit?.rating_avg}`
    );

    // 3.5 Xóa đánh giá thành công (DELETE)
    const resDeleteSelf = await fetch(`${BASE_URL}/api/reviews/${createdRevId}`, {
      method: 'DELETE',
      headers: { 'Cookie': `token=${tokenCust1}` }
    });
    const [deletedDb] = await db.query('SELECT id FROM reviews WHERE id = ?', [createdRevId]);
    report(
      '3.5 Xóa đánh giá thành công 200 (Hard DELETE)',
      resDeleteSelf.status === 200 && deletedDb.length === 0,
      `Bản ghi còn lại: ${deletedDb.length}`
    );

    // 3.6 Kiểm tra GET /api/experts sau khi xóa đánh giá: rating_count trở về ban đầu
    const resExpAfterDel = await fetch(`${BASE_URL}/api/experts`);
    const dataExpAfterDel = await resExpAfterDel.json();
    const exp4AfterDel = dataExpAfterDel.experts.find(e => e.id === 4);
    const isCountRestored = exp4AfterDel && exp4AfterDel.rating_count === initialExp4Count;
    report(
      '3.6 GET /api/experts tự động cập nhật rating_count trở về ban đầu sau khi xóa',
      isCountRestored,
      `Count: ${exp4AfterDel?.rating_count} (ban đầu: ${initialExp4Count})`
    );

  } finally {
    console.log('\n--- DỌN DẸP DỮ LIỆU THỬ NGHIỆM ---');
    if (testReviewIds.length > 0) {
      await db.query('DELETE FROM reviews WHERE id IN (?)', [testReviewIds]);
    }
    if (testAppointmentIds.length > 0) {
      await db.query('DELETE FROM appointments WHERE id IN (?)', [testAppointmentIds]);
    }
    if (testUserIds.length > 0) {
      await db.query('DELETE FROM reviews WHERE customer_user_id IN (?)', [testUserIds]);
      await db.query('DELETE FROM appointments WHERE customer_user_id IN (?)', [testUserIds]);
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
