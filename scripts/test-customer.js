/**
 * Kịch bản kiểm thử tự động Module 4A: Khách hàng (Đặt lịch, Lịch sử, Hủy lịch, Thanh toán Sandbox)
 * Chạy bằng lệnh: npm run test:customer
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
  const [s] = await db.query('SELECT COUNT(*) AS total FROM availability_slots');
  const [p] = await db.query('SELECT COUNT(*) AS total FROM payments');
  return {
    users: Number(u[0].total),
    appointments: Number(a[0].total),
    slots: Number(s[0].total),
    payments: Number(p[0].total)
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
  console.log('BẮT ĐẦU KIỂM THỬ TỰ ĐỘNG MODULE 4A: CUSTOMER BOOKING & PAYMENTS');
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

  const initialCounts = await getTableCounts();

  // Danh sách ID cần dọn dẹp sau khi kiểm thử hoàn tất
  const testAppointmentIds = [];
  const testPaymentIds = [];
  const testUserIds = [];
  const testSlotIds = [];
  const slotsToReset = new Set();

  try {
    // -------------------------------------------------------------------------
    // CHUẨN BỊ TÀI KHOẢN VÀ DỮ LIỆU KIỂM THỬ
    // -------------------------------------------------------------------------
    // 1. Đăng nhập customer 1 (khachhang@gmail.com)
    const cust1Login = await loginUser('khachhang@gmail.com', 'Share@2026');
    const tokenCust1 = cust1Login.token;

    // 2. Tạo customer 2 để kiểm thử phân quyền và cách ly dữ liệu
    const hashedPwd = await bcrypt.hash('Share@2026', 10);
    const [c2Res] = await db.query(
      `INSERT INTO users (email, password_hash, role, status, full_name, created_at)
       VALUES (?, ?, 'customer', 'active', 'Customer Hai Test', NOW())`,
      ['test.cust2@sharevn.org', hashedPwd]
    );
    const cust2UserId = c2Res.insertId;
    testUserIds.push(cust2UserId);
    await db.query('INSERT INTO customer_profiles (user_id) VALUES (?)', [cust2UserId]);

    const cust2Login = await loginUser('test.cust2@sharevn.org', 'Share@2026');
    const tokenCust2 = cust2Login.token;

    // 3. Đăng nhập expert (Jean Noel Christine - id: 3)
    const expLogin = await loginUser('jean.christine@sharevn.org', 'Share@2026');
    const tokenExpert = expLogin.token;

    // 4. Lấy các slots khả dụng của expert 3 (không xung đột với bất kỳ lịch hẹn nào đã có của customer 1)
    const [availSlots] = await db.query(
      `SELECT s.id, s.start_at, s.end_at FROM availability_slots s
       WHERE s.expert_user_id = 3 AND s.status = 'available' AND s.start_at > NOW()
         AND NOT EXISTS (
           SELECT 1 FROM appointments a
           JOIN availability_slots existing ON existing.id = a.slot_id
           WHERE a.customer_user_id = ?
             AND a.status IN ('pending', 'confirmed')
             AND existing.start_at < s.end_at
             AND existing.end_at > s.start_at
         )
       ORDER BY s.start_at ASC LIMIT 4`,
      [cust1Login.data.user.id]
    );

    if (availSlots.length < 2) {
      throw new Error('Cần ít nhất 2 slot khả dụng không xung đột của chuyên gia id=3 để chạy kịch bản test!');
    }

    const slotA = availSlots[0].id;
    const slotB = availSlots[1].id;
    slotsToReset.add(slotA);
    slotsToReset.add(slotB);

    // Tạo 1 slot trong quá khứ để kiểm tra từ chối
    const [pastSlotRes] = await db.query(
      `INSERT INTO availability_slots (expert_user_id, start_at, end_at, status, created_at)
       VALUES (3, '2025-01-01 08:00:00', '2025-01-01 09:00:00', 'available', NOW())`
    );
    const pastSlotId = pastSlotRes.insertId;
    testSlotIds.push(pastSlotId);

    // -------------------------------------------------------------------------
    // [1] KIỂM THỬ XÁC THỰC & PHÂN QUYỀN TRÊN APPOINTMENTS
    // -------------------------------------------------------------------------
    console.log('[1] KIỂM THỬ BẢO MẬT & PHÂN QUYỀN API ĐẶT LỊCH');

    // 1.1 Chưa đăng nhập gọi POST /api/appointments bị 401
    const resNoAuth = await fetch(`${BASE_URL}/api/appointments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slot_id: slotA, service_type: 'online' })
    });
    report(
      '1.1 Chưa đăng nhập gọi POST /api/appointments bị từ chối HTTP 401',
      resNoAuth.status === 401,
      `Status: ${resNoAuth.status}`
    );

    // 1.2 Tài khoản expert gọi POST /api/appointments bị 403
    const resExpertPost = await fetch(`${BASE_URL}/api/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': `token=${tokenExpert}`
      },
      body: JSON.stringify({ slot_id: slotA, service_type: 'online' })
    });
    report(
      '1.2 Tài khoản Expert gọi POST /api/appointments bị từ chối HTTP 403 (Chỉ dành cho Customer)',
      resExpertPost.status === 403,
      `Status: ${resExpertPost.status}`
    );

    // 1.3 Chưa đăng nhập gọi POST /api/payments bị 401
    const resNoAuthPay = await fetch(`${BASE_URL}/api/payments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appointment_id: 1 })
    });
    report(
      '1.3 Chưa đăng nhập gọi POST /api/payments bị từ chối HTTP 401 Unauthorized',
      resNoAuthPay.status === 401,
      `Status: ${resNoAuthPay.status}`
    );

    // 1.4 Chưa đăng nhập gọi GET /api/payments/preview/:id bị 401
    const resNoAuthPrev = await fetch(`${BASE_URL}/api/payments/preview/1`);
    report(
      '1.4 Chưa đăng nhập gọi GET /api/payments/preview/:id bị từ chối HTTP 401 Unauthorized',
      resNoAuthPrev.status === 401,
      `Status: ${resNoAuthPrev.status}`
    );

    // -------------------------------------------------------------------------
    // [2] KIỂM THỬ ĐẶT LỊCH THÀNH CÔNG VÀ LỌC TRƯỜNG DỮ LIỆU
    // -------------------------------------------------------------------------
    console.log('\n[2] KIỂM THỬ ĐẶT LỊCH VÀ XỬ LÝ DỮ LIỆU CLIENT');

    // 2.1 Đặt lịch thành công với slotA, gửi kèm expert_user_id và status giả
    const resBook1 = await fetch(`${BASE_URL}/api/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': `token=${tokenCust1}`
      },
      body: JSON.stringify({
        slot_id: slotA,
        service_type: 'online',
        note: 'Ghi chú thử nghiệm từ khách hàng 1',
        expert_user_id: 999, // Giả mạo ID chuyên gia
        status: 'completed', // Giả mạo trạng thái đã hoàn thành
        customer_user_id: 888 // Giả mạo ID khách hàng
      })
    });
    const book1Data = await resBook1.json();
    const appt1Id = book1Data.appointment?.id;
    if (appt1Id) testAppointmentIds.push(appt1Id);

    // Kiểm tra trong CSDL: appointment pending, slot booked, expert đúng slot
    const [checkAppt1] = await db.query(
      'SELECT customer_user_id, expert_user_id, slot_id, status FROM appointments WHERE id = ?',
      [appt1Id]
    );
    const [checkSlotA] = await db.query(
      'SELECT status FROM availability_slots WHERE id = ?',
      [slotA]
    );

    const isDataFiltered = (
      checkAppt1.length > 0 &&
      checkAppt1[0].customer_user_id === cust1Login.data.user.id &&
      checkAppt1[0].expert_user_id === 3 && // Chuyên gia thật của slot, không phải 999
      checkAppt1[0].status === 'pending' && // Không thể tự gán 'completed'
      checkSlotA[0].status === 'booked'
    );

    report(
      '2.1 Đặt lịch thành công (201), appointment pending, slot booked',
      resBook1.status === 201 && checkSlotA[0]?.status === 'booked',
      `Status: ${resBook1.status}, Slot status: ${checkSlotA[0]?.status}`
    );

    report(
      '2.2 Client gửi kèm expert_user_id và status giả bị bỏ qua tuyệt đối',
      isDataFiltered,
      `Expert thật: ${checkAppt1[0]?.expert_user_id}, Status: ${checkAppt1[0]?.status}`
    );

    // 2.3 Đặt lại slot đã booked bị từ chối 409
    const resBookDup = await fetch(`${BASE_URL}/api/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': `token=${tokenCust2}`
      },
      body: JSON.stringify({ slot_id: slotA, service_type: 'offline' })
    });
    report(
      '2.3 Đặt lại slot đã booked bị từ chối HTTP 409 Conflict',
      resBookDup.status === 409,
      `Status: ${resBookDup.status}`
    );

    // 2.4 Đặt slot trong quá khứ bị từ chối HTTP 400
    const resPast = await fetch(`${BASE_URL}/api/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': `token=${tokenCust1}`
      },
      body: JSON.stringify({ slot_id: pastSlotId, service_type: 'online' })
    });
    report(
      '2.4 Đặt slot trong quá khứ bị từ chối HTTP 400 Bad Request',
      resPast.status === 400,
      `Status: ${resPast.status}`
    );

    // 2.5 slot_id không phải số nguyên dương bị từ chối HTTP 400
    const resInvalidSlot = await fetch(`${BASE_URL}/api/appointments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust1}` },
      body: JSON.stringify({ slot_id: 'invalid_slot', service_type: 'online' })
    });
    report(
      '2.5 slot_id không phải số nguyên dương bị từ chối HTTP 400 Bad Request',
      resInvalidSlot.status === 400,
      `Status: ${resInvalidSlot.status}`
    );

    // 2.6 service_type sai bị từ chối HTTP 400
    const resInvalidType = await fetch(`${BASE_URL}/api/appointments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust1}` },
      body: JSON.stringify({ slot_id: slotB, service_type: 'hybrid_service' })
    });
    report(
      '2.6 service_type sai (không phải online/offline) bị từ chối HTTP 400 Bad Request',
      resInvalidType.status === 400,
      `Status: ${resInvalidType.status}`
    );

    // 2.7 note > 1000 ký tự bị từ chối HTTP 400
    const resLongNote = await fetch(`${BASE_URL}/api/appointments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust1}` },
      body: JSON.stringify({ slot_id: slotB, service_type: 'online', note: 'x'.repeat(1005) })
    });
    report(
      '2.7 note > 1000 ký tự bị từ chối HTTP 400 Bad Request',
      resLongNote.status === 400,
      `Status: ${resLongNote.status}`
    );

    // 2.8 Đặt chồng giờ với lịch pending/confirmed của chính mình bị từ chối HTTP 409
    const [slotAInfo] = await db.query('SELECT start_at, end_at FROM availability_slots WHERE id = ?', [slotA]);
    const [overlapSlotRes] = await db.query(
      `INSERT INTO availability_slots (expert_user_id, start_at, end_at, status, created_at)
       VALUES (4, ?, ?, 'available', NOW())`,
      [slotAInfo[0].start_at, slotAInfo[0].end_at]
    );
    const overlapSlotId = overlapSlotRes.insertId;
    testSlotIds.push(overlapSlotId);

    const resOverlap = await fetch(`${BASE_URL}/api/appointments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust1}` },
      body: JSON.stringify({ slot_id: overlapSlotId, service_type: 'offline' })
    });
    report(
      '2.8 Khách hàng đặt chồng giờ với lịch pending/confirmed của chính mình bị từ chối HTTP 409 Conflict',
      resOverlap.status === 409,
      `Status: ${resOverlap.status}`
    );

    // 2.9 Kiểm tra cùng một ngày có 2 slot available cho chuyên gia 3 (không sửa seed.sql, tự dọn dẹp sau test)
    const [sameDaySlotLateRes] = await db.query(
      `INSERT INTO availability_slots (expert_user_id, start_at, end_at, status, created_at)
       VALUES (3, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 14:00:00'), INTERVAL 20 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 15:30:00'), INTERVAL 20 DAY), 'available', NOW())`
    );
    const [sameDaySlotEarlyRes] = await db.query(
      `INSERT INTO availability_slots (expert_user_id, start_at, end_at, status, created_at)
       VALUES (3, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 09:00:00'), INTERVAL 20 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 10:30:00'), INTERVAL 20 DAY), 'available', NOW())`
    );
    const sameDayEarlyId = sameDaySlotEarlyRes.insertId;
    const sameDayLateId = sameDaySlotLateRes.insertId;
    testSlotIds.push(sameDayLateId, sameDayEarlyId);

    const resSameDaySlots = await fetch(`${BASE_URL}/api/experts/3/slots`);
    const sameDayData = await resSameDaySlots.json();
    const returnedSameDay = (sameDayData.slots || []).filter(s => s.id === sameDayEarlyId || s.id === sameDayLateId);
    const isSameDayValid = (
      resSameDaySlots.status === 200 &&
      returnedSameDay.length === 2 &&
      returnedSameDay[0].id === sameDayEarlyId &&
      returnedSameDay[1].id === sameDayLateId
    );
    report(
      '2.9 GET /api/experts/3/slots trả đủ 2 slot available cùng ngày theo thứ tự giờ bắt đầu tăng dần',
      isSameDayValid,
      `Số slot cùng ngày: ${returnedSameDay.length}, thứ tự: ${returnedSameDay.map(s => `${s.id}(${String(s.start_at).slice(11, 16)})`).join(' -> ')}`
    );

    // -------------------------------------------------------------------------
    // [3] KIỂM THỬ XUNG ĐỘT ĐỒNG THỜI (CONCURRENCY 2 POSTS TRÊN 1 SLOT)
    // -------------------------------------------------------------------------
    console.log('\n[3] KIỂM THỬ ĐẶT LỊCH ĐỒNG THỜI (CONCURRENCY)');

    // Hai POST đồng thời vào slotB: một từ Cust1, một từ Cust2
    const [resRace1, resRace2] = await Promise.all([
      fetch(`${BASE_URL}/api/appointments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust1}` },
        body: JSON.stringify({ slot_id: slotB, service_type: 'online' })
      }),
      fetch(`${BASE_URL}/api/appointments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust2}` },
        body: JSON.stringify({ slot_id: slotB, service_type: 'offline' })
      })
    ]);

    const statuses = [resRace1.status, resRace2.status].sort();
    const hasOne201AndOne409 = statuses[0] === 201 && statuses[1] === 409;

    if (resRace1.status === 201) {
      const d = await resRace1.json();
      if (d.appointment?.id) testAppointmentIds.push(d.appointment.id);
    }
    if (resRace2.status === 201) {
      const d = await resRace2.json();
      if (d.appointment?.id) testAppointmentIds.push(d.appointment.id);
    }

    report(
      '3.1 Hai request đồng thời cùng 1 slot: đúng một cái 201, cái còn lại 409',
      hasOne201AndOne409,
      `Kết quả 2 requests: ${statuses.join(' và ')}`
    );

    // -------------------------------------------------------------------------
    // [4] KIỂM THỬ XEM DANH SÁCH & CÁCH LY DỮ LIỆU (GET /api/appointments/my)
    // -------------------------------------------------------------------------
    console.log('\n[4] KIỂM THỬ XEM DANH SÁCH VÀ CÁCH LY DỮ LIỆU (GET /my)');

    const resMyCust1 = await fetch(`${BASE_URL}/api/appointments/my`, {
      headers: { 'Cookie': `token=${tokenCust1}` }
    });
    const dataMyCust1 = await resMyCust1.json();

    const resMyCust2 = await fetch(`${BASE_URL}/api/appointments/my`, {
      headers: { 'Cookie': `token=${tokenCust2}` }
    });
    const dataMyCust2 = await resMyCust2.json();

    const cust1ApptIds = (dataMyCust1.appointments || []).map(a => a.id);
    const cust2ApptIds = (dataMyCust2.appointments || []).map(a => a.id);

    const isIsolated = !cust1ApptIds.some(id => cust2ApptIds.includes(id));

    report(
      '4.1 GET /api/appointments/my chỉ trả lịch của chính mình, cách ly 100% giữa các khách hàng',
      resMyCust1.status === 200 && isIsolated,
      `Cust1 thấy ${cust1ApptIds.length} lịch, Cust2 thấy ${cust2ApptIds.length} lịch, không trùng: ${isIsolated}`
    );

    // -------------------------------------------------------------------------
    // [5] KIỂM THỬ HỦY LỊCH HẸN (PATCH /api/appointments/:id/cancel)
    // -------------------------------------------------------------------------
    console.log('\n[5] KIỂM THỬ HỦY LỊCH HẸN');

    // 5.1 Hủy lịch của người khác bị 404
    const resCancelOther = await fetch(`${BASE_URL}/api/appointments/${appt1Id}/cancel`, {
      method: 'PATCH',
      headers: { 'Cookie': `token=${tokenCust2}` } // Cust2 cố tình hủy lịch của Cust1
    });
    report(
      '5.1 Khách hàng cố tình hủy lịch của người khác bị từ chối HTTP 404',
      resCancelOther.status === 404,
      `Status: ${resCancelOther.status}`
    );

    // 5.2 Khách hàng hủy lịch pending của chính mình
    const resCancelOwn = await fetch(`${BASE_URL}/api/appointments/${appt1Id}/cancel`, {
      method: 'PATCH',
      headers: { 'Cookie': `token=${tokenCust1}` }
    });
    const [checkAppt1AfterCancel] = await db.query(
      'SELECT status FROM appointments WHERE id = ?',
      [appt1Id]
    );
    const [checkSlotAAfterCancel] = await db.query(
      'SELECT status FROM availability_slots WHERE id = ?',
      [slotA]
    );

    report(
      '5.2 Hủy lịch pending thành công: appointment thành cancelled và slot trở về available',
      resCancelOwn.status === 200 &&
      checkAppt1AfterCancel[0]?.status === 'cancelled' &&
      checkSlotAAfterCancel[0]?.status === 'available',
      `Appt: ${checkAppt1AfterCancel[0]?.status}, Slot: ${checkSlotAAfterCancel[0]?.status}`
    );

    // -------------------------------------------------------------------------
    // [6] KIỂM THỬ THANH TOÁN SANDBOX (PREVIEW & POST /api/payments)
    // -------------------------------------------------------------------------
    console.log('\n[6] KIỂM THỬ THANH TOÁN MÔ PHỎNG (SANDBOX)');

    // Đặt lịch mới vào slotA vừa được giải phóng
    const resBookForPay = await fetch(`${BASE_URL}/api/appointments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust1}` },
      body: JSON.stringify({ slot_id: slotA, service_type: 'online' })
    });
    const bookForPayData = await resBookForPay.json();
    const apptPayId = bookForPayData.appointment?.id;
    if (apptPayId) testAppointmentIds.push(apptPayId);

    // 6.1 Thanh toán khi lịch còn pending bị từ chối (HTTP 400)
    const resPayPending = await fetch(`${BASE_URL}/api/payments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust1}` },
      body: JSON.stringify({ appointment_id: apptPayId })
    });
    report(
      '6.1 Thanh toán khi lịch còn pending bị từ chối HTTP 400',
      resPayPending.status === 400,
      `Status: ${resPayPending.status}`
    );

    // 6.1b Lấy mã QR khi lịch còn pending bị từ chối (HTTP 400)
    const resQrPending = await fetch(`${BASE_URL}/api/payments/qr/${apptPayId}`, {
      headers: { 'Cookie': `token=${tokenCust1}` }
    });
    report(
      '6.1b GET /api/payments/qr/:id khi lịch chưa confirmed bị từ chối HTTP 400',
      resQrPending.status === 400,
      `Status: ${resQrPending.status}`
    );

    // Chuyển lịch sang confirmed bằng SQL (mô phỏng chuyên gia chấp nhận lịch)
    await db.query("UPDATE appointments SET status = 'confirmed' WHERE id = ?", [apptPayId]);

    // 6.2 Gọi preview thanh toán
    const resPreview = await fetch(`${BASE_URL}/api/payments/preview/${apptPayId}`, {
      headers: { 'Cookie': `token=${tokenCust1}` }
    });
    const previewData = await resPreview.json();

    const [settings] = await db.query("SELECT setting_value FROM system_settings WHERE setting_key = 'platform_fee_percent'");
    const feePct = Number(settings[0]?.setting_value || 15);
    const expectedAmount = 800000; // price_per_session của chuyên gia 3
    const expectedFee = Math.round(expectedAmount * feePct / 100);
    const expectedEarning = expectedAmount - expectedFee;

    const isPreviewCorrect = (
      previewData.amount === expectedAmount &&
      previewData.platform_fee === expectedFee &&
      previewData.expert_earning === expectedEarning
    );

    report(
      '6.2 GET /api/payments/preview/:id tính toán số học chuẩn xác (amount, fee, earning)',
      resPreview.status === 200 && isPreviewCorrect,
      `Amount: ${previewData.amount}, Fee: ${previewData.platform_fee}, Earning: ${previewData.expert_earning}`
    );

    // 6.2b Khách B xem preview lịch của khách A bị từ chối 404
    const resPreviewOther = await fetch(`${BASE_URL}/api/payments/preview/${apptPayId}`, {
      headers: { 'Cookie': `token=${tokenCust2}` }
    });
    report(
      '6.2b Khách B xem preview lịch hẹn của Khách A bị từ chối HTTP 404 Not Found',
      resPreviewOther.status === 404,
      `Status: ${resPreviewOther.status}`
    );

    // 6.2c Khách B thanh toán lịch của khách A bị từ chối 404
    const resPayOther = await fetch(`${BASE_URL}/api/payments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust2}` },
      body: JSON.stringify({ appointment_id: apptPayId })
    });
    report(
      '6.2c Khách B thanh toán lịch hẹn của Khách A bị từ chối HTTP 404 Not Found',
      resPayOther.status === 404,
      `Status: ${resPayOther.status}`
    );

    // 6.2d Khách B lấy QR lịch hẹn của Khách A bị từ chối 404
    const resQrOther = await fetch(`${BASE_URL}/api/payments/qr/${apptPayId}`, {
      headers: { 'Cookie': `token=${tokenCust2}` }
    });
    report(
      '6.2d Khách B lấy QR lịch hẹn của Khách A bị từ chối HTTP 404 Not Found',
      resQrOther.status === 404,
      `Status: ${resQrOther.status}`
    );

    // 6.2e Khách A lấy QR thanh toán lịch confirmed thành công (200, data:image/png)
    const resQrSuccess = await fetch(`${BASE_URL}/api/payments/qr/${apptPayId}`, {
      headers: { 'Cookie': `token=${tokenCust1}` }
    });
    const qrData = await resQrSuccess.json();
    const isQrValid = (
      typeof qrData.qr_data_url === 'string' &&
      qrData.qr_data_url.startsWith('data:image/png;base64,') &&
      qrData.amount === expectedAmount &&
      qrData.reference_code === `TLS-${apptPayId}` &&
      typeof qrData.qr_content === 'string' &&
      qrData.qr_content.includes(`Lịch hẹn #${apptPayId}`) &&
      qrData.qr_content.includes('MÔ PHỎNG')
    );
    report(
      '6.2e GET /api/payments/qr/:id trả HTTP 200 với data:image/png, đúng số tiền và mã TLS',
      resQrSuccess.status === 200 && isQrValid,
      `Amount: ${qrData.amount}, Ref: ${qrData.reference_code}, Prefix: ${String(qrData.qr_data_url || '').slice(0, 22)}`
    );

    // 6.3 Thanh toán thành công (gửi kèm amount giả 1000đ bị bỏ qua)
    const resPaySuccess = await fetch(`${BASE_URL}/api/payments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust1}` },
      body: JSON.stringify({
        appointment_id: apptPayId,
        amount: 1000 // Giả mạo số tiền nhỏ
      })
    });
    const payData = await resPaySuccess.json();
    if (payData.payment?.id) testPaymentIds.push(payData.payment.id);

    const [checkPayDb] = await db.query('SELECT * FROM payments WHERE appointment_id = ?', [apptPayId]);
    const isPayCorrectInDb = (
      checkPayDb.length > 0 &&
      Number(checkPayDb[0].amount) === expectedAmount &&
      Number(checkPayDb[0].platform_fee) === expectedFee &&
      Number(checkPayDb[0].expert_earning) === expectedEarning &&
      checkPayDb[0].status === 'paid'
    );

    report(
      '6.3 Thanh toán thành công 201, số tiền được tính đúng trên server, amount giả bị bỏ qua',
      resPaySuccess.status === 201 && isPayCorrectInDb,
      `Amount trong DB: ${checkPayDb[0]?.amount}, Status: ${checkPayDb[0]?.status}`
    );

    // 6.4 Thanh toán lần hai cho cùng lịch hẹn bị từ chối 409
    const resPayDup = await fetch(`${BASE_URL}/api/payments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Cookie': `token=${tokenCust1}` },
      body: JSON.stringify({ appointment_id: apptPayId })
    });
    report(
      '6.4 Thanh toán lần hai cho cùng lịch hẹn bị từ chối HTTP 409 Conflict',
      resPayDup.status === 409,
      `Status: ${resPayDup.status}`
    );

    // 6.4b Lấy QR cho lịch hẹn đã thanh toán bị từ chối 409
    const resQrPaid = await fetch(`${BASE_URL}/api/payments/qr/${apptPayId}`, {
      headers: { 'Cookie': `token=${tokenCust1}` }
    });
    report(
      '6.4b GET /api/payments/qr/:id khi lịch đã thanh toán (paid) bị từ chối HTTP 409 Conflict',
      resQrPaid.status === 409,
      `Status: ${resQrPaid.status}`
    );

    // 6.5 Hủy lịch đã paid bị từ chối (HTTP 400)
    const resCancelPaid = await fetch(`${BASE_URL}/api/appointments/${apptPayId}/cancel`, {
      method: 'PATCH',
      headers: { 'Cookie': `token=${tokenCust1}` }
    });
    report(
      '6.5 Hủy lịch hẹn đã thanh toán (paid) bị từ chối HTTP 400 Bad Request',
      resCancelPaid.status === 400,
      `Status: ${resCancelPaid.status}`
    );

  } finally {
    // -------------------------------------------------------------------------
    // DỌN DẸP TOÀN BỘ DỮ LIỆU THỬ NGHIỆM
    // -------------------------------------------------------------------------
    console.log('\n--- DỌN DẸP DỮ LIỆU THỬ NGHIỆM ---');

    if (testPaymentIds.length > 0) {
      await db.query('DELETE FROM payments WHERE id IN (?)', [testPaymentIds]);
    }
    if (testAppointmentIds.length > 0) {
      // Xóa bất kỳ payment nào gắn với appointment thử
      await db.query('DELETE FROM payments WHERE appointment_id IN (?)', [testAppointmentIds]);
      await db.query('DELETE FROM appointments WHERE id IN (?)', [testAppointmentIds]);
    }
    if (testUserIds.length > 0) {
      await db.query('DELETE FROM payments WHERE appointment_id IN (SELECT id FROM appointments WHERE customer_user_id IN (?))', [testUserIds]);
      await db.query('DELETE FROM appointments WHERE customer_user_id IN (?)', [testUserIds]);
    }
    if (testSlotIds.length > 0) {
      await db.query('DELETE FROM availability_slots WHERE id IN (?)', [testSlotIds]);
    }
    if (slotsToReset.size > 0) {
      await db.query('UPDATE availability_slots SET status = \'available\' WHERE id IN (?)', [Array.from(slotsToReset)]);
    }
    if (testUserIds.length > 0) {
      await db.query('DELETE FROM activity_logs WHERE user_id IN (?)', [testUserIds]);
      await db.query('DELETE FROM customer_profiles WHERE user_id IN (?)', [testUserIds]);
      await db.query('DELETE FROM users WHERE id IN (?)', [testUserIds]);
    }

    await cleanupActivityLogs(db, beforeSnapshot.maxLogId);

    // Kiểm tra tính toàn vẹn CSDL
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
