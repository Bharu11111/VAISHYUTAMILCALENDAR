-- ============================================================================
-- Migration 0007: Google Ads, Mithra First-Party Ads & Live Anonymous Analytics
-- Target: Google Cloud SQL PostgreSQL 16 (Standard Postgres — zero Supabase syntax)
-- ============================================================================

-- A. GOOGLE ADSENSE & ADMOB CENTRAL CONFIGURATION
CREATE TABLE IF NOT EXISTS ad_website_adsense_config (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  publisher_id TEXT NOT NULL DEFAULT ''
    CHECK (publisher_id = '' OR publisher_id ~ '^ca-pub-[0-9]{16}$'),
  script_mode TEXT NOT NULL DEFAULT 'OFFICIAL_AUTO_DERIVED'
    CHECK (script_mode IN ('OFFICIAL_AUTO_DERIVED')),
  auto_ads_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  units_json JSONB NOT NULL DEFAULT '{}'::JSONB,
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ad_android_admob_config (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  android_app_id TEXT NOT NULL DEFAULT ''
    CHECK (android_app_id = '' OR android_app_id ~ '^ca-app-pub-[0-9]{16}~[0-9]{10}$'),
  last_built_android_app_id TEXT NOT NULL DEFAULT '',
  test_mode BOOLEAN NOT NULL DEFAULT TRUE,
  sdk_adapter TEXT NOT NULL DEFAULT '@capacitor-community/admob',
  units_json JSONB NOT NULL DEFAULT '{}'::JSONB,
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ad_placements (
  placement_key TEXT PRIMARY KEY,
  placement_name TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('WEBSITE', 'ANDROID')),
  ad_type TEXT NOT NULL CHECK (ad_type IN ('BANNER', 'DISPLAY', 'INTERSTITIAL', 'REWARDED', 'FOOTER')),
  ad_unit_id TEXT NOT NULL DEFAULT '',
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  display_priority SMALLINT NOT NULL DEFAULT 10 CHECK (display_priority BETWEEN 1 AND 100),
  frequency_cap_minutes SMALLINT,
  max_impressions_per_session SMALLINT,
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ad_privacy_and_sellers_config (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  privacy_json JSONB NOT NULL DEFAULT '{}'::JSONB,
  website_ads_txt TEXT NOT NULL DEFAULT '',
  website_ads_txt_status TEXT NOT NULL DEFAULT 'NOT_CONFIGURED',
  android_app_ads_txt TEXT NOT NULL DEFAULT '',
  android_app_ads_txt_status TEXT NOT NULL DEFAULT 'NOT_CONFIGURED',
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- B. MITHRA FIRST-PARTY LOCAL BUSINESS ADS MANAGER (Strictly separate from Google Ads)
CREATE TABLE IF NOT EXISTS mithra_advertisers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_name TEXT NOT NULL CHECK (char_length(trim(business_name)) >= 2),
  contact_person TEXT NOT NULL CHECK (char_length(trim(contact_person)) >= 2),
  business_category TEXT NOT NULL,
  mobile_number TEXT NOT NULL,
  whatsapp_number TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  business_address TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT 'Tamil Nadu',
  district TEXT NOT NULL DEFAULT '',
  city_town TEXT NOT NULL DEFAULT '',
  website_url TEXT NOT NULL DEFAULT '',
  internal_notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED')),
  created_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mithra_ad_creatives (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  file_name TEXT NOT NULL,
  gcs_object_path TEXT NOT NULL UNIQUE,
  public_url TEXT NOT NULL,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  file_size_bytes INTEGER NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 2097152),
  width_px INTEGER NOT NULL CHECK (width_px > 0),
  height_px INTEGER NOT NULL CHECK (height_px > 0),
  variant TEXT NOT NULL DEFAULT 'UNIVERSAL' CHECK (variant IN ('DESKTOP', 'MOBILE', 'UNIVERSAL')),
  content_hash_sha256 TEXT NOT NULL UNIQUE,
  uploaded_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mithra_ad_placements (
  placement_key TEXT PRIMARY KEY,
  placement_name TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('WEBSITE', 'ANDROID_APP')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  supported_banner_size TEXT NOT NULL,
  position_label TEXT NOT NULL,
  max_ads SMALLINT NOT NULL DEFAULT 3,
  rotation_mode TEXT NOT NULL DEFAULT 'FAIR_ROTATION',
  frequency_cap_per_session SMALLINT NOT NULL DEFAULT 3,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mithra_ad_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_name TEXT NOT NULL,
  advertiser_id UUID NOT NULL REFERENCES mithra_advertisers(id) ON DELETE RESTRICT,
  description TEXT NOT NULL DEFAULT '',
  banner_creative_id UUID NOT NULL REFERENCES mithra_ad_creatives(id) ON DELETE RESTRICT,
  desktop_banner_id UUID REFERENCES mithra_ad_creatives(id) ON DELETE SET NULL,
  mobile_banner_id UUID REFERENCES mithra_ad_creatives(id) ON DELETE SET NULL,
  start_date_ist DATE NOT NULL,
  end_date_ist DATE NOT NULL CHECK (end_date_ist >= start_date_ist),
  display_platform TEXT NOT NULL DEFAULT 'BOTH' CHECK (display_platform IN ('WEBSITE', 'ANDROID_APP', 'BOTH')),
  selected_placements TEXT[] NOT NULL DEFAULT '{}',
  targeting_json JSONB NOT NULL DEFAULT '{}'::JSONB,
  cta_type TEXT NOT NULL CHECK (cta_type IN ('WHATSAPP_ENQUIRY', 'CALL_NOW', 'VISIT_WEBSITE', 'GET_DIRECTIONS', 'CUSTOM_URL')),
  cta_destination TEXT NOT NULL,
  priority SMALLINT NOT NULL DEFAULT 50 CHECK (priority BETWEEN 1 AND 100),
  frequency_cap_per_session SMALLINT NOT NULL DEFAULT 3,
  status TEXT NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT', 'PENDING_APPROVAL', 'ACTIVE', 'PAUSED', 'COMPLETED', 'REJECTED')),
  internal_notes TEXT NOT NULL DEFAULT '',
  rejection_reason TEXT NOT NULL DEFAULT '',
  created_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  approved_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mithra_campaigns_delivery
  ON mithra_ad_campaigns (display_platform, start_date_ist, end_date_ist, priority DESC)
  WHERE status = 'ACTIVE';

CREATE TABLE IF NOT EXISTS mithra_ad_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES mithra_ad_campaigns(id) ON DELETE CASCADE,
  placement_key TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('IMPRESSION', 'CLICK', 'WHATSAPP_CLICK', 'CALL_CLICK')),
  platform TEXT NOT NULL CHECK (platform IN ('WEBSITE', 'ANDROID_APP')),
  anonymous_session_id TEXT NOT NULL,
  created_date_ist DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mithra_ad_events_date
  ON mithra_ad_events (created_date_ist DESC, campaign_id, event_type);

CREATE TABLE IF NOT EXISTS mithra_ad_confirmed_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES mithra_ad_campaigns(id) ON DELETE CASCADE,
  advertiser_id UUID NOT NULL REFERENCES mithra_advertisers(id) ON DELETE RESTRICT,
  lead_channel TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  verified_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  confirmed_date_ist DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE,
  confirmed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- C. LIVE ANONYMOUS ANALYTICS & VISITOR PRESENCE (ZERO PII)
CREATE TABLE IF NOT EXISTS analytics_active_sessions (
  session_id TEXT PRIMARY KEY CHECK (session_id ~ '^anon_[a-zA-Z0-9_-]{12,64}$'),
  visitor_token_hash TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('WEBSITE', 'ANDROID_APP')),
  current_route TEXT NOT NULL DEFAULT '/',
  current_page_name TEXT NOT NULL DEFAULT 'Home',
  device_category TEXT NOT NULL DEFAULT 'MOBILE' CHECK (device_category IN ('MOBILE', 'TABLET', 'DESKTOP')),
  traffic_source TEXT NOT NULL DEFAULT 'DIRECT',
  referrer_domain TEXT NOT NULL DEFAULT '',
  is_returning BOOLEAN NOT NULL DEFAULT FALSE,
  region_name TEXT NOT NULL DEFAULT '',
  city_name TEXT NOT NULL DEFAULT '',
  session_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_online BOOLEAN NOT NULL DEFAULT TRUE,
  created_date_ist DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE
);

CREATE INDEX IF NOT EXISTS idx_analytics_sessions_live
  ON analytics_active_sessions (last_heartbeat_at DESC, platform)
  WHERE is_online = TRUE;

CREATE TABLE IF NOT EXISTS analytics_page_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('WEBSITE', 'ANDROID_APP')),
  route_path TEXT NOT NULL,
  page_name TEXT NOT NULL,
  device_category TEXT NOT NULL DEFAULT 'MOBILE',
  traffic_source TEXT NOT NULL DEFAULT 'DIRECT',
  created_date_ist DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analytics_page_views_date
  ON analytics_page_views (created_date_ist DESC, platform, route_path);
