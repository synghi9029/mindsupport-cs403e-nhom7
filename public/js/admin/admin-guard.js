/**
 * admin-guard.js - Bảo vệ các trang thuộc khu vực Quản trị viên SHARE
 * - Chưa đăng nhập -> chuyển hướng sang /login.html?redirect=...
 * - Sai vai trò -> hiển thị thông báo "Chỉ dành cho quản trị viên"
 */
import { initAuth } from '../auth.js';
import { getCurrentUser } from '../auth-state.js';

export async function requireAdminRole(containerId = 'adminPageContainer') {
  await initAuth();
  const user = getCurrentUser();

  if (!user) {
    const currentPath = window.location.pathname + window.location.search;
    window.location.href = `/login.html?redirect=${encodeURIComponent(currentPath)}`;
    return null;
  }

  if (user.role !== 'admin') {
    const container = document.getElementById(containerId);
    if (container) {
      container.innerHTML = '';
      const deniedCard = document.createElement('div');
      deniedCard.className = 'admin-access-denied-card';

      const icon = document.createElement('i');
      icon.className = 'fa-solid fa-user-shield admin-denied-icon';
      deniedCard.appendChild(icon);

      const title = document.createElement('h2');
      title.className = 'admin-denied-title';
      title.textContent = 'Quyền truy cập bị từ chối';
      deniedCard.appendChild(title);

      const msg = document.createElement('p');
      msg.className = 'admin-denied-desc';
      msg.textContent = 'Chỉ dành cho quản trị viên. Tài khoản hiện tại của bạn không có đặc quyền truy cập trang quản trị này.';
      deniedCard.appendChild(msg);

      const homeBtn = document.createElement('a');
      homeBtn.href = '/';
      homeBtn.className = 'btn btn-primary';
      homeBtn.textContent = 'Về trang chủ';
      deniedCard.appendChild(homeBtn);

      container.appendChild(deniedCard);
    }
    return null;
  }

  return user;
}
