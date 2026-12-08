/**
 * Module hiển thị danh sách chuyên gia trên Trang chủ từ API
 * Giữ nguyên cấu trúc HTML, class CSS và hành vi tương tác gốc
 */
import { apiGet } from './api.js';
import { assetUrl, attachImageFallback } from './asset-url.js';

/**
 * Hàm escape ký tự đặc biệt phòng chống tấn công XSS
 */
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Khởi tạo và render danh sách chuyên gia từ API /api/experts
 */
export async function renderHomeExperts() {
  const container = document.querySelector('.experts-section .experts-grid');
  if (!container) return;

  try {
    const data = await apiGet('/api/experts?limit=4');
    const experts = data?.experts || [];

    // Nếu không có dữ liệu trả về từ API thì giữ nguyên HTML tĩnh dự phòng
    if (!Array.isArray(experts) || experts.length === 0) {
      console.warn('API chuyên gia không trả về dữ liệu, giữ nguyên markup tĩnh.');
      return;
    }

    // Tạo Fragment chứa các card mới để không gián đoạn DOM
    const fragment = document.createDocumentFragment();

    experts.forEach(exp => {
      const card = document.createElement('div');
      card.className = 'expert-card';

      // 1. Avatar Wrap
      const avatarWrap = document.createElement('div');
      avatarWrap.className = 'expert-avatar-wrap';
      const img = document.createElement('img');
      img.src = assetUrl(exp.avatar_url || '/images/cropped-Logo-Share-Transparent-bgr.png');
      img.alt = exp.full_name || 'Chuyên gia tâm lý';
      img.className = 'expert-avatar-img';
      attachImageFallback(img, exp.full_name, 'expert-avatar-fallback');
      avatarWrap.appendChild(img);

      // 2. Info Wrap
      const infoWrap = document.createElement('div');
      infoWrap.className = 'expert-info';

      const roleBadge = document.createElement('span');
      roleBadge.className = 'expert-role-badge';
      roleBadge.textContent = exp.specialty || 'Chuyên gia tâm lý';

      const nameHeading = document.createElement('h3');
      nameHeading.className = 'expert-name';
      nameHeading.textContent = exp.full_name || '';

      const bioP = document.createElement('p');
      bioP.className = 'expert-bio';
      bioP.textContent = exp.bio || '';

      const footer = document.createElement('div');
      footer.className = 'expert-card-footer';
      footer.style.display = 'flex';
      footer.style.gap = '10px';
      footer.style.flexWrap = 'wrap';

      const detailLink = document.createElement('a');
      detailLink.href = `/expert-detail.html?id=${exp.id}`;
      detailLink.className = 'btn btn-outline btn-sm';
      detailLink.textContent = 'Xem chi tiết';

      const bookingBtn = document.createElement('button');
      bookingBtn.type = 'button';
      bookingBtn.className = 'btn btn-primary btn-sm';
      bookingBtn.setAttribute('data-open-modal', 'bookingModal');
      bookingBtn.setAttribute('data-expert-id', exp.id);
      bookingBtn.setAttribute('data-expert', exp.full_name || '');
      bookingBtn.innerHTML = '<i class="fa-regular fa-calendar-check"></i> Đặt lịch hẹn';

      footer.appendChild(detailLink);
      footer.appendChild(bookingBtn);

      infoWrap.appendChild(roleBadge);
      infoWrap.appendChild(nameHeading);
      infoWrap.appendChild(bioP);
      infoWrap.appendChild(footer);

      card.appendChild(avatarWrap);
      card.appendChild(infoWrap);

      fragment.appendChild(card);
    });

    // Sau khi đã chuẩn bị xong fragment mới thay thế nội dung container
    container.innerHTML = '';
    container.appendChild(fragment);
  } catch (error) {
    // Nếu có lỗi mạng hoặc API: giữ nguyên HTML tĩnh ban đầu
    console.warn('Không thể tải danh sách chuyên gia từ API (giữ nguyên HTML tĩnh):', error.message);
  }
}
