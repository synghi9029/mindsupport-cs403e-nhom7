/**
 * Logic tương tác trang Đặt lịch hẹn (/booking.html)
 * An toàn tuyệt đối, dùng textContent, chống XSS và xử lý xung đột 409
 */
import { initCommonPage } from './pages-init.js';
import { getCurrentUser } from './auth.js';
import { apiGet, apiPost } from './api.js';
import { showToast } from './toast.js';
import { showAlert } from './alert-banner.js';

let expertsList = [];
let loadedSlots = [];
let selectedExpertId = null;
let selectedSlotId = null;
let activeDayKey = null;
let pendingQuerySlot = new URLSearchParams(window.location.search).get('slot') || null;

/**
 * Nguồn sự thật duy nhất (single source of truth) cho khung giờ được chọn.
 * Đồng bộ state JS, input ẩn #selectedSlotId, trạng thái .selected và thanh tóm tắt.
 */
function setSelectedSlot(slotId) {
  const normalized = slotId !== null && slotId !== undefined && String(slotId).trim() !== ''
    ? String(slotId).trim()
    : null;
  selectedSlotId = normalized;

  const slotHiddenInput = document.getElementById('selectedSlotId');
  if (slotHiddenInput) {
    slotHiddenInput.value = normalized || '';
  }

  const chosenSlot = normalized
    ? loadedSlots.find(s => String(s.id) === normalized) || null
    : null;
  const chosenDayKey = chosenSlot ? getLocalDayKey(chosenSlot.start_at) : null;

  const container = document.getElementById('slotsContainer');
  if (container) {
    container.querySelectorAll('.slot-pill').forEach(pill => {
      const isSelected = Boolean(normalized) && pill.dataset.slotId === normalized;
      pill.classList.toggle('selected', isSelected);
      pill.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    });

    container.querySelectorAll('.slot-date-pill').forEach(pill => {
      pill.classList.toggle('has-selected', Boolean(chosenDayKey) && pill.dataset.dayKey === chosenDayKey);
    });
  }

  updateSelectedSlotSummary(chosenSlot);
}

function updateSelectedSlotSummary(slot) {
  const summaryEl = document.getElementById('selectedSlotSummary');
  if (!summaryEl) return;

  summaryEl.innerHTML = '';
  const icon = document.createElement('i');
  const text = document.createElement('span');

  if (slot) {
    summaryEl.classList.add('has-selection');
    icon.className = 'fa-solid fa-circle-check';
    icon.setAttribute('aria-hidden', 'true');
    const dayLabel = formatDayLabel(getLocalDayKey(slot.start_at));
    const startTime = formatTime(slot.start_at);
    const endTime = formatTime(slot.end_at);
    const durationMin = Math.round((new Date(slot.end_at) - new Date(slot.start_at)) / 60000);
    text.textContent = `Đã chọn: ${dayLabel} • ${startTime} – ${endTime} (${durationMin} phút)`;
  } else {
    summaryEl.classList.remove('has-selection');
    icon.className = 'fa-regular fa-clock';
    icon.setAttribute('aria-hidden', 'true');
    text.textContent = 'Chọn một ngày và bấm vào khung giờ phù hợp bên trên.';
  }

  summaryEl.appendChild(icon);
  summaryEl.appendChild(text);
}

async function initBookingPage() {
  await initCommonPage();

  const user = getCurrentUser();
  if (!user) {
    const redirectUrl = window.location.pathname + window.location.search;
    window.location.href = `/login.html?redirect=${encodeURIComponent(redirectUrl)}`;
    return;
  }
  if (user.role !== 'customer') {
    const card = document.getElementById('bookingCard');
    if (card) card.style.display = 'none';
    showAlert('roleAlertBox', `Tài khoản của bạn có vai trò "${user.role}". Chức năng đặt lịch chỉ áp dụng cho tài khoản Khách hàng.`, 'error', { dismissible: false });
    return;
  }
  setupServiceTypeToggle();
  setupNoteCounter();
  await loadExperts();
  setupFormSubmit();
}

function setupServiceTypeToggle() {
  const onlineLabel = document.getElementById('typeOnlineLabel');
  const offlineLabel = document.getElementById('typeOfflineLabel');
  document.querySelectorAll('input[name="service_type"]').forEach(radio => {
    radio.addEventListener('change', () => {
      const isOnline = radio.value === 'online';
      onlineLabel?.classList.toggle('selected', isOnline);
      offlineLabel?.classList.toggle('selected', !isOnline);
    });
  });
}

function setupNoteCounter() {
  const noteEl = document.getElementById('bookingNote');
  const countEl = document.getElementById('noteCount');
  if (noteEl && countEl) {
    noteEl.addEventListener('input', () => {
      countEl.textContent = `${noteEl.value.length} / 1000`;
    });
  }
}

async function loadExperts() {
  const select = document.getElementById('expertSelect');
  if (!select) return;

  try {
    const data = await apiGet('/api/experts');
    expertsList = data.experts || [];

    select.innerHTML = '';
    const defaultOpt = document.createElement('option');
    defaultOpt.value = '';
    defaultOpt.textContent = '-- Vui lòng chọn một chuyên gia --';
    select.appendChild(defaultOpt);

    expertsList.forEach(exp => {
      const opt = document.createElement('option');
      opt.value = String(exp.id);
      opt.textContent = `${exp.full_name} (${exp.specialty || 'Chuyên gia tâm lý'})`;
      select.appendChild(opt);
    });

    // Kiểm tra URL query ?expert=ID
    const urlParams = new URLSearchParams(window.location.search);
    const queryExpert = urlParams.get('expert');

    if (queryExpert && expertsList.some(e => String(e.id) === String(queryExpert))) {
      select.value = queryExpert;
      handleExpertChange(queryExpert);
    }

    select.addEventListener('change', (e) => {
      handleExpertChange(e.target.value);
    });
  } catch (err) {
    select.innerHTML = '';
    const errOpt = document.createElement('option');
    errOpt.value = '';
    errOpt.textContent = 'Lỗi tải danh sách chuyên gia. Vui lòng tải lại trang.';
    select.appendChild(errOpt);
    showToast('Không thể tải danh sách chuyên gia: ' + err.message, 'error');
  }
}

async function handleExpertChange(expertId) {
  selectedExpertId = expertId ? String(expertId) : null;
  loadedSlots = [];
  activeDayKey = null;
  setSelectedSlot(null);

  const briefWrap = document.getElementById('expertBriefWrap');
  const specialtyEl = document.getElementById('expertSpecialty');
  const priceEl = document.getElementById('expertPrice');

  if (!expertId) {
    if (briefWrap) briefWrap.style.display = 'none';
    renderSlotsMessage('Vui lòng chọn chuyên gia ở bước trên để xem lịch rảnh.');
    return;
  }

  const exp = expertsList.find(e => String(e.id) === String(expertId));
  if (exp && briefWrap && specialtyEl && priceEl) {
    briefWrap.style.display = 'block';
    specialtyEl.textContent = exp.specialty ? `Chuyên môn: ${exp.specialty}` : 'Chuyên môn: Tham vấn tâm lý';
    const priceFormatted = Number(exp.price_per_session || 0).toLocaleString('vi-VN');
    priceEl.textContent = `Giá: ${priceFormatted} đ / buổi`;
  }

  await loadSlotsForExpert(expertId);
}

async function loadSlotsForExpert(expertId) {
  renderSlotsMessage('Đang tải danh sách khung giờ khả dụng...');

  try {
    const data = await apiGet(`/api/experts/${expertId}/slots`);
    if (String(expertId) !== String(selectedExpertId)) return;
    const slots = data.slots || [];
    renderSlots(slots);
  } catch (err) {
    if (String(expertId) !== String(selectedExpertId)) return;
    setSelectedSlot(null);
    renderSlotsMessage('Lỗi tải khung giờ: ' + err.message);
  }
}

function renderSlotsMessage(msg) {
  const container = document.getElementById('slotsContainer');
  if (!container) return;
  container.innerHTML = '';
  const p = document.createElement('p');
  p.style.color = 'var(--text-muted)';
  p.style.fontSize = '0.92rem';
  p.textContent = msg;
  container.appendChild(p);
}

function getLocalDayKey(dateStr) {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) {
    return String(dateStr || '').substring(0, 10);
  }
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseDayKey(dayKey) {
  const parts = String(dayKey).split('-').map(Number);
  return parts.length === 3 && !parts.some(Number.isNaN)
    ? new Date(parts[0], parts[1] - 1, parts[2])
    : new Date(dayKey);
}

function toDayKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysToDayKey(dayKey, offset) {
  const d = parseDayKey(dayKey);
  d.setDate(d.getDate() + offset);
  return toDayKey(d);
}

function getMondayDayKey(dayKey) {
  const d = parseDayKey(dayKey);
  const jsDay = d.getDay(); // 0 = CN, 1 = T2 ... 6 = T7
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  d.setDate(d.getDate() + diffToMonday);
  return toDayKey(d);
}

function formatDayLabel(dayKey) {
  const d = parseDayKey(dayKey);
  const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const dayName = days[d.getDay()];
  const dateFormatted = d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
  return `${dayName}, ngày ${dateFormatted}`;
}

function formatShortDayMonth(dayKey) {
  const d = parseDayKey(dayKey);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
}

function formatWeekRangeLabel(mondayKey) {
  const sunKey = addDaysToDayKey(mondayKey, 6);
  const sunDate = parseDayKey(sunKey);
  return `${formatShortDayMonth(mondayKey)} – ${formatShortDayMonth(sunKey)}/${sunDate.getFullYear()}`;
}

function formatTime(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function getSlotPeriodMeta(dateStr) {
  const d = new Date(dateStr);
  const hour = d.getHours();
  if (hour < 12) {
    return { label: 'Buổi sáng', icon: 'fa-regular fa-sun' };
  }
  return { label: 'Buổi chiều', icon: 'fa-solid fa-cloud-sun' };
}

const WEEKDAY_SHORT_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function renderSlots(slots) {
  const container = document.getElementById('slotsContainer');
  if (!container) return;
  container.innerHTML = '';
  loadedSlots = Array.isArray(slots) ? slots : [];

  if (loadedSlots.length === 0) {
    activeDayKey = null;
    setSelectedSlot(null);
    pendingQuerySlot = null;
    renderSlotsMessage('Chuyên gia hiện chưa có khung giờ rảnh khả dụng trong thời gian tới. Vui lòng chọn chuyên gia khác.');
    return;
  }

  // Áp dụng ?slot= từ URL một lần khi tải chuyên gia ban đầu (nếu chưa có slot nào được chọn)
  if (!selectedSlotId && pendingQuerySlot) {
    if (loadedSlots.some(s => String(s.id) === String(pendingQuerySlot))) {
      selectedSlotId = String(pendingQuerySlot);
    }
    pendingQuerySlot = null;
  }

  // Giữ lựa chọn cũ qua mọi lần vẽ lại nếu slot vẫn còn trong danh sách, ngược lại reset về null
  if (selectedSlotId && !loadedSlots.some(s => String(s.id) === String(selectedSlotId))) {
    selectedSlotId = null;
  }

  // Nhóm slot theo ngày địa phương (YYYY-MM-DD)
  const groups = new Map();
  loadedSlots.forEach(slot => {
    const dayKey = getLocalDayKey(slot.start_at);
    if (!groups.has(dayKey)) groups.set(dayKey, []);
    groups.get(dayKey).push(slot);
  });

  const sortedDayKeys = Array.from(groups.keys()).sort();

  // Xác định ngày đang mở: ưu tiên ngày của slot đang chọn, hoặc ngày cũ nếu vẫn còn, hoặc ngày đầu tiên
  const selectedSlotObj = selectedSlotId
    ? loadedSlots.find(s => String(s.id) === String(selectedSlotId)) || null
    : null;
  if (selectedSlotObj && !activeDayKey) {
    activeDayKey = getLocalDayKey(selectedSlotObj.start_at);
  }
  if (!activeDayKey || !groups.has(activeDayKey)) {
    activeDayKey = sortedDayKeys[0];
  }

  // Xây dựng danh sách các tuần (bắt đầu từ Thứ Hai) phủ từ ngày trống đầu tiên tới ngày trống cuối cùng
  const firstMonday = getMondayDayKey(sortedDayKeys[0]);
  const lastMonday = getMondayDayKey(sortedDayKeys[sortedDayKeys.length - 1]);
  const weekStarts = [];
  let cursorMon = firstMonday;
  while (cursorMon <= lastMonday && weekStarts.length < 26) {
    weekStarts.push(cursorMon);
    cursorMon = addDaysToDayKey(cursorMon, 7);
  }

  let activeWeekIdx = weekStarts.indexOf(getMondayDayKey(activeDayKey));
  if (activeWeekIdx === -1) activeWeekIdx = 0;

  // Tầng 1: Nhãn tổng quan + Thanh điều hướng tuần (T2 -> CN)
  const pickerLabel = document.createElement('div');
  pickerLabel.className = 'slot-picker-label';
  const labelLeft = document.createElement('span');
  labelLeft.textContent = `Lịch làm việc theo tuần (${sortedDayKeys.length} ngày có lịch trống)`;
  pickerLabel.appendChild(labelLeft);
  const labelRight = document.createElement('span');
  labelRight.textContent = `Tổng ${loadedSlots.length} khung giờ`;
  pickerLabel.appendChild(labelRight);
  container.appendChild(pickerLabel);

  const weekBar = document.createElement('div');
  weekBar.className = 'slot-week-bar';

  const prevWeekBtn = document.createElement('button');
  prevWeekBtn.type = 'button';
  prevWeekBtn.className = 'slot-week-nav-btn';
  prevWeekBtn.setAttribute('aria-label', 'Tuần trước');
  const prevIcon = document.createElement('i');
  prevIcon.className = 'fa-solid fa-chevron-left';
  prevIcon.setAttribute('aria-hidden', 'true');
  prevWeekBtn.appendChild(prevIcon);
  const prevText = document.createElement('span');
  prevText.textContent = 'Tuần trước';
  prevWeekBtn.appendChild(prevText);

  const weekRangeWrap = document.createElement('div');
  weekRangeWrap.className = 'slot-week-range';
  const weekRangeTitle = document.createElement('span');
  weekRangeTitle.className = 'slot-week-range-title';
  const weekRangeSub = document.createElement('span');
  weekRangeSub.className = 'slot-week-range-sub';
  weekRangeWrap.appendChild(weekRangeTitle);
  weekRangeWrap.appendChild(weekRangeSub);

  const nextWeekBtn = document.createElement('button');
  nextWeekBtn.type = 'button';
  nextWeekBtn.className = 'slot-week-nav-btn';
  nextWeekBtn.setAttribute('aria-label', 'Tuần sau');
  const nextText = document.createElement('span');
  nextText.textContent = 'Tuần sau';
  nextWeekBtn.appendChild(nextText);
  const nextIcon = document.createElement('i');
  nextIcon.className = 'fa-solid fa-chevron-right';
  nextIcon.setAttribute('aria-hidden', 'true');
  nextWeekBtn.appendChild(nextIcon);

  weekBar.appendChild(prevWeekBtn);
  weekBar.appendChild(weekRangeWrap);
  weekBar.appendChild(nextWeekBtn);
  container.appendChild(weekBar);

  const dateGrid = document.createElement('div');
  dateGrid.className = 'slot-date-grid';
  dateGrid.setAttribute('role', 'tablist');
  dateGrid.setAttribute('aria-label', 'Chọn ngày từ Thứ Hai đến Chủ Nhật');
  container.appendChild(dateGrid);

  // Tầng 2: Khung hiển thị giờ của ngày đang chọn
  const timesPanel = document.createElement('div');
  timesPanel.className = 'slot-times-panel';
  timesPanel.setAttribute('role', 'tabpanel');
  container.appendChild(timesPanel);

  // Tầng 3: Thanh tóm tắt khung giờ đã chọn
  const summaryEl = document.createElement('div');
  summaryEl.id = 'selectedSlotSummary';
  summaryEl.className = 'slot-selected-summary';
  summaryEl.setAttribute('aria-live', 'polite');
  container.appendChild(summaryEl);

  const renderDayTimes = (dayKey) => {
    activeDayKey = dayKey;
    dateGrid.querySelectorAll('.slot-date-pill').forEach(pill => {
      const isActive = pill.dataset.dayKey === dayKey;
      pill.classList.toggle('active', isActive);
      pill.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });

    timesPanel.innerHTML = '';
    const daySlots = (groups.get(dayKey) || []).slice().sort(
      (a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime()
    );

    const dayTitle = document.createElement('div');
    dayTitle.className = 'slot-day-title';

    const titleLeft = document.createElement('span');
    titleLeft.className = 'slot-day-title-left';
    const calIcon = document.createElement('i');
    calIcon.className = 'fa-regular fa-calendar-days';
    calIcon.setAttribute('aria-hidden', 'true');
    titleLeft.appendChild(calIcon);
    const dayLabelEl = document.createElement('span');
    dayLabelEl.textContent = formatDayLabel(dayKey);
    titleLeft.appendChild(dayLabelEl);
    dayTitle.appendChild(titleLeft);

    const dayBadge = document.createElement('span');
    dayBadge.className = 'slot-day-badge';
    dayBadge.textContent = `${daySlots.length} khung giờ trống`;
    dayTitle.appendChild(dayBadge);
    timesPanel.appendChild(dayTitle);

    const slotGrid = document.createElement('div');
    slotGrid.className = 'slot-grid';

    daySlots.forEach(slot => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'slot-pill';
      btn.dataset.slotId = String(slot.id);
      btn.setAttribute('aria-pressed', String(slot.id) === String(selectedSlotId) ? 'true' : 'false');

      const periodMeta = getSlotPeriodMeta(slot.start_at);
      const periodRow = document.createElement('span');
      periodRow.className = 'slot-pill-period';
      const periodIcon = document.createElement('i');
      periodIcon.className = periodMeta.icon;
      periodIcon.setAttribute('aria-hidden', 'true');
      periodRow.appendChild(periodIcon);
      periodRow.appendChild(document.createTextNode(periodMeta.label));
      btn.appendChild(periodRow);

      const startTime = formatTime(slot.start_at);
      const endTime = formatTime(slot.end_at);

      const timeText = document.createElement('span');
      timeText.className = 'slot-pill-time';
      timeText.textContent = `${startTime} – ${endTime}`;
      btn.appendChild(timeText);

      const durationMin = Math.round((new Date(slot.end_at) - new Date(slot.start_at)) / 60000);
      const durText = document.createElement('span');
      durText.className = 'slot-pill-duration';
      durText.textContent = `${durationMin} phút`;
      btn.appendChild(durText);

      const checkIcon = document.createElement('i');
      checkIcon.className = 'fa-solid fa-check slot-pill-check';
      checkIcon.setAttribute('aria-hidden', 'true');
      btn.appendChild(checkIcon);

      btn.addEventListener('click', () => {
        setSelectedSlot(slot.id);
      });

      slotGrid.appendChild(btn);
    });

    timesPanel.appendChild(slotGrid);
    setSelectedSlot(selectedSlotId);
  };

  const renderWeek = (weekIdx) => {
    activeWeekIdx = weekIdx;
    const mondayKey = weekStarts[activeWeekIdx];
    const weekDays = Array.from({ length: 7 }, (_, i) => addDaysToDayKey(mondayKey, i));

    // Đếm tổng khung giờ trong tuần này
    const weekSlotCount = weekDays.reduce((sum, dk) => sum + (groups.get(dk)?.length || 0), 0);
    weekRangeTitle.textContent = `Tuần ${formatWeekRangeLabel(mondayKey)}`;
    weekRangeSub.textContent = weekStarts.length > 1
      ? `Tuần ${activeWeekIdx + 1}/${weekStarts.length} • ${weekSlotCount} khung giờ trống`
      : `${weekSlotCount} khung giờ trống`;

    prevWeekBtn.disabled = activeWeekIdx <= 0;
    nextWeekBtn.disabled = activeWeekIdx >= weekStarts.length - 1;

    // Nếu ngày đang mở không nằm trong tuần mới, tự chọn ngày có lịch đầu tiên trong tuần mới
    let weekActiveDay = weekDays.includes(activeDayKey) && groups.has(activeDayKey)
      ? activeDayKey
      : weekDays.find(dk => groups.has(dk)) || null;
    if (weekActiveDay) {
      activeDayKey = weekActiveDay;
    }

    dateGrid.innerHTML = '';
    weekDays.forEach((dayKey, colIdx) => {
      const daySlots = groups.get(dayKey) || [];
      const hasSlots = daySlots.length > 0;

      const dateBtn = document.createElement('button');
      dateBtn.type = 'button';
      dateBtn.className = 'slot-date-pill';
      dateBtn.dataset.dayKey = dayKey;
      dateBtn.setAttribute('role', 'tab');
      dateBtn.setAttribute('aria-selected', dayKey === weekActiveDay ? 'true' : 'false');
      dateBtn.disabled = !hasSlots;

      const weekdayEl = document.createElement('span');
      weekdayEl.className = 'slot-date-weekday';
      weekdayEl.textContent = WEEKDAY_SHORT_LABELS[colIdx];
      dateBtn.appendChild(weekdayEl);

      const dayEl = document.createElement('span');
      dayEl.className = 'slot-date-day';
      dayEl.textContent = formatShortDayMonth(dayKey);
      dateBtn.appendChild(dayEl);

      const countEl = document.createElement('span');
      countEl.className = 'slot-date-count';
      countEl.textContent = hasSlots ? `${daySlots.length} ca` : '—';
      dateBtn.appendChild(countEl);

      if (hasSlots) {
        dateBtn.addEventListener('click', () => {
          renderDayTimes(dayKey);
        });
      }

      dateGrid.appendChild(dateBtn);
    });

    if (weekActiveDay) {
      renderDayTimes(weekActiveDay);
    } else {
      timesPanel.innerHTML = '';
      const emptyP = document.createElement('p');
      emptyP.style.color = 'var(--text-muted)';
      emptyP.style.fontSize = '0.9rem';
      emptyP.style.margin = '0';
      emptyP.textContent = 'Tuần này chưa có khung giờ trống. Vui lòng chuyển sang tuần khác.';
      timesPanel.appendChild(emptyP);
      setSelectedSlot(selectedSlotId);
    }
  };

  prevWeekBtn.addEventListener('click', () => {
    if (activeWeekIdx > 0) renderWeek(activeWeekIdx - 1);
  });

  nextWeekBtn.addEventListener('click', () => {
    if (activeWeekIdx < weekStarts.length - 1) renderWeek(activeWeekIdx + 1);
  });

  renderWeek(activeWeekIdx);
}

function setupFormSubmit() {
  const form = document.getElementById('bookingForm');
  const submitBtn = document.getElementById('confirmBookingBtn');
  const noteEl = document.getElementById('bookingNote');

  if (!form || !submitBtn) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (!selectedExpertId) {
      showToast('Vui lòng chọn một chuyên gia tham vấn', 'error');
      return;
    }

    const slotId = Number(selectedSlotId);
    if (!selectedSlotId || !Number.isInteger(slotId) || slotId <= 0) {
      showToast('Vui lòng chọn một khung giờ hẹn khả dụng', 'error');
      return;
    }

    const serviceTypeRadio = form.querySelector('input[name="service_type"]:checked');
    const serviceType = serviceTypeRadio ? serviceTypeRadio.value : 'online';
    const note = noteEl ? noteEl.value.trim() : '';

    // Vô hiệu hóa nút trong lúc gửi
    submitBtn.disabled = true;
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang xử lý đặt lịch...';

    try {
      await apiPost('/api/appointments', {
        slot_id: slotId,
        service_type: serviceType,
        note: note
      });

      showToast('Đặt lịch hẹn thành công!', 'success');
      setTimeout(() => {
        window.location.href = '/customer/appointments.html';
      }, 800);
    } catch (err) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalText;

      // Xử lý xung đột 409: slot đã bị người khác đặt hoặc trùng giờ
      if (err.statusCode === 409 || err.message.includes('409') || err.message.includes('đã được đặt')) {
        showToast('Khung giờ này vừa có người đặt hoặc bạn đã có lịch hẹn trùng giờ. Đang tải lại khung giờ mới nhất...', 'error');
        if (selectedExpertId) {
          await loadSlotsForExpert(selectedExpertId);
        }
      } else {
        showToast(err.message || 'Có lỗi xảy ra khi đặt lịch', 'error');
      }
    }
  });
}

document.addEventListener('DOMContentLoaded', initBookingPage);
