export const BRAND_COLORS = {
  primaryRed: '#DC2626',
  secondaryOrange: '#F97316',
  accentYellow: '#FACC15',
  mainBackground: '#F8FAFC',
  text: '#1E293B',
  darkBackground: '#111827',
  white: '#FFFFFF',
};

export const ROLES = {
  STUDENT: 'student',
  ADMIN: 'admin',
  SUPER_ADMIN: 'super_admin',
  INSTRUCTOR: 'instructor',
};

export const ACCOUNT_STATUSES = ['Active', 'Suspended', 'Inactive', 'Pending'];
export const CONTENT_STATUSES = ['Draft', 'Published', 'Pending', 'Archived'];
export const COURSE_STATUSES = ['Published', 'Draft', 'Pending', 'Archived'];
export const ENROLLMENT_STATUSES = ['Pending', 'Approved', 'Rejected', 'Completed'];
export const PAYMENT_STATUSES = ['Pending', 'Completed', 'Failed', 'Refunded'];
export const DIFFICULTY_LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

export const ADMIN_PERMISSIONS = [
  'dashboard.view',
  'analytics.view',
  'activity.view',
  'cms.manage',
  'courses.manage',
  'lessons.manage',
  'categories.manage',
  'instructors.manage',
  'students.manage',
  'enrollments.manage',
  'payments.manage',
  'communication.manage',
  'reports.view',
  'settings.manage',
  'admins.manage',
  'roles.manage',
];

export const TOKEN_STORAGE_KEY = 'aqoonlearn_auth_token';
export const USER_STORAGE_KEY = 'aqoonlearn_auth_user';
export const THEME_STORAGE_KEY = 'aqoonlearn_theme';
