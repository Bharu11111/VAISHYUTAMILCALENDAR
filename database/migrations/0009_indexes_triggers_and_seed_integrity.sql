-- ============================================================================
-- Migration 0009: Missing Foreign-Key Indexes & Uniform updated_at Triggers
-- Target: Google Cloud SQL PostgreSQL 16 (Vaishyu Tamil Calendar)
-- ============================================================================

-- 1. INDEX EVERY FOREIGN KEY USED IN JOINS, FILTERS & ON DELETE CASCADES
CREATE INDEX IF NOT EXISTS idx_mobile_change_user_status
  ON user_mobile_change_requests (user_id, status);

CREATE INDEX IF NOT EXISTS idx_feedback_tickets_user_status
  ON user_feedback_tickets (user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_favorites_user_kind
  ON user_favorites (user_id, kind);

CREATE INDEX IF NOT EXISTS idx_panchangam_daily_location_date
  ON panchangam_daily (location_id, date_ist DESC);

CREATE INDEX IF NOT EXISTS idx_panchangam_overrides_location_date
  ON panchangam_admin_overrides (location_id, date_ist DESC);

CREATE INDEX IF NOT EXISTS idx_daily_gochara_rasi_date
  ON daily_gochara_positions (rasi_code, date_ist DESC);

CREATE INDEX IF NOT EXISTS idx_gochara_transits_dates
  ON gochara_transits (start_date_ist, end_date_ist)
  WHERE published = TRUE;

CREATE INDEX IF NOT EXISTS idx_astrologer_certificates_astrologer
  ON astrologer_certificates (astrologer_id);

CREATE INDEX IF NOT EXISTS idx_astrologers_status_created
  ON astrologers (verification_status, ad_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_entitlements_payment_archive
  ON user_entitlements (payment_archive_id);

CREATE INDEX IF NOT EXISTS idx_biodata_orders_user_created
  ON biodata_orders (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notification_campaigns_status_sched
  ON notification_campaigns (status, scheduled_for DESC);

CREATE INDEX IF NOT EXISTS idx_mithra_campaigns_advertiser_status
  ON mithra_ad_campaigns (advertiser_id, status);

CREATE INDEX IF NOT EXISTS idx_mithra_confirmed_leads_campaign_date
  ON mithra_ad_confirmed_leads (campaign_id, confirmed_date_ist DESC);

CREATE INDEX IF NOT EXISTS idx_mithra_confirmed_leads_advertiser
  ON mithra_ad_confirmed_leads (advertiser_id, confirmed_date_ist DESC);

CREATE INDEX IF NOT EXISTS idx_user_notifications_campaign
  ON user_notifications (campaign_id)
  WHERE campaign_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_english_tamil_year_status
  ON english_tamil_date_map (calendar_year, validation_status);

-- 2. UNIFORM AUTOMATIC updated_at TRIGGER FUNCTION
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  tbl TEXT;
  mutable_tables TEXT[] := ARRAY[
    'staff_roles',
    'staff_users',
    'system_settings',
    'users',
    'user_profiles',
    'user_birth_details',
    'user_notification_preferences',
    'user_saved_records',
    'user_feedback_tickets',
    'calendar_years',
    'calendar_days',
    'panchangam_admin_overrides',
    'daily_gochara_positions',
    'holidays',
    'horoscope_entries',
    'nakshatra_palan_entries',
    'muhurthams',
    'vrathams',
    'festivals',
    'gochara_transits',
    'temples',
    'astrologer_ad_plans',
    'astrologers',
    'subscription_plans',
    'payment_records_legal_archive',
    'user_entitlements',
    'user_natal_horoscopes',
    'astrology_interpretation_rules',
    'biodata_template_config',
    'biodata_orders',
    'ad_website_adsense_config',
    'ad_android_admob_config',
    'ad_placements',
    'ad_privacy_and_sellers_config',
    'mithra_advertisers',
    'mithra_ad_placements',
    'mithra_ad_campaigns',
    'english_tamil_date_map',
    'chandrashtamam_daily',
    'astrology_engine_config'
  ];
BEGIN
  FOREACH tbl IN ARRAY mutable_tables LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON %I', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at()',
      tbl, tbl
    );
  END LOOP;
END;
$$;
