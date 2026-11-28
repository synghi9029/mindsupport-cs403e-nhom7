/**
 * Controller xử lý các yêu cầu HTTP liên quan đến chuyên gia công khai
 */
const expertService = require('../services/expert.service');

/**
 * Kiểm tra xem tham số ID có phải là số nguyên dương hợp lệ hay không
 */
function isValidId(idParam) {
  if (typeof idParam !== 'string' && typeof idParam !== 'number') return false;
  const numStr = String(idParam).trim();
  if (!/^\d+$/.test(numStr)) return false;
  const num = parseInt(numStr, 10);
  return num > 0 && Number.isSafeInteger(num);
}

/**
 * Lấy danh sách chuyên gia công khai (GET /api/experts)
 */
async function getExperts(req, res) {
  const { q, specialty, min_exp, limit, offset } = req.query;
  const result = await expertService.getPublicExperts({ q, specialty, min_exp, limit, offset });
  return res.status(200).json(result);
}

/**
 * Lấy chi tiết một chuyên gia (GET /api/experts/:id)
 */
async function getExpertById(req, res) {
  const { id } = req.params;

  if (!isValidId(id)) {
    return res.status(400).json({ message: 'ID chuyên gia không hợp lệ' });
  }

  const expert = await expertService.getPublicExpertById(parseInt(id, 10));
  if (!expert) {
    return res.status(404).json({ message: 'Không tìm thấy chuyên gia' });
  }

  return res.status(200).json({ expert });
}

/**
 * Lấy danh sách khung giờ rảnh của chuyên gia (GET /api/experts/:id/slots)
 */
async function getExpertSlots(req, res) {
  const { id } = req.params;

  if (!isValidId(id)) {
    return res.status(400).json({ message: 'ID chuyên gia không hợp lệ' });
  }

  // Đảm bảo chuyên gia tồn tại và đã được approved
  const expert = await expertService.getPublicExpertById(parseInt(id, 10));
  if (!expert) {
    return res.status(404).json({ message: 'Không tìm thấy chuyên gia' });
  }

  const slots = await expertService.getPublicExpertSlots(parseInt(id, 10));
  return res.status(200).json({ slots });
}

/**
 * Lấy danh sách đánh giá của chuyên gia (GET /api/experts/:id/reviews)
 */
async function getExpertReviews(req, res) {
  const { id } = req.params;

  if (!isValidId(id)) {
    return res.status(400).json({ message: 'ID chuyên gia không hợp lệ' });
  }

  const expert = await expertService.getPublicExpertById(parseInt(id, 10));
  if (!expert) {
    return res.status(404).json({ message: 'Không tìm thấy chuyên gia' });
  }

  const reviews = await expertService.getPublicExpertReviews(parseInt(id, 10));
  return res.status(200).json({ reviews });
}

module.exports = {
  getExperts,
  getExpertById,
  getExpertSlots,
  getExpertReviews
};
