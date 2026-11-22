-- ══════════════════════════════════════════════════════════════════
--  BitDentra — REPAIR: restore lost first payments
--  ⚠️ شغّل 01_preview الأول وراجع القائمة. خُد نسخة احتياطية قبلها.
--  • بيضيف الدفعة الأولى كسجل دفعة لوحدها بتاريخ العلاج (session_num = 0)
--  • بيعيد حساب المدفوع في العلاج = مجموع الدفعات
--  • آمن لو اتشغّل أكتر من مرة (مش بيكرر)
-- ══════════════════════════════════════════════════════════════════
begin;

create temporary table bd_fix on commit drop as
with first_insert as (
  select distinct on (entity_id)
         entity_id,
         nullif(details -> 'after' ->> 'paid', '')::numeric as first_paid
  from public.audit_logs
  where entity_table = 'treatments' and action_type = 'insert' and entity_id ~ '^[0-9]+$'
  order by entity_id, created_at asc
),
pay as (
  select treatment_id::text as tid, bool_or(coalesce(session_num, -1) = 0) as has_opening
  from public.session_payments group by treatment_id
)
select t.id as treatment_id, t.patient_id, left(t.date::text, 10) as tr_date, f.first_paid
from public.treatments t
join first_insert f on f.entity_id = t.id::text
join pay p          on p.tid = t.id::text
where f.first_paid > 0
  and not p.has_opening
  and not exists (
        select 1 from public.session_payments x
        where x.treatment_id::text = t.id::text and x.amount = f.first_paid
          and left(x.paid_at::text, 10) = left(t.date::text, 10));

insert into public.session_payments (treatment_id, patient_id, session_num, amount, notes, paid_at)
select treatment_id, patient_id, 0, first_paid, 'الدفعة الأولى عند تسجيل العلاج (استرجاع)', tr_date
from bd_fix;

update public.treatments t
set paid = s.total
from (select treatment_id, sum(amount) as total from public.session_payments
      where treatment_id in (select treatment_id from bd_fix) group by treatment_id) s
where t.id = s.treatment_id;

select count(*) as repaired_treatments, coalesce(sum(first_paid), 0) as restored_amount from bd_fix;
commit;
