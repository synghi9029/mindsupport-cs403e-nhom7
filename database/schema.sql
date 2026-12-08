-- =============================================================================
-- TRUNG TÂM TƯ VẤN - TRỊ LIỆU TÂM LÝ SHARE
-- DATABASE SCHEMA DDL (MySQL 8.0+ / MariaDB 10.4+)
-- =============================================================================
-- GHI CHÚ: Script này sẽ DROP và TẠO LẠI toàn bộ 11 bảng dữ liệu.
-- Thực thi script này đồng nghĩa với việc RESET toàn bộ dữ liệu trong database 'tamly'.
-- =============================================================================

CREATE DATABASE IF NOT EXISTS `tamly` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE `tamly`;

SET FOREIGN_KEY_CHECKS = 0;

-- 1. Xóa các bảng theo thứ tự phụ thuộc khóa ngoại
DROP TABLE IF EXISTS `activity_logs`;

DROP TABLE IF EXISTS `contact_messages`;

DROP TABLE IF EXISTS `reviews`;

DROP TABLE IF EXISTS `payments`;

DROP TABLE IF EXISTS `appointments`;

DROP TABLE IF EXISTS `availability_slots`;

DROP TABLE IF EXISTS `posts`;

DROP TABLE IF EXISTS `expert_profiles`;

DROP TABLE IF EXISTS `customer_profiles`;

DROP TABLE IF EXISTS `system_settings`;

DROP TABLE IF EXISTS `users`;

SET FOREIGN_KEY_CHECKS = 1;

-- =============================================================================
-- 1. BẢNG USERS (Tài khoản người dùng chung: Khách hàng, Chuyên gia, Admin)
-- =============================================================================
CREATE TABLE `users` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `email` VARCHAR(255) NOT NULL UNIQUE,
    `password_hash` VARCHAR(255) NOT NULL,
    `role` ENUM('customer', 'expert', 'admin') NOT NULL DEFAULT 'customer',
    `status` ENUM('active', 'locked') NOT NULL DEFAULT 'active',
    `full_name` VARCHAR(150) NOT NULL,
    `phone` VARCHAR(20) NULL,
    `avatar_url` VARCHAR(255) NULL,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX `idx_users_role_status` (`role`, `status`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- =============================================================================
-- 2. BẢNG CUSTOMER_PROFILES (Hồ sơ cá nhân khách hàng)
-- =============================================================================
CREATE TABLE `customer_profiles` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL UNIQUE,
    `date_of_birth` DATE NULL,
    `gender` ENUM('male', 'female', 'other') NULL,
    `address` VARCHAR(255) NULL,
    `bio` TEXT NULL,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_customer_profiles_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- =============================================================================
-- 3. BẢNG EXPERT_PROFILES (Hồ sơ chuyên môn chuyên gia)
-- =============================================================================
CREATE TABLE `expert_profiles` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL UNIQUE,
    `specialty` VARCHAR(255) NOT NULL,
    `experience_years` INT NOT NULL DEFAULT 0,
    `bio` TEXT NULL,
    `qualifications` TEXT NULL,
    `price_per_session` DECIMAL(12, 2) NOT NULL DEFAULT 500000.00,
    `approval_status` ENUM(
        'pending',
        'approved',
        'rejected'
    ) NOT NULL DEFAULT 'pending',
    `rejection_reason` VARCHAR(500) NULL,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_expert_profiles_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    INDEX `idx_expert_approval` (`approval_status`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- =============================================================================
-- 4. BẢNG AVAILABILITY_SLOTS (Khung giờ làm việc của chuyên gia)
-- =============================================================================
CREATE TABLE `availability_slots` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `expert_user_id` INT NOT NULL,
    `start_at` DATETIME NOT NULL,
    `end_at` DATETIME NOT NULL,
    `status` ENUM(
        'available',
        'booked',
        'locked'
    ) NOT NULL DEFAULT 'available',
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `chk_slot_time` CHECK (`end_at` > `start_at`),
    CONSTRAINT `fk_slots_expert` FOREIGN KEY (`expert_user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    INDEX `idx_slots_expert_start` (`expert_user_id`, `start_at`),
    INDEX `idx_slots_status` (`status`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- =============================================================================
-- 5. BẢNG APPOINTMENTS (Lịch hẹn tham vấn tâm lý)
-- =============================================================================
CREATE TABLE `appointments` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `customer_user_id` INT NOT NULL,
    `expert_user_id` INT NOT NULL,
    `slot_id` INT NOT NULL,
    `service_type` ENUM('offline', 'online') NOT NULL DEFAULT 'online',
    `meeting_link` VARCHAR(500) NULL,
    `note` TEXT NULL,
    `status` ENUM(
        'pending',
        'confirmed',
        'completed',
        'cancelled'
    ) NOT NULL DEFAULT 'pending',
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_app_customer` FOREIGN KEY (`customer_user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `fk_app_expert` FOREIGN KEY (`expert_user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `fk_app_slot` FOREIGN KEY (`slot_id`) REFERENCES `availability_slots` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    INDEX `idx_app_expert_status` (`expert_user_id`, `status`),
    INDEX `idx_app_customer_status` (`customer_user_id`, `status`),
    INDEX `idx_app_slot` (`slot_id`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- =============================================================================
-- 6. BẢNG PAYMENTS (Thanh toán phí tham vấn - Sandbox)
-- =============================================================================
CREATE TABLE `payments` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `appointment_id` INT NOT NULL UNIQUE,
    `amount` DECIMAL(12, 2) NOT NULL,
    `platform_fee` DECIMAL(12, 2) NOT NULL,
    `expert_earning` DECIMAL(12, 2) NOT NULL,
    `payment_method` ENUM(
        'sandbox',
        'bank_transfer',
        'momo',
        'vnpay'
    ) NOT NULL DEFAULT 'sandbox',
    `status` ENUM(
        'pending',
        'paid',
        'failed',
        'refunded'
    ) NOT NULL DEFAULT 'pending',
    `paid_at` DATETIME NULL,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_payments_app` FOREIGN KEY (`appointment_id`) REFERENCES `appointments` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    INDEX `idx_payments_paid_at` (`paid_at`, `status`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- =============================================================================
-- 7. BẢNG REVIEWS (Đánh giá chuyên gia từ khách hàng)
-- =============================================================================
CREATE TABLE `reviews` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `appointment_id` INT NOT NULL UNIQUE,
    `customer_user_id` INT NOT NULL,
    `expert_user_id` INT NOT NULL,
    `rating` TINYINT NOT NULL,
    `comment` TEXT NULL,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `chk_review_rating` CHECK (`rating` BETWEEN 1 AND 5),
    CONSTRAINT `fk_reviews_app` FOREIGN KEY (`appointment_id`) REFERENCES `appointments` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `fk_reviews_customer` FOREIGN KEY (`customer_user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `fk_reviews_expert` FOREIGN KEY (`expert_user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    INDEX `idx_reviews_expert_rating` (`expert_user_id`, `rating`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- =============================================================================
-- 8. BẢNG POSTS (Tin hoạt động & Bài viết chuyên đề)
-- =============================================================================
CREATE TABLE `posts` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `author_id` INT NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `category` ENUM('activity', 'topic') NOT NULL,
    `summary` TEXT NULL,
    `content` LONGTEXT NOT NULL,
    `cover_image` VARCHAR(255) NULL,
    `status` ENUM(
        'pending',
        'approved',
        'rejected'
    ) NOT NULL DEFAULT 'pending',
    `reviewed_by` INT NULL,
    `reviewed_at` DATETIME NULL,
    `rejection_reason` VARCHAR(500) NULL,
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_posts_author` FOREIGN KEY (`author_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `fk_posts_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
    INDEX `idx_posts_status_category` (`status`, `category`),
    INDEX `idx_posts_author` (`author_id`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- =============================================================================
-- 9. BẢNG CONTACT_MESSAGES (Tin nhắn liên hệ từ khách)
-- =============================================================================
CREATE TABLE `contact_messages` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NULL,
    `full_name` VARCHAR(150) NOT NULL,
    `email` VARCHAR(255) NOT NULL,
    `phone` VARCHAR(20) NULL,
    `subject` VARCHAR(255) NULL,
    `message` TEXT NOT NULL,
    `status` ENUM('pending', 'replied') NOT NULL DEFAULT 'pending',
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_contact_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
    INDEX `idx_contact_status` (`status`, `created_at`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- =============================================================================
-- 10. BẢNG SYSTEM_SETTINGS (Cài đặt cấu hình hệ thống)
-- =============================================================================
CREATE TABLE `system_settings` (
    `setting_key` VARCHAR(100) NOT NULL PRIMARY KEY,
    `setting_value` TEXT NOT NULL,
    `description` VARCHAR(255) NULL,
    `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- =============================================================================
-- 11. BẢNG ACTIVITY_LOGS (Nhật ký kiểm toán hệ thống)
-- =============================================================================
CREATE TABLE `activity_logs` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NULL,
    `action` VARCHAR(100) NOT NULL,
    `details` TEXT NULL,
    `ip_address` VARCHAR(45) NULL,
    `occurred_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_logs_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
    INDEX `idx_logs_user_occurred` (`user_id`, `occurred_at`),
    INDEX `idx_logs_action` (`action`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;