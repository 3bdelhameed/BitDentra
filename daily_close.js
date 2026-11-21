// ══════════════════════════════════════════════════════════════════
//  daily_close.js — تقفيل الخزنة اليومي (Daily cash close)
//
//  Uses the same data source as the dashboard (getCleanReportCollections)
//  so the numbers always match "Today's revenue / expenses":
//   • IN  : collection entries of the day (first payments + installments)
//   • OUT : general expenses + lab payments + supplier payables paid
//   • Doctor commission on what was collected that day (pct × amount)
//   • Appointments summary by status
//  Read-only report: it never changes any data. Print + copy as text.
// ══════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    const AR = () => (typeof currentLang !== 'undefined' ? currentLang : localStorage.getItem('clinicLang')) === 'ar';
    const L = (ar, en) => (AR() ? ar : en);
    const esc = v => (window.escapeHtml ? window.escapeHtml(v) : String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const money = v => (typeof toMoneyNumber === 'function' ? toMoneyNumber(v) : (parseFloat(v) || 0));
    const dOnly = v => (typeof normalizeDateOnly === 'function' ? normalizeDateOnly(v) : String(v || '').slice(0, 10));
    const curr = () => (typeof getCurrency === 'function' ? getCurrency() : 'EGP');
    const fmt = n => Math.round(n * 100) / 100 === Math.round(n) ? Math.round(n).toLocaleString('en-US') : (Math.round(n * 100) / 100).toLocaleString('en-US');
    const todayStr = () => (typeof today === 'function' ? today() : new Date().toISOString().slice(0, 10));

    let lastReport = null;

    async function compute(date) {
        const data = await getCleanReportCollections();
        const trById = new Map((data.treatments || []).map(t => [String(t.id), t]));

        // ── IN ──
        const ins = (data.collectionEntries || [])
            .filter(e => e.date === date && money(e.amount) > 0)
            .map(e => {
                const tr = trById.get(String(e.treatmentId)) || {};
                const doctor = tr.doctor_name || tr.doctorName || '';
                const pct = money(tr.doctor_commission_pct ?? tr.doctorCommissionPct ?? 0);
                return {
                    patient: e.patientName || '—', procedure: e.procedure || '', tooth: e.toothNumber || '',
                    kind: e.source === 'session_payment' ? 'installment' : 'first',
                    amount: money(e.amount), doctor, pct, commission: money(e.amount) * pct / 100
                };
            });

        // ── OUT (same rules as the dashboard) ──
        const outs = [];
        (data.expenses || []).forEach(e => {
            if (dOnly(e.date) === date && money(e.amount)) outs.push({ kind: 'expense', label: e.item || '—', cat: e.category || '', amount: money(e.amount) });
        });
        (data.labOrders || []).forEach(o => {
            const paid = money(o.paid_to_lab ?? o.paidToLab ?? 0);
            if (paid && dOnly(o.created_at || o.order_date || o.date) === date)
                outs.push({ kind: 'lab', label: (o.lab_name || o.labName || L('معمل', 'Lab')) + (o.patient_name || o.patientName ? ' — ' + (o.patient_name || o.patientName) : ''), cat: o.work_type || o.workType || '', amount: paid });
        });
        (data.payables || []).forEach(p => {
            const paid = money(p.paid_amount ?? p.paidAmount ?? 0);
            if (paid && dOnly(p.date || p.payment_date || p.created_at) === date)
                outs.push({ kind: 'payable', label: p.creditor_name || p.creditorName || '—', cat: p.category || '', amount: paid });
        });

        // ── Doctors ──
        const docs = new Map();
        ins.forEach(i => {
            const k = i.doctor || L('بدون طبيب', 'No doctor');
            const d = docs.get(k) || { name: k, collected: 0, commission: 0, count: 0 };
            d.collected += i.amount; d.commission += i.commission; d.count += 1;
            docs.set(k, d);
        });

        // ── Appointments ──
        const appts = (data.appointments || []).filter(a => dOnly(a.date) === date);
        const st = {};
        appts.forEach(a => { const s = a.status || 'Waiting'; st[s] = (st[s] || 0) + 1; });

        const totalIn = ins.reduce((s, i) => s + i.amount, 0);
        const totalOut = outs.reduce((s, o) => s + o.amount, 0);
        const totalComm = ins.reduce((s, i) => s + i.commission, 0);
        return {
            date, ins, outs, doctors: [...docs.values()].sort((a, b) => b.collected - a.collected),
            appts: { total: appts.length, byStatus: st },
            totalIn, totalOut, net: totalIn - totalOut, totalComm, afterComm: totalIn - totalOut - totalComm
        };
    }

    const STATUS_AR = { Waiting: 'انتظار', 'In Progress': 'مع الطبيب', Done: 'تم', Completed: 'تم', Cancelled: 'ملغي', 'No Show': 'لم يحضر', Confirmed: 'مؤكد' };
    const stLabel = s => (AR() ? (STATUS_AR[s] || s) : s);
    const CAT_AR = { Supplies: 'مستلزمات', Rent: 'إيجار', Salaries: 'رواتب', Utilities: 'مرافق', Equipment: 'أجهزة', Maintenance: 'صيانة', Other: 'أخرى', Supplier: 'مورد' };
    const catLabel = c => (AR() ? (CAT_AR[c] || c) : c);

    function render(r) {
        const c = curr();
        const card = (label, val, color) => `<div style="flex:1;min-width:120px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:10px 12px">
            <div style="font-size:11px;color:#64748b">${label}</div><div style="font-size:17px;font-weight:800;color:${color}">${fmt(val)} <small style="font-size:10px;font-weight:600">${c}</small></div></div>`;
        const th = t => `<th style="padding:6px 8px;text-align:start;font-size:11px;color:#64748b;font-weight:700;border-bottom:1px solid #e2e8f0">${t}</th>`;
        const td = (t, extra) => `<td style="padding:6px 8px;font-size:12px;border-bottom:1px solid #f1f5f9;${extra || ''}">${t}</td>`;
        const empty = t => `<div style="padding:10px;font-size:12px;color:#94a3b8;text-align:center">${t}</div>`;

        const insRows = r.ins.map(i => `<tr>${td(esc(i.patient))}${td(esc(i.procedure) + (i.tooth ? ` <span style="color:#2563eb">#${esc(i.tooth)}</span>` : ''))}${td(i.kind === 'installment' ? L('قسط', 'Installment') : L('دفعة أولى', 'First payment'), 'color:#64748b')}${td(esc(i.doctor || '—'), 'color:#64748b')}${td(fmt(i.amount), 'font-weight:700;color:#059669')}</tr>`).join('');
        const KIND = { expense: L('مصروف', 'Expense'), lab: L('معمل', 'Lab'), payable: L('سداد دين', 'Debt payment') };
        const outRows = r.outs.map(o => `<tr>${td(esc(o.label))}${td(KIND[o.kind], 'color:#64748b')}${td(esc(catLabel(o.cat)), 'color:#64748b')}${td(fmt(o.amount), 'font-weight:700;color:#dc2626')}</tr>`).join('');
        const docRows = r.doctors.map(d => `<tr>${td(esc(d.name))}${td(d.count)}${td(fmt(d.collected), 'font-weight:700')}${td(fmt(d.commission), 'font-weight:700;color:#7c3aed')}</tr>`).join('');
        const stChips = Object.entries(r.appts.byStatus).map(([s, n]) => `<span style="display:inline-block;background:#eff6ff;color:#1d4ed8;border-radius:999px;padding:2px 10px;font-size:11px;font-weight:700;margin:2px">${esc(stLabel(s))}: ${n}</span>`).join('');

        return `
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
            ${card(L('إجمالي الداخل', 'Total in'), r.totalIn, '#059669')}
            ${card(L('إجمالي الخارج', 'Total out'), r.totalOut, '#dc2626')}
            ${card(L('صافي الخزنة', 'Net cash'), r.net, r.net >= 0 ? '#1d4ed8' : '#dc2626')}
            ${card(L('عمولات الأطباء', 'Doctor commissions'), r.totalComm, '#7c3aed')}
        </div>
        <div style="font-size:12px;color:#475569;margin-bottom:12px">${L('الصافي بعد العمولات', 'Net after commissions')}: <b style="color:${r.afterComm >= 0 ? '#1d4ed8' : '#dc2626'}">${fmt(r.afterComm)} ${c}</b></div>

        <h4 style="font-size:13px;font-weight:800;margin:10px 0 4px;color:#059669">⬇️ ${L('الداخل', 'Money in')} (${r.ins.length})</h4>
        ${r.ins.length ? `<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse"><thead><tr>${th(L('المريض', 'Patient'))}${th(L('الإجراء', 'Procedure'))}${th(L('النوع', 'Type'))}${th(L('الطبيب', 'Doctor'))}${th(L('المبلغ', 'Amount'))}</tr></thead><tbody>${insRows}</tbody></table></div>` : empty(L('لا توجد مدفوعات في هذا اليوم', 'No payments on this day'))}

        <h4 style="font-size:13px;font-weight:800;margin:14px 0 4px;color:#dc2626">⬆️ ${L('الخارج', 'Money out')} (${r.outs.length})</h4>
        ${r.outs.length ? `<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse"><thead><tr>${th(L('البند', 'Item'))}${th(L('النوع', 'Type'))}${th(L('الفئة', 'Category'))}${th(L('المبلغ', 'Amount'))}</tr></thead><tbody>${outRows}</tbody></table></div>` : empty(L('لا توجد مصروفات في هذا اليوم', 'No expenses on this day'))}

        <h4 style="font-size:13px;font-weight:800;margin:14px 0 4px;color:#7c3aed">👨‍⚕️ ${L('الأطباء والعمولات', 'Doctors & commissions')}</h4>
        ${r.doctors.length ? `<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse"><thead><tr>${th(L('الطبيب', 'Doctor'))}${th(L('عدد', 'Count'))}${th(L('المحصّل', 'Collected'))}${th(L('العمولة', 'Commission'))}</tr></thead><tbody>${docRows}</tbody></table></div>` : empty('—')}
        <div style="font-size:10.5px;color:#94a3b8;margin-top:4px">${L('العمولة = نسبة الطبيب × المبلغ المحصّل في اليوم.', 'Commission = doctor % × amount collected that day.')}</div>

        <h4 style="font-size:13px;font-weight:800;margin:14px 0 4px;color:#1d4ed8">📅 ${L('مواعيد اليوم', 'Appointments')} (${r.appts.total})</h4>
        <div>${stChips || empty(L('لا توجد مواعيد', 'No appointments'))}</div>`;
    }

    function asText(r) {
        const c = curr();
        const lines = [
            `🧾 ${L('تقفيل الخزنة', 'Daily cash close')} — ${r.date}`,
            `⬇️ ${L('الداخل', 'In')}: ${fmt(r.totalIn)} ${c} (${r.ins.length})`,
            `⬆️ ${L('الخارج', 'Out')}: ${fmt(r.totalOut)} ${c} (${r.outs.length})`,
            `💰 ${L('صافي الخزنة', 'Net')}: ${fmt(r.net)} ${c}`,
            `👨‍⚕️ ${L('عمولات', 'Commissions')}: ${fmt(r.totalComm)} ${c}`,
            `✅ ${L('بعد العمولات', 'After commissions')}: ${fmt(r.afterComm)} ${c}`
        ];
        r.doctors.forEach(d => lines.push(`  • ${d.name}: ${fmt(d.collected)} ${c} → ${L('عمولة', 'comm.')} ${fmt(d.commission)}`));
        lines.push(`📅 ${L('مواعيد', 'Appointments')}: ${r.appts.total}` + (Object.keys(r.appts.byStatus).length ? ' (' + Object.entries(r.appts.byStatus).map(([s, n]) => `${stLabel(s)} ${n}`).join('، ') + ')' : ''));
        return lines.join('\n');
    }

    function ensureModal() {
        let m = document.getElementById('dailyCloseModal');
        if (m) return m;
        m = document.createElement('div');
        m.id = 'dailyCloseModal';
        m.className = 'modal-base';
        m.innerHTML = `
        <div class="modal-box" style="max-width:760px;width:96vw;max-height:90vh;overflow-y:auto">
            <div class="flex justify-between items-center mb-3 border-b pb-3 gap-2 flex-wrap">
                <h3 class="text-lg font-bold" id="dcTitle"></h3>
                <div class="flex items-center gap-2 flex-wrap">
                    <input type="date" id="dcDate" class="border border-gray-200 rounded-xl px-3 py-1.5 text-sm">
                    <button type="button" id="dcCopy" class="btn btn-outline text-xs"><i class="fa-solid fa-copy"></i> <span></span></button>
                    <button type="button" id="dcPrint" class="btn btn-blue text-xs"><i class="fa-solid fa-print"></i> <span></span></button>
                    <button type="button" onclick="closeModal('dailyCloseModal')" class="text-gray-300 hover:text-red-400 text-xl w-7 h-7 flex items-center justify-center"><i class="fa-solid fa-xmark"></i></button>
                </div>
            </div>
            <div id="dcBody" data-no-i18n></div>
        </div>`;
        document.body.appendChild(m);
        m.addEventListener('click', e => { if (e.target === m) window.closeModal('dailyCloseModal'); });
        m.querySelector('#dcDate').addEventListener('change', e => load(e.target.value || todayStr()));
        m.querySelector('#dcCopy').addEventListener('click', async () => {
            if (!lastReport) return;
            const txt = asText(lastReport);
            try { await navigator.clipboard.writeText(txt); if (window.showToast) showToast(L('تم النسخ ✓ — الصقه في واتساب', 'Copied ✓')); }
            catch (_) { window.prompt(L('انسخ النص:', 'Copy:'), txt); }
        });
        m.querySelector('#dcPrint').addEventListener('click', printReport);
        return m;
    }

    async function load(date) {
        const body = document.getElementById('dcBody');
        body.innerHTML = `<div style="padding:24px;text-align:center;color:#94a3b8"><i class="fa-solid fa-spinner fa-spin"></i></div>`;
        try {
            lastReport = await compute(date);
            body.innerHTML = render(lastReport);
        } catch (e) {
            console.error('[daily_close]', e);
            body.innerHTML = `<div style="padding:16px;color:#dc2626">${L('تعذّر حساب التقرير', 'Could not build the report')}</div>`;
        }
    }

    function printReport() {
        if (!lastReport) return;
        const s = typeof getSettings === 'function' ? (getSettings() || {}) : {};
        const w = window.open('', '_blank', 'width=820,height=950');
        if (!w) return;
        w.document.write(`<!DOCTYPE html><html dir="${AR() ? 'rtl' : 'ltr'}"><head><meta charset="UTF-8"><title>${L('تقفيل الخزنة', 'Daily close')} ${lastReport.date}</title>
            <style>body{font-family:'Cairo','Segoe UI',Arial,sans-serif;padding:28px;color:#1e293b}h2{margin:0 0 2px}small{color:#64748b}@media print{button{display:none}}</style></head>
            <body><h2>🧾 ${L('تقفيل الخزنة اليومي', 'Daily cash close')}</h2><small>${esc(s.clinicName || '')} — ${lastReport.date}</small><hr>
            ${render(lastReport)}
            <p style="margin-top:28px;font-size:12px;color:#64748b">${L('توقيع المسؤول', 'Signature')}: ____________________</p>
            <button onclick="window.print()" style="margin-top:12px;padding:8px 18px">🖨️ ${L('طباعة', 'Print')}</button>
            <script>setTimeout(function(){window.print()},400)<\/script></body></html>`);
        w.document.close();
    }

    window.openDailyClose = function (date) {
        const m = ensureModal();
        m.querySelector('#dcTitle').textContent = '🧾 ' + L('تقفيل الخزنة اليومي', 'Daily cash close');
        m.querySelector('#dcCopy span').textContent = L('نسخ', 'Copy');
        m.querySelector('#dcPrint span').textContent = L('طباعة', 'Print');
        const d = date || todayStr();
        m.querySelector('#dcDate').value = d;
        window.openModal('dailyCloseModal');
        load(d);
    };

    // ── Entry buttons: dashboard banner + reports header ──
    function canSeeFinance() {
        const nav = document.getElementById('nav-reports');
        if (!nav) return true;
        return getComputedStyle(nav).display !== 'none';
    }

    function addButtons() {
        const status = document.getElementById('dashBannerStatus');
        const chip = status && status.parentElement;
        if (chip && !document.getElementById('dcDashBtn')) {
            const b = document.createElement('button');
            b.id = 'dcDashBtn';
            b.type = 'button';
            b.className = 'text-[11px] font-bold bg-white/15 hover:bg-white/25 text-white px-2.5 py-0.5 rounded-md inline-flex items-center gap-1.5 mt-0.5 sm:mt-1 border border-white/20 transition';
            b.style.marginInlineStart = '6px';
            b.addEventListener('click', () => window.openDailyClose());
            chip.insertAdjacentElement('afterend', b);
        }
        const exportBtn = document.querySelector('button[onclick="exportExcel()"]');
        if (exportBtn && !document.getElementById('dcReportsBtn')) {
            const b = document.createElement('button');
            b.id = 'dcReportsBtn';
            b.type = 'button';
            b.className = 'btn btn-blue text-xs';
            b.addEventListener('click', () => window.openDailyClose());
            exportBtn.insertAdjacentElement('beforebegin', b);
        }
        refreshButtons();
    }

    function refreshButtons() {
        const label = '<i class="fa-solid fa-cash-register"></i> ' + L('تقفيل اليوم', 'Close day');
        const allowed = canSeeFinance();
        ['dcDashBtn', 'dcReportsBtn'].forEach(id => {
            const b = document.getElementById(id);
            if (!b) return;
            if (b.dataset.lang !== (AR() ? 'ar' : 'en')) { b.innerHTML = label; b.dataset.lang = AR() ? 'ar' : 'en'; }
            b.style.display = allowed ? '' : 'none';
        });
    }

    function start() {
        addButtons();
        ['setLanguage', 'switchView'].forEach(name => {
            const orig = window[name];
            if (typeof orig === 'function' && !orig.__dcWrapped) {
                const w = function () { const r = orig.apply(this, arguments); setTimeout(refreshButtons, 50); return r; };
                w.__dcWrapped = true;
                window[name] = w;
            }
        });
    }

    if (document.readyState === 'complete') setTimeout(start, 0);
    else window.addEventListener('load', () => setTimeout(start, 0));
})();
