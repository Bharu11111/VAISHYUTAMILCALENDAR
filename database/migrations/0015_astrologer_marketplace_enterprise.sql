-- ============================================================================
-- Migration 0015: Enterprise Astrologer Marketplace Management System
-- Target: Google Cloud SQL PostgreSQL 16 (Non-Destructive, Idempotent)
-- Extends existing astrologers, astrologer_ad_plans & payment archive tables.
-- ============================================================================

-- 1. NORMALIZED LOCATION MASTER (State -> District -> City/Town)
CREATE TABLE IF NOT EXISTS location_states (
  id SERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL UNIQUE,
  name_ta TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS location_districts (
  id SERIAL PRIMARY KEY,
  state_id INTEGER NOT NULL REFERENCES location_states(id) ON DELETE CASCADE,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (state_id, name_en)
);

CREATE TABLE IF NOT EXISTS location_cities (
  id SERIAL PRIMARY KEY,
  state_id INTEGER NOT NULL REFERENCES location_states(id) ON DELETE CASCADE,
  district_id INTEGER NOT NULL REFERENCES location_districts(id) ON DELETE CASCADE,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (district_id, name_en)
);

CREATE INDEX IF NOT EXISTS idx_location_districts_state ON location_districts (state_id) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_location_cities_district ON location_cities (district_id) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_location_cities_state ON location_cities (state_id) WHERE is_active = TRUE;

-- 2. EXTEND EXISTING ASTROLOGERS TABLE NON-DESTRUCTIVELY (Add SUSPENDED, Soft Delete, Remarks, Free Listing)
ALTER TABLE astrologers DROP CONSTRAINT IF EXISTS astrologers_verification_status_check;
ALTER TABLE astrologers
  ADD CONSTRAINT astrologers_verification_status_check
  CHECK (verification_status IN ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'));

ALTER TABLE astrologers ADD COLUMN IF NOT EXISTS admin_remarks TEXT;
ALTER TABLE astrologers ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE astrologers ADD COLUMN IF NOT EXISTS authorized_free_listing BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE astrologers ADD COLUMN IF NOT EXISTS premium_badge BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE astrologers ADD COLUMN IF NOT EXISTS state_id INTEGER REFERENCES location_states(id) ON DELETE SET NULL;
ALTER TABLE astrologers ADD COLUMN IF NOT EXISTS district_id INTEGER REFERENCES location_districts(id) ON DELETE SET NULL;
ALTER TABLE astrologers ADD COLUMN IF NOT EXISTS city_id INTEGER REFERENCES location_cities(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_astrologers_active_not_deleted
  ON astrologers (verification_status, ad_status, district, city)
  WHERE deleted_at IS NULL;

-- 3. EXTEND EXISTING ASTROLOGER_AD_PLANS FOR FULLY DYNAMIC PRICING, VALIDITY UNITS & SOFT DELETE
ALTER TABLE astrologer_ad_plans DROP CONSTRAINT IF EXISTS astrologer_ad_plans_price_inr_check;
ALTER TABLE astrologer_ad_plans
  ADD CONSTRAINT astrologer_ad_plans_price_inr_check CHECK (price_inr >= 0);

ALTER TABLE astrologer_ad_plans DROP CONSTRAINT IF EXISTS astrologer_ad_plans_duration_days_check;
ALTER TABLE astrologer_ad_plans
  ADD CONSTRAINT astrologer_ad_plans_duration_days_check CHECK (duration_days >= 0);

ALTER TABLE astrologer_ad_plans DROP CONSTRAINT IF EXISTS astrologer_ad_plans_tier_check;
ALTER TABLE astrologer_ad_plans
  ADD CONSTRAINT astrologer_ad_plans_tier_check
  CHECK (tier IN ('BASIC', 'SILVER', 'GOLD', 'FEATURED', 'PREMIUM', 'CELEBRITY_SPONSORED', 'CUSTOM'));

ALTER TABLE astrologer_ad_plans ADD COLUMN IF NOT EXISTS description JSONB NOT NULL DEFAULT '{"ta":"","en":""}'::jsonb;
ALTER TABLE astrologer_ad_plans ADD COLUMN IF NOT EXISTS validity_value INTEGER NOT NULL DEFAULT 30 CHECK (validity_value >= 1);
ALTER TABLE astrologer_ad_plans ADD COLUMN IF NOT EXISTS validity_unit TEXT NOT NULL DEFAULT 'DAYS'
  CHECK (validity_unit IN ('HOURS', 'DAYS', 'WEEKS', 'MONTHS', 'CUSTOM'));
ALTER TABLE astrologer_ad_plans ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE astrologer_ad_plans ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- 4. NORMALIZED PLAN FEATURE CONFIGURATION (11 Independently Toggleable Features per Plan)
CREATE TABLE IF NOT EXISTS astrologer_plan_features (
  plan_id TEXT NOT NULL REFERENCES astrologer_ad_plans(id) ON DELETE CASCADE,
  feature_key TEXT NOT NULL CHECK (feature_key IN (
    'HOME_FEATURED_LISTING',
    'TOP_LISTING',
    'MIDDLE_LISTING',
    'BOTTOM_LISTING',
    'DISTRICT_LEVEL_LISTING',
    'CITY_LEVEL_LISTING',
    'STATE_LEVEL_LISTING',
    'PRIORITY_SEARCH_LISTING',
    'PREMIUM_BADGE',
    'VERIFIED_BADGE',
    'MULTI_DISTRICT_SELECTION'
  )),
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (plan_id, feature_key)
);

CREATE INDEX IF NOT EXISTS idx_astrologer_plan_features_enabled
  ON astrologer_plan_features (plan_id) WHERE is_enabled = TRUE;

-- 5. ASTROLOGER VERIFICATION HISTORY (Immutable Audit Trail of Status Transitions)
CREATE TABLE IF NOT EXISTS astrologer_verification_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  astrologer_id UUID NOT NULL REFERENCES astrologers(id) ON DELETE CASCADE,
  previous_status TEXT,
  new_status TEXT NOT NULL CHECK (new_status IN ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED', 'DELETED')),
  action TEXT NOT NULL,
  remarks TEXT,
  rejection_reason TEXT,
  actor_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL DEFAULT 'System',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_astrologer_verif_hist_ast
  ON astrologer_verification_history (astrologer_id, created_at DESC);

-- 6. ASTROLOGER SUBSCRIPTIONS (Stores Historical Plan Price & Feature Snapshots!)
CREATE TABLE IF NOT EXISTS astrologer_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  astrologer_id UUID NOT NULL REFERENCES astrologers(id) ON DELETE RESTRICT,
  plan_id TEXT REFERENCES astrologer_ad_plans(id) ON DELETE SET NULL,
  plan_name_snapshot JSONB NOT NULL,
  purchased_amount_inr NUMERIC(10, 2) NOT NULL CHECK (purchased_amount_inr >= 0),
  validity_value INTEGER NOT NULL DEFAULT 30,
  validity_unit TEXT NOT NULL DEFAULT 'DAYS' CHECK (validity_unit IN ('HOURS', 'DAYS', 'WEEKS', 'MONTHS', 'CUSTOM')),
  features_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  start_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expiry_date TIMESTAMPTZ NOT NULL,
  CHECK (expiry_date > start_date),
  payment_status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (payment_status IN ('PENDING', 'VERIFIED', 'FAILED', 'REFUNDED', 'ADMIN_WAIVED')),
  subscription_status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (subscription_status IN ('PENDING', 'ACTIVE', 'EXPIRED', 'CANCELLED')),
  transaction_ref TEXT,
  is_renewal BOOLEAN NOT NULL DEFAULT FALSE,
  renewed_from_subscription_id UUID REFERENCES astrologer_subscriptions(id) ON DELETE SET NULL,
  assigned_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  activated_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  cancel_reason TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ast_subs_astrologer ON astrologer_subscriptions (astrologer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ast_subs_status_expiry ON astrologer_subscriptions (subscription_status, expiry_date);
CREATE INDEX IF NOT EXISTS idx_ast_subs_plan ON astrologer_subscriptions (plan_id);
CREATE INDEX IF NOT EXISTS idx_ast_subs_active_expiry
  ON astrologer_subscriptions (expiry_date)
  WHERE subscription_status = 'ACTIVE';

-- 7. ASTROLOGER PAYMENT TRANSACTIONS (Integrated with Existing payment_records_legal_archive)
CREATE TABLE IF NOT EXISTS astrologer_payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  astrologer_id UUID NOT NULL REFERENCES astrologers(id) ON DELETE RESTRICT,
  subscription_id UUID REFERENCES astrologer_subscriptions(id) ON DELETE SET NULL,
  payment_archive_id UUID REFERENCES payment_records_legal_archive(id) ON DELETE RESTRICT,
  amount_inr NUMERIC(10, 2) NOT NULL CHECK (amount_inr >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  payment_method TEXT NOT NULL DEFAULT 'UPI',
  payment_status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (payment_status IN ('PENDING', 'SUCCESS', 'FAILED', 'REFUNDED')),
  transaction_ref TEXT NOT NULL,
  verified_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ast_pay_tx_ast ON astrologer_payment_transactions (astrologer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ast_pay_tx_sub ON astrologer_payment_transactions (subscription_id);
CREATE INDEX IF NOT EXISTS idx_ast_pay_tx_status_date ON astrologer_payment_transactions (payment_status, created_at DESC);

-- 8. ASTROLOGER PLACEMENT MANAGEMENT
CREATE TABLE IF NOT EXISTS astrologer_placements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  astrologer_id UUID NOT NULL REFERENCES astrologers(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES astrologer_subscriptions(id) ON DELETE SET NULL,
  placement_type TEXT NOT NULL CHECK (placement_type IN (
    'HOME_TOP',
    'HOME_MIDDLE',
    'HOME_BOTTOM',
    'LISTING_TOP',
    'LISTING_FEATURED',
    'STATE_LEVEL',
    'DISTRICT_LEVEL',
    'CITY_LEVEL',
    'CATEGORY_LEVEL'
  )),
  specialization TEXT,
  start_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expiry_date TIMESTAMPTZ NOT NULL,
  CHECK (expiry_date > start_date),
  display_priority SMALLINT NOT NULL DEFAULT 50 CHECK (display_priority BETWEEN 1 AND 100),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PAUSED', 'EXPIRED', 'CANCELLED')),
  is_manual_override BOOLEAN NOT NULL DEFAULT FALSE,
  override_reason TEXT,
  assigned_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  impressions BIGINT NOT NULL DEFAULT 0,
  clicks BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ast_placements_active
  ON astrologer_placements (placement_type, display_priority DESC, expiry_date)
  WHERE status = 'ACTIVE';
CREATE INDEX IF NOT EXISTS idx_ast_placements_sub ON astrologer_placements (subscription_id);
CREATE INDEX IF NOT EXISTS idx_ast_placements_ast ON astrologer_placements (astrologer_id, status);

-- 9. PLACEMENT MULTI-LOCATION TARGETING (State / District / City + Location Priority)
CREATE TABLE IF NOT EXISTS astrologer_placement_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  placement_id UUID NOT NULL REFERENCES astrologer_placements(id) ON DELETE CASCADE,
  state_id INTEGER REFERENCES location_states(id) ON DELETE CASCADE,
  district_id INTEGER REFERENCES location_districts(id) ON DELETE CASCADE,
  city_id INTEGER REFERENCES location_cities(id) ON DELETE CASCADE,
  location_priority SMALLINT NOT NULL DEFAULT 50 CHECK (location_priority BETWEEN 1 AND 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ast_place_locs_placement ON astrologer_placement_locations (placement_id);
CREATE INDEX IF NOT EXISTS idx_ast_place_locs_district ON astrologer_placement_locations (district_id);
CREATE INDEX IF NOT EXISTS idx_ast_place_locs_city ON astrologer_placement_locations (city_id);
CREATE INDEX IF NOT EXISTS idx_ast_place_locs_state ON astrologer_placement_locations (state_id);

-- 10. ASTROLOGER PUBLIC PROFILE DISPLAY SETTINGS (Singleton id = 1)
CREATE TABLE IF NOT EXISTS astrologer_profile_display_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  show_photo BOOLEAN NOT NULL DEFAULT TRUE,
  show_full_name BOOLEAN NOT NULL DEFAULT TRUE,
  show_experience BOOLEAN NOT NULL DEFAULT TRUE,
  show_education BOOLEAN NOT NULL DEFAULT TRUE,
  show_specialization BOOLEAN NOT NULL DEFAULT TRUE,
  show_languages BOOLEAN NOT NULL DEFAULT TRUE,
  show_state BOOLEAN NOT NULL DEFAULT TRUE,
  show_district BOOLEAN NOT NULL DEFAULT TRUE,
  show_city BOOLEAN NOT NULL DEFAULT TRUE,
  show_about BOOLEAN NOT NULL DEFAULT TRUE,
  show_whatsapp BOOLEAN NOT NULL DEFAULT TRUE,
  show_contact_number BOOLEAN NOT NULL DEFAULT TRUE,
  show_verification_badge BOOLEAN NOT NULL DEFAULT TRUE,
  show_premium_badge BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO astrologer_profile_display_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 11. MARKETPLACE GLOBAL SETTINGS (Singleton id = 1)
CREATE TABLE IF NOT EXISTS astrologer_marketplace_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  tie_break_mode TEXT NOT NULL DEFAULT 'FAIR_ROTATION'
    CHECK (tie_break_mode IN ('FAIR_ROTATION', 'EXPERIENCE_DESC', 'NEWEST_FIRST')),
  allow_authorized_free_listing BOOLEAN NOT NULL DEFAULT TRUE,
  auto_expire_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  home_top_limit SMALLINT NOT NULL DEFAULT 4 CHECK (home_top_limit BETWEEN 1 AND 20),
  home_middle_limit SMALLINT NOT NULL DEFAULT 4 CHECK (home_middle_limit BETWEEN 1 AND 20),
  home_bottom_limit SMALLINT NOT NULL DEFAULT 4 CHECK (home_bottom_limit BETWEEN 1 AND 20),
  require_payment_verification BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO astrologer_marketplace_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 12. SEED NORMALIZED STATES, 38 TAMIL NADU DISTRICTS & MAJOR CITIES (Idempotent)
INSERT INTO location_states (code, name_en, name_ta) VALUES
  ('TN', 'Tamil Nadu', 'தமிழ்நாடு'),
  ('PY', 'Puducherry', 'புதுச்சேரி'),
  ('KL', 'Kerala', 'கேரளா'),
  ('KA', 'Karnataka', 'கர்நாடகா'),
  ('AP', 'Andhra Pradesh', 'ஆந்திரப் பிரதேசம்'),
  ('TG', 'Telangana', 'தெலங்கானா'),
  ('MH', 'Maharashtra', 'மகாராஷ்டிரா'),
  ('DL', 'Delhi', 'டெல்லி')
ON CONFLICT (code) DO NOTHING;

WITH tn AS (SELECT id FROM location_states WHERE code = 'TN')
INSERT INTO location_districts (state_id, name_en, name_ta)
SELECT tn.id, d.en, d.ta
FROM tn, (VALUES
  ('Ariyalur', 'அரியலூர்'),
  ('Chengalpattu', 'செங்கல்பட்டு'),
  ('Chennai', 'சென்னை'),
  ('Coimbatore', 'கோயம்புத்தூர்'),
  ('Cuddalore', 'கடலூர்'),
  ('Dharmapuri', 'தர்மபுரி'),
  ('Dindigul', 'திண்டுக்கல்'),
  ('Erode', 'ஈரோடு'),
  ('Kallakurichi', 'கள்ளக்குறிச்சி'),
  ('Kanchipuram', 'காஞ்சிபுரம்'),
  ('Kanyakumari', 'கன்னியாகுமரி'),
  ('Karur', 'கரூர்'),
  ('Krishnagiri', 'கிருஷ்ணகிரி'),
  ('Madurai', 'மதுரை'),
  ('Mayiladuthurai', 'மயிலாடுதுறை'),
  ('Nagapattinam', 'நாகப்பட்டினம்'),
  ('Namakkal', 'நாமக்கல்'),
  ('Nilgiris', 'நீலகிரி'),
  ('Perambalur', 'பெரம்பலூர்'),
  ('Pudukkottai', 'புதுக்கோட்டை'),
  ('Ramanathapuram', 'ராமநாதபுரம்'),
  ('Ranipet', 'ராணிப்பேட்டை'),
  ('Salem', 'சேலம்'),
  ('Sivaganga', 'சிவகங்கை'),
  ('Tenkasi', 'தென்காசி'),
  ('Thanjavur', 'தஞ்சாவூர்'),
  ('Theni', 'தேனி'),
  ('Thoothukudi', 'தூத்துக்குடி'),
  ('Tiruchirappalli', 'திருச்சிராப்பள்ளி'),
  ('Tirunelveli', 'திருநெல்வேலி'),
  ('Tirupathur', 'திருப்பத்தூர்'),
  ('Tiruppur', 'திருப்பூர்'),
  ('Tiruvallur', 'திருவள்ளூர்'),
  ('Tiruvannamalai', 'திருவண்ணாமலை'),
  ('Tiruvarur', 'திருவாரூர்'),
  ('Vellore', 'வேலூர்'),
  ('Viluppuram', 'விழுப்புரம்'),
  ('Virudhunagar', 'விருதுநகர்')
) AS d(en, ta)
ON CONFLICT (state_id, name_en) DO NOTHING;

-- Seed key districts for neighbouring / metro states
INSERT INTO location_districts (state_id, name_en, name_ta)
SELECT s.id, d.en, d.ta
FROM (VALUES
  ('PY', 'Puducherry', 'புதுச்சேரி'),
  ('PY', 'Karaikal', 'காரைக்கால்'),
  ('KL', 'Palakkad', 'பாலக்காடு'),
  ('KL', 'Ernakulam', 'எர்ணாகுளம்'),
  ('KL', 'Thiruvananthapuram', 'திருவனந்தபுரம்'),
  ('KA', 'Bengaluru Urban', 'பெங்களூரு'),
  ('KA', 'Mysuru', 'மைசூரு'),
  ('AP', 'Tirupati', 'திருப்பதி'),
  ('AP', 'Visakhapatnam', 'விசாகப்பட்டினம்'),
  ('TG', 'Hyderabad', 'ஹைதராபாத்'),
  ('MH', 'Mumbai', 'மும்பை'),
  ('DL', 'New Delhi', 'புது டெல்லி')
) AS d(st_code, en, ta)
JOIN location_states s ON s.code = d.st_code
ON CONFLICT (state_id, name_en) DO NOTHING;

-- Seed default city for every district + key towns in Tamil Nadu
INSERT INTO location_cities (state_id, district_id, name_en, name_ta)
SELECT d.state_id, d.id, d.name_en, d.name_ta
FROM location_districts d
ON CONFLICT (district_id, name_en) DO NOTHING;

INSERT INTO location_cities (state_id, district_id, name_en, name_ta)
SELECT d.state_id, d.id, c.city_en, c.city_ta
FROM (VALUES
  ('Coimbatore', 'Pollachi', 'பொள்ளாச்சி'),
  ('Coimbatore', 'Mettupalayam', 'மேட்டுப்பாளையம்'),
  ('Coimbatore', 'Valparai', 'வால்பாறை'),
  ('Coimbatore', 'Sulur', 'சூலூர்'),
  ('Dindigul', 'Palani', 'பழனி'),
  ('Dindigul', 'Kodaikanal', 'கொடைக்கானல்'),
  ('Tiruppur', 'Udumalpet', 'உடுமலைப்பேட்டை'),
  ('Tiruppur', 'Avinashi', 'அவிநாசி'),
  ('Tiruppur', 'Dharapuram', 'தாராபுரம்'),
  ('Erode', 'Gobichettipalayam', 'கோபிசெட்டிபாளையம்'),
  ('Erode', 'Bhavani', 'பவானி'),
  ('Erode', 'Sathyamangalam', 'சத்தியமங்கலம்'),
  ('Thanjavur', 'Kumbakonam', 'கும்பகோணம்'),
  ('Thanjavur', 'Pattukkottai', 'பட்டுக்கோட்டை'),
  ('Tiruchirappalli', 'Srirangam', 'ஸ்ரீரங்கம்'),
  ('Tiruchirappalli', 'Trichy', 'திருச்சி'),
  ('Kanyakumari', 'Nagercoil', 'நாகர்கோவில்'),
  ('Salem', 'Mettur', 'மேட்டூர்'),
  ('Salem', 'Attur', 'ஆத்தூர்'),
  ('Chennai', 'Tambaram', 'தாம்பரம்'),
  ('Chennai', 'Velachery', 'வேளச்சேரி'),
  ('Chennai', 'T. Nagar', 'தி. நகர்'),
  ('Madurai', 'Thirumangalam', 'திருமங்கலம்'),
  ('Karur', 'Kulithalai', 'குளித்தலை'),
  ('Krishnagiri', 'Hosur', 'ஓசூர்'),
  ('Nilgiris', 'Ooty', 'ஊட்டி'),
  ('Nilgiris', 'Coonoor', 'குன்னூர்')
) AS c(dist_en, city_en, city_ta)
JOIN location_districts d ON d.name_en = c.dist_en
ON CONFLICT (district_id, name_en) DO NOTHING;

-- 13. SEED DEFAULT FEATURE MATRIX FOR EXISTING PLANS (Idempotent — never overwrites customized flags)
INSERT INTO astrologer_plan_features (plan_id, feature_key, is_enabled)
SELECT p.id, f.fk,
  CASE
    WHEN f.fk = 'VERIFIED_BADGE' THEN TRUE
    WHEN f.fk IN ('CITY_LEVEL_LISTING', 'DISTRICT_LEVEL_LISTING') THEN TRUE
    WHEN f.fk = 'BOTTOM_LISTING' THEN TRUE
    WHEN f.fk IN ('MIDDLE_LISTING', 'MULTI_DISTRICT_SELECTION') AND p.tier IN ('FEATURED', 'GOLD', 'PREMIUM', 'CELEBRITY_SPONSORED') THEN TRUE
    WHEN f.fk IN ('TOP_LISTING', 'STATE_LEVEL_LISTING', 'PRIORITY_SEARCH_LISTING', 'PREMIUM_BADGE') AND p.tier IN ('PREMIUM', 'CELEBRITY_SPONSORED', 'GOLD') THEN TRUE
    WHEN f.fk = 'HOME_FEATURED_LISTING' AND p.tier IN ('PREMIUM', 'CELEBRITY_SPONSORED') THEN TRUE
    ELSE FALSE
  END
FROM astrologer_ad_plans p
CROSS JOIN (VALUES
  ('HOME_FEATURED_LISTING'),
  ('TOP_LISTING'),
  ('MIDDLE_LISTING'),
  ('BOTTOM_LISTING'),
  ('DISTRICT_LEVEL_LISTING'),
  ('CITY_LEVEL_LISTING'),
  ('STATE_LEVEL_LISTING'),
  ('PRIORITY_SEARCH_LISTING'),
  ('PREMIUM_BADGE'),
  ('VERIFIED_BADGE'),
  ('MULTI_DISTRICT_SELECTION')
) AS f(fk)
ON CONFLICT (plan_id, feature_key) DO NOTHING;

-- Ensure existing plans have matching validity_value/validity_unit initialized
UPDATE astrologer_ad_plans
SET validity_value = GREATEST(1, duration_days),
    validity_unit = 'DAYS'
WHERE validity_value IS NULL OR validity_unit IS NULL;

-- 14. GRANT GRANULAR ASTROLOGER MARKETPLACE PERMISSIONS TO SUPER_ADMIN (Non-destructive merge)
UPDATE staff_roles
SET permissions = jsonb_set(
  permissions,
  '{astrologers}',
  '["view","create","edit","approve","reject","delete","manage_plans","manage_placements","manage_subscriptions","view_revenue","export_reports"]'::jsonb,
  true
)
WHERE code = 'SUPER_ADMIN';
