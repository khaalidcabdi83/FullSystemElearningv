import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ToastContainer from './components/notifications/ToastContainer';
import { AuthProvider } from './context/AuthContext';
import { CMSProvider } from './context/CMSContext';
import { LanguageProvider } from './context/LanguageContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';

// Layouts
import AdminLayout from './layouts/AdminLayout';
import PublicLayout from './layouts/PublicLayout';
import StudentLayout from './layouts/StudentLayout';

// Route Guards
import AdminRoute from './routes/AdminRoute';
import AdminSetupRoute from './routes/AdminSetupRoute';
import PermissionRoute from './routes/PermissionRoute';
import PublicRoute from './routes/PublicRoute';
import StudentRoute from './routes/StudentRoute';
import SuperAdminRoute from './routes/SuperAdminRoute';

// Public Pages
import AboutPage from './pages/public/AboutPage';
import CategoriesPage from './pages/public/CategoriesPage';
import ContactPage from './pages/public/ContactPage';
import CourseDetailsPage from './pages/public/CourseDetailsPage';
import CoursesPage from './pages/public/CoursesPage';
import FAQPage from './pages/public/FAQPage';
import ForgotPasswordPage from './pages/public/ForgotPasswordPage';
import HomePage from './pages/public/HomePage';
import InstructorDetailsPage from './pages/public/InstructorDetailsPage';
import InstructorsPage from './pages/public/InstructorsPage';
import LoginPage from './pages/public/LoginPage';
import NotFoundPage from './pages/public/NotFoundPage';
import PrivacyPolicyPage from './pages/public/PrivacyPolicyPage';
import RegisterPage from './pages/public/RegisterPage';
import TermsPage from './pages/public/TermsPage';

// Student Pages
import StudentCertificatesPage from './pages/student/StudentCertificatesPage';
import StudentChangePasswordPage from './pages/student/StudentChangePasswordPage';
import StudentCompletedCoursesPage from './pages/student/StudentCompletedCoursesPage';
import StudentCourseDetailsPage from './pages/student/StudentCourseDetailsPage';
import StudentCoursesPage from './pages/student/StudentCoursesPage';
import StudentEnrollmentHistoryPage from './pages/student/StudentEnrollmentHistoryPage';
import StudentLessonsPage from './pages/student/StudentLessonsPage';
import StudentMessagesPage from './pages/student/StudentMessagesPage';
import StudentNotificationsPage from './pages/student/StudentNotificationsPage';
import StudentOverviewPage from './pages/student/StudentOverviewPage';
import StudentPaymentsPage from './pages/student/StudentPaymentsPage';
import StudentPersonalInfoPage from './pages/student/StudentPersonalInfoPage';
import StudentProfilePage from './pages/student/StudentProfilePage';
import StudentProgressPage from './pages/student/StudentProgressPage';
import StudentSecurityPage from './pages/student/StudentSecurityPage';
import StudentSupportTicketsPage from './pages/student/StudentSupportTicketsPage';

// Admin Dashboard & Auth
import AdminAnalyticsPage from './pages/admin/AdminAnalyticsPage';
import AdminLoginPage from './pages/admin/AdminLoginPage';
import AdminOverviewPage from './pages/admin/AdminOverviewPage';
import AdminSetupPage from './pages/admin/AdminSetupPage';
import AdminSystemActivityPage from './pages/admin/AdminSystemActivityPage';

// Admin CMS Pages
import ManageAboutPage from './pages/admin/cms/ManageAboutPage';
import ManageBannersPage from './pages/admin/cms/ManageBannersPage';
import ManageContactPage from './pages/admin/cms/ManageContactPage';
import ManageFAQPage from './pages/admin/cms/ManageFAQPage';
import ManageFooterPage from './pages/admin/cms/ManageFooterPage';
import ManageHeroSectionsPage from './pages/admin/cms/ManageHeroSectionsPage';
import ManageInstructorsPage from './pages/admin/cms/ManageInstructorsPage';
import ManageHomePage from './pages/admin/cms/ManageHomePage';
import ManageNavigationPage from './pages/admin/cms/ManageNavigationPage';
import ManagePrivacyPolicyPage from './pages/admin/cms/ManagePrivacyPolicyPage';
import ManageSEOPage from './pages/admin/cms/ManageSEOPage';
import ManageTermsPage from './pages/admin/cms/ManageTermsPage';
import ManageTestimonialsPage from './pages/admin/cms/ManageTestimonialsPage';
import ManageWebsiteImagesPage from './pages/admin/cms/ManageWebsiteImagesPage';

// Admin Course Management
import AdminCategoriesPage from './pages/admin/courses/AdminCategoriesPage';
import AdminCourseFormPage from './pages/admin/courses/AdminCourseFormPage';
import AdminCourseReviewsPage from './pages/admin/courses/AdminCourseReviewsPage';
import AdminCoursesPage from './pages/admin/courses/AdminCoursesPage';
import AdminInstructorsPage from './pages/admin/courses/AdminInstructorsPage';
import AdminLessonsPage from './pages/admin/courses/AdminLessonsPage';

// Admin Student Management
import AdminAddStudentPage from './pages/admin/students/AdminAddStudentPage';
import AdminStudentCertificatesPage from './pages/admin/students/AdminStudentCertificatesPage';
import AdminStudentDetailsPage from './pages/admin/students/AdminStudentDetailsPage';
import AdminStudentEnrollmentsPage from './pages/admin/students/AdminStudentEnrollmentsPage';
import AdminStudentPaymentsPage from './pages/admin/students/AdminStudentPaymentsPage';
import AdminStudentProgressPage from './pages/admin/students/AdminStudentProgressPage';
import AdminStudentsPage from './pages/admin/students/AdminStudentsPage';
import AdminSuspendedStudentsPage from './pages/admin/students/AdminSuspendedStudentsPage';

// Admin Management (Super Admin)
import AdminActivityLogsPage from './pages/admin/admins/AdminActivityLogsPage';
import AdminAdminsPage from './pages/admin/admins/AdminAdminsPage';
import AdminCreateAdminPage from './pages/admin/admins/AdminCreateAdminPage';
import AdminEditAdminPage from './pages/admin/admins/AdminEditAdminPage';
import AdminPermissionsPage from './pages/admin/admins/AdminPermissionsPage';
import AdminRolesPage from './pages/admin/admins/AdminRolesPage';

// Admin Enrollments
import AdminApprovedEnrollmentsPage from './pages/admin/enrollments/AdminApprovedEnrollmentsPage';
import AdminEnrollmentsPage from './pages/admin/enrollments/AdminEnrollmentsPage';
import AdminPendingEnrollmentsPage from './pages/admin/enrollments/AdminPendingEnrollmentsPage';
import AdminRejectedEnrollmentsPage from './pages/admin/enrollments/AdminRejectedEnrollmentsPage';

// Admin Financial Management
import AdminCompletedPaymentsPage from './pages/admin/finance/AdminCompletedPaymentsPage';
import AdminFailedPaymentsPage from './pages/admin/finance/AdminFailedPaymentsPage';
import AdminPaymentsPage from './pages/admin/finance/AdminPaymentsPage';
import AdminPendingPaymentsPage from './pages/admin/finance/AdminPendingPaymentsPage';
import AdminRefundsPage from './pages/admin/finance/AdminRefundsPage';
import AdminRevenueReportsPage from './pages/admin/finance/AdminRevenueReportsPage';

// Admin Communication
import AdminAnnouncementsPage from './pages/admin/communication/AdminAnnouncementsPage';
import AdminMessagesPage from './pages/admin/communication/AdminMessagesPage';
import AdminNewsletterPage from './pages/admin/communication/AdminNewsletterPage';
import AdminNotificationsPage from './pages/admin/communication/AdminNotificationsPage';
import AdminSupportTicketsPage from './pages/admin/communication/AdminSupportTicketsPage';

// Admin System Management
import AdminAccountSettingsPage from './pages/admin/system/AdminAccountSettingsPage';
import AdminBackupPage from './pages/admin/system/AdminBackupPage';
import AdminRecycleBinPage from './pages/admin/system/AdminRecycleBinPage';
import AdminGeneralSettingsPage from './pages/admin/system/AdminGeneralSettingsPage';
import AdminSecuritySettingsPage from './pages/admin/system/AdminSecuritySettingsPage';
import AdminSystemLogsPage from './pages/admin/system/AdminSystemLogsPage';
import AdminWebsiteSettingsPage from './pages/admin/system/AdminWebsiteSettingsPage';

// Admin Reports
import AdminCourseReportsPage from './pages/admin/reports/AdminCourseReportsPage';
import AdminEnrollmentReportsPage from './pages/admin/reports/AdminEnrollmentReportsPage';
import AdminFinancialReportsPage from './pages/admin/reports/AdminFinancialReportsPage';
import AdminProgressReportsPage from './pages/admin/reports/AdminProgressReportsPage';
import AdminStudentReportsPage from './pages/admin/reports/AdminStudentReportsPage';

export default function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <LanguageProvider>
          <ToastProvider>
            <CMSProvider>
            <BrowserRouter>
              <ToastContainer />
              <Routes>
                {/* Public Website */}
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<PublicRoute><HomePage /></PublicRoute>} />
                  <Route path="/about" element={<PublicRoute><AboutPage /></PublicRoute>} />
                  <Route path="/courses" element={<PublicRoute><CoursesPage /></PublicRoute>} />
                  <Route path="/courses/:id" element={<PublicRoute><CourseDetailsPage /></PublicRoute>} />
                  <Route path="/categories" element={<PublicRoute><CategoriesPage /></PublicRoute>} />
                  <Route path="/instructors" element={<PublicRoute><InstructorsPage /></PublicRoute>} />
                  <Route path="/instructors/:id" element={<PublicRoute><InstructorDetailsPage /></PublicRoute>} />
                  <Route path="/contact" element={<PublicRoute><ContactPage /></PublicRoute>} />
                  <Route path="/faq" element={<PublicRoute><FAQPage /></PublicRoute>} />
                  <Route path="/privacy-policy" element={<PublicRoute><PrivacyPolicyPage /></PublicRoute>} />
                  <Route path="/terms" element={<PublicRoute><TermsPage /></PublicRoute>} />
                  <Route
                    path="/login"
                    element={
                      <PublicRoute redirectIfAuthenticated>
                        <LoginPage />
                      </PublicRoute>
                    }
                  />
                  <Route
                    path="/register"
                    element={
                      <PublicRoute redirectIfAuthenticated>
                        <RegisterPage />
                      </PublicRoute>
                    }
                  />
                  <Route
                    path="/forgot-password"
                    element={
                      <PublicRoute>
                        <ForgotPasswordPage />
                      </PublicRoute>
                    }
                  />
                  <Route path="*" element={<NotFoundPage />} />
                </Route>

                {/* Student Portal */}
                <Route
                  path="/student"
                  element={
                    <StudentRoute>
                      <StudentLayout />
                    </StudentRoute>
                  }
                >
                  <Route index element={<Navigate to="/student/dashboard" replace />} />
                  <Route path="dashboard" element={<StudentOverviewPage />} />
                  <Route path="profile" element={<StudentProfilePage />} />
                  <Route path="personal-info" element={<StudentPersonalInfoPage />} />
                  <Route path="courses" element={<StudentCoursesPage />} />
                  <Route path="courses/:id" element={<StudentCourseDetailsPage />} />
                  <Route path="lessons" element={<StudentLessonsPage />} />
                  <Route path="progress" element={<StudentProgressPage />} />
                  <Route path="completed-courses" element={<StudentCompletedCoursesPage />} />
                  <Route path="certificates" element={<StudentCertificatesPage />} />
                  <Route path="payments" element={<StudentPaymentsPage />} />
                  <Route path="enrollments" element={<StudentEnrollmentHistoryPage />} />
                  <Route path="notifications" element={<StudentNotificationsPage />} />
                  <Route path="messages" element={<StudentMessagesPage />} />
                  <Route path="support-tickets" element={<StudentSupportTicketsPage />} />
                  <Route path="security" element={<StudentSecurityPage />} />
                  <Route path="change-password" element={<StudentChangePasswordPage />} />
                </Route>

                {/* Admin Portal Entry */}
                <Route
                  path="/professional/setup"
                  element={
                    <AdminSetupRoute>
                      <AdminSetupPage />
                    </AdminSetupRoute>
                  }
                />
                <Route path="/professional/login" element={<AdminLoginPage />} />
                <Route
                  path="/professional"
                  element={
                    <AdminRoute>
                      <AdminLayout />
                    </AdminRoute>
                  }
                >
                  <Route index element={<Navigate to="/professional/dashboard" replace />} />

                  {/* Dashboard */}
                  <Route
                    path="dashboard"
                    element={
                      <PermissionRoute permission="dashboard.view">
                        <AdminOverviewPage />
                      </PermissionRoute>
                    }
                  />
                  <Route
                    path="analytics"
                    element={
                      <PermissionRoute permission="analytics.view">
                        <AdminAnalyticsPage />
                      </PermissionRoute>
                    }
                  />
                  <Route
                    path="activity"
                    element={
                      <PermissionRoute permission="activity.view">
                        <AdminSystemActivityPage />
                      </PermissionRoute>
                    }
                  />

                  {/* Website Management (CMS) */}
                  <Route path="cms/home" element={<PermissionRoute permission="cms.manage"><ManageHomePage /></PermissionRoute>} />
                  <Route path="cms/about" element={<PermissionRoute permission="cms.manage"><ManageAboutPage /></PermissionRoute>} />
                  <Route path="cms/contact" element={<PermissionRoute permission="cms.manage"><ManageContactPage /></PermissionRoute>} />
                  <Route path="cms/faq" element={<PermissionRoute permission="cms.manage"><ManageFAQPage /></PermissionRoute>} />
                  <Route path="cms/privacy" element={<PermissionRoute permission="cms.manage"><ManagePrivacyPolicyPage /></PermissionRoute>} />
                  <Route path="cms/terms" element={<PermissionRoute permission="cms.manage"><ManageTermsPage /></PermissionRoute>} />
                  <Route path="cms/navigation" element={<PermissionRoute permission="cms.manage"><ManageNavigationPage /></PermissionRoute>} />
                  <Route path="cms/footer" element={<PermissionRoute permission="cms.manage"><ManageFooterPage /></PermissionRoute>} />
                  <Route path="cms/heroes" element={<PermissionRoute permission="cms.manage"><ManageHeroSectionsPage /></PermissionRoute>} />
                  <Route path="cms/banners" element={<PermissionRoute permission="cms.manage"><ManageBannersPage /></PermissionRoute>} />
                  <Route path="cms/testimonials" element={<PermissionRoute permission="cms.manage"><ManageTestimonialsPage /></PermissionRoute>} />
                  <Route path="cms/instructors" element={<PermissionRoute permission="cms.manage"><ManageInstructorsPage /></PermissionRoute>} />
                  <Route path="cms/seo" element={<PermissionRoute permission="cms.manage"><ManageSEOPage /></PermissionRoute>} />
                  <Route path="cms/images" element={<PermissionRoute permission="cms.manage"><ManageWebsiteImagesPage /></PermissionRoute>} />

                  {/* Course Management */}
                  <Route path="courses" element={<PermissionRoute permission="courses.manage"><AdminCoursesPage /></PermissionRoute>} />
                  <Route path="courses/new" element={<PermissionRoute permission="courses.manage"><AdminCourseFormPage /></PermissionRoute>} />
                  <Route path="courses/:id/edit" element={<PermissionRoute permission="courses.manage"><AdminCourseFormPage /></PermissionRoute>} />
                  <Route path="categories" element={<PermissionRoute permission="categories.manage"><AdminCategoriesPage /></PermissionRoute>} />
                  <Route path="instructors" element={<PermissionRoute permission="instructors.manage"><AdminInstructorsPage /></PermissionRoute>} />
                  <Route path="lessons" element={<PermissionRoute permission="lessons.manage"><AdminLessonsPage /></PermissionRoute>} />
                  <Route path="reviews" element={<PermissionRoute permission="courses.manage"><AdminCourseReviewsPage /></PermissionRoute>} />

                  {/* Student Management */}
                  <Route path="students" element={<PermissionRoute permission="students.manage"><AdminStudentsPage /></PermissionRoute>} />
                  <Route path="students/new" element={<PermissionRoute permission="students.manage"><AdminAddStudentPage /></PermissionRoute>} />
                  <Route path="students/enrollments" element={<PermissionRoute permission="students.manage"><AdminStudentEnrollmentsPage /></PermissionRoute>} />
                  <Route path="students/progress" element={<PermissionRoute permission="students.manage"><AdminStudentProgressPage /></PermissionRoute>} />
                  <Route path="students/payments" element={<PermissionRoute permission="students.manage"><AdminStudentPaymentsPage /></PermissionRoute>} />
                  <Route path="students/certificates" element={<PermissionRoute permission="students.manage"><AdminStudentCertificatesPage /></PermissionRoute>} />
                  <Route path="students/suspended" element={<PermissionRoute permission="students.manage"><AdminSuspendedStudentsPage /></PermissionRoute>} />
                  <Route path="students/:id" element={<PermissionRoute permission="students.manage"><AdminStudentDetailsPage /></PermissionRoute>} />

                  {/* Admin Management (Super Admin) */}
                  <Route path="admins" element={<SuperAdminRoute><AdminAdminsPage /></SuperAdminRoute>} />
                  <Route path="admins/new" element={<SuperAdminRoute><AdminCreateAdminPage /></SuperAdminRoute>} />
                  <Route path="admins/:id/edit" element={<SuperAdminRoute><AdminEditAdminPage /></SuperAdminRoute>} />
                  <Route path="roles" element={<SuperAdminRoute><AdminRolesPage /></SuperAdminRoute>} />
                  <Route path="permissions" element={<SuperAdminRoute><AdminPermissionsPage /></SuperAdminRoute>} />
                  <Route path="admin-logs" element={<SuperAdminRoute><AdminActivityLogsPage /></SuperAdminRoute>} />

                  {/* Enrollment Management */}
                  <Route path="enrollments" element={<PermissionRoute permission="enrollments.manage"><AdminEnrollmentsPage /></PermissionRoute>} />
                  <Route path="enrollments/pending" element={<PermissionRoute permission="enrollments.manage"><AdminPendingEnrollmentsPage /></PermissionRoute>} />
                  <Route path="enrollments/approved" element={<PermissionRoute permission="enrollments.manage"><AdminApprovedEnrollmentsPage /></PermissionRoute>} />
                  <Route path="enrollments/rejected" element={<PermissionRoute permission="enrollments.manage"><AdminRejectedEnrollmentsPage /></PermissionRoute>} />

                  {/* Financial Management */}
                  <Route path="payments" element={<PermissionRoute permission="payments.manage"><AdminPaymentsPage /></PermissionRoute>} />
                  <Route path="payments/pending" element={<PermissionRoute permission="payments.manage"><AdminPendingPaymentsPage /></PermissionRoute>} />
                  <Route path="payments/completed" element={<PermissionRoute permission="payments.manage"><AdminCompletedPaymentsPage /></PermissionRoute>} />
                  <Route path="payments/failed" element={<PermissionRoute permission="payments.manage"><AdminFailedPaymentsPage /></PermissionRoute>} />
                  <Route path="refunds" element={<PermissionRoute permission="payments.manage"><AdminRefundsPage /></PermissionRoute>} />
                  <Route path="revenue-reports" element={<PermissionRoute permission="payments.manage"><AdminRevenueReportsPage /></PermissionRoute>} />

                  {/* Communication */}
                  <Route path="notifications" element={<PermissionRoute permission="communication.manage"><AdminNotificationsPage /></PermissionRoute>} />
                  <Route path="announcements" element={<PermissionRoute permission="communication.manage"><AdminAnnouncementsPage /></PermissionRoute>} />
                  <Route path="messages" element={<PermissionRoute permission="communication.manage"><AdminMessagesPage /></PermissionRoute>} />
                  <Route path="support-tickets" element={<PermissionRoute permission="communication.manage"><AdminSupportTicketsPage /></PermissionRoute>} />
                  <Route path="newsletter" element={<PermissionRoute permission="communication.manage"><AdminNewsletterPage /></PermissionRoute>} />

                  {/* System Management */}
                  <Route path="settings/general" element={<PermissionRoute permission="settings.manage"><AdminGeneralSettingsPage /></PermissionRoute>} />
                  <Route path="settings/website" element={<PermissionRoute permission="settings.manage"><AdminWebsiteSettingsPage /></PermissionRoute>} />
                  <Route path="settings/security" element={<PermissionRoute permission="settings.manage"><AdminSecuritySettingsPage /></PermissionRoute>} />
                  <Route path="settings/account" element={<AdminAccountSettingsPage />} />
                  <Route path="backups" element={<PermissionRoute permission="backups.manage"><AdminBackupPage /></PermissionRoute>} />
                  <Route path="recycle-bin" element={<AdminRecycleBinPage />} />
                  <Route path="system-logs" element={<PermissionRoute permission="settings.manage"><AdminSystemLogsPage /></PermissionRoute>} />

                  {/* Reports */}
                  <Route path="reports/students" element={<PermissionRoute permission="reports.view"><AdminStudentReportsPage /></PermissionRoute>} />
                  <Route path="reports/courses" element={<PermissionRoute permission="reports.view"><AdminCourseReportsPage /></PermissionRoute>} />
                  <Route path="reports/enrollments" element={<PermissionRoute permission="reports.view"><AdminEnrollmentReportsPage /></PermissionRoute>} />
                  <Route path="reports/financial" element={<PermissionRoute permission="reports.view"><AdminFinancialReportsPage /></PermissionRoute>} />
                  <Route path="reports/progress" element={<PermissionRoute permission="reports.view"><AdminProgressReportsPage /></PermissionRoute>} />
                </Route>
              </Routes>
            </BrowserRouter>
            </CMSProvider>
          </ToastProvider>
        </LanguageProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}
