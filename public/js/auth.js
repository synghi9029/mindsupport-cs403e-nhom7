/**
 * Barrel module cho hệ thống xác thực và điều hướng
 * Tái xuất (re-export) từ các module chuyên biệt:
 * - auth-state.js: Quản lý trạng thái và phiên người dùng
 * - auth-redirect.js: Điều hướng an toàn và chuyển tiếp vai trò
 * - header-account.js: Giao diện tài khoản trên Header & Drawer
 */

export {
  getCurrentUser,
  setCurrentUser,
  fetchCurrentUser,
  logout
} from './auth-state.js';

export {
  ROLE_HOME_MAP,
  getRoleHome,
  getRoleDisplayName,
  getShortName,
  sanitizeRedirectUrl,
  navigateToBooking
} from './auth-redirect.js';

export {
  createAvatarElement,
  updateHeaderAuthUI,
  initAuth
} from './header-account.js';

export {
  assetUrl,
  attachImageFallback
} from './asset-url.js';
