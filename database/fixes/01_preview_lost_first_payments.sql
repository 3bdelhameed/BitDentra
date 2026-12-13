-- ══════════════════════════════════════════════════════════════════
--  BitDentra — PREVIEW (read only): treatments whose FIRST payment was lost
--  السبب: لما كانت بتتسجل دفعة/قسط على علاج، المدفوع بيتحسب = مجموع الأقساط بس،
--  والدفعة اللي اتدفعت وقت تسجيل العلاج كانت بتضيع.
--  الدفعة الأصلية بنجيبها من سجل العمليات (audit_logs) وقت إنشاء العلاج.
-- ══════════════════════════════════════════════════════════════════
with first_insert as (
  select distinct on (entity_id)
         entity_id,
         nullif(details -> 'after' ->> 'paid', '')::numeric as first_paid
  from public.audit_logs
  where entity_table = 'treatments' and action_type = 'insert' and entity_id ~ '^[0-9]+$'
  order by entity_id, created_at asc
),
pay as (
  select treatment_id::text as tid, count(*) as n, sum(amount) as total,
         bool_or(coalesce(session_num, -1) = 0) as has_opening
  from public.session_payments group by treatment_id
)
select t.id            as treatment_id,
       t.patient_name  as patient,
       t.procedure,
       t.date          as treatment_date,
       t.total_cost,
       t.paid          as paid_now,
       f.first_paid    as lost_first_payment,
       p.total + f.first_paid as paid_should_be
from public.treatments t
join first_insert f on f.entity_id = t.id::text
join pay p          on p.tid = t.id::text
where f.first_paid > 0
  and not p.has_opening
  and not exists (   -- the first payment was not already entered as an installment that day
        select 1 from public.session_payments x
        where x.treatment_id::text = t.id::text and x.amount = f.first_paid
          and left(x.paid_at::text, 10) = left(t.date::text, 10))
order by t.date;
