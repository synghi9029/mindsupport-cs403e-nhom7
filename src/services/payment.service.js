/**
 * Dịch vụ xử lý thanh toán mô phỏng (Sandbox Payment Service)
 */
const QRCode = require('qrcode');
const db = require('../config/db');
const { logActivity } = require('../utils/activityLog');

function isValidPositiveInt(val) {
  if (typeof val === 'number') return Number.isInteger(val) && val > 0;
  if (typeof val === 'string') return /^\d+$/.test(val.trim()) && Number(val.trim()) > 0;
  return false;
}

/**
 * Truy vấn và xác thực lịch hẹn hợp lệ để xem trước / tạo mã QR thanh toán mô phỏng.
 */
async function getPayableAppointment(customerUserId, appointmentId) {
  if (!isValidPositiveInt(appointmentId)) {
    const error = new Error('Mã lịch hẹn không hợp lệ');
    error.statusCode = 400;
    throw error;
  }
  const apptId = typeof appointmentId === 'number' ? appointmentId : parseInt(String(appointmentId).trim(), 10);

  const [rows] = await db.query(
    `SELECT a.id, a.customer_user_id, a.status, a.service_type,
            s.start_at, s.end_at, u.full_name AS expert_name,
            ep.price_per_session, p.status AS payment_status
     FROM appointments a
     JOIN availability_slots s ON s.id = a.slot_id
     JOIN users u ON u.id = a.expert_user_id
     JOIN expert_profiles ep ON ep.user_id = a.expert_user_id
     LEFT JOIN payments p ON p.appointment_id = a.id
     WHERE a.id = ?`,
    [apptId]
  );

  if (rows.length === 0 || rows[0].customer_user_id !== customerUserId) {
    const error = new Error('Không tìm thấy lịch hẹn hoặc bạn không có quyền thanh toán');
    error.statusCode = 404;
    throw error;
  }

  const appt = rows[0];
  if (appt.payment_status === 'paid') {
    const error = new Error('Lịch hẹn này đã được thanh toán trước đó');
    error.statusCode = 409;
    throw error;
  }

  if (appt.status !== 'confirmed') {
    const error = new Error('Chỉ có thể thanh toán cho lịch hẹn đã được chuyên gia xác nhận (confirmed)');
    error.statusCode = 400;
    throw error;
  }

  return appt;
}

async function previewPayment(customerUserId, appointmentId) {
  const appt = await getPayableAppointment(customerUserId, appointmentId);

  const [settings] = await db.query(
    "SELECT setting_value FROM system_settings WHERE setting_key = 'platform_fee_percent'"
  );
  const feePercent = settings.length > 0 ? Number(settings[0].setting_value) : 15;

  const amount = Math.round(Number(appt.price_per_session));
  const platformFee = Math.round(amount * (feePercent / 100));
  const expertEarning = amount - platformFee;

  return {
    appointment_id: appt.id,
    expert_name: appt.expert_name,
    service_type: appt.service_type,
    start_at: appt.start_at,
    end_at: appt.end_at,
    amount,
    platform_fee: platformFee,
    expert_earning: expertEarning,
    platform_fee_percent: feePercent
  };
}

/**
 * Tạo ảnh mã QR (PNG data URL) cho lịch hẹn confirmed chưa thanh toán (thanh toán mô phỏng).
 */
async function generatePaymentQr(customerUserId, appointmentId) {
  const appt = await getPayableAppointment(customerUserId, appointmentId);
  const amount = Math.round(Number(appt.price_per_session));
  const referenceCode = `TLS-${appt.id}`;
  const formattedAmount = amount.toLocaleString('vi-VN');
  const qrContent = `TamLy SHARE | Lịch hẹn #${appt.id} | ${formattedAmount} VND | MÔ PHỎNG`;
  const qrDataUrl = await QRCode.toDataURL(qrContent, {
    type: 'image/png',
    width: 240,
    margin: 2
  });

  return {
    appointment_id: appt.id,
    amount,
    reference_code: referenceCode,
    qr_content: qrContent,
    qr_data_url: qrDataUrl
  };
}

async function processPayment(customerUserId, appointmentId, ipAddress = '') {
  if (!isValidPositiveInt(appointmentId)) {
    const error = new Error('Mã lịch hẹn không hợp lệ');
    error.statusCode = 400;
    throw error;
  }
  const apptId = typeof appointmentId === 'number' ? appointmentId : parseInt(String(appointmentId).trim(), 10);

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT a.id, a.customer_user_id, a.status, a.expert_user_id,
              ep.price_per_session, p.id AS payment_id, p.status AS payment_status
       FROM appointments a
       JOIN expert_profiles ep ON ep.user_id = a.expert_user_id
       LEFT JOIN payments p ON p.appointment_id = a.id
       WHERE a.id = ? FOR UPDATE`,
      [apptId]
    );

    if (rows.length === 0 || rows[0].customer_user_id !== customerUserId) {
      await connection.rollback();
      const error = new Error('Không tìm thấy lịch hẹn hoặc bạn không có quyền thanh toán');
      error.statusCode = 404;
      throw error;
    }

    const appt = rows[0];
    if (appt.status !== 'confirmed') {
      await connection.rollback();
      const error = new Error('Chỉ có thể thanh toán cho lịch hẹn đã được xác nhận (confirmed)');
      error.statusCode = 400;
      throw error;
    }

    if (appt.payment_status === 'paid') {
      await connection.rollback();
      const error = new Error('Lịch hẹn này đã được thanh toán trước đó');
      error.statusCode = 409;
      throw error;
    }

    const [settings] = await connection.query(
      "SELECT setting_value FROM system_settings WHERE setting_key = 'platform_fee_percent'"
    );
    const feePercent = settings.length > 0 ? Number(settings[0].setting_value) : 15;

    const amount = Math.round(Number(appt.price_per_session));
    const platformFee = Math.round(amount * (feePercent / 100));
    const expertEarning = amount - platformFee;

    let paymentId;
    try {
      const [insertRes] = await connection.query(
        `INSERT INTO payments (appointment_id, amount, platform_fee, expert_earning, payment_method, status, paid_at)
         VALUES (?, ?, ?, ?, 'sandbox', 'paid', NOW())`,
        [apptId, amount, platformFee, expertEarning]
      );
      paymentId = insertRes.insertId;
    } catch (insertErr) {
      if (insertErr.code === 'ER_DUP_ENTRY') {
        await connection.rollback();
        const dupErr = new Error('Lịch hẹn này đã tồn tại giao dịch thanh toán');
        dupErr.statusCode = 409;
        throw dupErr;
      }
      throw insertErr;
    }

    await connection.commit();

    await logActivity(
      customerUserId,
      'pay_appointment',
      `Thanh toán sandbox lịch hẹn #${apptId}, số tiền: ${amount} VND`,
      ipAddress
    );

    return {
      id: paymentId,
      appointment_id: apptId,
      amount,
      platform_fee: platformFee,
      expert_earning: expertEarning,
      payment_method: 'sandbox',
      status: 'paid'
    };
  } catch (err) {
    if (connection) await connection.rollback().catch(() => {});
    throw err;
  } finally {
    if (connection) connection.release();
  }
}

module.exports = {
  previewPayment,
  generatePaymentQr,
  processPayment
};
