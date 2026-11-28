/**
 * Script setup database: thực thi schema.sql và seed.sql
 * Sử dụng mysql2/promise với multipleStatements: true
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const TABLES = [
  'users',
  'customer_profiles',
  'expert_profiles',
  'availability_slots',
  'appointments',
  'payments',
  'reviews',
  'posts',
  'contact_messages',
  'system_settings',
  'activity_logs'
];

async function setupDatabase() {
  console.log('=== BẮT ĐẦU THIẾT LẬP CƠ SỞ DỮ LIỆU ===');
  console.log(`Kết nối máy chủ MySQL: ${process.env.DB_HOST || '127.0.0.1'}:${process.env.DB_PORT || 3306}, user: ${process.env.DB_USER || 'root'}`);

  let connection;
  try {
    // Kết nối đến máy chủ MySQL (chưa chỉ định database để schema.sql tự tạo DB)
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      multipleStatements: true,
      timezone: '+07:00',
      charset: 'utf8mb4'
    });
    console.log('✔ Kết nối máy chủ MariaDB / MySQL thành công!');
  } catch (err) {
    console.error('✖ LỖI KẾT NỐI MYSQL/MARIADB: Không thể kết nối tới cơ sở dữ liệu!');
    console.error(`Chi tiết lỗi: ${err.message}`);
    console.error('Vui lòng kiểm tra XAMPP / MariaDB đã được khởi động và cổng 3306 sẵn sàng.');
    process.exit(1);
  }

  try {
    // 1. Đọc và thực thi schema.sql
    const schemaPath = path.join(__dirname, '../database/schema.sql');
    console.log(`Đang đọc file: ${schemaPath}`);
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');

    console.log('Đang thực thi schema.sql (Tạo database tamly và 11 bảng)...');
    await connection.query(schemaSql);
    console.log('✔ Thực thi schema.sql hoàn tất thành công!');

    // 2. Chuyển ngữ cảnh sang database tamly
    await connection.changeUser({ database: process.env.DB_NAME || 'tamly' });

    // 3. Đọc và thực thi seed.sql
    const seedPath = path.join(__dirname, '../database/seed.sql');
    console.log(`Đang đọc file: ${seedPath}`);
    const seedSql = fs.readFileSync(seedPath, 'utf8');

    console.log('Đang thực thi seed.sql (Khởi tạo dữ liệu mẫu utf8mb4)...');
    await connection.query(seedSql);
    console.log('✔ Thực thi seed.sql hoàn tất thành công!');

    // 4. Kiểm đếm số dòng từng bảng
    console.log('\n--- THỐNG KÊ SỐ BẢN GHI TỪNG BẢNG (11 BẢNG) ---');
    const rowCounts = [];
    for (const table of TABLES) {
      const [rows] = await connection.query(`SELECT COUNT(*) AS total FROM \`${table}\``);
      rowCounts.push({
        'STT': rowCounts.length + 1,
        'Bảng': table,
        'Số dòng': rows[0].total
      });
    }
    console.table(rowCounts);

    console.log('\n=== THIẾT LẬP CƠ SỞ DỮ LIỆU HOÀN TẤT THÀNH CÔNG! ===');
  } catch (err) {
    console.error('✖ LỖI TRONG QUÁ TRÌNH THỰC THI SQL:');
    console.error(err.message);
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

setupDatabase();
