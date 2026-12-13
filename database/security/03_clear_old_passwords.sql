-- ══════════════════════════════════════════════════════════════════
--  BitDentra — Security step 3: remove the old passwords
--  بعد الخطوة 2 بكام يوم ومافيش مشاكل: كلمات السر بقت في Supabase Auth،
--  فالعمود القديم مالوش لازمة (وكانت مكشوفة قبل كده).
-- ══════════════════════════════════════════════════════════════════
update public.clinic_users set password = null;
select username, password is null as cleared from public.clinic_users order by username;
