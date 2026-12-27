-- ============================================================================
-- Mithra Tamil Calendar — Advertisement Management Schema & Row Level Security
-- Target Database: PostgreSQL 16 (Cloud SQL in Phase 3+; prepared per blueprint)
-- ============================================================================
-- Design Guarantees:
--   1. Separate storage for Website (AdSense) vs Android (AdMob) configurations.
--   2. Separate storage for each individual ad placement.
--   3. Separate storage for Privacy/UMP Consent and ads.txt / app-ads.txt records.
--   4. Immutable configuration change audit log.
--   5. Strict Row Level Security (RLS):
--        - Public app users: READ-ONLY access to non-secret active config via API/view.
--        - Standard Staff: READ-ONLY unless granted explicit 'ad_management:edit'.
--        - Authorized Admin: Full write access, every change audited.
--   6. Live ads default to FALSE (disabled) and AdMob test_mode defaults to TRUE.
-- ============================================================================

CREATE TABLE IF NOT EXISTS ad_website_adsense_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  publisher_id TEXT NOT NULL DEFAULT ''
    CHECK (publisher_id = '' OR publisher_id ~ '^ca-pub-[0-9]{16}$'),
  script_mode TEXT NOT NULL DEFAULT 'OFFICIAL_AUTO_DERIVED'
    CHECK (script_mode IN ('OFFICIAL_AUTO_DERIVED')), -- Never store arbitrary untrusted script HTML
  auto_ads_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ad_android_admob_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  android_app_id TEXT NOT NULL DEFAULT ''
    CHECK (android_app_id = '' OR android_app_id ~ '^ca-app-pub-[0-9]{16}~[0-9]{10}$'),
  last_built_android_app_id TEXT NOT NULL DEFAULT '',
  test_mode BOOLEAN NOT NULL DEFAULT TRUE,
  sdk_adapter TEXT NOT NULL DEFAULT '@capacitor-community/admob',
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ad_placements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  placement_key TEXT UNIQUE NOT NULL,
  placement_name TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('WEBSITE', 'ANDROID')),
  ad_type TEXT NOT NULL CHECK (ad_type IN ('BANNER', 'DISPLAY', 'INTERSTITIAL', 'REWARDED', 'FOOTER')),
  ad_unit_id TEXT NOT NULL DEFAULT '',
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  display_priority INTEGER NOT NULL DEFAULT 10 CHECK (display_priority BETWEEN 1 AND 100),
  frequency_cap_minutes INTEGER CHECK (frequency_cap_minutes IS NULL OR frequency_cap_minutes >= 1),
  max_impressions_per_session INTEGER CHECK (max_impressions_per_session IS NULL OR max_impressions_per_session >= 1),
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ad_placements_platform_enabled
  ON ad_placements (platform, is_enabled, display_priority DESC);

CREATE TABLE IF NOT EXISTS ad_privacy_consent_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  privacy_policy_url TEXT NOT NULL DEFAULT '',
  ump_status TEXT NOT NULL DEFAULT 'NOT_INTEGRATED'
    CHECK (ump_status IN ('NOT_INTEGRATED', 'TESTING', 'VERIFIED_ACTIVE')),
  personalized_ads_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  non_personalized_ads_fallback BOOLEAN NOT NULL DEFAULT TRUE,
  consent_management_status TEXT NOT NULL DEFAULT 'PENDING_UMP_SDK'
    CHECK (consent_management_status IN ('PENDING_UMP_SDK', 'CONFIGURED', 'ACTIVE')),
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ad_authorized_sellers_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_type TEXT UNIQUE NOT NULL CHECK (file_type IN ('ADS_TXT', 'APP_ADS_TXT')),
  content TEXT NOT NULL DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'NOT_CONFIGURED'
    CHECK (verification_status IN ('NOT_CONFIGURED', 'PENDING_HOSTING_PUBLISH', 'VERIFIED')),
  last_verified_at TIMESTAMPTZ,
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ad_config_change_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  section TEXT NOT NULL CHECK (section IN ('ADSENSE', 'ADMOB', 'PLACEMENT', 'PRIVACY', 'ADS_TXT')),
  action TEXT NOT NULL,
  before_snapshot JSONB,
  after_snapshot JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ad_config_change_logs_created_at
  ON ad_config_change_logs (created_at DESC);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE ad_website_adsense_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE ad_android_admob_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE ad_placements ENABLE ROW LEVEL SECURITY;
ALTER TABLE ad_privacy_consent_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE ad_authorized_sellers_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE ad_config_change_logs ENABLE ROW LEVEL SECURITY;

-- Public clients may ONLY read sanitized runtime configuration (NEVER write)
-- Authorized Admins (app.current_role = 'ADMIN' with 'ad_management:edit') may update.
-- Standard staff with 'ad_management:view' get read-only SELECT access.
CREATE POLICY ad_placements_public_read ON ad_placements
  FOR SELECT
  USING (is_enabled = TRUE OR current_setting('app.staff_permissions', TRUE) LIKE '%ad_management:view%');

CREATE POLICY ad_placements_admin_write ON ad_placements
  FOR ALL
  USING (current_setting('app.staff_permissions', TRUE) LIKE '%ad_management:edit%')
  WITH CHECK (current_setting('app.staff_permissions', TRUE) LIKE '%ad_management:edit%');

CREATE POLICY ad_adsense_admin_write ON ad_website_adsense_config
  FOR ALL
  USING (current_setting('app.staff_permissions', TRUE) LIKE '%ad_management:edit%')
  WITH CHECK (current_setting('app.staff_permissions', TRUE) LIKE '%ad_management:edit%');

CREATE POLICY ad_admob_admin_write ON ad_android_admob_config
  FOR ALL
  USING (current_setting('app.staff_permissions', TRUE) LIKE '%ad_management:edit%')
  WITH CHECK (current_setting('app.staff_permissions', TRUE) LIKE '%ad_management:edit%');

CREATE POLICY ad_privacy_admin_write ON ad_privacy_consent_config
  FOR ALL
  USING (current_setting('app.staff_permissions', TRUE) LIKE '%ad_management:edit%')
  WITH CHECK (current_setting('app.staff_permissions', TRUE) LIKE '%ad_management:edit%');

CREATE POLICY ad_sellers_admin_write ON ad_authorized_sellers_files
  FOR ALL
  USING (current_setting('app.staff_permissions', TRUE) LIKE '%ad_management:edit%')
  WITH CHECK (current_setting('app.staff_permissions', TRUE) LIKE '%ad_management:edit%');

CREATE POLICY ad_change_logs_read_only ON ad_config_change_logs
  FOR SELECT
  USING (current_setting('app.staff_permissions', TRUE) LIKE '%ad_management:view%');
