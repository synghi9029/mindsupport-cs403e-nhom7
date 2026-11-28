/**
 * Service quản lý cài đặt hệ thống và nhật ký kiểm toán cho Quản trị viên
 */
const db = require('../config/db');
const { logActivity } = require('../utils/activityLog');

const ALLOWED_SETTING_KEYS = [
  'platform_fee_percent',
  'contact_email',
  'site_name',
  'site_description'
];

/**
 * Lấy toàn bộ cấu hình hệ thống
 */
async function getSettings() {
  const [rows] = await db.query(
    'SELECT setting_key, setting_value, description, updated_at FROM system_settings ORDER BY setting_key ASC'
  );
  return rows;
}

/**
 * Cập nhật một thiết lập cấu hình trong danh sách cho phép
 */
async function updateSetting({ key, value, adminId, ipAddress }) {
  if (!ALLOWED_SETTING_KEYS.includes(key)) {
    const err = new Error('Khóa cấu hình không tồn tại hoặc không được phép sửa đổi');
    err.status = 404;
    throw err;
  }

  const strVal = String(value !== undefined && value !== null ? value : '').trim();

  if (key === 'platform_fee_percent') {
    const num = Number(strVal);
    if (isNaN(num) || num < 0 || num > 50) {
      const err = new Error('Phần trăm phí nền tảng phải là số từ 0 đến 50');
      err.status = 400;
      throw err;
    }
  } else if (key === 'contact_email') {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(strVal)) {
      const err = new Error('Email liên hệ không đúng định dạng');
      err.status = 400;
      throw err;
    }
  } else if (key === 'site_name') {
    if (!strVal || strVal.length > 255) {
      const err = new Error('Tên trang web không được để trống và tối đa 255 ký tự');
      err.status = 400;
      throw err;
    }
  } else if (key === 'site_description') {
    if (strVal.length > 500) {
      const err = new Error('Mô tả trang web tối đa 500 ký tự');
      err.status = 400;
      throw err;
    }
  }

  await db.query('UPDATE system_settings SET setting_value = ? WHERE setting_key = ?', [strVal, key]);

  await logActivity(adminId, 'update_setting', { setting_key: key, new_value: strVal }, ipAddress);
  return { setting_key: key, setting_value: strVal };
}

/**
 * Truy vấn nhật ký hoạt động hệ thống kèm phân trang và lọc
 */
async function getLogs({ user_id, action, from, to, page = 1, limit = 20 } = {}) {
  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
  const safePage = Math.max(parseInt(page, 10) || 1, 1);
  const offset = (safePage - 1) * safeLimit;

  let whereSql = ' WHERE 1=1';
  const params = [];

  if (user_id) {
    whereSql += ' AND al.user_id = ?';
    params.push(parseInt(user_id, 10));
  }
  if (action && action.trim()) {
    whereSql += ' AND al.action = ?';
    params.push(action.trim());
  }
  if (from && from.trim()) {
    whereSql += ' AND al.occurred_at >= ?';
    params.push(from.trim());
  }
  if (to && to.trim()) {
    whereSql += ' AND al.occurred_at <= ?';
    params.push(to.trim().length === 10 ? `${to.trim()} 23:59:59` : to.trim());
  }

  const [countRows] = await db.query(`SELECT COUNT(*) AS total FROM activity_logs al ${whereSql}`, params);
  const total = countRows[0]?.total || 0;

  const dataSql = `
    SELECT 
      al.id, al.user_id, al.action, al.details, al.ip_address, al.occurred_at,
      u.full_name AS user_name, u.email AS user_email, u.role AS user_role
    FROM activity_logs al
    LEFT JOIN users u ON al.user_id = u.id
    ${whereSql}
    ORDER BY al.id DESC
    LIMIT ? OFFSET ?
  `;

  const [rows] = await db.query(dataSql, [...params, safeLimit, offset]);

  return {
    data: rows,
    pagination: {
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.ceil(total / safeLimit) || 1
    }
  };
}

module.exports = {
  getSettings,
  updateSetting,
  getLogs
};
