// ══════════════════════════════════════════════════════════════════
//  wa_reminders.js — تذكير المواعيد بالواتساب بضغطة واحدة
//
//  Adds a panel at the top of the Reminders page:
//   • Tomorrow's (or today's) appointments with the patient's phone
//   • "Send" opens WhatsApp with a ready reminder message (wa.me link)
//   • Each sent reminder is marked ✓ (saved on this device)
//   • Editable message template with {name} {date} {time} {doctor} {clinic}
//  Read-only towards clinic data: it never changes appointments.
// ══════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    const AR = () => (typeof currentLang !== 'undefined' ? currentLang : localStorage.getItem('clinicLang')) === 'ar';
    const L = (ar, en) => (AR() ? ar : en);
    const esc = v => (window.escapeHtml ? window.escapeHtml(v) : String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const pick = (r, a, b) => (r[a] != null ? r[a] : r[b]);

    const TPL_KEY = 'bd_wa_reminder_tpl';
    const CC_KEY = 'bd_wa_country_code';
    const SENT_KEY = 'bd_wa_sent_v1';
    const DEFAULT_TPL = 'السلام عليكم {name} 🌷\nنذكّركم بموعدكم في {clinic}\n📅 {date}  ⏰ {time}\n👨‍⚕️ {doctor}\nبرجاء الرد بـ "تأكيد" أو التواصل معنا لو محتاجين تغيير الموعد.\nفي انتظاركم 🦷';

    let mode = 'tomorrow';
    const store = {
        get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (_) { return d; } },
        set(k, v) { try { localStorage.setItem(k, v); } catch (_) { } }
    };
    function sentMap() { try { return JSON.parse(store.get(SENT_KEY, '{}')) || {}; } catch (_) { return {}; } }
    function markSent(key) {
        const m = sentMap(); m[key] = Date.now();
        // keep only the last 60 days
        const cutoff = Date.now() - 60 * 86400000;
        Object.keys(m).forEach(k => { if (m[k] < cutoff) delete m[k]; });
        store.set(SENT_KEY, JSON.stringify(m));
    }

    function dayStr(offset) {
        const base = typeof today === 'function' ? today() : new Date().toISOString().slice(0, 10);
        const d = new Date(base + 'T12:00:00');
        d.setDate(d.getDate() + offset);
        return d.toISOString().slice(0, 10);
    }

    // Egyptian mobile 01xxxxxxxxx → 201xxxxxxxxx (country code editable)
    function intlPhone(raw) {
        let p = String(raw || '').replace(/[^\d+]/g, '');
        if (!p) return '';
        if (p.startsWith('+')) return p.slice(1);
        if (p.startsWith('00')) return p.slice(2);
        const cc = store.get(CC_KEY, '20').replace(/\D/g, '') || '20';
        if (p.startsWith('0')) return cc + p.slice(1);
        if (p.startsWith(cc)) return p;
        return cc + p;
    }

    function fmtTime(t) {
        if (!t) return '';
        const [h, m] = String(t).split(':').map(Number);
        if (isNaN(h)) return t;
        const pm = h >= 12, h12 = ((h + 11) % 12) + 1;
        return `${h12}:${String(m || 0).padStart(2, '0')} ${AR() ? (pm ? 'م' : 'ص') : (pm ? 'PM' : 'AM')}`;
    }

    function buildMessage(a, patient) {
        const s = typeof getSettings === 'function' ? (getSettings() || {}) : {};
        const tpl = store.get(TPL_KEY, DEFAULT_TPL);
        return tpl
            .replace(/\{name\}/g, (patient && patient.name) || pick(a, 'patient_name', 'patientName') || '')
            .replace(/\{date\}/g, a.date || '')
            .replace(/\{time\}/g, fmtTime(a.time))
            .replace(/\{doctor\}/g, a.doctor || '')
            .replace(/\{clinic\}/g, s.clinicName || L('العيادة', 'the clinic'));
    }

    async function render() {
        const view = document.getElementById('remindersView');
        if (!view) return;
        let panel = document.getElementById('waRemindersPanel');
        if (!panel) {
            panel = document.createElement('div');
            panel.id = 'waRemindersPanel';
            panel.className = 'bg-white rounded-xl border border-gray-100 p-4 mb-4';
            panel.setAttribute('data-no-i18n', '');
            const header = view.firstElementChild;
            if (header && header.nextSibling) view.insertBefore(panel, header.nextSibling);
            else view.prepend(panel);
        }

        const date = mode === 'today' ? dayStr(0) : dayStr(1);
        let appts = [], patients = [];
        try {
            [appts, patients] = await Promise.all([window.dbGetAll('appointments'), window.dbGetAll('patients')]);
        } catch (e) { console.warn('[wa_reminders]', e); }
        const pById = new Map((patients || []).map(p => [String(p.id), p]));
        const list = (appts || [])
            .filter(a => a.date === date && (a.status || '') !== 'Cancelled')
            .sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
        const sent = sentMap();

        const rows = list.map(a => {
            const p = pById.get(String(pick(a, 'patient_id', 'patientId'))) || null;
            const name = (p && p.name) || pick(a, 'patient_name', 'patientName') || '—';
            const phone = p && p.phone ? p.phone : '';
            const key = `${a.id}|${a.date}|${a.time}`;
            const isSent = !!sent[key];
            const btn = phone
                ? `<button type="button" class="wa-send-btn" data-id="${esc(a.id)}" style="background:${isSent ? '#e2e8f0' : '#25d366'};color:${isSent ? '#475569' : '#fff'};border:0;border-radius:10px;padding:6px 12px;font-size:12px;font-weight:700;display:inline-flex;align-items:center;gap:6px;cursor:pointer">
                     <i class="fa-brands fa-whatsapp"></i> ${isSent ? L('تم ✓ — إعادة', 'Sent ✓ — again') : L('إرسال', 'Send')}</button>`
                : `<span style="font-size:11px;color:#ef4444">${L('لا يوجد رقم', 'No phone')}</span>`;
            return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid #f1f5f9">
                <div style="min-width:0">
                    <div style="font-weight:700;font-size:13px;color:#1e293b">${esc(name)}</div>
                    <div style="font-size:11px;color:#64748b">⏰ ${esc(fmtTime(a.time))} · ${esc(a.doctor || '')}${phone ? ' · ' + esc(phone) : ''}</div>
                </div>${btn}</div>`;
        }).join('');

        const sentCount = list.filter(a => sent[`${a.id}|${a.date}|${a.time}`]).length;
        const tab = (m, label) => `<button type="button" class="wa-tab" data-mode="${m}" style="border:1px solid ${mode === m ? '#25d366' : '#e2e8f0'};background:${mode === m ? '#ecfdf5' : '#fff'};color:${mode === m ? '#047857' : '#475569'};border-radius:999px;padding:4px 12px;font-size:12px;font-weight:700;cursor:pointer">${label}</button>`;

        panel.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px">
                <h3 style="font-weight:800;font-size:15px;color:#1e293b;display:flex;align-items:center;gap:8px">
                    <i class="fa-brands fa-whatsapp" style="color:#25d366;font-size:18px"></i> ${L('تذكير المرضى بالواتساب', 'WhatsApp reminders')}
                    <span style="font-size:11px;font-weight:700;color:#64748b">(${sentCount}/${list.length} ${L('تم إرسالها', 'sent')})</span>
                </h3>
                <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
                    ${tab('tomorrow', L('مواعيد الغد', 'Tomorrow'))}${tab('today', L('مواعيد اليوم', 'Today'))}
                    <button type="button" id="waTplToggle" style="border:1px solid #e2e8f0;background:#fff;border-radius:999px;padding:4px 12px;font-size:12px;font-weight:700;color:#475569;cursor:pointer"><i class="fa-solid fa-pen"></i> ${L('نص الرسالة', 'Message')}</button>
                </div>
            </div>
            <div id="waTplBox" style="display:none;margin-bottom:10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:10px">
                <textarea id="waTplText" rows="6" style="width:100%;border:1px solid #e2e8f0;border-radius:10px;padding:8px;font-size:13px;resize:vertical">${esc(store.get(TPL_KEY, DEFAULT_TPL))}</textarea>
                <div style="font-size:11px;color:#64748b;margin:6px 0">${L('متغيرات', 'Placeholders')}: {name} {date} {time} {doctor} {clinic}</div>
                <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
                    <label style="font-size:12px;color:#475569">${L('كود الدولة', 'Country code')} +</label>
                    <input id="waCC" value="${esc(store.get(CC_KEY, '20'))}" style="width:60px;border:1px solid #e2e8f0;border-radius:8px;padding:4px 6px;font-size:12px">
                    <button type="button" id="waTplSave" style="background:#2563eb;color:#fff;border:0;border-radius:10px;padding:6px 14px;font-size:12px;font-weight:700;cursor:pointer">${L('حفظ', 'Save')}</button>
                    <button type="button" id="waTplReset" style="background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:6px 14px;font-size:12px;font-weight:700;cursor:pointer;color:#475569">${L('الرسالة الافتراضية', 'Default')}</button>
                </div>
            </div>
            ${list.length ? rows : `<div style="padding:10px;text-align:center;font-size:12px;color:#94a3b8">${L('لا توجد مواعيد', 'No appointments')}</div>`}
            <div style="font-size:10.5px;color:#94a3b8;margin-top:6px">${L('كل ضغطة بتفتح واتساب برسالة جاهزة — اضغط إرسال جوه واتساب.', 'Each click opens WhatsApp with the message ready — press send in WhatsApp.')}</div>`;

        panel.querySelectorAll('.wa-tab').forEach(b => b.addEventListener('click', () => { mode = b.dataset.mode; render(); }));
        panel.querySelector('#waTplToggle').addEventListener('click', () => {
            const box = panel.querySelector('#waTplBox'); box.style.display = box.style.display === 'none' ? 'block' : 'none';
        });
        panel.querySelector('#waTplSave').addEventListener('click', () => {
            store.set(TPL_KEY, panel.querySelector('#waTplText').value);
            store.set(CC_KEY, (panel.querySelector('#waCC').value || '20').replace(/\D/g, '') || '20');
            if (window.showToast) showToast(L('تم حفظ نص الرسالة ✓', 'Message saved ✓'));
            render();
        });
        panel.querySelector('#waTplReset').addEventListener('click', () => { panel.querySelector('#waTplText').value = DEFAULT_TPL; });
        panel.querySelectorAll('.wa-send-btn').forEach(b => b.addEventListener('click', () => {
            const a = list.find(x => String(x.id) === b.dataset.id);
            if (!a) return;
            const p = pById.get(String(pick(a, 'patient_id', 'patientId')));
            const phone = intlPhone(p && p.phone);
            if (!phone) return;
            const url = `https://wa.me/${phone}?text=${encodeURIComponent(buildMessage(a, p))}`;
            window.open(url, '_blank');
            markSent(`${a.id}|${a.date}|${a.time}`);
            render();
        }));
    }

    window.renderWaReminders = render;

    function start() {
        const orig = window.checkReminders;
        if (typeof orig === 'function' && !orig.__waWrapped) {
            const w = async function () {
                const r = await orig.apply(this, arguments);
                try { await render(); } catch (e) { console.warn('[wa_reminders]', e); }
                return r;
            };
            w.__waWrapped = true;
            window.checkReminders = w;
        }
        const origLang = window.setLanguage;
        if (typeof origLang === 'function' && !origLang.__waWrapped) {
            const w2 = function () { const r = origLang.apply(this, arguments); if (document.getElementById('waRemindersPanel')) render(); return r; };
            w2.__waWrapped = true;
            window.setLanguage = w2;
        }
        const view = document.getElementById('remindersView');
        if (view && view.classList.contains('active')) render();
    }

    if (document.readyState === 'complete') setTimeout(start, 0);
    else window.addEventListener('load', () => setTimeout(start, 0));
})();
