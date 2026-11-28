/**
 * Service xử lý dữ liệu chuyên gia công khai (Expert Service)
 * Sử dụng parameterized query ?, chỉ truy xuất chuyên gia đã được duyệt (approved) và active
 */
const db = require('../config/db');

/**
 * Lấy danh sách chuyên gia công khai
 * @param {object} params - { q, specialty, min_exp, limit, offset }
 */
async function getPublicExperts({ q = '', specialty = '', min_exp = '', limit = 20, offset = 0 } = {}) {
  // Đảm bảo giới hạn limit tối đa 50 và offset không âm
  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 50);
  const safeOffset = Math.max(parseInt(offset, 10) || 0, 0);

  let whereClause = `
    WHERE e.approval_status = 'approved' 
      AND u.status = 'active'
  `;
  const queryParams = [];

  if (q && q.trim()) {
    whereClause += ` AND (u.full_name LIKE ? OR e.specialty LIKE ?)`;
    const searchPattern = `%${q.trim()}%`;
    queryParams.push(searchPattern, searchPattern);
  }

  if (specialty && String(specialty).trim()) {
    whereClause += ` AND e.specialty LIKE ?`;
    queryParams.push(`%${String(specialty).trim()}%`);
  }

  if (min_exp !== undefined && min_exp !== null && String(min_exp).trim() !== '') {
    const minExpNum = parseInt(min_exp, 10);
    if (!Number.isNaN(minExpNum) && minExpNum > 0) {
      whereClause += ` AND e.experience_years >= ?`;
      queryParams.push(minExpNum);
    }
  }

  const sql = `
    SELECT 
      u.id,
      u.full_name,
      u.avatar_url,
      e.specialty,
      e.experience_years,
      e.bio,
      e.qualifications,
      e.price_per_session,
      COALESCE(ROUND(AVG(r.rating), 1), 0) AS rating_avg,
      COUNT(r.id) AS rating_count
    FROM expert_profiles e
    JOIN users u ON e.user_id = u.id
    LEFT JOIN reviews r ON r.expert_user_id = u.id
    ${whereClause}
    GROUP BY u.id, e.id
    ORDER BY u.id ASC
    LIMIT ? OFFSET ?
  `;

  queryParams.push(safeLimit, safeOffset);
  const [rows] = await db.query(sql, queryParams);

  // Đếm tổng số bản ghi thỏa mãn điều kiện tìm kiếm
  const countSql = `
    SELECT COUNT(DISTINCT u.id) AS total
    FROM expert_profiles e
    JOIN users u ON e.user_id = u.id
    ${whereClause}
  `;
  const [countRows] = await db.query(countSql, queryParams.slice(0, queryParams.length - 2));
  const total = countRows[0]?.total || 0;

  return {
    experts: rows.map(exp => ({
      ...exp,
      price_per_session: parseFloat(exp.price_per_session),
      rating_avg: parseFloat(exp.rating_avg),
      rating_count: parseInt(exp.rating_count, 10)
    })),
    total,
    limit: safeLimit,
    offset: safeOffset
  };
}

/**
 * Lấy chi tiết một chuyên gia công khai theo ID
 */
async function getPublicExpertById(expertId) {
  const sql = `
    SELECT 
      u.id,
      u.full_name,
      u.avatar_url,
      e.specialty,
      e.experience_years,
      e.bio,
      e.qualifications,
      e.price_per_session,
      COALESCE(ROUND(AVG(r.rating), 1), 0) AS rating_avg,
      COUNT(r.id) AS rating_count
    FROM expert_profiles e
    JOIN users u ON e.user_id = u.id
    LEFT JOIN reviews r ON r.expert_user_id = u.id
    WHERE u.id = ? 
      AND e.approval_status = 'approved' 
      AND u.status = 'active'
    GROUP BY u.id, e.id
    LIMIT 1
  `;

  const [rows] = await db.query(sql, [expertId]);
  if (!rows || rows.length === 0) return null;

  const exp = rows[0];
  return {
    ...exp,
    price_per_session: parseFloat(exp.price_per_session),
    rating_avg: parseFloat(exp.rating_avg),
    rating_count: parseInt(exp.rating_count, 10)
  };
}

/**
 * Lấy danh sách khung giờ rảnh (slots) khả dụng ở tương lai của chuyên gia
 */
async function getPublicExpertSlots(expertId) {
  const sql = `
    SELECT id, expert_user_id, start_at, end_at, status
    FROM availability_slots
    WHERE expert_user_id = ?
      AND status = 'available'
      AND start_at > NOW()
    ORDER BY start_at ASC
  `;

  const [rows] = await db.query(sql, [expertId]);
  return rows;
}

/**
 * Hàm hỗ trợ rút gọn họ tên khách hàng để bảo vệ quyền riêng tư
 * Ví dụ: "Nguyễn Văn An" -> "Nguyễn V. A."
 */
function maskCustomerName(fullName = '') {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return fullName;
  const lastName = parts[0];
  const initials = parts.slice(1).map(p => p.charAt(0).toUpperCase() + '.').join(' ');
  return `${lastName} ${initials}`;
}

/**
 * Lấy danh sách đánh giá công khai của chuyên gia
 */
async function getPublicExpertReviews(expertId) {
  const sql = `
    SELECT 
      r.id,
      r.rating,
      r.comment,
      r.created_at,
      u.full_name AS customer_name
    FROM reviews r
    JOIN users u ON r.customer_user_id = u.id
    WHERE r.expert_user_id = ?
    ORDER BY r.created_at DESC
  `;

  const [rows] = await db.query(sql, [expertId]);
  return rows.map(r => ({
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    created_at: r.created_at,
    customer_name: maskCustomerName(r.customer_name)
  }));
}

module.exports = {
  getPublicExperts,
  getPublicExpertById,
  getPublicExpertSlots,
  getPublicExpertReviews
};
