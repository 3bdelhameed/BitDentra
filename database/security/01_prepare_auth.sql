-- ══════════════════════════════════════════════════════════════════
--  BitDentra — Security step 1: PREPARE (additive only — nothing breaks)
--  شغّله مرة واحدة في Supabase → SQL Editor → Run
--
--  • يضيف قواعد حماية جديدة جنب القديمة (القديمة لسه شغالة لحد الخطوة 2)
--  • القاعدة الجديدة: مسموح بس لمستخدم مسجّل دخول (Supabase Auth)
--    ومربوط بموظف نشط في clinic_users. والمدير بس يعدّل المستخدمين.
--  • الربط: إيميل حساب الدخول = <username>@bitdentra.local
--  • يقفل الدوال القديمة الخطيرة (clinic_login / validate_and_use_code / set_clinic_context)
--    عن الزوار — بدون حذفها.
-- ══════════════════════════════════════════════════════════════════

-- 1) helpers: who is the logged-in staff member?
create or replace function public.bd_username()
returns text language sql stable
as $$ select lower(split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1)) $$;

create or replace function public.bd_is_staff()
returns boolean language sql stable security definer set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.clinic_users u
    where lower(u.username) = public.bd_username() and u.is_active is true)
$$;

create or replace function public.bd_is_admin()
returns boolean language sql stable security definer set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.clinic_users u
    where lower(u.username) = public.bd_username() and u.is_active is true and u.role = 'admin')
$$;

revoke all on function public.bd_is_staff() from public, anon;
revoke all on function public.bd_is_admin() from public, anon;
grant execute on function public.bd_is_staff() to authenticated;
grant execute on function public.bd_is_admin() to authenticated;
grant execute on function public.bd_username() to authenticated;

-- 2) staff policies on every clinic table (added NEXT TO the old ones for now)
do $$
declare t text;
begin
  foreach t in array array[
    'appointments','audit_logs','clinic_settings','doctors','expenses','inventory','inventory_log',
    'invoices','lab_orders','patient_notes','patients','payables','prescriptions','procedure_catalog',
    'session_payments','tooth_states','treatments','xrays']
  loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists bd_staff_all on public.%I', t);
      execute format('create policy bd_staff_all on public.%I for all to authenticated
                      using (public.bd_is_staff()) with check (public.bd_is_staff())', t);
    end if;
  end loop;
end $$;

-- 3) clinic_users: staff can read; only an admin can add / edit / delete users
drop policy if exists bd_staff_read on public.clinic_users;
create policy bd_staff_read on public.clinic_users for select to authenticated
  using (public.bd_is_staff());
drop policy if exists bd_admin_insert on public.clinic_users;
create policy bd_admin_insert on public.clinic_users for insert to authenticated
  with check (public.bd_is_admin());
drop policy if exists bd_admin_update on public.clinic_users;
create policy bd_admin_update on public.clinic_users for update to authenticated
  using (public.bd_is_admin()) with check (public.bd_is_admin());
drop policy if exists bd_admin_delete on public.clinic_users;
create policy bd_admin_delete on public.clinic_users for delete to authenticated
  using (public.bd_is_admin());

-- 4) old leftover functions (reference tables that don't exist; one creates users with
--    known passwords). Block them for everyone outside — definitions are kept.
do $$
declare f text;
begin
  foreach f in array array[
    'public.clinic_login(text,text,text)',
    'public.set_clinic_context(text)',
    'public.validate_and_use_code(text,text,text,text)']
  loop
    if to_regprocedure(f) is not null then
      execute format('revoke execute on function %s from public, anon, authenticated', f);
    end if;
  end loop;
end $$;

-- 5) passwords are no longer stored in clinic_users for new users (they live in Supabase Auth)
alter table public.clinic_users alter column password drop not null;

-- 6) report
select 'step 1 done' as status,
       (select count(*) from pg_policies where schemaname='public' and policyname like 'bd_%') as new_policies;
