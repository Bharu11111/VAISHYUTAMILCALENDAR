import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DatabaseClient, DbExecutor } from '../db/pool.js';
import {
  bumpContentVersion,
  type createAuthGuards,
  writeAdminAuditLog,
} from '../middleware/auth.js';
import {
  approximateDurationDays,
  computeValidityExpiry,
  type PlanValidityUnit,
  runAstrologerSubscriptionExpirySweep,
} from '../services/astrologerExpiryService.js';
import { AppError, isoDateSchema, ok, parseOrThrow, resolveIstDateRange } from '../utils/http.js';

export const PLAN_FEATURE_KEYS = [
  'HOME_FEATURED_LISTING',
  'TOP_LISTING',
  'MIDDLE_LISTING',
  'BOTTOM_LISTING',
  'DISTRICT_LEVEL_LISTING',
  'CITY_LEVEL_LISTING',
  'STATE_LEVEL_LISTING',
  'PRIORITY_SEARCH_LISTING',
  'PREMIUM_BADGE',
  'VERIFIED_BADGE',
  'MULTI_DISTRICT_SELECTION',
] as const;

export const PLACEMENT_TYPES = [
  'HOME_TOP',
  'HOME_MIDDLE',
  'HOME_BOTTOM',
  'LISTING_TOP',
  'LISTING_FEATURED',
  'STATE_LEVEL',
  'DISTRICT_LEVEL',
  'CITY_LEVEL',
  'CATEGORY_LEVEL',
] as const;

const bilingualSchema = z.object({
  ta: z.string().min(1).max(300),
  en: z.string().min(1).max(300),
});

const validityUnitSchema = z.enum(['HOURS', 'DAYS', 'WEEKS', 'MONTHS', 'CUSTOM']);
const placementTypeSchema = z.enum(PLACEMENT_TYPES);

async function fetchPlanFeaturesMap(db: DbExecutor, planIds?: string[]): Promise<Map<string, Record<string, boolean>>> {
  const res =
    planIds && planIds.length > 0
      ? await db.query<{ plan_id: string; feature_key: string; is_enabled: boolean }>(
          `SELECT plan_id, feature_key, is_enabled FROM astrologer_plan_features WHERE plan_id = ANY($1::text[])`,
          [planIds]
        )
      : await db.query<{ plan_id: string; feature_key: string; is_enabled: boolean }>(
          `SELECT plan_id, feature_key, is_enabled FROM astrologer_plan_features`
        );

  const map = new Map<string, Record<string, boolean>>();
  for (const row of res.rows) {
    if (!map.has(row.plan_id)) {
      const init: Record<string, boolean> = {};
      for (const fk of PLAN_FEATURE_KEYS) init[fk] = false;
      map.set(row.plan_id, init);
    }
    map.get(row.plan_id)![row.feature_key] = Boolean(row.is_enabled);
  }
  return map;
}

function emptyFeatureMap(): Record<string, boolean> {
  const obj: Record<string, boolean> = {};
  for (const fk of PLAN_FEATURE_KEYS) obj[fk] = false;
  return obj;
}

async function upsertPlanFeatures(tx: DbExecutor, planId: string, features: Record<string, boolean>): Promise<void> {
  for (const fk of PLAN_FEATURE_KEYS) {
    const enabled = Boolean(features[fk]);
    await tx.query(
      `INSERT INTO astrologer_plan_features (plan_id, feature_key, is_enabled, updated_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (plan_id, feature_key)
       DO UPDATE SET is_enabled = EXCLUDED.is_enabled, updated_at = NOW()`,
      [planId, fk, enabled]
    );
  }
}

function csvEscape(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function registerAstrologerMarketplaceRoutes(
  app: FastifyInstance,
  db: DatabaseClient,
  guards: ReturnType<typeof createAuthGuards>
) {
  // ==========================================================================
  // 1. PUBLIC DYNAMIC LOCATION MASTER (States -> Districts -> Cities)
  // ==========================================================================
  app.get('/api/v1/marketplace/locations', async (req) => {
    const q = parseOrThrow(
      z.object({
        stateId: z.coerce.number().int().positive().optional(),
        districtId: z.coerce.number().int().positive().optional(),
      }),
      req.query
    );

    const [statesRes, districtsRes, citiesRes] = await Promise.all([
      db.query(`SELECT id, code, name_en, name_ta FROM location_states WHERE is_active = TRUE ORDER BY CASE WHEN code = 'TN' THEN 0 ELSE 1 END, name_en ASC`),
      q.stateId
        ? db.query(
            `SELECT id, state_id, name_en, name_ta FROM location_districts WHERE is_active = TRUE AND state_id = $1 ORDER BY name_en ASC`,
            [q.stateId]
          )
        : db.query(
            `SELECT id, state_id, name_en, name_ta FROM location_districts WHERE is_active = TRUE ORDER BY name_en ASC`
          ),
      q.districtId
        ? db.query(
            `SELECT id, state_id, district_id, name_en, name_ta FROM location_cities WHERE is_active = TRUE AND district_id = $1 ORDER BY name_en ASC`,
            [q.districtId]
          )
        : q.stateId
          ? db.query(
              `SELECT id, state_id, district_id, name_en, name_ta FROM location_cities WHERE is_active = TRUE AND state_id = $1 ORDER BY name_en ASC`,
              [q.stateId]
            )
          : db.query(
              `SELECT id, state_id, district_id, name_en, name_ta FROM location_cities WHERE is_active = TRUE ORDER BY name_en ASC`
            ),
    ]);

    return ok({
      states: statesRes.rows,
      districts: districtsRes.rows,
      cities: citiesRes.rows,
    });
  });

  // ==========================================================================
  // 2. PUBLIC ACTIVE PLANS WITH FULL FEATURE MATRIX
  // ==========================================================================
  app.get('/api/v1/marketplace/plans', async () => {
    const res = await db.query(
      `SELECT p.id, p.tier, p.name, p.description, p.price_inr, p.duration_days,
              p.validity_value, p.validity_unit, p.priority, p.placement,
              p.targeting_scope, p.display_label, p.show_crown, p.max_slots, p.is_available,
              COUNT(s.id) FILTER (WHERE s.subscription_status = 'ACTIVE' AND s.expiry_date > NOW())::int AS active_slots
       FROM astrologer_ad_plans p
       LEFT JOIN astrologer_subscriptions s ON s.plan_id = p.id
       WHERE p.deleted_at IS NULL AND p.is_available = TRUE
       GROUP BY p.id
       ORDER BY p.priority DESC, p.price_inr ASC`
    );
    const featMap = await fetchPlanFeaturesMap(
      db,
      res.rows.map((r) => String(r.id))
    );
    return ok(
      res.rows.map((r) => ({
        ...r,
        features: featMap.get(String(r.id)) ?? emptyFeatureMap(),
      }))
    );
  });

  // ==========================================================================
  // 3. PUBLIC PROFILE DISPLAY SETTINGS
  // ==========================================================================
  app.get('/api/v1/marketplace/profile-settings', async () => {
    const res = await db.query(`SELECT * FROM astrologer_profile_display_settings WHERE id = 1`);
    return ok(res.rows[0] ?? {});
  });

  // ==========================================================================
  // 4. PUBLIC MARKETPLACE DISPLAY (Home Slots + Directory + Fair Rotation + Strict Location Targeting)
  // ==========================================================================
  app.get('/api/v1/marketplace/listings', async (req) => {
    const q = parseOrThrow(
      z.object({
        placementType: placementTypeSchema.optional(),
        mode: z.enum(['all', 'featured', 'nearby', 'district', 'specialization', 'premium']).default('all'),
        state: z.string().max(80).optional(),
        district: z.string().max(80).optional(),
        city: z.string().max(80).optional(),
        specialization: z.string().max(80).optional(),
        q: z.string().max(100).optional(),
        limit: z.coerce.number().int().min(1).max(60).default(24),
      }),
      req.query
    );

    const [profileCfgRes, marketCfgRes] = await Promise.all([
      db.query<Record<string, unknown>>(`SELECT * FROM astrologer_profile_display_settings WHERE id = 1`),
      db.query<Record<string, unknown>>(`SELECT * FROM astrologer_marketplace_settings WHERE id = 1`),
    ]);
    const profCfg = profileCfgRes.rows[0] ?? {};
    const mktCfg = marketCfgRes.rows[0] ?? {};
    const allowFree = mktCfg.allow_authorized_free_listing !== false;
    const tieBreakMode = String(mktCfg.tie_break_mode ?? 'FAIR_ROTATION');

    // Enforce slot limit if a Home placement slot is requested
    let effectiveLimit = q.limit;
    if (q.placementType === 'HOME_TOP') effectiveLimit = Math.min(effectiveLimit, Number(mktCfg.home_top_limit ?? 4));
    if (q.placementType === 'HOME_MIDDLE') effectiveLimit = Math.min(effectiveLimit, Number(mktCfg.home_middle_limit ?? 4));
    if (q.placementType === 'HOME_BOTTOM') effectiveLimit = Math.min(effectiveLimit, Number(mktCfg.home_bottom_limit ?? 4));

    const params: unknown[] = [];
    const conditions: string[] = [
      `a.verification_status = 'APPROVED'`,
      `a.deleted_at IS NULL`,
      `(
         EXISTS (
           SELECT 1 FROM astrologer_subscriptions s
           WHERE s.astrologer_id = a.id
             AND s.subscription_status = 'ACTIVE'
             AND s.expiry_date > NOW()
         )
         OR (a.ad_status = 'ACTIVE' AND (a.ad_expires_at IS NULL OR a.ad_expires_at > NOW()))
         ${allowFree ? 'OR a.authorized_free_listing = TRUE' : ''}
       )`,
    ];

    // If a specific placement slot (e.g. HOME_TOP / HOME_MIDDLE / HOME_BOTTOM / LISTING_TOP / LISTING_FEATURED) is requested,
    // strictly require an ACTIVE non-expired placement of that type (and if linked to a subscription, that subscription must be ACTIVE!).
    if (q.placementType) {
      params.push(q.placementType);
      conditions.push(`p.placement_type = $${params.length}`);
      conditions.push(`p.status = 'ACTIVE' AND p.start_date <= NOW() AND p.expiry_date > NOW()`);
      conditions.push(`(p.subscription_id IS NULL OR EXISTS (SELECT 1 FROM astrologer_subscriptions ps WHERE ps.id = p.subscription_id AND ps.subscription_status = 'ACTIVE' AND ps.expiry_date > NOW()))`);
    } else if (q.mode === 'featured') {
      conditions.push(`p.placement_type IN ('LISTING_FEATURED','LISTING_TOP','HOME_TOP','HOME_MIDDLE','HOME_BOTTOM')`);
      conditions.push(`p.status = 'ACTIVE' AND p.start_date <= NOW() AND p.expiry_date > NOW()`);
    } else if (q.mode === 'premium') {
      conditions.push(`(a.premium_badge = TRUE OR EXISTS (SELECT 1 FROM astrologer_subscriptions s2 WHERE s2.astrologer_id = a.id AND s2.subscription_status = 'ACTIVE' AND s2.expiry_date > NOW() AND (s2.features_snapshot->>'PREMIUM_BADGE')::boolean = TRUE))`);
    }

    // Strict location targeting: never expose an astrologer outside their assigned placement_locations / targeting rules!
    if (q.district && q.district.trim()) {
      params.push(q.district.trim());
      const pIdx = params.length;
      conditions.push(`(
        (p.id IS NOT NULL AND (
          EXISTS (
            SELECT 1 FROM astrologer_placement_locations pl
            LEFT JOIN location_districts ld ON ld.id = pl.district_id
            LEFT JOIN location_states ls ON ls.id = pl.state_id
            WHERE pl.placement_id = p.id
              AND (
                LOWER(ld.name_en) = LOWER($${pIdx})
                OR (pl.district_id IS NULL AND pl.city_id IS NULL AND pl.state_id IS NOT NULL)
              )
          )
          OR NOT EXISTS (SELECT 1 FROM astrologer_placement_locations pl2 WHERE pl2.placement_id = p.id)
        ))
        OR (p.id IS NULL AND (
          LOWER(a.district) = LOWER($${pIdx})
          OR $${pIdx} = ANY(a.target_locations)
          OR 'Tamil Nadu' = ANY(a.target_locations)
          OR 'All India' = ANY(a.target_locations)
        ))
      )`);
    }

    if (q.city && q.city.trim()) {
      params.push(q.city.trim());
      const pIdx = params.length;
      conditions.push(`(
        LOWER(a.city) = LOWER($${pIdx})
        OR EXISTS (
          SELECT 1 FROM astrologer_placement_locations pl
          JOIN location_cities lc ON lc.id = pl.city_id
          WHERE pl.placement_id = p.id AND LOWER(lc.name_en) = LOWER($${pIdx})
        )
        OR (p.id IS NOT NULL AND EXISTS (
          SELECT 1 FROM astrologer_placement_locations pl
          WHERE pl.placement_id = p.id AND pl.city_id IS NULL
        ))
      )`);
    }

    if (q.state && q.state.trim()) {
      params.push(q.state.trim());
      const pIdx = params.length;
      conditions.push(`(
        LOWER(a.state) = LOWER($${pIdx})
        OR EXISTS (
          SELECT 1 FROM astrologer_placement_locations pl
          JOIN location_states ls ON ls.id = pl.state_id
          WHERE pl.placement_id = p.id AND LOWER(ls.name_en) = LOWER($${pIdx})
        )
      )`);
    }

    if (q.specialization && q.specialization.trim()) {
      params.push(q.specialization.trim());
      const pIdx = params.length;
      conditions.push(`($${pIdx} = ANY(a.services) OR LOWER(COALESCE(p.specialization,'')) = LOWER($${pIdx}))`);
    }

    if (q.q && q.q.trim()) {
      params.push(`%${q.q.trim()}%`);
      const pIdx = params.length;
      conditions.push(`(
        a.name->>'en' ILIKE $${pIdx}
        OR a.name->>'ta' ILIKE $${pIdx}
        OR a.city ILIKE $${pIdx}
        OR a.district ILIKE $${pIdx}
      )`);
    }

    // Fair hourly deterministic rotation bucket for tie-breaking equal priority
    const hourBucket = new Date().toISOString().slice(0, 13);
    params.push(hourBucket);
    const bucketIdx = params.length;

    const tieBreakerSql =
      tieBreakMode === 'EXPERIENCE_DESC'
        ? 'a.experience_years DESC, a.created_at DESC'
        : tieBreakMode === 'NEWEST_FIRST'
          ? 'a.created_at DESC'
          : `md5(a.id::text || $${bucketIdx}) ASC`;

    params.push(effectiveLimit);
    const limitIdx = params.length;

    const joinSql = q.placementType || q.mode === 'featured'
      ? `INNER JOIN astrologer_placements p ON p.astrologer_id = a.id AND p.status = 'ACTIVE' AND p.start_date <= NOW() AND p.expiry_date > NOW()`
      : `LEFT JOIN LATERAL (
           SELECT p2.*
           FROM astrologer_placements p2
           WHERE p2.astrologer_id = a.id
             AND p2.status = 'ACTIVE'
             AND p2.start_date <= NOW()
             AND p2.expiry_date > NOW()
             AND (p2.subscription_id IS NULL OR EXISTS (SELECT 1 FROM astrologer_subscriptions ps WHERE ps.id = p2.subscription_id AND ps.subscription_status = 'ACTIVE' AND ps.expiry_date > NOW()))
           ORDER BY p2.display_priority DESC, p2.created_at DESC
           LIMIT 1
         ) p ON TRUE`;

    const sql = `
      SELECT DISTINCT ON (a.id, effective_priority, tie_sort)
        a.id, a.name,
        COALESCE(a.photo_url, CASE WHEN a.photo_media_id IS NOT NULL THEN '/api/v1/astrologers/media/' || a.photo_media_id::text ELSE NULL END) AS photo_url,
        a.initials, a.mobile, a.whatsapp, a.state, a.district, a.city,
        a.qualification, a.experience_years, a.services, a.languages, a.about,
        a.verification_status, a.ad_plan_id, a.ad_status, a.authorized_free_listing,
        a.premium_badge, a.target_scope, a.target_locations,
        p.id AS placement_id, p.placement_type, p.display_priority AS placement_priority,
        p.expiry_date AS placement_expiry, p.specialization AS placement_specialization,
        COALESCE(p.display_priority, COALESCE(ap.priority, 10)) AS effective_priority,
        ${tieBreakMode === 'FAIR_ROTATION' ? `md5(a.id::text || $${bucketIdx})` : `a.id::text`} AS tie_sort,
        ap.tier AS plan_tier, ap.name AS plan_name, ap.display_label AS plan_label, ap.show_crown,
        (
          SELECT s.features_snapshot
          FROM astrologer_subscriptions s
          WHERE s.astrologer_id = a.id AND s.subscription_status = 'ACTIVE' AND s.expiry_date > NOW()
          ORDER BY s.expiry_date DESC LIMIT 1
        ) AS active_features
      FROM astrologers a
      ${joinSql}
      LEFT JOIN astrologer_ad_plans ap ON ap.id = a.ad_plan_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY effective_priority DESC, tie_sort ASC, a.id ASC
      LIMIT $${limitIdx}
    `;

    // Wrap so outer order applies exact tieBreaker cleanly
    const finalRes = await db.query<Record<string, unknown>>(
      `SELECT * FROM (${sql}) sub ORDER BY sub.effective_priority DESC, ${
        tieBreakMode === 'EXPERIENCE_DESC'
          ? 'sub.experience_years DESC'
          : tieBreakMode === 'NEWEST_FIRST'
            ? 'sub.id DESC'
            : 'sub.tie_sort ASC'
      }`,
      params
    );

    // Apply Admin-configured Public Profile Field Visibility (never exposes remarks/docs)
    const items = finalRes.rows.map((r) => {
      const feats = (r.active_features ?? {}) as Record<string, boolean>;
      const isPrem = Boolean(r.premium_badge) || Boolean(feats.PREMIUM_BADGE) || Boolean(r.show_crown);
      return {
        id: r.id,
        name: profCfg.show_full_name === false ? { ta: 'சரிபார்க்கப்பட்ட ஜோதிடர்', en: 'Verified Astrologer' } : r.name,
        photoUrl: profCfg.show_photo === false ? null : r.photo_url,
        initials: r.initials,
        mobile: profCfg.show_contact_number === false ? null : r.mobile,
        whatsapp: profCfg.show_whatsapp === false ? null : r.whatsapp,
        state: profCfg.show_state === false ? null : r.state,
        district: profCfg.show_district === false ? null : r.district,
        city: profCfg.show_city === false ? null : r.city,
        qualification: profCfg.show_education === false ? null : r.qualification,
        experienceYears: profCfg.show_experience === false ? null : r.experience_years,
        services: profCfg.show_specialization === false ? [] : r.services,
        languages: profCfg.show_languages === false ? [] : r.languages,
        about: profCfg.show_about === false ? null : r.about,
        showVerificationBadge: profCfg.show_verification_badge !== false && r.verification_status === 'APPROVED',
        showPremiumBadge: profCfg.show_premium_badge !== false && isPrem,
        placementId: r.placement_id ?? null,
        placementType: r.placement_type ?? null,
        effectivePriority: Number(r.effective_priority ?? 10),
        planTier: r.plan_tier ?? null,
        planLabel: r.plan_label ?? null,
        targetLocations: r.target_locations ?? [],
      };
    });

    // Lightweight placement impression increment (non-blocking)
    const placementIds = items.map((i) => i.placementId).filter(Boolean) as string[];
    if (placementIds.length > 0) {
      void db
        .query(`UPDATE astrologer_placements SET impressions = impressions + 1 WHERE id = ANY($1::uuid[])`, [placementIds])
        .catch(() => {});
    }

    return ok({
      tieBreakMode,
      profileSettings: profCfg,
      items,
    });
  });

  // ==========================================================================
  // 5. ADMIN — A. VERIFICATION MANAGEMENT (Approve / Reject / Suspend / Reactivate / Soft Delete / History)
  // ==========================================================================
  app.get(
    '/api/v1/admin/marketplace/astrologers',
    { preHandler: guards.requireStaffPermission('astrologers', 'view') },
    async (req) => {
      const q = parseOrThrow(
        z.object({
          status: z.enum(['ALL', 'PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED']).default('ALL'),
          district: z.string().max(80).optional(),
          q: z.string().max(100).optional(),
          includeDeleted: z.coerce.boolean().default(false),
        }),
        req.query
      );

      const params: unknown[] = [];
      const conds: string[] = [];
      if (!q.includeDeleted) conds.push(`a.deleted_at IS NULL`);
      if (q.status !== 'ALL') {
        params.push(q.status);
        conds.push(`a.verification_status = $${params.length}`);
      }
      if (q.district && q.district.trim()) {
        params.push(q.district.trim());
        conds.push(`LOWER(a.district) = LOWER($${params.length})`);
      }
      if (q.q && q.q.trim()) {
        params.push(`%${q.q.trim()}%`);
        conds.push(`(a.name->>'en' ILIKE $${params.length} OR a.name->>'ta' ILIKE $${params.length} OR a.mobile ILIKE $${params.length} OR a.city ILIKE $${params.length})`);
      }

      const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
      const res = await db.query(
        `SELECT a.*,
                COALESCE(a.photo_url, CASE WHEN a.photo_media_id IS NOT NULL THEN '/api/v1/astrologers/media/' || a.photo_media_id::text ELSE NULL END) AS resolved_photo_url,
                st.name AS verified_by_name,
                ap.name AS plan_name, ap.price_inr AS plan_price_inr,
                (SELECT COUNT(*)::int FROM astrologer_subscriptions s WHERE s.astrologer_id = a.id AND s.subscription_status = 'ACTIVE' AND s.expiry_date > NOW()) AS active_subscriptions_count,
                (SELECT COUNT(*)::int FROM astrologer_placements p WHERE p.astrologer_id = a.id AND p.status = 'ACTIVE' AND p.expiry_date > NOW()) AS active_placements_count,
                (SELECT COUNT(*)::int FROM astrologer_certificates c WHERE c.astrologer_id = a.id) AS certificates_count
         FROM astrologers a
         LEFT JOIN staff_users st ON st.id = a.verified_by_staff_id
         LEFT JOIN astrologer_ad_plans ap ON ap.id = a.ad_plan_id
         ${where}
         ORDER BY CASE WHEN a.verification_status = 'PENDING' THEN 0 WHEN a.verification_status = 'SUSPENDED' THEN 1 ELSE 2 END, a.created_at DESC`,
        params
      );
      return ok(res.rows);
    }
  );

  app.get(
    '/api/v1/admin/marketplace/astrologers/:id/history',
    { preHandler: guards.requireStaffPermission('astrologers', 'view') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      const [astRes, histRes, certsRes, subsRes, placeRes] = await Promise.all([
        db.query(`SELECT * FROM astrologers WHERE id = $1`, [id]),
        db.query(
          `SELECT * FROM astrologer_verification_history WHERE astrologer_id = $1 ORDER BY created_at DESC LIMIT 50`,
          [id]
        ),
        db.query(`SELECT * FROM astrologer_certificates WHERE astrologer_id = $1 ORDER BY uploaded_at DESC`, [id]),
        db.query(`SELECT * FROM astrologer_subscriptions WHERE astrologer_id = $1 ORDER BY created_at DESC LIMIT 30`, [id]),
        db.query(`SELECT * FROM astrologer_placements WHERE astrologer_id = $1 ORDER BY created_at DESC LIMIT 30`, [id]),
      ]);
      if (!astRes.rows[0]) throw new AppError(404, 'ASTROLOGER_NOT_FOUND', 'Astrologer not found');
      return ok({
        astrologer: astRes.rows[0],
        verificationHistory: histRes.rows,
        certificates: certsRes.rows,
        subscriptions: subsRes.rows,
        placements: placeRes.rows,
      });
    }
  );

  app.post(
    '/api/v1/admin/marketplace/astrologers/:id/status',
    { preHandler: guards.requireStaffPermission('astrologers', 'approve') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      const body = parseOrThrow(
        z.object({
          action: z.enum(['APPROVE', 'REJECT', 'SUSPEND', 'REACTIVATE']),
          adminRemarks: z.string().max(500).optional(),
          rejectionReason: z.string().max(400).optional(),
          authorizedFreeListing: z.boolean().optional(),
        }),
        req.body
      );

      const newStatus =
        body.action === 'APPROVE' || body.action === 'REACTIVATE'
          ? 'APPROVED'
          : body.action === 'REJECT'
            ? 'REJECTED'
            : 'SUSPENDED';

      const result = await db.withTransaction(async (tx) => {
        const curRes = await tx.query<{ verification_status: string; ad_status: string }>(
          `SELECT verification_status, ad_status FROM astrologers WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`,
          [id]
        );
        if (!curRes.rows[0]) throw new AppError(404, 'ASTROLOGER_NOT_FOUND', 'Astrologer not found');
        const prevStatus = curRes.rows[0].verification_status;

        const updated = await tx.query(
          `UPDATE astrologers
           SET verification_status = $2,
               admin_remarks = COALESCE($3, admin_remarks),
               rejection_reason = CASE WHEN $2 = 'REJECTED' THEN COALESCE($4, rejection_reason) WHEN $2 = 'APPROVED' THEN NULL ELSE rejection_reason END,
               verified_by_staff_id = $5,
               verified_at = CASE WHEN $2 = 'APPROVED' THEN NOW() ELSE verified_at END,
               authorized_free_listing = COALESCE($6, authorized_free_listing),
               updated_at = NOW()
           WHERE id = $1
           RETURNING *`,
          [
            id,
            newStatus,
            body.adminRemarks ?? null,
            body.rejectionReason ?? null,
            req.staffAuth!.staffId,
            body.authorizedFreeListing ?? null,
          ]
        );

        // If suspended or rejected, automatically pause active placements so astrologer never appears publicly
        if (newStatus === 'SUSPENDED' || newStatus === 'REJECTED') {
          await tx.query(
            `UPDATE astrologer_placements SET status = 'PAUSED', updated_at = NOW()
             WHERE astrologer_id = $1 AND status = 'ACTIVE'`,
            [id]
          );
        } else if (body.action === 'REACTIVATE') {
          await tx.query(
            `UPDATE astrologer_placements SET status = 'ACTIVE', updated_at = NOW()
             WHERE astrologer_id = $1 AND status = 'PAUSED' AND expiry_date > NOW()
               AND (subscription_id IS NULL OR EXISTS (SELECT 1 FROM astrologer_subscriptions s WHERE s.id = subscription_id AND s.subscription_status = 'ACTIVE' AND s.expiry_date > NOW()))`,
            [id]
          );
        }

        await tx.query(
          `INSERT INTO astrologer_verification_history
             (astrologer_id, previous_status, new_status, action, remarks, rejection_reason, actor_staff_id, actor_name)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            id,
            prevStatus,
            newStatus,
            body.action,
            body.adminRemarks ?? null,
            body.rejectionReason ?? null,
            req.staffAuth!.staffId,
            req.staffAuth!.name,
          ]
        );

        await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(
          tx,
          req.staffAuth!,
          'astrologers',
          `ASTROLOGER_${body.action}`,
          `${body.action} astrologer ${id} (${prevStatus} -> ${newStatus})`,
          'SUCCESS',
          { astrologerId: id, prevStatus, newStatus, adminRemarks: body.adminRemarks }
        );
        return updated.rows[0];
      });

      return ok(result);
    }
  );

  // Safe Soft Delete (Preserves ALL financial & subscription history!)
  app.delete(
    '/api/v1/admin/marketplace/astrologers/:id',
    { preHandler: guards.requireStaffPermission('astrologers', 'delete') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      await db.withTransaction(async (tx) => {
        const cur = await tx.query<{ verification_status: string }>(
          `SELECT verification_status FROM astrologers WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`,
          [id]
        );
        if (!cur.rows[0]) throw new AppError(404, 'ASTROLOGER_NOT_FOUND', 'Astrologer not found');

        await tx.query(
          `UPDATE astrologers
           SET deleted_at = NOW(), verification_status = 'SUSPENDED', ad_status = 'NONE', updated_at = NOW()
           WHERE id = $1`,
          [id]
        );
        await tx.query(
          `UPDATE astrologer_placements SET status = 'CANCELLED', updated_at = NOW() WHERE astrologer_id = $1 AND status IN ('ACTIVE','PAUSED')`,
          [id]
        );
        await tx.query(
          `INSERT INTO astrologer_verification_history
             (astrologer_id, previous_status, new_status, action, remarks, actor_staff_id, actor_name)
           VALUES ($1, $2, 'DELETED', 'SOFT_DELETE', 'Soft deleted by Admin (financial & subscription records preserved)', $3, $4)`,
          [id, cur.rows[0].verification_status, req.staffAuth!.staffId, req.staffAuth!.name]
        );
        await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(tx, req.staffAuth!, 'astrologers', 'SOFT_DELETE_ASTROLOGER', `Soft deleted astrologer ${id}`);
      });
      return ok({ deleted: true, softDeleted: true, id });
    }
  );

  // ==========================================================================
  // 6. ADMIN — B. DYNAMIC PLAN MANAGEMENT (Zero Hardcoded Prices, Custom Validity, 11 Features)
  // ==========================================================================
  app.get(
    '/api/v1/admin/marketplace/plans',
    { preHandler: guards.requireStaffPermission('astrologers', 'view') },
    async () => {
      const res = await db.query(
        `SELECT p.*,
                COUNT(s.id) FILTER (WHERE s.subscription_status = 'ACTIVE' AND s.expiry_date > NOW())::int AS active_subscriptions,
                COUNT(s.id)::int AS total_subscriptions
         FROM astrologer_ad_plans p
         LEFT JOIN astrologer_subscriptions s ON s.plan_id = p.id
         WHERE p.deleted_at IS NULL
         GROUP BY p.id
         ORDER BY p.priority DESC, p.price_inr ASC`
      );
      const featMap = await fetchPlanFeaturesMap(
        db,
        res.rows.map((r) => String(r.id))
      );
      return ok(
        res.rows.map((r) => ({
          ...r,
          features: featMap.get(String(r.id)) ?? emptyFeatureMap(),
        }))
      );
    }
  );

  const planPayloadSchema = z.object({
    id: z.string().regex(/^[a-z0-9-]+$/).min(2).max(60).optional(),
    tier: z.enum(['BASIC', 'SILVER', 'GOLD', 'FEATURED', 'PREMIUM', 'CELEBRITY_SPONSORED', 'CUSTOM']).default('CUSTOM'),
    name: bilingualSchema,
    description: z.object({ ta: z.string().max(400).default(''), en: z.string().max(400).default('') }).default({ ta: '', en: '' }),
    priceInr: z.coerce.number().int().min(0).max(500000),
    validityValue: z.coerce.number().int().min(1).max(3650),
    validityUnit: validityUnitSchema.default('DAYS'),
    priority: z.coerce.number().int().min(1).max(100).default(50),
    placement: z.string().min(2).max(160).default('Astrologer Directory'),
    targetingScope: z.enum(['CITY', 'DISTRICT', 'MULTI_DISTRICT', 'STATE', 'ALL_INDIA']).default('DISTRICT'),
    displayLabel: bilingualSchema.optional(),
    showCrown: z.boolean().default(false),
    maxSlots: z.coerce.number().int().min(1).max(1000).default(100),
    isAvailable: z.boolean().default(true),
    features: z.record(z.string(), z.boolean()).default({}),
  });

  app.post(
    '/api/v1/admin/marketplace/plans',
    { preHandler: guards.requireStaffPermission('astrologers', 'manage_plans') },
    async (req, reply) => {
      const body = parseOrThrow(planPayloadSchema, req.body);
      const planId =
        body.id ??
        `plan-${body.name.en.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}-${Date.now().toString().slice(-4)}`;
      const approxDays = approximateDurationDays(body.validityValue, body.validityUnit);
      const displayLabel = body.displayLabel ?? body.name;

      const created = await db.withTransaction(async (tx) => {
        const res = await tx.query(
          `INSERT INTO astrologer_ad_plans
             (id, tier, name, description, price_inr, duration_days, validity_value, validity_unit,
              priority, placement, targeting_scope, display_label, show_crown, max_slots, is_available)
           VALUES ($1,$2,$3::jsonb,$4::jsonb,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13,$14,$15)
           RETURNING *`,
          [
            planId,
            body.tier,
            JSON.stringify(body.name),
            JSON.stringify(body.description),
            body.priceInr,
            approxDays,
            body.validityValue,
            body.validityUnit,
            body.priority,
            body.placement,
            body.targetingScope,
            JSON.stringify(displayLabel),
            body.showCrown,
            body.maxSlots,
            body.isAvailable,
          ]
        );
        await upsertPlanFeatures(tx, planId, body.features);
        await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(tx, req.staffAuth!, 'astrologers', 'CREATE_PLAN', `Created plan ${planId} (INR ${body.priceInr} / ${body.validityValue} ${body.validityUnit})`);
        return res.rows[0];
      });

      const featMap = await fetchPlanFeaturesMap(db, [planId]);
      return reply.code(201).send(ok({ ...created, features: featMap.get(planId) ?? emptyFeatureMap() }));
    }
  );

  app.put(
    '/api/v1/admin/marketplace/plans/:id',
    { preHandler: guards.requireStaffPermission('astrologers', 'manage_plans') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().min(2).max(60) }), req.params);
      const body = parseOrThrow(planPayloadSchema.partial(), req.body);

      const updated = await db.withTransaction(async (tx) => {
        const curRes = await tx.query<Record<string, unknown>>(
          `SELECT * FROM astrologer_ad_plans WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`,
          [id]
        );
        if (!curRes.rows[0]) throw new AppError(404, 'PLAN_NOT_FOUND', 'Plan not found');
        const cur = curRes.rows[0];

        const nextVal = body.validityValue ?? Number(cur.validity_value ?? cur.duration_days ?? 30);
        const nextUnit = (body.validityUnit ?? String(cur.validity_unit ?? 'DAYS')) as PlanValidityUnit;
        const approxDays = approximateDurationDays(nextVal, nextUnit);

        const res = await tx.query(
          `UPDATE astrologer_ad_plans
           SET tier = $2, name = $3::jsonb, description = $4::jsonb, price_inr = $5,
               duration_days = $6, validity_value = $7, validity_unit = $8,
               priority = $9, placement = $10, targeting_scope = $11,
               display_label = $12::jsonb, show_crown = $13, max_slots = $14,
               is_available = $15, updated_at = NOW()
           WHERE id = $1 RETURNING *`,
          [
            id,
            body.tier ?? cur.tier,
            JSON.stringify(body.name ?? cur.name),
            JSON.stringify(body.description ?? cur.description ?? { ta: '', en: '' }),
            body.priceInr ?? cur.price_inr,
            approxDays,
            nextVal,
            nextUnit,
            body.priority ?? cur.priority,
            body.placement ?? cur.placement,
            body.targetingScope ?? cur.targeting_scope,
            JSON.stringify(body.displayLabel ?? cur.display_label),
            body.showCrown !== undefined ? body.showCrown : cur.show_crown,
            body.maxSlots ?? cur.max_slots,
            body.isAvailable !== undefined ? body.isAvailable : cur.is_available,
          ]
        );
        if (body.features) {
          await upsertPlanFeatures(tx, id, body.features);
        }
        await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(tx, req.staffAuth!, 'astrologers', 'UPDATE_PLAN', `Updated plan ${id} (INR ${body.priceInr ?? cur.price_inr}); existing active subscription snapshots preserved`);
        return res.rows[0];
      });

      const featMap = await fetchPlanFeaturesMap(db, [id]);
      return ok({ ...updated, features: featMap.get(id) ?? emptyFeatureMap() });
    }
  );

  app.post(
    '/api/v1/admin/marketplace/plans/:id/duplicate',
    { preHandler: guards.requireStaffPermission('astrologers', 'manage_plans') },
    async (req, reply) => {
      const { id } = parseOrThrow(z.object({ id: z.string().min(2).max(60) }), req.params);
      const created = await db.withTransaction(async (tx) => {
        const curRes = await tx.query<Record<string, unknown>>(
          `SELECT * FROM astrologer_ad_plans WHERE id = $1 AND deleted_at IS NULL`,
          [id]
        );
        if (!curRes.rows[0]) throw new AppError(404, 'PLAN_NOT_FOUND', 'Plan not found');
        const cur = curRes.rows[0];
        const newId = `${id.slice(0, 32)}-copy-${Date.now().toString().slice(-4)}`;
        const nameObj = (cur.name ?? {}) as { ta?: string; en?: string };
        const copyName = { ta: `${nameObj.ta ?? id} (நகல்)`, en: `${nameObj.en ?? id} (Copy)` };

        const ins = await tx.query(
          `INSERT INTO astrologer_ad_plans
             (id, tier, name, description, price_inr, duration_days, validity_value, validity_unit,
              priority, placement, targeting_scope, display_label, show_crown, max_slots, is_available)
           VALUES ($1,$2,$3::jsonb,$4::jsonb,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13,$14,FALSE)
           RETURNING *`,
          [
            newId,
            cur.tier,
            JSON.stringify(copyName),
            JSON.stringify(cur.description ?? { ta: '', en: '' }),
            cur.price_inr,
            cur.duration_days,
            cur.validity_value,
            cur.validity_unit,
            cur.priority,
            cur.placement,
            cur.targeting_scope,
            JSON.stringify(cur.display_label),
            cur.show_crown,
            cur.max_slots,
          ]
        );
        await tx.query(
          `INSERT INTO astrologer_plan_features (plan_id, feature_key, is_enabled)
           SELECT $1, feature_key, is_enabled FROM astrologer_plan_features WHERE plan_id = $2`,
          [newId, id]
        );
        await writeAdminAuditLog(tx, req.staffAuth!, 'astrologers', 'DUPLICATE_PLAN', `Duplicated plan ${id} -> ${newId}`);
        return ins.rows[0];
      });
      const featMap = await fetchPlanFeaturesMap(db, [String(created.id)]);
      return reply.code(201).send(ok({ ...created, features: featMap.get(String(created.id)) ?? emptyFeatureMap() }));
    }
  );

  app.delete(
    '/api/v1/admin/marketplace/plans/:id',
    { preHandler: guards.requireStaffPermission('astrologers', 'manage_plans') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().min(2).max(60) }), req.params);
      await db.withTransaction(async (tx) => {
        const usage = await tx.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt FROM astrologer_subscriptions WHERE plan_id = $1`,
          [id]
        );
        if ((usage.rows[0]?.cnt ?? 0) > 0) {
          throw new AppError(
            409,
            'PLAN_IN_USE',
            'Cannot delete a plan that has existing subscriptions. Deactivate it instead to preserve historical records.'
          );
        }
        const del = await tx.query(`DELETE FROM astrologer_ad_plans WHERE id = $1 RETURNING id`, [id]);
        if (!del.rows[0]) throw new AppError(404, 'PLAN_NOT_FOUND', 'Plan not found');
        await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(tx, req.staffAuth!, 'astrologers', 'DELETE_PLAN', `Deleted unused plan ${id}`);
      });
      return ok({ deleted: true, id });
    }
  );

  // ==========================================================================
  // 7. ADMIN — C. SUBSCRIPTION MANAGEMENT (Historical Snapshots, Payment Verification, Extend/Renew, Cancel)
  // ==========================================================================
  app.get(
    '/api/v1/admin/marketplace/subscriptions',
    { preHandler: guards.requireStaffPermission('astrologers', 'view') },
    async (req) => {
      const q = parseOrThrow(
        z.object({
          status: z.enum(['ALL', 'PENDING', 'ACTIVE', 'EXPIRED', 'CANCELLED']).default('ALL'),
          paymentStatus: z.enum(['ALL', 'PENDING', 'VERIFIED', 'FAILED', 'REFUNDED', 'ADMIN_WAIVED']).default('ALL'),
          astrologerId: z.string().uuid().optional(),
        }),
        req.query
      );

      const params: unknown[] = [];
      const conds: string[] = [];
      if (q.status !== 'ALL') {
        params.push(q.status);
        conds.push(`s.subscription_status = $${params.length}`);
      }
      if (q.paymentStatus !== 'ALL') {
        params.push(q.paymentStatus);
        conds.push(`s.payment_status = $${params.length}`);
      }
      if (q.astrologerId) {
        params.push(q.astrologerId);
        conds.push(`s.astrologer_id = $${params.length}`);
      }
      const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
      const res = await db.query(
        `SELECT s.*,
                a.name AS astrologer_name, a.district AS astrologer_district, a.city AS astrologer_city,
                a.mobile AS astrologer_mobile, a.verification_status AS astrologer_verification_status,
                st.name AS assigned_by_name
         FROM astrologer_subscriptions s
         JOIN astrologers a ON a.id = s.astrologer_id
         LEFT JOIN staff_users st ON st.id = s.assigned_by_staff_id
         ${where}
         ORDER BY s.created_at DESC
         LIMIT 200`,
        params
      );
      return ok(res.rows);
    }
  );

  app.post(
    '/api/v1/admin/marketplace/subscriptions',
    { preHandler: guards.requireStaffPermission('astrologers', 'manage_subscriptions') },
    async (req, reply) => {
      const body = parseOrThrow(
        z.object({
          astrologerId: z.string().uuid(),
          planId: z.string().min(2).max(60),
          purchasedAmountInr: z.coerce.number().min(0).max(500000).optional(),
          startDate: z.string().datetime().optional(),
          paymentStatus: z.enum(['PENDING', 'VERIFIED', 'ADMIN_WAIVED']).default('PENDING'),
          paymentMethod: z.string().min(2).max(40).default('UPI'),
          transactionRef: z.string().max(120).optional(),
          activateNow: z.boolean().default(false),
          isRenewal: z.boolean().default(false),
          renewedFromSubscriptionId: z.string().uuid().optional(),
          notes: z.string().max(400).optional(),
        }),
        req.body
      );

      // Strict business rule: only activate a paid subscription after verified payment or explicit admin waiver!
      if (body.activateNow && body.paymentStatus === 'PENDING') {
        throw new AppError(
          400,
          'PAYMENT_VERIFICATION_REQUIRED',
          'Paid subscriptions can only be activated after verified payment (VERIFIED) or authorized admin confirmation (ADMIN_WAIVED).'
        );
      }

      const created = await db.withTransaction(async (tx) => {
        const [astRes, planRes] = await Promise.all([
          tx.query<{ id: string; verification_status: string; name: Record<string, string> }>(
            `SELECT id, verification_status, name FROM astrologers WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`,
            [body.astrologerId]
          ),
          tx.query<Record<string, unknown>>(
            `SELECT * FROM astrologer_ad_plans WHERE id = $1 AND deleted_at IS NULL`,
            [body.planId]
          ),
        ]);
        if (!astRes.rows[0]) throw new AppError(404, 'ASTROLOGER_NOT_FOUND', 'Astrologer not found');
        if (!planRes.rows[0]) throw new AppError(404, 'PLAN_NOT_FOUND', 'Plan not found');

        const plan = planRes.rows[0];
        const featMap = await fetchPlanFeaturesMap(tx, [body.planId]);
        const featuresSnapshot = featMap.get(body.planId) ?? emptyFeatureMap();

        const amount = body.purchasedAmountInr ?? Number(plan.price_inr);
        const valValue = Number(plan.validity_value ?? plan.duration_days ?? 30);
        const valUnit = String(plan.validity_unit ?? 'DAYS') as PlanValidityUnit;
        const startDt = body.startDate ? new Date(body.startDate) : new Date();
        const expiryDt = computeValidityExpiry(startDt, valValue, valUnit);
        const shouldActivate = body.activateNow && (body.paymentStatus === 'VERIFIED' || body.paymentStatus === 'ADMIN_WAIVED');
        const subStatus = shouldActivate ? 'ACTIVE' : 'PENDING';
        const txRef = body.transactionRef?.trim() || `AST_SUB_${Date.now()}`;

        const subRes = await tx.query<Record<string, unknown>>(
          `INSERT INTO astrologer_subscriptions
             (astrologer_id, plan_id, plan_name_snapshot, purchased_amount_inr,
              validity_value, validity_unit, features_snapshot, start_date, expiry_date,
              payment_status, subscription_status, transaction_ref, is_renewal,
              renewed_from_subscription_id, assigned_by_staff_id, activated_at, notes)
           VALUES ($1,$2,$3::jsonb,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,$12,$13,$14,$15, CASE WHEN $11 = 'ACTIVE' THEN NOW() ELSE NULL END, $16)
           RETURNING *`,
          [
            body.astrologerId,
            body.planId,
            JSON.stringify(plan.name),
            amount,
            valValue,
            valUnit,
            JSON.stringify(featuresSnapshot),
            startDt.toISOString(),
            expiryDt.toISOString(),
            body.paymentStatus,
            subStatus,
            txRef,
            body.isRenewal,
            body.renewedFromSubscriptionId ?? null,
            req.staffAuth!.staffId,
            body.notes ?? null,
          ]
        );
        const sub = subRes.rows[0];

        // Record immutable payment ledger entry if amount > 0
        let archiveId: string | null = null;
        if (amount > 0) {
          const payArchStatus = body.paymentStatus === 'VERIFIED' ? 'SUCCESS' : 'PENDING';
          const arch = await tx.query<{ id: string }>(
            `INSERT INTO payment_records_legal_archive
               (archive_account_ref, gateway_name, gateway_order_id, gateway_payment_id,
                service_type, amount_inr, currency, status, payment_method, webhook_verified_at)
             VALUES ($1, 'ADMIN_VERIFIED', $2, $3, 'ASTROLOGER_AD', $4, 'INR', $5, $6, CASE WHEN $5 = 'SUCCESS' THEN NOW() ELSE NULL END)
             RETURNING id`,
            [
              `AST_${body.astrologerId}`,
              `ORD_${txRef}_${Date.now().toString().slice(-4)}`,
              payArchStatus === 'SUCCESS' ? `PAY_${txRef}_${Date.now().toString().slice(-4)}` : null,
              amount,
              payArchStatus,
              body.paymentMethod,
            ]
          );
          archiveId = arch.rows[0].id;
        }

        await tx.query(
          `INSERT INTO astrologer_payment_transactions
             (astrologer_id, subscription_id, payment_archive_id, amount_inr, payment_method,
              payment_status, transaction_ref, verified_by_staff_id, verified_at, notes)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8, CASE WHEN $6 = 'SUCCESS' THEN NOW() ELSE NULL END, $9)`,
          [
            body.astrologerId,
            sub.id,
            archiveId,
            amount,
            body.paymentMethod,
            body.paymentStatus === 'VERIFIED' || body.paymentStatus === 'ADMIN_WAIVED' ? 'SUCCESS' : 'PENDING',
            txRef,
            req.staffAuth!.staffId,
            body.notes ?? null,
          ]
        );

        if (shouldActivate) {
          await tx.query(
            `UPDATE astrologers
             SET ad_plan_id = $2, ad_status = 'ACTIVE', ad_expires_at = $3,
                 premium_badge = $4, updated_at = NOW()
             WHERE id = $1`,
            [body.astrologerId, body.planId, expiryDt.toISOString(), Boolean(featuresSnapshot.PREMIUM_BADGE)]
          );
        }

        await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(
          tx,
          req.staffAuth!,
          'astrologers',
          body.isRenewal ? 'RENEW_SUBSCRIPTION' : 'ASSIGN_SUBSCRIPTION',
          `${subStatus} subscription ${sub.id} (Plan ${body.planId}, INR ${amount}) for astrologer ${body.astrologerId}`,
          'SUCCESS',
          { subscriptionId: sub.id, astrologerId: body.astrologerId, planId: body.planId, amount, subStatus }
        );
        return sub;
      });

      return reply.code(201).send(ok(created));
    }
  );

  // Activate a PENDING subscription strictly after verified payment
  app.post(
    '/api/v1/admin/marketplace/subscriptions/:id/activate',
    { preHandler: guards.requireStaffPermission('astrologers', 'manage_subscriptions') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      const body = parseOrThrow(
        z.object({
          paymentStatus: z.enum(['VERIFIED', 'ADMIN_WAIVED']).default('VERIFIED'),
          transactionRef: z.string().min(2).max(120).optional(),
          paymentMethod: z.string().min(2).max(40).default('UPI'),
        }),
        req.body ?? {}
      );

      const activated = await db.withTransaction(async (tx) => {
        const curRes = await tx.query<Record<string, unknown>>(
          `SELECT * FROM astrologer_subscriptions WHERE id = $1 FOR UPDATE`,
          [id]
        );
        if (!curRes.rows[0]) throw new AppError(404, 'SUBSCRIPTION_NOT_FOUND', 'Subscription not found');
        const cur = curRes.rows[0];
        if (cur.subscription_status === 'CANCELLED') {
          throw new AppError(400, 'SUBSCRIPTION_CANCELLED', 'Cancelled subscription cannot be activated.');
        }

        const startDt = new Date();
        const expiryDt = computeValidityExpiry(
          startDt,
          Number(cur.validity_value ?? 30),
          String(cur.validity_unit ?? 'DAYS') as PlanValidityUnit
        );
        const txRef = body.transactionRef?.trim() || String(cur.transaction_ref || `VER_${Date.now()}`);

        const upd = await tx.query<Record<string, unknown>>(
          `UPDATE astrologer_subscriptions
           SET subscription_status = 'ACTIVE', payment_status = $2, transaction_ref = $3,
               start_date = $4, expiry_date = $5, activated_at = NOW(), updated_at = NOW()
           WHERE id = $1 RETURNING *`,
          [id, body.paymentStatus, txRef, startDt.toISOString(), expiryDt.toISOString()]
        );

        await tx.query(
          `UPDATE astrologer_payment_transactions
           SET payment_status = 'SUCCESS', transaction_ref = $2, payment_method = $3,
               verified_by_staff_id = $4, verified_at = NOW(), updated_at = NOW()
           WHERE subscription_id = $1`,
          [id, txRef, body.paymentMethod, req.staffAuth!.staffId]
        );

        await tx.query(
          `UPDATE payment_records_legal_archive pa
           SET status = 'SUCCESS', gateway_payment_id = COALESCE(pa.gateway_payment_id, $2),
               webhook_verified_at = NOW(), updated_at = NOW()
           FROM astrologer_payment_transactions apt
           WHERE apt.subscription_id = $1 AND apt.payment_archive_id = pa.id`,
          [id, `PAY_${txRef}`]
        );

        const feats = (cur.features_snapshot ?? {}) as Record<string, boolean>;
        await tx.query(
          `UPDATE astrologers
           SET ad_plan_id = $2, ad_status = 'ACTIVE', ad_expires_at = $3,
               premium_badge = $4, updated_at = NOW()
           WHERE id = $1`,
          [cur.astrologer_id, cur.plan_id, expiryDt.toISOString(), Boolean(feats.PREMIUM_BADGE)]
        );

        await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(tx, req.staffAuth!, 'astrologers', 'ACTIVATE_SUBSCRIPTION', `Activated subscription ${id} (${body.paymentStatus}, ref=${txRef})`);
        return upd.rows[0];
      });

      return ok(activated);
    }
  );

  // Extend or Renew Subscription
  app.post(
    '/api/v1/admin/marketplace/subscriptions/:id/extend',
    { preHandler: guards.requireStaffPermission('astrologers', 'manage_subscriptions') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      const body = parseOrThrow(
        z.object({
          extraValue: z.coerce.number().int().min(1).max(3650),
          extraUnit: validityUnitSchema.default('DAYS'),
          notes: z.string().max(300).optional(),
        }),
        req.body
      );

      const extended = await db.withTransaction(async (tx) => {
        const curRes = await tx.query<Record<string, unknown>>(
          `SELECT * FROM astrologer_subscriptions WHERE id = $1 FOR UPDATE`,
          [id]
        );
        if (!curRes.rows[0]) throw new AppError(404, 'SUBSCRIPTION_NOT_FOUND', 'Subscription not found');
        const cur = curRes.rows[0];
        const baseDt = new Date(Math.max(Date.now(), new Date(String(cur.expiry_date)).getTime()));
        const nextExpiry = computeValidityExpiry(baseDt, body.extraValue, body.extraUnit);

        const upd = await tx.query<Record<string, unknown>>(
          `UPDATE astrologer_subscriptions
           SET expiry_date = $2, subscription_status = 'ACTIVE',
               notes = COALESCE($3, notes), updated_at = NOW()
           WHERE id = $1 RETURNING *`,
          [id, nextExpiry.toISOString(), body.notes ?? null]
        );

        await tx.query(
          `UPDATE astrologers SET ad_status = 'ACTIVE', ad_expires_at = $2, updated_at = NOW() WHERE id = $1`,
          [cur.astrologer_id, nextExpiry.toISOString()]
        );

        await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(tx, req.staffAuth!, 'astrologers', 'EXTEND_SUBSCRIPTION', `Extended subscription ${id} by ${body.extraValue} ${body.extraUnit} -> ${nextExpiry.toISOString()}`);
        return upd.rows[0];
      });

      return ok(extended);
    }
  );

  // Cancel Subscription (Automatically cancels linked paid placements)
  app.post(
    '/api/v1/admin/marketplace/subscriptions/:id/cancel',
    { preHandler: guards.requireStaffPermission('astrologers', 'manage_subscriptions') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      const body = parseOrThrow(z.object({ reason: z.string().max(300).default('Cancelled by Admin') }), req.body ?? {});

      const cancelled = await db.withTransaction(async (tx) => {
        const curRes = await tx.query<{ astrologer_id: string }>(
          `UPDATE astrologer_subscriptions
           SET subscription_status = 'CANCELLED', cancelled_at = NOW(), cancel_reason = $2, updated_at = NOW()
           WHERE id = $1 RETURNING astrologer_id`,
          [id, body.reason]
        );
        if (!curRes.rows[0]) throw new AppError(404, 'SUBSCRIPTION_NOT_FOUND', 'Subscription not found');
        const astId = curRes.rows[0].astrologer_id;

        await tx.query(
          `UPDATE astrologer_placements SET status = 'CANCELLED', updated_at = NOW() WHERE subscription_id = $1 AND status IN ('ACTIVE','PAUSED')`,
          [id]
        );

        const stillActive = await tx.query(
          `SELECT id FROM astrologer_subscriptions WHERE astrologer_id = $1 AND subscription_status = 'ACTIVE' AND expiry_date > NOW() LIMIT 1`,
          [astId]
        );
        if (!stillActive.rows[0]) {
          await tx.query(`UPDATE astrologers SET ad_status = 'EXPIRED', premium_badge = FALSE, updated_at = NOW() WHERE id = $1`, [astId]);
        }

        await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(tx, req.staffAuth!, 'astrologers', 'CANCEL_SUBSCRIPTION', `Cancelled subscription ${id}: ${body.reason}`);
        return { id, status: 'CANCELLED' };
      });
      return ok(cancelled);
    }
  );

  app.post(
    '/api/v1/admin/marketplace/subscriptions/run-expiry',
    { preHandler: guards.requireStaffPermission('astrologers', 'manage_subscriptions') },
    async (req) => {
      const result = await runAstrologerSubscriptionExpirySweep(db, 'ADMIN_MANUAL', req.staffAuth!);
      return ok(result);
    }
  );

  // ==========================================================================
  // 8. ADMIN — D. PLACEMENT MANAGEMENT & MULTI-LOCATION TARGETING
  // ==========================================================================
  app.get(
    '/api/v1/admin/marketplace/placements',
    { preHandler: guards.requireStaffPermission('astrologers', 'view') },
    async (req) => {
      const q = parseOrThrow(
        z.object({
          status: z.enum(['ALL', 'ACTIVE', 'PAUSED', 'EXPIRED', 'CANCELLED']).default('ALL'),
          placementType: placementTypeSchema.optional(),
          astrologerId: z.string().uuid().optional(),
        }),
        req.query
      );

      const params: unknown[] = [];
      const conds: string[] = [];
      if (q.status !== 'ALL') {
        params.push(q.status);
        conds.push(`p.status = $${params.length}`);
      }
      if (q.placementType) {
        params.push(q.placementType);
        conds.push(`p.placement_type = $${params.length}`);
      }
      if (q.astrologerId) {
        params.push(q.astrologerId);
        conds.push(`p.astrologer_id = $${params.length}`);
      }

      const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
      const res = await db.query(
        `SELECT p.*,
                a.name AS astrologer_name, a.district AS astrologer_district, a.city AS astrologer_city,
                a.verification_status AS astrologer_status,
                s.plan_name_snapshot, s.subscription_status,
                COALESCE(
                  (SELECT jsonb_agg(jsonb_build_object(
                    'id', pl.id,
                    'stateId', pl.state_id,
                    'stateName', ls.name_en,
                    'districtId', pl.district_id,
                    'districtName', ld.name_en,
                    'cityId', pl.city_id,
                    'cityName', lc.name_en,
                    'locationPriority', pl.location_priority
                  ))
                  FROM astrologer_placement_locations pl
                  LEFT JOIN location_states ls ON ls.id = pl.state_id
                  LEFT JOIN location_districts ld ON ld.id = pl.district_id
                  LEFT JOIN location_cities lc ON lc.id = pl.city_id
                  WHERE pl.placement_id = p.id),
                  '[]'::jsonb
                ) AS locations
         FROM astrologer_placements p
         JOIN astrologers a ON a.id = p.astrologer_id
         LEFT JOIN astrologer_subscriptions s ON s.id = p.subscription_id
         ${where}
         ORDER BY p.display_priority DESC, p.created_at DESC
         LIMIT 200`,
        params
      );
      return ok(res.rows);
    }
  );

  const placementLocationSchema = z.object({
    stateId: z.coerce.number().int().positive().nullable().optional(),
    districtId: z.coerce.number().int().positive().nullable().optional(),
    cityId: z.coerce.number().int().positive().nullable().optional(),
    locationPriority: z.coerce.number().int().min(1).max(100).default(50),
  });

  app.post(
    '/api/v1/admin/marketplace/placements',
    { preHandler: guards.requireStaffPermission('astrologers', 'manage_placements') },
    async (req, reply) => {
      const body = parseOrThrow(
        z.object({
          astrologerId: z.string().uuid(),
          subscriptionId: z.string().uuid().nullable().optional(),
          placementType: placementTypeSchema,
          specialization: z.string().max(80).nullable().optional(),
          startDate: z.string().datetime().optional(),
          expiryDate: z.string().datetime(),
          displayPriority: z.coerce.number().int().min(1).max(100).default(50),
          status: z.enum(['ACTIVE', 'PAUSED']).default('ACTIVE'),
          isManualOverride: z.boolean().default(false),
          overrideReason: z.string().max(300).nullable().optional(),
          locations: z.array(placementLocationSchema).default([]),
        }),
        req.body
      );

      const startDt = body.startDate ? new Date(body.startDate) : new Date();
      const expiryDt = new Date(body.expiryDate);
      if (expiryDt <= startDt) {
        throw new AppError(400, 'INVALID_PLACEMENT_DATES', 'Placement expiry date must be after start date.');
      }

      const created = await db.withTransaction(async (tx) => {
        const astRes = await tx.query<{ id: string; verification_status: string }>(
          `SELECT id, verification_status FROM astrologers WHERE id = $1 AND deleted_at IS NULL`,
          [body.astrologerId]
        );
        if (!astRes.rows[0]) throw new AppError(404, 'ASTROLOGER_NOT_FOUND', 'Astrologer not found');
        if (astRes.rows[0].verification_status !== 'APPROVED' && !body.isManualOverride) {
          throw new AppError(400, 'ASTROLOGER_NOT_APPROVED', 'Only APPROVED astrologers can receive active placements.');
        }

        // Check multi-district plan entitlement unless manual admin override is flagged
        const distinctDistricts = new Set(body.locations.map((l) => l.districtId).filter(Boolean));
        let linkedSubId = body.subscriptionId ?? null;
        if (!linkedSubId) {
          const activeSub = await tx.query<{ id: string; features_snapshot: Record<string, boolean> | null }>(
            `SELECT id, features_snapshot FROM astrologer_subscriptions
             WHERE astrologer_id = $1 AND subscription_status = 'ACTIVE' AND expiry_date > NOW()
             ORDER BY expiry_date DESC LIMIT 1`,
            [body.astrologerId]
          );
          if (activeSub.rows[0]) {
            linkedSubId = activeSub.rows[0].id;
            if (distinctDistricts.size > 1 && !activeSub.rows[0].features_snapshot?.MULTI_DISTRICT_SELECTION && !body.isManualOverride) {
              throw new AppError(
                400,
                'MULTI_DISTRICT_NOT_PERMITTED',
                'The active plan does not permit multiple districts. Upgrade the plan or enable Manual Admin Override.'
              );
            }
          }
        }

        const pRes = await tx.query<Record<string, unknown>>(
          `INSERT INTO astrologer_placements
             (astrologer_id, subscription_id, placement_type, specialization, start_date, expiry_date,
              display_priority, status, is_manual_override, override_reason, assigned_by_staff_id)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
           RETURNING *`,
          [
            body.astrologerId,
            linkedSubId,
            body.placementType,
            body.specialization ?? null,
            startDt.toISOString(),
            expiryDt.toISOString(),
            body.displayPriority,
            body.status,
            body.isManualOverride,
            body.overrideReason ?? null,
            req.staffAuth!.staffId,
          ]
        );
        const placement = pRes.rows[0];

        for (const loc of body.locations) {
          await tx.query(
            `INSERT INTO astrologer_placement_locations (placement_id, state_id, district_id, city_id, location_priority)
             VALUES ($1,$2,$3,$4,$5)`,
            [placement.id, loc.stateId ?? null, loc.districtId ?? null, loc.cityId ?? null, loc.locationPriority]
          );
        }

        await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(
          tx,
          req.staffAuth!,
          'astrologers',
          body.isManualOverride ? 'PLACEMENT_MANUAL_OVERRIDE' : 'ASSIGN_PLACEMENT',
          `Assigned ${body.placementType} (priority ${body.displayPriority}) to astrologer ${body.astrologerId}`,
          'SUCCESS',
          { placementId: placement.id, locationsCount: body.locations.length, overrideReason: body.overrideReason }
        );
        return placement;
      });

      return reply.code(201).send(ok(created));
    }
  );

  app.put(
    '/api/v1/admin/marketplace/placements/:id',
    { preHandler: guards.requireStaffPermission('astrologers', 'manage_placements') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      const body = parseOrThrow(
        z.object({
          placementType: placementTypeSchema.optional(),
          specialization: z.string().max(80).nullable().optional(),
          startDate: z.string().datetime().optional(),
          expiryDate: z.string().datetime().optional(),
          displayPriority: z.coerce.number().int().min(1).max(100).optional(),
          status: z.enum(['ACTIVE', 'PAUSED', 'EXPIRED', 'CANCELLED']).optional(),
          isManualOverride: z.boolean().optional(),
          overrideReason: z.string().max(300).nullable().optional(),
          locations: z.array(placementLocationSchema).optional(),
        }),
        req.body
      );

      const updated = await db.withTransaction(async (tx) => {
        const curRes = await tx.query<Record<string, unknown>>(`SELECT * FROM astrologer_placements WHERE id = $1 FOR UPDATE`, [id]);
        if (!curRes.rows[0]) throw new AppError(404, 'PLACEMENT_NOT_FOUND', 'Placement not found');
        const cur = curRes.rows[0];

        const res = await tx.query(
          `UPDATE astrologer_placements
           SET placement_type = $2, specialization = $3, start_date = $4, expiry_date = $5,
               display_priority = $6, status = $7, is_manual_override = $8,
               override_reason = $9, updated_at = NOW()
           WHERE id = $1 RETURNING *`,
          [
            id,
            body.placementType ?? cur.placement_type,
            body.specialization !== undefined ? body.specialization : cur.specialization,
            body.startDate ?? cur.start_date,
            body.expiryDate ?? cur.expiry_date,
            body.displayPriority ?? cur.display_priority,
            body.status ?? cur.status,
            body.isManualOverride !== undefined ? body.isManualOverride : cur.is_manual_override,
            body.overrideReason !== undefined ? body.overrideReason : cur.override_reason,
          ]
        );

        if (body.locations) {
          await tx.query(`DELETE FROM astrologer_placement_locations WHERE placement_id = $1`, [id]);
          for (const loc of body.locations) {
            await tx.query(
              `INSERT INTO astrologer_placement_locations (placement_id, state_id, district_id, city_id, location_priority)
               VALUES ($1,$2,$3,$4,$5)`,
              [id, loc.stateId ?? null, loc.districtId ?? null, loc.cityId ?? null, loc.locationPriority]
            );
          }
        }

        await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(tx, req.staffAuth!, 'astrologers', 'UPDATE_PLACEMENT', `Updated placement ${id}`);
        return res.rows[0];
      });
      return ok(updated);
    }
  );

  app.delete(
    '/api/v1/admin/marketplace/placements/:id',
    { preHandler: guards.requireStaffPermission('astrologers', 'manage_placements') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      await db.withTransaction(async (tx) => {
        const del = await tx.query(`DELETE FROM astrologer_placements WHERE id = $1 RETURNING id`, [id]);
        if (!del.rows[0]) throw new AppError(404, 'PLACEMENT_NOT_FOUND', 'Placement not found');
        await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(tx, req.staffAuth!, 'astrologers', 'DELETE_PLACEMENT', `Deleted placement ${id}`);
      });
      return ok({ deleted: true, id });
    }
  );

  // ==========================================================================
  // 9. ADMIN — E. PROFILE DISPLAY SETTINGS & F. MARKETPLACE SETTINGS
  // ==========================================================================
  app.get(
    '/api/v1/admin/marketplace/profile-settings',
    { preHandler: guards.requireStaffPermission('astrologers', 'view') },
    async () => {
      const res = await db.query(`SELECT * FROM astrologer_profile_display_settings WHERE id = 1`);
      return ok(res.rows[0] ?? {});
    }
  );

  app.put(
    '/api/v1/admin/marketplace/profile-settings',
    { preHandler: guards.requireStaffPermission('astrologers', 'edit') },
    async (req) => {
      const body = parseOrThrow(
        z.object({
          showPhoto: z.boolean(),
          showFullName: z.boolean(),
          showExperience: z.boolean(),
          showEducation: z.boolean(),
          showSpecialization: z.boolean(),
          showLanguages: z.boolean(),
          showState: z.boolean(),
          showDistrict: z.boolean(),
          showCity: z.boolean(),
          showAbout: z.boolean(),
          showWhatsapp: z.boolean(),
          showContactNumber: z.boolean(),
          showVerificationBadge: z.boolean(),
          showPremiumBadge: z.boolean(),
        }),
        req.body
      );

      const updated = await db.withTransaction(async (tx) => {
        const res = await tx.query(
          `UPDATE astrologer_profile_display_settings
           SET show_photo = $1, show_full_name = $2, show_experience = $3, show_education = $4,
               show_specialization = $5, show_languages = $6, show_state = $7, show_district = $8,
               show_city = $9, show_about = $10, show_whatsapp = $11, show_contact_number = $12,
               show_verification_badge = $13, show_premium_badge = $14,
               updated_by_staff_id = $15, updated_at = NOW()
           WHERE id = 1 RETURNING *`,
          [
            body.showPhoto, body.showFullName, body.showExperience, body.showEducation,
            body.showSpecialization, body.showLanguages, body.showState, body.showDistrict,
            body.showCity, body.showAbout, body.showWhatsapp, body.showContactNumber,
            body.showVerificationBadge, body.showPremiumBadge, req.staffAuth!.staffId,
          ]
        );
        await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(tx, req.staffAuth!, 'astrologers', 'UPDATE_PROFILE_VISIBILITY', 'Updated public astrologer profile display fields');
        return res.rows[0];
      });
      return ok(updated);
    }
  );

  app.get(
    '/api/v1/admin/marketplace/settings',
    { preHandler: guards.requireStaffPermission('astrologers', 'view') },
    async () => {
      const res = await db.query(`SELECT * FROM astrologer_marketplace_settings WHERE id = 1`);
      return ok(res.rows[0] ?? {});
    }
  );

  app.put(
    '/api/v1/admin/marketplace/settings',
    { preHandler: guards.requireStaffPermission('astrologers', 'edit') },
    async (req) => {
      const body = parseOrThrow(
        z.object({
          tieBreakMode: z.enum(['FAIR_ROTATION', 'EXPERIENCE_DESC', 'NEWEST_FIRST']),
          allowAuthorizedFreeListing: z.boolean(),
          autoExpireEnabled: z.boolean(),
          homeTopLimit: z.coerce.number().int().min(1).max(20),
          homeMiddleLimit: z.coerce.number().int().min(1).max(20),
          homeBottomLimit: z.coerce.number().int().min(1).max(20),
          requirePaymentVerification: z.boolean(),
        }),
        req.body
      );

      const updated = await db.withTransaction(async (tx) => {
        const res = await tx.query(
          `UPDATE astrologer_marketplace_settings
           SET tie_break_mode = $1, allow_authorized_free_listing = $2, auto_expire_enabled = $3,
               home_top_limit = $4, home_middle_limit = $5, home_bottom_limit = $6,
               require_payment_verification = $7, updated_by_staff_id = $8, updated_at = NOW()
           WHERE id = 1 RETURNING *`,
          [
            body.tieBreakMode,
            body.allowAuthorizedFreeListing,
            body.autoExpireEnabled,
            body.homeTopLimit,
            body.homeMiddleLimit,
            body.homeBottomLimit,
            body.requirePaymentVerification,
            req.staffAuth!.staffId,
          ]
        );
        await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(tx, req.staffAuth!, 'astrologers', 'UPDATE_MARKETPLACE_SETTINGS', `Updated marketplace settings (tieBreak=${body.tieBreakMode})`);
        return res.rows[0];
      });
      return ok(updated);
    }
  );

  // ==========================================================================
  // 10. ADMIN — G. REVENUE & REPORTS (Date Filters + CSV & Excel Export)
  // ==========================================================================
  const reportRangeSchema = z.object({
    range: z.enum(['today', 'yesterday', 'last_7_days', 'this_month', 'this_year', 'custom']).default('this_month'),
    from: isoDateSchema.optional(),
    to: isoDateSchema.optional(),
  });

  app.get(
    '/api/v1/admin/marketplace/reports',
    { preHandler: guards.requireStaffPermission('astrologers', 'view_revenue') },
    async (req) => {
      const q = parseOrThrow(reportRangeSchema, req.query);
      const { fromDateIst, toDateIst } = resolveIstDateRange(q.range, q.from, q.to);

      const [kpiRes, salesRes, monthlyRes, districtRes, planRes, historyRes, placementRes] = await Promise.all([
        db.query(
          `SELECT
             (SELECT COUNT(*)::int FROM astrologers WHERE deleted_at IS NULL) AS total_astrologers,
             (SELECT COUNT(*)::int FROM astrologers WHERE deleted_at IS NULL AND verification_status = 'APPROVED') AS approved_astrologers,
             (SELECT COUNT(*)::int FROM astrologers WHERE deleted_at IS NULL AND verification_status = 'PENDING') AS pending_verification,
             (SELECT COUNT(*)::int FROM astrologers WHERE deleted_at IS NULL AND verification_status = 'SUSPENDED') AS suspended_astrologers,
             (SELECT COUNT(*)::int FROM astrologer_ad_plans WHERE deleted_at IS NULL AND is_available = TRUE) AS active_plans,
             (SELECT COUNT(*)::int FROM astrologer_subscriptions WHERE subscription_status = 'ACTIVE' AND expiry_date > NOW()) AS active_subscriptions,
             (SELECT COUNT(*)::int FROM astrologer_subscriptions WHERE subscription_status = 'EXPIRED') AS expired_subscriptions`
        ),
        db.query(
          `SELECT
             COUNT(*)::int AS total_plan_sales,
             COALESCE(SUM(purchased_amount_inr), 0)::numeric(12,2) AS total_revenue_inr
           FROM astrologer_subscriptions
           WHERE payment_status IN ('VERIFIED', 'ADMIN_WAIVED')
             AND (created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN $1::date AND $2::date`,
          [fromDateIst, toDateIst]
        ),
        db.query(
          `SELECT to_char(created_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM') AS month_key,
                  COUNT(*)::int AS sales_count,
                  COALESCE(SUM(purchased_amount_inr), 0)::numeric(12,2) AS revenue_inr
           FROM astrologer_subscriptions
           WHERE payment_status IN ('VERIFIED', 'ADMIN_WAIVED')
             AND (created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN $1::date AND $2::date
           GROUP BY 1 ORDER BY 1 ASC`,
          [fromDateIst, toDateIst]
        ),
        db.query(
          `SELECT a.district,
                  COUNT(s.id)::int AS sales_count,
                  COALESCE(SUM(s.purchased_amount_inr), 0)::numeric(12,2) AS revenue_inr
           FROM astrologer_subscriptions s
           JOIN astrologers a ON a.id = s.astrologer_id
           WHERE s.payment_status IN ('VERIFIED', 'ADMIN_WAIVED')
             AND (s.created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN $1::date AND $2::date
           GROUP BY a.district
           ORDER BY revenue_inr DESC, sales_count DESC`,
          [fromDateIst, toDateIst]
        ),
        db.query(
          `SELECT COALESCE(s.plan_id, 'custom') AS plan_id,
                  COALESCE(s.plan_name_snapshot->>'en', s.plan_id, 'Plan') AS plan_name,
                  COUNT(s.id)::int AS sales_count,
                  COALESCE(SUM(s.purchased_amount_inr), 0)::numeric(12,2) AS revenue_inr
           FROM astrologer_subscriptions s
           WHERE s.payment_status IN ('VERIFIED', 'ADMIN_WAIVED')
             AND (s.created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN $1::date AND $2::date
           GROUP BY 1, 2
           ORDER BY revenue_inr DESC`,
          [fromDateIst, toDateIst]
        ),
        db.query(
          `SELECT s.id, a.name AS astrologer_name, a.district, a.city,
                  s.plan_name_snapshot, s.purchased_amount_inr, s.payment_status,
                  s.subscription_status, s.is_renewal, s.transaction_ref,
                  s.start_date, s.expiry_date, s.created_at
           FROM astrologer_subscriptions s
           JOIN astrologers a ON a.id = s.astrologer_id
           WHERE (s.created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN $1::date AND $2::date
           ORDER BY s.created_at DESC
           LIMIT 150`,
          [fromDateIst, toDateIst]
        ),
        db.query(
          `SELECT p.placement_type,
                  COUNT(p.id)::int AS total_placements,
                  COUNT(p.id) FILTER (WHERE p.status = 'ACTIVE' AND p.expiry_date > NOW())::int AS active_placements,
                  COALESCE(SUM(p.impressions), 0)::bigint AS total_impressions,
                  COALESCE(SUM(p.clicks), 0)::bigint AS total_clicks
           FROM astrologer_placements p
           GROUP BY p.placement_type
           ORDER BY total_impressions DESC`
        ),
      ]);

      return ok({
        dateRange: { range: q.range, fromDateIst, toDateIst },
        summary: {
          ...kpiRes.rows[0],
          total_plan_sales: Number(salesRes.rows[0]?.total_plan_sales ?? 0),
          total_revenue_inr: Number(salesRes.rows[0]?.total_revenue_inr ?? 0),
        },
        monthlyRevenue: monthlyRes.rows,
        districtRevenue: districtRes.rows,
        planRevenue: planRes.rows,
        subscriptionHistory: historyRes.rows,
        placementPerformance: placementRes.rows,
      });
    }
  );

  app.get(
    '/api/v1/admin/marketplace/reports/export',
    { preHandler: guards.requireStaffPermission('astrologers', 'export_reports') },
    async (req, reply) => {
      const q = parseOrThrow(
        reportRangeSchema.extend({
          format: z.enum(['csv', 'excel']).default('csv'),
        }),
        req.query
      );
      const { fromDateIst, toDateIst } = resolveIstDateRange(q.range, q.from, q.to);

      const res = await db.query<Record<string, unknown>>(
        `SELECT s.id, a.name->>'en' AS astrologer_name, a.district, a.city,
                s.plan_name_snapshot->>'en' AS plan_name, s.purchased_amount_inr,
                s.payment_status, s.subscription_status, s.is_renewal,
                s.transaction_ref, s.start_date, s.expiry_date, s.created_at
         FROM astrologer_subscriptions s
         JOIN astrologers a ON a.id = s.astrologer_id
         WHERE (s.created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN $1::date AND $2::date
         ORDER BY s.created_at DESC`,
        [fromDateIst, toDateIst]
      );

      await writeAdminAuditLog(
        db,
        req.staffAuth!,
        'astrologers',
        'EXPORT_MARKETPLACE_REPORT',
        `Exported ${q.format.toUpperCase()} revenue report (${fromDateIst} to ${toDateIst}, ${res.rows.length} rows)`
      );

      const headers = [
        'Subscription ID',
        'Astrologer',
        'District',
        'City',
        'Plan Snapshot',
        'Amount (INR)',
        'Payment Status',
        'Subscription Status',
        'Renewal',
        'Transaction Ref',
        'Start Date',
        'Expiry Date',
      ];

      const lines = [
        headers.join(','),
        ...res.rows.map((r) =>
          [
            r.id,
            r.astrologer_name,
            r.district,
            r.city,
            r.plan_name,
            r.purchased_amount_inr,
            r.payment_status,
            r.subscription_status,
            r.is_renewal ? 'YES' : 'NO',
            r.transaction_ref,
            r.start_date ? new Date(String(r.start_date)).toISOString().slice(0, 10) : '',
            r.expiry_date ? new Date(String(r.expiry_date)).toISOString().slice(0, 10) : '',
          ]
            .map(csvEscape)
            .join(',')
        ),
      ];

      const filename = `vaishyu_astrologer_revenue_${fromDateIst}_to_${toDateIst}.${q.format === 'excel' ? 'xls' : 'csv'}`;
      if (q.format === 'excel') {
        const tableRows = res.rows
          .map(
            (r) =>
              `<tr><td>${String(r.id)}</td><td>${String(r.astrologer_name ?? '')}</td><td>${String(r.district ?? '')}</td><td>${String(r.city ?? '')}</td><td>${String(r.plan_name ?? '')}</td><td>${Number(r.purchased_amount_inr ?? 0)}</td><td>${String(r.payment_status ?? '')}</td><td>${String(r.subscription_status ?? '')}</td><td>${r.is_renewal ? 'YES' : 'NO'}</td><td>${String(r.transaction_ref ?? '')}</td></tr>`
          )
          .join('');
        const html = `<html><head><meta charset="utf-8" /></head><body><table border="1"><thead><tr>${headers.slice(0, 10).map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${tableRows}</tbody></table></body></html>`;
        return reply
          .header('Content-Type', 'application/vnd.ms-excel; charset=utf-8')
          .header('Content-Disposition', `attachment; filename="${filename}"`)
          .send(html);
      }

      return reply
        .header('Content-Type', 'text/csv; charset=utf-8')
        .header('Content-Disposition', `attachment; filename="${filename}"`)
        .send('\uFEFF' + lines.join('\r\n'));
    }
  );
}
