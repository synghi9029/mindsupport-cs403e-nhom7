/**
 * Kịch bản kiểm thử tự động Module 4B: Liên hệ công khai (Contact)
 * Chạy bằng lệnh: npm run test:contact
 */
require('dotenv').config();
const db = require('../src/config/db');
const contactService = require('../src/services/contact.service');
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

async function getContactCount() {
  const [rows] = await db.query('SELECT COUNT(*) AS total FROM contact_messages');
  return Number(rows[0].total);
}

async function runTests() {
  console.log('================================================================');
  console.log('BẮT ĐẦU KIỂM THỬ TỰ ĐỘNG MODULE 4B: PUBLIC CONTACT & RATE LIMIT');
  console.log(`Target: ${BASE_URL}`);
  console.log('================================================================\n');

  let tempServer = null;
  try {
    await fetch(`${BASE_URL}/api/experts`);
  } catch (err) {
    process.env.NODE_ENV = 'test';
    const app = require('../src/server');
    tempServer = await new Promise(resolve => {
      const s = app.listen(process.env.PORT || 3000, () => resolve(s));
    });
  }

  const beforeSnapshot = await takeSnapshot(db);
  const testContactIds = [];
  const runId = Math.floor(Math.random() * 200) + 1;
  const testIp1 = `192.168.100.${runId}`;
  const testIp2 = `192.168.200.${runId}`;

  try {
    // -------------------------------------------------------------------------
    // [1] KIỂM THỬ VALIDATION DỮ LIỆU
    // -------------------------------------------------------------------------
    console.log('[1] KIỂM THỬ VALIDATION DỮ LIỆU LIÊN HỆ');

    // 1.1 Thiếu trường họ tên bị 400
    const resNoName = await fetch(`${BASE_URL}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-ip': testIp1 },
      body: JSON.stringify({ email: 'test@gmail.com', message: 'Nội dung tin nhắn hợp lệ dài hơn 10 ký tự' })
    });
    report('1.1 Thiếu trường họ tên bị từ chối HTTP 400 Bad Request', resNoName.status === 400, `Status: ${resNoName.status}`);

    // 1.2 Email sai định dạng bị 400
    const resBadEmail = await fetch(`${BASE_URL}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-ip': testIp1 },
      body: JSON.stringify({ full_name: 'Nguyễn Văn Test', email: 'invalid_email_format', message: 'Nội dung tin nhắn hợp lệ dài hơn 10 ký tự' })
    });
    report('1.2 Email sai định dạng bị từ chối HTTP 400 Bad Request', resBadEmail.status === 400, `Status: ${resBadEmail.status}`);

    // 1.3 Message quá ngắn (< 10 ký tự) bị 400
    const resShortMsg = await fetch(`${BASE_URL}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-ip': testIp1 },
      body: JSON.stringify({ full_name: 'Nguyễn Văn Test', email: 'test@gmail.com', message: 'Quá ngắn' })
    });
    report('1.3 Message < 10 ký tự bị từ chối HTTP 400 Bad Request', resShortMsg.status === 400, `Status: ${resShortMsg.status}`);

    // 1.4 Message quá dài (> 2000 ký tự) bị 400
    const resLongMsg = await fetch(`${BASE_URL}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-ip': testIp1 },
      body: JSON.stringify({ full_name: 'Nguyễn Văn Test', email: 'test@gmail.com', message: 'm'.repeat(2005) })
    });
    report('1.4 Message > 2000 ký tự bị từ chối HTTP 400 Bad Request', resLongMsg.status === 400, `Status: ${resLongMsg.status}`);

    // -------------------------------------------------------------------------
    // [2] KIỂM THỬ GỬI LIÊN HỆ HỢP LỆ (HTTP 201)
    // -------------------------------------------------------------------------
    console.log('\n[2] KIỂM THỬ GỬI TIN NHẮN THÀNH CÔNG');

    const resValid = await fetch(`${BASE_URL}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-ip': testIp1 },
      body: JSON.stringify({
        full_name: 'Trần Thị Thu Hà',
        email: 'thuha@gmail.com',
        phone: '0988776655',
        subject: 'Tư vấn trị liệu trầm cảm',
        message: 'Tôi muốn tìm hiểu về phác đồ điều trị trầm cảm và liệu pháp tâm lý cho người đi làm.'
      })
    });
    const validData = await resValid.json();
    if (validData.id) testContactIds.push(validData.id);

    const [dbMsg] = await db.query('SELECT * FROM contact_messages WHERE id = ?', [validData.id]);
    const isDbSaved = (
      dbMsg.length > 0 &&
      dbMsg[0].full_name === 'Trần Thị Thu Hà' &&
      dbMsg[0].email === 'thuha@gmail.com' &&
      dbMsg[0].status === 'pending'
    );

    report(
      '2.1 Gửi tin nhắn liên hệ hợp lệ thành công HTTP 201 Created',
      resValid.status === 201 && isDbSaved,
      `ID: ${validData.id}, Status: ${dbMsg[0]?.status}`
    );

    // -------------------------------------------------------------------------
    // [3] KIỂM THỬ GIỚI HẠN TẦN SUẤT CHỐNG SPAM (RATE LIMITING 5 YÊU CẦU/GIỜ)
    // -------------------------------------------------------------------------
    console.log('\n[3] KIỂM THỬ GIỚI HẠN TẦN SUẤT (RATE LIMITING HTTP 429)');

    // Dùng testIp2 để kiểm thử: gửi 5 yêu cầu liên tiếp thành công, yêu cầu thứ 6 bị 429
    for (let i = 1; i <= 4; i++) {
      const res = await fetch(`${BASE_URL}/api/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-test-ip': testIp2 },
        body: JSON.stringify({
          full_name: `Spam Tester ${i}`,
          email: `spam${i}@gmail.com`,
          message: `Nội dung tin nhắn kiểm thử giới hạn rate limit số ${i}`
        })
      });
      const d = await res.json();
      if (d.id) testContactIds.push(d.id);
    }

    // Yêu cầu thứ 5 trên testIp2
    const res5 = await fetch(`${BASE_URL}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-ip': testIp2 },
      body: JSON.stringify({
        full_name: 'Spam Tester 5',
        email: 'spam5@gmail.com',
        message: 'Nội dung tin nhắn kiểm thử giới hạn rate limit số 5'
      })
    });
    const d5 = await res5.json();
    if (d5.id) testContactIds.push(d5.id);

    // Yêu cầu thứ 6 trên testIp2 -> Phải bị HTTP 429 Too Many Requests
    const res6 = await fetch(`${BASE_URL}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-ip': testIp2 },
      body: JSON.stringify({
        full_name: 'Spam Tester 6',
        email: 'spam6@gmail.com',
        message: 'Nội dung tin nhắn thứ 6 vượt ngưỡng 5 yêu cầu/giờ'
      })
    });

    report(
      '3.1 Sau 5 yêu cầu từ cùng IP, yêu cầu thứ 6 bị chặn với HTTP 429 Too Many Requests',
      res6.status === 429,
      `Yêu cầu 5 status: ${res5.status}, Yêu cầu 6 status: ${res6.status}`
    );

  } finally {
    console.log('\n--- DỌN DẸP DỮ LIỆU THỬ NGHIỆM ---');
    if (testContactIds.length > 0) {
      await db.query('DELETE FROM contact_messages WHERE id IN (?)', [testContactIds]);
    }

    // Reset bộ đếm rate limiter qua module contactService nội bộ (không qua HTTP)
    contactService._resetSpamCounter();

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

    if (tempServer) tempServer.close();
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
