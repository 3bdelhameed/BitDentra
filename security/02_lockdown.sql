-- ══════════════════════════════════════════════════════════════════
--  BitDentra — Security step 2: LOCKDOWN
--  ⚠️ شغّله بس بعد ما كل المستخدمين جرّبوا الدخول الجديد ونجح.
--  • يشيل كل القواعد القديمة اللي بتسمح لأي حد (allow_all / anon_all_... )
--  • يفعّل RLS على الجداول اللي كانت من غير حماية
--  بعدها: أي حد مش مسجّل دخول مش هيشوف ولا يعدّل أي بيانات.
--  لو حصلت مشكلة: شغّل 02_ROLLBACK.sql فوراً.
-- ══════════════════════════════════════════════════════════════════
do $$
declare r record;
begin
  -- safety: refuse to lock down if step 1 is missing
  if (select count(*) from pg_policies where schemaname='public' and policyname = 'bd_staff_all') < 10 then
    raise exception 'Step 1 (01_prepare_auth.sql) was not applied — aborting.';
  end if;

  for r in
    select tablename, policyname from pg_policies
    where schemaname = 'public' and policyname not like 'bd\_%'
  loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

do $$
declare t text;
begin
  foreach t in array array[
    'appointments','audit_logs','clinic_settings','clinic_users','doctors','expenses','inventory',
    'inventory_log','invoices','lab_orders','patient_notes','patients','payables','prescriptions',
    'procedure_catalog','session_payments','tooth_states','treatments','xrays']
  loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I enable row level security', t);
    end if;
  end loop;
end $$;

select tablename, policyname, roles, cmd from pg_policies where schemaname='public' order by 1,2;
