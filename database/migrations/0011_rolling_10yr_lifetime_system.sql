-- ============================================================================
-- Migration 0011: Rolling 10-Year Lifetime Calendar & Astrology System
-- Target: Google Cloud SQL PostgreSQL 16 (Applied Locally First)
--
-- Extends `system_settings` with configurable rolling window & lifetime
-- on-demand settings, adds `rolling_maintenance_runs` &
-- `rolling_validation_audits` for the 6-job scheduler & Admin monitoring,
-- and adds covering indexes for fast 10-year coverage queries.
--
-- STRICT SAFETY: Zero deletion or mutation of any existing calendar,
-- Panchangam, Gochara, or prediction rows.
-- ============================================================================

-- 1. CONFIGURABLE ROLLING 10-YEAR WINDOW SETTINGS ON `system_settings`
ALTER TABLE system_settings
  ADD COLUMN IF NOT EXISTS rolling_window_years SMALLINT NOT NULL DEFAULT 10
    CHECK (rolling_window_years BETWEEN 1 AND 30),
  ADD COLUMN IF NOT EXISTS allow_lifetime_on_demand_calendar BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS rolling_scheduler_config JSONB NOT NULL DEFAULT '{
    "enabled": true,
    "timezone": "Asia/Kolkata",
    "dailySchedule": "00:15 IST (Current Mon-Sun week only)",
    "weeklySchedule": "Sunday 01:00 IST (10-year rolling window)",
    "monthlySchedule": "1st of month 01:30 IST (10-year rolling window)",
    "yearlySchedule": "Jan 1 02:00 IST (10-year rolling window)",
    "calendarMaintenanceSchedule": "Jan 1 00:30 IST (10-year rolling window)",
    "healthAuditSchedule": "Daily 03:00 IST"
  }'::jsonb;

-- 2. ROLLING MAINTENANCE JOB EXECUTION LOG & RETRY TRACKING
CREATE TABLE IF NOT EXISTS rolling_maintenance_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type TEXT NOT NULL CHECK (
    job_type IN (
      'DAILY_PREDICTION',
      'WEEKLY_PREDICTION',
      'MONTHLY_PREDICTION',
      'YEARLY_PREDICTION',
      'CALENDAR_MAINTENANCE',
      'VALIDATION_AUDIT'
    )
  ),
  trigger_source TEXT NOT NULL DEFAULT 'SCHEDULER'
    CHECK (trigger_source IN ('SCHEDULER', 'ADMIN_MANUAL', 'CLI_SEED', 'RETRY')),
  reference_date_ist DATE NOT NULL,
  window_start_year SMALLINT NOT NULL,
  window_end_year SMALLINT NOT NULL,
  status TEXT NOT NULL DEFAULT 'RUNNING'
    CHECK (status IN ('RUNNING', 'COMPLETED', 'FAILED', 'SKIPPED_LOCKED')),
  items_checked INTEGER NOT NULL DEFAULT 0,
  items_generated INTEGER NOT NULL DEFAULT 0,
  items_skipped INTEGER NOT NULL DEFAULT 0,
  items_failed INTEGER NOT NULL DEFAULT 0,
  attempt_count INTEGER NOT NULL DEFAULT 1,
  engine_version TEXT,
  rules_version TEXT,
  summary_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_message TEXT,
  triggered_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rolling_runs_type_created
  ON rolling_maintenance_runs (job_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_rolling_runs_status_created
  ON rolling_maintenance_runs (status, created_at DESC);

-- 3. AUTOMATED HEALTH & VALIDATION AUDIT SNAPSHOTS
CREATE TABLE IF NOT EXISTS rolling_validation_audits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID REFERENCES rolling_maintenance_runs(id) ON DELETE SET NULL,
  reference_date_ist DATE NOT NULL,
  window_start_year SMALLINT NOT NULL,
  window_end_year SMALLINT NOT NULL,
  overall_status TEXT NOT NULL CHECK (overall_status IN ('HEALTHY', 'DEGRADED', 'ATTENTION_REQUIRED')),
  calendar_years_ready SMALLINT NOT NULL DEFAULT 0,
  calendar_years_expected SMALLINT NOT NULL DEFAULT 10,
  rasi_coverage_ok BOOLEAN NOT NULL DEFAULT FALSE,
  nakshatra_coverage_ok BOOLEAN NOT NULL DEFAULT FALSE,
  engine_version TEXT,
  rules_version TEXT,
  details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rolling_audits_created
  ON rolling_validation_audits (created_at DESC);

-- 4. COVERING INDEXES FOR FAST ROLLING 10-YEAR COVERAGE QUERIES
CREATE INDEX IF NOT EXISTS idx_horoscope_rolling_coverage
  ON horoscope_entries (period, calendar_system, status, period_start_date);

CREATE INDEX IF NOT EXISTS idx_nakshatra_rolling_coverage
  ON nakshatra_palan_entries (period, calendar_system, status, period_start_date);
