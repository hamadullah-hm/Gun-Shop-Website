-- Zain Sons Arms — Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Run this SQL in your Supabase Dashboard -> SQL Editor

-- 1. Contact Messages
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'unread' CHECK (status IN ('unread', 'read', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Internal Inventory Records (Authorized Documentation Only)
CREATE TABLE IF NOT EXISTS public.inventory_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id TEXT NOT NULL UNIQUE,
  item_name TEXT NOT NULL,
  serial TEXT NOT NULL,
  category TEXT NOT NULL,
  qty INTEGER NOT NULL DEFAULT 0 CHECK (qty >= 0),
  status TEXT NOT NULL DEFAULT 'Available' CHECK (
    status IN ('Available', 'Out of Stock', 'Pending Verification', 'Archived')
  ),
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Inventory Status History
CREATE TABLE IF NOT EXISTS public.record_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id TEXT NOT NULL,
  item_name TEXT NOT NULL,
  from_status TEXT,
  to_status TEXT NOT NULL,
  changed_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Business Expenses
CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL,
  expense_date DATE NOT NULL,
  description TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Compliance Documents Metadata
CREATE TABLE IF NOT EXISTS public.compliance_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_name TEXT NOT NULL,
  document_category TEXT NOT NULL,
  storage_path TEXT DEFAULT '',
  document_status TEXT NOT NULL DEFAULT 'Pending Review' CHECK (
    document_status IN ('Pending Review', 'Active', 'Archived')
  ),
  uploaded_by TEXT NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Administrator Activity Logs
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  module TEXT NOT NULL,
  details TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Grant schema & table privileges for Supabase API roles
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT INSERT ON public.contact_messages TO anon, authenticated;
GRANT SELECT, UPDATE ON public.contact_messages TO authenticated;
GRANT ALL ON public.inventory_records, public.record_status_history, public.expenses, public.compliance_documents, public.activity_logs TO authenticated;

-- Enable Row Level Security (RLS) on all tables
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.record_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.compliance_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- Policies: Public can submit contact messages; only authenticated admins can read/manage
DROP POLICY IF EXISTS "Allow public contact message insert" ON public.contact_messages;
CREATE POLICY "Allow public contact message insert"
  ON public.contact_messages
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow authenticated admin read contact messages" ON public.contact_messages;
CREATE POLICY "Allow authenticated admin read contact messages"
  ON public.contact_messages
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow authenticated admin update contact messages" ON public.contact_messages;
CREATE POLICY "Allow authenticated admin update contact messages"
  ON public.contact_messages
  FOR UPDATE
  TO authenticated
  USING (true);

-- Policies: Admin-only (authenticated) access for internal business tables
DROP POLICY IF EXISTS "Admin full access inventory_records" ON public.inventory_records;
CREATE POLICY "Admin full access inventory_records"
  ON public.inventory_records
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admin full access record_status_history" ON public.record_status_history;
CREATE POLICY "Admin full access record_status_history"
  ON public.record_status_history
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admin full access expenses" ON public.expenses;
CREATE POLICY "Admin full access expenses"
  ON public.expenses
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admin full access compliance_documents" ON public.compliance_documents;
CREATE POLICY "Admin full access compliance_documents"
  ON public.compliance_documents
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admin full access activity_logs" ON public.activity_logs;
CREATE POLICY "Admin full access activity_logs"
  ON public.activity_logs
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);
