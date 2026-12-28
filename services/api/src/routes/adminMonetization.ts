import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DatabaseClient } from '../db/pool.js';
import { bumpContentVersion, createAuthGuards, writeAdminAuditLog } from '../middleware/auth.js';
import type { FirebaseService } from '../services/firebase.js';
import {
  AppError,
  isoDateSchema,
  ok,
  paginationSchema,
  parseOrThrow,
  resolveIstDateRange,
  todayIstDate,
  toPaginationMeta,
} from '../utils/http.js';

const rangeQuerySchema = z.object({
  range: z
    .enum(['today', 'yesterday', 'last_7_days', 'this_month', 'last_month', 'this_year', 'custom'])
    .default('this_month'),
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
});

export function registerAdminMonetizationRoutes(
  app: FastifyInstance,
  db: DatabaseClient,
  guards: ReturnType<typeof createAuthGuards>,
  firebase: FirebaseService
) {
  // 1. Live Analytics & All 7 Visitor Report Endpoints (Zero-PII + IST Ranges)
  app.get('/api/v1/admin/analytics/live-overview', { preHandler: guards.requireStaffPermission('analytics_reports', 'view') }, async () => {
    const today = todayIstDate();
    const [liveRes, todayViewsRes, topPagesRes] = await Promise.all([
      db.query(
        `SELECT
           COUNT(*)::int AS currently_online,
           COUNT(*) FILTER (WHERE platform = 'WEBSITE')::int AS website_live,
           COUNT(*) FILTER (WHERE platform = 'ANDROID_APP')::int AS android_live
         FROM analytics_active_sessions
         WHERE is_online = TRUE AND last_heartbeat_at >= NOW() - INTERVAL '90 seconds'`
      ),
      db.query(
        `SELECT
           COUNT(*)::int AS today_page_views,
           COUNT(DISTINCT session_id)::int AS today_unique_visitors,
           COUNT(*) FILTER (WHERE platform = 'WEBSITE')::int AS website_views,
           COUNT(*) FILTER (WHERE platform = 'ANDROID_APP')::int AS android_views
         FROM analytics_page_views
         WHERE created_date_ist = $1::date`,
        [today]
      ),
      db.query(
        `SELECT page_name, route_path, COUNT(*)::int AS views, COUNT(DISTINCT session_id)::int AS unique_visitors
         FROM analytics_page_views
         WHERE created_date_ist = $1::date
         GROUP BY page_name, route_path
         ORDER BY views DESC LIMIT 15`,
        [today]
      ),
    ]);
    return ok({ dateIst: today, live: liveRes.rows[0], today: todayViewsRes.rows[0], topPages: topPagesRes.rows });
  });

  app.get('/api/v1/admin/analytics/live-visitors', { preHandler: guards.requireStaffPermission('analytics_reports', 'view') }, async () => {
    const res = await db.query(
      `SELECT session_id, platform, current_route, current_page_name, device_category,
              traffic_source, region_name, city_name, session_started_at, last_heartbeat_at
       FROM analytics_active_sessions
       WHERE is_online = TRUE AND last_heartbeat_at >= NOW() - INTERVAL '90 seconds'
       ORDER BY last_heartbeat_at DESC LIMIT 200`
    );
    return ok(res.rows);
  });

  app.get('/api/v1/admin/analytics/traffic-pages', { preHandler: guards.requireStaffPermission('analytics_reports', 'view') }, async (req) => {
    const q = parseOrThrow(rangeQuerySchema, req.query);
    const { fromDateIst, toDateIst } = resolveIstDateRange(q.range, q.from, q.to);
    const [pages, sources] = await Promise.all([
      db.query(
        `SELECT page_name, route_path, COUNT(*)::int AS views, COUNT(DISTINCT session_id)::int AS unique_visitors
         FROM analytics_page_views
         WHERE created_date_ist BETWEEN $1::date AND $2::date
         GROUP BY page_name, route_path ORDER BY views DESC LIMIT 30`,
        [fromDateIst, toDateIst]
      ),
      db.query(
        `SELECT traffic_source, COUNT(*)::int AS views, COUNT(DISTINCT session_id)::int AS sessions
         FROM analytics_page_views
         WHERE created_date_ist BETWEEN $1::date AND $2::date
         GROUP BY traffic_source ORDER BY views DESC`,
        [fromDateIst, toDateIst]
      ),
    ]);
    return ok({ dateRange: { fromDateIst, toDateIst }, topPages: pages.rows, trafficSources: sources.rows });
  });

  app.get('/api/v1/admin/analytics/website-vs-app', { preHandler: guards.requireStaffPermission('analytics_reports', 'view') }, async (req) => {
    const q = parseOrThrow(rangeQuerySchema, req.query);
    const { fromDateIst, toDateIst } = resolveIstDateRange(q.range, q.from, q.to);
    const res = await db.query(
      `SELECT created_date_ist, platform, COUNT(*)::int AS views, COUNT(DISTINCT session_id)::int AS unique_sessions
       FROM analytics_page_views
       WHERE created_date_ist BETWEEN $1::date AND $2::date
       GROUP BY created_date_ist, platform ORDER BY created_date_ist ASC`,
      [fromDateIst, toDateIst]
    );
    return ok({ dateRange: { fromDateIst, toDateIst }, trends: res.rows });
  });

  app.get('/api/v1/admin/analytics/devices', { preHandler: guards.requireStaffPermission('analytics_reports', 'view') }, async (req) => {
    const q = parseOrThrow(rangeQuerySchema, req.query);
    const { fromDateIst, toDateIst } = resolveIstDateRange(q.range, q.from, q.to);
    const res = await db.query(
      `SELECT device_category, COUNT(*)::int AS views, COUNT(DISTINCT session_id)::int AS sessions
       FROM analytics_page_views
       WHERE created_date_ist BETWEEN $1::date AND $2::date
       GROUP BY device_category ORDER BY views DESC`,
      [fromDateIst, toDateIst]
    );
    return ok({ dateRange: { fromDateIst, toDateIst }, devices: res.rows });
  });

  app.get('/api/v1/admin/analytics/locations', { preHandler: guards.requireStaffPermission('analytics_reports', 'view') }, async (req) => {
    const q = parseOrThrow(rangeQuerySchema, req.query);
    const { fromDateIst, toDateIst } = resolveIstDateRange(q.range, q.from, q.to);
    const res = await db.query(
      `SELECT region_name, city_name, COUNT(*)::int AS sessions
       FROM analytics_active_sessions
       WHERE created_date_ist BETWEEN $1::date AND $2::date
       GROUP BY region_name, city_name ORDER BY sessions DESC LIMIT 30`,
      [fromDateIst, toDateIst]
    );
    return ok({ dateRange: { fromDateIst, toDateIst }, locations: res.rows });
  });

  app.get('/api/v1/admin/analytics/hourly-daily', { preHandler: guards.requireStaffPermission('analytics_reports', 'view') }, async (req) => {
    const q = parseOrThrow(rangeQuerySchema, req.query);
    const { fromDateIst, toDateIst } = resolveIstDateRange(q.range, q.from, q.to);
    const res = await db.query(
      `SELECT EXTRACT(HOUR FROM (created_at AT TIME ZONE 'Asia/Kolkata'))::int AS hour_ist,
              COUNT(*)::int AS views, COUNT(DISTINCT session_id)::int AS unique_sessions
       FROM analytics_page_views
       WHERE created_date_ist BETWEEN $1::date AND $2::date
       GROUP BY 1 ORDER BY 1 ASC`,
      [fromDateIst, toDateIst]
    );
    return ok({ dateRange: { fromDateIst, toDateIst }, hourly: res.rows });
  });

  // 2. Google AdSense, AdMob, Placements, Privacy & ads.txt Management
  app.get('/api/v1/admin/advertisement', { preHandler: guards.requireStaffPermission('ad_management', 'view') }, async () => {
    const [adsense, admob, placements, privacy] = await Promise.all([
      db.query(`SELECT * FROM ad_website_adsense_config WHERE id = 1`),
      db.query(`SELECT * FROM ad_android_admob_config WHERE id = 1`),
      db.query(`SELECT * FROM ad_placements ORDER BY platform ASC, display_priority ASC`),
      db.query(`SELECT * FROM ad_privacy_and_sellers_config WHERE id = 1`),
    ]);
    return ok({ adsense: adsense.rows[0] ?? null, admob: admob.rows[0] ?? null, placements: placements.rows, privacy: privacy.rows[0] ?? null });
  });

  app.put('/api/v1/admin/advertisement/adsense', { preHandler: guards.requireStaffPermission('ad_management', 'edit') }, async (req) => {
    const body = parseOrThrow(
      z.object({
        isEnabled: z.boolean(),
        publisherId: z.string().regex(/^$|^ca-pub-\d{16}$/, 'Expected ca-pub-XXXXXXXXXXXXXXXX'),
        autoAdsEnabled: z.boolean().default(false),
        unitsJson: z.record(z.string(), z.string()).default({}),
      }),
      req.body
    );
    const updated = await db.withTransaction(async (tx) => {
      const res = await tx.query(
        `UPDATE ad_website_adsense_config
         SET is_enabled = $1, publisher_id = $2, auto_ads_enabled = $3, units_json = $4::jsonb, updated_by_staff_id = $5
         WHERE id = 1 RETURNING *`,
        [body.isEnabled, body.publisherId, body.autoAdsEnabled, JSON.stringify(body.unitsJson), req.staffAuth!.staffId]
      );
      await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'ad_management', 'UPDATE_ADSENSE', 'Updated Google AdSense config');
      return res.rows[0];
    });
    return ok(updated);
  });

  app.put('/api/v1/admin/advertisement/admob', { preHandler: guards.requireStaffPermission('ad_management', 'edit') }, async (req) => {
    const body = parseOrThrow(
      z.object({
        isEnabled: z.boolean(),
        androidAppId: z.string().regex(/^$|^ca-app-pub-\d{16}~\d{10}$/, 'Expected ca-app-pub-XXXXXXXXXXXXXXXX~XXXXXXXXXX'),
        testMode: z.boolean().default(true),
        unitsJson: z.record(z.string(), z.string()).default({}),
      }),
      req.body
    );
    const updated = await db.withTransaction(async (tx) => {
      const res = await tx.query(
        `UPDATE ad_android_admob_config
         SET is_enabled = $1, android_app_id = $2, test_mode = $3, units_json = $4::jsonb, updated_by_staff_id = $5
         WHERE id = 1 RETURNING *`,
        [body.isEnabled, body.androidAppId, body.testMode, JSON.stringify(body.unitsJson), req.staffAuth!.staffId]
      );
      await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'ad_management', 'UPDATE_ADMOB', 'Updated Google AdMob config');
      return res.rows[0];
    });
    return ok(updated);
  });

  app.put('/api/v1/admin/advertisement/placements/:key', { preHandler: guards.requireStaffPermission('ad_management', 'edit') }, async (req) => {
    const { key } = parseOrThrow(z.object({ key: z.string().min(2).max(80) }), req.params);
    const body = parseOrThrow(
      z.object({
        placementName: z.string().min(2),
        platform: z.enum(['WEBSITE', 'ANDROID']),
        adType: z.enum(['BANNER', 'DISPLAY', 'INTERSTITIAL', 'REWARDED', 'FOOTER']),
        adUnitId: z.string().default(''),
        isEnabled: z.boolean(),
        displayPriority: z.coerce.number().int().min(1).max(100).default(10),
        frequencyCapMinutes: z.coerce.number().int().min(1).nullable().optional(),
      }),
      req.body
    );
    const updated = await db.withTransaction(async (tx) => {
      const res = await tx.query(
        `INSERT INTO ad_placements (placement_key, placement_name, platform, ad_type, ad_unit_id, is_enabled, display_priority, frequency_cap_minutes, updated_by_staff_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (placement_key) DO UPDATE SET
           placement_name = EXCLUDED.placement_name, ad_unit_id = EXCLUDED.ad_unit_id,
           is_enabled = EXCLUDED.is_enabled, display_priority = EXCLUDED.display_priority,
           frequency_cap_minutes = EXCLUDED.frequency_cap_minutes, updated_by_staff_id = EXCLUDED.updated_by_staff_id
         RETURNING *`,
        [key, body.placementName, body.platform, body.adType, body.adUnitId, body.isEnabled, body.displayPriority, body.frequencyCapMinutes ?? null, req.staffAuth!.staffId]
      );
      await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'ad_management', 'UPDATE_AD_PLACEMENT', `Updated placement ${key}`);
      return res.rows[0];
    });
    return ok(updated);
  });

  app.put('/api/v1/admin/advertisement/ads-txt', { preHandler: guards.requireStaffPermission('ad_management', 'edit') }, async (req) => {
    const body = parseOrThrow(
      z.object({
        websiteAdsTxt: z.string().max(10000).default(''),
        androidAppAdsTxt: z.string().max(10000).default(''),
      }),
      req.body
    );
    if (/<script|<\/script|<iframe|javascript:/i.test(body.websiteAdsTxt + body.androidAppAdsTxt)) {
      throw new AppError(400, 'UNSAFE_ADS_TXT', 'HTML/script tags are strictly forbidden in ads.txt / app-ads.txt');
    }
    const updated = await db.withTransaction(async (tx) => {
      const res = await tx.query(
        `UPDATE ad_privacy_and_sellers_config
         SET website_ads_txt = $1, website_ads_txt_status = CASE WHEN $1 = '' THEN 'NOT_CONFIGURED' ELSE 'VALID' END,
             android_app_ads_txt = $2, android_app_ads_txt_status = CASE WHEN $2 = '' THEN 'NOT_CONFIGURED' ELSE 'VALID' END,
             updated_by_staff_id = $3
         WHERE id = 1 RETURNING *`,
        [body.websiteAdsTxt, body.androidAppAdsTxt, req.staffAuth!.staffId]
      );
      await writeAdminAuditLog(tx, req.staffAuth!, 'ad_management', 'UPDATE_ADS_TXT', 'Updated ads.txt and app-ads.txt');
      return res.rows[0];
    });
    return ok(updated);
  });

  // 3. First-Party Mithra Ads Manager (Full CRUD with Granular RBAC)
  app.get('/api/v1/admin/mithra-ads/overview', { preHandler: guards.requireMithraAdsPermission('view_ad_reports') }, async () => {
    const today = todayIstDate();
    const [counts, todayEvents] = await Promise.all([
      db.query(
        `SELECT
           (SELECT COUNT(*)::int FROM mithra_advertisers) AS total_advertisers,
           COUNT(*)::int AS total_campaigns,
           COUNT(*) FILTER (WHERE status = 'ACTIVE')::int AS active_campaigns,
           COUNT(*) FILTER (WHERE status = 'PENDING_APPROVAL')::int AS pending_approval,
           COUNT(*) FILTER (WHERE status = 'PAUSED')::int AS paused_campaigns,
           COUNT(*) FILTER (WHERE status = 'COMPLETED' OR end_date_ist < $1::date)::int AS expired_campaigns
         FROM mithra_ad_campaigns`,
        [today]
      ),
      db.query(
        `SELECT
           COUNT(*) FILTER (WHERE event_type = 'IMPRESSION')::int AS today_impressions,
           COUNT(*) FILTER (WHERE event_type = 'CLICK')::int AS today_clicks,
           COUNT(*) FILTER (WHERE event_type = 'WHATSAPP_CLICK')::int AS today_whatsapp_clicks,
           COUNT(*) FILTER (WHERE event_type = 'CALL_CLICK')::int AS today_call_clicks
         FROM mithra_ad_events WHERE created_date_ist = $1::date`,
        [today]
      ),
    ]);
    return ok({ dateIst: today, summary: counts.rows[0], todayPerformance: todayEvents.rows[0] });
  });

  app.get('/api/v1/admin/mithra-ads/advertisers', { preHandler: guards.requireMithraAdsPermission('view_ad_reports') }, async () => {
    const res = await db.query(`SELECT * FROM mithra_advertisers ORDER BY created_at DESC`);
    return ok(res.rows);
  });

  app.post('/api/v1/admin/mithra-ads/advertisers', { preHandler: guards.requireMithraAdsPermission('manage_advertisers') }, async (req, reply) => {
    const body = parseOrThrow(
      z.object({
        businessName: z.string().trim().min(2).max(120),
        contactPerson: z.string().trim().min(2).max(80),
        businessCategory: z.string().min(2).max(80),
        mobileNumber: z.string().min(10).max(15),
        whatsappNumber: z.string().max(15).default(''),
        email: z.string().email().or(z.literal('')).default(''),
        businessAddress: z.string().max(300).default(''),
        state: z.string().default('Tamil Nadu'),
        district: z.string().default(''),
        cityTown: z.string().default(''),
        websiteUrl: z.string().max(200).default(''),
        internalNotes: z.string().max(500).default(''),
      }),
      req.body
    );
    const created = await db.withTransaction(async (tx) => {
      const res = await tx.query(
        `INSERT INTO mithra_advertisers
           (business_name, contact_person, business_category, mobile_number, whatsapp_number,
            email, business_address, state, district, city_town, website_url, internal_notes, created_by_staff_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
        [body.businessName, body.contactPerson, body.businessCategory, body.mobileNumber, body.whatsappNumber, body.email, body.businessAddress, body.state, body.district, body.cityTown, body.websiteUrl, body.internalNotes, req.staffAuth!.staffId]
      );
      await writeAdminAuditLog(tx, req.staffAuth!, 'mithra_ads', 'CREATE_ADVERTISER', `Added advertiser ${body.businessName}`);
      return res.rows[0];
    });
    return reply.code(201).send(ok(created));
  });

  app.get('/api/v1/admin/mithra-ads/campaigns', { preHandler: guards.requireMithraAdsPermission('view_ad_reports') }, async () => {
    const res = await db.query(
      `SELECT c.*, a.business_name FROM mithra_ad_campaigns c JOIN mithra_advertisers a ON a.id = c.advertiser_id ORDER BY c.created_at DESC`
    );
    return ok(res.rows);
  });

  app.post('/api/v1/admin/mithra-ads/campaigns', { preHandler: guards.requireMithraAdsPermission('create_ads') }, async (req, reply) => {
    const body = parseOrThrow(
      z.object({
        campaignName: z.string().trim().min(2).max(120),
        advertiserId: z.string().uuid(),
        description: z.string().max(500).default(''),
        bannerCreativeId: z.string().uuid(),
        startDateIst: isoDateSchema,
        endDateIst: isoDateSchema,
        displayPlatform: z.enum(['WEBSITE', 'ANDROID_APP', 'BOTH']).default('BOTH'),
        selectedPlacements: z.array(z.string()).min(1),
        targetingJson: z.record(z.string(), z.unknown()).default({}),
        ctaType: z.enum(['WHATSAPP_ENQUIRY', 'CALL_NOW', 'VISIT_WEBSITE', 'GET_DIRECTIONS', 'CUSTOM_URL']),
        ctaDestination: z.string().min(3).max(300),
        priority: z.coerce.number().int().min(1).max(100).default(50),
      }),
      req.body
    );
    if (body.endDateIst < body.startDateIst) {
      throw new AppError(400, 'INVALID_DATE_RANGE', 'Campaign endDateIst cannot precede startDateIst.');
    }
    const created = await db.withTransaction(async (tx) => {
      const res = await tx.query(
        `INSERT INTO mithra_ad_campaigns
           (campaign_name, advertiser_id, description, banner_creative_id, start_date_ist, end_date_ist,
            display_platform, selected_placements, targeting_json, cta_type, cta_destination, priority, status, created_by_staff_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,'PENDING_APPROVAL',$13) RETURNING *`,
        [body.campaignName, body.advertiserId, body.description, body.bannerCreativeId, body.startDateIst, body.endDateIst, body.displayPlatform, body.selectedPlacements, JSON.stringify(body.targetingJson), body.ctaType, body.ctaDestination, body.priority, req.staffAuth!.staffId]
      );
      await writeAdminAuditLog(tx, req.staffAuth!, 'mithra_ads', 'CREATE_CAMPAIGN', `Created campaign ${body.campaignName}`);
      return res.rows[0];
    });
    return reply.code(201).send(ok(created));
  });

  app.post('/api/v1/admin/mithra-ads/campaigns/:id/:action', { preHandler: guards.requireMithraAdsPermission('approve_ads') }, async (req) => {
    const { id, action } = parseOrThrow(
      z.object({ id: z.string().uuid(), action: z.enum(['approve', 'reject', 'pause']) }),
      req.params
    );
    const body = parseOrThrow(z.object({ reason: z.string().max(300).optional() }), req.body ?? {});
    const statusMap = { approve: 'ACTIVE', reject: 'REJECTED', pause: 'PAUSED' } as const;
    const updated = await db.withTransaction(async (tx) => {
      const res = await tx.query(
        `UPDATE mithra_ad_campaigns
         SET status = $2, approved_by_staff_id = CASE WHEN $2 = 'ACTIVE' THEN $3 ELSE approved_by_staff_id END,
             approved_at = CASE WHEN $2 = 'ACTIVE' THEN NOW() ELSE approved_at END,
             rejection_reason = COALESCE($4, rejection_reason)
         WHERE id = $1 RETURNING *`,
        [id, statusMap[action], req.staffAuth!.staffId, body.reason ?? null]
      );
      if (!res.rows[0]) throw new AppError(404, 'CAMPAIGN_NOT_FOUND', 'Mithra Ads campaign not found');
      await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'mithra_ads', `${action.toUpperCase()}_CAMPAIGN`, `Campaign ${id} -> ${statusMap[action]}`);
      return res.rows[0];
    });
    return ok(updated);
  });

  // 4. Push Notification Campaigns & Instant Test Push (Real PostgreSQL + Firebase Cloud Messaging)
  app.get('/api/v1/admin/notifications/devices/summary', { preHandler: guards.requireStaffPermission('notifications', 'view') }, async () => {
    const res = await db.query<{ platform: string; cnt: string }>(
      `SELECT platform, COUNT(*)::text AS cnt
       FROM user_devices
       WHERE is_active = TRUE
       GROUP BY platform`
    );
    let androidActive = 0;
    let webActive = 0;
    for (const row of res.rows) {
      if (row.platform === 'ANDROID_APP') androidActive = Number(row.cnt);
      else if (row.platform === 'WEBSITE') webActive = Number(row.cnt);
    }
    const firebaseCredentialsConfigured = Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim());
    return ok({
      totalActive: androidActive + webActive,
      androidActive,
      webActive,
      firebaseCredentialsConfigured,
    });
  });

  app.get('/api/v1/admin/notifications/campaigns', { preHandler: guards.requireStaffPermission('notifications', 'view') }, async () => {
    const res = await db.query(`SELECT * FROM notification_campaigns ORDER BY created_at DESC LIMIT 100`);
    return ok(res.rows);
  });

  app.post('/api/v1/admin/notifications/campaigns', { preHandler: guards.requireStaffPermission('notifications', 'create') }, async (req, reply) => {
    const body = parseOrThrow(
      z.object({
        title: z.object({ ta: z.string().min(1).max(160), en: z.string().min(1).max(160) }),
        body: z.object({ ta: z.string().min(1).max(500), en: z.string().min(1).max(500) }),
        campaignType: z.enum(['FESTIVAL', 'CHANDRASHTAMAM', 'PREMIUM_HOROSCOPE', 'CUSTOM']).default('CUSTOM'),
        targetAudience: z.enum(['ALL', 'ANDROID_APP', 'WEBSITE']).or(z.string().min(1).max(60)).default('ALL'),
        scheduledFor: z.string().datetime().optional(),
      }),
      req.body
    );
    const scheduledIso = body.scheduledFor ?? new Date().toISOString();
    const created = await db.withTransaction(async (tx) => {
      const res = await tx.query(
        `INSERT INTO notification_campaigns (title, body, campaign_type, target_audience, scheduled_for, status, created_by_staff_id)
         VALUES ($1::jsonb, $2::jsonb, $3, $4, $5::timestamptz, 'SCHEDULED', $6) RETURNING *`,
        [JSON.stringify(body.title), JSON.stringify(body.body), body.campaignType, body.targetAudience, scheduledIso, req.staffAuth!.staffId]
      );
      await writeAdminAuditLog(tx, req.staffAuth!, 'notifications', 'CREATE_CAMPAIGN', `Created ${body.campaignType} push campaign (${body.targetAudience})`);
      return res.rows[0];
    });
    return reply.code(201).send(ok(created));
  });

  app.post('/api/v1/admin/notifications/campaigns/:id/send', { preHandler: guards.requireStaffPermission('notifications', 'publish') }, async (req) => {
    const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
    const body = parseOrThrow(
      z.object({
        route: z.string().max(120).optional(),
        language: z.enum(['ta', 'en']).default('ta'),
      }),
      req.body ?? {}
    );
    const campRes = await db.query<{
      id: string;
      title: { ta: string; en: string };
      body: { ta: string; en: string };
      campaign_type: string;
      target_audience: string;
    }>(
      `SELECT id, title, body, campaign_type, target_audience FROM notification_campaigns WHERE id = $1`,
      [id]
    );
    const camp = campRes.rows[0];
    if (!camp) throw new AppError(404, 'CAMPAIGN_NOT_FOUND', 'Notification campaign not found');

    const safeRoute = body.route && body.route.startsWith('/') && !body.route.startsWith('//') ? body.route : '/notifications';
    const platformFilter = camp.target_audience === 'ANDROID_APP' || camp.target_audience === 'WEBSITE' ? camp.target_audience : null;
    const devicesRes = platformFilter
      ? await db.query<{ fcm_token: string }>(
          `SELECT fcm_token FROM user_devices WHERE is_active = TRUE AND platform = $1 LIMIT 5000`,
          [platformFilter]
        )
      : await db.query<{ fcm_token: string }>(`SELECT fcm_token FROM user_devices WHERE is_active = TRUE LIMIT 5000`);
    const tokens = devicesRes.rows.map((r) => r.fcm_token);

    if (tokens.length === 0) {
      throw new AppError(
        400,
        'NO_ACTIVE_DEVICES',
        'No active registered device tokens found for this target audience. Open the Android app and allow notifications first.'
      );
    }

    let fcmResult;
    try {
      fcmResult = await firebase.sendPushMulticast({
        tokens,
        title: body.language === 'en' ? (camp.title.en || camp.title.ta) : (camp.title.ta || camp.title.en),
        body: body.language === 'en' ? (camp.body.en || camp.body.ta) : (camp.body.ta || camp.body.en),
        data: { campaignId: camp.id, campaignType: camp.campaign_type, route: safeRoute },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await db.query(
        `UPDATE notification_campaigns SET status = 'FAILED', sent_count = $2, failed_count = $2 WHERE id = $1`,
        [camp.id, tokens.length]
      );
      throw new AppError(
        503,
        'FCM_DISPATCH_FAILED',
        `Firebase Cloud Messaging send failed: ${msg}. Ensure GOOGLE_APPLICATION_CREDENTIALS points to a valid Firebase Admin service account JSON on the server.`
      );
    }

    if (fcmResult.invalidTokens.length) {
      await db.query(`UPDATE user_devices SET is_active = FALSE WHERE fcm_token = ANY($1::text[])`, [fcmResult.invalidTokens]);
    }
    const finalStatus = fcmResult.successCount === 0 && fcmResult.failureCount > 0 ? 'FAILED' : 'SENT';
    await db.query(
      `UPDATE notification_campaigns SET status = $5, sent_count = $2, delivered_count = $3, failed_count = $4, sent_at = NOW() WHERE id = $1`,
      [camp.id, tokens.length, fcmResult.successCount, fcmResult.failureCount, finalStatus]
    );
    await writeAdminAuditLog(db, req.staffAuth!, 'notifications', 'SEND_CAMPAIGN', `Sent campaign ${camp.id} (${fcmResult.successCount}/${tokens.length} succeeded)`);
    return ok({ campaignId: camp.id, status: finalStatus, targeted: tokens.length, route: safeRoute, ...fcmResult });
  });

  app.post('/api/v1/admin/notifications/send-test', { preHandler: guards.requireStaffPermission('notifications', 'publish') }, async (req) => {
    const body = parseOrThrow(
      z.object({
        fcmToken: z.string().min(20).max(512),
        title: z.string().min(1).max(160),
        body: z.string().min(1).max(500),
        route: z.string().max(120).default('/notifications'),
      }),
      req.body
    );
    const safeRoute = body.route.startsWith('/') && !body.route.startsWith('//') ? body.route : '/notifications';
    let fcmResult;
    try {
      fcmResult = await firebase.sendPushMulticast({
        tokens: [body.fcmToken.trim()],
        title: body.title.trim(),
        body: body.body.trim(),
        data: { campaignType: 'TEST', route: safeRoute },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new AppError(
        503,
        'FCM_DISPATCH_FAILED',
        `Firebase Admin send failed: ${msg}. Ensure GOOGLE_APPLICATION_CREDENTIALS is configured on the server.`
      );
    }
    await writeAdminAuditLog(db, req.staffAuth!, 'notifications', 'SEND_TEST_PUSH', `Test push sent (success=${fcmResult.successCount}, failed=${fcmResult.failureCount})`);
    return ok({ targeted: 1, route: safeRoute, ...fcmResult });
  });

  app.delete('/api/v1/admin/notifications/campaigns/:id', { preHandler: guards.requireStaffPermission('notifications', 'delete') }, async (req) => {
    const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
    const res = await db.query(
      `DELETE FROM notification_campaigns WHERE id = $1 RETURNING id, status`,
      [id]
    );
    if (!res.rows[0]) throw new AppError(404, 'CAMPAIGN_NOT_FOUND', 'Notification campaign not found');
    await writeAdminAuditLog(db, req.staffAuth!, 'notifications', 'DELETE_CAMPAIGN', `Deleted campaign ${id}`);
    return ok({ deleted: true, id });
  });

  // 5. Payments List, Refund & Revenue Reports
  app.get('/api/v1/admin/payments', { preHandler: guards.requireStaffPermission('payments', 'view') }, async (req) => {
    const query = parseOrThrow(
      paginationSchema.extend({
        status: z.enum(['PENDING', 'SUCCESS', 'FAILED', 'REFUNDED']).optional(),
        serviceType: z.enum(['BIODATA_PDF', 'HOROSCOPE_SUBSCRIPTION', 'ASTROLOGER_AD']).optional(),
      }),
      req.query
    );
    const params: unknown[] = [];
    const conds: string[] = ['TRUE'];
    if (query.status) { params.push(query.status); conds.push(`status = $${params.length}`); }
    if (query.serviceType) { params.push(query.serviceType); conds.push(`service_type = $${params.length}`); }
    const where = conds.join(' AND ');
    const offset = (query.page - 1) * query.limit;
    const [rows, cnt] = await Promise.all([
      db.query(`SELECT * FROM payment_records_legal_archive WHERE ${where} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`, [...params, query.limit, offset]),
      db.query<{ total: string }>(`SELECT COUNT(*)::text AS total FROM payment_records_legal_archive WHERE ${where}`, params),
    ]);
    return ok(rows.rows, { pagination: toPaginationMeta(query.page, query.limit, Number(cnt.rows[0]?.total ?? 0)) });
  });

  app.post('/api/v1/admin/payments/:id/refund', { preHandler: guards.requireStaffPermission('payments', 'manage_payments') }, async (req) => {
    const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
    const updated = await db.withTransaction(async (tx) => {
      const res = await tx.query(
        `UPDATE payment_records_legal_archive SET status = 'REFUNDED' WHERE id = $1 AND status = 'SUCCESS' RETURNING *`,
        [id]
      );
      if (!res.rows[0]) throw new AppError(400, 'REFUND_NOT_ELIGIBLE', 'Only SUCCESS payments can be marked REFUNDED.');
      await writeAdminAuditLog(tx, req.staffAuth!, 'payments', 'REFUND_PAYMENT', `Refunded payment ${id}`);
      return res.rows[0];
    });
    return ok(updated);
  });

  app.get('/api/v1/admin/reports/revenue', { preHandler: guards.requireStaffPermission('reports', 'view') }, async (req) => {
    const query = parseOrThrow(rangeQuerySchema, req.query);
    const { fromDateIst, toDateIst } = resolveIstDateRange(query.range, query.from, query.to);
    const res = await db.query(
      `SELECT service_type,
              COUNT(*) FILTER (WHERE status = 'SUCCESS')::int AS success_count,
              COALESCE(SUM(amount_inr) FILTER (WHERE status = 'SUCCESS'), 0)::numeric(12,2) AS gross_revenue_inr,
              COALESCE(SUM(amount_inr) FILTER (WHERE status = 'REFUNDED'), 0)::numeric(12,2) AS refunded_inr
       FROM payment_records_legal_archive
       WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN $1::date AND $2::date
       GROUP BY service_type`,
      [fromDateIst, toDateIst]
    );
    return ok({ dateRange: { fromDateIst, toDateIst }, breakdown: res.rows });
  });
}
