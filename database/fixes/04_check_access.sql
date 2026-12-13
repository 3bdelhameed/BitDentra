-- ══════════════════════════════════════════════════════════════════
--  BitDentra — فحص الصلاحيات (قراءة بس — مابيغيّرش أي حاجة)
--  بيبيّن: مين عنده حساب دخول جديد، وكل جدول مقفول ولا مفتوح.
--  مافيهوش أي بيانات مرضى.
-- ══════════════════════════════════════════════════════════════════
select 'user' as kind,
       u.username                                   as name,
       u.role                                       as detail,
       case when a.id is not null then 'NEW login (Supabase Auth)' else 'old login' end as login_type,
       (u.password is not null and u.password <> '') as has_old_password
  from public.clinic_users u
  left join auth.users a on lower(a.email) = lower(u.username) || '@bitdentra.local'
union all
select 'table',
       c.relname,
       case when c.relrowsecurity then 'RLS ON' else 'RLS off' end,
       coalesce((select string_agg(p.policyname || ' [' || array_to_string(p.roles, ',') || ']', ' | ')
                   from pg_policies p
                  where p.schemaname = 'public' and p.tablename = c.relname), '— no policies —'),
       null
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'r'
   and c.relname in ('clinic_users','doctors','patients','appointments','treatments','session_payments','expenses')
 order by 1 desc, 2;
