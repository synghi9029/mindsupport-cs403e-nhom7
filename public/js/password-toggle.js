/**
 * Điều khiển nút hiện/ẩn mật khẩu dùng chung cho các ô input type="password"
 */
export function initPasswordToggles(root = document) {
  const wrappers = root.querySelectorAll('.password-field-wrap');
  wrappers.forEach(wrap => {
    const input = wrap.querySelector('input');
    const btn = wrap.querySelector('.password-toggle-btn');
    const icon = btn?.querySelector('i');
    if (!input || !btn || btn.dataset.bound === 'true') return;

    btn.dataset.bound = 'true';
    btn.addEventListener('click', () => {
      const willShow = input.type === 'password';
      input.type = willShow ? 'text' : 'password';

      btn.setAttribute('aria-pressed', willShow ? 'true' : 'false');
      btn.setAttribute('aria-label', willShow ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');

      if (icon) {
        icon.classList.toggle('fa-eye', !willShow);
        icon.classList.toggle('fa-eye-slash', willShow);
      }
    });
  });
}
