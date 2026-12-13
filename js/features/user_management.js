// ══════════════════════════════════════════════════════════════════════
//  user_management.js  v7.5
//  إدارة المستخدمين — Admin Only (Direct Supabase Connection + Real Delete)
// ══════════════════════════════════════════════════════════════════════

(function () {
    'use strict';

    function isAdmin() {
        return (window.clinicAuth ? window.clinicAuth.getCurrentRole() : (sessionStorage.getItem('clinicRole') || '')) === 'admin';
    }

    const ROLE_MAP = {
        admin:     { ar: 'مدير النظام',   en: 'System Admin',   icon: 'fa-shield-halved', color: 'indigo' },
        doctor:    { ar: 'طبيب',           en: 'Doctor',         icon: 'fa-user-doctor',   color: 'blue' },
        reception: { ar: 'استقبال',        en: 'Receptionist',   icon: 'fa-headset',       color: 'emerald' },
    };

    // القوائم القابلة للتخصيص
    const PERMISSIONS_LIST = [
        { id: 'nav-dashboard', labelAr: 'الرئيسية', labelEn: 'Dashboard' },
        { id: 'nav-patients', labelAr: 'المرضى', labelEn: 'Patients' },
        { id: 'nav-appointments', labelAr: 'المواعيد', labelEn: 'Appointments' },
        { id: 'nav-calendar', labelAr: 'التقويم', labelEn: 'Calendar' },
        { id: 'nav-prescriptions', labelAr: 'الوصفات الطبية', labelEn: 'Prescriptions' },
        { id: 'nav-proc-catalog', labelAr: 'قائمة الإجراءات', labelEn: 'Procedures Catalog' },
        { id: 'nav-invoices', labelAr: 'الفواتير', labelEn: 'Invoices' },
        { id: 'nav-expenses', labelAr: 'المصروفات', labelEn: 'Expenses' },
        { id: 'nav-reports', labelAr: 'التقارير والإحصائيات', labelEn: 'Reports' },
        { id: 'nav-inventory', labelAr: 'المخزن', labelEn: 'Inventory' },
        { id: 'nav-lab', labelAr: 'معامل الأسنان', labelEn: 'Lab Orders' },
        { id: 'nav-doctors', labelAr: 'الأطباء والعمولات', labelEn: 'Doctors' },
        { id: 'nav-reminders', labelAr: 'التذكيرات', labelEn: 'Reminders' },
        { id: 'nav-settings', labelAr: 'الإعدادات', labelEn: 'Settings' }
    ];
    PERMISSIONS_LIST.splice(8, 0, { id: 'nav-payables', labelAr: 'الديون', labelEn: 'Payables' });

    let _usersList = [];

    function findKnownUserById(id) {
        const targetId = String(id ?? '');
        return _usersList.find(u => String(u.id) === targetId) || null;
    }

    function readPermissionsPayload(value) {
        if (Array.isArray(value)) return value;
        if (typeof value !== 'string' || !value.trim()) return null;
        try {
            let parsed = JSON.parse(value);
            if (typeof parsed === 'string') parsed = JSON.parse(parsed);   // encoded twice
            return Array.isArray(parsed) ? parsed.map(String) : null;
        } catch (_) {
            return null;
        }
    }

    function parsePermissions(value) {
        return readPermissionsPayload(value) || [];
    }

    function getDefaultPermissionsForRole(role) {
        if (role === 'admin') {
            return PERMISSIONS_LIST.map(p => p.id);
        }

        if (role === 'doctor') {
            return ['nav-dashboard', 'nav-patients', 'nav-appointments', 'nav-calendar', 'nav-prescriptions', 'nav-proc-catalog', 'nav-invoices', 'nav-payables', 'nav-reports'];
        }

        return ['nav-dashboard', 'nav-patients', 'nav-appointments', 'nav-calendar', 'nav-prescriptions', 'nav-proc-catalog', 'nav-invoices'];
    }

    function resolveUserPermissions(user, fallbackRole = '') {
        const role = user?.role || fallbackRole || 'reception';
        if (role === 'admin') return getDefaultPermissionsForRole(role);
        if (user?.permissionsConfigured === false) return getDefaultPermissionsForRole(role);

        const explicitPermissions = readPermissionsPayload(user?.permissions);
        return explicitPermissions !== null ? explicitPermissions : getDefaultPermissionsForRole(role);
    }

    function getCurrentSessionUser() {
        return window.clinicAuth ? window.clinicAuth.getCurrentUser() : null;
    }

    function getCurrentSessionRole() {
        return window.clinicAuth ? window.clinicAuth.getCurrentRole() : (sessionStorage.getItem('clinicRole') || '');
    }

    function applyPermissionsToSidebar(permissionIds) {
        const perms = Array.from(new Set(parsePermissions(permissionIds)));
        const sectionMap = {
            'nav-section-main': ['nav-dashboard', 'nav-patients', 'nav-appointments', 'nav-calendar'],
            'nav-section-clinical': ['nav-prescriptions', 'nav-proc-catalog'],
            'nav-section-finance': ['nav-invoices', 'nav-expenses', 'nav-payables', 'nav-reports'],
            'nav-section-system': ['nav-inventory', 'nav-lab', 'nav-doctors', 'nav-reminders', 'nav-settings'],
        };

        window._currentUserPermissions = perms;

        PERMISSIONS_LIST.forEach(p => {
            const el = document.getElementById(p.id);
            if (el) el.style.display = perms.includes(p.id) ? 'flex' : 'none';
        });

        Object.entries(sectionMap).forEach(([sectionId, linkIds]) => {
            const el = document.getElementById(sectionId);
            if (el) el.style.display = linkIds.some(linkId => perms.includes(linkId)) ? '' : 'none';
        });
    }

    function revealSidebarNav() {
        const skeleton = document.getElementById('sidebarSkeleton');
        const nav = document.getElementById('sidebarNav');
        if (!nav) return;
        nav.style.display = '';
        requestAnimationFrame(() => {
            nav.style.opacity = '1';
            if (skeleton) skeleton.style.opacity = '0';
            setTimeout(() => { if (skeleton) skeleton.style.display = 'none'; }, 250);
        });
    }

    function serializeUserForAudit(user) {
        if (!user || typeof user !== 'object') return null;
        return {
            id: user.id ?? null,
            username: user.username || '',
            name_ar: user.name_ar || '',
            name_en: user.name_en || '',
            role: user.role || '',
            is_active: typeof user.is_active === 'boolean' ? user.is_active : !!user.is_active,
            permissions: parsePermissions(user.permissions),
            created_at: user.created_at || null
        };
    }

    function getUserAuditLabel(user, fallbackUsername = '') {
        const username = user?.username || fallbackUsername || '';
        if (username) return '@' + username;
        return user?.id != null ? '#' + user.id : 'user';
    }

    function getChangedUserFields(beforeUser, afterUser) {
        const before = serializeUserForAudit(beforeUser) || {};
        const after = serializeUserForAudit(afterUser) || {};
        return ['username', 'name_ar', 'name_en', 'role', 'is_active', 'permissions']
            .filter(key => JSON.stringify(before[key]) !== JSON.stringify(after[key]));
    }

    async function logUserAudit(actionType, options) {
        if (typeof window.auditLogEvent !== 'function') return;
        try {
            await window.auditLogEvent(actionType, Object.assign({
                entityTable: 'clinic_users'
            }, options || {}));
        } catch (err) {
            console.warn('[Audit] clinic_users log failed:', err?.message || err);
        }
    }

    function injectUI() {
        const lang = localStorage.getItem('clinicLang') || 'ar';
        const menuLabel = lang === 'ar' ? 'إدارة المستخدمين' : 'User Management';

        // ── 1. Nav item ───────────────────────────────────────────────
        const navSettings = document.getElementById('nav-settings');
        if (navSettings && isAdmin() && !document.getElementById('nav-users')) {
            navSettings.insertAdjacentHTML('afterend', `
            <a onclick="switchView('users')" id="nav-users" class="sidebar-link">
                <i class="fa-solid fa-users-gear"></i>
                <span class="nav-label" id="navUsersLabel">${menuLabel}</span>
            </a>`);
        }

        // ── 2. View Section ────────────────────────────────────────────
        if (!document.getElementById('usersView')) {
            const mainArea = document.getElementById('mainArea') || document.querySelector('main');
            
            const viewHTML = `
            <div class="view-section h-full overflow-y-auto p-5" id="usersView">
                
                <!-- Header -->
                <div class="flex flex-wrap justify-between items-center mb-4 gap-3">
                    <h2 class="text-xl font-bold flex items-center gap-2" id="usersMainTitle">
                        <i class="fa-solid fa-users-gear text-indigo-500"></i> إدارة المستخدمين والصلاحيات
                    </h2>
                    <div class="flex gap-2 items-center">
                        <div class="search-box">
                            <i class="fa-solid fa-magnifying-glass text-xs"></i>
                            <input type="text" id="usersSearchInput" onkeyup="window.filterUsers()" 
                                placeholder="بحث باسم المستخدم أو الدخول..." 
                                class="border border-gray-200 rounded-xl text-sm py-2 px-3 w-56" style="padding-left:36px; padding-right:16px;">
                        </div>
                        <button onclick="window.openUserModal()" class="btn" style="background:#4f46e5;color:white;" id="btnNewUser">
                            <i class="fa-solid fa-user-plus"></i> مستخدم جديد
                        </button>
                    </div>
                </div>

                <!-- KPIs Cards -->
                <div class="grid grid-cols-3 gap-3 mb-4">
                    <div class="stat-card">
                        <div>
                            <p class="text-xs text-gray-400">إجمالي الحسابات</p>
                            <h3 class="text-xl font-bold text-gray-800" id="umKpiTotal">0</h3>
                        </div>
                        <div class="w-9 h-9 bg-gray-50 text-gray-500 rounded-xl flex items-center justify-center"><i class="fa-solid fa-users"></i></div>
                    </div>
                    <div class="stat-card">
                        <div>
                            <p class="text-xs text-green-500 font-semibold">حسابات نشطة</p>
                            <h3 class="text-xl font-bold text-green-600" id="umKpiActive">0</h3>
                        </div>
                        <div class="w-9 h-9 bg-green-50 text-green-500 rounded-xl flex items-center justify-center"><i class="fa-solid fa-user-check"></i></div>
                    </div>
                    <div class="stat-card">
                        <div>
                            <p class="text-xs text-indigo-400 font-semibold">مديري النظام</p>
                            <h3 class="text-xl font-bold text-indigo-500" id="umKpiAdmins">0</h3>
                        </div>
                        <div class="w-9 h-9 bg-indigo-50 text-indigo-500 rounded-xl flex items-center justify-center"><i class="fa-solid fa-shield-halved"></i></div>
                    </div>
                </div>

                <!-- Loader -->
                <div id="usersLoader" class="hidden text-center py-12">
                    <i class="fa-solid fa-circle-notch fa-spin text-3xl text-blue-500"></i>
                    <p class="text-sm text-gray-400 mt-2">جاري تحميل المستخدمين...</p>
                </div>

                <!-- Table -->
                <div class="bg-white rounded-xl border border-gray-100 overflow-hidden" id="usersTableContainer">
                    <table class="w-full text-sm text-start">
                        <thead>
                            <tr class="bg-gray-50 text-gray-400 text-xs uppercase border-b border-gray-100">
                                <th class="text-start px-4 py-3">المستخدم</th>
                                <th class="text-start px-4 py-3">اسم الدخول</th>
                                <th class="text-center px-4 py-3">الصلاحية</th>
                                <th class="text-center px-4 py-3">الحالة</th>
                                <th class="text-center px-4 py-3">تاريخ السجل</th>
                                <th class="text-center px-4 py-3">إجراءات</th>
                            </tr>
                        </thead>
                        <tbody id="usersTableBody"></tbody>
                    </table>
                    <div id="usersEmptyState" class="hidden text-center py-16 text-gray-400">
                        <i class="fa-solid fa-users-slash text-4xl mb-3 opacity-30"></i>
                        <p class="text-sm font-medium">لا يوجد مستخدمين مسجلين</p>
                    </div>
                </div>
            </div>
            `;
            
            // حقن الشاشة
            const container = mainArea.querySelector('.flex-1.relative') || mainArea;
            container.insertAdjacentHTML('beforeend', viewHTML);

            // إنشاء قائمة الصلاحيات للـ Modal
            const permissionsHtml = PERMISSIONS_LIST.map(p => `
                <label class="flex items-center gap-2 p-2 border border-gray-100 rounded-lg hover:bg-slate-50 cursor-pointer">
                    <input type="checkbox" class="user-permission-cb accent-indigo-600 w-4 h-4" value="${p.id}">
                    <span class="text-xs font-semibold text-gray-700">${lang === 'ar' ? p.labelAr : p.labelEn}</span>
                </label>
            `).join('');

            // حقن النافذة المنبثقة (Modal)
            document.body.insertAdjacentHTML('beforeend', `
            <div id="userModal" class="modal-base">
                <div class="modal-box max-w-lg">
                    <div class="flex justify-between items-center mb-5 border-b pb-3">
                        <h3 class="text-lg font-bold" id="userModalTitle"><i class="fa-solid fa-user-plus text-indigo-500 mr-2"></i>مستخدم جديد</h3>
                        <button onclick="closeModal('userModal')" class="text-gray-300 hover:text-red-400 text-xl w-7 h-7 flex items-center justify-center">
                            <i class="fa-solid fa-xmark"></i>
                        </button>
                    </div>
                    <form id="userForm" onsubmit="window.saveUser(event)" class="space-y-3">
                        <input type="hidden" id="userId">
                        
                        <div class="grid grid-cols-2 gap-3">
                            <div>
                                <label class="text-xs font-semibold text-gray-500 block mb-1">الاسم بالعربي</label>
                                <input type="text" id="userNameAr" class="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm" placeholder="الاسم الظاهر">
                            </div>
                            <div>
                                <label class="text-xs font-semibold text-gray-500 block mb-1">الاسم بالإنجليزي</label>
                                <input type="text" id="userNameEn" class="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm" placeholder="Display Name" dir="ltr">
                            </div>
                        </div>

                        <div class="grid grid-cols-2 gap-3">
                            <div>
                                <label class="text-xs font-semibold text-gray-500 block mb-1">اسم الدخول (Username) *</label>
                                <input type="text" id="userUsername" required class="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-semibold" placeholder="ahmed99" dir="ltr">
                            </div>
                            <div>
                                <label class="text-xs font-semibold text-gray-500 block mb-1" id="userPasswordLabel">كلمة المرور (6 حروف على الأقل)</label>
                                <input type="password" id="userPassword" minlength="6" class="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-semibold" placeholder="سيبها فاضية لو مش عايز تغيّرها" dir="ltr" autocomplete="new-password">
                            </div>
                        </div>

                        <div>
                            <label class="text-xs font-semibold text-gray-500 block mb-1">الدور الأساسي *</label>
                            <select id="userRole" class="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm" onchange="window.setDefaultPermissions()">
                                <option value="doctor">طبيب (Doctor)</option>
                                <option value="reception">موظف استقبال (Receptionist)</option>
                                <option value="admin">مدير نظام (Admin)</option>
                            </select>
                        </div>

                        <div class="mt-4 border-t border-gray-100 pt-3">
                            <label class="text-xs font-bold text-gray-800 flex items-center gap-2 mb-2">
                                <i class="fa-solid fa-user-lock text-indigo-500"></i> الصلاحيات المخصصة (الشاشات المسموحة)
                            </label>
                            <div class="grid grid-cols-2 gap-2 max-h-32 overflow-y-auto p-1" id="userPermissionsContainer">
                                ${permissionsHtml}
                            </div>
                        </div>

                        <div class="bg-slate-50 border border-gray-100 rounded-xl p-3 flex items-center gap-3 mt-3">
                            <input type="checkbox" id="userActive" checked class="w-4 h-4 accent-indigo-600">
                            <label for="userActive" class="text-sm font-semibold text-gray-700 cursor-pointer">الحساب نشط ويُسمح له بالدخول</label>
                        </div>

                        <div class="flex gap-2 mt-4 pt-4 border-t border-gray-100">
                            <button type="button" onclick="closeModal('userModal')" class="btn btn-gray flex-1 justify-center py-2.5">إلغاء</button>
                            <button type="submit" id="userSaveBtn" class="btn flex-1 justify-center py-2.5" style="background:#4f46e5;color:white;">
                                <i class="fa-solid fa-save mr-2"></i> حفظ المستخدم
                            </button>
                        </div>
                    </form>
                </div>
            </div>
            `);
        }
    }

    // ── 3. Logic ───────────────────────────────────────────────────
    window.loadUsersView = async function () {
        if (!isAdmin()) return;
        const loader = document.getElementById('usersLoader');
        const tableContainer = document.getElementById('usersTableContainer');
        
        loader.classList.remove('hidden');
        tableContainer.style.display = 'none';

        try {
            if (!navigator.onLine) throw new Error('لا يوجد اتصال بالإنترنت.');

            // ✅ جلب البيانات مباشرة من السيرفر لضمان أننا نرى النسخة الحقيقية وليس الكاش
            const { data, error } = await window._sb.from('clinic_users').select('id, username, name_ar, name_en, role, is_active, permissions, created_at').order('created_at', { ascending: true });
            
            if (error) throw error;
            _usersList = data || [];
            await loadLoginStatus();
            
            // تحديث الإحصائيات العلوية
            const activeCount = _usersList.filter(u => u.is_active).length;
            const adminCount  = _usersList.filter(u => u.role === 'admin').length;
            document.getElementById('umKpiTotal').innerText = _usersList.length;
            document.getElementById('umKpiActive').innerText = activeCount;
            document.getElementById('umKpiAdmins').innerText = adminCount;

            window.renderUsers(_usersList);
        } catch (e) {
            console.error('Error loading users:', e);
            if (typeof showToast === 'function') showToast('خطأ في تحميل المستخدمين: ' + (e.message || ''), 'error');
        } finally {
            loader.classList.add('hidden');
            tableContainer.style.display = 'block';
        }
    };

    window.filterUsers = function () {
        const q = (document.getElementById('usersSearchInput')?.value || '').toLowerCase().trim();
        if (!q) {
            window.renderUsers(_usersList);
            return;
        }
        const filtered = _usersList.filter(u => {
            const rl = ROLE_MAP[u.role] || ROLE_MAP['reception'];
            return (
                (u.username  || '').toLowerCase().includes(q) ||
                (u.name_ar   || '').toLowerCase().includes(q) ||
                (u.name_en   || '').toLowerCase().includes(q) ||
                (rl.ar       || '').toLowerCase().includes(q) ||
                (rl.en       || '').toLowerCase().includes(q)
            );
        });
        window.renderUsers(filtered);
    };

    window.renderUsers = function (users) {
        const tbody = document.getElementById('usersTableBody');
        const empty = document.getElementById('usersEmptyState');
        const lang = localStorage.getItem('clinicLang') || 'ar';
        const esc = window.escapeHtml || ((value) => String(value ?? ''));
        
        if (!users.length) {
            tbody.innerHTML = '';
            empty.classList.remove('hidden');
            return;
        }
        empty.classList.add('hidden');

        tbody.innerHTML = users.map(u => {
            const rl = ROLE_MAP[u.role] || ROLE_MAP['reception'];
            const name = u.name_ar || u.name_en || u.username;
            const safeName = esc(name);
            const safeUsername = esc(u.username || '');
            const roleName = lang === 'ar' ? rl.ar : rl.en;
            
            const activeHtml = u.is_active 
                ? `<span class="badge" style="background:#f0fdf4;color:#16a34a;"><i class="fa-solid fa-check mr-1"></i> ${lang === 'ar' ? 'نشط' : 'Active'}</span>`
                : `<span class="badge" style="background:#fef2f2;color:#ef4444;"><i class="fa-solid fa-xmark mr-1"></i> ${lang === 'ar' ? 'موقوف' : 'Suspended'}</span>`;

            const roleBadge = `<span class="badge" style="background:var(--tw-colors-${rl.color}-50,#eff6ff);color:var(--tw-colors-${rl.color}-600,#2563eb);border:1px solid var(--tw-colors-${rl.color}-100,#dbeafe);"><i class="fa-solid ${rl.icon} mr-1"></i> ${roleName}</span>`;

            // تجهيز التاريخ للظهور بشكل أنيق
            let dateHtml = '<span class="text-gray-400">—</span>';
            if (u.created_at) {
                const dateObj = new Date(u.created_at);
                const dateStr = dateObj.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric' });
                const timeStr = dateObj.toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' });
                dateHtml = `<div class="text-xs text-gray-600 font-medium">${dateStr}</div><div class="text-[10px] text-gray-400">${timeStr}</div>`;
            }

            return `
            <tr class="border-b border-gray-50 hover:bg-slate-50 transition-colors">
                <td class="px-4 py-3">
                    <div class="flex items-center gap-3">
                        <div class="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm shadow-sm" style="background:var(--tw-colors-${rl.color}-100,#dbeafe); color:var(--tw-colors-${rl.color}-600,#2563eb);">
                            ${esc(name.charAt(0).toUpperCase())}
                        </div>
                        <div class="font-semibold text-gray-800 text-sm">${safeName}</div>
                    </div>
                </td>
                <td class="px-4 py-3 text-gray-500 font-mono text-sm" dir="ltr">@${safeUsername}${
                    _loginStatus.size && _loginStatus.get(String(u.username || '').toLowerCase()) === false
                        ? `<div class="text-[10px] font-sans text-amber-600" dir="rtl"><i class="fa-solid fa-triangle-exclamation"></i> ${lang === 'ar' ? 'مالوش حساب دخول — عدّله وحط كلمة سر' : 'No login yet — edit and set a password'}</div>` : ''
                }</td>
                <td class="px-4 py-3 text-center">${roleBadge}</td>
                <td class="px-4 py-3 text-center">${activeHtml}</td>
                <td class="px-4 py-3 text-center">${dateHtml}</td>
                <td class="px-4 py-3 text-center">
                    <div class="flex gap-1 justify-center">
                        <button onclick="window.openUserModal('${u.id}')" class="btn btn-outline text-xs px-2 py-1"><i class="fa-solid fa-pen"></i></button>
                        <button onclick="window.deleteUser(${esc(JSON.stringify(u.id))}, ${esc(JSON.stringify(u.username || ''))})" class="btn text-xs px-2 py-1" style="background:#fef2f2;color:#ef4444;border:1px solid #fecaca;"><i class="fa-solid fa-trash"></i></button>
                    </div>
                </td>
            </tr>`;
        }).join('');
    };

    /* [cleanup] removed unused earlier copy of setDefaultPermissions() — the active version is defined further below */

    window.openUserModal = function (id = null) {
        const form = document.getElementById('userForm');
        const title = document.getElementById('userModalTitle');
        const lang = localStorage.getItem('clinicLang') || 'ar';
        const esc = window.escapeHtml || ((value) => String(value ?? ''));
        
        form.reset();
        document.getElementById('userId').value = '';
        title.innerHTML = `<i class="fa-solid fa-user-plus text-indigo-500 mr-2"></i> ${lang === 'ar' ? 'إضافة مستخدم' : 'New User'}`;

        if (id) {
            const u = _usersList.find(x => String(x.id) === String(id));
            if (u) {
                document.getElementById('userId').value = u.id;
                document.getElementById('userUsername').value = u.username;
                document.getElementById('userPassword').value = '';
                document.getElementById('userNameAr').value = u.name_ar || '';
                document.getElementById('userNameEn').value = u.name_en || '';
                document.getElementById('userRole').value = u.role;
                document.getElementById('userActive').checked = u.is_active;
                
                // saved permissions may come back as a JSON text or as a real list (jsonb column) —
                // read both; fall back to the role defaults only when nothing was ever saved
                const userPerms = readPermissionsPayload(u.permissions);
                const checkboxes = document.querySelectorAll('.user-permission-cb');
                if (userPerms !== null) {
                    checkboxes.forEach(cb => { cb.checked = userPerms.includes(cb.value); });
                } else {
                    window.setDefaultPermissions();
                }

                title.innerHTML = `<i class="fa-solid fa-user-pen text-indigo-500 mr-2"></i> ${lang === 'ar' ? 'تعديل الحساب:' : 'Edit Account:'} <span class="font-mono text-sm ml-1">@${esc(u.username)}</span>`;
            }
        } else {
            window.setDefaultPermissions();
        }
        
        if (typeof openModal === 'function') openModal('userModal');
        else document.getElementById('userModal')?.classList.add('open');
    };

    // ── Login accounts (Supabase Auth) managed from the website ─────────
    //  needs database/security/04_users_from_website.sql (run once in Supabase)
    const LOGIN_ERRORS = {
        ADMIN_ONLY: 'لازم تكون داخل بحساب مدير. اعمل تسجيل خروج وادخل تاني بحساب المدير.',
        PASSWORD_TOO_SHORT: 'كلمة السر لازم تكون 6 حروف أو أرقام على الأقل.',
        BAD_USERNAME: 'اسم الدخول لازم يكون حروف إنجليزي وأرقام بس (ممكن . _ -) من غير مسافات.',
        USERNAME_TAKEN: 'اسم الدخول ده مستخدم قبل كده.',
        CANNOT_DELETE_SELF: 'مينفعش تمسح حسابك انت.'
    };
    function isMissingRpc(err) {
        const m = String(err?.message || '') + ' ' + String(err?.code || '');
        return /PGRST202|42883|Could not find the function|does not exist/i.test(m);
    }
    function readableError(err) {
        const m = String(err?.message || err || '');
        for (const k of Object.keys(LOGIN_ERRORS)) if (m.includes(k)) return LOGIN_ERRORS[k];
        if (/PGRST116|0 rows|row-level security|permission denied|42501/i.test(m + ' ' + (err?.code || '')))
            return 'مفيش صلاحية للحفظ. اتأكد إنك داخل بحساب مدير (اعمل تسجيل خروج وادخل تاني).';
        return m;
    }
    async function hasAuthSession() {
        try { const { data } = await window._sb.auth.getSession(); return !!data?.session; } catch (_) { return false; }
    }
    // returns: 'created' | 'updated' | 'renamed' | 'unchanged' | 'no_login' | 'manual' (SQL not installed)
    async function syncLogin(username, password, oldUsername) {
        const { data, error } = await window._sb.rpc('bd_admin_sync_login', {
            p_username: username, p_password: password || null, p_old_username: oldUsername || null
        });
        if (error) {
            if (isMissingRpc(error)) return 'manual';
            throw error;
        }
        return data;
    }
    async function loginRpcInstalled() {
        try {
            const { error } = await window._sb.rpc('bd_logins_status');
            return !error || !isMissingRpc(error);
        } catch (_) { return false; }
    }
    let _loginStatus = new Map();   // username → has login
    async function loadLoginStatus() {
        _loginStatus = new Map();
        try {
            const { data, error } = await window._sb.rpc('bd_logins_status');
            if (!error && Array.isArray(data)) data.forEach(r => _loginStatus.set(String(r.username).toLowerCase(), !!r.has_login));
        } catch (_) {}
    }

    window.saveUser = async function (e) {
        e.preventDefault();
        const btn = document.getElementById('userSaveBtn');
        const origHtml = btn.innerHTML;
        btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1"></i> جاري الحفظ...`;
        btn.disabled = true;

        const id = document.getElementById('userId').value;
        const beforeUser = id ? serializeUserForAudit(findKnownUserById(id)) : null;
        
        const selectedPerms = [];
        document.querySelectorAll('.user-permission-cb:checked').forEach(cb => {
            selectedPerms.push(cb.value);
        });

        const rawPassword = document.getElementById('userPassword').value.trim();
        const data = {
            username: document.getElementById('userUsername').value.trim(),
            name_ar: document.getElementById('userNameAr').value.trim(),
            name_en: document.getElementById('userNameEn').value.trim(),
            role: document.getElementById('userRole').value,
            is_active: document.getElementById('userActive').checked,
            permissions: JSON.stringify(selectedPerms)
        };

        const oldUsername = id ? (findKnownUserById(id)?.username || '') : '';
        try {
            if (!navigator.onLine) throw new Error('لا يوجد اتصال بالإنترنت.');
            if (!/^[A-Za-z0-9._-]+$/.test(data.username)) throw new Error(LOGIN_ERRORS.BAD_USERNAME);
            if (!id && !rawPassword) throw new Error('اكتب كلمة سر للمستخدم الجديد عشان يقدر يدخل.');
            if (rawPassword && rawPassword.length < 6) throw new Error(LOGIN_ERRORS.PASSWORD_TOO_SHORT);
            // Two login systems:
            //  • NEW (Supabase Auth, after database/security steps): the admin has an Auth session →
            //    the password goes to Supabase Auth only (bd_admin_sync_login), never to clinic_users.
            //  • OLD (security steps not run yet): staff log in with the hashed password stored in
            //    clinic_users → keep storing it there (hashed, PBKDF2) so new accounts / new passwords work.
            let authMode = await hasAuthSession();
            // signed in the new way but SQL step 04 not installed → the website can't create the
            // Auth login, so keep the old (hashed) password too: the login page accepts it as a fallback.
            if (authMode && !(await loginRpcInstalled())) authMode = false;
            if (!authMode && rawPassword) {
                if (!window.clinicAuth || typeof window.clinicAuth.hashPassword !== 'function') throw new Error('تعذر تشفير كلمة السر');
                data.password = await window.clinicAuth.hashPassword(rawPassword);
            }

            if (id) {
                const parsedId = isNaN(Number(id)) ? id : Number(id);
                // ✅ الحفظ المباشر في السيرفر
                const { data: savedUser, error } = await window._sb
                    .from('clinic_users')
                    .update(data)
                    .eq('id', parsedId)
                    .select('id, username, name_ar, name_en, role, is_active, permissions, created_at')
                    .single();
                if (error) throw error;
                await logUserAudit('update', {
                    entityId: savedUser.id,
                    entityLabel: getUserAuditLabel(savedUser, data.username),
                    summary: `Updated user ${getUserAuditLabel(savedUser, data.username)}`,
                    details: {
                        before: beforeUser,
                        after: serializeUserForAudit(savedUser),
                        changed_fields: getChangedUserFields(beforeUser, savedUser)
                    }
                });
                if (typeof showToast === 'function') showToast('تم تعديل البيانات بنجاح', 'success');
            } else {
                // ✅ الحفظ المباشر في السيرفر
                const { data: savedUser, error } = await window._sb
                    .from('clinic_users')
                    .insert(data)
                    .select('id, username, name_ar, name_en, role, is_active, permissions, created_at')
                    .single();
                if (error) throw error;
                await logUserAudit('insert', {
                    entityId: savedUser.id,
                    entityLabel: getUserAuditLabel(savedUser, data.username),
                    summary: `Created user ${getUserAuditLabel(savedUser, data.username)}`,
                    details: {
                        after: serializeUserForAudit(savedUser)
                    }
                });
                if (typeof showToast === 'function') showToast('تم إضافة المستخدم', 'success');
            }
            // login account: create it / change its password / follow a rename
            if (!authMode) {
                if (rawPassword && typeof showToast === 'function') showToast(id ? 'تم تغيير كلمة السر ✓' : 'تم إنشاء الحساب ✓ — يقدر يدخل دلوقتي', 'success');
            } else if (!id || rawPassword || (oldUsername && oldUsername !== data.username)) {
                let res;
                try { res = await syncLogin(data.username, rawPassword, oldUsername); }
                catch (loginErr) {
                    throw new Error('اتحفظت البيانات، بس حساب الدخول ماتعملش: ' + readableError(loginErr));
                }
                if (res === 'manual') {
                    // SQL step 04 isn't installed yet → old manual steps
                    setTimeout(() => window.showAuthAccountHelp && window.showAuthAccountHelp(data.username, !id, rawPassword), 300);
                } else if (res === 'created') {
                    if (typeof showToast === 'function') showToast('تم إنشاء حساب الدخول ✓ — يقدر يدخل دلوقتي', 'success');
                } else if (res === 'updated') {
                    if (typeof showToast === 'function') showToast('تم تغيير كلمة السر ✓', 'success');
                } else if (res === 'renamed') {
                    if (typeof showToast === 'function') showToast('تم تغيير اسم الدخول ✓', 'success');
                } else if (res === 'no_login') {
                    if (typeof showToast === 'function') showToast('المستخدم ده مالوش حساب دخول — اكتب كلمة سر واحفظ', 'warning');
                }
            }
            if (typeof closeModal === 'function') closeModal('userModal');
            else document.getElementById('userModal')?.classList.remove('open');
            
            // تحديث القائمة
            window.loadUsersView();
            
        } catch (err) {
            console.error(err);
            if (typeof showToast === 'function') showToast('خطأ: ' + readableError(err), 'error');
            else alert('خطأ أثناء الحفظ');
        } finally {
            btn.innerHTML = origHtml;
            btn.disabled = false;
        }
    };

    // ── الحذف الجذري والأكيد ───────────────────
    // ── How to create / reset the login account (Supabase Auth) ───────────
    window.showAuthAccountHelp = function (username, isNew, typedPassword) {
        const email = (window.BD_AUTH_EMAIL ? window.BD_AUTH_EMAIL(username) : String(username).toLowerCase() + '@bitdentra.local');
        const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        let m = document.getElementById('authHelpModal');
        if (!m) { m = document.createElement('div'); m.id = 'authHelpModal'; m.className = 'modal-base'; document.body.appendChild(m); }
        m.innerHTML = `
        <div class="modal-box max-w-md" dir="rtl">
            <div class="flex justify-between items-center mb-3 border-b pb-3">
                <h3 class="text-lg font-bold">🔐 ${isNew ? 'إنشاء حساب الدخول' : 'تغيير كلمة السر'}</h3>
                <button type="button" onclick="closeModal('authHelpModal')" class="text-gray-300 hover:text-red-400 text-xl w-7 h-7 flex items-center justify-center"><i class="fa-solid fa-xmark"></i></button>
            </div>
            <div style="font-size:13px;line-height:1.9;color:#334155">
                كلمات السر بقت محفوظة في <b>Supabase Auth</b> بس (أأمن). اعمل الخطوة دي مرة واحدة:
                <ol style="margin:8px 18px 8px 0;list-style:decimal">
                    <li>افتح <b>supabase.com</b> ← مشروع العيادة ← <b>Authentication</b> ← <b>Users</b></li>
                    ${isNew
                        ? '<li>اضغط <b>Add user</b> ← <b>Create new user</b></li><li>الإيميل: <b>انسخه من تحت</b> — وكلمة السر: اللي تختارها للمستخدم</li><li>علّم على <b>Auto Confirm User</b> واضغط Create</li>'
                        : '<li>دوّر على الإيميل اللي تحت ← اضغط على المستخدم ← <b>Reset password</b> أو حط كلمة سر جديدة</li>'}
                </ol>
                <div style="display:flex;gap:6px;align-items:center;background:#f1f5f9;border-radius:10px;padding:8px 10px;direction:ltr">
                    <code style="flex:1;font-size:13px;font-weight:700">${esc(email)}</code>
                    <button type="button" id="authHelpCopy" class="btn btn-outline text-xs">Copy</button>
                </div>
                <p style="font-size:11.5px;color:#64748b;margin-top:8px">المستخدم هيدخل باسم المستخدم <b>${esc(username)}</b> عادي — مش محتاج يعرف الإيميل.</p>
            </div>
        </div>`;
        m.querySelector('#authHelpCopy').onclick = async () => { try { await navigator.clipboard.writeText(email); if (window.showToast) showToast('تم النسخ ✓'); } catch (_) { window.prompt('Copy:', email); } };
        if (typeof openModal === 'function') openModal('authHelpModal'); else m.classList.add('open');
    };

    window.deleteUser = async function (id, username) {
        if (!navigator.onLine) {
            alert('عذراً، يجب أن تكون متصلاً بالإنترنت لحذف المستخدمين.');
            return;
        }

        if (!confirm(`تحذير: هل أنت متأكد من حذف حساب "${username}" نهائياً؟\nهذا الإجراء لا يمكن التراجع عنه.`)) return;
        
        try {
            if (typeof showToast === 'function') showToast('جاري الحذف...', 'info');

            // تحويل الـ ID لنوع Number إذا كان رقماً
            const parsedId = isNaN(Number(id)) ? id : Number(id);
            const beforeUser = serializeUserForAudit(findKnownUserById(parsedId) || { id: parsedId, username });
            
            console.log('[DeleteUser] Attempting to delete ID:', parsedId);
            
            // ✅ الاتصال المباشر بقاعدة البيانات (بمرور dbDelete المحلي) والتأكد عبر select()
            const { data, error } = await window._sb
                .from('clinic_users')
                .delete()
                .eq('id', parsedId)
                .select(); // للتحقق من أنه مسح حاجة فعلاً
            
            if (error) {
                 // التقاط خطأ ارتباط البيانات (Foreign Key Constraint)
                if (error.code === '23503' || (error.message && error.message.toLowerCase().includes('foreign key'))) {
                    console.warn('[DeleteUser] Foreign key constraint. Soft deleting instead...');
                    
                    // إيقاف إجباري للحساب بدلاً من حذفه
                    const { data: updData, error: updErr } = await window._sb
                        .from('clinic_users')
                        .update({ is_active: false })
                        .eq('id', parsedId)
                        .select();
                        
                    if (updErr) throw updErr;
                    if (!updData || updData.length === 0) throw new Error('فشل إيقاف الحساب.');
                    
                    const deactivatedUser = serializeUserForAudit(updData[0]);
                    await logUserAudit('update', {
                        entityId: parsedId,
                        entityLabel: getUserAuditLabel(deactivatedUser, username),
                        summary: `Deactivated user ${getUserAuditLabel(deactivatedUser, username)}`,
                        details: {
                            before: beforeUser,
                            after: deactivatedUser,
                            changed_fields: getChangedUserFields(beforeUser, deactivatedUser)
                        }
                    });

                    if (typeof showToast === 'function') {
                        showToast('تم إيقاف الحساب بدلاً من حذفه، لوجود عمليات مسجلة باسمه (فواتير/كشوفات)', 'warning');
                    } else {
                        alert('تم إيقاف الحساب لوجود عمليات مسجلة باسمه');
                    }
                } else {
                    throw error; // رمي أي خطأ آخر
                }
            } else if (!data || data.length === 0) {
                // النظام قال أنه نفذ الأمر بس مفيش صفوف اتمسحت! 
                throw new Error('لم يتم الحذف! قد يكون هناك مشكلة في صلاحيات (RLS Policy) في قاعدة البيانات.');
            } else {
                console.log('[DeleteUser] Delete successful', data);
                const deletedUser = serializeUserForAudit((data && data[0]) || beforeUser || { id: parsedId, username });
                await logUserAudit('delete', {
                    entityId: parsedId,
                    entityLabel: getUserAuditLabel(deletedUser, username),
                    summary: `Deleted user ${getUserAuditLabel(deletedUser, username)}`,
                    details: {
                        before: deletedUser
                    }
                });
                try {
                    const { error: delLoginErr } = await window._sb.rpc('bd_admin_delete_login', { p_username: username });
                    if (delLoginErr && !isMissingRpc(delLoginErr)) console.warn('[DeleteUser] login not removed:', delLoginErr.message);
                } catch (_) {}
                if (typeof showToast === 'function') showToast('تم حذف الحساب بنجاح', 'success');
            }
            
            // إعادة تحميل القائمة من السيرفر مباشرة لتحديث الواجهة
            window.loadUsersView();
            
        } catch (err) {
            console.error('[DeleteUser] Error:', err);
            if (typeof showToast === 'function') {
                showToast('حدث خطأ أثناء الحذف: ' + readableError(err), 'error');
            } else {
                alert('خطأ: ' + err.message);
            }
        }
    };

    // ── 4. UI Patches & Integration ──────────────────────────────────
    function patchSwitchView() {
        const _orig = window.switchView;
        if (!_orig || _orig._umPatched) return;
        window.switchView = function (viewName) {
            _orig(viewName);
            
            const usersView = document.getElementById('usersView');
            if (usersView) {
                if (viewName === 'users') {
                    usersView.style.display = 'block';
                    const searchInput = document.getElementById('usersSearchInput');
                    if (searchInput) searchInput.value = '';
                    window.loadUsersView();
                    
                    const lang = localStorage.getItem('clinicLang') || 'ar';
                    document.getElementById('headerTitle').innerText = lang === 'ar' ? 'إدارة المستخدمين' : 'User Management';
                } else {
                    usersView.style.display = 'none';
                }
            }
        };
        window.switchView._umPatched = true;
    }
    
    // دعم تغيير اللغة بشكل فوري
    function patchLanguageToggle() {
        const origSwitchLang = window.switchLang;
        if (typeof origSwitchLang === 'function') {
            window.switchLang = function(lang) {
                origSwitchLang(lang);
                const label = document.getElementById('navUsersLabel');
                if (label) label.textContent = lang === 'ar' ? 'إدارة المستخدمين' : 'User Management';
                
                const title = document.getElementById('headerTitle');
                if (title && document.getElementById('usersView')?.style.display === 'block') {
                    title.textContent = lang === 'ar' ? 'إدارة المستخدمين' : 'User Management';
                }
                
                if (document.getElementById('usersView')?.style.display === 'block') {
                    window.loadUsersView();
                }
            };
        }
    }

    // إخفاء القوائم بناءً على الصلاحيات المحفوظة لليوزر الحالي
    /* [cleanup] removed unused earlier copy of applyUserPermissions() — the active version is defined further below */

    // ── INIT ──────────────────────────────────────────────────────────
    window.setDefaultPermissions = function() {
        const role = document.getElementById('userRole').value;
        const checkboxes = document.querySelectorAll('.user-permission-cb');
        const defaultPerms = getDefaultPermissionsForRole(role);

        checkboxes.forEach(cb => {
            cb.checked = defaultPerms.includes(cb.value);
        });
    };

    window.applyUserPermissions = async function() {
        const role = getCurrentSessionRole();
        const username = window.clinicAuth ? window.clinicAuth.getCurrentUsername() : sessionStorage.getItem('clinicUsername');
        const sessionUser = getCurrentSessionUser();
        const initialPermissions = resolveUserPermissions(
            sessionUser ? {
                role: sessionUser.role,
                permissions: sessionUser.permissions,
                permissionsConfigured: sessionUser.permissionsConfigured
            } : null,
            role
        );

        applyPermissionsToSidebar(initialPermissions);
        revealSidebarNav();

        if (role === 'admin' || !username) {
            return;
        }

        try {
            const data = await window.dbGetAll('clinic_users');
            const currentUser = data.find(u => u.username === username);
            if (!currentUser) return;

            const resolvedPermissions = resolveUserPermissions(currentUser, currentUser.role || role);
            applyPermissionsToSidebar(resolvedPermissions);

            if (window.clinicAuth) {
                const liveUser = window.clinicAuth.getCurrentUser();
                if (liveUser) {
                    const lang = localStorage.getItem('clinicLang') || 'ar';
                    window.clinicAuth.setSession(window.clinicAuth.buildSessionUser({
                        ...liveUser,
                        ...currentUser,
                        permissions: resolvedPermissions
                    }, lang));
                    if (typeof window.applyRoleUI === 'function') window.applyRoleUI(); // header name/role
                }
            } else {
                sessionStorage.setItem('clinicPermissions', JSON.stringify(resolvedPermissions));
            }
        } catch (e) {
            console.error('[Permissions] Error:', e);
        } finally {
            revealSidebarNav();
        }
    };

    async function init() {
        let tries = 0;
        while (!window.openModal && tries < 50) {
            await new Promise(r => setTimeout(r, 100));
            tries++;
        }
        injectUI();
        patchSwitchView();
        patchLanguageToggle();
        
        window.applyUserPermissions();
        setTimeout(window.applyUserPermissions, 1500);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
