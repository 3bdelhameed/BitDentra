-- ══════════════════════════════════════════════════════════════════
-- 🦷 BitDentra — Complete Supabase Database Schema (v2.0)
-- 
-- خطوات التنفيذ في Supabase (دقيقة واحدة):
-- 1. افتح مشروعك في https://supabase.com
-- 2. من القائمة الجانبية اضغط على SQL Editor ثم New Query
-- 3. الصق كامل هذا الكود واضغط على RUN
-- ══════════════════════════════════════════════════════════════════

-- 1. المرضى (Patients)
CREATE TABLE IF NOT EXISTS patients (
    id            bigserial PRIMARY KEY,
    name          text NOT NULL,
    phone         text NOT NULL,
    age           int,
    gender        text,
    is_child      boolean DEFAULT false,
    pregnant      boolean DEFAULT false,
    breastfeeding boolean DEFAULT false,
    med_history   text,
    notes         text,
    created_at    timestamptz DEFAULT now()
);

-- إذا كان الجدول موجوداً مسبقاً، نتأكد من إضافة حقل is_child
ALTER TABLE patients ADD COLUMN IF NOT EXISTS is_child boolean DEFAULT false;

-- 2. المواعيد (Appointments)
CREATE TABLE IF NOT EXISTS appointments (
    id            bigserial PRIMARY KEY,
    patient_id    bigint,
    patient_name  text NOT NULL,
    date          date NOT NULL,
    time          text NOT NULL,
    doctor        text,
    doctor_id     bigint,
    duration_mins int DEFAULT 30,
    status        text DEFAULT 'Waiting',
    complaint     text,
    notes         text,
    created_at    timestamptz DEFAULT now()
);

-- 3. العلاجات والإجراءات (Treatments)
CREATE TABLE IF NOT EXISTS treatments (
    id                    bigserial PRIMARY KEY,
    patient_id            bigint NOT NULL,
    patient_name          text NOT NULL,
    tooth_number          text,
    tooth_condition       text,
    procedure             text,
    total_cost            numeric DEFAULT 0,
    paid                  numeric DEFAULT 0,
    notes                 text,
    date                  date DEFAULT CURRENT_DATE,
    doctor_id             bigint,
    doctor_name           text,
    doctor_commission_pct numeric DEFAULT 0,
    doctor_commission_amt numeric DEFAULT 0,
    created_at            timestamptz DEFAULT now()
);

-- 4. حالة وتخطيط الأسنان (Tooth States)
CREATE TABLE IF NOT EXISTS tooth_states (
    id           bigserial PRIMARY KEY,
    patient_id   bigint NOT NULL,
    tooth_number text NOT NULL,
    condition    text NOT NULL DEFAULT 'healthy',
    surfaces     jsonb DEFAULT '{}'::jsonb,
    created_at   timestamptz DEFAULT now()
);

-- 5. دفعات الجلسات (Session Payments)
CREATE TABLE IF NOT EXISTS session_payments (
    id           bigserial PRIMARY KEY,
    treatment_id bigint NOT NULL,
    patient_id   bigint NOT NULL,
    session_num  int NOT NULL DEFAULT 1,
    amount       numeric NOT NULL DEFAULT 0,
    notes        text,
    paid_at      date NOT NULL DEFAULT CURRENT_DATE,
    created_at   timestamptz DEFAULT now()
);

-- 6. المصروفات (Expenses)
CREATE TABLE IF NOT EXISTS expenses (
    id         bigserial PRIMARY KEY,
    item       text NOT NULL,
    category   text,
    amount     numeric NOT NULL DEFAULT 0,
    date       date DEFAULT CURRENT_DATE,
    notes      text,
    created_at timestamptz DEFAULT now()
);

-- 7. الوصفات والروشتات الطبية (Prescriptions)
CREATE TABLE IF NOT EXISTS prescriptions (
    id           bigserial PRIMARY KEY,
    patient_id   bigint NOT NULL,
    patient_name text,
    diagnosis    text,
    meds         text,
    instructions text,
    date         date DEFAULT CURRENT_DATE,
    created_at   timestamptz DEFAULT now()
);

-- 8. الفواتير (Invoices)
CREATE TABLE IF NOT EXISTS invoices (
    id           bigserial PRIMARY KEY,
    patient_id   bigint NOT NULL,
    patient_name text,
    date         date DEFAULT CURRENT_DATE,
    due_date     date,
    items        text,
    total        numeric DEFAULT 0,
    paid         numeric DEFAULT 0,
    notes        text,
    status       text DEFAULT 'unpaid',
    created_at   timestamptz DEFAULT now()
);

-- 9. الديون والمستحقات (Payables)
CREATE TABLE IF NOT EXISTS payables (
    id            bigserial PRIMARY KEY,
    creditor_name text NOT NULL,
    category      text DEFAULT 'Supplier',
    amount        numeric NOT NULL DEFAULT 0,
    paid_amount   numeric NOT NULL DEFAULT 0,
    due_date      date,
    note          text,
    status        text NOT NULL DEFAULT 'unpaid',
    date          date NOT NULL DEFAULT CURRENT_DATE,
    created_at    timestamptz DEFAULT now()
);

-- 10. المخزن والأصناف (Inventory)
CREATE TABLE IF NOT EXISTS inventory (
    id           bigserial PRIMARY KEY,
    name         text NOT NULL,
    category     text,
    qty          int DEFAULT 0,
    min_qty      int DEFAULT 0,
    unit         text,
    unit_cost    numeric DEFAULT 0,
    supplier     text,
    expiry       date,
    last_restock date,
    created_at   timestamptz DEFAULT now()
);

-- 11. سجل حركة المخزن (Inventory Log)
CREATE TABLE IF NOT EXISTS inventory_log (
    id         bigserial PRIMARY KEY,
    item_id    bigint,
    type       text,
    qty_change int,
    date       date DEFAULT CURRENT_DATE,
    created_at timestamptz DEFAULT now()
);

-- 12. طلبات المعامل (Lab Orders)
CREATE TABLE IF NOT EXISTS lab_orders (
    id           bigserial PRIMARY KEY,
    patient_id   bigint,
    patient_name text,
    lab_name     text,
    work_type    text,
    status       text DEFAULT 'Pending',
    due_date     date,
    cost         numeric DEFAULT 0,
    paid_to_lab  numeric DEFAULT 0,
    teeth        text,
    material     text,
    shade        text,
    priority     text DEFAULT 'Normal',
    notes        text,
    created_at   timestamptz DEFAULT now()
);

-- 13. الأطباء والعمولات (Doctors)
CREATE TABLE IF NOT EXISTS doctors (
    id             bigserial PRIMARY KEY,
    name_ar        text NOT NULL,
    name_en        text,
    specialty      text,
    is_active      boolean DEFAULT true,
    commission_pct numeric DEFAULT 0,
    phone          text,
    notes          text,
    created_at     timestamptz DEFAULT now()
);

-- 14. مستخدمو النظام والصلاحيات (Clinic Users)
CREATE TABLE IF NOT EXISTS clinic_users (
    id          bigserial PRIMARY KEY,
    username    text UNIQUE NOT NULL,
    password    text NOT NULL,
    role        text NOT NULL DEFAULT 'doctor',
    name_ar     text,
    name_en     text,
    is_active   boolean DEFAULT true,
    permissions text,
    created_at  timestamptz DEFAULT now()
);

-- 15. ملاحظات المرضى (Patient Notes)
CREATE TABLE IF NOT EXISTS patient_notes (
    id         bigserial PRIMARY KEY,
    patient_id bigint NOT NULL,
    notes      text,
    created_at timestamptz DEFAULT now()
);

-- 16. سجل العمليات والتدقيق (Audit Logs)
CREATE TABLE IF NOT EXISTS audit_logs (
    id                 bigserial PRIMARY KEY,
    actor_user_id      text,
    actor_username     text,
    actor_display_name text,
    actor_role         text,
    action_type        text NOT NULL,
    entity_table       text,
    entity_id          text,
    entity_label       text,
    view_name          text,
    summary            text,
    details            jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at         timestamptz NOT NULL DEFAULT now()
);

-- ══════════════════════════════════════════════════════════════════
-- 🚀 إنشاء فهارس الأداء السريعة (Performance Indexes)
-- ══════════════════════════════════════════════════════════════════
CREATE INDEX IF NOT EXISTS idx_patients_name ON patients (name);
CREATE INDEX IF NOT EXISTS idx_patients_phone ON patients (phone);

CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments (date);
CREATE INDEX IF NOT EXISTS idx_appointments_patient ON appointments (patient_id);

CREATE INDEX IF NOT EXISTS idx_treatments_patient ON treatments (patient_id);
CREATE INDEX IF NOT EXISTS idx_treatments_date ON treatments (date);

CREATE INDEX IF NOT EXISTS idx_tooth_states_patient_tooth ON tooth_states (patient_id, tooth_number);

CREATE INDEX IF NOT EXISTS idx_session_payments_treatment ON session_payments (treatment_id);
CREATE INDEX IF NOT EXISTS idx_session_payments_patient ON session_payments (patient_id);

CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses (date);
CREATE INDEX IF NOT EXISTS idx_invoices_patient ON invoices (patient_id);

CREATE INDEX IF NOT EXISTS idx_payables_creditor ON payables (creditor_name);
CREATE INDEX IF NOT EXISTS idx_payables_status ON payables (status);
CREATE INDEX IF NOT EXISTS idx_payables_due_date ON payables (due_date);

CREATE INDEX IF NOT EXISTS idx_lab_orders_patient ON lab_orders (patient_id);
CREATE INDEX IF NOT EXISTS idx_clinic_users_username ON clinic_users (username);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON audit_logs (actor_username);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs (entity_table);

-- ══════════════════════════════════════════════════════════════════
-- 🔓 ضبط الصلاحيات (Row Level Security)
-- ══════════════════════════════════════════════════════════════════
ALTER TABLE patients DISABLE ROW LEVEL SECURITY;
ALTER TABLE appointments DISABLE ROW LEVEL SECURITY;
ALTER TABLE treatments DISABLE ROW LEVEL SECURITY;
ALTER TABLE tooth_states DISABLE ROW LEVEL SECURITY;
ALTER TABLE session_payments DISABLE ROW LEVEL SECURITY;
ALTER TABLE expenses DISABLE ROW LEVEL SECURITY;
ALTER TABLE prescriptions DISABLE ROW LEVEL SECURITY;
ALTER TABLE invoices DISABLE ROW LEVEL SECURITY;
ALTER TABLE payables DISABLE ROW LEVEL SECURITY;
ALTER TABLE inventory DISABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_log DISABLE ROW LEVEL SECURITY;
ALTER TABLE lab_orders DISABLE ROW LEVEL SECURITY;
ALTER TABLE doctors DISABLE ROW LEVEL SECURITY;
ALTER TABLE clinic_users DISABLE ROW LEVEL SECURITY;
ALTER TABLE patient_notes DISABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs DISABLE ROW LEVEL SECURITY;
