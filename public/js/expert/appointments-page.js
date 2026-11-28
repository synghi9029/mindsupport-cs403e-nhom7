/**
 * appointments-page.js - Điều khiển giao diện Quản lý lịch hẹn của Chuyên gia
 */
import { initCommonPage } from '../pages-init.js';
import { showAlert as renderAlert, hideAlert as clearAlert } from '../alert-banner.js';
import { requireExpertRole } from './expert-guard.js';
import { formatTimeRange, getServiceTypeLabel, formatCurrency } from '../format.js';

let currentFilter = '';

function showAlert(message, type = 'error') {
  renderAlert('statusAlertBox', message, type);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function hideAlert() {
  clearAlert('statusAlertBox');
}

function showConfirmModal({ title, message, confirmText = 'Đồng ý', confirmClass = 'btn-primary', onConfirm }) {
  const existing = document.getElementById('customConfirmModal');
  if (existing) existing.remove();

  const backdrop = document.createElement('div');
  backdrop.className = 'custom-modal-backdrop';
  backdrop.id = 'customConfirmModal';

  const card = document.createElement('div');
  card.className = 'custom-modal-card';

  const titleEl = document.createElement('h3');
  titleEl.className = 'custom-modal-title';
  titleEl.textContent = title;
  card.appendChild(titleEl);

  const descEl = document.createElement('p');
  descEl.className = 'custom-modal-desc';
  descEl.textContent = message;
  card.appendChild(descEl);

  const actions = document.createElement('div');
  actions.className = 'custom-modal-actions';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'btn btn-outline';
  cancelBtn.textContent = 'Hủy bỏ';
  cancelBtn.addEventListener('click', () => backdrop.remove());

  const confirmBtn = document.createElement('button');
  confirmBtn.type = 'button';
  confirmBtn.className = `btn ${confirmClass}`;
  confirmBtn.textContent = confirmText;
  confirmBtn.addEventListener('click', () => {
    backdrop.remove();
    onConfirm();
  });

  actions.appendChild(cancelBtn);
  actions.appendChild(confirmBtn);
  card.appendChild(actions);
  backdrop.appendChild(card);
  document.body.appendChild(backdrop);
}

async function updateStatus(appointmentId, newStatus) {
  hideAlert();
  try {
    const res = await fetch(`/api/appointments/${appointmentId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus })
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Không thể cập nhật trạng thái lịch hẹn');
    }
    showAlert(data.message || 'Cập nhật thành công', 'success');
    await loadAppointments();
  } catch (err) {
    showAlert(err.message, 'error');
  }
}

function renderAppointmentCard(appt) {
  const card = document.createElement('div');
  card.className = 'expert-appt-card';

  // Header
  const header = document.createElement('div');
  header.className = 'expert-appt-header';

  const clientInfo = document.createElement('div');
  clientInfo.className = 'expert-appt-client';

  const avatar = document.createElement('div');
  avatar.className = 'client-avatar-fallback';
  avatar.textContent = (appt.customer_name ? appt.customer_name.trim().charAt(0) : 'K').toUpperCase();
  clientInfo.appendChild(avatar);

  const nameBox = document.createElement('div');
  const nameEl = document.createElement('div');
  nameEl.className = 'client-name';
  nameEl.textContent = appt.customer_name || 'Khách hàng';
  nameBox.appendChild(nameEl);

  if (appt.customer_phone) {
    const phoneTag = document.createElement('div');
    phoneTag.className = 'client-phone-tag';
    const phoneIcon = document.createElement('i');
    phoneIcon.className = 'fa-solid fa-phone';
    phoneTag.appendChild(phoneIcon);
    phoneTag.appendChild(document.createTextNode(` ${appt.customer_phone}`));
    nameBox.appendChild(phoneTag);
  }
  clientInfo.appendChild(nameBox);
  header.appendChild(clientInfo);

  const badge = document.createElement('span');
  badge.className = `badge-status ${appt.status}`;
  const statusTexts = {
    pending: 'Chờ xác nhận',
    confirmed: 'Đã xác nhận',
    completed: 'Đã hoàn thành',
    cancelled: 'Đã hủy'
  };
  badge.textContent = statusTexts[appt.status] || appt.status;
  header.appendChild(badge);
  card.appendChild(header);

  // Body Details
  const body = document.createElement('div');
  body.className = 'expert-appt-body';

  const timeItem = document.createElement('div');
  timeItem.className = 'expert-appt-detail';
  const timeIcon = document.createElement('i');
  timeIcon.className = 'fa-solid fa-clock';
  timeItem.appendChild(timeIcon);
  timeItem.appendChild(document.createTextNode(` ${formatTimeRange(appt.start_at, appt.end_at)}`));
  body.appendChild(timeItem);

  const typeItem = document.createElement('div');
  typeItem.className = 'expert-appt-detail';
  const typeIcon = document.createElement('i');
  typeIcon.className = 'fa-solid fa-video';
  typeItem.appendChild(typeIcon);
  typeItem.appendChild(document.createTextNode(` ${getServiceTypeLabel(appt.service_type)}`));
  body.appendChild(typeItem);

  const payItem = document.createElement('div');
  payItem.className = 'expert-appt-detail';
  const payIcon = document.createElement('i');
  payIcon.className = 'fa-solid fa-receipt';
  payItem.appendChild(payIcon);
  const payStatus = appt.payment?.status === 'paid' ? `Đã thanh toán (${formatCurrency(appt.payment.expert_earning)})` : 'Chưa thanh toán';
  payItem.appendChild(document.createTextNode(` ${payStatus}`));
  body.appendChild(payItem);
  card.appendChild(body);

  // Note
  if (appt.note) {
    const noteBox = document.createElement('div');
    noteBox.className = 'expert-appt-note';
    noteBox.textContent = `Ghi chú từ khách: "${appt.note}"`;
    card.appendChild(noteBox);
  }

  // Actions
  const actions = document.createElement('div');
  actions.className = 'expert-appt-actions';

  if (appt.canConfirm) {
    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = 'btn btn-primary';
    confirmBtn.textContent = 'Xác nhận lịch';
    confirmBtn.addEventListener('click', () => {
      showConfirmModal({
        title: 'Xác nhận lịch hẹn',
        message: `Bạn có chắc chắn muốn xác nhận tiếp nhận ca tham vấn với khách hàng ${appt.customer_name}?`,
        confirmText: 'Xác nhận',
        confirmClass: 'btn-primary',
        onConfirm: () => updateStatus(appt.id, 'confirmed')
      });
    });
    actions.appendChild(confirmBtn);
  }

  if (appt.canComplete) {
    const completeBtn = document.createElement('button');
    completeBtn.type = 'button';
    completeBtn.className = 'btn btn-primary';
    completeBtn.style.background = '#059669';
    completeBtn.textContent = 'Hoàn thành ca';
    completeBtn.addEventListener('click', () => {
      showConfirmModal({
        title: 'Hoàn thành buổi tham vấn',
        message: `Xác nhận buổi tham vấn đã kết thúc thành công? Thu nhập sẽ được ghi nhận vào tài khoản của bạn.`,
        confirmText: 'Đã hoàn thành',
        confirmClass: 'btn-primary',
        onConfirm: () => updateStatus(appt.id, 'completed')
      });
    });
    actions.appendChild(completeBtn);
  }

  if (appt.canReject) {
    const rejectBtn = document.createElement('button');
    rejectBtn.type = 'button';
    rejectBtn.className = 'btn btn-outline';
    rejectBtn.style.color = '#ef4444';
    rejectBtn.textContent = appt.status === 'pending' ? 'Từ chối' : 'Hủy lịch';
    rejectBtn.addEventListener('click', () => {
      showConfirmModal({
        title: appt.status === 'pending' ? 'Từ chối lịch hẹn' : 'Hủy lịch hẹn',
        message: 'Khung giờ rảnh của bạn sẽ được tự động mở lại cho khách khác đặt lịch.',
        confirmText: 'Xác nhận hủy',
        confirmClass: 'btn-outline',
        onConfirm: () => updateStatus(appt.id, 'cancelled')
      });
    });
    actions.appendChild(rejectBtn);
  }

  if (actions.children.length > 0) {
    card.appendChild(actions);
  }

  return card;
}

async function loadAppointments() {
  const container = document.getElementById('appointmentsContainer');
  if (!container) return;

  try {
    const url = currentFilter ? `/api/expert/appointments?status=${encodeURIComponent(currentFilter)}` : '/api/expert/appointments';
    const res = await fetch(url);
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || 'Không thể tải danh sách lịch hẹn');
    }

    container.innerHTML = '';
    const appointments = data.appointments || [];

    if (appointments.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'expert-empty-box';
      const icon = document.createElement('i');
      icon.className = 'fa-regular fa-calendar-xmark expert-empty-icon';
      empty.appendChild(icon);
      const text = document.createElement('p');
      text.className = 'expert-empty-text';
      text.textContent = 'Không có lịch hẹn nào phù hợp với bộ lọc hiện tại.';
      empty.appendChild(text);
      container.appendChild(empty);
      return;
    }

    appointments.forEach(appt => container.appendChild(renderAppointmentCard(appt)));
  } catch (err) {
    showAlert(err.message, 'error');
  }
}

// Khởi chạy trang
await initCommonPage();
const user = await requireExpertRole('expertPageContainer');
if (user) {
  // Gắn sự kiện chuyển tab
  const filterTabs = document.getElementById('filterTabs');
  if (filterTabs) {
    filterTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.filter-tab-btn');
      if (!btn) return;
      filterTabs.querySelectorAll('.filter-tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.getAttribute('data-status') || '';
      loadAppointments();
    });
  }

  await loadAppointments();
}
