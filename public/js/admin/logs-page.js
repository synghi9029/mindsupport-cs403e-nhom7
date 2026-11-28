/**
 * logs-page.js - Điều khiển giao diện Nhật ký hoạt động cho Quản trị viên
 */
import { initCommonPage } from '../pages-init.js';
import { showAlert as renderAlert, hideAlert as clearAlert } from '../alert-banner.js';
import { requireAdminRole } from './admin-guard.js';
import { apiGet } from '../api.js';
import { formatDateTime } from '../format.js';

let currentPage = 1;
const limit = 20;

function showAlert(message, type = 'alert-success') {
  renderAlert('statusAlertBox', message, type);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function hideAlert() {
  clearAlert('statusAlertBox');
}

function renderLogsTable(logs) {
  const tbody = document.getElementById('logsTableBody');
  if (!tbody) return;
  tbody.innerHTML = '';

  if (!logs || logs.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 6;
    td.style.textAlign = 'center';
    td.style.color = '#64748b';
    td.style.padding = '24px';
    td.textContent = 'Không có nhật ký hoạt động nào.';
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  logs.forEach(l => {
    const tr = document.createElement('tr');

    const tdId = document.createElement('td');
    tdId.textContent = String(l.id);
    tr.appendChild(tdId);

    const tdTime = document.createElement('td');
    tdTime.textContent = l.occurred_at ? formatDateTime(l.occurred_at) : '';
    tr.appendChild(tdTime);

    const tdUser = document.createElement('td');
    if (l.user_name) {
      tdUser.textContent = `${l.user_name} (${l.user_email || `ID ${l.user_id}`})`;
    } else if (l.user_id) {
      tdUser.textContent = `User #${l.user_id}`;
    } else {
      tdUser.textContent = 'Khách vãng lai / Hệ thống';
      tdUser.style.color = '#94a3b8';
    }
    tr.appendChild(tdUser);

    const tdAction = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = 'admin-badge';
    badge.style.background = '#f1f5f9';
    badge.style.color = '#1e293b';
    badge.style.fontFamily = 'monospace';
    badge.textContent = l.action;
    tdAction.appendChild(badge);
    tr.appendChild(tdAction);

    const tdDetails = document.createElement('td');
    tdDetails.style.maxWidth = '300px';
    tdDetails.style.wordBreak = 'break-word';
    tdDetails.style.fontSize = '12px';
    tdDetails.style.fontFamily = 'monospace';
    tdDetails.textContent = typeof l.details === 'object' ? JSON.stringify(l.details) : (l.details || '');
    tr.appendChild(tdDetails);

    const tdIp = document.createElement('td');
    tdIp.textContent = l.ip_address || '';
    tr.appendChild(tdIp);

    tbody.appendChild(tr);
  });
}

async function loadLogs(page = 1) {
  hideAlert();
  currentPage = page;

  const action = document.getElementById('actionFilter')?.value.trim() || '';
  const userId = document.getElementById('userIdFilter')?.value.trim() || '';
  const from = document.getElementById('fromDateFilter')?.value || '';
  const to = document.getElementById('toDateFilter')?.value || '';

  const params = new URLSearchParams();
  params.set('page', String(currentPage));
  params.set('limit', String(limit));
  if (action) params.set('action', action);
  if (userId) params.set('user_id', userId);
  if (from) params.set('from', from);
  if (to) params.set('to', to);

  try {
    const res = await apiGet(`/api/admin/logs?${params.toString()}`);
    renderLogsTable(res.data || []);

    const pagination = res.pagination || { total: 0, totalPages: 1, page: 1 };
    const paginationInfo = document.getElementById('paginationInfo');
    const prevBtn = document.getElementById('prevPageBtn');
    const nextBtn = document.getElementById('nextPageBtn');

    if (paginationInfo) {
      paginationInfo.textContent = `Trang ${pagination.page} / ${pagination.totalPages} (Tổng ${pagination.total} bản ghi)`;
    }

    if (prevBtn) prevBtn.disabled = pagination.page <= 1;
    if (nextBtn) nextBtn.disabled = pagination.page >= pagination.totalPages;
  } catch (err) {
    showAlert(err.message || 'Lỗi tải nhật ký kiểm toán', 'alert-error');
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  await initCommonPage();
  const user = await requireAdminRole();
  if (user) {
    document.getElementById('filterLogsBtn')?.addEventListener('click', () => loadLogs(1));
    document.getElementById('resetLogsBtn')?.addEventListener('click', () => {
      document.getElementById('actionFilter').value = '';
      document.getElementById('userIdFilter').value = '';
      document.getElementById('fromDateFilter').value = '';
      document.getElementById('toDateFilter').value = '';
      loadLogs(1);
    });

    document.getElementById('prevPageBtn')?.addEventListener('click', () => {
      if (currentPage > 1) loadLogs(currentPage - 1);
    });
    document.getElementById('nextPageBtn')?.addEventListener('click', () => {
      loadLogs(currentPage + 1);
    });

    await loadLogs(1);
  }
});
