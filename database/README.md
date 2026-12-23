# AQOONLEARN MySQL Database Documentation

Complete relational database setup, import guide, security guarantees, and verification procedures for **AQOONLEARN** (`aqoonlearn_db`).

## 1. Prerequisites
- MySQL 8.0+ or MariaDB 10.6+
- InnoDB storage engine and `utf8mb4` character set enabled
- PHP 8.2+ with `pdo_mysql` extension

## 2. How to Create and Import the Database

The standalone SQL file [aqoonlearn_db.sql](file:///a:/xampp/htdocs/AQoonL_LEarning/database/aqoonlearn_db.sql) includes `CREATE DATABASE IF NOT EXISTS aqoonlearn_db` and `USE aqoonlearn_db;`, so it can be imported directly.

### Option A: MySQL CLI
```bash
mysql -u root -p --default-character-set=utf8mb4 < database/aqoonlearn_db.sql
```

On Windows XAMPP:
```powershell
Get-Content -Raw -Encoding UTF8 database\aqoonlearn_db.sql | A:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4
```

### Option B: phpMyAdmin
1. Open phpMyAdmin (`http://localhost/phpmyadmin`).
2. Click the **Import** tab.
3. Select `database/aqoonlearn_db.sql`.
4. Leave format as **SQL** and character set as **utf8mb4**, then click **Import**.

## 3. Configure MySQL in PHP

Edit `backend/.env` (copied from `backend/.env.example`):
```dotenv
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=aqoonlearn_db
DB_USERNAME=root
DB_PASSWORD=your_secure_password
```
The singleton PDO connection in `backend/app/Config/Database.php` enforces:
- `PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION`
- `PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC`
- `PDO::ATTR_EMULATE_PREPARES => false` (native prepared statements)

## 4. Initial Super Admin Creation (One-Time Secure Process)

By design, **`aqoonlearn_db.sql` creates zero administrator accounts and contains zero passwords**.

1. Start the frontend and backend servers.
2. Open `/professional` in the browser.
3. The frontend queries `GET /api/setup/status`. Because `system_initialization.is_completed = 0` and no `super_admin` user exists, it redirects automatically to `/professional/setup`.
4. Submit Full Name, Username, Email, and Password (`POST /api/setup/create-super-admin`).
5. The PHP backend locks `system_initialization` (`SELECT ... FOR UPDATE`) inside a database transaction, creates the sole initial Super Admin with `password_hash(..., PASSWORD_DEFAULT)`, sets `is_completed = 1`, and triggers enforce permanent immutability (`trg_sys_init_prevent_reset`, `trg_sys_init_prevent_delete`).

## 5. Verifying Tables, Foreign Keys, and Integrity

Run the following SQL checks after importing:

```sql
USE aqoonlearn_db;

-- 1. Verify all tables exist
SHOW TABLES;

-- 2. Confirm zero administrators exist prior to setup
SELECT COUNT(*) AS admin_count FROM users u
INNER JOIN roles r ON r.id = u.role_id
WHERE r.slug IN ('super_admin', 'admin');

-- 3. Verify system_initialization lock state
SELECT * FROM system_initialization;

-- 4. Inspect foreign key relationships
SELECT TABLE_NAME, CONSTRAINT_NAME, REFERENCED_TABLE_NAME, DELETE_RULE
FROM information_schema.REFERENTIAL_CONSTRAINTS
WHERE CONSTRAINT_SCHEMA = 'aqoonlearn_db'
ORDER BY TABLE_NAME;

-- 5. Confirm roles, permissions, and sample catalog
SELECT id, role_name, slug FROM roles;
SELECT COUNT(*) AS total_permissions FROM permissions;
SELECT id, title, status FROM courses;
```
