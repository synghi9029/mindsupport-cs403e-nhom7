/**
 * File khởi chạy chính của ứng dụng Backend Node.js / Express
 * Trung tâm tham vấn và trị liệu tâm lý SHARE
 */
require('dotenv').config();
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');

const authRoutes = require('./routes/auth.routes');
const adminRoutes = require('./routes/admin.routes');
const expertRoutes = require('./routes/expert.routes');
const postRoutes = require('./routes/post.routes');
const appointmentRoutes = require('./routes/appointment.routes');
const paymentRoutes = require('./routes/payment.routes');
const reviewRoutes = require('./routes/review.routes');
const profileRoutes = require('./routes/profile.routes');
const contactRoutes = require('./routes/contact.routes');
const availabilityRoutes = require('./routes/expert-slot.routes');
const expertDashboardRoutes = require('./routes/expert-dashboard.routes');
const settingsRoutes = require('./routes/settings.routes');
const errorHandler = require('./middlewares/errorHandler');

// 1. Kiểm tra điều kiện tiên quyết: JWT_SECRET tối thiểu 32 ký tự
const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret || jwtSecret.length < 32) {
  console.error('✖ LỖI KHỞI ĐỘNG: JWT_SECRET chưa được cấu hình hoặc có độ dài ngắn hơn 32 ký tự!');
  console.error('Vui lòng kiểm tra lại file .env trước khi khởi chạy server.');
  process.exit(1);
}

const app = express();
app.disable('x-powered-by');

// 2. Cấu hình HTTP Security Headers & middleware cơ bản
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  next();
});
app.use(express.json({ limit: '10kb' })); // Giới hạn kích thước payload JSON nhỏ để phòng chống DoS
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(cookieParser());

// 3. Phục vụ tài nguyên tĩnh Frontend từ thư mục public/ (tương đương npx serve)
const publicDir = path.join(__dirname, '../public');
app.use(express.static(publicDir));

// 4. Mount các router nghiệp vụ dưới tiền tố /api
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/experts', expertRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/availability', availabilityRoutes);
app.use('/api/expert', expertDashboardRoutes);
app.use('/api/settings', settingsRoutes);

// 5. Middleware 404 dành riêng cho các route /api/* không tồn tại
app.all('/api/*', (req, res) => {
  res.status(404).json({ message: 'Tài nguyên API không tồn tại' });
});

// 6. Middleware bắt và xử lý lỗi tập trung (Error Handler)
app.use(errorHandler);

// 7. Khởi chạy máy chủ lắng nghe kết nối
const PORT = parseInt(process.env.PORT, 10) || 3000;
if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`✔ Máy chủ SHARE Backend đang hoạt động tại: http://localhost:${PORT}`);
    console.log(`✔ Frontend tĩnh sẵn sàng tại: http://localhost:${PORT}/index.html`);
  });
}

module.exports = app;
