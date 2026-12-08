/**
 * settings-page.js - Điều khiển giao diện Cài đặt hệ thống cho Quản trị viên
 */
import { initCommonPage } from '../pages-init.js';
import { showAlert as renderAlert, hideAlert as clearAlert } from '../alert-banner.js';
import { requireAdminRole } from './admin-guard.js';
import { apiGet, apiPatch } from '../api.js';

function showAlert(message, type = 'alert-success') {
  renderAlert('statusAlertBox', message, type);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function hideAlert() {
  clearAlert('statusAlertBox');
}

async function loadSettings() {
  hideAlert();
  try {
    const settings = await apiGet('/api/admin/settings');
    const map = {};
    settings.forEach(s => {
      map[s.setting_key] = s.setting_value;
    });

    if (map.platform_fee_percent !== undefined) {
      document.getElementById('platformFeeInput').value = map.platform_fee_percent;
    }
    if (map.contact_email !== undefined) {
      document.getElementById('contactEmailInput').value = map.contact_email;
    }
    if (map.site_name !== undefined) {
      document.getElementById('siteNameInput').value = map.site_name;
    }
    if (map.site_description !== undefined) {
      document.getElementById('siteDescInput').value = map.site_description;
    }
  } catch (err) {
    showAlert(err.message || 'Lỗi tải cấu hình hệ thống', 'alert-error');
  }
}

async function handleSaveSettings(e) {
  e.preventDefault();
  hideAlert();

  const fee = document.getElementById('platformFeeInput')?.value.trim();
  const email = document.getElementById('contactEmailInput')?.value.trim();
  const name = document.getElementById('siteNameInput')?.value.trim();
  const desc = document.getElementById('siteDescInput')?.value.trim();

  // Validate fee
  const numFee = Number(fee);
  if (isNaN(numFee) || numFee < 0 || numFee > 50) {
    showAlert('Phần trăm phí nền tảng phải là số từ 0 đến 50', 'alert-error');
    return;
  }

  // Validate email
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    showAlert('Email liên hệ không hợp lệ', 'alert-error');
    return;
  }

  if (!name) {
    showAlert('Tên trang web không được để trống', 'alert-error');
    return;
  }

  const saveBtn = document.getElementById('saveSettingsBtn');
  saveBtn.disabled = true;

  try {
    await apiPatch('/api/admin/settings/platform_fee_percent', { setting_value: String(numFee) });
    await apiPatch('/api/admin/settings/contact_email', { setting_value: email });
    await apiPatch('/api/admin/settings/site_name', { setting_value: name });
    await apiPatch('/api/admin/settings/site_description', { setting_value: desc });

    sessionStorage.removeItem('share_public_settings');
    showAlert('Đã lưu toàn bộ cấu hình hệ thống thành công! (Mức phí mới chỉ áp dụng cho các giao dịch mới)');
  } catch (err) {
    showAlert(err.message || 'Lỗi lưu cấu hình', 'alert-error');
  } finally {
    saveBtn.disabled = false;
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  await initCommonPage();
  const user = await requireAdminRole();
  if (user) {
    document.getElementById('settingsForm')?.addEventListener('submit', handleSaveSettings);
    await loadSettings();
  }
});
