/**
 * Logic xử lý riêng cho trang Đăng Nhập (/login.html)
 */
import { initCommonPage } from './pages-init.js';
import { apiPost } from './api.js';
import { getCurrentUser, getRoleHome, sanitizeRedirectUrl } from './auth.js';
import { showAlert, hideAlert } from './alert-banner.js';
import { openModal, closeModal } from './modal.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OTP_REGEX = /^\d{6}$/;

function initForgotPasswordModal() {
  const forgotLink = document.getElementById('forgotPasswordLink');
  const closeBtn = document.getElementById('forgotPasswordCloseBtn');
  const backBtn = document.getElementById('forgotBackBtn');
  const resendBtn = document.getElementById('forgotResendBtn');
  const step1Form = document.getElementById('forgotStep1Form');
  const step2Form = document.getElementById('forgotStep2Form');
  const modalAlert = document.getElementById('forgotModalAlert');
  const forgotEmailInput = document.getElementById('forgotEmail');
  const targetEmailEl = document.getElementById('resetTargetEmail');
  const otpInput = document.getElementById('resetOtp');
  const newPassInput = document.getElementById('resetNewPassword');
  const confirmPassInput = document.getElementById('resetConfirmPassword');
  const sendOtpBtn = document.getElementById('forgotSendOtpBtn');
  const resetSubmitBtn = document.getElementById('forgotResetSubmitBtn');

  let activeResetEmail = '';

  function showStep(step) {
    if (step1Form) step1Form.hidden = step !== 1;
    if (step2Form) step2Form.hidden = step !== 2;
  }

  function resetModalState() {
    hideAlert(modalAlert);
    step1Form?.reset();
    step2Form?.reset();
    showStep(1);
    const loginEmailVal = document.getElementById('loginEmail')?.value?.trim();
    if (forgotEmailInput && loginEmailVal) {
      forgotEmailInput.value = loginEmailVal;
    }
  }

  async function requestOtpForEmail(email, triggerBtn) {
    hideAlert(modalAlert);
    if (!email || !EMAIL_REGEX.test(email)) {
      showAlert(modalAlert, 'Vui lòng nhập địa chỉ email hợp lệ', 'error');
      return false;
    }

    const prevText = triggerBtn ? triggerBtn.textContent : '';
    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.textContent = 'Đang gửi mã...';
    }

    try {
      const data = await apiPost('/api/auth/forgot-password', { email });
      activeResetEmail = email;
      if (targetEmailEl) targetEmailEl.textContent = email;
      showStep(2);
      showAlert(modalAlert, data.message || 'Mã xác thực 6 chữ số đã được gửi tới email của bạn.', 'success');
      otpInput?.focus();
      return true;
    } catch (err) {
      showAlert(modalAlert, err.message || 'Không thể gửi mã xác thực. Vui lòng thử lại.', 'error');
      return false;
    } finally {
      if (triggerBtn) {
        triggerBtn.disabled = false;
        triggerBtn.textContent = prevText;
      }
    }
  }

  if (forgotLink) {
    forgotLink.addEventListener('click', (e) => {
      e.preventDefault();
      resetModalState();
      openModal('forgotPasswordModal');
      forgotEmailInput?.focus();
    });
  }

  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      closeModal('forgotPasswordModal');
    });
  }

  if (backBtn) {
    backBtn.addEventListener('click', () => {
      hideAlert(modalAlert);
      showStep(1);
      if (forgotEmailInput && activeResetEmail) {
        forgotEmailInput.value = activeResetEmail;
      }
      forgotEmailInput?.focus();
    });
  }

  if (resendBtn) {
    resendBtn.addEventListener('click', async () => {
      if (!activeResetEmail) return;
      await requestOtpForEmail(activeResetEmail, resendBtn);
    });
  }

  if (otpInput) {
    otpInput.addEventListener('input', () => {
      otpInput.value = otpInput.value.replace(/\D/g, '').slice(0, 6);
    });
  }

  if (step1Form) {
    step1Form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = forgotEmailInput?.value?.trim().toLowerCase() || '';
      await requestOtpForEmail(email, sendOtpBtn);
    });
  }

  if (step2Form) {
    step2Form.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideAlert(modalAlert);

      const otp = otpInput?.value?.trim() || '';
      const newPassword = newPassInput?.value || '';
      const confirmPassword = confirmPassInput?.value || '';

      if (!OTP_REGEX.test(otp)) {
        showAlert(modalAlert, 'Vui lòng nhập đầy đủ mã xác thực gồm 6 chữ số', 'error');
        otpInput?.focus();
        return;
      }
      if (newPassword.length < 6 || newPassword.length > 72) {
        showAlert(modalAlert, 'Mật khẩu mới phải có độ dài từ 6 đến 72 ký tự', 'error');
        newPassInput?.focus();
        return;
      }
      if (newPassword !== confirmPassword) {
        showAlert(modalAlert, 'Mật khẩu xác nhận không khớp', 'error');
        confirmPassInput?.focus();
        return;
      }

      const prevText = resetSubmitBtn ? resetSubmitBtn.textContent : '';
      if (resetSubmitBtn) {
        resetSubmitBtn.disabled = true;
        resetSubmitBtn.textContent = 'Đang cập nhật...';
      }

      try {
        const data = await apiPost('/api/auth/reset-password', {
          email: activeResetEmail,
          otp,
          new_password: newPassword
        });

        closeModal('forgotPasswordModal');
        const loginEmailEl = document.getElementById('loginEmail');
        const loginPassEl = document.getElementById('loginPassword');
        if (loginEmailEl && activeResetEmail) loginEmailEl.value = activeResetEmail;
        if (loginPassEl) {
          loginPassEl.value = '';
          loginPassEl.focus();
        }
        const successAlert = document.getElementById('authSuccessAlert');
        showAlert(successAlert, data.message || 'Đặt lại mật khẩu thành công! Vui lòng đăng nhập bằng mật khẩu mới.', 'success');
      } catch (err) {
        showAlert(modalAlert, err.message || 'Đặt lại mật khẩu thất bại. Vui lòng thử lại.', 'error');
      } finally {
        if (resetSubmitBtn) {
          resetSubmitBtn.disabled = false;
          resetSubmitBtn.textContent = prevText;
        }
      }
    });
  }
}

function getPostLoginHome(user) {
  if (user?.role === 'expert' && user.approval_status && user.approval_status !== 'approved') {
    return '/expert/profile.html';
  }
  return getRoleHome(user?.role);
}

async function main() {
  // 1. Khởi tạo giao diện chung
  await initCommonPage();

  // 2. Nếu đã đăng nhập, tự động chuyển về trang chủ (hoặc trang hồ sơ nếu chuyên gia chưa duyệt)
  const user = getCurrentUser();
  if (user) {
    window.location.replace(getPostLoginHome(user));
    return;
  }

  initForgotPasswordModal();

  // 3. Xử lý thông báo đăng ký từ URL query params
  const urlParams = new URLSearchParams(window.location.search);
  const successAlert = document.getElementById('authSuccessAlert');
  const errorAlert = document.getElementById('authErrorAlert');
  const loginForm = document.getElementById('loginForm');
  const submitBtn = document.getElementById('loginSubmitBtn');

  const registeredType = urlParams.get('registered');
  if (registeredType) {
    if (registeredType === 'expert') {
      showAlert(successAlert, 'Hồ sơ chuyên gia của bạn đã được ghi nhận và đang chờ phê duyệt. Đăng nhập để theo dõi trạng thái duyệt và bổ sung thông tin.', 'success');
    } else {
      showAlert(successAlert, 'Đăng ký tài khoản thành công! Vui lòng đăng nhập để tiếp tục.', 'success');
    }
  }

  // 4. Lắng nghe sự kiện submit form đăng nhập bằng addEventListener (không dùng inline onsubmit)
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      // Reset thông báo lỗi
      hideAlert(errorAlert);

      const email = document.getElementById('loginEmail')?.value?.trim();
      const password = document.getElementById('loginPassword')?.value;

      if (!email || !password) {
        showAlert(errorAlert, 'Vui lòng nhập đầy đủ email và mật khẩu', 'error');
        return;
      }

      // Vô hiệu hóa nút gửi trong lúc chờ API phản hồi
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Đang đăng nhập...';
      }

      try {
        const response = await apiPost('/api/auth/login', { email, password });
        const loggedUser = response?.user;

        // Xử lý chuyển hướng an toàn
        const rawRedirect = urlParams.get('redirect');
        const safeRedirect = sanitizeRedirectUrl(rawRedirect);

        if (safeRedirect) {
          window.location.replace(safeRedirect);
        } else {
          window.location.replace(getPostLoginHome(loggedUser));
        }
      } catch (err) {
        showAlert(errorAlert, err.message || 'Email hoặc mật khẩu không chính xác', 'error');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Đăng nhập';
        }
      }
    });
  }
}

main();
