/**
 * Logic trang Hồ sơ cá nhân (/customer/profile.html)
 * An toàn tuyệt đối, dùng textContent, in-page alerts và xử lý lỗi thân thiện
 */
import { initCommonPage } from '../pages-init.js';
import { getCurrentUser, fetchCurrentUser, updateHeaderAuthUI, assetUrl, attachImageFallback } from '../auth.js';
import { apiGet, apiPut, apiPatch } from '../api.js';
import { showToast } from '../toast.js';
import { showAlert, hideAlert } from '../alert-banner.js';

const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_AVATAR_SIZE = 2 * 1024 * 1024;

function renderAvatarPreview(avatarUrl, fullName) {
  const wrap = document.getElementById('avatarPreviewWrap');
  if (!wrap) return;
  wrap.innerHTML = '';

  if (avatarUrl) {
    const img = document.createElement('img');
    img.src = assetUrl(avatarUrl);
    img.alt = fullName || 'Ảnh đại diện';
    attachImageFallback(img, fullName);
    wrap.appendChild(img);
  } else {
    const initial = (fullName ? fullName.trim().charAt(0) : 'U').toUpperCase();
    wrap.textContent = initial;
  }
}

function setupAvatarUpload() {
  const input = document.getElementById('avatarFileInput');
  if (!input) return;

  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;

    const successAlert = document.getElementById('profileSuccessAlert');
    const errorAlert = document.getElementById('profileErrorAlert');
    const statusEl = document.getElementById('avatarUploadStatus');
    const btnEl = document.getElementById('avatarUploadBtn');

    hideAlert(successAlert);
    hideAlert(errorAlert);

    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      showAlert(errorAlert, 'Định dạng ảnh không hợp lệ. Vui lòng chọn tệp JPG, PNG hoặc WebP.', 'error');
      input.value = '';
      return;
    }
    if (file.size > MAX_AVATAR_SIZE) {
      showAlert(errorAlert, 'Dung lượng ảnh vượt quá 2MB. Vui lòng chọn ảnh nhẹ hơn.', 'error');
      input.value = '';
      return;
    }

    if (btnEl) btnEl.classList.add('is-uploading');
    if (statusEl) statusEl.textContent = 'Đang tải ảnh lên...';

    try {
      const res = await fetch('/api/profile/avatar', {
        method: 'POST',
        headers: { 'Content-Type': file.type },
        body: file
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Không thể tải ảnh đại diện lên');

      const fullName = document.getElementById('profileFullName')?.value?.trim() || '';
      renderAvatarPreview(data.avatar_url, fullName);
      if (statusEl) statusEl.textContent = 'Đã cập nhật ảnh đại diện.';
      showAlert(successAlert, data.message || 'Cập nhật ảnh đại diện thành công!', 'success');

      await fetchCurrentUser();
      updateHeaderAuthUI();
    } catch (err) {
      if (statusEl) statusEl.textContent = '';
      showAlert(errorAlert, err.message, 'error');
    } finally {
      if (btnEl) btnEl.classList.remove('is-uploading');
      input.value = '';
    }
  });
}

async function initProfilePage() {
  await initCommonPage();

  const user = getCurrentUser();
  if (!user) {
    const redirectUrl = window.location.pathname + window.location.search;
    window.location.href = `/login.html?redirect=${encodeURIComponent(redirectUrl)}`;
    return;
  }

  if (user.role !== 'customer') {
    const content = document.getElementById('profileContent');
    if (content) content.style.display = 'none';
    showAlert('roleAlertBox', `Tài khoản của bạn có vai trò "${user.role}". Khu vực này chỉ dành cho tài khoản Khách hàng.`, 'error', { dismissible: false });
    return;
  }

  setupBioCounter();
  setupAvatarUpload();
  setupProfileForm();
  setupPasswordForm();
  await loadProfileData();
}

async function loadProfileData() {
  try {
    const data = await apiGet('/api/profile');
    const user = data.user || {};
    const profile = data.profile || {};

    const fullNameInput = document.getElementById('profileFullName');
    const emailInput = document.getElementById('profileEmail');
    const phoneInput = document.getElementById('profilePhone');
    const dobInput = document.getElementById('profileDob');
    const genderSelect = document.getElementById('profileGender');
    const addressInput = document.getElementById('profileAddress');
    const bioInput = document.getElementById('profileBio');
    const countEl = document.getElementById('bioCharCount');

    if (fullNameInput) fullNameInput.value = user.full_name || '';
    if (emailInput) emailInput.value = user.email || '';
    if (phoneInput) phoneInput.value = user.phone || '';

    if (profile.date_of_birth) {
      const d = new Date(profile.date_of_birth);
      if (!isNaN(d.getTime())) {
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        if (dobInput) dobInput.value = `${yyyy}-${mm}-${dd}`;
      }
    }

    if (genderSelect && profile.gender) {
      genderSelect.value = profile.gender;
    }

    if (addressInput) addressInput.value = profile.address || '';
    if (bioInput) {
      bioInput.value = profile.bio || '';
      if (countEl) countEl.textContent = `${bioInput.value.length} / 2000`;
    }
    renderAvatarPreview(user.avatar_url, user.full_name);
  } catch (err) {
    showToast('Lỗi tải thông tin hồ sơ: ' + err.message, 'error');
  }
}

function setupBioCounter() {
  const bioInput = document.getElementById('profileBio');
  const countEl = document.getElementById('bioCharCount');
  if (bioInput && countEl) {
    bioInput.addEventListener('input', () => {
      countEl.textContent = `${bioInput.value.length} / 2000`;
    });
  }
}

function setupProfileForm() {
  const form = document.getElementById('profileForm');
  const submitBtn = document.getElementById('saveProfileBtn');
  const successAlert = document.getElementById('profileSuccessAlert');
  const errorAlert = document.getElementById('profileErrorAlert');

  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert(successAlert);
    hideAlert(errorAlert);

    const full_name = document.getElementById('profileFullName')?.value?.trim();
    const phone = document.getElementById('profilePhone')?.value?.trim() || null;
    const date_of_birth = document.getElementById('profileDob')?.value || null;
    const gender = document.getElementById('profileGender')?.value || null;
    const address = document.getElementById('profileAddress')?.value?.trim() || null;
    const bio = document.getElementById('profileBio')?.value?.trim() || null;

    if (!full_name) {
      showAlert(errorAlert, 'Họ và tên bắt buộc từ 1 đến 150 ký tự', 'error');
      return;
    }

    submitBtn.disabled = true;
    try {
      await apiPut('/api/profile', {
        full_name,
        phone,
        date_of_birth,
        gender,
        address,
        bio
      });

      showAlert(successAlert, 'Cập nhật thông tin hồ sơ thành công!', 'success');
      showToast('Cập nhật hồ sơ thành công', 'success');

      // Đồng bộ lại tên người dùng trên header
      await fetchCurrentUser();
      updateHeaderAuthUI();
    } catch (err) {
      showAlert(errorAlert, err.message || 'Đã xảy ra lỗi khi cập nhật hồ sơ', 'error');
      showToast(err.message, 'error');
    } finally {
      submitBtn.disabled = false;
    }
  });
}

function setupPasswordForm() {
  const form = document.getElementById('passwordForm');
  const submitBtn = document.getElementById('changePasswordBtn');
  const successAlert = document.getElementById('passwordSuccessAlert');
  const errorAlert = document.getElementById('passwordErrorAlert');

  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert(successAlert);
    hideAlert(errorAlert);

    const current_password = document.getElementById('currentPassword')?.value;
    const new_password = document.getElementById('newPassword')?.value;
    const confirm_password = document.getElementById('confirmPassword')?.value;

    if (!current_password || !new_password) {
      showAlert(errorAlert, 'Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới', 'error');
      return;
    }

    if (new_password.length < 6 || new_password.length > 72) {
      showAlert(errorAlert, 'Mật khẩu mới phải từ 6 đến 72 ký tự', 'error');
      return;
    }

    if (new_password !== confirm_password) {
      showAlert(errorAlert, 'Xác nhận mật khẩu mới không trùng khớp', 'error');
      return;
    }

    submitBtn.disabled = true;
    try {
      await apiPatch('/api/profile/password', { current_password, new_password });
      showAlert(successAlert, 'Đổi mật khẩu tài khoản thành công!', 'success');
      form.reset();
      showToast('Đổi mật khẩu thành công', 'success');
    } catch (err) {
      showAlert(errorAlert, err.message || 'Mật khẩu hiện tại không chính xác', 'error');
      showToast(err.message, 'error');
    } finally {
      submitBtn.disabled = false;
    }
  });
}

initProfilePage();
