/**
 * Controller điều hướng yêu cầu Đánh giá chuyên gia (Reviews)
 */
const reviewService = require('../services/review.service');
const asyncHandler = require('../utils/asyncHandler');

const createReview = asyncHandler(async (req, res) => {
  const ipAddress = req.ip || req.connection.remoteAddress || '';
  const result = await reviewService.createReview(req.user.id, req.body, ipAddress);
  res.status(201).json({
    message: 'Đánh giá chuyên gia thành công',
    review: result
  });
});

const getMyReviews = asyncHandler(async (req, res) => {
  const reviews = await reviewService.getMyReviews(req.user.id);
  res.status(200).json({ reviews });
});

const updateReview = asyncHandler(async (req, res) => {
  const ipAddress = req.ip || req.connection.remoteAddress || '';
  const result = await reviewService.updateReview(req.user.id, req.params.id, req.body, ipAddress);
  res.status(200).json({
    message: 'Cập nhật đánh giá thành công',
    review: result
  });
});

const deleteReview = asyncHandler(async (req, res) => {
  const ipAddress = req.ip || req.connection.remoteAddress || '';
  const result = await reviewService.deleteReview(req.user.id, req.params.id, ipAddress);
  res.status(200).json(result);
});

module.exports = {
  createReview,
  getMyReviews,
  updateReview,
  deleteReview
};
