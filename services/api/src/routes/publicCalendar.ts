import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DatabaseClient } from '../db/pool.js';
import type { AstrologyEngineClient } from '../services/astrologyEngine.js';
import { AppError, isoDateSchema, ok, parseOrThrow, todayIstDate } from '../utils/http.js';
import { resolveBackendLocation } from '../utils/indiaLocations.js';

// In-memory LRU caches for live coordinate-based DE440s calculations
const livePanchangamCache = new Map<string, Record<string, unknown>>();
const liveCalendarMonthCache = new Map<string, Record<string, unknown>[]>();
const liveGocharaCache = new Map<string, Record<string, unknown>[]>();

function cacheSet<T>(cache: Map<string, T>, key: string, val: T, maxSize: number) {
  if (cache.size >= maxSize) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(key, val);
}

async function getRollingCalendarConfig(db: DatabaseClient): Promise<{
  rollingWindowYears: number;
  allowLifetimeOnDemandCalendar: boolean;
}> {
  try {
    const res = await db.query<{
      rolling_window_years?: number;
      allow_lifetime_on_demand_calendar?: boolean;
    }>(
      `SELECT rolling_window_years, allow_lifetime_on_demand_calendar FROM system_settings WHERE id = 1`
    );
    const row = res.rows[0];
    return {
      rollingWindowYears: Number(row?.rolling_window_years ?? 10),
      allowLifetimeOnDemandCalendar: row?.allow_lifetime_on_demand_calendar ?? true,
    };
  } catch {
    return { rollingWindowYears: 10, allowLifetimeOnDemandCalendar: true };
  }
}

/** Converts live DE440s Panchangam output into a canonical calendar_days row for on-demand lifetime dates */
function enginePanchangamToCalendarDay(raw: Record<string, unknown>): Record<string, unknown> {
  const dateStr = String(raw.dateIst ?? '').slice(0, 10);
  const [y, m, d] = dateStr.split('-').map(Number);
  const ts = (raw.tamilSolar ?? {}) as Record<string, unknown>;
  const flags = (raw.specialFlags ?? {}) as Record<string, unknown>;
  return {
    date_ist: dateStr,
    calendar_year: y,
    month_num: m,
    day_num: d,
    tamil_date: Number(ts.tamilDay ?? 1),
    tamil_month: ts.tamilMonth ?? { ta: '', en: '' },
    tamil_year: ts.tamilYear ?? { ta: '', en: '' },
    weekday: raw.weekday ?? { ta: '', en: '' },
    paksha: raw.paksha ?? { ta: '', en: '' },
    tithi: raw.tithi ?? { ta: '', en: '' },
    nakshatra: raw.nakshatra ?? { ta: '', en: '' },
    yoga: raw.yoga ?? { ta: '', en: '' },
    karana: raw.karana ?? { ta: '', en: '' },
    is_amavasai: Boolean(flags.isAmavasai),
    is_pournami: Boolean(flags.isPournami),
    is_ekadashi: Boolean(flags.isEkadashi),
    is_pradosham: Boolean(flags.isPradosham),
    is_sashti: Boolean(flags.isSashti),
    is_muhurtham: false,
    is_karinaal: false,
    festivals: [],
    vrathams: [],
    holidays: [],
    special_note: null,
    source_type: 'LIVE_ENGINE_ON_DEMAND',
  };
}

/** Normalizes v1.2.0 Astrology Engine Panchangam output into the canonical snake_case API contract */
function enginePanchangamToApiRow(raw: Record<string, unknown>, locationId: string): Record<string, unknown> {
  const tamilSolar = (raw.tamilSolar ?? {}) as Record<string, unknown>;
  return {
    date_ist: raw.dateIst,
    location_id: locationId,
    tamil_date_label: tamilSolar.tamilDateLabel,
    tamil_year: tamilSolar.tamilYear,
    weekday: raw.weekday,
    tithi: raw.tithi,
    tithi_code: raw.tithiCode,
    tithi_end_ist: raw.tithiEndIst,
    next_tithi: raw.nextTithi,
    next_tithi_code: raw.nextTithiCode,
    nakshatra: raw.nakshatra,
    nakshatra_code: raw.nakshatraCode,
    nakshatra_end_ist: raw.nakshatraEndIst,
    next_nakshatra: raw.nextNakshatra,
    next_nakshatra_code: raw.nextNakshatraCode,
    yoga: raw.yoga,
    yoga_code: raw.yogaCode,
    yoga_end_ist: raw.yogaEndIst,
    next_yoga: raw.nextYoga,
    next_yoga_code: raw.nextYogaCode,
    karana: raw.karana,
    karana_code: raw.karanaCode,
    karana_end_ist: raw.karanaEndIst,
    next_karana: raw.nextKarana,
    next_karana_code: raw.nextKaranaCode,
    second_karana_end_ist: raw.secondKaranaEndIst ?? null,
    third_karana: raw.thirdKarana ?? null,
    third_karana_code: raw.thirdKaranaCode ?? null,
    paksha: raw.paksha,
    sun_rasi: raw.sunRasi,
    sun_rasi_code: raw.sunRasiCode,
    moon_rasi: raw.moonRasi,
    moon_rasi_code: raw.moonRasiCode,
    sunrise: raw.sunrise,
    sunset: raw.sunset,
    moonrise: raw.moonrise,
    moonset: raw.moonset,
    rahu_kalam: raw.rahuKalam,
    yamagandam: raw.yamagandam,
    yamagandam_night: raw.yamagandamNight,
    kuligai: raw.kuligai,
    nalla_neram_morning: raw.nallaNeramMorning,
    nalla_neram_evening: raw.nallaNeramEvening,
    gowri_nalla_neram_morning: raw.gowriNallaNeramMorning,
    gowri_nalla_neram_evening: raw.gowriNallaNeramEvening,
    abhijit_muhurtham: raw.abhijitMuhurtham,
    durmuhurtham: raw.durmuhurtham,
    amirtha_kalam: raw.amirthaKalam,
    amirtha_kalam_start_ist: raw.amirthaKalamStartIst,
    amirtha_kalam_end_ist: raw.amirthaKalamEndIst,
    amritadi_yoga: raw.amritadiYoga,
    next_amritadi_yoga: raw.nextAmritadiYoga ?? null,
    nethiram: raw.nethiram ?? null,
    next_nethiram: raw.nextNethiram ?? null,
    jeevan: raw.jeevan ?? null,
    next_jeevan: raw.nextJeevan ?? null,
    soolam: raw.soolam,
    parigaram: raw.parigaram,
    nokku_naal: raw.nokkuNaal,
    ayanam: raw.ayanam,
    rithu: raw.rithu,
    paruvam: raw.paruvam,
    chandrashtamam: raw.chandrashtamam,
    engine_version: raw.engineVersion,
    calculation_method: raw.calculationMethod ?? 'Vakya',
    ayanamsa: raw.ayanamsaType ?? 'LAHIRI_CHITRAPAKSHA',
    ayanamsa_deg: raw.ayanamsaDeg,
    timezone: raw.timezone ?? 'Asia/Kolkata',
    elevation_m: raw.elevationM ?? 0,
    validation_status: 'PUBLISHED',
  };
}

export function registerPublicCalendarRoutes(
  app: FastifyInstance,
  db: DatabaseClient,
  engine?: AstrologyEngineClient
) {
  // 1. Public Bootstrap (Single lightweight call for Website & Android App startup)
  app.get('/api/v1/public/bootstrap', async () => {
    const [settingsRes, yearsRes, locationsRes, subPlanRes, adsenseRes, admobRes] = await Promise.all([
      db.query(
        `SELECT app_name, default_location_id, timezone, currency, support_email, support_phone,
                maintenance_mode, feature_toggles, ecosystem_shortcuts, content_version, updated_at,
                rolling_window_years, allow_lifetime_on_demand_calendar
         FROM system_settings WHERE id = 1`
      ),
      db.query(
        `SELECT year, status, tamil_year_span, days_count, calculation_completed, validation_completed, engine_version, published_at
         FROM calendar_years
         WHERE status IN ('PUBLISHED', 'ARCHIVED')
         ORDER BY year ASC`
      ),
      db.query(
        `SELECT id, name_ta, name_en, district_ta, district_en, state_ta, state_en,
                latitude, longitude, timezone, sunrise_offset_minutes, is_default
         FROM locations WHERE is_active = TRUE ORDER BY is_default DESC, name_en ASC`
      ),
      db.query(
        `SELECT id, name, price_inr, duration_days, is_active FROM subscription_plans WHERE is_active = TRUE LIMIT 1`
      ),
      db.query(`SELECT is_enabled, publisher_id, auto_ads_enabled, units_json FROM ad_website_adsense_config WHERE id = 1`),
      db.query(`SELECT is_enabled, test_mode, units_json FROM ad_android_admob_config WHERE id = 1`),
    ]);

    const settings = settingsRes.rows[0] ?? null;
    const currentYearIst = Number(todayIstDate().slice(0, 4));
    const windowSize = Number((settings as Record<string, unknown> | null)?.rolling_window_years ?? 10);
    return ok(
      {
        contentVersion: settings ? Number(settings.content_version) : 1,
        updatedAt: settings?.updated_at ?? null,
        settings,
        rollingWindow: {
          currentYear: currentYearIst,
          startYear: currentYearIst,
          endYear: currentYearIst + windowSize - 1,
          nextYearToAdd: currentYearIst + windowSize,
          windowSize,
          allowLifetimeOnDemandCalendar: Boolean(
            (settings as Record<string, unknown> | null)?.allow_lifetime_on_demand_calendar ?? true
          ),
          ephemerisRange: { minYear: 1850, maxYear: 2149 },
        },
        calendarYears: yearsRes.rows,
        locations: locationsRes.rows,
        subscriptionPlan: subPlanRes.rows[0] ?? null,
        ads: {
          adsense: adsenseRes.rows[0] ?? null,
          admob: admobRes.rows[0] ?? null,
        },
      },
      { contentVersion: settings ? Number(settings.content_version) : 1 }
    );
  });

  // 2. Active Locations
  app.get('/api/v1/public/locations', async () => {
    const res = await db.query(
      `SELECT id, name_ta, name_en, district_ta, district_en, state_ta, state_en,
              latitude, longitude, timezone, sunrise_offset_minutes, is_default
       FROM locations WHERE is_active = TRUE ORDER BY is_default DESC, name_en ASC`
    );
    return ok(res.rows);
  });

  // 2b. Public Matrimonial Biodata Template Configuration (Admin-managed design, header, deity, fields & pricing)
  // Exposes strictly public rendering settings — zero admin/staff fields!
  app.get('/api/v1/public/biodata/template', async () => {
    const res = await db.query<{ config_json: Record<string, unknown>; price_inr: number; updated_at: string }>(
      `SELECT config_json, price_inr, updated_at FROM biodata_template_config WHERE id = 1 LIMIT 1`
    );
    const row = res.rows[0];
    return ok({
      priceInr: row ? Number(row.price_inr) : 10,
      configJson: row?.config_json ?? {},
      updatedAt: row?.updated_at ?? null,
    });
  });

  // 3. Canonical Bilingual Masters (Tamil Months, Rasis, Nakshatras, Tithis, Yogas, Karanas)
  app.get('/api/v1/public/masters', async () => {
    const [months, rasis, nakshatras, tithis, yogas, karanas] = await Promise.all([
      db.query('SELECT * FROM tamil_months ORDER BY id ASC'),
      db.query('SELECT * FROM rasi_master ORDER BY code ASC'),
      db.query('SELECT * FROM nakshatra_master ORDER BY code ASC'),
      db.query('SELECT * FROM tithi_master ORDER BY code ASC'),
      db.query('SELECT * FROM yoga_master ORDER BY code ASC'),
      db.query('SELECT * FROM karana_master ORDER BY code ASC'),
    ]);
    return ok({
      tamilMonths: months.rows,
      rasis: rasis.rows,
      nakshatras: nakshatras.rows,
      tithis: tithis.rows,
      yogas: yogas.rows,
      karanas: karanas.rows,
    });
  });

  // 4. Published & Archived Multi-Year Catalog
  app.get('/api/v1/calendar/years', async () => {
    const res = await db.query(
      `SELECT year, status, tamil_year_span, days_count, engine_version, published_at, archived_at
       FROM calendar_years
       WHERE status IN ('PUBLISHED', 'ARCHIVED')
       ORDER BY year ASC`
    );
    return ok(res.rows);
  });

  // 5. Monthly Calendar Grid (Pre-generated Rolling Window from PostgreSQL + Lifetime On-Demand via DE440s)
  app.get('/api/v1/calendar/month', async (req) => {
    const query = parseOrThrow(
      z.object({
        year: z.coerce.number().int().min(1850).max(2149),
        month: z.coerce.number().int().min(1).max(12),
      }),
      req.query
    );

    const yearCheck = await db.query<{ status: string }>(
      `SELECT status FROM calendar_years WHERE year = $1 AND status IN ('PUBLISHED', 'ARCHIVED')`,
      [query.year]
    );
    if (!yearCheck.rows[0]) {
      const rollingCfg = await getRollingCalendarConfig(db);
      if (rollingCfg.allowLifetimeOnDemandCalendar && engine) {
        const cacheKey = `${query.year}-${String(query.month).padStart(2, '0')}`;
        const cachedDays = liveCalendarMonthCache.get(cacheKey);
        if (cachedDays) {
          return ok({
            available: true,
            year: query.year,
            month: query.month,
            yearStatus: 'LIVE_ENGINE_ON_DEMAND',
            sourceType: 'LIVE_ENGINE_ON_DEMAND',
            days: cachedDays,
          });
        }
        try {
          const live = await engine.previewCalendarMonth({
            year: query.year,
            month: query.month,
          });
          const liveDays = Array.isArray(live.days) ? (live.days as Record<string, unknown>[]) : [];
          if (liveDays.length > 0) {
            cacheSet(liveCalendarMonthCache, cacheKey, liveDays, 240);
            return ok({
              available: true,
              year: query.year,
              month: query.month,
              yearStatus: 'LIVE_ENGINE_ON_DEMAND',
              sourceType: 'LIVE_ENGINE_ON_DEMAND',
              days: liveDays,
            });
          }
        } catch (err) {
          req.log.error({ err, year: query.year, month: query.month }, 'On-demand lifetime calendar month calculation failed');
        }
      }

      return ok({
        available: false,
        year: query.year,
        month: query.month,
        days: [],
        unavailableMessage: {
          ta: `${query.year} காலண்டர் தரவுகள் இன்னும் வெளியிடப்படவில்லை`,
          en: `Calendar data for ${query.year} is not published yet.`,
        },
      });
    }

    const daysRes = await db.query(
      `SELECT date_ist, calendar_year, month_num, day_num, tamil_date, tamil_month, tamil_year,
              weekday, paksha, tithi, nakshatra, yoga, karana,
              is_amavasai, is_pournami, is_ekadashi, is_pradosham, is_sashti,
              is_muhurtham, is_karinaal, festivals, vrathams, holidays, special_note
       FROM calendar_days
       WHERE calendar_year = $1 AND month_num = $2
       ORDER BY day_num ASC`,
      [query.year, query.month]
    );

    return ok({
      available: daysRes.rows.length > 0,
      year: query.year,
      month: query.month,
      yearStatus: yearCheck.rows[0].status,
      sourceType: 'POSTGRES_PREGENERATED',
      days: daysRes.rows,
    });
  });

  // 6. Single Day Calendar + Location-Aware Panchangam + Daily Gochara
  // Supports all 11 seeded DB locations AND any All-India city or GPS coordinates via self-owned DE440s engine!
  app.get('/api/v1/calendar/day/:date', async (req) => {
    const { date } = parseOrThrow(z.object({ date: isoDateSchema }), req.params);
    const q = parseOrThrow(
      z.object({
        locationId: z.string().min(2).max(80).default('pollachi'),
        lat: z.coerce.number().min(-90).max(90).optional(),
        lon: z.coerce.number().min(-180).max(180).optional(),
        elevationM: z.coerce.number().min(-500).max(9000).optional(),
        timezone: z.string().min(3).max(60).default('Asia/Kolkata'),
      }),
      req.query
    );

    const [dayRes, dbLocRes, dbPanchangamRes, overrideRes, gocharaRes] = await Promise.all([
      db.query(
        `SELECT cd.*
         FROM calendar_days cd
         JOIN calendar_years cy ON cy.year = cd.calendar_year
         WHERE cd.date_ist = $1 AND cy.status IN ('PUBLISHED', 'ARCHIVED')`,
        [date]
      ),
      db.query<{
        id: string;
        name_ta: string;
        name_en: string;
        district_ta: string;
        district_en: string;
        state_ta: string;
        state_en: string;
        latitude: string;
        longitude: string;
        timezone: string;
      }>(
        `SELECT id, name_ta, name_en, district_ta, district_en, state_ta, state_en, latitude, longitude, timezone
         FROM locations WHERE id = $1 LIMIT 1`,
        [q.locationId]
      ),
      db.query(
        `SELECT * FROM panchangam_daily
         WHERE date_ist = $1 AND location_id = $2 AND validation_status = 'PUBLISHED'`,
        [date, q.locationId]
      ),
      db.query(
        `SELECT override_payload, updated_at FROM panchangam_admin_overrides
         WHERE date_ist = $1 AND location_id = $2 AND published = TRUE`,
        [date, q.locationId]
      ),
      db.query(
        `SELECT g.planet_code, g.rasi_code, r.name_ta AS rasi_ta, r.name_en AS rasi_en,
                g.longitude_deg, g.speed_deg_per_day, g.is_retrograde,
                g.nakshatra_code, g.nakshatra_pada, g.source_type
         FROM daily_gochara_positions g
         JOIN rasi_master r ON r.code = g.rasi_code
         WHERE g.date_ist = $1 AND g.validation_status = 'PUBLISHED'
         ORDER BY g.planet_code ASC`,
        [date]
      ),
    ]);

    let publishedCalendarDay: Record<string, unknown> | null = (dayRes.rows[0] as Record<string, unknown>) ?? null;
    let basePanchangam: Record<string, unknown> | null = (dbPanchangamRes.rows[0] as Record<string, unknown>) ?? null;
    let gocharaPositions: Record<string, unknown>[] = gocharaRes.rows as Record<string, unknown>[];
    let sourceType: 'POSTGRES_PREGENERATED' | 'LIVE_ENGINE_ON_DEMAND' = 'POSTGRES_PREGENERATED';

    // Resolve coordinates canonically: explicit lat/lon -> GPS ID -> PostgreSQL locations -> All-India catalog.
    // STRICT RULE: Never fall back to Pollachi if an unknown/invalid location is requested.
    const resolvedLoc = resolveBackendLocation({
      locationId: q.locationId,
      lat: q.lat,
      lon: q.lon,
      elevationM: q.elevationM,
      timezone: q.timezone,
      dbRow: dbLocRes.rows[0] ?? null,
    });

    if (!resolvedLoc) {
      req.log.warn({ date, locationId: q.locationId, lat: q.lat, lon: q.lon }, 'Location could not be resolved for calendar/day request');
      throw new AppError(
        400,
        'LOCATION_NOT_RESOLVED',
        `Unable to resolve coordinates for location "${q.locationId}". Please select a valid Indian city/town or provide valid GPS coordinates.`
      );
    }

    const reqYear = Number(date.slice(0, 4));
    const rollingCfg = !publishedCalendarDay ? await getRollingCalendarConfig(db) : null;
    const allowOnDemandDay = Boolean(
      !publishedCalendarDay &&
        rollingCfg?.allowLifetimeOnDemandCalendar &&
        engine &&
        reqYear >= 1850 &&
        reqYear <= 2149
    );

    let engineFailureReason: string | null = null;
    if ((publishedCalendarDay || allowOnDemandDay) && engine) {
      const cacheKey = `${date}::${resolvedLoc.latitude.toFixed(4)}::${resolvedLoc.longitude.toFixed(4)}::${Math.round(resolvedLoc.elevationM)}::${resolvedLoc.timezone}`;
      const cached = livePanchangamCache.get(cacheKey);
      if (cached && publishedCalendarDay) {
        basePanchangam = { ...cached, location_id: resolvedLoc.id };
      } else {
        try {
          const computed = await engine.previewPanchangamDay({
            dateIst: date,
            locationId: resolvedLoc.id,
            latitude: resolvedLoc.latitude,
            longitude: resolvedLoc.longitude,
            elevationM: resolvedLoc.elevationM,
            timezone: resolvedLoc.timezone,
            calculationMethod: 'VAKYA',
          });
          const mapped = enginePanchangamToApiRow(computed, resolvedLoc.id);
          cacheSet(livePanchangamCache, cacheKey, mapped, 1500);
          basePanchangam = mapped;
          if (!publishedCalendarDay) {
            publishedCalendarDay = enginePanchangamToCalendarDay(computed);
            sourceType = 'LIVE_ENGINE_ON_DEMAND';
          } else {
            // Keep calendarDay astronomical fields synchronized with live Vakya Panchangam calculation
            const ts = (computed.tamilSolar ?? {}) as Record<string, unknown>;
            const flags = (computed.specialFlags ?? {}) as Record<string, unknown>;
            publishedCalendarDay = {
              ...publishedCalendarDay,
              tamil_date: Number(ts.tamilDay ?? publishedCalendarDay.tamil_date),
              tamil_month: ts.tamilMonth ?? publishedCalendarDay.tamil_month,
              tamil_year: ts.tamilYear ?? publishedCalendarDay.tamil_year,
              paksha: computed.paksha ?? publishedCalendarDay.paksha,
              tithi: computed.tithi ?? publishedCalendarDay.tithi,
              nakshatra: computed.nakshatra ?? publishedCalendarDay.nakshatra,
              yoga: computed.yoga ?? publishedCalendarDay.yoga,
              karana: computed.karana ?? publishedCalendarDay.karana,
              is_amavasai: Boolean(flags.isAmavasai),
              is_pournami: Boolean(flags.isPournami),
              is_ekadashi: Boolean(flags.isEkadashi),
              is_pradosham: Boolean(flags.isPradosham),
              is_sashti: Boolean(flags.isSashti),
            };
          }
        } catch (err) {
          engineFailureReason = err instanceof Error ? err.message : 'Astrology engine calculation failed';
          req.log.error(
            { err, date, locationId: resolvedLoc.id, lat: resolvedLoc.latitude, lon: resolvedLoc.longitude },
            'Live DE440s Panchangam calculation failed; using validated DB row if present'
          );
        }
      }
    }

    // If beyond pre-generated window and Gochara rows aren't in DB, calculate 9-planet Gochara on-demand!
    if (gocharaPositions.length === 0 && allowOnDemandDay && engine && publishedCalendarDay) {
      const cachedG = liveGocharaCache.get(date);
      if (cachedG) {
        gocharaPositions = cachedG;
      } else {
        try {
          const gRes = await engine.calculateDailyGochara({
            dateIst: date,
            latitude: resolvedLoc.latitude,
            longitude: resolvedLoc.longitude,
          });
          const rawPos = Array.isArray(gRes.positions) ? (gRes.positions as Record<string, unknown>[]) : [];
          const mappedG = rawPos.map((p) => {
            const rasiObj = (p.rasi ?? {}) as Record<string, unknown>;
            return {
              date_ist: date,
              planet_code: p.planetCode,
              rasi_code: p.rasiCode,
              rasi_ta: rasiObj.ta ?? '',
              rasi_en: rasiObj.en ?? '',
              longitude_deg: p.siderealLongitude,
              speed_deg_per_day: p.speedDegPerDay,
              is_retrograde: p.isRetrograde,
              nakshatra_code: p.nakshatraCode,
              nakshatra_pada: p.pada,
              source_type: 'LIVE_ENGINE_ON_DEMAND',
            };
          });
          if (mappedG.length > 0) {
            cacheSet(liveGocharaCache, date, mappedG, 1500);
            gocharaPositions = mappedG;
          }
        } catch (err) {
          req.log.error({ err, date }, 'On-demand DE440s Gochara calculation failed');
        }
      }
    }

    const override = overrideRes.rows[0]?.override_payload ?? null;
    const mergedPanchangam = basePanchangam
      ? {
          ...basePanchangam,
          ...(override && typeof override === 'object' ? override : {}),
          hasAdminOverride: Boolean(override),
          source_type: sourceType,
        }
      : null;

    const isAvailable = Boolean(publishedCalendarDay && mergedPanchangam);
    let unavailableMessage: { ta: string; en: string } | undefined;
    let errorCode: string | undefined;
    if (!publishedCalendarDay) {
      errorCode = 'YEAR_NOT_PUBLISHED';
      unavailableMessage = {
        ta: `${date} தேதிக்கான காலண்டர் தரவுகள் இன்னும் வெளியிடப்படவில்லை.`,
        en: `Validated calendar data for ${date} is not published yet.`,
      };
    } else if (!mergedPanchangam) {
      errorCode = 'PANCHANGAM_CALCULATION_FAILED';
      unavailableMessage = {
        ta: `${resolvedLoc.nameTa} இடத்திற்கான பஞ்சாங்க கணக்கீடு தோல்வியடைந்தது. மீண்டும் முயற்சிக்கவும்.`,
        en: `Panchangam calculation failed for ${resolvedLoc.nameEn} (${engineFailureReason ?? 'engine unavailable'}). Please try again.`,
      };
    }

    return ok({
      date,
      locationId: resolvedLoc.id,
      resolvedLocation: resolvedLoc,
      available: isAvailable,
      sourceType,
      errorCode,
      unavailableMessage,
      calendarDay: publishedCalendarDay,
      panchangam: mergedPanchangam,
      gochara: gocharaPositions.length
        ? { available: true, positions: gocharaPositions }
        : {
            available: false,
            positions: [],
            unavailableMessage: {
              ta: 'கோச்சாரத் தகவல்கள் தற்போது கிடைக்கவில்லை',
              en: 'Gochara planetary transit data is currently unavailable for this date.',
            },
          },
    });
  });

  // 7. English -> Tamil Date Conversion (Authoritative DB lookup)
  app.get('/api/v1/calendar/convert/to-tamil', async (req) => {
    const { date } = parseOrThrow(z.object({ date: isoDateSchema }), req.query);
    const res = await db.query(
      `SELECT m.gregorian_date, m.calendar_year, m.tamil_year_index, m.tamil_year_ta, m.tamil_year_en,
              m.tamil_month_id, tm.name_ta AS tamil_month_ta, tm.name_en AS tamil_month_en,
              m.tamil_day, m.sankranti_utc, m.is_month_start, m.engine_version
       FROM english_tamil_date_map m
       JOIN tamil_months tm ON tm.id = m.tamil_month_id
       WHERE m.gregorian_date = $1 AND m.validation_status = 'PUBLISHED'`,
      [date]
    );
    if (!res.rows[0]) {
      const reqYear = Number(date.slice(0, 4));
      const rollingCfg = await getRollingCalendarConfig(db);
      if (rollingCfg.allowLifetimeOnDemandCalendar && engine && reqYear >= 1850 && reqYear <= 2149) {
        try {
          const ts = await engine.computeTamilDate({ dateIst: date });
          const tm = (ts.tamilMonth ?? {}) as Record<string, unknown>;
          const ty = (ts.tamilYear ?? {}) as Record<string, unknown>;
          return ok({
            available: true,
            sourceType: 'LIVE_ENGINE_ON_DEMAND',
            mapping: {
              gregorian_date: date,
              calendar_year: reqYear,
              tamil_year_index: ts.tamilYearIndex,
              tamil_year_ta: ty.ta,
              tamil_year_en: ty.en,
              tamil_month_id: ts.tamilMonthId,
              tamil_month_ta: tm.ta,
              tamil_month_en: tm.en,
              tamil_day: ts.tamilDay,
              sankranti_utc: ts.sankrantiUtc,
              is_month_start: ts.isMonthStart,
              engine_version: 'LIVE_ENGINE_ON_DEMAND',
            },
          });
        } catch (err) {
          req.log.error({ err, date }, 'On-demand Tamil date conversion failed');
        }
      }
      return ok({
        available: false,
        gregorianDate: date,
        unavailableMessage: {
          ta: 'தேர்ந்தெடுத்த தேதிக்கான தமிழ் தேதி தகவல் தற்போது கிடைக்கவில்லை',
          en: 'Validated Tamil date mapping is not yet published for this date.',
        },
      });
    }
    return ok({ available: true, sourceType: 'POSTGRES_PREGENERATED', mapping: res.rows[0] });
  });

  // 8. Tamil -> English Date Conversion
  app.get('/api/v1/calendar/convert/to-english', async (req) => {
    const query = parseOrThrow(
      z.object({
        year: z.coerce.number().int().min(2020).max(2150),
        tamilMonthId: z.coerce.number().int().min(1).max(12),
        tamilDay: z.coerce.number().int().min(1).max(32),
      }),
      req.query
    );

    const res = await db.query(
      `SELECT m.gregorian_date, m.calendar_year, m.tamil_year_ta, m.tamil_year_en,
              m.tamil_month_id, tm.name_ta AS tamil_month_ta, tm.name_en AS tamil_month_en,
              m.tamil_day, m.engine_version
       FROM english_tamil_date_map m
       JOIN tamil_months tm ON tm.id = m.tamil_month_id
       WHERE m.calendar_year = $1
         AND m.tamil_month_id = $2
         AND m.tamil_day = $3
         AND m.validation_status = 'PUBLISHED'
       ORDER BY m.gregorian_date ASC`,
      [query.year, query.tamilMonthId, query.tamilDay]
    );

    return ok({ available: res.rows.length > 0, matches: res.rows });
  });

  // 9. Daily Panchangam (Supports any All-India city or GPS coordinates via DE440s engine + Admin Override)
  app.get('/api/v1/panchangam/daily', async (req) => {
    const query = parseOrThrow(
      z.object({
        date: isoDateSchema,
        locationId: z.string().min(2).max(80).default('pollachi'),
        lat: z.coerce.number().min(-90).max(90).optional(),
        lon: z.coerce.number().min(-180).max(180).optional(),
        elevationM: z.coerce.number().min(-500).max(9000).optional(),
        timezone: z.string().min(3).max(60).default('Asia/Kolkata'),
      }),
      req.query
    );

    const reqYear = Number(query.date.slice(0, 4));
    const [yearCheck, locRes, baseRes, ovRes] = await Promise.all([
      db.query<{ status: string }>(
        `SELECT status FROM calendar_years WHERE year = $1 AND status IN ('PUBLISHED', 'ARCHIVED')`,
        [reqYear]
      ),
      db.query('SELECT id, name_ta, name_en, latitude, longitude, timezone FROM locations WHERE id = $1', [
        query.locationId,
      ]),
      db.query(
        `SELECT * FROM panchangam_daily
         WHERE date_ist = $1 AND location_id = $2 AND validation_status = 'PUBLISHED'`,
        [query.date, query.locationId]
      ),
      db.query(
        `SELECT override_payload, override_reason, updated_at
         FROM panchangam_admin_overrides
         WHERE date_ist = $1 AND location_id = $2 AND published = TRUE`,
        [query.date, query.locationId]
      ),
    ]);

    const resolvedLoc = resolveBackendLocation({
      locationId: query.locationId,
      lat: query.lat,
      lon: query.lon,
      elevationM: query.elevationM,
      timezone: query.timezone,
      dbRow: (locRes.rows[0] as {
        id: string;
        name_ta?: string;
        name_en?: string;
        latitude: string;
        longitude: string;
        timezone?: string;
      } | undefined) ?? null,
    });

    if (!resolvedLoc) {
      throw new AppError(
        404,
        'LOCATION_NOT_FOUND',
        `Unknown locationId (${query.locationId}) and no valid lat/lon coordinates provided.`
      );
    }

    const locationMeta = {
      id: resolvedLoc.id,
      name_ta: resolvedLoc.nameTa,
      name_en: resolvedLoc.nameEn,
      district_ta: resolvedLoc.districtTa,
      district_en: resolvedLoc.districtEn,
      state_ta: resolvedLoc.stateTa,
      state_en: resolvedLoc.stateEn,
      latitude: resolvedLoc.latitude,
      longitude: resolvedLoc.longitude,
      elevation_m: resolvedLoc.elevationM,
      timezone: resolvedLoc.timezone,
      resolution_source: resolvedLoc.resolutionSource,
    };

    const rollingCfg = !yearCheck.rows[0] ? await getRollingCalendarConfig(db) : null;
    const allowOnDemandPanchangam = Boolean(
      !yearCheck.rows[0] &&
        rollingCfg?.allowLifetimeOnDemandCalendar &&
        engine &&
        reqYear >= 1850 &&
        reqYear <= 2149
    );

    if (!yearCheck.rows[0] && !allowOnDemandPanchangam) {
      return ok({
        available: false,
        date: query.date,
        location: locationMeta,
        panchangam: null,
        unavailableMessage: {
          ta: 'இந்த தேதிக்கான பஞ்சாங்கத் தகவல்கள் தற்போது கிடைக்கவில்லை',
          en: 'Validated Panchangam data is not yet published for this date.',
        },
      });
    }

    let panchangamRow: Record<string, unknown> | null = (baseRes.rows[0] as Record<string, unknown>) ?? null;
    if (engine) {
      const cacheKey = `${query.date}::${resolvedLoc.latitude.toFixed(4)}::${resolvedLoc.longitude.toFixed(4)}::${Math.round(resolvedLoc.elevationM)}::${resolvedLoc.timezone}`;
      const cached = livePanchangamCache.get(cacheKey);
      if (cached) {
        panchangamRow = { ...cached, location_id: resolvedLoc.id };
      } else {
        try {
          const computed = await engine.previewPanchangamDay({
            dateIst: query.date,
            locationId: resolvedLoc.id,
            latitude: resolvedLoc.latitude,
            longitude: resolvedLoc.longitude,
            elevationM: resolvedLoc.elevationM,
            timezone: resolvedLoc.timezone,
          });
          const mapped = enginePanchangamToApiRow(computed, resolvedLoc.id);
          cacheSet(livePanchangamCache, cacheKey, mapped, 1500);
          panchangamRow = mapped;
        } catch (err) {
          req.log.error(
            { err, date: query.date, locationId: resolvedLoc.id, lat: resolvedLoc.latitude, lon: resolvedLoc.longitude },
            'Live DE440s Panchangam failed'
          );
        }
      }
    }

    if (!panchangamRow) {
      return ok({
        available: false,
        date: query.date,
        location: locationMeta,
        panchangam: null,
        unavailableMessage: {
          ta: 'இந்த தேதிக்கான பஞ்சாங்கத் தகவல்கள் தற்போது கிடைக்கவில்லை',
          en: 'Validated Panchangam data is not yet published for this date.',
        },
      });
    }

    const override = ovRes.rows[0]?.override_payload ?? null;
    return ok({
      available: true,
      date: query.date,
      location: locationMeta,
      panchangam: {
        ...panchangamRow,
        ...(override && typeof override === 'object' ? override : {}),
        hasAdminOverride: Boolean(override),
      },
    });
  });

  // 10. Daily Chandrashtamam
  app.get('/api/v1/panchangam/chandrashtamam', async (req) => {
    const query = parseOrThrow(
      z.object({
        date: isoDateSchema,
        locationId: z.string().min(2).max(60).default('pollachi'),
      }),
      req.query
    );

    const res = await db.query(
      `SELECT c.date_ist, c.location_id, c.rasi_code, r.name_ta AS rasi_ta, r.name_en AS rasi_en,
              c.nakshatra_codes, c.starts_at_ist, c.ends_at_ist, c.advisory
       FROM chandrashtamam_daily c
       JOIN rasi_master r ON r.code = c.rasi_code
       WHERE c.date_ist = $1 AND c.location_id = $2 AND c.validation_status = 'PUBLISHED'
       ORDER BY c.starts_at_ist ASC NULLS LAST`,
      [query.date, query.locationId]
    );

    return ok({
      available: res.rows.length > 0,
      date: query.date,
      locationId: query.locationId,
      items: res.rows,
    });
  });

  // 11. Monthly Chandrashtamam Schedule for a User's Rasi
  app.get('/api/v1/panchangam/chandrashtamam/monthly', async (req) => {
    const query = parseOrThrow(
      z.object({
        year: z.coerce.number().int().min(2020).max(2150),
        month: z.coerce.number().int().min(1).max(12),
        rasiCode: z.coerce.number().int().min(1).max(12),
        locationId: z.string().min(2).max(60).default('pollachi'),
      }),
      req.query
    );

    const startDate = `${query.year}-${String(query.month).padStart(2, '0')}-01`;
    const res = await db.query(
      `SELECT date_ist, rasi_code, nakshatra_codes, starts_at_ist, ends_at_ist, advisory
       FROM chandrashtamam_daily
       WHERE rasi_code = $1
         AND location_id = $2
         AND date_ist >= $3::date
         AND date_ist < ($3::date + INTERVAL '1 month')
         AND validation_status = 'PUBLISHED'
       ORDER BY date_ist ASC`,
      [query.rasiCode, query.locationId, startDate]
    );

    return ok({
      year: query.year,
      month: query.month,
      rasiCode: query.rasiCode,
      locationId: query.locationId,
      dates: res.rows,
    });
  });
}
