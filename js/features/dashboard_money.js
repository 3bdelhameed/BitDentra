// ══════════════════════════════════════════════════════════════════
//  dashboard_money.js — ONE correct calculation for the dashboard money cards
//
//  Before: two old copies (fix_undefined_and_refresh.js, startup_preload.js)
//  redrew "Today's revenue / expenses / net" from treatments recorded TODAY
//  only — so a payment / installment on an older treatment never showed,
//  and lab + supplier-debt payments were missing from expenses. They also
//  overwrote the correct numbers from app.js.
//  Now all of them call bdRenderDashboardMoney(), which uses the same source
//  as Reports, the revenue details window and the daily close:
//   • revenue  = every payment by its own date (first payment + installments)
//   • expenses = general expenses + lab payments + supplier debts paid that day
// ══════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    let running = null;

    async function render() {
        if (typeof getCleanReportCollections !== 'function') return;
        const todayStr = typeof today === 'function' ? today() : new Date().toISOString().slice(0, 10);
        const curr = typeof getCurrency === 'function' ? getCurrency() : 'EGP';
        const money = v => (typeof toMoneyNumber === 'function' ? toMoneyNumber(v) : (parseFloat(v) || 0));
        const dOnly = v => (typeof normalizeDateOnly === 'function' ? normalizeDateOnly(v) : String(v || '').slice(0, 10));

        const { collectionEntries = [], cashOutEntries = [], treatments = [] } = await getCleanReportCollections();

        const revenue = collectionEntries.filter(e => e.date === todayStr).reduce((s, e) => s + money(e.amount), 0);
        // every cash-out by its real date: expenses + lab payments + supplier-debt payments
        const expense = cashOutEntries.filter(e => e.date === todayStr).reduce((s, e) => s + money(e.amount), 0);
        const net = revenue - expense;

        const $ = id => document.getElementById(id);
        if ($('todayRevenue')) $('todayRevenue').innerText = `${revenue.toLocaleString()} ${curr}`;
        if ($('todayExpenses')) $('todayExpenses').innerText = `${expense.toLocaleString()} ${curr}`;
        if ($('netProfit')) $('netProfit').innerText = `${net.toLocaleString()} ${curr}`;
        const banner = $('dashBannerNet');
        if (banner) {
            banner.innerHTML = `${Math.round(net).toLocaleString()} <small class="text-xs font-normal text-white">${curr}</small>`;
            banner.className = `text-2xl lg:text-3xl font-black tracking-tight ${net >= 0 ? 'text-emerald-400' : 'text-rose-400'}`;
        }
        const top = $('dashTopProc');
        if (top) {
            const count = {};
            treatments.filter(t => dOnly(t.date || t.created_at) === todayStr).forEach(t => {
                const p = (t.procedure || t.name || '').trim(); if (p) count[p] = (count[p] || 0) + 1;
            });
            const best = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
            top.innerText = best ? `${best[0]} (${best[1]})` : '—';
        }
        return { revenue, expense, net };
    }

    // ── Patient balances: one correct calculation for the patients list ──
    // (two old copies summed treatments.paid from a stale cache and matched ids with ===)
    window.bdPatientBalances = async function () {
        const { treatments = [] } = await getCleanReportCollections();   // paid already includes payment records
        const money = v => (typeof toMoneyNumber === 'function' ? toMoneyNumber(v) : (parseFloat(v) || 0));
        const map = new Map();
        treatments.forEach(t => {
            const k = String(t.patient_id ?? t.patientId ?? '');
            if (!k) return;
            const b = map.get(k) || { cost: 0, paid: 0 };
            b.cost += money(t.total_cost ?? t.totalCost);
            b.paid += money(t.paid);
            map.set(k, b);
        });
        return map;
    };

    let balTimer = null, balRunning = false;
    async function fixPatientBalances() {
        const tbody = document.getElementById('allPatientsTableBody');
        if (!tbody || balRunning) return;
        const spans = tbody.querySelectorAll('[data-bal-pid]');
        if (!spans.length) return;
        balRunning = true;
        try {
            const map = await window.bdPatientBalances();
            const curr = typeof getCurrency === 'function' ? getCurrency() : 'EGP';
            const settled = typeof t === 'function' ? t('patients.settled') : 'Settled ✓';
            tbody.querySelectorAll('[data-bal-pid]').forEach(sp => {
                const b = map.get(String(sp.dataset.balPid)) || { cost: 0, paid: 0 };
                const debt = Math.round((b.cost - b.paid) * 100) / 100;
                const html = debt > 0.01 ? `${debt.toLocaleString()} ${curr}` : settled;
                if (sp.textContent !== html) {
                    sp.textContent = html;
                    sp.style.background = debt > 0.01 ? '#fef2f2' : '#f0fdf4';
                    sp.style.color = debt > 0.01 ? '#ef4444' : '#16a34a';
                }
            });
        } catch (e) { console.warn('[patient balances]', e); }
        finally { balRunning = false; }
    }
    window.bdFixPatientBalances = fixPatientBalances;
    function watchPatientsTable() {
        const tbody = document.getElementById('allPatientsTableBody');
        if (!tbody) return;
        new MutationObserver(() => { clearTimeout(balTimer); balTimer = setTimeout(fixPatientBalances, 120); })
            .observe(tbody, { childList: true });
        fixPatientBalances();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchPatientsTable);
    else watchPatientsTable();

    // Collapse overlapping calls (several old hooks may trigger it at once)
    window.bdRenderDashboardMoney = function () {
        if (running) return running;
        running = render().catch(e => { console.warn('[dashboard_money]', e); }).finally(() => { setTimeout(() => { running = null; }, 50); });
        return running;
    };
})();
