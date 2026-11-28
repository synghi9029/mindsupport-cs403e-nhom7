/**
 * Controller tiếp nhận và điều phối các yêu cầu API quản trị hệ thống
 */
const asyncHandler = require('../utils/asyncHandler');
const adminUserService = require('../services/admin-user.service');
const adminContentService = require('../services/admin-content.service');
const adminSystemService = require('../services/admin-system.service');
const adminStatsService = require('../services/admin-stats.service');

// 1. Quản lý người dùng
const getUsers = asyncHandler(async (req, res) => {
  const users = await adminUserService.getUsers({
    role: req.query.role,
    status: req.query.status,
    q: req.query.q
  });
  res.status(200).json(users);
});

const updateUserStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const result = await adminUserService.updateUserStatus({
    targetId: req.params.id,
    status,
    currentAdminId: req.user.id,
    ipAddress: req.ip
  });
  res.status(200).json({
    message: 'Cập nhật trạng thái người dùng thành công',
    data: result
  });
});

// 2. Phê duyệt chuyên gia
const getExperts = asyncHandler(async (req, res) => {
  const experts = await adminUserService.getExperts({
    approval_status: req.query.approval_status || 'pending'
  });
  res.status(200).json(experts);
});

const updateExpertApproval = asyncHandler(async (req, res) => {
  const { approval_status, reason, rejection_reason } = req.body;
  const result = await adminUserService.updateExpertApproval({
    expertId: req.params.id,
    approval_status,
    reason: reason || rejection_reason,
    adminId: req.user.id,
    ipAddress: req.ip
  });
  res.status(200).json({
    message: 'Cập nhật trạng thái phê duyệt chuyên gia thành công',
    data: result
  });
});

// 3. Phê duyệt bài viết
const getPosts = asyncHandler(async (req, res) => {
  const posts = await adminContentService.getPosts({
    status: req.query.status || 'pending'
  });
  res.status(200).json(posts);
});

const reviewPost = asyncHandler(async (req, res) => {
  const { status, reason, rejection_reason } = req.body;
  const result = await adminContentService.reviewPost({
    postId: req.params.id,
    status,
    reason: reason || rejection_reason,
    adminId: req.user.id,
    ipAddress: req.ip
  });
  res.status(200).json({
    message: 'Cập nhật phê duyệt bài viết thành công',
    data: result
  });
});

// 4. Tin nhắn liên hệ
const getMessages = asyncHandler(async (req, res) => {
  const messages = await adminContentService.getMessages({
    status: req.query.status
  });
  res.status(200).json(messages);
});

const markMessageReplied = asyncHandler(async (req, res) => {
  if (req.body.status && req.body.status !== 'replied') {
    return res.status(400).json({ message: 'Chỉ cho phép chuyển trạng thái thành replied' });
  }
  const result = await adminContentService.markMessageReplied({
    messageId: req.params.id,
    adminId: req.user.id,
    ipAddress: req.ip
  });
  res.status(200).json({
    message: 'Đã cập nhật trạng thái tin nhắn liên hệ',
    data: result
  });
});

// 5. Cấu hình hệ thống
const getSettings = asyncHandler(async (req, res) => {
  const settings = await adminSystemService.getSettings();
  res.status(200).json(settings);
});

const updateSetting = asyncHandler(async (req, res) => {
  const result = await adminSystemService.updateSetting({
    key: req.params.key,
    value: req.body.setting_value,
    adminId: req.user.id,
    ipAddress: req.ip
  });
  res.status(200).json({
    message: 'Cập nhật thiết lập thành công',
    data: result
  });
});

// 6. Nhật ký kiểm toán
const getLogs = asyncHandler(async (req, res) => {
  const logs = await adminSystemService.getLogs({
    user_id: req.query.user_id,
    action: req.query.action,
    from: req.query.from,
    to: req.query.to,
    page: req.query.page,
    limit: req.query.limit
  });
  res.status(200).json(logs);
});

// 7. Thống kê hệ thống
const getStats = asyncHandler(async (req, res) => {
  const stats = await adminStatsService.getSystemStats();
  res.status(200).json(stats);
});

module.exports = {
  getUsers,
  updateUserStatus,
  getExperts,
  updateExpertApproval,
  getPosts,
  reviewPost,
  getMessages,
  markMessageReplied,
  getSettings,
  updateSetting,
  getLogs,
  getStats
};
