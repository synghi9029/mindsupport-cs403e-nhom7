/**
 * Module hiển thị Tin hoạt động & Bài viết chuyên đề trên Trang chủ từ API
 * Giữ nguyên cấu trúc HTML, class CSS và các thuộc tính data-read-article
 */
import { apiGet } from './api.js';
import { assetUrl } from './asset-url.js';

/**
 * Định dạng ngày giờ từ chuỗi ISO sang DD/MM/YYYY
 */
function formatDateVN(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Render danh sách Tin hoạt động vào .activities-grid
 */
function renderActivities(activities) {
  const container = document.querySelector('.activities-section .activities-grid');
  if (!container || !Array.isArray(activities) || activities.length === 0) return;

  const fragment = document.createDocumentFragment();

  activities.forEach(item => {
    const card = document.createElement('article');
    card.className = 'activity-card';
    card.setAttribute('data-read-article', '');
    card.setAttribute('data-post-id', String(item.id));
    card.setAttribute('data-category', 'activity');
    card.setAttribute('data-title', item.title || '');
    card.setAttribute('data-date', formatDateVN(item.created_at));
    card.setAttribute('data-img', item.cover_image || '');
    // Lưu ý: data-content lưu trữ text thuần từ CSDL để modal article-reader xử lý tách đoạn
    card.setAttribute('data-content', item.summary || item.title || '');

    // 1. Thumb Wrap
    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'activity-thumb-wrap';

    const img = document.createElement('img');
    img.src = assetUrl(item.cover_image || '/images/cropped-Logo-Share-Transparent-bgr.png');
    img.alt = item.title || 'Tin hoạt động';
    img.className = 'activity-thumb-img';

    const tag = document.createElement('span');
    tag.className = 'activity-tag';
    tag.textContent = 'Thông báo';

    thumbWrap.appendChild(img);
    thumbWrap.appendChild(tag);

    // 2. Body
    const body = document.createElement('div');
    body.className = 'activity-body';

    const dateDiv = document.createElement('div');
    dateDiv.className = 'activity-date';
    const calIcon = document.createElement('i');
    calIcon.className = 'fa-regular fa-calendar';
    dateDiv.appendChild(calIcon);
    dateDiv.append(` ${formatDateVN(item.created_at)}`);

    const titleH3 = document.createElement('h3');
    titleH3.className = 'activity-title';
    titleH3.textContent = item.title || '';

    const excerptP = document.createElement('p');
    excerptP.className = 'activity-excerpt';
    excerptP.textContent = item.summary || '';

    const footer = document.createElement('div');
    footer.className = 'activity-footer';
    footer.innerHTML = '<span class="service-link">Chi tiết <i class="fa-solid fa-arrow-right"></i></span>';

    body.appendChild(dateDiv);
    body.appendChild(titleH3);
    body.appendChild(excerptP);
    body.appendChild(footer);

    card.appendChild(thumbWrap);
    card.appendChild(body);

    fragment.appendChild(card);
  });

  container.innerHTML = '';
  container.appendChild(fragment);
}

/**
 * Render danh sách Chuyên đề tâm lý vào các tab panel của #topics
 */
function renderTopics(topics) {
  // Tìm panel tab 1 (Hôn nhân - Gia đình) là tab mặc định đang active
  const defaultPanel = document.querySelector('#tab-hon-nhan .topics-grid') || 
                       document.querySelector('.tab-panel.active .topics-grid');
  if (!defaultPanel || !Array.isArray(topics) || topics.length === 0) return;

  const fragment = document.createDocumentFragment();

  topics.forEach(item => {
    const card = document.createElement('div');
    card.className = 'topic-item-card';
    card.setAttribute('data-read-article', '');
    card.setAttribute('data-post-id', String(item.id));
    card.setAttribute('data-category', 'topic');
    card.setAttribute('data-title', item.title || '');
    card.setAttribute('data-date', formatDateVN(item.created_at));
    card.setAttribute('data-img', item.cover_image || '');
    card.setAttribute('data-content', item.summary || item.title || '');

    // Thumb
    const thumb = document.createElement('div');
    thumb.className = 'topic-item-thumb';
    const img = document.createElement('img');
    img.src = assetUrl(item.cover_image || '/images/cropped-Logo-Share-Transparent-bgr.png');
    img.alt = item.title || 'Chuyên đề tâm lý';
    img.className = 'topic-item-img';
    thumb.appendChild(img);

    // Body
    const body = document.createElement('div');
    body.className = 'topic-item-body';

    const dateDiv = document.createElement('div');
    dateDiv.className = 'topic-item-date';
    const clockIcon = document.createElement('i');
    clockIcon.className = 'fa-regular fa-clock';
    dateDiv.appendChild(clockIcon);
    dateDiv.append(` ${formatDateVN(item.created_at)}`);

    const titleH4 = document.createElement('h4');
    titleH4.className = 'topic-item-title';
    titleH4.textContent = item.title || '';

    const descP = document.createElement('p');
    descP.className = 'topic-item-desc';
    descP.textContent = item.summary || '';

    const linkSpan = document.createElement('span');
    linkSpan.className = 'topic-item-link';
    linkSpan.innerHTML = 'Đọc bài viết <i class="fa-solid fa-arrow-right"></i>';

    body.appendChild(dateDiv);
    body.appendChild(titleH4);
    body.appendChild(descP);
    body.appendChild(linkSpan);

    card.appendChild(thumb);
    card.appendChild(body);

    fragment.appendChild(card);
  });

  defaultPanel.innerHTML = '';
  defaultPanel.appendChild(fragment);
}

/**
 * Tải và render bài viết từ API /api/posts
 */
export async function renderHomePosts() {
  try {
    const data = await apiGet('/api/posts', { limit: 50 });
    const posts = data?.posts || [];

    if (!Array.isArray(posts) || posts.length === 0) {
      console.warn('API bài viết không trả về dữ liệu, giữ nguyên markup tĩnh.');
      return;
    }

    // Tách bài viết thành 2 nhóm: Tin hoạt động và Chuyên đề
    const activities = posts.filter(p => p.category === 'activity');
    const topics = posts.filter(p => p.category === 'topic');

    if (activities.length > 0) {
      renderActivities(activities);
    }
    if (topics.length > 0) {
      renderTopics(topics);
    }
  } catch (error) {
    console.warn('Không thể tải danh sách bài viết từ API (giữ nguyên HTML tĩnh):', error.message);
  }
}
