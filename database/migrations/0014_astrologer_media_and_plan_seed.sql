-- ============================================================================
-- Migration 0014: Astrologer Profile Photo Storage & Configurable Ad Plan Seeds
-- Target: Google Cloud SQL PostgreSQL 16 (Idempotent, Non-Destructive)
-- ============================================================================

CREATE TABLE IF NOT EXISTS astrologer_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  file_size_bytes INTEGER NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 2097152),
  data BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE astrologers
  ADD COLUMN IF NOT EXISTS photo_media_id UUID REFERENCES astrologer_media(id) ON DELETE SET NULL;

ALTER TABLE astrologers
  ADD COLUMN IF NOT EXISTS certificate_name TEXT;

-- Seed 4 Admin-configurable Astrologer Listing Plans (idempotent: never overwrites Admin rate edits)
INSERT INTO astrologer_ad_plans (
  id, tier, name, price_inr, duration_days, priority, placement,
  targeting_scope, display_label, show_crown, max_slots, is_available
)
VALUES
  (
    'ad-basic',
    'BASIC',
    '{"ta":"அடிப்படை திட்டம்","en":"Basic District Listing"}'::jsonb,
    500,
    30,
    40,
    'District Astrologer Directory',
    'DISTRICT',
    '{"ta":"அடிப்படை","en":"Basic"}'::jsonb,
    FALSE,
    100,
    TRUE
  ),
  (
    'ad-featured',
    'FEATURED',
    '{"ta":"சிறப்பு திட்டம்","en":"Featured Multi-District"}'::jsonb,
    1500,
    30,
    25,
    'Priority District & Nearby Cities',
    'MULTI_DISTRICT',
    '{"ta":"சிறப்பு","en":"Featured"}'::jsonb,
    TRUE,
    50,
    TRUE
  ),
  (
    'ad-premium',
    'PREMIUM',
    '{"ta":"பிரீமியம் திட்டம்","en":"Premium Tamil Nadu"}'::jsonb,
    3500,
    60,
    15,
    'Top State Directory Highlight',
    'STATE',
    '{"ta":"பிரீமியம்","en":"Premium"}'::jsonb,
    TRUE,
    25,
    TRUE
  ),
  (
    'ad-celebrity',
    'CELEBRITY_SPONSORED',
    '{"ta":"முதன்மை விளம்பரம்","en":"Celebrity All-India"}'::jsonb,
    7500,
    90,
    5,
    'Top Featured Banner & All-India Priority',
    'ALL_INDIA',
    '{"ta":"முதன்மை","en":"Top Featured"}'::jsonb,
    TRUE,
    10,
    TRUE
  )
ON CONFLICT (id) DO NOTHING;
