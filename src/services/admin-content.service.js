/**
 * Service quản lý bài viết và tin nhắn liên hệ cho Quản trị viên
 */
const db = require('../config/db');
const { logActivity } = require('../utils/activityLog');

/**
 * Lấy danh sách bài viết theo trạng thái duyệt
 */
async function getPosts({ status = 'pending' } = {}) {
  let sql = `
    SELECT 
      p.id, p.author_id, p.title, p.category, p.summary, p.content, 
      p.cover_image, p.status, p.reviewed_by, p.reviewed_at, p.rejection_reason, p.created_at,
      u.full_name AS author_name, u.email AS author_email,
      r.full_name AS reviewer_name
    FROM posts p
    JOIN users u ON p.author_id = u.id
    LEFT JOIN users r ON p.reviewed_by = r.id
  `;
  const params = [];
  if (status && status !== 'all') {
    sql += ` WHERE p.status = ?`;
    params.push(status);
  }
  sql += ` ORDER BY p.created_at DESC`;
  const [rows] = await db.query(sql, params);
  return rows;
}

/**
 * Duyệt hoặc từ chối bài viết
 */
async function reviewPost({ postId, status, reason, adminId, ipAddress }) {
  const numericId = parseInt(postId, 10);
  if (isNaN(numericId) || numericId <= 0) {
    const err = new Error('ID bài viết không hợp lệ');
    err.status = 400;
    throw err;
  }
  if (!['approved', 'rejected'].includes(status)) {
    const err = new Error('Trạng thái bài viết chỉ có thể là approved hoặc rejected');
    err.status = 400;
    throw err;
  }

  const [existing] = await db.query('SELECT id, status, title FROM posts WHERE id = ?', [numericId]);
  if (!existing || existing.length === 0) {
    const err = new Error('Bài viết không tồn tại');
    err.status = 404;
    throw err;
  }

  const reasonVal = (status === 'rejected' && reason) ? reason.trim() : null;
  await db.query(
    'UPDATE posts SET status = ?, reviewed_by = ?, reviewed_at = NOW(), rejection_reason = ? WHERE id = ?',
    [status, adminId, reasonVal, numericId]
  );

  await logActivity(
    adminId,
    'post_review',
    { post_id: numericId, old_status: existing[0].status, new_status: status, reason: reason || null },
    ipAddress
  );

  return { id: numericId, status, reviewed_by: adminId };
}

/**
 * Lấy danh sách tin nhắn liên hệ
 */
async function getMessages({ status } = {}) {
  let sql = `
    SELECT cm.*, u.full_name AS user_full_name, u.email AS user_email
    FROM contact_messages cm
    LEFT JOIN users u ON cm.user_id = u.id
  `;
  const params = [];
  if (status && ['pending', 'replied'].includes(status)) {
    sql += ` WHERE cm.status = ?`;
    params.push(status);
  }
  sql += ` ORDER BY cm.created_at DESC`;
  const [rows] = await db.query(sql, params);
  return rows;
}

/**
 * Đánh dấu tin nhắn liên hệ đã phản hồi
 */
async function markMessageReplied({ messageId, adminId, ipAddress }) {
  const numericId = parseInt(messageId, 10);
  if (isNaN(numericId) || numericId <= 0) {
    const err = new Error('ID tin nhắn không hợp lệ');
    err.status = 400;
    throw err;
  }

  const [existing] = await db.query('SELECT id, status FROM contact_messages WHERE id = ?', [numericId]);
  if (!existing || existing.length === 0) {
    const err = new Error('Tin nhắn không tồn tại');
    err.status = 404;
    throw err;
  }

  await db.query("UPDATE contact_messages SET status = 'replied' WHERE id = ?", [numericId]);

  await logActivity(adminId, 'contact_message_replied', { message_id: numericId }, ipAddress);
  return { id: numericId, status: 'replied' };
}

module.exports = {
  getPosts,
  reviewPost,
  getMessages,
  markMessageReplied
};
