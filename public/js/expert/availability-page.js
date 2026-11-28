/**
 * availability-page.js - Điều khiển giao diện Lịch rảnh của Chuyên gia
 */
import { initCommonPage } from '../pages-init.js';
import { showAlert as renderAlert, hideAlert as clearAlert } from '../alert-banner.js';
import { requireExpertRole } from './expert-guard.js';
import { formatDate, formatTime } from '../format.js';

let selectedDuration = 60;

function showAlert(message, type = 'error') {
  renderAlert('availabilityAlertBox', message, type);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function hideAlert() {
  clearAlert('availabilityAlertBox');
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
  confirmBtn.addEventListener('click', () => { backdrop.remove(); onConfirm(); });

  actions.append(cancelBtn, confirmBtn);
  card.appendChild(actions);
  backdrop.appendChild(card);
  document.body.appendChild(backdrop);
}

async function createSlots(slots) {
  hideAlert();
  try {
    const res = await fetch('/api/availability', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slots })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Không thể tạo khung giờ');
    showAlert(data.message || 'Tạo khung giờ thành công', 'success');
    await loadSlots();
  } catch (err) { showAlert(err.message, 'error'); }
}

async function toggleLockSlot(slotId, targetStatus) {
  hideAlert();
  try {
    const res = await fetch(`/api/availability/${slotId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: targetStatus })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Không thể cập nhật trạng thái');
    showAlert(data.message || 'Cập nhật thành công', 'success');
    await loadSlots();
  } catch (err) { showAlert(err.message, 'error'); }
}

async function deleteSlot(slotId) {
  hideAlert();
  try {
    const res = await fetch(`/api/availability/${slotId}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Không thể xóa khung giờ');
    showAlert(data.message || 'Xóa thành công', 'success');
    await loadSlots();
  } catch (err) { showAlert(err.message, 'error'); }
}

function renderDayGroup(dateKey, slots) {
  const groupCard = document.createElement('div');
  groupCard.className = 'day-group-card';

  const header = document.createElement('div');
  header.className = 'day-group-header';
  const icon = document.createElement('i');
  icon.className = 'fa-solid fa-calendar-day';
  header.append(icon, document.createTextNode(` ${formatDate(slots[0].start_at)}`));
  groupCard.appendChild(header);

  const grid = document.createElement('div');
  grid.className = 'slots-items-grid';

  slots.forEach(slot => {
    const item = document.createElement('div');
    item.className = `expert-slot-item ${slot.status}`;

    const timeRow = document.createElement('div');
    timeRow.className = 'slot-time-row';

    const timeText = document.createElement('span');
    timeText.className = 'slot-time-text';
    timeText.textContent = `${formatTime(slot.start_at)} - ${formatTime(slot.end_at)}`;

    const badge = document.createElement('span');
    badge.className = `badge-slot ${slot.status}`;
    const badgeMap = { available: 'Khả dụng', booked: 'Đã đặt', locked: 'Đã khóa' };
    badge.textContent = badgeMap[slot.status] || slot.status;
    timeRow.append(timeText, badge);
    item.appendChild(timeRow);

    if (slot.appointment) {
      const apptDesc = document.createElement('div');
      apptDesc.style.fontSize = '0.82rem';
      apptDesc.style.color = 'var(--text-muted)';
      apptDesc.textContent = `Thân chủ: ${slot.appointment.customer_name || 'N/A'}`;
      item.appendChild(apptDesc);
    }

    if (slot.status !== 'booked') {
      const actionsRow = document.createElement('div');
      actionsRow.className = 'slot-actions-row';

      const lockBtn = document.createElement('button');
      lockBtn.type = 'button';
      lockBtn.className = 'btn-slot-action';
      const lockIcon = document.createElement('i');
      lockIcon.className = slot.status === 'locked' ? 'fa-solid fa-lock-open' : 'fa-solid fa-lock';
      lockBtn.append(lockIcon, document.createTextNode(slot.status === 'locked' ? ' Mở khóa' : ' Khóa'));
      lockBtn.addEventListener('click', () => {
        toggleLockSlot(slot.id, slot.status === 'locked' ? 'available' : 'locked');
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-slot-action delete';
      const delIcon = document.createElement('i');
      delIcon.className = 'fa-solid fa-trash';
      delBtn.append(delIcon, document.createTextNode(' Xóa'));
      delBtn.addEventListener('click', () => {
        showConfirmModal({
          title: 'Xác nhận xóa khung giờ',
          message: 'Bạn có chắc chắn muốn xóa khung giờ này? Hành động này không thể hoàn tác.',
          confirmText: 'Xóa khung giờ',
          confirmClass: 'btn-outline',
          onConfirm: () => deleteSlot(slot.id)
        });
      });

      actionsRow.append(lockBtn, delBtn);
      item.appendChild(actionsRow);
    }
    grid.appendChild(item);
  });

  groupCard.appendChild(grid);
  return groupCard;
}

async function loadSlots() {
  const container = document.getElementById('slotsContainer');
  if (!container) return;

  try {
    const res = await fetch('/api/availability');
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Không thể tải khung giờ');

    while (container.firstChild) container.removeChild(container.firstChild);
    const slots = data.slots || [];

    if (slots.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'expert-empty-box';
      const icon = document.createElement('i');
      icon.className = 'fa-solid fa-calendar-xmark expert-empty-icon';
      const text = document.createElement('p');
      text.className = 'expert-empty-text';
      text.textContent = 'Bạn chưa tạo khung giờ làm việc nào từ hôm nay trở đi. Hãy thêm khung giờ mới bên cạnh!';
      empty.append(icon, text);
      container.appendChild(empty);
      return;
    }

    const groups = new Map();
    slots.forEach(slot => {
      const d = new Date(slot.start_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(slot);
    });

    groups.forEach((daySlots, key) => {
      container.appendChild(renderDayGroup(key, daySlots));
    });
  } catch (err) { showAlert(err.message, 'error'); }
}

await initCommonPage();
const user = await requireExpertRole('expertPageContainer');
if (user) {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const dateInput = document.getElementById('slotDate');
  const timeInput = document.getElementById('slotStartTime');
  if (dateInput) {
    dateInput.value = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
  }
  if (timeInput) timeInput.value = '09:00';

  const durationSelector = document.getElementById('durationSelector');
  if (durationSelector) {
    durationSelector.addEventListener('click', (e) => {
      const btn = e.target.closest('.duration-btn');
      if (!btn) return;
      durationSelector.querySelectorAll('.duration-btn').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      selectedDuration = parseInt(btn.getAttribute('data-minutes'), 10) || 60;
    });
  }

  const createForm = document.getElementById('createSlotForm');
  if (createForm) {
    createForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const dateVal = dateInput.value;
      const timeVal = timeInput.value;
      if (!dateVal || !timeVal) return showAlert('Vui lòng chọn ngày và giờ bắt đầu', 'error');
      const startAt = new Date(`${dateVal}T${timeVal}:00`);
      const endAt = new Date(startAt.getTime() + selectedDuration * 60 * 1000);
      createSlots([{ start_at: startAt.toISOString(), end_at: endAt.toISOString() }]);
    });
  }

  const btnGenerateWeek = document.getElementById('btnGenerateWeek');
  if (btnGenerateWeek) {
    btnGenerateWeek.addEventListener('click', () => {
      const timeVal = timeInput?.value || '09:00';
      const slots = [];
      let cur = new Date(Date.now() + 24 * 60 * 60 * 1000);
      while (slots.length < 5) {
        const day = cur.getDay();
        if (day !== 0 && day !== 6) { // Thứ 2 - Thứ 6
          const y = cur.getFullYear();
          const m = String(cur.getMonth() + 1).padStart(2, '0');
          const d = String(cur.getDate()).padStart(2, '0');
          const startAt = new Date(`${y}-${m}-${d}T${timeVal}:00`);
          const endAt = new Date(startAt.getTime() + selectedDuration * 60 * 1000);
          slots.push({ start_at: startAt.toISOString(), end_at: endAt.toISOString() });
        }
        cur = new Date(cur.getTime() + 24 * 60 * 60 * 1000);
      }
      createSlots(slots);
    });
  }

  await loadSlots();
}
