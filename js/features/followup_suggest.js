// ══════════════════════════════════════════════════════════════════
//  followup_suggest.js — اقتراح موعد المتابعة بعد تسجيل العلاج
//
//  After a treatment is recorded from the treatment form, if the
//  procedure usually needs another visit (root canal, implant, ortho,
//  crown, surgical extraction, deep scaling, denture, veneer, temp
//  filling), a small card suggests booking the next session.
//  "Book" opens the normal appointment form pre-filled (patient,
//  date, doctor, complaint) — nothing is saved until you confirm.
// ══════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    const AR = () => (typeof currentLang !== 'undefined' ? currentLang : localStorage.getItem('clinicLang')) === 'ar';
    const L = (ar, en) => (AR() ? ar : en);
    const esc = v => (window.escapeHtml ? window.escapeHtml(v) : String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));

    // keyword → follow-up options [days, label]
    const RULES = [
        { re: /(re-?rct|root\s*canal|rct|عصب)/i, opts: [[7, ['جلسة العصب التالية', 'Next RCT session']], [14, ['تركيب حشو نهائي', 'Final filling']]] },
        { re: /(implant|زراع)/i, opts: [[10, ['فك الغرز ومتابعة', 'Suture removal']], [90, ['تركيب التركيبة', 'Crown placement']]] },
        { re: /(ortho|تقويم)/i, opts: [[30, ['جلسة شد التقويم', 'Ortho adjustment']]] },
        { re: /(crown|bridge|كراون|طربوش|تلبيس|جسر|e-?max|zircon|زركون|ايماكس|إيماكس)/i, opts: [[7, ['تركيب التركيبة النهائية', 'Final cementation']]] },
        { re: /(veneer|فينير|عدسات)/i, opts: [[7, ['تركيب الفينير', 'Veneer placement']]] },
        { re: /(surgical|wisdom|جراحي|عقل)/i, opts: [[7, ['فك الغرز ومتابعة', 'Suture removal']]] },
        { re: /(curettage|deep|gingiv|كحت|لثة)/i, opts: [[14, ['متابعة اللثة', 'Gum follow-up']]] },
        { re: /(denture|طقم)/i, opts: [[7, ['تجربة الطقم', 'Denture try-in']]] },
        { re: /(temporary|مؤقت)/i, opts: [[7, ['الحشو النهائي', 'Final filling']]] }
    ];

    function matchRule(procedure) {
        const p = String(procedure || '');
        return RULES.find(r => r.re.test(p)) || null;
    }

    function addDays(n) {
        const base = typeof today === 'function' ? today() : new Date().toISOString().slice(0, 10);
        const d = new Date(base + 'T12:00:00');
        d.setDate(d.getDate() + n);
        return d.toISOString().slice(0, 10);
    }

    // Read the form at submit time; show the card once the form closed
    // successfully (= the treatment was saved). Independent of how many
    // patches wrap dbInsert.
    document.addEventListener('submit', e => {
        if (!e.target || e.target.id !== 'newTreatmentForm') return;
        const $ = id => document.getElementById(id);
        const docSel = $('treatmentDoctorId');
        const docOpt = docSel && docSel.selectedIndex > 0 ? docSel.options[docSel.selectedIndex] : null;
        const pid = ($('treatmentPatientId') && $('treatmentPatientId').value) || window.currentProfilePatientId || null;
        const tr = {
            procedure: ($('treatmentProcedure') && $('treatmentProcedure').value || '').trim(),
            patient_id: pid,
            patient_name: (($('treatmentPatientSearch') && $('treatmentPatientSearch').value) || ($('profileName') && $('profileName').innerText) || '').trim(),
            doctor_name: docOpt ? docOpt.text.trim() : '',
            doctor_id: docOpt ? docOpt.value : ''
        };
        if (!tr.procedure || !matchRule(tr.procedure)) return;
        const started = Date.now();
        const poll = setInterval(() => {
            const modal = $('addTreatmentModal');
            const closed = modal && getComputedStyle(modal).display === 'none';
            if (closed) { clearInterval(poll); setTimeout(() => showCard(tr), 400); }
            else if (Date.now() - started > 12000) clearInterval(poll);   // not saved (validation error etc.)
        }, 300);
    }, true);

    function showCard(tr) {
        const rule = matchRule(tr.procedure);
        if (!rule) return;
        const old = document.getElementById('followupCard');
        if (old) old.remove();
        const name = tr.patient_name || tr.patientName || '';
        const card = document.createElement('div');
        card.id = 'followupCard';
        card.setAttribute('data-no-i18n', '');
        card.style.cssText = 'position:fixed;bottom:18px;inset-inline-end:18px;z-index:9990;max-width:340px;width:calc(100vw - 36px);background:#fff;border:1px solid #bfdbfe;border-radius:16px;box-shadow:0 12px 32px rgba(15,23,42,.18);padding:14px;font-family:inherit;direction:' + (AR() ? 'rtl' : 'ltr');
        const btns = rule.opts.map(([days, lbl]) => `<button type="button" data-days="${days}" data-label="${esc(AR() ? lbl[0] : lbl[1])}"
            style="display:flex;justify-content:space-between;align-items:center;width:100%;background:#eff6ff;border:1px solid #bfdbfe;color:#1d4ed8;border-radius:10px;padding:7px 10px;font-size:12px;font-weight:700;cursor:pointer;margin-top:6px">
            <span>📅 ${esc(AR() ? lbl[0] : lbl[1])}</span><span style="color:#64748b;font-weight:600">${L('بعد', 'in')} ${days} ${L('يوم', 'days')} · ${addDays(days)}</span></button>`).join('');
        card.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
                <div style="font-weight:800;font-size:13px;color:#1e293b">🔁 ${L('احجز جلسة المتابعة؟', 'Book the follow-up?')}</div>
                <button type="button" id="followupClose" style="border:0;background:none;color:#94a3b8;font-size:16px;cursor:pointer;line-height:1">✕</button>
            </div>
            <div style="font-size:11.5px;color:#64748b;margin-top:2px">${esc(name)} — ${esc(tr.procedure || '')}</div>
            ${btns}`;
        document.body.appendChild(card);
        card.querySelector('#followupClose').addEventListener('click', () => card.remove());
        card.querySelectorAll('button[data-days]').forEach(b => b.addEventListener('click', () => {
            card.remove();
            openPrefilledAppointment(tr, parseInt(b.dataset.days, 10), b.dataset.label);
        }));
        setTimeout(() => { if (card.isConnected) card.remove(); }, 60000);
    }

    async function openPrefilledAppointment(tr, days, label) {
        window.openModal('addAppointmentModal');
        await new Promise(r => setTimeout(r, 300));   // let the form load its doctors/defaults
        const $ = id => document.getElementById(id);
        const pid = tr.patient_id ?? tr.patientId;
        if ($('appointmentPatientSearch')) $('appointmentPatientSearch').value = tr.patient_name || tr.patientName || '';
        if ($('appointmentPatientId')) $('appointmentPatientId').value = pid != null ? pid : '';
        if ($('appointmentDate')) {
            $('appointmentDate').value = addDays(days);
            $('appointmentDate').dispatchEvent(new Event('change', { bubbles: true }));
        }
        const doc = $('appointmentDoctor');
        if (doc && (tr.doctor_id || tr.doctor_name)) {
            const names = new Set([tr.doctor_name].filter(Boolean).map(x => x.trim()));
            try {
                const d = (await window.dbGetAll('doctors')).find(x => String(x.id) === String(tr.doctor_id));
                if (d) [d.name_ar, d.name_en, d.nameAr, d.nameEn, d.name].filter(Boolean).forEach(n => names.add(String(n).trim()));
            } catch (_) { }
            const clean = t => String(t || '').replace(/\(.*?\)|\d+\s*%/g, '').trim();
            const opt = [...doc.options].find(o => o.value && (names.has(o.value.trim()) || names.has(o.text.trim()) || names.has(clean(o.text))))
                || [...doc.options].find(o => o.value && [...names].some(n => clean(n) && (clean(o.text) === clean(n) || o.value === clean(n))));
            if (opt) doc.value = opt.value;
        }
        if ($('appointmentComplaint')) $('appointmentComplaint').value = `${L('متابعة', 'Follow-up')}: ${label} — ${tr.procedure || ''}`.trim();
        if ($('appointmentTime')) $('appointmentTime').focus();
    }

    window.followupRuleFor = matchRule;   // for testing / reuse
})();
