-- ============================================================================
-- LOOPCORE v3 — Phase 2 Migration 001: Schema & Unified Work Status Model
-- Idempotent PostgreSQL 19 migration
-- ============================================================================

-- 1. Upgrade `products` table constraints & columns
DO $$
DECLARE
  r RECORD;
BEGIN
  -- Drop existing CHECK constraints on condition_type, condition_grade, warranty_days safely
  FOR r IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    WHERE t.relname = 'products'
      AND c.contype = 'c'
      AND (
        pg_get_constraintdef(c.oid) ILIKE '%condition_type%'
        OR pg_get_constraintdef(c.oid) ILIKE '%condition_grade%'
        OR pg_get_constraintdef(c.oid) ILIKE '%warranty_days%'
      )
  LOOP
    EXECUTE format('ALTER TABLE products DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

ALTER TABLE products
  ALTER COLUMN condition_grade TYPE VARCHAR(12),
  ADD COLUMN IF NOT EXISTS warranty_type VARCHAR(20) NOT NULL DEFAULT 'official',
  ADD COLUMN IF NOT EXISTS qc_passed BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS requires_consent BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS shipping_meta JSONB NOT NULL DEFAULT '{"weight_kg":1.0,"dimensions_cm":"25x20x10","fragile":false}'::jsonb;

DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    WHERE t.relname = 'products'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%warranty_type%'
  LOOP
    EXECUTE format('ALTER TABLE products DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

ALTER TABLE products
  ADD CONSTRAINT products_condition_type_check CHECK (condition_type IN ('new', 'used_certified', 'clearance')),
  ADD CONSTRAINT products_condition_grade_check CHECK (condition_grade IN ('A', 'B', 'C', 'Clearance')),
  ADD CONSTRAINT products_warranty_days_check CHECK (warranty_days >= 0),
  ADD CONSTRAINT products_warranty_type_check CHECK (warranty_type IN ('official', 'shop', 'none'));

-- Indexes for v3 catalog filtering & JSONB compatibility/QC queries
CREATE INDEX IF NOT EXISTS idx_products_condition_grade
  ON products (condition_type, condition_grade)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_products_compat_gin
  ON products USING GIN (compatibility_meta);

CREATE INDEX IF NOT EXISTS idx_products_test_results_gin
  ON products USING GIN (test_results);

-- 2. Unified 7-step Work Status model on `repairs` and `trade_ins`
ALTER TABLE repairs
  ADD COLUMN IF NOT EXISTS work_status VARCHAR(40) NOT NULL DEFAULT 'received_request';

ALTER TABLE trade_ins
  ADD COLUMN IF NOT EXISTS work_status VARCHAR(40) NOT NULL DEFAULT 'received_request';

DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    WHERE t.relname = 'repairs'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%work_status%'
  LOOP
    EXECUTE format('ALTER TABLE repairs DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;

  FOR r IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    WHERE t.relname = 'trade_ins'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%work_status%'
  LOOP
    EXECUTE format('ALTER TABLE trade_ins DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

ALTER TABLE repairs
  ADD CONSTRAINT repairs_work_status_check CHECK (
    work_status IN (
      'received_request',
      'item_received',
      'inspecting',
      'service_or_parts',
      'repaired_or_replaced',
      'shipping_return',
      'closed',
      'cancelled'
    )
  );

ALTER TABLE trade_ins
  ADD CONSTRAINT trade_ins_work_status_check CHECK (
    work_status IN (
      'received_request',
      'item_received',
      'inspecting',
      'price_confirmed',
      'payout_issued',
      'closed',
      'cancelled'
    )
  );

CREATE INDEX IF NOT EXISTS idx_repairs_work_status_created
  ON repairs (work_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_trade_ins_work_status_created
  ON trade_ins (work_status, created_at DESC);

-- 3. Warranty Claims (RMA) table using unified 7-step Work Status
CREATE TABLE IF NOT EXISTS warranty_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_code VARCHAR(40) UNIQUE NOT NULL,
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  order_item_id UUID REFERENCES order_items(id) ON DELETE SET NULL,
  warranty_id UUID REFERENCES warranties(id) ON DELETE SET NULL,
  serial_number VARCHAR(100),
  issue_description TEXT NOT NULL,
  photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  work_status VARCHAR(40) NOT NULL DEFAULT 'received_request' CHECK (
    work_status IN (
      'received_request',
      'item_received',
      'inspecting',
      'service_or_parts',
      'repaired_or_replaced',
      'shipping_return',
      'closed',
      'cancelled'
    )
  ),
  resolution_type VARCHAR(30) CHECK (resolution_type IN ('repair', 'replace', 'refund', 'rejected')),
  assigned_technician_id UUID REFERENCES users(id) ON DELETE SET NULL,
  technician_notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_warranty_claims_customer
  ON warranty_claims (customer_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_warranty_claims_status_created
  ON warranty_claims (work_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_warranty_claims_order_item
  ON warranty_claims (order_item_id);

CREATE INDEX IF NOT EXISTS idx_warranty_claims_warranty
  ON warranty_claims (warranty_id);

-- 4. Unified Work Status History table across claims, repairs, trade_ins
CREATE TABLE IF NOT EXISTS work_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type VARCHAR(20) NOT NULL CHECK (entity_type IN ('claim', 'repair', 'trade_in')),
  entity_id UUID NOT NULL,
  previous_work_status VARCHAR(40),
  new_work_status VARCHAR(40) NOT NULL,
  note TEXT DEFAULT '',
  changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_work_status_history_entity
  ON work_status_history (entity_type, entity_id, created_at ASC);
