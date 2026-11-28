/**
 * users-page.js - Điều khiển giao diện Quản lý người dùng cho Quản trị viên
 */
import { initCommonPage } from '../pages-init.js';
import { showAlert as renderAlert, hideAlert as clearAlert } from '../alert-banner.js';
import { requireAdminRole } from './admin-guard.js';
import { apiGet, apiPatch } from '../api.js';
import { formatDateTime } from '../format.js';

let currentAdminUser = null;
let pendingAction = null; // { user, nextStatus }

function showAlert(message, type = 'alert-success') {
  renderAlert('statusAlertBox', message, type);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function hideAlert() {
  clearAlert('statusAlertBox');
}

function getRoleBadge(role) {
  const span = document.createElement('span');
  span.className = `admin-badge badge-role-${role}`;
  if (role === 'admin') span.textContent = 'Quản trị';
  else if (role === 'expert') span.textContent = 'Chuyên gia';
  else span.textContent = 'Khách hàng';
  return span;
}

function getStatusBadge(status) {
  const span = document.createElement('span');
  span.className = `admin-badge badge-${status}`;
  span.textContent = status === 'active' ? 'Hoạt động' : 'Bị khóa';
  return span;
}

function showConfirmModal(user, nextStatus) {
  pendingAction = { user, nextStatus };
  const modal = document.getElementById('confirmModal');
  const title = document.getElementById('modalTitle');
  const message = document.getElementById('modalMessage');
  const confirmBtn = document.getElementById('modalConfirmBtn');

  if (nextStatus === 'locked') {
    title.textContent = 'Khóa tài khoản người dùng';
    message.textContent = `Bạn có chắc chắn muốn khóa tài khoản "${user.full_name}" (${user.email})? Người dùng này sẽ không thể đăng nhập vào hệ thống.`;
    confirmBtn.className = 'admin-btn admin-btn-danger';
    confirmBtn.textContent = 'Khóa tài khoản';
  } else {
    title.textContent = 'Mở khóa tài khoản';
    message.textContent = `Bạn có chắc chắn muốn kích hoạt lại tài khoản "${user.full_name}" (${user.email})?`;
    confirmBtn.className = 'admin-btn admin-btn-success';
    confirmBtn.textContent = 'Mở khóa';
  }

  modal.style.display = 'flex';
}

function hideConfirmModal() {
  const modal = document.getElementById('confirmModal');
  if (modal) modal.style.display = 'none';
  pendingAction = null;
}

async function handleConfirmStatusChange() {
  if (!pendingAction) return;
  const { user, nextStatus } = pendingAction;
  hideConfirmModal();

  try {
    await apiPatch(`/api/admin/users/${user.id}/status`, { status: nextStatus });
    showAlert(`Đã ${nextStatus === 'locked' ? 'khóa' : 'mở khóa'} tài khoản "${user.full_name}" thành công!`);
    await loadUsers();
  } catch (err) {
    showAlert(err.message || 'Lỗi cập nhật trạng thái người dùng', 'alert-error');
  }
}

function renderUsersTable(users) {
  const tbody = document.getElementById('usersTableBody');
  if (!tbody) return;
  tbody.innerHTML = '';

  if (!users || users.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 8;
    td.style.textAlign = 'center';
    td.style.color = '#64748b';
    td.style.padding = '24px';
    td.textContent = 'Không tìm thấy người dùng nào phù hợp với bộ lọc.';
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  users.forEach(u => {
    const tr = document.createElement('tr');

    const tdId = document.createElement('td');
    tdId.textContent = String(u.id);
    tr.appendChild(tdId);

    const tdName = document.createElement('td');
    tdName.style.fontWeight = '600';
    tdName.textContent = u.full_name || '';
    tr.appendChild(tdName);

    const tdEmail = document.createElement('td');
    tdEmail.textContent = u.email || '';
    tr.appendChild(tdEmail);

    const tdPhone = document.createElement('td');
    tdPhone.textContent = u.phone || 'Chưa cập nhật';
    tr.appendChild(tdPhone);

    const tdRole = document.createElement('td');
    tdRole.appendChild(getRoleBadge(u.role));
    tr.appendChild(tdRole);

    const tdStatus = document.createElement('td');
    tdStatus.appendChild(getStatusBadge(u.status));
    tr.appendChild(tdStatus);

    const tdCreated = document.createElement('td');
    tdCreated.textContent = u.created_at ? formatDateTime(u.created_at) : '';
    tr.appendChild(tdCreated);

    const tdAction = document.createElement('td');
    tdAction.style.textAlign = 'right';

    // Ẩn nút khóa nếu là chính mình hoặc là admin khác
    const isSelf = currentAdminUser && currentAdminUser.id === u.id;
    const isOtherAdmin = u.role === 'admin';

    if (isSelf) {
      const span = document.createElement('span');
      span.style.fontSize = '12px';
      span.style.color = '#94a3b8';
      span.textContent = '(Bạn)';
      tdAction.appendChild(span);
    } else if (isOtherAdmin) {
      const span = document.createElement('span');
      span.style.fontSize = '12px';
      span.style.color = '#94a3b8';
      span.textContent = '(Quản trị viên)';
      tdAction.appendChild(span);
    } else {
      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      if (u.status === 'active') {
        actionBtn.className = 'admin-btn admin-btn-danger admin-btn-sm';
        actionBtn.textContent = 'Khóa';
        actionBtn.addEventListener('click', () => showConfirmModal(u, 'locked'));
      } else {
        actionBtn.className = 'admin-btn admin-btn-success admin-btn-sm';
        actionBtn.textContent = 'Mở khóa';
        actionBtn.addEventListener('click', () => showConfirmModal(u, 'active'));
      }
      tdAction.appendChild(actionBtn);
    }

    tr.appendChild(tdAction);
    tbody.appendChild(tr);
  });
}

async function loadUsers() {
  hideAlert();
  const role = document.getElementById('roleFilter')?.value || '';
  const status = document.getElementById('statusFilter')?.value || '';
  const q = document.getElementById('searchInput')?.value || '';

  const params = new URLSearchParams();
  if (role) params.set('role', role);
  if (status) params.set('status', status);
  if (q.trim()) params.set('q', q.trim());

  try {
    const users = await apiGet(`/api/admin/users?${params.toString()}`);
    renderUsersTable(users);
  } catch (err) {
    showAlert(err.message || 'Lỗi tải danh sách người dùng', 'alert-error');
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  await initCommonPage();
  currentAdminUser = await requireAdminRole();
  if (currentAdminUser) {
    document.getElementById('filterBtn')?.addEventListener('click', loadUsers);
    document.getElementById('searchInput')?.addEventListener('keydown', e => {
      if (e.key === 'Enter') loadUsers();
    });
    document.getElementById('roleFilter')?.addEventListener('change', loadUsers);
    document.getElementById('statusFilter')?.addEventListener('change', loadUsers);

    document.getElementById('modalCancelBtn')?.addEventListener('click', hideConfirmModal);
    document.getElementById('modalConfirmBtn')?.addEventListener('click', handleConfirmStatusChange);

    await loadUsers();
  }
});
