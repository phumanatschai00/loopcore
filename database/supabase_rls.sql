-- LOOPCORE Row Level Security (RLS) & Supabase Storage Policies
-- Enable RLS across all customer-sensitive and operational tables

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE trade_ins ENABLE ROW LEVEL SECURITY;
ALTER TABLE trade_in_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE repairs ENABLE ROW LEVEL SECURITY;
ALTER TABLE repair_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE warranties ENABLE ROW LEVEL SECURITY;
ALTER TABLE wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE pc_builds ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper function to resolve current authenticated role code
CREATE OR REPLACE FUNCTION public.current_loopcore_role()
RETURNS TEXT AS $$
  SELECT r.code
  FROM users u
  JOIN roles r ON r.id = u.role_id
  WHERE u.id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Public catalog read policies
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can read active products"
  ON products FOR SELECT USING (is_active = TRUE);

CREATE POLICY "Staff with product access can manage products"
  ON products FOR ALL
  USING (public.current_loopcore_role() IN ('super_admin', 'admin', 'warehouse'));

-- Customer isolation policies
CREATE POLICY "Customers view own profile"
  ON customers FOR SELECT
  USING (user_id = auth.uid() OR public.current_loopcore_role() IN ('super_admin', 'admin', 'sales', 'technician'));

CREATE POLICY "Customers view own orders"
  ON orders FOR SELECT
  USING (
    customer_id IN (SELECT id FROM customers WHERE user_id = auth.uid())
    OR public.current_loopcore_role() IN ('super_admin', 'admin', 'sales', 'warehouse')
  );

CREATE POLICY "Customers view own trade_ins"
  ON trade_ins FOR SELECT
  USING (
    customer_id IN (SELECT id FROM customers WHERE user_id = auth.uid())
    OR public.current_loopcore_role() IN ('super_admin', 'admin', 'sales', 'warehouse')
  );

CREATE POLICY "Customers view own repairs"
  ON repairs FOR SELECT
  USING (
    customer_id IN (SELECT id FROM customers WHERE user_id = auth.uid())
    OR public.current_loopcore_role() IN ('super_admin', 'admin', 'technician', 'sales')
  );

CREATE POLICY "Customers view own notifications"
  ON notifications FOR ALL
  USING (user_id = auth.uid());

CREATE POLICY "Only admins can read audit logs"
  ON audit_logs FOR SELECT
  USING (public.current_loopcore_role() IN ('super_admin', 'admin'));

-- Column-level KYC isolation for Supabase anon & authenticated roles
REVOKE ALL ON TABLE trade_ins FROM anon;
REVOKE SELECT ON TABLE trade_ins FROM authenticated;
GRANT SELECT (
  id, request_number, customer_id, status, work_status,
  estimated_min_value, estimated_max_value, offered_cash_price,
  bonus_percent, offered_credit_price, payout_type, dropoff_method,
  appointment_date, inspection_notes, appraised_by, converted_product_id,
  kyc_crypto_status, pdpa_consent_accepted, pdpa_consented_at,
  return_requested, counter_offer_reason, created_at, updated_at
) ON TABLE trade_ins TO authenticated;

-- Storage Bucket policies for KYC ID documents & Payment Slips
DROP POLICY IF EXISTS "Admins only read KYC and slips storage" ON storage.objects;
DROP POLICY IF EXISTS "Staff manage KYC storage" ON storage.objects;
DROP POLICY IF EXISTS "Payment staff read slips storage" ON storage.objects;

CREATE POLICY "Staff manage KYC storage"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'kyc'
    AND public.current_loopcore_role() IN ('super_admin', 'admin', 'sales')
  );

CREATE POLICY "Payment staff read slips storage"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'slips'
    AND public.current_loopcore_role() IN ('super_admin', 'admin', 'sales')
  );
