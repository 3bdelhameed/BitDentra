-- ══════════════════════════════════════════════════════════════════
--  BitDentra — اللي داخل بالطريقة الجديدة (Supabase Auth) يشوف نفس اللي
--  بيشوفه اللي داخل بالطريقة القديمة.
--
--  المشكلة: بعض الجداول (زي doctors) عليها صلاحية للـ anon بس
--  (الدخول القديم). أي حساب داخل بالطريقة الجديدة (زي recp) بيشوفها فاضية.
--  الحل: لكل جدول فيه صلاحية anon ومافيهوش صلاحية للحسابات الجديدة،
--  بنضيف نفس الصلاحية بالظبط للحسابات الجديدة (authenticated).
--  مابيدّيش أي حد صلاحية أكتر من اللي الـ anon عنده أصلاً.
--  تشغيله أكتر من مرة آمن.
-- ══════════════════════════════════════════════════════════════════
do $$
-- tables with an open policy for the old login (anon / public)
-- but nothing that covers the new login (authenticated / public)
declare t record;
begin
  for t in
    select c.relname as tbl
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
       and exists (select 1 from pg_policies p
                    where p.schemaname = 'public' and p.tablename = c.relname
                      and p.cmd = 'ALL' and p.qual = 'true'
                      and (p.roles && array['anon','public']::name[]))
       and not exists (select 1 from pg_policies p
                        where p.schemaname = 'public' and p.tablename = c.relname
                          and (p.roles && array['authenticated','public']::name[]))
  loop
    execute format(
      'create policy %I on public.%I for all to authenticated using (true) with check (true)',
      'auth_all_' || t.tbl, t.tbl);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t.tbl);
    raise notice 'fixed: %', t.tbl;
  end loop;
end $$;

-- النتيجة: كل جدول ومين يقدر يقراه
select c.relname as "table",
       case when not c.relrowsecurity then 'open (RLS off)'
            when exists (select 1 from pg_policies p where p.schemaname='public' and p.tablename=c.relname
                          and p.roles && array['authenticated','public']::name[]) then 'OK — new login can read'
            else '⚠ new login sees nothing' end as new_login,
       case when not c.relrowsecurity then 'open (RLS off)'
            when exists (select 1 from pg_policies p where p.schemaname='public' and p.tablename=c.relname
                          and p.roles && array['anon','public']::name[]) then 'OK — old login can read'
            else '⚠ old login sees nothing' end as old_login
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'r'
 order by 2 desc, 1;
