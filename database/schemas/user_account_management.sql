-- ============================================================================
-- MITHRA TAMIL CALENDAR — PHASE 2 DATABASE PLANNING BLUEPRINT ONLY
-- Module: User Account Management (Firebase Auth + Cloud SQL PostgreSQL 16)
-- ============================================================================
-- IMPORTANT:
--   * Planning artifact ONLY. Do NOT execute migrations or create cloud DBs yet.
--   * Authentication identity lives in Firebase Authentication (`firebase_uid`).
--   * User profile, birth details, preferences, entitlements, and legal payment
--     archives live in Cloud SQL PostgreSQL 16.
--   * Login status is STRICTLY separated from Premium Entitlement verification.
--   * Account deletion purges all PII, birth details, natal charts, biodata,
--     FCM tokens, and daily reports while preserving statutory payment records
--     separately in `payment_records_legal_archive` (NO ON DELETE CASCADE).
-- ============================================================================

-- 1. CORE USER IDENTITY BRIDGE (Maps 1:1 to Firebase Auth UID)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firebase_uid TEXT UNIQUE, -- Set to NULL on permanent account deletion
  mobile_e164 TEXT UNIQUE   -- Format: +919842212345; set to NULL on deletion
    CHECK (mobile_e164 IS NULL OR mobile_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  account_status TEXT NOT NULL DEFAULT 'ACTIVE'
    CHECK (account_status IN ('ACTIVE', 'SUSPENDED', 'DELETION_PENDING', 'DELETED')),
  archive_account_ref TEXT NOT NULL UNIQUE, -- Non-reversible opaque ref linking legal payment archive
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_users_status_created
  ON users (account_status, created_at DESC);

-- 2. USER PROFILE (Purged on Account Deletion)
CREATE TABLE IF NOT EXISTS user_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL CHECK (char_length(trim(display_name)) >= 2),
  preferred_language TEXT NOT NULL DEFAULT 'ta' CHECK (preferred_language IN ('ta', 'en')),
  default_location_id TEXT NOT NULL DEFAULT 'pollachi',
  rasi_code SMALLINT CHECK (rasi_code IS NULL OR rasi_code BETWEEN 1 AND 12),
  nakshatra_code SMALLINT CHECK (nakshatra_code IS NULL OR nakshatra_code BETWEEN 1 AND 27),
  gender TEXT CHECK (gender IS NULL OR gender IN ('MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. PRIVATE BIRTH DETAILS (Progressive Optional Data; Strictly Private; Purged on Delete)
CREATE TABLE IF NOT EXISTS user_birth_details (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  birth_date DATE,
  birth_time TIME, -- Optional at signup; required only for full Jathagam / Personalized Daily Reports
  birth_place_name TEXT,
  birth_latitude NUMERIC(9, 6),
  birth_longitude NUMERIC(9, 6),
  birth_timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  has_exact_birth_time BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. NOTIFICATION PREFERENCES (Purged on Account Deletion)
CREATE TABLE IF NOT EXISTS user_notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  daily_panchangam_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  festivals_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  vratham_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  chandrashtamam_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  premium_horoscope_midnight_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  personalized_daily_report_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  quiet_hours_start TIME,
  quiet_hours_end TIME,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. REGISTERED DEVICES & FCM PUSH TOKENS (Website & Android App; Purged on Delete)
CREATE TABLE IF NOT EXISTS user_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('WEBSITE', 'ANDROID_APP')),
  fcm_token TEXT NOT NULL UNIQUE,
  device_label TEXT NOT NULL DEFAULT '',
  app_version TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_devices_user_active
  ON user_devices (user_id, is_active);

-- 6. CHANGE MOBILE NUMBER REQUESTS (Short-Lived 15-Minute Verification Workflow)
CREATE TABLE IF NOT EXISTS user_mobile_change_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  old_mobile_e164 TEXT NOT NULL,
  new_mobile_e164 TEXT NOT NULL CHECK (new_mobile_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'COMPLETED', 'EXPIRED', 'CANCELLED')),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '15 minutes'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_mobile_change_user_status
  ON user_mobile_change_requests (user_id, status, expires_at DESC);

-- 7. SERVER-SIDE PREMIUM ENTITLEMENTS (Strictly Separate from Login Status)
-- Only populated/updated by backend payment verification webhooks (never client requests).
CREATE TABLE IF NOT EXISTS user_entitlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_code TEXT NOT NULL
    CHECK (plan_code IN ('DAILY_HOROSCOPE_30D', 'PERSONALIZED_DAILY_REPORT', 'BIODATA_PDF_CREDIT')),
  entitlement_status TEXT NOT NULL DEFAULT 'ACTIVE'
    CHECK (entitlement_status IN ('ACTIVE', 'EXPIRED', 'CANCELLED', 'REVOKED')),
  verified_payment_archive_id UUID NOT NULL, -- Links to verified payment record
  starts_at_utc TIMESTAMPTZ NOT NULL,
  ends_at_utc TIMESTAMPTZ NOT NULL,
  CHECK (ends_at_utc > starts_at_utc),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_entitlements_active_lookup
  ON user_entitlements (user_id, plan_code, entitlement_status, ends_at_utc DESC);

-- Security Invoker view used by API Entitlement Guard
CREATE OR REPLACE VIEW v_active_user_entitlements
WITH (security_invoker = true) AS
SELECT user_id, plan_code, starts_at_utc, ends_at_utc
FROM user_entitlements
WHERE entitlement_status = 'ACTIVE'
  AND starts_at_utc <= NOW()
  AND ends_at_utc > NOW();

-- 8. STATUTORY PAYMENT RECORDS ARCHIVE (PRESERVED SEPARATELY ON ACCOUNT DELETION)
-- CRITICAL: NO foreign-key ON DELETE CASCADE to `users`. Retained for tax/GST compliance
-- without storing birth details, horoscopes, or active profile PII.
CREATE TABLE IF NOT EXISTS payment_records_legal_archive (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  archive_account_ref TEXT NOT NULL, -- Opaque non-reversible account hash
  invoice_number TEXT NOT NULL UNIQUE,
  gateway_provider TEXT NOT NULL DEFAULT 'RAZORPAY',
  gateway_order_id TEXT NOT NULL,
  gateway_payment_id TEXT UNIQUE,
  service_type TEXT NOT NULL
    CHECK (service_type IN ('HOROSCOPE_SUBSCRIPTION', 'PERSONALIZED_DAILY_REPORT', 'BIODATA_PDF', 'ASTROLOGER_AD')),
  subtotal_inr NUMERIC(10, 2) NOT NULL CHECK (subtotal_inr >= 0),
  gst_amount_inr NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (gst_amount_inr >= 0),
  total_amount_inr NUMERIC(10, 2) NOT NULL CHECK (total_amount_inr >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  payment_status TEXT NOT NULL
    CHECK (payment_status IN ('PENDING', 'SUCCESS', 'FAILED', 'REFUNDED')),
  paid_at_utc TIMESTAMPTZ,
  retention_until_date DATE NOT NULL DEFAULT ((NOW() + INTERVAL '8 years')::DATE),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_archive_ref_date
  ON payment_records_legal_archive (archive_account_ref, created_at DESC);

-- 9. ACCOUNT DELETION REQUESTS & PURGE VERIFICATION LEDGER (Web & Android)
CREATE TABLE IF NOT EXISTS account_deletion_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  archive_account_ref TEXT NOT NULL,
  request_channel TEXT NOT NULL CHECK (request_channel IN ('WEBSITE', 'ANDROID_APP', 'WEB_PUBLIC_PORTAL')),
  reason_code TEXT DEFAULT '',
  otp_reverified_at TIMESTAMPTZ NOT NULL,
  firebase_auth_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  profile_and_devices_purged BOOLEAN NOT NULL DEFAULT FALSE,
  birth_and_natal_data_purged BOOLEAN NOT NULL DEFAULT FALSE,
  daily_reports_and_pdfs_purged BOOLEAN NOT NULL DEFAULT FALSE,
  biodata_and_photos_purged BOOLEAN NOT NULL DEFAULT FALSE,
  legal_payment_archive_preserved BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'REQUESTED'
    CHECK (status IN ('REQUESTED', 'PROCESSING', 'COMPLETED', 'FAILED')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_account_deletion_status
  ON account_deletion_requests (status, requested_at DESC);

-- 10. HELP & SUPPORT TICKETS (Anonymized on Account Deletion via ON DELETE SET NULL)
CREATE TABLE IF NOT EXISTS support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  category TEXT NOT NULL
    CHECK (category IN ('OTP_LOGIN', 'SUBSCRIPTION_PAYMENT', 'BIODATA_PDF', 'PANCHANGAM_ASTROLOGY', 'ACCOUNT_DELETION', 'OTHER')),
  subject TEXT NOT NULL CHECK (char_length(trim(subject)) >= 3),
  message TEXT NOT NULL CHECK (char_length(trim(message)) >= 10),
  status TEXT NOT NULL DEFAULT 'OPEN'
    CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_support_tickets_user_status
  ON support_tickets (user_id, status, created_at DESC);

-- 11. LEGAL POLICIES (Privacy Policy, Terms & Conditions, Refund Policy)
CREATE TABLE IF NOT EXISTS legal_policy_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_type TEXT NOT NULL CHECK (policy_type IN ('PRIVACY_POLICY', 'TERMS_CONDITIONS', 'REFUND_POLICY')),
  version_code TEXT NOT NULL,
  content_ta TEXT NOT NULL,
  content_en TEXT NOT NULL,
  effective_from_ist DATE NOT NULL,
  is_current BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (policy_type, version_code)
);

CREATE TABLE IF NOT EXISTS user_policy_acceptances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  policy_version_id UUID NOT NULL REFERENCES legal_policy_versions(id) ON DELETE RESTRICT,
  accepted_channel TEXT NOT NULL CHECK (accepted_channel IN ('WEBSITE', 'ANDROID_APP')),
  accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, policy_version_id)
);

-- 12. MINIMAL NON-PII AUTH & ACCOUNT SECURITY AUDIT LOGS
CREATE TABLE IF NOT EXISTS user_auth_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  archive_account_ref TEXT NOT NULL,
  event_type TEXT NOT NULL
    CHECK (event_type IN ('REGISTER', 'LOGIN_OTP', 'LOGOUT', 'LOGOUT_ALL', 'MOBILE_CHANGED', 'BIRTH_DETAILS_UPDATED', 'ACCOUNT_DELETION_REQUESTED', 'ACCOUNT_DELETED')),
  channel TEXT NOT NULL CHECK (channel IN ('WEBSITE', 'ANDROID_APP')),
  outcome TEXT NOT NULL CHECK (outcome IN ('SUCCESS', 'DENIED', 'FAILED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_auth_audit_created
  ON user_auth_audit_logs (created_at DESC);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES — OWNER-SCOPED & IMMUTABLE LEGAL ARCHIVE
-- ============================================================================
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_birth_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_mobile_change_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_records_legal_archive ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_deletion_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_policy_acceptances ENABLE ROW LEVEL SECURITY;

-- Owner-only access to Profile, Birth Details, Notifications & Devices
CREATE POLICY user_profile_owner_all ON user_profiles
  FOR ALL
  USING (user_id::text = current_setting('app.current_user_id', TRUE))
  WITH CHECK (user_id::text = current_setting('app.current_user_id', TRUE));

CREATE POLICY user_birth_owner_all ON user_birth_details
  FOR ALL
  USING (user_id::text = current_setting('app.current_user_id', TRUE))
  WITH CHECK (user_id::text = current_setting('app.current_user_id', TRUE));

CREATE POLICY user_notif_owner_all ON user_notification_preferences
  FOR ALL
  USING (user_id::text = current_setting('app.current_user_id', TRUE))
  WITH CHECK (user_id::text = current_setting('app.current_user_id', TRUE));

CREATE POLICY user_devices_owner_all ON user_devices
  FOR ALL
  USING (user_id::text = current_setting('app.current_user_id', TRUE))
  WITH CHECK (user_id::text = current_setting('app.current_user_id', TRUE));

-- Entitlements: Users may READ only; ONLY backend payment verifier can INSERT/UPDATE
CREATE POLICY user_entitlements_owner_read ON user_entitlements
  FOR SELECT
  USING (user_id::text = current_setting('app.current_user_id', TRUE));

-- Legal Payment Archive: Append-only by payment service; users read ONLY their own archive_account_ref
CREATE POLICY payment_archive_owner_read ON payment_records_legal_archive
  FOR SELECT
  USING (
    archive_account_ref = current_setting('app.current_archive_ref', TRUE)
    OR current_setting('app.staff_permissions', TRUE) LIKE '%payments:view%'
  );

-- Support Tickets: Owner read/create only
CREATE POLICY support_tickets_owner_read ON support_tickets
  FOR SELECT
  USING (
    user_id::text = current_setting('app.current_user_id', TRUE)
    OR current_setting('app.staff_permissions', TRUE) LIKE '%users:view%'
  );

CREATE POLICY support_tickets_owner_insert ON support_tickets
  FOR INSERT
  WITH CHECK (user_id IS NULL OR user_id::text = current_setting('app.current_user_id', TRUE));
