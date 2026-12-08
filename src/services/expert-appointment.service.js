/**
 * Dịch vụ Quản lý Lịch hẹn Chuyên gia (Expert Appointments Service)
 */
const db = require('../config/db');
const { logActivity } = require('../utils/activityLog');

function validateMeetingLink(raw) {
  if (raw === undefined || raw === null) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  if (trimmed.length > 500) {
    const error = new Error('Link phòng họp không được vượt quá 500 ký tự');
    error.statusCode = 400;
    throw error;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      const error = new Error('Link phòng họp phải sử dụng giao thức bảo mật https:// (ví dụ: https://meet.google.com/...)');
      error.statusCode = 400;
      throw error;
    }
    return parsed.toString();
  } catch (err) {
    if (err.statusCode) throw err;
    const error = new Error('Link phòng họp không hợp lệ (ví dụ: https://meet.google.com/... hoặc https://zoom.us/...)');
    error.statusCode = 400;
    throw error;
  }
}

async function getExpertAppointments({ expertUserId, status }) {
  let query = `
    SELECT 
      a.id, a.customer_user_id, a.slot_id, a.service_type, a.meeting_link, a.note, a.status, a.created_at,
      s.start_at, s.end_at,
      u.full_name AS customer_name, u.phone AS customer_phone,
      p.status AS payment_status, p.amount AS payment_amount, p.expert_earning
    FROM appointments a
    JOIN availability_slots s ON a.slot_id = s.id
    JOIN users u ON a.customer_user_id = u.id
    LEFT JOIN payments p ON a.id = p.appointment_id
    WHERE a.expert_user_id = ?
  `;
  const params = [expertUserId];

  if (status) {
    query += ' AND a.status = ?';
    params.push(status);
  }
  query += ' ORDER BY s.start_at DESC';

  const [rows] = await db.query(query, params);

  return rows.map(r => {
    const isPaid = r.payment_status === 'paid';
    const canSeePhone = r.status === 'confirmed' || r.status === 'completed';

    return {
      id: r.id,
      slot_id: r.slot_id,
      service_type: r.service_type,
      meeting_link: r.meeting_link || null,
      note: r.note,
      status: r.status,
      created_at: r.created_at,
      start_at: r.start_at,
      end_at: r.end_at,
      customer_name: r.customer_name,
      customer_phone: canSeePhone ? r.customer_phone : null,
      payment: r.payment_status ? {
        status: r.payment_status,
        amount: Number(r.payment_amount),
        expert_earning: Number(r.expert_earning)
      } : null,
      canConfirm: r.status === 'pending',
      canReject: r.status === 'pending' || (r.status === 'confirmed' && !isPaid),
      canComplete: r.status === 'confirmed' && isPaid,
      canEditMeetingLink: r.service_type === 'online' && r.status === 'confirmed'
    };
  });
}

async function updateAppointmentStatus({ appointmentId, expertUserId, newStatus, meetingLink, ipAddress = '' }) {
  const validStatuses = ['confirmed', 'completed', 'cancelled'];
  if (!validStatuses.includes(newStatus)) {
    const error = new Error('Trạng thái cập nhật không hợp lệ');
    error.statusCode = 400;
    throw error;
  }

  const normalizedMeetingLink = meetingLink !== undefined ? validateMeetingLink(meetingLink) : undefined;

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT a.id, a.expert_user_id, a.slot_id, a.service_type, a.status, a.customer_user_id, p.status AS payment_status
       FROM appointments a
       LEFT JOIN payments p ON a.id = p.appointment_id
       WHERE a.id = ? FOR UPDATE`,
      [appointmentId]
    );

    if (rows.length === 0 || rows[0].expert_user_id !== expertUserId) {
      const error = new Error('Không tìm thấy lịch hẹn hoặc bạn không có quyền truy cập');
      error.statusCode = 404;
      throw error;
    }

    const appt = rows[0];
    const isPaid = appt.payment_status === 'paid';

    if (appt.status === 'pending' && newStatus === 'confirmed') {
      const linkToSave = appt.service_type === 'online' && normalizedMeetingLink !== undefined
        ? normalizedMeetingLink
        : null;
      await connection.query(
        'UPDATE appointments SET status = ?, meeting_link = COALESCE(?, meeting_link), updated_at = NOW() WHERE id = ?',
        ['confirmed', linkToSave, appointmentId]
      );
      await logActivity({
        userId: expertUserId,
        action: 'confirm_appointment',
        details: `Chuyên gia xác nhận lịch hẹn #${appointmentId}`,
        ipAddress,
        connection
      });
    } else if (appt.status === 'pending' && newStatus === 'cancelled') {
      await connection.query('UPDATE appointments SET status = ?, updated_at = NOW() WHERE id = ?', ['cancelled', appointmentId]);
      await connection.query('UPDATE availability_slots SET status = ? WHERE id = ?', ['available', appt.slot_id]);
      await logActivity({
        userId: expertUserId,
        action: 'reject_appointment',
        details: `Chuyên gia từ chối lịch hẹn #${appointmentId}`,
        ipAddress,
        connection
      });
    } else if (appt.status === 'confirmed' && newStatus === 'completed') {
      if (!isPaid) {
        const error = new Error('Chỉ có thể hoàn thành lịch hẹn sau khi khách hàng đã thanh toán thành công');
        error.statusCode = 400;
        throw error;
      }
      await connection.query('UPDATE appointments SET status = ?, updated_at = NOW() WHERE id = ?', ['completed', appointmentId]);
      await logActivity({
        userId: expertUserId,
        action: 'complete_appointment',
        details: `Chuyên gia hoàn thành buổi tham vấn #${appointmentId}`,
        ipAddress,
        connection
      });
    } else if (appt.status === 'confirmed' && newStatus === 'cancelled') {
      if (isPaid) {
        const error = new Error('Không thể hủy lịch hẹn đã được thanh toán');
        error.statusCode = 400;
        throw error;
      }
      await connection.query('UPDATE appointments SET status = ?, updated_at = NOW() WHERE id = ?', ['cancelled', appointmentId]);
      await connection.query('UPDATE availability_slots SET status = ? WHERE id = ?', ['available', appt.slot_id]);
      await logActivity({
        userId: expertUserId,
        action: 'reject_appointment',
        details: `Chuyên gia hủy lịch hẹn chưa thanh toán #${appointmentId}`,
        ipAddress,
        connection
      });
    } else {
      const error = new Error(`Không thể chuyển trạng thái từ "${appt.status}" sang "${newStatus}"`);
      error.statusCode = 400;
      throw error;
    }

    await connection.commit();
    return { id: appointmentId, status: newStatus, message: 'Cập nhật trạng thái lịch hẹn thành công' };
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

async function updateMeetingLink({ appointmentId, expertUserId, meetingLink, ipAddress = '' }) {
  const normalizedLink = validateMeetingLink(meetingLink);

  const [rows] = await db.query(
    'SELECT id, expert_user_id, service_type, status FROM appointments WHERE id = ?',
    [appointmentId]
  );

  if (rows.length === 0 || rows[0].expert_user_id !== expertUserId) {
    const error = new Error('Không tìm thấy lịch hẹn hoặc bạn không có quyền truy cập');
    error.statusCode = 404;
    throw error;
  }

  const appt = rows[0];
  if (appt.service_type !== 'online') {
    const error = new Error('Chỉ lịch hẹn tham vấn trực tuyến (Online) mới hỗ trợ link phòng họp');
    error.statusCode = 400;
    throw error;
  }
  if (appt.status !== 'confirmed') {
    const error = new Error('Chỉ có thể cập nhật link phòng họp cho lịch hẹn đang ở trạng thái Đã xác nhận');
    error.statusCode = 400;
    throw error;
  }

  await db.query(
    'UPDATE appointments SET meeting_link = ?, updated_at = NOW() WHERE id = ?',
    [normalizedLink, appointmentId]
  );
  await logActivity(
    expertUserId,
    'update_meeting_link',
    `Cập nhật link phòng họp trực tuyến cho lịch hẹn #${appointmentId}`,
    ipAddress
  );

  return {
    id: appointmentId,
    meeting_link: normalizedLink,
    message: normalizedLink ? 'Đã lưu link phòng họp trực tuyến' : 'Đã xóa link phòng họp trực tuyến'
  };
}

module.exports = {
  getExpertAppointments,
  updateAppointmentStatus,
  updateMeetingLink
};
