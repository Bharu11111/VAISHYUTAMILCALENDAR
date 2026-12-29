import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppEnv } from '../config/env.js';
import type { DatabaseClient } from '../db/pool.js';
import { AppError, ok, paginationSchema, parseOrThrow, todayIstDate, toPaginationMeta } from '../utils/http.js';

const ANONYMOUS_SESSION_REGEX = /^anon_[a-zA-Z0-9_-]{12,64}$/;

function verifyAstrologerImageMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 12) return false;
  if (mimeType === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mimeType === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export function registerMarketplaceAndAdsRoutes(app: FastifyInstance, db: DatabaseClient, env: AppEnv) {
  // 1a. Public Active Astrologer Registration Plans (Live Admin-Configured Pricing & Duration)
  app.get('/api/v1/astrologers/plans', async () => {
    const res = await db.query(
      `SELECT p.id, p.tier, p.name, p.price_inr, p.duration_days, p.priority,
              p.placement, p.targeting_scope, p.display_label, p.show_crown,
              p.max_slots, p.is_available,
              COUNT(a.id) FILTER (WHERE a.verification_status = 'APPROVED' AND a.ad_status = 'ACTIVE')::int AS active_slots
       FROM astrologer_ad_plans p
       LEFT JOIN astrologers a ON a.ad_plan_id = p.id
       WHERE p.is_available = TRUE
       GROUP BY p.id
       ORDER BY p.priority DESC, p.price_inr ASC`
    );
    return ok(res.rows);
  });

  // 1b. Public Astrologer Photo Serving (Uploaded Profile Portraits)
  app.get('/api/v1/astrologers/media/:mediaId', async (req, reply) => {
    const { mediaId } = parseOrThrow(z.object({ mediaId: z.string().uuid() }), req.params);
    const res = await db.query<{ mime_type: string; data: Buffer }>(
      `SELECT mime_type, data FROM astrologer_media WHERE id = $1 LIMIT 1`,
      [mediaId]
    );
    const row = res.rows[0];
    if (!row) throw new AppError(404, 'MEDIA_NOT_FOUND', 'Astrologer photo not found');
    return reply
      .header('Content-Type', row.mime_type)
      .header('X-Content-Type-Options', 'nosniff')
      .header('Cache-Control', 'public, max-age=31536000, immutable')
      .send(row.data);
  });

  // 1c. Public Astrologer Portrait Photo Upload (for new Astrologer Application Form)
  app.post(
    '/api/v1/astrologers/upload-photo',
    {
      bodyLimit: 2.5 * 1024 * 1024,
      config: { rateLimit: { max: 15, timeWindow: '10 minutes' } },
    },
    async (req, reply) => {
      const body = parseOrThrow(
        z.object({
          mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
          base64Data: z.string().min(40).max(2_400_000),
        }),
        req.body
      );
      const cleanB64 = body.base64Data.includes(',')
        ? body.base64Data.slice(body.base64Data.indexOf(',') + 1)
        : body.base64Data;
      const buf = Buffer.from(cleanB64, 'base64');
      if (buf.length < 32 || buf.length > 1_572_864) {
        throw new AppError(400, 'INVALID_IMAGE_SIZE', 'Profile photo must be under 1.5 MB.');
      }
      if (!verifyAstrologerImageMagicBytes(buf, body.mimeType)) {
        throw new AppError(400, 'INVALID_IMAGE_FORMAT', 'Invalid image format. Please upload a valid JPG, PNG, or WebP photo.');
      }
      const inserted = await db.query<{ id: string }>(
        `INSERT INTO astrologer_media (mime_type, file_size_bytes, data)
         VALUES ($1, $2, $3) RETURNING id`,
        [body.mimeType, buf.length, buf]
      );
      const mediaId = inserted.rows[0].id;
      return reply.code(201).send(
        ok({
          mediaId,
          photoUrl: `/api/v1/astrologers/media/${mediaId}`,
        })
      );
    }
  );

  // 1. Public Verified Astrologers Directory (Strictly APPROVED + ACTIVE only)
  app.get('/api/v1/astrologers', async (req) => {
    const query = parseOrThrow(
      paginationSchema.extend({
        district: z.string().max(80).optional(),
        city: z.string().max(80).optional(),
        service: z.string().max(60).optional(),
      }),
      req.query
    );

    const params: unknown[] = [];
    const conditions: string[] = [
      `a.verification_status = 'APPROVED'`,
      `a.ad_status = 'ACTIVE'`,
      `(a.ad_expires_at IS NULL OR a.ad_expires_at > NOW())`,
    ];

    if (query.district && query.district.trim()) {
      params.push(query.district.trim());
      conditions.push(
        `(LOWER(a.district) = LOWER($${params.length}) OR $${params.length} = ANY(a.target_locations) OR 'All India' = ANY(a.target_locations) OR 'Tamil Nadu' = ANY(a.target_locations))`
      );
    }
    if (query.city && query.city.trim()) {
      params.push(query.city.trim());
      conditions.push(`LOWER(a.city) = LOWER($${params.length})`);
    }
    if (query.service && query.service.trim()) {
      params.push(query.service.trim());
      conditions.push(`$${params.length} = ANY(a.services)`);
    }

    const where = conditions.join(' AND ');
    const offset = (query.page - 1) * query.limit;

    const [itemsRes, countRes] = await Promise.all([
      db.query(
        `SELECT a.id, a.name,
                COALESCE(a.photo_url, CASE WHEN a.photo_media_id IS NOT NULL THEN '/api/v1/astrologers/media/' || a.photo_media_id::text ELSE NULL END) AS photo_url,
                a.photo_media_id, a.initials, a.mobile, a.whatsapp,
                a.state, a.district, a.city, a.qualification, a.experience_years,
                a.services, a.languages, a.about, a.verification_status, a.ad_plan_id, a.ad_status,
                a.ad_expires_at, a.target_scope, a.target_locations,
                a.impressions, a.whatsapp_clicks, a.call_clicks, a.created_at,
                p.tier AS plan_tier, p.name AS plan_name, p.display_label AS plan_label,
                p.show_crown, COALESCE(p.priority, 100) AS plan_priority
         FROM astrologers a
         LEFT JOIN astrologer_ad_plans p ON p.id = a.ad_plan_id
         WHERE ${where}
         ORDER BY COALESCE(p.priority, 100) ASC, a.experience_years DESC, a.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, query.limit, offset]
      ),
      db.query<{ total: string }>(`SELECT COUNT(*)::text AS total FROM astrologers a WHERE ${where}`, params),
    ]);

    return ok(itemsRes.rows, {
      pagination: toPaginationMeta(query.page, query.limit, Number(countRes.rows[0]?.total ?? 0)),
    });
  });

  app.get('/api/v1/astrologers/:id', async (req) => {
    const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
    const res = await db.query(
      `SELECT a.id, a.name,
              COALESCE(a.photo_url, CASE WHEN a.photo_media_id IS NOT NULL THEN '/api/v1/astrologers/media/' || a.photo_media_id::text ELSE NULL END) AS photo_url,
              a.photo_media_id, a.initials, a.mobile, a.whatsapp,
              a.state, a.district, a.city, a.qualification, a.experience_years,
              a.services, a.languages, a.about, a.verification_status, a.ad_plan_id, a.ad_status,
              a.target_scope, a.target_locations, a.impressions, a.whatsapp_clicks, a.call_clicks,
              p.tier AS plan_tier, p.name AS plan_name, p.display_label AS plan_label, p.show_crown
       FROM astrologers a
       LEFT JOIN astrologer_ad_plans p ON p.id = a.ad_plan_id
       WHERE a.id = $1 AND a.verification_status = 'APPROVED' AND a.ad_status = 'ACTIVE'`,
      [id]
    );
    if (!res.rows[0]) throw new AppError(404, 'ASTROLOGER_NOT_FOUND', 'Verified astrologer not found');
    return ok(res.rows[0]);
  });

  app.post('/api/v1/astrologers/:id/click', async (req) => {
    const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
    const body = parseOrThrow(
      z.object({
        kind: z.enum(['whatsapp', 'call']),
        platform: z.enum(['WEBSITE', 'ANDROID_APP']).default('WEBSITE'),
      }),
      req.body
    );

    const clickType = body.kind === 'whatsapp' ? 'WHATSAPP' : 'CALL';
    const col = body.kind === 'whatsapp' ? 'whatsapp_clicks' : 'call_clicks';

    const updated = await db.withTransaction(async (tx) => {
      const res = await tx.query(
        `UPDATE astrologers SET ${col} = ${col} + 1
         WHERE id = $1 AND verification_status = 'APPROVED'
         RETURNING id, whatsapp_clicks, call_clicks`,
        [id]
      );
      if (!res.rows[0]) throw new AppError(404, 'ASTROLOGER_NOT_FOUND', 'Astrologer not found');
      await tx.query(
        `INSERT INTO astrologer_click_events (astrologer_id, click_type, platform) VALUES ($1, $2, $3)`,
        [id, clickType, body.platform]
      );
      return res.rows[0];
    });

    return ok(updated);
  });

  app.post('/api/v1/astrologers/register', async (req, reply) => {
    const body = parseOrThrow(
      z.object({
        name: z.object({ ta: z.string().min(2), en: z.string().min(2) }),
        photoMediaId: z.string().uuid().nullable().optional(),
        photoUrl: z.string().max(500).nullable().optional(),
        mobile: z.string().regex(/^[6-9]\d{9}$/),
        whatsapp: z.string().regex(/^[6-9]\d{9}$/),
        state: z.string().min(2).default('Tamil Nadu'),
        district: z.string().min(2),
        city: z.string().min(2),
        qualification: z.object({ ta: z.string().min(2), en: z.string().min(2) }),
        experienceYears: z.coerce.number().int().min(1).max(80),
        services: z.array(z.string()).min(1),
        languages: z.array(z.string()).min(1),
        about: z.object({ ta: z.string().min(4), en: z.string().min(4) }),
        adPlanId: z.string().nullable().optional(),
        targetScope: z.enum(['CITY', 'DISTRICT', 'MULTI_DISTRICT', 'STATE', 'ALL_INDIA']).default('DISTRICT'),
        targetLocations: z.array(z.string()).optional(),
        certificateName: z.string().max(200).nullable().optional(),
      }),
      req.body
    );

    const initials = body.name.en
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() ?? '')
      .join('');

    const resolvedPhotoUrl = body.photoMediaId
      ? `/api/v1/astrologers/media/${body.photoMediaId}`
      : body.photoUrl || null;
    const targetLocations =
      body.targetLocations && body.targetLocations.length > 0
        ? body.targetLocations
        : [body.district];

    const res = await db.query(
      `INSERT INTO astrologers
         (name, photo_url, photo_media_id, initials, mobile, whatsapp, state, district, city,
          qualification, experience_years, services, languages, about,
          verification_status, ad_plan_id, ad_status, target_scope, target_locations, certificate_name)
       VALUES ($1::jsonb, $2, $3, $4, $5, $6, $7, $8, $9,
               $10::jsonb, $11, $12, $13, $14::jsonb,
               'PENDING', $15, 'PENDING_PAYMENT', $16, $17, $18)
       RETURNING id, verification_status, ad_status, photo_url, created_at`,
      [
        JSON.stringify(body.name),
        resolvedPhotoUrl,
        body.photoMediaId ?? null,
        initials || 'AS',
        body.mobile,
        body.whatsapp,
        body.state,
        body.district,
        body.city,
        JSON.stringify(body.qualification),
        body.experienceYears,
        body.services,
        body.languages,
        JSON.stringify(body.about),
        body.adPlanId ?? null,
        body.targetScope,
        targetLocations,
        body.certificateName ?? null,
      ]
    );

    return reply.code(201).send(ok(res.rows[0]));
  });

  // 2. First-Party VAISHYU ADS MANAGER — Live Media Serving, Responsive Delivery & Event Tracking
  app.get('/api/v1/ads/mithra/media/:id', async (req, reply) => {
    const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
    const res = await db.query<{ mime_type: string; media_data: Buffer | null }>(
      `SELECT mime_type, media_data FROM mithra_ad_creatives WHERE id = $1 LIMIT 1`,
      [id]
    );
    const row = res.rows[0];
    if (!row || !row.media_data) {
      throw new AppError(404, 'AD_MEDIA_NOT_FOUND', 'Advertisement creative image not found');
    }
    reply
      .header('Content-Type', row.mime_type)
      .header('Cache-Control', 'public, max-age=86400')
      .header('Cross-Origin-Resource-Policy', 'cross-origin');
    return reply.send(row.media_data);
  });

  app.get('/api/v1/ads/mithra/serve', async (req, reply) => {
    const query = parseOrThrow(
      z.object({
        platform: z.enum(['WEBSITE', 'ANDROID_APP']).default('WEBSITE'),
        placement: z.string().min(2).max(80),
        district: z.string().max(80).optional(),
      }),
      req.query
    );

    // Map legacy & canonical placement aliases cleanly so existing slots & new slots stay unified
    const PLACEMENT_ALIASES: Record<string, string[]> = {
      HOME_TOP: ['HOME_TOP', 'WEB_HOME_TOP', 'APP_HOME_TOP', 'MOBILE_APP_HOME', 'WEBSITE_HEADER', 'mithra_web_home_banner', 'mithra_app_home_banner'],
      HOME_MIDDLE: ['HOME_MIDDLE', 'WEB_HOME_MIDDLE', 'APP_HOME_MIDDLE', 'MOBILE_APP_CONTENT'],
      HOME_BOTTOM: ['HOME_BOTTOM', 'WEB_HOME_BOTTOM', 'APP_HOME_BOTTOM', 'MOBILE_APP_BOTTOM', 'mithra_web_footer_banner'],
      RASI_PALAN_PAGE: ['RASI_PALAN_PAGE', 'WEB_HOROSCOPE_TOP', 'APP_HOROSCOPE_TOP', 'MOBILE_APP_CONTENT', 'mithra_web_rasi_palan_bottom', 'mithra_app_rasi_palan_bottom'],
      WEB_HOROSCOPE_TOP: ['RASI_PALAN_PAGE', 'WEB_HOROSCOPE_TOP', 'WEBSITE_SIDEBAR', 'mithra_web_rasi_palan_bottom'],
      APP_HOROSCOPE_TOP: ['RASI_PALAN_PAGE', 'APP_HOROSCOPE_TOP', 'MOBILE_APP_CONTENT', 'mithra_app_rasi_palan_bottom'],
      mithra_web_rasi_palan_bottom: ['RASI_PALAN_PAGE', 'WEBSITE_SIDEBAR', 'mithra_web_rasi_palan_bottom'],
      mithra_app_rasi_palan_bottom: ['RASI_PALAN_PAGE', 'MOBILE_APP_CONTENT', 'mithra_app_rasi_palan_bottom'],
      CALENDAR_PAGE: ['CALENDAR_PAGE', 'WEB_CALENDAR_MIDDLE', 'APP_CALENDAR_BOTTOM', 'MOBILE_APP_CONTENT', 'mithra_web_monthly_bottom', 'mithra_app_monthly_bottom', 'mithra_web_daily_bottom', 'mithra_app_daily_bottom'],
      WEB_CALENDAR_MIDDLE: ['CALENDAR_PAGE', 'WEB_CALENDAR_MIDDLE', 'WEBSITE_SIDEBAR'],
      APP_CALENDAR_BOTTOM: ['CALENDAR_PAGE', 'APP_CALENDAR_BOTTOM', 'MOBILE_APP_BOTTOM'],
      mithra_web_monthly_bottom: ['CALENDAR_PAGE', 'WEBSITE_SIDEBAR', 'mithra_web_monthly_bottom'],
      mithra_app_monthly_bottom: ['CALENDAR_PAGE', 'MOBILE_APP_CONTENT', 'MOBILE_APP_BOTTOM', 'mithra_app_monthly_bottom'],
      mithra_web_daily_bottom: ['CALENDAR_PAGE', 'HOME_MIDDLE', 'mithra_web_daily_bottom'],
      mithra_app_daily_bottom: ['CALENDAR_PAGE', 'MOBILE_APP_CONTENT', 'mithra_app_daily_bottom'],
      PANCHANGAM_PAGE: ['PANCHANGAM_PAGE', 'WEB_PANCHANGAM_MID', 'APP_PANCHANGAM_MID', 'MOBILE_APP_CONTENT', 'mithra_web_panchangam_bottom', 'mithra_app_panchangam_bottom'],
      WEB_PANCHANGAM_MID: ['PANCHANGAM_PAGE', 'WEB_PANCHANGAM_MID', 'WEBSITE_SIDEBAR'],
      APP_PANCHANGAM_MID: ['PANCHANGAM_PAGE', 'APP_PANCHANGAM_MID', 'MOBILE_APP_CONTENT'],
      mithra_web_panchangam_bottom: ['PANCHANGAM_PAGE', 'WEBSITE_SIDEBAR', 'mithra_web_panchangam_bottom'],
      mithra_app_panchangam_bottom: ['PANCHANGAM_PAGE', 'MOBILE_APP_CONTENT', 'mithra_app_panchangam_bottom'],
      mithra_web_gochara_bottom: ['RASI_PALAN_PAGE', 'HOME_MIDDLE', 'mithra_web_gochara_bottom'],
      mithra_app_gochara_bottom: ['RASI_PALAN_PAGE', 'MOBILE_APP_CONTENT', 'mithra_app_gochara_bottom'],
      mithra_web_footer_banner: ['HOME_BOTTOM', 'WEBSITE_HEADER', 'mithra_web_footer_banner'],
      WEB_FESTIVAL_LIST: ['CALENDAR_PAGE', 'WEB_FESTIVAL_LIST', 'HOME_MIDDLE'],
      APP_FESTIVAL_BANNER: ['CALENDAR_PAGE', 'APP_FESTIVAL_BANNER', 'MOBILE_APP_CONTENT'],
      MOBILE_APP_HOME: ['MOBILE_APP_HOME', 'HOME_TOP', 'APP_HOME_TOP'],
      MOBILE_APP_CONTENT: ['MOBILE_APP_CONTENT', 'HOME_MIDDLE', 'RASI_PALAN_PAGE', 'CALENDAR_PAGE', 'PANCHANGAM_PAGE'],
      MOBILE_APP_BOTTOM: ['MOBILE_APP_BOTTOM', 'HOME_BOTTOM', 'APP_CALENDAR_BOTTOM'],
      WEBSITE_HEADER: ['WEBSITE_HEADER', 'HOME_TOP'],
      WEBSITE_SIDEBAR: ['WEBSITE_SIDEBAR', 'HOME_MIDDLE'],
    };
    const matchPlacements = PLACEMENT_ALIASES[query.placement] ?? PLACEMENT_ALIASES[query.placement.toUpperCase()] ?? [query.placement];

    const today = todayIstDate();
    const res = await db.query(
      `SELECT c.id, c.campaign_name, c.description, c.cta_type, c.cta_destination, c.priority,
              c.status, c.ad_format, c.display_platform, c.selected_placements,
              c.start_date_ist, c.end_date_ist, c.frequency_cap_per_session, c.targeting_json,
              adv.business_name, adv.business_category, adv.district AS advertiser_district,
              cr.public_url AS banner_url, cr.width_px, cr.height_px,
              COALESCE(c.ad_format, cr.ad_format, 'SQUARE') AS resolved_format,
              dcr.public_url AS desktop_banner_url, mcr.public_url AS mobile_banner_url
       FROM mithra_ad_campaigns c
       JOIN mithra_advertisers adv ON adv.id = c.advertiser_id
       JOIN mithra_ad_creatives cr ON cr.id = c.banner_creative_id
       LEFT JOIN mithra_ad_creatives dcr ON dcr.id = c.desktop_banner_id
       LEFT JOIN mithra_ad_creatives mcr ON mcr.id = c.mobile_banner_id
       WHERE c.status IN ('ACTIVE', 'PUBLISHED')
         AND adv.status = 'ACTIVE'
         AND c.start_date_ist <= $1::date
         AND c.end_date_ist >= $1::date
         AND (c.display_platform = 'BOTH' OR c.display_platform = $2)
         AND c.selected_placements && $3::text[]
       ORDER BY c.priority DESC, c.updated_at DESC
       LIMIT 5`,
      [today, query.platform, matchPlacements]
    );

    // Ensure publish/pause changes in Admin Panel reflect immediately with zero stale cache
    reply.header('Cache-Control', 'no-store, max-age=0');
    return ok({ placement: query.placement, platform: query.platform, dateIst: today, campaigns: res.rows });
  });

  app.post('/api/v1/ads/mithra/event', async (req) => {
    const body = parseOrThrow(
      z.object({
        campaignId: z.string().uuid(),
        placementKey: z.string().min(2).max(80),
        eventType: z.enum(['IMPRESSION', 'CLICK', 'WHATSAPP_CLICK', 'CALL_CLICK']),
        platform: z.enum(['WEBSITE', 'ANDROID_APP']),
        anonymousSessionId: z.string().regex(ANONYMOUS_SESSION_REGEX),
      }),
      req.body
    );

    await db.query(
      `INSERT INTO mithra_ad_events (campaign_id, placement_key, event_type, platform, anonymous_session_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [body.campaignId, body.placementKey, body.eventType, body.platform, body.anonymousSessionId]
    );
    return ok({ recorded: true });
  });

  // 3. Anonymous Zero-PII Live Visitor Presence (30s Heartbeat / 90s Active Window)
  app.post(
    '/api/v1/analytics/heartbeat',
    { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (req) => {
      const body = parseOrThrow(
        z.object({
          sessionId: z.string().regex(ANONYMOUS_SESSION_REGEX),
          visitorTokenHash: z.string().min(8).max(128).default('anon_default_hash'),
          platform: z.enum(['WEBSITE', 'ANDROID_APP']).default('WEBSITE'),
          route: z.string().max(160).default('/'),
          pageName: z.string().max(80).default('Home'),
          deviceCategory: z.enum(['MOBILE', 'TABLET', 'DESKTOP']).default('MOBILE'),
          trafficSource: z.string().max(60).default('DIRECT'),
          referrerDomain: z.string().max(120).default(''),
          isReturning: z.boolean().default(false),
          regionName: z.string().max(80).default(''),
          cityName: z.string().max(80).default(''),
        }),
        req.body
      );

      await db.query(
        `INSERT INTO analytics_active_sessions
           (session_id, visitor_token_hash, platform, current_route, current_page_name,
            device_category, traffic_source, referrer_domain, is_returning,
            region_name, city_name, session_started_at, last_heartbeat_at, is_online)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW(),NOW(),TRUE)
         ON CONFLICT (session_id) DO UPDATE SET
           current_route = EXCLUDED.current_route,
           current_page_name = EXCLUDED.current_page_name,
           last_heartbeat_at = NOW(),
           is_online = TRUE`,
        [
          body.sessionId,
          body.visitorTokenHash,
          body.platform,
          body.route,
          body.pageName,
          body.deviceCategory,
          body.trafficSource,
          body.referrerDomain,
          body.isReturning,
          body.regionName,
          body.cityName,
        ]
      );
      return ok({ alive: true });
    }
  );

  app.post(
    '/api/v1/analytics/pageview',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (req) => {
      const body = parseOrThrow(
        z.object({
          sessionId: z.string().regex(ANONYMOUS_SESSION_REGEX),
          platform: z.enum(['WEBSITE', 'ANDROID_APP']).default('WEBSITE'),
          route: z.string().max(160).default('/'),
          pageName: z.string().max(80).default('Home'),
          deviceCategory: z.enum(['MOBILE', 'TABLET', 'DESKTOP']).default('MOBILE'),
          trafficSource: z.string().max(60).default('DIRECT'),
        }),
        req.body
      );

      await db.query(
        `INSERT INTO analytics_page_views (session_id, platform, route_path, page_name, device_category, traffic_source)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [body.sessionId, body.platform, body.route, body.pageName, body.deviceCategory, body.trafficSource]
      );
      return ok({ recorded: true });
    }
  );

  // 4. Dynamic IAB ads.txt & app-ads.txt Serving
  app.get('/ads.txt', async (_req, reply) => {
    const res = await db.query<{ website_ads_txt: string }>(
      `SELECT website_ads_txt FROM ad_privacy_and_sellers_config WHERE id = 1`
    );
    return reply.type('text/plain; charset=utf-8').send(res.rows[0]?.website_ads_txt ?? '');
  });

  app.get('/app-ads.txt', async (_req, reply) => {
    const res = await db.query<{ android_app_ads_txt: string }>(
      `SELECT android_app_ads_txt FROM ad_privacy_and_sellers_config WHERE id = 1`
    );
    return reply.type('text/plain; charset=utf-8').send(res.rows[0]?.android_app_ads_txt ?? '');
  });

  // 5. Verified Razorpay Webhook (HMAC-SHA256 Signature Check — Never Trust Client Payment Flags)
  app.post('/api/v1/payments/webhook/razorpay', async (req) => {
    if (!env.RAZORPAY_WEBHOOK_SECRET) {
      throw new AppError(503, 'PAYMENT_WEBHOOK_NOT_CONFIGURED', 'Payment gateway webhook secret is not configured.');
    }
    const sig = req.headers['x-razorpay-signature'];
    if (typeof sig !== 'string') {
      throw new AppError(400, 'MISSING_SIGNATURE', 'Missing x-razorpay-signature header.');
    }
    const rawPayload = JSON.stringify(req.body ?? {});
    const expected = crypto.createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET).update(rawPayload).digest('hex');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new AppError(401, 'INVALID_WEBHOOK_SIGNATURE', 'Invalid Razorpay webhook signature.');
    }

    const payload = parseOrThrow(
      z.object({
        event: z.string(),
        payload: z.object({
          payment: z.object({
            entity: z.object({
              id: z.string(),
              order_id: z.string(),
              status: z.string(),
              method: z.string().optional(),
            }),
          }),
        }),
      }),
      req.body
    );

    const entity = payload.payload.payment.entity;
    const mappedStatus =
      entity.status === 'captured' ? 'SUCCESS' : entity.status === 'refunded' ? 'REFUNDED' : 'FAILED';

    await db.query(
      `UPDATE payment_records_legal_archive
       SET gateway_payment_id = $1, status = $2, payment_method = COALESCE($3, payment_method),
           webhook_verified_at = NOW()
       WHERE gateway_order_id = $4`,
      [entity.id, mappedStatus, entity.method?.toUpperCase() ?? null, entity.order_id]
    );

    return ok({ verified: true, orderId: entity.order_id, status: mappedStatus });
  });
}
