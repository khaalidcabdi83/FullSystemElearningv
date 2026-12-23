# AQOONLEARN — Dhammaan Bogagga System-ka & Xiriirkooda (SYSTEM_PAGES.md)

Dokumentigani wuxuu isku xirayaa **dhammaan bogagga AQOONLEARN** — kuwa dadweynaha (Public), kuwa ardayga (Student), iyo kuwa maamulka (Admin) — isagoo muujinaya wadadooda (route), cidda geli karta, iyo xiriirka ka dhexeeya.

---

## 1. Bogagga Dadweynaha (Public Website — `PublicLayout.jsx`)

| # | Bogga | Route | Faylka React | Shaqada & Xiriirka |
|---:|---|---|---|---|
| 1 | Home | `/` | `HomePage.jsx` | Hero, baaritaanka koorsooyinka, featured/latest courses, categories, instructors, testimonials, FAQ, newsletter (dhammaan ka yimaada CMS). |
| 2 | About | `/about` | `AboutPage.jsx` | Qoraalka, himilada iyo aragtida machadka (laga maamulo `ManageAboutPage`). |
| 3 | Courses | `/courses` | `CoursesPage.jsx` | Liiska koorsooyinka daabacan, baaritaan, iyo shaandheyn qaybo/qiime. |
| 4 | Course Details | `/courses/:id` | `CourseDetailsPage.jsx` | Faahfaahinta koorsada, macallinka, casharrada, faallooyinka, iyo codsiga diiwaangelinta. |
| 5 | Categories | `/categories` | `CategoriesPage.jsx` | Liiska qaybaha koorsooyinka iyo xiriirkooda `/courses`. |
| 6 | Instructors | `/instructors` | `InstructorsPage.jsx` | Liiska macallimiinta iyo qoraalka bogga (laga maamulo `ManageInstructorsPage`). |
| 7 | Instructor Details | `/instructors/:id` | `InstructorDetailsPage.jsx` | Xogta macallinka iyo koorsooyinka uu dhigo. |
| 8 | Contact | `/contact` | `ContactPage.jsx` | Xogta xiriirka iyo foomka fariinta (ku kaydma `contact_messages`). |
| 9 | FAQ | `/faq` | `FAQPage.jsx` | Su'aalaha iyo jawaabaha (laga maamulo `ManageFAQPage`). |
| 10 | Privacy Policy | `/privacy-policy` | `PrivacyPolicyPage.jsx` | Xeerka asturnaanta (laga maamulo `ManagePrivacyPolicyPage`). |
| 11 | Terms & Conditions | `/terms` | `TermsPage.jsx` | Shuruudaha isticmaalka (laga maamulo `ManageTermsPage`). |
| 12 | Login | `/login` | `LoginPage.jsx` | Soo galitaanka ardayda → `/student/dashboard`. |
| 13 | Register | `/register` | `RegisterPage.jsx` | Is-diiwaangelinta ardayga (role-ku mar walba waa `Student`). |
| 14 | Forgot Password | `/forgot-password` | `ForgotPasswordPage.jsx` | Codsiga dib-u-dejinta furaha sirta ah (`password_resets`). |
| 15 | Not Found | `*` | `NotFoundPage.jsx` | Bogga 404 marka la galo wado aan jirin. |

---

## 2. Bogagga Ardayga (Student Portal — `StudentLayout.jsx`, 16 Bog)

| # | Bogga | Route | Faylka React |
|---:|---|---|---|
| 1 | Overview | `/student/dashboard` | `StudentOverviewPage.jsx` |
| 2 | My Profile | `/student/profile` | `StudentProfilePage.jsx` |
| 3 | Personal Information | `/student/personal-info` | `StudentPersonalInfoPage.jsx` |
| 4 | My Courses | `/student/courses` | `StudentCoursesPage.jsx` |
| 5 | Course Details | `/student/courses/:id` | `StudentCourseDetailsPage.jsx` |
| 6 | My Lessons | `/student/lessons` | `StudentLessonsPage.jsx` |
| 7 | Learning Progress | `/student/progress` | `StudentProgressPage.jsx` |
| 8 | Completed Courses | `/student/completed-courses` | `StudentCompletedCoursesPage.jsx` |
| 9 | Certificates | `/student/certificates` | `StudentCertificatesPage.jsx` |
| 10 | My Payments | `/student/payments` | `StudentPaymentsPage.jsx` |
| 11 | Enrollment History | `/student/enrollments` | `StudentEnrollmentHistoryPage.jsx` |
| 12 | Notifications | `/student/notifications` | `StudentNotificationsPage.jsx` |
| 13 | Messages | `/student/messages` | `StudentMessagesPage.jsx` |
| 14 | Support Tickets | `/student/support-tickets` | `StudentSupportTicketsPage.jsx` |
| 15 | Security Settings | `/student/security` | `StudentSecurityPage.jsx` |
| 16 | Change Password | `/student/change-password` | `StudentChangePasswordPage.jsx` |

---

## 3. Bogagga Maamulka (Admin Portal — `AdminLayout.jsx`)

| Qaybta | Tirada Bogagga | Wadooyinka Ugu Muhiimsan |
|---|---:|---|
| Auth & Setup | 2 | `/professional/setup`, `/professional/login` |
| Dashboard | 3 | `/professional/dashboard`, `/professional/analytics`, `/professional/activity` |
| Website Management (CMS) | 14 | `/professional/cms/{home,about,contact,faq,privacy,terms,navigation,footer,heroes,banners,testimonials,instructors,seo,images}` |
| Course Management | 6 | `/professional/courses`, `/courses/new`, `/courses/:id/edit`, `/categories`, `/instructors`, `/lessons`, `/reviews` |
| Student Management | 8 | `/professional/students`, `/new`, `/:id`, `/enrollments`, `/progress`, `/payments`, `/certificates`, `/suspended` |
| Admin Management (Super Admin) | 6 | `/professional/admins`, `/new`, `/:id/edit`, `/roles`, `/permissions`, `/admin-logs` |
| Enrollment Management | 4 | `/professional/enrollments`, `/pending`, `/approved`, `/rejected` |
| Financial Management | 6 | `/professional/payments`, `/pending`, `/completed`, `/failed`, `/refunds`, `/revenue-reports` |
| Communication | 5 | `/professional/notifications`, `/announcements`, `/messages`, `/support-tickets`, `/newsletter` |
| System Management | 6 | `/professional/settings/{general,website,security,account}`, `/backups`, `/system-logs` |
| Reports | 5 | `/professional/reports/{students,courses,enrollments,financial,progress}` |

---

## 4. Socodka Xiriirka Nidaamka (System Workflow)

```mermaid
flowchart LR
  Public["Bogagga Dadweynaha (/)"] -->|"Register / Login"| Student["Student Portal (/student)"]
  AdminCMS["Admin CMS (/professional/cms/*)"] -->|"Cusboonaysiin toos ah"| Public
  Student -->|"Codsiga Diiwaangelinta"| Enroll["Pending Enrollment"]
  Enroll -->|"Approve / Reject"| AdminEnroll["Admin Enrollments"]
  AdminEnroll -->|"Oggolaansho + Notification"| Student
  Student -->|"Casharro & Progress"| Cert["Shahaado (100%)"]
  AdminComm["Admin Messages / Notifications"] <-->|"Real-time Sync"| Student
```

---

## 5. Xeerarka Ilaalinta (Route Guards)
- `PublicRoute`: Bogagga dadweynaha; wuxuu u weeciyaa dashboard-ka marka qofku login-gareysan yahay (`/login`, `/register`).
- `StudentRoute`: Ardayda xaqiijisan oo keliya (`/student/*`).
- `AdminSetupRoute`: Waxaa la furaa mar keliya marka `system_initialization` aanu weli dhammaystirmin.
- `AdminRoute`: Maamulayaasha iyo Super Admin oo keliya (`/professional/*`).
- `SuperAdminRoute`: Super Admin oo keliya (Admin Management, Roles, Permissions).
- `PermissionRoute`: Waxay xaqiijisaa ruqsadda gaarka ah (`cms.manage`, `courses.manage`, `students.manage`, iwm).
