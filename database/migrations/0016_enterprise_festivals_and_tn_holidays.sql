-- ============================================================================
-- Migration 0016: Enterprise India-Wide Festival & Tamil Nadu Government Holiday CMS
-- Target: PostgreSQL 16 (Vaishyu Tamil Calendar — vaishyu_calendar)
--
-- Principles:
--   1. Non-destructive extension of existing database (calendar_years, calendar_days,
--      panchangam_daily, vrathams, legacy festivals/holidays remain untouched).
--   2. Strict separation between Festival Classification and Tamil Nadu Govt Holidays.
--   3. Reusable Festival Master Catalog separated from Annual Occurrences.
--   4. UTC TIMESTAMPTZ storage + IST DATE civil dates.
--   5. ZERO fabricated annual lunar dates or fake Government Order numbers.
-- ============================================================================

-- 1. EXTEND EXISTING calendar_years NON-DESTRUCTIVELY
ALTER TABLE calendar_years
  ADD COLUMN IF NOT EXISTS festival_workflow_status TEXT NOT NULL DEFAULT 'DRAFT'
    CHECK (festival_workflow_status IN ('DRAFT', 'UNDER_VERIFICATION', 'APPROVED', 'PUBLISHED', 'ARCHIVED')),
  ADD COLUMN IF NOT EXISTS festival_sync_version INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS festival_approved_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS festival_approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS festival_published_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS festival_published_at TIMESTAMPTZ;

-- 2. FESTIVAL CATEGORIES (11 Default Categories + Extensible by Super Admin)
CREATE TABLE IF NOT EXISTS festival_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name_ta TEXT NOT NULL,
  name_en TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT 'sparkles',
  color_hex TEXT NOT NULL DEFAULT '#C59B27',
  description_ta TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  display_order SMALLINT NOT NULL DEFAULT 50,
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_festival_categories_active_order
  ON festival_categories (is_active, display_order ASC);

-- 3. FESTIVAL REGIONS MASTER (All India + Indian States/UTs)
CREATE TABLE IF NOT EXISTS festival_regions (
  code TEXT PRIMARY KEY,
  name_ta TEXT NOT NULL,
  name_en TEXT NOT NULL,
  scope_type TEXT NOT NULL DEFAULT 'STATE' CHECK (scope_type IN ('NATIONAL', 'STATE', 'UT', 'REGION')),
  is_holiday_supported BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  display_order SMALLINT NOT NULL DEFAULT 50
);

-- 4. FESTIVAL ASSETS (Festival Images & Uploaded TN Government Order PDFs)
CREATE TABLE IF NOT EXISTS festival_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_kind TEXT NOT NULL CHECK (asset_kind IN ('FESTIVAL_IMAGE', 'GOVT_ORDER_PDF', 'SOURCE_DOCUMENT')),
  title TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  file_size_bytes INT NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 8388608),
  file_data BYTEA NOT NULL,
  uploaded_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_festival_assets_kind_created
  ON festival_assets (asset_kind, created_at DESC);

-- 5. FESTIVAL MASTER CATALOG (Reusable across years; NO unverified annual dates hardcoded)
CREATE TABLE IF NOT EXISTS festival_masters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  festival_code TEXT NOT NULL UNIQUE,
  name_ta TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description_ta TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  category_id UUID NOT NULL REFERENCES festival_categories(id) ON DELETE RESTRICT,
  religion_classification TEXT NOT NULL DEFAULT 'CULTURAL'
    CHECK (religion_classification IN (
      'TAMIL_TRADITIONAL', 'HINDU', 'ISLAMIC', 'CHRISTIAN',
      'JAIN', 'BUDDHIST', 'SIKH', 'NATIONAL', 'SECULAR_SPECIAL', 'MULTI_FAITH'
    )),
  date_calculation_type TEXT NOT NULL DEFAULT 'MANUALLY_VERIFIED'
    CHECK (date_calculation_type IN (
      'FIXED', 'PANCHANGAM_CALCULATED', 'LUNAR_CALCULATED', 'OFFICIALLY_ANNOUNCED', 'MANUALLY_VERIFIED'
    )),
  fixed_month SMALLINT CHECK (fixed_month IS NULL OR fixed_month BETWEEN 1 AND 12),
  fixed_day SMALLINT CHECK (fixed_day IS NULL OR fixed_day BETWEEN 1 AND 31),
  recurrence_rule JSONB NOT NULL DEFAULT '{}'::JSONB,
  default_duration_days SMALLINT NOT NULL DEFAULT 1 CHECK (default_duration_days BETWEEN 1 AND 30),
  associated_regions TEXT[] NOT NULL DEFAULT ARRAY['ALL_INDIA']::TEXT[],
  primary_image_asset_id UUID REFERENCES festival_assets(id) ON DELETE SET NULL,
  image_url TEXT,
  requires_annual_verification BOOLEAN NOT NULL DEFAULT TRUE,
  is_islamic_lunar BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_festival_masters_category ON festival_masters (category_id);
CREATE INDEX IF NOT EXISTS idx_festival_masters_religion ON festival_masters (religion_classification);
CREATE INDEX IF NOT EXISTS idx_festival_masters_calc_type ON festival_masters (date_calculation_type);
CREATE INDEX IF NOT EXISTS idx_festival_masters_active ON festival_masters (is_active);

-- 6. FESTIVAL TRANSLATIONS / REGIONAL ALTERNATE NAMES (No duplicate master records!)
CREATE TABLE IF NOT EXISTS festival_translations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  festival_id UUID NOT NULL REFERENCES festival_masters(id) ON DELETE CASCADE,
  region_code TEXT REFERENCES festival_regions(code) ON DELETE SET NULL,
  locale_code TEXT NOT NULL DEFAULT 'en-IN',
  alternate_name_ta TEXT NOT NULL DEFAULT '',
  alternate_name_en TEXT NOT NULL,
  regional_description_ta TEXT NOT NULL DEFAULT '',
  regional_description_en TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (festival_id, region_code, alternate_name_en)
);

CREATE INDEX IF NOT EXISTS idx_festival_translations_festival ON festival_translations (festival_id);

-- 7. FESTIVAL SOURCES (Government Orders, Official URLs, Religious Authorities, Panchangam Refs)
CREATE TABLE IF NOT EXISTS festival_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_type TEXT NOT NULL CHECK (source_type IN (
    'GOVT_ORDER', 'GOVT_WEBSITE', 'RELIGIOUS_AUTHORITY',
    'PANCHANGAM_REF', 'OFFICIAL_CALENDAR', 'EDITORIAL_REF'
  )),
  title TEXT NOT NULL,
  source_url TEXT NOT NULL DEFAULT '',
  document_reference TEXT NOT NULL DEFAULT '',
  publication_date DATE,
  asset_id UUID REFERENCES festival_assets(id) ON DELETE SET NULL,
  verification_date TIMESTAMPTZ,
  verified_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_festival_sources_type ON festival_sources (source_type, created_at DESC);

-- 8. YEARLY FESTIVAL OCCURRENCES (Separate from Master; Strict TN Holiday Separation)
CREATE TABLE IF NOT EXISTS festival_occurrences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  festival_id UUID NOT NULL REFERENCES festival_masters(id) ON DELETE RESTRICT,
  calendar_year SMALLINT NOT NULL REFERENCES calendar_years(year) ON DELETE CASCADE,
  start_date_ist DATE NOT NULL,
  end_date_ist DATE NOT NULL,
  tamil_date_label JSONB NOT NULL DEFAULT '{}'::JSONB,
  date_calculation_type TEXT NOT NULL DEFAULT 'MANUALLY_VERIFIED'
    CHECK (date_calculation_type IN (
      'FIXED', 'PANCHANGAM_CALCULATED', 'LUNAR_CALCULATED', 'OFFICIALLY_ANNOUNCED', 'MANUALLY_VERIFIED'
    )),
  date_status TEXT NOT NULL DEFAULT 'TENTATIVE'
    CHECK (date_status IN ('CONFIRMED', 'TENTATIVE', 'PENDING_ANNOUNCEMENT')),
  -- Strict Tamil Nadu Government Holiday Classification (Initially TN-only!)
  holiday_classification TEXT NOT NULL DEFAULT 'NONE'
    CHECK (holiday_classification IN ('NONE', 'TN_PUBLIC_HOLIDAY', 'TN_OPTIONAL_HOLIDAY', 'TN_NATIONAL_HOLIDAY')),
  holiday_region_code TEXT CHECK (
    (holiday_classification = 'NONE' AND holiday_region_code IS NULL)
    OR (holiday_classification <> 'NONE' AND holiday_region_code = 'TN')
  ),
  govt_order_number TEXT,
  govt_order_date DATE,
  govt_order_source_url TEXT,
  govt_order_asset_id UUID REFERENCES festival_assets(id) ON DELETE SET NULL,
  -- 8-State Enterprise Verification & Publication Workflow
  workflow_status TEXT NOT NULL DEFAULT 'DRAFT'
    CHECK (workflow_status IN (
      'DRAFT', 'TENTATIVE', 'UNDER_VERIFICATION', 'VERIFIED',
      'OFFICIALLY_CONFIRMED', 'APPROVED', 'PUBLISHED', 'ARCHIVED'
    )),
  is_tentative BOOLEAN NOT NULL DEFAULT FALSE,
  display_priority SMALLINT NOT NULL DEFAULT 50 CHECK (display_priority BETWEEN 1 AND 100),
  override_title_ta TEXT,
  override_title_en TEXT,
  override_description_ta TEXT,
  override_description_en TEXT,
  admin_notes TEXT NOT NULL DEFAULT '',
  verified_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  approved_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  created_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_date_ist >= start_date_ist),
  UNIQUE (festival_id, calendar_year, start_date_ist)
);

CREATE INDEX IF NOT EXISTS idx_fest_occ_year_dates ON festival_occurrences (calendar_year, start_date_ist, end_date_ist);
CREATE INDEX IF NOT EXISTS idx_fest_occ_workflow ON festival_occurrences (calendar_year, workflow_status);
CREATE INDEX IF NOT EXISTS idx_fest_occ_published ON festival_occurrences (calendar_year, start_date_ist)
  WHERE workflow_status = 'PUBLISHED';
CREATE INDEX IF NOT EXISTS idx_fest_occ_tn_holidays ON festival_occurrences (calendar_year, holiday_classification, start_date_ist)
  WHERE holiday_classification <> 'NONE';
CREATE INDEX IF NOT EXISTS idx_fest_occ_festival ON festival_occurrences (festival_id);

-- 9. FESTIVAL OCCURRENCE REGIONS (Many-to-Many State/Region Scope)
CREATE TABLE IF NOT EXISTS festival_occurrence_regions (
  occurrence_id UUID NOT NULL REFERENCES festival_occurrences(id) ON DELETE CASCADE,
  region_code TEXT NOT NULL REFERENCES festival_regions(code) ON DELETE RESTRICT,
  PRIMARY KEY (occurrence_id, region_code)
);

CREATE INDEX IF NOT EXISTS idx_fest_occ_regions_region ON festival_occurrence_regions (region_code);

-- 10. FESTIVAL OCCURRENCE SOURCES (Many-to-Many Verification Sources per Occurrence)
CREATE TABLE IF NOT EXISTS festival_occurrence_sources (
  occurrence_id UUID NOT NULL REFERENCES festival_occurrences(id) ON DELETE CASCADE,
  source_id UUID NOT NULL REFERENCES festival_sources(id) ON DELETE CASCADE,
  PRIMARY KEY (occurrence_id, source_id)
);

CREATE INDEX IF NOT EXISTS idx_fest_occ_sources_source ON festival_occurrence_sources (source_id);

-- 11. FESTIVAL AUDIT LOGS (Immutable Governance Trail)
CREATE TABLE IF NOT EXISTS festival_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL CHECK (entity_type IN (
    'CATEGORY', 'FESTIVAL_MASTER', 'OCCURRENCE', 'GOVT_HOLIDAY',
    'CALENDAR_YEAR', 'SOURCE', 'ASSET', 'IMPORT', 'SETTINGS'
  )),
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  summary TEXT NOT NULL,
  actor_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL DEFAULT 'System',
  actor_role TEXT NOT NULL DEFAULT 'System',
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_festival_audit_created ON festival_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_festival_audit_entity ON festival_audit_logs (entity_type, entity_id);

-- 12. FESTIVAL SETTINGS SINGLETON
CREATE TABLE IF NOT EXISTS festival_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  default_holiday_region TEXT NOT NULL DEFAULT 'TN' REFERENCES festival_regions(code),
  require_govt_order_for_tn_holidays BOOLEAN NOT NULL DEFAULT TRUE,
  enforce_islamic_tentative_until_confirmed BOOLEAN NOT NULL DEFAULT TRUE,
  block_publish_when_tn_holidays_incomplete BOOLEAN NOT NULL DEFAULT TRUE,
  min_required_tn_public_holidays SMALLINT NOT NULL DEFAULT 1,
  allow_super_admin_publish_override BOOLEAN NOT NULL DEFAULT TRUE,
  global_sync_version INT NOT NULL DEFAULT 1,
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- SEED 1: 11 DEFAULT FESTIVAL CATEGORIES
-- ============================================================================
INSERT INTO festival_categories (code, name_ta, name_en, icon, color_hex, description_ta, description_en, display_order, is_system)
VALUES
  ('TAMIL_FESTIVALS', 'தமிழ் பண்டிகைகள்', 'Tamil Festivals', 'flame', '#B45309', 'தமிழர் பாரம்பரிய திருவிழாக்கள் மற்றும் மாதச் சிறப்புகள்', 'Traditional Tamil heritage and harvest festivals', 1, TRUE),
  ('HINDU_FESTIVALS', 'இந்து பண்டிகைகள்', 'Hindu Festivals', 'sparkles', '#C59B27', 'இந்தியா முழுவதும் கொண்டாடப்படும் முக்கிய இந்து பண்டிகைகள்', 'Major pan-India Hindu festivals and sacred days', 2, TRUE),
  ('MUSLIM_FESTIVALS', 'இஸ்லாமிய பண்டிகைகள்', 'Muslim Festivals', 'moon', '#047857', 'இஸ்லாமிய ஹிஜ்ரி சந்திர நாட்காட்டி பண்டிகைகள் (பிறை பார்வைக்குட்பட்டது)', 'Islamic Hijri lunar festivals (subject to moon sighting)', 3, TRUE),
  ('CHRISTIAN_FESTIVALS', 'கிறிஸ்தவ பண்டிகைகள்', 'Christian Festivals', 'star', '#1D4ED8', 'கிறிஸ்தவ திருநாட்கள் மற்றும் வழிபாட்டு தினங்கள்', 'Christian feast days and liturgical observances', 4, TRUE),
  ('JAIN_FESTIVALS', 'சமண பண்டிகைகள்', 'Jain Festivals', 'sun', '#D97706', 'சமண சமய புனித தினங்கள் மற்றும் திருவிழாக்கள்', 'Sacred Jain festivals and observances', 5, TRUE),
  ('BUDDHIST_FESTIVALS', 'பௌத்த பண்டிகைகள்', 'Buddhist Festivals', 'flower', '#7C3AED', 'பௌத்த சமய பௌர்ணமி மற்றும் புனித தினங்கள்', 'Buddhist sacred days and commemorations', 6, TRUE),
  ('SIKH_FESTIVALS', 'சீக்கிய பண்டிகைகள்', 'Sikh Festivals', 'award', '#EA580C', 'சீக்கிய குருபுரப் மற்றும் வைசாகி திருநாட்கள்', 'Sikh Gurpurabs and harvest celebrations', 7, TRUE),
  ('NATIONAL_DAYS', 'தேசிய தினங்கள்', 'National Days', 'flag', '#0F3D2E', 'இந்தியாவின் தேசிய விடுமுறை மற்றும் பெருமை தினங்கள்', 'Indian national holidays and commemorations', 8, TRUE),
  ('TN_GOVT_HOLIDAYS', 'தமிழ்நாடு அரசு விடுமுறைகள்', 'Tamil Nadu Government Holidays', 'landmark', '#B91C1C', 'தமிழ்நாடு அரசு அதிகாரப்பூர்வமாக அறிவித்த பொது மற்றும் விருப்ப விடுமுறைகள்', 'Officially notified Tamil Nadu Government public & optional holidays', 9, TRUE),
  ('FASTING_OBSERVANCES', 'விரத & ஆன்மீக நாட்கள்', 'Fasting and Religious Observances', 'calendar-heart', '#065F46', 'மாதாந்திர அமாவாசை, பௌர்ணமி, ஏகாதசி, பிரதோஷம், சஷ்டி விரதங்கள்', 'Monthly Panchangam-derived fasting and religious observances', 10, TRUE),
  ('INTERNATIONAL_SPECIAL', 'சர்வதேச & சிறப்பு தினங்கள்', 'International and Special Days', 'globe', '#0369A1', 'உலகளாவிய மற்றும் தேசிய விழிப்புணர்வு சிறப்பு தினங்கள்', 'Global and national observance days', 11, TRUE)
ON CONFLICT (code) DO NOTHING;

-- ============================================================================
-- SEED 2: 16 INDIA-WIDE & STATE REGIONS (Govt Holiday initially TN-only)
-- ============================================================================
INSERT INTO festival_regions (code, name_ta, name_en, scope_type, is_holiday_supported, display_order)
VALUES
  ('ALL_INDIA', 'இந்தியா முழுவதும்', 'All India', 'NATIONAL', FALSE, 1),
  ('TN', 'தமிழ்நாடு', 'Tamil Nadu', 'STATE', TRUE, 2),
  ('PY', 'புதுச்சேரி', 'Puducherry', 'UT', FALSE, 3),
  ('KL', 'கேரளா', 'Kerala', 'STATE', FALSE, 4),
  ('KA', 'கர்நாடகா', 'Karnataka', 'STATE', FALSE, 5),
  ('AP', 'ஆந்திரப் பிரதேசம்', 'Andhra Pradesh', 'STATE', FALSE, 6),
  ('TS', 'தெலங்கானா', 'Telangana', 'STATE', FALSE, 7),
  ('MH', 'மகாராஷ்டிரா', 'Maharashtra', 'STATE', FALSE, 8),
  ('WB', 'மேற்கு வங்காளம்', 'West Bengal', 'STATE', FALSE, 9),
  ('PB', 'பஞ்சாப்', 'Punjab', 'STATE', FALSE, 10),
  ('GJ', 'குஜராத்', 'Gujarat', 'STATE', FALSE, 11),
  ('UP', 'உத்தரப் பிரதேசம்', 'Uttar Pradesh', 'STATE', FALSE, 12),
  ('BR', 'பீகார்', 'Bihar', 'STATE', FALSE, 13),
  ('OR', 'ஒடிசா', 'Odisha', 'STATE', FALSE, 14),
  ('AS', 'அசாம்', 'Assam', 'STATE', FALSE, 15),
  ('DL', 'டெல்லி', 'Delhi NCR', 'UT', FALSE, 16)
ON CONFLICT (code) DO NOTHING;

INSERT INTO festival_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- SEED 3: 56 INDIA-WIDE FESTIVAL MASTERS (Master Catalog ONLY — Zero Fabricated Annual Dates)
-- ============================================================================
WITH cats AS (SELECT id, code FROM festival_categories)
INSERT INTO festival_masters
  (festival_code, name_ta, name_en, description_ta, description_en, category_id,
   religion_classification, date_calculation_type, fixed_month, fixed_day, recurrence_rule,
   default_duration_days, associated_regions, requires_annual_verification, is_islamic_lunar)
SELECT
  v.code, v.ta, v.en, v.dta, v.den, c.id,
  v.rel, v.calc, v.fm, v.fd, v.rule::jsonb,
  v.dur, v.regs, v.req_ver, v.islamic
FROM (VALUES
  -- TAMIL TRADITIONAL FESTIVALS (6)
  ('THAI_PONGAL', 'தை பொங்கல்', 'Thai Pongal', 'சூரிய பகவானுக்கு நன்றி செலுத்தும் தமிழர் அறுவடைத் திருநாள்.', 'Tamil harvest thanksgiving festival dedicated to the Sun God on Thai 1.', 'TAMIL_FESTIVALS', 'TAMIL_TRADITIONAL', 'PANCHANGAM_CALCULATED', NULL::smallint, NULL::smallint, '{"tamilMonth":"Thai","tamilDay":1}', 4, ARRAY['TN','PY','ALL_INDIA'], TRUE, FALSE),
  ('TAMIL_NEW_YEAR', 'தமிழ் புத்தாண்டு (சித்திரை 1)', 'Tamil New Year (Puthandu)', 'சித்திரை முதல் நாள் கொண்டாடப்படும் தமிழர் புத்தாண்டு திருநாள்.', 'First day of Chithirai solar month celebrating Tamil New Year.', 'TAMIL_FESTIVALS', 'TAMIL_TRADITIONAL', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"tamilMonth":"Chithirai","tamilDay":1}', 1, ARRAY['TN','PY'], TRUE, FALSE),
  ('AADI_PERUKKU', 'ஆடிப் பெருக்கு', 'Aadi Perukku', 'ஆடி மாதம் 18-ஆம் நாள் நதிகளுக்கும் நீர்நிலைகளுக்கும் நன்றி செலுத்தும் விழா.', 'Aadi 18 river and monsoon gratitude festival celebrated across Tamil Nadu.', 'TAMIL_FESTIVALS', 'TAMIL_TRADITIONAL', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"tamilMonth":"Aadi","tamilDay":18}', 1, ARRAY['TN','PY'], TRUE, FALSE),
  ('KARTHIGAI_DEEPAM', 'கார்த்திகை தீபம்', 'Karthigai Deepam', 'கார்த்திகை மாத கார்த்திகை நட்சத்திரத்தில் தீபம் ஏற்றி கொண்டாடும் ஒளித் திருவிழா.', 'Ancient Tamil festival of lights observed on Karthigai star in Karthigai month.', 'TAMIL_FESTIVALS', 'TAMIL_TRADITIONAL', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"tamilMonth":"Karthigai","nakshatra":"Karthigai"}', 1, ARRAY['TN','PY','KL'], TRUE, FALSE),
  ('THAI_POOSAM', 'தைப்பூசம்', 'Thai Poosam', 'தை மாத பூச நட்சத்திரத்தில் முருகப் பெருமானுக்கு எடுக்கப்படும் பெரும் திருவிழா.', 'Sacred Murugan festival celebrated on Poosam star in Thai month.', 'TAMIL_FESTIVALS', 'TAMIL_TRADITIONAL', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"tamilMonth":"Thai","nakshatra":"Poosam"}', 1, ARRAY['TN','PY','KL'], TRUE, FALSE),
  ('CHITHIRAI_FESTIVAL', 'சித்திரை திருவிழா', 'Chithirai Festival', 'மதுரை மீனாட்சி திருக்கல்யாணம் மற்றும் கள்ளழகர் வைகை எழுந்தருளல் விழா.', 'Grand Chithirai festival of Madurai Meenakshi & Kallazhagar.', 'TAMIL_FESTIVALS', 'TAMIL_TRADITIONAL', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"tamilMonth":"Chithirai","tithi":"Pournami"}', 12, ARRAY['TN'], TRUE, FALSE),

  -- HINDU PAN-INDIA & REGIONAL FESTIVALS (14)
  ('DIWALI', 'தீபாவளி', 'Diwali (Deepavali)', 'நன்மை தீமையை வென்றதைக் கொண்டாடும் ஒளித் திருநாள்.', 'Pan-India festival of lights symbolizing victory of light over darkness.', 'HINDU_FESTIVALS', 'HINDU', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"tithi":"Krishna Chaturdashi / Amavasai"}', 1, ARRAY['ALL_INDIA','TN'], TRUE, FALSE),
  ('HOLI', 'ஹோலி பண்டிகை', 'Holi', 'வசந்த காலத்தை வரவேற்கும் வண்ணங்களின் திருவிழா.', 'Festival of colors celebrating spring and goodwill across India.', 'HINDU_FESTIVALS', 'HINDU', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"tithi":"Phalguna Pournami"}', 2, ARRAY['ALL_INDIA','UP','DL','MH','GJ','BR'], TRUE, FALSE),
  ('DUSSEHRA', 'விஜயதசமி / தசரா', 'Dussehra (Vijayadashami)', 'நவராத்திரியின் நிறைவாக வெற்றியையும் கல்வித் தொடக்கத்தையும் குறிக்கும் திருநாள்.', 'Culmination of Navaratri celebrating triumph of dharma and Vidyarambham.', 'HINDU_FESTIVALS', 'HINDU', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"tithi":"Ashwin Shukla Dashami"}', 1, ARRAY['ALL_INDIA','TN','KA','WB'], TRUE, FALSE),
  ('NAVARATRI', 'நவராத்திரி', 'Navaratri', 'சக்தி தேவியை ஒன்பது இரவுகள் வழிபடும் புனித திருவிழா.', 'Nine-night festival dedicated to Goddess Durga, Lakshmi, and Saraswati.', 'HINDU_FESTIVALS', 'HINDU', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"tithi":"Ashwin Shukla Pratipada"}', 9, ARRAY['ALL_INDIA','TN','GJ','WB','KA'], TRUE, FALSE),
  ('RAM_NAVAMI', 'ஸ்ரீ ராம நவமி', 'Ram Navami', 'ஸ்ரீ ராமபிரான் அவதரித்த சித்திரை சுக்ல நவமி திருநாள்.', 'Birth celebration of Lord Rama observed on Chaitra Shukla Navami.', 'HINDU_FESTIVALS', 'HINDU', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"tithi":"Chaitra Shukla Navami"}', 1, ARRAY['ALL_INDIA','UP','BR','TN'], TRUE, FALSE),
  ('KRISHNA_JANMASHTAMI', 'கிருஷ்ண ஜெயந்தி (கோகுலாஷ்டமி)', 'Krishna Janmashtami', 'ஸ்ரீ கிருஷ்ணர் அவதரித்த அஷ்டமி மற்றும் ரோகிணி நட்சத்திர திருநாள்.', 'Birth festival of Lord Krishna observed across India.', 'HINDU_FESTIVALS', 'HINDU', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"tithi":"Shravana Krishna Ashtami"}', 1, ARRAY['ALL_INDIA','TN','UP','MH','GJ'], TRUE, FALSE),
  ('GANESH_CHATURTHI', 'விநாயகர் சதுர்த்தி', 'Ganesh Chaturthi (Vinayagar Chaturthi)', 'விநாயகப் பெருமான் அவதார தினமாகக் கொண்டாடப்படும் ஆவணி சதுர்த்தி திருநாள்.', 'Festival celebrating the birth of Lord Ganesha on Bhadrapada Shukla Chaturthi.', 'HINDU_FESTIVALS', 'HINDU', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"tithi":"Bhadrapada Shukla Chaturthi"}', 1, ARRAY['ALL_INDIA','TN','MH','KA','AP','TS'], TRUE, FALSE),
  ('MAHA_SHIVARATRI', 'மகா சிவராத்திரி', 'Maha Shivaratri', 'சிவபெருமானுக்கு இரவு முழுவதும் விரதம் இருந்து வழிபடும் புனித இரவு.', 'Great night of Lord Shiva observed on Magha/Maasi Krishna Chaturdashi.', 'HINDU_FESTIVALS', 'HINDU', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"tithi":"Krishna Chaturdashi"}', 1, ARRAY['ALL_INDIA','TN'], TRUE, FALSE),
  ('RAKSHA_BANDHAN', 'ரக்ஷா பந்தன்', 'Raksha Bandhan', 'சகோதர சகோதரி அன்பை வெளிப்படுத்தும் ஆவணி பௌர்ணமி விழா.', 'Festival celebrating the protective bond between brothers and sisters.', 'HINDU_FESTIVALS', 'HINDU', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"tithi":"Shravana Pournami"}', 1, ARRAY['ALL_INDIA','UP','DL','MH','GJ','PB'], TRUE, FALSE),
  ('MAKAR_SANKRANTI', 'மகர சங்கராந்தி', 'Makar Sankranti', 'சூரியன் மகர ராசியில் பிரவேசிக்கும் உத்தராயண புண்ணிய காலம்.', 'Solar transition of the Sun into Makara Rasi marking Uttarayana.', 'HINDU_FESTIVALS', 'HINDU', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"sankranti":"Makara"}', 1, ARRAY['ALL_INDIA','KA','AP','TS','MH','GJ','UP'], TRUE, FALSE),
  ('VISHU', 'விஷு', 'Vishu', 'மேஷ சங்கராந்தியில் கேரளாவில் கொண்டாடப்படும் புத்தாண்டு திருநாள்.', 'Solar New Year celebrated in Kerala and bordering regions.', 'HINDU_FESTIVALS', 'HINDU', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"sankranti":"Mesha"}', 1, ARRAY['KL','TN','KA'], TRUE, FALSE),
  ('ONAM', 'திருவோணம் (ஓணம்)', 'Onam (Thiruvonam)', 'ஆவணி மாத திருவோண நட்சத்திரத்தில் கொண்டாடப்படும் கேரள அறுவடைத் திருவிழா.', 'Kerala harvest festival celebrated on Thiruvonam Nakshatra in Chingam/Avani.', 'HINDU_FESTIVALS', 'HINDU', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"tamilMonth":"Avani","nakshatra":"Thiruvonam"}', 10, ARRAY['KL','TN'], TRUE, FALSE),
  ('DURGA_PUJA', 'துர்கா பூஜை', 'Durga Puja', 'மேற்கு வங்காளம் மற்றும் கிழக்கு இந்தியாவில் கொண்டாடப்படும் தேவி துர்கை திருவிழா.', 'Grand festival honoring Goddess Durga celebrated across Eastern India.', 'HINDU_FESTIVALS', 'HINDU', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"tithi":"Ashwin Shukla Shashthi to Dashami"}', 5, ARRAY['WB','AS','OR','BR','ALL_INDIA'], TRUE, FALSE),
  ('CHHATH_PUJA', 'சத் பூஜை', 'Chhath Puja', 'சூரிய பகவானுக்கு அர்ப்பணிக்கப்படும் வட இந்திய புனித விரத விழா.', 'Ancient Vedic solar thanksgiving festival celebrated prominently in Bihar & UP.', 'HINDU_FESTIVALS', 'HINDU', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"tithi":"Kartik Shukla Shashthi"}', 4, ARRAY['BR','UP','DL'], TRUE, FALSE),

  -- ISLAMIC FESTIVALS (8 — ALWAYS TENTATIVE UNTIL MOON SIGHTING / OFFICIAL CONFIRMATION!)
  ('RAMADAN_START', 'ரமலான் நோன்பு ஆரம்பம்', 'Ramadan Begins', 'புனித ரமலான் மாதத்தின் நோன்பு தொடக்கம் (பிறை பார்வைக்குட்பட்டது).', 'Beginning of the holy month of Ramadan fasting (subject to moon sighting).', 'MUSLIM_FESTIVALS', 'ISLAMIC', 'LUNAR_CALCULATED', NULL, NULL, '{"hijriMonth":9,"hijriDay":1}', 30, ARRAY['ALL_INDIA','TN'], TRUE, TRUE),
  ('EID_AL_FITR', 'ரம்ஜான் (ஈத்-உல்-பித்ர்)', 'Eid al-Fitr (Ramzan)', 'ரமலான் நோன்பு நிறைவைக் கொண்டாடும் ஈகைத் திருநாள் (பிறை பார்வைக்குட்பட்டது).', 'Festival of breaking the fast at the end of Ramadan (subject to moon sighting).', 'MUSLIM_FESTIVALS', 'ISLAMIC', 'LUNAR_CALCULATED', NULL, NULL, '{"hijriMonth":10,"hijriDay":1}', 1, ARRAY['ALL_INDIA','TN'], TRUE, TRUE),
  ('EID_AL_ADHA', 'பக்ரீத் (ஈத்-உல்-அதா)', 'Eid al-Adha (Bakrid)', 'தியாகத் திருநாளாகக் கொண்டாடப்படும் பக்ரீத் பண்டிகை (பிறை பார்வைக்குட்பட்டது).', 'Festival of Sacrifice observed on 10 Dhu al-Hijjah (subject to moon sighting).', 'MUSLIM_FESTIVALS', 'ISLAMIC', 'LUNAR_CALCULATED', NULL, NULL, '{"hijriMonth":12,"hijriDay":10}', 1, ARRAY['ALL_INDIA','TN'], TRUE, TRUE),
  ('MUHARRAM', 'மொஹரம்', 'Muharram', 'இஸ்லாமிய புனித மாதமான மொஹரம் அனுசரிப்பு (பிறை பார்வைக்குட்பட்டது).', 'Sacred month of Muharram observance (subject to moon sighting).', 'MUSLIM_FESTIVALS', 'ISLAMIC', 'LUNAR_CALCULATED', NULL, NULL, '{"hijriMonth":1,"hijriDay":10}', 1, ARRAY['ALL_INDIA','TN'], TRUE, TRUE),
  ('ASHURA', 'ஆஷூரா', 'Day of Ashura', 'மொஹரம் 10-ஆம் நாள் ஆஷூரா நினைவு தினம் (பிறை பார்வைக்குட்பட்டது).', 'Tenth day of Muharram observed as Ashura (subject to moon sighting).', 'MUSLIM_FESTIVALS', 'ISLAMIC', 'LUNAR_CALCULATED', NULL, NULL, '{"hijriMonth":1,"hijriDay":10}', 1, ARRAY['ALL_INDIA','TN'], TRUE, TRUE),
  ('MILAD_UN_NABI', 'மிலாதுன் நபி', 'Milad-un-Nabi', 'நபிகள் நாயகம் பிறந்தநாள் விழா (பிறை பார்வைக்குட்பட்டது).', 'Birth anniversary of Prophet Muhammad observed on 12 Rabi al-Awwal.', 'MUSLIM_FESTIVALS', 'ISLAMIC', 'LUNAR_CALCULATED', NULL, NULL, '{"hijriMonth":3,"hijriDay":12}', 1, ARRAY['ALL_INDIA','TN'], TRUE, TRUE),
  ('ISLAMIC_NEW_YEAR', 'இஸ்லாமியப் புத்தாண்டு', 'Islamic New Year (Hijri)', 'ஹிஜ்ரி ஆண்டின் முதல் நாள் (1 மொஹரம் — பிறை பார்வைக்குட்பட்டது).', 'First day of the Islamic Hijri lunar calendar year.', 'MUSLIM_FESTIVALS', 'ISLAMIC', 'LUNAR_CALCULATED', NULL, NULL, '{"hijriMonth":1,"hijriDay":1}', 1, ARRAY['ALL_INDIA','TN'], TRUE, TRUE),
  ('LAYLAT_AL_QADR', 'லைலத்துல் கத்ர்', 'Laylat al-Qadr', 'ரமலான் மாதத்தின் புனித இரவான லைலத்துல் கத்ர் (பிறை பார்வைக்குட்பட்டது).', 'Night of Power during the final ten nights of Ramadan.', 'MUSLIM_FESTIVALS', 'ISLAMIC', 'LUNAR_CALCULATED', NULL, NULL, '{"hijriMonth":9,"hijriDay":27}', 1, ARRAY['ALL_INDIA','TN'], TRUE, TRUE),

  -- CHRISTIAN FESTIVALS (8)
  ('CHRISTMAS', 'கிறிஸ்துமஸ்', 'Christmas', 'இயேசு கிறிஸ்து பிறந்தநாள் திருவிழா.', 'Celebration of the birth of Jesus Christ observed on December 25.', 'CHRISTIAN_FESTIVALS', 'CHRISTIAN', 'FIXED', 12, 25, '{"fixed":"12-25"}', 1, ARRAY['ALL_INDIA','TN'], FALSE, FALSE),
  ('GOOD_FRIDAY', 'புனித வெள்ளி', 'Good Friday', 'இயேசு கிறிஸ்துவின் தியாகத்தை நினைவுகூரும் புனித வெள்ளி.', 'Christian observance commemorating the crucifixion of Jesus Christ.', 'CHRISTIAN_FESTIVALS', 'CHRISTIAN', 'LUNAR_CALCULATED', NULL, NULL, '{"easterOffsetDays":-2}', 1, ARRAY['ALL_INDIA','TN'], TRUE, FALSE),
  ('EASTER_SUNDAY', 'ஈஸ்டர் ஞாயிறு', 'Easter Sunday', 'இயேசு கிறிஸ்துவின் உயிர்த்தெழுதலைக் கொண்டாடும் ஈஸ்டர் திருநாள்.', 'Christian celebration of the resurrection of Jesus Christ.', 'CHRISTIAN_FESTIVALS', 'CHRISTIAN', 'LUNAR_CALCULATED', NULL, NULL, '{"easterOffsetDays":0}', 1, ARRAY['ALL_INDIA','TN'], TRUE, FALSE),
  ('PALM_SUNDAY', 'குருத்தோலை ஞாயிறு', 'Palm Sunday', 'புனித வாரத்தின் தொடக்கமான குருத்தோலை ஞாயிறு.', 'Sunday before Easter marking the start of Holy Week.', 'CHRISTIAN_FESTIVALS', 'CHRISTIAN', 'LUNAR_CALCULATED', NULL, NULL, '{"easterOffsetDays":-7}', 1, ARRAY['ALL_INDIA','TN'], TRUE, FALSE),
  ('MAUNDY_THURSDAY', 'பெரிய வியாழன்', 'Maundy Thursday', 'கடைசி இராப்போஜனத்தை நினைவுகூரும் பெரிய வியாழன்.', 'Thursday before Easter commemorating the Last Supper.', 'CHRISTIAN_FESTIVALS', 'CHRISTIAN', 'LUNAR_CALCULATED', NULL, NULL, '{"easterOffsetDays":-3}', 1, ARRAY['ALL_INDIA','TN'], TRUE, FALSE),
  ('ASH_WEDNESDAY', 'சாம்பல் புதன்', 'Ash Wednesday', 'தவக்காலத்தின் தொடக்க தினமான சாம்பல் புதன்.', 'First day of Lent observed 46 days before Easter Sunday.', 'CHRISTIAN_FESTIVALS', 'CHRISTIAN', 'LUNAR_CALCULATED', NULL, NULL, '{"easterOffsetDays":-46}', 1, ARRAY['ALL_INDIA','TN'], TRUE, FALSE),
  ('PENTECOST', 'பெந்தெகொஸ்தே திருநாள்', 'Pentecost', 'ஈஸ்டருக்கு 50-ஆம் நாள் கொண்டாடப்படும் பெந்தெகொஸ்தே விழா.', 'Christian feast observed 50 days after Easter Sunday.', 'CHRISTIAN_FESTIVALS', 'CHRISTIAN', 'LUNAR_CALCULATED', NULL, NULL, '{"easterOffsetDays":49}', 1, ARRAY['ALL_INDIA','TN'], TRUE, FALSE),
  ('ALL_SAINTS_DAY', 'சகல புனிதர்கள் திருநாள்', 'All Saints'' Day', 'நவம்பர் 1 அன்று அனைத்து புனிதர்களையும் நினைவுகூரும் தினம்.', 'Christian solemnity honoring all saints on November 1.', 'CHRISTIAN_FESTIVALS', 'CHRISTIAN', 'FIXED', 11, 1, '{"fixed":"11-01"}', 1, ARRAY['ALL_INDIA','TN','KL'], FALSE, FALSE),

  -- JAIN FESTIVALS (2)
  ('MAHAVIR_JAYANTI', 'மகாவீரர் ஜெயந்தி', 'Mahavir Jayanti', 'சமண தீர்த்தங்கரர் பகவான் மகாவீரர் பிறந்தநாள்.', 'Birth anniversary of Lord Mahavira, the 24th Jain Tirthankara.', 'JAIN_FESTIVALS', 'JAIN', 'LUNAR_CALCULATED', NULL, NULL, '{"tithi":"Chaitra Shukla Trayodashi"}', 1, ARRAY['ALL_INDIA','TN','GJ','MH'], TRUE, FALSE),
  ('PARYUSHAN', 'பர்யூஷண் பர்வா', 'Paryushan', 'சமணர்களின் தியானம் மற்றும் மன்னிப்புக்கான புனித விரத காலம்.', 'Annual Jain festival of fasting, reflection, and forgiveness.', 'JAIN_FESTIVALS', 'JAIN', 'LUNAR_CALCULATED', NULL, NULL, '{"month":"Bhadrapada"}', 8, ARRAY['ALL_INDIA','GJ','MH','DL'], TRUE, FALSE),

  -- BUDDHIST FESTIVALS (1)
  ('BUDDHA_PURNIMA', 'புத்த பூர்ணிமா', 'Buddha Purnima (Vesak)', 'கௌதம புத்தர் பிறந்தநாள் மற்றும் ஞானம் பெற்ற வைசாக பௌர்ணமி.', 'Birth, enlightenment, and Mahaparinirvana of Gautama Buddha.', 'BUDDHIST_FESTIVALS', 'BUDDHIST', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"tithi":"Vaishakha Pournami"}', 1, ARRAY['ALL_INDIA','UP','BR','MH'], TRUE, FALSE),

  -- SIKH FESTIVALS (3)
  ('VAISAKHI', 'வைசாகி', 'Vaisakhi (Baisakhi)', 'கால்சா தோற்றுவிக்கப்பட்ட நாளும் பஞ்சாப் அறுவடைத் திருநாளும்.', 'Sikh New Year, Khalsa foundation day, and Punjab harvest festival.', 'SIKH_FESTIVALS', 'SIKH', 'FIXED', 4, 14, '{"fixed":"04-14"}', 1, ARRAY['PB','DL','ALL_INDIA'], TRUE, FALSE),
  ('GURU_NANAK_JAYANTI', 'குரு நானக் ஜெயந்தி', 'Guru Nanak Jayanti', 'சீக்கிய சமய நிறுவனர் குரு நானக் தேவ் பிறந்தநாள்.', 'Birth anniversary of Guru Nanak Dev Ji observed on Kartik Pournami.', 'SIKH_FESTIVALS', 'SIKH', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"tithi":"Kartik Pournami"}', 1, ARRAY['ALL_INDIA','PB','DL'], TRUE, FALSE),
  ('GURU_GOBIND_SINGH_JAYANTI', 'குரு கோவிந்த் சிங் ஜெயந்தி', 'Guru Gobind Singh Jayanti', 'பத்தாவது சீக்கிய குரு கோவிந்த் சிங் பிறந்தநாள்.', 'Birth anniversary of Guru Gobind Singh Ji.', 'SIKH_FESTIVALS', 'SIKH', 'LUNAR_CALCULATED', NULL, NULL, '{"nanakshahi":"Poh Sudi 7"}', 1, ARRAY['ALL_INDIA','PB','DL'], TRUE, FALSE),

  -- NATIONAL DAYS (3)
  ('REPUBLIC_DAY', 'குடியரசு தினம்', 'Republic Day', 'இந்திய அரசியலமைப்பு நடைமுறைக்கு வந்த ஜனவரி 26 தேசிய தினம்.', 'Commemorates the adoption of the Constitution of India on January 26.', 'NATIONAL_DAYS', 'NATIONAL', 'FIXED', 1, 26, '{"fixed":"01-26"}', 1, ARRAY['ALL_INDIA','TN'], FALSE, FALSE),
  ('INDEPENDENCE_DAY', 'சுதந்திர தினம்', 'Independence Day', 'இந்திய சுதந்திர தினம் — ஆகஸ்ட் 15.', 'Celebrates India''s independence on August 15.', 'NATIONAL_DAYS', 'NATIONAL', 'FIXED', 8, 15, '{"fixed":"08-15"}', 1, ARRAY['ALL_INDIA','TN'], FALSE, FALSE),
  ('GANDHI_JAYANTI', 'காந்தி ஜெயந்தி', 'Gandhi Jayanti', 'தேசத்தந்தை மகாத்மா காந்தி பிறந்தநாள் — அக்டோபர் 2.', 'Birth anniversary of Mahatma Gandhi observed on October 2.', 'NATIONAL_DAYS', 'NATIONAL', 'FIXED', 10, 2, '{"fixed":"10-02"}', 1, ARRAY['ALL_INDIA','TN'], FALSE, FALSE),

  -- ADDITIONAL REGIONAL / CULTURAL & FASTING MASTERS (4)
  ('UGADI', 'யுகாதி (தெலுங்கு & கன்னட புத்தாண்டு)', 'Ugadi / Gudi Padwa', 'சைத்ர சுக்ல பிரதமையில் கொண்டாடப்படும் ஆந்திரா, தெலங்கானா, கர்நாடகா புத்தாண்டு.', 'Lunar New Year celebrated in Andhra Pradesh, Telangana, Karnataka & Maharashtra.', 'HINDU_FESTIVALS', 'HINDU', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"tithi":"Chaitra Shukla Pratipada"}', 1, ARRAY['AP','TS','KA','MH','TN'], TRUE, FALSE),
  ('MAY_DAY', 'தொழிலாளர் தினம் (மே தினம்)', 'May Day (Labour Day)', 'உழைப்பாளர்களைப் போற்றும் சர்வதேச தொழிலாளர் தினம் — மே 1.', 'International Workers'' Day observed on May 1.', 'INTERNATIONAL_SPECIAL', 'SECULAR_SPECIAL', 'FIXED', 5, 1, '{"fixed":"05-01"}', 1, ARRAY['ALL_INDIA','TN'], FALSE, FALSE),
  ('AMAVASAI_VRATHAM', 'அமாவாசை விரதம்', 'Amavasai Observance', 'முன்னோர் வழிபாடு மற்றும் தர்ப்பணத்திற்கான மாதாந்திர அமாவாசை.', 'Monthly New Moon observance calculated from DE440s Panchangam.', 'FASTING_OBSERVANCES', 'HINDU', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"panchangamFlag":"is_amavasai"}', 1, ARRAY['TN','ALL_INDIA'], FALSE, FALSE),
  ('POURNAMI_VRATHAM', 'பௌர்ணமி விரதம்', 'Pournami Observance', 'மாதாந்திர முழு நிலவு கிரிவலம் மற்றும் வழிபாட்டு தினம்.', 'Monthly Full Moon worship & Girivalam day calculated from DE440s Panchangam.', 'FASTING_OBSERVANCES', 'HINDU', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"panchangamFlag":"is_pournami"}', 1, ARRAY['TN','ALL_INDIA'], FALSE, FALSE),
  ('EKADASHI_VRATHAM', 'ஏகாதசி விரதம்', 'Ekadashi Fasting', 'பெருமாள் வழிபாட்டிற்கு உகந்த மாதாந்திர ஏகாதசி விரதம்.', 'Bi-monthly Ekadashi fasting observance calculated from DE440s Panchangam.', 'FASTING_OBSERVANCES', 'HINDU', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"panchangamFlag":"is_ekadashi"}', 1, ARRAY['TN','ALL_INDIA'], FALSE, FALSE),
  ('PRADOSHAM_VRATHAM', 'பிரதோஷம்', 'Pradosham Observance', 'திரயோதசி மாலை சிவபெருமான் நந்தி வழிபாட்டு தினம்.', 'Bi-monthly Pradosham Shiva worship calculated from DE440s Panchangam.', 'FASTING_OBSERVANCES', 'HINDU', 'PANCHANGAM_CALCULATED', NULL, NULL, '{"panchangamFlag":"is_pradosham"}', 1, ARRAY['TN','ALL_INDIA'], FALSE, FALSE),

  -- INTERNATIONAL & SPECIAL DAYS (7)
  ('INTL_WOMENS_DAY', 'சர்வதேச மகளிர் தினம்', 'International Women''s Day', 'மகளிரின் சாதனைகளையும் உரிமைகளையும் போற்றும் உலகளாவிய தினம்.', 'Global day celebrating women''s social, cultural, and economic achievements.', 'INTERNATIONAL_SPECIAL', 'SECULAR_SPECIAL', 'FIXED', 3, 8, '{"fixed":"03-08"}', 1, ARRAY['ALL_INDIA','TN'], FALSE, FALSE),
  ('WORLD_ENVIRONMENT_DAY', 'உலக சுற்றுச்சூழல் தினம்', 'World Environment Day', 'இயற்கை மற்றும் சுற்றுச்சூழல் பாதுகாப்பு விழிப்புணர்வு தினம்.', 'UN awareness day for global environmental protection on June 5.', 'INTERNATIONAL_SPECIAL', 'SECULAR_SPECIAL', 'FIXED', 6, 5, '{"fixed":"06-05"}', 1, ARRAY['ALL_INDIA','TN'], FALSE, FALSE),
  ('INTL_YOGA_DAY', 'சர்வதேச யோகா தினம்', 'International Yoga Day', 'உடல் மற்றும் மன நலனுக்கான உலகளாவிய யோகா தினம் — ஜூன் 21.', 'International Day of Yoga celebrated worldwide on June 21.', 'INTERNATIONAL_SPECIAL', 'SECULAR_SPECIAL', 'FIXED', 6, 21, '{"fixed":"06-21"}', 1, ARRAY['ALL_INDIA','TN'], FALSE, FALSE),
  ('WORLD_WATER_DAY', 'உலக தண்ணீர் தினம்', 'World Water Day', 'நன்னீர் பாதுகாப்பின் அவசியத்தை உணர்த்தும் உலக தண்ணீர் தினம் — மார்ச் 22.', 'UN observance highlighting freshwater conservation on March 22.', 'INTERNATIONAL_SPECIAL', 'SECULAR_SPECIAL', 'FIXED', 3, 22, '{"fixed":"03-22"}', 1, ARRAY['ALL_INDIA','TN'], FALSE, FALSE),
  ('NATIONAL_SCIENCE_DAY', 'தேசிய அறிவியல் தினம்', 'National Science Day', 'சர் சி.வி. ராமன் ராமன் விளைவைக் கண்டறிந்ததைப் போற்றும் பிப்ரவரி 28.', 'Commemorates Sir C.V. Raman''s discovery of the Raman Effect on February 28.', 'INTERNATIONAL_SPECIAL', 'SECULAR_SPECIAL', 'FIXED', 2, 28, '{"fixed":"02-28"}', 1, ARRAY['ALL_INDIA','TN'], FALSE, FALSE),
  ('TEACHERS_DAY', 'ஆசிரியர் தினம்', 'Teachers'' Day', 'டாக்டர் சர்வபள்ளி ராதாகிருஷ்ணன் பிறந்தநாளான செப்டம்பர் 5.', 'Honors Dr. Sarvepalli Radhakrishnan and educators across India on September 5.', 'INTERNATIONAL_SPECIAL', 'SECULAR_SPECIAL', 'FIXED', 9, 5, '{"fixed":"09-05"}', 1, ARRAY['ALL_INDIA','TN'], FALSE, FALSE),
  ('CHILDRENS_DAY', 'குழந்தைகள் தினம்', 'Children''s Day', 'ஜவஹர்லால் நேரு பிறந்தநாள் — நவம்பர் 14 குழந்தைகள் தினம்.', 'Celebrates children''s rights and welfare in India on November 14.', 'INTERNATIONAL_SPECIAL', 'SECULAR_SPECIAL', 'FIXED', 11, 14, '{"fixed":"11-14"}', 1, ARRAY['ALL_INDIA','TN'], FALSE, FALSE)
) AS v(code, ta, en, dta, den, cat_code, rel, calc, fm, fd, rule, dur, regs, req_ver, islamic)
JOIN cats c ON c.code = v.cat_code
ON CONFLICT (festival_code) DO NOTHING;

-- Regional alternate names (no duplicate master records)
INSERT INTO festival_translations (festival_id, region_code, alternate_name_ta, alternate_name_en, regional_description_en)
SELECT f.id, t.reg, t.ta, t.en, t.desc_en
FROM (VALUES
  ('MAKAR_SANKRANTI', 'GJ', 'உத்தராயண்', 'Uttarayan', 'Celebrated with kite flying in Gujarat'),
  ('MAKAR_SANKRANTI', 'PB', 'லோஹ்ரி / மாகி', 'Maghi', 'Winter harvest celebration in Punjab'),
  ('MAKAR_SANKRANTI', 'AS', 'மாக் பிஹு', 'Magh Bihu', 'Harvest festival of Assam'),
  ('UGADI', 'MH', 'குடி பட்வா', 'Gudi Padwa', 'Marathi New Year observed on Chaitra Shukla Pratipada'),
  ('THAI_PONGAL', 'TN', 'உழவர் திருநாள்', 'Uzhavar Thirunal', 'Farmers Thanksgiving Day observed during Pongal week')
) AS t(fcode, reg, ta, en, desc_en)
JOIN festival_masters f ON f.festival_code = t.fcode
ON CONFLICT (festival_id, region_code, alternate_name_en) DO NOTHING;

-- ============================================================================
-- MERGE GRANULAR DEFAULT-DENY RBAC PERMISSIONS ONTO SUPER_ADMIN
-- ============================================================================
UPDATE staff_roles
SET permissions = jsonb_set(
  COALESCE(permissions, '{}'::jsonb),
  '{festivals_cms}',
  '["view","create","edit","delete","manage_categories","manage_holidays","verify","approve","publish","manage_images","manage_sources","export","view_audit","configure"]'::jsonb,
  true
),
updated_at = NOW()
WHERE code = 'SUPER_ADMIN';

-- Grant Calendar Admin read + create + edit + verify + manage_holidays (NO publish/approve/configure by default)
UPDATE staff_roles
SET permissions = jsonb_set(
  COALESCE(permissions, '{}'::jsonb),
  '{festivals_cms}',
  '["view","create","edit","manage_holidays","verify","manage_images","manage_sources","export","view_audit"]'::jsonb,
  true
),
updated_at = NOW()
WHERE code = 'CALENDAR_ADMIN';
