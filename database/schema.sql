-- LOOPCORE - Upgrade the Loop
-- PostgreSQL 16 Relational Schema (Supabase-Compatible + RLS Ready)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. ROLES & PERMISSIONS
CREATE TABLE IF NOT EXISTS roles (
  id SERIAL PRIMARY KEY,
  code VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  name_th VARCHAR(100) NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS permissions (
  id SERIAL PRIMARY KEY,
  code VARCHAR(100) UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  module VARCHAR(60) NOT NULL,
  description TEXT
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id INT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id INT NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

-- 2. USERS & CUSTOMERS
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(30),
  avatar_url TEXT,
  role_id INT NOT NULL REFERENCES roles(id),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  member_code VARCHAR(30) UNIQUE NOT NULL,
  tier VARCHAR(30) NOT NULL DEFAULT 'Standard',
  points INT NOT NULL DEFAULT 0,
  trade_in_credit NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_spent NUMERIC(12,2) NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  label VARCHAR(60) NOT NULL DEFAULT 'Home',
  recipient_name VARCHAR(150) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  address_line TEXT NOT NULL,
  subdistrict VARCHAR(100) DEFAULT '',
  district VARCHAR(100) NOT NULL,
  province VARCHAR(100) NOT NULL,
  postal_code VARCHAR(20) NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS password_resets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token VARCHAR(128) UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. CATEGORIES & PRODUCTS
CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  slug VARCHAR(80) UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  name_th VARCHAR(120) NOT NULL,
  icon VARCHAR(60) DEFAULT 'Cpu',
  description TEXT DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id INT NOT NULL REFERENCES categories(id),
  sku VARCHAR(80) UNIQUE NOT NULL,
  slug VARCHAR(180) UNIQUE NOT NULL,
  name VARCHAR(220) NOT NULL,
  name_th VARCHAR(220) NOT NULL,
  brand VARCHAR(80) NOT NULL,
  model VARCHAR(120) NOT NULL,
  short_description TEXT DEFAULT '',
  description TEXT DEFAULT '',
  condition_type VARCHAR(30) NOT NULL CHECK (condition_type IN ('new', 'used_certified', 'clearance')),
  condition_grade VARCHAR(12) CHECK (condition_grade IN ('A', 'B', 'C', 'Clearance')),
  cost_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  sale_price NUMERIC(12,2) NOT NULL,
  compare_at_price NUMERIC(12,2),
  warranty_type VARCHAR(20) NOT NULL DEFAULT 'official' CHECK (warranty_type IN ('official', 'shop', 'none')),
  warranty_days INT NOT NULL DEFAULT 365 CHECK (warranty_days >= 0),
  is_loop_certified BOOLEAN NOT NULL DEFAULT FALSE,
  qc_passed BOOLEAN NOT NULL DEFAULT FALSE,
  requires_consent BOOLEAN NOT NULL DEFAULT FALSE,
  inspection_score INT,
  inspection_summary TEXT DEFAULT '',
  test_results JSONB NOT NULL DEFAULT '{}'::jsonb,
  pc_builder_role VARCHAR(40),
  compatibility_meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  shipping_meta JSONB NOT NULL DEFAULT '{"weight_kg":1.0,"dimensions_cm":"25x20x10","fragile":false}'::jsonb,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_new_arrival BOOLEAN NOT NULL DEFAULT FALSE,
  is_best_seller BOOLEAN NOT NULL DEFAULT FALSE,
  popularity_score INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  alt_text VARCHAR(200) DEFAULT '',
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  is_actual_photo BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS product_specs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  spec_key VARCHAR(80) NOT NULL,
  spec_label VARCHAR(120) NOT NULL,
  spec_value VARCHAR(255) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0
);

-- 4. INVENTORY & SERIAL NUMBERS
CREATE TABLE IF NOT EXISTS inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID UNIQUE NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  quantity_on_hand INT NOT NULL DEFAULT 0 CHECK (quantity_on_hand >= 0),
  quantity_reserved INT NOT NULL DEFAULT 0 CHECK (quantity_reserved >= 0),
  low_stock_threshold INT NOT NULL DEFAULT 5,
  warehouse_location VARCHAR(80) DEFAULT 'BKK-HUB-A1',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS inventory_serials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  serial_number VARCHAR(120) UNIQUE NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'in_stock' CHECK (status IN ('in_stock', 'reserved', 'sold', 'rma', 'retired')),
  order_id UUID,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS inventory_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  transaction_type VARCHAR(40) NOT NULL CHECK (transaction_type IN ('stock_in', 'sale_out', 'adjustment', 'trade_in_intake', 'return_in')),
  quantity_change INT NOT NULL,
  balance_after INT NOT NULL,
  serial_number VARCHAR(120),
  reference_type VARCHAR(60),
  reference_id TEXT,
  notes TEXT DEFAULT '',
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. PROMOTIONS & COUPONS
CREATE TABLE IF NOT EXISTS promotions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(180) NOT NULL,
  name_th VARCHAR(180) NOT NULL,
  description TEXT DEFAULT '',
  promo_type VARCHAR(40) NOT NULL CHECK (promo_type IN ('product_discount', 'category_discount', 'trade_in_bonus', 'banner_campaign', 'flash_sale')),
  discount_percent NUMERIC(5,2) DEFAULT 0,
  discount_amount NUMERIC(12,2) DEFAULT 0,
  trade_in_bonus_percent NUMERIC(5,2) DEFAULT 0,
  target_category_id INT REFERENCES categories(id) ON DELETE SET NULL,
  target_product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  banner_image_url TEXT,
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ends_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '90 days'),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(50) UNIQUE NOT NULL,
  description TEXT DEFAULT '',
  discount_type VARCHAR(20) NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value NUMERIC(12,2) NOT NULL,
  min_order_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  max_discount_amount NUMERIC(12,2),
  usage_limit INT NOT NULL DEFAULT 100,
  used_count INT NOT NULL DEFAULT 0,
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ends_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '90 days'),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. ORDERS, ITEMS, PAYMENTS, SHIPMENTS, WARRANTIES
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number VARCHAR(40) UNIQUE NOT NULL,
  customer_id UUID NOT NULL REFERENCES customers(id),
  shipping_address_snapshot JSONB NOT NULL,
  subtotal NUMERIC(12,2) NOT NULL,
  shipping_fee NUMERIC(12,2) NOT NULL DEFAULT 0,
  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  coupon_code VARCHAR(50),
  trade_in_credit_used NUMERIC(12,2) NOT NULL DEFAULT 0,
  points_redeemed INT NOT NULL DEFAULT 0,
  total_amount NUMERIC(12,2) NOT NULL,
  total_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
  order_status VARCHAR(40) NOT NULL DEFAULT 'pending_payment' CHECK (order_status IN ('pending_payment', 'payment_review', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled', 'refunded')),
  payment_status VARCHAR(40) NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'pending_verification', 'paid', 'rejected', 'refunded')),
  customer_notes TEXT DEFAULT '',
  admin_notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id),
  product_name_snapshot VARCHAR(220) NOT NULL,
  sku_snapshot VARCHAR(80) NOT NULL,
  condition_type VARCHAR(30) NOT NULL,
  quantity INT NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(12,2) NOT NULL,
  unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
  line_total NUMERIC(12,2) NOT NULL,
  warranty_days INT NOT NULL DEFAULT 365,
  serial_number VARCHAR(120)
);

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  payment_method VARCHAR(40) NOT NULL CHECK (payment_method IN ('bank_transfer', 'promptpay_qr', 'credit_card_gateway', 'cod', 'trade_in_credit')),
  amount NUMERIC(12,2) NOT NULL,
  slip_image_url TEXT,
  transfer_reference VARCHAR(120),
  paid_at TIMESTAMPTZ,
  verified_by UUID REFERENCES users(id),
  verified_at TIMESTAMPTZ,
  status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  rejection_reason TEXT,
  gateway_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shipments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID UNIQUE NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  carrier VARCHAR(80) NOT NULL DEFAULT 'Kerry Express',
  tracking_number VARCHAR(120),
  shipped_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'packed', 'in_transit', 'delivered')),
  notes TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS warranties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  warranty_code VARCHAR(50) UNIQUE NOT NULL,
  product_id UUID NOT NULL REFERENCES products(id),
  order_item_id UUID REFERENCES order_items(id) ON DELETE SET NULL,
  customer_id UUID NOT NULL REFERENCES customers(id),
  serial_number VARCHAR(120),
  warranty_days INT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'claimed', 'expired')),
  terms TEXT DEFAULT 'LOOPCORE Certified Protection Warranty',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. TRADE-IN WORKFLOW
CREATE TABLE IF NOT EXISTS trade_ins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number VARCHAR(40) UNIQUE NOT NULL,
  customer_id UUID NOT NULL REFERENCES customers(id),
  status VARCHAR(40) NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'inspecting', 'quoted', 'customer_accepted', 'customer_rejected', 'completed', 'cancelled', 'rejected')),
  work_status VARCHAR(40) NOT NULL DEFAULT 'received_request' CHECK (work_status IN ('received_request', 'item_received', 'inspecting', 'price_confirmed', 'payout_issued', 'closed', 'cancelled')),
  estimated_min_value NUMERIC(12,2) NOT NULL DEFAULT 0,
  estimated_max_value NUMERIC(12,2) NOT NULL DEFAULT 0,
  offered_cash_price NUMERIC(12,2),
  bonus_percent NUMERIC(5,2) NOT NULL DEFAULT 8.00,
  offered_credit_price NUMERIC(12,2),
  payout_type VARCHAR(30) NOT NULL DEFAULT 'store_credit' CHECK (payout_type IN ('store_credit', 'cash_transfer')),
  dropoff_method VARCHAR(40) NOT NULL DEFAULT 'store_dropoff',
  appointment_date TIMESTAMPTZ,
  inspection_notes TEXT DEFAULT '',
  appraised_by UUID REFERENCES users(id),
  converted_product_id UUID REFERENCES products(id),
  kyc_full_name VARCHAR(180),
  kyc_national_id_masked VARCHAR(32),
  kyc_national_id_encrypted TEXT,
  kyc_national_id_hmac VARCHAR(64),
  kyc_crypto_status VARCHAR(24) NOT NULL DEFAULT 'missing' CHECK (kyc_crypto_status IN ('aes_gcm_v1', 'legacy_hmac_only', 'missing')),
  kyc_phone VARCHAR(40),
  kyc_id_photo_url TEXT,
  pdpa_consent_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  pdpa_consented_at TIMESTAMPTZ,
  return_requested BOOLEAN NOT NULL DEFAULT FALSE,
  counter_offer_reason TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS trade_in_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trade_in_id UUID NOT NULL REFERENCES trade_ins(id) ON DELETE CASCADE,
  device_category VARCHAR(60) NOT NULL,
  brand VARCHAR(80) NOT NULL,
  model VARCHAR(140) NOT NULL,
  specs_text TEXT NOT NULL,
  condition_self_rating VARCHAR(30) NOT NULL DEFAULT 'good',
  condition_grade VARCHAR(5) CHECK (condition_grade IN ('A', 'B', 'C')),
  serial_number VARCHAR(120),
  has_box BOOLEAN NOT NULL DEFAULT FALSE,
  has_receipt BOOLEAN NOT NULL DEFAULT FALSE,
  photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT DEFAULT ''
);

-- 8. PC SERVICE & REPAIR
CREATE TABLE IF NOT EXISTS repairs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  repair_code VARCHAR(40) UNIQUE NOT NULL,
  customer_id UUID NOT NULL REFERENCES customers(id),
  service_type VARCHAR(40) NOT NULL CHECK (service_type IN ('custom_build', 'upgrade', 'repair', 'cleaning', 'diagnostic', 'os_software')),
  device_description VARCHAR(220) NOT NULL,
  symptom_description TEXT NOT NULL,
  photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  appointment_date DATE NOT NULL,
  appointment_slot VARCHAR(40) NOT NULL,
  customer_budget NUMERIC(12,2),
  assigned_technician_id UUID REFERENCES users(id),
  parts_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
  labor_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
  quoted_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  estimated_completion_date DATE,
  status VARCHAR(40) NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'diagnosing', 'awaiting_approval', 'repairing', 'waiting_parts', 'completed', 'delivered')),
  work_status VARCHAR(40) NOT NULL DEFAULT 'received_request' CHECK (work_status IN ('received_request', 'item_received', 'inspecting', 'service_or_parts', 'repaired_or_replaced', 'shipping_return', 'closed', 'cancelled')),
  technician_notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS repair_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  repair_id UUID NOT NULL REFERENCES repairs(id) ON DELETE CASCADE,
  previous_status VARCHAR(40),
  new_status VARCHAR(40) NOT NULL,
  note TEXT DEFAULT '',
  changed_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. REVIEWS, WISHLISTS, PC BUILDS, CART
CREATE TABLE IF NOT EXISTS reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID REFERENCES products(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  reviewer_name VARCHAR(120) NOT NULL,
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title VARCHAR(180) DEFAULT '',
  comment TEXT NOT NULL,
  is_verified_purchase BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_approved BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS wishlists (
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (customer_id, product_id)
);

CREATE TABLE IF NOT EXISTS pc_builds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  build_name VARCHAR(180) NOT NULL,
  budget NUMERIC(12,2),
  selected_parts JSONB NOT NULL DEFAULT '{}'::jsonb,
  total_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  estimated_wattage INT NOT NULL DEFAULT 0,
  compatibility_warnings JSONB NOT NULL DEFAULT '[]'::jsonb,
  status VARCHAR(30) NOT NULL DEFAULT 'saved' CHECK (status IN ('saved', 'submitted_for_review', 'reviewed', 'ordered')),
  customer_notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. NOTIFICATIONS, CMS, SETTINGS, AUDIT LOGS
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  type VARCHAR(40) NOT NULL DEFAULT 'system',
  link_url TEXT DEFAULT '/account',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settings (
  key VARCHAR(120) PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  category VARCHAR(60) NOT NULL DEFAULT 'general',
  description TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_email VARCHAR(255),
  actor_role VARCHAR(50),
  action VARCHAR(120) NOT NULL,
  entity_type VARCHAR(80) NOT NULL,
  entity_id TEXT,
  before_data JSONB,
  after_data JSONB,
  ip_address VARCHAR(80),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cms_banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(180) NOT NULL,
  title_th VARCHAR(180) NOT NULL,
  subtitle TEXT DEFAULT '',
  subtitle_th TEXT DEFAULT '',
  cta_label VARCHAR(80) DEFAULT 'Shop Now',
  cta_url VARCHAR(255) DEFAULT '/shop',
  image_url TEXT NOT NULL,
  placement VARCHAR(40) NOT NULL DEFAULT 'hero',
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cms_articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(180) UNIQUE NOT NULL,
  title VARCHAR(200) NOT NULL,
  title_th VARCHAR(200) NOT NULL,
  excerpt TEXT DEFAULT '',
  content TEXT NOT NULL,
  category VARCHAR(60) DEFAULT 'Guide',
  cover_image_url TEXT,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cms_faqs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question VARCHAR(255) NOT NULL,
  question_th VARCHAR(255) NOT NULL,
  answer TEXT NOT NULL,
  answer_th TEXT NOT NULL,
  category VARCHAR(60) DEFAULT 'General',
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- INDEXES FOR FAST QUERIES
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_condition ON products(condition_type, is_loop_certified);
CREATE INDEX IF NOT EXISTS idx_products_builder_role ON products(pc_builder_role);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(order_status, payment_status);
CREATE INDEX IF NOT EXISTS idx_repairs_customer ON repairs(customer_id);
CREATE INDEX IF NOT EXISTS idx_repairs_status ON repairs(status);
CREATE INDEX IF NOT EXISTS idx_trade_ins_customer ON trade_ins(customer_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
