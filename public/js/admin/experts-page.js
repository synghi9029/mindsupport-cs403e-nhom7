/**
 * experts-page.js - Điều khiển giao diện Duyệt chuyên gia cho Quản trị viên
 */
import { initCommonPage } from '../pages-init.js';
import { showAlert as renderAlert, hideAlert as clearAlert } from '../alert-banner.js';
import { requireAdminRole } from './admin-guard.js';
import { apiGet, apiPatch } from '../api.js';
import { formatCurrency, formatDateTime } from '../format.js';
import { getAssetUrl, attachImageFallback } from '../asset-url.js';

let pendingRejectExpert = null;

function showAlert(message, type = 'alert-success') {
  renderAlert('statusAlertBox', message, type);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function hideAlert() {
  clearAlert('statusAlertBox');
}

function getApprovalBadge(status) {
  const span = document.createElement('span');
  span.className = `admin-badge badge-${status}`;
  if (status === 'approved') span.textContent = 'Đã duyệt';
  else if (status === 'rejected') span.textContent = 'Bị từ chối';
  else span.textContent = 'Chờ duyệt';
  return span;
}

function showRejectModal(expert) {
  pendingRejectExpert = expert;
  const modal = document.getElementById('rejectModal');
  const nameEl = document.getElementById('rejectExpertName');
  const reasonInput = document.getElementById('rejectReasonInput');

  nameEl.textContent = `Chuyên gia: ${expert.full_name} (${expert.email})`;
  reasonInput.value = '';
  modal.style.display = 'flex';
}

function hideRejectModal() {
  const modal = document.getElementById('rejectModal');
  if (modal) modal.style.display = 'none';
  pendingRejectExpert = null;
}

async function handleApprove(expert) {
  hideAlert();
  try {
    await apiPatch(`/api/admin/experts/${expert.user_id}/approval`, {
      approval_status: 'approved'
    });
    showAlert(`Đã phê duyệt hồ sơ cho chuyên gia "${expert.full_name}" thành công!`);
    await loadExperts();
  } catch (err) {
    showAlert(err.message || 'Lỗi phê duyệt chuyên gia', 'alert-error');
  }
}

async function handleConfirmReject() {
  if (!pendingRejectExpert) return;
  const expert = pendingRejectExpert;
  const reason = document.getElementById('rejectReasonInput')?.value.trim() || '';
  hideRejectModal();

  try {
    await apiPatch(`/api/admin/experts/${expert.user_id}/approval`, {
      approval_status: 'rejected',
      reason
    });
    showAlert(`Đã từ chối hồ sơ chuyên gia "${expert.full_name}".`);
    await loadExperts();
  } catch (err) {
    showAlert(err.message || 'Lỗi từ chối chuyên gia', 'alert-error');
  }
}

function showDetailsModal(expert) {
  const modal = document.getElementById('detailsModal');
  const title = document.getElementById('detailsExpertTitle');
  const body = document.getElementById('detailsExpertBody');
  body.innerHTML = '';

  title.textContent = `Hồ sơ: ${expert.full_name}`;

  const expYears = document.createElement('p');
  const expStrong = document.createElement('strong');
  expStrong.textContent = 'Kinh nghiệm: ';
  expYears.appendChild(expStrong);
  expYears.append(`${expert.experience_years} năm`);
  body.appendChild(expYears);

  const price = document.createElement('p');
  const priceStrong = document.createElement('strong');
  priceStrong.textContent = 'Giá tham vấn: ';
  price.appendChild(priceStrong);
  price.append(formatCurrency(expert.price_per_session));
  body.appendChild(price);

  const qualLabel = document.createElement('p');
  const qualStrong = document.createElement('strong');
  qualStrong.textContent = 'Chứng chỉ & Bằng cấp:';
  qualLabel.appendChild(qualStrong);
  body.appendChild(qualLabel);

  const qualText = document.createElement('div');
  qualText.style.background = '#f8fafc';
  qualText.style.padding = '10px';
  qualText.style.borderRadius = '6px';
  qualText.style.whiteSpace = 'pre-wrap';
  qualText.textContent = expert.qualifications || 'Chưa cập nhật bằng cấp.';
  body.appendChild(qualText);

  const bioLabel = document.createElement('p');
  bioLabel.style.marginTop = '12px';
  const bioStrong = document.createElement('strong');
  bioStrong.textContent = 'Giới thiệu bản thân (Bio):';
  bioLabel.appendChild(bioStrong);
  body.appendChild(bioLabel);

  const bioText = document.createElement('div');
  bioText.style.background = '#f8fafc';
  bioText.style.padding = '10px';
  bioText.style.borderRadius = '6px';
  bioText.style.whiteSpace = 'pre-wrap';
  bioText.textContent = expert.bio || 'Chưa có thông tin giới thiệu.';
  body.appendChild(bioText);

  modal.style.display = 'flex';
}

function renderExpertsTable(experts) {
  const tbody = document.getElementById('expertsTableBody');
  if (!tbody) return;
  tbody.innerHTML = '';

  if (!experts || experts.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 7;
    td.style.textAlign = 'center';
    td.style.color = '#64748b';
    td.style.padding = '24px';
    td.textContent = 'Không có hồ sơ chuyên gia nào.';
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  experts.forEach(exp => {
    const tr = document.createElement('tr');

    // Chuyên gia (avatar + tên + email)
    const tdExp = document.createElement('td');
    const wrap = document.createElement('div');
    wrap.style.display = 'flex';
    wrap.style.alignItems = 'center';
    wrap.style.gap = '10px';

    const avatar = document.createElement('img');
    avatar.src = exp.avatar_url ? getAssetUrl(exp.avatar_url) : getAssetUrl('images/avatar-default.png');
    avatar.alt = exp.full_name;
    avatar.style.width = '36px';
    avatar.style.height = '36px';
    avatar.style.borderRadius = '50%';
    avatar.style.objectFit = 'cover';
    attachImageFallback(avatar, exp.full_name);
    wrap.appendChild(avatar);

    const txtWrap = document.createElement('div');
    const nameEl = document.createElement('div');
    nameEl.style.fontWeight = '600';
    nameEl.textContent = exp.full_name;
    txtWrap.appendChild(nameEl);

    const emailEl = document.createElement('div');
    emailEl.style.fontSize = '12px';
    emailEl.style.color = '#64748b';
    emailEl.textContent = exp.email;
    txtWrap.appendChild(emailEl);

    wrap.appendChild(txtWrap);
    tdExp.appendChild(wrap);
    tr.appendChild(tdExp);

    // Specialty
    const tdSpec = document.createElement('td');
    tdSpec.textContent = exp.specialty || '';
    tr.appendChild(tdSpec);

    // Experience
    const tdExpYears = document.createElement('td');
    tdExpYears.textContent = `${exp.experience_years} năm`;
    tr.appendChild(tdExpYears);

    // Price
    const tdPrice = document.createElement('td');
    tdPrice.textContent = formatCurrency(exp.price_per_session);
    tr.appendChild(tdPrice);

    // Approval status
    const tdStatus = document.createElement('td');
    tdStatus.appendChild(getApprovalBadge(exp.approval_status));
    tr.appendChild(tdStatus);

    // Created At
    const tdCreated = document.createElement('td');
    tdCreated.textContent = exp.created_at ? formatDateTime(exp.created_at) : '';
    tr.appendChild(tdCreated);

    // Actions
    const tdAction = document.createElement('td');
    tdAction.style.textAlign = 'right';
    tdAction.style.whiteSpace = 'nowrap';

    const detailBtn = document.createElement('button');
    detailBtn.type = 'button';
    detailBtn.className = 'admin-btn admin-btn-outline admin-btn-sm';
    detailBtn.textContent = 'Chi tiết';
    detailBtn.style.marginRight = '6px';
    detailBtn.addEventListener('click', () => showDetailsModal(exp));
    tdAction.appendChild(detailBtn);

    if (exp.approval_status === 'pending') {
      const approveBtn = document.createElement('button');
      approveBtn.type = 'button';
      approveBtn.className = 'admin-btn admin-btn-success admin-btn-sm';
      approveBtn.textContent = 'Duyệt';
      approveBtn.style.marginRight = '6px';
      approveBtn.addEventListener('click', () => handleApprove(exp));
      tdAction.appendChild(approveBtn);

      const rejectBtn = document.createElement('button');
      rejectBtn.type = 'button';
      rejectBtn.className = 'admin-btn admin-btn-danger admin-btn-sm';
      rejectBtn.textContent = 'Từ chối';
      rejectBtn.addEventListener('click', () => showRejectModal(exp));
      tdAction.appendChild(rejectBtn);
    }

    tr.appendChild(tdAction);
    tbody.appendChild(tr);
  });
}

async function loadExperts() {
  hideAlert();
  const status = document.getElementById('approvalStatusFilter')?.value || 'pending';
  try {
    const experts = await apiGet(`/api/admin/experts?approval_status=${encodeURIComponent(status)}`);
    renderExpertsTable(experts);
  } catch (err) {
    showAlert(err.message || 'Lỗi tải danh sách chuyên gia', 'alert-error');
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  await initCommonPage();
  const user = await requireAdminRole();
  if (user) {
    document.getElementById('approvalStatusFilter')?.addEventListener('change', loadExperts);

    document.getElementById('rejectCancelBtn')?.addEventListener('click', hideRejectModal);
    document.getElementById('rejectConfirmBtn')?.addEventListener('click', handleConfirmReject);
    document.getElementById('detailsCloseBtn')?.addEventListener('click', () => {
      document.getElementById('detailsModal').style.display = 'none';
    });

    await loadExperts();
  }
});
