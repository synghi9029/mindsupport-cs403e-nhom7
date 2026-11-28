/**
 * Dịch vụ Thống kê và Thu nhập Chuyên gia (Expert Finance & Stats Service)
 */
const db = require('../config/db');
const { parseMonth, getMonthsRange } = require('../utils/date-range');

async function getExpertIncome({ expertUserId, from, to }) {
  const now = new Date();
  const currentMonthParsed = {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    str: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  };

  let toParsed = to ? parseMonth(to) : currentMonthParsed;
  if (!toParsed) {
    const error = new Error('Tham số ngày kết thúc (to) không hợp lệ. Định dạng YYYY-MM hoặc YYYY-MM-DD');
    error.statusCode = 400;
    throw error;
  }

  let fromParsed = null;
  if (from) {
    fromParsed = parseMonth(from);
    if (!fromParsed) {
      const error = new Error('Tham số ngày bắt đầu (from) không hợp lệ. Định dạng YYYY-MM hoặc YYYY-MM-DD');
      error.statusCode = 400;
      throw error;
    }
  } else {
    let y = toParsed.year, m = toParsed.month - 11;
    while (m <= 0) { m += 12; y -= 1; }
    fromParsed = { year: y, month: m, str: `${y}-${String(m).padStart(2, '0')}` };
  }

  if (fromParsed.year > toParsed.year || (fromParsed.year === toParsed.year && fromParsed.month > toParsed.month)) {
    const error = new Error('Khoảng thời gian không hợp lệ: from phải nhỏ hơn hoặc bằng to');
    error.statusCode = 400;
    throw error;
  }

  const startDate = `${fromParsed.str}-01 00:00:00`;
  const lastDay = new Date(toParsed.year, toParsed.month, 0).getDate();
  const endDate = `${toParsed.str}-${String(lastDay).padStart(2, '0')} 23:59:59`;

  const [dbMonths] = await db.query(
    `SELECT DATE_FORMAT(p.paid_at, '%Y-%m') AS month,
       COUNT(a.id) AS total_sessions,
       COALESCE(SUM(p.amount), 0) AS total_amount,
       COALESCE(SUM(p.platform_fee), 0) AS total_platform_fee,
       COALESCE(SUM(p.expert_earning), 0) AS total_earning
     FROM payments p JOIN appointments a ON p.appointment_id = a.id
     WHERE a.expert_user_id = ? AND p.status = 'paid' AND a.status = 'completed'
       AND p.paid_at >= ? AND p.paid_at <= ?
     GROUP BY DATE_FORMAT(p.paid_at, '%Y-%m')`,
    [expertUserId, startDate, endDate]
  );

  const monthMap = new Map();
  dbMonths.forEach(r => monthMap.set(r.month, {
    month: r.month,
    total_sessions: Number(r.total_sessions),
    total_amount: Number(r.total_amount),
    total_platform_fee: Number(r.total_platform_fee),
    total_earning: Number(r.total_earning)
  }));

  const allMonths = getMonthsRange(fromParsed, toParsed);
  const monthlyData = allMonths.map(m => monthMap.get(m) || {
    month: m, total_sessions: 0, total_amount: 0, total_platform_fee: 0, total_earning: 0
  });

  const [pendingRows] = await db.query(
    `SELECT COALESCE(SUM(p.expert_earning), 0) AS pending_settlement
     FROM payments p JOIN appointments a ON p.appointment_id = a.id
     WHERE a.expert_user_id = ? AND p.status = 'paid' AND a.status != 'completed'`,
    [expertUserId]
  );

  const [recentRows] = await db.query(
    `SELECT p.id, p.paid_at, u.full_name AS customer_name,
       p.amount, p.platform_fee, p.expert_earning, a.id AS appointment_id, a.service_type
     FROM payments p JOIN appointments a ON p.appointment_id = a.id JOIN users u ON a.customer_user_id = u.id
     WHERE a.expert_user_id = ? AND p.status = 'paid'
     ORDER BY p.paid_at DESC LIMIT 10`,
    [expertUserId]
  );

  return {
    summary: {
      total_earning: monthlyData.reduce((acc, c) => acc + c.total_earning, 0),
      total_sessions: monthlyData.reduce((acc, c) => acc + c.total_sessions, 0),
      total_amount: monthlyData.reduce((acc, c) => acc + c.total_amount, 0),
      total_platform_fee: monthlyData.reduce((acc, c) => acc + c.total_platform_fee, 0),
      pending_settlement: Number(pendingRows[0].pending_settlement)
    },
    monthly_data: monthlyData,
    recent_transactions: recentRows.map(r => ({
      id: r.id, paid_at: r.paid_at, customer_name: r.customer_name,
      amount: Number(r.amount), platform_fee: Number(r.platform_fee), expert_earning: Number(r.expert_earning),
      appointment_id: r.appointment_id, service_type: r.service_type
    }))
  };
}

async function getExpertStats(expertUserId) {
  const [statusRows] = await db.query(
    'SELECT status, COUNT(*) AS count FROM appointments WHERE expert_user_id = ? GROUP BY status',
    [expertUserId]
  );
  const byStatus = { pending: 0, confirmed: 0, completed: 0, cancelled: 0 };
  statusRows.forEach(r => { byStatus[r.status] = Number(r.count); });

  const totalCompleted = byStatus.completed;
  const totalAll = byStatus.pending + byStatus.confirmed + byStatus.completed + byStatus.cancelled;
  const completionRate = totalAll > 0 ? Number(((totalCompleted / totalAll) * 100).toFixed(1)) : 0;

  const [custRows] = await db.query(
    'SELECT COUNT(DISTINCT customer_user_id) AS count FROM appointments WHERE expert_user_id = ?',
    [expertUserId]
  );
  const [revRows] = await db.query(
    'SELECT COUNT(*) AS rating_count, COALESCE(AVG(rating), 0) AS rating_avg FROM reviews WHERE expert_user_id = ?',
    [expertUserId]
  );
  const [upcomingRows] = await db.query(
    `SELECT a.id, a.service_type, a.status, s.start_at, s.end_at, u.full_name AS customer_name
     FROM appointments a JOIN availability_slots s ON a.slot_id = s.id JOIN users u ON a.customer_user_id = u.id
     WHERE a.expert_user_id = ? AND a.status IN ('pending', 'confirmed')
       AND s.start_at >= NOW() AND s.start_at <= DATE_ADD(NOW(), INTERVAL 7 DAY)
     ORDER BY s.start_at ASC`,
    [expertUserId]
  );

  const now = new Date();
  const last6Months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    last6Months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }

  const [monthRows] = await db.query(
    `SELECT DATE_FORMAT(s.start_at, '%Y-%m') AS month, COUNT(*) AS count
     FROM appointments a JOIN availability_slots s ON a.slot_id = s.id
     WHERE a.expert_user_id = ? AND a.status = 'completed'
       AND s.start_at >= DATE_SUB(DATE_FORMAT(NOW(), '%Y-%m-01 00:00:00'), INTERVAL 5 MONTH)
     GROUP BY DATE_FORMAT(s.start_at, '%Y-%m')`,
    [expertUserId]
  );
  const monthMap = new Map();
  monthRows.forEach(r => monthMap.set(r.month, Number(r.count)));

  return {
    by_status: byStatus,
    total_completed: totalCompleted,
    completion_rate: completionRate,
    unique_customers: Number(custRows[0].count),
    rating_avg: Number(Number(revRows[0].rating_avg).toFixed(1)),
    rating_count: Number(revRows[0].rating_count),
    upcoming_appointments: upcomingRows,
    completed_by_month: last6Months.map(m => ({ month: m, count: monthMap.get(m) || 0 }))
  };
}

module.exports = {
  getExpertIncome,
  getExpertStats
};
