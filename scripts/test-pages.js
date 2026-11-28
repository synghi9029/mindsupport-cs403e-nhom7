/**
 * Script kiểm thử tự động Module 3B & 7: Trang HTML, Admin Pages và Tài nguyên tĩnh
 * Chạy bằng lệnh: npm run test:pages
 * In PASS/FAIL từng ca kiểm thử, không để lại dữ liệu trong CSDL.
 */
require('dotenv').config();
const db = require('../src/config/db');
const { takeSnapshot, compareSnapshots, cleanupActivityLogs } = require('./lib/db-snapshot');

const BASE_URL = `http://localhost:${process.env.PORT || 3000}`;
let passedCount = 0;
let failedCount = 0;

function report(caseName, isPass, details = '') {
  if (isPass) {
    passedCount++;
    console.log(`  ✔ [PASS] ${caseName}${details ? ' - ' + details : ''}`);
  } else {
    failedCount++;
    console.error(`  ✖ [FAIL] ${caseName} => ${details}`);
  }
}

const PAGES_TO_TEST = [
  // Public
  { path: '/index.html', name: 'Trang chủ', mustContain: ['href="/dao-tao-tam-ly.html"', 'href="/ky-nang-song.html"', 'href="/lop-tien-hon-nhan.html"'] },
  { path: '/login.html', name: 'Đăng nhập' },
  { path: '/register.html', name: 'Đăng ký' },
  { path: '/booking.html', name: 'Đặt lịch' },
  { path: '/contact.html', name: 'Liên hệ' },
  { path: '/experts.html', name: 'Danh sách chuyên gia' },
  { path: '/expert-detail.html', name: 'Chi tiết chuyên gia' },
  { path: '/posts.html', name: 'Danh sách bài viết' },
  { path: '/post-detail.html', name: 'Chi tiết bài viết' },
  { path: '/dao-tao-tam-ly.html', name: 'Dịch vụ - Đào tạo tâm lý', mustContain: ['href="/contact.html"'] },
  { path: '/ky-nang-song.html', name: 'Dịch vụ - Kỹ năng sống', mustContain: ['href="/contact.html"'] },
  { path: '/lop-tien-hon-nhan.html', name: 'Dịch vụ - Lớp tiền hôn nhân', mustContain: ['href="/contact.html"'] },
  // Customer
  { path: '/customer/appointments.html', name: 'Khách hàng - Lịch hẹn' },
  { path: '/customer/payment.html', name: 'Khách hàng - Thanh toán' },
  { path: '/customer/reviews.html', name: 'Khách hàng - Đánh giá' },
  { path: '/customer/profile.html', name: 'Khách hàng - Hồ sơ' },
  { path: '/customer/posts.html', name: 'Khách hàng - Bài viết của tôi' },
  // Expert
  { path: '/expert/appointments.html', name: 'Chuyên gia - Lịch hẹn' },
  { path: '/expert/availability.html', name: 'Chuyên gia - Lịch rảnh' },
  { path: '/expert/income.html', name: 'Chuyên gia - Thu nhập' },
  { path: '/expert/stats.html', name: 'Chuyên gia - Thống kê' },
  { path: '/expert/profile.html', name: 'Chuyên gia - Hồ sơ' },
  { path: '/expert/posts.html', name: 'Chuyên gia - Bài viết chuyên đề' },
  // Admin (7 trang theo yêu cầu A6)
  { path: '/admin/dashboard.html', name: 'Quản trị - Tổng quan' },
  { path: '/admin/users.html', name: 'Quản trị - Người dùng' },
  { path: '/admin/experts.html', name: 'Quản trị - Duyệt chuyên gia' },
  { path: '/admin/posts.html', name: 'Quản trị - Duyệt bài đăng' },
  { path: '/admin/messages.html', name: 'Quản trị - Tin liên hệ' },
  { path: '/admin/settings.html', name: 'Quản trị - Cài đặt hệ thống' },
  { path: '/admin/logs.html', name: 'Quản trị - Nhật ký hoạt động' }
];

async function runTests() {
  console.log('================================================================');
  console.log('BẮT ĐẦU KIỂM THỬ TRANG HTML, ADMIN PAGES & TÀI NGUYÊN TĨNH');
  console.log(`Target: ${BASE_URL}`);
  console.log('================================================================\n');

  const beforeSnapshot = await takeSnapshot(db);

  try {
    // -------------------------------------------------------------------------
    // 1. KIỂM THỬ TRUY CẬP TRANG VÀ INLINE HANDLERS
    // -------------------------------------------------------------------------
    console.log('[1] KIỂM THỬ TRUY CẬP HTTP 200 VÀ KHÔNG CHỨA INLINE HANDLERS');

    const inlinePattern = /\b(onclick|onsubmit|onload|onchange|oninput)\s*=/i;
    const internalPaths = new Set();
    const assetRegex = /(?:href|src)=["'](\/(?:css|js|images)\/[^"']+)["']/g;
    const compRegex = /data-component=["']([a-zA-Z0-9_-]+)["']/g;

    for (const page of PAGES_TO_TEST) {
      const res = await fetch(`${BASE_URL}${page.path}`);
      const html = await res.text();
      const hasInline = inlinePattern.test(html);
      const missing = (page.mustContain || []).filter(s => !html.includes(s));

      report(
        `1. ${page.path} (${page.name}) trả HTTP 200, KHÔNG chứa inline handler${page.mustContain ? ' và có đủ liên kết bắt buộc' : ''}`,
        res.status === 200 && !hasInline && missing.length === 0,
        `Status: ${res.status}, Inline handler: ${hasInline}${page.mustContain ? ', Thiếu liên kết: ' + (missing.join(' | ') || 'không') : ''}`
      );

      // Thu thập assets
      let match;
      while ((match = assetRegex.exec(html)) !== null) {
        internalPaths.add(match[1]);
      }
      while ((match = compRegex.exec(html)) !== null) {
        internalPaths.add(`/components/${match[1]}.html`);
      }
    }

    // -------------------------------------------------------------------------
    // 2. KIỂM TRA ĐƯỜNG DẪN TÀI NGUYÊN TĨNH VÀ COMPONENTS
    // -------------------------------------------------------------------------
    console.log('\n[2] KIỂM TRA ĐƯỜNG DẪN TÀI NGUYÊN TĨNH BẮT ĐẦU BẰNG "/" VÀ HTTP 200');

    let allAssetsPassed = true;
    const failedAssets = [];

    for (const assetPath of internalPaths) {
      if (!assetPath.startsWith('/')) {
        allAssetsPassed = false;
        failedAssets.push(`${assetPath} (Không bắt đầu bằng /)`);
        continue;
      }
      const assetRes = await fetch(`${BASE_URL}${assetPath}`);
      if (assetRes.status !== 200) {
        allAssetsPassed = false;
        failedAssets.push(`${assetPath} (${assetRes.status})`);
      }
    }

    report(
      `2.1 Tất cả ${internalPaths.size} tài nguyên tĩnh và components đều bắt đầu bằng '/' và trả HTTP 200`,
      allAssetsPassed,
      allAssetsPassed ? `Đã xác minh ${internalPaths.size} URLs thành công` : `Lỗi: ${failedAssets.join(', ')}`
    );

    const resHeaderAuth = await fetch(`${BASE_URL}/css/header-auth.css`);
    report(
      '2.2 Tệp stylesheet dùng chung /css/header-auth.css tải thành công HTTP 200',
      resHeaderAuth.status === 200,
      `Status: ${resHeaderAuth.status}`
    );

    // -------------------------------------------------------------------------
    // 3. KIỂM THỬ XÁC THỰC ADMIN VÀ GỌI /api/auth/me
    // -------------------------------------------------------------------------
    console.log('\n[3] KIỂM THỬ XÁC THỰC TÀI KHOẢN QUẢN TRỊ (/api/auth/me)');

    const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@sharevn.org', password: 'Share@2026' })
    });

    const setCookie = loginRes.headers.get('set-cookie') || '';
    const tokenMatch = setCookie.match(/token=([^;]+)/);
    const token = tokenMatch ? tokenMatch[1] : '';

    const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { Cookie: `token=${token}` }
    });
    const meData = await meRes.json();

    report(
      '3.1 Đăng nhập tài khoản admin thành công và GET /api/auth/me trả đúng vai trò admin',
      meRes.status === 200 && meData.user && meData.user.role === 'admin',
      `Status: ${meRes.status}, Vai trò: "${meData.user?.role}"`
    );

    // Đăng xuất dọn dẹp
    await fetch(`${BASE_URL}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: `token=${token}` }
    });

  } finally {
    await cleanupActivityLogs(db, beforeSnapshot.maxLogId);

    console.log('\n--- ĐỐI CHIẾU DẤU VÂN TAY & DỮ LIỆU CƠ SỞ DỮ LIỆU ---');
    const afterSnapshot = await takeSnapshot(db);
    const comparison = compareSnapshots(beforeSnapshot, afterSnapshot);

    if (comparison.isMatch) {
      console.log('✔ CSDL toàn vẹn: 11 bảng và dấu vân tay trạng thái hoàn toàn khớp trước và sau khi chạy test!');
    } else {
      console.error('✖ CẢNH BÁO: Dữ liệu CSDL có sự sai lệch sau khi chạy test:');
      comparison.diffs.forEach(d => console.error(`  - ${d}`));
      failedCount++;
    }
  }

  console.log('\n================================================================');
  console.log(`KẾT QUẢ KIỂM THỬ: ${passedCount} PASS, ${failedCount} FAIL`);
  console.log('================================================================');

  if (failedCount > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests();
