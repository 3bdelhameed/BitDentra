-- ══════════════════════════════════════════════════════════════════
--  BitDentra — EMERGENCY ROLLBACK of step 2
--  يرجّع الوضع زي ما كان قبل الخطوة 2 (كل الجداول مفتوحة) عشان العيادة تشتغل.
--  ⚠️ ده بيرجّع الثغرة — استخدمه مؤقتاً بس لحد ما نصلّح المشكلة.
-- ══════════════════════════════════════════════════════════════════
do $$
declare t text;
begin
  foreach t in array array[
    'appointments','audit_logs','clinic_settings','clinic_users','doctors','expenses','inventory',
    'inventory_log','invoices','lab_orders','patient_notes','patients','payables','prescriptions',
    'procedure_catalog','session_payments','tooth_states','treatments','xrays']
  loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists bd_rollback_all on public.%I', t);
      execute format('create policy bd_rollback_all on public.%I for all to public using (true) with check (true)', t);
    end if;
  end loop;
end $$;
select 'rollback applied — tables are open again' as status;
