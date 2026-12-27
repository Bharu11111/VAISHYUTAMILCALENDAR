-- ============================================================================
-- Migration 0008: Reference Masters, Authoritative Date Conversion,
--                 Chandrashtamam, Engine Config & User Notification Inbox
-- Target: Google Cloud SQL PostgreSQL 16 (Vaishyu Tamil Calendar)
-- ============================================================================

-- 1. CANONICAL TAMIL MONTHS MASTER (12 Solar Months)
CREATE TABLE IF NOT EXISTS tamil_months (
  id SMALLINT PRIMARY KEY CHECK (id BETWEEN 1 AND 12),
  code TEXT NOT NULL UNIQUE,
  name_ta TEXT NOT NULL,
  name_en TEXT NOT NULL,
  solar_rasi_code SMALLINT NOT NULL CHECK (solar_rasi_code BETWEEN 1 AND 12),
  gregorian_span_ta TEXT NOT NULL DEFAULT '',
  gregorian_span_en TEXT NOT NULL DEFAULT '',
  significance_ta TEXT NOT NULL DEFAULT '',
  significance_en TEXT NOT NULL DEFAULT ''
);

-- 2. CANONICAL 12 RASI MASTER
CREATE TABLE IF NOT EXISTS rasi_master (
  code SMALLINT PRIMARY KEY CHECK (code BETWEEN 1 AND 12),
  slug TEXT NOT NULL UNIQUE,
  name_ta TEXT NOT NULL,
  name_en TEXT NOT NULL,
  symbol TEXT NOT NULL,
  lord_ta TEXT NOT NULL,
  lord_en TEXT NOT NULL,
  element_ta TEXT NOT NULL,
  element_en TEXT NOT NULL,
  chandrashtamam_rasi SMALLINT NOT NULL CHECK (chandrashtamam_rasi BETWEEN 1 AND 12)
);

-- 3. CANONICAL 27 NAKSHATRA MASTER
CREATE TABLE IF NOT EXISTS nakshatra_master (
  code SMALLINT PRIMARY KEY CHECK (code BETWEEN 1 AND 27),
  name_ta TEXT NOT NULL,
  name_en TEXT NOT NULL,
  primary_rasi_code SMALLINT NOT NULL REFERENCES rasi_master(code) ON DELETE RESTRICT,
  lord_ta TEXT NOT NULL,
  lord_en TEXT NOT NULL,
  deity_ta TEXT NOT NULL,
  deity_en TEXT NOT NULL
);

-- 4. CANONICAL 30 TITHI MASTER (1..15 Shukla, 16..30 Krishna)
CREATE TABLE IF NOT EXISTS tithi_master (
  code SMALLINT PRIMARY KEY CHECK (code BETWEEN 1 AND 30),
  paksha TEXT NOT NULL CHECK (paksha IN ('SHUKLA', 'KRISHNA')),
  name_ta TEXT NOT NULL,
  name_en TEXT NOT NULL
);

-- 5. CANONICAL 27 YOGA MASTER
CREATE TABLE IF NOT EXISTS yoga_master (
  code SMALLINT PRIMARY KEY CHECK (code BETWEEN 1 AND 27),
  name_ta TEXT NOT NULL,
  name_en TEXT NOT NULL
);

-- 6. CANONICAL 11 KARANA MASTER
CREATE TABLE IF NOT EXISTS karana_master (
  code SMALLINT PRIMARY KEY CHECK (code BETWEEN 1 AND 11),
  name_ta TEXT NOT NULL,
  name_en TEXT NOT NULL,
  is_movable BOOLEAN NOT NULL DEFAULT TRUE
);

-- 7. AUTHORITATIVE ENGLISH <-> TAMIL DATE CONVERSION MAP
-- Populated by internal Thirukanitham + Skyfield/DE440 engine; never hardcoded in frontend.
CREATE TABLE IF NOT EXISTS english_tamil_date_map (
  gregorian_date DATE PRIMARY KEY,
  calendar_year SMALLINT NOT NULL REFERENCES calendar_years(year) ON DELETE CASCADE,
  tamil_year_index SMALLINT NOT NULL CHECK (tamil_year_index BETWEEN 1 AND 60),
  tamil_year_ta TEXT NOT NULL,
  tamil_year_en TEXT NOT NULL,
  tamil_month_id SMALLINT NOT NULL REFERENCES tamil_months(id) ON DELETE RESTRICT,
  tamil_day SMALLINT NOT NULL CHECK (tamil_day BETWEEN 1 AND 32),
  sankranti_utc TIMESTAMPTZ,
  is_month_start BOOLEAN NOT NULL DEFAULT FALSE,
  validation_status TEXT NOT NULL DEFAULT 'TEST_UNVALIDATED'
    CHECK (validation_status IN ('TEST_UNVALIDATED', 'VALIDATED', 'PUBLISHED')),
  engine_version TEXT NOT NULL DEFAULT '0.1.0',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_english_tamil_reverse_lookup
  ON english_tamil_date_map (calendar_year, tamil_month_id, tamil_day);

CREATE INDEX IF NOT EXISTS idx_english_tamil_samvatsara_lookup
  ON english_tamil_date_map (tamil_year_index, tamil_month_id, tamil_day);

-- 8. STRUCTURED INDEXABLE COLUMNS ON PANCHANGAM & DAILY GOCHARA
ALTER TABLE panchangam_daily
  ADD COLUMN IF NOT EXISTS tithi_code SMALLINT REFERENCES tithi_master(code) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS tithi_end_ist TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS nakshatra_code SMALLINT REFERENCES nakshatra_master(code) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS nakshatra_end_ist TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS yoga_code SMALLINT REFERENCES yoga_master(code) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS karana_code SMALLINT REFERENCES karana_master(code) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS sun_rasi_code SMALLINT REFERENCES rasi_master(code) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS moon_rasi_code SMALLINT REFERENCES rasi_master(code) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS validation_status TEXT NOT NULL DEFAULT 'TEST_UNVALIDATED'
    CHECK (validation_status IN ('TEST_UNVALIDATED', 'VALIDATED', 'PUBLISHED'));

ALTER TABLE daily_gochara_positions
  ADD COLUMN IF NOT EXISTS speed_deg_per_day NUMERIC(9, 5),
  ADD COLUMN IF NOT EXISTS nakshatra_code SMALLINT REFERENCES nakshatra_master(code) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS nakshatra_pada SMALLINT CHECK (nakshatra_pada IS NULL OR nakshatra_pada BETWEEN 1 AND 4),
  ADD COLUMN IF NOT EXISTS validation_status TEXT NOT NULL DEFAULT 'TEST_UNVALIDATED'
    CHECK (validation_status IN ('TEST_UNVALIDATED', 'VALIDATED', 'PUBLISHED'));

-- 9. DAILY CHANDRASHTAMAM SCHEDULE (Fast Date & Monthly-By-Rasi Lookups)
CREATE TABLE IF NOT EXISTS chandrashtamam_daily (
  date_ist DATE NOT NULL,
  location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
  rasi_code SMALLINT NOT NULL REFERENCES rasi_master(code) ON DELETE RESTRICT,
  nakshatra_codes SMALLINT[] NOT NULL DEFAULT '{}',
  starts_at_ist TIMESTAMPTZ,
  ends_at_ist TIMESTAMPTZ,
  advisory JSONB NOT NULL DEFAULT '{}'::JSONB,
  validation_status TEXT NOT NULL DEFAULT 'TEST_UNVALIDATED'
    CHECK (validation_status IN ('TEST_UNVALIDATED', 'VALIDATED', 'PUBLISHED')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (date_ist, location_id, rasi_code)
);

CREATE INDEX IF NOT EXISTS idx_chandrashtamam_rasi_date
  ON chandrashtamam_daily (rasi_code, location_id, date_ist);

-- 10. PER-USER NOTIFICATION INBOX (Backs /notifications Read/Unread State)
CREATE TABLE IF NOT EXISTS user_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  campaign_id UUID REFERENCES notification_campaigns(id) ON DELETE SET NULL,
  category TEXT NOT NULL DEFAULT 'custom'
    CHECK (category IN ('festival', 'horoscope', 'muhurtham', 'chandrashtamam', 'account', 'custom')),
  title JSONB NOT NULL,
  body JSONB NOT NULL,
  deep_link TEXT NOT NULL DEFAULT '/',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_notifications_user_created
  ON user_notifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_notifications_unread
  ON user_notifications (user_id, created_at DESC)
  WHERE is_read = FALSE;

-- 11. INTERNAL ASTROLOGY ENGINE CONFIGURATION SINGLETON
CREATE TABLE IF NOT EXISTS astrology_engine_config (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  calculation_method TEXT NOT NULL DEFAULT 'THIRUKANITHAM',
  ayanamsa_type TEXT NOT NULL DEFAULT 'LAHIRI_CHITRAPAKSHA'
    CHECK (ayanamsa_type IN ('LAHIRI_CHITRAPAKSHA', 'TRUE_CHITRA', 'KP', 'RAMAN')),
  lunar_node_mode TEXT NOT NULL DEFAULT 'TRUE_NODE'
    CHECK (lunar_node_mode IN ('TRUE_NODE', 'MEAN_NODE')),
  ephemeris_dataset TEXT NOT NULL DEFAULT 'NASA_JPL_DE440S',
  engine_version TEXT NOT NULL DEFAULT '0.1.0',
  default_location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
  last_validated_at TIMESTAMPTZ,
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
