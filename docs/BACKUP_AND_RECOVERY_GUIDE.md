# AQOONLEARN – Enterprise Backup, PITR & Disaster Recovery Guide

This guide covers installation, SQL schema import, automated OS scheduling, independent offsite storage, Point-in-Time Recovery (PITR), safe recovery procedures, and troubleshooting for **AQOONLEARN**.

---

## 1. Database SQL Import Instructions

Both new SQL schemas are designed to work seamlessly alongside the core database (`database/aqoonlearn_db.sql`) without duplicating `users`, `roles`, `students`, or administrator tables.

### MySQL / MariaDB CLI (Windows XAMPP)
```powershell
# Core schema (fresh install only — skip if aqoonlearn_db already has live users)
Get-Content -Raw -Encoding UTF8 database\aqoonlearn_db.sql | A:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4

# Apply Communication schema & Backup/Recovery metadata schema safely (idempotent)
Get-Content -Raw -Encoding UTF8 database\communication.sql | A:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4
Get-Content -Raw -Encoding UTF8 database\fullRecoverybackup.sql | A:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4
```

### Linux MySQL CLI
```bash
mysql -u root -p --default-character-set=utf8mb4 < database/communication.sql
mysql -u root -p --default-character-set=utf8mb4 < database/fullRecoverybackup.sql
```

### Verification
Confirm all 12 `backup_*` tables and 8 communication tables exist:
```sql
SHOW TABLES FROM aqoonlearn_db LIKE 'backup_%';
SELECT permission_name FROM aqoonlearn_db.permissions WHERE permission_name LIKE 'backups.%';
```

---

## 2. Backup Encryption & Environment Configuration

Edit `backend/.env` before production deployment:

```dotenv
# Optional dedicated 64+ char key for HKDF AES-256-GCM archive encryption (falls back to APP_SECRET if unset)
BACKUP_ENCRYPTION_KEY=replace-with-random-64-character-secret-key

# Optional explicit binary paths (auto-detected on XAMPP Windows & standard Linux)
# MYSQLDUMP_PATH=A:\xampp\mysql\bin\mysqldump.exe
# MYSQL_CLI_PATH=A:\xampp\mysql\bin\mysql.exe
# MYSQLBINLOG_PATH=A:\xampp\mysql\bin\mysqlbinlog.exe
```

**Security Architecture:**
- Archives are stored in `backend/storage/backups/` and `backend/storage/binlogs/`, protected by `backend/.htaccess` and `backend/storage/.htaccess` (`Require all denied`, returning HTTP `403` to direct browser requests).
- Archives are compressed (`gzip` / `tar.gz`) and encrypted with streaming **AES-256-GCM** (`AQENC1` envelope, 12-byte IV and 16-byte authentication tag per chunk).
- Database passwords are never passed on CLI arguments; `BackupBinaryLocator` passes them via the `MYSQL_PWD` child-process environment.
- Encryption keys and S3/HTTP credentials are never exposed via APIs (`backup_storage_locations.encrypted_credentials` stores AES-256-GCM ciphertext).

---

## 3. Automated Unattended Scheduling

Backups run outside the browser using `backend/bin/run-scheduled-backups.php` (CLI-only SAPI check; returns HTTP 403 if accessed via web).

### Windows / XAMPP (Task Scheduler)
Run once in an Administrator PowerShell prompt:
```powershell
powershell -ExecutionPolicy Bypass -File A:\xampp\htdocs\AQoonL_LEarning\backend\bin\register-windows-task.ps1
```
To run every 15 minutes and evaluate schedules configured inside **Admin Portal -> Backup & Recovery -> Schedules & Retention**, set a 15-minute repeating trigger pointing to:
- Program: `A:\xampp\php\php.exe`
- Arguments: `"A:\xampp\htdocs\AQoonL_LEarning\backend\bin\run-scheduled-backups.php"`

### Linux (Cron)
```cron
*/15 * * * * /usr/bin/php /var/www/aqoonlearn/backend/bin/run-scheduled-backups.php >> /var/log/aqoonlearn-backup.log 2>&1
```

---

## 4. Independent Storage Configuration (S3 / S3-Compatible / Remote HTTP)

Navigate to **Admin Portal -> Backup & Recovery -> Independent Storage**:
1. Click **Add Independent Storage**.
2. Choose **AWS S3**, **S3-Compatible** (MinIO, Cloudflare R2, DigitalOcean Spaces, Backblaze B2), **Remote HTTP Vault**, or a secondary non-public **Local Server Directory**.
3. Provide bucket/path, endpoint URL (if S3-compatible), region, and access/secret keys.
4. Click **Test Connectivity** to run a genuine live probe (`HEAD` bucket via AWS Signature V4 or writable directory probe).

---

## 5. Point-in-Time Recovery (PITR) Requirements & Limitations

AQOONLEARN inspects live MySQL/MariaDB server variables (`SHOW VARIABLES LIKE 'log_bin'`, `binlog_format`, `server_id`, `mysqlbinlog` CLI) and **never simulates PITR**.

### Current XAMPP Default Limitation
By default, XAMPP disables binary logging (`log_bin = OFF`). Until enabled, AQOONLEARN performs full database snapshots and coordinated uploads backups, and blocks PITR operations with clear guidance.

### How to Enable Genuine PITR on XAMPP / MariaDB / MySQL
1. Open `A:\xampp\mysql\bin\my.ini` (or `/etc/my.cnf` on Linux).
2. Under `[mysqld]`, enable binary logging:
   ```ini
   log-bin=mysql-bin
   binlog_format=ROW
   server-id=1
   expire_logs_days=14
   sync_binlog=1
   ```
3. Restart MySQL / MariaDB from the XAMPP Control Panel (or `systemctl restart mariadb`).
4. Refresh **Admin Portal -> Backup & Recovery -> Point-in-Time Recovery (PITR)** to confirm `log_bin = ON`, then run a fresh Full backup as your base snapshot and use **Flush & Archive Binary Logs** (or let the scheduler archive rotated logs automatically).

---

## 6. Safe Recovery Workflow

Always validate a backup inside an **Isolated Staging Database** before modifying live data:
1. Open **Admin Portal -> Backup & Recovery -> Backup Archives & Verification**.
2. Click the shield icon (**Verify Integrity**) to check file presence, SHA-256 checksum, AES-256-GCM chunk authentication tags, SQL DDL headers, and `.tar.gz` readability.
3. Click the restore icon (**Recover from this Backup**):
   - **Recommended (`full_staging` / `pitr_staging`)**: Imports into an isolated `aqoonlearn_recovery_staging_*` database, verifies table counts and uploads manifest without touching live data, and lets you drop the staging DB once reviewed.
   - **Live Production Overwrite (`full_live` / `pitr_live`)**: Requires `backups.restore` permission, typing `RESTORE LIVE DATABASE`, and entering your administrator password. AQOONLEARN automatically creates and verifies a `pre_restore_safety` snapshot before importing.

---

## 7. Troubleshooting

| Symptom | Cause & Resolution |
|---|---|
| `mysqldump / mariadb-dump was not found` | Set `MYSQLDUMP_PATH` in `backend/.env` (e.g. `A:\xampp\mysql\bin\mariadb-dump.exe`). |
| `PITR Binary Logging Disabled` | `log_bin` is `OFF` in `my.ini`. Follow Section 5 and restart MySQL. |
| `Encrypted backup authentication failed` | Archive was tampered with or `BACKUP_ENCRYPTION_KEY`/`APP_SECRET` changed. Check verification logs and do not restore corrupted archives. |
| HTTP 403 on Backup or Restore APIs | Verify the admin has `backups.manage` (and `backups.restore` or `super_admin` role for restore execution). |
| S3 Test Connectivity returns 403/404 | Verify bucket name, region, endpoint URL, clock sync (NTP), and S3 IAM PutObject/HeadBucket permissions. |
