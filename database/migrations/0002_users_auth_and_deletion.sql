-- ============================================================================
-- Migration 0002: Users, Firebase Identity Bridge, Personalization & Deletion
-- Target: Google Cloud SQL PostgreSQL 16
-- ============================================================================

-- 1. CORE USER IDENTITY (1:1 Firebase Phone Auth UID)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firebase_uid TEXT UNIQUE,
  mobile_e164 TEXT UNIQUE
    CHECK (mobile_e164 IS NULL OR mobile_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  account_status TEXT NOT NULL DEFAULT 'ACTIVE'
    CHECK (account_status IN ('ACTIVE', 'SUSPENDED', 'DELETION_PENDING', 'DELETED')),
  registration_source TEXT NOT NULL DEFAULT 'MOBILE_WEB'
    CHECK (registration_source IN ('ANDROID_APP', 'MOBILE_WEB', 'DESKTOP_WEB')),
  device_type TEXT NOT NULL DEFAULT 'Android'
    CHECK (device_type IN ('Android', 'iOS', 'Web')),
  archive_account_ref TEXT NOT NULL UNIQUE,
  last_login_at TIMESTAMPTZ,
  last_active_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_users_status_created
  ON users (account_status, created_at DESC);

-- 2. USER PROFILES (Purged on permanent deletion)
CREATE TABLE IF NOT EXISTS user_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL CHECK (char_length(trim(display_name)) >= 2),
  preferred_language TEXT NOT NULL DEFAULT 'ta' CHECK (preferred_language IN ('ta', 'en')),
  font_scale TEXT NOT NULL DEFAULT 'normal' CHECK (font_scale IN ('normal', 'large')),
  default_location_id TEXT NOT NULL DEFAULT 'pollachi',
  state TEXT NOT NULL DEFAULT 'Tamil Nadu',
  district TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  rasi_code SMALLINT CHECK (rasi_code IS NULL OR rasi_code BETWEEN 1 AND 12),
  nakshatra_code SMALLINT CHECK (nakshatra_code IS NULL OR nakshatra_code BETWEEN 1 AND 27),
  gender TEXT CHECK (gender IS NULL OR gender IN ('male', 'female', 'other')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_profiles_geo
  ON user_profiles (state, district, city);

-- 3. PRIVATE BIRTH DETAILS (Strictly private; purged on permanent deletion)
CREATE TABLE IF NOT EXISTS user_birth_details (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  birth_date DATE,
  birth_time TIME,
  birth_place_name TEXT,
  birth_latitude NUMERIC(9, 6),
  birth_longitude NUMERIC(9, 6),
  birth_timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  has_exact_birth_time BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. NOTIFICATION PREFERENCES
CREATE TABLE IF NOT EXISTS user_notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  daily_panchangam BOOLEAN NOT NULL DEFAULT TRUE,
  festivals BOOLEAN NOT NULL DEFAULT TRUE,
  vratham BOOLEAN NOT NULL DEFAULT TRUE,
  chandrashtamam BOOLEAN NOT NULL DEFAULT TRUE,
  premium_horoscope BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. REGISTERED DEVICES & FCM TOKENS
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
  ON user_devices (user_id, is_active) WHERE is_active = TRUE;

-- 6. CHANGE MOBILE REQUESTS (15-min TTL)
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

-- 7. USER SAVED REMINDERS & NOTES
CREATE TABLE IF NOT EXISTS user_saved_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  record_type TEXT NOT NULL CHECK (record_type IN ('birthday', 'anniversary', 'saved_date', 'favorite', 'note')),
  title TEXT NOT NULL,
  target_date DATE,
  notes TEXT,
  reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_saved_records_user
  ON user_saved_records (user_id, target_date);

-- 8. USER FAVORITES
CREATE TABLE IF NOT EXISTS user_favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_key TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('festival', 'nakshatra', 'rasi', 'muhurtham', 'temple', 'date')),
  title_ta TEXT NOT NULL,
  title_en TEXT NOT NULL,
  subtitle_ta TEXT NOT NULL DEFAULT '',
  subtitle_en TEXT NOT NULL DEFAULT '',
  route_path TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, item_key)
);

-- 9. 7-STEP ACCOUNT DELETION REQUESTS (Google Play Compliant)
CREATE TABLE IF NOT EXISTS user_account_deletion_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  archive_account_ref TEXT NOT NULL,
  reason TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'GRACE_PERIOD'
    CHECK (status IN ('GRACE_PERIOD', 'CANCELLED', 'COMPLETED')),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  scheduled_purge_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  completed_at TIMESTAMPTZ,
  processed_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_deletion_requests_due
  ON user_account_deletion_requests (scheduled_purge_at)
  WHERE status = 'GRACE_PERIOD';

-- 10. USER SUPPORT & FEEDBACK TICKETS
CREATE TABLE IF NOT EXISTS user_feedback_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  user_name TEXT NOT NULL,
  category TEXT NOT NULL
    CHECK (category IN ('CALENDAR_ACCURACY', 'PANCHANGAM_TIMING', 'BIODATA_PDF', 'APP_BUG', 'FEATURE_REQUEST', 'SUPPORT')),
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'REVIEWED', 'RESOLVED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
