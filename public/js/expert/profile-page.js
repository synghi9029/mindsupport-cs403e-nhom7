/**
 * profile-page.js - Điều khiển giao diện Hồ sơ Chuyên gia
 */
import { initCommonPage } from '../pages-init.js';
import { showAlert as renderAlert, hideAlert as clearAlert } from '../alert-banner.js';
import { assetUrl, attachImageFallback, fetchCurrentUser, updateHeaderAuthUI } from '../auth.js';
import { requireExpertRole } from './expert-guard.js';

const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_AVATAR_SIZE = 2 * 1024 * 1024;

function renderAvatarPreview(avatarUrl, fullName) {
  const wrap = document.getElementById('avatarPreviewWrap');
  if (!wrap) return;
  wrap.innerHTML = '';

  if (avatarUrl) {
    const img = document.createElement('img');
    img.src = assetUrl(avatarUrl);
    img.alt = fullName || 'Ảnh đại diện chuyên gia';
    attachImageFallback(img, fullName);
    wrap.appendChild(img);
  } else {
    const initial = (fullName ? fullName.trim().charAt(0) : 'C').toUpperCase();
    wrap.textContent = initial;
  }
}

async function handleAvatarFileChange(e) {
  const input = e.target;
  const file = input?.files?.[0];
  if (!file) return;

  hideAlert('profileAlertBox');
  const statusEl = document.getElementById('avatarUploadStatus');
  const btnEl = document.getElementById('avatarUploadBtn');

  if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
    showAlert('profileAlertBox', 'Định dạng ảnh không hợp lệ. Vui lòng chọn tệp JPG, PNG hoặc WebP.', 'error');
    input.value = '';
    return;
  }
  if (file.size > MAX_AVATAR_SIZE) {
    showAlert('profileAlertBox', 'Dung lượng ảnh vượt quá 2MB. Vui lòng chọn ảnh nhẹ hơn.', 'error');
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

    const fullName = document.getElementById('profFullName')?.value?.trim() || '';
    renderAvatarPreview(data.avatar_url, fullName);
    if (statusEl) statusEl.textContent = 'Đã cập nhật ảnh đại diện.';
    showAlert('profileAlertBox', data.message || 'Cập nhật ảnh đại diện thành công!', 'success');

    await fetchCurrentUser();
    updateHeaderAuthUI();
  } catch (err) {
    if (statusEl) statusEl.textContent = '';
    showAlert('profileAlertBox', err.message, 'error');
  } finally {
    if (btnEl) btnEl.classList.remove('is-uploading');
    input.value = '';
  }
}

function showAlert(elementId, message, type = 'error') {
  renderAlert(elementId, message, type);
}

function hideAlert(elementId) {
  clearAlert(elementId);
}

async function loadProfile() {
  try {
    const res = await fetch('/api/profile');
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Không thể tải hồ sơ');

    const user = data.user || {};
    const profile = data.profile || {};

    const banner = document.getElementById('approvalStatusBanner');
    if (banner) {
      banner.innerHTML = '';
      banner.removeAttribute('style');
      const approval = profile.approval_status || user.approval_status;
      if (approval === 'pending') {
        banner.className = 'expert-pending-banner';
        banner.style.display = 'flex';
        const icon = document.createElement('i');
        icon.className = 'fa-solid fa-clock-rotate-left';
        icon.style.fontSize = '1.2rem';
        banner.appendChild(icon);
        const text = document.createElement('div');
        text.textContent = 'Hồ sơ đang chờ quản trị viên duyệt, chưa hiển thị công khai trên danh sách chuyên gia.';
        banner.appendChild(text);
      } else if (approval === 'approved') {
        banner.className = 'expert-approved-banner';
        banner.style.display = 'flex';
        const icon = document.createElement('i');
        icon.className = 'fa-solid fa-circle-check';
        icon.style.fontSize = '1.2rem';
        banner.appendChild(icon);
        const text = document.createElement('div');
        text.textContent = 'Hồ sơ chuyên gia đã được phê duyệt và hiển thị công khai trên hệ thống.';
        banner.appendChild(text);
      } else if (approval === 'rejected') {
        banner.className = 'expert-pending-banner';
        banner.style.background = '#fef2f2';
        banner.style.color = '#991b1b';
        banner.style.border = '1px solid #fecaca';
        banner.style.display = 'flex';
        const icon = document.createElement('i');
        icon.className = 'fa-solid fa-circle-xmark';
        icon.style.fontSize = '1.2rem';
        banner.appendChild(icon);
        const text = document.createElement('div');
        const reason = profile.rejection_reason ? `: ${profile.rejection_reason}` : '';
        text.textContent = `Hồ sơ chuyên gia đã bị từ chối phê duyệt${reason}. Hãy cập nhật thông tin bên dưới và bấm Lưu để tự động gửi xét duyệt lại.`;
        banner.appendChild(text);
      }
    }

    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val !== undefined && val !== null ? val : '';
    };

    setVal('profFullName', user.full_name);
    setVal('profEmail', user.email);
    setVal('profPhone', user.phone);
    setVal('profExpYears', profile.experience_years);
    setVal('profSpecialty', profile.specialty);
    setVal('profPrice', profile.price_per_session);
    setVal('profQualifications', profile.qualifications);
    setVal('profBio', profile.bio);
    renderAvatarPreview(user.avatar_url, user.full_name);
  } catch (err) {
    showAlert('profileAlertBox', err.message, 'error');
  }
}

async function handleProfileSubmit(e) {
  e.preventDefault();
  hideAlert('profileAlertBox');

  const fullName = document.getElementById('profFullName')?.value?.trim();
  const phone = document.getElementById('profPhone')?.value?.trim();
  const expYears = document.getElementById('profExpYears')?.value;
  const specialty = document.getElementById('profSpecialty')?.value?.trim();
  const price = document.getElementById('profPrice')?.value;
  const qualifications = document.getElementById('profQualifications')?.value?.trim();
  const bio = document.getElementById('profBio')?.value?.trim();

  const payload = {
    full_name: fullName,
    phone: phone || null,
    specialty: specialty || null,
    experience_years: expYears ? parseInt(expYears, 10) : null,
    price_per_session: price ? parseFloat(price) : null,
    qualifications: qualifications || null,
    bio: bio || null
  };

  try {
    const res = await fetch('/api/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Không thể lưu hồ sơ');

    showAlert('profileAlertBox', data.message || 'Cập nhật hồ sơ thành công!', 'success');
    await loadProfile();
  } catch (err) {
    showAlert('profileAlertBox', err.message, 'error');
  }
}

async function handlePasswordSubmit(e) {
  e.preventDefault();
  hideAlert('passwordAlertBox');

  const currentPassword = document.getElementById('currentPassword')?.value;
  const newPassword = document.getElementById('newPassword')?.value;
  const confirmPassword = document.getElementById('confirmPassword')?.value;

  if (newPassword !== confirmPassword) {
    showAlert('passwordAlertBox', 'Mật khẩu mới và xác nhận mật khẩu không khớp!', 'error');
    return;
  }

  try {
    const res = await fetch('/api/profile/password', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Đổi mật khẩu thất bại');

    showAlert('passwordAlertBox', data.message || 'Đổi mật khẩu thành công!', 'success');
    document.getElementById('changePasswordForm')?.reset();
  } catch (err) {
    showAlert('passwordAlertBox', err.message, 'error');
  }
}

await initCommonPage();
const user = await requireExpertRole('expertPageContainer');
if (user) {
  document.getElementById('avatarFileInput')?.addEventListener('change', handleAvatarFileChange);
  document.getElementById('expertProfileForm')?.addEventListener('submit', handleProfileSubmit);
  document.getElementById('changePasswordForm')?.addEventListener('submit', handlePasswordSubmit);
  await loadProfile();
}
