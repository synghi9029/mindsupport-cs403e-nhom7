/**
 * Dịch vụ xử lý nghiệp vụ Lịch hẹn (Appointments) dành cho Khách hàng
 */
const db = require('../config/db');
const { logActivity } = require('../utils/activityLog');

function isValidPositiveInt(val) {
  if (typeof val === 'number') return Number.isInteger(val) && val > 0;
  if (typeof val === 'string') return /^\d+$/.test(val.trim()) && Number(val.trim()) > 0;
  return false;
}

function httpError(msg, statusCode) {
  const err = new Error(msg);
  err.statusCode = statusCode;
  return err;
}

async function createAppointment(customerUserId, data, ipAddress = '') {
  if (!isValidPositiveInt(data?.slot_id)) throw httpError('Khung giờ làm việc (slot_id) không hợp lệ', 400);
  const slotId = typeof data.slot_id === 'number' ? data.slot_id : parseInt(String(data.slot_id).trim(), 10);
  const serviceType = data.service_type;
  if (!['online', 'offline'].includes(serviceType)) {
    throw httpError("Hình thức tham vấn không hợp lệ (chỉ chấp nhận 'online' hoặc 'offline')", 400);
  }

  let note = data.note !== undefined && data.note !== null ? String(data.note).trim() : null;
  if (note && note.length > 1000) throw httpError('Ghi chú không được vượt quá 1000 ký tự', 400);

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [slots] = await connection.query(
      `SELECT s.id, s.expert_user_id, s.start_at, s.end_at, s.status, ep.approval_status, u.status AS expert_user_status
       FROM availability_slots s
       JOIN expert_profiles ep ON ep.user_id = s.expert_user_id
       JOIN users u ON u.id = s.expert_user_id
       WHERE s.id = ? FOR UPDATE`,
      [slotId]
    );

    if (slots.length === 0) {
      await connection.rollback();
      throw httpError('Khung giờ làm việc không tồn tại', 404);
    }

    const slot = slots[0];
    if (slot.status !== 'available') {
      await connection.rollback();
      throw httpError('Khung giờ này đã được đặt hoặc không khả dụng', 409);
    }

    if (new Date(slot.start_at) <= new Date()) {
      await connection.rollback();
      throw httpError('Không thể đặt lịch cho khung giờ trong quá khứ', 400);
    }

    if (slot.approval_status !== 'approved' || slot.expert_user_status !== 'active') {
      await connection.rollback();
      throw httpError('Chuyên gia chưa được phê duyệt hoặc tài khoản không hoạt động', 400);
    }

    const [conflicts] = await connection.query(
      `SELECT a.id FROM appointments a
       JOIN availability_slots es ON es.id = a.slot_id
       WHERE a.customer_user_id = ? AND a.status IN ('pending', 'confirmed')
         AND es.start_at < ? AND es.end_at > ?`,
      [customerUserId, slot.end_at, slot.start_at]
    );

    if (conflicts.length > 0) {
      await connection.rollback();
      throw httpError('Bạn đã có một lịch hẹn khác trong cùng khung thời gian này', 409);
    }

    await connection.query("UPDATE availability_slots SET status = 'booked' WHERE id = ?", [slot.id]);
    const [insertRes] = await connection.query(
      `INSERT INTO appointments (customer_user_id, expert_user_id, slot_id, service_type, note, status)
       VALUES (?, ?, ?, ?, ?, 'pending')`,
      [customerUserId, slot.expert_user_id, slot.id, serviceType, note]
    );

    await connection.commit();
    const appointmentId = insertRes.insertId;
    await logActivity(customerUserId, 'book_appointment', `Đặt lịch hẹn #${appointmentId} với chuyên gia #${slot.expert_user_id}`, ipAddress);

    return {
      id: appointmentId, customer_user_id: customerUserId,
      expert_user_id: slot.expert_user_id, slot_id: slot.id,
      service_type: serviceType, note, status: 'pending'
    };
  } catch (err) {
    if (connection) await connection.rollback().catch(() => {});
    throw err;
  } finally {
    if (connection) connection.release();
  }
}

async function getMyAppointments(customerUserId) {
  const [rows] = await db.query(
    `SELECT a.id, a.slot_id, a.service_type, a.meeting_link, a.note, a.status, a.created_at, a.updated_at,
            s.start_at, s.end_at, u.full_name AS expert_name, u.avatar_url AS expert_avatar,
            ep.price_per_session,
            p.id AS payment_id, p.amount AS payment_amount, p.status AS payment_status, p.paid_at AS payment_paid_at,
            r.id AS review_id, r.rating AS review_rating, r.comment AS review_comment, r.created_at AS review_created_at
     FROM appointments a
     JOIN availability_slots s ON s.id = a.slot_id
     JOIN users u ON u.id = a.expert_user_id
     JOIN expert_profiles ep ON ep.user_id = a.expert_user_id
     LEFT JOIN payments p ON p.appointment_id = a.id
     LEFT JOIN reviews r ON r.appointment_id = a.id
     WHERE a.customer_user_id = ?
     ORDER BY a.created_at DESC`,
    [customerUserId]
  );

  return rows.map(r => {
    const isPaid = r.payment_status === 'paid';
    const canViewMeetingLink = r.service_type === 'online' && (r.status === 'confirmed' || r.status === 'completed') && isPaid;

    return {
      id: r.id, slot_id: r.slot_id, service_type: r.service_type,
      meeting_link: canViewMeetingLink ? (r.meeting_link || null) : null,
      hasMeetingLink: r.service_type === 'online' && Boolean(r.meeting_link),
      note: r.note,
      status: r.status, created_at: r.created_at, updated_at: r.updated_at,
      start_at: r.start_at, end_at: r.end_at,
      expert: { name: r.expert_name, avatar_url: r.expert_avatar, price_per_session: Number(r.price_per_session) },
      payment: r.payment_id ? { id: r.payment_id, amount: Number(r.payment_amount), status: r.payment_status, paid_at: r.payment_paid_at } : null,
      review: r.review_id ? { id: r.review_id, rating: r.review_rating, comment: r.review_comment, created_at: r.review_created_at } : null,
      canCancel: (r.status === 'pending' || r.status === 'confirmed') && !isPaid,
      canPay: r.status === 'confirmed' && !isPaid,
      canReview: r.status === 'completed' && !r.review_id
    };
  });
}

async function cancelAppointment(customerUserId, appointmentId, ipAddress = '') {
  if (!isValidPositiveInt(appointmentId)) throw httpError('Mã lịch hẹn không hợp lệ', 400);
  const apptId = typeof appointmentId === 'number' ? appointmentId : parseInt(String(appointmentId).trim(), 10);

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query(
      `SELECT a.id, a.customer_user_id, a.slot_id, a.status, p.status AS payment_status
       FROM appointments a LEFT JOIN payments p ON p.appointment_id = a.id
       WHERE a.id = ? FOR UPDATE`,
      [apptId]
    );

    if (rows.length === 0 || rows[0].customer_user_id !== customerUserId) {
      await connection.rollback();
      throw httpError('Lịch hẹn không tồn tại hoặc bạn không có quyền hủy', 404);
    }

    const appt = rows[0];
    if (appt.status !== 'pending' && appt.status !== 'confirmed') {
      await connection.rollback();
      throw httpError('Chỉ có thể hủy lịch hẹn đang ở trạng thái chờ xác nhận hoặc đã xác nhận', 400);
    }

    if (appt.payment_status === 'paid') {
      await connection.rollback();
      throw httpError('Không thể hủy lịch hẹn đã được thanh toán', 400);
    }

    await connection.query("UPDATE appointments SET status = 'cancelled' WHERE id = ?", [apptId]);
    await connection.query("UPDATE availability_slots SET status = 'available' WHERE id = ?", [appt.slot_id]);
    await connection.commit();

    await logActivity(customerUserId, 'cancel_appointment', `Khách hàng hủy lịch hẹn #${apptId}`, ipAddress);
    return { message: 'Hủy lịch hẹn thành công' };
  } catch (err) {
    if (connection) await connection.rollback().catch(() => {});
    throw err;
  } finally {
    if (connection) connection.release();
  }
}

module.exports = {
  createAppointment,
  getMyAppointments,
  cancelAppointment
};
