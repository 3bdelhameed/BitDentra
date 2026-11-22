# BitDentra — خريطة الكود (ARCHITECTURE)

دليل سريع لأي حد هيعدّل على السيستم: كل ملف بيعمل إيه، وترتيب التحميل، والدوال اللي أكتر من ملف بيعدّل عليها.

## طريقة عمل السيستم باختصار
- **صفحتين:** `login.html` (الدخول) و `index.html` (السيستم كله — Single Page App).
- **البيانات:** Supabase (سحابة) + Dexie/IndexedDB (نسخة محلية في المتصفح للعمل بدون إنترنت).
  كل قراءة/كتابة بتعدّي على `dbGetAll / dbInsert / dbUpdate / dbDelete / dbUpsert` (أصلها في `supabase-config.js`).
- **العمل بدون نت:** `offline_first_patch.js` + `offline_sync_patch.js` + `startup_preload.js` (طابور مزامنة + كاش).
- **المكتبات المحلية:** مجلد `vendor/` (Tailwind مبني مسبقاً، Dexie، Chart.js، Font Awesome).
  بعد إضافة كلاسات Tailwind جديدة في الكود: `npm run build:css`.
- **الكاش للعمل أوفلاين:** `sw.js` — أي ملف جديد لازم يتضاف لقائمة `LOCAL_FILES` ويتزوّد رقم `CACHE_NAME`.

## الأمان
- الدخول: `login.html` ← Supabase Auth (`username@bitdentra.local`). صلاحيات قاعدة البيانات في `security/*.sql`
  (الدالة `bd_is_staff()` = مستخدم مسجّل ومربوط بموظف نشط، `bd_is_admin()` = مدير).
- الجدول `clinic_users` مبقاش فيه كلمات سر — كلمات السر في Supabase Auth بس.

## ترتيب تحميل الملفات (مهم!)
الملفات بتتحمّل بالترتيب ده من `index.html`. الملف اللي بعد ممكن **يغلّف** (wrap) دالة من ملف قبله:
بيحتفظ بالقديمة ويناديها ويضيف عليها. فعشان تعدّل سلوك دالة، شوف **كل** السلسلة تحت.

| # | الملف | الدور |
|---|---|---|
| 1 | `auth.js` | الجلسة وتشفير كلمات المرور (PBKDF2) |
| 2 | `supabase-config.js` | الاتصال بـ Supabase + دوال قاعدة البيانات الأساسية |
| 3 | `dental-chart.js` | خريطة الأسنان في ملف المريض |
| 4 | `logo_patch.js` | اللوجو |
| 5 | `app.js` | **الأساس**: الترجمة، الشاشات، المرضى، المواعيد، العلاجات، الفواتير، المصروفات، التقارير، الإعدادات |
| 5b | `dashboard_money.js` | **الحساب الوحيد لكروت الفلوس في الرئيسية** |
| 6 | `local_db.js` | ربط `window.db` |
| 7 | `session_payments.js` | الأقساط/دفعات الجلسات + كشف الحساب |
| 8 | `session_payments_patch.js` | إصلاحات الأقساط |
| 9 | `offline_sync_patch.js` | تعديل/حذف أوفلاين |
| 10 | `fix_undefined_and_refresh.js` | إصلاح أسماء المرضى + زر التحديث |
| 11 | `appointments_upgrade.js` | فحص تعارض المواعيد + قائمة الأطباء |
| 12 | `doctors_module.js` | الأطباء والعمولات |
| 13 | `fix_patch.js` | إصلاحات متفرقة + نسخة قديمة من اختيار السن |
| 14 | `fix_tooth_display.js` | شارة رقم السن |
| 15 | `payment_update.js` | تسجيل دفعات وتعديل العلاجات |
| 16 | `tooth_picker_patch.js` | اختيار السن في فورم العلاج (النسخة الفعّالة) |
| 17 | `med_history_patch.js` | التاريخ المرضي |
| 18 | `offline_first_patch.js` | **العمل بدون نت** (أكبر ملف بعد app.js) |
| 19 | `startup_preload.js` | التحميل المسبق للبيانات |
| 20 | `doctors_and_patient_fix.js` | ربط الطبيب بالعلاج + تعديل بيانات المريض |
| 21 | `user_management.js` | المستخدمين والصلاحيات |
| 22 | `audit_log.js` | سجل العمليات |
| 23 | `offline_profile_fix.js` | ملف المريض أوفلاين |
| 24 | `procedures_catalog.js` | كتالوج الإجراءات والأسعار |
| 25 | `patient_child_feature.js` | طفل/بالغ |
| 26 | `user_header_patch.js` | اسم المستخدم في الهيدر |
| 27 | `notifications_fix.js` | الإشعارات والتنبيهات |
| 28 | `easy_wins.js` | واتساب من ملف المريض + كروت الداشبورد |
| 29 | `patient_powerups.js` | خطة العلاج + السجل الزمني للأسنان |
| 30 | `profile_header_fix.js` | رأس ملف المريض |
| 31 | `realistic_teeth.js` | **رسم الأسنان الواقعي** (للخريطة واختيار السن) |
| 32 | `edit_records_patch.js` | **تعديل المواعيد والمصروفات** |
| 33 | `daily_close.js` | **تقفيل الخزنة اليومي** |
| 34 | `wa_reminders.js` | **تذكير الواتساب** في صفحة التذكيرات |
| 35 | `followup_suggest.js` | **اقتراح موعد المتابعة** بعد العلاج |
| 36 | `smart_assistant.js` | **المساعد الذكي** في الرئيسية |
| 37 | `auth_guard.js` | **ربط جلسة السيستم بجلسة Supabase Auth** (الخروج + الطرد بعد القفل) |
| 38 | `i18n_ar_patch.js` | **ترجمة النصوص الناقصة** (لازم يفضل آخر ملف) |

مجلد `_archive_unused/`: ملفات قديمة مش متحمّلة — للمرجع فقط.

## الفلوس (مهم)
- **مصدر واحد للأرقام:** `getCleanReportCollections()` في app.js → `collectionEntries` = كل دفعة بتاريخها.
- كروت الرئيسية: `window.bdRenderDashboardMoney()` (dashboard_money.js) — أي كود بيرسم الرئيسية لازم ينادي دي، **ماتحسبش من جديد**.
- الدفعات: كل دفعة سجل في `session_payments`. أول قسط على علاج بيحوّل الدفعة الأولى لسجل (session_num = 0) بتاريخ العلاج.
  `treatments.paid` = مجموع سجلات الدفعات (أو الدفعة الأولى لو مفيش سجلات).

- الفلوس الخارجة: `cashOutEntries` في `getCleanReportCollections()` (مصروفات عامة + دفعات المعمل الموسومة `[lab_order:ID]` + سداد الديون `payable_payment` الموسومة `[payable:ID]`)، كل دفعة بتاريخها. استخدم `sumCashOut(entries, from, to)`.
- أي قراءة كاملة من Supabase لازم تكون بصفحات (حد 1000 صف): استخدم `dbGetAll` أو `window.bdFetchAllRows(table)`.
- أي نص جاي من المستخدم جوه HTML لازم `window.escapeHtml(...)`؛ `html_guard.js` خط دفاع تاني بس.

## قواعد للتعديلات الجاية
1. **ميزة جديدة = ملف جديد** يتحمّل قبل `i18n_ar_patch.js`، ويتضاف في `sw.js`.
2. لو هتغلّف دالة: احفظ القديمة ونادِها (`const orig = window.X; window.X = function(){ ... orig.apply(this, arguments) ... }`).
   **ماتستبدلهاش كلها** وإلا هتلغي شغل الملفات اللي قبلك.
3. لو محتاج تتأكد إن فورم اتحفظ: استمع لـ `submit` على `document` بـ capture (زي `followup_suggest.js`)
   بدل ما تغلّف `dbInsert` — لأن ملفات تانية بتعيد تغليفه بعد التحميل.
4. أي كلاسات Tailwind جديدة → `npm run build:css`.

## الدوال اللي أكتر من ملف بيعدّل عليها
(محسوبة تلقائياً من الكود. "wraps previous" = بيضيف على اللي قبله. "**replaces**" = بيلغي اللي قبله.)

### dbInsert — 8 definitions
1. `supabase-config.js:216` original
2. `offline_sync_patch.js:146` wraps previous
3. `fix_undefined_and_refresh.js:355` wraps previous
4. `doctors_module.js:586` wraps previous
5. `offline_first_patch.js:1333` wraps previous
6. `doctors_and_patient_fix.js:68` wraps previous
7. `audit_log.js:209` wraps previous
8. `patient_child_feature.js:14` wraps previous

### openModal — 8 definitions
1. `app.js:1266` original
2. `app.js:6872` wraps previous
3. `appointments_upgrade.js:260` wraps previous
4. `doctors_module.js:557` wraps previous
5. `fix_patch.js:224` wraps previous
6. `tooth_picker_patch.js:332` wraps previous
7. `med_history_patch.js:47` wraps previous
8. `procedures_catalog.js:1055` wraps previous

### dbUpdate — 5 definitions
1. `supabase-config.js:260` original
2. `offline_sync_patch.js:92` wraps previous
3. `offline_first_patch.js:1436` wraps previous
4. `audit_log.js:231` wraps previous
5. `patient_child_feature.js:29` wraps previous

### updateDashboard — 5 definitions
1. `app.js:3942` original
2. `fix_undefined_and_refresh.js:31` wraps previous
3. `fix_undefined_and_refresh.js:53` wraps previous
4. `startup_preload.js:481` wraps previous
5. `easy_wins.js:243` wraps previous

### openPatientProfile — 5 definitions
1. `app.js:2736` original
2. `doctors_and_patient_fix.js:452` wraps previous
3. `offline_profile_fix.js:56` wraps previous
4. `patient_child_feature.js:67` wraps previous
5. `easy_wins.js:18` wraps previous

### dbDelete — 4 definitions
1. `supabase-config.js:285` original
2. `offline_sync_patch.js:118` wraps previous
3. `offline_first_patch.js:1491` wraps previous
4. `audit_log.js:256` wraps previous

### switchView — 4 definitions
1. `app.js:1102` original
2. `doctors_module.js:655` wraps previous
3. `user_management.js:680` wraps previous
4. `procedures_catalog.js:1028` wraps previous

### dbGetAll — 3 definitions
1. `supabase-config.js:188` original
2. `offline_first_patch.js:1285` wraps previous
3. `offline_profile_fix.js:161` wraps previous

### dbUpsert — 3 definitions
1. `supabase-config.js:299` original
2. `offline_first_patch.js:1565` wraps previous
3. `audit_log.js:278` wraps previous

### showToast — 3 definitions
1. `app.js:1053` original
2. `audit_log.js:144` wraps previous
3. `notifications_fix.js:69` **replaces** previous

### checkReminders — 3 definitions
1. `app.js:5917` original
2. `app.js:7293` **replaces** previous
3. `notifications_fix.js:104` wraps previous

### getDexTable — 2 definitions
1. `supabase-config.js:68` original
2. `local_db.js:28` **replaces** previous

### getToothSVG — 2 definitions
1. `dental-chart.js:53` original
2. `realistic_teeth.js:390` **replaces** previous

### setLanguage — 2 definitions
1. `app.js:687` original
2. `appointments_upgrade.js:279` wraps previous

### isDoctor — 2 definitions
1. `app.js:1075` original
2. `app.js:1080` **replaces** previous

### toggleSidebar — 2 definitions
1. `app.js:1183` original
2. `fix_patch.js:279` **replaces** previous

### loadPatientHistory — 2 definitions
1. `app.js:2800` original
2. `session_payments.js:841` **replaces** previous

### loadAllPatients — 2 definitions
1. `app.js:2970` original
2. `startup_preload.js:501` wraps previous

### logout — 2 definitions
1. `app.js:5856` original
2. `audit_log.js:635` wraps previous

### filterPatients — 2 definitions
1. `app.js:3046` original
2. `startup_preload.js:509` **replaces** previous

### refreshAllDoctorDropdowns — 2 definitions
1. `doctors_module.js:96` original
2. `doctors_module.js:284` wraps previous

### buildToothPicker — 2 definitions
1. `fix_patch.js:208` original
2. `tooth_picker_patch.js:319` **replaces** previous

### selectToothInPicker — 2 definitions
1. `fix_patch.js:214` original
2. `tooth_picker_patch.js:328` **replaces** previous

### renderDashboardFromCache — 2 definitions
1. `startup_preload.js:319` original
2. `easy_wins.js:251` wraps previous

### switchLang — 2 definitions
1. `user_management.js:705` original
2. `user_header_patch.js:73` wraps previous
