/**
 * Router định tuyến các API xác thực /api/auth
 */
const express = require('express');
const router = express.Router();

const authController = require('../controllers/auth.controller');
const authenticate = require('../middlewares/authenticate');
const asyncHandler = require('../utils/asyncHandler');

// Đăng ký tài khoản (khách hàng hoặc chuyên gia)
router.post('/register', asyncHandler(authController.register));

// Đăng nhập tài khoản
router.post('/login', asyncHandler(authController.login));

// Đăng xuất tài khoản
router.post('/logout', asyncHandler(authController.logout));

// Lấy thông tin tài khoản đang đăng nhập
router.get('/me', authenticate, asyncHandler(authController.getMe));

// Quên mật khẩu & đặt lại mật khẩu bằng mã OTP 6 chữ số
router.post('/forgot-password', asyncHandler(authController.forgotPassword));
router.post('/reset-password', asyncHandler(authController.resetPassword));

module.exports = router;
