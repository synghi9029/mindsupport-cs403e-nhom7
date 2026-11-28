/**
 * Logic xử lý riêng cho trang Đăng Ký (/register.html)
 */
import { initCommonPage } from './pages-init.js';
import { apiPost } from './api.js';
import { getCurrentUser, getRoleHome } from './auth.js';
import { showAlert, hideAlert } from './alert-banner.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function main() {
  // 1. Khởi tạo giao diện chung
  await initCommonPage();

  // 2. Nếu đã đăng nhập, tự động chuyển về trang chủ
  const user = getCurrentUser();
  if (user) {
    window.location.replace(getRoleHome(user.role));
    return;
  }

  let selectedRole = 'customer';

  const roleCustomerBtn = document.getElementById('roleCustomerBtn');
  const roleExpertBtn = document.getElementById('roleExpertBtn');
  const expertFieldsWrap = document.getElementById('expertRegisterFields');
  const errorAlert = document.getElementById('authErrorAlert');
  const successAlert = document.getElementById('authSuccessAlert');
  const registerForm = document.getElementById('registerForm');
  const submitBtn = document.getElementById('registerSubmitBtn');

  function applyRole(role) {
    selectedRole = role === 'expert' ? 'expert' : 'customer';
    const isExpert = selectedRole === 'expert';

    if (roleCustomerBtn && roleExpertBtn) {
      roleCustomerBtn.classList.toggle('active', !isExpert);
      roleCustomerBtn.setAttribute('aria-pressed', !isExpert ? 'true' : 'false');
      roleExpertBtn.classList.toggle('active', isExpert);
      roleExpertBtn.setAttribute('aria-pressed', isExpert ? 'true' : 'false');
    }

    if (expertFieldsWrap) {
      expertFieldsWrap.hidden = !isExpert;
    }
  }

  // 3. Xử lý chuyển đổi loại tài khoản (Khách hàng / Chuyên gia)
  const initialRole = new URLSearchParams(window.location.search).get('role');
  applyRole(initialRole === 'expert' ? 'expert' : 'customer');

  if (roleCustomerBtn && roleExpertBtn) {
    roleCustomerBtn.addEventListener('click', () => applyRole('customer'));
    roleExpertBtn.addEventListener('click', () => applyRole('expert'));
  }

  // 4. Xử lý submit form đăng ký bằng addEventListener (không dùng inline onsubmit)
  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      // Reset thông báo
      hideAlert(errorAlert);
      hideAlert(successAlert);

      const fullName = document.getElementById('regFullName')?.value?.trim();
      const email = document.getElementById('regEmail')?.value?.trim().toLowerCase();
      const phone = document.getElementById('regPhone')?.value?.trim();
      const password = document.getElementById('regPassword')?.value;
      const confirmPassword = document.getElementById('regConfirmPassword')?.value;
      const specialty = document.getElementById('regSpecialty')?.value?.trim();
      const expYearsRaw = document.getElementById('regExpYears')?.value?.trim();
      const qualifications = document.getElementById('regQualifications')?.value?.trim();

      // 5. Kiểm tra dữ liệu đầu vào tại Client đồng bộ với Server
      if (!fullName) {
        showError('Vui lòng nhập họ và tên của bạn');
        return;
      }
      if (!email || !EMAIL_REGEX.test(email)) {
        showError('Vui lòng nhập địa chỉ email hợp lệ');
        return;
      }

      const payload = {
        full_name: fullName,
        email,
        phone: phone || null,
        password,
        role: selectedRole
      };

      if (selectedRole === 'expert') {
        if (!specialty) {
          showError('Vui lòng nhập chuyên ngành / lĩnh vực chuyên sâu của bạn');
          return;
        }
        if (specialty.length > 255) {
          showError('Chuyên ngành không được vượt quá 255 ký tự');
          return;
        }
        if (expYearsRaw === undefined || expYearsRaw === '') {
          showError('Vui lòng nhập số năm kinh nghiệm của bạn');
          return;
        }
        const expNum = Number(expYearsRaw);
        if (!Number.isInteger(expNum) || expNum < 0 || expNum > 80) {
          showError('Số năm kinh nghiệm phải là số nguyên từ 0 đến 80');
          return;
        }
        if (!qualifications) {
          showError('Vui lòng nhập bằng cấp và chứng chỉ hành nghề');
          return;
        }
        if (qualifications.length > 2000) {
          showError('Bằng cấp & chứng chỉ không được vượt quá 2000 ký tự');
          return;
        }

        payload.specialty = specialty;
        payload.experience_years = expNum;
        payload.qualifications = qualifications;
      }

      if (!password || password.length < 6 || password.length > 72) {
        showError('Mật khẩu phải có độ dài từ 6 đến 72 ký tự');
        return;
      }
      if (password !== confirmPassword) {
        showError('Mật khẩu nhập lại không khớp');
        return;
      }

      // Vô hiệu hóa nút gửi trong lúc chờ API
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Đang xử lý đăng ký...';
      }

      try {
        await apiPost('/api/auth/register', payload);

        // 6. Xử lý sau khi đăng ký thành công
        if (selectedRole === 'customer') {
          // Khách hàng chuyển sang /login.html kèm thông báo
          window.location.replace('/login.html?registered=customer');
        } else {
          // Chuyên gia hiển thị thông báo phê duyệt
          showAlert(successAlert, 'Đăng ký thành công! Hồ sơ chuyên gia đang chờ quản trị viên duyệt, bạn vẫn có thể đăng nhập để hoàn thiện thêm thông tin.', 'success');
          registerForm.reset();
          applyRole('expert');
          // Chuyển sang login sau 2.5 giây
          setTimeout(() => {
            window.location.replace('/login.html?registered=expert');
          }, 2500);
        }
      } catch (err) {
        showError(err.message || 'Đăng ký không thành công. Vui lòng thử lại.');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Đăng ký tài khoản';
        }
      }
    });
  }

  function showError(msg) {
    showAlert(errorAlert, msg, 'error');
  }
}

main();
