-- ============================================================================
-- Migration 0001: Vaishyu Tamil Calendar — Enterprise Analytics Schema
-- Target: MySQL 8.0+ / MariaDB 10.6+ (InnoDB, utf8mb4_unicode_ci)
-- Timestamps: Stored strictly in UTC (DATETIME(3)).
-- Reporting Calendar Dates/Hours: Pre-indexed in Asia/Kolkata (IST, UTC+05:30).
-- Privacy: Anonymous IDs only; ZERO personal data or GPS coordinates.
-- ============================================================================

CREATE TABLE IF NOT EXISTS analytics_schema_migrations (
  version VARCHAR(64) NOT NULL PRIMARY KEY,
  applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 1. analytics_visitors
CREATE TABLE IF NOT EXISTS analytics_visitors (
  visitor_id VARCHAR(64) NOT NULL PRIMARY KEY,
  platform ENUM('WEBSITE', 'ANDROID_APP') NOT NULL DEFAULT 'WEBSITE',
  install_id VARCHAR(64) NULL,
  app_version VARCHAR(32) NULL,
  device_category ENUM('MOBILE', 'TABLET', 'DESKTOP') NOT NULL DEFAULT 'MOBILE',
  os_category VARCHAR(48) NOT NULL DEFAULT 'Unknown',
  browser_category VARCHAR(48) NOT NULL DEFAULT 'Unknown',
  first_seen_at DATETIME(3) NOT NULL,
  last_seen_at DATETIME(3) NOT NULL,
  first_seen_date_ist DATE NOT NULL,
  last_seen_date_ist DATE NOT NULL,
  total_sessions INT UNSIGNED NOT NULL DEFAULT 1,
  total_page_views INT UNSIGNED NOT NULL DEFAULT 0,
  total_events INT UNSIGNED NOT NULL DEFAULT 0,
  is_returning TINYINT(1) NOT NULL DEFAULT 0,
  country_code VARCHAR(8) NOT NULL DEFAULT '',
  state_name VARCHAR(80) NOT NULL DEFAULT '',
  city_name VARCHAR(80) NOT NULL DEFAULT '',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX idx_visitors_platform_last (platform, last_seen_date_ist),
  INDEX idx_visitors_install (install_id),
  INDEX idx_visitors_first_date (first_seen_date_ist),
  INDEX idx_visitors_last_seen (last_seen_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. analytics_sessions
CREATE TABLE IF NOT EXISTS analytics_sessions (
  session_id VARCHAR(64) NOT NULL PRIMARY KEY,
  visitor_id VARCHAR(64) NOT NULL,
  platform ENUM('WEBSITE', 'ANDROID_APP') NOT NULL DEFAULT 'WEBSITE',
  install_id VARCHAR(64) NULL,
  app_version VARCHAR(32) NULL,
  landing_path VARCHAR(255) NOT NULL DEFAULT '/',
  landing_page_name VARCHAR(120) NOT NULL DEFAULT 'Home',
  current_path VARCHAR(255) NOT NULL DEFAULT '/',
  current_page_name VARCHAR(120) NOT NULL DEFAULT 'Home',
  referrer_domain VARCHAR(160) NOT NULL DEFAULT '',
  traffic_source VARCHAR(48) NOT NULL DEFAULT 'DIRECT',
  utm_source VARCHAR(80) NOT NULL DEFAULT '',
  utm_medium VARCHAR(80) NOT NULL DEFAULT '',
  utm_campaign VARCHAR(120) NOT NULL DEFAULT '',
  device_category ENUM('MOBILE', 'TABLET', 'DESKTOP') NOT NULL DEFAULT 'MOBILE',
  os_category VARCHAR(48) NOT NULL DEFAULT 'Unknown',
  browser_category VARCHAR(48) NOT NULL DEFAULT 'Unknown',
  country_code VARCHAR(8) NOT NULL DEFAULT '',
  state_name VARCHAR(80) NOT NULL DEFAULT '',
  city_name VARCHAR(80) NOT NULL DEFAULT '',
  is_returning TINYINT(1) NOT NULL DEFAULT 0,
  is_online TINYINT(1) NOT NULL DEFAULT 1,
  page_views_count INT UNSIGNED NOT NULL DEFAULT 0,
  events_count INT UNSIGNED NOT NULL DEFAULT 0,
  duration_seconds INT UNSIGNED NOT NULL DEFAULT 0,
  started_at DATETIME(3) NOT NULL,
  last_heartbeat_at DATETIME(3) NOT NULL,
  ended_at DATETIME(3) NULL,
  started_date_ist DATE NOT NULL,
  started_hour_ist TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_sessions_visitor FOREIGN KEY (visitor_id) REFERENCES analytics_visitors(visitor_id) ON DELETE CASCADE,
  INDEX idx_sessions_live (is_online, last_heartbeat_at),
  INDEX idx_sessions_platform_live (platform, is_online, last_heartbeat_at),
  INDEX idx_sessions_date_platform (started_date_ist, platform),
  INDEX idx_sessions_visitor (visitor_id, started_at),
  INDEX idx_sessions_source (traffic_source, started_date_ist)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. analytics_page_views
CREATE TABLE IF NOT EXISTS analytics_page_views (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  dedup_key VARCHAR(96) NOT NULL,
  session_id VARCHAR(64) NOT NULL,
  visitor_id VARCHAR(64) NOT NULL,
  platform ENUM('WEBSITE', 'ANDROID_APP') NOT NULL DEFAULT 'WEBSITE',
  route_path VARCHAR(255) NOT NULL DEFAULT '/',
  page_name VARCHAR(120) NOT NULL DEFAULT 'Home',
  referrer_domain VARCHAR(160) NOT NULL DEFAULT '',
  traffic_source VARCHAR(48) NOT NULL DEFAULT 'DIRECT',
  device_category ENUM('MOBILE', 'TABLET', 'DESKTOP') NOT NULL DEFAULT 'MOBILE',
  os_category VARCHAR(48) NOT NULL DEFAULT 'Unknown',
  browser_category VARCHAR(48) NOT NULL DEFAULT 'Unknown',
  country_code VARCHAR(8) NOT NULL DEFAULT '',
  state_name VARCHAR(80) NOT NULL DEFAULT '',
  city_name VARCHAR(80) NOT NULL DEFAULT '',
  is_landing TINYINT(1) NOT NULL DEFAULT 0,
  is_returning TINYINT(1) NOT NULL DEFAULT 0,
  viewed_at DATETIME(3) NOT NULL,
  viewed_date_ist DATE NOT NULL,
  viewed_hour_ist TINYINT UNSIGNED NOT NULL DEFAULT 0,
  UNIQUE KEY uq_page_views_dedup (dedup_key),
  CONSTRAINT fk_pv_session FOREIGN KEY (session_id) REFERENCES analytics_sessions(session_id) ON DELETE CASCADE,
  INDEX idx_pv_date_platform (viewed_date_ist, platform),
  INDEX idx_pv_date_hour (viewed_date_ist, viewed_hour_ist),
  INDEX idx_pv_route_date (route_path(120), viewed_date_ist),
  INDEX idx_pv_session (session_id, viewed_at),
  INDEX idx_pv_viewed_at (viewed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. analytics_events
CREATE TABLE IF NOT EXISTS analytics_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  dedup_key VARCHAR(96) NOT NULL,
  session_id VARCHAR(64) NOT NULL,
  visitor_id VARCHAR(64) NOT NULL,
  platform ENUM('WEBSITE', 'ANDROID_APP') NOT NULL DEFAULT 'WEBSITE',
  event_name VARCHAR(64) NOT NULL,
  event_category VARCHAR(48) NOT NULL DEFAULT 'general',
  route_path VARCHAR(255) NOT NULL DEFAULT '/',
  page_name VARCHAR(120) NOT NULL DEFAULT 'Home',
  app_version VARCHAR(32) NULL,
  metadata_json JSON NULL,
  occurred_at DATETIME(3) NOT NULL,
  occurred_date_ist DATE NOT NULL,
  occurred_hour_ist TINYINT UNSIGNED NOT NULL DEFAULT 0,
  UNIQUE KEY uq_events_dedup (dedup_key),
  CONSTRAINT fk_events_session FOREIGN KEY (session_id) REFERENCES analytics_sessions(session_id) ON DELETE CASCADE,
  INDEX idx_events_date_platform (occurred_date_ist, platform),
  INDEX idx_events_name_date (event_name, occurred_date_ist),
  INDEX idx_events_occurred_at (occurred_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. analytics_daily_summary
CREATE TABLE IF NOT EXISTS analytics_daily_summary (
  summary_date_ist DATE NOT NULL,
  platform ENUM('WEBSITE', 'ANDROID_APP') NOT NULL,
  unique_visitors INT UNSIGNED NOT NULL DEFAULT 0,
  new_visitors INT UNSIGNED NOT NULL DEFAULT 0,
  returning_visitors INT UNSIGNED NOT NULL DEFAULT 0,
  total_sessions INT UNSIGNED NOT NULL DEFAULT 0,
  total_page_views INT UNSIGNED NOT NULL DEFAULT 0,
  total_events INT UNSIGNED NOT NULL DEFAULT 0,
  total_duration_seconds BIGINT UNSIGNED NOT NULL DEFAULT 0,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (summary_date_ist, platform),
  INDEX idx_daily_platform_date (platform, summary_date_ist)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. analytics_hourly_summary
CREATE TABLE IF NOT EXISTS analytics_hourly_summary (
  summary_date_ist DATE NOT NULL,
  hour_ist TINYINT UNSIGNED NOT NULL,
  platform ENUM('WEBSITE', 'ANDROID_APP') NOT NULL,
  unique_visitors INT UNSIGNED NOT NULL DEFAULT 0,
  total_sessions INT UNSIGNED NOT NULL DEFAULT 0,
  total_page_views INT UNSIGNED NOT NULL DEFAULT 0,
  total_events INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (summary_date_ist, hour_ist, platform),
  INDEX idx_hourly_date_platform (summary_date_ist, platform)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. analytics_devices
CREATE TABLE IF NOT EXISTS analytics_devices (
  summary_date_ist DATE NOT NULL,
  platform ENUM('WEBSITE', 'ANDROID_APP') NOT NULL,
  device_category ENUM('MOBILE', 'TABLET', 'DESKTOP') NOT NULL,
  os_category VARCHAR(48) NOT NULL,
  browser_category VARCHAR(48) NOT NULL,
  sessions_count INT UNSIGNED NOT NULL DEFAULT 0,
  page_views_count INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (summary_date_ist, platform, device_category, os_category, browser_category),
  INDEX idx_devices_date_platform (summary_date_ist, platform)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. analytics_geo_summary
CREATE TABLE IF NOT EXISTS analytics_geo_summary (
  summary_date_ist DATE NOT NULL,
  platform ENUM('WEBSITE', 'ANDROID_APP') NOT NULL,
  country_code VARCHAR(8) NOT NULL,
  state_name VARCHAR(80) NOT NULL,
  city_name VARCHAR(80) NOT NULL,
  sessions_count INT UNSIGNED NOT NULL DEFAULT 0,
  page_views_count INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (summary_date_ist, platform, country_code, state_name, city_name),
  INDEX idx_geo_date_platform (summary_date_ist, platform)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. analytics_settings (Singleton configuration + optional future GA4)
CREATE TABLE IF NOT EXISTS analytics_settings (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  website_tracking_enabled TINYINT(1) NOT NULL DEFAULT 1,
  android_tracking_enabled TINYINT(1) NOT NULL DEFAULT 1,
  heartbeat_interval_seconds SMALLINT UNSIGNED NOT NULL DEFAULT 30,
  online_threshold_seconds SMALLINT UNSIGNED NOT NULL DEFAULT 90,
  admin_refresh_seconds SMALLINT UNSIGNED NOT NULL DEFAULT 10,
  session_timeout_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 30,
  data_retention_days SMALLINT UNSIGNED NOT NULL DEFAULT 180,
  exclude_admin_traffic TINYINT(1) NOT NULL DEFAULT 1,
  exclude_staff_traffic TINYINT(1) NOT NULL DEFAULT 1,
  bot_filtering_enabled TINYINT(1) NOT NULL DEFAULT 1,
  location_tracking_enabled TINYINT(1) NOT NULL DEFAULT 1,
  respect_consent_mode TINYINT(1) NOT NULL DEFAULT 1,
  anonymize_ip_enabled TINYINT(1) NOT NULL DEFAULT 1,
  ga4_optional_enabled TINYINT(1) NOT NULL DEFAULT 0,
  ga4_measurement_id VARCHAR(32) NOT NULL DEFAULT '',
  updated_by_staff_id VARCHAR(64) NULL,
  updated_by_staff_name VARCHAR(120) NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO analytics_settings (id) VALUES (1);

-- 10. analytics_excluded_ips
CREATE TABLE IF NOT EXISTS analytics_excluded_ips (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  ip_or_cidr VARCHAR(64) NOT NULL,
  label VARCHAR(120) NOT NULL DEFAULT '',
  exclusion_type ENUM('ADMIN', 'STAFF', 'OFFICE', 'BOT', 'CUSTOM') NOT NULL DEFAULT 'ADMIN',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_by_staff_id VARCHAR(64) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_excluded_ip (ip_or_cidr),
  INDEX idx_excluded_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Internal Audit Log for Analytics Configuration & Export Governance
CREATE TABLE IF NOT EXISTS analytics_config_audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  actor_staff_id VARCHAR(64) NULL,
  actor_name VARCHAR(120) NOT NULL DEFAULT 'System',
  actor_role VARCHAR(64) NOT NULL DEFAULT 'Unknown',
  action VARCHAR(64) NOT NULL,
  summary VARCHAR(300) NOT NULL,
  metadata_json JSON NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_cfg_audit_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
