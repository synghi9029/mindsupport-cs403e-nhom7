/**
 * Logic trang Liên hệ (/contact.html)
 * An toàn tuyệt đối, dùng textContent, tự điền thông tin nếu đã đăng nhập và chống spam
 */
import { initCommonPage } from './pages-init.js';
import { getCurrentUser } from './auth.js';
import { apiPost } from './api.js';
import { showToast } from './toast.js';
import { showAlert, hideAlert } from './alert-banner.js';

async function initContactPage() {
  await initCommonPage();

  const user = getCurrentUser();
  const nameInput = document.getElementById('contactName');
  const emailInput = document.getElementById('contactEmail');

  if (user) {
    if (nameInput && !nameInput.value) nameInput.value = user.full_name || '';
    if (emailInput && !emailInput.value) emailInput.value = user.email || '';
  }

  setupMessageCounter();
  setupContactForm(user);
}

function setupMessageCounter() {
  const msgInput = document.getElementById('contactMessage');
  const countEl = document.getElementById('contactCharCount');
  if (msgInput && countEl) {
    msgInput.addEventListener('input', () => {
      countEl.textContent = `${msgInput.value.length} / 2000`;
    });
  }
}

function setupContactForm(currentUser) {
  const form = document.getElementById('contactForm');
  const submitBtn = document.getElementById('contactSubmitBtn');
  const successAlert = document.getElementById('contactSuccessAlert');
  const errorAlert = document.getElementById('contactErrorAlert');

  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert(successAlert);
    hideAlert(errorAlert);

    const full_name = document.getElementById('contactName')?.value?.trim();
    const email = document.getElementById('contactEmail')?.value?.trim();
    const phone = document.getElementById('contactPhone')?.value?.trim() || null;
    const subject = document.getElementById('contactSubject')?.value?.trim() || 'Liên hệ tư vấn';
    const message = document.getElementById('contactMessage')?.value?.trim();

    if (!full_name || !email || !message) {
      showAlert(errorAlert, 'Vui lòng điền đầy đủ họ tên, email và nội dung tin nhắn', 'error');
      return;
    }

    if (message.length < 10 || message.length > 2000) {
      showAlert(errorAlert, 'Nội dung tin nhắn phải từ 10 đến 2000 ký tự', 'error');
      return;
    }

    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang gửi tin nhắn...';

    try {
      const response = await apiPost('/api/contact', {
        full_name,
        email,
        phone,
        subject,
        message
      });

      showAlert(successAlert, response.message || 'Gửi tin nhắn liên hệ thành công! Ban tư vấn SHARE sẽ phản hồi sớm nhất.', 'success');
      showToast('Gửi liên hệ thành công', 'success');

      form.reset();
      // Khôi phục lại tên và email nếu đang đăng nhập
      if (currentUser) {
        const nameInput = document.getElementById('contactName');
        const emailInput = document.getElementById('contactEmail');
        if (nameInput) nameInput.value = currentUser.full_name || '';
        if (emailInput) emailInput.value = currentUser.email || '';
      }
      const countEl = document.getElementById('contactCharCount');
      if (countEl) countEl.textContent = '0 / 2000';
    } catch (err) {
      let msg = err.message || 'Đã xảy ra lỗi khi gửi liên hệ';
      if (err.status === 429 || msg.includes('quá nhiều yêu cầu')) {
        msg = 'Bạn đã gửi quá nhiều yêu cầu liên hệ. Vui lòng thử lại sau một giờ.';
      }
      showAlert(errorAlert, msg, 'error');
      showToast(msg, 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalText;
    }
  });
}

initContactPage();
