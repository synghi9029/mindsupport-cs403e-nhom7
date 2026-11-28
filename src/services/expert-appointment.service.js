/**
 * Dịch vụ Quản lý Lịch hẹn Chuyên gia (Expert Appointments Service)
 */
const db = require('../config/db');
const { logActivity } = require('../utils/activityLog');

async function getExpertAppointments({ expertUserId, status }) {
  let query = `
    SELECT 
      a.id, a.customer_user_id, a.slot_id, a.service_type, a.note, a.status, a.created_at,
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
      canComplete: r.status === 'confirmed' && isPaid
    };
  });
}

async function updateAppointmentStatus({ appointmentId, expertUserId, newStatus, ipAddress = '' }) {
  const validStatuses = ['confirmed', 'completed', 'cancelled'];
  if (!validStatuses.includes(newStatus)) {
    const error = new Error('Trạng thái cập nhật không hợp lệ');
    error.statusCode = 400;
    throw error;
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT a.id, a.expert_user_id, a.slot_id, a.status, a.customer_user_id, p.status AS payment_status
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
      await connection.query('UPDATE appointments SET status = ?, updated_at = NOW() WHERE id = ?', ['confirmed', appointmentId]);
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

module.exports = {
  getExpertAppointments,
  updateAppointmentStatus
};
