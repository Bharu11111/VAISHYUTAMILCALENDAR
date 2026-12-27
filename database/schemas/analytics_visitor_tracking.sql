-- ============================================================================
-- Mithra Tamil Calendar — Live Analytics & Anonymous Visitor Tracking Schema
-- Target Database: PostgreSQL 15+ / Supabase (Realtime + PostgREST + RLS)
-- ============================================================================
-- Privacy & Security Guarantees:
--   1. ZERO personal information stored (no user_id, name, phone, email, or IP).
--   2. Anonymous session_id & hashed browser visitor_token_hash only.
--   3. Heartbeat every 30s; session considered ONLINE if last_heartbeat_at >= NOW() - 90s.
--   4. Deduplicated online counts across Website & Android App via UNIQUE session_id.
--   5. Strict Row Level Security (RLS) following Supabase security best practices:
--        - Explicit TO anon / TO authenticated clauses (no deprecated auth.role()).
--        - Authorization checks read app_metadata ONLY (never user_metadata).
--        - Public visitors can INSERT page views and upsert ONLY their own session_id
--          (verified via x-mithra-session-id request header) — NEVER read other visitors.
--        - Only authorized Admins with 'analytics_reports:view' can query reports.
--        - Views use WITH (security_invoker = true) so RLS is never bypassed.
--        - NEVER store Supabase service_role keys or GA4 private secrets in frontend.
-- ============================================================================

-- 1. LIVE ANONYMOUS VISITOR PRESENCE SESSIONS
CREATE TABLE IF NOT EXISTS analytics_active_sessions (
  session_id TEXT PRIMARY KEY
    CHECK (session_id ~ '^anon_[a-zA-Z0-9_-]{12,64}$'),
  visitor_token_hash TEXT NOT NULL
    CHECK (char_length(visitor_token_hash) BETWEEN 8 AND 128),
  platform TEXT NOT NULL
    CHECK (platform IN ('WEBSITE', 'ANDROID_APP')),
  current_route TEXT NOT NULL DEFAULT '/',
  current_page_name TEXT NOT NULL DEFAULT 'Home',
  device_category TEXT NOT NULL DEFAULT 'MOBILE'
    CHECK (device_category IN ('MOBILE', 'TABLET', 'DESKTOP')),
  traffic_source TEXT NOT NULL DEFAULT 'DIRECT'
    CHECK (traffic_source IN ('GOOGLE_SEARCH', 'FACEBOOK', 'DIRECT', 'REFERRAL', 'OTHER')),
  referrer_domain TEXT NOT NULL DEFAULT '',
  is_returning BOOLEAN NOT NULL DEFAULT FALSE,
  -- Approximate geographic info only (from edge geo headers / GA4 when available; never GPS/PII)
  country_code TEXT NOT NULL DEFAULT '',
  region_name TEXT NOT NULL DEFAULT '',
  city_name TEXT NOT NULL DEFAULT '',
  session_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_online BOOLEAN NOT NULL DEFAULT TRUE,
  ended_at TIMESTAMPTZ,
  created_date_ist DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE
);

-- Partial index for ultra-fast active online queries (90-second window)
CREATE INDEX IF NOT EXISTS idx_analytics_sessions_online_heartbeat
  ON analytics_active_sessions (last_heartbeat_at DESC, platform)
  WHERE is_online = TRUE;

CREATE INDEX IF NOT EXISTS idx_analytics_sessions_date_platform
  ON analytics_active_sessions (created_date_ist DESC, platform);

CREATE INDEX IF NOT EXISTS idx_analytics_sessions_visitor_date
  ON analytics_active_sessions (visitor_token_hash, created_date_ist DESC);

-- 2. PAGE & SCREEN VIEW EVENTS (SPA + CAPACITOR ANDROID)
CREATE TABLE IF NOT EXISTS analytics_page_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id TEXT NOT NULL
    REFERENCES analytics_active_sessions(session_id) ON DELETE CASCADE,
  visitor_token_hash TEXT NOT NULL,
  platform TEXT NOT NULL
    CHECK (platform IN ('WEBSITE', 'ANDROID_APP')),
  route_path TEXT NOT NULL,
  page_name TEXT NOT NULL,
  device_category TEXT NOT NULL DEFAULT 'MOBILE'
    CHECK (device_category IN ('MOBILE', 'TABLET', 'DESKTOP')),
  traffic_source TEXT NOT NULL DEFAULT 'DIRECT'
    CHECK (traffic_source IN ('GOOGLE_SEARCH', 'FACEBOOK', 'DIRECT', 'REFERRAL', 'OTHER')),
  referrer_domain TEXT NOT NULL DEFAULT '',
  utm_source TEXT NOT NULL DEFAULT '',
  utm_medium TEXT NOT NULL DEFAULT '',
  utm_campaign TEXT NOT NULL DEFAULT '',
  is_returning BOOLEAN NOT NULL DEFAULT FALSE,
  country_code TEXT NOT NULL DEFAULT '',
  region_name TEXT NOT NULL DEFAULT '',
  city_name TEXT NOT NULL DEFAULT '',
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  viewed_date_ist DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE,
  viewed_hour_ist SMALLINT NOT NULL DEFAULT EXTRACT(HOUR FROM (NOW() AT TIME ZONE 'Asia/Kolkata'))::SMALLINT
    CHECK (viewed_hour_ist BETWEEN 0 AND 23)
);

-- Indexes tuned for IST date-range, top-pages, traffic, platform, device, location & hourly reports
CREATE INDEX IF NOT EXISTS idx_analytics_pv_date_platform
  ON analytics_page_views (viewed_date_ist DESC, platform);

CREATE INDEX IF NOT EXISTS idx_analytics_pv_route_date
  ON analytics_page_views (route_path, viewed_date_ist DESC);

CREATE INDEX IF NOT EXISTS idx_analytics_pv_source_date
  ON analytics_page_views (traffic_source, viewed_date_ist DESC);

CREATE INDEX IF NOT EXISTS idx_analytics_pv_device_date
  ON analytics_page_views (device_category, viewed_date_ist DESC);

CREATE INDEX IF NOT EXISTS idx_analytics_pv_location_date
  ON analytics_page_views (country_code, region_name, viewed_date_ist DESC);

CREATE INDEX IF NOT EXISTS idx_analytics_pv_date_hour
  ON analytics_page_views (viewed_date_ist DESC, viewed_hour_ist);

CREATE INDEX IF NOT EXISTS idx_analytics_pv_session
  ON analytics_page_views (session_id, viewed_at DESC);

-- 3. ANALYTICS INTEGRATION CONFIGURATION (NON-SECRET SETTINGS ONLY)
CREATE TABLE IF NOT EXISTS analytics_integration_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ga4_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ga4_measurement_id TEXT NOT NULL DEFAULT ''
    CHECK (ga4_measurement_id = '' OR ga4_measurement_id ~ '^G-[A-Z0-9]{10}$'),
  ga4_reporting_connected BOOLEAN NOT NULL DEFAULT FALSE,
  supabase_realtime_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  presence_heartbeat_seconds INTEGER NOT NULL DEFAULT 30
    CHECK (presence_heartbeat_seconds BETWEEN 15 AND 60),
  presence_timeout_seconds INTEGER NOT NULL DEFAULT 90
    CHECK (presence_timeout_seconds BETWEEN 45 AND 180),
  respect_user_consent BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by_staff_id UUID,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. SECURITY INVOKER VIEW FOR CURRENTLY ONLINE VISITORS (<= 90 SECONDS)
CREATE OR REPLACE VIEW analytics_currently_online_v
WITH (security_invoker = true) AS
SELECT
  session_id,
  platform,
  current_route,
  current_page_name,
  device_category,
  traffic_source,
  is_returning,
  country_code,
  region_name,
  city_name,
  session_started_at,
  last_heartbeat_at
FROM analytics_active_sessions
WHERE is_online = TRUE
  AND last_heartbeat_at >= NOW() - INTERVAL '90 seconds';

-- 5. EXPIRED SESSION CLEANUP FUNCTION (Schedule via pg_cron every 1 minute)
CREATE OR REPLACE FUNCTION analytics_mark_expired_sessions()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  affected_rows INTEGER;
BEGIN
  UPDATE analytics_active_sessions
  SET is_online = FALSE,
      ended_at = COALESCE(ended_at, last_heartbeat_at)
  WHERE is_online = TRUE
    AND last_heartbeat_at < NOW() - INTERVAL '90 seconds';

  GET DIAGNOSTICS affected_rows = ROW_COUNT;
  RETURN affected_rows;
END;
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE analytics_active_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_page_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_integration_config ENABLE ROW LEVEL SECURITY;

-- Helper expression notes:
-- Admin authorization checks JWT app_metadata (never user_metadata) OR backend session setting.

-- A. Anonymous & authenticated public visitors may create their own session row
CREATE POLICY analytics_sessions_visitor_insert ON analytics_active_sessions
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    session_id = COALESCE(
      current_setting('request.headers', TRUE)::jsonb ->> 'x-mithra-session-id',
      ''
    )
  );

-- Visitors may SELECT/UPDATE ONLY their own session row (required for heartbeat upsert; zero cross-visitor visibility)
CREATE POLICY analytics_sessions_visitor_self_select ON analytics_active_sessions
  FOR SELECT
  TO anon, authenticated
  USING (
    session_id = COALESCE(
      current_setting('request.headers', TRUE)::jsonb ->> 'x-mithra-session-id',
      ''
    )
  );

CREATE POLICY analytics_sessions_visitor_self_update ON analytics_active_sessions
  FOR UPDATE
  TO anon, authenticated
  USING (
    session_id = COALESCE(
      current_setting('request.headers', TRUE)::jsonb ->> 'x-mithra-session-id',
      ''
    )
  )
  WITH CHECK (
    session_id = COALESCE(
      current_setting('request.headers', TRUE)::jsonb ->> 'x-mithra-session-id',
      ''
    )
  );

-- Authorized Admin users ONLY can read all active sessions for Live Visitors & Live Overview
CREATE POLICY analytics_sessions_admin_read ON analytics_active_sessions
  FOR SELECT
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' -> 'permissions')::text, '') LIKE '%analytics_reports:view%'
    OR current_setting('app.staff_permissions', TRUE) LIKE '%analytics_reports:view%'
  );

-- B. Visitors may INSERT page views linked strictly to their own x-mithra-session-id
CREATE POLICY analytics_page_views_visitor_insert ON analytics_page_views
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    session_id = COALESCE(
      current_setting('request.headers', TRUE)::jsonb ->> 'x-mithra-session-id',
      ''
    )
  );

-- Authorized Admin users ONLY can query page views for reports
CREATE POLICY analytics_page_views_admin_read ON analytics_page_views
  FOR SELECT
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' -> 'permissions')::text, '') LIKE '%analytics_reports:view%'
    OR current_setting('app.staff_permissions', TRUE) LIKE '%analytics_reports:view%'
  );

-- C. Integration Config: Public read-only of non-secret runtime toggle (GA4 Measurement ID), Admin-only write
CREATE POLICY analytics_config_public_read ON analytics_integration_config
  FOR SELECT
  TO anon, authenticated
  USING (TRUE);

CREATE POLICY analytics_config_admin_write ON analytics_integration_config
  FOR ALL
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' -> 'permissions')::text, '') LIKE '%analytics_reports:edit%'
    OR current_setting('app.staff_permissions', TRUE) LIKE '%analytics_reports:edit%'
  )
  WITH CHECK (
    COALESCE((auth.jwt() -> 'app_metadata' -> 'permissions')::text, '') LIKE '%analytics_reports:edit%'
    OR current_setting('app.staff_permissions', TRUE) LIKE '%analytics_reports:edit%'
  );

-- Enable Supabase Realtime publication on active presence table (run in Supabase SQL editor)
-- ALTER PUBLICATION supabase_realtime ADD TABLE analytics_active_sessions;
