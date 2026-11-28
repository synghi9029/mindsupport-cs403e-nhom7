/**
 * Controller tiếp nhận yêu cầu gửi thông tin liên hệ (Contact)
 */
const contactService = require('../services/contact.service');
const { TOKEN_COOKIE_NAME, verifyToken } = require('../utils/jwt');
const asyncHandler = require('../utils/asyncHandler');

const createContact = asyncHandler(async (req, res) => {
  let clientIp = req.ip || req.connection.remoteAddress || '127.0.0.1';
  if (process.env.NODE_ENV !== 'production' && req.headers['x-test-ip']) {
    clientIp = String(req.headers['x-test-ip']).trim();
  }

  // Tùy chọn: Nếu người dùng đã đăng nhập hợp lệ, gắn user_id vào tin nhắn
  let userId = null;
  const token = req.cookies && req.cookies[TOKEN_COOKIE_NAME];
  if (token) {
    try {
      const decoded = verifyToken(token);
      if (decoded && decoded.id) {
        userId = decoded.id;
      }
    } catch (_) {
      // Bỏ qua lỗi token đối với request công khai
    }
  }

  const result = await contactService.createContactMessage({
    data: req.body,
    clientIp,
    userId
  });

  res.status(201).json(result);
});

module.exports = {
  createContact
};
