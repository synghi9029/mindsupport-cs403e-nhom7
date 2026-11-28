/**
 * Quản lý trạng thái phiên đăng nhập người dùng (Auth State)
 */
import { apiGet, apiPost } from './api.js';

let currentUser = null;

/**
 * Lấy thông tin người dùng đang đăng nhập trong bộ nhớ
 */
export function getCurrentUser() {
  return currentUser;
}

/**
 * Thiết lập trực tiếp thông tin người dùng trong bộ nhớ (dùng nội bộ khi cập nhật)
 */
export function setCurrentUser(user) {
  currentUser = user;
}

/**
 * Truy vấn thông tin người dùng hiện tại từ API /api/auth/me
 */
export async function fetchCurrentUser() {
  try {
    const data = await apiGet('/api/auth/me');
    currentUser = data?.user || null;
  } catch (error) {
    currentUser = null;
  }
  return currentUser;
}

/**
 * Đăng xuất tài khoản người dùng và tải lại trang
 */
export async function logout() {
  try {
    await apiPost('/api/auth/logout');
  } catch (error) {
    console.warn('Lỗi gọi API logout:', error.message);
  } finally {
    currentUser = null;
    window.location.reload();
  }
}
