-- ============================================================================
-- Migration 0003: Multi-Year Tamil Calendar, Panchangam, Overrides & Gochara
-- Target: Google Cloud SQL PostgreSQL 16
-- ============================================================================

-- 1. MULTI-YEAR CALENDAR LIFECYCLE (Never auto-published until validated)
CREATE TABLE IF NOT EXISTS calendar_years (
  year SMALLINT PRIMARY KEY CHECK (year BETWEEN 2020 AND 2150),
  status TEXT NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT', 'CALCULATED', 'VALIDATED', 'PUBLISHED', 'ARCHIVED')),
  tamil_year_span JSONB NOT NULL,
  days_count SMALLINT NOT NULL CHECK (days_count IN (365, 366)),
  calculation_completed BOOLEAN NOT NULL DEFAULT FALSE,
  validation_completed BOOLEAN NOT NULL DEFAULT FALSE,
  engine_version TEXT NOT NULL DEFAULT '1.0.0',
  validation_notes TEXT NOT NULL DEFAULT '',
  calculated_at TIMESTAMPTZ,
  validated_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  archived_at TIMESTAMPTZ,
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. DAILY CALENDAR GRID DATA (Partition-ready by calendar_year)
CREATE TABLE IF NOT EXISTS calendar_days (
  date_ist DATE PRIMARY KEY,
  calendar_year SMALLINT NOT NULL REFERENCES calendar_years(year) ON DELETE CASCADE,
  month_num SMALLINT NOT NULL CHECK (month_num BETWEEN 1 AND 12),
  day_num SMALLINT NOT NULL CHECK (day_num BETWEEN 1 AND 31),
  tamil_date SMALLINT NOT NULL CHECK (tamil_date BETWEEN 1 AND 32),
  tamil_month JSONB NOT NULL,
  tamil_year JSONB NOT NULL,
  weekday JSONB NOT NULL,
  paksha JSONB NOT NULL,
  tithi JSONB NOT NULL,
  nakshatra JSONB NOT NULL,
  yoga JSONB NOT NULL,
  karana JSONB NOT NULL,
  is_amavasai BOOLEAN NOT NULL DEFAULT FALSE,
  is_pournami BOOLEAN NOT NULL DEFAULT FALSE,
  is_ekadashi BOOLEAN NOT NULL DEFAULT FALSE,
  is_pradosham BOOLEAN NOT NULL DEFAULT FALSE,
  is_sashti BOOLEAN NOT NULL DEFAULT FALSE,
  is_muhurtham BOOLEAN NOT NULL DEFAULT FALSE,
  is_karinaal BOOLEAN NOT NULL DEFAULT FALSE,
  festivals JSONB NOT NULL DEFAULT '[]'::JSONB,
  vrathams JSONB NOT NULL DEFAULT '[]'::JSONB,
  holidays TEXT[] NOT NULL DEFAULT '{}',
  special_note JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_calendar_days_year_month
  ON calendar_days (calendar_year, month_num, day_num);

-- 3. LOCATION-AWARE DAILY PANCHANGAM (Engine-Calculated Base)
CREATE TABLE IF NOT EXISTS panchangam_daily (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date_ist DATE NOT NULL REFERENCES calendar_days(date_ist) ON DELETE CASCADE,
  location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
  tamil_date_label JSONB NOT NULL,
  tamil_year JSONB NOT NULL,
  weekday JSONB NOT NULL,
  tithi JSONB NOT NULL,
  nakshatra JSONB NOT NULL,
  next_nakshatra JSONB NOT NULL,
  yoga JSONB NOT NULL,
  karana JSONB NOT NULL,
  paksha JSONB NOT NULL,
  sun_rasi JSONB NOT NULL,
  moon_rasi JSONB NOT NULL,
  sunrise TEXT NOT NULL,
  sunset TEXT NOT NULL,
  moonrise TEXT NOT NULL,
  moonset TEXT NOT NULL,
  rahu_kalam TEXT NOT NULL,
  yamagandam TEXT NOT NULL,
  kuligai TEXT NOT NULL,
  nalla_neram_morning TEXT NOT NULL,
  nalla_neram_evening TEXT NOT NULL,
  gowri_nalla_neram_morning TEXT NOT NULL,
  gowri_nalla_neram_evening TEXT NOT NULL,
  abhijit_muhurtham TEXT NOT NULL,
  durmuhurtham TEXT NOT NULL,
  amritadi_yoga JSONB NOT NULL,
  chandrashtamam JSONB NOT NULL,
  tamil_month_change JSONB,
  ayana_change JSONB,
  eclipse_info JSONB,
  engine_version TEXT NOT NULL,
  calculation_method TEXT NOT NULL DEFAULT 'Thirukanitham',
  ayanamsa TEXT NOT NULL DEFAULT 'Lahiri (Chitrapaksha)',
  calculated_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (date_ist, location_id)
);

-- 4. ADMIN PANCHANGAM EDITORIAL OVERRIDES (Protected from Engine Re-runs!)
CREATE TABLE IF NOT EXISTS panchangam_admin_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date_ist DATE NOT NULL,
  location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
  override_payload JSONB NOT NULL DEFAULT '{}'::JSONB,
  override_reason TEXT NOT NULL DEFAULT '',
  published BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (date_ist, location_id)
);

-- 5. DAILY GOCHARA (9 PLANETS FIXED-SIGN POSITIONS FOR SOUTH INDIAN CHART)
CREATE TABLE IF NOT EXISTS daily_gochara_positions (
  date_ist DATE NOT NULL,
  planet_code TEXT NOT NULL CHECK (planet_code IN ('SU', 'MO', 'MA', 'ME', 'JU', 'VE', 'SA', 'RA', 'KE')),
  rasi_code SMALLINT NOT NULL CHECK (rasi_code BETWEEN 1 AND 12),
  longitude_deg NUMERIC(8, 4),
  is_retrograde BOOLEAN NOT NULL DEFAULT FALSE,
  source_type TEXT NOT NULL DEFAULT 'EPHEMERIS_ENGINE'
    CHECK (source_type IN ('DEMO_SAMPLE', 'EPHEMERIS_ENGINE', 'ADMIN_OVERRIDE')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (date_ist, planet_code)
);

-- 6. HOLIDAYS (Government / Bank / School)
CREATE TABLE IF NOT EXISTS holidays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date_ist DATE NOT NULL,
  calendar_year SMALLINT NOT NULL,
  holiday_type TEXT NOT NULL CHECK (holiday_type IN ('GOVT', 'BANK', 'SCHOOL')),
  name JSONB NOT NULL,
  region JSONB NOT NULL,
  published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_holidays_year_type
  ON holidays (calendar_year, holiday_type, date_ist);
