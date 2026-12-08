/**
 * Logic trang chi tiết bài viết công khai (/post-detail.html?id=)
 * An toàn tuyệt đối: textContent, tách đoạn \n thành thẻ p, <= 300 dòng
 */
import { initCommonPage } from './pages-init.js';
import { apiGet } from './api.js';
import { assetUrl, attachImageFallback } from './asset-url.js';
import { formatDate } from './format.js';

export async function initPostDetailPage() {
  await initCommonPage();

  const urlParams = new URLSearchParams(window.location.search);
  const postId = urlParams.get('id');

  if (!postId || !/^\d+$/.test(postId.trim())) {
    showErrorState('Mã bài viết không hợp lệ hoặc thiếu thông tin.');
    return;
  }

  await loadPostDetail(parseInt(postId.trim(), 10));
}

function showErrorState(message) {
  const container = document.getElementById('postDetailContainer');
  if (!container) return;

  container.innerHTML = '';
  const errorBox = document.createElement('div');
  errorBox.className = 'friendly-error-state';

  const icon = document.createElement('i');
  icon.className = 'fa-solid fa-newspaper friendly-error-icon';
  errorBox.appendChild(icon);

  const title = document.createElement('h2');
  title.className = 'friendly-error-title';
  title.textContent = 'Không tìm thấy bài viết';
  errorBox.appendChild(title);

  const desc = document.createElement('p');
  desc.className = 'friendly-error-desc';
  desc.textContent = message || 'Bài viết bạn đang tìm kiếm không tồn tại, chưa được phê duyệt hoặc đã bị gỡ bỏ.';
  errorBox.appendChild(desc);

  const backLink = document.createElement('a');
  backLink.href = '/posts.html';
  backLink.className = 'btn btn-primary btn-sm';
  backLink.textContent = 'Quay lại danh sách bài viết';
  errorBox.appendChild(backLink);

  container.appendChild(errorBox);
}

async function loadPostDetail(postId) {
  const container = document.getElementById('postDetailContainer');
  if (!container) return;

  try {
    const res = await apiGet(`/api/posts/${postId}`);
    const post = res.post;

    if (!post) {
      showErrorState('Không tìm thấy bài viết.');
      return;
    }

    renderPostDetail(post, container);
  } catch (err) {
    showErrorState(err.message || 'Có lỗi xảy ra khi tải bài viết.');
  }
}

function renderPostDetail(post, container) {
  container.innerHTML = '';

  const wrap = document.createElement('article');
  wrap.className = 'post-detail-wrap';

  // Category Badge
  const catBadge = document.createElement('span');
  catBadge.className = 'post-badge category';
  catBadge.style.marginBottom = '14px';
  catBadge.style.display = 'inline-block';
  catBadge.textContent = post.category === 'activity' ? 'Tin hoạt động' : 'Chuyên đề';
  wrap.appendChild(catBadge);

  // Title
  const title = document.createElement('h1');
  title.className = 'post-detail-title';
  title.textContent = post.title;
  wrap.appendChild(title);

  // Metadata: Author & Date
  const meta = document.createElement('div');
  meta.className = 'post-detail-meta';

  const authorSpan = document.createElement('span');
  const authorIcon = document.createElement('i');
  authorIcon.className = 'fa-solid fa-user-pen';
  authorSpan.appendChild(authorIcon);
  authorSpan.appendChild(document.createTextNode(` Tác giả: ${post.author_name || 'SHARE'}`));
  meta.appendChild(authorSpan);

  const dateSpan = document.createElement('span');
  const calIcon = document.createElement('i');
  calIcon.className = 'fa-regular fa-calendar-days';
  dateSpan.appendChild(calIcon);
  dateSpan.appendChild(document.createTextNode(` ${formatDate(post.created_at)}`));
  meta.appendChild(dateSpan);

  wrap.appendChild(meta);

  // Cover Image
  const img = document.createElement('img');
  img.className = 'post-detail-cover';
  img.src = assetUrl(post.cover_image, '/images/cropped-Nhan-dang-Site-180x180.jpg');
  img.alt = post.title;
  attachImageFallback(img, post.title);
  wrap.appendChild(img);

  // Body content: split by "\n" into <p> tags using textContent
  const body = document.createElement('div');
  body.className = 'post-detail-body';

  const rawContent = post.content || '';
  const paragraphs = rawContent.split(/\r?\n+/);

  paragraphs.forEach(paraText => {
    const trimmed = paraText.trim();
    if (trimmed) {
      const p = document.createElement('p');
      p.textContent = trimmed;
      body.appendChild(p);
    }
  });

  wrap.appendChild(body);

  // Call-to-action Banner: chỉ hiển thị đặt lịch tư vấn với bài Chuyên đề tâm lý
  if (post.category !== 'activity') {
    const cta = document.createElement('div');
    cta.className = 'post-detail-cta';

    const ctaTitle = document.createElement('h3');
    ctaTitle.style.color = '#15803d';
    ctaTitle.style.marginBottom = '8px';
    ctaTitle.textContent = 'Bạn cần người lắng nghe và chia sẻ?';
    cta.appendChild(ctaTitle);

    const ctaDesc = document.createElement('p');
    ctaDesc.style.color = '#374151';
    ctaDesc.style.marginBottom = '16px';
    ctaDesc.textContent = 'Đội ngũ chuyên gia tâm lý tại Trung tâm SHARE luôn sẵn sàng đồng hành cùng bạn trên hành trình chăm sóc sức khỏe tinh thần.';
    cta.appendChild(ctaDesc);

    const bookBtn = document.createElement('a');
    bookBtn.href = '/booking.html';
    bookBtn.className = 'btn btn-primary';
    bookBtn.innerHTML = '<i class="fa-solid fa-calendar-check"></i> Đặt lịch tư vấn';
    cta.appendChild(bookBtn);

    wrap.appendChild(cta);
  }

  container.appendChild(wrap);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPostDetailPage);
} else {
  initPostDetailPage();
}
