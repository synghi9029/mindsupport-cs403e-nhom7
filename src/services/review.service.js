/**
 * Dịch vụ Đánh giá chuyên gia (Reviews Service)
 */
const db = require('../config/db');
const { logActivity } = require('../utils/activityLog');

function isValidPositiveInt(val) {
  if (typeof val === 'number') return Number.isInteger(val) && val > 0;
  if (typeof val === 'string') return /^\d+$/.test(val.trim()) && Number(val.trim()) > 0;
  return false;
}

function isValidRating(val) {
  if (typeof val === 'number') return Number.isInteger(val) && val >= 1 && val <= 5;
  if (typeof val === 'string' && /^[1-5]$/.test(val.trim())) return true;
  return false;
}

async function createReview(customerUserId, data, ipAddress = '') {
  if (!isValidPositiveInt(data?.appointment_id)) {
    const error = new Error('Mã lịch hẹn (appointment_id) không hợp lệ');
    error.statusCode = 400;
    throw error;
  }
  const appointmentId = typeof data.appointment_id === 'number' ? data.appointment_id : parseInt(String(data.appointment_id).trim(), 10);

  if (!isValidRating(data?.rating)) {
    const error = new Error('Điểm đánh giá (rating) phải là số nguyên từ 1 đến 5');
    error.statusCode = 400;
    throw error;
  }
  const rating = typeof data.rating === 'number' ? data.rating : parseInt(String(data.rating).trim(), 10);

  let comment = data?.comment !== undefined && data?.comment !== null ? String(data.comment).trim() : '';
  if (comment.length > 1000) {
    const error = new Error('Nhận xét không được vượt quá 1000 ký tự');
    error.statusCode = 400;
    throw error;
  }

  const [appts] = await db.query(
    'SELECT id, customer_user_id, expert_user_id, status FROM appointments WHERE id = ?',
    [appointmentId]
  );

  if (appts.length === 0 || appts[0].customer_user_id !== customerUserId) {
    const error = new Error('Không tìm thấy lịch hẹn hoặc bạn không có quyền đánh giá');
    error.statusCode = 404;
    throw error;
  }

  const appt = appts[0];
  if (appt.status !== 'completed') {
    const error = new Error('Chỉ có thể đánh giá lịch hẹn đã hoàn thành');
    error.statusCode = 400;
    throw error;
  }

  const [existingReviews] = await db.query('SELECT id FROM reviews WHERE appointment_id = ?', [appointmentId]);
  if (existingReviews.length > 0) {
    const error = new Error('Lịch hẹn này đã được đánh giá trước đó');
    error.statusCode = 409;
    throw error;
  }

  const [insertRes] = await db.query(
    'INSERT INTO reviews (appointment_id, customer_user_id, expert_user_id, rating, comment) VALUES (?, ?, ?, ?, ?)',
    [appointmentId, customerUserId, appt.expert_user_id, rating, comment]
  );

  await logActivity(
    customerUserId,
    'create_review',
    `Đánh giá chuyên gia #${appt.expert_user_id} (${rating} sao) cho lịch #${appointmentId}`,
    ipAddress
  );

  return {
    id: insertRes.insertId,
    appointment_id: appointmentId,
    expert_user_id: appt.expert_user_id,
    customer_user_id: customerUserId,
    rating,
    comment
  };
}

async function getMyReviews(customerUserId) {
  const [rows] = await db.query(
    `SELECT r.id, r.appointment_id, r.expert_user_id, r.rating, r.comment, r.created_at, r.updated_at,
            u.full_name AS expert_name, u.avatar_url AS expert_avatar, ep.specialty AS expert_specialty
     FROM reviews r
     JOIN users u ON u.id = r.expert_user_id
     JOIN expert_profiles ep ON ep.user_id = r.expert_user_id
     WHERE r.customer_user_id = ?
     ORDER BY r.created_at DESC`,
    [customerUserId]
  );

  return rows.map(r => ({
    id: r.id,
    appointment_id: r.appointment_id,
    rating: r.rating,
    comment: r.comment,
    created_at: r.created_at,
    updated_at: r.updated_at,
    expert: {
      id: r.expert_user_id,
      name: r.expert_name,
      avatar_url: r.expert_avatar,
      specialty: r.expert_specialty
    }
  }));
}

async function updateReview(customerUserId, reviewId, data, ipAddress = '') {
  if (!isValidPositiveInt(reviewId)) {
    const error = new Error('Mã đánh giá không hợp lệ');
    error.statusCode = 400;
    throw error;
  }
  const revId = typeof reviewId === 'number' ? reviewId : parseInt(String(reviewId).trim(), 10);

  if (!isValidRating(data?.rating)) {
    const error = new Error('Điểm đánh giá (rating) phải là số nguyên từ 1 đến 5');
    error.statusCode = 400;
    throw error;
  }
  const rating = typeof data.rating === 'number' ? data.rating : parseInt(String(data.rating).trim(), 10);

  let comment = data?.comment !== undefined && data?.comment !== null ? String(data.comment).trim() : '';
  if (comment.length > 1000) {
    const error = new Error('Nhận xét không được vượt quá 1000 ký tự');
    error.statusCode = 400;
    throw error;
  }

  const [reviews] = await db.query('SELECT id, customer_user_id FROM reviews WHERE id = ?', [revId]);
  if (reviews.length === 0 || reviews[0].customer_user_id !== customerUserId) {
    const error = new Error('Không tìm thấy đánh giá hoặc bạn không có quyền chỉnh sửa');
    error.statusCode = 404;
    throw error;
  }

  await db.query('UPDATE reviews SET rating = ?, comment = ?, updated_at = NOW() WHERE id = ?', [rating, comment, revId]);
  await logActivity(customerUserId, 'update_review', `Cập nhật đánh giá #${revId} (${rating} sao)`, ipAddress);

  return { id: revId, rating, comment };
}

async function deleteReview(customerUserId, reviewId, ipAddress = '') {
  if (!isValidPositiveInt(reviewId)) {
    const error = new Error('Mã đánh giá không hợp lệ');
    error.statusCode = 400;
    throw error;
  }
  const revId = typeof reviewId === 'number' ? reviewId : parseInt(String(reviewId).trim(), 10);

  const [reviews] = await db.query('SELECT id, customer_user_id FROM reviews WHERE id = ?', [revId]);
  if (reviews.length === 0 || reviews[0].customer_user_id !== customerUserId) {
    const error = new Error('Không tìm thấy đánh giá hoặc bạn không có quyền xóa');
    error.statusCode = 404;
    throw error;
  }

  await db.query('DELETE FROM reviews WHERE id = ?', [revId]);
  await logActivity(customerUserId, 'delete_review', `Xóa đánh giá #${revId}`, ipAddress);

  return { message: 'Xóa đánh giá thành công' };
}

module.exports = {
  createReview,
  getMyReviews,
  updateReview,
  deleteReview
};
