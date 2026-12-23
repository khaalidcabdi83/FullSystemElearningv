-- ============================================================================
-- AQOONLEARN - FUTURE COMMUNICATION MODULE SCHEMA
-- Compatible with aqoonlearn_db (InnoDB, utf8mb4, MySQL 8.0+ / MariaDB 10.6+)
-- Preserves existing users, courses, messages, and announcements records.
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE DATABASE IF NOT EXISTS `aqoonlearn_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `aqoonlearn_db`;

-- ----------------------------------------------------------------------------
-- 1. conversations
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `conversations` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `conversation_uuid` CHAR(36) NOT NULL,
  `title` VARCHAR(200) NULL,
  `conversation_type` ENUM('direct', 'group', 'course', 'support') NOT NULL DEFAULT 'direct',
  `course_id` BIGINT UNSIGNED NULL,
  `created_by` BIGINT UNSIGNED NULL,
  `is_archived` TINYINT(1) NOT NULL DEFAULT 0,
  `last_message_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_conversations_uuid` (`conversation_uuid`),
  KEY `idx_conversations_type_last` (`conversation_type`, `last_message_at`),
  KEY `idx_conversations_course` (`course_id`),
  CONSTRAINT `fk_conv_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_conv_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. conversation_participants
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `conversation_participants` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `conversation_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `participant_role` ENUM('owner', 'moderator', 'member') NOT NULL DEFAULT 'member',
  `last_read_at` DATETIME NULL,
  `is_muted` TINYINT(1) NOT NULL DEFAULT 0,
  `joined_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `left_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_conv_participant` (`conversation_id`, `user_id`),
  KEY `idx_conv_part_user` (`user_id`, `left_at`),
  CONSTRAINT `fk_cp_conversation` FOREIGN KEY (`conversation_id`) REFERENCES `conversations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_cp_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. messages (Preserves existing aqoonlearn_db.messages & extends cleanly)
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- 4. message_recipients
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `message_recipients` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `message_id` BIGINT UNSIGNED NOT NULL,
  `recipient_id` BIGINT UNSIGNED NOT NULL,
  `delivery_status` ENUM('queued', 'delivered', 'read', 'failed') NOT NULL DEFAULT 'delivered',
  `is_read` TINYINT(1) NOT NULL DEFAULT 0,
  `read_at` DATETIME NULL,
  `deleted_by_recipient` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_msg_recipient` (`message_id`, `recipient_id`),
  KEY `idx_mr_recipient_read` (`recipient_id`, `is_read`, `deleted_by_recipient`),
  CONSTRAINT `fk_mr_message` FOREIGN KEY (`message_id`) REFERENCES `messages` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_mr_user` FOREIGN KEY (`recipient_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. announcements (Preserves existing aqoonlearn_db.announcements & extends cleanly)
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- 6. announcement_recipients
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `announcement_recipients` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `announcement_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `is_read` TINYINT(1) NOT NULL DEFAULT 0,
  `read_at` DATETIME NULL,
  `acknowledged_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_ann_recipient` (`announcement_id`, `user_id`),
  KEY `idx_ar_user_read` (`user_id`, `is_read`),
  CONSTRAINT `fk_ar_announcement` FOREIGN KEY (`announcement_id`) REFERENCES `announcements` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_ar_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. communication_attachments
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `communication_attachments` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `message_id` BIGINT UNSIGNED NULL,
  `announcement_id` BIGINT UNSIGNED NULL,
  `uploaded_by` BIGINT UNSIGNED NULL,
  `original_name` VARCHAR(255) NOT NULL,
  `stored_name` VARCHAR(255) NOT NULL,
  `file_path` VARCHAR(500) NOT NULL,
  `mime_type` VARCHAR(120) NOT NULL,
  `file_size_bytes` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `sha256_checksum` CHAR(64) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_ca_message` (`message_id`),
  KEY `idx_ca_announcement` (`announcement_id`),
  KEY `idx_ca_uploader` (`uploaded_by`),
  CONSTRAINT `fk_ca_message` FOREIGN KEY (`message_id`) REFERENCES `messages` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_ca_announcement` FOREIGN KEY (`announcement_id`) REFERENCES `announcements` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_ca_uploader` FOREIGN KEY (`uploaded_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. communication_delivery_logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `communication_delivery_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `channel` ENUM('in_app', 'email', 'push', 'announcement') NOT NULL DEFAULT 'in_app',
  `reference_type` ENUM('message', 'announcement', 'notification') NOT NULL DEFAULT 'message',
  `reference_id` BIGINT UNSIGNED NOT NULL,
  `recipient_user_id` BIGINT UNSIGNED NULL,
  `recipient_address` VARCHAR(200) NULL,
  `delivery_status` ENUM('queued', 'sent', 'delivered', 'bounced', 'failed') NOT NULL DEFAULT 'queued',
  `attempt_count` INT UNSIGNED NOT NULL DEFAULT 1,
  `error_message` VARCHAR(500) NULL,
  `dispatched_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cdl_ref` (`reference_type`, `reference_id`),
  KEY `idx_cdl_user_status` (`recipient_user_id`, `delivery_status`),
  KEY `idx_cdl_created` (`created_at`),
  CONSTRAINT `fk_cdl_user` FOREIGN KEY (`recipient_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 9. user_preferences (Individual Per-User Persistent Light/Dark Theme)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `user_preferences` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `theme_preference` ENUM('light', 'dark') NOT NULL DEFAULT 'light',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_user_pref_user` (`user_id`),
  CONSTRAINT `fk_upref_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 10. communication_audit_logs (Dedicated Communication Audit & Moderation Trail)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `communication_audit_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `actor_id` BIGINT UNSIGNED NULL,
  `actor_role` VARCHAR(40) NOT NULL DEFAULT 'system',
  `action` VARCHAR(80) NOT NULL,
  `entity_type` VARCHAR(60) NOT NULL,
  `entity_id` VARCHAR(80) NULL,
  `description` VARCHAR(500) NOT NULL,
  `metadata_json` TEXT NULL,
  `ip_address` VARCHAR(45) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cal_actor` (`actor_id`, `created_at`),
  KEY `idx_cal_entity` (`entity_type`, `entity_id`),
  CONSTRAINT `fk_cal_actor` FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Idempotent Non-Destructive Column & FK Upgrades for Existing Tables
-- Works on both MySQL 8.0+ and MariaDB 10.6+ without altering existing data.
-- ----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS `sp_aqoon_upgrade_communication`;
DELIMITER $$
CREATE PROCEDURE `sp_aqoon_upgrade_communication`()
BEGIN
  DECLARE db_name VARCHAR(128) DEFAULT DATABASE();

  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'messages' AND COLUMN_NAME = 'conversation_id') THEN
    ALTER TABLE `messages` ADD COLUMN `conversation_id` BIGINT UNSIGNED NULL AFTER `id`;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'messages' AND COLUMN_NAME = 'parent_message_id') THEN
    ALTER TABLE `messages` ADD COLUMN `parent_message_id` BIGINT UNSIGNED NULL AFTER `receiver_id`;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'messages' AND COLUMN_NAME = 'message_type') THEN
    ALTER TABLE `messages` ADD COLUMN `message_type` ENUM('text', 'system', 'file') NOT NULL DEFAULT 'text' AFTER `subject`;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'messages' AND COLUMN_NAME = 'read_at') THEN
    ALTER TABLE `messages` ADD COLUMN `read_at` DATETIME NULL AFTER `is_read`;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'messages' AND COLUMN_NAME = 'edited_at') THEN
    ALTER TABLE `messages` ADD COLUMN `edited_at` DATETIME NULL AFTER `read_at`;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'messages' AND COLUMN_NAME = 'deleted_at') THEN
    ALTER TABLE `messages` ADD COLUMN `deleted_at` DATETIME NULL AFTER `edited_at`;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'messages' AND INDEX_NAME = 'idx_msg_conversation') THEN
    ALTER TABLE `messages` ADD KEY `idx_msg_conversation` (`conversation_id`, `created_at`);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'messages' AND CONSTRAINT_NAME = 'fk_msg_conversation') THEN
    ALTER TABLE `messages` ADD CONSTRAINT `fk_msg_conversation` FOREIGN KEY (`conversation_id`) REFERENCES `conversations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'messages' AND CONSTRAINT_NAME = 'fk_msg_parent') THEN
    ALTER TABLE `messages` ADD CONSTRAINT `fk_msg_parent` FOREIGN KEY (`parent_message_id`) REFERENCES `messages` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'announcements' AND COLUMN_NAME = 'priority') THEN
    ALTER TABLE `announcements` ADD COLUMN `priority` ENUM('low', 'normal', 'high', 'urgent') NOT NULL DEFAULT 'normal' AFTER `target_audience`;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'announcements' AND COLUMN_NAME = 'is_pinned') THEN
    ALTER TABLE `announcements` ADD COLUMN `is_pinned` TINYINT(1) NOT NULL DEFAULT 0 AFTER `priority`;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'announcements' AND COLUMN_NAME = 'expires_at') THEN
    ALTER TABLE `announcements` ADD COLUMN `expires_at` DATETIME NULL AFTER `published_at`;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'announcements' AND COLUMN_NAME = 'targeting_mode') THEN
    ALTER TABLE `announcements` ADD COLUMN `targeting_mode` ENUM('all_students', 'selected_students', 'all_admins', 'selected_admins', 'all_users', 'instructors', 'custom_role') NOT NULL DEFAULT 'all_students' AFTER `target_audience`;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'announcements' AND COLUMN_NAME = 'target_role_id') THEN
    ALTER TABLE `announcements` ADD COLUMN `target_role_id` INT UNSIGNED NULL AFTER `targeting_mode`;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'announcements' AND COLUMN_NAME = 'scheduled_at') THEN
    ALTER TABLE `announcements` ADD COLUMN `scheduled_at` DATETIME NULL AFTER `published_at`;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'announcements' AND COLUMN_NAME = 'updated_at') THEN
    ALTER TABLE `announcements` ADD COLUMN `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER `created_at`;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'notifications' AND COLUMN_NAME = 'link_url') THEN
    ALTER TABLE `notifications` ADD COLUMN `link_url` VARCHAR(255) NULL AFTER `related_id`;
  END IF;

  -- Advanced Group CRUD columns on conversations
  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'conversations' AND COLUMN_NAME = 'description') THEN
    ALTER TABLE `conversations` ADD COLUMN `description` TEXT NULL AFTER `title`;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'conversations' AND COLUMN_NAME = 'avatar_path') THEN
    ALTER TABLE `conversations` ADD COLUMN `avatar_path` VARCHAR(255) NULL AFTER `description`;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'conversations' AND COLUMN_NAME = 'status') THEN
    ALTER TABLE `conversations` ADD COLUMN `status` ENUM('Active', 'Inactive', 'Archived') NOT NULL DEFAULT 'Active' AFTER `is_archived`;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'conversations' AND COLUMN_NAME = 'allow_member_leave') THEN
    ALTER TABLE `conversations` ADD COLUMN `allow_member_leave` TINYINT(1) NOT NULL DEFAULT 0 AFTER `status`;
  END IF;

  -- Message moderation & edit/soft-delete columns
  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'messages' AND COLUMN_NAME = 'original_content') THEN
    ALTER TABLE `messages` ADD COLUMN `original_content` TEXT NULL AFTER `message_content`;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'messages' AND COLUMN_NAME = 'deleted_by') THEN
    ALTER TABLE `messages` ADD COLUMN `deleted_by` BIGINT UNSIGNED NULL AFTER `deleted_at`;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'messages' AND COLUMN_NAME = 'deletion_reason') THEN
    ALTER TABLE `messages` ADD COLUMN `deletion_reason` VARCHAR(255) NULL AFTER `deleted_by`;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'messages' AND COLUMN_NAME = 'updated_at') THEN
    ALTER TABLE `messages` ADD COLUMN `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER `created_at`;
  END IF;

  -- Idempotency keys for strict duplicate message & notification prevention
  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'messages' AND COLUMN_NAME = 'idempotency_key') THEN
    ALTER TABLE `messages` ADD COLUMN `idempotency_key` VARCHAR(100) NULL AFTER `message_type`;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'messages' AND INDEX_NAME = 'uq_msg_sender_idem') THEN
    ALTER TABLE `messages` ADD UNIQUE KEY `uq_msg_sender_idem` (`sender_id`, `idempotency_key`);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'notifications' AND COLUMN_NAME = 'idempotency_key') THEN
    ALTER TABLE `notifications` ADD COLUMN `idempotency_key` VARCHAR(100) NULL AFTER `link_url`;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = db_name AND TABLE_NAME = 'notifications' AND INDEX_NAME = 'uq_notif_user_idem') THEN
    ALTER TABLE `notifications` ADD UNIQUE KEY `uq_notif_user_idem` (`user_id`, `idempotency_key`);
  END IF;
END$$
DELIMITER ;

CALL `sp_aqoon_upgrade_communication`();
DROP PROCEDURE IF EXISTS `sp_aqoon_upgrade_communication`;

-- ----------------------------------------------------------------------------
-- Safe Idempotent Backfill for Legacy Messages & Published Announcements
-- ----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS `sp_aqoon_backfill_communication`;
DELIMITER $$
CREATE PROCEDURE `sp_aqoon_backfill_communication`()
BEGIN
  DECLARE done INT DEFAULT 0;
  DECLARE v_msg_id BIGINT UNSIGNED;
  DECLARE v_sender BIGINT UNSIGNED;
  DECLARE v_receiver BIGINT UNSIGNED;
  DECLARE v_subj VARCHAR(200);
  DECLARE v_is_read TINYINT(1);
  DECLARE v_created TIMESTAMP;
  DECLARE v_conv_id BIGINT UNSIGNED;

  DECLARE msg_cur CURSOR FOR
    SELECT m.id, m.sender_id, m.receiver_id, m.subject, m.is_read, m.created_at
    FROM `messages` m
    INNER JOIN `users` u1 ON u1.id = m.sender_id
    INNER JOIN `users` u2 ON u2.id = m.receiver_id
    WHERE m.conversation_id IS NULL AND m.receiver_id IS NOT NULL;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = 1;

  OPEN msg_cur;
  read_loop: LOOP
    FETCH msg_cur INTO v_msg_id, v_sender, v_receiver, v_subj, v_is_read, v_created;
    IF done = 1 THEN
      LEAVE read_loop;
    END IF;

    INSERT INTO `conversations` (`conversation_uuid`, `title`, `conversation_type`, `created_by`, `last_message_at`, `created_at`)
    VALUES (UUID(), COALESCE(NULLIF(v_subj, ''), 'Direct Conversation'), 'direct', v_sender, v_created, v_created);
    SET v_conv_id = LAST_INSERT_ID();

    INSERT IGNORE INTO `conversation_participants` (`conversation_id`, `user_id`, `participant_role`, `joined_at`)
    VALUES (v_conv_id, v_sender, 'owner', v_created), (v_conv_id, v_receiver, 'member', v_created);

    UPDATE `messages` SET `conversation_id` = v_conv_id WHERE `id` = v_msg_id;

    INSERT IGNORE INTO `message_recipients` (`message_id`, `recipient_id`, `delivery_status`, `is_read`, `read_at`)
    VALUES (v_msg_id, v_receiver, IF(v_is_read = 1, 'read', 'delivered'), v_is_read, IF(v_is_read = 1, v_created, NULL));

    INSERT INTO `communication_delivery_logs` (`channel`, `reference_type`, `reference_id`, `recipient_user_id`, `delivery_status`, `dispatched_at`)
    SELECT 'in_app', 'message', v_msg_id, v_receiver, 'delivered', v_created
    FROM DUAL
    WHERE NOT EXISTS (
      SELECT 1 FROM `communication_delivery_logs` WHERE `reference_type` = 'message' AND `reference_id` = v_msg_id AND `recipient_user_id` = v_receiver
    );
  END LOOP;
  CLOSE msg_cur;

  -- Sync targeting_mode on existing announcements and backfill announcement_recipients if missing
  UPDATE `announcements`
  SET `targeting_mode` = CASE
    WHEN LOWER(`target_audience`) LIKE '%admin%' THEN 'all_admins'
    WHEN LOWER(`target_audience`) LIKE '%all%' THEN 'all_users'
    WHEN LOWER(`target_audience`) LIKE '%instructor%' THEN 'instructors'
    ELSE 'all_students'
  END
  WHERE `targeting_mode` = 'all_students' AND `target_audience` <> 'Students';

  INSERT IGNORE INTO `announcement_recipients` (`announcement_id`, `user_id`, `is_read`)
  SELECT a.id, u.id, 0
  FROM `announcements` a
  INNER JOIN `users` u ON u.deleted_at IS NULL AND u.account_status = 'Active'
  INNER JOIN `roles` r ON r.id = u.role_id
  WHERE a.status = 'Published'
    AND NOT EXISTS (SELECT 1 FROM `announcement_recipients` ar WHERE ar.announcement_id = a.id)
    AND (
      a.targeting_mode = 'all_users'
      OR (a.targeting_mode = 'all_students' AND r.slug = 'student')
      OR (a.targeting_mode = 'all_admins' AND r.slug IN ('admin', 'super_admin'))
      OR (a.targeting_mode = 'instructors' AND r.slug = 'instructor')
    );
END$$
DELIMITER ;

CALL `sp_aqoon_backfill_communication`();
DROP PROCEDURE IF EXISTS `sp_aqoon_backfill_communication`;

SET FOREIGN_KEY_CHECKS = 1;
