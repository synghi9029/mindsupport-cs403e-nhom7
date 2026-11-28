/**
 * income-page.js - Báo cáo thu nhập và đối soát của Chuyên gia
 */
import { initCommonPage } from '../pages-init.js';
import { showAlert as renderAlert, hideAlert as clearAlert } from '../alert-banner.js';
import { requireExpertRole } from './expert-guard.js';
import { formatCurrency, formatDateTime, getServiceTypeLabel } from '../format.js';

function renderSvgBarChart(monthlyData) {
  const wrap = document.getElementById('svgChartWrap');
  if (!wrap) return;

  wrap.innerHTML = '';
  if (!monthlyData || monthlyData.length === 0) {
    const empty = document.createElement('div');
    empty.style.textAlign = 'center';
    empty.style.padding = '80px 20px';
    empty.style.color = 'var(--text-muted)';
    empty.textContent = 'Chưa có dữ liệu thu nhập trong khoảng thời gian này.';
    wrap.appendChild(empty);
    return;
  }

  const maxVal = Math.max(...monthlyData.map(d => d.total_earning), 1000000);
  const width = 800;
  const height = 240;
  const paddingBottom = 40;
  const paddingTop = 25;
  const chartHeight = height - paddingBottom - paddingTop;
  const barWidth = Math.min(36, (width - 60) / monthlyData.length - 12);
  const step = (width - 60) / monthlyData.length;

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('preserveAspectRatio', 'none');

  // Baseline
  const baseline = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  baseline.setAttribute('x1', '30');
  baseline.setAttribute('y1', String(height - paddingBottom));
  baseline.setAttribute('x2', String(width - 30));
  baseline.setAttribute('y2', String(height - paddingBottom));
  baseline.setAttribute('stroke', 'rgba(150, 150, 150, 0.3)');
  baseline.setAttribute('stroke-width', '1');
  svg.appendChild(baseline);

  monthlyData.forEach((d, idx) => {
    const x = 45 + idx * step;
    const barH = (d.total_earning / maxVal) * chartHeight;
    const y = height - paddingBottom - barH;

    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', String(x));
    rect.setAttribute('y', String(y));
    rect.setAttribute('width', String(barWidth));
    rect.setAttribute('height', String(Math.max(barH, 3)));
    rect.setAttribute('rx', '4');
    rect.setAttribute('class', 'chart-bar-rect');

    const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
    title.textContent = `Tháng ${d.month}: ${formatCurrency(d.total_earning)} (${d.total_sessions} buổi)`;
    rect.appendChild(title);
    svg.appendChild(rect);

    // Month Label
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', String(x + barWidth / 2));
    text.setAttribute('y', String(height - paddingBottom + 18));
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('class', 'chart-axis-text');
    text.textContent = d.month.slice(5); // Lấy MM (tháng)
    svg.appendChild(text);

    // Value Label on top if > 0
    if (d.total_earning > 0) {
      const valText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      valText.setAttribute('x', String(x + barWidth / 2));
      valText.setAttribute('y', String(y - 6));
      valText.setAttribute('text-anchor', 'middle');
      valText.setAttribute('class', 'chart-axis-text');
      valText.style.fontWeight = 'bold';
      valText.style.fill = 'var(--primary-700)';
      valText.textContent = `${Math.round(d.total_earning / 1000)}k`;
      svg.appendChild(valText);
    }
  });

  wrap.appendChild(svg);
}

function renderTransactions(transactions) {
  const tbody = document.getElementById('transactionsTbody');
  if (!tbody) return;
  tbody.innerHTML = '';

  if (!transactions || transactions.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 6;
    td.style.textAlign = 'center';
    td.style.padding = '24px';
    td.style.color = 'var(--text-muted)';
    td.textContent = 'Chưa có giao dịch thanh toán nào được ghi nhận.';
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  transactions.forEach(t => {
    const tr = document.createElement('tr');

    const tdTime = document.createElement('td');
    tdTime.textContent = formatDateTime(t.paid_at);
    tr.appendChild(tdTime);

    const tdClient = document.createElement('td');
    tdClient.style.fontWeight = '600';
    tdClient.textContent = t.customer_name || 'Khách hàng';
    tr.appendChild(tdClient);

    const tdService = document.createElement('td');
    tdService.textContent = getServiceTypeLabel(t.service_type);
    tr.appendChild(tdService);

    const tdAmount = document.createElement('td');
    tdAmount.textContent = formatCurrency(t.amount);
    tr.appendChild(tdAmount);

    const tdFee = document.createElement('td');
    tdFee.style.color = 'var(--text-muted)';
    tdFee.textContent = `-${formatCurrency(t.platform_fee)}`;
    tr.appendChild(tdFee);

    const tdEarning = document.createElement('td');
    tdEarning.style.fontWeight = '700';
    tdEarning.style.color = '#059669';
    tdEarning.textContent = `+${formatCurrency(t.expert_earning)}`;
    tr.appendChild(tdEarning);

    tbody.appendChild(tr);
  });
}

async function loadIncomeData() {
  try {
    const res = await fetch('/api/expert/income');
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Không thể tải báo cáo thu nhập');

    const summary = data.summary || {};
    const statNetEarning = document.getElementById('statNetEarning');
    const statPendingSettlement = document.getElementById('statPendingSettlement');
    const statTotalSessions = document.getElementById('statTotalSessions');

    if (statNetEarning) statNetEarning.textContent = formatCurrency(summary.total_earning);
    if (statPendingSettlement) statPendingSettlement.textContent = formatCurrency(summary.pending_settlement);
    if (statTotalSessions) statTotalSessions.textContent = String(summary.total_sessions || 0);

    renderSvgBarChart(data.monthly_data || []);
    renderTransactions(data.recent_transactions || []);
  } catch (err) {
    renderAlert('incomeAlertBox', err.message, 'error');
  }
}

await initCommonPage();
const user = await requireExpertRole('expertPageContainer');
if (user) {
  await loadIncomeData();
}
