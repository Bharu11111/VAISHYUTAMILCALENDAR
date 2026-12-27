import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DatabaseClient, DbExecutor } from '../db/pool.js';
import {
  bumpContentVersion,
  type AuthenticatedStaffContext,
  type createAuthGuards,
  writeAdminAuditLog,
} from '../middleware/auth.js';
import { AppError, isoDateSchema, ok, parseOrThrow } from '../utils/http.js';

const RELIGIONS = [
  'TAMIL_TRADITIONAL',
  'HINDU',
  'ISLAMIC',
  'CHRISTIAN',
  'JAIN',
  'BUDDHIST',
  'SIKH',
  'NATIONAL',
  'SECULAR_SPECIAL',
  'MULTI_FAITH',
] as const;

const CALC_TYPES = [
  'FIXED',
  'PANCHANGAM_CALCULATED',
  'LUNAR_CALCULATED',
  'OFFICIALLY_ANNOUNCED',
  'MANUALLY_VERIFIED',
] as const;

const HOLIDAY_CLASSES = [
  'NONE',
  'TN_PUBLIC_HOLIDAY',
  'TN_OPTIONAL_HOLIDAY',
  'TN_NATIONAL_HOLIDAY',
] as const;

const WORKFLOW_STATUSES = [
  'DRAFT',
  'TENTATIVE',
  'UNDER_VERIFICATION',
  'VERIFIED',
  'OFFICIALLY_CONFIRMED',
  'APPROVED',
  'PUBLISHED',
  'ARCHIVED',
] as const;

const SOURCE_TYPES = [
  'GOVT_ORDER',
  'GOVT_WEBSITE',
  'RELIGIOUS_AUTHORITY',
  'PANCHANGAM_REF',
  'OFFICIAL_CALENDAR',
  'EDITORIAL_REF',
] as const;

async function writeFestivalAudit(
  db: DbExecutor,
  staff: AuthenticatedStaffContext,
  entityType:
    | 'CATEGORY'
    | 'FESTIVAL_MASTER'
    | 'OCCURRENCE'
    | 'GOVT_HOLIDAY'
    | 'CALENDAR_YEAR'
    | 'SOURCE'
    | 'ASSET'
    | 'IMPORT'
    | 'SETTINGS',
  entityId: string,
  action: string,
  summary: string,
  metadata: Record<string, unknown> = {}
) {
  await db.query(
    `INSERT INTO festival_audit_logs
       (entity_type, entity_id, action, summary, actor_staff_id, actor_name, actor_role, metadata)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)`,
    [entityType, entityId, action, summary, staff.staffId, staff.name, staff.roleName, JSON.stringify(metadata)]
  );
  await writeAdminAuditLog(db, staff, 'calendar', action, summary, 'SUCCESS', { entityType, entityId, ...metadata });
}

function csvEscape(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function parseCsvLines(csvText: string): Array<Record<string, string>> {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
  if (lines.length < 2) return [];

  const splitRow = (line: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitRow(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9_]+/g, '_'));
  return lines.slice(1).map((line) => {
    const cols = splitRow(line);
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] ?? '';
    });
    return obj;
  });
}

async function computeMissingDataReport(db: DatabaseClient, year: number) {
  const [settingsRes, yearRes, countsRes, fixedMissingRes, unapprovedRes, tnHolRes, islamicTentRes] =
    await Promise.all([
      db.query<Record<string, unknown>>(`SELECT * FROM festival_settings WHERE id = 1`),
      db.query<Record<string, unknown>>(`SELECT * FROM calendar_years WHERE year = $1`, [year]),
      db.query<Record<string, unknown>>(
        `SELECT
           COUNT(*)::int AS total_occurrences,
           COUNT(*) FILTER (WHERE workflow_status = 'DRAFT')::int AS draft_count,
           COUNT(*) FILTER (WHERE workflow_status = 'TENTATIVE')::int AS tentative_count,
           COUNT(*) FILTER (WHERE workflow_status = 'UNDER_VERIFICATION')::int AS under_verification_count,
           COUNT(*) FILTER (WHERE workflow_status IN ('VERIFIED','OFFICIALLY_CONFIRMED'))::int AS verified_count,
           COUNT(*) FILTER (WHERE workflow_status = 'APPROVED')::int AS approved_count,
           COUNT(*) FILTER (WHERE workflow_status = 'PUBLISHED')::int AS published_count,
           COUNT(*) FILTER (WHERE holiday_classification <> 'NONE' AND holiday_region_code = 'TN')::int AS tn_holidays_total,
           COUNT(*) FILTER (WHERE holiday_classification = 'TN_PUBLIC_HOLIDAY' AND workflow_status IN ('VERIFIED','OFFICIALLY_CONFIRMED','APPROVED','PUBLISHED'))::int AS tn_public_verified,
           COUNT(*) FILTER (WHERE holiday_classification <> 'NONE' AND (govt_order_number IS NULL OR govt_order_number = ''))::int AS tn_holidays_missing_go
         FROM festival_occurrences
         WHERE calendar_year = $1`,
        [year]
      ),
      db.query<{ festival_code: string; name_en: string; fixed_month: number; fixed_day: number }>(
        `SELECT fm.festival_code, fm.name_en, fm.fixed_month, fm.fixed_day
         FROM festival_masters fm
         WHERE fm.is_active = TRUE AND fm.date_calculation_type = 'FIXED'
           AND fm.fixed_month IS NOT NULL AND fm.fixed_day IS NOT NULL
           AND NOT EXISTS (
             SELECT 1 FROM festival_occurrences fo
             WHERE fo.festival_id = fm.id AND fo.calendar_year = $1
           )
         ORDER BY fm.fixed_month, fm.fixed_day`,
        [year]
      ),
      db.query<{ id: string; name_en: string; start_date_ist: string; workflow_status: string }>(
        `SELECT fo.id, COALESCE(fo.override_title_en, fm.name_en) AS name_en,
                fo.start_date_ist::text AS start_date_ist, fo.workflow_status
         FROM festival_occurrences fo
         JOIN festival_masters fm ON fm.id = fo.festival_id
         WHERE fo.calendar_year = $1 AND fo.workflow_status IN ('DRAFT','UNDER_VERIFICATION')
         ORDER BY fo.start_date_ist ASC LIMIT 50`,
        [year]
      ),
      db.query<{ id: string; name_en: string; start_date_ist: string; holiday_classification: string; govt_order_number: string | null }>(
        `SELECT fo.id, COALESCE(fo.override_title_en, fm.name_en) AS name_en,
                fo.start_date_ist::text AS start_date_ist, fo.holiday_classification, fo.govt_order_number
         FROM festival_occurrences fo
         JOIN festival_masters fm ON fm.id = fo.festival_id
         WHERE fo.calendar_year = $1 AND fo.holiday_classification <> 'NONE'
         ORDER BY fo.start_date_ist ASC`,
        [year]
      ),
      db.query<{ id: string; name_en: string; start_date_ist: string; workflow_status: string; is_tentative: boolean }>(
        `SELECT fo.id, COALESCE(fo.override_title_en, fm.name_en) AS name_en,
                fo.start_date_ist::text AS start_date_ist, fo.workflow_status, fo.is_tentative
         FROM festival_occurrences fo
         JOIN festival_masters fm ON fm.id = fo.festival_id
         WHERE fo.calendar_year = $1 AND fm.is_islamic_lunar = TRUE
         ORDER BY fo.start_date_ist ASC`,
        [year]
      ),
    ]);

  const settings = settingsRes.rows[0] ?? {};
  const counts = countsRes.rows[0] ?? {};
  const blockers: string[] = [];
  const warnings: string[] = [];

  if (!yearRes.rows[0]) {
    blockers.push(`Calendar year ${year} is not registered in calendar_years.`);
  }
  if (Number(counts.total_occurrences ?? 0) === 0) {
    blockers.push(`No festival occurrences exist for ${year}. Run the Annual Calendar Generator first.`);
  }
  const minTn = Number(settings.min_required_tn_public_holidays ?? 1);
  if (settings.block_publish_when_tn_holidays_incomplete !== false && Number(counts.tn_holidays_total ?? 0) < minTn) {
    blockers.push(`At least ${minTn} verified Tamil Nadu Government Holiday is required before publishing ${year}.`);
  }
  if (settings.require_govt_order_for_tn_holidays !== false && Number(counts.tn_holidays_missing_go ?? 0) > 0) {
    blockers.push(`${counts.tn_holidays_missing_go} Tamil Nadu Government Holiday(s) are missing an official Government Order reference.`);
  }
  if (Number(counts.draft_count ?? 0) > 0 || Number(counts.under_verification_count ?? 0) > 0) {
    blockers.push(`${Number(counts.draft_count ?? 0) + Number(counts.under_verification_count ?? 0)} occurrence(s) are still DRAFT or UNDER_VERIFICATION.`);
  }
  if (fixedMissingRes.rows.length > 0) {
    warnings.push(`${fixedMissingRes.rows.length} active fixed-date festival(s) have not been generated for ${year}.`);
  }
  const islamicUnconfirmed = islamicTentRes.rows.filter((r) => r.is_tentative).length;
  if (islamicUnconfirmed > 0) {
    warnings.push(`${islamicUnconfirmed} Islamic lunar festival(s) are marked TENTATIVE (will display tentative indicator publicly).`);
  }

  return {
    year,
    yearRecord: yearRes.rows[0] ?? null,
    summary: counts,
    readyToPublish: blockers.length === 0,
    blockers,
    warnings,
    missingFixedMasters: fixedMissingRes.rows,
    unapprovedOccurrences: unapprovedRes.rows,
    tnHolidays: tnHolRes.rows,
    islamicLunarOccurrences: islamicTentRes.rows,
  };
}

export function registerEnterpriseFestivalRoutes(
  app: FastifyInstance,
  db: DatabaseClient,
  guards: ReturnType<typeof createAuthGuards>
) {
  // ==========================================================================
  // 1. PUBLIC CALENDAR & ANDROID OFFLINE SYNC ENDPOINTS (PUBLISHED ONLY!)
  // ==========================================================================
  app.get('/api/v1/calendar/categories', async () => {
    const res = await db.query(
      `SELECT id, code, name_ta, name_en, icon, color_hex, description_ta, description_en, display_order
       FROM festival_categories WHERE is_active = TRUE ORDER BY display_order ASC, name_en ASC`
    );
    return ok(res.rows);
  });

  app.get('/api/v1/calendar/regions', async () => {
    const res = await db.query(
      `SELECT code, name_ta, name_en, scope_type, is_holiday_supported
       FROM festival_regions WHERE is_active = TRUE ORDER BY display_order ASC`
    );
    return ok(res.rows);
  });

  app.get('/api/v1/calendar/assets/:id', async (req, reply) => {
    const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
    const res = await db.query<{ mime_type: string; file_name: string; file_data: Buffer }>(
      `SELECT mime_type, file_name, file_data FROM festival_assets WHERE id = $1`,
      [id]
    );
    const asset = res.rows[0];
    if (!asset) throw new AppError(404, 'ASSET_NOT_FOUND', 'Festival asset not found');
    return reply
      .header('Content-Type', asset.mime_type)
      .header('Content-Disposition', `inline; filename="${asset.file_name.replace(/"/g, '')}"`)
      .header('Cache-Control', 'public, max-age=86400')
      .send(asset.file_data);
  });

  app.get('/api/v1/calendar/festivals', async (req) => {
    const q = parseOrThrow(
      z.object({
        year: z.coerce.number().int().min(2020).max(2150),
        month: z.coerce.number().int().min(1).max(12).optional(),
        category: z.string().max(60).optional(),
        region: z.string().max(24).optional(),
        holidayOnly: z.coerce.boolean().default(false),
      }),
      req.query
    );

    const params: unknown[] = [q.year];
    const conds: string[] = [`fo.calendar_year = $1`, `fo.workflow_status = 'PUBLISHED'`];
    if (q.month) {
      params.push(q.month);
      conds.push(`(EXTRACT(MONTH FROM fo.start_date_ist) = $${params.length} OR EXTRACT(MONTH FROM fo.end_date_ist) = $${params.length})`);
    }
    if (q.category) {
      params.push(q.category);
      conds.push(`fc.code = $${params.length}`);
    }
    if (q.region) {
      params.push(q.region);
      conds.push(`(EXISTS (SELECT 1 FROM festival_occurrence_regions r WHERE r.occurrence_id = fo.id AND r.region_code IN ($${params.length}, 'ALL_INDIA')) OR $${params.length} = ANY(fm.associated_regions) OR 'ALL_INDIA' = ANY(fm.associated_regions))`);
    }
    if (q.holidayOnly) {
      conds.push(`fo.holiday_classification <> 'NONE' AND fo.holiday_region_code = 'TN'`);
    }

    const res = await db.query(
      `SELECT fo.id, fo.calendar_year, fo.start_date_ist::text AS start_date_ist, fo.end_date_ist::text AS end_date_ist,
              fo.tamil_date_label, fo.date_calculation_type, fo.date_status,
              fo.holiday_classification, fo.holiday_region_code,
              fo.govt_order_number, fo.govt_order_date::text AS govt_order_date, fo.govt_order_source_url,
              fo.is_tentative, fo.display_priority,
              fm.id AS festival_id, fm.festival_code,
              COALESCE(fo.override_title_ta, fm.name_ta) AS name_ta,
              COALESCE(fo.override_title_en, fm.name_en) AS name_en,
              COALESCE(fo.override_description_ta, fm.description_ta) AS description_ta,
              COALESCE(fo.override_description_en, fm.description_en) AS description_en,
              fm.religion_classification, fm.is_islamic_lunar,
              COALESCE(fm.image_url, CASE WHEN fm.primary_image_asset_id IS NOT NULL THEN '/api/v1/calendar/assets/' || fm.primary_image_asset_id::text ELSE NULL END) AS image_url,
              fc.code AS category_code, fc.name_ta AS category_ta, fc.name_en AS category_en,
              fc.icon AS category_icon, fc.color_hex AS category_color,
              COALESCE((SELECT array_agg(r.region_code ORDER BY r.region_code) FROM festival_occurrence_regions r WHERE r.occurrence_id = fo.id), fm.associated_regions) AS regions
       FROM festival_occurrences fo
       JOIN festival_masters fm ON fm.id = fo.festival_id
       JOIN festival_categories fc ON fc.id = fm.category_id
       WHERE ${conds.join(' AND ')}
       ORDER BY fo.start_date_ist ASC, fo.display_priority DESC`,
      params
    );
    return ok(res.rows);
  });

  app.get('/api/v1/calendar/festivals/date/:date', async (req) => {
    const { date } = parseOrThrow(z.object({ date: isoDateSchema }), req.params);
    const res = await db.query(
      `SELECT fo.id, fo.calendar_year, fo.start_date_ist::text AS start_date_ist, fo.end_date_ist::text AS end_date_ist,
              fo.tamil_date_label, fo.date_calculation_type, fo.date_status,
              fo.holiday_classification, fo.holiday_region_code,
              fo.govt_order_number, fo.govt_order_date::text AS govt_order_date, fo.govt_order_source_url,
              fo.is_tentative, fo.display_priority,
              fm.festival_code,
              COALESCE(fo.override_title_ta, fm.name_ta) AS name_ta,
              COALESCE(fo.override_title_en, fm.name_en) AS name_en,
              COALESCE(fo.override_description_ta, fm.description_ta) AS description_ta,
              COALESCE(fo.override_description_en, fm.description_en) AS description_en,
              fm.religion_classification, fm.is_islamic_lunar,
              COALESCE(fm.image_url, CASE WHEN fm.primary_image_asset_id IS NOT NULL THEN '/api/v1/calendar/assets/' || fm.primary_image_asset_id::text ELSE NULL END) AS image_url,
              fc.code AS category_code, fc.name_ta AS category_ta, fc.name_en AS category_en,
              fc.icon AS category_icon, fc.color_hex AS category_color,
              COALESCE((SELECT array_agg(r.region_code ORDER BY r.region_code) FROM festival_occurrence_regions r WHERE r.occurrence_id = fo.id), fm.associated_regions) AS regions
       FROM festival_occurrences fo
       JOIN festival_masters fm ON fm.id = fo.festival_id
       JOIN festival_categories fc ON fc.id = fm.category_id
       WHERE fo.workflow_status = 'PUBLISHED'
         AND $1::date BETWEEN fo.start_date_ist AND fo.end_date_ist
       ORDER BY CASE WHEN fo.holiday_classification <> 'NONE' THEN 0 ELSE 1 END, fo.display_priority DESC`,
      [date]
    );
    return ok({
      dateIst: date,
      count: res.rows.length,
      hasTnGovtHoliday: res.rows.some((r) => r.holiday_classification !== 'NONE' && r.holiday_region_code === 'TN'),
      items: res.rows,
    });
  });

  app.get('/api/v1/calendar/holidays', async (req) => {
    const q = parseOrThrow(
      z.object({
        year: z.coerce.number().int().min(2020).max(2150),
        region: z.string().default('TN'),
      }),
      req.query
    );
    // Strict TN-only initial scope: non-TN regions return empty with clear note (never misclassified)
    if (q.region.toUpperCase() !== 'TN') {
      return ok({
        year: q.year,
        region: q.region.toUpperCase(),
        supported: false,
        message: 'Government Holiday coverage is currently limited to Tamil Nadu (TN).',
        items: [],
      });
    }

    const res = await db.query(
      `SELECT fo.id, fo.calendar_year, fo.start_date_ist::text AS start_date_ist, fo.end_date_ist::text AS end_date_ist,
              fo.tamil_date_label, fo.holiday_classification, fo.holiday_region_code,
              fo.govt_order_number, fo.govt_order_date::text AS govt_order_date, fo.govt_order_source_url,
              CASE WHEN fo.govt_order_asset_id IS NOT NULL THEN '/api/v1/calendar/assets/' || fo.govt_order_asset_id::text ELSE NULL END AS govt_order_pdf_url,
              fo.is_tentative,
              fm.festival_code,
              COALESCE(fo.override_title_ta, fm.name_ta) AS name_ta,
              COALESCE(fo.override_title_en, fm.name_en) AS name_en
       FROM festival_occurrences fo
       JOIN festival_masters fm ON fm.id = fo.festival_id
       WHERE fo.calendar_year = $1
         AND fo.workflow_status = 'PUBLISHED'
         AND fo.holiday_classification <> 'NONE'
         AND fo.holiday_region_code = 'TN'
       ORDER BY fo.start_date_ist ASC`,
      [q.year]
    );
    return ok({ year: q.year, region: 'TN', supported: true, items: res.rows });
  });

  // Android Offline Version-Based Incremental Sync Endpoint
  app.get('/api/v1/calendar/festivals/sync', async (req) => {
    const q = parseOrThrow(
      z.object({
        year: z.coerce.number().int().min(2020).max(2150),
        sinceVersion: z.coerce.number().int().min(0).default(0),
        full: z.coerce.boolean().default(false),
      }),
      req.query
    );

    const [yrRes, setRes] = await Promise.all([
      db.query<{ festival_sync_version: number; festival_workflow_status: string; festival_published_at: string | null }>(
        `SELECT festival_sync_version, festival_workflow_status, festival_published_at FROM calendar_years WHERE year = $1`,
        [q.year]
      ),
      db.query<{ global_sync_version: number }>(`SELECT global_sync_version FROM festival_settings WHERE id = 1`),
    ]);

    const yearVersion = Number(yrRes.rows[0]?.festival_sync_version ?? 0);
    const globalVersion = Number(setRes.rows[0]?.global_sync_version ?? 1);
    const effectiveVersion = yearVersion * 1000 + globalVersion;

    if (!q.full && q.sinceVersion > 0 && q.sinceVersion >= effectiveVersion) {
      return ok({
        year: q.year,
        upToDate: true,
        syncVersion: effectiveVersion,
        festivalWorkflowStatus: yrRes.rows[0]?.festival_workflow_status ?? 'DRAFT',
        categories: [],
        occurrences: [],
      });
    }

    const [cats, occs] = await Promise.all([
      db.query(`SELECT id, code, name_ta, name_en, icon, color_hex, display_order FROM festival_categories WHERE is_active = TRUE ORDER BY display_order ASC`),
      db.query(
        `SELECT fo.id, fo.calendar_year, fo.start_date_ist::text AS start_date_ist, fo.end_date_ist::text AS end_date_ist,
                fo.tamil_date_label, fo.date_calculation_type, fo.date_status,
                fo.holiday_classification, fo.holiday_region_code,
                fo.govt_order_number, fo.govt_order_date::text AS govt_order_date,
                fo.is_tentative, fo.display_priority,
                fm.festival_code,
                COALESCE(fo.override_title_ta, fm.name_ta) AS name_ta,
                COALESCE(fo.override_title_en, fm.name_en) AS name_en,
                COALESCE(fo.override_description_ta, fm.description_ta) AS description_ta,
                COALESCE(fo.override_description_en, fm.description_en) AS description_en,
                fm.religion_classification, fm.is_islamic_lunar,
                fc.code AS category_code, fc.name_ta AS category_ta, fc.name_en AS category_en,
                fc.icon AS category_icon, fc.color_hex AS category_color,
                COALESCE((SELECT array_agg(r.region_code ORDER BY r.region_code) FROM festival_occurrence_regions r WHERE r.occurrence_id = fo.id), fm.associated_regions) AS regions
         FROM festival_occurrences fo
         JOIN festival_masters fm ON fm.id = fo.festival_id
         JOIN festival_categories fc ON fc.id = fm.category_id
         WHERE fo.calendar_year = $1 AND fo.workflow_status = 'PUBLISHED'
         ORDER BY fo.start_date_ist ASC, fo.display_priority DESC`,
        [q.year]
      ),
    ]);

    return ok({
      year: q.year,
      upToDate: false,
      syncVersion: effectiveVersion,
      festivalWorkflowStatus: yrRes.rows[0]?.festival_workflow_status ?? 'DRAFT',
      publishedAt: yrRes.rows[0]?.festival_published_at ?? null,
      categories: cats.rows,
      occurrences: occs.rows,
    });
  });

  // ==========================================================================
  // 2. ADMIN DASHBOARD & CATEGORIES CMS
  // ==========================================================================
  app.get(
    '/api/v1/admin/calendar/festival-dashboard',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'view') },
    async (req) => {
      const { year } = parseOrThrow(z.object({ year: z.coerce.number().int().default(2027) }), req.query);
      const [kpis, byCategory, years, missing] = await Promise.all([
        db.query(
          `SELECT
             (SELECT COUNT(*)::int FROM festival_categories WHERE is_active = TRUE) AS active_categories,
             (SELECT COUNT(*)::int FROM festival_masters WHERE is_active = TRUE) AS active_masters,
             (SELECT COUNT(*)::int FROM festival_sources) AS total_sources,
             (SELECT COUNT(*)::int FROM festival_assets) AS total_assets,
             (SELECT COUNT(*)::int FROM festival_occurrences WHERE calendar_year = $1) AS year_occurrences,
             (SELECT COUNT(*)::int FROM festival_occurrences WHERE calendar_year = $1 AND workflow_status = 'PUBLISHED') AS year_published,
             (SELECT COUNT(*)::int FROM festival_occurrences WHERE calendar_year = $1 AND holiday_classification <> 'NONE' AND holiday_region_code = 'TN') AS year_tn_holidays,
             (SELECT COUNT(*)::int FROM festival_occurrences WHERE calendar_year = $1 AND is_tentative = TRUE) AS year_tentative`,
          [year]
        ),
        db.query(
          `SELECT fc.code, fc.name_ta, fc.name_en, fc.color_hex,
                  COUNT(DISTINCT fm.id)::int AS masters_count,
                  COUNT(DISTINCT fo.id)::int AS year_occurrences_count
           FROM festival_categories fc
           LEFT JOIN festival_masters fm ON fm.category_id = fc.id AND fm.is_active = TRUE
           LEFT JOIN festival_occurrences fo ON fo.festival_id = fm.id AND fo.calendar_year = $1
           GROUP BY fc.id ORDER BY fc.display_order ASC`,
          [year]
        ),
        db.query(
          `SELECT year, status, festival_workflow_status, festival_sync_version, festival_published_at,
                  (SELECT COUNT(*)::int FROM festival_occurrences fo WHERE fo.calendar_year = calendar_years.year) AS occurrences_count,
                  (SELECT COUNT(*)::int FROM festival_occurrences fo WHERE fo.calendar_year = calendar_years.year AND fo.holiday_classification <> 'NONE') AS tn_holidays_count
           FROM calendar_years ORDER BY year ASC`
        ),
        computeMissingDataReport(db, year),
      ]);
      return ok({ year, kpis: kpis.rows[0], byCategory: byCategory.rows, years: years.rows, missingReport: missing });
    }
  );

  app.get(
    '/api/v1/admin/calendar/categories',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'view') },
    async () => {
      const res = await db.query(
        `SELECT fc.*, COUNT(fm.id)::int AS masters_count
         FROM festival_categories fc
         LEFT JOIN festival_masters fm ON fm.category_id = fc.id
         GROUP BY fc.id ORDER BY fc.display_order ASC, fc.name_en ASC`
      );
      return ok(res.rows);
    }
  );

  app.post(
    '/api/v1/admin/calendar/categories',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'manage_categories') },
    async (req, reply) => {
      const body = parseOrThrow(
        z.object({
          code: z.string().regex(/^[A-Z0-9_]{3,40}$/),
          nameTa: z.string().min(1).max(120),
          nameEn: z.string().min(1).max(120),
          icon: z.string().max(40).default('sparkles'),
          colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#C59B27'),
          descriptionTa: z.string().max(300).default(''),
          descriptionEn: z.string().max(300).default(''),
          displayOrder: z.coerce.number().int().min(1).max(200).default(50),
          isActive: z.boolean().default(true),
        }),
        req.body
      );

      const created = await db.withTransaction(async (tx) => {
        const res = await tx.query(
          `INSERT INTO festival_categories
             (code, name_ta, name_en, icon, color_hex, description_ta, description_en, display_order, is_active)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
          [body.code, body.nameTa, body.nameEn, body.icon, body.colorHex, body.descriptionTa, body.descriptionEn, body.displayOrder, body.isActive]
        );
        await writeFestivalAudit(tx, req.staffAuth!, 'CATEGORY', String(res.rows[0].id), 'CREATE_CATEGORY', `Created category ${body.code}`);
        return res.rows[0];
      });
      return reply.code(201).send(ok(created));
    }
  );

  app.put(
    '/api/v1/admin/calendar/categories/:id',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'manage_categories') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      const body = parseOrThrow(
        z.object({
          nameTa: z.string().min(1).max(120).optional(),
          nameEn: z.string().min(1).max(120).optional(),
          icon: z.string().max(40).optional(),
          colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
          descriptionTa: z.string().max(300).optional(),
          descriptionEn: z.string().max(300).optional(),
          displayOrder: z.coerce.number().int().min(1).max(200).optional(),
          isActive: z.boolean().optional(),
        }),
        req.body
      );
      const updated = await db.withTransaction(async (tx) => {
        const res = await tx.query(
          `UPDATE festival_categories
           SET name_ta = COALESCE($2, name_ta), name_en = COALESCE($3, name_en),
               icon = COALESCE($4, icon), color_hex = COALESCE($5, color_hex),
               description_ta = COALESCE($6, description_ta), description_en = COALESCE($7, description_en),
               display_order = COALESCE($8, display_order), is_active = COALESCE($9, is_active),
               updated_at = NOW()
           WHERE id = $1 RETURNING *`,
          [id, body.nameTa ?? null, body.nameEn ?? null, body.icon ?? null, body.colorHex ?? null, body.descriptionTa ?? null, body.descriptionEn ?? null, body.displayOrder ?? null, body.isActive ?? null]
        );
        if (!res.rows[0]) throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found');
        await writeFestivalAudit(tx, req.staffAuth!, 'CATEGORY', id, 'UPDATE_CATEGORY', `Updated category ${res.rows[0].code}`);
        return res.rows[0];
      });
      return ok(updated);
    }
  );

  // ==========================================================================
  // 3. ADMIN FESTIVAL MASTER CATALOG CRUD + REGIONAL ALTERNATE NAMES
  // ==========================================================================
  app.get(
    '/api/v1/admin/calendar/festivals',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'view') },
    async (req) => {
      const q = parseOrThrow(
        z.object({
          category: z.string().optional(),
          religion: z.string().optional(),
          region: z.string().optional(),
          calcType: z.string().optional(),
          q: z.string().max(100).optional(),
        }),
        req.query
      );
      const params: unknown[] = [];
      const conds: string[] = ['TRUE'];
      if (q.category) { params.push(q.category); conds.push(`fc.code = $${params.length}`); }
      if (q.religion) { params.push(q.religion); conds.push(`fm.religion_classification = $${params.length}`); }
      if (q.region) { params.push(q.region); conds.push(`$${params.length} = ANY(fm.associated_regions)`); }
      if (q.calcType) { params.push(q.calcType); conds.push(`fm.date_calculation_type = $${params.length}`); }
      if (q.q?.trim()) {
        params.push(`%${q.q.trim()}%`);
        conds.push(`(fm.name_en ILIKE $${params.length} OR fm.name_ta ILIKE $${params.length} OR fm.festival_code ILIKE $${params.length})`);
      }

      const res = await db.query(
        `SELECT fm.*,
                fc.code AS category_code, fc.name_ta AS category_ta, fc.name_en AS category_en, fc.color_hex AS category_color,
                COALESCE(fm.image_url, CASE WHEN fm.primary_image_asset_id IS NOT NULL THEN '/api/v1/calendar/assets/' || fm.primary_image_asset_id::text ELSE NULL END) AS resolved_image_url,
                COALESCE((SELECT jsonb_agg(jsonb_build_object('id', ft.id, 'regionCode', ft.region_code, 'nameTa', ft.alternate_name_ta, 'nameEn', ft.alternate_name_en))
                          FROM festival_translations ft WHERE ft.festival_id = fm.id), '[]'::jsonb) AS translations,
                (SELECT COUNT(*)::int FROM festival_occurrences fo WHERE fo.festival_id = fm.id) AS occurrences_count
         FROM festival_masters fm
         JOIN festival_categories fc ON fc.id = fm.category_id
         WHERE ${conds.join(' AND ')}
         ORDER BY fc.display_order ASC, fm.name_en ASC`,
        params
      );
      return ok(res.rows);
    }
  );

  const festivalMasterSchema = z.object({
    festivalCode: z.string().regex(/^[A-Z0-9_]{3,60}$/),
    nameTa: z.string().min(1).max(160),
    nameEn: z.string().min(1).max(160),
    descriptionTa: z.string().max(1500).default(''),
    descriptionEn: z.string().max(1500).default(''),
    categoryId: z.string().uuid(),
    religionClassification: z.enum(RELIGIONS).default('HINDU'),
    dateCalculationType: z.enum(CALC_TYPES).default('MANUALLY_VERIFIED'),
    fixedMonth: z.coerce.number().int().min(1).max(12).nullable().optional(),
    fixedDay: z.coerce.number().int().min(1).max(31).nullable().optional(),
    recurrenceRule: z.record(z.string(), z.unknown()).default({}),
    defaultDurationDays: z.coerce.number().int().min(1).max(30).default(1),
    associatedRegions: z.array(z.string()).min(1).default(['ALL_INDIA']),
    primaryImageAssetId: z.string().uuid().nullable().optional(),
    imageUrl: z.string().max(300).nullable().optional(),
    requiresAnnualVerification: z.boolean().default(true),
    isIslamicLunar: z.boolean().default(false),
    isActive: z.boolean().default(true),
    translations: z
      .array(
        z.object({
          regionCode: z.string().max(24).nullable().optional(),
          nameTa: z.string().max(160).default(''),
          nameEn: z.string().min(1).max(160),
        })
      )
      .optional(),
  });

  app.post(
    '/api/v1/admin/calendar/festivals',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'create') },
    async (req, reply) => {
      const body = parseOrThrow(festivalMasterSchema, req.body);
      const created = await db.withTransaction(async (tx) => {
        const res = await tx.query(
          `INSERT INTO festival_masters
             (festival_code, name_ta, name_en, description_ta, description_en, category_id,
              religion_classification, date_calculation_type, fixed_month, fixed_day, recurrence_rule,
              default_duration_days, associated_regions, primary_image_asset_id, image_url,
              requires_annual_verification, is_islamic_lunar, is_active, created_by_staff_id)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13,$14,$15,$16,$17,$18,$19)
           RETURNING *`,
          [
            body.festivalCode, body.nameTa, body.nameEn, body.descriptionTa, body.descriptionEn,
            body.categoryId, body.religionClassification, body.dateCalculationType,
            body.fixedMonth ?? null, body.fixedDay ?? null, JSON.stringify(body.recurrenceRule),
            body.defaultDurationDays, body.associatedRegions, body.primaryImageAssetId ?? null,
            body.imageUrl ?? null, body.requiresAnnualVerification,
            body.isIslamicLunar || body.religionClassification === 'ISLAMIC', body.isActive,
            req.staffAuth!.staffId,
          ]
        );
        const master = res.rows[0];
        if (body.translations?.length) {
          for (const tr of body.translations) {
            await tx.query(
              `INSERT INTO festival_translations (festival_id, region_code, alternate_name_ta, alternate_name_en)
               VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
              [master.id, tr.regionCode ?? null, tr.nameTa, tr.nameEn]
            );
          }
        }
        await writeFestivalAudit(tx, req.staffAuth!, 'FESTIVAL_MASTER', String(master.id), 'CREATE_FESTIVAL_MASTER', `Created festival master ${body.festivalCode}`);
        return master;
      });
      return reply.code(201).send(ok(created));
    }
  );

  app.put(
    '/api/v1/admin/calendar/festivals/:id',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'edit') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      const body = parseOrThrow(festivalMasterSchema.partial(), req.body);
      const updated = await db.withTransaction(async (tx) => {
        const curRes = await tx.query<Record<string, unknown>>(`SELECT * FROM festival_masters WHERE id = $1 FOR UPDATE`, [id]);
        if (!curRes.rows[0]) throw new AppError(404, 'FESTIVAL_NOT_FOUND', 'Festival master not found');
        const cur = curRes.rows[0];
        const res = await tx.query(
          `UPDATE festival_masters
           SET name_ta = $2, name_en = $3, description_ta = $4, description_en = $5,
               category_id = $6, religion_classification = $7, date_calculation_type = $8,
               fixed_month = $9, fixed_day = $10, default_duration_days = $11,
               associated_regions = $12, primary_image_asset_id = $13, image_url = $14,
               requires_annual_verification = $15, is_islamic_lunar = $16, is_active = $17,
               updated_at = NOW()
           WHERE id = $1 RETURNING *`,
          [
            id,
            body.nameTa ?? cur.name_ta,
            body.nameEn ?? cur.name_en,
            body.descriptionTa ?? cur.description_ta,
            body.descriptionEn ?? cur.description_en,
            body.categoryId ?? cur.category_id,
            body.religionClassification ?? cur.religion_classification,
            body.dateCalculationType ?? cur.date_calculation_type,
            body.fixedMonth !== undefined ? body.fixedMonth : cur.fixed_month,
            body.fixedDay !== undefined ? body.fixedDay : cur.fixed_day,
            body.defaultDurationDays ?? cur.default_duration_days,
            body.associatedRegions ?? cur.associated_regions,
            body.primaryImageAssetId !== undefined ? body.primaryImageAssetId : cur.primary_image_asset_id,
            body.imageUrl !== undefined ? body.imageUrl : cur.image_url,
            body.requiresAnnualVerification !== undefined ? body.requiresAnnualVerification : cur.requires_annual_verification,
            body.isIslamicLunar !== undefined ? body.isIslamicLunar : cur.is_islamic_lunar,
            body.isActive !== undefined ? body.isActive : cur.is_active,
          ]
        );
        if (body.translations) {
          await tx.query(`DELETE FROM festival_translations WHERE festival_id = $1`, [id]);
          for (const tr of body.translations) {
            await tx.query(
              `INSERT INTO festival_translations (festival_id, region_code, alternate_name_ta, alternate_name_en)
               VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
              [id, tr.regionCode ?? null, tr.nameTa, tr.nameEn]
            );
          }
        }
        await writeFestivalAudit(tx, req.staffAuth!, 'FESTIVAL_MASTER', id, 'UPDATE_FESTIVAL_MASTER', `Updated festival master ${cur.festival_code}`);
        return res.rows[0];
      });
      return ok(updated);
    }
  );

  app.delete(
    '/api/v1/admin/calendar/festivals/:id',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'delete') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      await db.withTransaction(async (tx) => {
        const occ = await tx.query<{ cnt: number }>(`SELECT COUNT(*)::int AS cnt FROM festival_occurrences WHERE festival_id = $1`, [id]);
        if ((occ.rows[0]?.cnt ?? 0) > 0) {
          throw new AppError(409, 'FESTIVAL_HAS_OCCURRENCES', 'Cannot delete a festival master that has yearly occurrences. Deactivate it instead.');
        }
        const del = await tx.query(`DELETE FROM festival_masters WHERE id = $1 RETURNING festival_code`, [id]);
        if (!del.rows[0]) throw new AppError(404, 'FESTIVAL_NOT_FOUND', 'Festival master not found');
        await writeFestivalAudit(tx, req.staffAuth!, 'FESTIVAL_MASTER', id, 'DELETE_FESTIVAL_MASTER', `Deleted unused festival master ${del.rows[0].festival_code}`);
      });
      return ok({ deleted: true, id });
    }
  );

  // ==========================================================================
  // 4. ADMIN YEARLY OCCURRENCES + TN GOVERNMENT HOLIDAYS + 8-STATE WORKFLOW
  // ==========================================================================
  app.get(
    '/api/v1/admin/calendar/occurrences',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'view') },
    async (req) => {
      const q = parseOrThrow(
        z.object({
          year: z.coerce.number().int().min(2020).max(2150).optional(),
          month: z.coerce.number().int().min(1).max(12).optional(),
          category: z.string().optional(),
          religion: z.string().optional(),
          region: z.string().optional(),
          dateType: z.string().optional(),
          holidayType: z.string().optional(),
          workflowStatus: z.string().optional(),
          tnHolidaysOnly: z.coerce.boolean().default(false),
          q: z.string().max(100).optional(),
        }),
        req.query
      );

      const params: unknown[] = [];
      const conds: string[] = ['TRUE'];
      if (q.year) { params.push(q.year); conds.push(`fo.calendar_year = $${params.length}`); }
      if (q.month) {
        params.push(q.month);
        conds.push(`(EXTRACT(MONTH FROM fo.start_date_ist) = $${params.length} OR EXTRACT(MONTH FROM fo.end_date_ist) = $${params.length})`);
      }
      if (q.category) { params.push(q.category); conds.push(`fc.code = $${params.length}`); }
      if (q.religion) { params.push(q.religion); conds.push(`fm.religion_classification = $${params.length}`); }
      if (q.region) {
        params.push(q.region);
        conds.push(`(EXISTS (SELECT 1 FROM festival_occurrence_regions r WHERE r.occurrence_id = fo.id AND r.region_code = $${params.length}) OR $${params.length} = ANY(fm.associated_regions))`);
      }
      if (q.dateType) { params.push(q.dateType); conds.push(`fo.date_calculation_type = $${params.length}`); }
      if (q.holidayType && q.holidayType !== 'ALL') { params.push(q.holidayType); conds.push(`fo.holiday_classification = $${params.length}`); }
      if (q.tnHolidaysOnly) { conds.push(`fo.holiday_classification <> 'NONE' AND fo.holiday_region_code = 'TN'`); }
      if (q.workflowStatus && q.workflowStatus !== 'ALL') { params.push(q.workflowStatus); conds.push(`fo.workflow_status = $${params.length}`); }
      if (q.q?.trim()) {
        params.push(`%${q.q.trim()}%`);
        conds.push(`(fm.name_en ILIKE $${params.length} OR fm.name_ta ILIKE $${params.length} OR COALESCE(fo.govt_order_number,'') ILIKE $${params.length})`);
      }

      const res = await db.query(
        `SELECT fo.*, fo.start_date_ist::text AS start_date_str, fo.end_date_ist::text AS end_date_str,
                fo.govt_order_date::text AS govt_order_date_str,
                fm.festival_code, fm.name_ta AS master_name_ta, fm.name_en AS master_name_en,
                fm.religion_classification, fm.is_islamic_lunar,
                fc.code AS category_code, fc.name_ta AS category_ta, fc.name_en AS category_en, fc.color_hex AS category_color,
                vstaff.name AS verified_by_name, astaff.name AS approved_by_name,
                COALESCE((SELECT array_agg(r.region_code ORDER BY r.region_code) FROM festival_occurrence_regions r WHERE r.occurrence_id = fo.id), fm.associated_regions) AS regions,
                COALESCE((SELECT jsonb_agg(jsonb_build_object('id', fs.id, 'title', fs.title, 'sourceType', fs.source_type, 'sourceUrl', fs.source_url, 'documentReference', fs.document_reference))
                          FROM festival_occurrence_sources fos JOIN festival_sources fs ON fs.id = fos.source_id WHERE fos.occurrence_id = fo.id), '[]'::jsonb) AS sources
         FROM festival_occurrences fo
         JOIN festival_masters fm ON fm.id = fo.festival_id
         JOIN festival_categories fc ON fc.id = fm.category_id
         LEFT JOIN staff_users vstaff ON vstaff.id = fo.verified_by_staff_id
         LEFT JOIN staff_users astaff ON astaff.id = fo.approved_by_staff_id
         WHERE ${conds.join(' AND ')}
         ORDER BY fo.start_date_ist ASC, fo.display_priority DESC
         LIMIT 500`,
        params
      );
      return ok(res.rows);
    }
  );

  const occurrenceSchema = z.object({
    festivalId: z.string().uuid(),
    calendarYear: z.coerce.number().int().min(2020).max(2150),
    startDateIst: isoDateSchema,
    endDateIst: isoDateSchema.optional(),
    dateCalculationType: z.enum(CALC_TYPES).default('MANUALLY_VERIFIED'),
    dateStatus: z.enum(['CONFIRMED', 'TENTATIVE', 'PENDING_ANNOUNCEMENT']).default('TENTATIVE'),
    holidayClassification: z.enum(HOLIDAY_CLASSES).default('NONE'),
    holidayRegionCode: z.string().max(12).nullable().optional(),
    govtOrderNumber: z.string().max(120).nullable().optional(),
    govtOrderDate: isoDateSchema.nullable().optional(),
    govtOrderSourceUrl: z.string().max(400).nullable().optional(),
    govtOrderAssetId: z.string().uuid().nullable().optional(),
    workflowStatus: z.enum(WORKFLOW_STATUSES).default('DRAFT'),
    isTentative: z.boolean().optional(),
    displayPriority: z.coerce.number().int().min(1).max(100).default(50),
    overrideTitleTa: z.string().max(160).nullable().optional(),
    overrideTitleEn: z.string().max(160).nullable().optional(),
    overrideDescriptionTa: z.string().max(1500).nullable().optional(),
    overrideDescriptionEn: z.string().max(1500).nullable().optional(),
    adminNotes: z.string().max(1000).default(''),
    regions: z.array(z.string()).default([]),
    sourceIds: z.array(z.string().uuid()).default([]),
  });

  app.post(
    '/api/v1/admin/calendar/occurrences',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'create') },
    async (req, reply) => {
      const body = parseOrThrow(occurrenceSchema, req.body);
      const endDate = body.endDateIst ?? body.startDateIst;
      if (endDate < body.startDateIst) {
        throw new AppError(400, 'INVALID_DATES', 'End date must be on or after start date.');
      }

      // Strict Tamil Nadu-only government holiday boundary!
      const isHoliday = body.holidayClassification !== 'NONE';
      if (isHoliday && body.holidayRegionCode && body.holidayRegionCode.toUpperCase() !== 'TN') {
        throw new AppError(
          400,
          'TN_HOLIDAY_REGION_ONLY',
          'Government Holiday classification is restricted strictly to Tamil Nadu (TN). Regional festivals in other states must keep holidayClassification = NONE.'
        );
      }

      const created = await db.withTransaction(async (tx) => {
        const masterRes = await tx.query<{ id: string; festival_code: string; is_islamic_lunar: boolean; associated_regions: string[] }>(
          `SELECT id, festival_code, is_islamic_lunar, associated_regions FROM festival_masters WHERE id = $1`,
          [body.festivalId]
        );
        const master = masterRes.rows[0];
        if (!master) throw new AppError(404, 'FESTIVAL_NOT_FOUND', 'Festival master not found');

        // Look up real Tamil date from DE440s calendar_days if available
        const calDay = await tx.query<{ tamil_month: { ta: string; en: string }; tamil_date: number }>(
          `SELECT tamil_month, tamil_date FROM calendar_days WHERE date_ist = $1::date LIMIT 1`,
          [body.startDateIst]
        );
        const tamilLabel = calDay.rows[0]
          ? {
              ta: `${calDay.rows[0].tamil_month.ta} ${calDay.rows[0].tamil_date}`,
              en: `${calDay.rows[0].tamil_month.en} ${calDay.rows[0].tamil_date}`,
            }
          : {};

        // Enforce Islamic lunar tentative rule until explicitly OFFICIALLY_CONFIRMED
        const enforceTentative =
          master.is_islamic_lunar &&
          body.workflowStatus !== 'OFFICIALLY_CONFIRMED' &&
          body.dateStatus !== 'CONFIRMED';
        const effectiveTentative = body.isTentative ?? (enforceTentative || body.dateStatus === 'TENTATIVE');
        const effectiveWorkflow =
          master.is_islamic_lunar && body.workflowStatus === 'DRAFT' ? 'TENTATIVE' : body.workflowStatus;

        try {
          const ins = await tx.query<Record<string, unknown>>(
            `INSERT INTO festival_occurrences
               (festival_id, calendar_year, start_date_ist, end_date_ist, tamil_date_label,
                date_calculation_type, date_status, holiday_classification, holiday_region_code,
                govt_order_number, govt_order_date, govt_order_source_url, govt_order_asset_id,
                workflow_status, is_tentative, display_priority,
                override_title_ta, override_title_en, override_description_ta, override_description_en,
                admin_notes, created_by_staff_id)
             VALUES ($1,$2,$3::date,$4::date,$5::jsonb,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)
             RETURNING *`,
            [
              body.festivalId,
              body.calendarYear,
              body.startDateIst,
              endDate,
              JSON.stringify(tamilLabel),
              body.dateCalculationType,
              effectiveTentative ? 'TENTATIVE' : body.dateStatus,
              body.holidayClassification,
              isHoliday ? 'TN' : null,
              isHoliday ? body.govtOrderNumber ?? null : null,
              isHoliday ? body.govtOrderDate ?? null : null,
              isHoliday ? body.govtOrderSourceUrl ?? null : null,
              isHoliday ? body.govtOrderAssetId ?? null : null,
              effectiveWorkflow,
              effectiveTentative,
              body.displayPriority,
              body.overrideTitleTa ?? null,
              body.overrideTitleEn ?? null,
              body.overrideDescriptionTa ?? null,
              body.overrideDescriptionEn ?? null,
              body.adminNotes,
              req.staffAuth!.staffId,
            ]
          );
          const occ = ins.rows[0];
          const regs = body.regions.length ? body.regions : master.associated_regions;
          for (const rc of regs) {
            await tx.query(
              `INSERT INTO festival_occurrence_regions (occurrence_id, region_code) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
              [occ.id, rc]
            );
          }
          for (const sid of body.sourceIds) {
            await tx.query(
              `INSERT INTO festival_occurrence_sources (occurrence_id, source_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
              [occ.id, sid]
            );
          }

          await writeFestivalAudit(
            tx,
            req.staffAuth!,
            isHoliday ? 'GOVT_HOLIDAY' : 'OCCURRENCE',
            String(occ.id),
            'CREATE_OCCURRENCE',
            `Added ${master.festival_code} on ${body.startDateIst} (${body.holidayClassification})`
          );
          return occ;
        } catch (err: unknown) {
          const pgErr = err as { code?: string };
          if (pgErr.code === '23505') {
            throw new AppError(
              409,
              'DUPLICATE_OCCURRENCE',
              `Duplicate festival occurrence: ${master.festival_code} already exists on ${body.startDateIst}.`
            );
          }
          throw err;
        }
      });

      return reply.code(201).send(ok(created));
    }
  );

  app.put(
    '/api/v1/admin/calendar/occurrences/:id',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'edit') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      const body = parseOrThrow(occurrenceSchema.partial(), req.body);

      const updated = await db.withTransaction(async (tx) => {
        const curRes = await tx.query<Record<string, unknown>>(`SELECT * FROM festival_occurrences WHERE id = $1 FOR UPDATE`, [id]);
        if (!curRes.rows[0]) throw new AppError(404, 'OCCURRENCE_NOT_FOUND', 'Festival occurrence not found');
        const cur = curRes.rows[0];

        const nextHol = body.holidayClassification ?? String(cur.holiday_classification);
        const isHol = nextHol !== 'NONE';
        if (isHol && body.holidayRegionCode && body.holidayRegionCode.toUpperCase() !== 'TN') {
          throw new AppError(400, 'TN_HOLIDAY_REGION_ONLY', 'Government Holiday classification is restricted strictly to Tamil Nadu (TN).');
        }

        const nextStart = body.startDateIst ?? String(cur.start_date_ist).slice(0, 10);
        const nextEnd = body.endDateIst ?? String(cur.end_date_ist).slice(0, 10);
        if (nextEnd < nextStart) throw new AppError(400, 'INVALID_DATES', 'End date must be on or after start date.');

        const res = await tx.query(
          `UPDATE festival_occurrences
           SET start_date_ist = $2::date, end_date_ist = $3::date,
               date_calculation_type = $4, date_status = $5,
               holiday_classification = $6, holiday_region_code = $7,
               govt_order_number = $8, govt_order_date = $9, govt_order_source_url = $10, govt_order_asset_id = $11,
               is_tentative = $12, display_priority = $13,
               override_title_ta = $14, override_title_en = $15,
               override_description_ta = $16, override_description_en = $17,
               admin_notes = $18, updated_at = NOW()
           WHERE id = $1 RETURNING *`,
          [
            id,
            nextStart,
            nextEnd,
            body.dateCalculationType ?? cur.date_calculation_type,
            body.dateStatus ?? cur.date_status,
            nextHol,
            isHol ? 'TN' : null,
            isHol ? (body.govtOrderNumber !== undefined ? body.govtOrderNumber : cur.govt_order_number) : null,
            isHol ? (body.govtOrderDate !== undefined ? body.govtOrderDate : cur.govt_order_date) : null,
            isHol ? (body.govtOrderSourceUrl !== undefined ? body.govtOrderSourceUrl : cur.govt_order_source_url) : null,
            isHol ? (body.govtOrderAssetId !== undefined ? body.govtOrderAssetId : cur.govt_order_asset_id) : null,
            body.isTentative !== undefined ? body.isTentative : cur.is_tentative,
            body.displayPriority ?? cur.display_priority,
            body.overrideTitleTa !== undefined ? body.overrideTitleTa : cur.override_title_ta,
            body.overrideTitleEn !== undefined ? body.overrideTitleEn : cur.override_title_en,
            body.overrideDescriptionTa !== undefined ? body.overrideDescriptionTa : cur.override_description_ta,
            body.overrideDescriptionEn !== undefined ? body.overrideDescriptionEn : cur.override_description_en,
            body.adminNotes ?? cur.admin_notes,
          ]
        );

        if (body.regions) {
          await tx.query(`DELETE FROM festival_occurrence_regions WHERE occurrence_id = $1`, [id]);
          for (const rc of body.regions) {
            await tx.query(`INSERT INTO festival_occurrence_regions (occurrence_id, region_code) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [id, rc]);
          }
        }
        if (body.sourceIds) {
          await tx.query(`DELETE FROM festival_occurrence_sources WHERE occurrence_id = $1`, [id]);
          for (const sid of body.sourceIds) {
            await tx.query(`INSERT INTO festival_occurrence_sources (occurrence_id, source_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [id, sid]);
          }
        }

        await writeFestivalAudit(tx, req.staffAuth!, isHol ? 'GOVT_HOLIDAY' : 'OCCURRENCE', id, 'UPDATE_OCCURRENCE', `Updated occurrence ${id} (${nextStart})`);
        return res.rows[0];
      });
      return ok(updated);
    }
  );

  app.delete(
    '/api/v1/admin/calendar/occurrences/:id',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'delete') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      await db.withTransaction(async (tx) => {
        const del = await tx.query(`DELETE FROM festival_occurrences WHERE id = $1 RETURNING id, calendar_year, start_date_ist`, [id]);
        if (!del.rows[0]) throw new AppError(404, 'OCCURRENCE_NOT_FOUND', 'Occurrence not found');
        await writeFestivalAudit(tx, req.staffAuth!, 'OCCURRENCE', id, 'DELETE_OCCURRENCE', `Deleted occurrence ${id}`);
      });
      return ok({ deleted: true, id });
    }
  );

  // Verify occurrence (`VERIFIED` or `OFFICIALLY_CONFIRMED`)
  app.post(
    '/api/v1/admin/calendar/occurrences/:id/verify',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'verify') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      const body = parseOrThrow(
        z.object({
          officiallyConfirmed: z.boolean().default(false),
          sourceId: z.string().uuid().optional(),
          govtOrderNumber: z.string().max(120).optional(),
          govtOrderDate: isoDateSchema.optional(),
          govtOrderSourceUrl: z.string().max(400).optional(),
          notes: z.string().max(500).optional(),
        }),
        req.body ?? {}
      );

      const updated = await db.withTransaction(async (tx) => {
        const curRes = await tx.query<Record<string, unknown>>(
          `SELECT fo.*, fm.is_islamic_lunar FROM festival_occurrences fo JOIN festival_masters fm ON fm.id = fo.festival_id WHERE fo.id = $1 FOR UPDATE`,
          [id]
        );
        if (!curRes.rows[0]) throw new AppError(404, 'OCCURRENCE_NOT_FOUND', 'Occurrence not found');
        const cur = curRes.rows[0];

        const nextStatus = body.officiallyConfirmed ? 'OFFICIALLY_CONFIRMED' : 'VERIFIED';
        const keepTentative = Boolean(cur.is_islamic_lunar) && !body.officiallyConfirmed;

        const upd = await tx.query(
          `UPDATE festival_occurrences
           SET workflow_status = $2,
               date_status = CASE WHEN $3 THEN 'TENTATIVE' ELSE 'CONFIRMED' END,
               is_tentative = $3,
               govt_order_number = COALESCE($4, govt_order_number),
               govt_order_date = COALESCE($5::date, govt_order_date),
               govt_order_source_url = COALESCE($6, govt_order_source_url),
               admin_notes = COALESCE($7, admin_notes),
               verified_by_staff_id = $8,
               verified_at = NOW(),
               updated_at = NOW()
           WHERE id = $1 RETURNING *`,
          [
            id,
            nextStatus,
            keepTentative,
            body.govtOrderNumber ?? null,
            body.govtOrderDate ?? null,
            body.govtOrderSourceUrl ?? null,
            body.notes ?? null,
            req.staffAuth!.staffId,
          ]
        );
        if (body.sourceId) {
          await tx.query(
            `INSERT INTO festival_occurrence_sources (occurrence_id, source_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
            [id, body.sourceId]
          );
        }
        await writeFestivalAudit(tx, req.staffAuth!, 'OCCURRENCE', id, 'VERIFY_OCCURRENCE', `Marked occurrence ${id} as ${nextStatus}`);
        return upd.rows[0];
      });
      return ok(updated);
    }
  );

  // Approve occurrence (`APPROVED`)
  app.post(
    '/api/v1/admin/calendar/occurrences/:id/approve',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'approve') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      const body = parseOrThrow(z.object({ notes: z.string().max(500).optional() }), req.body ?? {});
      const updated = await db.withTransaction(async (tx) => {
        const res = await tx.query(
          `UPDATE festival_occurrences
           SET workflow_status = 'APPROVED',
               admin_notes = COALESCE($2, admin_notes),
               approved_by_staff_id = $3,
               approved_at = NOW(),
               updated_at = NOW()
           WHERE id = $1 RETURNING *`,
          [id, body.notes ?? null, req.staffAuth!.staffId]
        );
        if (!res.rows[0]) throw new AppError(404, 'OCCURRENCE_NOT_FOUND', 'Occurrence not found');
        await writeFestivalAudit(tx, req.staffAuth!, 'OCCURRENCE', id, 'APPROVE_OCCURRENCE', `Approved occurrence ${id}`);
        return res.rows[0];
      });
      return ok(updated);
    }
  );

  // ==========================================================================
  // 5. ANNUAL CALENDAR GENERATOR, MISSING REPORT, APPROVE & PUBLISH WORKFLOW
  // ==========================================================================
  app.get(
    '/api/v1/admin/calendar/years/:year/missing-report',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'view') },
    async (req) => {
      const { year } = parseOrThrow(z.object({ year: z.coerce.number().int().min(2020).max(2150) }), req.params);
      const report = await computeMissingDataReport(db, year);
      return ok(report);
    }
  );

  app.post(
    '/api/v1/admin/calendar/years/:year/generate',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'create') },
    async (req) => {
      const { year } = parseOrThrow(z.object({ year: z.coerce.number().int().min(2020).max(2150) }), req.params);
      const body = parseOrThrow(
        z.object({
          includeFixedDates: z.boolean().default(true),
          includePanchangamObservances: z.boolean().default(true),
        }),
        req.body ?? {}
      );

      const summary = await db.withTransaction(async (tx) => {
        // Ensure calendar_years row exists
        const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
        await tx.query(
          `INSERT INTO calendar_years (year, status, tamil_year_span, days_count)
           VALUES ($1, 'DRAFT', $2::jsonb, $3)
           ON CONFLICT (year) DO NOTHING`,
          [year, JSON.stringify({ ta: `${year} தமிழ் ஆண்டு`, en: `Tamil Year ${year}` }), isLeap ? 366 : 365]
        );

        let fixedGenerated = 0;
        let panchangamGenerated = 0;

        // Step A: Generate fixed-date festivals cleanly (zero duplicates!)
        if (body.includeFixedDates) {
          const fixedMasters = await tx.query<{
            id: string;
            festival_code: string;
            fixed_month: number;
            fixed_day: number;
            default_duration_days: number;
            associated_regions: string[];
          }>(
            `SELECT id, festival_code, fixed_month, fixed_day, default_duration_days, associated_regions
             FROM festival_masters
             WHERE is_active = TRUE AND date_calculation_type = 'FIXED'
               AND fixed_month IS NOT NULL AND fixed_day IS NOT NULL`
          );

          for (const fm of fixedMasters.rows) {
            const startIso = `${year}-${String(fm.fixed_month).padStart(2, '0')}-${String(fm.fixed_day).padStart(2, '0')}`;
            const endDt = new Date(Date.UTC(year, fm.fixed_month - 1, fm.fixed_day + Math.max(0, fm.default_duration_days - 1)));
            const endIso = endDt.toISOString().slice(0, 10);

            const calDay = await tx.query<{ tamil_month: { ta: string; en: string }; tamil_date: number }>(
              `SELECT tamil_month, tamil_date FROM calendar_days WHERE date_ist = $1::date LIMIT 1`,
              [startIso]
            );
            const tamilLabel = calDay.rows[0]
              ? { ta: `${calDay.rows[0].tamil_month.ta} ${calDay.rows[0].tamil_date}`, en: `${calDay.rows[0].tamil_month.en} ${calDay.rows[0].tamil_date}` }
              : {};

            const ins = await tx.query<{ id: string }>(
              `INSERT INTO festival_occurrences
                 (festival_id, calendar_year, start_date_ist, end_date_ist, tamil_date_label,
                  date_calculation_type, date_status, holiday_classification, holiday_region_code,
                  workflow_status, is_tentative, display_priority, created_by_staff_id)
               VALUES ($1,$2,$3::date,$4::date,$5::jsonb,'FIXED','CONFIRMED','NONE',NULL,'VERIFIED',FALSE,60,$6)
               ON CONFLICT (festival_id, calendar_year, start_date_ist) DO NOTHING
               RETURNING id`,
              [fm.id, year, startIso, endIso, JSON.stringify(tamilLabel), req.staffAuth!.staffId]
            );
            if (ins.rows[0]) {
              fixedGenerated++;
              for (const rc of fm.associated_regions) {
                await tx.query(
                  `INSERT INTO festival_occurrence_regions (occurrence_id, region_code) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
                  [ins.rows[0].id, rc]
                );
              }
            }
          }
        }

        // Step B: Derive Panchangam-based observances & Tamil solar dates from existing DE440s calendar_days (zero fake dates!)
        if (body.includePanchangamObservances) {
          const panMasters = await tx.query<{ id: string; festival_code: string; recurrence_rule: Record<string, unknown>; associated_regions: string[] }>(
            `SELECT id, festival_code, recurrence_rule, associated_regions
             FROM festival_masters
             WHERE is_active = TRUE AND date_calculation_type = 'PANCHANGAM_CALCULATED'`
          );

          for (const pm of panMasters.rows) {
            const rule = pm.recurrence_rule || {};
            let matchedDays: Array<{ date_ist: string; tamil_month: { ta: string; en: string }; tamil_date: number }> = [];

            if (rule.panchangamFlag && ['is_amavasai', 'is_pournami', 'is_ekadashi', 'is_pradosham', 'is_sashti'].includes(String(rule.panchangamFlag))) {
              const flagCol = String(rule.panchangamFlag);
              const qRes = await tx.query<{ date_ist: string; tamil_month: { ta: string; en: string }; tamil_date: number }>(
                `SELECT date_ist::text AS date_ist, tamil_month, tamil_date
                 FROM calendar_days
                 WHERE calendar_year = $1 AND ${flagCol} = TRUE
                 ORDER BY date_ist ASC`,
                [year]
              );
              matchedDays = qRes.rows;
            } else if (rule.tamilMonth && rule.tamilDay) {
              const qRes = await tx.query<{ date_ist: string; tamil_month: { ta: string; en: string }; tamil_date: number }>(
                `SELECT date_ist::text AS date_ist, tamil_month, tamil_date
                 FROM calendar_days
                 WHERE calendar_year = $1
                   AND LOWER(tamil_month->>'en') = LOWER($2)
                   AND tamil_date = $3
                 ORDER BY date_ist ASC LIMIT 1`,
                [year, String(rule.tamilMonth), Number(rule.tamilDay)]
              );
              matchedDays = qRes.rows;
            }

            for (const md of matchedDays) {
              const tamilLabel = { ta: `${md.tamil_month.ta} ${md.tamil_date}`, en: `${md.tamil_month.en} ${md.tamil_date}` };
              const ins = await tx.query<{ id: string }>(
                `INSERT INTO festival_occurrences
                   (festival_id, calendar_year, start_date_ist, end_date_ist, tamil_date_label,
                    date_calculation_type, date_status, holiday_classification, holiday_region_code,
                    workflow_status, is_tentative, display_priority, created_by_staff_id)
                 VALUES ($1,$2,$3::date,$3::date,$4::jsonb,'PANCHANGAM_CALCULATED','CONFIRMED','NONE',NULL,'VERIFIED',FALSE,55,$5)
                 ON CONFLICT (festival_id, calendar_year, start_date_ist) DO NOTHING
                 RETURNING id`,
                [pm.id, year, md.date_ist, JSON.stringify(tamilLabel), req.staffAuth!.staffId]
              );
              if (ins.rows[0]) {
                panchangamGenerated++;
                for (const rc of pm.associated_regions) {
                  await tx.query(
                    `INSERT INTO festival_occurrence_regions (occurrence_id, region_code) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
                    [ins.rows[0].id, rc]
                  );
                }
              }
            }
          }
        }

        await tx.query(
          `UPDATE calendar_years SET festival_workflow_status = 'UNDER_VERIFICATION', updated_at = NOW() WHERE year = $1 AND festival_workflow_status = 'DRAFT'`,
          [year]
        );
        await writeFestivalAudit(
          tx,
          req.staffAuth!,
          'CALENDAR_YEAR',
          String(year),
          'GENERATE_YEAR_FESTIVALS',
          `Generated ${fixedGenerated} fixed-date & ${panchangamGenerated} DE440s Panchangam occurrences for ${year}`,
          { fixedGenerated, panchangamGenerated }
        );
        return { year, fixedGenerated, panchangamGenerated };
      });

      const missingReport = await computeMissingDataReport(db, year);
      return ok({ ...summary, missingReport });
    }
  );

  app.post(
    '/api/v1/admin/calendar/years/:year/approve',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'approve') },
    async (req) => {
      const { year } = parseOrThrow(z.object({ year: z.coerce.number().int().min(2020).max(2150) }), req.params);
      await db.withTransaction(async (tx) => {
        await tx.query(
          `UPDATE festival_occurrences
           SET workflow_status = 'APPROVED', approved_by_staff_id = $2, approved_at = NOW(), updated_at = NOW()
           WHERE calendar_year = $1 AND workflow_status IN ('VERIFIED','OFFICIALLY_CONFIRMED','TENTATIVE')`,
          [year, req.staffAuth!.staffId]
        );
        await tx.query(
          `UPDATE calendar_years
           SET festival_workflow_status = 'APPROVED', festival_approved_by_staff_id = $2, festival_approved_at = NOW(), updated_at = NOW()
           WHERE year = $1`,
          [year, req.staffAuth!.staffId]
        );
        await writeFestivalAudit(tx, req.staffAuth!, 'CALENDAR_YEAR', String(year), 'APPROVE_CALENDAR_YEAR', `Approved festival calendar year ${year}`);
      });
      return ok({ year, approved: true });
    }
  );

  app.post(
    '/api/v1/admin/calendar/years/:year/publish',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'publish') },
    async (req) => {
      const { year } = parseOrThrow(z.object({ year: z.coerce.number().int().min(2020).max(2150) }), req.params);
      const body = parseOrThrow(
        z.object({
          overrideValidation: z.boolean().default(false),
          overrideReason: z.string().max(400).optional(),
        }),
        req.body ?? {}
      );

      const report = await computeMissingDataReport(db, year);
      if (!report.readyToPublish) {
        const isSuperAdmin = req.staffAuth!.roleCode === 'SUPER_ADMIN';
        if (!body.overrideValidation || !isSuperAdmin || !body.overrideReason?.trim()) {
          throw new AppError(
            400,
            'PUBLISH_VALIDATION_BLOCKED',
            `Cannot publish ${year} festival calendar: ${report.blockers.join(' ')}`,
            { blockers: report.blockers, warnings: report.warnings }
          );
        }
      }

      const result = await db.withTransaction(async (tx) => {
        const pubOcc = await tx.query(
          `UPDATE festival_occurrences
           SET workflow_status = 'PUBLISHED', published_at = NOW(), updated_at = NOW()
           WHERE calendar_year = $1 AND workflow_status IN ('APPROVED','VERIFIED','OFFICIALLY_CONFIRMED','TENTATIVE')
           RETURNING id`,
          [year]
        );

        const yrUpd = await tx.query<{ festival_sync_version: number }>(
          `UPDATE calendar_years
           SET festival_workflow_status = 'PUBLISHED',
               festival_sync_version = festival_sync_version + 1,
               festival_published_by_staff_id = $2,
               festival_published_at = NOW(),
               updated_at = NOW()
           WHERE year = $1
           RETURNING festival_sync_version`,
          [year, req.staffAuth!.staffId]
        );
        await tx.query(`UPDATE festival_settings SET global_sync_version = global_sync_version + 1, updated_at = NOW() WHERE id = 1`);
        await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeFestivalAudit(
          tx,
          req.staffAuth!,
          'CALENDAR_YEAR',
          String(year),
          body.overrideValidation ? 'PUBLISH_CALENDAR_YEAR_OVERRIDE' : 'PUBLISH_CALENDAR_YEAR',
          `Published ${pubOcc.rows.length} festival occurrences for ${year}${body.overrideValidation ? ` [SUPER ADMIN OVERRIDE: ${body.overrideReason}]` : ''}`,
          { publishedCount: pubOcc.rows.length, syncVersion: yrUpd.rows[0]?.festival_sync_version, overrideReason: body.overrideReason ?? null }
        );
        return {
          year,
          publishedCount: pubOcc.rows.length,
          syncVersion: yrUpd.rows[0]?.festival_sync_version ?? 1,
        };
      });

      return ok(result);
    }
  );

  // ==========================================================================
  // 6. SOURCES & ASSETS MANAGEMENT (GO PDFs, Festival Images, References)
  // ==========================================================================
  app.get(
    '/api/v1/admin/calendar/sources',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'view') },
    async () => {
      const res = await db.query(
        `SELECT fs.*, st.name AS verified_by_name,
                CASE WHEN fs.asset_id IS NOT NULL THEN '/api/v1/calendar/assets/' || fs.asset_id::text ELSE NULL END AS document_url
         FROM festival_sources fs
         LEFT JOIN staff_users st ON st.id = fs.verified_by_staff_id
         ORDER BY fs.created_at DESC LIMIT 200`
      );
      return ok(res.rows);
    }
  );

  app.post(
    '/api/v1/admin/calendar/sources',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'manage_sources') },
    async (req, reply) => {
      const body = parseOrThrow(
        z.object({
          sourceType: z.enum(SOURCE_TYPES),
          title: z.string().min(2).max(200),
          sourceUrl: z.string().max(400).default(''),
          documentReference: z.string().max(160).default(''),
          publicationDate: isoDateSchema.nullable().optional(),
          assetId: z.string().uuid().nullable().optional(),
          notes: z.string().max(800).default(''),
        }),
        req.body
      );
      const created = await db.withTransaction(async (tx) => {
        const res = await tx.query(
          `INSERT INTO festival_sources
             (source_type, title, source_url, document_reference, publication_date, asset_id, notes,
              verified_by_staff_id, verification_date, created_by_staff_id)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW(),$8) RETURNING *`,
          [body.sourceType, body.title, body.sourceUrl, body.documentReference, body.publicationDate ?? null, body.assetId ?? null, body.notes, req.staffAuth!.staffId]
        );
        await writeFestivalAudit(tx, req.staffAuth!, 'SOURCE', String(res.rows[0].id), 'CREATE_SOURCE', `Registered verification source: ${body.title}`);
        return res.rows[0];
      });
      return reply.code(201).send(ok(created));
    }
  );

  app.get(
    '/api/v1/admin/calendar/assets',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'view') },
    async () => {
      const res = await db.query(
        `SELECT id, asset_kind, title, file_name, mime_type, file_size_bytes,
                '/api/v1/calendar/assets/' || id::text AS asset_url, created_at
         FROM festival_assets ORDER BY created_at DESC LIMIT 200`
      );
      return ok(res.rows);
    }
  );

  app.post(
    '/api/v1/admin/calendar/assets',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'manage_images') },
    async (req, reply) => {
      const body = parseOrThrow(
        z.object({
          assetKind: z.enum(['FESTIVAL_IMAGE', 'GOVT_ORDER_PDF', 'SOURCE_DOCUMENT']).default('FESTIVAL_IMAGE'),
          title: z.string().min(2).max(160),
          fileName: z.string().min(2).max(160),
          mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
          base64Data: z.string().min(20),
        }),
        req.body
      );
      const rawB64 = body.base64Data.includes(',') ? body.base64Data.split(',')[1] : body.base64Data;
      const buf = Buffer.from(rawB64, 'base64');
      if (buf.length === 0 || buf.length > 8 * 1024 * 1024) {
        throw new AppError(400, 'INVALID_ASSET_SIZE', 'File must be between 1 byte and 8 MB.');
      }

      const created = await db.withTransaction(async (tx) => {
        const res = await tx.query(
          `INSERT INTO festival_assets (asset_kind, title, file_name, mime_type, file_size_bytes, file_data, uploaded_by_staff_id)
           VALUES ($1,$2,$3,$4,$5,$6,$7)
           RETURNING id, asset_kind, title, file_name, mime_type, file_size_bytes, created_at`,
          [body.assetKind, body.title, body.fileName, body.mimeType, buf.length, buf, req.staffAuth!.staffId]
        );
        await writeFestivalAudit(tx, req.staffAuth!, 'ASSET', String(res.rows[0].id), 'UPLOAD_ASSET', `Uploaded ${body.assetKind}: ${body.fileName}`);
        return { ...res.rows[0], asset_url: `/api/v1/calendar/assets/${res.rows[0].id}` };
      });
      return reply.code(201).send(ok(created));
    }
  );

  // ==========================================================================
  // 7. CSV IMPORT (VALIDATE + COMMIT) & CSV / EXCEL EXPORT
  // ==========================================================================
  app.post(
    '/api/v1/admin/calendar/import/validate',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'create') },
    async (req) => {
      const body = parseOrThrow(z.object({ csvText: z.string().min(5).max(500000) }), req.body);
      const parsedRows = parseCsvLines(body.csvText);
      if (parsedRows.length === 0) {
        throw new AppError(400, 'EMPTY_CSV', 'No data rows found in CSV.');
      }

      const mastersRes = await db.query<{ id: string; festival_code: string; name_en: string; is_islamic_lunar: boolean }>(
        `SELECT id, festival_code, name_en, is_islamic_lunar FROM festival_masters`
      );
      const masterByCode = new Map(mastersRes.rows.map((m) => [m.festival_code.toUpperCase(), m]));

      const validRows: Array<Record<string, unknown>> = [];
      const errors: Array<{ rowNumber: number; message: string }> = [];
      const duplicates: Array<{ rowNumber: number; festivalCode: string; startDateIst: string }> = [];
      const seenKeys = new Set<string>();

      for (let i = 0; i < parsedRows.length; i++) {
        const r = parsedRows[i];
        const rowNum = i + 2;
        const code = (r.festival_code || '').toUpperCase();
        const startDate = r.start_date_ist || r.start_date || '';
        const endDate = r.end_date_ist || r.end_date || startDate;
        const holClass = (r.holiday_classification || 'NONE').toUpperCase();
        const holRegion = (r.holiday_region_code || (holClass !== 'NONE' ? 'TN' : '')).toUpperCase();

        const master = masterByCode.get(code);
        if (!master) {
          errors.push({ rowNumber: rowNum, message: `Unknown festival_code "${code}"` });
          continue;
        }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate) || endDate < startDate) {
          errors.push({ rowNumber: rowNum, message: `Invalid start/end date (${startDate} -> ${endDate})` });
          continue;
        }
        if (!HOLIDAY_CLASSES.includes(holClass as (typeof HOLIDAY_CLASSES)[number])) {
          errors.push({ rowNumber: rowNum, message: `Invalid holiday_classification "${holClass}"` });
          continue;
        }
        if (holClass !== 'NONE' && holRegion !== 'TN') {
          errors.push({ rowNumber: rowNum, message: `Government holidays are restricted to Tamil Nadu (TN), got "${holRegion}"` });
          continue;
        }

        const key = `${master.id}:${startDate}`;
        const existingDb = await db.query(
          `SELECT id FROM festival_occurrences WHERE festival_id = $1 AND calendar_year = $2 AND start_date_ist = $3::date`,
          [master.id, Number(startDate.slice(0, 4)), startDate]
        );
        if (seenKeys.has(key) || existingDb.rows.length > 0) {
          duplicates.push({ rowNumber: rowNum, festivalCode: code, startDateIst: startDate });
          continue;
        }
        seenKeys.add(key);

        validRows.push({
          festivalId: master.id,
          festivalCode: code,
          nameEn: master.name_en,
          calendarYear: Number(startDate.slice(0, 4)),
          startDateIst: startDate,
          endDateIst: endDate,
          holidayClassification: holClass,
          holidayRegionCode: holClass !== 'NONE' ? 'TN' : null,
          govtOrderNumber: r.govt_order_number || null,
          govtOrderDate: /^\d{4}-\d{2}-\d{2}$/.test(r.govt_order_date || '') ? r.govt_order_date : null,
          govtOrderSourceUrl: r.govt_order_source_url || null,
          isIslamicLunar: master.is_islamic_lunar,
          adminNotes: r.notes || 'Imported via CSV (requires verification before publishing)',
        });
      }

      return ok({
        totalRows: parsedRows.length,
        validCount: validRows.length,
        errorCount: errors.length,
        duplicateCount: duplicates.length,
        validRows,
        errors,
        duplicates,
      });
    }
  );

  app.post(
    '/api/v1/admin/calendar/import/commit',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'create') },
    async (req) => {
      const body = parseOrThrow(
        z.object({
          rows: z.array(
            z.object({
              festivalId: z.string().uuid(),
              calendarYear: z.coerce.number().int().min(2020).max(2150),
              startDateIst: isoDateSchema,
              endDateIst: isoDateSchema,
              holidayClassification: z.enum(HOLIDAY_CLASSES).default('NONE'),
              govtOrderNumber: z.string().nullable().optional(),
              govtOrderDate: isoDateSchema.nullable().optional(),
              govtOrderSourceUrl: z.string().nullable().optional(),
              isIslamicLunar: z.boolean().default(false),
              adminNotes: z.string().default(''),
            })
          ).min(1),
        }),
        req.body
      );

      const inserted = await db.withTransaction(async (tx) => {
        let count = 0;
        for (const r of body.rows) {
          const isHol = r.holidayClassification !== 'NONE';
          // Imported records ALWAYS start as UNDER_VERIFICATION or TENTATIVE — NEVER auto-published!
          const wfStatus = r.isIslamicLunar ? 'TENTATIVE' : 'UNDER_VERIFICATION';
          const ins = await tx.query(
            `INSERT INTO festival_occurrences
               (festival_id, calendar_year, start_date_ist, end_date_ist, date_calculation_type,
                date_status, holiday_classification, holiday_region_code,
                govt_order_number, govt_order_date, govt_order_source_url,
                workflow_status, is_tentative, admin_notes, created_by_staff_id)
             VALUES ($1,$2,$3::date,$4::date,'OFFICIALLY_ANNOUNCED',$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
             ON CONFLICT (festival_id, calendar_year, start_date_ist) DO NOTHING
             RETURNING id`,
            [
              r.festivalId, r.calendarYear, r.startDateIst, r.endDateIst,
              r.isIslamicLunar ? 'TENTATIVE' : 'CONFIRMED',
              r.holidayClassification, isHol ? 'TN' : null,
              isHol ? r.govtOrderNumber ?? null : null,
              isHol ? r.govtOrderDate ?? null : null,
              isHol ? r.govtOrderSourceUrl ?? null : null,
              wfStatus, r.isIslamicLunar, r.adminNotes, req.staffAuth!.staffId,
            ]
          );
          if (ins.rows[0]) count++;
        }
        await writeFestivalAudit(tx, req.staffAuth!, 'IMPORT', String(Date.now()), 'CSV_IMPORT_COMMIT', `Imported ${count} festival/holiday rows (pending review before publish)`);
        return count;
      });
      return ok({ importedCount: inserted });
    }
  );

  app.get(
    '/api/v1/admin/calendar/export',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'export') },
    async (req, reply) => {
      const q = parseOrThrow(
        z.object({
          scope: z.enum(['year', 'categories', 'holidays']).default('year'),
          year: z.coerce.number().int().default(2027),
          format: z.enum(['csv', 'excel']).default('csv'),
        }),
        req.query
      );

      let headers: string[] = [];
      let rows: Array<Array<unknown>> = [];

      if (q.scope === 'categories') {
        const res = await db.query(`SELECT code, name_ta, name_en, icon, color_hex, display_order, is_active FROM festival_categories ORDER BY display_order ASC`);
        headers = ['Code', 'Tamil Name', 'English Name', 'Icon', 'Color', 'Order', 'Active'];
        rows = res.rows.map((r) => [r.code, r.name_ta, r.name_en, r.icon, r.color_hex, r.display_order, r.is_active]);
      } else {
        const holCond = q.scope === 'holidays' ? `AND fo.holiday_classification <> 'NONE' AND fo.holiday_region_code = 'TN'` : '';
        const res = await db.query(
          `SELECT fm.festival_code, fm.name_ta, fm.name_en, fc.name_en AS category,
                  fo.start_date_ist::text AS start_date, fo.end_date_ist::text AS end_date,
                  fo.holiday_classification, fo.govt_order_number, fo.workflow_status, fo.is_tentative
           FROM festival_occurrences fo
           JOIN festival_masters fm ON fm.id = fo.festival_id
           JOIN festival_categories fc ON fc.id = fm.category_id
           WHERE fo.calendar_year = $1 ${holCond}
           ORDER BY fo.start_date_ist ASC`,
          [q.year]
        );
        headers = ['Festival Code', 'Tamil Name', 'English Name', 'Category', 'Start Date (IST)', 'End Date (IST)', 'Holiday Classification', 'TN Govt Order No', 'Status', 'Tentative'];
        rows = res.rows.map((r) => [r.festival_code, r.name_ta, r.name_en, r.category, r.start_date, r.end_date, r.holiday_classification, r.govt_order_number ?? '', r.workflow_status, r.is_tentative ? 'YES' : 'NO']);
      }

      const filename = `vaishyu_${q.scope}_${q.year}.${q.format === 'excel' ? 'xls' : 'csv'}`;
      if (q.format === 'excel') {
        const th = headers.map((h) => `<th>${h}</th>`).join('');
        const tb = rows.map((r) => `<tr>${r.map((c) => `<td>${String(c ?? '')}</td>`).join('')}</tr>`).join('');
        return reply
          .header('Content-Type', 'application/vnd.ms-excel; charset=utf-8')
          .header('Content-Disposition', `attachment; filename="${filename}"`)
          .send(`<html><head><meta charset="utf-8" /></head><body><table border="1"><thead><tr>${th}</tr></thead><tbody>${tb}</tbody></table></body></html>`);
      }

      const csv = '\uFEFF' + [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\r\n');
      return reply
        .header('Content-Type', 'text/csv; charset=utf-8')
        .header('Content-Disposition', `attachment; filename="${filename}"`)
        .send(csv);
    }
  );

  // ==========================================================================
  // 8. FESTIVAL SETTINGS & IMMUTABLE AUDIT LOGS
  // ==========================================================================
  app.get(
    '/api/v1/admin/calendar/festival-settings',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'view') },
    async () => {
      const res = await db.query(`SELECT * FROM festival_settings WHERE id = 1`);
      return ok(res.rows[0] ?? {});
    }
  );

  app.put(
    '/api/v1/admin/calendar/festival-settings',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'configure') },
    async (req) => {
      const body = parseOrThrow(
        z.object({
          requireGovtOrderForTnHolidays: z.boolean(),
          enforceIslamicTentativeUntilConfirmed: z.boolean(),
          blockPublishWhenTnHolidaysIncomplete: z.boolean(),
          minRequiredTnPublicHolidays: z.coerce.number().int().min(0).max(50),
          allowSuperAdminPublishOverride: z.boolean(),
        }),
        req.body
      );
      const updated = await db.withTransaction(async (tx) => {
        const res = await tx.query(
          `UPDATE festival_settings
           SET require_govt_order_for_tn_holidays = $1,
               enforce_islamic_tentative_until_confirmed = $2,
               block_publish_when_tn_holidays_incomplete = $3,
               min_required_tn_public_holidays = $4,
               allow_super_admin_publish_override = $5,
               updated_by_staff_id = $6, updated_at = NOW()
           WHERE id = 1 RETURNING *`,
          [
            body.requireGovtOrderForTnHolidays,
            body.enforceIslamicTentativeUntilConfirmed,
            body.blockPublishWhenTnHolidaysIncomplete,
            body.minRequiredTnPublicHolidays,
            body.allowSuperAdminPublishOverride,
            req.staffAuth!.staffId,
          ]
        );
        await writeFestivalAudit(tx, req.staffAuth!, 'SETTINGS', '1', 'UPDATE_FESTIVAL_SETTINGS', 'Updated enterprise festival governance settings', body);
        return res.rows[0];
      });
      return ok(updated);
    }
  );

  app.get(
    '/api/v1/admin/calendar/festival-audit-logs',
    { preHandler: guards.requireStaffPermission('festivals_cms', 'view_audit') },
    async (req) => {
      const { limit } = parseOrThrow(z.object({ limit: z.coerce.number().int().min(1).max(300).default(100) }), req.query);
      const res = await db.query(
        `SELECT * FROM festival_audit_logs ORDER BY created_at DESC LIMIT $1`,
        [limit]
      );
      return ok(res.rows);
    }
  );
}
