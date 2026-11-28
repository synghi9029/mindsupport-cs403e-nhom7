/**
 * Dịch vụ tiếp nhận tin nhắn liên hệ công khai (Contact Service)
 */
const db = require('../config/db');

// Bộ nhớ đếm số lượt gửi theo IP trong 1 giờ
const ipRequestHistory = new Map();
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 giờ
const MAX_REQUESTS_PER_WINDOW = 5;

/**
 * Reset bộ đếm spam (chỉ dùng trong kiểm thử)
 */
function _resetSpamCounter() {
  ipRequestHistory.clear();
}

/**
 * Kiểm tra giới hạn tần suất gửi tin theo IP (Rate Limiter chống spam)
 * Chỉ chấp nhận header x-test-ip khi NODE_ENV !== 'production'
 */
function checkRateLimit(ip) {
  const now = Date.now();
  const history = ipRequestHistory.get(ip) || [];
  const validTimestamps = history.filter(ts => now - ts < RATE_LIMIT_WINDOW_MS);

  if (validTimestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    const error = new Error('Bạn đã gửi quá nhiều yêu cầu liên hệ. Vui lòng thử lại sau một giờ.');
    error.statusCode = 429;
    throw error;
  }

  validTimestamps.push(now);
  ipRequestHistory.set(ip, validTimestamps);
}

function validateContactData(data) {
  const fullName = data?.full_name ? String(data.full_name).trim() : '';
  if (!fullName || fullName.length > 150) {
    const error = new Error('Họ và tên bắt buộc từ 1 đến 150 ký tự');
    error.statusCode = 400;
    throw error;
  }

  const email = data?.email ? String(data.email).trim() : '';
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    const error = new Error('Địa chỉ email không hợp lệ');
    error.statusCode = 400;
    throw error;
  }

  const phone = data?.phone !== undefined && data?.phone !== null ? String(data.phone).trim() : null;
  if (phone && phone.length > 20) {
    const error = new Error('Số điện thoại không được vượt quá 20 ký tự');
    error.statusCode = 400;
    throw error;
  }

  const subject = data?.subject ? String(data.subject).trim() : 'Liên hệ tư vấn';
  if (subject.length > 255) {
    const error = new Error('Tiêu đề không được vượt quá 255 ký tự');
    error.statusCode = 400;
    throw error;
  }

  const message = data?.message ? String(data.message).trim() : '';
  if (message.length < 10 || message.length > 2000) {
    const error = new Error('Nội dung tin nhắn phải từ 10 đến 2000 ký tự');
    error.statusCode = 400;
    throw error;
  }

  return { fullName, email, phone, subject, message };
}

async function createContactMessage({ data, clientIp, userId = null }) {
  checkRateLimit(clientIp);
  const validated = validateContactData(data);

  const [insertRes] = await db.query(
    `INSERT INTO contact_messages (user_id, full_name, email, phone, subject, message, status)
     VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
    [userId, validated.fullName, validated.email, validated.phone, validated.subject, validated.message]
  );

  return {
    id: insertRes.insertId,
    message: 'Gửi tin nhắn liên hệ thành công. Ban tư vấn SHARE sẽ phản hồi sớm nhất.'
  };
}

module.exports = {
  createContactMessage,
  _resetSpamCounter
};
