/**
 * Logic trang danh sách bài viết công khai (/posts.html)
 * An toàn tuyệt đối: textContent, debounce search, tabs, pagination, <= 300 dòng
 */
import { initCommonPage } from './pages-init.js';
import { apiGet } from './api.js';
import { assetUrl, attachImageFallback } from './asset-url.js';
import { formatDate } from './format.js';

let currentCategory = ''; // '' = all, 'activity', 'topic'
let currentSearch = '';
let currentOffset = 0;
const PAGE_SIZE = 9;
let debounceTimer = null;

export async function initPostsPage() {
  await initCommonPage();

  setupTabs();
  setupSearch();
  await loadPosts();
}

function setupTabs() {
  const tabs = document.querySelectorAll('.public-tab-btn');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentCategory = tab.dataset.category || '';
      currentOffset = 0;
      loadPosts();
    });
  });
}

function setupSearch() {
  const searchInput = document.getElementById('postSearchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        currentSearch = e.target.value.trim();
        currentOffset = 0;
        loadPosts();
      }, 300);
    });
  }
}

async function loadPosts() {
  const container = document.getElementById('postsListContainer');
  const paginationWrap = document.getElementById('postsPagination');
  if (!container) return;

  container.innerHTML = '';
  const loading = document.createElement('div');
  loading.style.textAlign = 'center';
  loading.style.gridColumn = '1 / -1';
  loading.style.padding = '40px';
  loading.style.color = 'var(--text-muted, #64748b)';
  loading.textContent = 'Đang tải danh sách bài viết...';
  container.appendChild(loading);

  try {
    let url = `/api/posts?limit=${PAGE_SIZE}&offset=${currentOffset}`;
    if (currentCategory) url += `&category=${encodeURIComponent(currentCategory)}`;
    if (currentSearch) url += `&q=${encodeURIComponent(currentSearch)}`;

    const res = await apiGet(url);
    const posts = res.posts || [];
    const total = res.total || 0;

    renderPosts(posts, container);
    renderPagination(total, paginationWrap);
  } catch (err) {
    container.innerHTML = '';
    const errorEl = document.createElement('div');
    errorEl.style.textAlign = 'center';
    errorEl.style.gridColumn = '1 / -1';
    errorEl.style.padding = '40px';
    errorEl.textContent = 'Không thể tải danh sách bài viết: ' + err.message;
    container.appendChild(errorEl);
  }
}

function renderPosts(posts, container) {
  container.innerHTML = '';

  if (posts.length === 0) {
    const empty = document.createElement('div');
    empty.style.textAlign = 'center';
    empty.style.gridColumn = '1 / -1';
    empty.style.padding = '50px 20px';
    empty.style.color = '#64748b';
    empty.textContent = 'Không tìm thấy bài viết nào phù hợp.';
    container.appendChild(empty);
    return;
  }

  posts.forEach(post => {
    const card = document.createElement('div');
    card.className = 'post-card-public';

    // Cover image
    const img = document.createElement('img');
    img.className = 'post-card-cover';
    img.src = assetUrl(post.cover_image, '/images/cropped-Nhan-dang-Site-180x180.jpg');
    img.alt = post.title;
    attachImageFallback(img, post.title);
    card.appendChild(img);

    // Content body
    const body = document.createElement('div');
    body.className = 'post-card-content';

    const categoryBadge = document.createElement('span');
    categoryBadge.className = 'post-badge category';
    categoryBadge.style.alignSelf = 'flex-start';
    categoryBadge.style.marginBottom = '10px';
    categoryBadge.textContent = post.category === 'activity' ? 'Tin hoạt động' : 'Chuyên đề';
    body.appendChild(categoryBadge);

    const titleLink = document.createElement('a');
    titleLink.className = 'post-card-title-link';
    titleLink.href = `/post-detail.html?id=${post.id}`;
    titleLink.textContent = post.title;
    body.appendChild(titleLink);

    const desc = document.createElement('p');
    desc.className = 'post-card-desc';
    desc.textContent = post.summary || '';
    body.appendChild(desc);

    const meta = document.createElement('div');
    meta.className = 'post-card-meta';

    const authorSpan = document.createElement('span');
    const authorIcon = document.createElement('i');
    authorIcon.className = 'fa-solid fa-user-pen';
    authorSpan.appendChild(authorIcon);
    authorSpan.appendChild(document.createTextNode(` ${post.author_name || 'Tác giả'}`));
    meta.appendChild(authorSpan);

    const dateSpan = document.createElement('span');
    dateSpan.textContent = formatDate(post.created_at);
    meta.appendChild(dateSpan);

    body.appendChild(meta);
    card.appendChild(body);
    container.appendChild(card);
  });
}

function renderPagination(total, container) {
  if (!container) return;
  container.innerHTML = '';

  const totalPages = Math.ceil(total / PAGE_SIZE);
  if (totalPages <= 1) return;

  const currentPage = Math.floor(currentOffset / PAGE_SIZE) + 1;

  // Previous button
  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'page-btn';
  prevBtn.textContent = 'Trang trước';
  prevBtn.disabled = currentPage === 1;
  prevBtn.addEventListener('click', () => {
    if (currentPage > 1) {
      currentOffset = (currentPage - 2) * PAGE_SIZE;
      loadPosts();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });
  container.appendChild(prevBtn);

  // Page numbers
  for (let p = 1; p <= totalPages; p++) {
    const pageBtn = document.createElement('button');
    pageBtn.type = 'button';
    pageBtn.className = `page-btn ${p === currentPage ? 'active' : ''}`;
    pageBtn.textContent = String(p);
    pageBtn.addEventListener('click', () => {
      if (p !== currentPage) {
        currentOffset = (p - 1) * PAGE_SIZE;
        loadPosts();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
    container.appendChild(pageBtn);
  }

  // Next button
  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'page-btn';
  nextBtn.textContent = 'Trang sau';
  nextBtn.disabled = currentPage === totalPages;
  nextBtn.addEventListener('click', () => {
    if (currentPage < totalPages) {
      currentOffset = currentPage * PAGE_SIZE;
      loadPosts();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });
  container.appendChild(nextBtn);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPostsPage);
} else {
  initPostsPage();
}
