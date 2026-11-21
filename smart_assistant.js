// ══════════════════════════════════════════════════════════════════
//  smart_assistant.js — المساعد الذكي للعيادة (rule-based, free, offline)
//
//  A dashboard card that reviews the clinic data and lists what needs
//  attention, each with a button that takes you there:
//   💰 outstanding patient balances      📋 done appointments with no treatment recorded
//   🚫 no-shows not rebooked             🔁 multi-visit treatments with no next appointment
//   📦 low / expiring stock              🧪 overdue lab orders
//   🧾 supplier debts due                📅 recall: no visit for 6+ months
//   📈 this month's collections vs the same period last month
//  Uses the same data as reports (getCleanReportCollections). Read-only.
//  Finance alerts are hidden for users who can't open the Reports page.
// ══════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    const AR = () => (typeof currentLang !== 'undefined' ? currentLang : localStorage.getItem('clinicLang')) === 'ar';
    const L = (ar, en) => (AR() ? ar : en);
    const esc = v => (window.escapeHtml ? window.escapeHtml(v) : String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const money = v => (typeof toMoneyNumber === 'function' ? toMoneyNumber(v) : (parseFloat(v) || 0));
    const dOnly = v => (typeof normalizeDateOnly === 'function' ? normalizeDateOnly(v) : String(v || '').slice(0, 10));
    const pick = (r, a, b) => (r[a] != null ? r[a] : r[b]);
    const curr = () => (typeof getCurrency === 'function' ? getCurrency() : 'EGP');
    const fmt = n => Math.round(n).toLocaleString('en-US');
    const COLLAPSE_KEY = 'bd_assistant_collapsed';

    function dayStr(offset) {
        const base = typeof today === 'function' ? today() : new Date().toISOString().slice(0, 10);
        const d = new Date(base + 'T12:00:00'); d.setDate(d.getDate() + offset);
        return d.toISOString().slice(0, 10);
    }
    function daysBetween(a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000); }
    function canSeeFinance() {
        const nav = document.getElementById('nav-reports');
        return !nav || getComputedStyle(nav).display !== 'none';
    }
    const DONE = new Set(['Done', 'Completed', 'In Progress', 'Finished']);

    async function analyze() {
        const t0 = dayStr(0);
        const data = await getCleanReportCollections();
        let inventory = [];
        try { inventory = await window.dbGetAll('inventory'); } catch (_) { }
        const patients = data.patients || [];
        const pName = new Map(patients.map(p => [String(p.id), p.name || '']));
        const treatments = data.treatments || [];
        const appts = (data.appointments || []).filter(a => (a.status || '') !== 'Cancelled');
        const pidOf = r => String(pick(r, 'patient_id', 'patientId') ?? '');

        // index: per patient → treatment dates, appointment dates
        const trDates = new Map(), apDates = new Map();
        treatments.forEach(t => { const k = pidOf(t); (trDates.get(k) || trDates.set(k, []).get(k)).push(dOnly(t.date)); });
        appts.forEach(a => { const k = pidOf(a); (apDates.get(k) || apDates.set(k, []).get(k)).push(dOnly(a.date)); });
        const hasFutureAppt = (pid, after) => (apDates.get(pid) || []).some(d => d > after);

        const out = [];

        // 💰 balances
        if (canSeeFinance()) {
            const bal = new Map();
            treatments.forEach(t => {
                const rem = money(t.total_cost ?? t.totalCost) - money(t.paid);
                if (rem > 0.5) bal.set(pidOf(t), (bal.get(pidOf(t)) || 0) + rem);
            });
            const items = [...bal.entries()].filter(([k]) => k).sort((a, b) => b[1] - a[1])
                .map(([pid, v]) => ({ pid, label: pName.get(pid) || '—', meta: `${fmt(v)} ${curr()}` }));
            const total = [...bal.values()].reduce((s, v) => s + v, 0);
            if (items.length) out.push({ id: 'balances', icon: '💰', color: '#dc2626', title: L('أرصدة على المرضى', 'Outstanding balances'),
                desc: L(`إجمالي المتبقي ${fmt(total)} ${curr()} على ${items.length} مريض`, `${fmt(total)} ${curr()} owed by ${items.length} patients`), items });
        }

        // 📋 done appointments without a treatment that day (last 14 days)
        {
            const from = dayStr(-14);
            const items = appts.filter(a => DONE.has(a.status) && dOnly(a.date) >= from && dOnly(a.date) <= t0)
                .filter(a => !(trDates.get(pidOf(a)) || []).includes(dOnly(a.date)))
                .map(a => ({ pid: pidOf(a), label: pick(a, 'patient_name', 'patientName') || pName.get(pidOf(a)) || '—', meta: `${dOnly(a.date)} · ${a.doctor || ''}` }));
            if (items.length) out.push({ id: 'unbilled', icon: '📋', color: '#ea580c', title: L('مواعيد خلصت من غير تسجيل علاج', 'Visits with no treatment recorded'),
                desc: L('اتأكد إن الجلسة والدفع اتسجلوا — دي ممكن تكون إيرادات ضايعة', 'Check the session and payment were recorded'), items });
        }

        // 🚫 no-shows (past, still Waiting, last 30 days) with no future appointment
        {
            const from = dayStr(-30);
            const items = appts.filter(a => (a.status || 'Waiting') === 'Waiting' && dOnly(a.date) < t0 && dOnly(a.date) >= from)
                .filter(a => !(apDates.get(pidOf(a)) || []).some(d => d >= t0))   // nothing booked from today on
                .map(a => ({ pid: pidOf(a), label: pick(a, 'patient_name', 'patientName') || pName.get(pidOf(a)) || '—', meta: `${dOnly(a.date)} ${a.time || ''}` }));
            if (items.length) out.push({ id: 'noshow', icon: '🚫', color: '#b91c1c', title: L('مرضى ما حضروش ومحجزوش تاني', 'No-shows not rebooked'),
                desc: L('كلّمهم وحدد موعد جديد', 'Call them to rebook'), items });
        }

        // 🔁 multi-visit treatments with no appointment after them (last 45 days)
        if (typeof window.followupRuleFor === 'function') {
            const from = dayStr(-45), seen = new Set();
            const items = [];
            treatments.filter(t => dOnly(t.date) >= from && window.followupRuleFor(t.procedure))
                .sort((a, b) => dOnly(b.date).localeCompare(dOnly(a.date)))
                .forEach(t => {
                    const pid = pidOf(t);
                    if (!pid || seen.has(pid) || hasFutureAppt(pid, dOnly(t.date))) return;
                    seen.add(pid);
                    items.push({ pid, label: pick(t, 'patient_name', 'patientName') || pName.get(pid) || '—', meta: `${t.procedure || ''} · ${dOnly(t.date)}` });
                });
            if (items.length) out.push({ id: 'followup', icon: '🔁', color: '#7c3aed', title: L('علاج محتاج متابعة ومفيش موعد', 'Treatment needs a follow-up visit'),
                desc: L('عصب/زراعة/تركيبات من غير الجلسة الجاية', 'RCT / implant / prosthetics with no next visit booked'), items });
        }

        // 📦 inventory
        {
            const items = [];
            (inventory || []).forEach(i => {
                const qty = money(i.qty), min = money(pick(i, 'min_qty', 'minQty'));
                const exp = dOnly(i.expiry);
                if (min > 0 && qty <= min) items.push({ view: 'inventory', label: i.name || '—', meta: L(`الكمية ${qty} (الحد ${min})`, `qty ${qty} (min ${min})`) });
                else if (exp && exp <= dayStr(30)) items.push({ view: 'inventory', label: i.name || '—', meta: exp < t0 ? L(`منتهي ${exp}`, `expired ${exp}`) : L(`ينتهي ${exp}`, `expires ${exp}`) });
            });
            if (items.length) out.push({ id: 'stock', icon: '📦', color: '#d97706', title: L('مخزون محتاج طلب', 'Stock needs attention'),
                desc: L('أصناف تحت الحد الأدنى أو قربت تنتهي', 'Low or expiring items'), items, view: 'inventory' });
        }

        // 🧪 overdue lab orders
        {
            const items = (data.labOrders || []).filter(o => {
                const due = dOnly(pick(o, 'due_date', 'dueDate')); const st = String(o.status || '');
                return due && due < t0 && !/deliver|ready|تسليم|جاهز/i.test(st);
            }).map(o => ({ view: 'lab', label: (pick(o, 'patient_name', 'patientName') || '—') + ' — ' + (pick(o, 'work_type', 'workType') || ''), meta: `${pick(o, 'lab_name', 'labName') || ''} · ${dOnly(pick(o, 'due_date', 'dueDate'))}` }));
            if (items.length) out.push({ id: 'lab', icon: '🧪', color: '#0891b2', title: L('طلبات معمل متأخرة', 'Overdue lab orders'),
                desc: L('عدّى ميعاد التسليم ولسه ما وصلتش', 'Past due date, not delivered'), items, view: 'lab' });
        }

        // 🧾 payables due within 3 days / overdue
        if (canSeeFinance()) {
            const lim = dayStr(3);
            const items = (data.payables || []).filter(p => {
                const rem = money(p.amount) - money(pick(p, 'paid_amount', 'paidAmount'));
                const due = dOnly(pick(p, 'due_date', 'dueDate'));
                return rem > 0.5 && due && due <= lim;
            }).map(p => ({ view: 'payables', label: pick(p, 'creditor_name', 'creditorName') || '—', meta: `${fmt(money(p.amount) - money(pick(p, 'paid_amount', 'paidAmount')))} ${curr()} · ${dOnly(pick(p, 'due_date', 'dueDate'))}` }));
            if (items.length) out.push({ id: 'payables', icon: '🧾', color: '#be123c', title: L('ديون مستحقة', 'Debts due'),
                desc: L('مستحقة خلال 3 أيام أو متأخرة', 'Due within 3 days or overdue'), items, view: 'payables' });
        }

        // 📅 recall: last activity > 180 days, nothing booked
        {
            const lim = dayStr(-180);
            const items = [];
            patients.forEach(p => {
                const k = String(p.id);
                const all = [...(trDates.get(k) || []), ...(apDates.get(k) || [])].filter(Boolean);
                const created = dOnly(pick(p, 'created_at', 'createdAt'));
                const last = all.length ? all.sort().slice(-1)[0] : created;
                if (last && last < lim && !hasFutureAppt(k, t0)) items.push({ pid: k, label: p.name || '—', meta: L(`آخر زيارة ${last} (${daysBetween(last, t0)} يوم)`, `last visit ${last}`), last });
            });
            items.sort((a, b) => a.last.localeCompare(b.last));
            if (items.length) out.push({ id: 'recall', icon: '📅', color: '#2563eb', title: L('مرضى بقالهم أكتر من 6 شهور', 'Recall: 6+ months since last visit'),
                desc: L('ابعتلهم تذكير بالكشف الدوري', 'Send a check-up reminder'), items });
        }

        // headline: today / tomorrow + month trend
        const todayN = appts.filter(a => dOnly(a.date) === t0).length;
        const tomN = appts.filter(a => dOnly(a.date) === dayStr(1)).length;
        let trend = null;
        if (canSeeFinance()) {
            const d = new Date(t0 + 'T12:00:00'), dayOfMonth = d.getDate();
            const thisStart = t0.slice(0, 8) + '01';
            const pm = new Date(d.getFullYear(), d.getMonth() - 1, 1, 12);
            const lastStart = pm.toISOString().slice(0, 10);
            const lastEndD = new Date(pm.getFullYear(), pm.getMonth(), Math.min(dayOfMonth, new Date(pm.getFullYear(), pm.getMonth() + 1, 0).getDate()), 12);
            const lastEnd = lastEndD.toISOString().slice(0, 10);
            const sum = (a, b) => (data.collectionEntries || []).filter(e => e.date >= a && e.date <= b).reduce((s, e) => s + money(e.amount), 0);
            const cur = sum(thisStart, t0), prev = sum(lastStart, lastEnd);
            trend = { cur, prev, pct: prev > 0 ? Math.round((cur - prev) / prev * 100) : null };
        }
        return { out, todayN, tomN, trend };
    }

    function headline(r) {
        const parts = [L(`📅 النهارده ${r.todayN} موعد · بكرة ${r.tomN}`, `📅 Today ${r.todayN} · tomorrow ${r.tomN}`)];
        if (r.trend) {
            const t = r.trend;
            const arrow = t.pct == null ? '' : (t.pct >= 0 ? `▲ ${t.pct}%` : `▼ ${Math.abs(t.pct)}%`);
            const color = t.pct == null ? '#475569' : (t.pct >= 0 ? '#059669' : '#dc2626');
            parts.push(`📈 ${L('تحصيل الشهر', 'Month collections')} ${fmt(t.cur)} ${curr()}` + (t.pct == null ? '' :
                ` <b style="color:${color}">${arrow}</b> <span style="color:#94a3b8">${L('عن نفس الفترة الشهر اللي فات', 'vs same period last month')}</span>`));
        }
        return parts.join('<span style="margin:0 8px;color:#cbd5e1">|</span>');
    }

    function render(r) {
        let card = document.getElementById('smartAssistantCard');
        const anchor = document.getElementById('dashStatsGrid');
        if (!anchor) return;
        if (!card) {
            card = document.createElement('div');
            card.id = 'smartAssistantCard';
            card.setAttribute('data-no-i18n', '');
            card.className = 'bg-white rounded-2xl border border-gray-100 mb-5';
            card.style.cssText = 'padding:14px 16px;box-shadow:0 1px 2px rgba(0,0,0,.03)';
            anchor.parentNode.insertBefore(card, anchor);
        }
        let collapsed = false;
        try { collapsed = localStorage.getItem(COLLAPSE_KEY) === '1'; } catch (_) { }
        const total = r.out.length;
        const rows = r.out.map(x => `
            <div class="sa-row" style="border:1px solid #f1f5f9;border-radius:12px;margin-top:8px;overflow:hidden">
                <button type="button" class="sa-toggle" data-id="${x.id}" style="width:100%;display:flex;align-items:center;gap:10px;padding:9px 12px;background:#fff;border:0;cursor:pointer;text-align:start">
                    <span style="font-size:18px">${x.icon}</span>
                    <span style="flex:1;min-width:0">
                        <span style="display:block;font-weight:800;font-size:13px;color:#1e293b">${esc(x.title)}</span>
                        <span style="display:block;font-size:11.5px;color:#64748b">${esc(x.desc)}</span>
                    </span>
                    <span style="background:${x.color};color:#fff;border-radius:999px;min-width:26px;padding:1px 8px;font-size:12px;font-weight:800;text-align:center">${x.items.length}</span>
                    <i class="fa-solid fa-chevron-down" style="color:#94a3b8;font-size:11px"></i>
                </button>
                <div class="sa-items" data-id="${x.id}" style="display:none;padding:0 12px 8px;background:#f8fafc">
                    ${x.items.slice(0, 12).map((it, i) => `
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 0;border-bottom:1px solid #eef2f7">
                            <div style="min-width:0"><div style="font-size:12.5px;font-weight:700;color:#334155">${esc(it.label)}</div><div style="font-size:11px;color:#64748b">${esc(it.meta || '')}</div></div>
                            <button type="button" class="sa-go" data-id="${x.id}" data-i="${i}" style="flex-shrink:0;background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;border-radius:8px;padding:3px 10px;font-size:11.5px;font-weight:700;cursor:pointer">${it.pid ? L('فتح الملف', 'Open') : L('عرض', 'View')}</button>
                        </div>`).join('')}
                    ${x.items.length > 12 ? `<div style="font-size:11px;color:#94a3b8;padding-top:6px">+${x.items.length - 12} ${L('أخرى', 'more')}</div>` : ''}
                </div>
            </div>`).join('');

        card.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
                <div style="display:flex;align-items:center;gap:10px">
                    <span style="width:34px;height:34px;border-radius:10px;background:linear-gradient(135deg,#6366f1,#06b6d4);color:#fff;display:flex;align-items:center;justify-content:center;font-size:16px"><i class="fa-solid fa-wand-magic-sparkles"></i></span>
                    <div>
                        <div style="font-weight:800;font-size:15px;color:#1e293b">${L('المساعد الذكي', 'Smart assistant')}
                            <span style="font-size:11px;font-weight:700;color:${total ? '#ea580c' : '#059669'};margin-inline-start:6px">${total ? L(`${total} حاجة محتاجة انتباهك`, `${total} things need attention`) : L('كله تمام ✓', 'All good ✓')}</span></div>
                        <div style="font-size:11.5px;color:#475569;margin-top:2px">${headline(r)}</div>
                    </div>
                </div>
                <div style="display:flex;gap:6px">
                    <button type="button" id="saRefresh" title="${L('تحديث', 'Refresh')}" style="border:1px solid #e2e8f0;background:#fff;border-radius:8px;width:30px;height:30px;cursor:pointer;color:#64748b"><i class="fa-solid fa-rotate"></i></button>
                    <button type="button" id="saCollapse" style="border:1px solid #e2e8f0;background:#fff;border-radius:8px;padding:0 10px;height:30px;cursor:pointer;color:#64748b;font-size:12px;font-weight:700">${collapsed ? L('إظهار', 'Show') : L('إخفاء', 'Hide')}</button>
                </div>
            </div>
            <div id="saBody" style="display:${collapsed ? 'none' : 'block'}">${rows || `<div style="padding:10px 0 2px;font-size:12px;color:#64748b">${L('مفيش حاجة محتاجة متابعة دلوقتي 👌', 'Nothing needs attention right now 👌')}</div>`}</div>`;

        card.querySelector('#saRefresh').addEventListener('click', () => refresh(true));
        card.querySelector('#saCollapse').addEventListener('click', () => {
            try { localStorage.setItem(COLLAPSE_KEY, collapsed ? '0' : '1'); } catch (_) { }
            render(r);
        });
        card.querySelectorAll('.sa-toggle').forEach(b => b.addEventListener('click', () => {
            const box = card.querySelector(`.sa-items[data-id="${b.dataset.id}"]`);
            box.style.display = box.style.display === 'none' ? 'block' : 'none';
        }));
        card.querySelectorAll('.sa-go').forEach(b => b.addEventListener('click', () => {
            const ins = r.out.find(x => x.id === b.dataset.id); const it = ins && ins.items[+b.dataset.i];
            if (!it) return;
            if (it.pid && typeof window.openPatientProfile === 'function') window.openPatientProfile(isNaN(+it.pid) ? it.pid : +it.pid);
            else if (it.view || ins.view) window.switchView(it.view || ins.view);
        }));
    }

    let running = false, last = 0;
    async function refresh(force) {
        if (running) return;
        if (!force && Date.now() - last < 20000) return;
        const view = document.getElementById('dashboardView');
        if (view && !view.classList.contains('active') && !force) return;
        running = true;
        try { render(await analyze()); last = Date.now(); }
        catch (e) { console.warn('[smart_assistant]', e); }
        finally { running = false; }
    }
    window.refreshSmartAssistant = () => refresh(true);

    function start() {
        setTimeout(() => refresh(true), 2500);              // after the startup preload
        const orig = window.switchView;
        if (typeof orig === 'function' && !orig.__saWrapped) {
            const w = function (v) { const res = orig.apply(this, arguments); if (v === 'dashboard') setTimeout(() => refresh(false), 400); return res; };
            w.__saWrapped = true; window.switchView = w;
        }
        const origLang = window.setLanguage;
        if (typeof origLang === 'function' && !origLang.__saWrapped) {
            const w2 = function () { const res = origLang.apply(this, arguments); setTimeout(() => refresh(true), 300); return res; };
            w2.__saWrapped = true; window.setLanguage = w2;
        }
        setInterval(() => refresh(false), 5 * 60000);
    }

    if (document.readyState === 'complete') setTimeout(start, 0);
    else window.addEventListener('load', () => setTimeout(start, 0));
})();
