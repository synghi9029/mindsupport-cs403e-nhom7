/**
 * Service tổng hợp số liệu thống kê hệ thống cho Quản trị viên
 * Toàn bộ số liệu được tính toán và gom nhóm bằng truy vấn SQL thuần túy (không tính trong JS)
 */
const db = require('../config/db');

/**
 * Lấy toàn bộ chỉ số thống kê hệ thống
 */
async function getSystemStats() {
  // 1. Thống kê người dùng theo vai trò và trạng thái
  const [usersStats] = await db.query(`
    SELECT role, status, COUNT(*) AS count 
    FROM users 
    GROUP BY role, status
  `);

  // 2. Thống kê chuyên gia theo trạng thái phê duyệt hồ sơ
  const [expertsStats] = await db.query(`
    SELECT approval_status, COUNT(*) AS count 
    FROM expert_profiles 
    GROUP BY approval_status
  `);

  // 3. Thống kê lịch hẹn theo trạng thái
  const [appointmentsStats] = await db.query(`
    SELECT status, COUNT(*) AS count 
    FROM appointments 
    GROUP BY status
  `);

  // 4. Thống kê bài viết theo trạng thái
  const [postsStats] = await db.query(`
    SELECT status, COUNT(*) AS count 
    FROM posts 
    GROUP BY status
  `);

  // 5. Thống kê tin nhắn liên hệ theo trạng thái
  const [messagesStats] = await db.query(`
    SELECT status, COUNT(*) AS count 
    FROM contact_messages 
    GROUP BY status
  `);

  // 6. Doanh thu, phí sàn, chi trả chuyên gia theo 12 tháng gần nhất (điền 0 tháng trống bằng CTE SQL)
  const monthlyRevenueSql = `
    WITH RECURSIVE months AS (
      SELECT DATE_FORMAT(DATE_SUB(CURRENT_DATE, INTERVAL 11 MONTH), '%Y-%m-01') AS month_start
      UNION ALL
      SELECT DATE_ADD(month_start, INTERVAL 1 MONTH)
      FROM months
      WHERE month_start < DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')
    )
    SELECT 
      DATE_FORMAT(m.month_start, '%Y-%m') AS month,
      COALESCE(SUM(p.amount), 0) AS total_revenue,
      COALESCE(SUM(p.platform_fee), 0) AS total_fee,
      COALESCE(SUM(p.expert_earning), 0) AS total_expert_earning,
      COUNT(p.id) AS paid_count
    FROM months m
    LEFT JOIN payments p ON DATE_FORMAT(p.paid_at, '%Y-%m') = DATE_FORMAT(m.month_start, '%Y-%m') 
      AND p.status = 'paid'
    GROUP BY m.month_start
    ORDER BY m.month_start ASC
  `;
  const [monthlyRevenue] = await db.query(monthlyRevenueSql);

  // 7. Người dùng đăng ký mới theo 12 tháng gần nhất (điền 0 tháng trống bằng CTE SQL)
  const monthlyUsersSql = `
    WITH RECURSIVE months AS (
      SELECT DATE_FORMAT(DATE_SUB(CURRENT_DATE, INTERVAL 11 MONTH), '%Y-%m-01') AS month_start
      UNION ALL
      SELECT DATE_ADD(month_start, INTERVAL 1 MONTH)
      FROM months
      WHERE month_start < DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')
    )
    SELECT 
      DATE_FORMAT(m.month_start, '%Y-%m') AS month,
      COUNT(u.id) AS new_users
    FROM months m
    LEFT JOIN users u ON DATE_FORMAT(u.created_at, '%Y-%m') = DATE_FORMAT(m.month_start, '%Y-%m')
    GROUP BY m.month_start
    ORDER BY m.month_start ASC
  `;
  const [monthlyNewUsers] = await db.query(monthlyUsersSql);

  // 8. Top 5 chuyên gia theo số buổi hoàn thành và doanh thu
  const topExpertsSql = `
    SELECT 
      u.id AS expert_id,
      u.full_name,
      u.avatar_url,
      ep.specialty,
      COUNT(DISTINCT CASE WHEN a.status = 'completed' THEN a.id END) AS completed_appointments,
      COALESCE(SUM(CASE WHEN p.status = 'paid' THEN p.expert_earning ELSE 0 END), 0) AS total_earnings,
      COALESCE(ROUND(AVG(r.rating), 1), 0) AS rating_avg
    FROM users u
    JOIN expert_profiles ep ON ep.user_id = u.id
    LEFT JOIN appointments a ON a.expert_user_id = u.id
    LEFT JOIN payments p ON p.appointment_id = a.id
    LEFT JOIN reviews r ON r.expert_user_id = u.id
    WHERE u.role = 'expert'
    GROUP BY u.id, ep.id
    ORDER BY completed_appointments DESC, total_earnings DESC
    LIMIT 5
  `;
  const [topExperts] = await db.query(topExpertsSql);

  return {
    users_by_role_status: usersStats,
    experts_by_approval: expertsStats,
    appointments_by_status: appointmentsStats,
    posts_by_status: postsStats,
    messages_by_status: messagesStats,
    monthly_revenue: monthlyRevenue,
    monthly_new_users: monthlyNewUsers,
    top_experts: topExperts
  };
}

module.exports = {
  getSystemStats
};
