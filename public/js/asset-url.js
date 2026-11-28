/**
 * Tiện ích xử lý URL tài nguyên tĩnh và fallback ảnh chuyên gia / người dùng
 */

/**
 * Chuẩn hóa URL tài nguyên tĩnh:
 * - Trả về '' nếu đường dẫn rỗng hoặc không hợp lệ
 * - Giữ nguyên nếu bắt đầu bằng '/' hoặc 'http'
 * - Thêm '/' ở đầu cho các đường dẫn tương đối (ví dụ 'images/...' -> '/images/...')
 * @param {string} path
 * @returns {string}
 */
export function assetUrl(path) {
  if (!path || typeof path !== 'string') return '';
  const trimmed = path.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') || trimmed.toLowerCase().startsWith('http:') || trimmed.toLowerCase().startsWith('https:')) {
    return trimmed;
  }
  return '/' + trimmed;
}

export const getAssetUrl = assetUrl;


/**
 * Gắn xử lý onerror cho thẻ img:
 * Khi tải ảnh thất bại, thay thế phần tử img bằng vòng tròn hiển thị chữ cái đầu của tên
 * @param {HTMLImageElement} imgEl - Phần tử ảnh cần gắn listener
 * @param {string} name - Họ tên để lấy chữ cái đầu
 * @param {string} fallbackClass - Class CSS định kiểu vòng tròn thay thế
 */
export function attachImageFallback(imgEl, name = '', fallbackClass = 'expert-avatar-fallback') {
  if (!imgEl) return;
  imgEl.addEventListener('error', () => {
    const trimmedName = (name && typeof name === 'string') ? name.trim() : '';
    const initial = (trimmedName ? trimmedName.charAt(0) : 'U').toUpperCase();
    const fallbackEl = document.createElement('div');
    fallbackEl.className = fallbackClass;
    fallbackEl.textContent = initial;
    imgEl.replaceWith(fallbackEl);
  }, { once: true });
}
