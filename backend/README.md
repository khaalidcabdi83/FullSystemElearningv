# AQOONLEARN PHP 8.2+ REST API Backend

Enterprise E-Learning Management System backend engineered with PHP 8.2+, PDO MySQL, role/permission RBAC, transactional one-time Super Admin initialization, CMS versioning, and centralized audit logging.

## Directory Structure

- `app/Config/` — `.env` loader (`Env.php`) and singleton PDO connection (`Database.php`)
- `app/Controllers/` — Thin REST controllers (`SetupController`, `AuthController`, `StudentController`, `AdminController`, `CourseController`, `LessonController`, `EnrollmentController`, `WebsitePageController`, `BannerController`, `FAQController`, `PaymentController`, `NotificationController`, `ActivityLogController`, `ReportController`, `SettingsController`)
- `app/Services/` — Business logic, transactions, RBAC enforcement, CMS revisions, and reports
- `app/Middleware/` — `CorsMiddleware`, `AuthMiddleware`, `RoleMiddleware`, `PermissionMiddleware`, `RateLimitMiddleware`
- `app/Helpers/` — `Autoloader`, `Request`, `Response`, `Router`, `Security`, `Validator`, `FileUpload`
- `routes/api.php` — Complete REST route definitions and middleware bindings
- `database/schema.sql` — MySQL 8+ / MariaDB schema
- `database/seed.sql` — Roles, permissions, default CMS pages, and system settings (no default admin accounts)
- `public/index.php` — API front controller
- `tests/ApiIntegrationTest.php` — Automated integration test suite

## Installation

1. Copy `.env.example` to `.env` and configure `DB_HOST`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`, `APP_SECRET`, and `CORS_ALLOWED_ORIGINS`.
2. Create the MySQL database and import the schema & seed:
   ```sql
   CREATE DATABASE aqoonlearn_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
   ```bash
   mysql -u root aqoonlearn_db < backend/database/schema.sql
   mysql -u root aqoonlearn_db < backend/database/seed.sql
   ```
3. Visit `/professional` in the React frontend. It will verify `GET /api/setup/status` and redirect to `/professional/setup` to create the sole initial Super Admin via `POST /api/setup/create-super-admin`.

## Key API Endpoints

### First-Time Super Admin Setup
- `GET /api/setup/status` (alias `/api/admin/setup/status`) — Returns `needs_setup`, `super_admin_exists`
- `POST /api/setup/create-super-admin` (alias `/api/admin/setup`) — One-time DB-locked Super Admin creation

### Authentication
- `POST /api/auth/register` — Public student registration (always enforces `student` role)
- `POST /api/auth/login` — Student login
- `POST /api/admin/auth/login` — Admin Portal login
- `GET /api/auth/me` | `POST /api/auth/logout` | `POST /api/auth/change-password`
- `POST /api/auth/forgot-password` | `POST /api/auth/reset-password`

### Student Portal
- `GET /api/student/dashboard` — Authenticated student metrics & charts
- `GET/PUT /api/students/{id}/profile`, `POST /api/students/{id}/avatar` (strictly uses authenticated user ID)
- `GET /api/student/courses`, `GET /api/student/courses/{id}/lessons`, `POST /api/student/lessons/{id}/progress`
- `POST /api/student/enrollments`, `GET /api/student/enrollments`, `GET /api/student/courses/completed`
- `GET /api/students/{id}/certificates`, `GET /api/certificates/{id}/download`
- `GET/POST /api/student/payments`, `GET/POST /api/messages`, `GET/POST /api/support-tickets`

### Admin Portal (`/api/admin/*`)
- Dashboard & Activity: `GET /api/admin/dashboard`, `GET /api/admin/dashboard/summary`, `GET /api/admin/dashboard/analytics`, `GET /api/admin/system-activities`
- CMS: `GET/PUT /api/admin/cms/pages/{pageKey}`, `GET /api/admin/cms/pages/{pageKey}/revisions`, `POST /api/admin/cms/pages/{pageKey}/restore/{revId}`, `GET/POST/PUT/PATCH/DELETE /api/admin/cms/{resource}`
- Courses & Lessons: `GET/POST/PUT/PATCH/DELETE /api/admin/courses`, `/api/courses`, `/api/admin/lessons`, `/api/admin/categories`, `/api/admin/instructors`, `/api/admin/reviews`
- Enrollments: `GET /api/admin/enrollments`, `PATCH /api/admin/enrollments/{id}/approve`, `PATCH /api/admin/enrollments/{id}/reject`
- Students & Finance: `GET/POST/PUT/PATCH/DELETE /api/admin/students`, `GET/POST/PATCH /api/admin/payments`, `GET/POST/PATCH /api/admin/refunds`, `GET /api/admin/reports/revenue`
- Super Admin Governance: `GET/POST/PUT/PATCH/DELETE /api/admin/administrators`, `POST /api/admin/administrators/{id}/reset-password`, `GET/POST/PUT/DELETE /api/admin/roles`, `PUT /api/admin/roles/{id}/permissions`, `GET /api/admin/activity-logs`
- Reports (supports `?format=csv`): `/api/admin/reports/students`, `/courses`, `/enrollments`, `/financial`, `/learning-progress`
