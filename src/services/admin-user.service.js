/**
 * Service quản lý người dùng và duyệt chuyên gia cho Quản trị viên
 */
const db = require('../config/db');
const { logActivity } = require('../utils/activityLog');

/**
 * Lấy danh sách người dùng hệ thống (không bao gồm password_hash)
 */
async function getUsers({ role, status, q } = {}) {
  let sql = `
    SELECT id, email, role, status, full_name, phone, avatar_url, created_at, updated_at
    FROM users
    WHERE 1=1
  `;
  const params = [];

  if (role && ['customer', 'expert', 'admin'].includes(role)) {
    sql += ` AND role = ?`;
    params.push(role);
  }
  if (status && ['active', 'locked'].includes(status)) {
    sql += ` AND status = ?`;
    params.push(status);
  }
  if (q && q.trim()) {
    sql += ` AND (full_name LIKE ? OR email LIKE ? OR phone LIKE ?)`;
    const pattern = `%${q.trim()}%`;
    params.push(pattern, pattern, pattern);
  }

  sql += ` ORDER BY id ASC`;
  const [rows] = await db.query(sql, params);
  return rows;
}

/**
 * Cập nhật trạng thái người dùng (active / locked)
 */
async function updateUserStatus({ targetId, status, currentAdminId, ipAddress }) {
  const numericId = parseInt(targetId, 10);
  if (isNaN(numericId) || numericId <= 0) {
    const err = new Error('ID người dùng không hợp lệ');
    err.status = 400;
    throw err;
  }

  if (!['active', 'locked'].includes(status)) {
    const err = new Error('Trạng thái người dùng chỉ có thể là active hoặc locked');
    err.status = 400;
    throw err;
  }

  if (numericId === currentAdminId) {
    const err = new Error('Không thể tự khóa tài khoản của chính mình');
    err.status = 400;
    throw err;
  }

  const [users] = await db.query('SELECT id, role, status FROM users WHERE id = ?', [numericId]);
  if (!users || users.length === 0) {
    const err = new Error('Người dùng không tồn tại');
    err.status = 404;
    throw err;
  }

  const targetUser = users[0];
  if (targetUser.role === 'admin') {
    const err = new Error('Không thể thay đổi trạng thái của quản trị viên khác');
    err.status = 400;
    throw err;
  }

  await db.query('UPDATE users SET status = ? WHERE id = ?', [status, numericId]);

  const logAction = status === 'locked' ? 'lock_user' : 'unlock_user';
  await logActivity(
    currentAdminId,
    logAction,
    { target_user_id: numericId, old_status: targetUser.status, new_status: status },
    ipAddress
  );

  return { id: numericId, status };
}

/**
 * Lấy danh sách hồ sơ chuyên gia theo trạng thái duyệt
 */
async function getExperts({ approval_status = 'pending' } = {}) {
  let sql = `
    SELECT 
      e.id AS profile_id,
      e.user_id,
      e.specialty,
      e.experience_years,
      e.bio,
      e.qualifications,
      e.price_per_session,
      e.approval_status,
      e.rejection_reason,
      e.created_at,
      u.full_name,
      u.email,
      u.phone,
      u.avatar_url,
      u.status AS user_status
    FROM expert_profiles e
    JOIN users u ON e.user_id = u.id
  `;
  const params = [];

  if (approval_status && approval_status !== 'all') {
    sql += ` WHERE e.approval_status = ?`;
    params.push(approval_status);
  }

  sql += ` ORDER BY e.created_at DESC`;
  const [rows] = await db.query(sql, params);
  return rows;
}

/**
 * Duyệt hoặc từ chối chuyên gia
 */
async function updateExpertApproval({ expertId, approval_status, reason, adminId, ipAddress }) {
  const numericId = parseInt(expertId, 10);
  if (isNaN(numericId) || numericId <= 0) {
    const err = new Error('ID chuyên gia không hợp lệ');
    err.status = 400;
    throw err;
  }

  if (!['approved', 'rejected'].includes(approval_status)) {
    const err = new Error('Trạng thái duyệt chỉ có thể là approved hoặc rejected');
    err.status = 400;
    throw err;
  }
  if (reason && typeof reason === 'string' && reason.length > 500) {
    const err = new Error('Lý do từ chối không được vượt quá 500 ký tự');
    err.status = 400;
    throw err;
  }

  const [userCheck] = await db.query('SELECT id, role FROM users WHERE id = ?', [numericId]);
  if (userCheck.length > 0 && userCheck[0].role !== 'expert') {
    const err = new Error('Người dùng không phải chuyên gia');
    err.status = 404;
    throw err;
  }

  const [rows] = await db.query(
    `SELECT e.id AS profile_id, e.user_id, e.approval_status, u.role, u.full_name 
     FROM expert_profiles e 
     JOIN users u ON e.user_id = u.id 
     WHERE u.id = ? OR e.id = ?`,
    [numericId, numericId]
  );

  if (!rows || rows.length === 0 || rows[0].role !== 'expert') {
    const err = new Error('Chuyên gia không tồn tại');
    err.status = 404;
    throw err;
  }

  const expert = rows[0];
  const reasonVal = (approval_status === 'rejected' && reason) ? reason.trim() : null;
  await db.query('UPDATE expert_profiles SET approval_status = ?, rejection_reason = ? WHERE user_id = ?', [
    approval_status,
    reasonVal,
    expert.user_id
  ]);

  const logAction = approval_status === 'approved' ? 'approve_expert' : 'reject_expert';
  await logActivity(
    adminId,
    logAction,
    {
      expert_user_id: expert.user_id,
      old_status: expert.approval_status,
      new_status: approval_status,
      reason: reason ? reason.trim() : null
    },
    ipAddress
  );

  return {
    user_id: expert.user_id,
    profile_id: expert.profile_id,
    approval_status
  };
}

module.exports = {
  getUsers,
  updateUserStatus,
  getExperts,
  updateExpertApproval
};
