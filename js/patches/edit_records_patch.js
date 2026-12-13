// ══════════════════════════════════════════════════════════════════
//  edit_records_patch.js — Edit appointments & expenses after saving.
//
//  • Adds a ✏️ edit button next to the delete button in the
//    Appointments and Expenses tables.
//  • Re-uses the existing "Book Appointment" / "Add Expense" forms:
//    in edit mode they are pre-filled and saving UPDATES the record
//    (via window.dbUpdate — same offline queue / sync / audit log).
//  • In normal (add) mode nothing changes: the original handlers run.
//  • The expense form now has a date field (defaults to today).
//  Load after all other patches (before i18n_ar_patch.js).
// ══════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    const AR = () => (typeof currentLang !== 'undefined' ? currentLang : localStorage.getItem('clinicLang')) === 'ar';
    const $ = id => document.getElementById(id);
    const todayStr = () => (typeof today === 'function' ? today() : new Date().toISOString().slice(0, 10));
    const toast = (m, type) => { if (typeof showToast === 'function') showToast(m, type); };
    const tr = (key, fallback) => {
        try { const v = typeof t === 'function' ? t(key) : null; return v && v !== key ? v : fallback; }
        catch (_) { return fallback; }
    };

    async function findRecord(table, id) {
        const rows = await (window.dbGetAll || dbGetAll)(table);
        return (rows || []).find(r => String(r.id) === String(id)) || null;
    }
    const pick = (r, snake, camel) => (r[snake] != null ? r[snake] : r[camel]);

    // ── Form state helpers ─────────────────────────────────────────
    const FORMS = {
        expense: {
            modal: 'addExpenseModal', form: 'newExpenseForm', titleKey: 'modal.addExpense', titleEn: 'Add Expense',
            editTitle: () => (AR() ? 'تعديل مصروف' : 'Edit Expense'),
            editBtn: () => (AR() ? 'حفظ التعديلات' : 'Save Changes')
        },
        appointment: {
            modal: 'addAppointmentModal', form: 'newAppointmentForm', titleKey: 'modal.bookAppt', titleEn: 'Book Appointment',
            editTitle: () => (AR() ? 'تعديل موعد' : 'Edit Appointment'),
            editBtn: () => (AR() ? 'حفظ التعديلات' : 'Save Changes')
        }
    };
    const originalBtnHtml = {};

    function parts(cfg) {
        const modal = $(cfg.modal);
        const form = $(cfg.form);
        return {
            modal, form,
            title: modal ? modal.querySelector('h3') : null,
            btn: form ? form.querySelector('button[type="submit"]') : null
        };
    }

    function enterEditMode(kind, id) {
        const cfg = FORMS[kind]; const p = parts(cfg);
        if (!p.form) return;
        p.form.dataset.editId = String(id);
        if (p.btn) {
            if (!(kind in originalBtnHtml)) originalBtnHtml[kind] = p.btn.innerHTML;
            p.btn.innerHTML = `<i class="fa-solid fa-pen"></i> ${cfg.editBtn()}`;
        }
        if (p.title) p.title.textContent = cfg.editTitle();
    }

    function exitEditMode(kind, resetForm) {
        const cfg = FORMS[kind]; const p = parts(cfg);
        if (!p.form || !p.form.dataset.editId) return;
        delete p.form.dataset.editId;
        if (resetForm) {
            p.form.reset();
            // restore the defaults the app normally keeps in these forms
            if (kind === 'appointment' && $('appointmentDate')) $('appointmentDate').value = todayStr();
            if (kind === 'appointment' && $('appointmentPatientId')) $('appointmentPatientId').value = '';
            if (kind === 'expense' && $('expenseDate')) $('expenseDate').value = todayStr();
        }
        if (p.btn && originalBtnHtml[kind] != null) p.btn.innerHTML = originalBtnHtml[kind];
        if (p.title) p.title.textContent = tr(cfg.titleKey, cfg.titleEn);
        const warn = $('apptConflictWarning');
        if (kind === 'appointment' && warn) warn.style.display = 'none';
    }

    // Opening a form normally (the "+ New" buttons) always starts in add mode.
    let openingForEdit = false;
    function wrapModalFns() {
        const origOpen = window.openModal;
        if (typeof origOpen === 'function' && !origOpen.__editWrapped) {
            const wrapped = function (modalId) {
                if (!openingForEdit) {
                    if (modalId === 'addExpenseModal') exitEditMode('expense', true);
                    if (modalId === 'addAppointmentModal') exitEditMode('appointment', true);
                }
                const r = origOpen.apply(this, arguments);
                if (modalId === 'addExpenseModal' && !openingForEdit) {
                    const d = $('expenseDate'); if (d && !d.value) d.value = todayStr();
                }
                return r;
            };
            wrapped.__editWrapped = true;
            window.openModal = wrapped;
        }
        const origClose = window.closeModal;
        if (typeof origClose === 'function' && !origClose.__editWrapped) {
            const wrappedClose = function (modalId) {
                const r = origClose.apply(this, arguments);
                if (modalId === 'addExpenseModal') exitEditMode('expense', true);
                if (modalId === 'addAppointmentModal') exitEditMode('appointment', true);
                return r;
            };
            wrappedClose.__editWrapped = true;
            window.closeModal = wrappedClose;
        }
    }

    function openForEdit(modalId) {
        openingForEdit = true;
        try { window.openModal(modalId); } finally { openingForEdit = false; }
    }

    // ── EXPENSES ───────────────────────────────────────────────────
    window.editExpense = async function (id) {
        const r = await findRecord('expenses', id);
        if (!r) { toast(AR() ? 'لم يتم العثور على المصروف' : 'Expense not found', 'error'); return; }
        openForEdit('addExpenseModal');
        $('expenseItem').value = r.item || '';
        const cat = $('expenseCategory');
        if (cat) {
            const v = r.category || 'Other';
            if (![...cat.options].some(o => o.value === v)) cat.add(new Option(v, v));
            cat.value = v;
        }
        $('expenseAmount').value = r.amount != null ? r.amount : '';
        const d = $('expenseDate'); if (d) d.value = r.date || todayStr();
        enterEditMode('expense', id);
    };

    async function saveExpenseEdit(form) {
        const id = form.dataset.editId;
        const item = $('expenseItem').value.trim();
        const amount = parseFloat($('expenseAmount').value);
        const date = ($('expenseDate') && $('expenseDate').value) || todayStr();
        if (!item || isNaN(amount)) { toast(AR() ? 'يرجى ملء البند والمبلغ' : 'Please fill item and amount', 'error'); return; }
        const rowId = isNaN(Number(id)) ? id : Number(id);
        await window.dbUpdate('expenses', rowId, {
            item, category: $('expenseCategory').value, amount: amount || 0, date
        });
        window.closeModal('addExpenseModal');
        if (typeof window.expSetMonth === 'function') window.expSetMonth(String(date).slice(0, 7));   // open its month
        else if (typeof loadExpenses === 'function') await loadExpenses();
        if (typeof updateDashboard === 'function') updateDashboard();
        toast(AR() ? 'تم تعديل المصروف ✓' : 'Expense updated ✓');
    }

    // ── APPOINTMENTS ───────────────────────────────────────────────
    window.editAppointment = async function (id) {
        const r = await findRecord('appointments', id);
        if (!r) { toast(AR() ? 'لم يتم العثور على الموعد' : 'Appointment not found', 'error'); return; }
        openForEdit('addAppointmentModal');
        // let the modal finish loading its doctor list / defaults first
        await new Promise(res => setTimeout(res, 250));
        const pid = pick(r, 'patient_id', 'patientId');
        const pname = pick(r, 'patient_name', 'patientName') || '';
        if ($('appointmentPatientSearch')) $('appointmentPatientSearch').value = pname;
        if ($('appointmentPatientId')) $('appointmentPatientId').value = pid != null ? pid : '';
        if ($('appointmentDate')) $('appointmentDate').value = r.date || '';
        if ($('appointmentTime')) $('appointmentTime').value = (r.time || '').slice(0, 5);
        const doc = $('appointmentDoctor');
        if (doc && r.doctor) {
            let opt = [...doc.options].find(o => o.value === r.doctor) || [...doc.options].find(o => o.text.trim() === r.doctor);
            if (!opt) { opt = new Option(r.doctor, r.doctor); doc.add(opt); }
            doc.value = opt.value;
        }
        const dur = $('appointmentDuration');
        const dm = String(pick(r, 'duration_mins', 'durationMins') || 30);
        if (dur) {
            if (![...dur.options].some(o => o.value === dm)) dur.add(new Option(`⏱ ${dm} min`, dm));
            dur.value = dm;
        }
        if ($('appointmentComplaint')) $('appointmentComplaint').value = r.complaint || '';
        enterEditMode('appointment', id);
    };

    async function saveAppointmentEdit(form) {
        const id = form.dataset.editId;
        const pidRaw = $('appointmentPatientId') ? $('appointmentPatientId').value : '';
        const date = $('appointmentDate').value;
        const time = $('appointmentTime').value;
        const doctor = $('appointmentDoctor') ? $('appointmentDoctor').value : '';
        const duration = $('appointmentDuration') ? parseInt($('appointmentDuration').value, 10) || 30 : 30;
        if (!pidRaw) { toast(AR() ? 'يرجى اختيار المريض من القائمة' : 'Please pick the patient from the list', 'error'); return; }
        if (!date || !time || !doctor) { toast(AR() ? 'يرجى ملء جميع الحقول المطلوبة' : 'Please fill all required fields', 'error'); return; }

        if (typeof checkAppointmentConflict === 'function') {
            const res = await checkAppointmentConflict(date, time, doctor, duration, id);
            if (res && res.conflict) {
                const warn = $('apptConflictWarning');
                if (warn) {
                    warn.style.display = 'flex';
                    warn.style.background = '#fff1f2'; warn.style.borderColor = '#fda4af'; warn.style.color = '#be123c';
                    warn.textContent = `⚠️ ${res.message || ''} — ${AR() ? 'يرجى اختيار وقت آخر' : 'please choose another time'}`;
                }
                return;
            }
        }

        const patientId = isNaN(parseInt(pidRaw, 10)) ? pidRaw : parseInt(pidRaw, 10);
        let patientName = ($('appointmentPatientSearch') ? $('appointmentPatientSearch').value : '').trim();
        const cached = window.cachedPatients || window.allPatientsData || [];
        const found = cached.find(p => String(p.id) === String(patientId));
        if (found && found.name) patientName = found.name;

        const rowId = isNaN(Number(id)) ? id : Number(id);
        await window.dbUpdate('appointments', rowId, {
            patient_id: patientId, patient_name: patientName, date, time, doctor,
            complaint: ($('appointmentComplaint') ? $('appointmentComplaint').value.trim() : ''),
            duration_mins: duration
        });
        window.closeModal('addAppointmentModal');
        if (typeof loadAppointments === 'function') await loadAppointments();
        if (typeof updateDashboard === 'function') updateDashboard();
        if (typeof renderCalendar === 'function') { try { renderCalendar(); } catch (_) {} }
        toast(AR() ? 'تم تعديل الموعد ✓' : 'Appointment updated ✓');
    }

    // Capture on document runs BEFORE the forms' own submit listeners,
    // so in edit mode the "create new" handlers never run.
    document.addEventListener('submit', function (e) {
        const form = e.target;
        if (!form || !form.dataset || !form.dataset.editId) return;
        if (form.id !== 'newExpenseForm' && form.id !== 'newAppointmentForm') return;
        e.preventDefault();
        e.stopImmediatePropagation();
        const run = form.id === 'newExpenseForm' ? saveExpenseEdit : saveAppointmentEdit;
        const btn = form.querySelector('button[type="submit"]');
        if (btn) btn.disabled = true;
        Promise.resolve(run(form))
            .catch(err => { console.error('[edit_records_patch]', err); toast(AR() ? 'تعذّر حفظ التعديل' : 'Could not save changes', 'error'); })
            .finally(() => { if (btn) btn.disabled = false; });
    }, true);

    // ── Edit buttons in the tables ─────────────────────────────────
    const EDIT_BTN_STYLE = 'background:#eff6ff;color:#2563eb;border:1px solid #bfdbfe;';
    function addEditButtons(tbodyId, deleteFn, editFn) {
        const tbody = $(tbodyId);
        if (!tbody) return;
        tbody.querySelectorAll(`button[onclick^="${deleteFn}("]`).forEach(del => {
            if (del.previousElementSibling && del.previousElementSibling.dataset.editBtn) return;
            const m = (del.getAttribute('onclick') || '').match(new RegExp(`${deleteFn}\\(\\s*['"]?([^'")]+)['"]?\\s*\\)`));
            if (!m) return;
            const b = document.createElement('button');
            b.type = 'button';
            b.dataset.editBtn = '1';
            b.className = 'btn text-xs px-2 py-1';
            b.style.cssText = EDIT_BTN_STYLE + 'margin-inline-end:4px;';
            b.title = AR() ? 'تعديل' : 'Edit';
            b.innerHTML = '<i class="fa-solid fa-pen"></i>';
            b.addEventListener('click', ev => { ev.stopPropagation(); window[editFn](m[1]); });
            del.parentNode.insertBefore(b, del);
        });
    }

    function scan() {
        addEditButtons('expensesTableBody', 'deleteExpense', 'editExpense');
        addEditButtons('appointmentsTableBody', 'deleteAppointment', 'editAppointment');
    }

    function start() {
        wrapModalFns();
        ['expensesTableBody', 'appointmentsTableBody'].forEach(id => {
            const el = $(id);
            if (el) new MutationObserver(scan).observe(el, { childList: true, subtree: true });
        });
        scan();
    }

    // Run after the other patches have finished wrapping openModal etc.
    if (document.readyState === 'complete') setTimeout(start, 0);
    else window.addEventListener('load', () => setTimeout(start, 0));
})();
