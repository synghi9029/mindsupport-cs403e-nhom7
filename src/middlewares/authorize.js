/**
 * Middleware phân quyền người dùng (Role-Based Access Control)
 * Dựa trên vai trò req.user.role đã được xác thực từ CSDL, không nhận từ client
 */
function authorize(...allowedRoles) {
  return (req, res, next) => {
    // 1. Phải đảm bảo đã qua middleware authenticate trước đó
    if (!req.user || !req.user.role) {
      return res.status(401).json({ message: 'Vui lòng đăng nhập để tiếp tục' });
    }

    // 2. Kiểm tra vai trò của người dùng có nằm trong danh sách cho phép không
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'Bạn không có quyền thực hiện thao tác này'
      });
    }

    return next();
  };
}

module.exports = authorize;
