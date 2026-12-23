# AQOONLEARN — Qaab-dhismeedka Database-ka (DATABASE_STRUCTURE.md)

Dokumentigani wuxuu si toos ah uga soo baxay database-ka nool ee **`aqoonlearn_db`** (Engine: `InnoDB`, Character Set: `utf8mb4`), wuxuuna koobayaa dhammaan **67 tables**-ka ku jira nidaamka.

## 1. Macluumaadka Guud
- **Magaca Database-ka:** `aqoonlearn_db`
- **Tirada Guud ee Tables-ka:** `67`
- **Storage Engine:** `InnoDB` (waxay taageertaa Transactions iyo Foreign Keys)
- **Charset / Collation:** `utf8mb4` (taageero buuxda oo Af-Soomaali iyo Unicode ah)

## 2. Qaybaha Waaweyn & Xiriirka Tables-ka
- **Isticmaalayaasha & Amniga:** `users`, `roles`, `permissions`, `role_permissions`, `user_permissions`, `user_sessions`, `auth_tokens`, `password_resets`, `login_attempts`, `rate_limits`, `system_initialization`, `user_preferences`.
- **Koorsooyinka & Waxbarashada:** `categories`, `instructors`, `courses`, `lessons`, `lesson_attachments`, `course_reviews`, `enrollments`, `lesson_progress`, `certificates`.
- **Isgaarsiinta & Ogeysiisyada:** `conversations`, `conversation_participants`, `messages`, `message_recipients`, `communication_attachments`, `communication_delivery_logs`, `communication_audit_logs`, `announcements`, `announcement_recipients`, `notifications`, `support_tickets`, `ticket_replies`, `contact_messages`, `newsletter_subscribers`.
- **Website CMS:** `website_pages`, `page_revisions`, `cms_pages`, `cms_page_revisions`, `cms_collection_items`, `hero_sections`, `banners`, `testimonials`, `faqs`, `navigation_menus`, `website_images`, `website_settings`.
- **Maaliyadda:** `payments`, `refunds`.
- **Maamulka & Diiwaannada:** `admin_activity_logs`, `activity_logs`, `system_logs`, `system_settings`, `system_backups`, `backups`.
- **Backup & Recovery (PITR):** `backup_jobs`, `backup_files`, `backup_schedules`, `backup_storage_locations`, `backup_retention_policies`, `backup_verification_logs`, `backup_recovery_points`, `backup_recovery_jobs`, `backup_recovery_logs`, `backup_binlog_archives`, `backup_alerts`, `backup_settings`.

## 3. Xiriirka Ugu Muhiimsan (ERD)
```mermaid
erDiagram
  roles ||--o{ users : leeyahay
  roles ||--o{ role_permissions : leeyahay
  permissions ||--o{ role_permissions : ku_jira
  users ||--o{ user_preferences : doorasho
  users ||--o{ enrollments : dalbada
  courses ||--o{ enrollments : la_diiwaangeliyaa
  categories ||--o{ courses : qaybiya
  instructors ||--o{ courses : dhiga
  courses ||--o{ lessons : ka_kooban
  lessons ||--o{ lesson_attachments : lifaaqyo
  users ||--o{ lesson_progress : raadraac
  users ||--o{ certificates : hela
  users ||--o{ payments : bixiya
  payments ||--o{ refunds : celin
  conversations ||--o{ conversation_participants : xubno
  conversations ||--o{ messages : fariimo
  messages ||--o{ message_recipients : qaateyaal
  announcements ||--o{ announcement_recipients : qaateyaal
  users ||--o{ notifications : hela
  website_pages ||--o{ page_revisions : nuqullo
```

## 4. Faahfaahinta Dhammaan Tables-ka (67)

### 1. `activity_logs`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `0`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `actor_id` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `actor_role` | `varchar(40)` | `NO` | `-` | `'system'` | `-` |
| `action_type` | `varchar(80)` | `NO` | `MUL` | `NULL` | `-` |
| `description` | `varchar(500)` | `NO` | `-` | `NULL` | `-` |
| `resource_type` | `varchar(80)` | `YES` | `-` | `NULL` | `-` |
| `resource_id` | `varchar(80)` | `YES` | `-` | `NULL` | `-` |
| `status` | `varchar(40)` | `NO` | `-` | `'Completed'` | `-` |
| `ip_address` | `varchar(45)` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `YES` | `-` | `current_timestamp()` | `-` |

**Indexes & Constraints:**
- `idx_act_action` (INDEX): `action_type`
- `idx_act_actor` (INDEX): `actor_id, created_at`
- `PRIMARY` (PRIMARY KEY): `id`

### 2. `admin_activity_logs`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `251`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `admin_id` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `actor_role` | `varchar(40)` | `NO` | `-` | `'system'` | `-` |
| `action` | `varchar(80)` | `NO` | `MUL` | `NULL` | `-` |
| `description` | `varchar(500)` | `NO` | `-` | `NULL` | `-` |
| `resource_type` | `varchar(80)` | `YES` | `-` | `NULL` | `-` |
| `resource_id` | `varchar(80)` | `YES` | `-` | `NULL` | `-` |
| `status` | `varchar(40)` | `NO` | `-` | `'Completed'` | `-` |
| `ip_address` | `varchar(45)` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_act_user`: `admin_id` → `users.id`

**Indexes & Constraints:**
- `idx_act_action` (INDEX): `action`
- `idx_act_admin_date` (INDEX): `admin_id, created_at`
- `PRIMARY` (PRIMARY KEY): `id`

### 3. `announcements`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `2`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `title` | `varchar(200)` | `NO` | `-` | `NULL` | `-` |
| `content` | `text` | `NO` | `-` | `NULL` | `-` |
| `target_audience` | `varchar(60)` | `NO` | `-` | `'Students'` | `-` |
| `targeting_mode` | `enum('all_students','selected_students','all_admins','selected_admins','all_users','instructors','custom_role')` | `NO` | `-` | `'all_students'` | `-` |
| `target_role_id` | `int(10) unsigned` | `YES` | `-` | `NULL` | `-` |
| `priority` | `enum('low','normal','high','urgent')` | `NO` | `-` | `'normal'` | `-` |
| `is_pinned` | `tinyint(1)` | `NO` | `-` | `0` | `-` |
| `status` | `enum('Draft','Published','Pending','Archived')` | `NO` | `-` | `'Published'` | `-` |
| `published_by` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `published_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `scheduled_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `expires_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Foreign Keys:**
- `fk_ann_publisher`: `published_by` → `users.id`

**Indexes & Constraints:**
- `fk_ann_publisher` (INDEX): `published_by`
- `PRIMARY` (PRIMARY KEY): `id`

### 4. `announcement_recipients`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `6`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `announcement_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `user_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `is_read` | `tinyint(1)` | `NO` | `-` | `0` | `-` |
| `read_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `acknowledged_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_ar_announcement`: `announcement_id` → `announcements.id`
- `fk_ar_user`: `user_id` → `users.id`

**Indexes & Constraints:**
- `idx_ar_user_read` (INDEX): `user_id, is_read`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_ann_recipient` (UNIQUE): `announcement_id, user_id`

### 5. `auth_tokens`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `0`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `user_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `token_hash` | `char(64)` | `NO` | `UNI` | `NULL` | `-` |
| `portal` | `enum('student','admin')` | `NO` | `-` | `'student'` | `-` |
| `ip_address` | `varchar(45)` | `YES` | `-` | `NULL` | `-` |
| `user_agent` | `varchar(255)` | `YES` | `-` | `NULL` | `-` |
| `expires_at` | `datetime` | `NO` | `-` | `NULL` | `-` |
| `revoked_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `YES` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_tokens_user`: `user_id` → `users.id`

**Indexes & Constraints:**
- `idx_tokens_user` (INDEX): `user_id, revoked_at`
- `PRIMARY` (PRIMARY KEY): `id`
- `token_hash` (UNIQUE): `token_hash`

### 6. `backups`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `0`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `filename` | `varchar(200)` | `NO` | `-` | `NULL` | `-` |
| `size` | `varchar(40)` | `NO` | `-` | `NULL` | `-` |
| `status` | `varchar(40)` | `NO` | `-` | `'Completed'` | `-` |
| `created_by` | `bigint(20) unsigned` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `YES` | `-` | `current_timestamp()` | `-` |

**Indexes & Constraints:**
- `PRIMARY` (PRIMARY KEY): `id`

### 7. `backup_alerts`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `2`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `alert_type` | `enum('backup_failed','verification_failed','pitr_unavailable','storage_unreachable','retention_warning','recovery_event')` | `NO` | `-` | `'backup_failed'` | `-` |
| `severity` | `enum('info','warning','critical')` | `NO` | `-` | `'warning'` | `-` |
| `title` | `varchar(200)` | `NO` | `-` | `NULL` | `-` |
| `message` | `text` | `NO` | `-` | `NULL` | `-` |
| `related_job_id` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `is_resolved` | `tinyint(1)` | `NO` | `MUL` | `0` | `-` |
| `resolved_by` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `resolved_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_ba_job`: `related_job_id` → `backup_jobs.id`
- `fk_ba_resolver`: `resolved_by` → `users.id`

**Indexes & Constraints:**
- `fk_ba_job` (INDEX): `related_job_id`
- `fk_ba_resolver` (INDEX): `resolved_by`
- `idx_ba_resolved_sev` (INDEX): `is_resolved, severity, created_at`
- `PRIMARY` (PRIMARY KEY): `id`

### 8. `backup_binlog_archives`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `0`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `binlog_filename` | `varchar(160)` | `NO` | `UNI` | `NULL` | `-` |
| `server_id` | `bigint(20) unsigned` | `NO` | `-` | `1` | `-` |
| `file_size_bytes` | `bigint(20) unsigned` | `NO` | `-` | `0` | `-` |
| `first_event_at` | `datetime` | `YES` | `MUL` | `NULL` | `-` |
| `last_event_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `start_position` | `bigint(20) unsigned` | `NO` | `-` | `4` | `-` |
| `end_position` | `bigint(20) unsigned` | `YES` | `-` | `NULL` | `-` |
| `archive_path` | `varchar(500)` | `NO` | `-` | `NULL` | `-` |
| `storage_location_id` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `is_compressed` | `tinyint(1)` | `NO` | `-` | `1` | `-` |
| `is_encrypted` | `tinyint(1)` | `NO` | `-` | `1` | `-` |
| `encryption_iv` | `varchar(64)` | `YES` | `-` | `NULL` | `-` |
| `encryption_tag` | `varchar(64)` | `YES` | `-` | `NULL` | `-` |
| `sha256_checksum` | `char(64)` | `NO` | `-` | `NULL` | `-` |
| `archived_by` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `archived_at` | `datetime` | `NO` | `-` | `current_timestamp()` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_bba_storage`: `storage_location_id` → `backup_storage_locations.id`
- `fk_bba_user`: `archived_by` → `users.id`

**Indexes & Constraints:**
- `fk_bba_storage` (INDEX): `storage_location_id`
- `fk_bba_user` (INDEX): `archived_by`
- `idx_bba_events` (INDEX): `first_event_at, last_event_at`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_bba_filename` (UNIQUE): `binlog_filename`

### 9. `backup_files`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `5`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `backup_job_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `artifact_type` | `enum('database_dump','media_archive','manifest','combined_bundle')` | `NO` | `-` | `'database_dump'` | `-` |
| `file_name` | `varchar(255)` | `NO` | `-` | `NULL` | `-` |
| `relative_path` | `varchar(500)` | `NO` | `-` | `NULL` | `-` |
| `storage_location_id` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `remote_object_key` | `varchar(500)` | `YES` | `-` | `NULL` | `-` |
| `size_bytes` | `bigint(20) unsigned` | `NO` | `-` | `0` | `-` |
| `uncompressed_bytes` | `bigint(20) unsigned` | `NO` | `-` | `0` | `-` |
| `is_compressed` | `tinyint(1)` | `NO` | `-` | `1` | `-` |
| `is_encrypted` | `tinyint(1)` | `NO` | `-` | `1` | `-` |
| `encryption_iv` | `varchar(64)` | `YES` | `-` | `NULL` | `-` |
| `encryption_tag` | `varchar(64)` | `YES` | `-` | `NULL` | `-` |
| `sha256_checksum` | `char(64)` | `NO` | `MUL` | `NULL` | `-` |
| `file_count` | `int(10) unsigned` | `NO` | `-` | `0` | `-` |
| `exists_locally` | `tinyint(1)` | `NO` | `-` | `1` | `-` |
| `exists_remotely` | `tinyint(1)` | `NO` | `-` | `0` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_bf_job`: `backup_job_id` → `backup_jobs.id`
- `fk_bf_storage`: `storage_location_id` → `backup_storage_locations.id`

**Indexes & Constraints:**
- `fk_bf_storage` (INDEX): `storage_location_id`
- `idx_bf_checksum` (INDEX): `sha256_checksum`
- `idx_bf_job` (INDEX): `backup_job_id, artifact_type`
- `PRIMARY` (PRIMARY KEY): `id`

### 10. `backup_jobs`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `3`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `job_uuid` | `char(36)` | `NO` | `UNI` | `NULL` | `-` |
| `job_type` | `enum('manual','scheduled','pre_restore_safety','pitr_base')` | `NO` | `MUL` | `'manual'` | `-` |
| `backup_scope` | `enum('full','database','files')` | `NO` | `-` | `'full'` | `-` |
| `status` | `enum('Pending','Running','Completed','Failed','Verified','VerificationFailed','Pruned')` | `NO` | `MUL` | `'Pending'` | `-` |
| `schedule_id` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `storage_location_id` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `triggered_by` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `mysql_version` | `varchar(64)` | `YES` | `-` | `NULL` | `-` |
| `binlog_enabled_at_backup` | `tinyint(1)` | `NO` | `-` | `0` | `-` |
| `binlog_file` | `varchar(120)` | `YES` | `-` | `NULL` | `-` |
| `binlog_position` | `bigint(20) unsigned` | `YES` | `-` | `NULL` | `-` |
| `database_name` | `varchar(100)` | `YES` | `-` | `NULL` | `-` |
| `tables_count` | `int(10) unsigned` | `NO` | `-` | `0` | `-` |
| `files_count` | `int(10) unsigned` | `NO` | `-` | `0` | `-` |
| `total_size_bytes` | `bigint(20) unsigned` | `NO` | `-` | `0` | `-` |
| `compressed_size_bytes` | `bigint(20) unsigned` | `NO` | `-` | `0` | `-` |
| `is_compressed` | `tinyint(1)` | `NO` | `-` | `1` | `-` |
| `is_encrypted` | `tinyint(1)` | `NO` | `-` | `1` | `-` |
| `encryption_algorithm` | `varchar(40)` | `YES` | `-` | `'aes-256-gcm'` | `-` |
| `checksum_sha256` | `char(64)` | `YES` | `-` | `NULL` | `-` |
| `verification_status` | `enum('Pending','Passed','Failed')` | `NO` | `MUL` | `'Pending'` | `-` |
| `verified_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `manifest_json` | `longtext` | `YES` | `-` | `NULL` | `-` |
| `error_message` | `text` | `YES` | `-` | `NULL` | `-` |
| `started_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `completed_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Foreign Keys:**
- `fk_bj_schedule`: `schedule_id` → `backup_schedules.id`
- `fk_bj_storage`: `storage_location_id` → `backup_storage_locations.id`
- `fk_bj_user`: `triggered_by` → `users.id`

**Indexes & Constraints:**
- `fk_bj_schedule` (INDEX): `schedule_id`
- `fk_bj_storage` (INDEX): `storage_location_id`
- `fk_bj_user` (INDEX): `triggered_by`
- `idx_bj_status_created` (INDEX): `status, created_at`
- `idx_bj_type_scope` (INDEX): `job_type, backup_scope`
- `idx_bj_verification` (INDEX): `verification_status`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_bj_uuid` (UNIQUE): `job_uuid`

### 11. `backup_recovery_jobs`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `0`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `recovery_uuid` | `char(36)` | `NO` | `UNI` | `NULL` | `-` |
| `backup_job_id` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `recovery_point_id` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `recovery_mode` | `enum('full_staging','pitr_staging','full_live','pitr_live','files_only')` | `NO` | `-` | `'full_staging'` | `-` |
| `target_database` | `varchar(120)` | `NO` | `-` | `NULL` | `-` |
| `pitr_target_datetime` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `restore_files` | `tinyint(1)` | `NO` | `-` | `1` | `-` |
| `pre_restore_backup_id` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `confirmation_phrase` | `varchar(120)` | `YES` | `-` | `NULL` | `-` |
| `status` | `enum('Pending','Running','Verifying','Completed','Failed','RolledBack')` | `NO` | `MUL` | `'Pending'` | `-` |
| `tables_restored` | `int(10) unsigned` | `NO` | `-` | `0` | `-` |
| `files_restored` | `int(10) unsigned` | `NO` | `-` | `0` | `-` |
| `verification_passed` | `tinyint(1)` | `NO` | `-` | `0` | `-` |
| `verification_summary` | `text` | `YES` | `-` | `NULL` | `-` |
| `error_message` | `text` | `YES` | `-` | `NULL` | `-` |
| `initiated_by` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `started_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `completed_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_brj_backup`: `backup_job_id` → `backup_jobs.id`
- `fk_brj_point`: `recovery_point_id` → `backup_recovery_points.id`
- `fk_brj_safety`: `pre_restore_backup_id` → `backup_jobs.id`
- `fk_brj_user`: `initiated_by` → `users.id`

**Indexes & Constraints:**
- `fk_brj_backup` (INDEX): `backup_job_id`
- `fk_brj_point` (INDEX): `recovery_point_id`
- `fk_brj_safety` (INDEX): `pre_restore_backup_id`
- `fk_brj_user` (INDEX): `initiated_by`
- `idx_brj_status_created` (INDEX): `status, created_at`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_brj_uuid` (UNIQUE): `recovery_uuid`

### 12. `backup_recovery_logs`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `0`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `recovery_job_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `step_order` | `int(10) unsigned` | `NO` | `-` | `1` | `-` |
| `log_level` | `enum('INFO','WARNING','ERROR')` | `NO` | `-` | `'INFO'` | `-` |
| `phase` | `varchar(60)` | `NO` | `-` | `'prepare'` | `-` |
| `message` | `text` | `NO` | `-` | `NULL` | `-` |
| `context_json` | `text` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_brl_job`: `recovery_job_id` → `backup_recovery_jobs.id`

**Indexes & Constraints:**
- `idx_brl_job_step` (INDEX): `recovery_job_id, step_order`
- `PRIMARY` (PRIMARY KEY): `id`

### 13. `backup_recovery_points`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `3`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `backup_job_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `recovery_type` | `enum('full_snapshot','pitr_window')` | `NO` | `-` | `'full_snapshot'` | `-` |
| `label` | `varchar(180)` | `NO` | `-` | `NULL` | `-` |
| `point_timestamp` | `datetime` | `NO` | `-` | `NULL` | `-` |
| `binlog_start_file` | `varchar(160)` | `YES` | `-` | `NULL` | `-` |
| `binlog_start_pos` | `bigint(20) unsigned` | `YES` | `-` | `NULL` | `-` |
| `binlog_end_file` | `varchar(160)` | `YES` | `-` | `NULL` | `-` |
| `binlog_end_pos` | `bigint(20) unsigned` | `YES` | `-` | `NULL` | `-` |
| `is_consistent` | `tinyint(1)` | `NO` | `-` | `1` | `-` |
| `notes` | `varchar(500)` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_brpt_job`: `backup_job_id` → `backup_jobs.id`

**Indexes & Constraints:**
- `idx_brpt_job_ts` (INDEX): `backup_job_id, point_timestamp`
- `PRIMARY` (PRIMARY KEY): `id`

### 14. `backup_retention_policies`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `1`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `policy_name` | `varchar(120)` | `NO` | `UNI` | `NULL` | `-` |
| `keep_daily` | `int(10) unsigned` | `NO` | `-` | `7` | `-` |
| `keep_weekly` | `int(10) unsigned` | `NO` | `-` | `4` | `-` |
| `keep_monthly` | `int(10) unsigned` | `NO` | `-` | `3` | `-` |
| `max_total_archives` | `int(10) unsigned` | `NO` | `-` | `30` | `-` |
| `max_storage_mb` | `int(10) unsigned` | `NO` | `-` | `10240` | `-` |
| `auto_prune` | `tinyint(1)` | `NO` | `-` | `1` | `-` |
| `is_default` | `tinyint(1)` | `NO` | `-` | `0` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Indexes & Constraints:**
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_brp_name` (UNIQUE): `policy_name`

### 15. `backup_schedules`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `1`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `schedule_name` | `varchar(140)` | `NO` | `UNI` | `NULL` | `-` |
| `backup_scope` | `enum('full','database','files','binlog_archive')` | `NO` | `-` | `'full'` | `-` |
| `frequency` | `enum('hourly','daily','weekly','custom_cron')` | `NO` | `-` | `'daily'` | `-` |
| `run_at_time` | `time` | `NO` | `-` | `'02:00:00'` | `-` |
| `day_of_week` | `tinyint(3) unsigned` | `YES` | `-` | `NULL` | `-` |
| `cron_expression` | `varchar(60)` | `NO` | `-` | `'0 2 * * *'` | `-` |
| `storage_location_id` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `retention_policy_id` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `compress_archive` | `tinyint(1)` | `NO` | `-` | `1` | `-` |
| `encrypt_archive` | `tinyint(1)` | `NO` | `-` | `1` | `-` |
| `verify_after_backup` | `tinyint(1)` | `NO` | `-` | `1` | `-` |
| `is_enabled` | `tinyint(1)` | `NO` | `MUL` | `1` | `-` |
| `last_run_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `next_run_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `created_by` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Foreign Keys:**
- `fk_bsch_creator`: `created_by` → `users.id`
- `fk_bsch_retention`: `retention_policy_id` → `backup_retention_policies.id`
- `fk_bsch_storage`: `storage_location_id` → `backup_storage_locations.id`

**Indexes & Constraints:**
- `fk_bsch_creator` (INDEX): `created_by`
- `fk_bsch_retention` (INDEX): `retention_policy_id`
- `fk_bsch_storage` (INDEX): `storage_location_id`
- `idx_bsch_enabled_next` (INDEX): `is_enabled, next_run_at`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_bsch_name` (UNIQUE): `schedule_name`

### 16. `backup_settings`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `8`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `int(10) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `setting_key` | `varchar(100)` | `NO` | `UNI` | `NULL` | `-` |
| `setting_value` | `longtext` | `YES` | `-` | `NULL` | `-` |
| `is_sensitive` | `tinyint(1)` | `NO` | `-` | `0` | `-` |
| `description` | `varchar(255)` | `YES` | `-` | `NULL` | `-` |
| `updated_by` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Foreign Keys:**
- `fk_bset_user`: `updated_by` → `users.id`

**Indexes & Constraints:**
- `fk_bset_user` (INDEX): `updated_by`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_bset_key` (UNIQUE): `setting_key`

### 17. `backup_storage_locations`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `1`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `name` | `varchar(120)` | `NO` | `UNI` | `NULL` | `-` |
| `storage_type` | `enum('local','s3','s3_compatible','remote_sftp','remote_http')` | `NO` | `MUL` | `'local'` | `-` |
| `endpoint_url` | `varchar(255)` | `YES` | `-` | `NULL` | `-` |
| `bucket_or_path` | `varchar(255)` | `NO` | `-` | `NULL` | `-` |
| `region` | `varchar(80)` | `YES` | `-` | `NULL` | `-` |
| `path_prefix` | `varchar(160)` | `YES` | `-` | `'aqoonlearn-backups/'` | `-` |
| `encrypted_credentials` | `text` | `YES` | `-` | `NULL` | `-` |
| `credentials_iv` | `varchar(64)` | `YES` | `-` | `NULL` | `-` |
| `is_default` | `tinyint(1)` | `NO` | `-` | `0` | `-` |
| `is_active` | `tinyint(1)` | `NO` | `-` | `1` | `-` |
| `last_tested_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `last_test_status` | `enum('untested','reachable','unreachable')` | `NO` | `-` | `'untested'` | `-` |
| `last_test_message` | `varchar(500)` | `YES` | `-` | `NULL` | `-` |
| `created_by` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Foreign Keys:**
- `fk_bsl_creator`: `created_by` → `users.id`

**Indexes & Constraints:**
- `fk_bsl_creator` (INDEX): `created_by`
- `idx_bsl_type_active` (INDEX): `storage_type, is_active`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_bsl_name` (UNIQUE): `name`

### 18. `backup_verification_logs`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `17`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `backup_job_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `verification_type` | `enum('checksum','decrypt_test','archive_integrity','sql_parse','staging_restore')` | `NO` | `-` | `'checksum'` | `-` |
| `status` | `enum('Passed','Warning','Failed')` | `NO` | `-` | `'Passed'` | `-` |
| `expected_checksum` | `char(64)` | `YES` | `-` | `NULL` | `-` |
| `actual_checksum` | `char(64)` | `YES` | `-` | `NULL` | `-` |
| `details` | `text` | `YES` | `-` | `NULL` | `-` |
| `verified_by` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `verified_at` | `datetime` | `NO` | `-` | `current_timestamp()` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_bvl_job`: `backup_job_id` → `backup_jobs.id`
- `fk_bvl_user`: `verified_by` → `users.id`

**Indexes & Constraints:**
- `fk_bvl_user` (INDEX): `verified_by`
- `idx_bvl_job_status` (INDEX): `backup_job_id, status`
- `PRIMARY` (PRIMARY KEY): `id`

### 19. `banners`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `0`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `int(10) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `title` | `varchar(200)` | `NO` | `-` | `NULL` | `-` |
| `description` | `text` | `YES` | `-` | `NULL` | `-` |
| `image` | `varchar(255)` | `YES` | `-` | `NULL` | `-` |
| `target_url` | `varchar(255)` | `YES` | `-` | `NULL` | `-` |
| `status` | `enum('Draft','Published','Pending','Archived')` | `NO` | `MUL` | `'Published'` | `-` |
| `start_date` | `date` | `YES` | `-` | `NULL` | `-` |
| `end_date` | `date` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Indexes & Constraints:**
- `idx_banners_status` (INDEX): `status`
- `PRIMARY` (PRIMARY KEY): `id`

### 20. `categories`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `4`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `int(10) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `category_name` | `varchar(120)` | `NO` | `-` | `NULL` | `-` |
| `slug` | `varchar(140)` | `NO` | `UNI` | `NULL` | `-` |
| `description` | `text` | `YES` | `-` | `NULL` | `-` |
| `image` | `varchar(255)` | `YES` | `-` | `NULL` | `-` |
| `status` | `enum('Active','Inactive','Archived')` | `NO` | `MUL` | `'Active'` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Indexes & Constraints:**
- `idx_categories_status` (INDEX): `status`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_categories_slug` (UNIQUE): `slug`

### 21. `certificates`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `3`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `student_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `course_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `certificate_number` | `varchar(64)` | `NO` | `UNI` | `NULL` | `-` |
| `issue_date` | `date` | `NO` | `-` | `NULL` | `-` |
| `certificate_file` | `varchar(255)` | `YES` | `-` | `NULL` | `-` |
| `status` | `enum('Active','Revoked')` | `NO` | `-` | `'Active'` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_cert_course`: `course_id` → `courses.id`
- `fk_cert_student`: `student_id` → `users.id`

**Indexes & Constraints:**
- `fk_cert_course` (INDEX): `course_id`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_certificate_number` (UNIQUE): `certificate_number`
- `uq_certificate_student_course` (UNIQUE): `student_id, course_id`

### 22. `cms_collection_items`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `0`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `resource` | `varchar(60)` | `NO` | `MUL` | `NULL` | `-` |
| `data_json` | `longtext` | `NO` | `-` | `NULL` | `-` |
| `sort_order` | `int(11)` | `NO` | `-` | `0` | `-` |
| `status` | `enum('Draft','Published','Pending','Archived')` | `NO` | `-` | `'Published'` | `-` |
| `is_active` | `tinyint(1)` | `NO` | `-` | `1` | `-` |
| `updated_by` | `bigint(20) unsigned` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `YES` | `-` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `YES` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Indexes & Constraints:**
- `idx_cms_col_res` (INDEX): `resource, status, is_active`
- `PRIMARY` (PRIMARY KEY): `id`

### 23. `cms_pages`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `0`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `int(10) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `page_key` | `varchar(80)` | `NO` | `UNI` | `NULL` | `-` |
| `title` | `varchar(200)` | `NO` | `-` | `NULL` | `-` |
| `content_json` | `longtext` | `NO` | `-` | `NULL` | `-` |
| `seo_title` | `varchar(200)` | `YES` | `-` | `NULL` | `-` |
| `seo_description` | `text` | `YES` | `-` | `NULL` | `-` |
| `seo_keywords` | `varchar(255)` | `YES` | `-` | `NULL` | `-` |
| `status` | `enum('Draft','Published','Pending','Archived')` | `NO` | `-` | `'Published'` | `-` |
| `is_active` | `tinyint(1)` | `NO` | `-` | `1` | `-` |
| `updated_by` | `bigint(20) unsigned` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `YES` | `-` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `YES` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Indexes & Constraints:**
- `page_key` (UNIQUE): `page_key`
- `PRIMARY` (PRIMARY KEY): `id`

### 24. `cms_page_revisions`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `0`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `page_key` | `varchar(80)` | `NO` | `MUL` | `NULL` | `-` |
| `content_json` | `longtext` | `NO` | `-` | `NULL` | `-` |
| `status` | `varchar(30)` | `NO` | `-` | `NULL` | `-` |
| `edited_by` | `bigint(20) unsigned` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `YES` | `-` | `current_timestamp()` | `-` |

**Indexes & Constraints:**
- `idx_cms_rev_key` (INDEX): `page_key`
- `PRIMARY` (PRIMARY KEY): `id`

### 25. `communication_attachments`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `0`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `message_id` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `announcement_id` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `uploaded_by` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `original_name` | `varchar(255)` | `NO` | `-` | `NULL` | `-` |
| `stored_name` | `varchar(255)` | `NO` | `-` | `NULL` | `-` |
| `file_path` | `varchar(500)` | `NO` | `-` | `NULL` | `-` |
| `mime_type` | `varchar(120)` | `NO` | `-` | `NULL` | `-` |
| `file_size_bytes` | `bigint(20) unsigned` | `NO` | `-` | `0` | `-` |
| `sha256_checksum` | `char(64)` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_ca_announcement`: `announcement_id` → `announcements.id`
- `fk_ca_message`: `message_id` → `messages.id`
- `fk_ca_uploader`: `uploaded_by` → `users.id`

**Indexes & Constraints:**
- `idx_ca_announcement` (INDEX): `announcement_id`
- `idx_ca_message` (INDEX): `message_id`
- `idx_ca_uploader` (INDEX): `uploaded_by`
- `PRIMARY` (PRIMARY KEY): `id`

### 26. `communication_audit_logs`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `2`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `actor_id` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `actor_role` | `varchar(40)` | `NO` | `-` | `'system'` | `-` |
| `action` | `varchar(80)` | `NO` | `-` | `NULL` | `-` |
| `entity_type` | `varchar(60)` | `NO` | `MUL` | `NULL` | `-` |
| `entity_id` | `varchar(80)` | `YES` | `-` | `NULL` | `-` |
| `description` | `varchar(500)` | `NO` | `-` | `NULL` | `-` |
| `metadata_json` | `text` | `YES` | `-` | `NULL` | `-` |
| `ip_address` | `varchar(45)` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_cal_actor`: `actor_id` → `users.id`

**Indexes & Constraints:**
- `idx_cal_actor` (INDEX): `actor_id, created_at`
- `idx_cal_entity` (INDEX): `entity_type, entity_id`
- `PRIMARY` (PRIMARY KEY): `id`

### 27. `communication_delivery_logs`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `27`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `channel` | `enum('in_app','email','push','announcement')` | `NO` | `-` | `'in_app'` | `-` |
| `reference_type` | `enum('message','announcement','notification')` | `NO` | `MUL` | `'message'` | `-` |
| `reference_id` | `bigint(20) unsigned` | `NO` | `-` | `NULL` | `-` |
| `recipient_user_id` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `recipient_address` | `varchar(200)` | `YES` | `-` | `NULL` | `-` |
| `delivery_status` | `enum('queued','sent','delivered','bounced','failed')` | `NO` | `-` | `'queued'` | `-` |
| `attempt_count` | `int(10) unsigned` | `NO` | `-` | `1` | `-` |
| `error_message` | `varchar(500)` | `YES` | `-` | `NULL` | `-` |
| `dispatched_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `MUL` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Foreign Keys:**
- `fk_cdl_user`: `recipient_user_id` → `users.id`

**Indexes & Constraints:**
- `idx_cdl_created` (INDEX): `created_at`
- `idx_cdl_ref` (INDEX): `reference_type, reference_id`
- `idx_cdl_user_status` (INDEX): `recipient_user_id, delivery_status`
- `PRIMARY` (PRIMARY KEY): `id`

### 28. `contact_messages`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `0`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `full_name` | `varchar(150)` | `NO` | `-` | `NULL` | `-` |
| `email` | `varchar(160)` | `NO` | `-` | `NULL` | `-` |
| `subject` | `varchar(200)` | `NO` | `-` | `NULL` | `-` |
| `message` | `text` | `NO` | `-` | `NULL` | `-` |
| `status` | `enum('Pending','Replied','Archived')` | `NO` | `-` | `'Pending'` | `-` |
| `replied_by` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `reply_message` | `text` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_cm_replier`: `replied_by` → `users.id`

**Indexes & Constraints:**
- `fk_cm_replier` (INDEX): `replied_by`
- `PRIMARY` (PRIMARY KEY): `id`

### 29. `conversations`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `4`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `conversation_uuid` | `char(36)` | `NO` | `UNI` | `NULL` | `-` |
| `title` | `varchar(200)` | `YES` | `-` | `NULL` | `-` |
| `description` | `text` | `YES` | `-` | `NULL` | `-` |
| `avatar_path` | `varchar(255)` | `YES` | `-` | `NULL` | `-` |
| `conversation_type` | `enum('direct','group','course','support')` | `NO` | `MUL` | `'direct'` | `-` |
| `course_id` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `created_by` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `is_archived` | `tinyint(1)` | `NO` | `-` | `0` | `-` |
| `status` | `enum('Active','Inactive','Archived')` | `NO` | `-` | `'Active'` | `-` |
| `allow_member_leave` | `tinyint(1)` | `NO` | `-` | `0` | `-` |
| `last_message_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Foreign Keys:**
- `fk_conv_course`: `course_id` → `courses.id`
- `fk_conv_creator`: `created_by` → `users.id`

**Indexes & Constraints:**
- `fk_conv_creator` (INDEX): `created_by`
- `idx_conversations_course` (INDEX): `course_id`
- `idx_conversations_type_last` (INDEX): `conversation_type, last_message_at`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_conversations_uuid` (UNIQUE): `conversation_uuid`

### 30. `conversation_participants`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `11`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `conversation_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `user_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `participant_role` | `enum('owner','moderator','member')` | `NO` | `-` | `'member'` | `-` |
| `last_read_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `is_muted` | `tinyint(1)` | `NO` | `-` | `0` | `-` |
| `joined_at` | `datetime` | `NO` | `-` | `current_timestamp()` | `-` |
| `left_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Foreign Keys:**
- `fk_cp_conversation`: `conversation_id` → `conversations.id`
- `fk_cp_user`: `user_id` → `users.id`

**Indexes & Constraints:**
- `idx_conv_part_user` (INDEX): `user_id, left_at`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_conv_participant` (UNIQUE): `conversation_id, user_id`

### 31. `courses`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `3`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `title` | `varchar(200)` | `NO` | `-` | `NULL` | `-` |
| `slug` | `varchar(220)` | `NO` | `UNI` | `NULL` | `-` |
| `description` | `text` | `NO` | `-` | `NULL` | `-` |
| `thumbnail` | `varchar(255)` | `YES` | `-` | `NULL` | `-` |
| `category_id` | `int(10) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `instructor_id` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `price` | `decimal(10,2)` | `NO` | `-` | `0.00` | `-` |
| `currency` | `varchar(10)` | `NO` | `-` | `'USD'` | `-` |
| `duration` | `varchar(60)` | `YES` | `-` | `NULL` | `-` |
| `difficulty` | `enum('Beginner','Intermediate','Advanced')` | `NO` | `-` | `'Beginner'` | `-` |
| `requirements` | `text` | `YES` | `-` | `NULL` | `-` |
| `learning_outcomes` | `text` | `YES` | `-` | `NULL` | `-` |
| `is_featured` | `tinyint(1)` | `NO` | `-` | `0` | `-` |
| `status` | `enum('Published','Draft','Pending','Archived')` | `NO` | `MUL` | `'Draft'` | `-` |
| `published_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `deleted_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Foreign Keys:**
- `fk_courses_category`: `category_id` → `categories.id`
- `fk_courses_instructor`: `instructor_id` → `instructors.id`

**Indexes & Constraints:**
- `idx_courses_category` (INDEX): `category_id`
- `idx_courses_instructor` (INDEX): `instructor_id`
- `idx_courses_status` (INDEX): `status`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_courses_slug` (UNIQUE): `slug`

### 32. `course_reviews`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `0`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `student_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `course_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `rating` | `tinyint(3) unsigned` | `NO` | `-` | `NULL` | `-` |
| `review` | `text` | `NO` | `-` | `NULL` | `-` |
| `status` | `enum('Pending','Approved','Rejected')` | `NO` | `-` | `'Pending'` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_reviews_course`: `course_id` → `courses.id`
- `fk_reviews_student`: `student_id` → `users.id`

**Indexes & Constraints:**
- `idx_reviews_course_status` (INDEX): `course_id, status`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_review_student_course` (UNIQUE): `student_id, course_id`

### 33. `enrollments`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `5`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `student_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `course_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `enrollment_status` | `enum('Pending','Approved','Rejected','Completed','Revoked')` | `NO` | `MUL` | `'Pending'` | `-` |
| `requested_at` | `datetime` | `NO` | `-` | `current_timestamp()` | `-` |
| `reviewed_by` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `reviewed_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `rejection_reason` | `text` | `YES` | `-` | `NULL` | `-` |
| `completed_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Foreign Keys:**
- `fk_enr_course`: `course_id` → `courses.id`
- `fk_enr_reviewer`: `reviewed_by` → `users.id`
- `fk_enr_student`: `student_id` → `users.id`

**Indexes & Constraints:**
- `fk_enr_reviewer` (INDEX): `reviewed_by`
- `idx_enrollments_course` (INDEX): `course_id`
- `idx_enrollments_status` (INDEX): `enrollment_status`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_enrollment_student_course` (UNIQUE): `student_id, course_id`

### 34. `faqs`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `2`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `int(10) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `question` | `varchar(300)` | `NO` | `-` | `NULL` | `-` |
| `answer` | `text` | `NO` | `-` | `NULL` | `-` |
| `category` | `varchar(80)` | `NO` | `-` | `'General'` | `-` |
| `status` | `enum('Draft','Published','Pending','Archived')` | `NO` | `MUL` | `'Published'` | `-` |
| `sort_order` | `int(11)` | `NO` | `-` | `1` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Indexes & Constraints:**
- `idx_faqs_status_order` (INDEX): `status, sort_order`
- `PRIMARY` (PRIMARY KEY): `id`

### 35. `hero_sections`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `1`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `int(10) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `title` | `varchar(200)` | `NO` | `-` | `NULL` | `-` |
| `subtitle` | `varchar(200)` | `YES` | `-` | `NULL` | `-` |
| `description` | `text` | `YES` | `-` | `NULL` | `-` |
| `image` | `varchar(255)` | `YES` | `-` | `NULL` | `-` |
| `button_text` | `varchar(80)` | `YES` | `-` | `NULL` | `-` |
| `button_link` | `varchar(255)` | `YES` | `-` | `NULL` | `-` |
| `status` | `enum('Draft','Published','Pending','Archived')` | `NO` | `MUL` | `'Published'` | `-` |
| `sort_order` | `int(11)` | `NO` | `-` | `1` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Indexes & Constraints:**
- `idx_heroes_status_order` (INDEX): `status, sort_order`
- `PRIMARY` (PRIMARY KEY): `id`

### 36. `instructors`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `3`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `user_id` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `full_name` | `varchar(150)` | `NO` | `-` | `NULL` | `-` |
| `email` | `varchar(160)` | `NO` | `UNI` | `NULL` | `-` |
| `specialty` | `varchar(140)` | `YES` | `-` | `NULL` | `-` |
| `experience` | `varchar(100)` | `YES` | `-` | `NULL` | `-` |
| `bio` | `text` | `YES` | `-` | `NULL` | `-` |
| `avatar` | `varchar(255)` | `YES` | `-` | `NULL` | `-` |
| `status` | `enum('Active','Inactive','Suspended')` | `NO` | `-` | `'Active'` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Foreign Keys:**
- `fk_instructors_user`: `user_id` → `users.id`

**Indexes & Constraints:**
- `fk_instructors_user` (INDEX): `user_id`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_instructors_email` (UNIQUE): `email`

### 37. `lessons`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `5`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `course_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `title` | `varchar(200)` | `NO` | `-` | `NULL` | `-` |
| `description` | `text` | `YES` | `-` | `NULL` | `-` |
| `content` | `longtext` | `YES` | `-` | `NULL` | `-` |
| `video_url` | `varchar(500)` | `YES` | `-` | `NULL` | `-` |
| `duration` | `varchar(60)` | `YES` | `-` | `NULL` | `-` |
| `lesson_order` | `int(10) unsigned` | `NO` | `-` | `1` | `-` |
| `is_free` | `tinyint(1)` | `NO` | `-` | `0` | `-` |
| `status` | `enum('Published','Draft','Pending','Archived')` | `NO` | `-` | `'Published'` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Foreign Keys:**
- `fk_lessons_course`: `course_id` → `courses.id`

**Indexes & Constraints:**
- `idx_lessons_course_order` (INDEX): `course_id, lesson_order`
- `PRIMARY` (PRIMARY KEY): `id`

### 38. `lesson_attachments`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `1`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `lesson_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `file_name` | `varchar(255)` | `NO` | `-` | `NULL` | `-` |
| `file_path` | `varchar(500)` | `NO` | `-` | `NULL` | `-` |
| `file_type` | `varchar(100)` | `YES` | `-` | `NULL` | `-` |
| `file_size` | `bigint(20) unsigned` | `NO` | `-` | `0` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_attach_lesson`: `lesson_id` → `lessons.id`

**Indexes & Constraints:**
- `idx_attach_lesson` (INDEX): `lesson_id`
- `PRIMARY` (PRIMARY KEY): `id`

### 39. `lesson_progress`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `5`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `student_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `course_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `lesson_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `is_completed` | `tinyint(1)` | `NO` | `-` | `0` | `-` |
| `completed_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `last_accessed_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Foreign Keys:**
- `fk_lp_course`: `course_id` → `courses.id`
- `fk_lp_lesson`: `lesson_id` → `lessons.id`
- `fk_lp_student`: `student_id` → `users.id`

**Indexes & Constraints:**
- `fk_lp_course` (INDEX): `course_id`
- `fk_lp_lesson` (INDEX): `lesson_id`
- `idx_progress_student_course` (INDEX): `student_id, course_id`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_progress_student_lesson` (UNIQUE): `student_id, lesson_id`

### 40. `login_attempts`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `38`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `email` | `varchar(160)` | `NO` | `MUL` | `NULL` | `-` |
| `ip_address` | `varchar(45)` | `NO` | `-` | `NULL` | `-` |
| `attempt_status` | `enum('Success','Failed','Blocked')` | `NO` | `-` | `'Failed'` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Indexes & Constraints:**
- `idx_login_attempts_email_ip` (INDEX): `email, ip_address, created_at`
- `PRIMARY` (PRIMARY KEY): `id`

### 41. `messages`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `0`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `conversation_id` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `sender_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `receiver_id` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `parent_message_id` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `subject` | `varchar(200)` | `YES` | `-` | `NULL` | `-` |
| `message_type` | `enum('text','system','file')` | `NO` | `-` | `'text'` | `-` |
| `idempotency_key` | `varchar(100)` | `YES` | `-` | `NULL` | `-` |
| `message_content` | `text` | `NO` | `-` | `NULL` | `-` |
| `original_content` | `text` | `YES` | `-` | `NULL` | `-` |
| `is_read` | `tinyint(1)` | `NO` | `-` | `0` | `-` |
| `read_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `edited_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `deleted_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `deleted_by` | `bigint(20) unsigned` | `YES` | `-` | `NULL` | `-` |
| `deletion_reason` | `varchar(255)` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `YES` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Foreign Keys:**
- `fk_msg_conversation`: `conversation_id` → `conversations.id`
- `fk_msg_parent`: `parent_message_id` → `messages.id`
- `fk_msg_receiver`: `receiver_id` → `users.id`
- `fk_msg_sender`: `sender_id` → `users.id`

**Indexes & Constraints:**
- `fk_msg_parent` (INDEX): `parent_message_id`
- `fk_msg_receiver` (INDEX): `receiver_id`
- `idx_msg_conversation` (INDEX): `conversation_id, created_at`
- `idx_msg_sender_receiver` (INDEX): `sender_id, receiver_id`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_msg_sender_idem` (UNIQUE): `sender_id, idempotency_key`

### 42. `message_recipients`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `0`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `message_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `recipient_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `delivery_status` | `enum('queued','delivered','read','failed')` | `NO` | `-` | `'delivered'` | `-` |
| `is_read` | `tinyint(1)` | `NO` | `-` | `0` | `-` |
| `read_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `deleted_by_recipient` | `tinyint(1)` | `NO` | `-` | `0` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Foreign Keys:**
- `fk_mr_message`: `message_id` → `messages.id`
- `fk_mr_user`: `recipient_id` → `users.id`

**Indexes & Constraints:**
- `idx_mr_recipient_read` (INDEX): `recipient_id, is_read, deleted_by_recipient`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_msg_recipient` (UNIQUE): `message_id, recipient_id`

### 43. `navigation_menus`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `7`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `int(10) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `menu_name` | `varchar(60)` | `NO` | `MUL` | `'header'` | `-` |
| `label` | `varchar(100)` | `NO` | `-` | `NULL` | `-` |
| `url` | `varchar(255)` | `NO` | `-` | `NULL` | `-` |
| `parent_id` | `int(10) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `sort_order` | `int(11)` | `NO` | `-` | `1` | `-` |
| `status` | `enum('Draft','Published','Pending','Archived')` | `NO` | `-` | `'Published'` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_nav_parent`: `parent_id` → `navigation_menus.id`

**Indexes & Constraints:**
- `fk_nav_parent` (INDEX): `parent_id`
- `idx_nav_menu_order` (INDEX): `menu_name, status, sort_order`
- `PRIMARY` (PRIMARY KEY): `id`

### 44. `newsletter_subscribers`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `1`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `email` | `varchar(160)` | `NO` | `UNI` | `NULL` | `-` |
| `subscription_status` | `enum('Active','Unsubscribed')` | `NO` | `-` | `'Active'` | `-` |
| `subscribed_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Indexes & Constraints:**
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_newsletter_email` (UNIQUE): `email`

### 45. `notifications`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `54`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `user_id` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `target` | `varchar(60)` | `NO` | `-` | `'user'` | `-` |
| `title` | `varchar(200)` | `NO` | `-` | `NULL` | `-` |
| `message` | `text` | `NO` | `-` | `NULL` | `-` |
| `notification_type` | `varchar(40)` | `NO` | `-` | `'general'` | `-` |
| `related_type` | `varchar(60)` | `YES` | `-` | `NULL` | `-` |
| `related_id` | `bigint(20) unsigned` | `YES` | `-` | `NULL` | `-` |
| `link_url` | `varchar(255)` | `YES` | `-` | `NULL` | `-` |
| `idempotency_key` | `varchar(100)` | `YES` | `-` | `NULL` | `-` |
| `is_read` | `tinyint(1)` | `NO` | `-` | `0` | `-` |
| `read_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_notif_user`: `user_id` → `users.id`

**Indexes & Constraints:**
- `idx_notif_user_read` (INDEX): `user_id, is_read`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_notif_user_idem` (UNIQUE): `user_id, idempotency_key`

### 46. `page_revisions`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `13`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `page_id` | `int(10) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `content_snapshot` | `longtext` | `NO` | `-` | `NULL` | `-` |
| `changed_by` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `change_description` | `varchar(255)` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_prev_page`: `page_id` → `website_pages.id`
- `fk_prev_user`: `changed_by` → `users.id`

**Indexes & Constraints:**
- `fk_prev_user` (INDEX): `changed_by`
- `idx_page_revisions_page` (INDEX): `page_id, created_at`
- `PRIMARY` (PRIMARY KEY): `id`

### 47. `password_resets`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `3`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `user_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `token_hash` | `char(64)` | `NO` | `UNI` | `NULL` | `-` |
| `expires_at` | `datetime` | `NO` | `-` | `NULL` | `-` |
| `used_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_pwreset_user`: `user_id` → `users.id`

**Indexes & Constraints:**
- `idx_pwreset_user` (INDEX): `user_id`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_pwreset_token_hash` (UNIQUE): `token_hash`

### 48. `payments`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `2`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `student_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `course_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `amount` | `decimal(10,2)` | `NO` | `-` | `NULL` | `-` |
| `currency` | `varchar(10)` | `NO` | `-` | `'USD'` | `-` |
| `payment_method` | `varchar(80)` | `NO` | `-` | `'Bank Transfer'` | `-` |
| `transaction_reference` | `varchar(120)` | `NO` | `UNI` | `NULL` | `-` |
| `payment_status` | `enum('Pending','Completed','Failed','Refunded')` | `NO` | `MUL` | `'Pending'` | `-` |
| `verified_by` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `note` | `varchar(255)` | `YES` | `-` | `NULL` | `-` |
| `payment_date` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Foreign Keys:**
- `fk_pay_course`: `course_id` → `courses.id`
- `fk_pay_student`: `student_id` → `users.id`
- `fk_pay_verifier`: `verified_by` → `users.id`

**Indexes & Constraints:**
- `fk_pay_course` (INDEX): `course_id`
- `fk_pay_verifier` (INDEX): `verified_by`
- `idx_payments_status` (INDEX): `payment_status`
- `idx_payments_student` (INDEX): `student_id`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_payment_tx_ref` (UNIQUE): `transaction_reference`

### 49. `permissions`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `28`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `int(10) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `permission_name` | `varchar(80)` | `NO` | `UNI` | `NULL` | `-` |
| `description` | `varchar(255)` | `YES` | `-` | `NULL` | `-` |
| `module` | `varchar(60)` | `NO` | `MUL` | `'general'` | `-` |

**Indexes & Constraints:**
- `idx_permissions_module` (INDEX): `module`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_permissions_name` (UNIQUE): `permission_name`

### 50. `rate_limits`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `6`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `rate_key` | `varchar(160)` | `NO` | `UNI` | `NULL` | `-` |
| `attempts` | `int(10) unsigned` | `NO` | `-` | `1` | `-` |
| `window_start` | `datetime` | `NO` | `-` | `NULL` | `-` |
| `blocked_until` | `datetime` | `YES` | `-` | `NULL` | `-` |

**Indexes & Constraints:**
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_rate_key` (UNIQUE): `rate_key`

### 51. `refunds`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `0`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `payment_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `amount` | `decimal(10,2)` | `NO` | `-` | `NULL` | `-` |
| `reason` | `text` | `NO` | `-` | `NULL` | `-` |
| `refund_status` | `enum('Pending','Completed','Rejected')` | `NO` | `-` | `'Pending'` | `-` |
| `processed_by` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_ref_payment`: `payment_id` → `payments.id`
- `fk_ref_processor`: `processed_by` → `users.id`

**Indexes & Constraints:**
- `fk_ref_processor` (INDEX): `processed_by`
- `idx_refunds_payment` (INDEX): `payment_id`
- `PRIMARY` (PRIMARY KEY): `id`

### 52. `roles`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `5`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `int(10) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `role_name` | `varchar(60)` | `NO` | `UNI` | `NULL` | `-` |
| `slug` | `varchar(60)` | `NO` | `UNI` | `NULL` | `-` |
| `description` | `varchar(255)` | `YES` | `-` | `NULL` | `-` |
| `is_system` | `tinyint(1)` | `NO` | `-` | `0` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Indexes & Constraints:**
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_roles_name` (UNIQUE): `role_name`
- `uq_roles_slug` (UNIQUE): `slug`

### 53. `role_permissions`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `109`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `role_id` | `int(10) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `permission_id` | `int(10) unsigned` | `NO` | `MUL` | `NULL` | `-` |

**Foreign Keys:**
- `fk_rp_perm`: `permission_id` → `permissions.id`
- `fk_rp_role`: `role_id` → `roles.id`

**Indexes & Constraints:**
- `fk_rp_perm` (INDEX): `permission_id`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_role_permission` (UNIQUE): `role_id, permission_id`

### 54. `support_tickets`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `1`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `ticket_code` | `varchar(32)` | `NO` | `UNI` | `NULL` | `-` |
| `user_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `subject` | `varchar(200)` | `NO` | `-` | `NULL` | `-` |
| `category` | `varchar(80)` | `NO` | `-` | `'Technical'` | `-` |
| `description` | `text` | `NO` | `-` | `NULL` | `-` |
| `priority` | `enum('Low','Medium','High')` | `NO` | `-` | `'Medium'` | `-` |
| `status` | `enum('Pending','In Progress','Resolved')` | `NO` | `-` | `'Pending'` | `-` |
| `assigned_to` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Foreign Keys:**
- `fk_ticket_assignee`: `assigned_to` → `users.id`
- `fk_ticket_user`: `user_id` → `users.id`

**Indexes & Constraints:**
- `fk_ticket_assignee` (INDEX): `assigned_to`
- `idx_tickets_user_status` (INDEX): `user_id, status`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_ticket_code` (UNIQUE): `ticket_code`

### 55. `system_backups`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `6`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `backup_name` | `varchar(200)` | `NO` | `-` | `NULL` | `-` |
| `backup_path` | `varchar(500)` | `NO` | `-` | `NULL` | `-` |
| `backup_size` | `varchar(40)` | `NO` | `-` | `NULL` | `-` |
| `backup_status` | `enum('Completed','Failed','In Progress')` | `NO` | `-` | `'Completed'` | `-` |
| `created_by` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_backup_user`: `created_by` → `users.id`

**Indexes & Constraints:**
- `fk_backup_user` (INDEX): `created_by`
- `PRIMARY` (PRIMARY KEY): `id`

### 56. `system_initialization`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `1`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `tinyint(3) unsigned` | `NO` | `PRI` | `NULL` | `-` |
| `setup_key` | `varchar(64)` | `NO` | `UNI` | `NULL` | `-` |
| `is_completed` | `tinyint(1)` | `NO` | `-` | `0` | `-` |
| `super_admin_user_id` | `bigint(20) unsigned` | `YES` | `UNI` | `NULL` | `-` |
| `initialized_ip` | `varchar(45)` | `YES` | `-` | `NULL` | `-` |
| `completed_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_sysinit_user`: `super_admin_user_id` → `users.id`

**Indexes & Constraints:**
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_sysinit_admin` (UNIQUE): `super_admin_user_id`
- `uq_sysinit_key` (UNIQUE): `setup_key`

### 57. `system_logs`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `0`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `level` | `enum('INFO','WARNING','ERROR')` | `NO` | `MUL` | `'INFO'` | `-` |
| `channel` | `varchar(60)` | `NO` | `-` | `'api'` | `-` |
| `message` | `text` | `NO` | `-` | `NULL` | `-` |
| `context_json` | `text` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Indexes & Constraints:**
- `idx_syslog_level` (INDEX): `level, created_at`
- `PRIMARY` (PRIMARY KEY): `id`

### 58. `system_settings`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `3`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `int(10) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `setting_key` | `varchar(100)` | `NO` | `UNI` | `NULL` | `-` |
| `setting_value` | `longtext` | `YES` | `-` | `NULL` | `-` |
| `setting_group` | `varchar(60)` | `NO` | `MUL` | `'general'` | `-` |
| `updated_by` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Foreign Keys:**
- `fk_sysset_user`: `updated_by` → `users.id`

**Indexes & Constraints:**
- `fk_sysset_user` (INDEX): `updated_by`
- `idx_system_setting_group` (INDEX): `setting_group`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_system_setting_key` (UNIQUE): `setting_key`

### 59. `testimonials`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `2`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `int(10) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `student_name` | `varchar(150)` | `NO` | `-` | `NULL` | `-` |
| `student_image` | `varchar(255)` | `YES` | `-` | `NULL` | `-` |
| `course_name` | `varchar(160)` | `YES` | `-` | `NULL` | `-` |
| `testimonial` | `text` | `NO` | `-` | `NULL` | `-` |
| `rating` | `tinyint(3) unsigned` | `NO` | `-` | `5` | `-` |
| `status` | `enum('Draft','Published','Pending','Archived')` | `NO` | `-` | `'Published'` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Indexes & Constraints:**
- `PRIMARY` (PRIMARY KEY): `id`

### 60. `ticket_replies`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `2`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `ticket_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `user_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `message` | `text` | `NO` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_treply_ticket`: `ticket_id` → `support_tickets.id`
- `fk_treply_user`: `user_id` → `users.id`

**Indexes & Constraints:**
- `fk_treply_user` (INDEX): `user_id`
- `idx_treply_ticket` (INDEX): `ticket_id`
- `PRIMARY` (PRIMARY KEY): `id`

### 61. `users`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `4`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `student_id` | `varchar(32)` | `YES` | `UNI` | `NULL` | `-` |
| `full_name` | `varchar(150)` | `NO` | `-` | `NULL` | `-` |
| `username` | `varchar(60)` | `NO` | `UNI` | `NULL` | `-` |
| `email` | `varchar(160)` | `NO` | `UNI` | `NULL` | `-` |
| `password_hash` | `varchar(255)` | `NO` | `-` | `NULL` | `-` |
| `phone` | `varchar(32)` | `YES` | `-` | `NULL` | `-` |
| `profile_image` | `varchar(255)` | `YES` | `-` | `NULL` | `-` |
| `role_id` | `int(10) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `account_status` | `enum('Active','Suspended','Inactive','Pending')` | `NO` | `-` | `'Active'` | `-` |
| `date_of_birth` | `date` | `YES` | `-` | `NULL` | `-` |
| `gender` | `varchar(30)` | `YES` | `-` | `NULL` | `-` |
| `address` | `varchar(255)` | `YES` | `-` | `NULL` | `-` |
| `city` | `varchar(100)` | `YES` | `-` | `NULL` | `-` |
| `country` | `varchar(100)` | `YES` | `-` | `NULL` | `-` |
| `bio` | `text` | `YES` | `-` | `NULL` | `-` |
| `two_factor_enabled` | `tinyint(1)` | `NO` | `-` | `0` | `-` |
| `login_alerts` | `tinyint(1)` | `NO` | `-` | `1` | `-` |
| `session_timeout_minutes` | `int(10) unsigned` | `NO` | `-` | `120` | `-` |
| `email_verification_token` | `varchar(128)` | `YES` | `-` | `NULL` | `-` |
| `email_verified_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `last_login_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `failed_login_attempts` | `int(10) unsigned` | `NO` | `-` | `0` | `-` |
| `locked_until` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `deleted_at` | `datetime` | `YES` | `MUL` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Foreign Keys:**
- `fk_users_role`: `role_id` → `roles.id`

**Indexes & Constraints:**
- `idx_users_deleted` (INDEX): `deleted_at`
- `idx_users_role_status` (INDEX): `role_id, account_status`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_users_email` (UNIQUE): `email`
- `uq_users_student_id` (UNIQUE): `student_id`
- `uq_users_username` (UNIQUE): `username`

### 62. `user_permissions`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `26`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `user_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `permission_id` | `int(10) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `granted_by` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_up_granter`: `granted_by` → `users.id`
- `fk_up_perm`: `permission_id` → `permissions.id`
- `fk_up_user`: `user_id` → `users.id`

**Indexes & Constraints:**
- `fk_up_granter` (INDEX): `granted_by`
- `fk_up_perm` (INDEX): `permission_id`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_user_permission` (UNIQUE): `user_id, permission_id`

### 63. `user_preferences`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `3`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `user_id` | `bigint(20) unsigned` | `NO` | `UNI` | `NULL` | `-` |
| `theme_preference` | `enum('light','dark')` | `NO` | `-` | `'light'` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Foreign Keys:**
- `fk_upref_user`: `user_id` → `users.id`

**Indexes & Constraints:**
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_user_pref_user` (UNIQUE): `user_id`

### 64. `user_sessions`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `19`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `bigint(20) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `user_id` | `bigint(20) unsigned` | `NO` | `MUL` | `NULL` | `-` |
| `session_token_hash` | `char(64)` | `NO` | `UNI` | `NULL` | `-` |
| `portal` | `enum('student','admin')` | `NO` | `-` | `'student'` | `-` |
| `ip_address` | `varchar(45)` | `YES` | `-` | `NULL` | `-` |
| `user_agent` | `varchar(255)` | `YES` | `-` | `NULL` | `-` |
| `expires_at` | `datetime` | `NO` | `-` | `NULL` | `-` |
| `revoked_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Foreign Keys:**
- `fk_sessions_user`: `user_id` → `users.id`

**Indexes & Constraints:**
- `idx_sessions_user_revoked` (INDEX): `user_id, revoked_at, expires_at`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_session_token_hash` (UNIQUE): `session_token_hash`

### 65. `website_images`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `0`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `int(10) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `title` | `varchar(150)` | `NO` | `-` | `NULL` | `-` |
| `section` | `varchar(80)` | `NO` | `-` | `'general'` | `-` |
| `image_url` | `varchar(500)` | `NO` | `-` | `NULL` | `-` |
| `alt_text` | `varchar(200)` | `YES` | `-` | `NULL` | `-` |
| `status` | `enum('Draft','Published','Pending','Archived')` | `NO` | `-` | `'Published'` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |

**Indexes & Constraints:**
- `PRIMARY` (PRIMARY KEY): `id`

### 66. `website_pages`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `7`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `int(10) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `page_title` | `varchar(200)` | `NO` | `-` | `NULL` | `-` |
| `page_slug` | `varchar(100)` | `NO` | `UNI` | `NULL` | `-` |
| `page_content` | `longtext` | `NO` | `-` | `NULL` | `-` |
| `meta_title` | `varchar(200)` | `YES` | `-` | `NULL` | `-` |
| `meta_description` | `text` | `YES` | `-` | `NULL` | `-` |
| `status` | `enum('Draft','Published','Pending','Archived')` | `NO` | `MUL` | `'Published'` | `-` |
| `created_by` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `updated_by` | `bigint(20) unsigned` | `YES` | `MUL` | `NULL` | `-` |
| `published_at` | `datetime` | `YES` | `-` | `NULL` | `-` |
| `created_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Foreign Keys:**
- `fk_wp_creator`: `created_by` → `users.id`
- `fk_wp_updater`: `updated_by` → `users.id`

**Indexes & Constraints:**
- `fk_wp_creator` (INDEX): `created_by`
- `fk_wp_updater` (INDEX): `updated_by`
- `idx_website_pages_status` (INDEX): `status`
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_website_pages_slug` (UNIQUE): `page_slug`

### 67. `website_settings`
- **Engine:** `InnoDB` | **Collation:** `utf8mb4_unicode_ci` | **Diiwaannada Nool:** `6`

| Column | Data Type | Nullable | Key | Default | Extra |
|---|---|---|---|---|---|
| `id` | `int(10) unsigned` | `NO` | `PRI` | `NULL` | `auto_increment` |
| `setting_key` | `varchar(100)` | `NO` | `UNI` | `NULL` | `-` |
| `setting_value` | `longtext` | `YES` | `-` | `NULL` | `-` |
| `setting_group` | `varchar(60)` | `NO` | `-` | `'general'` | `-` |
| `updated_at` | `timestamp` | `NO` | `-` | `current_timestamp()` | `on update current_timestamp()` |

**Indexes & Constraints:**
- `PRIMARY` (PRIMARY KEY): `id`
- `uq_website_setting_key` (UNIQUE): `setting_key`
