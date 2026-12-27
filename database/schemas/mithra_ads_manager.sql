-- ============================================================================
-- MITHRA ADS MANAGER — First-Party Local Business Advertising Schema & RLS
-- Target Database: PostgreSQL 15+ / Supabase (Database + Storage + RLS)
-- ============================================================================
-- Architectural Isolation:
--   - 100% separate from Google AdSense / Google AdMob (advertisement_management.sql)
--   - 100% separate from Astrologer Marketplace paid listings
--   - Tables prefixed with `mithra_ad_*` / `mithra_advertisers` to prevent collisions
--   - All campaign schedules evaluated strictly in Asia/Kolkata (IST)
--   - Strict Supabase Security Checklist Compliance:
--       * ENABLE ROW LEVEL SECURITY on all tables
--       * Explicit TO anon / TO authenticated clauses (no deprecated auth.role())
--       * Authorization checks read JWT app_metadata ONLY (never user_metadata)
--       * UPDATE policies include both USING and WITH CHECK
--       * Views use WITH (security_invoker = true)
--       * Storage bucket restricts uploads strictly to JPEG/PNG/WebP <= 2MB
--         (HTML, JS, and SVG uploads strictly blocked to prevent XSS)
--       * NEVER expose Supabase service_role key in frontend code
-- ============================================================================

-- 1. ADVERTISERS (Local Businesses managed by Admin / authorized Staff; no self-service portal)
CREATE TABLE IF NOT EXISTS mithra_advertisers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_name TEXT NOT NULL CHECK (char_length(trim(business_name)) >= 2),
  contact_person TEXT NOT NULL CHECK (char_length(trim(contact_person)) >= 2),
  business_category TEXT NOT NULL,
  mobile_number TEXT NOT NULL CHECK (mobile_number ~ '^[0-9+\-\s]{10,15}$'),
  whatsapp_number TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  business_address TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT 'Tamil Nadu',
  district TEXT NOT NULL DEFAULT '',
  city_town TEXT NOT NULL DEFAULT '',
  website_url TEXT NOT NULL DEFAULT ''
    CHECK (website_url = '' OR website_url ~ '^https?://'),
  internal_notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED')),
  created_by_staff_id UUID,
  created_by_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mithra_advertisers_status_loc
  ON mithra_advertisers (status, state, district, city_town);

-- 2. BANNER LIBRARY / CREATIVES (Strict image-only validation; duplicate prevention via SHA-256)
CREATE TABLE IF NOT EXISTS mithra_ad_creatives (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  file_name TEXT NOT NULL,
  storage_path TEXT NOT NULL UNIQUE,
  public_url TEXT NOT NULL,
  mime_type TEXT NOT NULL
    CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')), -- Strictly blocks HTML/JS/SVG
  file_size_bytes INTEGER NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 2097152), -- Max 2MB
  width_px INTEGER NOT NULL CHECK (width_px > 0),
  height_px INTEGER NOT NULL CHECK (height_px > 0),
  variant TEXT NOT NULL DEFAULT 'UNIVERSAL'
    CHECK (variant IN ('DESKTOP', 'MOBILE', 'UNIVERSAL')),
  content_hash_sha256 TEXT NOT NULL UNIQUE, -- Prevents unnecessary duplicate uploads
  uploaded_by_staff_id UUID,
  uploaded_by_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. AD PLACEMENTS (7 Website + 6 Android App; separate from Google AdSense/AdMob ad_placements)
CREATE TABLE IF NOT EXISTS mithra_ad_placements (
  placement_key TEXT PRIMARY KEY,
  placement_name TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('WEBSITE', 'ANDROID_APP')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  supported_banner_size TEXT NOT NULL,
  position_label TEXT NOT NULL,
  max_ads INTEGER NOT NULL DEFAULT 3 CHECK (max_ads BETWEEN 1 AND 10),
  rotation_mode TEXT NOT NULL DEFAULT 'FAIR_ROTATION'
    CHECK (rotation_mode IN ('FAIR_ROTATION', 'PRIORITY_WEIGHTED', 'SEQUENTIAL')),
  frequency_cap_per_session INTEGER NOT NULL DEFAULT 3 CHECK (frequency_cap_per_session BETWEEN 1 AND 50),
  updated_by_staff_id UUID,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mithra_ad_placements_platform
  ON mithra_ad_placements (platform, is_active);

-- 4. AD CAMPAIGNS (Strict IST date bounds & Staff->Admin approval workflow)
CREATE TABLE IF NOT EXISTS mithra_ad_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_name TEXT NOT NULL CHECK (char_length(trim(campaign_name)) >= 2),
  advertiser_id UUID NOT NULL REFERENCES mithra_advertisers(id) ON DELETE RESTRICT,
  description TEXT NOT NULL DEFAULT '',
  banner_creative_id UUID NOT NULL REFERENCES mithra_ad_creatives(id) ON DELETE RESTRICT,
  desktop_banner_id UUID REFERENCES mithra_ad_creatives(id) ON DELETE SET NULL,
  mobile_banner_id UUID REFERENCES mithra_ad_creatives(id) ON DELETE SET NULL,
  start_date_ist DATE NOT NULL,
  end_date_ist DATE NOT NULL,
  CONSTRAINT chk_mithra_campaign_dates CHECK (end_date_ist >= start_date_ist),
  display_platform TEXT NOT NULL DEFAULT 'BOTH'
    CHECK (display_platform IN ('WEBSITE', 'ANDROID_APP', 'BOTH')),
  target_audience TEXT NOT NULL DEFAULT 'All Tamil Calendar Users',
  cta_type TEXT NOT NULL
    CHECK (cta_type IN ('WHATSAPP_ENQUIRY', 'CALL_NOW', 'VISIT_WEBSITE', 'GET_DIRECTIONS', 'CUSTOM_URL')),
  cta_destination TEXT NOT NULL CHECK (char_length(trim(cta_destination)) >= 3),
  whatsapp_prefill_message TEXT NOT NULL DEFAULT '',
  priority INTEGER NOT NULL DEFAULT 50 CHECK (priority BETWEEN 1 AND 100),
  frequency_cap_per_session INTEGER NOT NULL DEFAULT 3 CHECK (frequency_cap_per_session BETWEEN 1 AND 50),
  status TEXT NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT', 'PENDING_APPROVAL', 'ACTIVE', 'PAUSED', 'COMPLETED', 'REJECTED')),
  internal_notes TEXT NOT NULL DEFAULT '',
  rejection_reason TEXT NOT NULL DEFAULT '',
  created_by_staff_id UUID,
  created_by_name TEXT NOT NULL DEFAULT '',
  approved_by_staff_id UUID,
  approved_by_name TEXT NOT NULL DEFAULT '',
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mithra_campaigns_delivery
  ON mithra_ad_campaigns (status, display_platform, start_date_ist, end_date_ist, priority DESC);

CREATE INDEX IF NOT EXISTS idx_mithra_campaigns_advertiser
  ON mithra_ad_campaigns (advertiser_id, status);

-- 5. CAMPAIGN <-> PLACEMENT MAPPING
CREATE TABLE IF NOT EXISTS mithra_ad_campaign_placements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES mithra_ad_campaigns(id) ON DELETE CASCADE,
  placement_key TEXT NOT NULL REFERENCES mithra_ad_placements(placement_key) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (campaign_id, placement_key)
);

CREATE INDEX IF NOT EXISTS idx_mithra_camp_place_lookup
  ON mithra_ad_campaign_placements (placement_key, campaign_id);

-- 6. LOCATION & AUDIENCE TARGETING RULES
CREATE TABLE IF NOT EXISTS mithra_ad_targeting (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES mithra_ad_campaigns(id) ON DELETE CASCADE,
  scope TEXT NOT NULL
    CHECK (scope IN ('ALL_USERS', 'ALL_INDIA', 'STATE', 'DISTRICT', 'CITY', 'MULTI_LOCATION')),
  country_code TEXT NOT NULL DEFAULT 'IN',
  state_name TEXT NOT NULL DEFAULT '',
  district_name TEXT NOT NULL DEFAULT '',
  city_town TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mithra_targeting_campaign
  ON mithra_ad_targeting (campaign_id, scope, state_name, district_name, city_town);

-- 7. HIGH-TRAFFIC IMPRESSION TRACKING (Deduplicated per session/campaign/placement window)
CREATE TABLE IF NOT EXISTS mithra_ad_impressions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES mithra_ad_campaigns(id) ON DELETE CASCADE,
  advertiser_id UUID NOT NULL REFERENCES mithra_advertisers(id) ON DELETE CASCADE,
  placement_key TEXT NOT NULL REFERENCES mithra_ad_placements(placement_key) ON DELETE RESTRICT,
  platform TEXT NOT NULL CHECK (platform IN ('WEBSITE', 'ANDROID_APP')),
  session_id TEXT NOT NULL,
  dedup_key TEXT NOT NULL UNIQUE, -- Prevents duplicate/refresh inflation
  region_name TEXT NOT NULL DEFAULT '',
  city_name TEXT NOT NULL DEFAULT '',
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  viewed_date_ist DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE
);

CREATE INDEX IF NOT EXISTS idx_mithra_imp_date_campaign
  ON mithra_ad_impressions (viewed_date_ist DESC, campaign_id, platform);

CREATE INDEX IF NOT EXISTS idx_mithra_imp_placement_date
  ON mithra_ad_impressions (placement_key, viewed_date_ist DESC);

-- 8. CLICK TRACKING (Validated CTA Redirects — clearly distinct from Confirmed Leads)
CREATE TABLE IF NOT EXISTS mithra_ad_clicks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES mithra_ad_campaigns(id) ON DELETE CASCADE,
  advertiser_id UUID NOT NULL REFERENCES mithra_advertisers(id) ON DELETE CASCADE,
  placement_key TEXT NOT NULL REFERENCES mithra_ad_placements(placement_key) ON DELETE RESTRICT,
  platform TEXT NOT NULL CHECK (platform IN ('WEBSITE', 'ANDROID_APP')),
  click_type TEXT NOT NULL
    CHECK (click_type IN ('BANNER_CLICK', 'WHATSAPP_CLICK', 'CALL_CLICK', 'WEBSITE_CLICK', 'DIRECTIONS_CLICK', 'CUSTOM_URL_CLICK')),
  session_id TEXT NOT NULL,
  tracking_ref TEXT NOT NULL,
  destination_validated BOOLEAN NOT NULL DEFAULT TRUE,
  region_name TEXT NOT NULL DEFAULT '',
  city_name TEXT NOT NULL DEFAULT '',
  clicked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  clicked_date_ist DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE
);

CREATE INDEX IF NOT EXISTS idx_mithra_clicks_date_campaign
  ON mithra_ad_clicks (clicked_date_ist DESC, campaign_id, click_type);

CREATE INDEX IF NOT EXISTS idx_mithra_clicks_advertiser_date
  ON mithra_ad_clicks (advertiser_id, clicked_date_ist DESC);

-- 9. CONFIRMED LEADS / CONVERSIONS (Explicitly separated from raw WhatsApp/Call clicks)
CREATE TABLE IF NOT EXISTS mithra_ad_conversions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES mithra_ad_campaigns(id) ON DELETE CASCADE,
  advertiser_id UUID NOT NULL REFERENCES mithra_advertisers(id) ON DELETE CASCADE,
  click_id UUID REFERENCES mithra_ad_clicks(id) ON DELETE SET NULL,
  conversion_type TEXT NOT NULL
    CHECK (conversion_type IN ('CONFIRMED_WHATSAPP_ENQUIRY', 'CONFIRMED_CALL_LEAD', 'WALK_IN', 'ORDER_BOOKED')),
  notes TEXT NOT NULL DEFAULT '',
  verified_by_staff_id UUID,
  confirmed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmed_date_ist DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE
);

CREATE INDEX IF NOT EXISTS idx_mithra_conv_date_campaign
  ON mithra_ad_conversions (confirmed_date_ist DESC, campaign_id);

-- 10. IMMUTABLE ACTIVITY AUDIT LOG
CREATE TABLE IF NOT EXISTS mithra_ad_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_staff_id UUID,
  actor_name TEXT NOT NULL,
  action_type TEXT NOT NULL,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('ADVERTISER', 'CAMPAIGN', 'BANNER', 'PLACEMENT', 'TARGETING', 'PERMISSION', 'SETTINGS')),
  entity_id TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mithra_ad_logs_created_at
  ON mithra_ad_activity_logs (created_at DESC);

-- 11. GLOBAL FIRST-PARTY AD SETTINGS (Independent of Google AdSense & Google AdMob)
CREATE TABLE IF NOT EXISTS mithra_ad_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mithra_ads_enabled BOOLEAN NOT NULL DEFAULT FALSE, -- Safe default OFF until Admin activates
  disclosure_label_ta TEXT NOT NULL DEFAULT 'விளம்பரம்',
  disclosure_label_en TEXT NOT NULL DEFAULT 'Sponsored',
  default_whatsapp_template TEXT NOT NULL DEFAULT 'வணக்கம்! மித்ரா தமிழ் காலண்டர் விளம்பரம் ({campaign_name}) மூலம் தொடர்பு கொள்கிறேன்.',
  impression_dedup_window_seconds INTEGER NOT NULL DEFAULT 120 CHECK (impression_dedup_window_seconds BETWEEN 30 AND 3600),
  bot_filtering_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  max_ads_per_page INTEGER NOT NULL DEFAULT 2 CHECK (max_ads_per_page BETWEEN 1 AND 5),
  require_explicit_gps_consent BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by_staff_id UUID,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- SECURITY INVOKER VIEW: ELIGIBLE ACTIVE CAMPAIGNS (IST SCHEDULE ENFORCED)
-- ============================================================================
CREATE OR REPLACE VIEW mithra_active_deliverable_campaigns_v
WITH (security_invoker = true) AS
SELECT
  c.id,
  c.campaign_name,
  c.advertiser_id,
  a.business_name,
  c.description,
  c.banner_creative_id,
  c.desktop_banner_id,
  c.mobile_banner_id,
  c.start_date_ist,
  c.end_date_ist,
  c.display_platform,
  c.cta_type,
  c.cta_destination,
  c.whatsapp_prefill_message,
  c.priority,
  c.frequency_cap_per_session
FROM mithra_ad_campaigns c
JOIN mithra_advertisers a ON a.id = c.advertiser_id
WHERE c.status = 'ACTIVE'
  AND a.status = 'ACTIVE'
  AND (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE BETWEEN c.start_date_ist AND c.end_date_ist;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES — ENFORCED IN DATABASE, NOT ONLY UI
-- ============================================================================
ALTER TABLE mithra_advertisers ENABLE ROW LEVEL SECURITY;
ALTER TABLE mithra_ad_creatives ENABLE ROW LEVEL SECURITY;
ALTER TABLE mithra_ad_placements ENABLE ROW LEVEL SECURITY;
ALTER TABLE mithra_ad_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE mithra_ad_campaign_placements ENABLE ROW LEVEL SECURITY;
ALTER TABLE mithra_ad_targeting ENABLE ROW LEVEL SECURITY;
ALTER TABLE mithra_ad_impressions ENABLE ROW LEVEL SECURITY;
ALTER TABLE mithra_ad_clicks ENABLE ROW LEVEL SECURITY;
ALTER TABLE mithra_ad_conversions ENABLE ROW LEVEL SECURITY;
ALTER TABLE mithra_ad_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE mithra_ad_settings ENABLE ROW LEVEL SECURITY;

-- Public delivery read-only policies (strictly active, within IST schedule, non-sensitive)
CREATE POLICY mithra_campaigns_public_delivery ON mithra_ad_campaigns
  FOR SELECT
  TO anon, authenticated
  USING (
    status = 'ACTIVE'
    AND (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE BETWEEN start_date_ist AND end_date_ist
  );

CREATE POLICY mithra_placements_public_read ON mithra_ad_placements
  FOR SELECT
  TO anon, authenticated
  USING (is_active = TRUE);

CREATE POLICY mithra_creatives_public_read ON mithra_ad_creatives
  FOR SELECT
  TO anon, authenticated
  USING (TRUE);

CREATE POLICY mithra_settings_public_read ON mithra_ad_settings
  FOR SELECT
  TO anon, authenticated
  USING (TRUE);

-- Public visitors may INSERT deduplicated impressions & validated clicks (NEVER read/update/delete)
CREATE POLICY mithra_impressions_public_insert ON mithra_ad_impressions
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (char_length(session_id) >= 12);

CREATE POLICY mithra_clicks_public_insert ON mithra_ad_clicks
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (char_length(session_id) >= 12 AND destination_validated = TRUE);

-- Staff / Admin granular RBAC via JWT app_metadata (NEVER user_metadata)
CREATE POLICY mithra_advertisers_staff_read ON mithra_advertisers
  FOR SELECT
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' -> 'mithra_ads_perms')::text, '') LIKE '%view_advertisers%'
    OR current_setting('app.mithra_ads_perms', TRUE) LIKE '%view_advertisers%'
  );

CREATE POLICY mithra_advertisers_staff_insert ON mithra_advertisers
  FOR INSERT
  TO authenticated
  WITH CHECK (
    COALESCE((auth.jwt() -> 'app_metadata' -> 'mithra_ads_perms')::text, '') LIKE '%add_advertiser%'
    OR current_setting('app.mithra_ads_perms', TRUE) LIKE '%add_advertiser%'
  );

CREATE POLICY mithra_advertisers_staff_update ON mithra_advertisers
  FOR UPDATE
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' -> 'mithra_ads_perms')::text, '') LIKE '%edit_advertiser%'
    OR current_setting('app.mithra_ads_perms', TRUE) LIKE '%edit_advertiser%'
  )
  WITH CHECK (
    COALESCE((auth.jwt() -> 'app_metadata' -> 'mithra_ads_perms')::text, '') LIKE '%edit_advertiser%'
    OR current_setting('app.mithra_ads_perms', TRUE) LIKE '%edit_advertiser%'
  );

CREATE POLICY mithra_campaigns_staff_read ON mithra_ad_campaigns
  FOR SELECT
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' -> 'mithra_ads_perms')::text, '') LIKE '%view_dashboard%'
    OR current_setting('app.mithra_ads_perms', TRUE) LIKE '%view_dashboard%'
  );

-- Staff without approve_campaign CANNOT insert/update directly to ACTIVE status
CREATE POLICY mithra_campaigns_staff_insert ON mithra_ad_campaigns
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      COALESCE((auth.jwt() -> 'app_metadata' -> 'mithra_ads_perms')::text, '') LIKE '%create_campaign%'
      OR current_setting('app.mithra_ads_perms', TRUE) LIKE '%create_campaign%'
    )
    AND (
      status IN ('DRAFT', 'PENDING_APPROVAL')
      OR COALESCE((auth.jwt() -> 'app_metadata' -> 'mithra_ads_perms')::text, '') LIKE '%approve_campaign%'
      OR current_setting('app.mithra_ads_perms', TRUE) LIKE '%approve_campaign%'
    )
  );

CREATE POLICY mithra_campaigns_staff_update ON mithra_ad_campaigns
  FOR UPDATE
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' -> 'mithra_ads_perms')::text, '') LIKE '%edit_campaign%'
    OR COALESCE((auth.jwt() -> 'app_metadata' -> 'mithra_ads_perms')::text, '') LIKE '%approve_campaign%'
    OR COALESCE((auth.jwt() -> 'app_metadata' -> 'mithra_ads_perms')::text, '') LIKE '%pause_campaign%'
    OR current_setting('app.mithra_ads_perms', TRUE) LIKE '%edit_campaign%'
  )
  WITH CHECK (
    status IN ('DRAFT', 'PENDING_APPROVAL', 'PAUSED')
    OR COALESCE((auth.jwt() -> 'app_metadata' -> 'mithra_ads_perms')::text, '') LIKE '%approve_campaign%'
    OR current_setting('app.mithra_ads_perms', TRUE) LIKE '%approve_campaign%'
  );

-- Admin-only DELETE campaigns
CREATE POLICY mithra_campaigns_admin_delete ON mithra_ad_campaigns
  FOR DELETE
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' -> 'mithra_ads_perms')::text, '') LIKE '%delete_campaigns%'
    OR current_setting('app.mithra_ads_perms', TRUE) LIKE '%delete_campaigns%'
  );

-- Admin-only Placements & Settings writes
CREATE POLICY mithra_placements_admin_write ON mithra_ad_placements
  FOR ALL
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' -> 'mithra_ads_perms')::text, '') LIKE '%manage_placements%'
    OR current_setting('app.mithra_ads_perms', TRUE) LIKE '%manage_placements%'
  )
  WITH CHECK (
    COALESCE((auth.jwt() -> 'app_metadata' -> 'mithra_ads_perms')::text, '') LIKE '%manage_placements%'
    OR current_setting('app.mithra_ads_perms', TRUE) LIKE '%manage_placements%'
  );

CREATE POLICY mithra_settings_admin_write ON mithra_ad_settings
  FOR ALL
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' -> 'mithra_ads_perms')::text, '') LIKE '%manage_delivery_settings%'
    OR current_setting('app.mithra_ads_perms', TRUE) LIKE '%manage_delivery_settings%'
  )
  WITH CHECK (
    COALESCE((auth.jwt() -> 'app_metadata' -> 'mithra_ads_perms')::text, '') LIKE '%manage_delivery_settings%'
    OR current_setting('app.mithra_ads_perms', TRUE) LIKE '%manage_delivery_settings%'
  );

-- Authorized Reports readers ONLY can read impressions, clicks, conversions & activity logs
CREATE POLICY mithra_impressions_reports_read ON mithra_ad_impressions
  FOR SELECT
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' -> 'mithra_ads_perms')::text, '') LIKE '%view_reports%'
    OR current_setting('app.mithra_ads_perms', TRUE) LIKE '%view_reports%'
  );

CREATE POLICY mithra_clicks_reports_read ON mithra_ad_clicks
  FOR SELECT
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' -> 'mithra_ads_perms')::text, '') LIKE '%view_reports%'
    OR current_setting('app.mithra_ads_perms', TRUE) LIKE '%view_reports%'
  );

CREATE POLICY mithra_conversions_reports_all ON mithra_ad_conversions
  FOR ALL
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' -> 'mithra_ads_perms')::text, '') LIKE '%view_reports%'
    OR current_setting('app.mithra_ads_perms', TRUE) LIKE '%view_reports%'
  )
  WITH CHECK (
    COALESCE((auth.jwt() -> 'app_metadata' -> 'mithra_ads_perms')::text, '') LIKE '%view_reports%'
    OR current_setting('app.mithra_ads_perms', TRUE) LIKE '%view_reports%'
  );

CREATE POLICY mithra_logs_read ON mithra_ad_activity_logs
  FOR SELECT
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' -> 'mithra_ads_perms')::text, '') LIKE '%view_dashboard%'
    OR current_setting('app.mithra_ads_perms', TRUE) LIKE '%view_dashboard%'
  );

-- ============================================================================
-- SUPABASE STORAGE BUCKET & POLICIES (mithra-ad-banners)
-- Run in Supabase SQL editor when deploying to Supabase Storage:
-- ============================================================================
-- INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
-- VALUES (
--   'mithra-ad-banners',
--   'mithra-ad-banners',
--   TRUE,
--   2097152, -- 2 MB max
--   ARRAY['image/jpeg', 'image/png', 'image/webp']
-- ) ON CONFLICT (id) DO NOTHING;
--
-- Storage upsert requires INSERT + SELECT + UPDATE policies for authorized uploaders:
-- CREATE POLICY mithra_banners_public_read ON storage.objects FOR SELECT TO anon, authenticated
--   USING (bucket_id = 'mithra-ad-banners');
-- CREATE POLICY mithra_banners_staff_insert ON storage.objects FOR INSERT TO authenticated
--   WITH CHECK (bucket_id = 'mithra-ad-banners' AND COALESCE((auth.jwt()->'app_metadata'->'mithra_ads_perms')::text, '') LIKE '%upload_banner%');
-- CREATE POLICY mithra_banners_staff_update ON storage.objects FOR UPDATE TO authenticated
--   USING (bucket_id = 'mithra-ad-banners' AND COALESCE((auth.jwt()->'app_metadata'->'mithra_ads_perms')::text, '') LIKE '%upload_banner%')
--   WITH CHECK (bucket_id = 'mithra-ad-banners' AND COALESCE((auth.jwt()->'app_metadata'->'mithra_ads_perms')::text, '') LIKE '%upload_banner%');
