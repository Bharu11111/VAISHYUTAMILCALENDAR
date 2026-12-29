import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DatabaseClient } from '../db/pool.js';
import type { AstrologyEngineClient } from '../services/astrologyEngine.js';
import { computeIsoWeekKey } from '../services/predictionOrchestrator.js';
import { getRollingWindowContext, runDailyCurrentWeekJob } from '../services/rollingScheduler.js';
import { AppError, isoDateSchema, ok, parseOrThrow, todayIstDate } from '../utils/http.js';

const PERIOD_UNAVAILABLE_MESSAGE = {
  ta: 'தற்போதைய காலகட்ட பலன் தயாராகிக் கொண்டிருக்கிறது. சிறிது நேரம் கழித்து மீண்டும் பார்க்கவும்.',
  en: 'Current period prediction is being prepared and will appear shortly once published.',
};

async function resolveAndEnforceCurrentPredictionPeriod(
  db: DatabaseClient,
  period: 'daily' | 'weekly' | 'monthly' | 'yearly',
  calendarSystem: 'ENGLISH' | 'TAMIL',
  requestedKey?: string
): Promise<{
  effectiveKey: string;
  effectiveCalSys: 'ENGLISH' | 'TAMIL';
  currentPeriodWindow: { startDate: string; endDate: string };
}> {
  const ctx = await getRollingWindowContext(db);
  const effectiveCalSys: 'ENGLISH' | 'TAMIL' = period === 'yearly' ? calendarSystem : 'ENGLISH';

  let allowedKey: string;
  let startDate = ctx.referenceDateIst;
  let endDate = ctx.referenceDateIst;

  if (period === 'daily') {
    allowedKey = ctx.referenceDateIst;
  } else if (period === 'weekly') {
    allowedKey = ctx.currentWeekKey;
    startDate = ctx.currentWeekStart;
    endDate = ctx.currentWeekEnd;
  } else if (period === 'monthly') {
    allowedKey = ctx.currentMonthKey;
    const [y, m] = allowedKey.split('-').map(Number);
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    startDate = `${allowedKey}-01`;
    endDate = `${allowedKey}-${String(lastDay).padStart(2, '0')}`;
  } else if (effectiveCalSys === 'TAMIL') {
    allowedKey = ctx.currentTamilYearKey;
    const startYear = Number(allowedKey.replace(/^TAMIL-/, ''));
    startDate = `${startYear}-04-14`;
    endDate = `${startYear + 1}-04-13`;
  } else {
    allowedKey = ctx.currentEnglishYearKey;
    startDate = `${allowedKey}-01-01`;
    endDate = `${allowedKey}-12-31`;
  }

  if (requestedKey) {
    let normalized = requestedKey.trim();
    if (period === 'weekly' && /^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
      normalized = computeIsoWeekKey(normalized);
    } else if (period === 'yearly' && effectiveCalSys === 'TAMIL' && /^\d{4}$/.test(normalized)) {
      normalized = `TAMIL-${normalized}`;
    }

    // Allow users to view full Yearly predictions for current year + next year (e.g. 2026 & 2027, both English & Tamil)
    // and transit-based Monthly predictions across current & upcoming year (e.g. 2026-01..2027-12)
    const curYearNum = Number(ctx.currentEnglishYearKey) || 2026;
    const minYearAllowed = curYearNum;
    const maxYearAllowed = curYearNum + 1;
    let isAllowed = normalized === allowedKey;

    if (!isAllowed && period === 'yearly') {
      if (effectiveCalSys === 'TAMIL') {
        const m = normalized.match(/^TAMIL-(\d{4})$/);
        const yr = m ? Number(m[1]) : 0;
        if (yr >= minYearAllowed && yr <= maxYearAllowed) {
          isAllowed = true;
          allowedKey = normalized;
          startDate = `${yr}-04-14`;
          endDate = `${yr + 1}-04-13`;
        }
      } else {
        const yr = /^\d{4}$/.test(normalized) ? Number(normalized) : 0;
        if (yr >= minYearAllowed && yr <= maxYearAllowed) {
          isAllowed = true;
          allowedKey = normalized;
          startDate = `${yr}-01-01`;
          endDate = `${yr}-12-31`;
        }
      }
    } else if (!isAllowed && period === 'monthly') {
      const m = normalized.match(/^(\d{4})-(\d{2})$/);
      if (m) {
        const yr = Number(m[1]);
        const mo = Number(m[2]);
        if (yr >= minYearAllowed && yr <= maxYearAllowed && mo >= 1 && mo <= 12) {
          isAllowed = true;
          allowedKey = normalized;
          const lastDay = new Date(Date.UTC(yr, mo, 0)).getUTCDate();
          startDate = `${normalized}-01`;
          endDate = `${normalized}-${String(lastDay).padStart(2, '0')}`;
        }
      }
    }

    if (!isAllowed) {
      throw new AppError(
        403,
        'PREDICTION_PERIOD_RESTRICTED',
        'Requested prediction period is outside the available viewing window.',
        {
          ta: 'தேர்ந்தெடுக்கப்பட்ட காலகட்ட பலன்கள் தற்போது திறக்கப்படவில்லை.',
          en: 'The requested prediction period is outside the currently available window.',
          period,
          calendarSystem: effectiveCalSys,
          requestedPeriodKey: normalized,
          allowedPeriodKey: allowedKey,
        }
      );
    }
  }

  return {
    effectiveKey: allowedKey,
    effectiveCalSys,
    currentPeriodWindow: { startDate, endDate },
  };
}

export function registerPublicAstrologyRoutes(
  app: FastifyInstance,
  db: DatabaseClient,
  engine?: AstrologyEngineClient
) {
  // 1. 12 Rasi Palan — Strictly Current IST Period Only (Daily / Current Week Mon-Sun / Current Month / Current Year EN & TA)
  app.get('/api/v1/rasi-palan', async (req) => {
    const query = parseOrThrow(
      z.object({
        period: z.enum(['daily', 'weekly', 'monthly', 'yearly']).default('daily'),
        periodKey: z.string().min(4).max(24).optional(),
        calendarSystem: z.enum(['ENGLISH', 'TAMIL']).default('ENGLISH'),
        rasiCode: z.coerce.number().int().min(1).max(12).optional(),
      }),
      req.query
    );

    const { effectiveKey, effectiveCalSys, currentPeriodWindow } =
      await resolveAndEnforceCurrentPredictionPeriod(
        db,
        query.period,
        query.calendarSystem,
        query.periodKey
      );

    const params: unknown[] = [query.period, effectiveKey, effectiveCalSys];
    let sql = `
      SELECT h.id, h.rasi_code, r.slug, r.name_ta, r.name_en, r.symbol,
             h.period, h.period_key, h.calendar_system, h.period_start_date, h.period_end_date,
             h.period_label, h.scope, h.one_line_summary,
             h.general, h.career, h.business, h.work_business, h.finance, h.family, h.marriage,
             h.relationships, h.education, h.health, h.travel,
             h.favorable_factors, h.attention_points,
             h.favorable_days_or_periods, h.attention_days_or_periods,
             h.important_dates, h.major_transits, h.yearly_phases,
             h.lucky_number, h.lucky_colour, h.lucky_rule_attribution,
             h.remedy, h.disclaimer, h.structured_factors,
             h.calculation_snapshot_id, h.rules_version, h.generation_source,
             h.content_version, h.generated_at, h.published_at, h.updated_at
      FROM horoscope_entries h
      JOIN rasi_master r ON r.code = h.rasi_code
      WHERE h.period = $1 AND h.period_key = $2 AND h.calendar_system = $3 AND h.status = 'PUBLISHED'`;

    if (query.rasiCode) {
      params.push(query.rasiCode);
      sql += ` AND h.rasi_code = $${params.length}`;
    }
    sql += ` ORDER BY h.rasi_code ASC`;

    let res = await db.query(sql, params);
    // Zero-gap IST midnight self-healing: if today's daily predictions are missing (e.g. 12:00:01 AM on new week),
    // run advisory-locked idempotent daily generation once and re-query (never duplicates existing records).
    if (res.rows.length === 0 && query.period === 'daily' && engine) {
      try {
        await runDailyCurrentWeekJob(db, engine, {
          referenceDateIst: effectiveKey,
          triggerSource: 'SCHEDULER',
          autoPublish: true,
        });
        res = await db.query(sql, params);
      } catch (err) {
        req.log.error({ err, effectiveKey }, 'Self-healing daily Rasi Palan generation failed');
      }
    }
    return ok({
      period: query.period,
      periodKey: effectiveKey,
      calendarSystem: effectiveCalSys,
      accessPolicy: 'CURRENT_PERIOD_ONLY',
      currentPeriodWindow,
      available: res.rows.length > 0,
      unavailableMessage: res.rows.length === 0 ? PERIOD_UNAVAILABLE_MESSAGE : undefined,
      items: res.rows,
    });
  });

  // 2. 27 Birth Nakshatra Palan — Strictly Current IST Period Only
  app.get('/api/v1/nakshatra-palan', async (req) => {
    const query = parseOrThrow(
      z.object({
        period: z.enum(['daily', 'weekly', 'monthly', 'yearly']).default('daily'),
        periodKey: z.string().min(4).max(24).optional(),
        calendarSystem: z.enum(['ENGLISH', 'TAMIL']).default('ENGLISH'),
        nakshatraCode: z.coerce.number().int().min(1).max(27).optional(),
      }),
      req.query
    );

    const { effectiveKey, effectiveCalSys, currentPeriodWindow } =
      await resolveAndEnforceCurrentPredictionPeriod(
        db,
        query.period,
        query.calendarSystem,
        query.periodKey
      );

    const params: unknown[] = [query.period, effectiveKey, effectiveCalSys];
    let sql = `
      SELECT n.id, n.nakshatra_code, nm.name_ta, nm.name_en, nm.primary_rasi_code,
             nm.lord_ta, nm.lord_en, nm.deity_ta, nm.deity_en,
             n.period, n.period_key, n.calendar_system, n.period_start_date, n.period_end_date,
             n.period_label, n.summary, n.career, n.business, n.finance, n.family, n.marriage,
             n.relationships, n.education, n.health, n.travel,
             n.favorable_factors, n.attention_points,
             n.favorable_days_or_periods, n.attention_days_or_periods,
             n.lucky_number, n.lucky_colour, n.lucky_rule_attribution, n.birth_vs_transit,
             n.remedy, n.disclaimer, n.structured_factors,
             n.calculation_snapshot_id, n.rules_version, n.generation_source,
             n.content_version, n.generated_at, n.published_at, n.updated_at
      FROM nakshatra_palan_entries n
      JOIN nakshatra_master nm ON nm.code = n.nakshatra_code
      WHERE n.period = $1 AND n.period_key = $2 AND n.calendar_system = $3 AND n.status = 'PUBLISHED'`;

    if (query.nakshatraCode) {
      params.push(query.nakshatraCode);
      sql += ` AND n.nakshatra_code = $${params.length}`;
    }
    sql += ` ORDER BY n.nakshatra_code ASC`;

    let res = await db.query(sql, params);
    if (res.rows.length === 0 && query.period === 'daily' && engine) {
      try {
        await runDailyCurrentWeekJob(db, engine, {
          referenceDateIst: effectiveKey,
          triggerSource: 'SCHEDULER',
          autoPublish: true,
        });
        res = await db.query(sql, params);
      } catch (err) {
        req.log.error({ err, effectiveKey }, 'Self-healing daily Nakshatra Palan generation failed');
      }
    }
    return ok({
      period: query.period,
      periodKey: effectiveKey,
      calendarSystem: effectiveCalSys,
      accessPolicy: 'CURRENT_PERIOD_ONLY',
      currentPeriodWindow,
      available: res.rows.length > 0,
      unavailableMessage: res.rows.length === 0 ? PERIOD_UNAVAILABLE_MESSAGE : undefined,
      items: res.rows,
    });
  });

  // 3. Daily Gochara (9-Planet South Indian Chart — Never Fabricates Unavailable Data)
  app.get('/api/v1/gochara/daily', async (req) => {
    const { date } = parseOrThrow(z.object({ date: isoDateSchema.default(todayIstDate()) }), req.query);
    const res = await db.query(
      `SELECT g.date_ist, g.planet_code, g.rasi_code, r.name_ta AS rasi_ta, r.name_en AS rasi_en,
              g.longitude_deg, g.speed_deg_per_day, g.is_retrograde,
              g.nakshatra_code, g.nakshatra_pada, g.source_type
       FROM daily_gochara_positions g
       JOIN rasi_master r ON r.code = g.rasi_code
       WHERE g.date_ist = $1 AND g.validation_status = 'PUBLISHED'
       ORDER BY g.planet_code ASC`,
      [date]
    );

    if (!res.rows.length) {
      return ok({
        date,
        available: false,
        positions: [],
        unavailableMessage: {
          ta: 'கோச்சாரத் தகவல்கள் தற்போது கிடைக்கவில்லை',
          en: 'Gochara planetary transit data is currently unavailable for this date.',
        },
      });
    }

    return ok({ date, available: true, positions: res.rows });
  });

  // 4. Major Planetary Transits (Guru, Sani, Rahu/Ketu Peyarchi)
  app.get('/api/v1/gochara/transits', async (req) => {
    const query = parseOrThrow(
      z.object({
        year: z.coerce.number().int().min(2020).max(2150).optional(),
        planet: z.enum(['guru', 'sani', 'rahu', 'ketu', 'mars', 'sun', 'mercury', 'venus']).optional(),
      }),
      req.query
    );

    const params: unknown[] = [];
    const conditions: string[] = ['published = TRUE'];
    if (query.year) {
      params.push(`${query.year}-01-01`, `${query.year}-12-31`);
      conditions.push(`end_date_ist >= $${params.length - 1}::date AND start_date_ist <= $${params.length}::date`);
    }
    if (query.planet) {
      params.push(query.planet);
      conditions.push(`planet = $${params.length}`);
    }

    const res = await db.query(
      `SELECT * FROM gochara_transits WHERE ${conditions.join(' AND ')} ORDER BY start_date_ist ASC`,
      params
    );
    return ok(res.rows);
  });

  // 5. Festivals Calendar
  app.get('/api/v1/festivals', async (req) => {
    const query = parseOrThrow(
      z.object({
        year: z.coerce.number().int().min(2020).max(2150).optional(),
        month: z.coerce.number().int().min(1).max(12).optional(),
        category: z.enum(['major', 'temple', 'regional']).optional(),
      }),
      req.query
    );

    const params: unknown[] = [];
    const conditions: string[] = ['published = TRUE'];
    if (query.year) {
      params.push(query.year);
      conditions.push(`EXTRACT(YEAR FROM date_ist) = $${params.length}`);
    }
    if (query.month) {
      params.push(query.month);
      conditions.push(`EXTRACT(MONTH FROM date_ist) = $${params.length}`);
    }
    if (query.category) {
      params.push(query.category);
      conditions.push(`category = $${params.length}`);
    }

    const res = await db.query(
      `SELECT * FROM festivals WHERE ${conditions.join(' AND ')} ORDER BY date_ist ASC`,
      params
    );
    return ok(res.rows);
  });

  // 6. Subha Muhurtham Dates
  app.get('/api/v1/muhurthams', async (req) => {
    const query = parseOrThrow(
      z.object({
        year: z.coerce.number().int().min(2020).max(2150).optional(),
        month: z.coerce.number().int().min(1).max(12).optional(),
        category: z
          .enum([
            'marriage', 'engagement', 'housewarming', 'vehicle_purchase',
            'business_opening', 'ear_piercing', 'naming_ceremony',
            'upanayanam', 'bhoomi_pooja', 'vastu',
          ])
          .optional(),
      }),
      req.query
    );

    const params: unknown[] = [];
    const conditions: string[] = ['published = TRUE'];
    if (query.year) {
      params.push(query.year);
      conditions.push(`EXTRACT(YEAR FROM date_ist) = $${params.length}`);
    }
    if (query.month) {
      params.push(query.month);
      conditions.push(`EXTRACT(MONTH FROM date_ist) = $${params.length}`);
    }
    if (query.category) {
      params.push(query.category);
      conditions.push(`category = $${params.length}`);
    }

    const res = await db.query(
      `SELECT * FROM muhurthams WHERE ${conditions.join(' AND ')} ORDER BY date_ist ASC`,
      params
    );
    return ok(res.rows);
  });

  // 7. Vratham / Fasting Days
  app.get('/api/v1/vrathams', async (req) => {
    const query = parseOrThrow(
      z.object({
        year: z.coerce.number().int().min(2020).max(2150).optional(),
        month: z.coerce.number().int().min(1).max(12).optional(),
        type: z
          .enum([
            'amavasai', 'pournami', 'ekadashi', 'pradosham', 'sashti',
            'sankatahara_chaturthi', 'krittikai', 'shivaratri', 'navaratri',
          ])
          .optional(),
      }),
      req.query
    );

    const params: unknown[] = [];
    const conditions: string[] = ['published = TRUE'];
    if (query.year) {
      params.push(query.year);
      conditions.push(`EXTRACT(YEAR FROM date_ist) = $${params.length}`);
    }
    if (query.month) {
      params.push(query.month);
      conditions.push(`EXTRACT(MONTH FROM date_ist) = $${params.length}`);
    }
    if (query.type) {
      params.push(query.type);
      conditions.push(`vratham_type = $${params.length}`);
    }

    const res = await db.query(
      `SELECT * FROM vrathams WHERE ${conditions.join(' AND ')} ORDER BY date_ist ASC`,
      params
    );
    return ok(res.rows);
  });

  // 8. Public Holidays (Govt / Bank / School)
  app.get('/api/v1/holidays', async (req) => {
    const query = parseOrThrow(
      z.object({
        year: z.coerce.number().int().min(2020).max(2150).optional(),
        type: z.enum(['GOVT', 'BANK', 'SCHOOL']).optional(),
      }),
      req.query
    );

    const params: unknown[] = [];
    const conditions: string[] = ['published = TRUE'];
    if (query.year) {
      params.push(query.year);
      conditions.push(`calendar_year = $${params.length}`);
    }
    if (query.type) {
      params.push(query.type);
      conditions.push(`holiday_type = $${params.length}`);
    }

    const res = await db.query(
      `SELECT * FROM holidays WHERE ${conditions.join(' AND ')} ORDER BY date_ist ASC`,
      params
    );
    return ok(res.rows);
  });

  // 9. Tamil Nadu Temples Directory
  app.get('/api/v1/temples', async (req) => {
    const query = parseOrThrow(
      z.object({
        q: z.string().max(80).optional(),
      }),
      req.query
    );

    const params: unknown[] = [];
    let where = 'published = TRUE';
    if (query.q && query.q.trim()) {
      params.push(`%${query.q.trim()}%`);
      where += ` AND (name::text ILIKE $1 OR district::text ILIKE $1 OR deity::text ILIKE $1)`;
    }

    const res = await db.query(
      `SELECT * FROM temples WHERE ${where} ORDER BY display_order ASC, slug ASC`,
      params
    );
    return ok(res.rows);
  });

  app.get('/api/v1/temples/:slug', async (req) => {
    const { slug } = parseOrThrow(z.object({ slug: z.string().min(2).max(100) }), req.params);
    const res = await db.query(`SELECT * FROM temples WHERE slug = $1 AND published = TRUE LIMIT 1`, [slug]);
    if (!res.rows[0]) throw new AppError(404, 'TEMPLE_NOT_FOUND', 'Temple not found');
    return ok(res.rows[0]);
  });

  // 10. Birth Chart (Jathagam: Tamil Birth Date, Lagna, D1 Rasi, D9 Navamsa, Planetary Table & Vimshottari Dasha/Bhukti)
  // Powered strictly by our self-owned Skyfield + NASA JPL DE440s engine. Never silently defaults coordinates to Pollachi!
  app.post('/api/v1/jathagam/calculate', async (req) => {
    if (!engine) {
      throw new AppError(503, 'ASTROLOGY_ENGINE_UNAVAILABLE', 'Internal astrology engine client is not configured.');
    }
    const body = parseOrThrow(
      z
        .object({
          birthDate: isoDateSchema,
          birthTime: z
            .string()
            .regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Expected HH:MM or HH:MM:SS (24-hour format)')
            .nullable()
            .optional(),
          birthTimeAccuracy: z.enum(['EXACT', 'APPROXIMATE', 'UNKNOWN']).default('EXACT'),
          birthPlaceName: z.string().trim().max(160).nullable().optional(),
          latitude: z.coerce.number().min(-90).max(90),
          longitude: z.coerce.number().min(-180).max(180),
          timezone: z.string().trim().min(3).max(60),
          ayanamsaType: z.enum(['LAHIRI_CHITRAPAKSHA', 'TRUE_CHITRA', 'KP', 'RAMAN']).optional(),
          lunarNodeMode: z.enum(['TRUE_NODE', 'MEAN_NODE']).optional(),
          targetDate: isoDateSchema.optional(),
        })
        .superRefine((val, ctx) => {
          const year = Number(val.birthDate.slice(0, 4));
          if (year < 1850 || year > 2149) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['birthDate'],
              message: 'Birth year must be within supported ephemeris range (1850–2149).',
            });
          }
          if (val.birthTimeAccuracy !== 'UNKNOWN' && !val.birthTime) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['birthTime'],
              message: 'Exact or approximate birth time is required unless birthTimeAccuracy is UNKNOWN.',
            });
          }
          try {
            new Intl.DateTimeFormat('en-US', { timeZone: val.timezone });
          } catch {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['timezone'],
              message: `Invalid IANA timezone: ${val.timezone}`,
            });
          }
        }),
      req.body
    );

    const cfgRes = await db
      .query<{ ayanamsa_type: 'LAHIRI_CHITRAPAKSHA' | 'TRUE_CHITRA' | 'KP' | 'RAMAN'; lunar_node_mode: 'TRUE_NODE' | 'MEAN_NODE' }>(
        `SELECT ayanamsa_type, lunar_node_mode FROM astrology_engine_config WHERE id = 1`
      )
      .catch(() => ({ rows: [] }));

    const result = await engine.calculateJathagam({
      birthDate: body.birthDate,
      birthTime: body.birthTimeAccuracy === 'UNKNOWN' ? null : (body.birthTime ?? null),
      birthTimeAccuracy: body.birthTimeAccuracy,
      birthPlaceName: body.birthPlaceName ?? null,
      latitude: body.latitude,
      longitude: body.longitude,
      timezone: body.timezone,
      ayanamsaType: body.ayanamsaType ?? cfgRes.rows[0]?.ayanamsa_type ?? 'LAHIRI_CHITRAPAKSHA',
      lunarNodeMode: body.lunarNodeMode ?? cfgRes.rows[0]?.lunar_node_mode ?? 'TRUE_NODE',
      targetDate: body.targetDate,
    });
    return ok(result);
  });
}
