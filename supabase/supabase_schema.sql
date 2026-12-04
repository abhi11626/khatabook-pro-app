-- ============================================================================
-- KhataBook Pro — Supabase PostgreSQL Schema, Triggers, Storage & Strict RLS
-- Target: Android Multi-Device Family Sync (Admin = Full, Member = Add-Only)
-- ============================================================================

-- Note for syncEngine.ts:
-- 1. Strip local SQLite column `sync_status` before upserting to Supabase.
-- 2. Convert SQLite INTEGER `is_deleted` (0/1) <-> Postgres BOOLEAN (false/true).
-- 3. Convert SQLite INTEGER `is_active` (0/1) <-> Postgres BOOLEAN (false/true).

-- ============================================================================
-- 1. TABLES (8 Core Tables)
-- ============================================================================

-- 1.1 Users (Maps auth.users to App Roles & Badges)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  badge_label TEXT NOT NULL CHECK (badge_label IN ('Me', 'FM')),
  role TEXT NOT NULL CHECK (role IN ('admin', 'member')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.2 Daily Transactions (Vastralaya, Sarees, Gym & House)
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY,
  workspace_id TEXT NOT NULL CHECK (
    workspace_id IN ('shop_vastralaya', 'shop_sarees', 'gym_alpha', 'house_main')
  ),
  type TEXT NOT NULL CHECK (type IN ('earning', 'expense')),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  payment_mode TEXT NOT NULL CHECK (payment_mode IN ('cash', 'online')),
  category_tag TEXT,
  note TEXT,
  entry_date DATE NOT NULL,
  created_by UUID NOT NULL REFERENCES public.users(id),
  created_by_role TEXT NOT NULL CHECK (created_by_role IN ('admin', 'member')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

-- 1.3 Vendors (Avantika Vastralaya & Avantika Sarees)
CREATE TABLE IF NOT EXISTS public.vendors (
  id UUID PRIMARY KEY,
  shop_id TEXT NOT NULL CHECK (shop_id IN ('shop_vastralaya', 'shop_sarees', 'both')),
  name TEXT NOT NULL,
  phone TEXT,
  opening_due NUMERIC(12, 2) NOT NULL DEFAULT 0,
  created_by UUID NOT NULL REFERENCES public.users(id),
  created_by_role TEXT NOT NULL CHECK (created_by_role IN ('admin', 'member')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

-- 1.4 Vendor Ledger (Purchase Bills & Partial Payments)
CREATE TABLE IF NOT EXISTS public.vendor_ledger (
  id UUID PRIMARY KEY,
  vendor_id UUID NOT NULL REFERENCES public.vendors(id) ON DELETE RESTRICT,
  shop_id TEXT NOT NULL CHECK (shop_id IN ('shop_vastralaya', 'shop_sarees')),
  entry_type TEXT NOT NULL CHECK (entry_type IN ('purchase', 'payment')),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  payment_mode TEXT CHECK (payment_mode IN ('cash', 'online') OR payment_mode IS NULL),
  bill_photo_uri TEXT,
  note TEXT,
  entry_date DATE NOT NULL,
  created_by UUID NOT NULL REFERENCES public.users(id),
  created_by_role TEXT NOT NULL CHECK (created_by_role IN ('admin', 'member')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

-- 1.5 Shared Workers (Unified Pool across Vastralaya & Sarees)
CREATE TABLE IF NOT EXISTS public.workers (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  base_monthly_salary NUMERIC(12, 2) NOT NULL CHECK (base_monthly_salary >= 0),
  opening_carry_forward NUMERIC(12, 2) NOT NULL DEFAULT 0,
  carry_forward_balance NUMERIC(12, 2) NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID NOT NULL REFERENCES public.users(id),
  created_by_role TEXT NOT NULL CHECK (created_by_role IN ('admin', 'member')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

-- 1.6 Worker Daily Attendance
CREATE TABLE IF NOT EXISTS public.worker_attendance (
  id UUID PRIMARY KEY,
  worker_id UUID NOT NULL REFERENCES public.workers(id) ON DELETE RESTRICT,
  attendance_date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('P', 'H', 'A')),
  shop_id TEXT CHECK (shop_id IN ('shop_vastralaya', 'shop_sarees') OR shop_id IS NULL),
  created_by UUID NOT NULL REFERENCES public.users(id),
  created_by_role TEXT NOT NULL CHECK (created_by_role IN ('admin', 'member')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT uq_worker_attendance_day UNIQUE (worker_id, attendance_date)
);

-- 1.7 Worker Ledger (Cost-Price Goods & Split Advances)
CREATE TABLE IF NOT EXISTS public.worker_ledger (
  id UUID PRIMARY KEY,
  worker_id UUID NOT NULL REFERENCES public.workers(id) ON DELETE RESTRICT,
  entry_type TEXT NOT NULL CHECK (
    entry_type IN ('goods_cost', 'advance_current', 'advance_carry_forward')
  ),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  payment_mode TEXT CHECK (payment_mode IN ('cash', 'online') OR payment_mode IS NULL),
  shop_id TEXT CHECK (shop_id IN ('shop_vastralaya', 'shop_sarees') OR shop_id IS NULL),
  item_note TEXT,
  entry_date DATE NOT NULL,
  created_by UUID NOT NULL REFERENCES public.users(id),
  created_by_role TEXT NOT NULL CHECK (created_by_role IN ('admin', 'member')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

-- 1.8 Worker Settlements (Immutable Monthly Salary Snapshots & Slip Archive)
CREATE TABLE IF NOT EXISTS public.worker_settlements (
  id UUID PRIMARY KEY,
  worker_id UUID NOT NULL REFERENCES public.workers(id) ON DELETE RESTRICT,
  settlement_month TEXT NOT NULL CHECK (settlement_month ~ '^\d{4}-\d{2}$'),
  base_salary NUMERIC(12, 2) NOT NULL,
  total_offs NUMERIC(4, 1) NOT NULL,
  unused_offs NUMERIC(4, 1) NOT NULL DEFAULT 0,
  unused_off_bonus NUMERIC(12, 2) NOT NULL DEFAULT 0,
  chargeable_excess_offs NUMERIC(4, 1) NOT NULL DEFAULT 0,
  off_deduction NUMERIC(12, 2) NOT NULL DEFAULT 0,
  goods_cost_total NUMERIC(12, 2) NOT NULL DEFAULT 0,
  current_month_advance NUMERIC(12, 2) NOT NULL DEFAULT 0,
  carry_forward_before NUMERIC(12, 2) NOT NULL DEFAULT 0,
  carry_forward_deducted NUMERIC(12, 2) NOT NULL DEFAULT 0,
  carry_forward_after NUMERIC(12, 2) NOT NULL DEFAULT 0,
  final_payout NUMERIC(12, 2) NOT NULL,
  payment_mode TEXT NOT NULL CHECK (payment_mode IN ('cash', 'online')),
  settled_date DATE NOT NULL,
  created_by UUID NOT NULL REFERENCES public.users(id),
  created_by_role TEXT NOT NULL CHECK (created_by_role IN ('admin', 'member')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

-- Prevent duplicate active settlements for the same worker in the same month
CREATE UNIQUE INDEX IF NOT EXISTS uq_worker_settlement_active
  ON public.worker_settlements (worker_id, settlement_month)
  WHERE is_deleted = FALSE;

-- ============================================================================
-- 2. INDEXES FOR FAST SYNC & DATE-RANGE QUERIES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_transactions_workspace_date
  ON public.transactions (workspace_id, entry_date) WHERE is_deleted = FALSE;
CREATE INDEX IF NOT EXISTS idx_transactions_updated_at
  ON public.transactions (updated_at);

CREATE INDEX IF NOT EXISTS idx_vendors_updated_at
  ON public.vendors (updated_at);
CREATE INDEX IF NOT EXISTS idx_vendor_ledger_vendor_date
  ON public.vendor_ledger (vendor_id, entry_date) WHERE is_deleted = FALSE;
CREATE INDEX IF NOT EXISTS idx_vendor_ledger_updated_at
  ON public.vendor_ledger (updated_at);

CREATE INDEX IF NOT EXISTS idx_workers_updated_at
  ON public.workers (updated_at);
CREATE INDEX IF NOT EXISTS idx_worker_attendance_date
  ON public.worker_attendance (attendance_date, worker_id) WHERE is_deleted = FALSE;
CREATE INDEX IF NOT EXISTS idx_worker_attendance_updated_at
  ON public.worker_attendance (updated_at);

CREATE INDEX IF NOT EXISTS idx_worker_ledger_worker_date
  ON public.worker_ledger (worker_id, entry_date) WHERE is_deleted = FALSE;
CREATE INDEX IF NOT EXISTS idx_worker_ledger_updated_at
  ON public.worker_ledger (updated_at);

CREATE INDEX IF NOT EXISTS idx_worker_settlements_worker_month
  ON public.worker_settlements (worker_id, settlement_month DESC) WHERE is_deleted = FALSE;
CREATE INDEX IF NOT EXISTS idx_worker_settlements_updated_at
  ON public.worker_settlements (updated_at);

-- ============================================================================
-- 3. CARRY-FORWARD AUTO-RECALCULATION TRIGGER
-- Keeps workers.carry_forward_balance accurate even when a Family Member
-- inserts an advance_carry_forward without needing UPDATE permission on workers.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.recalculate_worker_carry_forward(target_worker_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_opening NUMERIC(12, 2);
  v_added NUMERIC(12, 2);
  v_deducted NUMERIC(12, 2);
BEGIN
  SELECT opening_carry_forward INTO v_opening
  FROM public.workers
  WHERE id = target_worker_id;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT COALESCE(SUM(amount), 0) INTO v_added
  FROM public.worker_ledger
  WHERE worker_id = target_worker_id
    AND entry_type = 'advance_carry_forward'
    AND is_deleted = FALSE;

  SELECT COALESCE(SUM(carry_forward_deducted), 0) INTO v_deducted
  FROM public.worker_settlements
  WHERE worker_id = target_worker_id
    AND is_deleted = FALSE;

  UPDATE public.workers
  SET carry_forward_balance = GREATEST(0, v_opening + v_added - v_deducted),
      updated_at = NOW()
  WHERE id = target_worker_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_sync_worker_carry_forward()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.recalculate_worker_carry_forward(OLD.worker_id);
  ELSE
    PERFORM public.recalculate_worker_carry_forward(NEW.worker_id);
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_worker_ledger_carry_forward ON public.worker_ledger;
CREATE TRIGGER trg_worker_ledger_carry_forward
  AFTER INSERT OR UPDATE OR DELETE ON public.worker_ledger
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_sync_worker_carry_forward();

DROP TRIGGER IF EXISTS trg_worker_settlements_carry_forward ON public.worker_settlements;
CREATE TRIGGER trg_worker_settlements_carry_forward
  AFTER INSERT OR UPDATE OR DELETE ON public.worker_settlements
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_sync_worker_carry_forward();

-- ============================================================================
-- 4. SECURITY DEFINER ROLE HELPERS (Prevents RLS Infinite Recursion)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.users WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT role = 'admin' FROM public.users WHERE id = auth.uid()), FALSE);
$$;

CREATE OR REPLACE FUNCTION public.is_app_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT role IN ('admin', 'member') FROM public.users WHERE id = auth.uid()), FALSE);
$$;

-- ============================================================================
-- 5. ROW-LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worker_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worker_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worker_settlements ENABLE ROW LEVEL SECURITY;

-- 5.1 users: App users can read profiles (for [Me]/[FM] badges); only Admin can manage
CREATE POLICY "users_select_app_user" ON public.users
  FOR SELECT USING (public.is_app_user());
CREATE POLICY "users_admin_insert" ON public.users
  FOR INSERT WITH CHECK (public.is_admin());
CREATE POLICY "users_admin_update" ON public.users
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "users_admin_delete" ON public.users
  FOR DELETE USING (public.is_admin());

-- 5.2 transactions: Admin + Member can SELECT & INSERT; ONLY Admin can UPDATE & DELETE
CREATE POLICY "transactions_select" ON public.transactions
  FOR SELECT USING (public.is_app_user());
CREATE POLICY "transactions_insert" ON public.transactions
  FOR INSERT WITH CHECK (
    public.is_app_user()
    AND created_by = auth.uid()
    AND created_by_role = public.get_my_role()
    AND is_deleted = FALSE
  );
CREATE POLICY "transactions_update_admin" ON public.transactions
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "transactions_delete_admin" ON public.transactions
  FOR DELETE USING (public.is_admin());

-- 5.3 vendors: Admin + Member can SELECT & INSERT; ONLY Admin can UPDATE & DELETE
CREATE POLICY "vendors_select" ON public.vendors
  FOR SELECT USING (public.is_app_user());
CREATE POLICY "vendors_insert" ON public.vendors
  FOR INSERT WITH CHECK (
    public.is_app_user()
    AND created_by = auth.uid()
    AND created_by_role = public.get_my_role()
    AND is_deleted = FALSE
  );
CREATE POLICY "vendors_update_admin" ON public.vendors
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "vendors_delete_admin" ON public.vendors
  FOR DELETE USING (public.is_admin());

-- 5.4 vendor_ledger: Admin + Member can SELECT & INSERT; ONLY Admin can UPDATE & DELETE
CREATE POLICY "vendor_ledger_select" ON public.vendor_ledger
  FOR SELECT USING (public.is_app_user());
CREATE POLICY "vendor_ledger_insert" ON public.vendor_ledger
  FOR INSERT WITH CHECK (
    public.is_app_user()
    AND created_by = auth.uid()
    AND created_by_role = public.get_my_role()
    AND is_deleted = FALSE
  );
CREATE POLICY "vendor_ledger_update_admin" ON public.vendor_ledger
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "vendor_ledger_delete_admin" ON public.vendor_ledger
  FOR DELETE USING (public.is_admin());

-- 5.5 workers: Admin + Member can SELECT; ONLY Admin can INSERT, UPDATE, DELETE
CREATE POLICY "workers_select" ON public.workers
  FOR SELECT USING (public.is_app_user());
CREATE POLICY "workers_insert_admin" ON public.workers
  FOR INSERT WITH CHECK (
    public.is_admin()
    AND created_by = auth.uid()
    AND created_by_role = 'admin'
  );
CREATE POLICY "workers_update_admin" ON public.workers
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "workers_delete_admin" ON public.workers
  FOR DELETE USING (public.is_admin());

-- 5.6 worker_attendance: Admin + Member can SELECT & INSERT; ONLY Admin can UPDATE & DELETE
CREATE POLICY "worker_attendance_select" ON public.worker_attendance
  FOR SELECT USING (public.is_app_user());
CREATE POLICY "worker_attendance_insert" ON public.worker_attendance
  FOR INSERT WITH CHECK (
    public.is_app_user()
    AND created_by = auth.uid()
    AND created_by_role = public.get_my_role()
    AND is_deleted = FALSE
  );
CREATE POLICY "worker_attendance_update_admin" ON public.worker_attendance
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "worker_attendance_delete_admin" ON public.worker_attendance
  FOR DELETE USING (public.is_admin());

-- 5.7 worker_ledger: Admin + Member can SELECT & INSERT; ONLY Admin can UPDATE & DELETE
CREATE POLICY "worker_ledger_select" ON public.worker_ledger
  FOR SELECT USING (public.is_app_user());
CREATE POLICY "worker_ledger_insert" ON public.worker_ledger
  FOR INSERT WITH CHECK (
    public.is_app_user()
    AND created_by = auth.uid()
    AND created_by_role = public.get_my_role()
    AND is_deleted = FALSE
  );
CREATE POLICY "worker_ledger_update_admin" ON public.worker_ledger
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "worker_ledger_delete_admin" ON public.worker_ledger
  FOR DELETE USING (public.is_admin());

-- 5.8 worker_settlements: Admin + Member can SELECT; ONLY Admin can settle (INSERT/UPDATE/DELETE)
CREATE POLICY "worker_settlements_select" ON public.worker_settlements
  FOR SELECT USING (public.is_app_user());
CREATE POLICY "worker_settlements_insert_admin" ON public.worker_settlements
  FOR INSERT WITH CHECK (
    public.is_admin()
    AND created_by = auth.uid()
    AND created_by_role = 'admin'
  );
CREATE POLICY "worker_settlements_update_admin" ON public.worker_settlements
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "worker_settlements_delete_admin" ON public.worker_settlements
  FOR DELETE USING (public.is_admin());

-- ============================================================================
-- 6. STORAGE BUCKET FOR VENDOR BILL PHOTOS
-- ============================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('vendor-bills', 'vendor-bills', FALSE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "vendor_bills_select" ON storage.objects
  FOR SELECT USING (bucket_id = 'vendor-bills' AND public.is_app_user());

CREATE POLICY "vendor_bills_insert" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'vendor-bills' AND public.is_app_user());

CREATE POLICY "vendor_bills_update_admin" ON storage.objects
  FOR UPDATE USING (bucket_id = 'vendor-bills' AND public.is_admin());

CREATE POLICY "vendor_bills_delete_admin" ON storage.objects
  FOR DELETE USING (bucket_id = 'vendor-bills' AND public.is_admin());

-- ============================================================================
-- 7. ONE-TIME USER SETUP (Run after creating Auth users in Supabase Dashboard)
-- Replace the UUIDs below with the actual IDs from Authentication -> Users:
-- ============================================================================
-- INSERT INTO public.users (id, name, badge_label, role) VALUES
--   ('00000000-0000-0000-0000-000000000001', 'Admin', 'Me', 'admin'),
--   ('00000000-0000-0000-0000-000000000002', 'Family Member', 'FM', 'member');