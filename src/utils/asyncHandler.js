/**
 * Utility bọc async route handler để bắt lỗi và chuyển tiếp sang errorHandler middleware
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
