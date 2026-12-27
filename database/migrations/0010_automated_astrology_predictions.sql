-- ============================================================================
-- Migration 0010: Automated Vedic Astrology Prediction System (Rasi & Nakshatra)
-- Target: Google Cloud SQL PostgreSQL 16 (Applied Locally First)
--
-- Extends existing `horoscope_entries` & `nakshatra_palan_entries` cleanly
-- (zero duplicate tables, zero deletion/overwrite of existing calendar data)
-- and adds 4 operational/audit tables:
--   1. astrology_rules_versions
--   2. planetary_calculation_snapshots
--   3. prediction_generation_jobs
--   4. prediction_revision_history
-- ============================================================================

-- 1. ASTROLOGY RULES VERSION REGISTRY (Reproducible, Auditable Rule History)
CREATE TABLE IF NOT EXISTS astrology_rules_versions (
  version TEXT PRIMARY KEY,
  ayanamsa_default TEXT NOT NULL DEFAULT 'LAHIRI_CHITRAPAKSHA',
  methodology TEXT NOT NULL,
  rule_config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  changelog TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. IMMUTABLE PLANETARY CALCULATION SNAPSHOTS (DE440s Source-of-Truth Trace)
CREATE TABLE IF NOT EXISTS planetary_calculation_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  period TEXT NOT NULL CHECK (period IN ('daily', 'weekly', 'monthly', 'yearly')),
  period_key TEXT NOT NULL,
  calendar_system TEXT NOT NULL DEFAULT 'ENGLISH' CHECK (calendar_system IN ('ENGLISH', 'TAMIL')),
  period_start_date DATE NOT NULL,
  period_end_date DATE NOT NULL,
  reference_date_ist DATE NOT NULL,
  reference_time_ist TIMESTAMPTZ,
  engine_version TEXT NOT NULL,
  rules_version TEXT NOT NULL REFERENCES astrology_rules_versions(version) ON UPDATE CASCADE,
  ayanamsa_type TEXT NOT NULL DEFAULT 'LAHIRI_CHITRAPAKSHA',
  ayanamsa_deg NUMERIC(8,5),
  lunar_node_mode TEXT NOT NULL DEFAULT 'TRUE_NODE',
  tamil_solar_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  positions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  conjunctions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  yogas_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  moon_movement_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  period_transits_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (period, period_key, calendar_system, rules_version, ayanamsa_type)
);

CREATE INDEX IF NOT EXISTS idx_calc_snapshots_period_lookup
  ON planetary_calculation_snapshots (period, period_key, calendar_system, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_calc_snapshots_rules_version
  ON planetary_calculation_snapshots (rules_version);

-- 3. IDEMPOTENT PREDICTION GENERATION JOB HISTORY & RETRY TRACKING
CREATE TABLE IF NOT EXISTS prediction_generation_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_key TEXT NOT NULL UNIQUE, -- Deterministic key: e.g. 'daily:2026-12-25:ENGLISH:2.0.0-parashari-gochara'
  trigger_source TEXT NOT NULL DEFAULT 'SCHEDULER' CHECK (trigger_source IN ('SCHEDULER', 'ADMIN_MANUAL', 'CLI_SEED', 'RETRY')),
  period TEXT NOT NULL CHECK (period IN ('daily', 'weekly', 'monthly', 'yearly')),
  period_key TEXT NOT NULL,
  calendar_system TEXT NOT NULL DEFAULT 'ENGLISH' CHECK (calendar_system IN ('ENGLISH', 'TAMIL')),
  target_date_ist DATE,
  rules_version TEXT NOT NULL,
  ayanamsa_type TEXT NOT NULL DEFAULT 'LAHIRI_CHITRAPAKSHA',
  status TEXT NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'PARTIAL')),
  attempt_count INTEGER NOT NULL DEFAULT 0,
  rasi_generated_count SMALLINT NOT NULL DEFAULT 0,
  nakshatra_generated_count SMALLINT NOT NULL DEFAULT 0,
  items_skipped_override SMALLINT NOT NULL DEFAULT 0,
  calculation_snapshot_id UUID REFERENCES planetary_calculation_snapshots(id) ON DELETE SET NULL,
  triggered_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  error_message TEXT,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pred_jobs_status_created
  ON prediction_generation_jobs (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_pred_jobs_period_key
  ON prediction_generation_jobs (period, period_key, calendar_system);

CREATE INDEX IF NOT EXISTS idx_pred_jobs_snapshot
  ON prediction_generation_jobs (calculation_snapshot_id)
  WHERE calculation_snapshot_id IS NOT NULL;

-- 4. EXTEND EXISTING `horoscope_entries` (12 Rasi Palan — Daily/Weekly/Monthly/Yearly)
ALTER TABLE horoscope_entries
  ADD COLUMN IF NOT EXISTS calendar_system TEXT NOT NULL DEFAULT 'ENGLISH'
    CHECK (calendar_system IN ('ENGLISH', 'TAMIL')),
  ADD COLUMN IF NOT EXISTS period_start_date DATE,
  ADD COLUMN IF NOT EXISTS period_end_date DATE,
  ADD COLUMN IF NOT EXISTS one_line_summary JSONB NOT NULL DEFAULT '{"ta":"","en":""}'::jsonb,
  ADD COLUMN IF NOT EXISTS career JSONB NOT NULL DEFAULT '{"ta":"","en":""}'::jsonb,
  ADD COLUMN IF NOT EXISTS business JSONB NOT NULL DEFAULT '{"ta":"","en":""}'::jsonb,
  ADD COLUMN IF NOT EXISTS relationships JSONB NOT NULL DEFAULT '{"ta":"","en":""}'::jsonb,
  ADD COLUMN IF NOT EXISTS travel JSONB NOT NULL DEFAULT '{"ta":"","en":""}'::jsonb,
  ADD COLUMN IF NOT EXISTS favorable_factors JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS attention_points JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS favorable_days_or_periods JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS attention_days_or_periods JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS important_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS major_transits JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS yearly_phases JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS lucky_rule_attribution JSONB NOT NULL DEFAULT '{"ta":"","en":""}'::jsonb,
  ADD COLUMN IF NOT EXISTS disclaimer JSONB NOT NULL DEFAULT '{"ta":"","en":""}'::jsonb,
  ADD COLUMN IF NOT EXISTS structured_factors JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS calculation_snapshot_id UUID REFERENCES planetary_calculation_snapshots(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS rules_version TEXT NOT NULL DEFAULT '2.0.0-parashari-gochara',
  ADD COLUMN IF NOT EXISTS generation_source TEXT NOT NULL DEFAULT 'AUTO_RULES'
    CHECK (generation_source IN ('AUTO_RULES', 'AUTO_AI', 'MANUAL_ADMIN')),
  ADD COLUMN IF NOT EXISTS is_manual_override BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS content_version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;

-- Replace old 4-column unique constraint with 5-column unique constraint including `calendar_system`
ALTER TABLE horoscope_entries
  DROP CONSTRAINT IF EXISTS horoscope_entries_rasi_code_period_period_key_scope_key;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'horoscope_entries_rasi_period_key_cal_scope_uniq'
  ) THEN
    ALTER TABLE horoscope_entries
      ADD CONSTRAINT horoscope_entries_rasi_period_key_cal_scope_uniq
      UNIQUE (rasi_code, period, period_key, calendar_system, scope);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_horoscope_published_cal_lookup
  ON horoscope_entries (period, period_key, calendar_system, rasi_code)
  WHERE status = 'PUBLISHED';

CREATE INDEX IF NOT EXISTS idx_horoscope_snapshot
  ON horoscope_entries (calculation_snapshot_id)
  WHERE calculation_snapshot_id IS NOT NULL;

-- 5. EXTEND EXISTING `nakshatra_palan_entries` (27 Birth Nakshatras — Daily/Weekly/Monthly/Yearly)
ALTER TABLE nakshatra_palan_entries
  ADD COLUMN IF NOT EXISTS calendar_system TEXT NOT NULL DEFAULT 'ENGLISH'
    CHECK (calendar_system IN ('ENGLISH', 'TAMIL')),
  ADD COLUMN IF NOT EXISTS period_start_date DATE,
  ADD COLUMN IF NOT EXISTS period_end_date DATE,
  ADD COLUMN IF NOT EXISTS period_label JSONB NOT NULL DEFAULT '{"ta":"","en":""}'::jsonb,
  ADD COLUMN IF NOT EXISTS business JSONB NOT NULL DEFAULT '{"ta":"","en":""}'::jsonb,
  ADD COLUMN IF NOT EXISTS finance JSONB NOT NULL DEFAULT '{"ta":"","en":""}'::jsonb,
  ADD COLUMN IF NOT EXISTS marriage JSONB NOT NULL DEFAULT '{"ta":"","en":""}'::jsonb,
  ADD COLUMN IF NOT EXISTS relationships JSONB NOT NULL DEFAULT '{"ta":"","en":""}'::jsonb,
  ADD COLUMN IF NOT EXISTS education JSONB NOT NULL DEFAULT '{"ta":"","en":""}'::jsonb,
  ADD COLUMN IF NOT EXISTS health JSONB NOT NULL DEFAULT '{"ta":"","en":""}'::jsonb,
  ADD COLUMN IF NOT EXISTS travel JSONB NOT NULL DEFAULT '{"ta":"","en":""}'::jsonb,
  ADD COLUMN IF NOT EXISTS favorable_factors JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS attention_points JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS favorable_days_or_periods JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS attention_days_or_periods JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS lucky_number TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS lucky_rule_attribution JSONB NOT NULL DEFAULT '{"ta":"","en":""}'::jsonb,
  ADD COLUMN IF NOT EXISTS birth_vs_transit JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS disclaimer JSONB NOT NULL DEFAULT '{"ta":"","en":""}'::jsonb,
  ADD COLUMN IF NOT EXISTS structured_factors JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS calculation_snapshot_id UUID REFERENCES planetary_calculation_snapshots(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS rules_version TEXT NOT NULL DEFAULT '2.0.0-parashari-gochara',
  ADD COLUMN IF NOT EXISTS generation_source TEXT NOT NULL DEFAULT 'AUTO_RULES'
    CHECK (generation_source IN ('AUTO_RULES', 'AUTO_AI', 'MANUAL_ADMIN')),
  ADD COLUMN IF NOT EXISTS is_manual_override BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS content_version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;

ALTER TABLE nakshatra_palan_entries
  DROP CONSTRAINT IF EXISTS nakshatra_palan_entries_nakshatra_code_period_period_key_key;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'nakshatra_palan_code_period_key_cal_uniq'
  ) THEN
    ALTER TABLE nakshatra_palan_entries
      ADD CONSTRAINT nakshatra_palan_code_period_key_cal_uniq
      UNIQUE (nakshatra_code, period, period_key, calendar_system);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_nakshatra_published_cal_lookup
  ON nakshatra_palan_entries (period, period_key, calendar_system, nakshatra_code)
  WHERE status = 'PUBLISHED';

CREATE INDEX IF NOT EXISTS idx_nakshatra_snapshot
  ON nakshatra_palan_entries (calculation_snapshot_id)
  WHERE calculation_snapshot_id IS NOT NULL;

-- 6. PREDICTION REVISION HISTORY (Supports Audit Trail & One-Click Version Rollback)
CREATE TABLE IF NOT EXISTS prediction_revision_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('RASI', 'NAKSHATRA')),
  entity_id UUID NOT NULL,
  content_version INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('DRAFT', 'PUBLISHED')),
  generation_source TEXT NOT NULL CHECK (generation_source IN ('AUTO_RULES', 'AUTO_AI', 'MANUAL_ADMIN')),
  is_manual_override BOOLEAN NOT NULL DEFAULT FALSE,
  rules_version TEXT NOT NULL,
  calculation_snapshot_id UUID REFERENCES planetary_calculation_snapshots(id) ON DELETE SET NULL,
  payload_snapshot JSONB NOT NULL,
  edited_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  change_reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (entity_type, entity_id, content_version)
);

CREATE INDEX IF NOT EXISTS idx_pred_revisions_entity_version
  ON prediction_revision_history (entity_type, entity_id, content_version DESC);

CREATE INDEX IF NOT EXISTS idx_pred_revisions_staff
  ON prediction_revision_history (edited_by_staff_id)
  WHERE edited_by_staff_id IS NOT NULL;

-- 7. ATTACH EXISTING updated_at TRIGGER TO NEW MUTABLE TABLES
DROP TRIGGER IF EXISTS trg_astrology_rules_versions_updated_at ON astrology_rules_versions;
CREATE TRIGGER trg_astrology_rules_versions_updated_at
  BEFORE UPDATE ON astrology_rules_versions
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_prediction_generation_jobs_updated_at ON prediction_generation_jobs;
CREATE TRIGGER trg_prediction_generation_jobs_updated_at
  BEFORE UPDATE ON prediction_generation_jobs
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
