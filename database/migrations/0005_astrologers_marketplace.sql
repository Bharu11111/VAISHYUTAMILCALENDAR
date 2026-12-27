-- ============================================================================
-- Migration 0005: Verified Astrologer Marketplace & Paid Listing Plans
-- Target: Google Cloud SQL PostgreSQL 16
-- ============================================================================

-- 1. ASTROLOGER PAID AD PLANS (No Free Tier; Basic starts >= Rs.500)
CREATE TABLE IF NOT EXISTS astrologer_ad_plans (
  id TEXT PRIMARY KEY,
  tier TEXT NOT NULL CHECK (tier IN ('BASIC', 'FEATURED', 'PREMIUM', 'CELEBRITY_SPONSORED')),
  name JSONB NOT NULL,
  price_inr INTEGER NOT NULL CHECK (price_inr >= 500),
  duration_days SMALLINT NOT NULL CHECK (duration_days BETWEEN 7 AND 365),
  priority SMALLINT NOT NULL DEFAULT 10,
  placement TEXT NOT NULL,
  targeting_scope TEXT NOT NULL CHECK (targeting_scope IN ('CITY', 'DISTRICT', 'MULTI_DISTRICT', 'STATE', 'ALL_INDIA')),
  display_label JSONB NOT NULL,
  show_crown BOOLEAN NOT NULL DEFAULT FALSE,
  max_slots INTEGER NOT NULL DEFAULT 50,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. ASTROLOGER PROFILES (Strictly Admin-Verified Before Public Listing)
CREATE TABLE IF NOT EXISTS astrologers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name JSONB NOT NULL,
  photo_url TEXT,
  initials TEXT NOT NULL,
  mobile TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'Tamil Nadu',
  district TEXT NOT NULL,
  city TEXT NOT NULL,
  qualification JSONB NOT NULL,
  experience_years SMALLINT NOT NULL CHECK (experience_years BETWEEN 1 AND 80),
  services TEXT[] NOT NULL DEFAULT '{}',
  languages TEXT[] NOT NULL DEFAULT '{}',
  about JSONB NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (verification_status IN ('PENDING', 'APPROVED', 'REJECTED')),
  rejection_reason TEXT,
  verified_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  ad_plan_id TEXT REFERENCES astrologer_ad_plans(id) ON DELETE SET NULL,
  ad_status TEXT NOT NULL DEFAULT 'PENDING_PAYMENT'
    CHECK (ad_status IN ('NONE', 'PENDING_PAYMENT', 'ACTIVE', 'EXPIRED')),
  ad_expires_at TIMESTAMPTZ,
  target_scope TEXT NOT NULL DEFAULT 'CITY',
  target_locations TEXT[] NOT NULL DEFAULT '{}',
  impressions BIGINT NOT NULL DEFAULT 0,
  whatsapp_clicks BIGINT NOT NULL DEFAULT 0,
  call_clicks BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_astrologers_public_directory
  ON astrologers (district, city, ad_plan_id)
  WHERE verification_status = 'APPROVED' AND ad_status = 'ACTIVE';

-- 3. ASTROLOGER VERIFICATION CERTIFICATES (Stored in Private GCS Bucket)
CREATE TABLE IF NOT EXISTS astrologer_certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  astrologer_id UUID NOT NULL REFERENCES astrologers(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  gcs_object_path TEXT NOT NULL,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. ASTROLOGER CLICK ANALYTICS EVENTS
CREATE TABLE IF NOT EXISTS astrologer_click_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  astrologer_id UUID NOT NULL REFERENCES astrologers(id) ON DELETE CASCADE,
  click_type TEXT NOT NULL CHECK (click_type IN ('WHATSAPP', 'CALL')),
  platform TEXT NOT NULL CHECK (platform IN ('WEBSITE', 'ANDROID_APP')),
  created_date_ist DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_astrologer_clicks_date
  ON astrologer_click_events (astrologer_id, created_date_ist DESC);
