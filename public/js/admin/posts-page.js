/**
 * posts-page.js - Điều khiển giao diện Duyệt bài đăng cho Quản trị viên
 */
import { initCommonPage } from '../pages-init.js';
import { showAlert as renderAlert, hideAlert as clearAlert } from '../alert-banner.js';
import { requireAdminRole } from './admin-guard.js';
import { apiGet, apiPatch } from '../api.js';
import { formatDateTime } from '../format.js';

let pendingRejectPost = null;

function showAlert(message, type = 'alert-success') {
  renderAlert('statusAlertBox', message, type);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function hideAlert() {
  clearAlert('statusAlertBox');
}

function getStatusBadge(status) {
  const span = document.createElement('span');
  span.className = `admin-badge badge-${status}`;
  if (status === 'approved') span.textContent = 'Đã duyệt';
  else if (status === 'rejected') span.textContent = 'Bị từ chối';
  else span.textContent = 'Chờ duyệt';
  return span;
}

function showPreviewModal(post) {
  const modal = document.getElementById('previewModal');
  const title = document.getElementById('previewTitle');
  const meta = document.getElementById('previewMeta');
  const summary = document.getElementById('previewSummary');
  const content = document.getElementById('previewContent');

  // TUYỆT ĐỐI dùng textContent để phòng chống XSS triệt để
  title.textContent = post.title;
  meta.textContent = `Tác giả: ${post.author_name} (${post.author_email}) | Chuyên mục: ${post.category === 'activity' ? 'Tin hoạt động' : 'Chuyên đề'} | Ngày gửi: ${post.created_at ? formatDateTime(post.created_at) : ''}`;
  summary.textContent = post.summary || '(Không có tóm tắt)';
  content.textContent = post.content || '';

  modal.style.display = 'flex';
}

function showRejectModal(post) {
  pendingRejectPost = post;
  const modal = document.getElementById('rejectPostModal');
  const title = document.getElementById('rejectPostTitle');
  const reason = document.getElementById('rejectPostReason');

  title.textContent = `Bài viết: "${post.title}"`;
  reason.value = '';
  modal.style.display = 'flex';
}

function hideRejectModal() {
  const modal = document.getElementById('rejectPostModal');
  if (modal) modal.style.display = 'none';
  pendingRejectPost = null;
}

async function handleApprove(post) {
  hideAlert();
  try {
    await apiPatch(`/api/admin/posts/${post.id}/review`, { status: 'approved' });
    showAlert(`Đã phê duyệt bài viết "${post.title}" thành công!`);
    await loadPosts();
  } catch (err) {
    showAlert(err.message || 'Lỗi phê duyệt bài viết', 'alert-error');
  }
}

async function handleConfirmReject() {
  if (!pendingRejectPost) return;
  const post = pendingRejectPost;
  const reason = document.getElementById('rejectPostReason')?.value.trim() || '';
  hideRejectModal();

  try {
    await apiPatch(`/api/admin/posts/${post.id}/review`, { status: 'rejected', reason });
    showAlert(`Đã từ chối bài viết "${post.title}".`);
    await loadPosts();
  } catch (err) {
    showAlert(err.message || 'Lỗi từ chối bài viết', 'alert-error');
  }
}

function renderPostsTable(posts) {
  const tbody = document.getElementById('postsTableBody');
  if (!tbody) return;
  tbody.innerHTML = '';

  if (!posts || posts.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 6;
    td.style.textAlign = 'center';
    td.style.color = '#64748b';
    td.style.padding = '24px';
    td.textContent = 'Không có bài viết nào trong danh sách.';
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  posts.forEach(p => {
    const tr = document.createElement('tr');

    const tdTitle = document.createElement('td');
    tdTitle.style.fontWeight = '600';
    tdTitle.textContent = p.title;
    tr.appendChild(tdTitle);

    const tdCat = document.createElement('td');
    tdCat.textContent = p.category === 'activity' ? 'Tin hoạt động' : 'Chuyên đề';
    tr.appendChild(tdCat);

    const tdAuthor = document.createElement('td');
    tdAuthor.textContent = p.author_name || `User #${p.author_id}`;
    tr.appendChild(tdAuthor);

    const tdStatus = document.createElement('td');
    tdStatus.appendChild(getStatusBadge(p.status));
    tr.appendChild(tdStatus);

    const tdCreated = document.createElement('td');
    tdCreated.textContent = p.created_at ? formatDateTime(p.created_at) : '';
    tr.appendChild(tdCreated);

    const tdAction = document.createElement('td');
    tdAction.style.textAlign = 'right';
    tdAction.style.whiteSpace = 'nowrap';

    const viewBtn = document.createElement('button');
    viewBtn.type = 'button';
    viewBtn.className = 'admin-btn admin-btn-outline admin-btn-sm';
    viewBtn.textContent = 'Xem trước';
    viewBtn.style.marginRight = '6px';
    viewBtn.addEventListener('click', () => showPreviewModal(p));
    tdAction.appendChild(viewBtn);

    if (p.status === 'pending') {
      const approveBtn = document.createElement('button');
      approveBtn.type = 'button';
      approveBtn.className = 'admin-btn admin-btn-success admin-btn-sm';
      approveBtn.textContent = 'Duyệt';
      approveBtn.style.marginRight = '6px';
      approveBtn.addEventListener('click', () => handleApprove(p));
      tdAction.appendChild(approveBtn);

      const rejectBtn = document.createElement('button');
      rejectBtn.type = 'button';
      rejectBtn.className = 'admin-btn admin-btn-danger admin-btn-sm';
      rejectBtn.textContent = 'Từ chối';
      rejectBtn.addEventListener('click', () => showRejectModal(p));
      tdAction.appendChild(rejectBtn);
    }

    tr.appendChild(tdAction);
    tbody.appendChild(tr);
  });
}

async function loadPosts() {
  hideAlert();
  const status = document.getElementById('postStatusFilter')?.value || 'pending';
  try {
    const posts = await apiGet(`/api/admin/posts?status=${encodeURIComponent(status)}`);
    renderPostsTable(posts);
  } catch (err) {
    showAlert(err.message || 'Lỗi tải danh sách bài viết', 'alert-error');
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  await initCommonPage();
  const user = await requireAdminRole();
  if (user) {
    document.getElementById('postStatusFilter')?.addEventListener('change', loadPosts);
    document.getElementById('previewCloseBtn')?.addEventListener('click', () => {
      document.getElementById('previewModal').style.display = 'none';
    });
    document.getElementById('rejectPostCancelBtn')?.addEventListener('click', hideRejectModal);
    document.getElementById('rejectPostConfirmBtn')?.addEventListener('click', handleConfirmReject);

    await loadPosts();
  }
});
