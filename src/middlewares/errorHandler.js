/**
 * Middleware xử lý lỗi tập trung cho toàn bộ ứng dụng
 * Trả về phản hồi JSON chuẩn { message: '...' } và không để lộ stack trace cho client
 */
function errorHandler(err, req, res, next) {
  // 1. Xử lý lỗi parse JSON body hoặc payload quá dung lượng
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ message: 'Định dạng dữ liệu JSON không hợp lệ' });
  }
  if (err.type === 'entity.too.large' || err.status === 413) {
    return res.status(413).json({ message: 'Kích thước tệp vượt quá giới hạn cho phép (tối đa 2MB)' });
  }

  // 2. Xác định mã trạng thái HTTP
  const statusCode = err.statusCode || err.status || 500;
  const message = err.message || 'Đã xảy ra lỗi nội bộ máy chủ';

  // 3. Ghi log lỗi chi tiết tại server nếu là lỗi 500
  if (statusCode >= 500) {
    console.error(`[ERROR 500] ${req.method} ${req.originalUrl}:`, err.stack || err);
    return res.status(500).json({
      message: 'Đã xảy ra lỗi hệ thống, vui lòng thử lại sau ít phút'
    });
  }

  // 4. Các lỗi có mã trạng thái cụ thể (400, 401, 403, 404, 409...)
  return res.status(statusCode).json({ message });
}

module.exports = errorHandler;
