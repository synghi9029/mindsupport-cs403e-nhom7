/**
 * Theme Toggle (Light / Dark)
 * Nguồn: app.js dòng 20–40
 */
import { showToast } from './toast.js';

export function initThemeToggle() {
  const toggleBtn = document.getElementById('themeToggleBtn');
  if (!toggleBtn) return;

  const currentTheme = localStorage.getItem('share_theme') || 'light';
  if (currentTheme === 'dark') {
    document.body.classList.add('dark-mode');
    toggleBtn.innerHTML = '<i class="fa-solid fa-sun"></i>';
  }

  toggleBtn.addEventListener('click', () => {
    document.body.classList.toggle('dark-mode');
    const isDark = document.body.classList.contains('dark-mode');
    localStorage.setItem('share_theme', isDark ? 'dark' : 'light');
    toggleBtn.innerHTML = isDark ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
    showToast(isDark ? 'Đã bật chế độ dịu mắt (Dark mode)' : 'Đã bật chế độ sáng');
  });
}
