import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DatabaseClient } from '../db/pool.js';
import { bumpContentVersion, createAuthGuards, writeAdminAuditLog } from '../middleware/auth.js';
import type { AstrologyEngineClient } from '../services/astrologyEngine.js';
import {
  buildNakshatraRevisionPayload,
  buildRasiRevisionPayload,
  retryPredictionGenerationJob,
  runPredictionGenerationJob,
} from '../services/predictionOrchestrator.js';
import { AppError, isoDateSchema, ok, parseOrThrow } from '../utils/http.js';

const bilingualSchema = z.object({ ta: z.string().min(1), en: z.string().min(1) });

export function registerAdminContentRoutes(
  app: FastifyInstance,
  db: DatabaseClient,
  guards: ReturnType<typeof createAuthGuards>,
  engine?: AstrologyEngineClient
) {
  // 1. Multi-Year Calendar Lifecycle (NEVER Auto-Publishes Without Calculation + Validation)
  app.get(
    '/api/v1/admin/calendar/years',
    { preHandler: guards.requireStaffPermission('calendar', 'view') },
    async () => {
      const res = await db.query(`SELECT * FROM calendar_years ORDER BY year ASC`);
      return ok(res.rows);
    }
  );

  app.post(
    '/api/v1/admin/calendar/years',
    { preHandler: guards.requireStaffPermission('calendar', 'create') },
    async (req, reply) => {
      const body = parseOrThrow(
        z.object({
          year: z.coerce.number().int().min(2020).max(2150),
          tamilYearSpan: bilingualSchema,
        }),
        req.body
      );
      const daysCount = (body.year % 4 === 0 && body.year % 100 !== 0) || body.year % 400 === 0 ? 366 : 365;

      const created = await db.withTransaction(async (tx) => {
        const res = await tx.query(
          `INSERT INTO calendar_years (year, status, tamil_year_span, days_count, updated_by_staff_id)
           VALUES ($1, 'DRAFT', $2::jsonb, $3, $4)
           ON CONFLICT (year) DO NOTHING
           RETURNING *`,
          [body.year, JSON.stringify(body.tamilYearSpan), daysCount, req.staffAuth!.staffId]
        );
        if (!res.rows[0]) throw new AppError(409, 'YEAR_EXISTS', `Calendar year ${body.year} already exists.`);
        await writeAdminAuditLog(tx, req.staffAuth!, 'calendar', 'CREATE_YEAR', `Created calendar year ${body.year} (DRAFT)`);
        return res.rows[0];
      });
      return reply.code(201).send(ok(created));
    }
  );

  app.post(
    '/api/v1/admin/calendar/years/:year/:action',
    { preHandler: guards.requireStaffPermission('calendar', 'publish') },
    async (req) => {
      const { year, action } = parseOrThrow(
        z.object({
          year: z.coerce.number().int().min(2020).max(2150),
          action: z.enum(['calculate', 'validate', 'publish', 'archive']),
        }),
        req.params
      );
      const body = parseOrThrow(z.object({ validationNotes: z.string().max(500).optional() }), req.body ?? {});

      const result = await db.withTransaction(async (tx) => {
        const cur = await tx.query<{ calculation_completed: boolean; validation_completed: boolean; status: string }>(
          `SELECT calculation_completed, validation_completed, status FROM calendar_years WHERE year = $1 FOR UPDATE`,
          [year]
        );
        if (!cur.rows[0]) throw new AppError(404, 'YEAR_NOT_FOUND', `Calendar year ${year} not found`);

        if (action === 'validate' && !cur.rows[0].calculation_completed) {
          throw new AppError(400, 'CALCULATION_REQUIRED', 'Run internal astrology engine calculation before validating.');
        }
        if (action === 'publish' && (!cur.rows[0].calculation_completed || !cur.rows[0].validation_completed)) {
          throw new AppError(
            400,
            'VALIDATION_REQUIRED',
            'Future calendar years cannot be published until calculation and validation are completed.'
          );
        }

        let sql = '';
        const params: unknown[] = [year, req.staffAuth!.staffId];
        if (action === 'calculate') {
          sql = `UPDATE calendar_years SET status = 'CALCULATED', calculation_completed = TRUE, calculated_at = NOW(), updated_by_staff_id = $2 WHERE year = $1 RETURNING *`;
        } else if (action === 'validate') {
          params.push(body.validationNotes ?? '');
          sql = `UPDATE calendar_years SET status = 'VALIDATED', validation_completed = TRUE, validated_at = NOW(), validation_notes = $3, updated_by_staff_id = $2 WHERE year = $1 RETURNING *`;
          await tx.query(`UPDATE english_tamil_date_map SET validation_status = 'VALIDATED' WHERE calendar_year = $1`, [year]);
        } else if (action === 'publish') {
          sql = `UPDATE calendar_years SET status = 'PUBLISHED', published_at = NOW(), updated_by_staff_id = $2 WHERE year = $1 RETURNING *`;
          await tx.query(`UPDATE english_tamil_date_map SET validation_status = 'PUBLISHED' WHERE calendar_year = $1`, [year]);
          await tx.query(
            `UPDATE panchangam_daily SET validation_status = 'PUBLISHED'
             WHERE date_ist >= make_date($1, 1, 1) AND date_ist <= make_date($1, 12, 31)`,
            [year]
          );
          await tx.query(
            `UPDATE daily_gochara_positions SET validation_status = 'PUBLISHED'
             WHERE date_ist >= make_date($1, 1, 1) AND date_ist <= make_date($1, 12, 31)`,
            [year]
          );
          await tx.query(
            `UPDATE chandrashtamam_daily SET validation_status = 'PUBLISHED'
             WHERE date_ist >= make_date($1, 1, 1) AND date_ist <= make_date($1, 12, 31)`,
            [year]
          );
        } else {
          sql = `UPDATE calendar_years SET status = 'ARCHIVED', archived_at = NOW(), updated_by_staff_id = $2 WHERE year = $1 RETURNING *`;
        }

        const updated = await tx.query(sql, params);
        const contentVersion = await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(tx, req.staffAuth!, 'calendar', `${action.toUpperCase()}_YEAR`, `Year ${year} -> ${updated.rows[0].status}`);
        return { year: updated.rows[0], contentVersion };
      });

      return ok(result);
    }
  );

  // 2. Panchangam Editorial Overrides (List, Upsert, Delete)
  app.get(
    '/api/v1/admin/panchangam/overrides',
    { preHandler: guards.requireStaffPermission('panchangam', 'view') },
    async (req) => {
      const query = parseOrThrow(
        z.object({
          locationId: z.string().max(60).optional(),
          year: z.coerce.number().int().min(2020).max(2150).optional(),
        }),
        req.query
      );
      const params: unknown[] = [];
      const conds: string[] = ['TRUE'];
      if (query.locationId) {
        params.push(query.locationId);
        conds.push(`location_id = $${params.length}`);
      }
      if (query.year) {
        params.push(query.year);
        conds.push(`EXTRACT(YEAR FROM date_ist) = $${params.length}`);
      }
      const res = await db.query(`SELECT * FROM panchangam_admin_overrides WHERE ${conds.join(' AND ')} ORDER BY date_ist DESC LIMIT 200`, params);
      return ok(res.rows);
    }
  );

  app.put(
    '/api/v1/admin/panchangam/overrides',
    { preHandler: guards.requireStaffPermission('panchangam', 'edit') },
    async (req) => {
      const body = parseOrThrow(
        z.object({
          dateIst: isoDateSchema,
          locationId: z.string().min(2).max(60).default('pollachi'),
          overridePayload: z.record(z.string(), z.unknown()),
          overrideReason: z.string().max(300).default(''),
          published: z.boolean().default(true),
        }),
        req.body
      );

      const res = await db.withTransaction(async (tx) => {
        const up = await tx.query(
          `INSERT INTO panchangam_admin_overrides (date_ist, location_id, override_payload, override_reason, published, updated_by_staff_id)
           VALUES ($1, $2, $3::jsonb, $4, $5, $6)
           ON CONFLICT (date_ist, location_id) DO UPDATE SET
             override_payload = EXCLUDED.override_payload,
             override_reason = EXCLUDED.override_reason,
             published = EXCLUDED.published,
             updated_by_staff_id = EXCLUDED.updated_by_staff_id
           RETURNING *`,
          [body.dateIst, body.locationId, JSON.stringify(body.overridePayload), body.overrideReason, body.published, req.staffAuth!.staffId]
        );
        const contentVersion = await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(tx, req.staffAuth!, 'panchangam', 'OVERRIDE_PANCHANGAM', `Override ${body.dateIst} (${body.locationId})`);
        return { override: up.rows[0], contentVersion };
      });
      return ok(res);
    }
  );

  app.delete(
    '/api/v1/admin/panchangam/overrides/:id',
    { preHandler: guards.requireStaffPermission('panchangam', 'edit') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      await db.withTransaction(async (tx) => {
        const del = await tx.query(`DELETE FROM panchangam_admin_overrides WHERE id = $1 RETURNING date_ist, location_id`, [id]);
        if (!del.rows[0]) throw new AppError(404, 'OVERRIDE_NOT_FOUND', 'Panchangam override not found');
        await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(tx, req.staffAuth!, 'panchangam', 'DELETE_OVERRIDE', `Removed override ${del.rows[0].date_ist}`);
      });
      return ok({ deleted: true });
    }
  );

  // 3. 12 Rasi Horoscope & 27 Nakshatra Palan CMS (List + Upsert)
  app.get(
    '/api/v1/admin/horoscopes',
    { preHandler: guards.requireStaffPermission('horoscope', 'view') },
    async (req) => {
      const query = parseOrThrow(
        z.object({
          period: z.enum(['daily', 'weekly', 'monthly', 'yearly']).optional(),
          periodKey: z.string().max(20).optional(),
          rasiCode: z.coerce.number().int().min(1).max(12).optional(),
          status: z.enum(['DRAFT', 'PUBLISHED']).optional(),
        }),
        req.query
      );
      const params: unknown[] = [];
      const conds: string[] = ['TRUE'];
      if (query.period) { params.push(query.period); conds.push(`period = $${params.length}`); }
      if (query.periodKey) { params.push(query.periodKey); conds.push(`period_key = $${params.length}`); }
      if (query.rasiCode) { params.push(query.rasiCode); conds.push(`rasi_code = $${params.length}`); }
      if (query.status) { params.push(query.status); conds.push(`status = $${params.length}`); }
      const res = await db.query(`SELECT * FROM horoscope_entries WHERE ${conds.join(' AND ')} ORDER BY period_key DESC, rasi_code ASC LIMIT 200`, params);
      return ok(res.rows);
    }
  );

  app.put(
    '/api/v1/admin/horoscopes',
    { preHandler: guards.requireStaffPermission('horoscope', 'edit') },
    async (req) => {
      const body = parseOrThrow(
        z.object({
          rasiCode: z.number().int().min(1).max(12),
          period: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
          periodKey: z.string().min(4).max(20),
          periodLabel: bilingualSchema,
          general: bilingualSchema,
          workBusiness: bilingualSchema,
          finance: bilingualSchema,
          family: bilingualSchema,
          marriage: bilingualSchema,
          education: bilingualSchema,
          health: bilingualSchema,
          luckyNumber: z.string().min(1).max(20),
          luckyColour: bilingualSchema,
          remedy: bilingualSchema,
          status: z.enum(['DRAFT', 'PUBLISHED']).default('PUBLISHED'),
        }),
        req.body
      );

      const res = await db.withTransaction(async (tx) => {
        const up = await tx.query(
          `INSERT INTO horoscope_entries
             (rasi_code, period, period_key, period_label, general, work_business, finance, family,
              marriage, education, health, lucky_number, lucky_colour, remedy, status, updated_by_staff_id)
           VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,$6::jsonb,$7::jsonb,$8::jsonb,$9::jsonb,$10::jsonb,$11::jsonb,$12,$13::jsonb,$14::jsonb,$15,$16)
           ON CONFLICT (rasi_code, period, period_key, scope) DO UPDATE SET
             period_label = EXCLUDED.period_label, general = EXCLUDED.general,
             work_business = EXCLUDED.work_business, finance = EXCLUDED.finance,
             family = EXCLUDED.family, marriage = EXCLUDED.marriage, education = EXCLUDED.education,
             health = EXCLUDED.health, lucky_number = EXCLUDED.lucky_number,
             lucky_colour = EXCLUDED.lucky_colour, remedy = EXCLUDED.remedy,
             status = EXCLUDED.status, updated_by_staff_id = EXCLUDED.updated_by_staff_id
           RETURNING *`,
          [
            body.rasiCode, body.period, body.periodKey, JSON.stringify(body.periodLabel),
            JSON.stringify(body.general), JSON.stringify(body.workBusiness), JSON.stringify(body.finance),
            JSON.stringify(body.family), JSON.stringify(body.marriage), JSON.stringify(body.education),
            JSON.stringify(body.health), body.luckyNumber, JSON.stringify(body.luckyColour),
            JSON.stringify(body.remedy), body.status, req.staffAuth!.staffId,
          ]
        );
        const contentVersion = await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(tx, req.staffAuth!, 'horoscope', 'UPSERT_HOROSCOPE', `Updated ${body.period} (${body.periodKey}) Rasi #${body.rasiCode}`);
        return { horoscope: up.rows[0], contentVersion };
      });
      return ok(res);
    }
  );

  app.get(
    '/api/v1/admin/nakshatras',
    { preHandler: guards.requireStaffPermission('horoscope', 'view') },
    async (req) => {
      const query = parseOrThrow(
        z.object({ period: z.enum(['daily', 'weekly', 'monthly', 'yearly']).optional(), periodKey: z.string().max(20).optional() }),
        req.query
      );
      const params: unknown[] = [];
      const conds: string[] = ['TRUE'];
      if (query.period) { params.push(query.period); conds.push(`period = $${params.length}`); }
      if (query.periodKey) { params.push(query.periodKey); conds.push(`period_key = $${params.length}`); }
      const res = await db.query(`SELECT * FROM nakshatra_palan_entries WHERE ${conds.join(' AND ')} ORDER BY nakshatra_code ASC LIMIT 200`, params);
      return ok(res.rows);
    }
  );

  app.put(
    '/api/v1/admin/nakshatras',
    { preHandler: guards.requireStaffPermission('horoscope', 'edit') },
    async (req) => {
      const body = parseOrThrow(
        z.object({
          nakshatraCode: z.number().int().min(1).max(27),
          period: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
          periodKey: z.string().min(4).max(20),
          summary: bilingualSchema,
          career: bilingualSchema,
          family: bilingualSchema,
          remedy: bilingualSchema,
          luckyColour: bilingualSchema,
          status: z.enum(['DRAFT', 'PUBLISHED']).default('PUBLISHED'),
        }),
        req.body
      );

      const res = await db.withTransaction(async (tx) => {
        const up = await tx.query(
          `INSERT INTO nakshatra_palan_entries
             (nakshatra_code, period, period_key, summary, career, family, remedy, lucky_colour, status, updated_by_staff_id)
           VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,$6::jsonb,$7::jsonb,$8::jsonb,$9,$10)
           ON CONFLICT (nakshatra_code, period, period_key) DO UPDATE SET
             summary = EXCLUDED.summary, career = EXCLUDED.career, family = EXCLUDED.family,
             remedy = EXCLUDED.remedy, lucky_colour = EXCLUDED.lucky_colour,
             status = EXCLUDED.status, updated_by_staff_id = EXCLUDED.updated_by_staff_id
           RETURNING *`,
          [
            body.nakshatraCode, body.period, body.periodKey, JSON.stringify(body.summary),
            JSON.stringify(body.career), JSON.stringify(body.family), JSON.stringify(body.remedy),
            JSON.stringify(body.luckyColour), body.status, req.staffAuth!.staffId,
          ]
        );
        const contentVersion = await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(tx, req.staffAuth!, 'horoscope', 'UPSERT_NAKSHATRA', `Updated Nakshatra #${body.nakshatraCode}`);
        return { nakshatra: up.rows[0], contentVersion };
      });
      return ok(res);
    }
  );

  // 4. Daily Gochara Positions & Major Transits CMS
  app.get(
    '/api/v1/admin/gochara/daily',
    { preHandler: guards.requireStaffPermission('gochara', 'view') },
    async (req) => {
      const { date } = parseOrThrow(z.object({ date: isoDateSchema }), req.query);
      const res = await db.query(`SELECT * FROM daily_gochara_positions WHERE date_ist = $1 ORDER BY planet_code ASC`, [date]);
      return ok(res.rows);
    }
  );

  app.put(
    '/api/v1/admin/gochara/daily',
    { preHandler: guards.requireStaffPermission('gochara', 'edit') },
    async (req) => {
      const body = parseOrThrow(
        z.object({
          dateIst: isoDateSchema,
          planetCode: z.enum(['SU', 'MO', 'MA', 'ME', 'JU', 'VE', 'SA', 'RA', 'KE']),
          rasiCode: z.number().int().min(1).max(12),
          longitudeDeg: z.number().min(0).max(360).nullable().optional(),
          isRetrograde: z.boolean().default(false),
          validationStatus: z.enum(['TEST_UNVALIDATED', 'VALIDATED', 'PUBLISHED']).default('VALIDATED'),
        }),
        req.body
      );

      const res = await db.withTransaction(async (tx) => {
        const up = await tx.query(
          `INSERT INTO daily_gochara_positions (date_ist, planet_code, rasi_code, longitude_deg, is_retrograde, source_type, validation_status)
           VALUES ($1,$2,$3,$4,$5,'ADMIN_OVERRIDE',$6)
           ON CONFLICT (date_ist, planet_code) DO UPDATE SET
             rasi_code = EXCLUDED.rasi_code, longitude_deg = EXCLUDED.longitude_deg,
             is_retrograde = EXCLUDED.is_retrograde, source_type = 'ADMIN_OVERRIDE',
             validation_status = EXCLUDED.validation_status
           RETURNING *`,
          [body.dateIst, body.planetCode, body.rasiCode, body.longitudeDeg ?? null, body.isRetrograde, body.validationStatus]
        );
        await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(tx, req.staffAuth!, 'gochara', 'OVERRIDE_DAILY_GOCHARA', `${body.dateIst} ${body.planetCode} -> Rasi ${body.rasiCode}`);
        return up.rows[0];
      });
      return ok(res);
    }
  );

  app.get('/api/v1/admin/gochara-transits', { preHandler: guards.requireStaffPermission('gochara', 'view') }, async () => {
    const res = await db.query(`SELECT * FROM gochara_transits ORDER BY start_date_ist DESC`);
    return ok(res.rows);
  });

  app.post('/api/v1/admin/gochara-transits', { preHandler: guards.requireStaffPermission('gochara', 'create') }, async (req, reply) => {
    const body = parseOrThrow(
      z.object({
        planet: z.enum(['guru', 'sani', 'rahu', 'ketu', 'mars', 'sun', 'mercury', 'venus']),
        title: bilingualSchema,
        fromRasi: z.number().int().min(1).max(12),
        toRasi: z.number().int().min(1).max(12),
        startDateIst: isoDateSchema,
        endDateIst: isoDateSchema,
        summary: bilingualSchema,
        rasiEffects: z.record(z.string(), z.unknown()),
        published: z.boolean().default(true),
      }),
      req.body
    );
    const created = await db.withTransaction(async (tx) => {
      const res = await tx.query(
        `INSERT INTO gochara_transits (planet, title, from_rasi, to_rasi, start_date_ist, end_date_ist, summary, rasi_effects, published)
         VALUES ($1,$2::jsonb,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9) RETURNING *`,
        [body.planet, JSON.stringify(body.title), body.fromRasi, body.toRasi, body.startDateIst, body.endDateIst, JSON.stringify(body.summary), JSON.stringify(body.rasiEffects), body.published]
      );
      await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'gochara', 'CREATE_TRANSIT', `Added ${body.planet} transit`);
      return res.rows[0];
    });
    return reply.code(201).send(ok(created));
  });

  app.patch('/api/v1/admin/gochara-transits/:id', { preHandler: guards.requireStaffPermission('gochara', 'edit') }, async (req) => {
    const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
    const body = parseOrThrow(z.object({ published: z.boolean().optional(), summary: bilingualSchema.optional() }), req.body);
    const updated = await db.withTransaction(async (tx) => {
      const res = await tx.query(
        `UPDATE gochara_transits SET published = COALESCE($2, published), summary = COALESCE($3::jsonb, summary) WHERE id = $1 RETURNING *`,
        [id, body.published ?? null, body.summary ? JSON.stringify(body.summary) : null]
      );
      if (!res.rows[0]) throw new AppError(404, 'TRANSIT_NOT_FOUND', 'Gochara transit not found');
      await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'gochara', 'UPDATE_TRANSIT', `Updated transit ${id}`);
      return res.rows[0];
    });
    return ok(updated);
  });

  // 5. Cultural CMS: Festivals, Muhurthams, Vrathams, Holidays, Temples (Full CRUD)
  app.get('/api/v1/admin/festivals', { preHandler: guards.requireStaffPermission('vratham_festivals', 'view') }, async () => {
    const res = await db.query(`SELECT * FROM festivals ORDER BY date_ist DESC LIMIT 300`);
    return ok(res.rows);
  });

  app.post('/api/v1/admin/festivals', { preHandler: guards.requireStaffPermission('vratham_festivals', 'create') }, async (req, reply) => {
    const body = parseOrThrow(
      z.object({
        name: bilingualSchema,
        dateIst: isoDateSchema,
        tamilDateLabel: bilingualSchema,
        category: z.enum(['major', 'temple', 'regional']),
        region: bilingualSchema,
        description: bilingualSchema,
        accentColor: z.string().default('#C59B27'),
        published: z.boolean().default(true),
      }),
      req.body
    );
    const created = await db.withTransaction(async (tx) => {
      const res = await tx.query(
        `INSERT INTO festivals (name, date_ist, tamil_date_label, category, region, description, accent_color, published)
         VALUES ($1::jsonb,$2,$3::jsonb,$4,$5::jsonb,$6::jsonb,$7,$8) RETURNING *`,
        [JSON.stringify(body.name), body.dateIst, JSON.stringify(body.tamilDateLabel), body.category, JSON.stringify(body.region), JSON.stringify(body.description), body.accentColor, body.published]
      );
      await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'vratham_festivals', 'CREATE_FESTIVAL', `Added festival ${body.name.en}`);
      return res.rows[0];
    });
    return reply.code(201).send(ok(created));
  });

  app.patch('/api/v1/admin/festivals/:id', { preHandler: guards.requireStaffPermission('vratham_festivals', 'edit') }, async (req) => {
    const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
    const body = parseOrThrow(z.object({ published: z.boolean().optional(), name: bilingualSchema.optional(), description: bilingualSchema.optional() }), req.body);
    const updated = await db.withTransaction(async (tx) => {
      const res = await tx.query(
        `UPDATE festivals SET published = COALESCE($2, published), name = COALESCE($3::jsonb, name), description = COALESCE($4::jsonb, description) WHERE id = $1 RETURNING *`,
        [id, body.published ?? null, body.name ? JSON.stringify(body.name) : null, body.description ? JSON.stringify(body.description) : null]
      );
      if (!res.rows[0]) throw new AppError(404, 'FESTIVAL_NOT_FOUND', 'Festival not found');
      await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'vratham_festivals', 'UPDATE_FESTIVAL', `Updated festival ${id}`);
      return res.rows[0];
    });
    return ok(updated);
  });

  app.delete('/api/v1/admin/festivals/:id', { preHandler: guards.requireStaffPermission('vratham_festivals', 'delete') }, async (req) => {
    const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
    await db.withTransaction(async (tx) => {
      const res = await tx.query(`DELETE FROM festivals WHERE id = $1 RETURNING id`, [id]);
      if (!res.rows[0]) throw new AppError(404, 'FESTIVAL_NOT_FOUND', 'Festival not found');
      await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'vratham_festivals', 'DELETE_FESTIVAL', `Deleted festival ${id}`);
    });
    return ok({ deleted: true });
  });

  app.get('/api/v1/admin/muhurthams', { preHandler: guards.requireStaffPermission('muhurtham', 'view') }, async () => {
    const res = await db.query(`SELECT * FROM muhurthams ORDER BY date_ist DESC LIMIT 300`);
    return ok(res.rows);
  });

  app.post('/api/v1/admin/muhurthams', { preHandler: guards.requireStaffPermission('muhurtham', 'create') }, async (req, reply) => {
    const body = parseOrThrow(
      z.object({
        category: z.enum([
          'marriage', 'engagement', 'housewarming', 'vehicle_purchase',
          'business_opening', 'ear_piercing', 'naming_ceremony',
          'upanayanam', 'bhoomi_pooja', 'vastu',
        ]),
        dateIst: isoDateSchema,
        tamilDateLabel: bilingualSchema,
        timeRange: z.string().min(3),
        nakshatra: bilingualSchema,
        tithi: bilingualSchema,
        rasi: bilingualSchema,
        lagnam: bilingualSchema,
        location: z.string().default('Tamil Nadu'),
        notes: bilingualSchema,
        published: z.boolean().default(true),
      }),
      req.body
    );
    const created = await db.withTransaction(async (tx) => {
      const res = await tx.query(
        `INSERT INTO muhurthams (category, date_ist, tamil_date_label, time_range, nakshatra, tithi, rasi, lagnam, location, notes, published)
         VALUES ($1,$2,$3::jsonb,$4,$5::jsonb,$6::jsonb,$7::jsonb,$8::jsonb,$9,$10::jsonb,$11) RETURNING *`,
        [body.category, body.dateIst, JSON.stringify(body.tamilDateLabel), body.timeRange, JSON.stringify(body.nakshatra), JSON.stringify(body.tithi), JSON.stringify(body.rasi), JSON.stringify(body.lagnam), body.location, JSON.stringify(body.notes), body.published]
      );
      await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'muhurtham', 'CREATE_MUHURTHAM', `Added ${body.category} Muhurtham on ${body.dateIst}`);
      return res.rows[0];
    });
    return reply.code(201).send(ok(created));
  });

  app.patch('/api/v1/admin/muhurthams/:id', { preHandler: guards.requireStaffPermission('muhurtham', 'edit') }, async (req) => {
    const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
    const body = parseOrThrow(z.object({ published: z.boolean().optional(), timeRange: z.string().min(3).optional() }), req.body);
    const updated = await db.withTransaction(async (tx) => {
      const res = await tx.query(
        `UPDATE muhurthams SET published = COALESCE($2, published), time_range = COALESCE($3, time_range) WHERE id = $1 RETURNING *`,
        [id, body.published ?? null, body.timeRange ?? null]
      );
      if (!res.rows[0]) throw new AppError(404, 'MUHURTHAM_NOT_FOUND', 'Muhurtham not found');
      await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'muhurtham', 'UPDATE_MUHURTHAM', `Updated Muhurtham ${id}`);
      return res.rows[0];
    });
    return ok(updated);
  });

  app.delete('/api/v1/admin/muhurthams/:id', { preHandler: guards.requireStaffPermission('muhurtham', 'delete') }, async (req) => {
    const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
    await db.withTransaction(async (tx) => {
      const res = await tx.query(`DELETE FROM muhurthams WHERE id = $1 RETURNING id`, [id]);
      if (!res.rows[0]) throw new AppError(404, 'MUHURTHAM_NOT_FOUND', 'Muhurtham not found');
      await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'muhurtham', 'DELETE_MUHURTHAM', `Deleted Muhurtham ${id}`);
    });
    return ok({ deleted: true });
  });

  app.get('/api/v1/admin/vrathams', { preHandler: guards.requireStaffPermission('vratham_festivals', 'view') }, async () => {
    const res = await db.query(`SELECT * FROM vrathams ORDER BY date_ist DESC LIMIT 300`);
    return ok(res.rows);
  });

  app.post('/api/v1/admin/vrathams', { preHandler: guards.requireStaffPermission('vratham_festivals', 'create') }, async (req, reply) => {
    const body = parseOrThrow(
      z.object({
        vrathamType: z.enum([
          'amavasai', 'pournami', 'ekadashi', 'pradosham', 'sashti',
          'sankatahara_chaturthi', 'krittikai', 'shivaratri', 'navaratri',
        ]),
        name: bilingualSchema,
        dateIst: isoDateSchema,
        tamilDateLabel: bilingualSchema,
        timing: z.string().min(2),
        significance: bilingualSchema,
        published: z.boolean().default(true),
      }),
      req.body
    );
    const created = await db.withTransaction(async (tx) => {
      const res = await tx.query(
        `INSERT INTO vrathams (vratham_type, name, date_ist, tamil_date_label, timing, significance, published)
         VALUES ($1,$2::jsonb,$3,$4::jsonb,$5,$6::jsonb,$7) RETURNING *`,
        [body.vrathamType, JSON.stringify(body.name), body.dateIst, JSON.stringify(body.tamilDateLabel), body.timing, JSON.stringify(body.significance), body.published]
      );
      await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'vratham_festivals', 'CREATE_VRATHAM', `Added vratham ${body.name.en}`);
      return res.rows[0];
    });
    return reply.code(201).send(ok(created));
  });

  app.patch('/api/v1/admin/vrathams/:id', { preHandler: guards.requireStaffPermission('vratham_festivals', 'edit') }, async (req) => {
    const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
    const body = parseOrThrow(z.object({ published: z.boolean().optional(), timing: z.string().optional() }), req.body);
    const updated = await db.withTransaction(async (tx) => {
      const res = await tx.query(
        `UPDATE vrathams SET published = COALESCE($2, published), timing = COALESCE($3, timing) WHERE id = $1 RETURNING *`,
        [id, body.published ?? null, body.timing ?? null]
      );
      if (!res.rows[0]) throw new AppError(404, 'VRATHAM_NOT_FOUND', 'Vratham not found');
      await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'vratham_festivals', 'UPDATE_VRATHAM', `Updated vratham ${id}`);
      return res.rows[0];
    });
    return ok(updated);
  });

  app.get('/api/v1/admin/holidays', { preHandler: guards.requireStaffPermission('calendar', 'view') }, async () => {
    const res = await db.query(`SELECT * FROM holidays ORDER BY date_ist DESC LIMIT 300`);
    return ok(res.rows);
  });

  app.post('/api/v1/admin/holidays', { preHandler: guards.requireStaffPermission('calendar', 'create') }, async (req, reply) => {
    const body = parseOrThrow(
      z.object({
        dateIst: isoDateSchema,
        holidayType: z.enum(['GOVT', 'BANK', 'SCHOOL']),
        name: bilingualSchema,
        region: bilingualSchema,
        published: z.boolean().default(true),
      }),
      req.body
    );
    const calendarYear = Number(body.dateIst.slice(0, 4));
    const created = await db.withTransaction(async (tx) => {
      const res = await tx.query(
        `INSERT INTO holidays (date_ist, calendar_year, holiday_type, name, region, published)
         VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,$6) RETURNING *`,
        [body.dateIst, calendarYear, body.holidayType, JSON.stringify(body.name), JSON.stringify(body.region), body.published]
      );
      await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'calendar', 'CREATE_HOLIDAY', `Added holiday ${body.name.en}`);
      return res.rows[0];
    });
    return reply.code(201).send(ok(created));
  });

  app.delete('/api/v1/admin/holidays/:id', { preHandler: guards.requireStaffPermission('calendar', 'delete') }, async (req) => {
    const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
    await db.withTransaction(async (tx) => {
      const res = await tx.query(`DELETE FROM holidays WHERE id = $1 RETURNING id`, [id]);
      if (!res.rows[0]) throw new AppError(404, 'HOLIDAY_NOT_FOUND', 'Holiday not found');
      await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'calendar', 'DELETE_HOLIDAY', `Deleted holiday ${id}`);
    });
    return ok({ deleted: true });
  });

  app.get('/api/v1/admin/temples', { preHandler: guards.requireStaffPermission('vratham_festivals', 'view') }, async () => {
    const res = await db.query(`SELECT * FROM temples ORDER BY display_order ASC, slug ASC`);
    return ok(res.rows);
  });

  app.post('/api/v1/admin/temples', { preHandler: guards.requireStaffPermission('vratham_festivals', 'create') }, async (req, reply) => {
    const body = parseOrThrow(
      z.object({
        slug: z.string().regex(/^[a-z0-9-]+$/).min(2).max(100),
        name: bilingualSchema,
        deity: bilingualSchema,
        district: bilingualSchema,
        timings: z.string().min(3),
        history: bilingualSchema,
        worship: bilingualSchema,
        festivals: bilingualSchema,
        imageUrl: z.string().url().optional(),
        published: z.boolean().default(true),
        displayOrder: z.coerce.number().int().min(1).max(1000).default(10),
      }),
      req.body
    );
    const created = await db.withTransaction(async (tx) => {
      const res = await tx.query(
        `INSERT INTO temples (slug, name, deity, district, timings, history, worship, festivals, image_url, published, display_order)
         VALUES ($1,$2::jsonb,$3::jsonb,$4::jsonb,$5,$6::jsonb,$7::jsonb,$8::jsonb,$9,$10,$11) RETURNING *`,
        [body.slug, JSON.stringify(body.name), JSON.stringify(body.deity), JSON.stringify(body.district), body.timings, JSON.stringify(body.history), JSON.stringify(body.worship), JSON.stringify(body.festivals), body.imageUrl ?? null, body.published, body.displayOrder]
      );
      await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'vratham_festivals', 'CREATE_TEMPLE', `Added temple ${body.slug}`);
      return res.rows[0];
    });
    return reply.code(201).send(ok(created));
  });

  // 6. Astrologer Verification, Direct Create, Photo Upload, Edit/Delete & Paid Ad Plans (Minimum Rs.500)
  app.get('/api/v1/admin/astrologers', { preHandler: guards.requireStaffPermission('astrologers', 'view') }, async () => {
    const res = await db.query(
      `SELECT a.*,
              COALESCE(a.photo_url, CASE WHEN a.photo_media_id IS NOT NULL THEN '/api/v1/astrologers/media/' || a.photo_media_id::text ELSE NULL END) AS resolved_photo_url,
              p.name AS plan_name, p.price_inr AS plan_price_inr, p.tier AS plan_tier, p.duration_days AS plan_duration_days
       FROM astrologers a
       LEFT JOIN astrologer_ad_plans p ON p.id = a.ad_plan_id
       ORDER BY CASE WHEN a.verification_status = 'PENDING' THEN 0 ELSE 1 END, a.created_at DESC`
    );
    return ok(res.rows);
  });

  app.post(
    '/api/v1/admin/astrologers/upload-photo',
    {
      preHandler: guards.requireStaffPermission('astrologers', 'create'),
      bodyLimit: 2.5 * 1024 * 1024,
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
        throw new AppError(400, 'INVALID_IMAGE_SIZE', 'Photo must be under 1.5 MB.');
      }
      const inserted = await db.query<{ id: string }>(
        `INSERT INTO astrologer_media (mime_type, file_size_bytes, data)
         VALUES ($1, $2, $3) RETURNING id`,
        [body.mimeType, buf.length, buf]
      );
      const mediaId = inserted.rows[0].id;
      return reply.code(201).send(ok({ mediaId, photoUrl: `/api/v1/astrologers/media/${mediaId}` }));
    }
  );

  app.post('/api/v1/admin/astrologers', { preHandler: guards.requireStaffPermission('astrologers', 'create') }, async (req, reply) => {
    const body = parseOrThrow(
      z.object({
        name: bilingualSchema,
        photoMediaId: z.string().uuid().nullable().optional(),
        photoUrl: z.string().max(500).nullable().optional(),
        mobile: z.string().regex(/^[6-9]\d{9}$/),
        whatsapp: z.string().regex(/^[6-9]\d{9}$/),
        state: z.string().default('Tamil Nadu'),
        district: z.string().min(2),
        city: z.string().min(2),
        qualification: bilingualSchema,
        experienceYears: z.coerce.number().int().min(1).max(80),
        services: z.array(z.string()).min(1),
        languages: z.array(z.string()).min(1),
        about: bilingualSchema,
        adPlanId: z.string().nullable().optional(),
        targetScope: z.enum(['CITY', 'DISTRICT', 'MULTI_DISTRICT', 'STATE', 'ALL_INDIA']).default('DISTRICT'),
        targetLocations: z.array(z.string()).optional(),
        certificateName: z.string().max(200).nullable().optional(),
        durationDays: z.coerce.number().int().min(7).max(365).optional(),
        publishImmediately: z.boolean().default(true),
      }),
      req.body
    );
    const initials = body.name.en.split(/\s+/).slice(0, 2).map((s) => s[0]?.toUpperCase() ?? '').join('') || 'AS';
    const resolvedPhotoUrl = body.photoMediaId
      ? `/api/v1/astrologers/media/${body.photoMediaId}`
      : body.photoUrl || null;
    const targetLocations =
      body.targetLocations && body.targetLocations.length > 0 ? body.targetLocations : [body.district];

    const created = await db.withTransaction(async (tx) => {
      let effDuration = body.durationDays ?? 30;
      if (!body.durationDays && body.adPlanId) {
        const planRow = await tx.query<{ duration_days: number }>(
          `SELECT duration_days FROM astrologer_ad_plans WHERE id = $1`,
          [body.adPlanId]
        );
        if (planRow.rows[0]) effDuration = Number(planRow.rows[0].duration_days);
      }
      const verStatus = body.publishImmediately ? 'APPROVED' : 'PENDING';
      const adStatus = body.publishImmediately ? 'ACTIVE' : 'PENDING_PAYMENT';
      const res = await tx.query(
        `INSERT INTO astrologers
           (name, photo_url, photo_media_id, initials, mobile, whatsapp, state, district, city,
            qualification, experience_years, services, languages, about,
            verification_status, verified_by_staff_id, verified_at,
            ad_plan_id, ad_status, ad_expires_at, target_scope, target_locations, certificate_name)
         VALUES ($1::jsonb, $2, $3, $4, $5, $6, $7, $8, $9,
                 $10::jsonb, $11, $12, $13, $14::jsonb,
                 $15, $16, CASE WHEN $15 = 'APPROVED' THEN NOW() ELSE NULL END,
                 $17, $18, CASE WHEN $18 = 'ACTIVE' THEN NOW() + ($19::int * INTERVAL '1 day') ELSE NULL END,
                 $20, $21, $22) RETURNING *`,
        [
          JSON.stringify(body.name),
          resolvedPhotoUrl,
          body.photoMediaId ?? null,
          initials,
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
          verStatus,
          req.staffAuth!.staffId,
          body.adPlanId ?? null,
          adStatus,
          effDuration,
          body.targetScope,
          targetLocations,
          body.certificateName ?? null,
        ]
      );
      await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'astrologers', 'CREATE_ASTROLOGER', `Admin created astrologer ${body.name.en} (${verStatus})`);
      return res.rows[0];
    });
    return reply.code(201).send(ok(created));
  });

  app.put('/api/v1/admin/astrologers/:id', { preHandler: guards.requireStaffPermission('astrologers', 'edit') }, async (req) => {
    const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
    const body = parseOrThrow(
      z.object({
        name: bilingualSchema.optional(),
        photoMediaId: z.string().uuid().nullable().optional(),
        photoUrl: z.string().max(500).nullable().optional(),
        mobile: z.string().regex(/^[6-9]\d{9}$/).optional(),
        whatsapp: z.string().regex(/^[6-9]\d{9}$/).optional(),
        district: z.string().min(2).optional(),
        city: z.string().min(2).optional(),
        qualification: bilingualSchema.optional(),
        experienceYears: z.coerce.number().int().min(1).max(80).optional(),
        services: z.array(z.string()).min(1).optional(),
        languages: z.array(z.string()).min(1).optional(),
        about: bilingualSchema.optional(),
        adPlanId: z.string().nullable().optional(),
        targetScope: z.enum(['CITY', 'DISTRICT', 'MULTI_DISTRICT', 'STATE', 'ALL_INDIA']).optional(),
        targetLocations: z.array(z.string()).optional(),
      }),
      req.body
    );

    const updated = await db.withTransaction(async (tx) => {
      const existing = await tx.query<Record<string, unknown>>(`SELECT * FROM astrologers WHERE id = $1`, [id]);
      if (!existing.rows[0]) throw new AppError(404, 'ASTROLOGER_NOT_FOUND', 'Astrologer not found');
      const cur = existing.rows[0];
      const nextPhotoMediaId = body.photoMediaId !== undefined ? body.photoMediaId : cur.photo_media_id;
      const nextPhotoUrl = body.photoMediaId
        ? `/api/v1/astrologers/media/${body.photoMediaId}`
        : body.photoUrl !== undefined
          ? body.photoUrl
          : cur.photo_url;

      const res = await tx.query(
        `UPDATE astrologers
         SET name = $2::jsonb, photo_url = $3, photo_media_id = $4,
             mobile = $5, whatsapp = $6, district = $7, city = $8,
             qualification = $9::jsonb, experience_years = $10,
             services = $11, languages = $12, about = $13::jsonb,
             ad_plan_id = $14, target_scope = $15, target_locations = $16,
             updated_at = NOW()
         WHERE id = $1 RETURNING *`,
        [
          id,
          JSON.stringify(body.name ?? cur.name),
          nextPhotoUrl,
          nextPhotoMediaId,
          body.mobile ?? cur.mobile,
          body.whatsapp ?? cur.whatsapp,
          body.district ?? cur.district,
          body.city ?? cur.city,
          JSON.stringify(body.qualification ?? cur.qualification),
          body.experienceYears ?? cur.experience_years,
          body.services ?? cur.services,
          body.languages ?? cur.languages,
          JSON.stringify(body.about ?? cur.about),
          body.adPlanId !== undefined ? body.adPlanId : cur.ad_plan_id,
          body.targetScope ?? cur.target_scope,
          body.targetLocations ?? cur.target_locations,
        ]
      );
      await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'astrologers', 'UPDATE_ASTROLOGER', `Updated astrologer ${id}`);
      return res.rows[0];
    });
    return ok(updated);
  });

  app.delete('/api/v1/admin/astrologers/:id', { preHandler: guards.requireStaffPermission('astrologers', 'delete') }, async (req) => {
    const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
    await db.withTransaction(async (tx) => {
      const del = await tx.query(`DELETE FROM astrologers WHERE id = $1 RETURNING id`, [id]);
      if (!del.rows[0]) throw new AppError(404, 'ASTROLOGER_NOT_FOUND', 'Astrologer not found');
      await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'astrologers', 'DELETE_ASTROLOGER', `Deleted astrologer ${id}`);
    });
    return ok({ deleted: true, id });
  });

  app.post('/api/v1/admin/astrologers/:id/:decision', { preHandler: guards.requireStaffPermission('astrologers', 'approve') }, async (req) => {
    const { id, decision } = parseOrThrow(
      z.object({ id: z.string().uuid(), decision: z.enum(['approve', 'reject']) }),
      req.params
    );
    const body = parseOrThrow(
      z.object({
        reason: z.string().max(300).optional(),
        durationDays: z.coerce.number().int().min(7).max(365).optional(),
        adPlanId: z.string().nullable().optional(),
        targetScope: z.enum(['CITY', 'DISTRICT', 'MULTI_DISTRICT', 'STATE', 'ALL_INDIA']).optional(),
        targetLocations: z.array(z.string()).optional(),
      }),
      req.body ?? {}
    );

    const updated = await db.withTransaction(async (tx) => {
      let effDuration = body.durationDays ?? 30;
      if (decision === 'approve' && !body.durationDays) {
        const planLookup = await tx.query<{ duration_days: number }>(
          `SELECT p.duration_days
           FROM astrologers a
           LEFT JOIN astrologer_ad_plans p ON p.id = COALESCE($2, a.ad_plan_id)
           WHERE a.id = $1`,
          [id, body.adPlanId ?? null]
        );
        if (planLookup.rows[0]?.duration_days) {
          effDuration = Number(planLookup.rows[0].duration_days);
        }
      }

      const res =
        decision === 'approve'
          ? await tx.query(
              `UPDATE astrologers
               SET verification_status = 'APPROVED', ad_status = 'ACTIVE',
                   verified_by_staff_id = $2, verified_at = NOW(),
                   ad_plan_id = COALESCE($4, ad_plan_id),
                   target_scope = COALESCE($5, target_scope),
                   target_locations = COALESCE($6, target_locations),
                   ad_expires_at = NOW() + ($3::int * INTERVAL '1 day'),
                   rejection_reason = NULL, updated_at = NOW()
               WHERE id = $1 RETURNING *`,
              [
                id,
                req.staffAuth!.staffId,
                effDuration,
                body.adPlanId ?? null,
                body.targetScope ?? null,
                body.targetLocations ?? null,
              ]
            )
          : await tx.query(
              `UPDATE astrologers
               SET verification_status = 'REJECTED', ad_status = 'NONE',
                   verified_by_staff_id = $2, verified_at = NOW(),
                   rejection_reason = $3, updated_at = NOW()
               WHERE id = $1 RETURNING *`,
              [id, req.staffAuth!.staffId, body.reason ?? 'Certificate verification failed']
            );

      if (!res.rows[0]) throw new AppError(404, 'ASTROLOGER_NOT_FOUND', 'Astrologer not found');
      const contentVersion = await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'astrologers', `${decision.toUpperCase()}_ASTROLOGER`, `${decision} astrologer ${id}`);
      return { astrologer: res.rows[0], contentVersion };
    });
    return ok(updated);
  });

  app.get('/api/v1/admin/ad-plans', { preHandler: guards.requireStaffPermission('ad_plans', 'view') }, async () => {
    const res = await db.query(
      `SELECT p.*,
              COUNT(a.id) FILTER (WHERE a.verification_status = 'APPROVED' AND a.ad_status = 'ACTIVE')::int AS active_slots
       FROM astrologer_ad_plans p
       LEFT JOIN astrologers a ON a.ad_plan_id = p.id
       GROUP BY p.id
       ORDER BY p.priority DESC, p.price_inr ASC`
    );
    return ok(res.rows);
  });

  app.put('/api/v1/admin/ad-plans/:id', { preHandler: guards.requireStaffPermission('ad_plans', 'edit') }, async (req) => {
    const { id } = parseOrThrow(z.object({ id: z.string().min(2).max(50) }), req.params);
    const body = parseOrThrow(
      z.object({
        name: bilingualSchema.optional(),
        priceInr: z.coerce.number().int().min(500).max(500000).optional(),
        durationDays: z.coerce.number().int().min(7).max(365).optional(),
        priority: z.coerce.number().int().min(1).max(100).optional(),
        placement: z.string().min(2).max(160).optional(),
        targetingScope: z.enum(['CITY', 'DISTRICT', 'MULTI_DISTRICT', 'STATE', 'ALL_INDIA']).optional(),
        displayLabel: bilingualSchema.optional(),
        showCrown: z.boolean().optional(),
        maxSlots: z.coerce.number().int().min(1).max(500).optional(),
        isAvailable: z.boolean().optional(),
      }),
      req.body
    );

    const updated = await db.withTransaction(async (tx) => {
      const existing = await tx.query<Record<string, unknown>>(`SELECT * FROM astrologer_ad_plans WHERE id = $1`, [id]);
      if (!existing.rows[0]) throw new AppError(404, 'AD_PLAN_NOT_FOUND', 'Astrologer plan not found');
      const cur = existing.rows[0];
      const res = await tx.query(
        `UPDATE astrologer_ad_plans
         SET name = $2::jsonb, price_inr = $3, duration_days = $4, priority = $5,
             placement = $6, targeting_scope = $7, display_label = $8::jsonb,
             show_crown = $9, max_slots = $10, is_available = $11, updated_at = NOW()
         WHERE id = $1 RETURNING *`,
        [
          id,
          JSON.stringify(body.name ?? cur.name),
          body.priceInr ?? cur.price_inr,
          body.durationDays ?? cur.duration_days,
          body.priority ?? cur.priority,
          body.placement ?? cur.placement,
          body.targetingScope ?? cur.targeting_scope,
          JSON.stringify(body.displayLabel ?? cur.display_label),
          body.showCrown !== undefined ? body.showCrown : cur.show_crown,
          body.maxSlots ?? cur.max_slots,
          body.isAvailable !== undefined ? body.isAvailable : cur.is_available,
        ]
      );
      await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'ad_plans', 'UPDATE_AD_PLAN', `Updated plan ${id} (INR ${body.priceInr ?? cur.price_inr})`);
      return res.rows[0];
    });
    return ok(updated);
  });

  app.post('/api/v1/admin/ad-plans', { preHandler: guards.requireStaffPermission('ad_plans', 'create') }, async (req, reply) => {
    const body = parseOrThrow(
      z.object({
        id: z.string().regex(/^[a-z0-9-]+$/).min(2).max(50),
        tier: z.enum(['BASIC', 'FEATURED', 'PREMIUM', 'CELEBRITY_SPONSORED']),
        name: bilingualSchema,
        priceInr: z.coerce.number().int().min(500),
        durationDays: z.coerce.number().int().min(7).max(365),
        priority: z.coerce.number().int().min(1).max(100).default(10),
        placement: z.string().min(2),
        targetingScope: z.enum(['CITY', 'DISTRICT', 'MULTI_DISTRICT', 'STATE', 'ALL_INDIA']),
        displayLabel: bilingualSchema,
        showCrown: z.boolean().default(false),
        maxSlots: z.coerce.number().int().min(1).max(500).default(50),
      }),
      req.body
    );
    const created = await db.withTransaction(async (tx) => {
      const res = await tx.query(
        `INSERT INTO astrologer_ad_plans (id, tier, name, price_inr, duration_days, priority, placement, targeting_scope, display_label, show_crown, max_slots)
         VALUES ($1,$2,$3::jsonb,$4,$5,$6,$7,$8,$9::jsonb,$10,$11) RETURNING *`,
        [body.id, body.tier, JSON.stringify(body.name), body.priceInr, body.durationDays, body.priority, body.placement, body.targetingScope, JSON.stringify(body.displayLabel), body.showCrown, body.maxSlots]
      );
      await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'ad_plans', 'CREATE_AD_PLAN', `Created plan ${body.id} (INR ${body.priceInr})`);
      return res.rows[0];
    });
    return reply.code(201).send(ok(created));
  });

  // 7. Biodata Template, Subscription Plan & Internal Astrology Engine Config
  app.get('/api/v1/admin/biodata/template', { preHandler: guards.requireStaffPermission('biodata_pdf', 'view') }, async () => {
    const res = await db.query(`SELECT id, config_json, price_inr, updated_at FROM biodata_template_config WHERE id = 1`);
    return ok(res.rows[0] ?? { id: 1, config_json: {}, price_inr: 10, updated_at: null });
  });

  app.put(
    '/api/v1/admin/biodata/template',
    {
      preHandler: guards.requireStaffPermission('biodata_pdf', 'edit'),
      bodyLimit: 3 * 1024 * 1024, // Allow custom uploaded deity image data URL inside configJson
    },
    async (req) => {
      const body = parseOrThrow(
        z.object({ configJson: z.record(z.string(), z.unknown()), priceInr: z.coerce.number().int().min(1).max(1000) }),
        req.body
      );
      const updated = await db.withTransaction(async (tx) => {
        const res = await tx.query(
          `INSERT INTO biodata_template_config (id, config_json, price_inr, updated_by_staff_id, updated_at)
           VALUES (1, $1::jsonb, $2, $3, NOW())
           ON CONFLICT (id) DO UPDATE SET
             config_json = EXCLUDED.config_json,
             price_inr = EXCLUDED.price_inr,
             updated_by_staff_id = EXCLUDED.updated_by_staff_id,
             updated_at = NOW()
           RETURNING id, config_json, price_inr, updated_at`,
          [JSON.stringify(body.configJson), body.priceInr, req.staffAuth!.staffId]
        );
        await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(tx, req.staffAuth!, 'biodata_pdf', 'UPDATE_TEMPLATE', `Updated biodata template (INR ${body.priceInr})`);
        return res.rows[0];
      });
      return ok(updated);
    }
  );

  app.get('/api/v1/admin/subscriptions/plan', { preHandler: guards.requireStaffPermission('subscriptions', 'view') }, async () => {
    const res = await db.query(`SELECT * FROM subscription_plans ORDER BY id ASC`);
    return ok(res.rows);
  });

  app.put('/api/v1/admin/subscriptions/plan', { preHandler: guards.requireStaffPermission('subscriptions', 'edit') }, async (req) => {
    const body = parseOrThrow(
      z.object({
        id: z.string().default('sub-daily-30'),
        priceInr: z.coerce.number().int().min(1).max(10000),
        durationDays: z.coerce.number().int().min(1).max(365),
        isActive: z.boolean().default(true),
      }),
      req.body
    );
    const updated = await db.withTransaction(async (tx) => {
      const res = await tx.query(
        `UPDATE subscription_plans SET price_inr = $2, duration_days = $3, is_active = $4 WHERE id = $1 RETURNING *`,
        [body.id, body.priceInr, body.durationDays, body.isActive]
      );
      if (!res.rows[0]) throw new AppError(404, 'PLAN_NOT_FOUND', 'Subscription plan not found');
      await bumpContentVersion(tx, req.staffAuth!.staffId);
      await writeAdminAuditLog(tx, req.staffAuth!, 'subscriptions', 'UPDATE_SUB_PLAN', `Updated ${body.id} -> INR ${body.priceInr}`);
      return res.rows[0];
    });
    return ok(updated);
  });

  app.get('/api/v1/admin/astrology-engine/config', { preHandler: guards.requireStaffPermission('astrology_engine', 'view') }, async () => {
    const res = await db.query(`SELECT * FROM astrology_engine_config WHERE id = 1`);
    return ok(res.rows[0] ?? null);
  });

  app.put('/api/v1/admin/astrology-engine/config', { preHandler: guards.requireStaffPermission('astrology_engine', 'edit') }, async (req) => {
    const body = parseOrThrow(
      z.object({
        ayanamsaType: z.enum(['LAHIRI_CHITRAPAKSHA', 'TRUE_CHITRA', 'KP', 'RAMAN']).optional(),
        lunarNodeMode: z.enum(['TRUE_NODE', 'MEAN_NODE']).optional(),
        defaultLocationId: z.string().min(2).max(60).optional(),
      }),
      req.body
    );
    const updated = await db.withTransaction(async (tx) => {
      const res = await tx.query(
        `UPDATE astrology_engine_config
         SET ayanamsa_type = COALESCE($1, ayanamsa_type),
             lunar_node_mode = COALESCE($2, lunar_node_mode),
             default_location_id = COALESCE($3, default_location_id),
             updated_by_staff_id = $4
         WHERE id = 1 RETURNING *`,
        [body.ayanamsaType ?? null, body.lunarNodeMode ?? null, body.defaultLocationId ?? null, req.staffAuth!.staffId]
      );
      await writeAdminAuditLog(tx, req.staffAuth!, 'astrology_engine', 'UPDATE_ENGINE_CONFIG', 'Updated Thirukanitham engine configuration');
      return res.rows[0];
    });
    return ok(updated);
  });

  // Live Engine Preview & Batch Year Generation Trigger (Writes TEST_UNVALIDATED only!)
  app.post(
    '/api/v1/admin/astrology-engine/preview-panchangam',
    { preHandler: guards.requireStaffPermission('astrology_engine', 'view') },
    async (req) => {
      if (!engine) throw new AppError(503, 'ASTROLOGY_ENGINE_UNAVAILABLE', 'Internal engine client not configured.');
      const body = parseOrThrow(
        z.object({
          dateIst: isoDateSchema,
          locationId: z.string().min(2).max(60).default('pollachi'),
        }),
        req.body
      );
      const locRes = await db.query<{ id: string; latitude: string; longitude: string }>(
        `SELECT id, latitude, longitude FROM locations WHERE id = $1`,
        [body.locationId]
      );
      const loc = locRes.rows[0];
      if (!loc) throw new AppError(404, 'LOCATION_NOT_FOUND', `Unknown locationId: ${body.locationId}`);

      const cfgRes = await db.query<{ ayanamsa_type: 'LAHIRI_CHITRAPAKSHA' | 'TRUE_CHITRA' | 'KP' | 'RAMAN'; lunar_node_mode: 'TRUE_NODE' | 'MEAN_NODE' }>(
        `SELECT ayanamsa_type, lunar_node_mode FROM astrology_engine_config WHERE id = 1`
      );
      const preview = await engine.previewPanchangamDay({
        dateIst: body.dateIst,
        locationId: loc.id,
        latitude: Number(loc.latitude),
        longitude: Number(loc.longitude),
        ayanamsaType: cfgRes.rows[0]?.ayanamsa_type ?? 'LAHIRI_CHITRAPAKSHA',
        lunarNodeMode: cfgRes.rows[0]?.lunar_node_mode ?? 'TRUE_NODE',
      });
      return ok(preview);
    }
  );

  app.post(
    '/api/v1/admin/astrology-engine/generate-year/:year',
    { preHandler: guards.requireStaffPermission('astrology_engine', 'edit') },
    async (req) => {
      if (!engine) throw new AppError(503, 'ASTROLOGY_ENGINE_UNAVAILABLE', 'Internal engine client not configured.');
      const { year } = parseOrThrow(z.object({ year: z.coerce.number().int().min(2020).max(2149) }), req.params);
      const body = parseOrThrow(
        z.object({
          locationIds: z.array(z.string()).optional(),
          maxDays: z.coerce.number().int().min(1).max(366).optional(),
        }),
        req.body ?? {}
      );
      const cfgRes = await db.query<{ ayanamsa_type: 'LAHIRI_CHITRAPAKSHA' | 'TRUE_CHITRA' | 'KP' | 'RAMAN'; lunar_node_mode: 'TRUE_NODE' | 'MEAN_NODE' }>(
        `SELECT ayanamsa_type, lunar_node_mode FROM astrology_engine_config WHERE id = 1`
      );
      const result = await engine.generateYear({
        year,
        locationIds: body.locationIds,
        ayanamsaType: cfgRes.rows[0]?.ayanamsa_type ?? 'LAHIRI_CHITRAPAKSHA',
        lunarNodeMode: cfgRes.rows[0]?.lunar_node_mode ?? 'TRUE_NODE',
        maxDays: body.maxDays,
      });
      await writeAdminAuditLog(db, req.staffAuth!, 'astrology_engine', 'GENERATE_YEAR_TEST_DATA', `Generated TEST_UNVALIDATED data for ${year}`);
      return ok(result);
    }
  );

  // ==========================================================================
  // 12. AUTOMATED ASTROLOGY PREDICTIONS MANAGEMENT (12 Rasis + 27 Nakshatras)
  // ==========================================================================

  app.get(
    '/api/v1/admin/predictions/rasi',
    { preHandler: guards.requireStaffPermission('horoscope', 'view') },
    async (req) => {
      const q = parseOrThrow(
        z.object({
          period: z.enum(['daily', 'weekly', 'monthly', 'yearly']).optional(),
          periodKey: z.string().max(24).optional(),
          calendarSystem: z.enum(['ENGLISH', 'TAMIL']).optional(),
          rasiCode: z.coerce.number().int().min(1).max(12).optional(),
          status: z.enum(['DRAFT', 'PUBLISHED']).optional(),
          onlyManualOverrides: z.coerce.boolean().optional(),
          limit: z.coerce.number().int().min(1).max(200).default(100),
        }),
        req.query
      );
      const params: unknown[] = [];
      const conds: string[] = ['TRUE'];
      if (q.period) { params.push(q.period); conds.push(`h.period = $${params.length}`); }
      if (q.periodKey) { params.push(q.periodKey); conds.push(`h.period_key = $${params.length}`); }
      if (q.calendarSystem) { params.push(q.calendarSystem); conds.push(`h.calendar_system = $${params.length}`); }
      if (q.rasiCode) { params.push(q.rasiCode); conds.push(`h.rasi_code = $${params.length}`); }
      if (q.status) { params.push(q.status); conds.push(`h.status = $${params.length}`); }
      if (q.onlyManualOverrides) { conds.push(`h.is_manual_override = TRUE`); }
      params.push(q.limit);

      const res = await db.query(
        `SELECT h.*, r.name_ta AS rasi_name_ta, r.name_en AS rasi_name_en, r.symbol AS rasi_symbol
         FROM horoscope_entries h
         JOIN rasi_master r ON r.code = h.rasi_code
         WHERE ${conds.join(' AND ')}
         ORDER BY h.period_start_date DESC NULLS LAST, h.period_key DESC, h.rasi_code ASC
         LIMIT $${params.length}`,
        params
      );
      return ok(res.rows);
    }
  );

  app.get(
    '/api/v1/admin/predictions/nakshatra',
    { preHandler: guards.requireStaffPermission('horoscope', 'view') },
    async (req) => {
      const q = parseOrThrow(
        z.object({
          period: z.enum(['daily', 'weekly', 'monthly', 'yearly']).optional(),
          periodKey: z.string().max(24).optional(),
          calendarSystem: z.enum(['ENGLISH', 'TAMIL']).optional(),
          nakshatraCode: z.coerce.number().int().min(1).max(27).optional(),
          status: z.enum(['DRAFT', 'PUBLISHED']).optional(),
          onlyManualOverrides: z.coerce.boolean().optional(),
          limit: z.coerce.number().int().min(1).max(200).default(100),
        }),
        req.query
      );
      const params: unknown[] = [];
      const conds: string[] = ['TRUE'];
      if (q.period) { params.push(q.period); conds.push(`n.period = $${params.length}`); }
      if (q.periodKey) { params.push(q.periodKey); conds.push(`n.period_key = $${params.length}`); }
      if (q.calendarSystem) { params.push(q.calendarSystem); conds.push(`n.calendar_system = $${params.length}`); }
      if (q.nakshatraCode) { params.push(q.nakshatraCode); conds.push(`n.nakshatra_code = $${params.length}`); }
      if (q.status) { params.push(q.status); conds.push(`n.status = $${params.length}`); }
      if (q.onlyManualOverrides) { conds.push(`n.is_manual_override = TRUE`); }
      params.push(q.limit);

      const res = await db.query(
        `SELECT n.*, nm.name_ta AS nakshatra_name_ta, nm.name_en AS nakshatra_name_en,
                nm.primary_rasi_code, nm.lord_ta, nm.lord_en
         FROM nakshatra_palan_entries n
         JOIN nakshatra_master nm ON nm.code = n.nakshatra_code
         WHERE ${conds.join(' AND ')}
         ORDER BY n.period_start_date DESC NULLS LAST, n.period_key DESC, n.nakshatra_code ASC
         LIMIT $${params.length}`,
        params
      );
      return ok(res.rows);
    }
  );

  // Manual Admin Override Edit for a Rasi Prediction (Locks against silent auto-overwrite + saves revision)
  app.put(
    '/api/v1/admin/predictions/rasi/:id',
    { preHandler: guards.requireStaffPermission('horoscope', 'edit') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      const body = parseOrThrow(
        z.object({
          oneLineSummary: bilingualSchema.optional(),
          general: bilingualSchema.optional(),
          career: bilingualSchema.optional(),
          business: bilingualSchema.optional(),
          finance: bilingualSchema.optional(),
          family: bilingualSchema.optional(),
          marriage: bilingualSchema.optional(),
          relationships: bilingualSchema.optional(),
          education: bilingualSchema.optional(),
          health: bilingualSchema.optional(),
          travel: bilingualSchema.optional(),
          remedy: bilingualSchema.optional(),
          luckyNumber: z.string().max(20).optional(),
          luckyColour: bilingualSchema.optional(),
          status: z.enum(['DRAFT', 'PUBLISHED']).optional(),
          changeReason: z.string().max(300).default('Admin editorial update'),
        }),
        req.body
      );

      const updated = await db.withTransaction(async (tx) => {
        const curRes = await tx.query<Record<string, unknown>>(
          `SELECT * FROM horoscope_entries WHERE id = $1 FOR UPDATE`,
          [id]
        );
        const cur = curRes.rows[0];
        if (!cur) throw new AppError(404, 'PREDICTION_NOT_FOUND', 'Rasi prediction not found');

        const nextVersion = Number(cur.content_version ?? 1) + 1;
        const nextCareer = body.career ?? (cur.career as Record<string, string>);
        const nextBusiness = body.business ?? (cur.business as Record<string, string>);
        const nextWorkBusiness =
          body.career || body.business
            ? { ta: `${nextCareer.ta} ${nextBusiness.ta}`.trim(), en: `${nextCareer.en} ${nextBusiness.en}`.trim() }
            : (cur.work_business as Record<string, string>);
        const nextStatus = body.status ?? String(cur.status);

        const up = await tx.query<Record<string, unknown>>(
          `UPDATE horoscope_entries
           SET one_line_summary = $2::jsonb,
               general = $3::jsonb,
               career = $4::jsonb,
               business = $5::jsonb,
               work_business = $6::jsonb,
               finance = $7::jsonb,
               family = $8::jsonb,
               marriage = $9::jsonb,
               relationships = $10::jsonb,
               education = $11::jsonb,
               health = $12::jsonb,
               travel = $13::jsonb,
               remedy = $14::jsonb,
               lucky_number = $15,
               lucky_colour = $16::jsonb,
               status = $17,
               published_at = CASE WHEN $17 = 'PUBLISHED' THEN COALESCE(published_at, NOW()) ELSE published_at END,
               generation_source = 'MANUAL_ADMIN',
               is_manual_override = TRUE,
               content_version = $18,
               updated_by_staff_id = $19
           WHERE id = $1
           RETURNING *`,
          [
            id,
            JSON.stringify(body.oneLineSummary ?? cur.one_line_summary),
            JSON.stringify(body.general ?? cur.general),
            JSON.stringify(nextCareer),
            JSON.stringify(nextBusiness),
            JSON.stringify(nextWorkBusiness),
            JSON.stringify(body.finance ?? cur.finance),
            JSON.stringify(body.family ?? cur.family),
            JSON.stringify(body.marriage ?? cur.marriage),
            JSON.stringify(body.relationships ?? cur.relationships),
            JSON.stringify(body.education ?? cur.education),
            JSON.stringify(body.health ?? cur.health),
            JSON.stringify(body.travel ?? cur.travel),
            JSON.stringify(body.remedy ?? cur.remedy),
            body.luckyNumber ?? String(cur.lucky_number),
            JSON.stringify(body.luckyColour ?? cur.lucky_colour),
            nextStatus,
            nextVersion,
            req.staffAuth!.staffId,
          ]
        );

        const saved = up.rows[0];
        await tx.query(
          `INSERT INTO prediction_revision_history
             (entity_type, entity_id, content_version, status, generation_source,
              is_manual_override, rules_version, calculation_snapshot_id,
              payload_snapshot, edited_by_staff_id, change_reason)
           VALUES ('RASI', $1, $2, $3, 'MANUAL_ADMIN', TRUE, $4, $5, $6::jsonb, $7, $8)`,
          [
            id,
            nextVersion,
            nextStatus,
            String(saved.rules_version),
            saved.calculation_snapshot_id ?? null,
            JSON.stringify(buildRasiRevisionPayload(saved)),
            req.staffAuth!.staffId,
            body.changeReason,
          ]
        );
        await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(tx, req.staffAuth!, 'horoscope', 'MANUAL_OVERRIDE_RASI', `Edited Rasi prediction ${id} -> v${nextVersion}`);
        return saved;
      });

      return ok(updated);
    }
  );

  // Manual Admin Override Edit for a Nakshatra Prediction
  app.put(
    '/api/v1/admin/predictions/nakshatra/:id',
    { preHandler: guards.requireStaffPermission('horoscope', 'edit') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      const body = parseOrThrow(
        z.object({
          summary: bilingualSchema.optional(),
          career: bilingualSchema.optional(),
          business: bilingualSchema.optional(),
          finance: bilingualSchema.optional(),
          family: bilingualSchema.optional(),
          marriage: bilingualSchema.optional(),
          relationships: bilingualSchema.optional(),
          education: bilingualSchema.optional(),
          health: bilingualSchema.optional(),
          travel: bilingualSchema.optional(),
          remedy: bilingualSchema.optional(),
          luckyNumber: z.string().max(20).optional(),
          luckyColour: bilingualSchema.optional(),
          status: z.enum(['DRAFT', 'PUBLISHED']).optional(),
          changeReason: z.string().max(300).default('Admin editorial update'),
        }),
        req.body
      );

      const updated = await db.withTransaction(async (tx) => {
        const curRes = await tx.query<Record<string, unknown>>(
          `SELECT * FROM nakshatra_palan_entries WHERE id = $1 FOR UPDATE`,
          [id]
        );
        const cur = curRes.rows[0];
        if (!cur) throw new AppError(404, 'PREDICTION_NOT_FOUND', 'Nakshatra prediction not found');

        const nextVersion = Number(cur.content_version ?? 1) + 1;
        const nextStatus = body.status ?? String(cur.status);

        const up = await tx.query<Record<string, unknown>>(
          `UPDATE nakshatra_palan_entries
           SET summary = $2::jsonb,
               career = $3::jsonb,
               business = $4::jsonb,
               finance = $5::jsonb,
               family = $6::jsonb,
               marriage = $7::jsonb,
               relationships = $8::jsonb,
               education = $9::jsonb,
               health = $10::jsonb,
               travel = $11::jsonb,
               remedy = $12::jsonb,
               lucky_number = $13,
               lucky_colour = $14::jsonb,
               status = $15,
               published_at = CASE WHEN $15 = 'PUBLISHED' THEN COALESCE(published_at, NOW()) ELSE published_at END,
               generation_source = 'MANUAL_ADMIN',
               is_manual_override = TRUE,
               content_version = $16,
               updated_by_staff_id = $17
           WHERE id = $1
           RETURNING *`,
          [
            id,
            JSON.stringify(body.summary ?? cur.summary),
            JSON.stringify(body.career ?? cur.career),
            JSON.stringify(body.business ?? cur.business),
            JSON.stringify(body.finance ?? cur.finance),
            JSON.stringify(body.family ?? cur.family),
            JSON.stringify(body.marriage ?? cur.marriage),
            JSON.stringify(body.relationships ?? cur.relationships),
            JSON.stringify(body.education ?? cur.education),
            JSON.stringify(body.health ?? cur.health),
            JSON.stringify(body.travel ?? cur.travel),
            JSON.stringify(body.remedy ?? cur.remedy),
            body.luckyNumber ?? String(cur.lucky_number ?? ''),
            JSON.stringify(body.luckyColour ?? cur.lucky_colour),
            nextStatus,
            nextVersion,
            req.staffAuth!.staffId,
          ]
        );

        const saved = up.rows[0];
        await tx.query(
          `INSERT INTO prediction_revision_history
             (entity_type, entity_id, content_version, status, generation_source,
              is_manual_override, rules_version, calculation_snapshot_id,
              payload_snapshot, edited_by_staff_id, change_reason)
           VALUES ('NAKSHATRA', $1, $2, $3, 'MANUAL_ADMIN', TRUE, $4, $5, $6::jsonb, $7, $8)`,
          [
            id,
            nextVersion,
            nextStatus,
            String(saved.rules_version),
            saved.calculation_snapshot_id ?? null,
            JSON.stringify(buildNakshatraRevisionPayload(saved)),
            req.staffAuth!.staffId,
            body.changeReason,
          ]
        );
        await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(tx, req.staffAuth!, 'horoscope', 'MANUAL_OVERRIDE_NAKSHATRA', `Edited Nakshatra prediction ${id} -> v${nextVersion}`);
        return saved;
      });

      return ok(updated);
    }
  );

  // Approve & Publish OR Unpublish any Rasi / Nakshatra Prediction
  app.post(
    '/api/v1/admin/predictions/:entityType/:id/:action',
    { preHandler: guards.requireStaffPermission('horoscope', 'publish') },
    async (req) => {
      const { entityType, id, action } = parseOrThrow(
        z.object({
          entityType: z.enum(['rasi', 'nakshatra']),
          id: z.string().uuid(),
          action: z.enum(['publish', 'unpublish']),
        }),
        req.params
      );

      const tableName = entityType === 'rasi' ? 'horoscope_entries' : 'nakshatra_palan_entries';
      const nextStatus = action === 'publish' ? 'PUBLISHED' : 'DRAFT';

      const updated = await db.withTransaction(async (tx) => {
        const res = await tx.query<Record<string, unknown>>(
          `UPDATE ${tableName}
           SET status = $2,
               published_at = CASE WHEN $2 = 'PUBLISHED' THEN NOW() ELSE published_at END,
               updated_by_staff_id = $3
           WHERE id = $1
           RETURNING *`,
          [id, nextStatus, req.staffAuth!.staffId]
        );
        if (!res.rows[0]) throw new AppError(404, 'PREDICTION_NOT_FOUND', `${entityType} prediction not found`);
        await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(tx, req.staffAuth!, 'horoscope', `${action.toUpperCase()}_${entityType.toUpperCase()}`, `${entityType} ${id} -> ${nextStatus}`);
        return res.rows[0];
      });

      return ok(updated);
    }
  );

  // List Revision History for a Rasi or Nakshatra Prediction
  app.get(
    '/api/v1/admin/predictions/:entityType/:id/revisions',
    { preHandler: guards.requireStaffPermission('horoscope', 'view') },
    async (req) => {
      const { entityType, id } = parseOrThrow(
        z.object({
          entityType: z.enum(['rasi', 'nakshatra']),
          id: z.string().uuid(),
        }),
        req.params
      );
      const res = await db.query(
        `SELECT * FROM prediction_revision_history
         WHERE entity_type = $1 AND entity_id = $2
         ORDER BY content_version DESC`,
        [entityType.toUpperCase(), id]
      );
      return ok(res.rows);
    }
  );

  // Restore / Rollback a Prediction to any Prior Revision Version
  app.post(
    '/api/v1/admin/predictions/:entityType/:id/rollback',
    { preHandler: guards.requireStaffPermission('horoscope', 'edit') },
    async (req) => {
      const { entityType, id } = parseOrThrow(
        z.object({
          entityType: z.enum(['rasi', 'nakshatra']),
          id: z.string().uuid(),
        }),
        req.params
      );
      const body = parseOrThrow(
        z.object({
          targetVersion: z.coerce.number().int().min(1),
          reason: z.string().max(300).default('Admin rollback to previous version'),
        }),
        req.body
      );

      const restored = await db.withTransaction(async (tx) => {
        const revRes = await tx.query<{
          payload_snapshot: Record<string, unknown>;
          rules_version: string;
          generation_source: string;
          is_manual_override: boolean;
          calculation_snapshot_id: string | null;
        }>(
          `SELECT payload_snapshot, rules_version, generation_source, is_manual_override, calculation_snapshot_id
           FROM prediction_revision_history
           WHERE entity_type = $1 AND entity_id = $2 AND content_version = $3`,
          [entityType.toUpperCase(), id, body.targetVersion]
        );
        const rev = revRes.rows[0];
        if (!rev) {
          throw new AppError(404, 'REVISION_NOT_FOUND', `Version ${body.targetVersion} not found for ${entityType} ${id}`);
        }
        const snap = rev.payload_snapshot;

        if (entityType === 'rasi') {
          const cur = await tx.query<{ content_version: number }>(`SELECT content_version FROM horoscope_entries WHERE id = $1 FOR UPDATE`, [id]);
          if (!cur.rows[0]) throw new AppError(404, 'PREDICTION_NOT_FOUND', 'Rasi prediction not found');
          const nextVersion = cur.rows[0].content_version + 1;

          const up = await tx.query<Record<string, unknown>>(
            `UPDATE horoscope_entries
             SET period_label = $2::jsonb, one_line_summary = $3::jsonb, general = $4::jsonb,
                 career = $5::jsonb, business = $6::jsonb, work_business = $7::jsonb,
                 finance = $8::jsonb, family = $9::jsonb, marriage = $10::jsonb,
                 relationships = $11::jsonb, education = $12::jsonb, health = $13::jsonb, travel = $14::jsonb,
                 favorable_factors = $15::jsonb, attention_points = $16::jsonb,
                 favorable_days_or_periods = $17::jsonb, attention_days_or_periods = $18::jsonb,
                 important_dates = $19::jsonb, major_transits = $20::jsonb, yearly_phases = $21::jsonb,
                 lucky_number = $22, lucky_colour = $23::jsonb, lucky_rule_attribution = $24::jsonb,
                 remedy = $25::jsonb, disclaimer = $26::jsonb, structured_factors = $27::jsonb,
                 rules_version = $28, generation_source = $29, is_manual_override = $30,
                 content_version = $31, updated_by_staff_id = $32
             WHERE id = $1
             RETURNING *`,
            [
              id,
              JSON.stringify(snap.period_label ?? {}), JSON.stringify(snap.one_line_summary ?? {}), JSON.stringify(snap.general ?? {}),
              JSON.stringify(snap.career ?? {}), JSON.stringify(snap.business ?? {}), JSON.stringify(snap.work_business ?? {}),
              JSON.stringify(snap.finance ?? {}), JSON.stringify(snap.family ?? {}), JSON.stringify(snap.marriage ?? {}),
              JSON.stringify(snap.relationships ?? {}), JSON.stringify(snap.education ?? {}), JSON.stringify(snap.health ?? {}), JSON.stringify(snap.travel ?? {}),
              JSON.stringify(snap.favorable_factors ?? []), JSON.stringify(snap.attention_points ?? []),
              JSON.stringify(snap.favorable_days_or_periods ?? []), JSON.stringify(snap.attention_days_or_periods ?? []),
              JSON.stringify(snap.important_dates ?? []), JSON.stringify(snap.major_transits ?? []), JSON.stringify(snap.yearly_phases ?? []),
              String(snap.lucky_number ?? ''), JSON.stringify(snap.lucky_colour ?? {}), JSON.stringify(snap.lucky_rule_attribution ?? {}),
              JSON.stringify(snap.remedy ?? {}), JSON.stringify(snap.disclaimer ?? {}), JSON.stringify(snap.structured_factors ?? {}),
              rev.rules_version, rev.generation_source, rev.is_manual_override,
              nextVersion, req.staffAuth!.staffId,
            ]
          );
          const saved = up.rows[0];
          await tx.query(
            `INSERT INTO prediction_revision_history
               (entity_type, entity_id, content_version, status, generation_source, is_manual_override,
                rules_version, calculation_snapshot_id, payload_snapshot, edited_by_staff_id, change_reason)
             VALUES ('RASI', $1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10)`,
            [
              id, nextVersion, String(saved.status), rev.generation_source, rev.is_manual_override,
              rev.rules_version, rev.calculation_snapshot_id, JSON.stringify(buildRasiRevisionPayload(saved)),
              req.staffAuth!.staffId, `Rollback to v${body.targetVersion}: ${body.reason}`,
            ]
          );
          await bumpContentVersion(tx, req.staffAuth!.staffId);
          await writeAdminAuditLog(tx, req.staffAuth!, 'horoscope', 'ROLLBACK_RASI', `Rolled back Rasi ${id} to v${body.targetVersion} (now v${nextVersion})`);
          return saved;
        } else {
          const cur = await tx.query<{ content_version: number }>(`SELECT content_version FROM nakshatra_palan_entries WHERE id = $1 FOR UPDATE`, [id]);
          if (!cur.rows[0]) throw new AppError(404, 'PREDICTION_NOT_FOUND', 'Nakshatra prediction not found');
          const nextVersion = cur.rows[0].content_version + 1;

          const up = await tx.query<Record<string, unknown>>(
            `UPDATE nakshatra_palan_entries
             SET period_label = $2::jsonb, summary = $3::jsonb, career = $4::jsonb,
                 business = $5::jsonb, finance = $6::jsonb, family = $7::jsonb, marriage = $8::jsonb,
                 relationships = $9::jsonb, education = $10::jsonb, health = $11::jsonb, travel = $12::jsonb,
                 favorable_factors = $13::jsonb, attention_points = $14::jsonb,
                 favorable_days_or_periods = $15::jsonb, attention_days_or_periods = $16::jsonb,
                 lucky_number = $17, lucky_colour = $18::jsonb, lucky_rule_attribution = $19::jsonb,
                 birth_vs_transit = $20::jsonb, remedy = $21::jsonb, disclaimer = $22::jsonb,
                 structured_factors = $23::jsonb,
                 rules_version = $24, generation_source = $25, is_manual_override = $26,
                 content_version = $27, updated_by_staff_id = $28
             WHERE id = $1
             RETURNING *`,
            [
              id,
              JSON.stringify(snap.period_label ?? {}), JSON.stringify(snap.summary ?? {}), JSON.stringify(snap.career ?? {}),
              JSON.stringify(snap.business ?? {}), JSON.stringify(snap.finance ?? {}), JSON.stringify(snap.family ?? {}), JSON.stringify(snap.marriage ?? {}),
              JSON.stringify(snap.relationships ?? {}), JSON.stringify(snap.education ?? {}), JSON.stringify(snap.health ?? {}), JSON.stringify(snap.travel ?? {}),
              JSON.stringify(snap.favorable_factors ?? []), JSON.stringify(snap.attention_points ?? []),
              JSON.stringify(snap.favorable_days_or_periods ?? []), JSON.stringify(snap.attention_days_or_periods ?? []),
              String(snap.lucky_number ?? ''), JSON.stringify(snap.lucky_colour ?? {}), JSON.stringify(snap.lucky_rule_attribution ?? {}),
              JSON.stringify(snap.birth_vs_transit ?? {}), JSON.stringify(snap.remedy ?? {}), JSON.stringify(snap.disclaimer ?? {}),
              JSON.stringify(snap.structured_factors ?? {}),
              rev.rules_version, rev.generation_source, rev.is_manual_override,
              nextVersion, req.staffAuth!.staffId,
            ]
          );
          const saved = up.rows[0];
          await tx.query(
            `INSERT INTO prediction_revision_history
               (entity_type, entity_id, content_version, status, generation_source, is_manual_override,
                rules_version, calculation_snapshot_id, payload_snapshot, edited_by_staff_id, change_reason)
             VALUES ('NAKSHATRA', $1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10)`,
            [
              id, nextVersion, String(saved.status), rev.generation_source, rev.is_manual_override,
              rev.rules_version, rev.calculation_snapshot_id, JSON.stringify(buildNakshatraRevisionPayload(saved)),
              req.staffAuth!.staffId, `Rollback to v${body.targetVersion}: ${body.reason}`,
            ]
          );
          await bumpContentVersion(tx, req.staffAuth!.staffId);
          await writeAdminAuditLog(tx, req.staffAuth!, 'horoscope', 'ROLLBACK_NAKSHATRA', `Rolled back Nakshatra ${id} to v${body.targetVersion} (now v${nextVersion})`);
          return saved;
        }
      });

      return ok(restored);
    }
  );

  // Admin-Triggered Automated Generation / Regeneration (Preserves manual overrides by default!)
  app.post(
    '/api/v1/admin/predictions/generate',
    { preHandler: guards.requireStaffPermission('horoscope', 'edit') },
    async (req) => {
      if (!engine) throw new AppError(503, 'ASTROLOGY_ENGINE_UNAVAILABLE', 'Internal engine client not configured.');
      const body = parseOrThrow(
        z.object({
          period: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
          targetDate: isoDateSchema.optional(),
          year: z.coerce.number().int().min(2020).max(2149).optional(),
          month: z.coerce.number().int().min(1).max(12).optional(),
          calendarSystem: z.enum(['ENGLISH', 'TAMIL']).default('ENGLISH'),
          ayanamsaType: z.enum(['LAHIRI_CHITRAPAKSHA', 'TRUE_CHITRA', 'KP', 'RAMAN']).default('LAHIRI_CHITRAPAKSHA'),
          autoPublish: z.boolean().default(true),
          forceOverwriteManual: z.boolean().default(false),
        }),
        req.body
      );

      const result = await runPredictionGenerationJob(db, engine, {
        ...body,
        triggerSource: 'ADMIN_MANUAL',
        triggeredByStaffId: req.staffAuth!.staffId,
      });
      await writeAdminAuditLog(
        db,
        req.staffAuth!,
        'horoscope',
        'GENERATE_PREDICTIONS',
        `Generated ${body.period} (${result.periodKey}/${result.calendarSystem}): ${result.rasiGeneratedCount} Rasis, ${result.nakshatraGeneratedCount} Nakshatras (skipped overrides: ${result.itemsSkippedOverride})`
      );
      return ok(result);
    }
  );

  // Generation Job History & Failed Job Retry
  app.get(
    '/api/v1/admin/predictions/jobs',
    { preHandler: guards.requireStaffPermission('horoscope', 'view') },
    async (req) => {
      const q = parseOrThrow(
        z.object({
          status: z.enum(['QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'PARTIAL']).optional(),
          period: z.enum(['daily', 'weekly', 'monthly', 'yearly']).optional(),
          limit: z.coerce.number().int().min(1).max(200).default(50),
        }),
        req.query
      );
      const params: unknown[] = [];
      const conds: string[] = ['TRUE'];
      if (q.status) { params.push(q.status); conds.push(`status = $${params.length}`); }
      if (q.period) { params.push(q.period); conds.push(`period = $${params.length}`); }
      params.push(q.limit);
      const res = await db.query(
        `SELECT * FROM prediction_generation_jobs WHERE ${conds.join(' AND ')} ORDER BY created_at DESC LIMIT $${params.length}`,
        params
      );
      return ok(res.rows);
    }
  );

  app.post(
    '/api/v1/admin/predictions/jobs/:jobId/retry',
    { preHandler: guards.requireStaffPermission('horoscope', 'edit') },
    async (req) => {
      if (!engine) throw new AppError(503, 'ASTROLOGY_ENGINE_UNAVAILABLE', 'Internal engine client not configured.');
      const { jobId } = parseOrThrow(z.object({ jobId: z.string().uuid() }), req.params);
      const result = await retryPredictionGenerationJob(db, engine, jobId, req.staffAuth!.staffId);
      await writeAdminAuditLog(db, req.staffAuth!, 'horoscope', 'RETRY_PREDICTION_JOB', `Retried prediction job ${jobId} -> ${result.status}`);
      return ok(result);
    }
  );

  // Planetary Calculation Snapshots & Documented Rules Registry
  app.get(
    '/api/v1/admin/predictions/snapshots',
    { preHandler: guards.requireStaffPermission('horoscope', 'view') },
    async (req) => {
      const q = parseOrThrow(
        z.object({
          period: z.enum(['daily', 'weekly', 'monthly', 'yearly']).optional(),
          limit: z.coerce.number().int().min(1).max(100).default(30),
        }),
        req.query
      );
      const params: unknown[] = [];
      const conds: string[] = ['TRUE'];
      if (q.period) { params.push(q.period); conds.push(`period = $${params.length}`); }
      params.push(q.limit);
      const res = await db.query(
        `SELECT * FROM planetary_calculation_snapshots WHERE ${conds.join(' AND ')} ORDER BY created_at DESC LIMIT $${params.length}`,
        params
      );
      return ok(res.rows);
    }
  );

  app.get(
    '/api/v1/admin/predictions/rules',
    { preHandler: guards.requireStaffPermission('horoscope', 'view') },
    async () => {
      const res = await db.query(`SELECT * FROM astrology_rules_versions ORDER BY created_at DESC`);
      return ok(res.rows);
    }
  );
}
