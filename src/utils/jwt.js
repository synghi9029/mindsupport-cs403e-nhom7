/**
 * Tiện ích xử lý JSON Web Token (JWT) và Cookie xác thực
 */
const jwt = require('jsonwebtoken');

const TOKEN_COOKIE_NAME = 'token';
const JWT_EXPIRES_IN = '2h';
const COOKIE_MAX_AGE = 2 * 60 * 60 * 1000; // 2 giờ tính bằng mili-giây

/**
 * Tùy chọn cookie chuẩn bảo mật
 */
function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: COOKIE_MAX_AGE
  };
}

/**
 * Tạo token JWT cho người dùng
 * @param {object} payload - { id }
 * @returns {string} token
 */
function signToken(payload) {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET chưa được cấu hình hoặc ngắn hơn 32 ký tự');
  }
  return jwt.sign(payload, secret, { expiresIn: JWT_EXPIRES_IN });
}

/**
 * Giải mã và xác thực token JWT
 * @param {string} token
 * @returns {object} payload giải mã
 */
function verifyToken(token) {
  const secret = process.env.JWT_SECRET;
  return jwt.verify(token, secret);
}

/**
 * Thiết lập cookie xác thực vào response
 */
function setAuthCookie(res, token) {
  res.cookie(TOKEN_COOKIE_NAME, token, getCookieOptions());
}

/**
 * Xóa cookie xác thực khỏi response
 */
function clearAuthCookie(res) {
  const options = getCookieOptions();
  delete options.maxAge; // Xoá maxAge để clearCookie hoạt động chính xác
  res.clearCookie(TOKEN_COOKIE_NAME, options);
}

module.exports = {
  TOKEN_COOKIE_NAME,
  signToken,
  verifyToken,
  setAuthCookie,
  clearAuthCookie
};
