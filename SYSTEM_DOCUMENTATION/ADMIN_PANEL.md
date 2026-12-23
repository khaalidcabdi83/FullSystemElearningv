# AQOONLEARN — Dokumentiga Maamulka (ADMIN_PANEL.md)

Dokumentigani wuxuu si faahfaahsan Af-Soomaali ugu sharraxayaa dhammaan bogagga **Admin Panel-ka** (`/` ee `/professional/*`) ee nidaamka **AQOONLEARN Enterprise LMS**, iyadoo lagu saleeyay qaab-dhismeedka dhabta ah ee project-ka (`src/pages/admin/*`, `src/layouts/AdminLayout.jsx`, iyo `src/App.jsx`).

---

## Guudmarka Gelitaanka Maamulka
- **Barta Gelitaanka (Entry Point):** `/professional`
- **Dejinta Super Admin-ka Koowaad:** `/professional/setup` (waxaa loo isticmaalaa mar keliya marka aanu jirin Super Admin).
- **Bogga Soo Galitaanka Maamulka:** `/professional/login`
- **Qaab-dhismeedka (Layout):** `AdminLayout.jsx` (Sidebar la laabi karo, Header, Baaritaan degdeg ah, Xarunta Ogeysiisyada, Doorashada Muuqaalka Light/Dark ee u gaarka ah isticmaale kasta, Breadcrumbs, iyo Astaanta Profile-ka).
- **Nidaamka Ruqsadaha (Permissions):** Bog kasta waxaa lagu ilaaliyaa `AdminRoute`, `SuperAdminRoute`, ama `PermissionRoute` frontend-ka iyo middleware backend-ka PHP.

---

## 1. Dashboard-ka Maamulka (ADMIN DASHBOARD)

### 1.1 Overview (Guudmarka Maamulka)
- **Magaca bogga:** Admin Overview (`AdminOverviewPage.jsx`) — `/professional/dashboard`
- **Waxa uu qabto:** Wuxuu soo bandhigaa tirooyinka dhabta ah ee nidaamka oo dhan (ardayda, maamulayaasha, koorsooyinka, casharrada, diiwaangelinta, lacagaha, dakhliga, shahaadooyinka) iyo garaafyada horumarka.
- **Cidda isticmaali karta:** Super Admin iyo Admin leh ruqsadda `dashboard.view`.
- **Xogta uu ka kooban yahay:** Kaararka tirakoobka (KPI StatCards), isbeddelka diiwaangelinta ardayda, koorsooyinka ugu caansan, iyo dhaqdhaqaaqyadii ugu dambeeyay ee nidaamka.
- **Foomamka uu leeyahay:** Shaandheynta taariikhda/xilliga ee garaafyada.
- **Hawlaha laga qaban karo:** Daawashada xogta guud, u gudubka degdegga ah ee qaybaha maamulka, iyo dib-u-cusboonaysiinta xogta.
- **Xiriirka bogagga kale:** Wuxuu ku xiran yahay dhammaan qaybaha Ardayda, Koorsooyinka, Diiwaangelinta, Lacagaha, iyo Diiwaanka Dhaqdhaqaaqa.

### 1.2 Analytics (Falanqaynta Xogta)
- **Magaca bogga:** Admin Analytics (`AdminAnalyticsPage.jsx`) — `/professional/analytics`
- **Waxa uu qabto:** Wuxuu bixiyaa garaafyo qoto dheer oo muujinaya kobaca nidaamka, dakhliga bishii, iyo heerka dhammaystirka koorsooyinka.
- **Cidda isticmaali karta:** Super Admin iyo Admin leh `analytics.view`.
- **Xogta uu ka kooban yahay:** Kobaca ardayda, tirakoobka diiwaangelinta bishiiba, dakhliga la xaqiijiyay, iyo isticmaalka koorsooyinka.
- **Foomamka uu leeyahay:** Kala-soocidda taariikhda (Date range filter).
- **Hawlaha laga qaban karo:** Falanqaynta iyo barbardhigga xogta bilaha/sannadka.
- **Xiriirka bogagga kale:** Overview iyo Warbixinnada (`/professional/reports/*`).

### 1.3 System Activity (Diiwaanka Dhaqdhaqaaqa Nidaamka)
- **Magaca bogga:** Admin System Activity (`AdminSystemActivityPage.jsx`) — `/professional/activity`
- **Waxa uu qabto:** Wuxuu soo bandhigaa dhammaan dhacdooyinka dhabta ah ee nidaamka ka dhaca (gelitaan, abuurista koorsada, oggolaanshaha diiwaangelinta, joojinta akoonka, iwm).
- **Cidda isticmaali karta:** Super Admin iyo Admin leh `activity.view`.
- **Xogta uu ka kooban yahay:** Faahfaahinta falka, qofka sameeyay, doorka, nooca kheyraadka (`resource_type`), IP address, iyo waqtiga.
- **Foomamka uu leeyahay:** Baaritaan (search), shaandheynta nooca falka (action filter), iyo bogagga (pagination).
- **Hawlaha laga qaban karo:** Raadinta iyo hubinta taariikhda dhaqdhaqaaqa nidaamka (ma jiro tirtirid caadi ah oo loo oggol yahay si audit-ku u badbaado).
- **Xiriirka bogagga kale:** Admin Activity Logs (`/professional/admin-logs`) iyo System Logs (`/professional/system-logs`).

---

## 2. Maamulka Bogagga (WEBSITE MANAGEMENT / CMS)

Dhammaan bogaggan waxaa maamula Super Admin ama Admin leh `cms.manage`, waxayna si toos ah u beddelaan xogta bogagga dadweynaha iyadoo aan code la taaban:

| Bogga | Faylka & Wadada | Waxa uu qabto | Xogta & Foomamka | Xiriirka Bogga Dadweynaha |
|---|---|---|---|---|
| Manage Home Page | `ManageHomePage.jsx` (`/professional/cms/home`) | Maamulka cinwaanka bogga hore, qaybaha muhiimka ah, iyo SEO | Cinwaan, sharraxaad, sawirro, SEO, Publish/Draft | `/` (`HomePage.jsx`) |
| Manage About Page | `ManageAboutPage.jsx` (`/professional/cms/about`) | Maamulka sheekada, himilada (Mission) iyo aragtida (Vision) | Cinwaan, qoraal, sawir, Mission, Vision, SEO | `/about` (`AboutPage.jsx`) |
| Manage Contact Page | `ManageContactPage.jsx` (`/professional/cms/contact`) | Maamulka xogta xiriirka (email, teleefan, cinwaan) | Email, phone, address, saacadaha shaqada | `/contact` (`ContactPage.jsx`) |
| Manage FAQ Page | `ManageFAQPage.jsx` (`/professional/cms/faq`) | CRUD su'aalaha iyo jawaabaha soo noqnoqda | Su'aal, jawaab, qayb, kala-horreyn (`sort_order`) | `/faq` (`FAQPage.jsx`) |
| Manage Privacy Policy | `ManagePrivacyPolicyPage.jsx` (`/professional/cms/privacy`) | Maamulka xeerka asturnaanta xogta | Cinwaan, qoraal, SEO, Publish/Draft | `/privacy-policy` |
| Manage Terms & Conditions | `ManageTermsPage.jsx` (`/professional/cms/terms`) | Maamulka shuruudaha isticmaalka | Cinwaan, qoraal, SEO, Publish/Draft | `/terms` |
| Manage Navigation Menu | `ManageNavigationPage.jsx` (`/professional/cms/navigation`) | Ku daridda, wax ka beddelka, kala-horreynta xiriirrada menu-ga | Label, URL, `sort_order`, status | Navbar-ka guud |
| Manage Footer | `ManageFooterPage.jsx` (`/professional/cms/footer`) | Maamulka qoraalka, email-ka, teleefanka iyo link-yada footer-ka | Description, contact info, social links | Footer-ka guud |
| Manage Hero Sections | `ManageHeroSectionsPage.jsx` (`/professional/cms/heroes`) | CRUD qaybaha Hero ee bogga hore | Title, subtitle, description, image, button text/link | `/` (`HomePage.jsx`) |
| Manage Banners | `ManageBannersPage.jsx` (`/professional/cms/banners`) | CRUD xayeysiisyada/ogeysiisyada banner-ka | Title, description, image, target URL, taariikhaha | Bogagga dadweynaha |
| Manage Testimonials | `ManageTestimonialsPage.jsx` (`/professional/cms/testimonials`) | CRUD marag-furyada ardayda | Magaca ardayga, koorsada, qoraalka, rating (1–5) | `/` (`HomePage.jsx`) |
| **Manage Instructors** | `ManageInstructorsPage.jsx` (`/professional/cms/instructors`) | **CRUD buuxa oo macallimiinta ah + maamulka qoraalka iyo SEO ee bogga `/instructors`** | Tab 1: CRUD (magac, email, specialty, experience, sawir upload, bio, status); Tab 2: Page Statement & SEO | `/instructors` & `/instructors/:id` |
| Manage SEO Metadata | `ManageSEOPage.jsx` (`/professional/cms/seo`) | Maamulka meta title/description/keywords bog kasta | Page key, meta title, description, keywords | `<head>` ee bogagga |
| Manage Website Images | `ManageWebsiteImagesPage.jsx` (`/professional/cms/images`) | Kaydinta iyo maamulka sawirrada website-ka | Upload file, magac, category, URL koobiyayn | Dhammaan bogagga CMS |

**Hawlaha guud ee CMS:** Abuurid (Create), Daawasho (Read), Wax ka beddel (Update), Tirtirid (Delete), Daabacaad (Publish/Unpublish), iyo Hor-u-eegis (Live Preview Modal).

---

## 3. Maamulka Koorsooyinka, Qaybaha, Macallimiinta & Casharrada

### 3.1 All Courses (`AdminCoursesPage.jsx` — `/professional/courses`)
- **Waxa uu qabto:** Liiska dhammaan koorsooyinka (Published, Draft, Pending, Archived).
- **Cidda isticmaali karta:** Admin leh `courses.manage` / Super Admin.
- **Xogta:** Cinwaan, qaybta, macallinka, qiimaha, heerka adkaanta, tirada casharrada, iyo xaaladda.
- **Foomamka/Hawlaha:** Baaritaan, shaandheyn, abuurid, tafatir, Publish/Unpublish, Archive, iyo tirtirid.
- **Xiriirka:** Add/Edit Course, Manage Lessons, Categories, Instructors, Reviews.

### 3.2 Add / Edit Course (`AdminCourseFormPage.jsx` — `/professional/courses/new`, `/professional/courses/:id/edit`)
- **Waxa uu qabto:** Abuurista ama wax ka beddelka koorsada oo faahfaahsan.
- **Xogta & Foomamka:** `title`, `slug`, `description`, `thumbnail` (upload/URL), `category_id`, `instructor_id`, `price`, `currency`, `duration`, `difficulty`, `requirements`, `learning_outcomes`, `status`.
- **Xiriirka:** `categories`, `instructors`, iyo bogga `/courses/:id`.

### 3.3 Categories (`AdminCategoriesPage.jsx` — `/professional/categories`)
- **Waxa uu qabto:** Maamulka qaybaha koorsooyinka (CRUD).
- **Cidda isticmaali karta:** `categories.manage` / Super Admin.
- **Xogta & Foomamka:** `category_name`, `slug`, `description`, `image`, `status`.
- **Xiriirka:** Waxaa loo adeegsadaa koorsooyinka iyo bogga `/categories`.

### 3.4 Instructors (`AdminInstructorsPage.jsx` — `/professional/instructors`)
- **Waxa uu qabto:** Maamulka macallimiinta ee qaybta koorsooyinka (CRUD).
- **Cidda isticmaali karta:** `instructors.manage` / Super Admin.
- **Xogta & Foomamka:** `full_name`, `email`, `specialty`, `bio`, `avatar`, `status`, iyo tirada koorsooyinka.
- **Xiriirka:** Waxaa la mid ah CRUD-ka ku jira `ManageInstructorsPage.jsx` (`/professional/cms/instructors`), waxaana ku xiran `courses` iyo `/instructors`.

### 3.5 Manage Lessons (`AdminLessonsPage.jsx` — `/professional/lessons`)
- **Waxa uu qabto:** CRUD casharrada koorsada, kala-horreynta (`lesson_order`), iyo lifaaqyada (`lesson_attachments`).
- **Cidda isticmaali karta:** `lessons.manage` / Super Admin.
- **Xogta & Foomamka:** `course_id`, `title`, `description`, `content`, `video_url`, `duration`, `lesson_order`, `status`, iyo file attachment upload.
- **Xiriirka:** `courses`, `lesson_progress`, iyo `StudentLessonsPage.jsx`.

### 3.6 Course Reviews (`AdminCourseReviewsPage.jsx` — `/professional/reviews`)
- **Waxa uu qabto:** Hubinta, oggolaanshaha, ama tirtiridda faallooyinka/qiimeynta ardayda ee koorsooyinka.
- **Cidda isticmaali karta:** `courses.manage` / Super Admin.
- **Xiriirka:** `course_reviews`, `courses`, iyo `CourseDetailsPage.jsx`.

---

## 4. Maamulka Ardayda (STUDENT MANAGEMENT)

Waxaa isticmaali kara Super Admin iyo Admin leh `students.manage`:
- **All Students** (`AdminStudentsPage.jsx` — `/professional/students`): Liiska ardayda, baaritaan, shaandheyn, kicinta/joojinta (Active/Inactive/Suspended).
- **Add Student** (`AdminAddStudentPage.jsx` — `/professional/students/new`): Foomka abuurista arday cusub (magac, username, email, phone, password, status).
- **Student Details** (`AdminStudentDetailsPage.jsx` — `/professional/students/:id`): Xogta dhammeystiran ee ardayga, koorsooyinkiisa, horumarkiisa, lacagihiisa, iyo shahaadooyinkiisa.
- **Student Enrollment History** (`AdminStudentEnrollmentsPage.jsx` — `/professional/students/enrollments`): Taariikhda codsiyada diiwaangelinta ardayda.
- **Student Progress** (`AdminStudentProgressPage.jsx` — `/professional/students/progress`): Heerka dhammaystirka casharrada ee arday kasta.
- **Student Payments** (`AdminStudentPaymentsPage.jsx` — `/professional/students/payments`): Diiwaanka lacag-bixinta ardayda.
- **Student Certificates** (`AdminStudentCertificatesPage.jsx` — `/professional/students/certificates`): Shahaadooyinka la siiyay ardayda dhammaystay koorsooyinka.
- **Suspended Students** (`AdminSuspendedStudentsPage.jsx` — `/professional/students/suspended`): Ardayda la hakiyay akoonnadooda iyo soo celintooda.

---

## 5. Maamulka Isticmaalayaasha & Maamulayaasha (ADMIN MANAGEMENT)

Waxaa isticmaali kara **Super Admin oo keliya** (`SuperAdminRoute`):
- **All Administrators** (`AdminAdminsPage.jsx` — `/professional/admins`): Liiska maamulayaasha, xaaladda, doorka, iyo hawlahooda.
- **Create Administrator** (`AdminCreateAdminPage.jsx` — `/professional/admins/new`): Abuurista maamule cusub iyo u qoondaynta doorka/ruqsadaha.
- **Edit Administrator** (`AdminEditAdminPage.jsx` — `/professional/admins/:id/edit`): Wax ka beddelka magaca, username, email, password reset, door, iyo ruqsado.
- **Roles** (`AdminRolesPage.jsx` — `/professional/roles`): Maamulka doorarka (`Super Admin`, `Admin`, `Instructor`, `Student`, iyo doorar gaar ah sida `KHaalid_abdi`).
- **Permissions** (`AdminPermissionsPage.jsx` — `/professional/permissions`): Maamulka 28-ka ruqsadood ee nidaamka (`dashboard.view`, `cms.manage`, `courses.manage`, `students.manage`, iwm).
- **Admin Activity Logs** (`AdminActivityLogsPage.jsx` — `/professional/admin-logs`): Diiwaanka gaarka ah ee falalka maamulayaasha (`admin_activity_logs`).

---

## 6. Maamulka Diiwaangelinta (ENROLLMENT MANAGEMENT)

Waxaa isticmaali kara `enrollments.manage` / Super Admin (dhammaan waxay adeegsadaan `EnrollmentManagementView.jsx`):
- **All Enrollments** (`/professional/enrollments`)
- **Pending Requests** (`/professional/enrollments/pending`)
- **Approved Enrollments** (`/professional/enrollments/approved`)
- **Rejected Enrollments** (`/professional/enrollments/rejected`)
- **Hawlaha:** Oggolaansho (Approve), diidmo (Reject) oo leh sabab (`rejection_reason`), dib-u-eegid, iyo ogeysiis toos ah oo ardayga loo diro.

---

## 7. Maamulka Lacagaha (FINANCIAL MANAGEMENT)

Waxaa isticmaali kara `payments.manage` / Super Admin (`PaymentManagementView.jsx`):
- **All Payments** (`/professional/payments`)
- **Pending Payments** (`/professional/payments/pending`)
- **Completed Payments** (`/professional/payments/completed`)
- **Failed Payments** (`/professional/payments/failed`)
- **Refund Records** (`AdminRefundsPage.jsx` — `/professional/refunds`): Maamulka lacagaha dib loo celiyay (`refunds`).
- **Revenue Reports** (`AdminRevenueReportsPage.jsx` — `/professional/revenue-reports`): Warbixinnada dakhliga dhabta ah (lacagaha `Completed` oo keliya ayaa dakhli ahaan loo xisaabiyaa).

---

## 8. Maamulka Isgaarsiinta, Fariimaha & Ogeysiisyada (COMMUNICATION)

Waxaa isticmaali kara `communication.manage` / Super Admin:
- **Notifications** (`AdminNotificationsPage.jsx` — `/professional/notifications`):
  - Dirista ogeysiis **hal qof** (`individual`), **dhowr qof** (`multiple`), **koox** (`group`), **dhammaan ardayda** (`all_students`), ama **dhammaan maamulayaasha** (`all_admins`).
  - Waxay leedahay baaritaan isticmaale, nooca ogeysiiska, link ikhtiyaari ah, hor-u-eegis (preview), xaqiijin ka hor dirista badan, iyo `idempotency_key` ka hortagga nuqulka laba-laabka ah.
  - Waxay si toos ah ugu kaydisaa table-ka jira ee `notifications` waxayna ku qortaa `communication_audit_logs`.
- **Announcements** (`AdminAnnouncementsPage.jsx` — `/professional/announcements`): Abuurid, tafatir, jadwalayn (`scheduled`), dhicitaan (`expires_at`), iyo daabacaadda ogeysiisyada guud ama koox gaar ah.
- **Messages** (`AdminMessagesPage.jsx` — `/professional/messages`): 4 qaybood — Direct & Group Messages (`MessagingWorkspace.jsx`), Group Management (`AdminGroupManager.jsx`), Message Moderation (`AdminMessageModeration.jsx`), iyo Contact Inquiries (`contact_messages`).
  - Maamulayaashu oo keliya ayaa abuuri kara koox (Group), sawir u gelin kara, xubno ku dari/ka saari kara.
  - Fariimuhu si toos ah ayay u cusboonaadaan (real-time delta sync) iyadoo aan bogga la refresh-garayn.
- **Support Tickets** (`AdminSupportTicketsPage.jsx` — `/professional/support-tickets`): Jawaabidda iyo maamulka codsiyada caawinta ardayda.
- **Newsletter Subscribers** (`AdminNewsletterPage.jsx` — `/professional/newsletter`): Maamulka macaamiisha is-diiwaangeliyay wargeyska.

---

## 9. Maamulka Dejimaha Nidaamka & Backup (SYSTEM MANAGEMENT)

- **General Settings** (`AdminGeneralSettingsPage.jsx` — `/professional/settings/general`): Magaca platform-ka, lacagta caadiga ah, timezone (`Africa/Mogadishu`), email-ka taageerada, iyo maintenance mode.
- **Website Settings** (`AdminWebsiteSettingsPage.jsx` — `/professional/settings/website`): Cinwaanka website-ka, oggolaanshaha is-diiwaangelinta ardayda, auto-approve enrollment, iyo review moderation.
- **Security Settings** (`AdminSecuritySettingsPage.jsx` — `/professional/settings/security`): Waqtiga fadhiga (session lifetime), isku dayga login-ka ee ugu badan, xoogga password-ka, iwm.
- **Account Settings** (`AdminAccountSettingsPage.jsx` — `/professional/settings/account`): Dejimaha akoonka maamulaha ku jira system-ka.
- **Backup & Recovery** (`AdminBackupPage.jsx` — `/professional/backups`): Abuurista backup gacanta/otomaatig ah, encryption, xaqiijinta daacadnimada backup-ka, kaydinta madaxa bannaan, iyo soo celinta (Recovery & PITR status).
- **System Logs** (`AdminSystemLogsPage.jsx` — `/professional/system-logs`): Diiwaanka farsamada ee server-ka iyo nidaamka.

---

## 10. Maamulka Warbixinnada (REPORTS)

Waxaa isticmaali kara `reports.view` / Super Admin (`ReportModuleView.jsx`):
- **Student Reports** (`/professional/reports/students`)
- **Course Reports** (`/professional/reports/courses`)
- **Enrollment Reports** (`/professional/reports/enrollments`)
- **Financial Reports** (`/professional/reports/financial`)
- **Learning Progress Reports** (`/professional/reports/progress`)
- **Hawlaha:** Shaandheyn taariikheed, baaritaan, iyo soo dejinta CSV (Export).
