/**
 * Logic quản lý bài viết cá nhân (/customer/posts.html và /expert/posts.html)
 * An toàn tuyệt đối: textContent, không alert/confirm trình duyệt, <= 300 dòng
 */
import { initCommonPage } from './pages-init.js';
import { getCurrentUser } from './auth.js';
import { apiGet, apiPost, apiPut, apiDelete } from './api.js';
import { formatDateTime } from './format.js';
import { showToast } from './toast.js';
import { showAlert, hideAlert } from './alert-banner.js';

let currentEditingId = null;
let deletingPostId = null;

export async function initPostsManagePage() {
  await initCommonPage();

  const user = getCurrentUser();
  if (!user) {
    const redirectUrl = window.location.pathname + window.location.search;
    window.location.href = `/login.html?redirect=${encodeURIComponent(redirectUrl)}`;
    return;
  }

  const isExpertPage = window.location.pathname.includes('/expert/');
  const expectedRole = isExpertPage ? 'expert' : 'customer';

  if (user.role !== expectedRole) {
    const content = document.getElementById('postsContent');
    if (content) content.style.display = 'none';
    showAlert('roleAlertBox', `Tài khoản của bạn có vai trò "${user.role}". Khu vực này chỉ dành cho ${expectedRole === 'expert' ? 'Chuyên gia' : 'Khách hàng'}.`, 'error', { dismissible: false });
    return;
  }

  setupEventListeners();
  await loadPosts();
}

function setupEventListeners() {
  const openCreateBtn = document.getElementById('openCreatePostBtn');
  const modalCloseBtn = document.getElementById('postModalCloseBtn');
  const postModal = document.getElementById('postModal');
  const postForm = document.getElementById('postForm');

  if (openCreateBtn) {
    openCreateBtn.addEventListener('click', () => openModal(null));
  }

  if (modalCloseBtn && postModal) {
    modalCloseBtn.addEventListener('click', () => {
      postModal.style.display = 'none';
    });
  }

  // Delete modal buttons
  const deleteModal = document.getElementById('deletePostModal');
  const deleteCloseBtn = document.getElementById('deleteModalCloseBtn');
  const deleteConfirmBtn = document.getElementById('deleteConfirmBtn');

  if (deleteCloseBtn && deleteModal) {
    deleteCloseBtn.addEventListener('click', () => {
      deleteModal.style.display = 'none';
      deletingPostId = null;
    });
  }

  if (deleteConfirmBtn) {
    deleteConfirmBtn.addEventListener('click', handleDeletePost);
  }

  // Character counter bindings
  const titleInput = document.getElementById('postTitle');
  const summaryInput = document.getElementById('postSummary');
  const contentInput = document.getElementById('postContent');

  if (titleInput) {
    titleInput.addEventListener('input', () => {
      const counter = document.getElementById('titleCharCount');
      if (counter) counter.textContent = `${titleInput.value.length} / 255`;
    });
  }

  if (summaryInput) {
    summaryInput.addEventListener('input', () => {
      const counter = document.getElementById('summaryCharCount');
      if (counter) counter.textContent = `${summaryInput.value.length} / 500`;
    });
  }

  if (contentInput) {
    contentInput.addEventListener('input', () => {
      const counter = document.getElementById('contentCharCount');
      if (counter) counter.textContent = `${contentInput.value.length} / 10000`;
    });
  }

  if (postForm) {
    postForm.addEventListener('submit', handleFormSubmit);
  }
}

async function loadPosts() {
  const container = document.getElementById('postsListContainer');
  if (!container) return;

  container.innerHTML = '';
  const loadingEl = document.createElement('div');
  loadingEl.className = 'loading-state';
  loadingEl.textContent = 'Đang tải danh sách bài viết...';
  container.appendChild(loadingEl);

  try {
    const res = await apiGet('/api/posts/my');
    const posts = res.posts || [];
    renderPostsList(posts, container);
  } catch (err) {
    container.innerHTML = '';
    const errEl = document.createElement('div');
    errEl.className = 'empty-state';
    errEl.textContent = err.message || 'Không thể tải danh sách bài viết';
    container.appendChild(errEl);
  }
}

function renderPostsList(posts, container) {
  container.innerHTML = '';

  if (posts.length === 0) {
    const emptyEl = document.createElement('div');
    emptyEl.className = 'empty-state';
    const p = document.createElement('p');
    p.textContent = 'Bạn chưa có bài viết nào. Hãy bấm "Tạo bài viết mới" để chia sẻ kiến thức, tâm sự nhé!';
    emptyEl.appendChild(p);
    container.appendChild(emptyEl);
    return;
  }

  const grid = document.createElement('div');
  grid.className = 'posts-manage-grid';

  posts.forEach(post => {
    const card = document.createElement('div');
    card.className = 'post-manage-card';

    // Header info: Category & Status Badge
    const headerRow = document.createElement('div');
    headerRow.className = 'post-card-header';

    const catBadge = document.createElement('span');
    catBadge.className = 'post-badge category';
    catBadge.textContent = 'Chuyên đề';
    headerRow.appendChild(catBadge);

    const statusBadge = document.createElement('span');
    statusBadge.className = `post-badge status-${post.status}`;
    if (post.status === 'approved') {
      statusBadge.textContent = 'Đã duyệt';
    } else if (post.status === 'rejected') {
      statusBadge.textContent = 'Bị từ chối';
    } else {
      statusBadge.textContent = 'Chờ duyệt';
    }
    headerRow.appendChild(statusBadge);
    card.appendChild(headerRow);

    // Rejection reason banner if rejected
    if (post.status === 'rejected' && post.rejection_reason) {
      const rejectBanner = document.createElement('div');
      rejectBanner.className = 'post-rejection-banner';
      const reasonLabel = document.createElement('strong');
      reasonLabel.textContent = 'Lý do từ chối: ';
      rejectBanner.appendChild(reasonLabel);
      rejectBanner.appendChild(document.createTextNode(post.rejection_reason));
      card.appendChild(rejectBanner);
    }

    // Title
    const titleEl = document.createElement('h3');
    titleEl.className = 'post-card-title';
    titleEl.textContent = post.title;
    card.appendChild(titleEl);

    // Summary
    const summaryEl = document.createElement('p');
    summaryEl.className = 'post-card-summary';
    summaryEl.textContent = post.summary || '';
    card.appendChild(summaryEl);

    // Footer info & actions
    const footerRow = document.createElement('div');
    footerRow.className = 'post-card-footer';

    const dateSpan = document.createElement('span');
    dateSpan.className = 'post-date';
    dateSpan.textContent = formatDateTime(post.created_at);
    footerRow.appendChild(dateSpan);

    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'post-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn-outline btn-xs';
    editBtn.textContent = 'Chỉnh sửa';
    editBtn.addEventListener('click', () => openModal(post));
    actionsDiv.appendChild(editBtn);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-danger-outline btn-xs';
    delBtn.textContent = 'Xóa';
    delBtn.addEventListener('click', () => {
      deletingPostId = post.id;
      const deleteModal = document.getElementById('deletePostModal');
      if (deleteModal) deleteModal.style.display = 'flex';
    });
    actionsDiv.appendChild(delBtn);

    footerRow.appendChild(actionsDiv);
    card.appendChild(footerRow);

    grid.appendChild(card);
  });

  container.appendChild(grid);
}

function openModal(post = null) {
  const modal = document.getElementById('postModal');
  const titleInput = document.getElementById('postTitle');
  const summaryInput = document.getElementById('postSummary');
  const contentInput = document.getElementById('postContent');
  const modalTitle = document.getElementById('postModalTitle');
  const errorBox = document.getElementById('postModalError');

  hideAlert(errorBox);

  if (post) {
    currentEditingId = post.id;
    if (modalTitle) modalTitle.textContent = 'Chỉnh sửa bài viết';
    if (titleInput) titleInput.value = post.title || '';
    if (summaryInput) summaryInput.value = post.summary || '';
    if (contentInput) contentInput.value = post.content || '';
  } else {
    currentEditingId = null;
    if (modalTitle) modalTitle.textContent = 'Tạo bài viết mới';
    if (titleInput) titleInput.value = '';
    if (summaryInput) summaryInput.value = '';
    if (contentInput) contentInput.value = '';
  }

  // Update counters
  const titleCount = document.getElementById('titleCharCount');
  if (titleCount && titleInput) titleCount.textContent = `${titleInput.value.length} / 255`;
  const summaryCount = document.getElementById('summaryCharCount');
  if (summaryCount && summaryInput) summaryCount.textContent = `${summaryInput.value.length} / 500`;
  const contentCount = document.getElementById('contentCharCount');
  if (contentCount && contentInput) contentCount.textContent = `${contentInput.value.length} / 10000`;

  if (modal) modal.style.display = 'flex';
}

async function handleFormSubmit(e) {
  e.preventDefault();
  const errorBox = document.getElementById('postModalError');
  const submitBtn = document.getElementById('postSubmitBtn');
  const title = document.getElementById('postTitle')?.value || '';
  const summary = document.getElementById('postSummary')?.value || '';
  const content = document.getElementById('postContent')?.value || '';

  hideAlert(errorBox);

  if (submitBtn) submitBtn.disabled = true;

  try {
    if (currentEditingId) {
      await apiPut(`/api/posts/${currentEditingId}`, { title, summary, content });
      showToast('Cập nhật bài viết thành công!', 'success');
    } else {
      await apiPost('/api/posts', { title, summary, content });
      showToast('Đã gửi bài viết! Vui lòng chờ phê duyệt.', 'success');
    }

    const modal = document.getElementById('postModal');
    if (modal) modal.style.display = 'none';
    await loadPosts();
  } catch (err) {
    showAlert(errorBox, err.message || 'Có lỗi xảy ra khi lưu bài viết', 'error');
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}

async function handleDeletePost() {
  if (!deletingPostId) return;
  const deleteBtn = document.getElementById('deleteConfirmBtn');
  if (deleteBtn) deleteBtn.disabled = true;

  try {
    await apiDelete(`/api/posts/${deletingPostId}`);
    showToast('Đã xóa bài viết thành công!', 'success');
    const deleteModal = document.getElementById('deletePostModal');
    if (deleteModal) deleteModal.style.display = 'none';
    deletingPostId = null;
    await loadPosts();
  } catch (err) {
    showToast(err.message || 'Không thể xóa bài viết', 'error');
  } finally {
    if (deleteBtn) deleteBtn.disabled = false;
  }
}

// Auto init on load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPostsManagePage);
} else {
  initPostsManagePage();
}
