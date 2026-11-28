/**
 * Script kiểm thử tự động Module 5: Khu Chuyên gia (Expert Dashboard & Workflow)
 * Chạy bằng lệnh: npm run test:expert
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
  const cookie = res.headers.get('set-cookie');
  const data = await res.json();
  return { status: res.status, cookie, user: data.user };
}

async function runTests() {
  console.log('================================================================');
  console.log('BẮT ĐẦU KIỂM THỬ TỰ ĐỘNG MODULE 5: KHU CHUYÊN GIA (EXPERT AREA)');
  console.log(`Target: ${BASE_URL}`);
  console.log('================================================================\n');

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

  const beforeSnapshot = await takeSnapshot(db);

  // Danh sách ID cần dọn dẹp sau khi kiểm thử
  const createdSlotIds = [];
  const createdApptIds = [];
  const createdPaymentIds = [];
  const createdReviewIds = [];

  try {
    // Đăng nhập các vai trò thử nghiệm
    const customerAuth = await loginUser('khachhang@gmail.com');
    const expertAAuth = await loginUser('jean.christine@sharevn.org'); // Expert ID 3
    const expertBAuth = await loginUser('huong.doan@sharevn.org');      // Expert ID 4
    const adminAuth = await loginUser('admin@sharevn.org');
    const pendingAuth = await loginUser('hung.tran@sharevn.org');        // Expert ID 7 pending

    // =========================================================================
    // [1] PHÂN QUYỀN & BẢO VỆ TRUY CẬP (RBAC)
    // =========================================================================
    console.log('[1] KIỂM THỬ PHÂN QUYỀN & BẢO VỆ TRUY CẬP (RBAC)');

    const resNoAuthSlot = await fetch(`${BASE_URL}/api/availability`);
    report('1.1 Chưa đăng nhập gọi GET /api/availability bị từ chối HTTP 401', resNoAuthSlot.status === 401, `Status: ${resNoAuthSlot.status}`);

    const resNoAuthAppt = await fetch(`${BASE_URL}/api/expert/appointments`);
    report('1.2 Chưa đăng nhập gọi GET /api/expert/appointments bị từ chối HTTP 401', resNoAuthAppt.status === 401, `Status: ${resNoAuthAppt.status}`);

    const resNoAuthInc = await fetch(`${BASE_URL}/api/expert/income`);
    report('1.3 Chưa đăng nhập gọi GET /api/expert/income bị từ chối HTTP 401', resNoAuthInc.status === 401, `Status: ${resNoAuthInc.status}`);

    const resCustSlot = await fetch(`${BASE_URL}/api/availability`, { headers: { Cookie: customerAuth.cookie } });
    report('1.4 Customer gọi GET /api/availability bị từ chối HTTP 403', resCustSlot.status === 403, `Status: ${resCustSlot.status}`);

    const resAdminSlot = await fetch(`${BASE_URL}/api/availability`, { headers: { Cookie: adminAuth.cookie } });
    report('1.5 Admin gọi GET /api/availability bị từ chối HTTP 403', resAdminSlot.status === 403, `Status: ${resAdminSlot.status}`);

    const resCustExpAppt = await fetch(`${BASE_URL}/api/expert/appointments`, { headers: { Cookie: customerAuth.cookie } });
    report('1.6 Customer gọi GET /api/expert/appointments bị từ chối HTTP 403', resCustExpAppt.status === 403, `Status: ${resCustExpAppt.status}`);

    const resCustStatus = await fetch(`${BASE_URL}/api/appointments/3/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: customerAuth.cookie },
      body: JSON.stringify({ status: 'confirmed' })
    });
    report('1.7 Customer gọi PATCH /api/appointments/:id/status bị từ chối HTTP 403', resCustStatus.status === 403, `Status: ${resCustStatus.status}`);

    // Expert A thao tác trên slot của Expert B (Slot 1 của chuyên gia 4)
    const resPatchOther = await fetch(`${BASE_URL}/api/availability/1`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: expertAAuth.cookie },
      body: JSON.stringify({ status: 'locked' })
    });
    report('1.8 Chuyên gia A đổi trạng thái slot của Chuyên gia B bị từ chối HTTP 404', resPatchOther.status === 404, `Status: ${resPatchOther.status}`);

    const resDelOther = await fetch(`${BASE_URL}/api/availability/1`, {
      method: 'DELETE',
      headers: { Cookie: expertAAuth.cookie }
    });
    report('1.9 Chuyên gia A xóa slot của Chuyên gia B bị từ chối HTTP 404', resDelOther.status === 404, `Status: ${resDelOther.status}`);

    // Expert A cập nhật trạng thái lịch hẹn của Expert B (Appt 1 là của Expert 4)
    const resApptOther = await fetch(`${BASE_URL}/api/appointments/1/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: expertAAuth.cookie },
      body: JSON.stringify({ status: 'completed' })
    });
    report('1.10 Chuyên gia A cập nhật lịch hẹn của Chuyên gia B bị từ chối HTTP 404', resApptOther.status === 404, `Status: ${resApptOther.status}`);

    // =========================================================================
    // [2] QUẢN LÝ LỊCH RẢNH (SLOT VALIDATIONS & TRANSACTIONS)
    // =========================================================================
    console.log('\n[2] KIỂM THỬ QUẢN LÝ LỊCH RẢNH (VALIDATIONS & TRANSACTIONS)');

    // 2.1 Tạo slot hợp lệ 201
    const testSlotStart1 = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000);
    testSlotStart1.setHours(8, 0, 0, 0);
    const testSlotEnd1 = new Date(testSlotStart1.getTime() + 60 * 60 * 1000);

    const resCreateSlot = await fetch(`${BASE_URL}/api/availability`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: expertAAuth.cookie },
      body: JSON.stringify({
        slots: [{ start_at: testSlotStart1.toISOString(), end_at: testSlotEnd1.toISOString() }]
      })
    });
    const createSlotData = await resCreateSlot.json();
    const validSlotId = createSlotData.ids?.[0];
    if (validSlotId) createdSlotIds.push(validSlotId);
    report('2.1 Tạo khung giờ hợp lệ thành công HTTP 201 Created', resCreateSlot.status === 201 && validSlotId > 0, `Slot ID: ${validSlotId}`);

    // 2.2 end_at <= start_at -> 400
    const resEndLeStart = await fetch(`${BASE_URL}/api/availability`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: expertAAuth.cookie },
      body: JSON.stringify({
        slots: [{ start_at: testSlotEnd1.toISOString(), end_at: testSlotStart1.toISOString() }]
      })
    });
    report('2.2 Khung giờ có end_at <= start_at bị từ chối HTTP 400', resEndLeStart.status === 400, `Status: ${resEndLeStart.status}`);

    // 2.3 Quá khứ -> 400
    const pastStart = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const pastEnd = new Date(Date.now() - 1 * 60 * 60 * 1000);
    const resPast = await fetch(`${BASE_URL}/api/availability`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: expertAAuth.cookie },
      body: JSON.stringify({
        slots: [{ start_at: pastStart.toISOString(), end_at: pastEnd.toISOString() }]
      })
    });
    report('2.3 Khung giờ ở quá khứ bị từ chối HTTP 400', resPast.status === 400, `Status: ${resPast.status}`);

    // 2.4 Thời lượng < 30 phút hoặc > 180 phút -> 400
    const shortEnd = new Date(testSlotStart1.getTime() + 20 * 60 * 1000); // 20 phút
    const resShort = await fetch(`${BASE_URL}/api/availability`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: expertAAuth.cookie },
      body: JSON.stringify({
        slots: [{ start_at: testSlotStart1.toISOString(), end_at: shortEnd.toISOString() }]
      })
    });
    report('2.4 Thời lượng < 30 phút bị từ chối HTTP 400', resShort.status === 400, `Status: ${resShort.status}`);

    // 2.5 Trùng lấn với slot đã có của cùng chuyên gia -> 409
    const resOverlap = await fetch(`${BASE_URL}/api/availability`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: expertAAuth.cookie },
      body: JSON.stringify({
        slots: [{ start_at: testSlotStart1.toISOString(), end_at: testSlotEnd1.toISOString() }]
      })
    });
    report('2.5 Khung giờ trùng lấn với slot hiện có bị từ chối HTTP 409 Conflict', resOverlap.status === 409, `Status: ${resOverlap.status}`);

    // 2.6 Batch tạo có 1 khung lỗi -> Tất cả-hoặc-không (Rollback)
    const testSlotValidBatch = new Date(Date.now() + 25 * 24 * 60 * 60 * 1000);
    testSlotValidBatch.setHours(9, 0, 0, 0);
    const testSlotValidBatchEnd = new Date(testSlotValidBatch.getTime() + 60 * 60 * 1000);

    const resBatchFail = await fetch(`${BASE_URL}/api/availability`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: expertAAuth.cookie },
      body: JSON.stringify({
        slots: [
          { start_at: testSlotValidBatch.toISOString(), end_at: testSlotValidBatchEnd.toISOString() }, // hợp lệ
          { start_at: pastStart.toISOString(), end_at: pastEnd.toISOString() } // lỗi quá khứ
        ]
      })
    });
    const [batchCheck] = await db.query(
      "SELECT id FROM availability_slots WHERE expert_user_id = 3 AND start_at LIKE ?",
      [`%${testSlotValidBatch.getFullYear()}-${String(testSlotValidBatch.getMonth() + 1).padStart(2, '0')}-${String(testSlotValidBatch.getDate()).padStart(2, '0')}%`]
    );
    report(
      '2.6 Tạo mảng có 1 khung lỗi thì KHÔNG khung nào được tạo (Transaction Rollback 100%)',
      resBatchFail.status === 400 && batchCheck.length === 0,
      `Status: ${resBatchFail.status}, Số khung đã chèn: ${batchCheck.length}`
    );

    // 2.7 PATCH Khóa slot -> 200
    const resLock = await fetch(`${BASE_URL}/api/availability/${validSlotId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: expertAAuth.cookie },
      body: JSON.stringify({ status: 'locked' })
    });
    report('2.7 Khóa khung giờ (available -> locked) thành công HTTP 200', resLock.status === 200, `Status: ${resLock.status}`);

    // 2.8 Slot locked không xuất hiện ở GET /api/experts/:id/slots công khai
    const resPublicSlots = await fetch(`${BASE_URL}/api/experts/3/slots`);
    const publicSlotsData = await resPublicSlots.json();
    const hasLockedInPublic = (publicSlotsData.slots || []).some(s => s.id === validSlotId);
    report('2.8 Slot bị khóa (locked) TUYỆT ĐỐI KHÔNG xuất hiện trên API công khai', !hasLockedInPublic, `Lộ slot locked: ${hasLockedInPublic}`);

    // 2.9 Mở khóa slot (locked -> available) -> 200
    const resUnlock = await fetch(`${BASE_URL}/api/availability/${validSlotId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: expertAAuth.cookie },
      body: JSON.stringify({ status: 'available' })
    });
    report('2.9 Mở khóa khung giờ (locked -> available) thành công HTTP 200', resUnlock.status === 200, `Status: ${resUnlock.status}`);

    // 2.10 PATCH slot đã booked -> 409 (Slot 2 của Expert 3 là booked)
    const resPatchBooked = await fetch(`${BASE_URL}/api/availability/2`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: expertAAuth.cookie },
      body: JSON.stringify({ status: 'locked' })
    });
    report('2.10 Đổi trạng thái slot đã booked bị từ chối HTTP 409 Conflict', resPatchBooked.status === 409, `Status: ${resPatchBooked.status}`);

    // 2.11 DELETE slot đã booked -> 409
    const resDelBooked = await fetch(`${BASE_URL}/api/availability/2`, {
      method: 'DELETE',
      headers: { Cookie: expertAAuth.cookie }
    });
    report('2.11 Xóa slot đã booked bị từ chối HTTP 409 Conflict', resDelBooked.status === 409, `Status: ${resDelBooked.status}`);

    // 2.12 DELETE slot từng có lịch đã cancelled -> 409 (Slot 5 của Expert 6 có appt 5 cancelled)
    const expertMAuth = await loginUser('man.than@sharevn.org'); // Expert ID 6
    const resDelCancelledSlot = await fetch(`${BASE_URL}/api/availability/5`, {
      method: 'DELETE',
      headers: { Cookie: expertMAuth.cookie }
    });
    const delCancelledData = await resDelCancelledSlot.json();
    report(
      '2.12 Xóa slot từng có lịch hẹn tham chiếu (kể cả cancelled) bị từ chối HTTP 409 có gợi ý dùng Khóa',
      resDelCancelledSlot.status === 409 && delCancelledData.message.includes('Khóa'),
      `Status: ${resDelCancelledSlot.status}, Msg: "${delCancelledData.message}"`
    );

    // 2.13 DELETE slot trống thành công -> 200
    const resDelValid = await fetch(`${BASE_URL}/api/availability/${validSlotId}`, {
      method: 'DELETE',
      headers: { Cookie: expertAAuth.cookie }
    });
    report('2.13 Xóa slot trống chưa từng có lịch hẹn thành công HTTP 200', resDelValid.status === 200, `Status: ${resDelValid.status}`);

    // =========================================================================
    // [3] LUỒNG NGHIỆP VỤ VÒNG ĐỜI LỊCH HẸN (FULL WORKFLOW)
    // =========================================================================
    console.log('\n[3] KIỂM THỬ LUỒNG VÒNG ĐỜI LỊCH HẸN VÀ CHUYỂN TRẠNG THÁI');

    // Thu nhập trước khi hoàn thành ca mới của Expert B
    const resIncomeBefore = await fetch(`${BASE_URL}/api/expert/income`, { headers: { Cookie: expertBAuth.cookie } });
    const incomeBefore = (await resIncomeBefore.json()).summary.total_earning;

    // Tạo 1 slot mới cho Expert B (ID 4) để test luồng
    const flowSlotStart = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000);
    flowSlotStart.setHours(14, 0, 0, 0);
    const flowSlotEnd = new Date(flowSlotStart.getTime() + 60 * 60 * 1000);

    const resFlowSlot = await fetch(`${BASE_URL}/api/availability`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: expertBAuth.cookie },
      body: JSON.stringify({
        slots: [{ start_at: flowSlotStart.toISOString(), end_at: flowSlotEnd.toISOString() }]
      })
    });
    const flowSlotData = await resFlowSlot.json();
    const flowSlotId = flowSlotData.ids?.[0];
    if (flowSlotId) createdSlotIds.push(flowSlotId);

    // Khách đặt lịch trên flowSlotId
    const resBookFlow = await fetch(`${BASE_URL}/api/appointments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: customerAuth.cookie },
      body: JSON.stringify({ slot_id: flowSlotId, service_type: 'online', note: 'Test full lifecycle' })
    });
    const bookFlowData = await resBookFlow.json();
    const flowApptId = bookFlowData.appointment?.id || bookFlowData.id;
    if (flowApptId) createdApptIds.push(flowApptId);
    report('3.1 Khách đặt lịch mới thành công (Appointment pending)', resBookFlow.status === 201 && flowApptId > 0, `Appt ID: ${flowApptId}`);

    // 3.2 Chuyển sai: pending -> completed -> 400
    const resPendingToCompleted = await fetch(`${BASE_URL}/api/appointments/${flowApptId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: expertBAuth.cookie },
      body: JSON.stringify({ status: 'completed' })
    });
    report('3.2 Chuyển trạng thái sai (pending -> completed) bị từ chối HTTP 400', resPendingToCompleted.status === 400, `Status: ${resPendingToCompleted.status}`);

    // 3.3 Expert B xác nhận lịch (pending -> confirmed) -> 200
    const resConfirmAppt = await fetch(`${BASE_URL}/api/appointments/${flowApptId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: expertBAuth.cookie },
      body: JSON.stringify({ status: 'confirmed' })
    });
    report('3.3 Chuyên gia xác nhận lịch hẹn (pending -> confirmed) thành công HTTP 200', resConfirmAppt.status === 200, `Status: ${resConfirmAppt.status}`);

    // 3.4 Hoàn thành khi CHƯA trả tiền (confirmed -> completed) -> 400
    const resCompleteUnpaid = await fetch(`${BASE_URL}/api/appointments/${flowApptId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: expertBAuth.cookie },
      body: JSON.stringify({ status: 'completed' })
    });
    report('3.4 Hoàn thành ca khi CHƯA thanh toán bị từ chối HTTP 400', resCompleteUnpaid.status === 400, `Status: ${resCompleteUnpaid.status}`);

    // 3.5 Khách hàng thanh toán qua sandbox
    const resPayFlow = await fetch(`${BASE_URL}/api/payments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: customerAuth.cookie },
      body: JSON.stringify({ appointment_id: flowApptId })
    });
    const payFlowData = await resPayFlow.json();
    const payFlowId = payFlowData.payment?.id || payFlowData.payment_id || payFlowData.id;
    if (payFlowId) createdPaymentIds.push(payFlowId);
    report('3.5 Khách hàng thanh toán sandbox thành công HTTP 201 (Payment paid)', resPayFlow.status === 201, `Payment ID: ${payFlowId}`);

    // 3.6 Hủy lịch confirmed ĐÃ trả tiền -> 400
    const resCancelPaid = await fetch(`${BASE_URL}/api/appointments/${flowApptId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: expertBAuth.cookie },
      body: JSON.stringify({ status: 'cancelled' })
    });
    report('3.6 Hủy lịch hẹn confirmed đã trả tiền bị từ chối HTTP 400', resCancelPaid.status === 400, `Status: ${resCancelPaid.status}`);

    // 3.7 Expert B hoàn thành ca sau khi đã trả tiền -> 200
    const resCompletePaid = await fetch(`${BASE_URL}/api/appointments/${flowApptId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: expertBAuth.cookie },
      body: JSON.stringify({ status: 'completed' })
    });
    report('3.7 Hoàn thành ca sau khi đã thanh toán thành công HTTP 200', resCompletePaid.status === 200, `Status: ${resCompletePaid.status}`);

    // 3.8 Chuyển sai sau khi completed (completed -> confirmed) -> 400
    const resCompletedToConfirmed = await fetch(`${BASE_URL}/api/appointments/${flowApptId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: expertBAuth.cookie },
      body: JSON.stringify({ status: 'confirmed' })
    });
    report('3.8 Chuyển trạng thái sai (completed -> confirmed) bị từ chối HTTP 400', resCompletedToConfirmed.status === 400, `Status: ${resCompletedToConfirmed.status}`);

    // 3.9 Khách hàng kiểm tra canReview === true
    const resCustAppts = await fetch(`${BASE_URL}/api/appointments/my`, {
      headers: { Cookie: customerAuth.cookie }
    });
    const custApptsData = await resCustAppts.json();
    const myFlowAppt = (custApptsData.appointments || []).find(a => a.id === flowApptId);
    report('3.9 Sau khi completed, phía khách hàng hiển thị canReview = true', myFlowAppt?.canReview === true, `canReview: ${myFlowAppt?.canReview}`);

    // 3.10 Khách hàng đánh giá
    const resReview = await fetch(`${BASE_URL}/api/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: customerAuth.cookie },
      body: JSON.stringify({ appointment_id: flowApptId, rating: 5, comment: 'Buổi tham vấn xuất sắc!' })
    });
    const reviewData = await resReview.json();
    const reviewId = reviewData.review?.id || reviewData.id;
    if (reviewId) createdReviewIds.push(reviewId);
    report('3.10 Khách hàng gửi đánh giá cho buổi vừa hoàn thành thành công HTTP 201', resReview.status === 201, `Review ID: ${reviewId}`);

    // 3.11 Từ chối lịch pending giải phóng slot về available
    const rejectSlotStart = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    rejectSlotStart.setHours(10, 0, 0, 0);
    const rejectSlotEnd = new Date(rejectSlotStart.getTime() + 60 * 60 * 1000);
    const resRejSlot = await fetch(`${BASE_URL}/api/availability`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: expertBAuth.cookie },
      body: JSON.stringify({ slots: [{ start_at: rejectSlotStart.toISOString(), end_at: rejectSlotEnd.toISOString() }] })
    });
    const rejSlotData = await resRejSlot.json();
    const rejSlotId = rejSlotData.ids?.[0];
    if (rejSlotId) createdSlotIds.push(rejSlotId);

    const resBookRej = await fetch(`${BASE_URL}/api/appointments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: customerAuth.cookie },
      body: JSON.stringify({ slot_id: rejSlotId, service_type: 'offline' })
    });
    const rejApptData = await resBookRej.json();
    const rejApptId = rejApptData.appointment?.id || rejApptData.id;
    if (rejApptId) createdApptIds.push(rejApptId);

    // Chuyên gia từ chối lịch (pending -> cancelled)
    const resReject = await fetch(`${BASE_URL}/api/appointments/${rejApptId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: expertBAuth.cookie },
      body: JSON.stringify({ status: 'cancelled' })
    });
    const [rejSlotStatus] = await db.query('SELECT status FROM availability_slots WHERE id = ?', [rejSlotId]);
    report(
      '3.11 Từ chối lịch pending giải phóng slot trở lại status "available"',
      resReject.status === 200 && rejSlotStatus[0]?.status === 'available',
      `Reject status: ${resReject.status}, Slot status: ${rejSlotStatus[0]?.status}`
    );

    // 3.12 Hủy lịch confirmed chưa trả tiền giải phóng slot về available (Appt 3 của Expert 4)
    // Appt 3 từ seed là confirmed, slot 3, chưa có payment paid
    const resCancelConfirmedUnpaid = await fetch(`${BASE_URL}/api/appointments/3/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: expertBAuth.cookie },
      body: JSON.stringify({ status: 'cancelled' })
    });
    const [slot3Status] = await db.query('SELECT status FROM availability_slots WHERE id = 3');
    report(
      '3.12 Hủy lịch confirmed chưa trả tiền giải phóng slot về "available"',
      resCancelConfirmedUnpaid.status === 200 && slot3Status[0]?.status === 'available',
      `Cancel status: ${resCancelConfirmedUnpaid.status}, Slot 3 status: ${slot3Status[0]?.status}`
    );
    // Khôi phục lại appt 3 và slot 3 để bảo toàn dữ liệu ban đầu
    await db.query("UPDATE appointments SET status = 'confirmed' WHERE id = 3");
    await db.query("UPDATE availability_slots SET status = 'booked' WHERE id = 3");

    // =========================================================================
    // [4] KIỂM THỬ TÍNH TOÁN SỐ HỌC TÀI CHÍNH & THỐNG KÊ (EXACT MATCH)
    // =========================================================================
    console.log('\n[4] KIỂM THỬ TÍNH TOÁN THU NHẬP VÀ THỐNG KÊ (EXACT MATCH VỚI DB)');

    // 4.1 Sau khi hoàn thành một buổi mới, tổng thu nhập tăng đúng bằng expert_earning của payment đó
    const resIncomeAfter = await fetch(`${BASE_URL}/api/expert/income`, { headers: { Cookie: expertBAuth.cookie } });
    const incomeAfterData = await resIncomeAfter.json();
    const incomeAfter = incomeAfterData.summary.total_earning;
    const [payRow] = await db.query('SELECT expert_earning FROM payments WHERE id = ?', [payFlowId]);
    const expectedEarningGain = Number(payRow[0]?.expert_earning || 0);

    report(
      '4.1 Sau khi hoàn thành buổi mới, tổng thu nhập tăng đúng bằng expert_earning',
      incomeAfter - incomeBefore === expectedEarningGain && expectedEarningGain > 0,
      `Tăng: ${incomeAfter - incomeBefore}, Earning ca: ${expectedEarningGain}`
    );

    // 4.2 /api/expert/income khớp EXACT với SQL trực tiếp
    const [dbIncomeCheck] = await db.query(
      `SELECT 
         COUNT(a.id) AS total_sessions,
         COALESCE(SUM(p.amount), 0) AS total_amount,
         COALESCE(SUM(p.platform_fee), 0) AS total_platform_fee,
         COALESCE(SUM(p.expert_earning), 0) AS total_earning
       FROM payments p JOIN appointments a ON p.appointment_id = a.id
       WHERE a.expert_user_id = 4 AND p.status = 'paid' AND a.status = 'completed'`
    );
    const dbExpected = dbIncomeCheck[0];
    const isIncomeExact = (
      incomeAfterData.summary.total_sessions === Number(dbExpected.total_sessions) &&
      incomeAfterData.summary.total_amount === Number(dbExpected.total_amount) &&
      incomeAfterData.summary.total_platform_fee === Number(dbExpected.total_platform_fee) &&
      incomeAfterData.summary.total_earning === Number(dbExpected.total_earning)
    );
    report(
      '4.2 /api/expert/income khớp EXACT 100% với SQL tổng hợp từ database',
      isIncomeExact,
      `API Earning: ${incomeAfterData.summary.total_earning}, DB Earning: ${Number(dbExpected.total_earning)}`
    );

    // 4.3 /api/expert/stats khớp EXACT với SQL
    const resStatsExpertB = await fetch(`${BASE_URL}/api/expert/stats`, {
      headers: { Cookie: expertBAuth.cookie }
    });
    const statsData = await resStatsExpertB.json();

    const [dbCustCount] = await db.query('SELECT COUNT(DISTINCT customer_user_id) AS c FROM appointments WHERE expert_user_id = 4');
    const isStatsExact = statsData.unique_customers === Number(dbCustCount[0].c);
    report(
      '4.3 /api/expert/stats khớp EXACT số khách duy nhất và trạng thái từ CSDL',
      isStatsExact,
      `API Customers: ${statsData.unique_customers}, DB: ${Number(dbCustCount[0].c)}`
    );

    // =========================================================================
    // [5] CHUYÊN GIA CHỜ DUYỆT (PENDING EXPERT BEHAVIOR)
    // =========================================================================
    console.log('\n[5] KIỂM THỬ CHUYÊN GIA PENDING (HỒ SƠ, TẠO SLOT & CÁCH LY)');

    report('5.1 Chuyên gia pending (hung.tran) đăng nhập thành công HTTP 200', pendingAuth.status === 200, `User: ${pendingAuth.user?.full_name}`);

    // Sửa hồ sơ
    const resPendingProfile = await fetch(`${BASE_URL}/api/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: pendingAuth.cookie },
      body: JSON.stringify({ specialty: 'Trị liệu Nhận thức Hành vi nâng cao' })
    });
    report('5.2 Chuyên gia pending cập nhật hồ sơ thành công HTTP 200', resPendingProfile.status === 200, `Status: ${resPendingProfile.status}`);

    // Xem profile thấy approval_status = 'pending'
    const resGetProfile = await fetch(`${BASE_URL}/api/profile`, {
      headers: { Cookie: pendingAuth.cookie }
    });
    const pendingProfData = await resGetProfile.json();
    report(
      '5.3 GET /api/profile trả đúng approval_status = "pending"',
      pendingProfData.profile?.approval_status === 'pending' || pendingProfData.user?.approval_status === 'pending',
      `Approval: ${pendingProfData.profile?.approval_status || pendingProfData.user?.approval_status}`
    );

    // Tạo slot
    const pendingSlotStart = new Date(Date.now() + 8 * 24 * 60 * 60 * 1000);
    pendingSlotStart.setHours(9, 0, 0, 0);
    const pendingSlotEnd = new Date(pendingSlotStart.getTime() + 60 * 60 * 1000);
    const resPendingCreateSlot = await fetch(`${BASE_URL}/api/availability`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: pendingAuth.cookie },
      body: JSON.stringify({ slots: [{ start_at: pendingSlotStart.toISOString(), end_at: pendingSlotEnd.toISOString() }] })
    });
    const pendingSlotData = await resPendingCreateSlot.json();
    const pendingSlotId = pendingSlotData.ids?.[0];
    if (pendingSlotId) createdSlotIds.push(pendingSlotId);
    report('5.4 Chuyên gia pending tạo khung giờ rảnh thành công HTTP 201', resPendingCreateSlot.status === 201 && pendingSlotId > 0, `Slot ID: ${pendingSlotId}`);

    // Slot và chuyên gia pending TUYỆT ĐỐI KHÔNG xuất hiện trong GET /api/experts
    const resPublicExperts = await fetch(`${BASE_URL}/api/experts`);
    const publicExpertsData = await resPublicExperts.json();
    const isPendingInPublic = (publicExpertsData.experts || []).some(e => e.id === 7 || e.email === 'hung.tran@sharevn.org');
    report('5.5 Chuyên gia pending TUYỆT ĐỐI KHÔNG xuất hiện trong danh sách /api/experts công khai', !isPendingInPublic, `Lộ chuyên gia pending: ${isPendingInPublic}`);

  } finally {
    console.log('\n--- DỌN DẸP DỮ LIỆU THỬ NGHIỆM ---');

    if (createdReviewIds.length > 0) {
      await db.query('DELETE FROM reviews WHERE id IN (?)', [createdReviewIds]);
    }
    if (createdPaymentIds.length > 0) {
      await db.query('DELETE FROM payments WHERE id IN (?)', [createdPaymentIds]);
    }
    if (createdApptIds.length > 0) {
      await db.query('DELETE FROM appointments WHERE id IN (?)', [createdApptIds]);
    }
    if (createdSlotIds.length > 0) {
      await db.query('DELETE FROM availability_slots WHERE id IN (?)', [createdSlotIds]);
    }

    // Dọn dẹp activity_logs phát sinh trong test
    await cleanupActivityLogs(db, beforeSnapshot.maxLogId);

    // Khôi phục hồ sơ chuyên gia pending
    await db.query(
      "UPDATE expert_profiles SET specialty = 'Trị liệu Nhận thức Hành vi (CBT)' WHERE user_id = 7"
    );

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
