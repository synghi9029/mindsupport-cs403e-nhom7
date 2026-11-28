/**
 * dashboard-page.js - Điều khiển giao diện Bảng điều khiển Quản trị viên
 */
import { initCommonPage } from '../pages-init.js';
import { requireAdminRole } from './admin-guard.js';
import { apiGet } from '../api.js';
import { formatCurrency } from '../format.js';
import { getAssetUrl, attachImageFallback } from '../asset-url.js';

function renderRevenueChart(monthlyData) {
  const container = document.getElementById('revenueChartContainer');
  if (!container) return;
  container.innerHTML = '';

  if (!monthlyData || monthlyData.length === 0) {
    const empty = document.createElement('p');
    empty.style.color = '#64748b';
    empty.textContent = 'Chưa có dữ liệu doanh thu.';
    container.appendChild(empty);
    return;
  }

  const maxVal = Math.max(...monthlyData.map(d => parseFloat(d.total_revenue) || 0), 1000000);
  const chartHeight = 180;
  const chartWidth = 580;
  const barWidth = 28;
  const gap = (chartWidth - (monthlyData.length * barWidth)) / (monthlyData.length + 1);

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${chartWidth} 230`);
  svg.setAttribute('class', 'admin-svg-chart');

  // Baseline
  const baseline = document.createElementNS(svgNS, 'line');
  baseline.setAttribute('x1', '0');
  baseline.setAttribute('y1', String(chartHeight));
  baseline.setAttribute('x2', String(chartWidth));
  baseline.setAttribute('y2', String(chartHeight));
  baseline.setAttribute('stroke', '#cbd5e1');
  baseline.setAttribute('stroke-width', '1');
  svg.appendChild(baseline);

  monthlyData.forEach((item, index) => {
    const rev = parseFloat(item.total_revenue) || 0;
    const height = Math.round((rev / maxVal) * (chartHeight - 30));
    const x = gap + index * (barWidth + gap);
    const y = chartHeight - height;

    // Bar rect
    const rect = document.createElementNS(svgNS, 'rect');
    rect.setAttribute('x', String(x));
    rect.setAttribute('y', String(y));
    rect.setAttribute('width', String(barWidth));
    rect.setAttribute('height', String(Math.max(height, 2)));
    rect.setAttribute('fill', rev > 0 ? '#0284c7' : '#e2e8f0');
    rect.setAttribute('rx', '4');

    const title = document.createElementNS(svgNS, 'title');
    title.textContent = `${item.month}: ${formatCurrency(rev)}`;
    rect.appendChild(title);
    svg.appendChild(rect);

    // Month label
    const text = document.createElementNS(svgNS, 'text');
    text.setAttribute('x', String(x + barWidth / 2));
    text.setAttribute('y', String(chartHeight + 20));
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('font-size', '11');
    text.setAttribute('fill', '#64748b');
    text.textContent = item.month.substring(5); // e.g. "07"
    svg.appendChild(text);

    // Value label on top of bar if > 0
    if (rev > 0) {
      const valText = document.createElementNS(svgNS, 'text');
      valText.setAttribute('x', String(x + barWidth / 2));
      valText.setAttribute('y', String(Math.max(y - 5, 12)));
      valText.setAttribute('text-anchor', 'middle');
      valText.setAttribute('font-size', '9');
      valText.setAttribute('font-weight', 'bold');
      valText.setAttribute('fill', '#0284c7');
      valText.textContent = `${Math.round(rev / 1000000 * 10) / 10}tr`;
      svg.appendChild(valText);
    }
  });

  container.appendChild(svg);
}

function renderTopExperts(experts) {
  const list = document.getElementById('topExpertsList');
  if (!list) return;
  list.innerHTML = '';

  if (!experts || experts.length === 0) {
    const li = document.createElement('li');
    li.style.color = '#64748b';
    li.textContent = 'Chưa có số liệu chuyên gia.';
    list.appendChild(li);
    return;
  }

  experts.forEach(exp => {
    const li = document.createElement('li');
    li.className = 'admin-top-expert-item';

    const info = document.createElement('div');
    info.className = 'admin-top-expert-info';

    const avatar = document.createElement('img');
    avatar.className = 'admin-top-expert-avatar';
    avatar.src = exp.avatar_url ? getAssetUrl(exp.avatar_url) : getAssetUrl('images/avatar-default.png');
    avatar.alt = exp.full_name || 'Chuyên gia';
    attachImageFallback(avatar, exp.full_name, 'admin-top-expert-avatar');
    info.appendChild(avatar);

    const names = document.createElement('div');
    const nameEl = document.createElement('h4');
    nameEl.className = 'admin-top-expert-name';
    nameEl.textContent = exp.full_name;
    names.appendChild(nameEl);

    const specEl = document.createElement('p');
    specEl.className = 'admin-top-expert-specialty';
    specEl.textContent = exp.specialty || 'Tâm lý học';
    names.appendChild(specEl);

    info.appendChild(names);
    li.appendChild(info);

    const stat = document.createElement('div');
    stat.className = 'admin-top-expert-stat';

    const earnEl = document.createElement('div');
    earnEl.className = 'admin-top-expert-earning';
    earnEl.textContent = formatCurrency(exp.total_earnings || 0);
    stat.appendChild(earnEl);

    const sessEl = document.createElement('div');
    sessEl.className = 'admin-top-expert-sessions';
    sessEl.textContent = `${exp.completed_appointments || 0} ca hoàn thành`;
    stat.appendChild(sessEl);

    li.appendChild(stat);
    list.appendChild(li);
  });
}

async function loadDashboardStats() {
  try {
    const stats = await apiGet('/api/admin/stats');

    // 1. Pending badges
    const pendingExperts = stats.experts_by_approval?.find(e => e.approval_status === 'pending')?.count || 0;
    const pendingPosts = stats.posts_by_status?.find(p => p.status === 'pending')?.count || 0;
    const pendingMsgs = stats.messages_by_status?.find(m => m.status === 'pending')?.count || 0;

    document.getElementById('pendingExpertsBadge').textContent = String(pendingExperts);
    document.getElementById('pendingPostsBadge').textContent = String(pendingPosts);
    document.getElementById('pendingMessagesBadge').textContent = String(pendingMsgs);

    // 2. KPI Cards
    const totalUsers = (stats.users_by_role_status || []).reduce((acc, cur) => acc + parseInt(cur.count, 10), 0);
    document.getElementById('kpiTotalUsers').textContent = String(totalUsers);

    const totalRev = (stats.monthly_revenue || []).reduce((acc, cur) => acc + parseFloat(cur.total_revenue || 0), 0);
    const totalFee = (stats.monthly_revenue || []).reduce((acc, cur) => acc + parseFloat(cur.total_fee || 0), 0);
    document.getElementById('kpiTotalRevenue').textContent = formatCurrency(totalRev);
    document.getElementById('kpiFeeDetail').textContent = `Phí nền tảng thu được: ${formatCurrency(totalFee)}`;

    const completed = stats.appointments_by_status?.find(a => a.status === 'completed')?.count || 0;
    document.getElementById('kpiCompletedAppointments').textContent = String(completed);

    const approvedExperts = stats.experts_by_approval?.find(e => e.approval_status === 'approved')?.count || 0;
    document.getElementById('kpiApprovedExperts').textContent = String(approvedExperts);

    // 3. 12-Month Chart & Top Experts
    renderRevenueChart(stats.monthly_revenue || []);
    renderTopExperts(stats.top_experts || []);
  } catch (err) {
    console.error('Lỗi nạp số liệu dashboard:', err);
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  await initCommonPage();
  const user = await requireAdminRole();
  if (user) {
    await loadDashboardStats();
  }
});
