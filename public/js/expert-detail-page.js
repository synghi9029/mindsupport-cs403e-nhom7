/**
 * Logic trang chi tiết chuyên gia (/expert-detail.html?id=)
 * An toàn tuyệt đối: textContent, xử lý lỗi 404 thân thiện, <= 300 dòng
 */
import { initCommonPage } from './pages-init.js';
import { apiGet } from './api.js';
import { assetUrl, attachImageFallback } from './asset-url.js';
import { formatCurrency, formatRating, formatDate } from './format.js';

export async function initExpertDetailPage() {
  await initCommonPage();

  const urlParams = new URLSearchParams(window.location.search);
  const expertId = urlParams.get('id');

  if (!expertId || !/^\d+$/.test(expertId.trim())) {
    showErrorState('Mã chuyên gia không hợp lệ hoặc thiếu thông tin.');
    return;
  }

  await loadExpertDetail(parseInt(expertId.trim(), 10));
}

function showErrorState(message) {
  const container = document.getElementById('expertDetailContainer');
  if (!container) return;

  container.innerHTML = '';
  const errorBox = document.createElement('div');
  errorBox.className = 'friendly-error-state';

  const icon = document.createElement('i');
  icon.className = 'fa-solid fa-user-slash friendly-error-icon';
  errorBox.appendChild(icon);

  const title = document.createElement('h2');
  title.className = 'friendly-error-title';
  title.textContent = 'Không tìm thấy chuyên gia';
  errorBox.appendChild(title);

  const desc = document.createElement('p');
  desc.className = 'friendly-error-desc';
  desc.textContent = message || 'Chuyên gia bạn đang tìm kiếm không tồn tại hoặc đã ngừng hoạt động.';
  errorBox.appendChild(desc);

  const backLink = document.createElement('a');
  backLink.href = '/experts.html';
  backLink.className = 'btn btn-primary btn-sm';
  backLink.textContent = 'Quay lại danh sách chuyên gia';
  errorBox.appendChild(backLink);

  container.appendChild(errorBox);
}

async function loadExpertDetail(expertId) {
  const container = document.getElementById('expertDetailContainer');
  if (!container) return;

  try {
    const [detailRes, slotsRes, reviewsRes] = await Promise.all([
      apiGet(`/api/experts/${expertId}`),
      apiGet(`/api/experts/${expertId}/slots`),
      apiGet(`/api/experts/${expertId}/reviews`)
    ]);

    const expert = detailRes.expert;
    if (!expert) {
      showErrorState('Không tìm thấy thông tin chuyên gia.');
      return;
    }

    renderExpertDetail(expert, slotsRes.slots || [], reviewsRes.reviews || [], container);
  } catch (err) {
    showErrorState(err.message || 'Có lỗi xảy ra khi tải thông tin chuyên gia.');
  }
}

function renderExpertDetail(expert, slots, reviews, container) {
  container.innerHTML = '';

  const wrap = document.createElement('div');
  wrap.className = 'expert-detail-wrap';

  // 1. Header with Avatar & Basic Info
  const header = document.createElement('div');
  header.className = 'expert-detail-header';

  const avatar = document.createElement('img');
  avatar.className = 'expert-detail-avatar';
  avatar.src = assetUrl(expert.avatar_url, '/images/cropped-Nhan-dang-Site-180x180.jpg');
  avatar.alt = expert.full_name;
  attachImageFallback(avatar, expert.full_name);
  header.appendChild(avatar);

  const info = document.createElement('div');
  info.className = 'expert-detail-info';

  const name = document.createElement('h1');
  name.className = 'expert-detail-name';
  name.textContent = expert.full_name;
  info.appendChild(name);

  const spec = document.createElement('div');
  spec.style.fontSize = '1.05rem';
  spec.style.color = '#2563eb';
  spec.style.fontWeight = '600';
  spec.style.marginBottom = '8px';
  spec.textContent = expert.specialty || 'Tham vấn tâm lý';
  info.appendChild(spec);

  const metaRow = document.createElement('div');
  metaRow.style.display = 'flex';
  metaRow.style.gap = '16px';
  metaRow.style.fontSize = '0.92rem';
  metaRow.style.color = '#64748b';
  metaRow.style.marginBottom = '12px';

  const expSpan = document.createElement('span');
  expSpan.textContent = `${expert.experience_years || 0} năm kinh nghiệm`;
  metaRow.appendChild(expSpan);

  const starSpan = document.createElement('span');
  const starIcon = document.createElement('i');
  starIcon.className = 'fa-solid fa-star expert-rating-star';
  starSpan.appendChild(starIcon);
  starSpan.appendChild(document.createTextNode(` ${formatRating(expert.rating_avg)} (${expert.rating_count || 0} đánh giá)`));
  metaRow.appendChild(starSpan);
  info.appendChild(metaRow);

  const priceRow = document.createElement('div');
  priceRow.style.fontSize = '1.15rem';
  priceRow.style.fontWeight = '700';
  priceRow.style.color = '#047857';
  priceRow.style.marginBottom = '16px';
  priceRow.textContent = `Phí tham vấn: ${formatCurrency(expert.price_per_session)} / buổi`;
  info.appendChild(priceRow);

  const bookBtn = document.createElement('a');
  bookBtn.href = `/booking.html?expert=${expert.id}`;
  bookBtn.className = 'btn btn-primary';
  bookBtn.innerHTML = '<i class="fa-solid fa-calendar-check"></i> Đặt lịch hẹn ngay';
  info.appendChild(bookBtn);

  header.appendChild(info);
  wrap.appendChild(header);

  // 2. Qualifications
  if (expert.qualifications) {
    const qualTitle = document.createElement('h2');
    qualTitle.className = 'expert-detail-section-title';
    qualTitle.textContent = 'Học vấn & Bằng cấp chuyên môn';
    wrap.appendChild(qualTitle);

    const qualText = document.createElement('div');
    qualText.className = 'expert-detail-bio';
    qualText.textContent = expert.qualifications;
    wrap.appendChild(qualText);
  }

  // 3. Bio / Introduction
  const bioTitle = document.createElement('h2');
  bioTitle.className = 'expert-detail-section-title';
  bioTitle.textContent = 'Giới thiệu & Triết lý đồng hành';
  wrap.appendChild(bioTitle);

  const bioText = document.createElement('div');
  bioText.className = 'expert-detail-bio';
  bioText.textContent = expert.bio || 'Chuyên gia chưa cập nhật thông tin giới thiệu chi tiết.';
  wrap.appendChild(bioText);

  // 4. Available Slots Grouped by Day
  const slotsTitle = document.createElement('h2');
  slotsTitle.className = 'expert-detail-section-title';
  slotsTitle.textContent = 'Lịch rảnh tham vấn sắp tới';
  wrap.appendChild(slotsTitle);

  renderAvailableSlots(slots, expert.id, wrap);

  // 5. Customer Reviews
  const reviewsTitle = document.createElement('h2');
  reviewsTitle.className = 'expert-detail-section-title';
  reviewsTitle.textContent = `Đánh giá từ khách hàng (${reviews.length})`;
  wrap.appendChild(reviewsTitle);

  renderReviewsList(reviews, wrap);

  container.appendChild(wrap);
}

function renderAvailableSlots(slots, expertId, container) {
  if (slots.length === 0) {
    const p = document.createElement('p');
    p.style.color = '#64748b';
    p.style.fontStyle = 'italic';
    p.textContent = 'Hiện tại chuyên gia chưa có khung giờ rảnh khả dụng trong thời gian tới.';
    container.appendChild(p);
    return;
  }

  const groups = {};
  slots.forEach(slot => {
    const dayKey = String(slot.start_at).substring(0, 10);
    if (!groups[dayKey]) groups[dayKey] = [];
    groups[dayKey].push(slot);
  });

  const slotsWrap = document.createElement('div');
  slotsWrap.style.marginBottom = '24px';

  Object.keys(groups).sort().forEach(dayKey => {
    const dayGroup = document.createElement('div');
    dayGroup.style.marginBottom = '16px';

    const dayHeading = document.createElement('div');
    dayHeading.style.fontWeight = '600';
    dayHeading.style.color = '#334155';
    dayHeading.style.marginBottom = '8px';
    dayHeading.textContent = `Ngày ${formatDate(dayKey)}:`;
    dayGroup.appendChild(dayHeading);

    const slotBtnsWrap = document.createElement('div');
    slotBtnsWrap.style.display = 'flex';
    slotBtnsWrap.style.flexWrap = 'wrap';
    slotBtnsWrap.style.gap = '8px';

    groups[dayKey].forEach(slot => {
      const link = document.createElement('a');
      link.href = `/booking.html?expert=${expertId}&slot=${slot.id}`;
      link.className = 'btn btn-outline btn-xs';
      link.style.borderRadius = '20px';
      link.style.padding = '6px 14px';

      const sTime = new Date(slot.start_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false });
      const eTime = new Date(slot.end_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false });
      link.textContent = `${sTime} - ${eTime}`;
      slotBtnsWrap.appendChild(link);
    });

    dayGroup.appendChild(slotBtnsWrap);
    slotsWrap.appendChild(dayGroup);
  });

  container.appendChild(slotsWrap);
}

function renderReviewsList(reviews, container) {
  if (reviews.length === 0) {
    const p = document.createElement('p');
    p.style.color = '#64748b';
    p.style.fontStyle = 'italic';
    p.textContent = 'Chuyên gia chưa có bài đánh giá nào.';
    container.appendChild(p);
    return;
  }

  const list = document.createElement('div');
  list.className = 'reviews-list';

  reviews.forEach(r => {
    const card = document.createElement('div');
    card.className = 'review-card';

    const header = document.createElement('div');
    header.className = 'review-card-header';

    const author = document.createElement('span');
    author.className = 'review-user-name';
    author.textContent = r.customer_name || 'Khách hàng';
    header.appendChild(author);

    const date = document.createElement('span');
    date.className = 'review-date';
    date.textContent = formatDate(r.created_at);
    header.appendChild(date);
    card.appendChild(header);

    const stars = document.createElement('div');
    stars.style.color = '#f59e0b';
    stars.style.fontSize = '0.85rem';
    stars.style.marginBottom = '6px';
    for (let i = 1; i <= 5; i++) {
      const star = document.createElement('i');
      star.className = i <= r.rating ? 'fa-solid fa-star' : 'fa-regular fa-star';
      stars.appendChild(star);
    }
    card.appendChild(stars);

    if (r.comment) {
      const comment = document.createElement('p');
      comment.className = 'review-comment';
      comment.textContent = r.comment;
      card.appendChild(comment);
    }

    list.appendChild(card);
  });

  container.appendChild(list);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initExpertDetailPage);
} else {
  initExpertDetailPage();
}
