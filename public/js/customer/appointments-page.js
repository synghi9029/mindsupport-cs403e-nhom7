/**
 * Logic quản lý Lịch hẹn của Khách hàng (/customer/appointments.html)
 * An toàn tuyệt đối, dùng textContent, custom modal không dùng window.alert/confirm
 */
import { initCommonPage } from '../pages-init.js';
import { getCurrentUser } from '../auth.js';
import { apiGet, apiPost, apiPatch, apiDelete } from '../api.js';
import { assetUrl, attachImageFallback } from '../asset-url.js';
import { showToast } from '../toast.js';
import { showAlert } from '../alert-banner.js';

let pendingCancelId = null;
let pendingDeleteReviewId = null;
let currentRatingValue = 5;

async function initAppointmentsPage() {
  await initCommonPage();

  const user = getCurrentUser();
  if (!user) {
    const redirectUrl = window.location.pathname + window.location.search;
    window.location.href = `/login.html?redirect=${encodeURIComponent(redirectUrl)}`;
    return;
  }

  if (user.role !== 'customer') {
    const container = document.getElementById('appointmentsContainer');
    if (container) container.style.display = 'none';
    showAlert('roleAlertBox', `Tài khoản của bạn có vai trò "${user.role}". Khu vực này chỉ dành cho tài khoản Khách hàng.`, 'error', { dismissible: false });
    return;
  }

  setupModals();
  await loadAppointments();
}

async function loadAppointments() {
  const container = document.getElementById('appointmentsContainer');
  if (!container) return;

  try {
    const data = await apiGet('/api/appointments/my');
    renderAppointmentsList(data.appointments || []);
  } catch (err) {
    container.innerHTML = '';
    const errBox = document.createElement('div');
    errBox.className = 'empty-state-box';
    const errText = document.createElement('p');
    errText.style.color = '#ef4444';
    errText.textContent = 'Lỗi tải danh sách lịch hẹn: ' + err.message;
    errBox.appendChild(errText);
    container.appendChild(errBox);
    showToast(err.message, 'error');
  }
}

function isSafeHttpsUrl(url) {
  return typeof url === 'string' && url.startsWith('https://');
}

function buildAppointmentGuideBox(appt, isPaid) {
  if (appt.status === 'completed' || appt.status === 'cancelled') {
    return null;
  }

  const box = document.createElement('div');
  box.className = 'appt-guide-box';

  const row = document.createElement('div');
  row.className = 'appt-guide-row';
  const icon = document.createElement('i');
  icon.setAttribute('aria-hidden', 'true');
  const textWrap = document.createElement('div');

  if (appt.status === 'pending') {
    box.classList.add('is-pending');
    icon.className = 'fa-regular fa-clock';
    const title = document.createElement('strong');
    title.textContent = 'Bước tiếp theo: Chờ chuyên gia xác nhận';
    const sub = document.createElement('div');
    sub.className = 'appt-guide-sub';
    sub.textContent = appt.service_type === 'online'
      ? 'Sau khi chuyên gia xác nhận lịch, nút thanh toán và link phòng họp trực tuyến sẽ hiển thị ngay tại đây.'
      : 'Sau khi chuyên gia xác nhận lịch, bạn có thể hoàn tất thanh toán để giữ lịch hẹn tại văn phòng.';
    textWrap.appendChild(title);
    textWrap.appendChild(sub);
    row.appendChild(icon);
    row.appendChild(textWrap);
    box.appendChild(row);
    return box;
  }

  if (appt.status === 'confirmed' && !isPaid) {
    icon.className = 'fa-solid fa-credit-card';
    const title = document.createElement('strong');
    title.textContent = 'Lịch hẹn đã được chuyên gia xác nhận';
    const sub = document.createElement('div');
    sub.className = 'appt-guide-sub';
    if (appt.service_type === 'online') {
      sub.textContent = appt.hasMeetingLink
        ? 'Chuyên gia đã tạo sẵn phòng họp trực tuyến. Vui lòng thanh toán phí tham vấn để giữ lịch và mở khóa nút vào phòng.'
        : 'Vui lòng hoàn tất thanh toán phí tham vấn để giữ lịch và nhận link phòng họp trực tuyến trước giờ hẹn.';
    } else {
      sub.textContent = 'Địa điểm: Văn phòng SHARE – Số 9, ngõ 69 Nguyễn Hy Quang, Đống Đa, Hà Nội. Vui lòng thanh toán để giữ lịch.';
    }
    textWrap.appendChild(title);
    textWrap.appendChild(sub);
    row.appendChild(icon);
    row.appendChild(textWrap);
    box.appendChild(row);
    return box;
  }

  if (appt.status === 'confirmed' && isPaid) {
    box.classList.add('is-ready');
    if (appt.service_type === 'online') {
      icon.className = 'fa-solid fa-video';
      const title = document.createElement('strong');
      const sub = document.createElement('div');
      sub.className = 'appt-guide-sub';

      if (isSafeHttpsUrl(appt.meeting_link)) {
        title.textContent = 'Phòng tham vấn trực tuyến đã sẵn sàng';
        sub.textContent = 'Vui lòng nhấn nút bên dưới trước giờ hẹn 5 phút và đảm bảo kết nối mạng, micro hoạt động ổn định.';
        textWrap.appendChild(title);
        textWrap.appendChild(sub);
        row.appendChild(icon);
        row.appendChild(textWrap);
        box.appendChild(row);

        const meetActions = document.createElement('div');
        meetActions.className = 'appt-meeting-actions';

        const joinLink = document.createElement('a');
        joinLink.href = appt.meeting_link;
        joinLink.target = '_blank';
        joinLink.rel = 'noopener noreferrer';
        joinLink.className = 'btn btn-primary btn-sm';
        const joinIcon = document.createElement('i');
        joinIcon.className = 'fa-solid fa-arrow-up-right-from-square';
        joinIcon.setAttribute('aria-hidden', 'true');
        joinLink.appendChild(joinIcon);
        joinLink.appendChild(document.createTextNode(' Vào phòng họp trực tuyến'));
        meetActions.appendChild(joinLink);

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'btn btn-outline btn-sm';
        const copyIcon = document.createElement('i');
        copyIcon.className = 'fa-regular fa-copy';
        copyIcon.setAttribute('aria-hidden', 'true');
        copyBtn.appendChild(copyIcon);
        copyBtn.appendChild(document.createTextNode(' Sao chép link'));
        copyBtn.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(appt.meeting_link);
            showToast('Đã sao chép link phòng họp!', 'success');
          } catch {
            showToast('Link phòng họp: ' + appt.meeting_link, 'info');
          }
        });
        meetActions.appendChild(copyBtn);

        box.appendChild(meetActions);
      } else {
        title.textContent = 'Đã hoàn tất thanh toán – Chờ link phòng họp';
        sub.textContent = 'Chuyên gia đang chuẩn bị link phòng họp Zoom / Google Meet và sẽ cập nhật tại đây (hoặc liên hệ qua số điện thoại bạn đã đăng ký) trước giờ hẹn.';
        textWrap.appendChild(title);
        textWrap.appendChild(sub);
        row.appendChild(icon);
        row.appendChild(textWrap);
        box.appendChild(row);
      }
      return box;
    }

    // Offline + confirmed + paid
    icon.className = 'fa-solid fa-location-dot';
    const title = document.createElement('strong');
    title.textContent = 'Thông tin tham vấn trực tiếp';
    const sub = document.createElement('div');
    sub.className = 'appt-guide-sub';
    sub.textContent = 'Văn phòng Trung tâm SHARE – Số 9, ngõ 69 Nguyễn Hy Quang, Ô Chợ Dừa, Đống Đa, Hà Nội. Vui lòng có mặt trước giờ hẹn 10 phút.';
    textWrap.appendChild(title);
    textWrap.appendChild(sub);
    row.appendChild(icon);
    row.appendChild(textWrap);
    box.appendChild(row);
    return box;
  }

  return null;
}

function getStatusBadgeData(status) {
  const map = {
    pending: { label: 'Chờ xác nhận', class: 'pending', icon: 'fa-regular fa-clock' },
    confirmed: { label: 'Đã xác nhận', class: 'confirmed', icon: 'fa-regular fa-circle-check' },
    completed: { label: 'Đã hoàn thành', class: 'completed', icon: 'fa-solid fa-check-double' },
    cancelled: { label: 'Đã hủy', class: 'cancelled', icon: 'fa-solid fa-ban' }
  };
  return map[status] || { label: status, class: 'cancelled', icon: 'fa-regular fa-circle' };
}

function formatDateTime(startStr, endStr) {
  const s = new Date(startStr);
  const e = new Date(endStr);
  const dateFormatted = s.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
  const startTime = s.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false });
  const endTime = e.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false });
  return `${dateFormatted} (${startTime} - ${endTime})`;
}

function renderAppointmentsList(list) {
  const container = document.getElementById('appointmentsContainer');
  if (!container) return;
  container.innerHTML = '';

  if (list.length === 0) {
    const emptyBox = document.createElement('div');
    emptyBox.className = 'empty-state-box';
    emptyBox.innerHTML = `
      <div class="empty-state-icon"><i class="fa-regular fa-calendar-xmark"></i></div>
      <h3 style="color: var(--text-main); margin-bottom: 6px;">Bạn chưa có lịch hẹn tham vấn nào</h3>
      <p class="empty-state-text">Hãy chọn chuyên gia phù hợp và đặt lịch tham vấn để được hỗ trợ sức khỏe tinh thần kịp thời.</p>
      <a href="/booking.html" class="btn btn-primary"><i class="fa-regular fa-calendar-plus"></i> Đặt lịch hẹn ngay</a>
    `;
    container.appendChild(emptyBox);
    return;
  }

  list.forEach(appt => {
    const card = document.createElement('div');
    card.className = 'appointment-card';

    // Header
    const header = document.createElement('div');
    header.className = 'appt-header';

    const expertInfo = document.createElement('div');
    expertInfo.className = 'appt-expert-info';

    const avatarWrap = document.createElement('div');
    avatarWrap.className = 'appt-expert-avatar';
    if (appt.expert && appt.expert.avatar_url) {
      const img = document.createElement('img');
      img.src = assetUrl(appt.expert.avatar_url);
      img.alt = appt.expert.name || 'Chuyên gia';
      attachImageFallback(img, appt.expert.name, 'appt-expert-avatar-fallback');
      avatarWrap.appendChild(img);
    } else {
      const initial = (appt.expert?.name ? appt.expert.name.trim().charAt(0) : 'E').toUpperCase();
      avatarWrap.textContent = initial;
    }
    expertInfo.appendChild(avatarWrap);

    const textWrap = document.createElement('div');
    const nameEl = document.createElement('h3');
    nameEl.className = 'appt-expert-name';
    nameEl.textContent = appt.expert?.name || 'Chuyên gia SHARE';
    textWrap.appendChild(nameEl);

    const serviceTag = document.createElement('span');
    serviceTag.className = 'appt-service-tag';
    serviceTag.innerHTML = appt.service_type === 'online'
      ? '<i class="fa-solid fa-video"></i> Tư vấn Trực tuyến (Zoom/Meet)'
      : '<i class="fa-solid fa-building-user"></i> Trực tiếp tại Văn phòng SHARE';
    textWrap.appendChild(serviceTag);
    expertInfo.appendChild(textWrap);
    header.appendChild(expertInfo);

    const badgeInfo = getStatusBadgeData(appt.status);
    const badge = document.createElement('span');
    badge.className = `badge-status ${badgeInfo.class}`;
    const badgeIcon = document.createElement('i');
    badgeIcon.className = badgeInfo.icon;
    badge.appendChild(badgeIcon);
    badge.append(` ${badgeInfo.label}`);
    header.appendChild(badge);
    card.appendChild(header);

    // Details Grid
    const details = document.createElement('div');
    details.className = 'appt-details';

    const timeItem = document.createElement('div');
    timeItem.className = 'appt-detail-item';
    const clockIcon = document.createElement('i');
    clockIcon.className = 'fa-regular fa-clock';
    const timeSpan = document.createElement('span');
    timeSpan.textContent = formatDateTime(appt.start_at, appt.end_at);
    timeItem.appendChild(clockIcon);
    timeItem.appendChild(timeSpan);
    details.appendChild(timeItem);

    const priceItem = document.createElement('div');
    priceItem.className = 'appt-detail-item';
    const feeText = Number(appt.expert?.price_per_session || 0).toLocaleString('vi-VN');
    const moneyIcon = document.createElement('i');
    moneyIcon.className = 'fa-solid fa-money-bill-wave';
    const priceSpan = document.createElement('span');
    priceSpan.textContent = `Phí: ${feeText} đ / buổi`;
    priceItem.appendChild(moneyIcon);
    priceItem.appendChild(priceSpan);
    details.appendChild(priceItem);

    // 0f: Ẩn "Chưa thanh toán" khi lịch status 'cancelled'
    const isPaid = appt.payment && appt.payment.status === 'paid';
    if (isPaid || appt.status !== 'cancelled') {
      const payItem = document.createElement('div');
      payItem.className = 'appt-detail-item';
      const cardIcon = document.createElement('i');
      cardIcon.className = 'fa-solid fa-credit-card';
      const paySpan = document.createElement('span');
      paySpan.style.color = isPaid ? '#10b981' : 'var(--text-muted)';
      if (isPaid) paySpan.style.fontWeight = '600';
      paySpan.textContent = isPaid ? 'Đã thanh toán' : 'Chưa thanh toán';
      payItem.appendChild(cardIcon);
      payItem.appendChild(paySpan);
      details.appendChild(payItem);
    }
    card.appendChild(details);

    if (appt.note) {
      const noteBox = document.createElement('div');
      noteBox.className = 'appt-note-box';
      noteBox.appendChild(Object.assign(document.createElement('strong'), { textContent: 'Ghi chú: ' }));
      noteBox.appendChild(document.createTextNode(appt.note));
      card.appendChild(noteBox);
    }

    // Hộp hướng dẫn bước tiếp theo & Phòng họp trực tuyến / Địa chỉ văn phòng
    const guideBox = buildAppointmentGuideBox(appt, isPaid);
    if (guideBox) {
      card.appendChild(guideBox);
    }

    // Khung đánh giá đã có
    if (appt.review) {
      const revBox = document.createElement('div');
      revBox.className = 'appt-review-box';

      const revHeader = document.createElement('div');
      revHeader.className = 'appt-review-header';

      const starsSpan = document.createElement('span');
      starsSpan.className = 'appt-review-stars';
      const numStars = Math.min(Math.max(Number(appt.review.rating) || 5, 1), 5);
      starsSpan.innerHTML = '<i class="fa-solid fa-star"></i>'.repeat(numStars);
      revHeader.appendChild(starsSpan);

      const revActions = document.createElement('div');
      revActions.className = 'appt-review-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-outline btn-sm';
      editBtn.style.padding = '3px 8px';
      editBtn.innerHTML = '<i class="fa-solid fa-pen"></i> Sửa';
      editBtn.addEventListener('click', () => openReviewModal(appt.id, appt.review));
      revActions.appendChild(editBtn);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-outline btn-sm';
      delBtn.style.padding = '3px 8px';
      delBtn.style.color = '#ef4444';
      delBtn.style.borderColor = '#ef4444';
      delBtn.innerHTML = '<i class="fa-solid fa-trash-can"></i> Xóa';
      delBtn.addEventListener('click', () => openDeleteReviewModal(appt.review.id));
      revActions.appendChild(delBtn);

      revHeader.appendChild(revActions);
      revBox.appendChild(revHeader);

      if (appt.review.comment) {
        const commentP = document.createElement('div');
        commentP.className = 'appt-review-comment';
        commentP.textContent = appt.review.comment;
        revBox.appendChild(commentP);
      }
      card.appendChild(revBox);
    }

    // Actions
    const actions = document.createElement('div');
    actions.className = 'appt-actions';

    if (appt.canPay) {
      const payBtn = document.createElement('a');
      payBtn.href = `/customer/payment.html?appointment_id=${appt.id}`;
      payBtn.className = 'btn btn-primary btn-sm';
      payBtn.innerHTML = '<i class="fa-solid fa-credit-card"></i> Thanh toán phí';
      actions.appendChild(payBtn);
    }

    if (appt.canReview) {
      const reviewBtn = document.createElement('button');
      reviewBtn.type = 'button';
      reviewBtn.className = 'btn btn-primary btn-sm';
      reviewBtn.style.background = '#f59e0b';
      reviewBtn.style.borderColor = '#f59e0b';
      reviewBtn.innerHTML = '<i class="fa-solid fa-star"></i> Đánh giá chuyên gia';
      reviewBtn.addEventListener('click', () => openReviewModal(appt.id, null));
      actions.appendChild(reviewBtn);
    }

    if (appt.canCancel) {
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'btn btn-outline btn-sm';
      cancelBtn.style.color = '#ef4444';
      cancelBtn.style.borderColor = '#ef4444';
      cancelBtn.innerHTML = '<i class="fa-solid fa-xmark"></i> Hủy lịch';
      cancelBtn.addEventListener('click', () => openCancelModal(appt.id));
      actions.appendChild(cancelBtn);
    }

    if (actions.children.length > 0) {
      card.appendChild(actions);
    }

    container.appendChild(card);
  });
}

function openCancelModal(apptId) {
  pendingCancelId = apptId;
  const modal = document.getElementById('cancelConfirmModal');
  if (modal) modal.style.display = 'flex';
}

function closeCancelModal() {
  pendingCancelId = null;
  const modal = document.getElementById('cancelConfirmModal');
  if (modal) modal.style.display = 'none';
}

const STAR_LABELS = {
  1: '1 sao – Chưa hài lòng',
  2: '2 sao – Tạm được',
  3: '3 sao – Bình thường',
  4: '4 sao – Hài lòng',
  5: '5 sao – Rất hài lòng'
};

function updateStarLabel(val) {
  const labelEl = document.getElementById('starRatingLabel');
  if (labelEl) {
    labelEl.textContent = STAR_LABELS[val] || `${val} sao`;
  }
}

function previewStarRating(hoverVal) {
  const group = document.getElementById('starRatingGroup');
  if (!group) return;
  group.classList.add('is-hovering');
  group.querySelectorAll('.star-btn').forEach(btn => {
    const star = parseInt(btn.dataset.star, 10);
    btn.classList.toggle('preview', star <= hoverVal);
  });
  updateStarLabel(hoverVal);
}

function clearStarPreview() {
  const group = document.getElementById('starRatingGroup');
  if (!group) return;
  group.classList.remove('is-hovering');
  group.querySelectorAll('.star-btn').forEach(btn => btn.classList.remove('preview'));
  updateStarLabel(currentRatingValue);
}

function setStarRating(val) {
  currentRatingValue = Math.min(Math.max(parseInt(val, 10) || 5, 1), 5);
  const group = document.getElementById('starRatingGroup');
  if (group) {
    group.classList.remove('is-hovering');
    group.querySelectorAll('.star-btn').forEach(btn => {
      const star = parseInt(btn.dataset.star, 10);
      const isActive = star <= currentRatingValue;
      btn.classList.toggle('active', isActive);
      btn.classList.remove('preview');
      btn.setAttribute('aria-pressed', star === currentRatingValue ? 'true' : 'false');
    });
  }
  updateStarLabel(currentRatingValue);
}

function openReviewModal(appointmentId, existingReview) {
  const modal = document.getElementById('reviewModal');
  const title = document.getElementById('reviewModalTitle');
  const apptInput = document.getElementById('reviewApptId');
  const editInput = document.getElementById('reviewEditId');
  const commentInput = document.getElementById('reviewComment');
  const countEl = document.getElementById('reviewCharCount');

  apptInput.value = appointmentId;
  editInput.value = existingReview ? existingReview.id : '';
  title.textContent = existingReview ? 'Chỉnh sửa đánh giá' : 'Đánh giá chuyên gia';
  commentInput.value = existingReview ? (existingReview.comment || '') : '';
  countEl.textContent = `${commentInput.value.length} / 1000`;
  setStarRating(existingReview ? existingReview.rating : 5);

  if (modal) modal.style.display = 'flex';
}

function closeReviewModal() {
  const modal = document.getElementById('reviewModal');
  if (modal) modal.style.display = 'none';
}

function openDeleteReviewModal(reviewId) {
  pendingDeleteReviewId = reviewId;
  const modal = document.getElementById('deleteReviewModal');
  if (modal) modal.style.display = 'flex';
}

function closeDeleteReviewModal() {
  pendingDeleteReviewId = null;
  const modal = document.getElementById('deleteReviewModal');
  if (modal) modal.style.display = 'none';
}

function setupModals() {
  // Cancel Appointment
  document.getElementById('cancelDismissBtn')?.addEventListener('click', closeCancelModal);
  document.getElementById('cancelConfirmBtn')?.addEventListener('click', async () => {
    if (!pendingCancelId) return;
    const btn = document.getElementById('cancelConfirmBtn');
    btn.disabled = true;
    try {
      await apiPatch(`/api/appointments/${pendingCancelId}/cancel`, {});
      showToast('Đã hủy lịch hẹn thành công', 'success');
      closeCancelModal();
      await loadAppointments();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });

  // Review Form
  document.getElementById('reviewDismissBtn')?.addEventListener('click', closeReviewModal);
  const starGroup = document.getElementById('starRatingGroup');
  const starBtns = document.querySelectorAll('#starRatingGroup .star-btn');
  starBtns.forEach(btn => {
    const val = parseInt(btn.dataset.star, 10);
    btn.addEventListener('click', () => setStarRating(val));
    btn.addEventListener('mouseenter', () => previewStarRating(val));
    btn.addEventListener('focus', () => previewStarRating(val));
  });
  starGroup?.addEventListener('mouseleave', clearStarPreview);
  starGroup?.addEventListener('focusout', (e) => {
    if (!starGroup.contains(e.relatedTarget)) {
      clearStarPreview();
    }
  });

  const commentEl = document.getElementById('reviewComment');
  commentEl?.addEventListener('input', () => {
    const countEl = document.getElementById('reviewCharCount');
    if (countEl) countEl.textContent = `${commentEl.value.length} / 1000`;
  });

  document.getElementById('reviewForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const apptId = document.getElementById('reviewApptId').value;
    const editId = document.getElementById('reviewEditId').value;
    const comment = commentEl?.value?.trim() || '';
    const submitBtn = document.getElementById('reviewSubmitBtn');

    submitBtn.disabled = true;
    try {
      if (editId) {
        await apiPatch(`/api/reviews/${editId}`, { rating: currentRatingValue, comment });
        showToast('Cập nhật đánh giá thành công', 'success');
      } else {
        await apiPost('/api/reviews', { appointment_id: parseInt(apptId, 10), rating: currentRatingValue, comment });
        showToast('Đánh giá chuyên gia thành công', 'success');
      }
      closeReviewModal();
      await loadAppointments();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      submitBtn.disabled = false;
    }
  });

  // Delete Review
  document.getElementById('deleteReviewDismissBtn')?.addEventListener('click', closeDeleteReviewModal);
  document.getElementById('deleteReviewConfirmBtn')?.addEventListener('click', async () => {
    if (!pendingDeleteReviewId) return;
    const btn = document.getElementById('deleteReviewConfirmBtn');
    btn.disabled = true;
    try {
      await apiDelete(`/api/reviews/${pendingDeleteReviewId}`);
      showToast('Đã xóa đánh giá thành công', 'success');
      closeDeleteReviewModal();
      await loadAppointments();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });
}

initAppointmentsPage();
