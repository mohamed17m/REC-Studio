# 🎬 REC Studio — Comprehensive Media Production & Studio Management System
### نظام الإدارة المتكامل لاستوديوهات الإنتاج المرئي والصوتي

<div align="center">

![PHP](https://img.shields.io/badge/PHP-8.3+-777BB4?style=for-the-badge&logo=php&logoColor=white)
![Laravel](https://img.shields.io/badge/Laravel-12%2F13-FF2D20?style=for-the-badge&logo=laravel&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-Database-4479A1?style=for-the-badge&logo=mysql&logoColor=white)
![Tailwind/CSS](https://img.shields.io/badge/UI-Responsive%20Dark%2FLight-06B6D4?style=for-the-badge)
![License](https://img.shields.io/badge/License-MIT-green.svg?style=for-the-badge)

<p align="center">
  <b>منصة سحابية متكاملة (ERP / CRM / Production Workflow) لإدارة استوديوهات التصوير، البودكاست، تسجيل الصوت، والمونتاج.</b>
</p>

</div>

---

## 📑 الفهرس (Table of Contents)

1. [نبذة عن المشروع (Project Overview)](#-نبذة-عن-المشروع-project-overview)
2. [الأدوار والمستخدمين (Roles & Permissions)](#-الأدوار-والمستخدمين-roles--permissions)
3. [المميزات الرئيسية والوحدات (Key Features & Modules)](#-المميزات-الرئيسية-والوحدات-key-features--modules)
4. [التقنيات المستخدمة (Tech Stack)](#-التقنيات-المستخدمة-tech-stack)
5. [مخطط علاقات قاعدة البيانات (Database ER Diagram)](#-مخطط-علاقات-قاعدة-البيانات-database-er-diagram)
6. [مخططات تدفق العمل والربط بين العناصر (System Flowcharts)](#-مخططات-تدفق-العمل-والربط-بين-العناصر-system-flowcharts)
   - [1. دورة حياة الحجز والإنتاج (Booking to Production Workflow)](#1-دورة-حياة-الحجز-والإنتاج-booking-to-production-workflow)
   - [2. الدورة المالية وحساب الأجور (Financial & Salary Flow)](#2-الدورة-المالية-وحساب-الأجور-financial--salary-flow)
   - [3. هيكلية الربط بين الواجهة والخلفية (Architecture & Data Flow)](#3-هيكلية-الربط-بين-الواجهة-والخلفية-architecture--data-flow)
7. [هيكل المشروع (Directory Structure)](#-هيكل-المشروع-directory-structure)
8. [طريقة التثبيت والتشغيل (Installation & Setup)](#-طريقة-التثبيت-والتشغيل-installation--setup)
9. [دليل مسارات الـ API (API Endpoints Guide)](#-دليل-مسارات-الـ-api-api-endpoints-guide)
10. [الأمان وحماية البيانات (Security & Data Privacy)](#-الأمان-وحماية-البيانات-security--data-privacy)

---

## 📌 نبذة عن المشروع (Project Overview)

**REC Studio** هو نظام سحابي متخصص لإدارة استوديوهات الإنتاج الإعلامي ومساحات تسجيل البودكاست وجلسات التصوير الفوتوغرافي والفيديو. يهدف النظام إلى تحويل العمليات اليومية اليدوية إلى منظومة آلية سريعة ودقيقة تضمن:
- منع تضارب الحجوزات والمواعيد عبر التحقق اللحظي.
- أتمتة دورة حياة الإنتاج من حجز الجلسة وحتى تسليم المونتاج للمستهلك النهائي.
- تتبع اشتراكات وباقات الساعات المدفوعة مسبقاً للعملاء.
- إدارة المستحقات المالية، الديون، المصروفات التشغيلية، وصافي الأرباح.
- تحفيز فنيي المونتاج بنظام النقاط والمكافآت المرتبط مباشرة بحسابات الرواتب.
- حماية وتشفير البيانات الحساسة للعملاء والموظفين طبقاً لمعايير الأمان المتقدمة.

---

## 👥 الأدوار والمستخدمين (Roles & Permissions)

النظام مبني على معمارية **Role-Based Access Control (RBAC)** بثلاثة أدوار أساسية:

| الدور (Role) | الصلاحيات والمسؤوليات |
|---|---|
| **مدير النظام (Super Admin)** | • تحكم كامل في كافة وحدات النظام والتقارير المالية.<br>• إدارة المستخدمين والموظفين وتحديد الرواتب الأساسية ومواعيد الاستحقاق.<br>• ميزة انتحال صفة المستخدمين (Impersonation) للدعم الفني.<br>• إدارة باقات الساعات وأسعار الفئات ونقاط الإنتاج.<br>• اعتماد طلبات الحذف وتوليد مسيرات الرواتب الشهرية.<br>• مراقبة سجلات النشاط (Audit Logs) ومحاولات الدخول. |
| **موظف الاستقبال (Receptionist)** | • تسجيل بيانات العملاء الجدد ومتابعة سجلاتهم ومديونياتهم.<br>• إنشاء وإدارة الحجوزات وفحص التعارضات الزمنية تلقائياً.<br>• إدارة باقات العملاء وتسجيل الدفعات النقدية والمتبقية.<br>• تسجيل بدء وانتهاء جلسات الاستوديو الميدانية.<br>• إنشاء طلبات حذف الجلسات (خاضعة لموافقة الإدارة). |
| **فني المونتاج (Montir / Editor)** | • لوحة مهام شخصية (مهام جديدة، قيد التنفيذ، مكتملة).<br>• تتبع الوقت المستغرق لكل مشروع وتسجيل روابط التسليم (Google Drive / Cloud).<br>• تتبع النقاط المكتسبة ومستحقات الراتب الشهري.<br>• الاطلاع على التقويم ومواعيد الحجوزات القادمة للاستعداد. |

---

## ⚡ المميزات الرئيسية والوحدات (Key Features & Modules)

1. **إدارة علاقات العملاء (CRM & Debts):**
   - تسجيل بيانات العملاء مع تشفير الاسم ورقم الهاتف.
   - تقنية `phone_hash` للبحث الفوري عن أرقام الهواتف دون كسر التشفير.
   - تتبع سجل المدفوعات، إجمالي الإنفاق، والديون المستحقة، مع واجهة خاصة لسداد الديون.

2. **الحجوزات والتقويم الذكي (Bookings & Calendar):**
   - تقويم تفاعلي كامل يعرض الحجوزات وجلسات الاستوديو.
   - نظام فحص التعارض الفوري (`check-conflict`) لمنع الحجز المزدوج لنفس المساحة أو الموعد.
   - دعم الخصومات، الدفعات الجزئية، وخصم الساعات من باقات العملاء تلقائياً.

3. **جلسات الاستوديو (Studio Sessions):**
   - تتبع وقت الدخول الفعلي والانتهاء، احتساب الساعات بدقة.
   - ربط الجلسة بالحجز الأصلي أو إدخال جلسات مباشرة.
   - نظام طلبات الحذف المقيد (`Deletion Requests`) لمنع التلاعب المالي.

4. **إدارة باقات الساعات (Packages & Subscriptions):**
   - تعريف باقات مسبقة الدفع (مثال: باقة 10 ساعات، 20 ساعة).
   - شراء الباقات للعملاء وتتبع الساعات المستهلكة والساعات المتبقية آلياً.

5. **خط إنتاج المونتاج والمهام (Task & Production Pipeline):**
   - توليد المهام آلياً عبر الـ `Observers` بمجرد تأكيد الحجز أو الجلسة.
   - علاقة بوليمورفيك (`MorphOne`) تربط المهمة بالحجز أو الجلسة.
   - تتبع دقيق للحالة، الأولوية، روابط التسليم، ووقت الإنجاز.
   - نظام اعتماد المهام من الإدارة وصرف النقاط للمونتير.

6. **لوحة المتصدرين ونظام النقاط (Gamified Leaderboard):**
   - لوحة شرف شهرية تبرز أفضل الموظفين والمونتيرين بناءً على النقاط المكتسبة والمهام المنجزة.

7. **الإدارة المالية والرواتب (Financials & Salaries):**
   - حساب تلقائي للرواتب الشهرية: `الراتب الأساسي + (النقاط المكتسبة × قيمة النقطة)`.
   - تسجيل ومتابعة سداد الرواتب والمبالغ المتبقية.
   - تسجيل المصروفات التشغيلية اليومية والشهرية وتصنيفها.
   - تقارير إحصائية دقيقة تشمل: إجمالي الإيرادات، المصروفات، صافي الأرباح، والديون المعلقة.

8. **الملاحظات التفاعلية والإشعارات (Notes & Notifications):**
   - نظام Sticky Notes تفاعلي بألوان مخصصة ومشاركة محددة للمستخدمين.
   - إشعارات فورية بالمهام الجديدة، التحديثات، والتعليقات.

---

## 🛠 التقنيات المستخدمة (Tech Stack)

### **الواجهة الخلفية (Backend):**
- **اللغة:** PHP 8.3+
- **إطار العمل:** Laravel 12 / 13 (RESTful API Architecture)
- **المصادقة:** Laravel Sanctum (Token-Based Authentication)
- **قاعدة البيانات:** MySQL / SQLite
- **طبقة الأمان والبيانات:**
  - Eloquent ORM مع Observers (`BookingObserver`, `SessionObserver`, `TaskObserver`).
  - التشفير المتقدم للحقول الحساسة (`encrypted` casts) بواسطة مفتاح التطبيق `APP_KEY`.
  - خوارزمية SHA-256 للبحث السريع في البيانات المشفرة (`phone_hash`).
  - خدمات الحماية من الهجمات التخمينية (`BruteForceProtectionService`).
- **إدارة التخزين:** Laravel Storage Disk (Local / Public) لرفع الصور الشخصية والملفات.

### **الواجهة الأمامية (Frontend):**
- **إطار العمل:** React 19 (Single Page Application - SPA)
- **أداة البناء والتطوير:** Vite 8
- **التوجيه (Routing):** React Router DOM v7
- **إدارة الحالة العامة:** React Context API (`AuthContext`, `ThemeContext`, `ToastContext`)
- **المخططات البيانية والرسومية:** Chart.js & React-Chartjs-2
- **طلبات الشبكة:** Axios (مع Interceptors لإرسال الـ Bearer Token ومعالجة الأخطاء الشائعة)
- **الأمان الإضافي:** Crypto-JS
- **التصميم:** Responsive Modern UI (دعم الوضع الليلي والنهاري بالكامل Dark / Light Mode).

---

## 🗄 مخطط علاقات قاعدة البيانات (Database ER Diagram)

المخطط التالي يوضح بنية الجداول والعلاقات بين الكيانات داخل النظام:

```mermaid
erDiagram
    USERS ||--o{ TASKS : "assigned to"
    USERS ||--o{ BOOKINGS : "booked by"
    USERS ||--o{ STUDIO_SESSIONS : "conducted by"
    USERS ||--o{ SALARY_PAYMENTS : "receives"
    USERS ||--o{ DELETION_REQUESTS : "requested by"
    USERS ||--o{ AUDIT_LOGS : "performed by"
    USERS ||--o{ STUDIO_NOTIFICATIONS : "receives"
    USERS }o--o{ NOTES : "visible to (note_user)"
    USERS ||--o{ NOTES : "created by"

    CLIENTS ||--o{ BOOKINGS : "places"
    CLIENTS ||--o{ STUDIO_SESSIONS : "attends"
    CLIENTS ||--o{ CLIENT_PACKAGES : "owns"

    CATEGORIES ||--o{ BOOKINGS : "categorizes"
    CATEGORIES ||--o{ STUDIO_SESSIONS : "categorizes"

    PACKAGES ||--o{ CLIENT_PACKAGES : "defines"

    CLIENT_PACKAGES ||--o{ BOOKINGS : "deducts hours from"
    CLIENT_PACKAGES ||--o{ STUDIO_SESSIONS : "deducts hours from"

    BOOKINGS ||--o{ STUDIO_SESSIONS : "converts to"
    BOOKINGS ||--o| TASKS : "morphs to taskable"

    STUDIO_SESSIONS ||--o| TASKS : "morphs to taskable"
    STUDIO_SESSIONS ||--o{ DELETION_REQUESTS : "subject of"

    USERS {
        bigint id PK
        string name "Encrypted"
        string email UK
        string phone "Encrypted"
        string phone_hash "SHA-256 for search"
        string role "super_admin | receptionist | montir"
        decimal base_salary
        int salary_due_day
        boolean is_active
        boolean is_first_login
        string avatar_path
    }

    CLIENTS {
        bigint id PK
        string name "Encrypted"
        string phone "Encrypted"
        string phone_hash "SHA-256 for search"
        decimal balance
        decimal total_spent
        int total_points
        string avatar_path
    }

    CATEGORIES {
        bigint id PK
        string name
        decimal price_per_hour
        int points_per_session
        int montir_points_per_hour
        boolean is_active
    }

    PACKAGES {
        bigint id PK
        string name
        decimal total_hours
        decimal price
        boolean is_active
    }

    CLIENT_PACKAGES {
        bigint id PK
        bigint client_id FK
        bigint package_id FK
        decimal total_hours
        decimal used_hours
        decimal total_price
        decimal amount_paid
        boolean is_completed
    }

    BOOKINGS {
        bigint id PK
        bigint client_id FK
        bigint category_id FK
        bigint booked_by FK
        bigint client_package_id FK
        date booking_date
        datetime start_time
        datetime end_time
        decimal duration_hours
        decimal total_price
        decimal discount
        decimal amount_paid
        decimal remaining_amount
        string status "pending | confirmed | in_progress | completed | cancelled"
        int reels_count
    }

    STUDIO_SESSIONS {
        bigint id PK
        bigint client_id FK
        bigint category_id FK
        bigint conducted_by FK
        bigint booking_id FK
        bigint client_package_id FK
        date session_date
        datetime start_time
        datetime end_time
        decimal duration_hours
        decimal total_price
        decimal amount_paid
        decimal remaining_amount
        int points_earned
        string status
    }

    TASKS {
        bigint id PK
        string title
        bigint assigned_to FK
        string taskable_type "Booking | Session"
        bigint taskable_id "Morph ID"
        string status "pending | in_progress | completed | approved | cancelled"
        string priority "low | medium | high | urgent"
        datetime due_date
        datetime started_at
        datetime completed_at
        decimal duration_hours
        string project_link
        boolean is_approved
    }

    SALARY_PAYMENTS {
        bigint id PK
        bigint user_id FK
        decimal base_salary
        decimal points_earnings
        decimal total_amount
        decimal amount_paid
        decimal remaining
        string month_year "YYYY-MM"
        date due_date
        date paid_at
        boolean is_paid
    }

    EXPENSES {
        bigint id PK
        decimal amount
        string reason
        text notes
    }

    NOTES {
        bigint id PK
        bigint created_by FK
        text body
        string color
    }

    DELETION_REQUESTS {
        bigint id PK
        bigint session_id FK
        bigint requested_by FK
        string status "pending | approved | rejected"
    }
```

---

## 🔄 مخططات تدفق العمل والربط بين العناصر (System Flowcharts)

### 1. دورة حياة الحجز والإنتاج (Booking to Production Workflow)

يوضح هذا المخطط رحلة العمل منذ وصول العميل أو تواصله وحتى تسليم المشروع النهائي واحتساب النقاط للموظف:

```mermaid
flowchart TD
    Start(["بدء طلب الخدمة من العميل"]) --> CheckClient{"هل العميل مسجل مسبقاً؟"}
    
    CheckClient -- "لا" --> CreateClient["تسجيل بيانات العميل الجديدة (مشفرة)"]
    CheckClient -- "نعم" --> SelectClient["اختيار ملف العميل وتحديث الرصيد"]
    
    CreateClient --> BookingDecision{"نوع الحجز أو الاشتراك"}
    SelectClient --> BookingDecision
    
    BookingDecision -- "شراء باقة ساعات" --> BuyPackage["تسجيل باقة ساعات (ClientPackage) وسداد المبلغ"]
    BookingDecision -- "حجز استوديو مباشر" --> CheckSlot["فحص التعارض الزمني (Conflict Check)"]
    
    BuyPackage --> CheckSlot
    
    CheckSlot -- "يوجد تعارض" --> SuggestTime["اقتراح موعد بديل لموظف الاستقبال"]
    SuggestTime --> CheckSlot
    CheckSlot -- "الموعد متاح" --> CreateBooking["إنشاء الحجز (Status: Pending)"]
    
    CreateBooking --> ConfirmBooking["تأكيد الحجز وسداد العربون / خصم من الباقة"]
    ConfirmBooking --> BookingObserver["Trigger: BookingObserver"]
    
    BookingObserver --> AutoTask["إنشاء مهمة مونتاج تلقائياً في جدول Tasks"]
    
    ConfirmBooking --> SessionDay["يوم الجلسة: بدء جلسة الاستوديو الفعلية"]
    SessionDay --> EndSession["انتهاء الجلسة وتسجيل الوقت الفعلي"]
    
    EndSession --> MontirWork["فني المونتاج يبدأ العمل على المهمة (In Progress)"]
    MontirWork --> TimeTrack["تتبع وقت العمل + تسجيل رابط التسليم (Cloud Link)"]
    TimeTrack --> CompleteTask["تحويل المهمة إلى مكتملة (Completed)"]
    
    CompleteTask --> AdminReview{"مراجعة الإدارة (Super Admin)"}
    AdminReview -- "طلب تعديلات" --> MontirWork
    AdminReview -- "اعتماد (Approved)" --> ApproveTask["اعتماد المهمة وتسجيل النقاط لحساب المونتير"]
    
    ApproveTask --> End(["انتهاء العملية وتسليم العميل"])
```

---

### 2. الدورة المالية وحساب الأجور (Financial & Salary Flow)

يوضح المخطط كيفية تدفق الأموال، متابعة الديون، حساب الأجور، وإعداد تقارير الأرباح:

```mermaid
flowchart LR
    subgraph Revenues ["💰 الإيرادات (Revenues)"]
        R1["مبيعات الباقات (Packages)"]
        R2["دفعات الحجوزات (Bookings)"]
        R3["سداد ديون العملاء (Debt Payments)"]
        R4["جلسات الاستوديو المباشرة"]
    end

    subgraph Operations ["⚙️ العمليات المحاسبية"]
        Acc["الصندوق والمحاسبة المركزية"]
        Debt["سجل ديون العملاء المتبقية"]
    end

    subgraph Expenses ["💸 المصروفات والأجور (Expenses)"]
        E1["مصروفات تشغيلية ونثرية (Expenses)"]
        E2["الرواتب الأساسية (Base Salaries)"]
        E3["مكافآت نقاط المونتاج (Points Earnings)"]
    end

    subgraph Outputs ["📊 المخرجات والتقارير"]
        NetProfit["صافي الأرباح (Net Profit)"]
        MonthlySalaries["مسيرات الرواتب الشهرية (Salary Payments)"]
        FinancialReports["التقارير المالية والرسوم البيانية"]
    end

    R1 --> Acc
    R2 --> Acc
    R3 --> Acc
    R4 --> Acc
    R2 -. "مبالغ متبقية" .-> Debt
    Debt -. "عند السداد" .-> R3

    Acc --> E1
    Acc --> MonthlySalaries

    E2 --> MonthlySalaries
    E3 --> MonthlySalaries
    MonthlySalaries --> Expenses

    Acc & Expenses --> NetProfit
    NetProfit --> FinancialReports
```

---

### 3. هيكلية الربط بين الواجهة والخلفية (Architecture & Data Flow)

```mermaid
flowchart TD
    subgraph ClientLayer ["🖥️ طبقة الواجهة الأمامية (React 19 SPA)"]
        UI["مكونات واجهة المستخدم (Pages & Components)"]
        Contexts["إدارة الحالة العامة (Auth / Theme / Toast Contexts)"]
        AxiosClient["Axios HTTP Client (Interceptors + Bearer Token)"]
        Charts["مكتبة الرسوم البيانية (Chart.js)"]
    end

    subgraph Gateway ["🛡️ وسيط الحماية وتوجيه الطلبات"]
        CORS["CORS Middleware"]
        Sanctum["Laravel Sanctum (Token Auth)"]
        RoleMW["Role Middleware (super_admin / receptionist / montir)"]
        RateLimit["Brute Force & Rate Limiter"]
    end

    subgraph BusinessLogic ["⚙️ منطق الأعمال (Laravel Backend)"]
        Controllers["API Controllers (Bookings, Tasks, Users, Clients...)"]
        Services["طبقة الخدمات (BookingService, TaskService, NotificationService)"]
        Observers["مراقبات النماذج (Model Observers)"]
        Models["نماذج البيانات (Eloquent Models)"]
    end

    subgraph StorageSecurity ["🔒 طبقة البيانات والتخزين المأمون"]
        Encryption["تشفير الحقول (AES-256 Crypt & SHA-256 Hashes)"]
        MySQL[("قاعدة بيانات MySQL")]
        FileStorage["تخزين الملفات والصور (Storage Disk)"]
    end

    UI --> Contexts
    UI --> Charts
    Contexts --> AxiosClient
    AxiosClient -->|"HTTPS / JSON"| CORS
    CORS --> RateLimit
    RateLimit --> Sanctum
    Sanctum --> RoleMW
    RoleMW --> Controllers
    
    Controllers --> Services
    Services --> Models
    Models --> Observers
    Observers --> Services
    
    Models --> Encryption
    Encryption --> MySQL
    Services --> FileStorage
```

---

## 📂 هيكل المشروع (Directory Structure)

```text
REC-Studio/
├── .gitignore                      # ملف استبعاد الملفات غير المرغوبة والسرية
├── README.md                       # التوثيق الشامل للنظام
│
├── studio-backend/                 # الواجهة الخلفية (Laravel 12/13 API)
│   ├── app/
│   │   ├── Http/Controllers/Api/   # متحكمات الـ API (Auth, Bookings, Clients, etc.)
│   │   ├── Http/Middleware/        # وسائط الأمان والتحقق من الأدوار و CORS
│   │   ├── Models/                 # نماذج Eloquent والعلاقات والتشفير
│   │   ├── Observers/              # مراقبات الأحداث (توليد المهام، الإشعارات)
│   │   └── Services/               # طبقة الخدمات (إدارة المهام، التخزين، الأمان)
│   ├── config/                     # إعدادات النظام و Studio Config
│   ├── database/
│   │   ├── migrations/             # تهيئة وتحديث جداول قاعدة البيانات
│   │   └── seeders/                # البيانات الأولية والحسابات الافتراضية
│   ├── routes/
│   │   └── api.php                 # مسارات الـ API المحمية بنظام الأدوار
│   ├── storage/                    # السجلات والملفات المرفوعة
│   ├── .env.example                # نموذج المتغيرات البيئية للخلفية
│   └── composer.json               # حزم ومكتبات الـ Backend
│
└── studio-frontend/                # الواجهة الأمامية (React 19 + Vite)
    ├── public/                     # الأيقونات والصور العامة
    ├── src/
    │   ├── assets/                 # الصور والملفات الثابتة
    │   ├── components/             # المكونات المشتركة، التقويم، والجداول
    │   ├── constants/              # الثوابت والإعدادات
    │   ├── contexts/               # السياقات المشتركة (Auth, Theme, Toast)
    │   ├── pages/                  # صفحات النظام لكل دور (Admin, Receptionist, Montir)
    │   ├── services/               # عميل الـ API وإعدادات Axios
    │   ├── utils/                  # دوال مساعدة للتنسيق والتواريخ
    │   ├── App.jsx                 # مدير التوجيه والمسارات وتوزيع الصلاحيات
    │   └── main.jsx                # نقطة انطلاق التطبيق
    ├── .env.example                # نموذج المتغيرات البيئية للواجهة
    ├── package.json                # حزم ومكتبات الواجهة الأمامية
    └── vite.config.js              # إعدادات Vite ومترجم React
```

---

## 🚀 طريقة التثبيت والتشغيل (Installation & Setup)

### المتطلبات الأساسية (Prerequisites):
- **PHP** >= 8.3 مع التوسعات التالية: `pdo`, `pdo_mysql`, `mbstring`, `openssl`, `bcmath`, `curl`.
- **Composer** >= 2.x
- **Node.js** >= 20.x & **npm** >= 10.x
- **MySQL** >= 8.0 أو MariaDB >= 10.4

---

### 1. إعداد الواجهة الخلفية (Backend Setup):

```bash
# 1. الدخول إلى مجلد الباكند
cd studio-backend

# 2. تثبيت حزم الـ PHP
composer install

# 3. إعداد ملف المتغيرات البيئية
cp .env.example .env

# 4. توليد مفتاح التشفير الخاص بالتطبيق (ضروري لتشفير بيانات العملاء)
php artisan key:generate

# 5. ضبط إعدادات قاعدة البيانات في ملف .env:
# DB_CONNECTION=mysql
# DB_HOST=127.0.0.1
# DB_PORT=3306
# DB_DATABASE=rec_studio
# DB_USERNAME=root
# DB_PASSWORD=your_password

# 6. تشغيل المايجريشن والبيانات الأولية
php artisan migrate --seed

# 7. ربط التخزين العام للصور الشخصية
php artisan storage:link

# 8. تشغيل سيرفر التطوير
php artisan serve
# سيعمل السيرفر على: http://127.0.0.1:8000
```

---

### 2. إعداد الواجهة الأمامية (Frontend Setup):

```bash
# 1. الدخول إلى مجلد الفرونت إند
cd ../studio-frontend

# 2. تثبيت الحزم والمكتبات
npm install

# 3. إعداد ملف المتغيرات البيئية
cp .env.example .env
# تأكد من أن VITE_API_URL يطابق مسار الباكند:
# VITE_API_URL=http://127.0.0.1:8000/api

# 4. تشغيل سيرفر الواجهة في وضع التطوير
npm run dev
# سيعمل التطبيق على: http://localhost:5173
```

---

### 3. الحسابات الافتراضية للتجربة (Default Credentials):

عند تشغيل الـ `db:seed` يتم إنشاء المستخدمين الافتراضيين التاليين:

| الدور | البريد الإلكتروني | كلمة المرور |
|---|---|---|
| **Super Admin** | `admin@studio.com` | `password` |
| **Receptionist** | `reception@studio.com` | `password` |
| **Montir** | `montir@studio.com` | `password` |

*(ملاحظة: عند تسجيل الدخول لأول مرة سيطلب النظام تعيين كلمة مرور جديدة آمنة).*

---

## 📡 دليل مسارات الـ API (API Endpoints Guide)

جميع المسارات المحمية تتطلب تمرير التوكن في الـ Header: `Authorization: Bearer <TOKEN>`

| المسار (Endpoint) | الطريقة (Method) | الدور المصرح له | الوصف |
|---|---|---|---|
| `/api/login` | `POST` | عام (Public) | تسجيل الدخول واستلام التوكن |
| `/api/first-login` | `POST` | موثق (Auth) | تغيير كلمة المرور عند أول تسجيل دخول |
| `/api/me` | `GET` | موثق (Auth) | استرجاع بيانات المستخدم الحالي |
| `/api/dashboard` | `GET` | موثق (Auth) | إحصائيات لوحة التحكم حسب الدور |
| `/api/bookings` | `GET, POST` | Admin, Receptionist, Montir (Read) | استعراض وإنشاء الحجوزات |
| `/api/bookings/check-conflict`| `POST` | Admin, Receptionist | فحص التضارب الزمني للحجز |
| `/api/clients` | `GET, POST, PUT` | Admin, Receptionist | إدارة ملفات العملاء وسجل المديونيات |
| `/api/clients/{id}/pay-debt` | `POST` | Admin, Receptionist | سداد مديونية العميل |
| `/api/client-packages` | `GET, POST, PATCH`| Admin, Receptionist | إدارة باقات واشتراكات العملاء |
| `/api/sessions` | `GET, POST, PUT` | Admin, Receptionist | إدارة جلسات الاستوديو الميدانية |
| `/api/sessions/{id}/request-delete` | `POST` | Receptionist | إرسال طلب حذف جلسة للإدارة |
| `/api/tasks` | `GET, PATCH` | جميع الأدوار (مفلترة) | استعراض وتحديث مهام المونتاج |
| `/api/salary-payments/generate` | `POST` | Super Admin | توليد مسيرات رواتب الشهر آلياً |
| `/api/users` | `GET, POST, PUT` | Super Admin | إدارة الموظفين وصلاحياتهم |
| `/api/users/{id}/impersonate` | `POST` | Super Admin | انتحال صفة مستخدم للمعاينة |
| `/api/notes` | `GET, POST, DELETE`| جميع الأدوار | إدارة الملاحظات السريعة والمشتركة |

---

## 🔒 الأمان وحماية البيانات (Security & Data Privacy)

1. **تشفير البيانات الشخصية (PII Encryption):**
   - أسماء العملاء، أرقام الهواتف، والملاحظات السرية مشفرة في قاعدة البيانات بواسطة خوارزمية التشفير المتماثل للارافيل (AES-256-CBC).
2. **البحث السريع دون كسر التشفير (Phone Hashing):**
   - يتم تخزين تجزئة مشفرة غير قابلة للعكس (`phone_hash`) لكل رقم هاتف باستخدام خوارزمية HMAC-SHA256، مما يمكن النظام من البحث فائق السرعة عن العملاء دون فك تشفير قاعدة البيانات بالكامل.
3. **الحماية من هجمات التخمين (Brute-Force Protection):**
   - تسجيل ومراقبة محاولات الدخول الفاشلة في جدول `login_attempts`.
   - قفل الحساب مؤقتاً ومضاعفة وقت الانتظار عند تكرار المحاولات الخاطئة.
4. **سجل التدقيق الشامل (Audit Logging):**
   - تسجيل تلقائي لكافة العمليات الحساسة (تعديل الأسعار، سداد الديون، الحذف، انتحال الشخصية) مع توثيق هوية الفاعل وعنوان الـ IP ووقت التنفيذ.

---

## 📄 الترخيص (License)

هذا المشروع مطور ومحمي بموجب ترخيص [MIT License](LICENSE).

---

<div align="center">
  <b>Developed with ❤️ for REC Studio Production Management</b>
</div>
