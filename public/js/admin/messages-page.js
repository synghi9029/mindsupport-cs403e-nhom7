/**
 * messages-page.js - Điều khiển giao diện Quản lý tin liên hệ cho Quản trị viên
 */
import { initCommonPage } from '../pages-init.js';
import { showAlert as renderAlert, hideAlert as clearAlert } from '../alert-banner.js';
import { requireAdminRole } from './admin-guard.js';
import { apiGet, apiPatch } from '../api.js';
import { formatDateTime } from '../format.js';

let activeMessage = null;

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
  span.textContent = status === 'replied' ? 'Đã xử lý' : 'Chưa xử lý';
  return span;
}

function showMessageModal(msg) {
  activeMessage = msg;
  const modal = document.getElementById('messageModal');
  const subjectEl = document.getElementById('msgModalSubject');
  const senderEl = document.getElementById('msgModalSender');
  const bodyEl = document.getElementById('msgModalBody');
  const markBtn = document.getElementById('msgModalMarkBtn');

  subjectEl.textContent = msg.subject || '(Không có tiêu đề)';
  senderEl.textContent = `Người gửi: ${msg.full_name} - Email: ${msg.email} - SĐT: ${msg.phone || 'Chưa có'}`;
  bodyEl.textContent = msg.message;

  if (msg.status === 'replied') {
    markBtn.style.display = 'none';
  } else {
    markBtn.style.display = 'inline-flex';
  }

  modal.style.display = 'flex';
}

function hideMessageModal() {
  const modal = document.getElementById('messageModal');
  if (modal) modal.style.display = 'none';
  activeMessage = null;
}

async function handleMarkReplied(msgId) {
  hideAlert();
  try {
    await apiPatch(`/api/admin/messages/${msgId}`, { status: 'replied' });
    showAlert('Đã đánh dấu xử lý tin nhắn thành công!');
    hideMessageModal();
    await loadMessages();
  } catch (err) {
    showAlert(err.message || 'Lỗi cập nhật trạng thái tin nhắn', 'alert-error');
  }
}

function renderMessagesTable(messages) {
  const tbody = document.getElementById('messagesTableBody');
  if (!tbody) return;
  tbody.innerHTML = '';

  if (!messages || messages.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 7;
    td.style.textAlign = 'center';
    td.style.color = '#64748b';
    td.style.padding = '24px';
    td.textContent = 'Không có tin nhắn nào phù hợp.';
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  messages.forEach(m => {
    const tr = document.createElement('tr');

    const tdName = document.createElement('td');
    tdName.style.fontWeight = '600';
    tdName.textContent = m.full_name;
    tr.appendChild(tdName);

    const tdContact = document.createElement('td');
    tdContact.textContent = `${m.email}${m.phone ? ` / ${m.phone}` : ''}`;
    tr.appendChild(tdContact);

    const tdSub = document.createElement('td');
    tdSub.textContent = m.subject || '(Không tiêu đề)';
    tr.appendChild(tdSub);

    const tdMsg = document.createElement('td');
    tdMsg.style.maxWidth = '250px';
    tdMsg.style.overflow = 'hidden';
    tdMsg.style.textOverflow = 'ellipsis';
    tdMsg.style.whiteSpace = 'nowrap';
    tdMsg.textContent = m.message;
    tr.appendChild(tdMsg);

    const tdStatus = document.createElement('td');
    tdStatus.appendChild(getStatusBadge(m.status));
    tr.appendChild(tdStatus);

    const tdCreated = document.createElement('td');
    tdCreated.textContent = m.created_at ? formatDateTime(m.created_at) : '';
    tr.appendChild(tdCreated);

    const tdAction = document.createElement('td');
    tdAction.style.textAlign = 'right';
    tdAction.style.whiteSpace = 'nowrap';

    const viewBtn = document.createElement('button');
    viewBtn.type = 'button';
    viewBtn.className = 'admin-btn admin-btn-outline admin-btn-sm';
    viewBtn.textContent = 'Xem';
    viewBtn.style.marginRight = '6px';
    viewBtn.addEventListener('click', () => showMessageModal(m));
    tdAction.appendChild(viewBtn);

    if (m.status === 'pending') {
      const markBtn = document.createElement('button');
      markBtn.type = 'button';
      markBtn.className = 'admin-btn admin-btn-success admin-btn-sm';
      markBtn.textContent = 'Đã xử lý';
      markBtn.addEventListener('click', () => handleMarkReplied(m.id));
      tdAction.appendChild(markBtn);
    }

    tr.appendChild(tdAction);
    tbody.appendChild(tr);
  });
}

async function loadMessages() {
  hideAlert();
  const status = document.getElementById('messageStatusFilter')?.value || '';
  const url = status ? `/api/admin/messages?status=${encodeURIComponent(status)}` : '/api/admin/messages';
  try {
    const messages = await apiGet(url);
    renderMessagesTable(messages);
  } catch (err) {
    showAlert(err.message || 'Lỗi tải danh sách tin nhắn', 'alert-error');
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  await initCommonPage();
  const user = await requireAdminRole();
  if (user) {
    document.getElementById('messageStatusFilter')?.addEventListener('change', loadMessages);
    document.getElementById('msgModalCloseBtn')?.addEventListener('click', hideMessageModal);
    document.getElementById('msgModalMarkBtn')?.addEventListener('click', () => {
      if (activeMessage) handleMarkReplied(activeMessage.id);
    });

    await loadMessages();
  }
});
