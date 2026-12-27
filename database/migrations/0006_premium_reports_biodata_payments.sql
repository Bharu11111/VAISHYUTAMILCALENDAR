-- ============================================================================
-- Migration 0006: Subscriptions, 7-Day Daily Reports, Biodata PDF & Payments
-- Target: Google Cloud SQL PostgreSQL 16
-- ============================================================================

-- 1. SUBSCRIPTION PLAN CONFIG
CREATE TABLE IF NOT EXISTS subscription_plans (
  id TEXT PRIMARY KEY,
  name JSONB NOT NULL,
  price_inr INTEGER NOT NULL CHECK (price_inr > 0),
  duration_days SMALLINT NOT NULL CHECK (duration_days > 0),
  generation_time_ist TEXT NOT NULL DEFAULT '22:00',
  validation_time_ist TEXT NOT NULL DEFAULT '23:00',
  notification_time_ist TEXT NOT NULL DEFAULT '00:00',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. STATUTORY IMMUTABLE PAYMENT ARCHIVE (NEVER CASCADE DELETED ON ACCOUNT DELETION)
CREATE TABLE IF NOT EXISTS payment_records_legal_archive (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  archive_account_ref TEXT NOT NULL,
  gateway_name TEXT NOT NULL DEFAULT 'RAZORPAY',
  gateway_order_id TEXT NOT NULL UNIQUE,
  gateway_payment_id TEXT UNIQUE,
  service_type TEXT NOT NULL CHECK (service_type IN ('BIODATA_PDF', 'HOROSCOPE_SUBSCRIPTION', 'ASTROLOGER_AD')),
  amount_inr NUMERIC(10, 2) NOT NULL CHECK (amount_inr > 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'SUCCESS', 'FAILED', 'REFUNDED')),
  payment_method TEXT NOT NULL DEFAULT 'UPI',
  tax_invoice_number TEXT,
  webhook_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_archive_ref_created
  ON payment_records_legal_archive (archive_account_ref, created_at DESC);

-- 3. SERVER-VERIFIED USER ENTITLEMENTS (Strictly Separate from Login Status)
CREATE TABLE IF NOT EXISTS user_entitlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_code TEXT NOT NULL CHECK (plan_code IN ('DAILY_HOROSCOPE_30D', 'PERSONALIZED_DAILY_REPORT', 'BIODATA_PDF_CREDIT')),
  entitlement_status TEXT NOT NULL DEFAULT 'ACTIVE'
    CHECK (entitlement_status IN ('ACTIVE', 'EXPIRED', 'CANCELLED', 'REVOKED')),
  payment_archive_id UUID NOT NULL REFERENCES payment_records_legal_archive(id) ON DELETE RESTRICT,
  starts_at_utc TIMESTAMPTZ NOT NULL,
  ends_at_utc TIMESTAMPTZ NOT NULL,
  CHECK (ends_at_utc > starts_at_utc),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_entitlements_user_active
  ON user_entitlements (user_id, plan_code, ends_at_utc DESC)
  WHERE entitlement_status = 'ACTIVE';

-- 4. DAILY HOROSCOPE BATCH PIPELINE LOGS (10PM Gen -> 11PM Validate -> 12AM Notify)
CREATE TABLE IF NOT EXISTS daily_generation_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_date_ist DATE NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'GENERATED', 'VALIDATED', 'APPROVED', 'DELIVERED', 'FAILED')),
  subscribers_targeted INTEGER NOT NULL DEFAULT 0,
  delivered_count INTEGER NOT NULL DEFAULT 0,
  failed_count INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  generated_at TIMESTAMPTZ,
  validated_at TIMESTAMPTZ,
  notified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. PERMANENT NATAL HOROSCOPE BASELINE (NEVER DELETED BY 7-DAY CLEANUP)
CREATE TABLE IF NOT EXISTS user_natal_horoscopes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  birth_date DATE NOT NULL,
  birth_time TIME NOT NULL,
  birth_timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  birth_latitude NUMERIC(9, 6) NOT NULL,
  birth_longitude NUMERIC(9, 6) NOT NULL,
  calculation_method TEXT NOT NULL DEFAULT 'THIRUKANITHAM',
  ayanamsa_type TEXT NOT NULL DEFAULT 'LAHIRI_CHITRAPAKSHA',
  engine_version TEXT NOT NULL,
  lagna_rasi_code SMALLINT NOT NULL CHECK (lagna_rasi_code BETWEEN 1 AND 12),
  moon_rasi_code SMALLINT NOT NULL CHECK (moon_rasi_code BETWEEN 1 AND 12),
  moon_nakshatra_code SMALLINT NOT NULL CHECK (moon_nakshatra_code BETWEEN 1 AND 27),
  moon_pada SMALLINT NOT NULL CHECK (moon_pada BETWEEN 1 AND 4),
  natal_planetary_longitudes JSONB NOT NULL,
  birth_dasha_balance JSONB NOT NULL,
  calculated_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. PERMANENT ASTROLOGY INTERPRETATION RULES
CREATE TABLE IF NOT EXISTS astrology_interpretation_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_code TEXT NOT NULL UNIQUE,
  factor_type TEXT NOT NULL,
  condition_json JSONB NOT NULL,
  output_json JSONB NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. EPHEMERAL PERSONALIZED DAILY REPORTS (STRICT 7-DAY RETENTION)
CREATE TABLE IF NOT EXISTS personalized_daily_astrology_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  report_date_ist DATE NOT NULL,
  dasha_snapshot JSONB NOT NULL,
  gochara_snapshot JSONB NOT NULL,
  sections_payload JSONB NOT NULL,
  gcs_pdf_object_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  CHECK (expires_at = created_at + INTERVAL '7 days'),
  UNIQUE (user_id, report_date_ist)
);

CREATE INDEX IF NOT EXISTS idx_daily_reports_expires
  ON personalized_daily_astrology_reports (expires_at);

-- 8. MINIMAL NON-PII CLEANUP OPERATIONAL LOGS
CREATE TABLE IF NOT EXISTS daily_report_cleanup_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deleted_row_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('SUCCESS', 'FAILED')),
  executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. MATRIMONIAL BIODATA TEMPLATE CONFIG & USER ORDERS
CREATE TABLE IF NOT EXISTS biodata_template_config (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  config_json JSONB NOT NULL,
  price_inr INTEGER NOT NULL DEFAULT 10 CHECK (price_inr > 0),
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS biodata_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  language TEXT NOT NULL DEFAULT 'ta' CHECK (language IN ('ta', 'en')),
  profile_for TEXT NOT NULL CHECK (profile_for IN ('bride', 'groom')),
  draft_payload JSONB NOT NULL,
  photo_gcs_path TEXT,
  pdf_gcs_path TEXT,
  payment_status TEXT NOT NULL DEFAULT 'UNPAID' CHECK (payment_status IN ('UNPAID', 'PAID')),
  payment_archive_id UUID REFERENCES payment_records_legal_archive(id) ON DELETE RESTRICT,
  paid_amount_inr INTEGER,
  generated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. PUSH NOTIFICATION CAMPAIGNS
CREATE TABLE IF NOT EXISTS notification_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title JSONB NOT NULL,
  body JSONB NOT NULL,
  campaign_type TEXT NOT NULL CHECK (campaign_type IN ('FESTIVAL', 'CHANDRASHTAMAM', 'PREMIUM_HOROSCOPE', 'CUSTOM')),
  target_audience TEXT NOT NULL DEFAULT 'ALL',
  scheduled_for TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PENDING', 'SCHEDULED', 'SENT', 'FAILED')),
  sent_count INTEGER NOT NULL DEFAULT 0,
  delivered_count INTEGER NOT NULL DEFAULT 0,
  failed_count INTEGER NOT NULL DEFAULT 0,
  created_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sent_at TIMESTAMPTZ
);
