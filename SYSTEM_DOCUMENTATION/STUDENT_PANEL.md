# AQOONLEARN — Dokumentiga Bogagga Ardayga (STUDENT_PANEL.md)

Dokumentigani wuxuu si faahfaahsan Af-Soomaali ugu sharraxayaa dhammaan bogagga **Ardayga (Student Portal)** ee hoos yimaada `/student/*`, qaabka loo dhisay (`src/pages/student/*` iyo `src/layouts/StudentLayout.jsx`), shaqooyinkooda, foomamkooda, iyo xadayntooda amniga.

---

## Guudmarka Gelitaanka Ardayga
- **Ilaalinta Wadada:** `StudentRoute.jsx` (ardayda la xaqiijiyay oo keliya; ma gali karaan `/professional/*`).
- **Qaab-dhismeedka (Layout):** `StudentLayout.jsx` (Sidebar, Header, NotificationBell si otomaatig ah u cusboonaada 5-tii ilbiriqsi mar, ThemeToggle Light/Dark ee u gaarka ah arday kasta, iyo Logout).
- **Xeerka Amniga ee ugu muhiimsan:** Arday kasta wuxuu arki karaa **xogtiisa oo keliya**. Backend-ku wuxuu aqoonsiga ardayga ka qaataa token-ka la xaqiijiyay (waligii kuma kalsoonaado `student_id` ka yimid frontend).

---

## 1. Dashboard-ka Ardayga (`StudentOverviewPage.jsx` — `/student/dashboard`)
- **Waxa uu qabto:** Soo bandhigidda xogta shakhsi ahaaneed ee ardayga, tirakoobka waxbarashadiisa, garaafyada horumarka, iyo waxqabadkii ugu dambeeyay.
- **Xogta uu ka kooban yahay:**
  - Kaarka Profile-ka: sawirka, magaca buuxa, username, `student_id` (tusaale: `AQ-2026-A8F94F`), email, taleefan, xaaladda akoonka, iyo taariikhda diiwaangelinta.
  - Tirakoobka dhabta ah: koorsooyinka uu iska diiwaangeliyay, kuwa firfircoon, kuwa uu dhammaystay, codsiyada sugaya oggolaansho (Pending), casharrada uu dhammaystay, kuwa harsan, boqolkiiba horumarka guud, iyo shahaadooyinka.
  - Garaafyada horumarka iyo dhammaystirka koorsooyinka.
  - Ogeysiisyadii, lacag-bixinnadii, iyo koorsooyinka la soo jeediyay.
- **Hawlaha:** Daawashada xogta guud iyo u gudubka degdegga ah ee koorsooyinka/casharrada.

---

## 2. Xogtayda & Profile-ka
### 2.1 My Profile (`StudentProfilePage.jsx` — `/student/profile`)
- **Waxa uu qabto:** Muujinta iyo wax ka beddelka macluumaadka guud ee ardayga iyo sawirka profile-ka.
- **Foomamka:** `full_name`, `username` (haddii la oggol yahay), `phone`, iyo upload-ka sawirka profile-ka (`profile_image`).
- **Xadayn:** Ardaygu ma beddeli karo doorka (`role_id`) ama xaaladda akoonka (`account_status`).

### 2.2 Personal Information (`StudentPersonalInfoPage.jsx` — `/student/personal-info`)
- **Waxa uu qabto:** Faahfaahinta diiwaanka shakhsi ahaaneed ee ardayga (Student ID, email, taariikhda abuurista akoonka, iwm) iyo cusboonaysiinta xogta la oggol yahay.

---

## 3. Koorsooyinkayga (`StudentCoursesPage.jsx` — `/student/courses`)
- **Waxa uu qabto:** Liiska koorsooyinka ardayga loo oggolaaday (`Approved`).
- **Xogta:** Thumbnail, cinwaanka koorsada, macallinka, taariikhda diiwaangelinta, xaaladda, boqolkiiba horumarka, tirada casharrada la dhammaystay/wadarta, iyo badhanka **Continue Learning**.
- **Xiriirka:** Waxay u gudbisaa `/student/courses/:id`.

### 3.1 Faahfaahinta Koorsada (`StudentCourseDetailsPage.jsx` — `/student/courses/:id`)
- **Waxa uu qabto:** Daawashada casharrada koorsada, fiidiyowyada, lifaaqyada (`lesson_attachments`), iyo calaamadaynta casharka in la dhammaystiray.
- **Xadayn:** Haddii aan ardayga loo oggolaan koorsada (ama laga noqdo oggolaanshaha), backend-ku wuxuu diidaa gelitaanka (`403`).

---

## 4. Casharradayda (`StudentLessonsPage.jsx` — `/student/lessons`)
- **Waxa uu qabto:** Muujinta dhammaan casharrada laga heli karo koorsooyinka ardayga loo oggolaaday.
- **Hawlaha:** Daawashada/akhrinta casharka, soo dejinta lifaaqyada, iyo calaamadaynta dhammaystirka (`lesson_progress`).

---

## 5. Horumarkayga (`StudentProgressPage.jsx` — `/student/progress`)
- **Waxa uu qabto:** Raadraaca dhammaystirka cashar kasta iyo boqolkiiba koorsada.
- **Xogta:** Casharrada la dhammaystay, kuwa aan la dhammaystirin, taariikhda u dambaysay ee waxbarasho (`last_accessed_at`), iyo taariikhda dhammaystirka.

---

## 6. Koorsooyinka La Dhammaystay & Natiijooyinka/Shahaadooyinka
### 6.1 Completed Courses (`StudentCompletedCoursesPage.jsx` — `/student/completed-courses`)
- **Waxa uu qabto:** Liiska koorsooyinka ardaygu 100% dhammaystiray.

### 6.2 Certificates / Natiijooyinkayga (`StudentCertificatesPage.jsx` — `/student/certificates`)
- **Waxa uu qabto:** Daawashada iyo soo dejinta shahaadooyinka la xaqiijiyay ee ardaygu kasbaday ka dib dhammaystirka shuruudaha koorsada.
- **Xogta:** `certificate_number` (gaar ah), magaca ardayga, magaca koorsada, taariikhda bixinta (`issue_date`), iyo faylka shahaadada.

---

## 7. Taariikhda Diiwaangelinta & Lacagaha
### 7.1 Enrollment History (`StudentEnrollmentHistoryPage.jsx` — `/student/enrollments`)
- **Waxa uu qabto:** Muujinta dhammaan codsiyada diiwaangelinta ardayga (`Pending`, `Approved`, `Rejected`) iyo sababta diidmada haddii ay jirto.

### 7.2 My Payments (`StudentPaymentsPage.jsx` — `/student/payments`)
- **Waxa uu qabto:** Diiwaanka lacag-bixinnada ardayga (`Pending`, `Completed`, `Failed`, `Refunded`), cadadka, habka lacag-bixinta, iyo lambarka tixraaca (`transaction_reference`).

---

## 8. Fariimahayga (`StudentMessagesPage.jsx` — `/student/messages`)
- **Waxa uu qabto:** Xarunta wada-hadalka tooska ah ee ardayga (`MessagingWorkspace.jsx`).
- **Hawlaha la oggol yahay:**
  - Dirista fariin toos ah (DM) maamulayaasha la oggol yahay.
  - Ka qayb-qaadashada kooxaha (Groups) uu maamuluhu ku daray ardayga.
  - Ka jawaabidda fariimaha, soo dejinta/dirista lifaaqyada amniga ah.
  - Tafatirka ama tirtiridda **fariimihiisa oo keliya** (ma taaban karo fariimaha dadka kale).
  - Cusboonaysiin otomaatig ah (real-time delta sync) iyadoo aan bogga la refresh-garayn.
- **Xadayn muhiim ah (PHP + React):** Ardaygu **MA LEH** badhanka `Create Group` / `New Group`, mana samayn karo koox, mana beddeli karo magaca/sawirka kooxda, mana gali karo wada-hadalka arday kale.

---

## 9. Ogeysiisyadayda (`StudentNotificationsPage.jsx` — `/student/notifications`)
- **Waxa uu qabto:** Muujinta ogeysiisyada gaarka ah iyo kuwa guud ee loo diray ardayga (diiwaangelin, lacag, fariin cusub, iwm).
- **Hawlaha:** Calaamadaynta hal ogeysiis ama dhammaan in la akhriyay (`is_read`, `read_at`) iyo u gudubka link-ga la xiriira (`link_url`).
- **Xadayn:** Ardaygu ma diri karo ogeysiisyo u diraya isticmaalayaal kale.

---

## 10. Taageerada (Support Tickets) (`StudentSupportTicketsPage.jsx` — `/student/support-tickets`)
- **Waxa uu qabto:** U dirista codsiyada caawinta maamulka iyo la socodka jawaabaha (`ticket_replies`).
- **Foomamka:** `subject`, `description`, `priority`, iyo jawaabaha ticket-ka.

---

## 11. Dejimaha Akoonka & Amniga
### 11.1 Security Settings (`StudentSecurityPage.jsx` — `/student/security`)
- **Waxa uu qabto:** Muujinta xaaladda amniga akoonka, doorashada muuqaalka Light/Dark (oo u kaydsama ardaygan si gaar ah gudaha `user_preferences`), iyo maamulka fadhiyada (sessions).

### 11.2 Change Password (`StudentChangePasswordPage.jsx` — `/student/change-password`)
- **Waxa uu qabto:** Foomka beddelka furaha sirta ah (`current_password`, `new_password`, `confirm_password`).

---

## 12. Ka Bixidda System-ka (Logout)
- **Shaqada:** Waxaa laga heli karaa badhanka **Logout** ee `StudentLayout.jsx`. Wuxuu buriyaa token-ka/fadhiga backend-ka (`user_sessions.revoked_at`), wuxuu nadiifiyaa xogta fadhiga browser-ka, wuxuuna ardayga dib ugu celiyaa `/login`.
