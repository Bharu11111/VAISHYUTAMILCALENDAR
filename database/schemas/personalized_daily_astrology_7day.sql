-- ============================================================================
-- MITHRA TAMIL CALENDAR — PHASE 2 DATABASE PLANNING BLUEPRINT ONLY
-- Module: Personalized Daily Astrology Report (Strict 7-Day Retention)
-- Target Database: Google Cloud SQL — PostgreSQL 16 (NOT PROVISIONED YET)
-- ============================================================================
-- IMPORTANT:
--   * Planning artifact ONLY. Do NOT execute against a production database yet.
--   * Permanent tables (user_birth_details, user_natal_horoscopes, payment_transactions,
--     astrology_daily_interpretation_rules) are NEVER deleted by the 7-day cleanup job.
--   * Ephemeral table (personalized_daily_astrology_reports) enforces:
--       1. created_at & expires_at (CHECK expires_at = created_at + INTERVAL '7 days')
--       2. Duplicate prevention via UNIQUE (user_id, report_date_ist)
--       3. API & RLS hard-block on expired reports (expires_at > NOW())
--       4. Batched automated deletion triggered by Cloud Scheduler -> Cloud Run
--   * Operational logs store ONLY numeric counts & status (ZERO PII / ZERO report text).
-- ============================================================================

-- ============================================================================
-- SECTION A: PERMANENT TABLES (NEVER DELETED BY 7-DAY RETENTION CLEANUP)
-- ============================================================================

-- Permanent cached natal horoscope baseline (recalculated only if birth details
-- or astrology engine version change). Never touched by report expiry cleanup.
CREATE TABLE IF NOT EXISTS user_natal_horoscopes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE, -- FK -> users(id) in master schema
  birth_date DATE NOT NULL,
  birth_time TIME NOT NULL,
  birth_timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  birth_latitude NUMERIC(9, 6) NOT NULL,
  birth_longitude NUMERIC(9, 6) NOT NULL,
  calculation_method TEXT NOT NULL DEFAULT 'THIRUKANITHAM'
    CHECK (calculation_method IN ('THIRUKANITHAM')),
  ayanamsa_type TEXT NOT NULL DEFAULT 'LAHIRI_CHITRAPAKSHA'
    CHECK (ayanamsa_type IN ('LAHIRI_CHITRAPAKSHA')),
  engine_version TEXT NOT NULL,
  lagna_rasi_code SMALLINT NOT NULL CHECK (lagna_rasi_code BETWEEN 1 AND 12),
  moon_rasi_code SMALLINT NOT NULL CHECK (moon_rasi_code BETWEEN 1 AND 12),
  moon_nakshatra_code SMALLINT NOT NULL CHECK (moon_nakshatra_code BETWEEN 1 AND 27),
  moon_pada SMALLINT NOT NULL CHECK (moon_pada BETWEEN 1 AND 4),
  natal_planetary_longitudes JSONB NOT NULL, -- Permanent D1/D9 planetary degrees & house positions
  birth_dasha_balance JSONB NOT NULL,        -- Starting Mahadasha lord & remaining years/days at birth
  calculated_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Permanent astrologer-approved interpretation rules, remedies, temple mappings & mantras.
-- Never touched by 7-day report cleanup.
CREATE TABLE IF NOT EXISTS astrology_daily_interpretation_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_code TEXT NOT NULL UNIQUE,
  factor_type TEXT NOT NULL
    CHECK (factor_type IN (
      'MAHADASHA',
      'BHUKTI',
      'PRATYANTARDASHA',
      'SOOKSHMA_DASHA',
      'GOCHARA_MOON_HOUSE',
      'GOCHARA_LAGNA_HOUSE',
      'NATAL_TRANSIT_ASPECT',
      'REMEDY_TEMPLE_MANTRA'
    )),
  planet_code TEXT NOT NULL,
  house_or_condition TEXT NOT NULL,
  section_key TEXT NOT NULL,
  weight SMALLINT NOT NULL DEFAULT 10 CHECK (weight BETWEEN -100 AND 100),
  content_ta TEXT NOT NULL,
  content_en TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  rule_version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_astro_rules_lookup
  ON astrology_daily_interpretation_rules (factor_type, planet_code, is_active);

-- ============================================================================
-- SECTION B: EPHEMERAL 7-DAY PERSONALIZED DAILY REPORTS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS personalized_daily_astrology_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL, -- FK -> users(id) ON DELETE CASCADE (account deletion only)
  natal_horoscope_id UUID NOT NULL REFERENCES user_natal_horoscopes(id) ON DELETE RESTRICT,

  -- IST calendar date for which this personalized report applies
  report_date_ist DATE NOT NULL,

  -- Idempotency key (e.g., SHA-256 of user_id + report_date_ist)
  idempotency_key TEXT NOT NULL UNIQUE,

  -- Calculation provenance (Thirukanitham + Lahiri Ayanamsa)
  engine_version TEXT NOT NULL,
  calculation_method TEXT NOT NULL DEFAULT 'THIRUKANITHAM',
  ayanamsa_type TEXT NOT NULL DEFAULT 'LAHIRI_CHITRAPAKSHA',
  target_location_lat NUMERIC(9, 6) NOT NULL,
  target_location_lon NUMERIC(9, 6) NOT NULL,
  target_timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',

  -- Combined Multi-Factor Astrology Inputs Snapshot (used to produce this report)
  mahadasha_lord TEXT NOT NULL,
  bhukti_lord TEXT NOT NULL,
  pratyantardasha_lord TEXT NOT NULL,
  sookshma_dasha_lord TEXT NOT NULL,
  active_dasha_windows JSONB NOT NULL,      -- Exact start/end timestamps incl. intra-day Sookshma shifts
  daily_gochara_snapshot JSONB NOT NULL,    -- 9 Graha sidereal positions on report_date_ist
  natal_transit_analysis JSONB NOT NULL,    -- House from Natal Moon/Lagna, Chandrashtamam, Vedha, Aspects

  -- All 17 Required Daily Report Sections (Structured Bilingual JSONB: { "ta": "...", "en": "..." })
  section_general JSONB NOT NULL,
  section_career JSONB NOT NULL,
  section_business JSONB NOT NULL,
  section_finance JSONB NOT NULL,
  section_family JSONB NOT NULL,
  section_marriage JSONB NOT NULL,
  section_education JSONB NOT NULL,
  section_health JSONB NOT NULL,
  section_fortune JSONB NOT NULL,
  lucky_number TEXT NOT NULL,
  lucky_colour JSONB NOT NULL,
  avoid_number TEXT NOT NULL,
  avoid_colour JSONB NOT NULL,
  daily_remedy JSONB NOT NULL,
  temple_remedy JSONB NOT NULL,
  mantra JSONB NOT NULL,
  favourable_avoidable_times JSONB NOT NULL,

  -- Optional PDF artifact in GCS ephemeral bucket (deleted at 7 days via GCS Lifecycle + Cleanup Job)
  pdf_gcs_bucket TEXT,
  pdf_gcs_object_path TEXT,
  pdf_generated_at TIMESTAMPTZ,

  -- STRICT 7-DAY RETENTION TIMESTAMPS (UTC)
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),

  -- Requirement 3: Strictly 7 days from generation timestamp
  CONSTRAINT chk_pdr_exact_7_day_retention
    CHECK (expires_at = created_at + INTERVAL '7 days'),

  -- Requirement 8: Prevent duplicate reports for the same user & IST report date
  CONSTRAINT uq_pdr_user_report_date
    UNIQUE (user_id, report_date_ist)
);

-- Fast user lookup for today's report and 7-day active history
CREATE INDEX IF NOT EXISTS idx_pdr_user_date_expires
  ON personalized_daily_astrology_reports (user_id, report_date_ist DESC, expires_at);

-- Fast hourly cleanup index for Cloud Run deletion job (WHERE expires_at <= NOW())
CREATE INDEX IF NOT EXISTS idx_pdr_expires_at
  ON personalized_daily_astrology_reports (expires_at ASC);

-- ============================================================================
-- SECTION C: MINIMAL NON-PII OPERATIONAL CLEANUP LOGS (Requirement 10)
-- ============================================================================

-- Stores ONLY aggregate job metrics. NEVER stores user_id, birth details, or report text.
CREATE TABLE IF NOT EXISTS daily_report_retention_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_run_id TEXT NOT NULL UNIQUE,
  trigger_source TEXT NOT NULL DEFAULT 'CLOUD_SCHEDULER'
    CHECK (trigger_source IN ('CLOUD_SCHEDULER', 'MANUAL_ADMIN_OPS')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ,
  deleted_report_count INTEGER NOT NULL DEFAULT 0 CHECK (deleted_report_count >= 0),
  deleted_pdf_count INTEGER NOT NULL DEFAULT 0 CHECK (deleted_pdf_count >= 0),
  batches_executed INTEGER NOT NULL DEFAULT 0 CHECK (batches_executed >= 0),
  duration_ms INTEGER CHECK (duration_ms IS NULL OR duration_ms >= 0),
  status TEXT NOT NULL CHECK (status IN ('RUNNING', 'SUCCESS', 'PARTIAL', 'FAILED')),
  error_code TEXT -- Generic sanitized code only (never stack traces containing user data)
);

CREATE INDEX IF NOT EXISTS idx_retention_logs_started_at
  ON daily_report_retention_logs (started_at DESC);

-- ============================================================================
-- SECTION D: ACTIVE-ONLY VIEW & ROW LEVEL SECURITY (Requirement 9)
-- ============================================================================

-- Security Invoker view guarantees expired reports are never exposed
CREATE OR REPLACE VIEW v_active_personalized_daily_reports
WITH (security_invoker = true) AS
SELECT *
FROM personalized_daily_astrology_reports
WHERE expires_at > NOW();

ALTER TABLE user_natal_horoscopes ENABLE ROW LEVEL SECURITY;
ALTER TABLE personalized_daily_astrology_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_report_retention_logs ENABLE ROW LEVEL SECURITY;

-- Users can read ONLY their own natal baseline
CREATE POLICY natal_owner_read ON user_natal_horoscopes
  FOR SELECT
  USING (user_id::text = current_setting('app.current_user_id', TRUE));

-- Users can read ONLY their own NON-EXPIRED daily reports (hard database-level block on expiry)
CREATE POLICY pdr_owner_active_read ON personalized_daily_astrology_reports
  FOR SELECT
  USING (
    user_id::text = current_setting('app.current_user_id', TRUE)
    AND expires_at > NOW()
  );

-- Dedicated cleanup worker role may DELETE ONLY expired rows (expires_at <= NOW())
CREATE POLICY pdr_cleanup_worker_delete ON personalized_daily_astrology_reports
  FOR DELETE
  USING (
    current_setting('app.service_role', TRUE) = 'report_cleanup_worker'
    AND expires_at <= NOW()
  );

-- Only authorized Admins can inspect non-PII retention cleanup logs
CREATE POLICY retention_logs_admin_read ON daily_report_retention_logs
  FOR SELECT
  USING (current_setting('app.staff_permissions', TRUE) LIKE '%astrology_engine:view%');

-- ============================================================================
-- SECTION E: BATCHED CLEANUP STORED PROCEDURE (Called by Cloud Run Job)
-- ============================================================================

-- Deletes expired reports in bounded batches to prevent long table locks.
-- Returns deleted row count and expired GCS PDF paths for immediate cleanup.
CREATE OR REPLACE FUNCTION cleanup_expired_personalized_daily_reports(
  p_batch_size INTEGER DEFAULT 1000
)
RETURNS TABLE (
  deleted_count INTEGER,
  expired_pdf_paths TEXT[]
)
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_paths TEXT[];
  v_count INTEGER;
BEGIN
  WITH expired_batch AS (
    SELECT ctid, pdf_gcs_object_path
    FROM personalized_daily_astrology_reports
    WHERE expires_at <= NOW()
    ORDER BY expires_at ASC
    LIMIT GREATEST(1, LEAST(p_batch_size, 5000))
    FOR UPDATE SKIP LOCKED
  ),
  deleted AS (
    DELETE FROM personalized_daily_astrology_reports r
    USING expired_batch eb
    WHERE r.ctid = eb.ctid
    RETURNING r.pdf_gcs_object_path
  )
  SELECT
    COUNT(*)::INTEGER,
    COALESCE(ARRAY_AGG(pdf_gcs_object_path) FILTER (WHERE pdf_gcs_object_path IS NOT NULL), ARRAY[]::TEXT[])
  INTO v_count, v_paths
  FROM deleted;

  RETURN QUERY SELECT v_count, v_paths;
END;
$$;

-- ============================================================================
-- SECTION F: GOOGLE CLOUD STORAGE 7-DAY LIFECYCLE POLICY (Reference Config)
-- Apply during Phase 3 provisioning ONLY on bucket `mithra-daily-reports-ephemeral`:
--
-- {
--   "lifecycle": {
--     "rule": [
--       {
--         "action": { "type": "Delete" },
--         "condition": {
--           "age": 7,
--           "matchesPrefix": ["daily-reports/"]
--         }
--       }
--     ]
--   }
-- }
-- ============================================================================
