-- =============================================================================
-- AQOONLEARN Enterprise LMS - Incremental Database Migration
-- File: updateDatbase.sql
-- Purpose: Safe, repeatable migration for Messaging, Group Recycle Bin,
--          Student-to-Student Group Messaging, Shared Administration Inbox,
--          Group Admin Roles, and Advanced Notifications.
-- Rules:   Preserves all existing records. Does NOT drop tables or data.
-- =============================================================================

USE `aqoonlearn_db`;

DELIMITER $$

DROP PROCEDURE IF EXISTS `sp_aqoon_upgrade_messaging_v2`$$
CREATE PROCEDURE `sp_aqoon_upgrade_messaging_v2`()
BEGIN
    -- 1. Soft-delete / Recycle Bin columns on conversations
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'conversations' AND COLUMN_NAME = 'deleted_at'
    ) THEN
        ALTER TABLE `conversations`
            ADD COLUMN `deleted_at` DATETIME NULL DEFAULT NULL AFTER `is_archived`;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'conversations' AND COLUMN_NAME = 'deleted_by'
    ) THEN
        ALTER TABLE `conversations`
            ADD COLUMN `deleted_by` BIGINT(20) UNSIGNED NULL DEFAULT NULL AFTER `deleted_at`;
    END IF;

    -- 2. Helpful indexes for fast authorization & Recycle Bin queries
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'conversations' AND INDEX_NAME = 'idx_conv_type_status_deleted'
    ) THEN
        ALTER TABLE `conversations`
            ADD INDEX `idx_conv_type_status_deleted` (`conversation_type`, `status`, `deleted_at`);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'conversation_participants' AND INDEX_NAME = 'idx_cp_user_active_conv'
    ) THEN
        ALTER TABLE `conversation_participants`
            ADD INDEX `idx_cp_user_active_conv` (`user_id`, `left_at`, `conversation_id`);
    END IF;

    -- 3. Ensure idempotency_key exists on messages & notifications
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'messages' AND COLUMN_NAME = 'idempotency_key'
    ) THEN
        ALTER TABLE `messages`
            ADD COLUMN `idempotency_key` VARCHAR(100) NULL DEFAULT NULL AFTER `message_type`;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'notifications' AND COLUMN_NAME = 'idempotency_key'
    ) THEN
        ALTER TABLE `notifications`
            ADD COLUMN `idempotency_key` VARCHAR(100) NULL DEFAULT NULL AFTER `related_id`;
    END IF;

    -- 4. Backfill deleted_at on previously archived groups? NO — keep Archived separate from Recycle Bin.
    --    Ensure unique foreign-key-safe relationship on conversations.deleted_by if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.KEY_COLUMN_USAGE
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'conversations' AND CONSTRAINT_NAME = 'fk_conv_deleted_by'
    ) THEN
        ALTER TABLE `conversations`
            ADD CONSTRAINT `fk_conv_deleted_by`
            FOREIGN KEY (`deleted_by`) REFERENCES `users` (`id`) ON DELETE SET NULL;
    END IF;
END$$

DELIMITER ;

CALL `sp_aqoon_upgrade_messaging_v2`();
DROP PROCEDURE IF EXISTS `sp_aqoon_upgrade_messaging_v2`;

-- Ensure existing rate_limits table is available for messaging rate limiting (no duplicate creation)
CREATE TABLE IF NOT EXISTS `rate_limits` (
    `id` BIGINT(20) UNSIGNED NOT NULL AUTO_INCREMENT,
    `rate_key` VARCHAR(160) NOT NULL,
    `attempts` INT(10) UNSIGNED NOT NULL DEFAULT 1,
    `window_start` DATETIME NOT NULL,
    `blocked_until` DATETIME NULL DEFAULT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_rate_key` (`rate_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- =============================================================================
-- AQOONLEARN Enterprise LMS - Incremental Migration (Part 2)
-- Purpose: Courses/Lessons Soft-Delete & 7-Day Recycle Bin, YouTube Video ID,
--          Unique Lesson Order/Progress Safety, and User Language Preferences
--          (so = Somali, en = English, ar = Arabic RTL).
-- Rules:   Appended safely; preserves ALL previous migrations and live records.
-- =============================================================================

DELIMITER $$

DROP PROCEDURE IF EXISTS `sp_aqoon_upgrade_lms_v3`$$
CREATE PROCEDURE `sp_aqoon_upgrade_lms_v3`()
BEGIN
    -- 1. User language preference (so / en / ar) inside existing user_preferences
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user_preferences' AND COLUMN_NAME = 'language_preference'
    ) THEN
        ALTER TABLE `user_preferences`
            ADD COLUMN `language_preference` ENUM('so','en','ar') NOT NULL DEFAULT 'en' AFTER `theme_preference`;
    END IF;

    -- 2. Courses Recycle Bin metadata (deleted_at already exists)
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'courses' AND COLUMN_NAME = 'deleted_by'
    ) THEN
        ALTER TABLE `courses`
            ADD COLUMN `deleted_by` BIGINT(20) UNSIGNED NULL DEFAULT NULL AFTER `deleted_at`;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'courses' AND INDEX_NAME = 'idx_courses_deleted_at'
    ) THEN
        ALTER TABLE `courses`
            ADD INDEX `idx_courses_deleted_at` (`deleted_at`);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.KEY_COLUMN_USAGE
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'courses' AND CONSTRAINT_NAME = 'fk_courses_deleted_by'
    ) THEN
        ALTER TABLE `courses`
            ADD CONSTRAINT `fk_courses_deleted_by`
            FOREIGN KEY (`deleted_by`) REFERENCES `users` (`id`) ON DELETE SET NULL;
    END IF;

    -- 3. Lessons Recycle Bin metadata + validated YouTube video ID
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lessons' AND COLUMN_NAME = 'youtube_video_id'
    ) THEN
        ALTER TABLE `lessons`
            ADD COLUMN `youtube_video_id` VARCHAR(20) NULL DEFAULT NULL AFTER `video_url`;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lessons' AND COLUMN_NAME = 'deleted_at'
    ) THEN
        ALTER TABLE `lessons`
            ADD COLUMN `deleted_at` DATETIME NULL DEFAULT NULL AFTER `status`;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lessons' AND COLUMN_NAME = 'deleted_by'
    ) THEN
        ALTER TABLE `lessons`
            ADD COLUMN `deleted_by` BIGINT(20) UNSIGNED NULL DEFAULT NULL AFTER `deleted_at`;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lessons' AND INDEX_NAME = 'idx_lessons_course_order_deleted'
    ) THEN
        ALTER TABLE `lessons`
            ADD INDEX `idx_lessons_course_order_deleted` (`course_id`, `lesson_order`, `deleted_at`);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.KEY_COLUMN_USAGE
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lessons' AND CONSTRAINT_NAME = 'fk_lessons_deleted_by'
    ) THEN
        ALTER TABLE `lessons`
            ADD CONSTRAINT `fk_lessons_deleted_by`
            FOREIGN KEY (`deleted_by`) REFERENCES `users` (`id`) ON DELETE SET NULL;
    END IF;

    -- 4. Prevent duplicate lesson completion records per student & lesson
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lesson_progress' AND INDEX_NAME = 'uq_lp_student_lesson'
    ) THEN
        ALTER TABLE `lesson_progress`
            ADD UNIQUE KEY `uq_lp_student_lesson` (`student_id`, `lesson_id`);
    END IF;
END$$

DELIMITER ;

CALL `sp_aqoon_upgrade_lms_v3`();
DROP PROCEDURE IF EXISTS `sp_aqoon_upgrade_lms_v3`;
