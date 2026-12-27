-- ============================================================================
-- Migration 0001: Staff RBAC, Audit Logs, Locations & System Settings
-- Target: Google Cloud SQL PostgreSQL 16
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1. STAFF ROLES & GRANULAR MODULE PERMISSIONS
CREATE TABLE IF NOT EXISTS staff_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  permissions JSONB NOT NULL DEFAULT '{}'::JSONB,
  mithra_ads_permissions TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. STAFF USERS (Firebase Auth Email/Password + MFA Identity Bridge)
CREATE TABLE IF NOT EXISTS staff_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firebase_uid TEXT UNIQUE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  email TEXT NOT NULL UNIQUE,
  role_id UUID NOT NULL REFERENCES staff_roles(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED')),
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_staff_users_role_status
  ON staff_users (role_id, status);

-- 3. IMMUTABLE ADMIN AUDIT LOGS
CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  module TEXT NOT NULL,
  action TEXT NOT NULL,
  summary TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'SUCCESS' CHECK (status IN ('SUCCESS', 'DENIED')),
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_module
  ON admin_audit_logs (created_at DESC, module);

-- 4. PANCHANGAM LOCATIONS
CREATE TABLE IF NOT EXISTS locations (
  id TEXT PRIMARY KEY,
  name_ta TEXT NOT NULL,
  name_en TEXT NOT NULL,
  district_ta TEXT NOT NULL,
  district_en TEXT NOT NULL,
  state_ta TEXT NOT NULL DEFAULT 'தமிழ்நாடு',
  state_en TEXT NOT NULL DEFAULT 'Tamil Nadu',
  latitude NUMERIC(9, 6) NOT NULL,
  longitude NUMERIC(9, 6) NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  sunrise_offset_minutes SMALLINT NOT NULL DEFAULT 0,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. GLOBAL SYSTEM SETTINGS & CONTENT VERSION (Cache Invalidation Counter)
CREATE TABLE IF NOT EXISTS system_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  app_name JSONB NOT NULL,
  default_location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  currency TEXT NOT NULL DEFAULT 'INR',
  support_email TEXT NOT NULL,
  support_phone TEXT NOT NULL,
  maintenance_mode BOOLEAN NOT NULL DEFAULT FALSE,
  feature_toggles JSONB NOT NULL DEFAULT '{}'::JSONB,
  terms_summary JSONB NOT NULL DEFAULT '{}'::JSONB,
  privacy_summary JSONB NOT NULL DEFAULT '{}'::JSONB,
  refund_summary JSONB NOT NULL DEFAULT '{}'::JSONB,
  ecosystem_shortcuts JSONB NOT NULL DEFAULT '[]'::JSONB,
  content_version BIGINT NOT NULL DEFAULT 1,
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
