/**
 * Tiện ích điều hướng và kiểm tra URL an toàn (Auth Redirect)
 */
import { getCurrentUser } from './auth-state.js';

/**
 * Bảng điều hướng trang chính theo vai trò người dùng (Centralized Role Home Map)
 */
export const ROLE_HOME_MAP = {
  customer: '/customer/appointments.html',
  expert: '/expert/appointments.html',
  admin: '/admin/dashboard.html'
};

export function getRoleHome(role) {
  return ROLE_HOME_MAP[role] || '/';
}

/**
 * Tên hiển thị thân thiện cho vai trò người dùng
 */
export function getRoleDisplayName(role) {
  const map = {
    customer: 'Khách hàng',
    expert: 'Chuyên gia',
    admin: 'Quản trị viên'
  };
  return map[role] || (role ? role.toUpperCase() : 'Thành viên');
}

/**
 * Lấy từ cuối cùng của họ tên để hiển thị rút gọn (ví dụ "Nguyễn Văn Nghị" -> "Nghị")
 */
export function getShortName(fullName) {
  if (!fullName || typeof fullName !== 'string') return '';
  const parts = fullName.trim().split(/\s+/);
  return parts[parts.length - 1] || fullName;
}

/**
 * Kiểm tra và làm sạch URL chuyển hướng nội bộ (Phòng chống tấn công Open Redirect)
 * Chặn '//', 'http:', '\', 'javascript:' nhưng cho phép query string nội bộ
 * @param {string} url
 * @returns {string|null}
 */
export function sanitizeRedirectUrl(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();

  // Bắt buộc bắt đầu bằng đúng một dấu '/', ký tự tiếp theo không được là '/' hoặc '\'
  if (!/^\/[^/\\]/.test(trimmed)) {
    return null;
  }

  // Từ chối nếu chứa '\', 'javascript:', 'http:', 'https:'
  const lower = trimmed.toLowerCase();
  if (lower.includes('\\') || lower.includes('javascript:') || lower.includes('http:') || lower.includes('https:')) {
    return null;
  }

  return trimmed;
}

/**
 * Điều hướng đặt lịch thông minh:
 * Nếu đã đăng nhập -> chuyển sang /booking.html (kèm query ?expert=ID nếu có)
 * Nếu chưa đăng nhập -> chuyển sang /login.html?redirect=/booking.html (kèm query được encode an toàn)
 * @param {string|number} expertId
 */
export function navigateToBooking(expertId = '') {
  const targetUrl = expertId ? `/booking.html?expert=${encodeURIComponent(expertId)}` : '/booking.html';
  const user = getCurrentUser();
  if (user) {
    window.location.href = targetUrl;
  } else {
    window.location.href = `/login.html?redirect=${encodeURIComponent(targetUrl)}`;
  }
}
