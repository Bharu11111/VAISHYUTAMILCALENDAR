-- ============================================================================
-- Migration 0004: Horoscope, 27-Nakshatra Palan, Cultural CMS & Temples
-- Target: Google Cloud SQL PostgreSQL 16
-- ============================================================================

-- 1. 12 RASI HOROSCOPE ENTRIES (Daily, Weekly, Monthly, Yearly)
CREATE TABLE IF NOT EXISTS horoscope_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rasi_code SMALLINT NOT NULL CHECK (rasi_code BETWEEN 1 AND 12),
  period TEXT NOT NULL CHECK (period IN ('daily', 'weekly', 'monthly', 'yearly')),
  period_key TEXT NOT NULL, -- e.g. '2026-12-25', '2026-W52', '2026-12', '2027'
  period_label JSONB NOT NULL,
  scope TEXT NOT NULL DEFAULT 'GENERAL_RASI'
    CHECK (scope IN ('GENERAL_RASI', 'NAKSHATRA', 'PERSONALIZED_BIRTH_CHART')),
  general JSONB NOT NULL,
  work_business JSONB NOT NULL,
  finance JSONB NOT NULL,
  family JSONB NOT NULL,
  marriage JSONB NOT NULL,
  education JSONB NOT NULL,
  health JSONB NOT NULL,
  lucky_number TEXT NOT NULL,
  lucky_colour JSONB NOT NULL,
  remedy JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PUBLISHED')),
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (rasi_code, period, period_key, scope)
);

CREATE INDEX IF NOT EXISTS idx_horoscope_published_lookup
  ON horoscope_entries (period, period_key, rasi_code)
  WHERE status = 'PUBLISHED';

-- 2. 27 NAKSHATRA PALAN ENTRIES (New CMS Backing /nakshatra)
CREATE TABLE IF NOT EXISTS nakshatra_palan_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nakshatra_code SMALLINT NOT NULL CHECK (nakshatra_code BETWEEN 1 AND 27),
  period TEXT NOT NULL CHECK (period IN ('daily', 'weekly', 'monthly', 'yearly')),
  period_key TEXT NOT NULL,
  summary JSONB NOT NULL,
  career JSONB NOT NULL,
  family JSONB NOT NULL,
  remedy JSONB NOT NULL,
  lucky_colour JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT', 'PUBLISHED')),
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (nakshatra_code, period, period_key)
);

-- 3. MUHURTHAM CALENDAR
CREATE TABLE IF NOT EXISTS muhurthams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL CHECK (category IN (
    'marriage', 'engagement', 'housewarming', 'vehicle_purchase',
    'business_opening', 'ear_piercing', 'naming_ceremony',
    'upanayanam', 'bhoomi_pooja', 'vastu'
  )),
  date_ist DATE NOT NULL,
  tamil_date_label JSONB NOT NULL,
  time_range TEXT NOT NULL,
  nakshatra JSONB NOT NULL,
  tithi JSONB NOT NULL,
  rasi JSONB NOT NULL,
  lagnam JSONB NOT NULL,
  location TEXT NOT NULL DEFAULT 'Tamil Nadu',
  notes JSONB NOT NULL,
  published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_muhurthams_date_category
  ON muhurthams (date_ist, category) WHERE published = TRUE;

-- 4. VRATHAM CALENDAR
CREATE TABLE IF NOT EXISTS vrathams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vratham_type TEXT NOT NULL CHECK (vratham_type IN (
    'amavasai', 'pournami', 'ekadashi', 'pradosham', 'sashti',
    'sankatahara_chaturthi', 'krittikai', 'shivaratri', 'navaratri'
  )),
  name JSONB NOT NULL,
  date_ist DATE NOT NULL,
  tamil_date_label JSONB NOT NULL,
  timing TEXT NOT NULL,
  significance JSONB NOT NULL,
  notify_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vrathams_date_type
  ON vrathams (date_ist, vratham_type) WHERE published = TRUE;

-- 5. FESTIVALS CALENDAR
CREATE TABLE IF NOT EXISTS festivals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name JSONB NOT NULL,
  date_ist DATE NOT NULL,
  tamil_date_label JSONB NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('major', 'temple', 'regional')),
  region JSONB NOT NULL,
  description JSONB NOT NULL,
  accent_color TEXT NOT NULL DEFAULT '#C59B27',
  notify_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_festivals_date_published
  ON festivals (date_ist) WHERE published = TRUE;

-- 6. MAJOR PLANETARY GOCHARA TRANSITS (Guru, Sani, Rahu/Ketu Peyarchi)
CREATE TABLE IF NOT EXISTS gochara_transits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  planet TEXT NOT NULL CHECK (planet IN ('guru', 'sani', 'rahu', 'ketu', 'mars', 'sun', 'mercury', 'venus')),
  title JSONB NOT NULL,
  from_rasi SMALLINT NOT NULL CHECK (from_rasi BETWEEN 1 AND 12),
  to_rasi SMALLINT NOT NULL CHECK (to_rasi BETWEEN 1 AND 12),
  start_date_ist DATE NOT NULL,
  end_date_ist DATE NOT NULL,
  summary JSONB NOT NULL,
  rasi_effects JSONB NOT NULL,
  published BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. TAMIL NADU TEMPLES DIRECTORY (New CMS Backing /temples)
CREATE TABLE IF NOT EXISTS temples (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name JSONB NOT NULL,
  deity JSONB NOT NULL,
  district JSONB NOT NULL,
  timings TEXT NOT NULL,
  history JSONB NOT NULL,
  worship JSONB NOT NULL,
  festivals JSONB NOT NULL,
  image_url TEXT,
  published BOOLEAN NOT NULL DEFAULT TRUE,
  display_order SMALLINT NOT NULL DEFAULT 10,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
