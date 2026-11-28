/**
 * Logic thanh toán Sandbox cho Khách hàng (/customer/payment.html)
 * An toàn tuyệt đối, dùng textContent, chống gian lận số tiền phía client
 */
import { initCommonPage } from '../pages-init.js';
import { getCurrentUser } from '../auth.js';
import { apiGet, apiPost } from '../api.js';
import { showToast } from '../toast.js';
import { showAlert } from '../alert-banner.js';

let currentAppointmentId = null;

async function initPaymentPage() {
  await initCommonPage();

  const user = getCurrentUser();
  if (!user) {
    const redirectUrl = window.location.pathname + window.location.search;
    window.location.href = `/login.html?redirect=${encodeURIComponent(redirectUrl)}`;
    return;
  }

  if (user.role !== 'customer') {
    const card = document.getElementById('paymentCard');
    if (card) card.style.display = 'none';
    showAlert('roleAlertBox', `Tài khoản của bạn có vai trò "${user.role}". Khu vực này chỉ dành cho tài khoản Khách hàng.`, 'error', { dismissible: false });
    return;
  }

  const urlParams = new URLSearchParams(window.location.search);
  const apptId = urlParams.get('appointment_id');

  if (!apptId || isNaN(Number(apptId))) {
    renderErrorState('Mã lịch hẹn không hợp lệ hoặc bị thiếu trong đường dẫn.');
    return;
  }

  currentAppointmentId = parseInt(apptId, 10);
  await loadPaymentPreview(currentAppointmentId);
  setupPaySubmit();
}

function renderErrorState(message) {
  const loading = document.getElementById('paymentLoading');
  const content = document.getElementById('paymentContent');
  if (loading) {
    loading.innerHTML = '';
    const errText = document.createElement('p');
    errText.style.color = '#ef4444';
    errText.style.fontWeight = '600';
    errText.textContent = message;
    loading.appendChild(errText);

    const backBtn = document.createElement('a');
    backBtn.href = '/customer/appointments.html';
    backBtn.className = 'btn btn-outline btn-sm';
    backBtn.style.marginTop = '14px';
    backBtn.innerHTML = '<i class="fa-solid fa-arrow-left"></i> Quay lại lịch hẹn';
    loading.appendChild(backBtn);
  }
  if (content) content.style.display = 'none';
}

function formatDateTime(startStr, endStr) {
  const s = new Date(startStr);
  const e = new Date(endStr);
  const dateFormatted = s.toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
  const startTime = s.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false });
  const endTime = e.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false });
  return `${dateFormatted} (${startTime} - ${endTime})`;
}

async function loadPaymentPreview(apptId) {
  try {
    const [data, qrData] = await Promise.all([
      apiGet(`/api/payments/preview/${apptId}`),
      apiGet(`/api/payments/qr/${apptId}`)
    ]);

    const loading = document.getElementById('paymentLoading');
    const content = document.getElementById('paymentContent');

    const expertEl = document.getElementById('summaryExpertName');
    const serviceEl = document.getElementById('summaryServiceType');
    const timeEl = document.getElementById('summaryDateTime');
    const baseAmountEl = document.getElementById('summaryBaseAmount');
    const platformFeeEl = document.getElementById('summaryPlatformFee');
    const totalAmountEl = document.getElementById('summaryTotalAmount');
    const qrImgEl = document.getElementById('paymentQrImg');
    const qrAmountEl = document.getElementById('paymentQrAmount');
    const qrRefEl = document.getElementById('paymentQrRef');

    if (expertEl) expertEl.textContent = data.expert_name || 'Chuyên gia SHARE';
    if (serviceEl) {
      serviceEl.textContent = data.service_type === 'online'
        ? 'Tư vấn Trực tuyến (Zoom/Google Meet)'
        : 'Trực tiếp tại Văn phòng SHARE';
    }
    if (timeEl) timeEl.textContent = formatDateTime(data.start_at, data.end_at);

    const formattedAmount = Number(data.amount || 0).toLocaleString('vi-VN') + ' đ';
    const formattedFee = Number(data.platform_fee || 0).toLocaleString('vi-VN') + ' đ';

    if (baseAmountEl) baseAmountEl.textContent = formattedAmount;
    if (platformFeeEl) {
      platformFeeEl.textContent = `${formattedFee} (Đã bao gồm trong phí)`;
    }
    if (totalAmountEl) totalAmountEl.textContent = formattedAmount;

    if (qrImgEl && typeof qrData.qr_data_url === 'string' && qrData.qr_data_url.startsWith('data:image/png;')) {
      qrImgEl.src = qrData.qr_data_url;
    }
    if (qrAmountEl) {
      qrAmountEl.textContent = `${Number(qrData.amount ?? data.amount ?? 0).toLocaleString('vi-VN')} VND`;
    }
    if (qrRefEl) {
      qrRefEl.textContent = qrData.reference_code || `TLS-${apptId}`;
    }

    if (loading) loading.style.display = 'none';
    if (content) content.style.display = 'block';
  } catch (err) {
    renderErrorState('Không thể tải thông tin thanh toán: ' + err.message);
  }
}

function setupPaySubmit() {
  const payBtn = document.getElementById('confirmPayBtn');
  if (!payBtn) return;

  payBtn.addEventListener('click', async () => {
    if (!currentAppointmentId) return;

    payBtn.disabled = true;
    const originalText = payBtn.innerHTML;
    payBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang ghi nhận thanh toán...';

    try {
      await apiPost('/api/payments', {
        appointment_id: currentAppointmentId
      });

      showToast('Thanh toán thành công! Đang chuyển về danh sách lịch hẹn...', 'success');
      setTimeout(() => {
        window.location.href = '/customer/appointments.html';
      }, 1000);
    } catch (err) {
      payBtn.disabled = false;
      payBtn.innerHTML = originalText;
      showToast('Lỗi thanh toán: ' + err.message, 'error');
    }
  });
}

document.addEventListener('DOMContentLoaded', initPaymentPage);
