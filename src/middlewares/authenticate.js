/**
 * Middleware xác thực người dùng qua JWT lưu trong httpOnly cookie
 * Bắt buộc truy vấn lại trạng thái (status) và vai trò (role) từ CSDL ở mỗi request
 */
const db = require('../config/db');
const { TOKEN_COOKIE_NAME, verifyToken, clearAuthCookie } = require('../utils/jwt');

async function authenticate(req, res, next) {
  const token = req.cookies && req.cookies[TOKEN_COOKIE_NAME];

  // 1. Kiểm tra sự tồn tại của token cookie
  if (!token) {
    return res.status(401).json({ message: 'Vui lòng đăng nhập để tiếp tục' });
  }

  let decoded;
  try {
    // 2. Xác thực tính toàn vẹn và hạn sử dụng của token
    decoded = verifyToken(token);
  } catch (err) {
    clearAuthCookie(res);
    return res.status(401).json({ message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn' });
  }

  try {
    // 3. Luôn truy vấn CSDL để lấy trạng thái và vai trò mới nhất (không tin vai trò trong token)
    const sql = 'SELECT id, role, status, full_name, email FROM users WHERE id = ? LIMIT 1';
    const [rows] = await db.query(sql, [decoded.id]);

    if (!rows || rows.length === 0) {
      clearAuthCookie(res);
      return res.status(401).json({ message: 'Tài khoản không còn tồn tại trên hệ thống' });
    }

    const user = rows[0];

    // 4. Nếu tài khoản bị khóa: ngay lập tức xóa cookie và từ chối 403
    if (user.status === 'locked') {
      clearAuthCookie(res);
      return res.status(403).json({ message: 'Tài khoản đã bị khóa' });
    }

    if (user.status !== 'active') {
      clearAuthCookie(res);
      return res.status(403).json({ message: 'Tài khoản không ở trạng thái hoạt động' });
    }

    // 5. Gắn thông tin người dùng đã xác thực vào req.user (tuyệt đối không lấy từ client)
    req.user = {
      id: user.id,
      role: user.role,
      full_name: user.full_name,
      email: user.email
    };

    return next();
  } catch (err) {
    console.error('Lỗi truy vấn CSDL trong authenticate middleware:', err);
    return res.status(500).json({ message: 'Đã xảy ra lỗi khi xác thực tài khoản' });
  }
}

module.exports = authenticate;
