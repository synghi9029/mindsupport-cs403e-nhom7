/**
 * Router định tuyến API quản trị hệ thống /api/admin
 * Toàn bộ các route yêu cầu xác thực và có vai trò 'admin'
 */
const express = require('express');
const router = express.Router();

const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const adminController = require('../controllers/admin.controller');

// Áp dụng middleware bảo vệ xác thực và phân quyền Quản trị viên cho toàn bộ route
router.use(authenticate, authorize('admin'));

// Route ping kiểm tra phân quyền
router.get('/ping', (req, res) => {
  res.status(200).json({ message: 'pong', admin: req.user });
});

// 1. Quản lý người dùng
router.get('/users', adminController.getUsers);
router.patch('/users/:id/status', adminController.updateUserStatus);

// 2. Phê duyệt hồ sơ chuyên gia
router.get('/experts', adminController.getExperts);
router.patch('/experts/:id/approval', adminController.updateExpertApproval);

// 3. Phê duyệt bài viết
router.get('/posts', adminController.getPosts);
router.patch('/posts/:id/review', adminController.reviewPost);

// 4. Quản lý tin nhắn liên hệ
router.get('/messages', adminController.getMessages);
router.patch('/messages/:id', adminController.markMessageReplied);

// 5. Cấu hình hệ thống
router.get('/settings', adminController.getSettings);
router.patch('/settings/:key', adminController.updateSetting);

// 6. Nhật ký kiểm toán hệ thống
router.get('/logs', adminController.getLogs);

// 7. Thống kê hệ thống
router.get('/stats', adminController.getStats);

module.exports = router;
