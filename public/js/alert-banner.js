/**
 * alert-banner.js - Component banner thông báo dùng chung (lỗi / thành công / cảnh báo).
 *
 * Quy ước: phần tử chứa là một <div id="..." class="alert" hidden></div> rỗng trong HTML.
 * Khối chỉ hiện khi showAlert được gọi với nội dung thật; message rỗng => ẩn hẳn và xóa sạch con,
 * nên không bao giờ có khung rỗng. Mọi nội dung hiển thị bằng textContent (không innerHTML).
 */

const TYPE_ICON = {
  error: 'fa-exclamation',
  success: 'fa-check',
  warning: 'fa-exclamation'
};

function resolveTarget(target) {
  return typeof target === 'string' ? document.getElementById(target) : target;
}

/** Chấp nhận cả 'error' lẫn 'alert-error' (tên cũ của các trang admin). */
function normalizeType(type) {
  const t = String(type || 'error').replace(/^alert-/, '');
  return TYPE_ICON[t] ? t : 'error';
}

export function hideAlert(target) {
  const el = resolveTarget(target);
  if (!el) return;
  el.replaceChildren();
  el.className = 'alert';
  el.removeAttribute('role');
  el.hidden = true;
}

/**
 * @param {string|HTMLElement} target - id hoặc phần tử chứa banner
 * @param {string} message - nội dung; rỗng/chỉ khoảng trắng => ẩn banner
 * @param {'error'|'success'|'warning'} type
 * @param {{dismissible?: boolean}} options - dismissible=false để bỏ nút đóng (×)
 */
export function showAlert(target, message, type = 'error', { dismissible = true } = {}) {
  const el = resolveTarget(target);
  if (!el) return;

  const text = message == null ? '' : String(message).trim();
  if (!text) {
    hideAlert(el);
    return;
  }

  const kind = normalizeType(type);

  const icon = document.createElement('span');
  icon.className = 'alert-icon';
  icon.setAttribute('aria-hidden', 'true');
  const iconGlyph = document.createElement('i');
  iconGlyph.className = `fa-solid ${TYPE_ICON[kind]}`;
  icon.appendChild(iconGlyph);

  const body = document.createElement('span');
  body.className = 'alert-text';
  body.textContent = text;

  const children = [icon, body];

  if (dismissible) {
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'alert-close';
    closeBtn.setAttribute('aria-label', 'Đóng thông báo');
    const closeGlyph = document.createElement('i');
    closeGlyph.className = 'fa-solid fa-xmark';
    closeBtn.appendChild(closeGlyph);
    closeBtn.addEventListener('click', () => hideAlert(el));
    children.push(closeBtn);
  }

  el.replaceChildren(...children);
  el.className = `alert alert-${kind}`;
  el.setAttribute('role', kind === 'success' ? 'status' : 'alert');

  // Chạy lại animation xuất hiện kể cả khi banner đang hiển thị và được cập nhật nội dung
  el.hidden = false;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
}

