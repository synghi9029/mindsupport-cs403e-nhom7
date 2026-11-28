/**
 * Logic trang Đánh giá của tôi (/customer/reviews.html)
 * An toàn tuyệt đối, dùng textContent, custom modal không dùng window.alert/confirm
 */
import { initCommonPage } from '../pages-init.js';
import { getCurrentUser } from '../auth.js';
import { apiGet, apiPatch, apiDelete } from '../api.js';
import { assetUrl, attachImageFallback } from '../asset-url.js';
import { showToast } from '../toast.js';
import { showAlert } from '../alert-banner.js';

let pendingDeleteId = null;
let currentRatingValue = 5;

async function initReviewsPage() {
  await initCommonPage();

  const user = getCurrentUser();
  if (!user) {
    const redirectUrl = window.location.pathname + window.location.search;
    window.location.href = `/login.html?redirect=${encodeURIComponent(redirectUrl)}`;
    return;
  }

  if (user.role !== 'customer') {
    const container = document.getElementById('reviewsContainer');
    if (container) container.style.display = 'none';
    showAlert('roleAlertBox', `Tài khoản của bạn có vai trò "${user.role}". Khu vực này chỉ dành cho tài khoản Khách hàng.`, 'error', { dismissible: false });
    return;
  }

  setupModals();
  await loadReviews();
}

async function loadReviews() {
  const container = document.getElementById('reviewsContainer');
  if (!container) return;

  try {
    const data = await apiGet('/api/reviews/my');
    renderReviewsList(data.reviews || []);
  } catch (err) {
    container.innerHTML = '';
    const errBox = document.createElement('div');
    errBox.className = 'empty-state-box';
    const errText = document.createElement('p');
    errText.style.color = '#ef4444';
    errText.textContent = 'Lỗi tải danh sách đánh giá: ' + err.message;
    errBox.appendChild(errText);
    container.appendChild(errBox);
    showToast(err.message, 'error');
  }
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

function renderReviewsList(list) {
  const container = document.getElementById('reviewsContainer');
  if (!container) return;
  container.innerHTML = '';

  if (list.length === 0) {
    const emptyBox = document.createElement('div');
    emptyBox.className = 'empty-state-box';
    emptyBox.innerHTML = `
      <div class="empty-state-icon"><i class="fa-regular fa-star"></i></div>
      <h3 style="color: var(--text-main); margin-bottom: 6px;">Bạn chưa có bài đánh giá nào</h3>
      <p class="empty-state-text">Sau khi hoàn thành các buổi tham vấn với chuyên gia, bạn có thể để lại phản hồi tại đây.</p>
      <a href="/customer/appointments.html" class="btn btn-primary"><i class="fa-regular fa-calendar-check"></i> Xem lịch hẹn của tôi</a>
    `;
    container.appendChild(emptyBox);
    return;
  }

  list.forEach(rev => {
    const card = document.createElement('div');
    card.className = 'appointment-card';

    // Header: Expert info
    const header = document.createElement('div');
    header.className = 'appt-header';

    const expertInfo = document.createElement('div');
    expertInfo.className = 'appt-expert-info';

    const avatarWrap = document.createElement('div');
    avatarWrap.className = 'appt-expert-avatar';
    if (rev.expert && rev.expert.avatar_url) {
      const img = document.createElement('img');
      img.src = assetUrl(rev.expert.avatar_url);
      img.alt = rev.expert.name || 'Chuyên gia';
      attachImageFallback(img, rev.expert.name, 'appt-expert-avatar-fallback');
      avatarWrap.appendChild(img);
    } else {
      const initial = (rev.expert?.name ? rev.expert.name.trim().charAt(0) : 'E').toUpperCase();
      avatarWrap.textContent = initial;
    }
    expertInfo.appendChild(avatarWrap);

    const textWrap = document.createElement('div');
    const nameEl = document.createElement('h3');
    nameEl.className = 'appt-expert-name';
    nameEl.textContent = rev.expert?.name || 'Chuyên gia SHARE';
    textWrap.appendChild(nameEl);

    if (rev.expert?.specialty) {
      const specEl = document.createElement('span');
      specEl.className = 'appt-service-tag';
      specEl.textContent = rev.expert.specialty;
      textWrap.appendChild(specEl);
    }
    expertInfo.appendChild(textWrap);
    header.appendChild(expertInfo);

    // Stars badge
    const starsSpan = document.createElement('span');
    starsSpan.style.color = '#f59e0b';
    starsSpan.style.fontSize = '1.1rem';
    const numStars = Math.min(Math.max(Number(rev.rating) || 5, 1), 5);
    starsSpan.innerHTML = '<i class="fa-solid fa-star"></i>'.repeat(numStars);
    header.appendChild(starsSpan);
    card.appendChild(header);

    // Comment
    if (rev.comment) {
      const commentBox = document.createElement('div');
      commentBox.className = 'appt-note-box';
      commentBox.style.margin = '14px 0';
      commentBox.textContent = rev.comment;
      card.appendChild(commentBox);
    }

    // Footer with Date & Actions
    const footer = document.createElement('div');
    footer.className = 'appt-actions';
    footer.style.justifyContent = 'space-between';

    const dateSpan = document.createElement('span');
    dateSpan.style.fontSize = '0.85rem';
    dateSpan.style.color = 'var(--text-muted)';
    const clockIcon = document.createElement('i');
    clockIcon.className = 'fa-regular fa-clock';
    dateSpan.appendChild(clockIcon);
    dateSpan.append(` Ngày đánh giá: ${formatDate(rev.created_at)}`);
    footer.appendChild(dateSpan);

    const btnGroup = document.createElement('div');
    btnGroup.style.display = 'flex';
    btnGroup.style.gap = '8px';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn-outline btn-sm';
    editBtn.innerHTML = '<i class="fa-solid fa-pen"></i> Sửa';
    editBtn.addEventListener('click', () => openEditModal(rev));
    btnGroup.appendChild(editBtn);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-outline btn-sm';
    delBtn.style.color = '#ef4444';
    delBtn.style.borderColor = '#ef4444';
    delBtn.innerHTML = '<i class="fa-solid fa-trash-can"></i> Xóa';
    delBtn.addEventListener('click', () => openDeleteModal(rev.id));
    btnGroup.appendChild(delBtn);

    footer.appendChild(btnGroup);
    card.appendChild(footer);

    container.appendChild(card);
  });
}

function setStarRating(val) {
  currentRatingValue = val;
  const starBtns = document.querySelectorAll('#starRatingGroup .star-btn');
  starBtns.forEach(btn => {
    const star = parseInt(btn.dataset.star, 10);
    if (star <= val) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
}

function openEditModal(review) {
  const modal = document.getElementById('reviewModal');
  const editInput = document.getElementById('reviewEditId');
  const commentInput = document.getElementById('reviewComment');
  const countEl = document.getElementById('reviewCharCount');

  editInput.value = review.id;
  commentInput.value = review.comment || '';
  countEl.textContent = `${commentInput.value.length} / 1000`;
  setStarRating(review.rating);

  if (modal) modal.style.display = 'flex';
}

function closeEditModal() {
  const modal = document.getElementById('reviewModal');
  if (modal) modal.style.display = 'none';
}

function openDeleteModal(revId) {
  pendingDeleteId = revId;
  const modal = document.getElementById('deleteReviewModal');
  if (modal) modal.style.display = 'flex';
}

function closeDeleteModal() {
  pendingDeleteId = null;
  const modal = document.getElementById('deleteReviewModal');
  if (modal) modal.style.display = 'none';
}

function setupModals() {
  // Edit Modal
  document.getElementById('reviewDismissBtn')?.addEventListener('click', closeEditModal);
  const starBtns = document.querySelectorAll('#starRatingGroup .star-btn');
  starBtns.forEach(btn => {
    btn.addEventListener('click', () => setStarRating(parseInt(btn.dataset.star, 10)));
  });

  const commentEl = document.getElementById('reviewComment');
  commentEl?.addEventListener('input', () => {
    const countEl = document.getElementById('reviewCharCount');
    if (countEl) countEl.textContent = `${commentEl.value.length} / 1000`;
  });

  document.getElementById('reviewForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const editId = document.getElementById('reviewEditId').value;
    const comment = commentEl?.value?.trim() || '';
    const submitBtn = document.getElementById('reviewSubmitBtn');

    submitBtn.disabled = true;
    try {
      await apiPatch(`/api/reviews/${editId}`, { rating: currentRatingValue, comment });
      showToast('Cập nhật đánh giá thành công', 'success');
      closeEditModal();
      await loadReviews();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      submitBtn.disabled = false;
    }
  });

  // Delete Modal
  document.getElementById('deleteReviewDismissBtn')?.addEventListener('click', closeDeleteModal);
  document.getElementById('deleteReviewConfirmBtn')?.addEventListener('click', async () => {
    if (!pendingDeleteId) return;
    const btn = document.getElementById('deleteReviewConfirmBtn');
    btn.disabled = true;
    try {
      await apiDelete(`/api/reviews/${pendingDeleteId}`);
      showToast('Đã xóa đánh giá thành công', 'success');
      closeDeleteModal();
      await loadReviews();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });
}

initReviewsPage();
