import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DatabaseClient } from '../db/pool.js';
import {
  bumpContentVersion,
  type createAuthGuards,
  writeAdminAuditLog,
} from '../middleware/auth.js';
import { addUtcDays } from '../services/rollingScheduler.js';
import { AppError, isoDateSchema, ok, parseOrThrow, todayIstDate } from '../utils/http.js';

const ACTION_TYPES = ['EXTERNAL_URL', 'PLAY_STORE', 'APP_LINK', 'INTERNAL_ROUTE'] as const;
type ServiceActionType = (typeof ACTION_TYPES)[number];

/**
 * Verified Public User Website / Android App Internal Routes (from apps/user-web/src/App.tsx).
 * Strictly excludes ALL Admin Panel routes (e.g. /biodata-pdf, /dashboard, /admin/*, /api/*).
 */
export const PUBLIC_INTERNAL_ROUTES = [
  { path: '/premium/biodata', labelTa: 'திருமண பயோடேட்டா (Biodata PDF)', labelEn: 'Matrimonial Biodata Studio' },
  { path: '/calendar', labelTa: 'தமிழ் காலண்டர்', labelEn: 'Monthly Tamil Calendar' },
  { path: '/panchangam', labelTa: 'இன்றைய பஞ்சாங்கம்', labelEn: 'Daily Panchangam' },
  { path: '/horoscope', labelTa: 'ராசி பலன்கள்', labelEn: 'Rasi Palan (12 Signs)' },
  { path: '/nakshatra', labelTa: 'நட்சத்திர பலன்கள்', labelEn: 'Nakshatra Palan (27 Stars)' },
  { path: '/muhurtham', labelTa: 'சுப முகூர்த்தம்', labelEn: 'Subha Muhurtham Dates' },
  { path: '/festivals', labelTa: 'பண்டிகைகள்', labelEn: 'Tamil Festivals' },
  { path: '/vratham', labelTa: 'விரத நாட்கள்', labelEn: 'Vratham & Fasting Days' },
  { path: '/gochara', labelTa: 'கோச்சார பலன்', labelEn: 'Gochara Planetary Transits' },
  { path: '/astrologers', labelTa: 'ஜோதிடர்கள்', labelEn: 'Astrologers Directory' },
  { path: '/services', labelTa: 'ஜோதிட கணக்குகள்', labelEn: 'Astrology Tools & Jathagam' },
  { path: '/temples', labelTa: 'கோவில்கள்', labelEn: 'Tamil Temples Guide' },
  { path: '/premium', labelTa: 'பிரீமியம் சேவைகள்', labelEn: 'Premium Services Hub' },
  { path: '/premium/daily-horoscope', labelTa: 'தினசரி சிறப்பு ஜோதிடம்', labelEn: 'Personalized Daily Horoscope' },
  { path: '/holidays', labelTa: 'விடுமுறை நாட்கள்', labelEn: 'Government Holidays' },
] as const;

const ALLOWED_PUBLIC_INTERNAL_PATHS = new Set<string>(PUBLIC_INTERNAL_ROUTES.map((r) => r.path));

/**
 * Strict Link & Access Safety Validator:
 * - Never allows Admin Panel URLs, credentials in URLs, javascript:/data:/http:, or internal endpoints.
 * - Allows NULL / empty string (unconfigured card).
 * - Enforces explicit public route allowlist for INTERNAL_ROUTE (blocks /biodata-pdf, /admin*, /api*, etc.).
 * - Enforces HTTPS for external URLs (and market:// only for PLAY_STORE / APP_LINK).
 */
export function validatePublicServiceUrl(
  rawUrl: string | null | undefined,
  actionType: ServiceActionType
): string | null {
  if (rawUrl === null || rawUrl === undefined) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (actionType === 'INTERNAL_ROUTE') {
    if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
      throw new AppError(400, 'INVALID_SERVICE_URL', 'Internal routes must start with a single leading slash (e.g. /premium/biodata).');
    }
    const lower = trimmed.toLowerCase();
    if (
      lower.startsWith('/admin') ||
      lower.startsWith('/api') ||
      lower.startsWith('/internal') ||
      lower === '/biodata-pdf' ||
      lower.startsWith('/biodata-pdf/') ||
      lower.includes('..')
    ) {
      throw new AppError(400, 'UNSAFE_SERVICE_URL', 'Admin or internal backend paths are strictly prohibited in public service cards.');
    }
    if (!ALLOWED_PUBLIC_INTERNAL_PATHS.has(trimmed)) {
      throw new AppError(
        400,
        'INVALID_INTERNAL_ROUTE',
        `Unknown or non-public internal route "${trimmed}". Please select an approved public application page.`
      );
    }
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AppError(400, 'INVALID_SERVICE_URL', 'Destination URL must be a valid HTTPS URL.');
  }

  const proto = parsed.protocol.toLowerCase();
  const allowedProtos =
    actionType === 'PLAY_STORE' || actionType === 'APP_LINK' ? ['https:', 'market:'] : ['https:'];
  if (!allowedProtos.includes(proto)) {
    throw new AppError(
      400,
      'UNSAFE_SERVICE_URL',
      `Only ${allowedProtos.join(' or ')} destination URLs are permitted for public service cards.`
    );
  }

  if (parsed.username || parsed.password) {
    throw new AppError(400, 'UNSAFE_SERVICE_URL', 'Credentials embedded in URLs are strictly prohibited.');
  }

  const host = parsed.hostname.toLowerCase();
  const pathLower = parsed.pathname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host.startsWith('admin.') ||
    parsed.port === '5174' ||
    pathLower === '/admin' ||
    pathLower.startsWith('/admin/')
  ) {
    throw new AppError(
      400,
      'ADMIN_URL_PROHIBITED',
      'Admin Panel or private local URLs cannot be configured on public Home Page service cards.'
    );
  }

  return parsed.toString();
}

function validateServiceImageUrl(rawUrl: string | null | undefined): string | null {
  if (rawUrl === null || rawUrl === undefined) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  // Allow our own backend uploaded-media endpoint
  if (/^\/api\/v1\/public\/home-services\/media\/[0-9a-f-]{36}$/i.test(trimmed)) {
    return trimmed;
  }
  // Allow explicit Admin-configured HTTPS image URL (non-admin, no credentials)
  return validatePublicServiceUrl(trimmed, 'EXTERNAL_URL');
}

function verifyImageMagicBytes(buf: Buffer, mimeType: string): boolean {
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

function mapPublicCard(row: Record<string, unknown>) {
  const comingSoon = Boolean(row.coming_soon);
  return {
    id: String(row.id),
    slug: String(row.slug),
    titleTa: String(row.title_ta),
    titleEn: String(row.title_en),
    descriptionTa: String(row.description_ta),
    descriptionEn: String(row.description_en),
    buttonTextTa: String(row.button_text_ta),
    buttonTextEn: String(row.button_text_en),
    // Never expose destination URL on Coming Soon cards
    destinationUrl: comingSoon ? null : (row.destination_url ? String(row.destination_url) : null),
    actionType: String(row.action_type),
    iconKey: String(row.icon_key ?? 'custom'),
    imageUrl: row.image_url
      ? String(row.image_url)
      : row.image_media_id
        ? `/api/v1/public/home-services/media/${String(row.image_media_id)}`
        : null,
    displayOrder: Number(row.display_order ?? 1),
    comingSoon,
  };
}

function mapAdminCard(row: Record<string, unknown>) {
  return {
    ...mapPublicCard(row),
    destinationUrl: row.destination_url ? String(row.destination_url) : null,
    imageMediaId: row.image_media_id ? String(row.image_media_id) : null,
    isEnabled: Boolean(row.is_enabled),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const createServiceSchema = z.object({
  slug: z
    .string()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain lowercase letters, numbers, or hyphens only')
    .optional(),
  titleTa: z.string().min(1).max(120),
  titleEn: z.string().min(1).max(120),
  descriptionTa: z.string().min(1).max(300),
  descriptionEn: z.string().min(1).max(300),
  buttonTextTa: z.string().min(1).max(60),
  buttonTextEn: z.string().min(1).max(60),
  destinationUrl: z.string().max(500).nullable().optional(),
  actionType: z.enum(ACTION_TYPES).default('EXTERNAL_URL'),
  iconKey: z.string().min(1).max(40).default('custom'),
  imageMediaId: z.string().uuid().nullable().optional(),
  imageUrl: z.string().max(500).nullable().optional(),
  displayOrder: z.coerce.number().int().min(1).max(999).default(10),
  isEnabled: z.boolean().default(true),
  comingSoon: z.boolean().default(false),
});

const updateServiceSchema = createServiceSchema.partial();

export function registerHomeServicesRoutes(
  app: FastifyInstance,
  db: DatabaseClient,
  guards: ReturnType<typeof createAuthGuards>
) {
  // ==========================================================================
  // 1. PUBLIC ENDPOINTS (Active Service Cards, Uploaded Media & Click Tracking)
  // ==========================================================================

  app.get('/api/v1/public/home-services', async () => {
    const res = await db.query(
      `SELECT id, slug, title_ta, title_en, description_ta, description_en,
              button_text_ta, button_text_en, destination_url, action_type,
              icon_key, image_media_id, image_url, display_order, coming_soon
       FROM home_page_services
       WHERE is_enabled = TRUE
       ORDER BY display_order ASC, created_at ASC`
    );
    return ok({
      items: res.rows.map(mapPublicCard),
    });
  });

  app.get('/api/v1/public/home-services/media/:mediaId', async (req, reply) => {
    const { mediaId } = parseOrThrow(z.object({ mediaId: z.string().uuid() }), req.params);
    const res = await db.query<{ mime_type: string; data: Buffer }>(
      `SELECT mime_type, data FROM home_service_media WHERE id = $1 LIMIT 1`,
      [mediaId]
    );
    const row = res.rows[0];
    if (!row) {
      throw new AppError(404, 'MEDIA_NOT_FOUND', 'Service card image not found.');
    }
    return reply
      .header('Content-Type', row.mime_type)
      .header('X-Content-Type-Options', 'nosniff')
      .header('Cache-Control', 'public, max-age=31536000, immutable')
      .send(row.data);
  });

  app.post('/api/v1/public/home-services/:id/click', async (req) => {
    const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
    const body = parseOrThrow(
      z.object({
        anonymousSessionId: z
          .string()
          .max(80)
          .regex(/^[a-zA-Z0-9_-]+$/)
          .optional(),
        platform: z.enum(['WEBSITE', 'ANDROID_APP']).optional(),
      }),
      req.body ?? {}
    );

    const svcRes = await db.query<{
      id: string;
      action_type: string;
      destination_url: string | null;
      coming_soon: boolean;
      is_enabled: boolean;
    }>(
      `SELECT id, action_type, destination_url, coming_soon, is_enabled
       FROM home_page_services WHERE id = $1 LIMIT 1`,
      [id]
    );
    const svc = svcRes.rows[0];
    if (!svc || !svc.is_enabled) {
      throw new AppError(404, 'SERVICE_NOT_FOUND', 'Active Home Page service not found.');
    }

    // STRICT RULE: Do not count a click if destination is unconfigured/invalid or Coming Soon is enabled
    if (svc.coming_soon || !svc.destination_url) {
      return ok({
        recorded: false,
        deduplicated: false,
        reason: svc.coming_soon ? 'COMING_SOON' : 'DESTINATION_NOT_CONFIGURED',
        serviceId: svc.id,
      });
    }

    const headerSession = req.headers['x-mithra-session-id'];
    const rawSession =
      body.anonymousSessionId ||
      (typeof headerSession === 'string' && /^[a-zA-Z0-9_-]{4,80}$/.test(headerSession)
        ? headerSession
        : null);

    const headerPlat = String(req.headers['x-vaishyu-platform'] || req.headers['x-mithra-platform'] || '').toUpperCase();
    const platform: 'WEBSITE' | 'ANDROID_APP' =
      body.platform ?? (headerPlat === 'ANDROID_APP' ? 'ANDROID_APP' : 'WEBSITE');

    // Short-window accidental duplicate click guard (5 seconds per service + anonymous session)
    if (rawSession) {
      const recent = await db.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt
         FROM home_service_clicks
         WHERE service_id = $1
           AND anonymous_session_id = $2
           AND clicked_at >= NOW() - INTERVAL '5 seconds'`,
        [svc.id, rawSession]
      );
      if (Number(recent.rows[0]?.cnt ?? 0) > 0) {
        return ok({ recorded: false, deduplicated: true, serviceId: svc.id });
      }
    }

    const effectiveAction = svc.action_type;
    const todayIst = todayIstDate();

    const ins = await db.query<{ id: string; clicked_at: string }>(
      `INSERT INTO home_service_clicks
         (service_id, clicked_date_ist, action_type, platform, anonymous_session_id)
       VALUES ($1, $2::date, $3, $4, $5)
       RETURNING id, clicked_at`,
      [svc.id, todayIst, effectiveAction, platform, rawSession]
    );

    return ok({
      recorded: true,
      deduplicated: false,
      clickId: ins.rows[0].id,
      serviceId: svc.id,
      actionType: effectiveAction,
      clickedDateIst: todayIst,
    });
  });

  // ==========================================================================
  // 2. ADMIN PANEL MANAGEMENT & ANALYTICS ENDPOINTS (Strictly RBAC-Protected)
  // ==========================================================================

  app.get(
    '/api/v1/admin/home-services',
    { preHandler: guards.requireStaffPermission('settings', 'view') },
    async () => {
      const res = await db.query(
        `SELECT * FROM home_page_services ORDER BY display_order ASC, created_at ASC`
      );
      return ok({
        items: res.rows.map(mapAdminCard),
        internalRoutes: PUBLIC_INTERNAL_ROUTES,
      });
    }
  );

  app.post(
    '/api/v1/admin/home-services/upload-image',
    {
      preHandler: guards.requireStaffPermission('settings', 'edit'),
      bodyLimit: 3 * 1024 * 1024, // 3 MB JSON limit for base64 of <=1.5 MB image
    },
    async (req) => {
      const body = parseOrThrow(
        z.object({
          fileName: z.string().min(1).max(160),
          mimeType: z.enum(['image/png', 'image/jpeg', 'image/webp']),
          base64Data: z.string().min(16).max(2_400_000),
        }),
        req.body
      );

      const cleaned = body.base64Data.replace(/^data:image\/[a-zA-Z+]+;base64,/, '').trim();
      const buf = Buffer.from(cleaned, 'base64');
      if (buf.length === 0 || buf.length > 1_572_864) {
        throw new AppError(400, 'INVALID_IMAGE_SIZE', 'Uploaded image must be between 1 byte and 1.5 MB.');
      }
      if (!verifyImageMagicBytes(buf, body.mimeType)) {
        throw new AppError(
          400,
          'INVALID_IMAGE_FORMAT',
          `File bytes do not match declared MIME type (${body.mimeType}). Only PNG, JPEG, and WebP images are accepted.`
        );
      }

      const safeName = body.fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
      const ins = await db.query<{ id: string }>(
        `INSERT INTO home_service_media (mime_type, byte_size, file_name, data, uploaded_by_staff_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [body.mimeType, buf.length, safeName, buf, req.staffAuth!.staffId]
      );
      const mediaId = ins.rows[0].id;
      const imageUrl = `/api/v1/public/home-services/media/${mediaId}`;

      await writeAdminAuditLog(
        db,
        req.staffAuth!,
        'settings',
        'UPLOAD_HOME_SERVICE_IMAGE',
        `Uploaded service card image ${safeName} (${buf.length} bytes)`
      );

      return ok({ mediaId, imageUrl, mimeType: body.mimeType, byteSize: buf.length });
    }
  );

  app.post(
    '/api/v1/admin/home-services',
    { preHandler: guards.requireStaffPermission('settings', 'edit') },
    async (req, reply) => {
      const body = parseOrThrow(createServiceSchema, req.body);
      const safeDest = validatePublicServiceUrl(body.destinationUrl, body.actionType);
      const safeImg = validateServiceImageUrl(body.imageUrl);
      const slug =
        body.slug ||
        body.titleEn
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 48) +
          '-' +
          Math.random().toString(36).slice(2, 6);

      const created = await db.withTransaction(async (tx) => {
        const res = await tx.query(
          `INSERT INTO home_page_services
             (slug, title_ta, title_en, description_ta, description_en,
              button_text_ta, button_text_en, destination_url, action_type,
              icon_key, image_media_id, image_url, display_order,
              is_enabled, coming_soon, updated_by_staff_id)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
           RETURNING *`,
          [
            slug,
            body.titleTa,
            body.titleEn,
            body.descriptionTa,
            body.descriptionEn,
            body.buttonTextTa,
            body.buttonTextEn,
            safeDest,
            body.actionType,
            body.iconKey,
            body.imageMediaId ?? null,
            safeImg ?? (body.imageMediaId ? `/api/v1/public/home-services/media/${body.imageMediaId}` : null),
            body.displayOrder,
            body.isEnabled,
            body.comingSoon,
            req.staffAuth!.staffId,
          ]
        );
        const contentVersion = await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(
          tx,
          req.staffAuth!,
          'settings',
          'CREATE_HOME_SERVICE',
          `Created Home Page service card "${body.titleEn}" (${slug})`
        );
        return { item: mapAdminCard(res.rows[0]), contentVersion };
      });
      return reply.code(201).send(ok(created));
    }
  );

  app.put(
    '/api/v1/admin/home-services/:id',
    { preHandler: guards.requireStaffPermission('settings', 'edit') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      const body = parseOrThrow(updateServiceSchema, req.body);

      const existingRes = await db.query(`SELECT * FROM home_page_services WHERE id = $1 LIMIT 1`, [id]);
      const existing = existingRes.rows[0];
      if (!existing) {
        throw new AppError(404, 'SERVICE_NOT_FOUND', `Home Page service ${id} not found.`);
      }

      const nextActionType = (body.actionType ?? String(existing.action_type)) as ServiceActionType;
      const nextDestUrl =
        body.destinationUrl !== undefined
          ? validatePublicServiceUrl(body.destinationUrl, nextActionType)
          : (existing.destination_url as string | null);

      let nextMediaId =
        body.imageMediaId !== undefined ? body.imageMediaId : (existing.image_media_id as string | null);
      let nextImageUrl =
        body.imageUrl !== undefined
          ? validateServiceImageUrl(body.imageUrl)
          : (existing.image_url as string | null);
      if (body.imageMediaId && !body.imageUrl) {
        nextImageUrl = `/api/v1/public/home-services/media/${body.imageMediaId}`;
      }
      if (body.imageUrl === null && body.imageMediaId === undefined) {
        nextMediaId = null;
      }

      const updated = await db.withTransaction(async (tx) => {
        const res = await tx.query(
          `UPDATE home_page_services
           SET title_ta = $2,
               title_en = $3,
               description_ta = $4,
               description_en = $5,
               button_text_ta = $6,
               button_text_en = $7,
               destination_url = $8,
               action_type = $9,
               icon_key = $10,
               image_media_id = $11,
               image_url = $12,
               display_order = $13,
               is_enabled = $14,
               coming_soon = $15,
               updated_by_staff_id = $16,
               updated_at = NOW()
           WHERE id = $1
           RETURNING *`,
          [
            id,
            body.titleTa ?? existing.title_ta,
            body.titleEn ?? existing.title_en,
            body.descriptionTa ?? existing.description_ta,
            body.descriptionEn ?? existing.description_en,
            body.buttonTextTa ?? existing.button_text_ta,
            body.buttonTextEn ?? existing.button_text_en,
            nextDestUrl,
            nextActionType,
            body.iconKey ?? existing.icon_key,
            nextMediaId,
            nextImageUrl,
            body.displayOrder ?? existing.display_order,
            body.isEnabled !== undefined ? body.isEnabled : existing.is_enabled,
            body.comingSoon !== undefined ? body.comingSoon : existing.coming_soon,
            req.staffAuth!.staffId,
          ]
        );
        const contentVersion = await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(
          tx,
          req.staffAuth!,
          'settings',
          'UPDATE_HOME_SERVICE',
          `Updated Home Page service card "${String(res.rows[0].title_en)}"`
        );
        return { item: mapAdminCard(res.rows[0]), contentVersion };
      });
      return ok(updated);
    }
  );

  app.post(
    '/api/v1/admin/home-services/reorder',
    { preHandler: guards.requireStaffPermission('settings', 'edit') },
    async (req) => {
      const body = parseOrThrow(
        z.object({
          orders: z
            .array(z.object({ id: z.string().uuid(), displayOrder: z.coerce.number().int().min(1).max(999) }))
            .min(1)
            .max(50),
        }),
        req.body
      );

      const contentVersion = await db.withTransaction(async (tx) => {
        for (const item of body.orders) {
          await tx.query(
            `UPDATE home_page_services SET display_order = $2, updated_by_staff_id = $3, updated_at = NOW() WHERE id = $1`,
            [item.id, item.displayOrder, req.staffAuth!.staffId]
          );
        }
        const ver = await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(
          tx,
          req.staffAuth!,
          'settings',
          'REORDER_HOME_SERVICES',
          `Updated display order for ${body.orders.length} Home Page service cards`
        );
        return ver;
      });
      return ok({ updated: body.orders.length, contentVersion });
    }
  );

  app.delete(
    '/api/v1/admin/home-services/:id',
    { preHandler: guards.requireStaffPermission('settings', 'edit') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      const deleted = await db.withTransaction(async (tx) => {
        const res = await tx.query<{ id: string; title_en: string }>(
          `DELETE FROM home_page_services WHERE id = $1 RETURNING id, title_en`,
          [id]
        );
        if (!res.rows[0]) {
          throw new AppError(404, 'SERVICE_NOT_FOUND', `Home Page service ${id} not found.`);
        }
        const contentVersion = await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(
          tx,
          req.staffAuth!,
          'settings',
          'DELETE_HOME_SERVICE',
          `Deleted Home Page service card "${res.rows[0].title_en}"`
        );
        return { deletedId: res.rows[0].id, contentVersion };
      });
      return ok(deleted);
    }
  );

  app.get(
    '/api/v1/admin/home-services/analytics',
    { preHandler: guards.requireStaffPermission('settings', 'view') },
    async (req) => {
      const q = parseOrThrow(
        z.object({
          fromDate: isoDateSchema.optional(),
          toDate: isoDateSchema.optional(),
          platform: z.enum(['ALL', 'WEBSITE', 'ANDROID_APP']).default('ALL'),
        }),
        req.query
      );

      const todayIst = todayIstDate();
      const yesterdayIst = addUtcDays(todayIst, -1);
      const last7StartIst = addUtcDays(todayIst, -6);
      const monthStartIst = `${todayIst.slice(0, 7)}-01`;
      const hasCustomRange = Boolean(q.fromDate && q.toDate);
      const rangeStart = q.fromDate ?? monthStartIst;
      const rangeEnd = q.toDate ?? todayIst;

      const platFilter = q.platform === 'ALL' ? null : q.platform;

      const [summaryRes, perServiceRes] = await Promise.all([
        db.query<{
          today_clicks: string;
          today_sessions: string;
          yesterday_clicks: string;
          yesterday_sessions: string;
          last7_clicks: string;
          last7_sessions: string;
          month_clicks: string;
          month_sessions: string;
          total_clicks: string;
          total_sessions: string;
          range_clicks: string;
          range_sessions: string;
        }>(
          `SELECT
             COUNT(*) FILTER (WHERE clicked_date_ist = $1::date)::text AS today_clicks,
             COUNT(DISTINCT anonymous_session_id) FILTER (WHERE clicked_date_ist = $1::date)::text AS today_sessions,
             COUNT(*) FILTER (WHERE clicked_date_ist = $2::date)::text AS yesterday_clicks,
             COUNT(DISTINCT anonymous_session_id) FILTER (WHERE clicked_date_ist = $2::date)::text AS yesterday_sessions,
             COUNT(*) FILTER (WHERE clicked_date_ist >= $3::date AND clicked_date_ist <= $1::date)::text AS last7_clicks,
             COUNT(DISTINCT anonymous_session_id) FILTER (WHERE clicked_date_ist >= $3::date AND clicked_date_ist <= $1::date)::text AS last7_sessions,
             COUNT(*) FILTER (WHERE clicked_date_ist >= $4::date AND clicked_date_ist <= $1::date)::text AS month_clicks,
             COUNT(DISTINCT anonymous_session_id) FILTER (WHERE clicked_date_ist >= $4::date AND clicked_date_ist <= $1::date)::text AS month_sessions,
             COUNT(*)::text AS total_clicks,
             COUNT(DISTINCT anonymous_session_id)::text AS total_sessions,
             COUNT(*) FILTER (WHERE clicked_date_ist >= $5::date AND clicked_date_ist <= $6::date)::text AS range_clicks,
             COUNT(DISTINCT anonymous_session_id) FILTER (WHERE clicked_date_ist >= $5::date AND clicked_date_ist <= $6::date)::text AS range_sessions
           FROM home_service_clicks
           WHERE ($7::text IS NULL OR platform = $7::text)`,
          [todayIst, yesterdayIst, last7StartIst, monthStartIst, rangeStart, rangeEnd, platFilter]
        ),
        db.query<{
          service_id: string;
          slug: string;
          title_ta: string;
          title_en: string;
          is_enabled: boolean;
          coming_soon: boolean;
          display_order: number;
          today_clicks: string;
          today_sessions: string;
          yesterday_clicks: string;
          yesterday_sessions: string;
          last7_clicks: string;
          last7_sessions: string;
          month_clicks: string;
          month_sessions: string;
          total_clicks: string;
          total_sessions: string;
          range_clicks: string;
          range_sessions: string;
        }>(
          `SELECT
             s.id AS service_id,
             s.slug,
             s.title_ta,
             s.title_en,
             s.is_enabled,
             s.coming_soon,
             s.display_order,
             COUNT(c.id) FILTER (WHERE c.clicked_date_ist = $1::date)::text AS today_clicks,
             COUNT(DISTINCT c.anonymous_session_id) FILTER (WHERE c.clicked_date_ist = $1::date)::text AS today_sessions,
             COUNT(c.id) FILTER (WHERE c.clicked_date_ist = $2::date)::text AS yesterday_clicks,
             COUNT(DISTINCT c.anonymous_session_id) FILTER (WHERE c.clicked_date_ist = $2::date)::text AS yesterday_sessions,
             COUNT(c.id) FILTER (WHERE c.clicked_date_ist >= $3::date AND c.clicked_date_ist <= $1::date)::text AS last7_clicks,
             COUNT(DISTINCT c.anonymous_session_id) FILTER (WHERE c.clicked_date_ist >= $3::date AND c.clicked_date_ist <= $1::date)::text AS last7_sessions,
             COUNT(c.id) FILTER (WHERE c.clicked_date_ist >= $4::date AND c.clicked_date_ist <= $1::date)::text AS month_clicks,
             COUNT(DISTINCT c.anonymous_session_id) FILTER (WHERE c.clicked_date_ist >= $4::date AND c.clicked_date_ist <= $1::date)::text AS month_sessions,
             COUNT(c.id)::text AS total_clicks,
             COUNT(DISTINCT c.anonymous_session_id)::text AS total_sessions,
             COUNT(c.id) FILTER (WHERE c.clicked_date_ist >= $5::date AND c.clicked_date_ist <= $6::date)::text AS range_clicks,
             COUNT(DISTINCT c.anonymous_session_id) FILTER (WHERE c.clicked_date_ist >= $5::date AND c.clicked_date_ist <= $6::date)::text AS range_sessions
           FROM home_page_services s
           LEFT JOIN home_service_clicks c
             ON c.service_id = s.id AND ($7::text IS NULL OR c.platform = $7::text)
           GROUP BY s.id
           ORDER BY s.display_order ASC, s.created_at ASC`,
          [todayIst, yesterdayIst, last7StartIst, monthStartIst, rangeStart, rangeEnd, platFilter]
        ),
      ]);

      const sm = summaryRes.rows[0];
      return ok({
        timezone: 'Asia/Kolkata',
        referenceDateIst: todayIst,
        platform: q.platform,
        metricNote:
          'Total Clicks counts all deduplicated (>5s) card clicks; Unique Anonymous Sessions counts distinct privacy-safe session tokens (not unique users).',
        summary: {
          today: { totalClicks: Number(sm?.today_clicks ?? 0), uniqueAnonymousSessions: Number(sm?.today_sessions ?? 0) },
          yesterday: {
            totalClicks: Number(sm?.yesterday_clicks ?? 0),
            uniqueAnonymousSessions: Number(sm?.yesterday_sessions ?? 0),
          },
          last7Days: {
            totalClicks: Number(sm?.last7_clicks ?? 0),
            uniqueAnonymousSessions: Number(sm?.last7_sessions ?? 0),
          },
          thisMonth: {
            totalClicks: Number(sm?.month_clicks ?? 0),
            uniqueAnonymousSessions: Number(sm?.month_sessions ?? 0),
          },
          total: { totalClicks: Number(sm?.total_clicks ?? 0), uniqueAnonymousSessions: Number(sm?.total_sessions ?? 0) },
          ...(hasCustomRange
            ? {
                customRange: {
                  fromDate: rangeStart,
                  toDate: rangeEnd,
                  totalClicks: Number(sm?.range_clicks ?? 0),
                  uniqueAnonymousSessions: Number(sm?.range_sessions ?? 0),
                },
              }
            : {}),
        },
        perService: perServiceRes.rows.map((r) => ({
          serviceId: r.service_id,
          slug: r.slug,
          titleTa: r.title_ta,
          titleEn: r.title_en,
          isEnabled: Boolean(r.is_enabled),
          comingSoon: Boolean(r.coming_soon),
          displayOrder: Number(r.display_order),
          today: { totalClicks: Number(r.today_clicks), uniqueAnonymousSessions: Number(r.today_sessions) },
          yesterday: { totalClicks: Number(r.yesterday_clicks), uniqueAnonymousSessions: Number(r.yesterday_sessions) },
          last7Days: { totalClicks: Number(r.last7_clicks), uniqueAnonymousSessions: Number(r.last7_sessions) },
          thisMonth: { totalClicks: Number(r.month_clicks), uniqueAnonymousSessions: Number(r.month_sessions) },
          total: { totalClicks: Number(r.total_clicks), uniqueAnonymousSessions: Number(r.total_sessions) },
          customRange: {
            totalClicks: Number(r.range_clicks),
            uniqueAnonymousSessions: Number(r.range_sessions),
          },
        })),
      });
    }
  );
}
