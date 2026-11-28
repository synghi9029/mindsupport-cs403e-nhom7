/**
 * format.js - Tiện ích định dạng tiền tệ và ngày giờ dùng chung cho giao diện
 */

export function formatCurrency(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND'
  }).format(num).replace('₫', 'đ');
}

export function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return String(dateStr);
  const time = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false });
  const date = d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
  return `${time} ${date}`;
}

export function formatTime(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function formatTimeRange(startStr, endStr) {
  const start = formatTime(startStr);
  const end = formatTime(endStr);
  const date = formatDate(startStr);
  return `${start} - ${end} (${date})`;
}

export function getServiceTypeLabel(type) {
  if (type === 'online') return 'Tham vấn Online qua Video Call';
  if (type === 'offline') return 'Tham vấn Trực tiếp tại SHARE';
  return type || 'Tham vấn tâm lý';
}

export function formatRating(rating) {
  const num = Number(rating) || 0;
  return num > 0 ? num.toFixed(1) : '0.0';
}

