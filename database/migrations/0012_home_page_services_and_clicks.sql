-- ============================================================================
-- Migration 0012: Home Page "Other Services" (இதர சேவைகள்) & Click Analytics
-- Target: Google Cloud SQL PostgreSQL 16 (Applied Locally First)
--
-- Creates:
--   1. home_service_media   — Validated PNG/JPEG/WebP Admin-uploaded card images
--   2. home_page_services   — Dynamic Admin-managed Home Page service cards
--   3. home_service_clicks  — Privacy-safe click analytics with IST date & dedup index
--
-- Seeds the 4 initial cards (with NULL destination_url — NEVER hardcoded/fake URLs;
-- Admin configures all destination URLs via the Home Page Services Admin module).
-- ============================================================================

-- 1. UPLOADED CARD IMAGE MEDIA (PNG / JPEG / WEBP, max 1.5 MB)
CREATE TABLE IF NOT EXISTS home_service_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/png', 'image/jpeg', 'image/webp')),
  byte_size INTEGER NOT NULL CHECK (byte_size > 0 AND byte_size <= 1572864),
  file_name TEXT NOT NULL,
  data BYTEA NOT NULL,
  uploaded_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. DYNAMIC HOME PAGE OTHER SERVICES CARDS
CREATE TABLE IF NOT EXISTS home_page_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title_ta TEXT NOT NULL,
  title_en TEXT NOT NULL,
  description_ta TEXT NOT NULL,
  description_en TEXT NOT NULL,
  button_text_ta TEXT NOT NULL,
  button_text_en TEXT NOT NULL,
  destination_url TEXT,
  action_type TEXT NOT NULL DEFAULT 'EXTERNAL_URL'
    CHECK (action_type IN ('EXTERNAL_URL', 'PLAY_STORE', 'APP_LINK', 'INTERNAL_ROUTE')),
  icon_key TEXT NOT NULL DEFAULT 'custom',
  image_media_id UUID REFERENCES home_service_media(id) ON DELETE SET NULL,
  image_url TEXT,
  display_order SMALLINT NOT NULL DEFAULT 1,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  coming_soon BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_home_services_active_order
  ON home_page_services (is_enabled, display_order ASC, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_home_services_media
  ON home_page_services (image_media_id)
  WHERE image_media_id IS NOT NULL;

-- 3. PRIVACY-SAFE SERVICE CARD CLICK ANALYTICS (ZERO PII)
CREATE TABLE IF NOT EXISTS home_service_clicks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID NOT NULL REFERENCES home_page_services(id) ON DELETE CASCADE,
  clicked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  clicked_date_ist DATE NOT NULL,
  action_type TEXT NOT NULL
    CHECK (action_type IN ('EXTERNAL_URL', 'PLAY_STORE', 'APP_LINK', 'INTERNAL_ROUTE', 'COMING_SOON')),
  platform TEXT NOT NULL DEFAULT 'WEBSITE'
    CHECK (platform IN ('WEBSITE', 'ANDROID_APP')),
  anonymous_session_id TEXT
);

CREATE INDEX IF NOT EXISTS idx_home_service_clicks_service_date
  ON home_service_clicks (service_id, clicked_date_ist DESC);

CREATE INDEX IF NOT EXISTS idx_home_service_clicks_date
  ON home_service_clicks (clicked_date_ist DESC);

CREATE INDEX IF NOT EXISTS idx_home_service_clicks_dedup
  ON home_service_clicks (service_id, anonymous_session_id, clicked_at DESC)
  WHERE anonymous_session_id IS NOT NULL;

-- 4. SEED THE 4 INITIAL HOME PAGE OTHER SERVICES CARDS (Zero hardcoded/fake URLs!)
INSERT INTO home_page_services
  (slug, title_ta, title_en, description_ta, description_en, button_text_ta, button_text_en,
   destination_url, action_type, icon_key, display_order, is_enabled, coming_soon)
VALUES
  (
    'matrimonial-biodata',
    'திருமண பயோடேட்டா',
    'Matrimonial Biodata',
    'பயோடேட்டா உருவாக்கி பதிவிறக்கம் செய்யுங்கள்.',
    'Create and download your traditional Tamil matrimonial biodata.',
    'பதிவு செய்ய',
    'Register',
    NULL,
    'EXTERNAL_URL',
    'biodata',
    1,
    TRUE,
    FALSE
  ),
  (
    'mithra-tamil-matrimony',
    'மித்ரா தமிழ் மேட்ரிமோனி',
    'Mithra Tamil Matrimony',
    'திருமண வரன்களைத் தேடுங்கள்.',
    'Search verified Tamil matrimonial profiles.',
    'மேலும் அறிய',
    'Learn More',
    NULL,
    'EXTERNAL_URL',
    'matrimony',
    2,
    TRUE,
    FALSE
  ),
  (
    'astro-eleven',
    'Astro Eleven',
    'Astro Eleven',
    'ஜோதிட ஆலோசனைகள் மற்றும் சேவைகள்.',
    'Astrology consultations and spiritual services.',
    'Open App',
    'Open App',
    NULL,
    'PLAY_STORE',
    'astro-eleven',
    3,
    TRUE,
    FALSE
  ),
  (
    'mithra-ads',
    'Mithra Ads',
    'Mithra Ads',
    'டிஜிட்டல் மார்க்கெட்டிங் மற்றும் இணையதள சேவைகள்.',
    'Digital marketing and website services.',
    'மேலும் அறிய',
    'Learn More',
    NULL,
    'EXTERNAL_URL',
    'mithra-ads',
    4,
    TRUE,
    FALSE
  )
ON CONFLICT (slug) DO NOTHING;
