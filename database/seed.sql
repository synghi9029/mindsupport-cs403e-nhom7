-- =============================================================================
-- TRUNG TÂM TƯ VẤN - TRỊ LIỆU TÂM LÝ SHARE
-- DATABASE SEED DATA
-- =============================================================================
SET NAMES utf8mb4;
USE `tamly`;

-- Tắt kiểm tra khóa ngoại để nạp dữ liệu sạch sẽ
SET FOREIGN_KEY_CHECKS = 0;

TRUNCATE TABLE `activity_logs`;
TRUNCATE TABLE `contact_messages`;
TRUNCATE TABLE `reviews`;
TRUNCATE TABLE `payments`;
TRUNCATE TABLE `appointments`;
TRUNCATE TABLE `availability_slots`;
TRUNCATE TABLE `posts`;
TRUNCATE TABLE `expert_profiles`;
TRUNCATE TABLE `customer_profiles`;
TRUNCATE TABLE `system_settings`;
TRUNCATE TABLE `users`;

SET FOREIGN_KEY_CHECKS = 1;

-- =============================================================================
-- 1. SEED USERS
-- Mật khẩu demo chung cho tất cả tài khoản: Share@2026
-- Hash bcryptjs: $2a$10$2Pry6okXNpWYQ7Pn3QCmVuXfbtX3a7PI48xKtQHRg3q/m2GA/APuu
-- =============================================================================
INSERT INTO `users` (`id`, `email`, `password_hash`, `role`, `status`, `full_name`, `phone`, `avatar_url`, `created_at`)
VALUES
  (1, 'admin@sharevn.org', '$2a$10$2Pry6okXNpWYQ7Pn3QCmVuXfbtX3a7PI48xKtQHRg3q/m2GA/APuu', 'admin', 'active', 'Quản Trị Viên SHARE', '02422116989', 'images/cropped-Logo-Share-Transparent-bgr.png', DATE_SUB(NOW(), INTERVAL 90 DAY)),
  (2, 'khachhang@gmail.com', '$2a$10$2Pry6okXNpWYQ7Pn3QCmVuXfbtX3a7PI48xKtQHRg3q/m2GA/APuu', 'customer', 'active', 'Nguyễn Văn An', '0912345678', 'images/icon_2-300x300-150x150.png', DATE_SUB(NOW(), INTERVAL 60 DAY)),
  (3, 'jean.christine@sharevn.org', '$2a$10$2Pry6okXNpWYQ7Pn3QCmVuXfbtX3a7PI48xKtQHRg3q/m2GA/APuu', 'expert', 'active', 'Jean Noel Christine', '0967020819', 'images/Jean-Noel-Croped-300x300.jpg', DATE_SUB(NOW(), INTERVAL 80 DAY)),
  (4, 'huong.doan@sharevn.org', '$2a$10$2Pry6okXNpWYQ7Pn3QCmVuXfbtX3a7PI48xKtQHRg3q/m2GA/APuu', 'expert', 'active', 'Th.S Đoàn Thị Hương', '0967020820', 'images/avata-huong-tim-500x500-1.jpg', DATE_SUB(NOW(), INTERVAL 80 DAY)),
  (5, 'hien.nguyen@sharevn.org', '$2a$10$2Pry6okXNpWYQ7Pn3QCmVuXfbtX3a7PI48xKtQHRg3q/m2GA/APuu', 'expert', 'active', 'TS. Nguyễn Thị Thu Hiền', '0967020821', 'images/anh-chi-Hien-500x502.jpg', DATE_SUB(NOW(), INTERVAL 80 DAY)),
  (6, 'man.than@sharevn.org', '$2a$10$2Pry6okXNpWYQ7Pn3QCmVuXfbtX3a7PI48xKtQHRg3q/m2GA/APuu', 'expert', 'active', 'Th.S Thân Thị Mận', '0967020822', 'images/Than-Thi-Man-150x150.jpg', DATE_SUB(NOW(), INTERVAL 80 DAY)),
  (7, 'hung.tran@sharevn.org', '$2a$10$2Pry6okXNpWYQ7Pn3QCmVuXfbtX3a7PI48xKtQHRg3q/m2GA/APuu', 'expert', 'active', 'Th.S Trần Quang Hùng', '0967020823', 'images/Dao-tao-tam-ly-2-500x500.png', DATE_SUB(NOW(), INTERVAL 5 DAY)),
  (8, 'lan.nguyen@sharevn.org', '$2a$10$2Pry6okXNpWYQ7Pn3QCmVuXfbtX3a7PI48xKtQHRg3q/m2GA/APuu', 'expert', 'active', 'CN. Nguyễn Thị Lan', '0967020824', 'images/icon_2-300x300-150x150.png', DATE_SUB(NOW(), INTERVAL 10 DAY)),
  (9, 'minhanh.le@sharevn.org', '$2a$10$2Pry6okXNpWYQ7Pn3QCmVuXfbtX3a7PI48xKtQHRg3q/m2GA/APuu', 'expert', 'active', 'Th.S Lê Minh Anh', '0967020825', 'images/expert-le-minh-anh.jpg', DATE_SUB(NOW(), INTERVAL 70 DAY)),
  (10, 'ducminh.pham@sharevn.org', '$2a$10$2Pry6okXNpWYQ7Pn3QCmVuXfbtX3a7PI48xKtQHRg3q/m2GA/APuu', 'expert', 'active', 'Th.S Phạm Đức Minh', '0967020826', 'images/expert-pham-duc-minh.jpg', DATE_SUB(NOW(), INTERVAL 65 DAY));

-- =============================================================================
-- 2. SEED CUSTOMER_PROFILES
-- =============================================================================
INSERT INTO `customer_profiles` (`id`, `user_id`, `date_of_birth`, `gender`, `address`, `bio`, `created_at`)
VALUES
  (1, 2, '1995-08-15', 'male', 'Số 25 Hoàng Cầu, Đống Đa, Hà Nội', 'Thân chủ cần hỗ trợ cân bằng cảm xúc và tham vấn giải tỏa áp lực công việc.', DATE_SUB(NOW(), INTERVAL 60 DAY));

-- =============================================================================
-- 3. SEED EXPERT_PROFILES
-- 6 chuyên gia approved (id 3, 4, 5, 6, 9, 10) + 1 pending (7) + 1 rejected (8)
-- =============================================================================
INSERT INTO `expert_profiles` (`id`, `user_id`, `specialty`, `experience_years`, `bio`, `qualifications`, `price_per_session`, `approval_status`, `rejection_reason`, `created_at`)
VALUES
  (1, 3, 'Nhà phân tâm học & Tâm lý lâm sàng', 18, 
   'Ông được cấp bằng chuyên ngành DESS – Nhà Tâm lý Lâm sàng và bệnh học tại Paris, Pháp. Ông có rất nhiều kinh nghiệm trong trị liệu tâm lý từ trẻ em đến người lớn, can thiệp các vấn đề hành vi, cảm xúc và sang chấn.',
   'Bằng DESS Nhà Tâm lý Lâm sàng và Bệnh học tại Paris (Pháp). Thành viên Hiệp hội Phân tâm học Quốc tế.',
   800000.00, 'approved', NULL, DATE_SUB(NOW(), INTERVAL 80 DAY)),

  (2, 4, 'Tâm lý lâm sàng & Khủng hoảng gia đình', 12,
   'Chuyên ngành Tham vấn, Hỗ trợ tâm lý. Chị Đoàn Hương được đào tạo bài bản tại Khoa Tâm lý học, ĐH KHXH&NV và ĐH Giáo dục – ĐHQGHN, giàu kinh nghiệm trong tham vấn khủng hoảng gia đình và cá nhân.',
   'Thạc sĩ Tâm lý học ĐH KHXH&NV Hà Nội. Chứng chỉ Tham vấn Khủng hoảng Gia đình và Vị thành niên.',
   600000.00, 'approved', NULL, DATE_SUB(NOW(), INTERVAL 80 DAY)),

  (3, 5, 'Tâm lý lâm sàng trẻ em & Vị thành niên', 15,
   'Chuyên sâu về tâm lý lâm sàng trẻ em, thanh thiếu niên và các vấn đề sức khoẻ tâm thần. Tiến sĩ Hiền có nhiều năm nghiên cứu và hỗ trợ phục hồi cho trẻ có rối loạn phổ tự kỷ và sang chấn học đường.',
   'Tiến sĩ Tâm lý học Lâm sàng. Chuyên gia đánh giá và can thiệp Rối loạn phổ tự kỷ (RLPT).',
   700000.00, 'approved', NULL, DATE_SUB(NOW(), INTERVAL 80 DAY)),

  (4, 6, 'Tâm lý Trẻ em & Học đường', 10,
   'Thạc sĩ Tâm lý tốt nghiệp từ chương trình hợp tác giữa ĐH Toulouse le Mirail (Pháp) và ĐHKHXH&NV Hà Nội. Hơn 10 năm kinh nghiệm sư phạm và can thiệp tâm lý lứa tuổi dậy thì.',
   'Thạc sĩ Tâm lý học ĐH Toulouse le Mirail (Pháp). Chuyên gia can thiệp hành vi học đường.',
   550000.00, 'approved', NULL, DATE_SUB(NOW(), INTERVAL 80 DAY)),

  (5, 7, 'Trị liệu Nhận thức Hành vi (CBT)', 8,
   'Thạc sĩ Tâm lý học thực hành, chuyên sâu về các liệu pháp nhận thức hành vi (CBT) trong điều trị các chứng rối loạn lo âu, hoảng sợ và trầm cảm ở người trẻ.',
   'Thạc sĩ Tâm lý học Thực hành, Chứng chỉ Quốc tế Liệu pháp Nhận thức Hành vi (CBT).',
   500000.00, 'pending', NULL, DATE_SUB(NOW(), INTERVAL 5 DAY)),

  (6, 8, 'Tham vấn tâm lý học đường & Vị thành niên', 2,
   'Cử nhân Tâm lý học mới tốt nghiệp, mong muốn hỗ trợ giải tỏa áp lực học đường cho các bạn học sinh.',
   'Cử nhân Tâm lý học ĐH Sư Phạm Hà Nội.',
   400000.00, 'rejected', 'Hồ sơ chưa đáp ứng tiêu chuẩn tối thiểu 5 năm kinh nghiệm thực hành lâm sàng và chưa có chứng chỉ hành nghề độc lập theo quy chế SHARE.', DATE_SUB(NOW(), INTERVAL 10 DAY)),

  (7, 9, 'Tham vấn Hôn nhân, Gia đình & Tiền hôn nhân', 7,
   'Thạc sĩ Tâm lý học chuyên sâu về trị liệu cặp đôi, gắn kết gia đình và chuẩn bị tâm lý tiền hôn nhân. Chị Minh Anh đồng hành cùng các cặp đôi và gia đình trẻ trong việc xây dựng giao tiếp lành mạnh, giải quyết xung đột và cân bằng cảm xúc.',
   'Thạc sĩ Tâm lý học ĐH KHXH&NV Hà Nội. Chứng chỉ Trị liệu Hệ thống Gia đình & Cặp đôi (EFT).',
   500000.00, 'approved', NULL, DATE_SUB(NOW(), INTERVAL 70 DAY)),

  (8, 10, 'Tâm lý Học đường & Kỹ năng sống', 6,
   'Thạc sĩ Tâm lý Giáo dục với 6 năm kinh nghiệm đồng hành cùng học sinh, sinh viên và người đi làm trẻ vượt qua áp lực thi cử, kiệt sức nghề nghiệp (burnout) và phát triển kỹ năng quản trị cảm xúc, giao tiếp tự tin.',
   'Thạc sĩ Tâm lý Giáo dục ĐH Giáo dục – ĐHQGHN. Giảng viên đào tạo Kỹ năng sống & Tham vấn Học đường.',
   450000.00, 'approved', NULL, DATE_SUB(NOW(), INTERVAL 65 DAY));

-- =============================================================================
-- 4. SEED SYSTEM_SETTINGS
-- =============================================================================
INSERT INTO `system_settings` (`setting_key`, `setting_value`, `description`)
VALUES
  ('platform_fee_percent', '15', 'Tỷ lệ phần trăm hoa hồng nền tảng thu từ mỗi buổi tham vấn'),
  ('site_name', 'Trung tâm Tham vấn - Trị liệu tâm lý SHARE', 'Tên thương hiệu nền tảng'),
  ('hotline', '024 2211 6989 – 0967 020 819', 'Đường dây nóng hỗ trợ khách hàng'),
  ('contact_email', 'share@sharevn.org', 'Email tiếp nhận liên hệ chính thức'),
  ('address', 'Số 9, ngõ 69 Nguyễn Hy Quang, Đống Đa, Hà Nội', 'Địa chỉ văn phòng làm việc trực tiếp'),
  ('site_description', 'Nền tảng tham vấn và trị liệu tâm lý trực tuyến kết nối chuyên gia uy tín', 'Mô tả ngắn gọn về nền tảng');

-- =============================================================================
-- 5. SEED AVAILABILITY_SLOTS
-- Dùng NOW() + INTERVAL tương đối (không dùng ngày cố định)
-- =============================================================================
INSERT INTO `availability_slots` (`id`, `expert_user_id`, `start_at`, `end_at`, `status`, `created_at`)
VALUES
  -- 1. Slot quá khứ (đã đặt và hoàn thành)
  (1, 4, DATE_SUB(DATE_FORMAT(NOW(), '%Y-%m-%d 09:00:00'), INTERVAL 35 DAY), DATE_SUB(DATE_FORMAT(NOW(), '%Y-%m-%d 10:30:00'), INTERVAL 35 DAY), 'booked', DATE_SUB(NOW(), INTERVAL 40 DAY)),
  (2, 3, DATE_SUB(DATE_FORMAT(NOW(), '%Y-%m-%d 14:00:00'), INTERVAL 20 DAY), DATE_SUB(DATE_FORMAT(NOW(), '%Y-%m-%d 15:30:00'), INTERVAL 20 DAY), 'booked', DATE_SUB(NOW(), INTERVAL 25 DAY)),
  (6, 4, DATE_SUB(DATE_FORMAT(NOW(), '%Y-%m-%d 14:00:00'), INTERVAL 15 DAY), DATE_SUB(DATE_FORMAT(NOW(), '%Y-%m-%d 15:30:00'), INTERVAL 15 DAY), 'booked', DATE_SUB(NOW(), INTERVAL 20 DAY)),
  (7, 3, DATE_SUB(DATE_FORMAT(NOW(), '%Y-%m-%d 10:00:00'), INTERVAL 50 DAY), DATE_SUB(DATE_FORMAT(NOW(), '%Y-%m-%d 11:30:00'), INTERVAL 50 DAY), 'booked', DATE_SUB(NOW(), INTERVAL 55 DAY)),
  (8, 3, DATE_SUB(DATE_FORMAT(NOW(), '%Y-%m-%d 15:00:00'), INTERVAL 80 DAY), DATE_SUB(DATE_FORMAT(NOW(), '%Y-%m-%d 16:30:00'), INTERVAL 80 DAY), 'booked', DATE_SUB(NOW(), INTERVAL 85 DAY)),
  (9, 4, DATE_SUB(DATE_FORMAT(NOW(), '%Y-%m-%d 09:30:00'), INTERVAL 65 DAY), DATE_SUB(DATE_FORMAT(NOW(), '%Y-%m-%d 11:00:00'), INTERVAL 65 DAY), 'booked', DATE_SUB(NOW(), INTERVAL 70 DAY)),
  
  -- 2. Slot tương lai gần (đã đặt gắn với appointments)
  (3, 4, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 09:00:00'), INTERVAL 1 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 10:30:00'), INTERVAL 1 DAY), 'booked', DATE_SUB(NOW(), INTERVAL 2 DAY)),
  (4, 5, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 14:00:00'), INTERVAL 2 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 15:30:00'), INTERVAL 2 DAY), 'booked', DATE_SUB(NOW(), INTERVAL 1 DAY)),
  (16, 3, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 14:00:00'), INTERVAL 1 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 15:30:00'), INTERVAL 1 DAY), 'booked', DATE_SUB(NOW(), INTERVAL 1 DAY)),
  (26, 4, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 10:00:00'), INTERVAL 3 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 11:30:00'), INTERVAL 3 DAY), 'booked', DATE_SUB(NOW(), INTERVAL 1 DAY)),

  -- 3. Slot của chuyên gia 3 (Th.S Jean Noel Christine) - 8 slots available trong 14 ngày tới
  (10, 3, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 08:30:00'), INTERVAL 1 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 10:00:00'), INTERVAL 1 DAY), 'available', NOW()),
  (11, 3, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 13:30:00'), INTERVAL 2 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 15:00:00'), INTERVAL 2 DAY), 'available', NOW()),
  (12, 3, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 09:00:00'), INTERVAL 4 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 10:30:00'), INTERVAL 4 DAY), 'available', NOW()),
  (13, 3, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 15:00:00'), INTERVAL 6 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 16:30:00'), INTERVAL 6 DAY), 'available', NOW()),
  (14, 3, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 10:00:00'), INTERVAL 8 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 11:30:00'), INTERVAL 8 DAY), 'available', NOW()),
  (15, 3, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 14:00:00'), INTERVAL 10 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 15:30:00'), INTERVAL 10 DAY), 'available', NOW()),
  (17, 3, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 09:00:00'), INTERVAL 11 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 10:30:00'), INTERVAL 11 DAY), 'available', NOW()),
  (18, 3, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 13:30:00'), INTERVAL 13 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 15:00:00'), INTERVAL 13 DAY), 'available', NOW()),

  -- 4. Slot của chuyên gia 4 (Th.S Đoàn Thị Hương) - 8 slots available trong 14 ngày tới
  (20, 4, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 08:30:00'), INTERVAL 2 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 10:00:00'), INTERVAL 2 DAY), 'available', NOW()),
  (21, 4, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 14:00:00'), INTERVAL 3 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 15:30:00'), INTERVAL 3 DAY), 'available', NOW()),
  (22, 4, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 10:00:00'), INTERVAL 5 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 11:30:00'), INTERVAL 5 DAY), 'available', NOW()),
  (23, 4, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 15:30:00'), INTERVAL 7 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 17:00:00'), INTERVAL 7 DAY), 'available', NOW()),
  (24, 4, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 09:00:00'), INTERVAL 9 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 10:30:00'), INTERVAL 9 DAY), 'available', NOW()),
  (25, 4, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 13:30:00'), INTERVAL 11 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 15:00:00'), INTERVAL 11 DAY), 'available', NOW()),
  (27, 4, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 08:30:00'), INTERVAL 12 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 10:00:00'), INTERVAL 12 DAY), 'available', NOW()),
  (28, 4, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 10:30:00'), INTERVAL 14 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 12:00:00'), INTERVAL 14 DAY), 'available', NOW()),

  -- 5. Slot của chuyên gia 5 (TS. Nguyễn Thị Thu Hiền) - 8 slots available trong 14 ngày tới
  (30, 5, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 14:00:00'), INTERVAL 1 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 15:30:00'), INTERVAL 1 DAY), 'available', NOW()),
  (31, 5, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 09:00:00'), INTERVAL 3 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 10:30:00'), INTERVAL 3 DAY), 'available', NOW()),
  (32, 5, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 15:00:00'), INTERVAL 4 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 16:30:00'), INTERVAL 4 DAY), 'available', NOW()),
  (33, 5, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 10:30:00'), INTERVAL 6 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 12:00:00'), INTERVAL 6 DAY), 'available', NOW()),
  (34, 5, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 13:30:00'), INTERVAL 8 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 15:00:00'), INTERVAL 8 DAY), 'available', NOW()),
  (35, 5, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 08:30:00'), INTERVAL 10 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 10:00:00'), INTERVAL 10 DAY), 'available', NOW()),
  (36, 5, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 14:00:00'), INTERVAL 12 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 15:30:00'), INTERVAL 12 DAY), 'available', NOW()),
  (37, 5, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 09:30:00'), INTERVAL 13 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 11:00:00'), INTERVAL 13 DAY), 'available', NOW()),

  -- 6. Slot của chuyên gia 6 (Th.S Thân Thị Mận) - 8 slots available trong 14 ngày tới (kể cả slot 5 hủy)
  (5, 6, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 10:00:00'), INTERVAL 2 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 11:30:00'), INTERVAL 2 DAY), 'available', DATE_SUB(NOW(), INTERVAL 3 DAY)),
  (40, 6, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 15:30:00'), INTERVAL 3 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 17:00:00'), INTERVAL 3 DAY), 'available', NOW()),
  (41, 6, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 09:00:00'), INTERVAL 5 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 10:30:00'), INTERVAL 5 DAY), 'available', NOW()),
  (42, 6, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 13:30:00'), INTERVAL 7 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 15:00:00'), INTERVAL 7 DAY), 'available', NOW()),
  (43, 6, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 10:00:00'), INTERVAL 9 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 11:30:00'), INTERVAL 9 DAY), 'available', NOW()),
  (44, 6, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 08:30:00'), INTERVAL 11 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 10:00:00'), INTERVAL 11 DAY), 'available', NOW()),
  (45, 6, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 14:00:00'), INTERVAL 13 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 15:30:00'), INTERVAL 13 DAY), 'available', NOW()),
  (46, 6, DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 09:00:00'), INTERVAL 14 DAY), DATE_ADD(DATE_FORMAT(NOW(), '%Y-%m-%d 10:30:00'), INTERVAL 14 DAY), 'available', NOW()),

  -- 7. Bổ sung 40 slots available mới (10 slots/chuyên gia approved -> 18 slots available/chuyên gia, 2-3 khung giờ/ngày làm việc)
  -- Chuyên gia 3 (10 slots mới: id 47-56)
  (47, 3, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '10:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '12:00:00'), 'available', NOW()),
  (48, 3, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '16:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '17:30:00'), 'available', NOW()),
  (49, 3, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '10:30:00'), 'available', NOW()),
  (50, 3, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '15:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '17:00:00'), 'available', NOW()),
  (51, 3, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 4 DAY), '14:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 4 DAY), '15:30:00'), 'available', NOW()),
  (52, 3, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 6 DAY), '09:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 6 DAY), '11:00:00'), 'available', NOW()),
  (53, 3, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 8 DAY), '14:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 8 DAY), '16:00:00'), 'available', NOW()),
  (54, 3, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 10 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 10 DAY), '10:30:00'), 'available', NOW()),
  (55, 3, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 11 DAY), '14:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 11 DAY), '15:30:00'), 'available', NOW()),
  (56, 3, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 13 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 13 DAY), '10:30:00'), 'available', NOW()),

  -- Chuyên gia 4 (10 slots mới: id 57-66; giữ trống +4 ngày 14:00-15:00 và +7 ngày 10:00-11:00 cho test)
  (57, 4, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '10:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '12:00:00'), 'available', NOW()),
  (58, 4, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '15:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '16:30:00'), 'available', NOW()),
  (59, 4, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 3 DAY), '08:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 3 DAY), '09:30:00'), 'available', NOW()),
  (60, 4, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 3 DAY), '16:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 3 DAY), '17:30:00'), 'available', NOW()),
  (61, 4, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 5 DAY), '14:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 5 DAY), '16:00:00'), 'available', NOW()),
  (62, 4, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 7 DAY), '08:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 7 DAY), '09:30:00'), 'available', NOW()),
  (63, 4, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 9 DAY), '14:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 9 DAY), '15:30:00'), 'available', NOW()),
  (64, 4, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 11 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 11 DAY), '10:30:00'), 'available', NOW()),
  (65, 4, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 12 DAY), '14:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 12 DAY), '15:30:00'), 'available', NOW()),
  (66, 4, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '15:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '16:30:00'), 'available', NOW()),

  -- Chuyên gia 5 (10 slots mới: id 67-76)
  (67, 5, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '10:30:00'), 'available', NOW()),
  (68, 5, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '16:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '17:30:00'), 'available', NOW()),
  (69, 5, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 3 DAY), '13:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 3 DAY), '15:00:00'), 'available', NOW()),
  (70, 5, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 3 DAY), '15:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 3 DAY), '17:00:00'), 'available', NOW()),
  (71, 5, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 4 DAY), '09:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 4 DAY), '11:00:00'), 'available', NOW()),
  (72, 5, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 6 DAY), '14:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 6 DAY), '16:00:00'), 'available', NOW()),
  (73, 5, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 8 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 8 DAY), '10:30:00'), 'available', NOW()),
  (74, 5, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 10 DAY), '14:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 10 DAY), '15:30:00'), 'available', NOW()),
  (75, 5, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 12 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 12 DAY), '10:30:00'), 'available', NOW()),
  (76, 5, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 13 DAY), '14:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 13 DAY), '15:30:00'), 'available', NOW()),

  -- Chuyên gia 6 (10 slots mới: id 77-86)
  (77, 6, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '08:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '09:30:00'), 'available', NOW()),
  (78, 6, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '14:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '15:30:00'), 'available', NOW()),
  (79, 6, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 3 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 3 DAY), '10:30:00'), 'available', NOW()),
  (80, 6, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 3 DAY), '13:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 3 DAY), '15:00:00'), 'available', NOW()),
  (81, 6, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 5 DAY), '14:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 5 DAY), '15:30:00'), 'available', NOW()),
  (82, 6, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 7 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 7 DAY), '10:30:00'), 'available', NOW()),
  (83, 6, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 9 DAY), '14:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 9 DAY), '16:00:00'), 'available', NOW()),
  (84, 6, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 11 DAY), '14:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 11 DAY), '15:30:00'), 'available', NOW()),
  (85, 6, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 13 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 13 DAY), '10:30:00'), 'available', NOW()),
  (86, 6, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '14:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '15:30:00'), 'available', NOW()),

  -- 8. Slots của chuyên gia 9 (Th.S Lê Minh Anh) - 18 slots available trong 14 ngày tới (id 87-104)
  (87, 9, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '08:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '10:00:00'), 'available', NOW()),
  (88, 9, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '14:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '15:30:00'), 'available', NOW()),
  (89, 9, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '10:30:00'), 'available', NOW()),
  (90, 9, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '13:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '15:00:00'), 'available', NOW()),
  (91, 9, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '16:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '17:30:00'), 'available', NOW()),
  (92, 9, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 4 DAY), '08:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 4 DAY), '10:00:00'), 'available', NOW()),
  (93, 9, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 4 DAY), '14:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 4 DAY), '15:30:00'), 'available', NOW()),
  (94, 9, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 5 DAY), '09:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 5 DAY), '11:00:00'), 'available', NOW()),
  (95, 9, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 5 DAY), '14:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 5 DAY), '16:00:00'), 'available', NOW()),
  (96, 9, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 7 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 7 DAY), '10:30:00'), 'available', NOW()),
  (97, 9, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 7 DAY), '13:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 7 DAY), '15:00:00'), 'available', NOW()),
  (98, 9, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 7 DAY), '15:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 7 DAY), '17:00:00'), 'available', NOW()),
  (99, 9, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 9 DAY), '08:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 9 DAY), '10:00:00'), 'available', NOW()),
  (100, 9, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 9 DAY), '14:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 9 DAY), '15:30:00'), 'available', NOW()),
  (101, 9, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 11 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 11 DAY), '10:30:00'), 'available', NOW()),
  (102, 9, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 11 DAY), '14:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 11 DAY), '16:00:00'), 'available', NOW()),
  (103, 9, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 13 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 13 DAY), '10:30:00'), 'available', NOW()),
  (104, 9, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 13 DAY), '14:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 13 DAY), '15:30:00'), 'available', NOW()),

  -- 9. Slots của chuyên gia 10 (Th.S Phạm Đức Minh) - 18 slots available trong 14 ngày tới (id 105-122)
  (105, 10, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '10:30:00'), 'available', NOW()),
  (106, 10, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '15:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '16:30:00'), 'available', NOW()),
  (107, 10, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 3 DAY), '08:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 3 DAY), '10:00:00'), 'available', NOW()),
  (108, 10, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 3 DAY), '13:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 3 DAY), '15:00:00'), 'available', NOW()),
  (109, 10, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 3 DAY), '15:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 3 DAY), '17:00:00'), 'available', NOW()),
  (110, 10, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 4 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 4 DAY), '10:30:00'), 'available', NOW()),
  (111, 10, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 4 DAY), '14:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 4 DAY), '16:00:00'), 'available', NOW()),
  (112, 10, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 6 DAY), '08:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 6 DAY), '10:00:00'), 'available', NOW()),
  (113, 10, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 6 DAY), '14:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 6 DAY), '15:30:00'), 'available', NOW()),
  (114, 10, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 8 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 8 DAY), '10:30:00'), 'available', NOW()),
  (115, 10, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 8 DAY), '13:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 8 DAY), '15:00:00'), 'available', NOW()),
  (116, 10, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 8 DAY), '16:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 8 DAY), '17:30:00'), 'available', NOW()),
  (117, 10, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 10 DAY), '09:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 10 DAY), '11:00:00'), 'available', NOW()),
  (118, 10, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 10 DAY), '14:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 10 DAY), '15:30:00'), 'available', NOW()),
  (119, 10, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 12 DAY), '08:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 12 DAY), '10:00:00'), 'available', NOW()),
  (120, 10, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 12 DAY), '14:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 12 DAY), '16:00:00'), 'available', NOW()),
  (121, 10, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '10:30:00'), 'available', NOW()),
  (122, 10, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '14:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '15:30:00'), 'available', NOW());

-- =============================================================================
-- 6. SEED APPOINTMENTS (Đủ 4 trạng thái: completed, confirmed, pending, cancelled)
-- =============================================================================
INSERT INTO `appointments` (`id`, `customer_user_id`, `expert_user_id`, `slot_id`, `service_type`, `meeting_link`, `note`, `status`, `created_at`)
VALUES
  (1, 2, 4, 1, 'offline', NULL, 'Khủng hoảng tâm lý gia đình và áp lực trong giao tiếp với người thân.', 'completed', DATE_SUB(NOW(), INTERVAL 38 DAY)),
  (2, 2, 3, 2, 'online', NULL, 'Căng thẳng lo âu kéo dài, khó ngủ và mất tập trung trong công việc.', 'completed', DATE_SUB(NOW(), INTERVAL 23 DAY)),
  (3, 2, 4, 3, 'offline', NULL, 'Tái khám định kỳ sau đợt tham vấn tâm lý đợt 1.', 'confirmed', DATE_SUB(NOW(), INTERVAL 2 DAY)),
  (4, 2, 5, 4, 'online', NULL, 'Tư vấn phương pháp đồng hành cùng con tuổi dậy thì.', 'pending', DATE_SUB(NOW(), INTERVAL 1 DAY)),
  (5, 2, 6, 5, 'online', NULL, 'Lịch hẹn phụ huynh bận việc đột xuất xin hủy trước 2 ngày.', 'cancelled', DATE_SUB(NOW(), INTERVAL 3 DAY)),
  (6, 2, 4, 6, 'online', NULL, 'Tham vấn giải tỏa căng thẳng sau giai đoạn khủng hoảng.', 'completed', DATE_SUB(NOW(), INTERVAL 18 DAY)),
  (7, 2, 3, 7, 'online', NULL, 'Tham vấn trị liệu ám ảnh sợ xã hội và tái hòa nhập.', 'completed', DATE_SUB(NOW(), INTERVAL 53 DAY)),
  (8, 2, 3, 8, 'offline', NULL, 'Khủng hoảng tâm lý sau mất mát người thân.', 'completed', DATE_SUB(NOW(), INTERVAL 83 DAY)),
  (9, 2, 4, 9, 'offline', NULL, 'Tư vấn giao tiếp và giải tỏa xung đột vợ chồng.', 'completed', DATE_SUB(NOW(), INTERVAL 68 DAY)),
  (10, 2, 4, 26, 'online', NULL, 'Tham vấn giải tỏa lo âu trong môi trường làm việc mới.', 'pending', DATE_SUB(NOW(), INTERVAL 2 HOUR)),
  (11, 2, 3, 16, 'online', 'https://meet.google.com/shr-taml-011', 'Tham vấn phục hồi năng lượng tinh thần.', 'confirmed', DATE_SUB(NOW(), INTERVAL 1 DAY));

-- =============================================================================
-- 7. SEED PAYMENTS (Thanh toán đã paid trải dài trên các tháng)
-- =============================================================================
INSERT INTO `payments` (`id`, `appointment_id`, `amount`, `platform_fee`, `expert_earning`, `payment_method`, `status`, `paid_at`, `created_at`)
VALUES
  (1, 1, 600000.00, 90000.00, 510000.00, 'sandbox', 'paid', DATE_SUB(NOW(), INTERVAL 35 DAY), DATE_SUB(NOW(), INTERVAL 36 DAY)),
  (2, 2, 800000.00, 120000.00, 680000.00, 'sandbox', 'paid', DATE_SUB(NOW(), INTERVAL 20 DAY), DATE_SUB(NOW(), INTERVAL 21 DAY)),
  (3, 6, 600000.00, 90000.00, 510000.00, 'sandbox', 'paid', DATE_SUB(NOW(), INTERVAL 15 DAY), DATE_SUB(NOW(), INTERVAL 16 DAY)),
  (4, 7, 800000.00, 120000.00, 680000.00, 'sandbox', 'paid', DATE_SUB(NOW(), INTERVAL 50 DAY), DATE_SUB(NOW(), INTERVAL 51 DAY)),
  (5, 8, 800000.00, 120000.00, 680000.00, 'sandbox', 'paid', DATE_SUB(NOW(), INTERVAL 80 DAY), DATE_SUB(NOW(), INTERVAL 81 DAY)),
  (6, 9, 600000.00, 90000.00, 510000.00, 'sandbox', 'paid', DATE_SUB(NOW(), INTERVAL 65 DAY), DATE_SUB(NOW(), INTERVAL 66 DAY)),
  (7, 11, 800000.00, 120000.00, 680000.00, 'sandbox', 'paid', DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY));

-- =============================================================================
-- 8. SEED REVIEWS (Cho các lịch hẹn đã completed)
-- =============================================================================
INSERT INTO `reviews` (`id`, `appointment_id`, `customer_user_id`, `expert_user_id`, `rating`, `comment`, `created_at`)
VALUES
  (1, 1, 2, 4, 5, 'Chuyên gia Đoàn Hương rất tận tâm, lắng nghe thấu cảm và giúp tôi gỡ rối nhiều nút thắt tâm lý trong hôn nhân.', DATE_SUB(NOW(), INTERVAL 34 DAY)),
  (2, 2, 2, 3, 5, 'Thầy Jean Noel rất sâu sắc. Góc nhìn phân tâm học giúp tôi hiểu rõ nguồn cơn căn nguyên của những cơn hoảng sợ lo âu.', DATE_SUB(NOW(), INTERVAL 19 DAY)),
  (3, 7, 2, 3, 5, 'Thầy Jean Noel rất tận tâm, phân tích tâm lý sâu sắc và hỗ trợ tôi vượt qua sang chấn.', DATE_SUB(NOW(), INTERVAL 49 DAY)),
  (4, 9, 2, 4, 4, 'Chị Hương rất chu đáo, gợi mở nhiều góc nhìn thấu hiểu trong mối quan hệ gia đình.', DATE_SUB(NOW(), INTERVAL 64 DAY));

-- =============================================================================
-- 9. SEED POSTS (Tin hoạt động & Chuyên đề lấy từ bản gốc, text thuần, kèm 1-2 bài pending demo)
-- =============================================================================
INSERT INTO `posts` (`id`, `author_id`, `title`, `category`, `summary`, `content`, `cover_image`, `status`, `reviewed_by`, `reviewed_at`, `rejection_reason`, `created_at`)
VALUES
  -- Tin hoạt động 1
  (1, 1, 'Thông báo lịch nghỉ lễ Quốc Khánh 2/9', 'activity',
   'Thông báo lịch nghỉ lễ Quốc Khánh từ Chủ Nhật đến hết thứ Tư...',
   'Thân gửi Quý Khách hàng, Quý Đối tác!

Xin thông báo đến Quý Khách hàng, Quý Đối tác lịch nghỉ lễ như sau:
– Thời gian nghỉ lễ Quốc Khánh từ: Chủ Nhật, ngày 30/08/2026 đến hết thứ Tư, ngày 02/09/2026.
– Hoạt động trở lại: Thứ Năm, ngày 03/09/2026.

Trong thời gian trên, nếu cần hỗ trợ khẩn cấp, Quý khách vui lòng gửi lời nhắn qua email share@sharevn.org.
Chúc Quý khách một kỳ nghỉ an lành!',
   'images/anh-ktdt20240501083015-350x220.jpg', 'approved', 1, DATE_SUB(NOW(), INTERVAL 45 DAY), NULL, DATE_SUB(NOW(), INTERVAL 46 DAY)),

  -- Tin hoạt động 2
  (2, 1, 'Thông báo lịch nghỉ Lễ 30/4 – 1/5', 'activity',
   'Thông báo lịch nghỉ lễ 30/4 – 1/5 từ thứ Năm đến hết Chủ Nhật...',
   'Thân gửi Quý khách hàng, Quý Đối tác!

Xin thông báo đến Quý khách hàng, Quý Đối tác lịch nghỉ lễ 30/4 - 1/5:
– Thời gian nghỉ lễ từ thứ Năm, ngày 30/04/2026 đến hết Chủ Nhật ngày 03/05/2026.
– Hoạt động trở lại: thứ Hai, ngày 04/05/2026.

Chúc Quý khách và gia đình có những ngày nghỉ sum vầy và ấm áp.',
   'images/nam202430415duocnghimayng-1775733253888-1775857498923746735317-0-0-488-781-crop-1775857512786626300427-350x220.png', 'approved', 1, DATE_SUB(NOW(), INTERVAL 160 DAY), NULL, DATE_SUB(NOW(), INTERVAL 161 DAY)),

  -- Tin hoạt động 3
  (3, 1, 'Thông báo lịch nghỉ lễ Giỗ Tổ Hùng Vương', 'activity',
   'Thông báo lịch nghỉ lễ Giỗ Tổ Hùng Vương từ Chủ Nhật đến hết Thứ Hai...',
   'Thân gửi Quý khách hàng, Quý Đối tác!

Xin thông báo lịch nghỉ lễ Giỗ Tổ từ: Chủ Nhật, ngày 26/04/2026 đến hết Thứ Hai ngày 27/04/2026.
– Hoạt động trở lại: Thứ Ba, ngày 28/04/2026.

SHARE xin gửi lời chúc sức khoẻ và bình an tới toàn thể quý thân chủ và đối tác.',
   'images/z7758922631856_b478e7c24a576dcbd0346ed2ffd5a1a3-350x220.jpg', 'approved', 1, DATE_SUB(NOW(), INTERVAL 170 DAY), NULL, DATE_SUB(NOW(), INTERVAL 171 DAY)),

  -- Bài viết chuyên đề 1
  (4, 1, 'Cha mẹ cần xây dựng lòng tin với trẻ vị thành niên', 'topic',
   'Làm bạn với các con để hiểu tâm tư nguyện vọng lứa tuổi dậy thì...',
   'Làm bạn với các con để hiểu tâm tư nguyện vọng.

Một trong những vấn đề được nhiều phụ huynh quan tâm là làm thế nào để có thể nói chuyện và giữ sợi dây kết nối khi con cái bắt đầu bước vào lứa tuổi dậy thì. PGS. TS Nguyễn Thị Phương Hoa cho biết, ở tầm tuổi này, trẻ rất nhạy cảm với việc bị kiểm soát và cần được cha mẹ tin cậy, tôn trọng không gian cá nhân.

Lời nhắn từ Chuyên gia SHARE: Mọi khó khăn tâm lý đều có thể thấu cảm và chuyển hóa khi bạn được lắng nghe trong một môi trường an toàn và bảo mật. Đừng ngần ngại liên hệ với chúng tôi để nhận sự hỗ trợ kịp thời.',
   'images/Tu-van-tam-ly-cha-me-va-con-cai-350x220.jpg', 'approved', 1, DATE_SUB(NOW(), INTERVAL 70 DAY), NULL, DATE_SUB(NOW(), INTERVAL 71 DAY)),

  -- Bài viết chuyên đề 2
  (5, 1, 'Dấu hiệu của hôn nhân độc hại', 'topic',
   'Nếu không nhận ra cuộc hôn nhân tiêu cực, bạn sẽ dần kiệt quệ cảm xúc...',
   'Nếu không nhận ra cuộc hôn nhân đang đi theo hướng độc hại, vợ chồng không thể tìm ra giải pháp để cải thiện hoặc chẳng biết khi nào nên chấm dứt.

Thái độ khinh miệt, coi thường, thao túng tâm lý (gaslighting) và thiếu sự an toàn cảm xúc là những dấu hiệu cảnh báo nghiêm trọng trong một mối quan hệ hôn nhân cần được can thiệp kịp thời.',
   'images/Tu-van-tam-ly-hon-nhan-doc-hai-350x220.jpg', 'approved', 1, DATE_SUB(NOW(), INTERVAL 80 DAY), NULL, DATE_SUB(NOW(), INTERVAL 81 DAY)),

  -- Bài viết chuyên đề 3
  (6, 1, 'Cách chọn bạn đời hoàn hảo cho sự nghiệp', 'topic',
   'Đối với một người tham vọng, kiểu bạn đời nào sẽ phù hợp nhất?...',
   'Đối với một người tham vọng, đặt mục tiêu phấn đấu sự nghiệp, kiểu người bạn đời nào sẽ phù hợp nhất?

Nghiên cứu từ ĐH Washington đã chỉ ra rằng người có tính chu đáo, hỗ trợ tinh thần và tôn trọng mục tiêu của đối phương giúp cả hai phát triển bền vững hơn trong công việc và hạnh phúc gia đình.',
   'images/Tu-van-tam-ly-chon-ban-doi-350x220.jpg', 'approved', 1, DATE_SUB(NOW(), INTERVAL 90 DAY), NULL, DATE_SUB(NOW(), INTERVAL 91 DAY)),

  -- Bài viết chuyên đề 4
  (7, 1, 'Hiệu ứng Romeo & Juliet giải thích vì sao càng bị ngăn cấm càng cố làm', 'topic',
   'Khi sự lựa chọn tự do bị đe dọa, con người có xu hướng bám víu và kháng cự...',
   'Khi sự lựa chọn tự do có hạn hay bị đe dọa, thì nhu cầu giữ lại sự tự do cho mình khiến chúng ta thèm muốn lựa chọn đó hơn rất nhiều so với trước đây.

Đây là một cơ chế tâm lý phòng vệ tự nhiên giải thích các xung đột tình cảm tuổi dậy thì và các hành vi chống đối ở trẻ vị thành niên.',
   'images/Tu-van-tam-ly-hieu-ung-Romeo-va-Juliet-350x220.jpg', 'approved', 1, DATE_SUB(NOW(), INTERVAL 100 DAY), NULL, DATE_SUB(NOW(), INTERVAL 101 DAY)),

  -- Bài viết demo chờ duyệt (pending) của chuyên gia 4
  (8, 4, 'Nhận diện sớm các dấu hiệu trầm cảm sau sinh ở phụ nữ', 'topic',
   'Trầm cảm sau sinh không phải là sự yếu đuối mà là một bệnh lý cần được hỗ trợ...',
   'Trầm cảm sau sinh là một vấn đề sức khỏe tâm thần phổ biến nhưng thường bị xem nhẹ do quan niệm sai lầm của gia đình và xã hội.

Người mẹ sau sinh trải qua sự xáo trộn hormone mạnh mẽ kết hợp cùng áp lực chăm sóc trẻ sơ sinh, thiếu ngủ và cảm giác cô đơn. Nhận diện sớm các dấu hiệu như buồn bã vô cớ, mất kết nối với con và lo âu quá mức sẽ giúp người mẹ nhận được sự hỗ trợ trị liệu kịp thời.',
   'images/Tu-van-tam-ly-chuyen-hoa-cam-xuc-ve-tinh-yeu-1-350x220.png', 'pending', NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 2 DAY)),

  -- Bài viết demo chờ duyệt thứ 2 (pending) của chuyên gia 3
  (9, 3, 'Kỹ năng lắng nghe thấu cảm trong gia đình', 'topic',
   'Lắng nghe thấu cảm là chiếc cầu nối hàn gắn những rạn nứt cảm xúc...',
   'Lắng nghe trong gia đình không chỉ là tiếp nhận thông tin mà là thấu hiểu những cảm xúc ẩn sau lời nói. Khi người thân cảm thấy được lắng nghe mà không bị phán xét, sự an toàn cảm xúc sẽ giúp giải tỏa xung đột và tăng cường sự gắn kết.',
   'images/Tu-van-tam-ly-cha-me-va-con-cai-350x220.jpg', 'pending', NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 1 DAY)),

  -- Bài viết của khách hàng ở trạng thái bị từ chối kèm lý do (demo rejection_reason)
  (10, 2, 'Trải nghiệm vượt qua áp lực đồng trang lứa của người trẻ', 'topic',
   'Chia sẻ hành trình của một người trẻ từng rơi vào vòng xoáy so sánh bản thân...',
   'Là một người trẻ từng rơi vào vòng xoáy so sánh bản thân với bạn bè đồng trang lứa trên mạng xã hội, tôi từng cảm thấy kiệt sức và bế tắc. Mỗi khi lướt mạng thấy thành công của người khác, cảm giác tự ti và lo âu lại dâng trào. Tôi nhận ra rằng việc tìm kiếm sự công nhận từ bên ngoài không mang lại bình an nội tại, mà cần học cách bao dung với chính mình.',
   NULL, 'rejected', 1, DATE_SUB(NOW(), INTERVAL 1 DAY), 'Nội dung chia sẻ mang tính trải nghiệm cá nhân, cần bổ sung thêm các phân tích tâm lý học hoặc tham khảo ý kiến chuyên môn trước khi xuất bản.', DATE_SUB(NOW(), INTERVAL 3 DAY)),

  -- Bài viết của chuyên gia ở trạng thái chờ duyệt (demo pending)
  (11, 4, 'Chăm sóc sức khỏe tinh thần cho học sinh mùa thi cử', 'topic',
   'Áp lực học tập và kỳ thi có thể gây ra những rối loạn tâm lý lo âu học đường...',
   'Mùa thi cử là giai đoạn căng thẳng đối với cả học sinh và các bậc phụ huynh. Việc duy trì nhịp sinh hoạt điều độ, cân bằng giữa học tập và thư giãn là chìa khóa để phòng tránh kiệt quệ cảm xúc (burnout). Phụ huynh cần đóng vai trò là điểm tựa an toàn, giảm bớt kỳ vọng áp đặt và khích lệ nỗ lực của con.',
   NULL, 'pending', NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 1 DAY));

-- =============================================================================
-- 10. SEED CONTACT_MESSAGES
-- =============================================================================
INSERT INTO `contact_messages` (`id`, `user_id`, `full_name`, `email`, `phone`, `subject`, `message`, `status`, `created_at`)
VALUES
  (1, NULL, 'Lê Thị Thu', 'lethithu@gmail.com', '0987654321', 'Hỏi về chi phí tham vấn cho trẻ tự kỷ', 'Tôi có con 4 tuổi nghi ngờ có biểu hiện chậm nói và giảm giao tiếp mắt. Xin hỏi trung tâm có lịch đánh giá vào cuối tuần không?', 'replied', DATE_SUB(NOW(), INTERVAL 10 DAY)),
  (2, 2, 'Nguyễn Văn An', 'khachhang@gmail.com', '0912345678', 'Tư vấn đăng ký khóa học tiền hôn nhân', 'Chào ban tư vấn, tôi và bạn gái dự định kết hôn vào cuối năm, muốn tìm hiểu về lớp học kỹ năng tiền hôn nhân tại trung tâm.', 'pending', DATE_SUB(NOW(), INTERVAL 1 DAY));

-- =============================================================================
-- 11. SEED ACTIVITY_LOGS
-- =============================================================================
INSERT INTO `activity_logs` (`id`, `user_id`, `action`, `details`, `ip_address`, `occurred_at`)
VALUES
  (1, 1, 'system_init', 'Khởi tạo cơ sở dữ liệu và nạp dữ liệu mẫu thành công', '127.0.0.1', DATE_SUB(NOW(), INTERVAL 90 DAY)),
  (2, 2, 'login', 'Khách hàng Nguyễn Văn An đăng nhập hệ thống', '127.0.0.1', DATE_SUB(NOW(), INTERVAL 1 DAY)),
  (3, 2, 'book_appointment', 'Đặt lịch hẹn thành công với chuyên gia TS. Nguyễn Thị Thu Hiền (Mã lịch: 4)', '127.0.0.1', DATE_SUB(NOW(), INTERVAL 1 DAY));
