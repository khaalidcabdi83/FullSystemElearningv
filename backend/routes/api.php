<?php

declare(strict_types=1);

use App\Controllers\ActivityLogController;
use App\Controllers\AdminController;
use App\Controllers\AuthController;
use App\Controllers\BackupController;
use App\Controllers\BannerController;
use App\Controllers\CourseController;
use App\Controllers\EnrollmentController;
use App\Controllers\FAQController;
use App\Controllers\LessonController;
use App\Controllers\NotificationController;
use App\Controllers\PaymentController;
use App\Controllers\RecycleBinController;
use App\Controllers\ReportController;
use App\Controllers\SettingsController;
use App\Controllers\SetupController;
use App\Controllers\StudentController;
use App\Controllers\WebsitePageController;
use App\Helpers\Request;
use App\Helpers\Router;
use App\Middleware\AuthMiddleware;
use App\Middleware\PermissionMiddleware;
use App\Middleware\RoleMiddleware;

$auth = fn (Request $r) => AuthMiddleware::handle($r);
$optAuth = fn (Request $r) => AuthMiddleware::optional($r);
$studentOnly = fn (Request $r) => [AuthMiddleware::handle($r), RoleMiddleware::requireRoles($r, ['student'])];
$adminOnly = fn (Request $r) => [AuthMiddleware::handle($r), RoleMiddleware::requireRoles($r, ['admin', 'super_admin'])];
$superAdminOnly = fn (Request $r) => [AuthMiddleware::handle($r), RoleMiddleware::requireRoles($r, ['super_admin'])];
$perm = fn (string $p) => fn (Request $r) => [
    AuthMiddleware::handle($r),
    RoleMiddleware::requireRoles($r, ['admin', 'super_admin']),
    PermissionMiddleware::requirePermission($r, $p),
];

$router = new Router();

// ============================================================================
// FIRST-TIME SUPER ADMIN SETUP (One-Time DB-Locked Initialization)
// ============================================================================
$router->get('/setup/status', [SetupController::class, 'status']);
$router->post('/setup/create-super-admin', [SetupController::class, 'createSuperAdmin']);
// Frontend compatibility aliases
$router->get('/admin/setup/status', [SetupController::class, 'status']);
$router->post('/admin/setup', [SetupController::class, 'createSuperAdmin']);

// ============================================================================
// AUTHENTICATION
// ============================================================================
$router->post('/auth/register', [AuthController::class, 'register']);
$router->post('/auth/login', [AuthController::class, 'login']);
$router->post('/auth/forgot-password', [AuthController::class, 'forgotPassword']);
$router->post('/auth/reset-password', [AuthController::class, 'resetPassword']);
$router->post('/auth/verify-email', [AuthController::class, 'verifyEmail']);
$router->get('/auth/me', [AuthController::class, 'me'], [$auth]);
$router->post('/auth/logout', [AuthController::class, 'logout'], [$auth]);
$router->post('/auth/refresh', [AuthController::class, 'refresh'], [$auth]);
$router->post('/auth/change-password', [AuthController::class, 'changePassword'], [$auth]);
$router->get('/auth/theme', [AuthController::class, 'getTheme'], [$auth]);
$router->put('/auth/theme', [AuthController::class, 'updateTheme'], [$auth]);
$router->get('/auth/language', [AuthController::class, 'getLanguage'], [$auth]);
$router->put('/auth/language', [AuthController::class, 'updateLanguage'], [$auth]);

$router->post('/admin/auth/login', [AuthController::class, 'adminLogin']);
$router->get('/admin/auth/me', [AuthController::class, 'me'], [$adminOnly]);
$router->post('/admin/auth/logout', [AuthController::class, 'logout'], [$adminOnly]);

// ============================================================================
// PUBLIC WEBSITE & CMS READ ENDPOINTS
// ============================================================================
$router->get('/cms/bootstrap', [WebsitePageController::class, 'bootstrap']);
$router->get('/cms/pages/{pageKey}', [WebsitePageController::class, 'publicPage']);
$router->get('/cms/navigation', [WebsitePageController::class, 'publicNavigation']);
$router->get('/cms/footer', [WebsitePageController::class, 'publicFooter']);
$router->get('/cms/heroes', [WebsitePageController::class, 'publicHeroes']);
$router->get('/cms/banners', [BannerController::class, 'publicIndex']);
$router->get('/cms/testimonials', [WebsitePageController::class, 'publicTestimonials']);
$router->get('/cms/faqs', [FAQController::class, 'publicIndex']);
$router->get('/cms/statistics', [WebsitePageController::class, 'publicStatistics']);
$router->get('/cms/why-choose-us', [WebsitePageController::class, 'publicWhyChooseUs']);
$router->get('/cms/seo/{pageKey}', [WebsitePageController::class, 'publicSeo']);

$router->post('/public/contact', [NotificationController::class, 'publicContact']);
$router->post('/public/newsletter/subscribe', [NotificationController::class, 'subscribeNewsletter']);

// Public Courses, Categories, Instructors, Reviews
$router->get('/courses', [CourseController::class, 'publicIndex']);
$router->get('/courses/featured', [CourseController::class, 'featured']);
$router->get('/courses/latest', [CourseController::class, 'latest']);
$router->get('/courses/{id}', [CourseController::class, 'publicShow'], [$optAuth]);
$router->get('/courses/{id}/reviews', [CourseController::class, 'publicReviews']);
$router->post('/courses/{id}/reviews', [CourseController::class, 'submitReview'], [$studentOnly]);
$router->get('/categories', [CourseController::class, 'publicCategories']);
$router->get('/instructors', [CourseController::class, 'publicInstructors']);
$router->get('/instructors/{id}', [CourseController::class, 'publicInstructorShow']);

// Direct REST Course endpoints for authorized admins (Master Prompt 2 Sec 6)
$router->post('/courses', [CourseController::class, 'adminStore'], [$perm('courses.create')]);
$router->put('/courses/{id}', [CourseController::class, 'adminUpdate'], [$perm('courses.update')]);
$router->delete('/courses/{id}', [CourseController::class, 'adminDestroy'], [$perm('courses.delete')]);

// ============================================================================
// STUDENT PORTAL ENDPOINTS (Strictly Authenticated Student Only)
// ============================================================================
$router->get('/student/dashboard', [StudentController::class, 'dashboard'], [$studentOnly]);
$router->get('/students/{id}/dashboard', [StudentController::class, 'dashboard'], [$studentOnly]);
$router->get('/students/{id}/profile', [StudentController::class, 'ownProfile'], [$studentOnly]);
$router->put('/students/{id}/profile', [StudentController::class, 'updateOwnProfile'], [$studentOnly]);
$router->post('/students/{id}/avatar', [StudentController::class, 'uploadAvatar'], [$studentOnly]);
$router->get('/students/{id}/security', [StudentController::class, 'getSecurity'], [$studentOnly]);
$router->put('/students/{id}/security', [StudentController::class, 'updateSecurity'], [$studentOnly]);
$router->get('/students/{id}/certificates', [StudentController::class, 'certificates'], [$studentOnly]);
$router->get('/certificates/{id}/download', [StudentController::class, 'downloadCertificate'], [$auth]);

$router->get('/student/courses', [CourseController::class, 'studentMyCourses'], [$studentOnly]);
$router->get('/student/courses/recommended', [CourseController::class, 'featured'], [$studentOnly]);
$router->get('/student/courses/completed', [EnrollmentController::class, 'studentCompletedCourses'], [$studentOnly]);
$router->get('/student/courses/{id}', [CourseController::class, 'studentCourseShow'], [$studentOnly]);
$router->get('/student/courses/{id}/lessons', [LessonController::class, 'studentCourseLessons'], [$studentOnly]);

$router->get('/student/lessons', [LessonController::class, 'studentMyLessons'], [$studentOnly]);
$router->get('/student/lessons/{id}', [LessonController::class, 'studentShow'], [$studentOnly]);
$router->post('/student/lessons/{id}/progress', [LessonController::class, 'markProgress'], [$studentOnly]);
$router->get('/student/progress', [LessonController::class, 'studentProgressSummary'], [$studentOnly]);

$router->post('/student/enrollments', [EnrollmentController::class, 'studentRequest'], [$studentOnly]);
$router->get('/student/enrollments', [EnrollmentController::class, 'studentHistory'], [$studentOnly]);
$router->patch('/student/enrollments/{id}/cancel', [EnrollmentController::class, 'studentCancel'], [$studentOnly]);

$router->get('/student/payments', [PaymentController::class, 'studentIndex'], [$studentOnly]);
$router->post('/student/payments', [PaymentController::class, 'studentInitiate'], [$studentOnly]);
$router->get('/student/payments/{id}/receipt', [PaymentController::class, 'studentReceipt'], [$studentOnly]);

$router->get('/messages', [NotificationController::class, 'myMessages'], [$auth]);
$router->get('/messages/unread-count', [NotificationController::class, 'unreadMessageCount'], [$auth]);
$router->get('/messages/recipients', [NotificationController::class, 'recipients'], [$auth]);
$router->post('/messages', [NotificationController::class, 'sendMessage'], [$auth]);
$router->get('/messages/{id}', [NotificationController::class, 'showMessage'], [$auth]);
$router->put('/messages/{id}', [NotificationController::class, 'editOwnMessage'], [$auth]);
$router->delete('/messages/{id}', [NotificationController::class, 'deleteOwnMessage'], [$auth]);
$router->patch('/messages/{id}/read', [NotificationController::class, 'markMessageRead'], [$auth]);
$router->get('/conversations', [NotificationController::class, 'myConversations'], [$auth]);
$router->get('/conversations/sync', [NotificationController::class, 'syncRealtime'], [$auth]);
$router->get('/conversations/{id}', [NotificationController::class, 'showConversation'], [$auth]);
$router->post('/conversations/{id}/leave', [NotificationController::class, 'leaveGroup'], [$auth]);
$router->get('/communication/attachments/{id}/download', [NotificationController::class, 'downloadAttachment'], [$auth]);

$router->get('/announcements/received', [NotificationController::class, 'myAnnouncements'], [$auth]);
$router->get('/announcements/{id}', [NotificationController::class, 'showAnnouncement'], [$auth]);
$router->patch('/announcements/{id}/read', [NotificationController::class, 'markAnnouncementRead'], [$auth]);

$router->get('/support-tickets', [NotificationController::class, 'myTickets'], [$studentOnly]);
$router->post('/support-tickets', [NotificationController::class, 'createTicket'], [$studentOnly]);
$router->post('/support-tickets/{id}/reply', [NotificationController::class, 'replyOwnTicket'], [$studentOnly]);

// Shared Authenticated Notifications
$router->get('/notifications', [NotificationController::class, 'myNotifications'], [$auth]);
$router->get('/notifications/unread-count', [NotificationController::class, 'unreadNotificationCount'], [$auth]);
$router->patch('/notifications/read-all', [NotificationController::class, 'markAllAsRead'], [$auth]);
$router->patch('/notifications/{id}/read', [NotificationController::class, 'markAsRead'], [$auth]);
$router->delete('/notifications/{id}', [NotificationController::class, 'deleteOwn'], [$auth]);

// ============================================================================
// ADMIN PORTAL ENDPOINTS (Role + Permission Protected)
// ============================================================================
$router->get('/admin/dashboard', [AdminController::class, 'dashboard'], [$perm('dashboard.view')]);
$router->get('/admin/dashboard/summary', [AdminController::class, 'summary'], [$perm('dashboard.view')]);
$router->get('/admin/dashboard/analytics', [AdminController::class, 'analytics'], [$perm('analytics.view')]);
$router->get('/admin/system-activities', [ActivityLogController::class, 'index'], [$perm('activity.view')]);
$router->get('/admin/search', [AdminController::class, 'search'], [$adminOnly]);

// Admin CMS CRUD + Versioning
$router->get('/admin/cms/pages/{pageKey}', [WebsitePageController::class, 'adminGetPage'], [$perm('cms.manage')]);
$router->put('/admin/cms/pages/{pageKey}', [WebsitePageController::class, 'adminSavePage'], [$perm('cms.manage')]);
$router->patch('/admin/cms/pages/{pageKey}/status', [WebsitePageController::class, 'adminUpdatePageStatus'], [$perm('cms.manage')]);
$router->get('/admin/cms/pages/{pageKey}/revisions', [WebsitePageController::class, 'adminPageRevisions'], [$perm('cms.manage')]);
$router->post('/admin/cms/pages/{pageKey}/restore/{revId}', [WebsitePageController::class, 'adminRestoreRevision'], [$perm('cms.manage')]);
$router->post('/admin/cms/media/upload', [WebsitePageController::class, 'uploadMedia'], [$perm('cms.manage')]);

// Dedicated Banner & FAQ routes + generic CMS collections
$router->get('/admin/cms/banners', [BannerController::class, 'adminIndex'], [$perm('cms.manage')]);
$router->post('/admin/cms/banners', [BannerController::class, 'store'], [$perm('cms.manage')]);
$router->put('/admin/cms/banners/{id}', [BannerController::class, 'update'], [$perm('cms.manage')]);
$router->patch('/admin/cms/banners/{id}/status', [BannerController::class, 'updateStatus'], [$perm('cms.manage')]);
$router->delete('/admin/cms/banners/{id}', [BannerController::class, 'destroy'], [$perm('cms.manage')]);

$router->get('/admin/cms/faqs', [FAQController::class, 'adminIndex'], [$perm('cms.manage')]);
$router->post('/admin/cms/faqs', [FAQController::class, 'store'], [$perm('cms.manage')]);
$router->put('/admin/cms/faqs/{id}', [FAQController::class, 'update'], [$perm('cms.manage')]);
$router->patch('/admin/cms/faqs/{id}/status', [FAQController::class, 'updateStatus'], [$perm('cms.manage')]);
$router->delete('/admin/cms/faqs/{id}', [FAQController::class, 'destroy'], [$perm('cms.manage')]);

$router->get('/admin/cms/{resource}', [WebsitePageController::class, 'adminCollectionIndex'], [$perm('cms.manage')]);
$router->post('/admin/cms/{resource}', [WebsitePageController::class, 'adminCollectionStore'], [$perm('cms.manage')]);
$router->put('/admin/cms/{resource}/{id}', [WebsitePageController::class, 'adminCollectionUpdate'], [$perm('cms.manage')]);
$router->patch('/admin/cms/{resource}/{id}/status', [WebsitePageController::class, 'adminCollectionStatus'], [$perm('cms.manage')]);
$router->delete('/admin/cms/{resource}/{id}', [WebsitePageController::class, 'adminCollectionDestroy'], [$perm('cms.manage')]);

// Admin Course, Category, Instructor, Lesson, Review Management
$router->get('/admin/courses', [CourseController::class, 'adminIndex'], [$perm('courses.manage')]);
$router->post('/admin/courses/thumbnail', [CourseController::class, 'uploadThumbnail'], [$perm('courses.manage')]);
$router->get('/admin/courses/{id}', [CourseController::class, 'adminShow'], [$perm('courses.manage')]);
$router->post('/admin/courses', [CourseController::class, 'adminStore'], [$perm('courses.manage')]);
$router->put('/admin/courses/{id}', [CourseController::class, 'adminUpdate'], [$perm('courses.manage')]);
$router->patch('/admin/courses/{id}/status', [CourseController::class, 'adminUpdateStatus'], [$perm('courses.manage')]);
$router->delete('/admin/courses/{id}', [CourseController::class, 'adminDestroy'], [$perm('courses.manage')]);
$router->post('/admin/courses/{id}/lessons/reorder', [LessonController::class, 'reorder'], [$perm('lessons.manage')]);

$router->get('/admin/categories', [CourseController::class, 'adminCategories'], [$perm('categories.manage')]);
$router->post('/admin/categories', [CourseController::class, 'createCategory'], [$perm('categories.manage')]);
$router->put('/admin/categories/{id}', [CourseController::class, 'updateCategory'], [$perm('categories.manage')]);
$router->delete('/admin/categories/{id}', [CourseController::class, 'deleteCategory'], [$perm('categories.manage')]);

$router->get('/admin/instructors', [CourseController::class, 'adminInstructors'], [$perm('instructors.manage')]);
$router->post('/admin/instructors', [CourseController::class, 'createInstructor'], [$perm('instructors.manage')]);
$router->put('/admin/instructors/{id}', [CourseController::class, 'updateInstructor'], [$perm('instructors.manage')]);
$router->delete('/admin/instructors/{id}', [CourseController::class, 'deleteInstructor'], [$perm('instructors.manage')]);

$router->get('/admin/lessons', [LessonController::class, 'adminIndex'], [$perm('lessons.manage')]);
$router->post('/admin/lessons/attachment', [LessonController::class, 'uploadAttachment'], [$perm('lessons.manage')]);
$router->get('/admin/lessons/{id}', [LessonController::class, 'adminShow'], [$perm('lessons.manage')]);
$router->post('/admin/lessons', [LessonController::class, 'adminStore'], [$perm('lessons.manage')]);
$router->put('/admin/lessons/{id}', [LessonController::class, 'adminUpdate'], [$perm('lessons.manage')]);
$router->patch('/admin/lessons/{id}/status', [LessonController::class, 'adminUpdateStatus'], [$perm('lessons.manage')]);
$router->delete('/admin/lessons/{id}', [LessonController::class, 'adminDestroy'], [$perm('lessons.manage')]);

$router->get('/admin/reviews', [CourseController::class, 'adminReviews'], [$perm('courses.manage')]);
$router->patch('/admin/reviews/{id}/status', [CourseController::class, 'updateReviewStatus'], [$perm('courses.manage')]);
$router->delete('/admin/reviews/{id}', [CourseController::class, 'deleteReview'], [$perm('courses.manage')]);

// Admin Student Management
$router->get('/admin/students', [StudentController::class, 'adminIndex'], [$perm('students.manage')]);
$router->post('/admin/students', [StudentController::class, 'adminStore'], [$perm('students.manage')]);
$router->get('/admin/students/{id}', [StudentController::class, 'adminShow'], [$perm('students.manage')]);
$router->put('/admin/students/{id}', [StudentController::class, 'adminUpdate'], [$perm('students.manage')]);
$router->patch('/admin/students/{id}/status', [StudentController::class, 'adminUpdateStatus'], [$perm('students.manage')]);
$router->delete('/admin/students/{id}', [StudentController::class, 'adminDestroy'], [$perm('students.manage')]);
$router->get('/admin/students/{id}/enrollments', [StudentController::class, 'adminStudentEnrollments'], [$perm('students.manage')]);
$router->get('/admin/students/{id}/progress', [StudentController::class, 'adminStudentProgress'], [$perm('students.manage')]);
$router->get('/admin/students/{id}/payments', [StudentController::class, 'adminStudentPayments'], [$perm('students.manage')]);
$router->get('/admin/students/{id}/certificates', [StudentController::class, 'adminStudentCertificates'], [$perm('students.manage')]);

// Admin Management (Strictly Super Admin)
$router->get('/admin/administrators', [AdminController::class, 'index'], [$superAdminOnly]);
$router->post('/admin/administrators', [AdminController::class, 'store'], [$superAdminOnly]);
$router->get('/admin/administrators/{id}', [AdminController::class, 'show'], [$superAdminOnly]);
$router->put('/admin/administrators/{id}', [AdminController::class, 'update'], [$adminOnly]); // Self non-privilege edits allowed; others Super Admin only
$router->patch('/admin/administrators/{id}/status', [AdminController::class, 'updateStatus'], [$superAdminOnly]);
$router->post('/admin/administrators/{id}/reset-password', [AdminController::class, 'resetPassword'], [$superAdminOnly]);
$router->delete('/admin/administrators/{id}', [AdminController::class, 'destroy'], [$superAdminOnly]);
$router->get('/admin/activity-logs', [ActivityLogController::class, 'adminLogs'], [$superAdminOnly]);

$router->get('/admin/roles', [AdminController::class, 'roles'], [$superAdminOnly]);
$router->post('/admin/roles', [AdminController::class, 'createRole'], [$superAdminOnly]);
$router->put('/admin/roles/{id}', [AdminController::class, 'updateRole'], [$superAdminOnly]);
$router->delete('/admin/roles/{id}', [AdminController::class, 'deleteRole'], [$superAdminOnly]);
$router->get('/admin/permissions', [AdminController::class, 'permissions'], [$superAdminOnly]);
$router->put('/admin/roles/{id}/permissions', [AdminController::class, 'updateRolePermissions'], [$superAdminOnly]);

// Enrollment Management
$router->get('/admin/enrollments', [EnrollmentController::class, 'adminIndex'], [$perm('enrollments.manage')]);
$router->get('/admin/enrollments/{id}', [EnrollmentController::class, 'adminShow'], [$perm('enrollments.manage')]);
$router->patch('/admin/enrollments/{id}/approve', [EnrollmentController::class, 'approve'], [$perm('enrollments.manage')]);
$router->patch('/admin/enrollments/{id}/reject', [EnrollmentController::class, 'reject'], [$perm('enrollments.manage')]);
$router->patch('/admin/enrollments/{id}/revoke', [EnrollmentController::class, 'revoke'], [$perm('enrollments.manage')]);
$router->delete('/admin/enrollments/{id}', [EnrollmentController::class, 'destroy'], [$perm('enrollments.manage')]);

// Financial Management
$router->get('/admin/payments', [PaymentController::class, 'adminIndex'], [$perm('payments.manage')]);
$router->post('/admin/payments', [PaymentController::class, 'adminStore'], [$perm('payments.manage')]);
$router->get('/admin/payments/{id}', [PaymentController::class, 'adminShow'], [$perm('payments.manage')]);
$router->patch('/admin/payments/{id}/status', [PaymentController::class, 'updateStatus'], [$perm('payments.manage')]);
$router->get('/admin/refunds', [PaymentController::class, 'refundsIndex'], [$perm('payments.manage')]);
$router->post('/admin/refunds', [PaymentController::class, 'createRefund'], [$perm('payments.manage')]);
$router->patch('/admin/refunds/{id}/status', [PaymentController::class, 'updateRefundStatus'], [$perm('payments.manage')]);
$router->get('/admin/reports/revenue', [PaymentController::class, 'revenueReport'], [$perm('payments.manage')]);

// Communication Management
$router->get('/admin/communication/stats', [NotificationController::class, 'adminCommunicationStats'], [$perm('communication.manage')]);
$router->get('/admin/notifications', [NotificationController::class, 'adminIndex'], [$perm('communication.manage')]);
$router->post('/admin/notifications', [NotificationController::class, 'adminSend'], [$perm('communication.manage')]);
$router->get('/admin/announcements', [NotificationController::class, 'announcements'], [$perm('communication.manage')]);
$router->get('/admin/announcements/{id}', [NotificationController::class, 'showAnnouncement'], [$perm('communication.manage')]);
$router->post('/admin/announcements', [NotificationController::class, 'createAnnouncement'], [$perm('communication.manage')]);
$router->put('/admin/announcements/{id}', [NotificationController::class, 'updateAnnouncement'], [$perm('communication.manage')]);
$router->patch('/admin/announcements/{id}/status', [NotificationController::class, 'updateAnnouncementStatus'], [$perm('communication.manage')]);
$router->delete('/admin/announcements/{id}', [NotificationController::class, 'deleteAnnouncement'], [$perm('communication.manage')]);
$router->get('/admin/messages', [NotificationController::class, 'adminMessages'], [$perm('communication.manage')]);
$router->get('/admin/communication/messages', [NotificationController::class, 'adminModerationMessages'], [$perm('communication.manage')]);
$router->put('/admin/messages/{id}', [NotificationController::class, 'adminEditMessage'], [$perm('communication.manage')]);
$router->delete('/admin/messages/{id}', [NotificationController::class, 'adminDeleteMessage'], [$perm('communication.manage')]);

// Admin Group CRUD Management (Strictly Authorized Admins Only; Students get 403)
$router->get('/admin/communication/groups', [NotificationController::class, 'adminGroups'], [$perm('communication.manage')]);
$router->post('/admin/communication/groups', [NotificationController::class, 'adminCreateGroup'], [$perm('communication.manage')]);
$router->get('/admin/communication/groups/{id}', [NotificationController::class, 'adminShowGroup'], [$perm('communication.manage')]);
$router->put('/admin/communication/groups/{id}', [NotificationController::class, 'adminUpdateGroup'], [$perm('communication.manage')]);
$router->post('/admin/communication/groups/{id}/avatar', [NotificationController::class, 'adminUploadGroupAvatar'], [$perm('communication.manage')]);
$router->delete('/admin/communication/groups/{id}/avatar', [NotificationController::class, 'adminRemoveGroupAvatar'], [$perm('communication.manage')]);
$router->patch('/admin/communication/groups/{id}/status', [NotificationController::class, 'adminUpdateGroupStatus'], [$perm('communication.manage')]);
$router->post('/admin/communication/groups/{id}/members', [NotificationController::class, 'adminAddGroupMembers'], [$perm('communication.manage')]);
$router->patch('/admin/communication/groups/{id}/members/{userId}/role', [NotificationController::class, 'adminUpdateGroupMemberRole'], [$perm('communication.manage')]);
$router->delete('/admin/communication/groups/{id}/members/{userId}', [NotificationController::class, 'adminRemoveGroupMember'], [$perm('communication.manage')]);
$router->post('/admin/communication/groups/{id}/restore', [NotificationController::class, 'adminRestoreGroup'], [$perm('communication.manage')]);
$router->delete('/admin/communication/groups/{id}', [NotificationController::class, 'adminDeleteGroup'], [$perm('communication.manage')]);

$router->get('/admin/contact-messages', [NotificationController::class, 'adminContactInquiries'], [$perm('communication.manage')]);
$router->post('/admin/messages/{id}/reply', [NotificationController::class, 'replyMessage'], [$perm('communication.manage')]);
$router->post('/admin/contact-messages/{id}/reply', [NotificationController::class, 'replyMessage'], [$perm('communication.manage')]);
$router->get('/admin/support-tickets', [NotificationController::class, 'adminTickets'], [$perm('communication.manage')]);
$router->patch('/admin/support-tickets/{id}', [NotificationController::class, 'adminUpdateTicket'], [$perm('communication.manage')]);
$router->get('/admin/newsletter-subscribers', [NotificationController::class, 'adminNewsletter'], [$perm('communication.manage')]);
$router->delete('/admin/newsletter-subscribers/{id}', [NotificationController::class, 'deleteNewsletter'], [$perm('communication.manage')]);

// System Management
$router->get('/admin/settings', [SettingsController::class, 'getGroup'], [$perm('settings.manage')]);
$router->put('/admin/settings/{group}', [SettingsController::class, 'updateGroup'], [$perm('settings.manage')]);
$router->get('/admin/backups', [SettingsController::class, 'listBackups'], [$perm('settings.manage')]);
$router->post('/admin/backups', [SettingsController::class, 'createBackup'], [$perm('settings.manage')]);
$router->get('/admin/backups/{id}/download', [SettingsController::class, 'downloadBackup'], [$perm('settings.manage')]);
$router->get('/admin/system-logs', [SettingsController::class, 'systemLogs'], [$perm('settings.manage')]);

// Enterprise Backup, PITR & Recovery System (RBAC + Permission Protected)
$router->get('/admin/backup-system/dashboard', [BackupController::class, 'dashboard'], [$perm('backups.manage')]);
$router->get('/admin/backup-system/backups', [BackupController::class, 'index'], [$perm('backups.manage')]);
$router->post('/admin/backup-system/backups', [BackupController::class, 'create'], [$perm('backups.manage')]);
$router->get('/admin/backup-system/backups/{id}', [BackupController::class, 'show'], [$perm('backups.manage')]);
$router->post('/admin/backup-system/backups/{id}/verify', [BackupController::class, 'verify'], [$perm('backups.manage')]);
$router->get('/admin/backup-system/backups/{id}/download', [BackupController::class, 'download'], [$perm('backups.manage')]);
$router->delete('/admin/backup-system/backups/{id}', [BackupController::class, 'destroy'], [$perm('backups.manage')]);

$router->get('/admin/backup-system/pitr/status', [BackupController::class, 'pitrStatus'], [$perm('backups.manage')]);
$router->post('/admin/backup-system/pitr/archive', [BackupController::class, 'archiveBinlogs'], [$perm('backups.manage')]);

$router->get('/admin/backup-system/storage', [BackupController::class, 'listStorage'], [$perm('backups.manage')]);
$router->post('/admin/backup-system/storage', [BackupController::class, 'storeStorage'], [$perm('backups.manage')]);
$router->put('/admin/backup-system/storage/{id}', [BackupController::class, 'updateStorage'], [$perm('backups.manage')]);
$router->delete('/admin/backup-system/storage/{id}', [BackupController::class, 'deleteStorage'], [$perm('backups.manage')]);
$router->post('/admin/backup-system/storage/{id}/test', [BackupController::class, 'testStorage'], [$perm('backups.manage')]);

$router->get('/admin/backup-system/schedules', [BackupController::class, 'listSchedules'], [$perm('backups.manage')]);
$router->post('/admin/backup-system/schedules', [BackupController::class, 'storeSchedule'], [$perm('backups.manage')]);
$router->put('/admin/backup-system/schedules/{id}', [BackupController::class, 'updateSchedule'], [$perm('backups.manage')]);
$router->delete('/admin/backup-system/schedules/{id}', [BackupController::class, 'deleteSchedule'], [$perm('backups.manage')]);

$router->get('/admin/backup-system/retention', [BackupController::class, 'listRetention'], [$perm('backups.manage')]);
$router->post('/admin/backup-system/retention', [BackupController::class, 'storeRetention'], [$perm('backups.manage')]);
$router->put('/admin/backup-system/retention/{id}', [BackupController::class, 'updateRetention'], [$perm('backups.manage')]);

$router->get('/admin/backup-system/settings', [BackupController::class, 'getSettings'], [$perm('backups.manage')]);
$router->put('/admin/backup-system/settings', [BackupController::class, 'updateSettings'], [$perm('backups.manage')]);

$router->get('/admin/backup-system/recoveries', [BackupController::class, 'listRecoveries'], [$perm('backups.manage')]);
$router->get('/admin/backup-system/recoveries/{id}', [BackupController::class, 'showRecovery'], [$perm('backups.manage')]);
$router->post('/admin/backup-system/recoveries', [BackupController::class, 'executeRecovery'], [$perm('backups.restore')]);
$router->delete('/admin/backup-system/recoveries/staging/{dbName}', [BackupController::class, 'dropStaging'], [$perm('backups.restore')]);

$router->patch('/admin/backup-system/alerts/{id}/resolve', [BackupController::class, 'resolveAlert'], [$perm('backups.manage')]);

// Centralized 7-Day Recycle Bin (Groups, Courses, Lessons)
$router->get('/admin/recycle-bin', [RecycleBinController::class, 'index'], [$adminOnly]);
$router->post('/admin/recycle-bin/purge-expired', [RecycleBinController::class, 'purgeExpired'], [$adminOnly]);
$router->post('/admin/recycle-bin/{type}/{id}/restore', [RecycleBinController::class, 'restore'], [$adminOnly]);
$router->delete('/admin/recycle-bin/{type}/{id}', [RecycleBinController::class, 'destroy'], [$adminOnly]);

// Reports
$router->get('/admin/reports/students', [ReportController::class, 'students'], [$perm('reports.view')]);
$router->get('/admin/reports/courses', [ReportController::class, 'courses'], [$perm('reports.view')]);
$router->get('/admin/reports/enrollments', [ReportController::class, 'enrollments'], [$perm('reports.view')]);
$router->get('/admin/reports/financial', [ReportController::class, 'financial'], [$perm('reports.view')]);
$router->get('/admin/reports/learning-progress', [ReportController::class, 'progress'], [$perm('reports.view')]);

return $router;
