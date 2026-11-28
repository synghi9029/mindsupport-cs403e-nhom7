/**
 * Controller điều hướng yêu cầu Hồ sơ cá nhân (Profile)
 */
const profileService = require('../services/profile.service');
const asyncHandler = require('../utils/asyncHandler');

const getProfile = asyncHandler(async (req, res) => {
  const result = await profileService.getProfile(req.user.id);
  res.status(200).json(result);
});

const updateProfile = asyncHandler(async (req, res) => {
  const ipAddress = req.ip || req.connection.remoteAddress || '';
  const result = await profileService.updateProfile(req.user.id, req.body, ipAddress);
  res.status(200).json(result);
});

const changePassword = asyncHandler(async (req, res) => {
  const ipAddress = req.ip || req.connection.remoteAddress || '';
  const result = await profileService.changePassword(req.user.id, req.body, ipAddress);
  res.status(200).json(result);
});

const uploadAvatar = asyncHandler(async (req, res) => {
  const ipAddress = req.ip || req.connection.remoteAddress || '';
  const result = await profileService.uploadAvatar(req.user.id, req.body, ipAddress);
  res.status(200).json(result);
});

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
  uploadAvatar
};
