/**
 * Tiện ích ghi nhật ký hoạt động hệ thống vào bảng activity_logs
 */
const db = require('../config/db');

/**
 * Ghi nhật ký hành động người dùng
 * @param {number|null} userId - ID người dùng thực hiện (null nếu chưa đăng nhập)
 * @param {string} action - Tên hành động (register, login, logout...)
 * @param {string|object} details - Chi tiết hành động
 * @param {string} ipAddress - Địa chỉ IP của client
 */
async function logActivity(userId, action, details = '', ipAddress = '') {
  try {
    let uId = userId;
    let act = action;
    let det = details;
    let ip = ipAddress;

    if (typeof userId === 'object' && userId !== null) {
      uId = userId.userId;
      act = userId.action;
      det = userId.details || '';
      ip = userId.ipAddress || '';
    }

    const detailsStr = typeof det === 'object' ? JSON.stringify(det) : String(det);
    const sql = `
      INSERT INTO activity_logs (user_id, action, details, ip_address, occurred_at)
      VALUES (?, ?, ?, ?, NOW())
    `;
    await db.query(sql, [uId || null, act, detailsStr, ip || '127.0.0.1']);
  } catch (err) {
    // Không làm gián đoạn luồng nghiệp vụ chính nếu ghi log thất bại
    console.error('Lỗi ghi activity log:', err.message);
  }
}

module.exports = {
  logActivity
};
