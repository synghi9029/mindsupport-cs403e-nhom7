/**
 * Dịch vụ Quản lý Khung giờ làm việc (Availability Slots Service)
 * Dành riêng cho Chuyên gia tư vấn
 */
const db = require('../config/db');

function formatDateTimeSql(d) {
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

async function getExpertSlots(expertUserId) {
  const query = `
    SELECT s.id, s.start_at, s.end_at, s.status, s.created_at,
           a.id AS appointment_id, a.status AS appointment_status,
           a.service_type, a.note AS appointment_note, u.full_name AS customer_name
    FROM availability_slots s
    LEFT JOIN appointments a ON s.id = a.slot_id
    LEFT JOIN users u ON a.customer_user_id = u.id
    WHERE s.expert_user_id = ? AND s.start_at >= CURDATE()
    ORDER BY s.start_at ASC`;
  const [rows] = await db.query(query, [expertUserId]);

  return rows.map(r => ({
    id: r.id, start_at: r.start_at, end_at: r.end_at, status: r.status, created_at: r.created_at,
    appointment: r.appointment_id ? {
      id: r.appointment_id, status: r.appointment_status, service_type: r.service_type,
      customer_name: r.customer_name, note: r.appointment_note
    } : null
  }));
}

function validateSlotItem(slot) {
  if (!slot || !slot.start_at || !slot.end_at) {
    const error = new Error('Mỗi khung giờ phải có start_at và end_at');
    error.statusCode = 400;
    throw error;
  }
  const start = new Date(slot.start_at);
  const end = new Date(slot.end_at);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    const error = new Error('Định dạng thời gian không hợp lệ');
    error.statusCode = 400;
    throw error;
  }
  if (end <= start) {
    const error = new Error('Thời gian kết thúc phải lớn hơn thời gian bắt đầu');
    error.statusCode = 400;
    throw error;
  }
  const durationMinutes = (end.getTime() - start.getTime()) / (60 * 1000);
  if (durationMinutes < 30 || durationMinutes > 180) {
    const error = new Error('Thời lượng khung giờ phải từ 30 đến 180 phút');
    error.statusCode = 400;
    throw error;
  }
  const now = new Date();
  if (start <= now) {
    const error = new Error('Thời gian bắt đầu phải ở thời điểm tương lai');
    error.statusCode = 400;
    throw error;
  }
  const maxFuture = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
  if (start > maxFuture) {
    const error = new Error('Thời gian bắt đầu không được vượt quá 60 ngày tới');
    error.statusCode = 400;
    throw error;
  }
  return { start, end };
}

async function createBatchSlots(expertUserId, rawSlots) {
  if (!Array.isArray(rawSlots) || rawSlots.length === 0) {
    const error = new Error('Danh sách khung giờ không được để trống');
    error.statusCode = 400;
    throw error;
  }
  if (rawSlots.length > 20) {
    const error = new Error('Tối đa tạo 20 khung giờ trong một lần');
    error.statusCode = 400;
    throw error;
  }

  const validated = rawSlots.map(validateSlotItem);
  validated.sort((a, b) => a.start.getTime() - b.start.getTime());
  for (let i = 1; i < validated.length; i++) {
    if (validated[i].start < validated[i - 1].end) {
      const error = new Error('Có khung giờ bị trùng lấn với nhau trong danh sách gửi lên');
      error.statusCode = 409;
      throw error;
    }
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [existing] = await connection.query(
      `SELECT id, start_at, end_at FROM availability_slots 
       WHERE expert_user_id = ? AND end_at > NOW()`,
      [expertUserId]
    );

    for (const v of validated) {
      const overlap = existing.some(ex => {
        const exStart = new Date(String(ex.start_at).replace(' ', 'T'));
        const exEnd = new Date(String(ex.end_at).replace(' ', 'T'));
        return v.start < exEnd && v.end > exStart;
      });
      if (overlap) {
        const error = new Error('Khung giờ bị trùng lấn với lịch làm việc đã có của bạn');
        error.statusCode = 409;
        throw error;
      }
    }

    const insertValues = validated.map(v => [expertUserId, formatDateTimeSql(v.start), formatDateTimeSql(v.end), 'available']);
    const [insertRes] = await connection.query('INSERT INTO availability_slots (expert_user_id, start_at, end_at, status) VALUES ?', [insertValues]);
    await connection.commit();

    const ids = Array.from({ length: validated.length }, (_, i) => insertRes.insertId + i);
    return { count: validated.length, ids, message: `Tạo thành công ${validated.length} khung giờ làm việc` };
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

async function updateSlotStatus(expertUserId, slotId, status) {
  if (status !== 'available' && status !== 'locked') {
    const error = new Error('Trạng thái chỉ có thể là available hoặc locked');
    error.statusCode = 400;
    throw error;
  }
  const [slots] = await db.query('SELECT * FROM availability_slots WHERE id = ? AND expert_user_id = ?', [slotId, expertUserId]);
  if (slots.length === 0) {
    const error = new Error('Không tìm thấy khung giờ');
    error.statusCode = 404;
    throw error;
  }
  if (slots[0].status === 'booked') {
    const error = new Error('Không thể thay đổi trạng thái khung giờ đã được đặt');
    error.statusCode = 409;
    throw error;
  }
  await db.query('UPDATE availability_slots SET status = ? WHERE id = ?', [status, slotId]);
  return { id: slotId, status, message: `Đã ${status === 'locked' ? 'khóa' : 'mở khóa'} khung giờ thành công` };
}

async function deleteSlot(expertUserId, slotId) {
  const [slots] = await db.query('SELECT * FROM availability_slots WHERE id = ? AND expert_user_id = ?', [slotId, expertUserId]);
  if (slots.length === 0) {
    const error = new Error('Không tìm thấy khung giờ');
    error.statusCode = 404;
    throw error;
  }
  if (slots[0].status === 'booked') {
    const error = new Error('Không thể xóa khung giờ đã được đặt');
    error.statusCode = 409;
    throw error;
  }
  const [appts] = await db.query('SELECT id FROM appointments WHERE slot_id = ? LIMIT 1', [slotId]);
  if (appts.length > 0) {
    const error = new Error('Khung giờ này đã từng được đặt lịch hẹn. Vui lòng sử dụng tính năng "Khóa" thay vì xóa để bảo toàn dữ liệu lịch sử.');
    error.statusCode = 409;
    throw error;
  }
  await db.query('DELETE FROM availability_slots WHERE id = ?', [slotId]);
  return { message: 'Đã xóa khung giờ thành công' };
}

module.exports = {
  getExpertSlots,
  createBatchSlots,
  updateSlotStatus,
  deleteSlot
};
