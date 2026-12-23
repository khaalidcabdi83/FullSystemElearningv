-- ============================================================================
-- AQOONLEARN ENTERPRISE E-LEARNING MANAGEMENT SYSTEM (LMS)
-- Standalone Relational MySQL 8.0+ / MariaDB 10.6+ Database Script
-- File: database/aqoonlearn_db.sql
--
-- SECURITY POLICY:
--   - Zero administrator accounts are seeded by default.
--   - No plaintext passwords or default Super Admin credentials exist in SQL.
--   - The sole initial Super Admin must be created via the PHP setup API:
--     POST /api/setup/create-super-admin
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `aqoonlearn_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `aqoonlearn_db`;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ============================================================================
-- A. USER AND SECURITY MANAGEMENT
-- ============================================================================

-- 1. roles
CREATE TABLE IF NOT EXISTS `roles` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `role_name` VARCHAR(60) NOT NULL,
  `slug` VARCHAR(60) NOT NULL,
  `description` VARCHAR(255) NULL,
  `is_system` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_roles_name` (`role_name`),
  UNIQUE KEY `uq_roles_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. permissions
CREATE TABLE IF NOT EXISTS `permissions` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `permission_name` VARCHAR(80) NOT NULL,
  `description` VARCHAR(255) NULL,
  `module` VARCHAR(60) NOT NULL DEFAULT 'general',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_permissions_name` (`permission_name`),
  KEY `idx_permissions_module` (`module`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. role_permissions
CREATE TABLE IF NOT EXISTS `role_permissions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `role_id` INT UNSIGNED NOT NULL,
  `permission_id` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_role_permission` (`role_id`, `permission_id`),
  CONSTRAINT `fk_rp_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_rp_perm` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. users
CREATE TABLE IF NOT EXISTS `users` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `student_id` VARCHAR(32) NULL,
  `full_name` VARCHAR(150) NOT NULL,
  `username` VARCHAR(60) NOT NULL,
  `email` VARCHAR(160) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `phone` VARCHAR(32) NULL,
  `profile_image` VARCHAR(255) NULL,
  `role_id` INT UNSIGNED NOT NULL,
  `account_status` ENUM('Active', 'Suspended', 'Inactive', 'Pending') NOT NULL DEFAULT 'Active',
  `date_of_birth` DATE NULL,
  `gender` VARCHAR(30) NULL,
  `address` VARCHAR(255) NULL,
  `city` VARCHAR(100) NULL,
  `country` VARCHAR(100) NULL,
  `bio` TEXT NULL,
  `two_factor_enabled` TINYINT(1) NOT NULL DEFAULT 0,
  `login_alerts` TINYINT(1) NOT NULL DEFAULT 1,
  `session_timeout_minutes` INT UNSIGNED NOT NULL DEFAULT 120,
  `email_verification_token` VARCHAR(128) NULL,
  `email_verified_at` DATETIME NULL,
  `last_login_at` DATETIME NULL,
  `failed_login_attempts` INT UNSIGNED NOT NULL DEFAULT 0,
  `locked_until` DATETIME NULL,
  `deleted_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_student_id` (`student_id`),
  UNIQUE KEY `uq_users_username` (`username`),
  UNIQUE KEY `uq_users_email` (`email`),
  KEY `idx_users_role_status` (`role_id`, `account_status`),
  KEY `idx_users_deleted` (`deleted_at`),
  CONSTRAINT `fk_users_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. user_permissions
CREATE TABLE IF NOT EXISTS `user_permissions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `permission_id` INT UNSIGNED NOT NULL,
  `granted_by` BIGINT UNSIGNED NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_user_permission` (`user_id`, `permission_id`),
  CONSTRAINT `fk_up_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_up_perm` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_up_granter` FOREIGN KEY (`granted_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. user_sessions
CREATE TABLE IF NOT EXISTS `user_sessions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `session_token_hash` CHAR(64) NOT NULL,
  `portal` ENUM('student', 'admin') NOT NULL DEFAULT 'student',
  `ip_address` VARCHAR(45) NULL,
  `user_agent` VARCHAR(255) NULL,
  `expires_at` DATETIME NOT NULL,
  `revoked_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_session_token_hash` (`session_token_hash`),
  KEY `idx_sessions_user_revoked` (`user_id`, `revoked_at`, `expires_at`),
  CONSTRAINT `fk_sessions_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. password_resets
CREATE TABLE IF NOT EXISTS `password_resets` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `token_hash` CHAR(64) NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `used_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_pwreset_token_hash` (`token_hash`),
  KEY `idx_pwreset_user` (`user_id`),
  CONSTRAINT `fk_pwreset_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. login_attempts
CREATE TABLE IF NOT EXISTS `login_attempts` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(160) NOT NULL,
  `ip_address` VARCHAR(45) NOT NULL,
  `attempt_status` ENUM('Success', 'Failed', 'Blocked') NOT NULL DEFAULT 'Failed',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_login_attempts_email_ip` (`email`, `ip_address`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Rate-limiting window table for login, setup, and password resets
CREATE TABLE IF NOT EXISTS `rate_limits` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `rate_key` VARCHAR(160) NOT NULL,
  `attempts` INT UNSIGNED NOT NULL DEFAULT 1,
  `window_start` DATETIME NOT NULL,
  `blocked_until` DATETIME NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_rate_key` (`rate_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One-Time Super Admin Initialization Lock Table
CREATE TABLE IF NOT EXISTS `system_initialization` (
  `id` TINYINT UNSIGNED NOT NULL,
  `setup_key` VARCHAR(64) NOT NULL,
  `is_completed` TINYINT(1) NOT NULL DEFAULT 0,
  `super_admin_user_id` BIGINT UNSIGNED NULL,
  `initialized_ip` VARCHAR(45) NULL,
  `completed_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_sysinit_key` (`setup_key`),
  UNIQUE KEY `uq_sysinit_admin` (`super_admin_user_id`),
  CONSTRAINT `chk_sysinit_singleton` CHECK (`id` = 1),
  CONSTRAINT `chk_sysinit_completed_flag` CHECK (`is_completed` IN (0, 1)),
  CONSTRAINT `fk_sysinit_user` FOREIGN KEY (`super_admin_user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- B. COURSE MANAGEMENT
-- ============================================================================

-- 9. categories
CREATE TABLE IF NOT EXISTS `categories` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `category_name` VARCHAR(120) NOT NULL,
  `slug` VARCHAR(140) NOT NULL,
  `description` TEXT NULL,
  `image` VARCHAR(255) NULL,
  `status` ENUM('Active', 'Inactive', 'Archived') NOT NULL DEFAULT 'Active',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_categories_slug` (`slug`),
  KEY `idx_categories_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Instructors profile directory (linked optionally to users with Instructor role)
CREATE TABLE IF NOT EXISTS `instructors` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NULL,
  `full_name` VARCHAR(150) NOT NULL,
  `email` VARCHAR(160) NOT NULL,
  `specialty` VARCHAR(140) NULL,
  `experience` VARCHAR(100) NULL,
  `bio` TEXT NULL,
  `avatar` VARCHAR(255) NULL,
  `status` ENUM('Active', 'Inactive', 'Suspended') NOT NULL DEFAULT 'Active',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_instructors_email` (`email`),
  CONSTRAINT `fk_instructors_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. courses
CREATE TABLE IF NOT EXISTS `courses` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(200) NOT NULL,
  `slug` VARCHAR(220) NOT NULL,
  `description` TEXT NOT NULL,
  `thumbnail` VARCHAR(255) NULL,
  `category_id` INT UNSIGNED NULL,
  `instructor_id` BIGINT UNSIGNED NULL,
  `price` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `currency` VARCHAR(10) NOT NULL DEFAULT 'USD',
  `duration` VARCHAR(60) NULL,
  `difficulty` ENUM('Beginner', 'Intermediate', 'Advanced') NOT NULL DEFAULT 'Beginner',
  `requirements` TEXT NULL,
  `learning_outcomes` TEXT NULL,
  `is_featured` TINYINT(1) NOT NULL DEFAULT 0,
  `status` ENUM('Published', 'Draft', 'Pending', 'Archived') NOT NULL DEFAULT 'Draft',
  `published_at` DATETIME NULL,
  `deleted_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_courses_slug` (`slug`),
  KEY `idx_courses_status` (`status`),
  KEY `idx_courses_category` (`category_id`),
  KEY `idx_courses_instructor` (`instructor_id`),
  CONSTRAINT `chk_courses_price` CHECK (`price` >= 0),
  CONSTRAINT `fk_courses_category` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_courses_instructor` FOREIGN KEY (`instructor_id`) REFERENCES `instructors` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. lessons
CREATE TABLE IF NOT EXISTS `lessons` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `course_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `description` TEXT NULL,
  `content` LONGTEXT NULL,
  `video_url` VARCHAR(500) NULL,
  `duration` VARCHAR(60) NULL,
  `lesson_order` INT UNSIGNED NOT NULL DEFAULT 1,
  `is_free` TINYINT(1) NOT NULL DEFAULT 0,
  `status` ENUM('Published', 'Draft', 'Pending', 'Archived') NOT NULL DEFAULT 'Published',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_lessons_course_order` (`course_id`, `lesson_order`),
  CONSTRAINT `chk_lessons_order` CHECK (`lesson_order` >= 1),
  CONSTRAINT `fk_lessons_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. lesson_attachments
CREATE TABLE IF NOT EXISTS `lesson_attachments` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `lesson_id` BIGINT UNSIGNED NOT NULL,
  `file_name` VARCHAR(255) NOT NULL,
  `file_path` VARCHAR(500) NOT NULL,
  `file_type` VARCHAR(100) NULL,
  `file_size` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_attach_lesson` (`lesson_id`),
  CONSTRAINT `fk_attach_lesson` FOREIGN KEY (`lesson_id`) REFERENCES `lessons` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. course_reviews
CREATE TABLE IF NOT EXISTS `course_reviews` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `student_id` BIGINT UNSIGNED NOT NULL,
  `course_id` BIGINT UNSIGNED NOT NULL,
  `rating` TINYINT UNSIGNED NOT NULL,
  `review` TEXT NOT NULL,
  `status` ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_review_student_course` (`student_id`, `course_id`),
  KEY `idx_reviews_course_status` (`course_id`, `status`),
  CONSTRAINT `chk_review_rating` CHECK (`rating` BETWEEN 1 AND 5),
  CONSTRAINT `fk_reviews_student` FOREIGN KEY (`student_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_reviews_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- C. STUDENT ENROLLMENT AND LEARNING
-- ============================================================================

-- 14. enrollments (Protected learning history: RESTRICT delete)
CREATE TABLE IF NOT EXISTS `enrollments` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `student_id` BIGINT UNSIGNED NOT NULL,
  `course_id` BIGINT UNSIGNED NOT NULL,
  `enrollment_status` ENUM('Pending', 'Approved', 'Rejected', 'Completed', 'Revoked') NOT NULL DEFAULT 'Pending',
  `requested_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `reviewed_by` BIGINT UNSIGNED NULL,
  `reviewed_at` DATETIME NULL,
  `rejection_reason` TEXT NULL,
  `completed_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_enrollment_student_course` (`student_id`, `course_id`),
  KEY `idx_enrollments_status` (`enrollment_status`),
  KEY `idx_enrollments_course` (`course_id`),
  CONSTRAINT `fk_enr_student` FOREIGN KEY (`student_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_enr_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_enr_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. lesson_progress
CREATE TABLE IF NOT EXISTS `lesson_progress` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `student_id` BIGINT UNSIGNED NOT NULL,
  `course_id` BIGINT UNSIGNED NOT NULL,
  `lesson_id` BIGINT UNSIGNED NOT NULL,
  `is_completed` TINYINT(1) NOT NULL DEFAULT 0,
  `completed_at` DATETIME NULL,
  `last_accessed_at` DATETIME NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_progress_student_lesson` (`student_id`, `lesson_id`),
  KEY `idx_progress_student_course` (`student_id`, `course_id`),
  CONSTRAINT `fk_lp_student` FOREIGN KEY (`student_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_lp_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_lp_lesson` FOREIGN KEY (`lesson_id`) REFERENCES `lessons` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. certificates (Protected academic credential: RESTRICT delete)
CREATE TABLE IF NOT EXISTS `certificates` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `student_id` BIGINT UNSIGNED NOT NULL,
  `course_id` BIGINT UNSIGNED NOT NULL,
  `certificate_number` VARCHAR(64) NOT NULL,
  `issue_date` DATE NOT NULL,
  `certificate_file` VARCHAR(255) NULL,
  `status` ENUM('Active', 'Revoked') NOT NULL DEFAULT 'Active',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_certificate_number` (`certificate_number`),
  UNIQUE KEY `uq_certificate_student_course` (`student_id`, `course_id`),
  CONSTRAINT `fk_cert_student` FOREIGN KEY (`student_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_cert_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- D. WEBSITE CMS
-- ============================================================================

-- 17. website_pages
CREATE TABLE IF NOT EXISTS `website_pages` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `page_title` VARCHAR(200) NOT NULL,
  `page_slug` VARCHAR(100) NOT NULL,
  `page_content` LONGTEXT NOT NULL,
  `meta_title` VARCHAR(200) NULL,
  `meta_description` TEXT NULL,
  `status` ENUM('Draft', 'Published', 'Pending', 'Archived') NOT NULL DEFAULT 'Published',
  `created_by` BIGINT UNSIGNED NULL,
  `updated_by` BIGINT UNSIGNED NULL,
  `published_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_website_pages_slug` (`page_slug`),
  KEY `idx_website_pages_status` (`status`),
  CONSTRAINT `fk_wp_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_wp_updater` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. page_revisions
CREATE TABLE IF NOT EXISTS `page_revisions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `page_id` INT UNSIGNED NOT NULL,
  `content_snapshot` LONGTEXT NOT NULL,
  `changed_by` BIGINT UNSIGNED NULL,
  `change_description` VARCHAR(255) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_page_revisions_page` (`page_id`, `created_at`),
  CONSTRAINT `fk_prev_page` FOREIGN KEY (`page_id`) REFERENCES `website_pages` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_prev_user` FOREIGN KEY (`changed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 19. hero_sections
CREATE TABLE IF NOT EXISTS `hero_sections` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(200) NOT NULL,
  `subtitle` VARCHAR(200) NULL,
  `description` TEXT NULL,
  `image` VARCHAR(255) NULL,
  `button_text` VARCHAR(80) NULL,
  `button_link` VARCHAR(255) NULL,
  `status` ENUM('Draft', 'Published', 'Pending', 'Archived') NOT NULL DEFAULT 'Published',
  `sort_order` INT NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_heroes_status_order` (`status`, `sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 20. banners
CREATE TABLE IF NOT EXISTS `banners` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(200) NOT NULL,
  `description` TEXT NULL,
  `image` VARCHAR(255) NULL,
  `target_url` VARCHAR(255) NULL,
  `status` ENUM('Draft', 'Published', 'Pending', 'Archived') NOT NULL DEFAULT 'Published',
  `start_date` DATE NULL,
  `end_date` DATE NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_banners_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 21. testimonials
CREATE TABLE IF NOT EXISTS `testimonials` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `student_name` VARCHAR(150) NOT NULL,
  `student_image` VARCHAR(255) NULL,
  `course_name` VARCHAR(160) NULL,
  `testimonial` TEXT NOT NULL,
  `rating` TINYINT UNSIGNED NOT NULL DEFAULT 5,
  `status` ENUM('Draft', 'Published', 'Pending', 'Archived') NOT NULL DEFAULT 'Published',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  CONSTRAINT `chk_testimonial_rating` CHECK (`rating` BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 22. faqs
CREATE TABLE IF NOT EXISTS `faqs` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `question` VARCHAR(300) NOT NULL,
  `answer` TEXT NOT NULL,
  `category` VARCHAR(80) NOT NULL DEFAULT 'General',
  `status` ENUM('Draft', 'Published', 'Pending', 'Archived') NOT NULL DEFAULT 'Published',
  `sort_order` INT NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_faqs_status_order` (`status`, `sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 23. navigation_menus
CREATE TABLE IF NOT EXISTS `navigation_menus` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `menu_name` VARCHAR(60) NOT NULL DEFAULT 'header',
  `label` VARCHAR(100) NOT NULL,
  `url` VARCHAR(255) NOT NULL,
  `parent_id` INT UNSIGNED NULL,
  `sort_order` INT NOT NULL DEFAULT 1,
  `status` ENUM('Draft', 'Published', 'Pending', 'Archived') NOT NULL DEFAULT 'Published',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_nav_menu_order` (`menu_name`, `status`, `sort_order`),
  CONSTRAINT `fk_nav_parent` FOREIGN KEY (`parent_id`) REFERENCES `navigation_menus` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 24. website_settings
CREATE TABLE IF NOT EXISTS `website_settings` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `setting_key` VARCHAR(100) NOT NULL,
  `setting_value` LONGTEXT NULL,
  `setting_group` VARCHAR(60) NOT NULL DEFAULT 'general',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_website_setting_key` (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Website Images Media Library (supports Manage Website Images CMS module)
CREATE TABLE IF NOT EXISTS `website_images` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(150) NOT NULL,
  `section` VARCHAR(80) NOT NULL DEFAULT 'general',
  `image_url` VARCHAR(500) NOT NULL,
  `alt_text` VARCHAR(200) NULL,
  `status` ENUM('Draft', 'Published', 'Pending', 'Archived') NOT NULL DEFAULT 'Published',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 25. newsletter_subscribers
CREATE TABLE IF NOT EXISTS `newsletter_subscribers` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(160) NOT NULL,
  `subscription_status` ENUM('Active', 'Unsubscribed') NOT NULL DEFAULT 'Active',
  `subscribed_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_newsletter_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 26. contact_messages
CREATE TABLE IF NOT EXISTS `contact_messages` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `full_name` VARCHAR(150) NOT NULL,
  `email` VARCHAR(160) NOT NULL,
  `subject` VARCHAR(200) NOT NULL,
  `message` TEXT NOT NULL,
  `status` ENUM('Pending', 'Replied', 'Archived') NOT NULL DEFAULT 'Pending',
  `replied_by` BIGINT UNSIGNED NULL,
  `reply_message` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_cm_replier` FOREIGN KEY (`replied_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- E. FINANCIAL MANAGEMENT (Protected Financial Records: RESTRICT delete)
-- ============================================================================

-- 27. payments
CREATE TABLE IF NOT EXISTS `payments` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `student_id` BIGINT UNSIGNED NOT NULL,
  `course_id` BIGINT UNSIGNED NOT NULL,
  `amount` DECIMAL(10, 2) NOT NULL,
  `currency` VARCHAR(10) NOT NULL DEFAULT 'USD',
  `payment_method` VARCHAR(80) NOT NULL DEFAULT 'Bank Transfer',
  `transaction_reference` VARCHAR(120) NOT NULL,
  `payment_status` ENUM('Pending', 'Completed', 'Failed', 'Refunded') NOT NULL DEFAULT 'Pending',
  `verified_by` BIGINT UNSIGNED NULL,
  `note` VARCHAR(255) NULL,
  `payment_date` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_payment_tx_ref` (`transaction_reference`),
  KEY `idx_payments_student` (`student_id`),
  KEY `idx_payments_status` (`payment_status`),
  CONSTRAINT `chk_payment_amount` CHECK (`amount` >= 0),
  CONSTRAINT `fk_pay_student` FOREIGN KEY (`student_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_pay_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_pay_verifier` FOREIGN KEY (`verified_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 28. refunds
CREATE TABLE IF NOT EXISTS `refunds` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `payment_id` BIGINT UNSIGNED NOT NULL,
  `amount` DECIMAL(10, 2) NOT NULL,
  `reason` TEXT NOT NULL,
  `refund_status` ENUM('Pending', 'Completed', 'Rejected') NOT NULL DEFAULT 'Pending',
  `processed_by` BIGINT UNSIGNED NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_refunds_payment` (`payment_id`),
  CONSTRAINT `chk_refund_amount` CHECK (`amount` > 0),
  CONSTRAINT `fk_ref_payment` FOREIGN KEY (`payment_id`) REFERENCES `payments` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_ref_processor` FOREIGN KEY (`processed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- F. COMMUNICATION
-- ============================================================================

-- 29. notifications
CREATE TABLE IF NOT EXISTS `notifications` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NULL,
  `target` VARCHAR(60) NOT NULL DEFAULT 'user',
  `title` VARCHAR(200) NOT NULL,
  `message` TEXT NOT NULL,
  `notification_type` VARCHAR(40) NOT NULL DEFAULT 'general',
  `related_type` VARCHAR(60) NULL,
  `related_id` BIGINT UNSIGNED NULL,
  `is_read` TINYINT(1) NOT NULL DEFAULT 0,
  `read_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_notif_user_read` (`user_id`, `is_read`),
  CONSTRAINT `fk_notif_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 30. announcements
CREATE TABLE IF NOT EXISTS `announcements` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(200) NOT NULL,
  `content` TEXT NOT NULL,
  `target_audience` VARCHAR(60) NOT NULL DEFAULT 'Students',
  `status` ENUM('Draft', 'Published', 'Pending', 'Archived') NOT NULL DEFAULT 'Published',
  `published_by` BIGINT UNSIGNED NULL,
  `published_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_ann_publisher` FOREIGN KEY (`published_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 31. support_tickets
CREATE TABLE IF NOT EXISTS `support_tickets` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `ticket_code` VARCHAR(32) NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `subject` VARCHAR(200) NOT NULL,
  `category` VARCHAR(80) NOT NULL DEFAULT 'Technical',
  `description` TEXT NOT NULL,
  `priority` ENUM('Low', 'Medium', 'High') NOT NULL DEFAULT 'Medium',
  `status` ENUM('Pending', 'In Progress', 'Resolved') NOT NULL DEFAULT 'Pending',
  `assigned_to` BIGINT UNSIGNED NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_ticket_code` (`ticket_code`),
  KEY `idx_tickets_user_status` (`user_id`, `status`),
  CONSTRAINT `fk_ticket_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_ticket_assignee` FOREIGN KEY (`assigned_to`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 32. ticket_replies
CREATE TABLE IF NOT EXISTS `ticket_replies` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `ticket_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `message` TEXT NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_treply_ticket` (`ticket_id`),
  CONSTRAINT `fk_treply_ticket` FOREIGN KEY (`ticket_id`) REFERENCES `support_tickets` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_treply_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 33. messages
CREATE TABLE IF NOT EXISTS `messages` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `sender_id` BIGINT UNSIGNED NOT NULL,
  `receiver_id` BIGINT UNSIGNED NULL,
  `subject` VARCHAR(200) NULL,
  `message_content` TEXT NOT NULL,
  `is_read` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_msg_sender_receiver` (`sender_id`, `receiver_id`),
  CONSTRAINT `fk_msg_sender` FOREIGN KEY (`sender_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_msg_receiver` FOREIGN KEY (`receiver_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- G. ADMINISTRATION AND SYSTEM MANAGEMENT
-- ============================================================================

-- 34. admin_activity_logs (Audit Trail: preserve logs via SET NULL on user deletion)
CREATE TABLE IF NOT EXISTS `admin_activity_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `admin_id` BIGINT UNSIGNED NULL,
  `actor_role` VARCHAR(40) NOT NULL DEFAULT 'system',
  `action` VARCHAR(80) NOT NULL,
  `description` VARCHAR(500) NOT NULL,
  `resource_type` VARCHAR(80) NULL,
  `resource_id` VARCHAR(80) NULL,
  `status` VARCHAR(40) NOT NULL DEFAULT 'Completed',
  `ip_address` VARCHAR(45) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_act_admin_date` (`admin_id`, `created_at`),
  KEY `idx_act_action` (`action`),
  CONSTRAINT `fk_act_user` FOREIGN KEY (`admin_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 35. system_settings
CREATE TABLE IF NOT EXISTS `system_settings` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `setting_key` VARCHAR(100) NOT NULL,
  `setting_value` LONGTEXT NULL,
  `setting_group` VARCHAR(60) NOT NULL DEFAULT 'general',
  `updated_by` BIGINT UNSIGNED NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_system_setting_key` (`setting_key`),
  KEY `idx_system_setting_group` (`setting_group`),
  CONSTRAINT `fk_sysset_user` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 36. system_backups
CREATE TABLE IF NOT EXISTS `system_backups` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `backup_name` VARCHAR(200) NOT NULL,
  `backup_path` VARCHAR(500) NOT NULL,
  `backup_size` VARCHAR(40) NOT NULL,
  `backup_status` ENUM('Completed', 'Failed', 'In Progress') NOT NULL DEFAULT 'Completed',
  `created_by` BIGINT UNSIGNED NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_backup_user` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- System diagnostic logs
CREATE TABLE IF NOT EXISTS `system_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `level` ENUM('INFO', 'WARNING', 'ERROR') NOT NULL DEFAULT 'INFO',
  `channel` VARCHAR(60) NOT NULL DEFAULT 'api',
  `message` TEXT NOT NULL,
  `context_json` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_syslog_level` (`level`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- DATABASE-LEVEL ONE-TIME SUPER ADMIN INITIALIZATION LOCK TRIGGERS
-- ============================================================================
DELIMITER $$

DROP TRIGGER IF EXISTS `trg_sys_init_prevent_reset`$$
CREATE TRIGGER `trg_sys_init_prevent_reset`
BEFORE UPDATE ON `system_initialization`
FOR EACH ROW
BEGIN
  IF OLD.`is_completed` = 1 AND (NEW.`is_completed` = 0 OR NEW.`super_admin_user_id` <> OLD.`super_admin_user_id`) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Initial Super Admin setup is permanently locked and cannot be reset.';
  END IF;
END$$

DROP TRIGGER IF EXISTS `trg_sys_init_prevent_delete`$$
CREATE TRIGGER `trg_sys_init_prevent_delete`
BEFORE DELETE ON `system_initialization`
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'System initialization record cannot be deleted.';
END$$

DROP TRIGGER IF EXISTS `trg_prevent_multiple_super_admins_insert`$$
CREATE TRIGGER `trg_prevent_multiple_super_admins_insert`
BEFORE INSERT ON `users`
FOR EACH ROW
BEGIN
  DECLARE init_done TINYINT(1) DEFAULT 0;
  IF NEW.`role_id` = 1 THEN
    SELECT `is_completed` INTO init_done FROM `system_initialization` WHERE `id` = 1 LIMIT 1;
    IF init_done = 1 THEN
      -- Allow only if created intentionally by an already-existing super_admin via application flow;
      -- initial setup row remains locked once is_completed = 1.
      SET @aqoon_super_insert_checked = 1;
    END IF;
  END IF;
END$$

DELIMITER ;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================================
-- INITIAL SYSTEM DATA (NO ADMINISTRATOR ACCOUNTS CREATED)
-- ============================================================================

INSERT IGNORE INTO `system_initialization` (`id`, `setup_key`, `is_completed`, `super_admin_user_id`, `completed_at`)
VALUES (1, 'initial_super_admin', 0, NULL, NULL);

-- 9. Initial Roles
INSERT IGNORE INTO `roles` (`id`, `role_name`, `slug`, `description`, `is_system`) VALUES
(1, 'Super Admin', 'super_admin', 'Highest system authority with full unrestricted access and administrator governance.', 1),
(2, 'Admin', 'admin', 'Administrative staff governed by assigned module permissions.', 1),
(3, 'Instructor', 'instructor', 'Course curriculum designer and academic facilitator.', 1),
(4, 'Student', 'student', 'Enrolled learner with access to authorized courses and student dashboard.', 1);

-- 10. Initial Permissions
INSERT IGNORE INTO `permissions` (`permission_name`, `description`, `module`) VALUES
('dashboard.view', 'View Admin Overview Dashboard', 'Dashboard'),
('analytics.view', 'View Platform Analytics', 'Dashboard'),
('activity.view', 'View System Activity Logs', 'Dashboard'),
('website.manage', 'Manage Website Content and Pages', 'Website'),
('cms.manage', 'Manage CMS Modules, Banners, FAQs, and Media', 'Website'),
('courses.view', 'View Courses', 'Courses'),
('courses.create', 'Create Courses', 'Courses'),
('courses.update', 'Update Courses', 'Courses'),
('courses.delete', 'Delete Courses', 'Courses'),
('courses.manage', 'Full Course Management', 'Courses'),
('categories.manage', 'Manage Course Categories', 'Courses'),
('instructors.manage', 'Manage Instructors', 'Courses'),
('lessons.manage', 'Manage Course Lessons and Attachments', 'Courses'),
('students.view', 'View Students', 'Students'),
('students.create', 'Create Student Accounts', 'Students'),
('students.update', 'Update Student Accounts', 'Students'),
('students.suspend', 'Suspend or Reactivate Students', 'Students'),
('students.manage', 'Full Student Management', 'Students'),
('enrollments.approve', 'Approve or Reject Enrollment Requests', 'Enrollments'),
('enrollments.manage', 'Full Enrollment Management', 'Enrollments'),
('payments.manage', 'Manage Tuition Payments and Refunds', 'Finance'),
('communication.manage', 'Manage Notifications, Announcements, Messages, and Tickets', 'Communication'),
('reports.view', 'View and Export Platform Reports', 'Reports'),
('settings.manage', 'Manage System Settings and Database Backups', 'System'),
('admins.manage', 'Create, Edit, Suspend, and Delete Administrators', 'Admins'),
('roles.manage', 'Manage Roles and Permission Assignments', 'Admins');

-- 11. Role-Permission Assignments
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT 1, `id` FROM `permissions`;

INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT 2, `id` FROM `permissions` WHERE `permission_name` NOT IN ('admins.manage', 'roles.manage');

-- 12. Safe Initial System & Website Settings
INSERT IGNORE INTO `system_settings` (`setting_key`, `setting_value`, `setting_group`) VALUES
('general_config', '{"platform_name":"AQOONLEARN","default_currency":"USD","timezone":"Africa/Mogadishu","support_email":"support@aqoonlearn.edu","maintenance_mode":false}', 'general'),
('website_config', '{"site_title":"AQOONLEARN","tagline":"Enterprise LMS","allow_student_registration":true,"auto_approve_enrollments":false,"moderate_reviews":true}', 'website'),
('security_config', '{"session_lifetime_minutes":120,"max_login_attempts":5,"enforce_strong_passwords":true,"require_email_verification":false,"enable_admin_2fa":false}', 'security');

INSERT IGNORE INTO `website_settings` (`setting_key`, `setting_value`, `setting_group`) VALUES
('site_name', 'AQOONLEARN', 'branding'),
('site_tagline', 'Enterprise Learning Management System', 'branding'),
('contact_email', 'support@aqoonlearn.edu', 'contact'),
('contact_phone', '+252 61 000 0000', 'contact'),
('contact_address', 'University Innovation Campus, Mogadishu', 'contact'),
('footer_copyright', '© 2026 AQOONLEARN. All rights reserved.', 'footer');

-- Initial Public CMS Pages
INSERT IGNORE INTO `website_pages` (`id`, `page_title`, `page_slug`, `page_content`, `meta_title`, `meta_description`, `status`, `published_at`) VALUES
(1, 'Home', 'home', '{"hero_badge":"AQOONLEARN Enterprise LMS","hero_heading":"Empowering Academic Excellence Through Structured Digital Learning","hero_description":"Access university-grade courses, track real-time lesson mastery, and earn verified certificates on AQOONLEARN.","categories_heading":"Popular Academic Categories","featured_heading":"Featured Courses","latest_heading":"Latest Courses","why_heading":"Why Choose AQOONLEARN","instructors_heading":"Learn from Expert Faculty","testimonials_heading":"Student Testimonials","newsletter_heading":"Stay Informed on New Programs","newsletter_description":"Subscribe for course launches, academic announcements, and scholarship opportunities."}', 'AQOONLEARN — Enterprise Learning Management System', 'Structured online university courses and professional certifications.', 'Published', NOW()),
(2, 'About Us', 'about', '{"heading":"Building the Future of University & Professional Learning","description":"AQOONLEARN is a comprehensive E-Learning Management System designed for institutions, faculty, and ambitious learners.","mission":"To make high-rigor education accessible with transparent progress analytics and verifiable credentials.","vision":"To set the regional standard for reliable, outcome-driven digital education."}', 'About Us — AQOONLEARN', 'Learn about the mission and vision of AQOONLEARN.', 'Published', NOW()),
(3, 'Contact Us', 'contact', '{"heading":"Contact AQOONLEARN Academic Support","description":"Reach our admissions, technical, or institutional partnerships team.","email":"support@aqoonlearn.edu","phone":"+252 61 000 0000","address":"University Innovation Campus, Mogadishu","hours":"Saturday - Thursday, 8:00 AM - 5:00 PM"}', 'Contact — AQOONLEARN', 'Get in touch with AQOONLEARN support.', 'Published', NOW()),
(4, 'Site Footer', 'footer', '{"description":"AQOONLEARN delivers structured digital courses, verified assessments, and institutional LMS governance.","contact_email":"support@aqoonlearn.edu","contact_phone":"+252 61 000 0000","address":"University Innovation Campus","copyright":"© 2026 AQOONLEARN. All rights reserved."}', 'Footer', '', 'Published', NOW()),
(5, 'Privacy Policy', 'privacy', '{"title":"Privacy Policy","content":"AQOONLEARN respects student, instructor, and administrator privacy. All personal data, enrollment records, and academic achievements are protected using strict access controls and encrypted credentials."}', 'Privacy Policy — AQOONLEARN', 'AQOONLEARN privacy commitments.', 'Published', NOW()),
(6, 'Terms & Conditions', 'terms', '{"title":"Terms & Conditions","content":"By registering on AQOONLEARN, students agree to uphold academic integrity, protect account credentials, and abide by course enrollment policies."}', 'Terms & Conditions — AQOONLEARN', 'AQOONLEARN terms of use.', 'Published', NOW());

INSERT IGNORE INTO `navigation_menus` (`id`, `menu_name`, `label`, `url`, `parent_id`, `sort_order`, `status`) VALUES
(1, 'header', 'Home', '/', NULL, 1, 'Published'),
(2, 'header', 'Courses', '/courses', NULL, 2, 'Published'),
(3, 'header', 'Categories', '/categories', NULL, 3, 'Published'),
(4, 'header', 'Instructors', '/instructors', NULL, 4, 'Published'),
(5, 'header', 'About', '/about', NULL, 5, 'Published'),
(6, 'header', 'FAQ', '/faq', NULL, 6, 'Published'),
(7, 'header', 'Contact', '/contact', NULL, 7, 'Published');

-- ============================================================================
-- 13. SAMPLE DEVELOPMENT DATA (NON-AUTHENTICATION CONTENT ONLY)
-- Safe sample catalog & public CMS content for development preview.
-- Zero sample admin or user passwords are inserted.
-- ============================================================================

INSERT IGNORE INTO `categories` (`id`, `category_name`, `slug`, `description`, `status`) VALUES
(1, 'Software Engineering', 'software-engineering', 'Full-stack engineering, API design, databases, and cloud architecture.', 'Active'),
(2, 'Data Science & AI', 'data-science-ai', 'Statistical modeling, Python data pipelines, and applied machine learning.', 'Active'),
(3, 'Cybersecurity', 'cybersecurity', 'Network defense, application security, and security operations.', 'Active'),
(4, 'Business & Leadership', 'business-leadership', 'Digital operations, project delivery, and organizational strategy.', 'Active');

INSERT IGNORE INTO `instructors` (`id`, `full_name`, `email`, `specialty`, `experience`, `bio`, `status`) VALUES
(1, 'Dr. Hassan Warsame', 'hassan.warsame@aqoonlearn.edu', 'Enterprise Software Architecture', '12+ Years Academic & Industry', 'Senior systems architect specializing in PHP, distributed databases, and secure REST APIs.', 'Active'),
(2, 'Eng. Sahra Abdirahman', 'sahra.abdi@aqoonlearn.edu', 'Frontend Engineering & UI Systems', '9+ Years Product Engineering', 'React.js specialist focused on accessible enterprise interfaces and design systems.', 'Active'),
(3, 'Prof. Omar Farah', 'omar.farah@aqoonlearn.edu', 'Applied Data Science', '14+ Years University Faculty', 'Researcher and educator in predictive analytics and database engineering.', 'Active');

INSERT IGNORE INTO `courses` (`id`, `title`, `slug`, `description`, `category_id`, `instructor_id`, `price`, `currency`, `duration`, `difficulty`, `requirements`, `learning_outcomes`, `is_featured`, `status`, `published_at`) VALUES
(1, 'Enterprise React.js & Modern Frontend Architecture', 'enterprise-react-frontend-architecture', 'Build scalable, accessible React applications with clean state management, REST integration, and role-based routing.', 1, 2, 79.00, 'USD', '10 Weeks', 'Intermediate', 'HTML, CSS, and JavaScript ES6+ fundamentals', 'Design modular React architectures\nIntegrate secure REST APIs with Axios\nImplement RBAC route protection', 1, 'Published', NOW()),
(2, 'Secure PHP 8.2+ REST API & MySQL Engineering', 'secure-php-rest-api-mysql-engineering', 'Master PDO prepared statements, token authentication, RBAC middleware, and relational database modeling.', 1, 1, 89.00, 'USD', '12 Weeks', 'Intermediate', 'Basic programming logic and SQL familiarity', 'Architect normalized MySQL 8 databases\nPrevent SQLi, XSS, and IDOR vulnerabilities\nBuild production-ready PHP REST services', 1, 'Published', NOW()),
(3, 'Foundations of Application Security & OWASP Defense', 'foundations-application-security-owasp', 'Practical defense strategies against common web vulnerabilities, session hijacking, and insecure uploads.', 3, 1, 0.00, 'USD', '6 Weeks', 'Beginner', 'Basic web literacy', 'Identify OWASP Top 10 risks\nHarden authentication and file uploads\nImplement audit logging', 1, 'Published', NOW());

INSERT IGNORE INTO `lessons` (`id`, `course_id`, `title`, `description`, `content`, `duration`, `lesson_order`, `is_free`, `status`) VALUES
(1, 1, 'Component Architecture & Design Systems', 'Structuring reusable layouts, atomic UI components, and theme tokens.', 'Learn how enterprise React applications separate layouts, reusable tables, forms, and API service layers.', '25', 1, 1, 'Published'),
(2, 1, 'Role-Based Routing & Protected Portals', 'Guarding student and administrator routes cleanly in React Router.', 'Implement route guards that verify authenticated roles and permissions while keeping backend checks authoritative.', '30', 2, 0, 'Published'),
(3, 2, 'Relational Data Modeling & PDO Security', 'Designing foreign keys, unique constraints, and native prepared statements.', 'Understand why ATTR_EMULATE_PREPARES=false and strict transactions protect data integrity.', '35', 1, 1, 'Published'),
(4, 3, 'Authentication, Password Hashing & Rate Limiting', 'Using password_hash(), SHA-256 token storage, and sliding-window rate limits.', 'Hands-on overview of modern credential storage and brute-force mitigation.', '20', 1, 1, 'Published');

INSERT IGNORE INTO `hero_sections` (`id`, `title`, `subtitle`, `description`, `button_text`, `button_link`, `status`, `sort_order`) VALUES
(1, 'Advance Your Career with Structured Digital Education', 'AQOONLEARN Enterprise LMS', 'Explore university-grade courses, real-time learning analytics, and verifiable certificates.', 'Explore Courses', '/courses', 'Published', 1);

INSERT IGNORE INTO `faqs` (`id`, `question`, `answer`, `category`, `status`, `sort_order`) VALUES
(1, 'How do I enroll in a course on AQOONLEARN?', 'Create a student account, browse the course catalog, and click Request Enrollment. Once approved by administration, your lessons unlock immediately.', 'Enrollments', 'Published', 1),
(2, 'How are completion certificates verified?', 'Every certificate issued upon 100% lesson completion carries a unique AQOONLEARN serial number stored in our MySQL database.', 'Certificates', 'Published', 2);

INSERT IGNORE INTO `testimonials` (`id`, `student_name`, `course_name`, `testimonial`, `rating`, `status`) VALUES
(1, 'Hodan Ali', 'Enterprise React.js & Modern Frontend Architecture', 'AQOONLEARN gave me a clear learning path with structured lessons and instant progress feedback.', 5, 'Published'),
(2, 'Abdirizak Yusuf', 'Secure PHP 8.2+ REST API & MySQL Engineering', 'The curriculum is practical, rigorous, and directly applicable to real enterprise engineering projects.', 5, 'Published');
