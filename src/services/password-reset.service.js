/**
 * Dịch vụ đặt lại mật khẩu bằng mã xác thực OTP 6 chữ số (Password Reset Service)
 * Lưu mã OTP đã băm SHA-256 trong bộ nhớ kèm thời hạn 10 phút, chống brute-force & email enumeration
 */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { logActivity } = require('../utils/activityLog');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OTP_REGEX = /^\d{6}$/;
const OTP_TTL_MS = 10 * 60 * 1000; // 10 phút
const MAX_VERIFY_ATTEMPTS = 5;
const RATE_WINDOW_MS = 15 * 60 * 1000; // 15 phút
const MAX_REQUESTS_PER_WINDOW = 5;

const resetStore = new Map(); // email -> { userId, otpHash, expiresAt, attempts }
const rateStore = new Map();  // key -> number[] timestamps

function hashOtp(email, otp) {
  return crypto.createHash('sha256').update(`${email}:${otp}`).digest('hex');
}

function checkRateLimit(key) {
  const now = Date.now();
  const timestamps = (rateStore.get(key) || []).filter(ts => now - ts < RATE_WINDOW_MS);
  if (timestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    rateStore.set(key, timestamps);
    const error = new Error('Bạn đã gửi quá nhiều yêu cầu đặt lại mật khẩu. Vui lòng thử lại sau ít phút.');
    error.statusCode = 429;
    throw error;
  }
  timestamps.push(now);
  rateStore.set(key, timestamps);
}

function cleanupExpiredOtps() {
  const now = Date.now();
  for (const [email, rec] of resetStore.entries()) {
    if (now > rec.expiresAt) {
      resetStore.delete(email);
    }
  }
}

/**
 * Yêu cầu gửi mã OTP đặt lại mật khẩu
 * @param {string} email
 * @param {string} ipAddress
 */
async function requestPasswordReset(email, ipAddress = '') {
  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    const error = new Error('Vui lòng nhập địa chỉ email hợp lệ');
    error.statusCode = 400;
    throw error;
  }

  const normalizedEmail = email.trim().toLowerCase();
  cleanupExpiredOtps();
  checkRateLimit(`ip:${ipAddress || 'unknown'}`);
  checkRateLimit(`email:${normalizedEmail}`);

  const [rows] = await db.query(
    'SELECT id, email, status, full_name FROM users WHERE email = ? LIMIT 1',
    [normalizedEmail]
  );

  // Luôn trả thông báo trung tính giống nhau để chống dò tìm email (Email Enumeration)
  const genericResponse = {
    message: 'Nếu địa chỉ email tồn tại trong hệ thống, mã xác thực 6 chữ số đã được gửi tới hộp thư của bạn (có hiệu lực trong 10 phút).'
  };

  if (rows.length === 0 || rows[0].status !== 'active') {
    return genericResponse;
  }

  const user = rows[0];
  const otp = String(crypto.randomInt(100000, 1000000));
  const otpHash = hashOtp(normalizedEmail, otp);

  resetStore.set(normalizedEmail, {
    userId: user.id,
    otpHash,
    expiresAt: Date.now() + OTP_TTL_MS,
    attempts: 0
  });

  // Xuất mã OTP ra log máy chủ để phục vụ demo khi chưa cấu hình SMTP
  if (process.env.NODE_ENV !== 'test') {
    console.log(`[SHARE OTP] Mã xác thực đặt lại mật khẩu cho ${user.email}: ${otp} (hiệu lực 10 phút)`);
  }

  await logActivity(user.id, 'forgot_password_request', 'Yêu cầu mã OTP đặt lại mật khẩu', ipAddress);
  return genericResponse;
}

/**
 * Xác thực OTP và đặt lại mật khẩu mới
 * @param {{ email: string, otp: string, new_password: string }} payload
 * @param {string} ipAddress
 */
async function resetPassword({ email, otp, new_password }, ipAddress = '') {
  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    const error = new Error('Vui lòng nhập địa chỉ email hợp lệ');
    error.statusCode = 400;
    throw error;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const cleanOtp = String(otp || '').trim();
  if (!OTP_REGEX.test(cleanOtp)) {
    const error = new Error('Mã xác thực phải gồm đúng 6 chữ số');
    error.statusCode = 400;
    throw error;
  }

  if (!new_password || typeof new_password !== 'string' || new_password.length < 6 || new_password.length > 72) {
    const error = new Error('Mật khẩu mới phải có độ dài từ 6 đến 72 ký tự');
    error.statusCode = 400;
    throw error;
  }

  const record = resetStore.get(normalizedEmail);
  if (!record || Date.now() > record.expiresAt) {
    resetStore.delete(normalizedEmail);
    const error = new Error('Mã xác thực không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu mã mới.');
    error.statusCode = 400;
    throw error;
  }

  const candidateHash = Buffer.from(hashOtp(normalizedEmail, cleanOtp), 'hex');
  const expectedHash = Buffer.from(record.otpHash, 'hex');
  const isOtpValid = candidateHash.length === expectedHash.length && crypto.timingSafeEqual(candidateHash, expectedHash);

  if (!isOtpValid) {
    record.attempts += 1;
    if (record.attempts >= MAX_VERIFY_ATTEMPTS) {
      resetStore.delete(normalizedEmail);
      const error = new Error('Bạn đã nhập sai mã xác thực quá số lần cho phép. Vui lòng yêu cầu mã mới.');
      error.statusCode = 400;
      throw error;
    }
    const error = new Error('Mã xác thực không chính xác. Vui lòng kiểm tra lại.');
    error.statusCode = 400;
    throw error;
  }

  const [users] = await db.query('SELECT id, status FROM users WHERE id = ? LIMIT 1', [record.userId]);
  if (users.length === 0) {
    resetStore.delete(normalizedEmail);
    const error = new Error('Tài khoản không tồn tại');
    error.statusCode = 404;
    throw error;
  }
  if (users[0].status === 'locked') {
    resetStore.delete(normalizedEmail);
    const error = new Error('Tài khoản đã bị khóa');
    error.statusCode = 403;
    throw error;
  }

  const newHash = await bcrypt.hash(new_password, 10);
  await db.query('UPDATE users SET password_hash = ?, updated_at = NOW() WHERE id = ?', [newHash, record.userId]);

  // Xóa ngay OTP sau khi sử dụng thành công (dùng 1 lần duy nhất)
  resetStore.delete(normalizedEmail);
  await logActivity(record.userId, 'reset_password', 'Đặt lại mật khẩu thành công qua mã OTP', ipAddress);

  return {
    message: 'Đặt lại mật khẩu thành công! Vui lòng đăng nhập bằng mật khẩu mới.'
  };
}

module.exports = {
  requestPasswordReset,
  resetPassword,
  _internals: { resetStore, rateStore, hashOtp }
};
