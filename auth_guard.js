// ══════════════════════════════════════════════════════════════════
//  auth_guard.js — keeps the app session and the Supabase Auth session in step
//
//  • Logout also ends the Supabase session (removed at the moment the app
//    session is cleared — after the audit log recorded the logout).
//  • After security step 2 (database closed to visitors), a user who is still
//    logged in the OLD way (no Supabase session) is sent back to the login page
//    with a message — instead of working while every save is silently rejected.
//  • If another tab signs in as a different user, this tab asks to log in again.
//  Offline: does nothing (the app keeps working from local data).
// ══════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    const AUTH_EMAIL_DOMAIN = 'bitdentra.local';
    const MSG_KEY = 'bd_login_msg';

    function sbTokenKeys() {
        const keys = [];
        try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^sb-.+-auth-token$/.test(k)) keys.push(k); } } catch (_) { }
        return keys;
    }

    // 1) logout / session clear → drop the Supabase session too
    function patchClearSession() {
        const ca = window.clinicAuth;
        if (!ca || ca.clearSession.__bdWrapped) return;
        const orig = ca.clearSession;
        const wrapped = function () {
            try { const sb = window._sb; if (sb && sb.auth) sb.auth.signOut({ scope: 'local' }).catch(() => { }); } catch (_) { }
            sbTokenKeys().forEach(k => { try { localStorage.removeItem(k); } catch (_) { } });
            return orig.apply(this, arguments);
        };
        wrapped.__bdWrapped = true;
        ca.clearSession = wrapped;
    }

    function forceRelogin(reason) {
        try {
            localStorage.setItem(MSG_KEY, reason === 'other-user'
                ? 'تم تسجيل الدخول بحساب تاني في نفس المتصفح — سجّل دخول تاني.'
                : 'تم تحديث نظام الحماية — سجّل دخول تاني بكلمة السر الجديدة.');
        } catch (_) { }
        try { window.clinicAuth && window.clinicAuth.clearSession(); } catch (_) { }
        window.location.replace('login.html');
    }

    const appUsername = () => String((window.clinicAuth && window.clinicAuth.getCurrentUsername && window.clinicAuth.getCurrentUsername()) || '').toLowerCase();
    const emailUser = email => String(email || '').toLowerCase().split('@')[0];

    async function waitForClient(ms) {
        const t0 = Date.now();
        while (!window._sb && Date.now() - t0 < ms) await new Promise(r => setTimeout(r, 300));
        return window._sb || null;
    }

    async function check() {
        if (!navigator.onLine) return;
        const sb = await waitForClient(20000);
        if (!sb || !sb.auth) return;
        let session = null;
        try { session = (await sb.auth.getSession()).data.session; } catch (_) { }
        if (session) {
            const u = emailUser(session.user && session.user.email);
            if (appUsername() && u && u !== appUsername()) forceRelogin('other-user');
            return;
        }
        // No Supabase session: is the database still open (transition) or locked (after step 2)?
        try {
            const { data, error } = await sb.from('patients').select('id').limit(1);
            const { count } = await sb.from('clinic_users').select('id', { count: 'exact', head: true });
            const locked = !!error || ((!data || data.length === 0) && !count);
            if (locked) forceRelogin('security');
        } catch (_) { /* network trouble → leave it */ }
    }

    function listen() {
        const sb = window._sb;
        if (!sb || !sb.auth || listen.done) return;
        listen.done = true;
        sb.auth.onAuthStateChange((event, session) => {
            if (!navigator.onLine) return;
            if (event === 'SIGNED_IN' && session) {
                const u = emailUser(session.user && session.user.email);
                if (appUsername() && u && u !== appUsername()) forceRelogin('other-user');
            }
        });
    }

    window.BD_AUTH_EMAIL = u => String(u || '').trim().toLowerCase() + '@' + AUTH_EMAIL_DOMAIN;

    function start() {
        patchClearSession();
        setTimeout(async () => { await check(); listen(); }, 4000);
        window.addEventListener('online', () => setTimeout(check, 2000));
    }

    if (document.readyState === 'complete') setTimeout(start, 0);
    else window.addEventListener('load', () => setTimeout(start, 0));
})();
