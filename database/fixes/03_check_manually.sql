-- ══════════════════════════════════════════════════════════════════
--  BitDentra — للمراجعة اليدوية (قراءة فقط)
--  علاجات عليها أقساط، ومفيش لها سجل إنشاء في audit_logs (اتعملت قبل سجل العمليات)،
--  فمش ممكن نعرف أوتوماتيك لو كان فيه دفعة أولى ضاعت.
--  راجع كل علاج: لو المريض كان دافع مبلغ وقت تسجيل العلاج، سجّله من السيستم
--  كدفعة (زرار "دفعة") بتاريخ العلاج.
-- ══════════════════════════════════════════════════════════════════
select t.id as treatment_id, t.patient_name as patient, t.procedure, t.date as treatment_date,
       t.total_cost, t.paid as paid_now, min(p.paid_at) as first_installment_date, count(p.*) as installments
from public.treatments t
join public.session_payments p on p.treatment_id = t.id
where not exists (select 1 from public.audit_logs a
                  where a.entity_table = 'treatments' and a.action_type = 'insert' and a.entity_id = t.id::text)
  and not exists (select 1 from public.session_payments z where z.treatment_id = t.id and coalesce(z.session_num, -1) = 0)
group by t.id, t.patient_name, t.procedure, t.date, t.total_cost, t.paid
having min(left(p.paid_at::text, 10)) > left(t.date::text, 10)   -- first installment was after the treatment day
order by t.date;
