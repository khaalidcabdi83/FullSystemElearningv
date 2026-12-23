# AQOONLEARN — Xogta & Content-ka System-ka (SYSTEM_CONTENT.md)

Dokumentigani wuxuu kala saarayaa **Xogta Dhabta ah** (ee hadda ku kaydsan database-ka nool ee `aqoonlearn_db` taariikhda 2026-12-19) iyo **Xogta Tusaalaha ah** (oo loo adeegsan karo tijaabooyin, bandhigyo, ama tababar).

> **Xusuusin Amni:** Furayaasha sirta ah (`password_hash`) iyo tokens-ka laguma soo bandhigin dokumentigan.

---

## QAYBTA A: XOGTA DHABTA AH (LIVE DATABASE — `aqoonlearn_db`)

### 1. Doorarka (`roles`)
| ID | Magaca Doorka | Sharraxaad |
|---:|---|---|
| 1 | `Super Admin` | Awoodda ugu sarreysa ee nidaamka |
| 2 | `Admin` | Maamule ku shaqeeya ruqsadaha loo qoondeeyay |
| 3 | `Instructor` | Macallin / naqshadeeye manhajka koorsooyinka |
| 4 | `Student` | Arday wax ka barta koorsooyinka loo oggolaaday |
| 5 | `KHaalid_abdi` | `full_Admin` |

### 2. Isticmaalayaasha & Ardayda (`users`)
| ID | Student ID | Magaca Buuxa | Username | Email | Role ID | Xaaladda | Taariikhda |
|---:|---|---|---|---|---:|---|---|
| 1 | `NULL` | admin Aqoon ENG KHaalid | `AqoonElearning` | `admin@aqoon.edu` | 1 (Super Admin) | Active | 2026-12-13 |
| 2 | `AQ-2026-CE5C53` | Khaalid | `cabdulle` | `khaalidcabdicabdulle17@gmail.com` | 2 (Admin) | Active | 2026-12-13 |
| 3 | `AQ-2026-72D3E8` | khaalid | `khaalid` | `khaalidinohabdi@gmail.com` | 4 (Student) | Inactive | 2026-12-13 |
| 4 | `AQ-2026-A8F94F` | faarax | `faarax` | `faarax@gmail.com` | 4 (Student) | Active | 2026-12-17 |

### 3. Macallimiinta (`instructors`)
| ID | Magaca | Email | Takhasuska | Khibradda | Xaaladda |
|---:|---|---|---|---|---|
| 1 | Dr. Hassan Warsame | `hassan.warsame@aqoonlearn.edu` | Enterprise Software Architecture | 12+ Years Academic & Industry | Active |
| 2 | Eng. Sahra Abdirahman | `sahra.abdi@aqoonlearn.edu` | Frontend Engineering & UI Systems | 9+ Years Product Engineering | Active |
| 3 | Prof. Omar Farah | `omar.farah@aqoonlearn.edu` | Applied Data Science | 14+ Years University Faculty | Active |

### 4. Qaybaha Koorsooyinka (`categories`)
| ID | Magaca Qaybta | Slug | Xaaladda |
|---:|---|---|---|
| 1 | Software Engineering | `software-engineering` | Active |
| 2 | Data Science & AI | `data-science-ai` | Active |
| 3 | Cybersecurity | `cybersecurity` | Active |
| 4 | Business & Leadership | `business-leadership` | Active |

### 5. Koorsooyinka (`courses`)
| ID | Cinwaanka Koorsada | Qaybta (ID) | Macallinka (ID) | Qiimaha | Heerka | Xaaladda |
|---:|---|---:|---:|---:|---|---|
| 1 | Enterprise React.js & Modern Frontend Architecture | 1 | 2 | 79.00 USD | Intermediate | Published |
| 2 | Secure PHP 8.2+ REST API & MySQL Engineering | 1 | 1 | 100.00 USD | Intermediate | Published |
| 3 | Foundations of Application Security & OWASP Defense | 3 | 1 | 1.00 USD | Beginner | Published |

### 6. Casharrada (`lessons`)
| ID | Koorsada (ID) | Cinwaanka Casharka | Kala-horreyn | Muddo (daqiiqo) | Xaaladda |
|---:|---:|---|---:|---:|---|
| 1 | 1 | Component Architecture & Design Systems | 1 | 25 | Published |
| 2 | 1 | Role-Based Routing & Protected Portals | 2 | 30 | Published |
| 3 | 2 | Relational Data Modeling & PDO Security | 1 | 35 | Published |
| 5 | 2 | React Native | 32 | 90 | Published |
| 4 | 3 | Authentication, Password Hashing & Rate Limiting | 1 | 20 | Published |

### 7. Dejimaha Nidaamka (`system_settings`)
- **general_config:** Platform: `AQOONLEARN`, Currency: `USD`, Timezone: `Africa/Mogadishu`, Support Email: `support@aqoonlearn.edu`, Maintenance Mode: `false`.
- **security_config:** Session lifetime: `120 daqiiqo`, Max login attempts: `5`, Enforce strong passwords: `true`, Require email verification: `false`, Admin 2FA: `false`.
- **website_config:** Site Title: `AQOONLEARN`, Tagline: `Enterprise LMS`, Allow student registration: `true`, Auto-approve enrollments: `false`, Moderate reviews: `true`.

### 8. Tirakoobka Xogta Kale ee Nool
- `website_pages`: 7 bog (`home`, `about`, `contact`, `footer`, `privacy`, `terms`, `instructors`)
- `permissions`: 28 ruqsadood
- `enrollments`: 5 | `lesson_progress`: 5 | `certificates`: 3
- `payments`: 2 | `refunds`: 0
- `conversations`: 4 | `messages`: 0 | `announcements`: 2 | `notifications`: 54
- `support_tickets`: 1 | `contact_messages`: 0 | `newsletter_subscribers`: 1
- `faqs`: 2 | `testimonials`: 2 | `banners`: 0 | `hero_sections`: 1 | `navigation_menus`: 7
- `admin_activity_logs`: 251 | `backup_jobs`: 3 | `user_preferences`: 3

---

## QAYBTA B: XOGTA TUSAALAHA AH (SAMPLE / DEMO DATA)

> Xogtani waa **tusaale Af-Soomaali ah** oo aan ku jirin database-ka nool; waxaa loo isticmaali karaa bandhig ama tijaabo.

### 1. Ardayda Tusaalaha ah
| Student ID | Magaca | Username | Email | Xaaladda |
|---|---|---|---|---|
| `AQ-DEMO-001` | Aamina Maxamed Nuur | `aamina_n` | `aamina@tusaale.edu` | Active |
| `AQ-DEMO-002` | Cabdiraxmaan Cali Xasan | `cabdiraxmaan_c` | `cabdiraxmaan@tusaale.edu` | Active |
| `AQ-DEMO-003` | Xaawo Yuusuf Axmed | `xaawo_y` | `xaawo@tusaale.edu` | Suspended |

### 2. Macallimiinta Tusaalaha ah
| Magaca | Takhasuska | Khibradda | Email |
|---|---|---|---|
| Eng. Maxamuud Cilmi | Cloud & DevOps Engineering | 8 Sano | `maxamuud@tusaale.edu` |
| Dr. Hodan Jaamac | Artificial Intelligence | 11 Sano | `hodan@tusaale.edu` |

### 3. Qaybaha & Koorsooyinka Tusaalaha ah
- **Qaybta:** `Barashada Xisaabinta Daruuraha (Cloud Computing)`
- **Koorsada:** `Aasaaska Docker & Deployment-ka Casriga ah` — Qiimaha: `49.00 USD`, Heerka: `Beginner`, Muddo: `6 Todobaad`.
- **Casharrada tusaalaha ah:**
  1. Hordhaca Docker iyo Containers (20 daqiiqo)
  2. Dhisidda Dockerfile iyo Images (35 daqiiqo)
  3. Docker Compose ee Mashaariicda PHP & MySQL (40 daqiiqo)

### 4. Fariimaha & Ogeysiisyada Tusaalaha ah
- **Fariin tusaale ah:**
  - *Diraha:* Maamulaha → *Qaataha:* Aamina Maxamed Nuur
  - *Cinwaanka:* `Ku soo dhowow Koorsada Cusub`
  - *Nuxurka:* `Codsigaagii diiwaangelinta waa la oggolaaday. Fadlan ka billow casharka koowaad qaybta Koorsooyinkayga.`
- **Ogeysiis tusaale ah:**
  - *Nooca:* `academic` | *Cinwaanka:* `Xasuusin Imtixaan`
  - *Nuxurka:* `Dhammaan ardaydu ha dhammaystiraan casharrada Qaybta 1-aad ka hor dhammaadka toddobaadka.`

### 5. Warbixin Tusaale ah
- **Bisha:** Diseembar 2026
- Ardayda cusub: `25` | Diiwaangelinno la oggolaaday: `19` | Dakhliga la xaqiijiyay: `$1,420.00` | Shahaadooyin la bixiyay: `6`.
