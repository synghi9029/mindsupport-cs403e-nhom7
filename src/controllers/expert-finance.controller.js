/**
 * Controller Thu nhập và Thống kê của Chuyên gia
 */
const financeService = require('../services/expert-finance.service');
const asyncHandler = require('../utils/asyncHandler');

const getIncome = asyncHandler(async (req, res) => {
  const { from, to } = req.query;
  const result = await financeService.getExpertIncome({
    expertUserId: req.user.id,
    from,
    to
  });
  res.json(result);
});

const getStats = asyncHandler(async (req, res) => {
  const result = await financeService.getExpertStats(req.user.id);
  res.json(result);
});

module.exports = {
  getIncome,
  getStats
};
