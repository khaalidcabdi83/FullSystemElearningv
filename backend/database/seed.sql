-- AQOONLEARN Seed Data (Roles, Permissions, Public CMS Pages, Default Settings)
-- STRICT SECURITY POLICY: ZERO administrator or default user accounts are seeded here.

INSERT IGNORE INTO `system_initialization` (`id`, `is_initialized`, `super_admin_user_id`, `initialized_at`)
VALUES (1, 0, NULL, NULL);

INSERT IGNORE INTO `roles` (`id`, `name`, `slug`, `description`, `is_system`) VALUES
(1, 'Super Administrator', 'super_admin', 'Full unrestricted system control and administrator governance.', 1),
(2, 'Administrator', 'admin', 'Academic and operational administrator governed by assigned permissions.', 1),
(3, 'Instructor', 'instructor', 'Course curriculum and student learning facilitator.', 1),
(4, 'Student', 'student', 'Enrolled learner with access to student portal and authorized courses.', 1);

INSERT IGNORE INTO `permissions` (`key_name`, `label`, `module`) VALUES
('dashboard.view', 'View Admin Overview', 'Dashboard'),
('analytics.view', 'View Platform Analytics', 'Dashboard'),
('activity.view', 'View System Activity Logs', 'Dashboard'),
('cms.manage', 'Manage Website CMS Content', 'Website'),
('website.manage', 'Manage Website Modules', 'Website'),
('courses.view', 'View Courses', 'Courses'),
('courses.create', 'Create Courses', 'Courses'),
('courses.update', 'Update Courses', 'Courses'),
('courses.delete', 'Delete Courses', 'Courses'),
('courses.manage', 'Full Course Management', 'Courses'),
('categories.manage', 'Manage Course Categories', 'Courses'),
('instructors.manage', 'Manage Instructors', 'Courses'),
('lessons.manage', 'Manage Course Lessons', 'Courses'),
('students.view', 'View Students', 'Students'),
('students.create', 'Create Students', 'Students'),
('students.update', 'Update Students', 'Students'),
('students.suspend', 'Suspend Students', 'Students'),
('students.manage', 'Full Student Management', 'Students'),
('enrollments.approve', 'Approve / Reject Enrollments', 'Enrollments'),
('enrollments.manage', 'Manage Enrollments', 'Enrollments'),
('payments.manage', 'Manage Payments & Refunds', 'Finance'),
('communication.manage', 'Manage Notifications, Messages & Tickets', 'Communication'),
('reports.view', 'View & Export Reports', 'Reports'),
('settings.manage', 'Manage System Settings & Backups', 'System'),
('admins.manage', 'Manage Administrators (Super Admin)', 'Admins'),
('roles.manage', 'Manage Roles & Permissions (Super Admin)', 'Admins');

-- Assign default permissions to Administrator role (excluding admins.manage & roles.manage)
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT 2, `id` FROM `permissions` WHERE `key_name` NOT IN ('admins.manage', 'roles.manage');

-- Super Admin gets all permissions
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT 1, `id` FROM `permissions`;

-- Default CMS Pages (Editable from Admin Portal)
INSERT IGNORE INTO `cms_pages` (`page_key`, `title`, `content_json`, `seo_title`, `seo_description`, `status`, `is_active`) VALUES
('home', 'AQOONLEARN Home', JSON_OBJECT(
  'hero_badge', 'AQOONLEARN Enterprise LMS',
  'hero_heading', 'Empowering Academic Excellence Through Structured Digital Learning',
  'hero_description', 'Access university-grade courses, track real-time lesson mastery, and earn verified certificates on AQOONLEARN.',
  'categories_heading', 'Popular Academic Categories',
  'featured_heading', 'Featured Courses',
  'latest_heading', 'Latest Courses',
  'why_heading', 'Why Choose AQOONLEARN',
  'instructors_heading', 'Learn from Expert Faculty',
  'testimonials_heading', 'Student Testimonials',
  'newsletter_heading', 'Stay Informed on New Programs',
  'newsletter_description', 'Subscribe for course launches, academic announcements, and scholarship opportunities.'
), 'AQOONLEARN — Enterprise Learning Management System', 'Structured online university courses and professional certifications.', 'Published', 1),
('about', 'About AQOONLEARN', JSON_OBJECT(
  'heading', 'Building the Future of University & Professional Learning',
  'description', 'AQOONLEARN is a comprehensive E-Learning Management System designed for institutions, faculty, and ambitious learners.',
  'mission', 'To make high-rigor education accessible with transparent progress analytics and verifiable credentials.',
  'vision', 'To set the regional standard for reliable, outcome-driven digital education.'
), 'About Us — AQOONLEARN', 'Learn about the mission and vision of AQOONLEARN.', 'Published', 1),
('contact', 'Contact Us', JSON_OBJECT(
  'heading', 'Contact AQOONLEARN Academic Support',
  'description', 'Reach our admissions, technical, or institutional partnerships team.',
  'email', 'support@aqoonlearn.edu',
  'phone', '+252 61 000 0000',
  'address', 'University Innovation Campus, Mogadishu',
  'hours', 'Saturday - Thursday, 8:00 AM - 5:00 PM'
), 'Contact — AQOONLEARN', 'Get in touch with AQOONLEARN support.', 'Published', 1),
('footer', 'Site Footer', JSON_OBJECT(
  'description', 'AQOONLEARN delivers structured digital courses, verified assessments, and institutional LMS governance.',
  'contact_email', 'support@aqoonlearn.edu',
  'contact_phone', '+252 61 000 0000',
  'address', 'University Innovation Campus',
  'copyright', '© 2026 AQOONLEARN. All rights reserved.'
), 'Footer', '', 'Published', 1),
('privacy', 'Privacy Policy', JSON_OBJECT(
  'title', 'Privacy Policy',
  'content', 'AQOONLEARN respects student, instructor, and administrator privacy. All personal data, enrollment records, and academic achievements are protected using strict access controls and encrypted credentials.'
), 'Privacy Policy — AQOONLEARN', 'AQOONLEARN privacy commitments.', 'Published', 1),
('terms', 'Terms & Conditions', JSON_OBJECT(
  'title', 'Terms & Conditions',
  'content', 'By registering on AQOONLEARN, students agree to uphold academic integrity, protect account credentials, and abide by course enrollment policies.'
), 'Terms & Conditions — AQOONLEARN', 'AQOONLEARN terms of use.', 'Published', 1);

-- Default Navigation Links
INSERT IGNORE INTO `cms_collection_items` (`id`, `resource`, `data_json`, `sort_order`, `status`, `is_active`) VALUES
(1, 'navigation', JSON_OBJECT('label', 'Home', 'url', '/', 'sort_order', 1), 1, 'Published', 1),
(2, 'navigation', JSON_OBJECT('label', 'Courses', 'url', '/courses', 'sort_order', 2), 2, 'Published', 1),
(3, 'navigation', JSON_OBJECT('label', 'Categories', 'url', '/categories', 'sort_order', 3), 3, 'Published', 1),
(4, 'navigation', JSON_OBJECT('label', 'Instructors', 'url', '/instructors', 'sort_order', 4), 4, 'Published', 1),
(5, 'navigation', JSON_OBJECT('label', 'About', 'url', '/about', 'sort_order', 5), 5, 'Published', 1),
(6, 'navigation', JSON_OBJECT('label', 'FAQ', 'url', '/faq', 'sort_order', 6), 6, 'Published', 1),
(7, 'navigation', JSON_OBJECT('label', 'Contact', 'url', '/contact', 'sort_order', 7), 7, 'Published', 1);

-- Default System Settings
INSERT IGNORE INTO `system_settings` (`setting_group`, `settings_json`) VALUES
('general', JSON_OBJECT('platform_name', 'AQOONLEARN', 'default_currency', 'USD', 'timezone', 'Africa/Mogadishu', 'support_email', 'support@aqoonlearn.edu', 'maintenance_mode', false)),
('website', JSON_OBJECT('site_title', 'AQOONLEARN', 'tagline', 'Enterprise LMS', 'allow_student_registration', true, 'auto_approve_enrollments', false, 'moderate_reviews', true)),
('security', JSON_OBJECT('session_lifetime_minutes', 120, 'max_login_attempts', 5, 'enforce_strong_passwords', true, 'require_email_verification', false, 'enable_admin_2fa', false));
