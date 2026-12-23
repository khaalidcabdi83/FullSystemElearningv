# AQOONLEARN Entity Relationship Diagram

Relational schema overview for `aqoonlearn_db`.

```mermaid
erDiagram
    ROLES ||--o{ USERS : "assigned to"
    ROLES ||--o{ ROLE_PERMISSIONS : "grants"
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : "included in"
    USERS ||--o{ USER_PERMISSIONS : "has overrides"
    PERMISSIONS ||--o{ USER_PERMISSIONS : "assigned"
    USERS ||--o{ USER_SESSIONS : "holds"
    USERS ||--o{ PASSWORD_RESETS : "requests"
    USERS ||--o| SYSTEM_INITIALIZATION : "initializes once"

    CATEGORIES ||--o{ COURSES : "categorizes"
    INSTRUCTORS ||--o{ COURSES : "teaches"
    COURSES ||--o{ LESSONS : "contains"
    LESSONS ||--o{ LESSON_ATTACHMENTS : "has"
    USERS ||--o{ COURSE_REVIEWS : "writes"
    COURSES ||--o{ COURSE_REVIEWS : "receives"

    USERS ||--o{ ENROLLMENTS : "requests"
    COURSES ||--o{ ENROLLMENTS : "enrolls"
    USERS ||--o{ LESSON_PROGRESS : "tracks"
    COURSES ||--o{ LESSON_PROGRESS : "measures"
    LESSONS ||--o{ LESSON_PROGRESS : "completed in"
    USERS ||--o{ CERTIFICATES : "earns"
    COURSES ||--o{ CERTIFICATES : "awards"

    USERS ||--o{ PAYMENTS : "submits"
    COURSES ||--o{ PAYMENTS : "billed for"
    PAYMENTS ||--o{ REFUNDS : "refunded via"

    WEBSITE_PAGES ||--o{ PAGE_REVISIONS : "snapshots"
    NAVIGATION_MENUS ||--o{ NAVIGATION_MENUS : "nested under"

    USERS ||--o{ NOTIFICATIONS : "receives"
    USERS ||--o{ ANNOUNCEMENTS : "publishes"
    USERS ||--o{ SUPPORT_TICKETS : "opens"
    SUPPORT_TICKETS ||--o{ TICKET_REPLIES : "has"
    USERS ||--o{ MESSAGES : "sends/receives"
    USERS ||--o{ ADMIN_ACTIVITY_LOGS : "audited in"
    USERS ||--o{ SYSTEM_BACKUPS : "creates"
```

## Key Integrity & Deletion Rules

- **Immutable Financial & Academic History**: `payments`, `refunds`, `enrollments`, and `certificates` use `ON DELETE RESTRICT` for user/course/payment foreign keys so financial ledgers and earned credentials cannot be silently wiped.
- **Preserved Audit Logs**: `admin_activity_logs.admin_id` uses `ON DELETE SET NULL` so administrative audit trails remain intact.
- **Unique Constraints**:
  - `users.email`, `users.username`, `users.student_id`
  - `courses.slug`, `categories.slug`, `website_pages.page_slug`
  - `enrollments(student_id, course_id)`
  - `lesson_progress(student_id, lesson_id)`
  - `certificates.certificate_number`, `certificates(student_id, course_id)`
  - `payments.transaction_reference`
  - `system_initialization.id = 1`, `system_initialization.setup_key`, `system_initialization.super_admin_user_id`
