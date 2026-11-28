/**
 * Script điều phối chạy toàn bộ bộ test tuần tự
 * npm run test:all
 */
require('dotenv').config();
const { spawnSync } = require('child_process');
const db = require('../src/config/db');

const BASE_URL = `http://localhost:${process.env.PORT || 3000}`;

const suites = [
  { name: 'check:imports', script: 'scripts/check-imports.js', type: 'check' },
  { name: 'test:auth', script: 'scripts/test-auth.js', type: 'test' },
  { name: 'test:public', script: 'scripts/test-public.js', type: 'test' },
  { name: 'test:pages', script: 'scripts/test-pages.js', type: 'test' },
  { name: 'test:customer', script: 'scripts/test-customer.js', type: 'test' },
  { name: 'test:reviews', script: 'scripts/test-reviews.js', type: 'test' },
  { name: 'test:profile', script: 'scripts/test-profile.js', type: 'test' },
  { name: 'test:contact', script: 'scripts/test-contact.js', type: 'test' },
  { name: 'test:expert', script: 'scripts/test-expert.js', type: 'test' },
  { name: 'test:admin', script: 'scripts/test-admin.js', type: 'test' },
  { name: 'test:posts', script: 'scripts/test-posts.js', type: 'test' }
];

async function run() {
  console.log('================================================================');
  console.log('KHỞI CHẠY TẤT CẢ CÁC BỘ KIỂM THỬ HỆ THỐNG (TEST RUNNER)');
  console.log('================================================================\n');

  // Đếm activity_logs ban đầu
  const [initialLogs] = await db.query('SELECT COUNT(*) AS c FROM activity_logs');
  const initialLogCount = Number(initialLogs[0].c);

  const results = [];
  let totalPass = 0;
  let totalFail = 0;

  for (const suite of suites) {

    console.log(`\n>>> ĐANG CHẠY: ${suite.name} (${suite.script})...`);
    const proc = spawnSync('node', [suite.script], {
      cwd: process.cwd(),
      encoding: 'utf-8',
      env: { ...process.env, FORCE_COLOR: 'true' }
    });

    const output = (proc.stdout || '') + (proc.stderr || '');
    console.log(output);

    let pass = 0;
    let fail = 0;

    if (suite.type === 'check') {
      if (proc.status === 0) {
        pass = 1;
        fail = 0;
      } else {
        pass = 0;
        fail = 1;
      }
    } else {
      // Tìm dòng "KẾT QUẢ KIỂM THỬ: X PASS, Y FAIL"
      const match = output.match(/KẾT QUẢ KIỂM THỬ:\s*(\d+)\s*PASS,\s*(\d+)\s*FAIL/i);
      if (match) {
        pass = parseInt(match[1], 10);
        fail = parseInt(match[2], 10);
      } else {
        if (proc.status === 0) {
          pass = 1;
          fail = 0;
        } else {
          pass = 0;
          fail = 1;
        }
      }
    }

    results.push({ name: suite.name, pass, fail, exitCode: proc.status });
    totalPass += pass;
    totalFail += fail;

    if (proc.status !== 0 || fail > 0) {
      console.error(`\n✖ Bộ test ${suite.name} thất bại!`);
    }
  }

  // Kiểm tra số dòng activity_logs sau toàn bộ chuỗi
  const [finalLogs] = await db.query('SELECT COUNT(*) AS c FROM activity_logs');
  const finalLogCount = Number(finalLogs[0].c);

  console.log('\n================================================================');
  console.log('TỔNG HỢP KẾT QUẢ KIỂM THỬ TOÀN BỘ HỆ THỐNG');
  console.log('================================================================');
  console.log('Bộ test              | PASS  | FAIL ');
  console.log('---------------------|-------|------');
  for (const r of results) {
    console.log(`${r.name.padEnd(20)} | ${String(r.pass).padStart(5)} | ${String(r.fail).padStart(4)} `);
  }
  console.log('---------------------|-------|------');
  console.log(`TỔNG ĐÚNG            | ${String(totalPass).padStart(5)} | ${String(totalFail).padStart(4)} `);
  console.log('================================================================\n');

  console.log(`Dọn dẹp activity_logs: Trước = ${initialLogCount}, Sau = ${finalLogCount}`);
  if (initialLogCount === finalLogCount) {
    console.log('✔ activity_logs sau cả chuỗi đã được dọn sạch hoàn toàn bằng đúng số dòng seed!');
  } else {
    console.error(`✖ activity_logs không bằng nhau! Lệch: ${finalLogCount - initialLogCount}`);
    totalFail++;
  }

  await db.end();

  if (totalFail > 0) {
    console.error(`\n✖ CÓ ${totalFail} LỖI KIỂM THỬ! KẾT QUẢ KHÔNG ĐẠT.`);
    process.exit(1);
  } else {
    console.log(`\n✔ TẤT CẢ BỘ KIỂM THỬ ĐỀU ĐẠT CHUẨN (0 FAIL)!`);
    process.exit(0);
  }
}

run();
