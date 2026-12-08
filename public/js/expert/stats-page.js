/**
 * stats-page.js - Điều khiển giao diện Thống kê hiệu quả hoạt động của Chuyên gia
 */
import { initCommonPage } from '../pages-init.js';
import { showAlert as renderAlert, hideAlert as clearAlert } from '../alert-banner.js';
import { requireExpertRole } from './expert-guard.js';
import { formatTimeRange, getServiceTypeLabel } from '../format.js';

function renderSixMonthChart(monthData) {
  const wrap = document.getElementById('sixMonthChartWrap');
  if (!wrap) return;

  wrap.innerHTML = '';
  if (!monthData || monthData.length === 0) {
    const empty = document.createElement('div');
    empty.style.textAlign = 'center';
    empty.style.padding = '60px 20px';
    empty.style.color = 'var(--text-muted)';
    empty.textContent = 'Chưa có dữ liệu thống kê theo tháng.';
    wrap.appendChild(empty);
    return;
  }

  const maxVal = Math.max(...monthData.map(d => d.count), 5);
  const width = 500;
  const height = 200;
  const paddingBottom = 35;
  const chartHeight = height - paddingBottom - 20;
  const barWidth = 32;
  const step = (width - 40) / monthData.length;

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.style.width = '100%';
  svg.style.height = '100%';

  // Baseline
  const baseline = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  baseline.setAttribute('x1', '20');
  baseline.setAttribute('y1', String(height - paddingBottom));
  baseline.setAttribute('x2', String(width - 20));
  baseline.setAttribute('y2', String(height - paddingBottom));
  baseline.setAttribute('stroke', 'rgba(150, 150, 150, 0.3)');
  baseline.setAttribute('stroke-width', '1');
  svg.appendChild(baseline);

  monthData.forEach((d, idx) => {
    const x = 35 + idx * step;
    const barH = (d.count / maxVal) * chartHeight;
    const y = height - paddingBottom - barH;

    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', String(x));
    rect.setAttribute('y', String(y));
    rect.setAttribute('width', String(barWidth));
    rect.setAttribute('height', String(Math.max(barH, 3)));
    rect.setAttribute('rx', '4');
    rect.setAttribute('fill', 'var(--primary-600)');

    const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
    title.textContent = `Tháng ${d.month}: ${d.count} ca`;
    rect.appendChild(title);
    svg.appendChild(rect);

    // Month text
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', String(x + barWidth / 2));
    text.setAttribute('y', String(height - paddingBottom + 18));
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('font-size', '11');
    text.setAttribute('fill', 'var(--text-muted)');
    text.textContent = d.month.slice(5);
    svg.appendChild(text);

    // Count text
    if (d.count > 0) {
      const countText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      countText.setAttribute('x', String(x + barWidth / 2));
      countText.setAttribute('y', String(y - 5));
      countText.setAttribute('text-anchor', 'middle');
      countText.setAttribute('font-size', '12');
      countText.setAttribute('font-weight', 'bold');
      countText.setAttribute('fill', 'var(--primary-700)');
      countText.textContent = String(d.count);
      svg.appendChild(countText);
    }
  });

  wrap.appendChild(svg);
}

function renderUpcomingList(appointments) {
  const container = document.getElementById('upcomingList');
  if (!container) return;
  container.innerHTML = '';

  if (!appointments || appointments.length === 0) {
    const empty = document.createElement('div');
    empty.style.textAlign = 'center';
    empty.style.padding = '40px 10px';
    empty.style.color = 'var(--text-muted)';
    empty.textContent = 'Không có ca tham vấn nào trong 7 ngày tới.';
    container.appendChild(empty);
    return;
  }

  appointments.forEach(a => {
    const item = document.createElement('div');
    item.className = 'upcoming-item';

    const info = document.createElement('div');
    const nameEl = document.createElement('div');
    nameEl.className = 'upcoming-client-name';
    nameEl.textContent = a.customer_name || 'Khách hàng';
    info.appendChild(nameEl);

    const timeEl = document.createElement('div');
    timeEl.className = 'upcoming-time-text';
    timeEl.textContent = `${formatTimeRange(a.start_at, a.end_at)} • ${getServiceTypeLabel(a.service_type)}`;
    info.appendChild(timeEl);
    item.appendChild(info);

    const rightWrap = document.createElement('div');
    rightWrap.style.display = 'flex';
    rightWrap.style.alignItems = 'center';
    rightWrap.style.gap = '10px';
    rightWrap.style.flexShrink = '0';

    const badge = document.createElement('span');
    badge.className = `badge-status ${a.status}`;
    badge.textContent = a.status === 'confirmed' ? 'Đã xác nhận' : 'Chờ xác nhận';
    rightWrap.appendChild(badge);

    const manageLink = document.createElement('a');
    manageLink.href = '/expert/appointments.html';
    manageLink.className = 'btn btn-outline btn-xs';
    manageLink.textContent = 'Quản lý →';
    rightWrap.appendChild(manageLink);

    item.appendChild(rightWrap);

    container.appendChild(item);
  });
}

async function loadStatsData() {
  try {
    const res = await fetch('/api/expert/stats');
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Không thể tải thống kê');

    const statCompletedSessions = document.getElementById('statCompletedSessions');
    const statCompletionRate = document.getElementById('statCompletionRate');
    const statUniqueCustomers = document.getElementById('statUniqueCustomers');
    const statRatingAvg = document.getElementById('statRatingAvg');

    if (statCompletedSessions) statCompletedSessions.textContent = String(data.total_completed || 0);
    if (statCompletionRate) statCompletionRate.textContent = `${data.completion_rate || 0}%`;
    if (statUniqueCustomers) statUniqueCustomers.textContent = String(data.unique_customers || 0);
    if (statRatingAvg) statRatingAvg.textContent = `${data.rating_avg || 0} ★ (${data.rating_count || 0} đánh giá)`;

    renderSixMonthChart(data.completed_by_month || []);
    renderUpcomingList(data.upcoming_appointments || []);
  } catch (err) {
    renderAlert('statsAlertBox', err.message, 'error');
  }
}

await initCommonPage();
const user = await requireExpertRole('expertPageContainer');
if (user) {
  await loadStatsData();
}
