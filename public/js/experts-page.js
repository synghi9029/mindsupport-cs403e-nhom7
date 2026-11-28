/**
 * Logic trang danh sách chuyên gia (/experts.html)
 * An toàn tuyệt đối: textContent, debounced search, assetUrl, <= 300 dòng
 */
import { initCommonPage } from './pages-init.js';
import { apiGet } from './api.js';
import { assetUrl, attachImageFallback } from './asset-url.js';
import { formatCurrency, formatRating } from './format.js';

let debounceTimer = null;

export async function initExpertsPage() {
  await initCommonPage();

  const searchInput = document.getElementById('expertSearchInput');
  const specialtySelect = document.getElementById('expertSpecialtyFilter');
  const minExpSelect = document.getElementById('expertMinExpFilter');

  const triggerFilter = () => {
    loadExperts({
      q: searchInput ? searchInput.value.trim() : '',
      specialty: specialtySelect ? specialtySelect.value : '',
      minExp: minExpSelect ? minExpSelect.value : ''
    });
  };

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(triggerFilter, 300);
    });
  }
  if (specialtySelect) {
    specialtySelect.addEventListener('change', triggerFilter);
  }
  if (minExpSelect) {
    minExpSelect.addEventListener('change', triggerFilter);
  }

  await loadExperts();
}

async function loadExperts({ q = '', specialty = '', minExp = '' } = {}) {
  const container = document.getElementById('expertsListContainer');
  if (!container) return;

  container.innerHTML = '';
  const loading = document.createElement('div');
  loading.style.textAlign = 'center';
  loading.style.gridColumn = '1 / -1';
  loading.style.padding = '40px';
  loading.style.color = 'var(--text-muted)';
  loading.textContent = 'Đang tải danh sách chuyên gia...';
  container.appendChild(loading);

  try {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (specialty) params.set('specialty', specialty);
    if (minExp) params.set('min_exp', minExp);
    const queryStr = params.toString();
    const url = queryStr ? `/api/experts?${queryStr}` : '/api/experts';
    const data = await apiGet(url);
    const experts = data.experts || [];

    renderExperts(experts, container);
  } catch (err) {
    container.innerHTML = '';
    const errorEl = document.createElement('div');
    errorEl.style.textAlign = 'center';
    errorEl.style.gridColumn = '1 / -1';
    errorEl.style.padding = '40px';
    errorEl.textContent = 'Không thể tải danh sách chuyên gia: ' + err.message;
    container.appendChild(errorEl);
  }
}

function renderExperts(experts, container) {
  container.innerHTML = '';

  if (experts.length === 0) {
    const empty = document.createElement('div');
    empty.style.textAlign = 'center';
    empty.style.gridColumn = '1 / -1';
    empty.style.padding = '50px 20px';
    empty.style.color = 'var(--text-muted)';
    empty.textContent = 'Không tìm thấy chuyên gia nào phù hợp.';
    container.appendChild(empty);
    return;
  }

  experts.forEach(exp => {
    const card = document.createElement('div');
    card.className = 'expert-card';

    // Image
    const imgWrap = document.createElement('div');
    imgWrap.className = 'expert-card-img-wrap';
    const img = document.createElement('img');
    img.className = 'expert-card-img';
    img.loading = 'lazy';
    img.src = assetUrl(exp.avatar_url, '/images/cropped-Nhan-dang-Site-180x180.jpg');
    img.alt = exp.full_name || 'Chuyên gia';
    attachImageFallback(img, exp.full_name);
    imgWrap.appendChild(img);
    card.appendChild(imgWrap);

    // Body
    const body = document.createElement('div');
    body.className = 'expert-card-body';

    const name = document.createElement('h3');
    name.className = 'expert-card-name';
    name.textContent = exp.full_name;
    body.appendChild(name);

    const spec = document.createElement('div');
    spec.className = 'expert-card-specialty';
    spec.textContent = exp.specialty || 'Tham vấn tâm lý';
    body.appendChild(spec);

    const meta = document.createElement('div');
    meta.className = 'expert-card-meta';

    // Experience
    const expYears = document.createElement('span');
    expYears.textContent = `${exp.experience_years || 0} năm KN`;
    meta.appendChild(expYears);

    // Star rating
    const ratingWrap = document.createElement('span');
    const starIcon = document.createElement('i');
    starIcon.className = 'fa-solid fa-star expert-rating-star';
    ratingWrap.appendChild(starIcon);
    ratingWrap.appendChild(document.createTextNode(` ${formatRating(exp.rating_avg)} (${exp.rating_count || 0})`));
    meta.appendChild(ratingWrap);

    body.appendChild(meta);

    // Price
    const price = document.createElement('div');
    price.className = 'expert-card-price';
    price.textContent = `${formatCurrency(exp.price_per_session)} / buổi`;
    body.appendChild(price);

    // Actions
    const actions = document.createElement('div');
    actions.className = 'expert-card-actions';

    const detailBtn = document.createElement('a');
    detailBtn.href = `/expert-detail.html?id=${exp.id}`;
    detailBtn.className = 'btn btn-outline btn-sm';
    detailBtn.style.textAlign = 'center';
    detailBtn.textContent = 'Xem chi tiết';
    actions.appendChild(detailBtn);

    const bookBtn = document.createElement('a');
    bookBtn.href = `/booking.html?expert=${exp.id}`;
    bookBtn.className = 'btn btn-primary btn-sm';
    bookBtn.style.textAlign = 'center';
    bookBtn.textContent = 'Đặt lịch';
    actions.appendChild(bookBtn);

    body.appendChild(actions);
    card.appendChild(body);
    container.appendChild(card);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initExpertsPage);
} else {
  initExpertsPage();
}
