/**
 * expert-guard.js - Bảo vệ các trang thuộc khu vực Chuyên gia
 * Kiểm tra xác thực và vai trò:
 * - Chưa đăng nhập -> chuyển hướng sang /login.html?redirect=...
 * - Sai vai trò -> hiển thị thông báo "Chỉ dành cho chuyên gia" (không trắng trang)
 */
import { initAuth } from '../auth.js';
import { getCurrentUser } from '../auth-state.js';

export async function requireExpertRole(containerId = 'expertPageContainer') {
  // 1. Chờ xác thực hoàn tất
  await initAuth();
  const user = getCurrentUser();

  // 2. Chưa đăng nhập -> Chuyển hướng sang đăng nhập
  if (!user) {
    const currentPath = window.location.pathname + window.location.search;
    window.location.href = `/login.html?redirect=${encodeURIComponent(currentPath)}`;
    return null;
  }

  // 3. Đã đăng nhập nhưng sai vai trò (không phải expert)
  if (user.role !== 'expert') {
    const container = document.getElementById(containerId);
    if (container) {
      container.innerHTML = '';
      const deniedCard = document.createElement('div');
      deniedCard.className = 'expert-access-denied-card';

      const icon = document.createElement('i');
      icon.className = 'fa-solid fa-shield-halved expert-denied-icon';
      deniedCard.appendChild(icon);

      const title = document.createElement('h2');
      title.className = 'expert-denied-title';
      title.textContent = 'Quyền truy cập bị từ chối';
      deniedCard.appendChild(title);

      const msg = document.createElement('p');
      msg.className = 'expert-denied-desc';
      msg.textContent = 'Khu vực này chỉ dành riêng cho chuyên gia tư vấn tâm lý. Tài khoản hiện tại của bạn không có quyền truy cập.';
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
