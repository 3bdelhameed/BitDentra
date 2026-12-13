const CACHE_NAME = 'clinic-app-v47';

const LOCAL_FILES = [
    'login.html',
    'index.html',
    'js/core/auth.js',
    'js/core/html_guard.js',
    'js/core/app.js',
    'js/features/dashboard_money.js',
    'manifest.json',
    'js/core/supabase-config.js',
    'js/core/local_db.js',
    'js/features/dental-chart.js',
    'js/offline/startup_preload.js',
    'js/offline/offline_first_patch.js',
    'js/offline/offline_sync_patch.js',
    'js/features/session_payments.js',
    'js/features/doctors_module.js',
    'js/patches/doctors_and_patient_fix.js',
    'js/features/appointments_upgrade.js',
    'js/features/audit_log.js',
    'js/features/tooth_picker.js',
    'js/features/patient_form.js',
    'js/features/payment_update.js',
    'js/patches/fix_undefined_and_refresh.js',
    'js/features/user_management.js',
    'js/offline/offline_profile_fix.js',
    'js/features/procedures_catalog.js',
    'js/features/patient_child_feature.js',
    'js/features/easy_wins.js',
    'js/features/patient_powerups.js',
    'js/patches/profile_header_fix.js',
    'js/features/realistic_teeth.js',
    'js/patches/edit_records_patch.js',
    'js/features/daily_close.js',
    'js/features/wa_reminders.js',
    'js/features/followup_suggest.js',
    'js/features/smart_assistant.js',
    'js/core/auth_guard.js',
    'js/patches/i18n_ar_patch.js',
    'vendor/tailwind.css',
    'vendor/dexie.min.js',
    'vendor/chart.umd.min.js',
    'vendor/fontawesome/css/all.min.css',
    'vendor/fontawesome/webfonts/fa-solid-900.woff2',
    'vendor/fontawesome/webfonts/fa-regular-400.woff2',
    'vendor/fontawesome/webfonts/fa-brands-400.woff2',
    'icon.png',
    'logo.png',
    'logo1.png',
];

const CDN_PATTERNS = [
    'cdn.tailwindcss.com',
    'cdnjs.cloudflare.com',
    'unpkg.com',
    'fonts.googleapis.com',
    'fonts.gstatic.com',
    'cdn.jsdelivr.net',
    'cdn.sheetjs.com',
];

// ── Install ───────────────────────────────────────────────────────
self.addEventListener('install', event => {
    self.skipWaiting();
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache =>
            Promise.allSettled(
                LOCAL_FILES.map(url =>
                    cache.add(url).catch(err =>
                        console.warn('[SW] Could not cache:', url, err.message)
                    )
                )
            )
        )
    );
});

// ── Activate — امسح كل الـ caches القديمة ────────────────────────
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys.filter(k => k !== CACHE_NAME).map(k => {
                    console.log('[SW] Deleting old cache:', k);
                    return caches.delete(k);
                })
            ))
            .then(() => self.clients.claim())
    );
});

// ── Fetch ─────────────────────────────────────────────────────────
self.addEventListener('fetch', event => {
    const { request } = event;
    const url = request.url;
    const requestUrl = new URL(url);

    if (request.method !== 'GET') return;
    if (url.startsWith('chrome-extension://')) return;
    if (url.includes('supabase.co')) return; // never cache API calls

    const isLocal = LOCAL_FILES.some(f => url.endsWith('/' + f) || url.endsWith(f + '?') || url.endsWith(f));
    const isCDN   = CDN_PATTERNS.some(p => url.includes(p));
    const isSameOriginAsset =
        requestUrl.origin === self.location.origin &&
        (request.mode === 'navigate' ||
         ['document', 'script', 'style', 'image', 'font', 'manifest'].includes(request.destination));

    if (isLocal || isSameOriginAsset) {
        // Network-first للـ JS files عشان التحديثات تتحمل فوراً
        // لو النت قطع → fallback للـ cache
        event.respondWith(
            fetch(request)
                .then(res => {
                    if (res && res.status === 200) {
                        // ✅ clone قبل الاستخدام
                        const resClone = res.clone();
                        caches.open(CACHE_NAME).then(c => c.put(request, resClone));
                    }
                    return res;
                })
                .catch(() => caches.match(request))
        );
        return;
    }

    if (isCDN) {
        // Stale-while-revalidate للـ CDN
        event.respondWith(
            caches.open(CACHE_NAME).then(cache =>
                cache.match(request).then(cached => {
                    const fetchPromise = fetch(request).then(res => {
                        if (res && res.status === 200) cache.put(request, res.clone());
                        return res;
                    }).catch(() => cached);
                    return cached || fetchPromise;
                })
            )
        );
        return;
    }

    // Everything else: network with cache fallback
    event.respondWith(
        fetch(request).catch(() => caches.match(request))
    );
});
