/**
 * Controller xử lý các yêu cầu HTTP liên quan đến xác thực và tài khoản
 */
const authService = require('../services/auth.service');
const passwordResetService = require('../services/password-reset.service');
const { validateRegisterInput, validateLoginInput } = require('../utils/validators');
const { signToken, setAuthCookie, clearAuthCookie } = require('../utils/jwt');
const { logActivity } = require('../utils/activityLog');

/**
 * Xử lý đăng ký tài khoản mới (POST /api/auth/register)
 */
async function register(req, res) {
  // 1. Kiểm tra tính hợp lệ của dữ liệu đầu vào
  const validation = validateRegisterInput(req.body);
  if (!validation.isValid) {
    return res.status(400).json({ message: validation.error });
  }

  // 2. Thực hiện đăng ký tài khoản trong CSDL
  const newUser = await authService.registerUser(validation.sanitizedData);

  // 3. Ghi nhật ký hệ thống (activity_logs)
  await logActivity(
    newUser.id,
    'register',
    `Đăng ký tài khoản mới với vai trò: ${newUser.role}`,
    req.ip
  );

  // 4. Phản hồi thành công (KHÔNG tự động đăng nhập)
  return res.status(201).json({
    message: 'Đăng ký tài khoản thành công',
    user: newUser
  });
}

/**
 * Xử lý đăng nhập tài khoản (POST /api/auth/login)
 */
async function login(req, res) {
  // 1. Kiểm tra đầu vào
  const validation = validateLoginInput(req.body);
  if (!validation.isValid) {
    return res.status(400).json({ message: validation.error });
  }

  const { email, password } = validation.sanitizedData;

  // 2. Xác thực tài khoản và mật khẩu
  const user = await authService.authenticateUser(email, password);

  // 3. Tạo token và thiết lập vào httpOnly cookie
  const token = signToken({ id: user.id });
  setAuthCookie(res, token);

  // 4. Ghi nhật ký đăng nhập
  await logActivity(
    user.id,
    'login',
    `Đăng nhập thành công từ IP: ${req.ip || '127.0.0.1'}`,
    req.ip
  );

  // 5. Trả về thông tin người dùng
  return res.status(200).json({
    message: 'Đăng nhập thành công',
    user
  });
}

/**
 * Xử lý đăng xuất tài khoản (POST /api/auth/logout)
 */
async function logout(req, res) {
  const userId = req.user ? req.user.id : null;

  // 1. Xóa cookie xác thực
  clearAuthCookie(res);

  // 2. Ghi nhật ký đăng xuất nếu người dùng đã đăng nhập
  if (userId) {
    await logActivity(userId, 'logout', 'Đăng xuất khỏi hệ thống', req.ip);
  }

  return res.status(200).json({ message: 'Đăng xuất thành công' });
}

/**
 * Lấy thông tin tài khoản hiện tại (GET /api/auth/me)
 */
async function getMe(req, res) {
  const userProfile = await authService.getUserProfileById(req.user.id);
  if (!userProfile) {
    clearAuthCookie(res);
    return res.status(404).json({ message: 'Không tìm thấy thông tin tài khoản' });
  }

  // Định dạng dữ liệu trả về
  const user = {
    id: userProfile.id,
    full_name: userProfile.full_name,
    email: userProfile.email,
    role: userProfile.role,
    phone: userProfile.phone,
    avatar_url: userProfile.avatar_url,
    created_at: userProfile.created_at
  };

  if (userProfile.role === 'expert') {
    user.specialty = userProfile.specialty;
    user.approval_status = userProfile.approval_status;
    user.experience_years = userProfile.experience_years;
    user.price_per_session = userProfile.price_per_session;
  } else if (userProfile.role === 'customer') {
    user.gender = userProfile.gender;
    user.date_of_birth = userProfile.date_of_birth;
    user.address = userProfile.address;
  }

  return res.status(200).json({ user });
}

/**
 * Yêu cầu gửi mã OTP đặt lại mật khẩu (POST /api/auth/forgot-password)
 */
async function forgotPassword(req, res) {
  const { email } = req.body || {};
  const result = await passwordResetService.requestPasswordReset(email, req.ip);
  return res.status(200).json(result);
}

/**
 * Xác thực OTP và đặt lại mật khẩu mới (POST /api/auth/reset-password)
 */
async function resetPassword(req, res) {
  const { email, otp, new_password } = req.body || {};
  const result = await passwordResetService.resetPassword({ email, otp, new_password }, req.ip);
  return res.status(200).json(result);
}

module.exports = {
  register,
  login,
  logout,
  getMe,
  forgotPassword,
  resetPassword
};
