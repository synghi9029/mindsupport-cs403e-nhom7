/**
 * Module khởi tạo dùng chung cho các trang phụ (login.html, register.html...)
 * Nạp components HTML tĩnh (header, footer...) và khởi động các tiện ích giao diện
 */
import { loadComponents } from './components-loader.js';
import { initThemeToggle } from './theme.js';
import { initStickyHeader, initMobileMenu } from './header.js';
import { initModals } from './modal.js';
import { initBackToTop } from './back-to-top.js';
import { initAuth } from './auth.js';
import { initPasswordToggles } from './password-toggle.js';

export async function initCommonPage() {
  // Gắn ngay nút hiện/ẩn mật khẩu cho các ô input tĩnh trên trang (không cần chờ components)
  initPasswordToggles();

  // 1. Tải components HTML tĩnh (top-bar, header, footer, toast...)
  await loadComponents();

  // 2. Khởi tạo xác thực để hiển thị đúng trạng thái trên header
  await initAuth();

  // 3. Khởi tạo các tương tác giao diện dùng chung
  initThemeToggle();
  initStickyHeader();
  initMobileMenu();
  initModals();
  initBackToTop();
}
