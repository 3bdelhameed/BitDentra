// ══════════════════════════════════════════════════════════════════
//  i18n_ar_patch.js — Arabic translation for texts that had no
//  translation key (static labels + some dynamically rendered text).
//
//  Display-only and reversible:
//   • Changes visible text nodes and placeholders only — never input
//     values, <option> elements, or anything that is saved/read back.
//   • Matches whole texts exactly (after trimming spaces), so patient
//     names, notes and other data are never altered.
//   • Restores the original English when the language is switched back.
//  Load LAST in index.html.
// ══════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    // Exact-text dictionary (English → Arabic). Keys are whitespace-normalized.
    const AR = {
        // Header / dashboard
        'Dashboard': 'الرئيسية', 'Audit Log': 'سجل العمليات', 'All rights reserved': 'جميع الحقوق محفوظة',
        'Pending sync': 'بانتظار المزامنة', 'Offline': 'غير متصل', 'Syncing…': 'جاري المزامنة…', 'Cloud Sync': 'متزامن', 'Recent Patients': 'أحدث المرضى', 'All': 'الكل',
        // Patients
        'Patients': 'المرضى', 'Patient Directory': 'سجل المرضى', 'New Patient': 'مريض جديد',
        'Patient Name': 'اسم المريض', 'Phone': 'الهاتف', 'Age': 'العمر', 'Registered': 'تاريخ التسجيل',
        'Balance': 'الرصيد', 'Actions': 'إجراءات',
        // Appointments / calendar
        'Appointments': 'المواعيد', 'All Appointments': 'كل المواعيد', 'Clear': 'مسح',
        'New Appointment': 'موعد جديد', 'Date': 'التاريخ', 'Time': 'الوقت', 'Patient': 'المريض',
        'Doctor': 'الطبيب', 'Status': 'الحالة', 'Calendar': 'التقويم', 'Today': 'اليوم',
        'Sun': 'الأحد', 'Mon': 'الإثنين', 'Tue': 'الثلاثاء', 'Wed': 'الأربعاء', 'Thu': 'الخميس',
        'Fri': 'الجمعة', 'Sat': 'السبت',
        // Prescriptions
        'Prescriptions': 'الوصفات', 'New Prescription': 'وصفة جديدة', 'Medications': 'الأدوية',
        'Write Prescription': 'كتابة وصفة', 'Diagnosis': 'التشخيص', 'Medications & Dosages *': 'الأدوية والجرعات *',
        'Instructions': 'التعليمات', 'Save': 'حفظ', 'Save & Print': 'حفظ وطباعة',
        // Expenses / payables
        'Expenses': 'المصروفات', 'New Expense': 'مصروف جديد', 'This Month': 'هذا الشهر', 'All Time': 'الإجمالي',
        'Total Entries': 'عدد السجلات', 'Item': 'البند', 'Category': 'الفئة', 'Amount': 'المبلغ',
        'Salaries': 'رواتب', 'Utilities': 'مرافق', 'Supplies': 'مستلزمات', 'Rent': 'إيجار',
        'Equipment': 'أجهزة', 'Maintenance': 'صيانة', 'Marketing': 'تسويق', 'Other': 'أخرى',
        'Payables': 'الديون', 'Item *': 'البند *', 'Amount *': 'المبلغ *', 'Save Expense': 'حفظ المصروف',
        // Inventory
        'LOW STOCK': 'مخزون منخفض', 'Consumables': 'مستهلكات', 'Materials': 'خامات', 'Medicines': 'أدوية',
        'Instruments': 'أدوات', 'Unit': 'الوحدة', 'Quantity *': 'الكمية *', 'Min Alert ⚠️': 'حد التنبيه ⚠️',
        'Unit Cost': 'تكلفة الوحدة', 'Supplier': 'المورد', 'Expiry Date': 'تاريخ الانتهاء', 'Notes': 'ملاحظات',
        'Cancel': 'إلغاء', 'Save Item': 'حفظ الصنف',
        // Lab
        'Pending': 'قيد الانتظار', 'In Progress': 'قيد التنفيذ', 'Ready 🔔': 'جاهز 🔔', 'Total Cost': 'إجمالي التكلفة',
        'Total Paid': 'إجمالي المدفوع', 'Still Owed': 'المتبقي للمعمل', '⏳ Pending': '⏳ قيد الانتظار',
        '🔧 In Progress': '🔧 قيد التنفيذ', '✅ Ready': '✅ جاهز', '📦 Delivered': '📦 تم التسليم',
        'No lab orders yet': 'لا توجد طلبات معمل بعد', 'New Lab Order': 'طلب معمل جديد', 'Lab Name *': 'اسم المعمل *',
        'Work Type *': 'نوع الشغل *', 'Priority': 'الأولوية', 'Teeth': 'الأسنان', 'Material': 'الخامة',
        'Shade': 'اللون', 'Due Date': 'تاريخ التسليم', 'Lab Cost': 'تكلفة المعمل', 'Paid to Lab': 'المدفوع للمعمل',
        'Send to Lab': 'إرسال للمعمل',
        // Patient modal
        'Hyperthyroidism': 'فرط نشاط الغدة الدرقية', 'Hypothyroidism': 'قصور الغدة الدرقية',
        'Chemotherapy': 'علاج كيماوي', 'Save Patient': 'حفظ المريض',
        // Appointment modal
        'Patient *': 'المريض *', 'Date *': 'التاريخ *', 'Time *': 'الوقت *', 'Duration': 'المدة',
        'Chief Complaint': 'الشكوى الرئيسية', 'Confirm Booking': 'تأكيد الحجز',
        // Treatment modal
        'Record Treatment & Payment': 'تسجيل علاج ودفع', 'Save & Record': 'حفظ وتسجيل',
        // Profile
        'Patient Profile': 'ملف المريض', 'Treatments': 'العلاجات', 'Medical History:': 'التاريخ المرضي:',
        'Dental Chart': 'خريطة الأسنان', 'Healthy': 'سليم', 'Treated': 'معالج', 'Crown': 'تاج',
        'Missing': 'مفقود', 'Root Canal': 'علاج عصب', 'Implant': 'زراعة', 'Bridge': 'جسر', 'Year:': 'السنة:',
        'Payment': 'دفعة', 'Delete': 'حذف', 'Treatment Plan': 'خطة العلاج',
        'Open items, balances, installments, and next visit.': 'البنود المفتوحة والأرصدة والأقساط والزيارة القادمة.',
        'Patient Invoice': 'فاتورة المريض', 'Plan Items': 'بنود الخطة', 'Completed': 'مكتمل',
        'Installments': 'الأقساط', 'Remaining': 'المتبقي', 'Dental Timeline': 'السجل الزمني للأسنان',
        'Chronological tooth events and the current chart snapshot.': 'أحداث الأسنان بالترتيب الزمني والحالة الحالية للخريطة.',
        'No chart snapshot for this filter': 'لا توجد بيانات لهذا الفلتر', 'All teeth': 'كل الأسنان',
        'Caries': 'تسوس', 'No matching patients': 'لا يوجد مريض مطابق'
    };

    // Medical conditions (shown alone or as a comma-separated list).
    const AR_MED = {
        'Diabetes': 'سكري', 'Hypertension': 'ضغط الدم المرتفع', 'Heart Disease': 'أمراض القلب', 'Asthma': 'ربو',
        'Bleeding Disorder': 'اضطراب نزف', 'Kidney Disease': 'أمراض الكلى', 'Liver Disease': 'أمراض الكبد',
        'Pregnancy': 'حمل', 'Penicillin Allergy': 'حساسية البنسلين', 'Aspirin Allergy': 'حساسية الأسبرين',
        'Blood Thinner (Warfarin)': 'مميع دم (وارفارين)', 'Osteoporosis': 'هشاشة العظام',
        'Hyperthyroidism': 'فرط نشاط الغدة الدرقية', 'Hypothyroidism': 'قصور الغدة الدرقية', 'Chemotherapy': 'علاج كيماوي'
    };

    // Exact placeholder dictionary.
    const AR_PH = {
        'Search patient...': 'بحث عن مريض...', 'Search patients...': 'بحث عن مريض...',
        'Patient name': 'اسم المريض', 'Age': 'العمر', 'Other / additional notes...': 'أخرى / ملاحظات إضافية...',
        'Reason for visit...': 'سبب الزيارة...', 'Additional notes...': 'ملاحظات إضافية...',
        'Expense description': 'وصف المصروف', 'Supplier name': 'اسم المورد', 'Optional notes': 'ملاحظات اختيارية',
        'e.g. Cairo Dental Lab': 'مثال: معمل القاهرة للأسنان', 'Special instructions...': 'تعليمات خاصة...',
        'e.g. Acute pulpitis...': 'مثال: التهاب لب حاد...', 'e.g. Avoid hot drinks...': 'مثال: تجنب المشروبات الساخنة...',
        'Add clinical notes, allergies, medical history...': 'أضف ملاحظات سريرية، حساسية، تاريخ مرضي...'
    };

    // Pattern rules for a few dynamically built lines (numbers kept as-is).
    const RULES = [
        [/^\+(\d+) more$/, (m, n) => `+${n} أخرى`],
        [/\bTotal ([\d.,]+) EGP\b/g, (m, n) => `الإجمالي ${n} ج.م`],
        [/\bPaid ([\d.,]+) EGP\b/g, (m, n) => `المدفوع ${n} ج.م`],
        [/\bRemaining ([\d.,]+) EGP\b/g, (m, n) => `المتبقي ${n} ج.م`],
        [/\b(\d+) installments?\b/g, (m, n) => `${n} أقساط`],
        [/ • Tooth (\d+)$/, (m, n) => ` • سن ${n}`],
        [/ · (Male|Female) · Age: (\d+)$/, (m, g, a) => ` · ${g === 'Male' ? 'ذكر' : 'أنثى'} · العمر: ${a}`]
    ];

    const norm = s => s.replace(/\s+/g, ' ').trim();
    const SKIP = 'script,style,textarea,select,option,code,pre,[contenteditable="true"],#demoBanner,[data-no-i18n]';
    const origText = new WeakMap();   // text node → original English
    const origPh = new WeakMap();     // input → original placeholder
    const origOpt = new WeakMap();    // option → original label
    const touched = new Set();
    let applying = false;

    function isAr() {
        try { return (typeof currentLang !== 'undefined' ? currentLang : localStorage.getItem('clinicLang')) === 'ar'; }
        catch (_) { return false; }
    }

    function translateString(raw) {
        const key = norm(raw);
        if (!key || !/[A-Za-z]/.test(key)) return null;
        if (Object.prototype.hasOwnProperty.call(AR, key)) return raw.replace(raw.trim(), AR[key]);
        const parts = key.split(/\s*,\s*/);
        if (parts.every(x => Object.prototype.hasOwnProperty.call(AR_MED, x))) {
            return raw.replace(raw.trim(), parts.map(x => AR_MED[x]).join('، '));
        }
        let out = key, hit = false;
        for (const [re, fn] of RULES) {
            const next = out.replace(re, fn);
            if (next !== out) { out = next; hit = true; }
        }
        return hit ? raw.replace(raw.trim(), out) : null;
    }

    function translateTree(root) {
        if (!root || !isAr()) return;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = walker.nextNode())) {
            const el = n.parentElement;
            if (!el || el.closest(SKIP)) continue;
            const v = n.nodeValue;
            const tr = translateString(v);
            if (tr != null && tr !== v) {
                origText.set(n, { orig: v, tr: tr });   // v is the app's latest English text
                n.nodeValue = tr;
                touched.add(n);
            }
        }
        // <option> labels: only when the option has an explicit value attribute,
        // so the saved value never changes (only the visible label is translated).
        const opts = root.querySelectorAll ? root.querySelectorAll('option[value]') : [];
        opts.forEach(op => {
            const k = norm(op.textContent || '');
            if (Object.prototype.hasOwnProperty.call(AR, k) && op.value === k) {
                origOpt.set(op, { orig: op.textContent, tr: AR[k] });
                op.textContent = AR[k];
                touched.add(op);
            }
        });
        const inputs = root.querySelectorAll ? root.querySelectorAll('input[placeholder],textarea[placeholder]') : [];
        inputs.forEach(inp => {
            const k = norm(inp.placeholder || '');
            if (Object.prototype.hasOwnProperty.call(AR_PH, k)) {
                origPh.set(inp, { orig: inp.placeholder, tr: AR_PH[k] });
                inp.placeholder = AR_PH[k];
                touched.add(inp);
            }
        });
    }

    function restoreEnglish() {
        touched.forEach(x => {
            // Restore only if the app has not changed the text since we translated it.
            if (x.nodeType === 3 && origText.has(x)) {
                const r = origText.get(x);
                if (x.nodeValue === r.tr) x.nodeValue = r.orig;
            } else if (origOpt.has(x)) {
                const r = origOpt.get(x);
                if (x.textContent === r.tr) x.textContent = r.orig;
            } else if (origPh.has(x)) {
                const r = origPh.get(x);
                if (x.placeholder === r.tr) x.placeholder = r.orig;
            }
        });
        touched.clear();
    }

    let scheduled = false;
    function schedule() {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(() => {
            scheduled = false;
            applying = true;
            try { isAr() ? translateTree(document.body) : restoreEnglish(); }
            catch (e) { console.warn('[i18n_ar_patch]', e); }
            finally { applying = false; }
        });
    }

    function start() {
        try {
            new MutationObserver(() => { if (!applying) schedule(); })
                .observe(document.body, { childList: true, subtree: true, characterData: true });
        } catch (e) { console.warn('[i18n_ar_patch] observer', e); }

        // Re-run after the app's own language switch.
        ['setLanguage', 'toggleLanguage', 'toggleLang'].forEach(name => {
            const orig = window[name];
            if (typeof orig === 'function' && !orig.__i18nWrapped) {
                const wrapped = function () { const r = orig.apply(this, arguments); schedule(); return r; };
                wrapped.__i18nWrapped = true;
                window[name] = wrapped;
            }
        });
        schedule();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
})();
