-- ============================================================================
-- AQOONLEARN - ENTERPRISE BACKUP, PITR & DISASTER RECOVERY SCHEMA
-- Compatible with aqoonlearn_db (InnoDB, utf8mb4, MySQL 8.0+ / MariaDB 10.6+)
-- Stores metadata, checksums, schedules, PITR points, recovery jobs & alerts.
-- Backup archives themselves are stored securely outside SQL tables.
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE DATABASE IF NOT EXISTS `aqoonlearn_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `aqoonlearn_db`;

-- ----------------------------------------------------------------------------
-- 1. backup_storage_locations (Independent & Primary Vault Targets)
-- Sensitive S3/remote credentials are stored encrypted via APP_SECRET (never exposed via API).
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `backup_storage_locations` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `storage_type` ENUM('local', 's3', 's3_compatible', 'remote_sftp', 'remote_http') NOT NULL DEFAULT 'local',
  `endpoint_url` VARCHAR(255) NULL,
  `bucket_or_path` VARCHAR(255) NOT NULL,
  `region` VARCHAR(80) NULL,
  `path_prefix` VARCHAR(160) NULL DEFAULT 'aqoonlearn-backups/',
  `encrypted_credentials` TEXT NULL,
  `credentials_iv` VARCHAR(64) NULL,
  `is_default` TINYINT(1) NOT NULL DEFAULT 0,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `last_tested_at` DATETIME NULL,
  `last_test_status` ENUM('untested', 'reachable', 'unreachable') NOT NULL DEFAULT 'untested',
  `last_test_message` VARCHAR(500) NULL,
  `created_by` BIGINT UNSIGNED NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_bsl_name` (`name`),
  KEY `idx_bsl_type_active` (`storage_type`, `is_active`),
  CONSTRAINT `fk_bsl_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. backup_retention_policies
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `backup_retention_policies` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `policy_name` VARCHAR(120) NOT NULL,
  `keep_daily` INT UNSIGNED NOT NULL DEFAULT 7,
  `keep_weekly` INT UNSIGNED NOT NULL DEFAULT 4,
  `keep_monthly` INT UNSIGNED NOT NULL DEFAULT 3,
  `max_total_archives` INT UNSIGNED NOT NULL DEFAULT 30,
  `max_storage_mb` INT UNSIGNED NOT NULL DEFAULT 10240,
  `auto_prune` TINYINT(1) NOT NULL DEFAULT 1,
  `is_default` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_brp_name` (`policy_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. backup_schedules
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `backup_schedules` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `schedule_name` VARCHAR(140) NOT NULL,
  `backup_scope` ENUM('full', 'database', 'files', 'binlog_archive') NOT NULL DEFAULT 'full',
  `frequency` ENUM('hourly', 'daily', 'weekly', 'custom_cron') NOT NULL DEFAULT 'daily',
  `run_at_time` TIME NOT NULL DEFAULT '02:00:00',
  `day_of_week` TINYINT UNSIGNED NULL,
  `cron_expression` VARCHAR(60) NOT NULL DEFAULT '0 2 * * *',
  `storage_location_id` BIGINT UNSIGNED NULL,
  `retention_policy_id` BIGINT UNSIGNED NULL,
  `compress_archive` TINYINT(1) NOT NULL DEFAULT 1,
  `encrypt_archive` TINYINT(1) NOT NULL DEFAULT 1,
  `verify_after_backup` TINYINT(1) NOT NULL DEFAULT 1,
  `is_enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `last_run_at` DATETIME NULL,
  `next_run_at` DATETIME NULL,
  `created_by` BIGINT UNSIGNED NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_bsch_name` (`schedule_name`),
  KEY `idx_bsch_enabled_next` (`is_enabled`, `next_run_at`),
  CONSTRAINT `fk_bsch_storage` FOREIGN KEY (`storage_location_id`) REFERENCES `backup_storage_locations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_bsch_retention` FOREIGN KEY (`retention_policy_id`) REFERENCES `backup_retention_policies` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_bsch_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. backup_jobs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `backup_jobs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `job_uuid` CHAR(36) NOT NULL,
  `job_type` ENUM('manual', 'scheduled', 'pre_restore_safety', 'pitr_base') NOT NULL DEFAULT 'manual',
  `backup_scope` ENUM('full', 'database', 'files') NOT NULL DEFAULT 'full',
  `status` ENUM('Pending', 'Running', 'Completed', 'Failed', 'Verified', 'VerificationFailed', 'Pruned') NOT NULL DEFAULT 'Pending',
  `schedule_id` BIGINT UNSIGNED NULL,
  `storage_location_id` BIGINT UNSIGNED NULL,
  `triggered_by` BIGINT UNSIGNED NULL,
  `mysql_version` VARCHAR(64) NULL,
  `binlog_enabled_at_backup` TINYINT(1) NOT NULL DEFAULT 0,
  `binlog_file` VARCHAR(120) NULL,
  `binlog_position` BIGINT UNSIGNED NULL,
  `database_name` VARCHAR(100) NULL,
  `tables_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `files_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `total_size_bytes` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `compressed_size_bytes` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `is_compressed` TINYINT(1) NOT NULL DEFAULT 1,
  `is_encrypted` TINYINT(1) NOT NULL DEFAULT 1,
  `encryption_algorithm` VARCHAR(40) NULL DEFAULT 'aes-256-gcm',
  `checksum_sha256` CHAR(64) NULL,
  `verification_status` ENUM('Pending', 'Passed', 'Failed') NOT NULL DEFAULT 'Pending',
  `verified_at` DATETIME NULL,
  `manifest_json` LONGTEXT NULL,
  `error_message` TEXT NULL,
  `started_at` DATETIME NULL,
  `completed_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_bj_uuid` (`job_uuid`),
  KEY `idx_bj_status_created` (`status`, `created_at`),
  KEY `idx_bj_type_scope` (`job_type`, `backup_scope`),
  KEY `idx_bj_verification` (`verification_status`),
  CONSTRAINT `fk_bj_schedule` FOREIGN KEY (`schedule_id`) REFERENCES `backup_schedules` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_bj_storage` FOREIGN KEY (`storage_location_id`) REFERENCES `backup_storage_locations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_bj_user` FOREIGN KEY (`triggered_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. backup_files
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `backup_files` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `backup_job_id` BIGINT UNSIGNED NOT NULL,
  `artifact_type` ENUM('database_dump', 'media_archive', 'manifest', 'combined_bundle') NOT NULL DEFAULT 'database_dump',
  `file_name` VARCHAR(255) NOT NULL,
  `relative_path` VARCHAR(500) NOT NULL,
  `storage_location_id` BIGINT UNSIGNED NULL,
  `remote_object_key` VARCHAR(500) NULL,
  `size_bytes` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `uncompressed_bytes` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `is_compressed` TINYINT(1) NOT NULL DEFAULT 1,
  `is_encrypted` TINYINT(1) NOT NULL DEFAULT 1,
  `encryption_iv` VARCHAR(64) NULL,
  `encryption_tag` VARCHAR(64) NULL,
  `sha256_checksum` CHAR(64) NOT NULL,
  `file_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `exists_locally` TINYINT(1) NOT NULL DEFAULT 1,
  `exists_remotely` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_bf_job` (`backup_job_id`, `artifact_type`),
  KEY `idx_bf_checksum` (`sha256_checksum`),
  CONSTRAINT `fk_bf_job` FOREIGN KEY (`backup_job_id`) REFERENCES `backup_jobs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_bf_storage` FOREIGN KEY (`storage_location_id`) REFERENCES `backup_storage_locations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. backup_verification_logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `backup_verification_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `backup_job_id` BIGINT UNSIGNED NOT NULL,
  `verification_type` ENUM('checksum', 'decrypt_test', 'archive_integrity', 'sql_parse', 'staging_restore') NOT NULL DEFAULT 'checksum',
  `status` ENUM('Passed', 'Warning', 'Failed') NOT NULL DEFAULT 'Passed',
  `expected_checksum` CHAR(64) NULL,
  `actual_checksum` CHAR(64) NULL,
  `details` TEXT NULL,
  `verified_by` BIGINT UNSIGNED NULL,
  `verified_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_bvl_job_status` (`backup_job_id`, `status`),
  CONSTRAINT `fk_bvl_job` FOREIGN KEY (`backup_job_id`) REFERENCES `backup_jobs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_bvl_user` FOREIGN KEY (`verified_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. backup_binlog_archives (MySQL Binary Logs for Genuine PITR)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `backup_binlog_archives` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `binlog_filename` VARCHAR(160) NOT NULL,
  `server_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `file_size_bytes` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `first_event_at` DATETIME NULL,
  `last_event_at` DATETIME NULL,
  `start_position` BIGINT UNSIGNED NOT NULL DEFAULT 4,
  `end_position` BIGINT UNSIGNED NULL,
  `archive_path` VARCHAR(500) NOT NULL,
  `storage_location_id` BIGINT UNSIGNED NULL,
  `is_compressed` TINYINT(1) NOT NULL DEFAULT 1,
  `is_encrypted` TINYINT(1) NOT NULL DEFAULT 1,
  `encryption_iv` VARCHAR(64) NULL,
  `encryption_tag` VARCHAR(64) NULL,
  `sha256_checksum` CHAR(64) NOT NULL,
  `archived_by` BIGINT UNSIGNED NULL,
  `archived_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_bba_filename` (`binlog_filename`),
  KEY `idx_bba_events` (`first_event_at`, `last_event_at`),
  CONSTRAINT `fk_bba_storage` FOREIGN KEY (`storage_location_id`) REFERENCES `backup_storage_locations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_bba_user` FOREIGN KEY (`archived_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. backup_recovery_points
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `backup_recovery_points` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `backup_job_id` BIGINT UNSIGNED NOT NULL,
  `recovery_type` ENUM('full_snapshot', 'pitr_window') NOT NULL DEFAULT 'full_snapshot',
  `label` VARCHAR(180) NOT NULL,
  `point_timestamp` DATETIME NOT NULL,
  `binlog_start_file` VARCHAR(160) NULL,
  `binlog_start_pos` BIGINT UNSIGNED NULL,
  `binlog_end_file` VARCHAR(160) NULL,
  `binlog_end_pos` BIGINT UNSIGNED NULL,
  `is_consistent` TINYINT(1) NOT NULL DEFAULT 1,
  `notes` VARCHAR(500) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_brpt_job_ts` (`backup_job_id`, `point_timestamp`),
  CONSTRAINT `fk_brpt_job` FOREIGN KEY (`backup_job_id`) REFERENCES `backup_jobs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 9. backup_recovery_jobs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `backup_recovery_jobs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `recovery_uuid` CHAR(36) NOT NULL,
  `backup_job_id` BIGINT UNSIGNED NULL,
  `recovery_point_id` BIGINT UNSIGNED NULL,
  `recovery_mode` ENUM('full_staging', 'pitr_staging', 'full_live', 'pitr_live', 'files_only') NOT NULL DEFAULT 'full_staging',
  `target_database` VARCHAR(120) NOT NULL,
  `pitr_target_datetime` DATETIME NULL,
  `restore_files` TINYINT(1) NOT NULL DEFAULT 1,
  `pre_restore_backup_id` BIGINT UNSIGNED NULL,
  `confirmation_phrase` VARCHAR(120) NULL,
  `status` ENUM('Pending', 'Running', 'Verifying', 'Completed', 'Failed', 'RolledBack') NOT NULL DEFAULT 'Pending',
  `tables_restored` INT UNSIGNED NOT NULL DEFAULT 0,
  `files_restored` INT UNSIGNED NOT NULL DEFAULT 0,
  `verification_passed` TINYINT(1) NOT NULL DEFAULT 0,
  `verification_summary` TEXT NULL,
  `error_message` TEXT NULL,
  `initiated_by` BIGINT UNSIGNED NULL,
  `started_at` DATETIME NULL,
  `completed_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_brj_uuid` (`recovery_uuid`),
  KEY `idx_brj_status_created` (`status`, `created_at`),
  CONSTRAINT `fk_brj_backup` FOREIGN KEY (`backup_job_id`) REFERENCES `backup_jobs` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_brj_point` FOREIGN KEY (`recovery_point_id`) REFERENCES `backup_recovery_points` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_brj_safety` FOREIGN KEY (`pre_restore_backup_id`) REFERENCES `backup_jobs` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_brj_user` FOREIGN KEY (`initiated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 10. backup_recovery_logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `backup_recovery_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `recovery_job_id` BIGINT UNSIGNED NOT NULL,
  `step_order` INT UNSIGNED NOT NULL DEFAULT 1,
  `log_level` ENUM('INFO', 'WARNING', 'ERROR') NOT NULL DEFAULT 'INFO',
  `phase` VARCHAR(60) NOT NULL DEFAULT 'prepare',
  `message` TEXT NOT NULL,
  `context_json` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_brl_job_step` (`recovery_job_id`, `step_order`),
  CONSTRAINT `fk_brl_job` FOREIGN KEY (`recovery_job_id`) REFERENCES `backup_recovery_jobs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 11. backup_alerts
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `backup_alerts` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `alert_type` ENUM('backup_failed', 'verification_failed', 'pitr_unavailable', 'storage_unreachable', 'retention_warning', 'recovery_event') NOT NULL DEFAULT 'backup_failed',
  `severity` ENUM('info', 'warning', 'critical') NOT NULL DEFAULT 'warning',
  `title` VARCHAR(200) NOT NULL,
  `message` TEXT NOT NULL,
  `related_job_id` BIGINT UNSIGNED NULL,
  `is_resolved` TINYINT(1) NOT NULL DEFAULT 0,
  `resolved_by` BIGINT UNSIGNED NULL,
  `resolved_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_ba_resolved_sev` (`is_resolved`, `severity`, `created_at`),
  CONSTRAINT `fk_ba_job` FOREIGN KEY (`related_job_id`) REFERENCES `backup_jobs` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_ba_resolver` FOREIGN KEY (`resolved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 12. backup_settings (Non-secret operational defaults; encryption keys stay in .env)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `backup_settings` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `setting_key` VARCHAR(100) NOT NULL,
  `setting_value` LONGTEXT NULL,
  `is_sensitive` TINYINT(1) NOT NULL DEFAULT 0,
  `description` VARCHAR(255) NULL,
  `updated_by` BIGINT UNSIGNED NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_bset_key` (`setting_key`),
  CONSTRAINT `fk_bset_user` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- PERMISSIONS & SAFE INITIAL METADATA SEEDS (Idempotent)
-- ============================================================================

INSERT IGNORE INTO `permissions` (`permission_name`, `description`, `module`) VALUES
('backups.manage', 'Manage Backups, Schedules, Storage, Verification, and Alerts', 'System'),
('backups.restore', 'Execute Database and Media Recovery / PITR Operations', 'System');

-- Grant backups.manage & backups.restore to Super Admin (role_id = 1)
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT 1, `id` FROM `permissions` WHERE `permission_name` IN ('backups.manage', 'backups.restore');

-- Grant backups.manage (view/create/verify) to Admin role (role_id = 2); live restore requires Super Admin or explicit backups.restore override
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT 2, `id` FROM `permissions` WHERE `permission_name` = 'backups.manage';

-- Default Local Vault Storage Target
INSERT IGNORE INTO `backup_storage_locations` (`id`, `name`, `storage_type`, `bucket_or_path`, `path_prefix`, `is_default`, `is_active`, `last_test_status`, `last_test_message`)
VALUES (1, 'Primary Encrypted Vault (Protected Server Storage)', 'local', 'storage/backups', 'vault/', 1, 1, 'reachable', 'Protected backend storage outside public web root.');

-- Default Retention Policy
INSERT IGNORE INTO `backup_retention_policies` (`id`, `policy_name`, `keep_daily`, `keep_weekly`, `keep_monthly`, `max_total_archives`, `max_storage_mb`, `auto_prune`, `is_default`)
VALUES (1, 'Enterprise 30-Day Retention Policy', 7, 4, 3, 30, 10240, 1, 1);

-- Default Daily Automated Backup Schedule
INSERT IGNORE INTO `backup_schedules` (`id`, `schedule_name`, `backup_scope`, `frequency`, `run_at_time`, `cron_expression`, `storage_location_id`, `retention_policy_id`, `compress_archive`, `encrypt_archive`, `verify_after_backup`, `is_enabled`, `next_run_at`)
VALUES (1, 'Daily Automated Full System Backup', 'full', 'daily', '02:00:00', '0 2 * * *', 1, 1, 1, 1, 1, 1, CONCAT(DATE_ADD(CURDATE(), INTERVAL 1 DAY), ' 02:00:00'));

-- Safe Backup Configuration Defaults
INSERT IGNORE INTO `backup_settings` (`setting_key`, `setting_value`, `is_sensitive`, `description`) VALUES
('encryption_enabled', '1', 0, 'Encrypt backup archives using AES-256-GCM server-side key derivation'),
('compression_enabled', '1', 0, 'Compress SQL dumps with gzip and media archives with tar.gz'),
('verify_after_backup', '1', 0, 'Automatically verify SHA-256, decryption tag, and archive readability'),
('auto_pre_restore_snapshot', '1', 0, 'Create an automatic safety snapshot before any live database restore'),
('staging_db_prefix', 'aqoonlearn_recovery_staging_', 0, 'Database prefix for isolated recovery validation'),
('include_uploads', '1', 0, 'Include student avatars, thumbnails, lesson attachments, certificates, receipts, CMS uploads'),
('include_storage_logs', '0', 0, 'Optionally include application storage logs'),
('pitr_archive_binlogs', '1', 0, 'Flush and archive completed MySQL binary logs when log_bin is ON');

SET FOREIGN_KEY_CHECKS = 1;
