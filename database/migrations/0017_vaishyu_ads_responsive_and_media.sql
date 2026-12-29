-- ============================================================================
-- Migration 0017: VAISHYU ADS MANAGER — Responsive Ad Formats, PostgreSQL Media
-- Storage, Unified 7-Status Workflow & All-Platform Placements
-- Extends existing mithra_ad_* tables cleanly with zero duplicate tables.
-- ============================================================================

-- 1. Extend mithra_ad_creatives for self-hosted binary image storage + responsive formats (1080x1080 default)
ALTER TABLE mithra_ad_creatives
  ADD COLUMN IF NOT EXISTS media_data BYTEA,
  ADD COLUMN IF NOT EXISTS ad_format TEXT NOT NULL DEFAULT 'SQUARE';

ALTER TABLE mithra_ad_creatives
  DROP CONSTRAINT IF EXISTS mithra_ad_creatives_file_size_bytes_check;

ALTER TABLE mithra_ad_creatives
  ADD CONSTRAINT mithra_ad_creatives_file_size_bytes_check
  CHECK (file_size_bytes > 0 AND file_size_bytes <= 5242880);

ALTER TABLE mithra_ad_creatives
  DROP CONSTRAINT IF EXISTS mithra_ad_creatives_ad_format_check;

ALTER TABLE mithra_ad_creatives
  ADD CONSTRAINT mithra_ad_creatives_ad_format_check
  CHECK (ad_format IN ('SQUARE', 'DESKTOP_BANNER', 'MOBILE_BANNER', 'MEDIUM_RECTANGLE', 'AUTO_RESPONSIVE'));

-- 2. Extend mithra_ad_campaigns with ad_format and complete 7-status lifecycle
--    (DRAFT, PENDING, PUBLISHED, ACTIVE, PAUSED, EXPIRED, REJECTED + legacy PENDING_APPROVAL/COMPLETED)
ALTER TABLE mithra_ad_campaigns
  ADD COLUMN IF NOT EXISTS ad_format TEXT NOT NULL DEFAULT 'SQUARE';

ALTER TABLE mithra_ad_campaigns
  DROP CONSTRAINT IF EXISTS mithra_ad_campaigns_ad_format_check;

ALTER TABLE mithra_ad_campaigns
  ADD CONSTRAINT mithra_ad_campaigns_ad_format_check
  CHECK (ad_format IN ('SQUARE', 'DESKTOP_BANNER', 'MOBILE_BANNER', 'MEDIUM_RECTANGLE', 'AUTO_RESPONSIVE'));

ALTER TABLE mithra_ad_campaigns
  DROP CONSTRAINT IF EXISTS mithra_ad_campaigns_status_check;

ALTER TABLE mithra_ad_campaigns
  ADD CONSTRAINT mithra_ad_campaigns_status_check
  CHECK (status IN (
    'DRAFT', 'PENDING', 'PENDING_APPROVAL', 'PUBLISHED', 'ACTIVE', 'PAUSED', 'EXPIRED', 'COMPLETED', 'REJECTED'
  ));

-- Index for fast public live delivery queries (platform + active/published + IST dates)
CREATE INDEX IF NOT EXISTS idx_mithra_ad_campaigns_live_serve
  ON mithra_ad_campaigns (status, display_platform, start_date_ist, end_date_ist);

-- 3. Seed default Direct Advertiser so Admin can create & publish ads in 1 step
INSERT INTO mithra_advertisers (
  id, business_name, contact_person, business_category, mobile_number, state, district, status, internal_notes
)
VALUES (
  '00000000-0000-4000-a000-000000000001',
  'Vaishyu Ads Direct',
  'Vaishyu Admin',
  'Local Business & Promotions',
  '9000000000',
  'Tamil Nadu',
  'Coimbatore',
  'ACTIVE',
  'Default first-party direct advertiser for quick ad publishing.'
)
ON CONFLICT (id) DO NOTHING;

-- 4. Allow 'ALL' platform in mithra_ad_placements and seed all 11 standard placements
ALTER TABLE mithra_ad_placements
  DROP CONSTRAINT IF EXISTS mithra_ad_placements_platform_check;

ALTER TABLE mithra_ad_placements
  ADD CONSTRAINT mithra_ad_placements_platform_check
  CHECK (platform IN ('WEBSITE', 'ANDROID_APP', 'ALL'));

INSERT INTO mithra_ad_placements
  (placement_key, placement_name, platform, is_active, supported_banner_size, position_label, max_ads)
VALUES
  ('HOME_TOP',           'Home Page Top',       'ALL',         TRUE, '1080x1080 / 728x90 / 320x100', 'Top of Home Page',            3),
  ('HOME_MIDDLE',        'Home Page Middle',    'ALL',         TRUE, '1080x1080 / 300x250 / 728x90', 'Middle of Home Page',         3),
  ('HOME_BOTTOM',        'Home Page Bottom',    'ALL',         TRUE, '1080x1080 / 300x250 / 320x100','Bottom of Home Page',         3),
  ('RASI_PALAN_PAGE',    'Rasi Palan Page',     'ALL',         TRUE, '1080x1080 / 300x250 / 320x100','Rasi Palan / Horoscope Page', 3),
  ('CALENDAR_PAGE',      'Calendar Page',       'ALL',         TRUE, '1080x1080 / 300x250 / 728x90', 'Monthly Calendar Page',       3),
  ('PANCHANGAM_PAGE',    'Panchangam Page',     'ALL',         TRUE, '1080x1080 / 300x250 / 320x100','Daily Panchangam Page',       3),
  ('WEBSITE_HEADER',     'Website Header',      'WEBSITE',     TRUE, '1920x120 / 728x90 / 1080x1080','Desktop Website Header',      2),
  ('WEBSITE_SIDEBAR',    'Website Sidebar',     'WEBSITE',     TRUE, '1080x1080 / 300x250',          'Desktop Website Sidebar',     3),
  ('MOBILE_APP_HOME',    'Mobile App Home',     'ANDROID_APP', TRUE, '1080x1080 / 320x100 / 320x50', 'Android App Home Screen',     3),
  ('MOBILE_APP_CONTENT', 'Mobile App Content',  'ANDROID_APP', TRUE, '1080x1080 / 300x250',          'Android App Content Pages',   3),
  ('MOBILE_APP_BOTTOM',  'Mobile App Bottom',   'ANDROID_APP', TRUE, '1080x1080 / 320x100 / 320x50', 'Android App Bottom Slot',     3)
ON CONFLICT (placement_key) DO UPDATE SET
  placement_name = EXCLUDED.placement_name,
  supported_banner_size = EXCLUDED.supported_banner_size,
  position_label = EXCLUDED.position_label,
  updated_at = NOW();
