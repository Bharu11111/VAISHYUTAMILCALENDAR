/**
 * Vaishyu Tamil Calendar — Verified DE440s Offline Pack Exporter
 *
 * Exports strictly PUBLISHED, validated PostgreSQL DE440s records into compact
 * static JSON files under `apps/user-web/public/offline-pack/` so both the
 * Website (PWA) and Capacitor Android App work 100% offline with zero demo/fake data.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { Client } = require('../services/api/node_modules/pg');

const DATABASE_URL =
  process.env.DATABASE_URL ||
  'postgresql://postgres:vaishyu_local_dev@127.0.0.1:5432/vaishyu_calendar';

const OUT_DIR = path.resolve(process.cwd(), 'apps/user-web/public/offline-pack');
const MEDIA_DIR = path.join(OUT_DIR, 'media');

function isoDate(v) {
  if (!v) return '';
  if (typeof v === 'string') return v.slice(0, 10);
  if (v instanceof Date) {
    const y = v.getFullYear();
    const m = String(v.getMonth() + 1).padStart(2, '0');
    const d = String(v.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return String(v).slice(0, 10);
}

function writeJson(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data), 'utf8');
  return fs.statSync(filePath).size;
}

function extFromMime(mime) {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return 'jpg';
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(MEDIA_DIR, { recursive: true });

  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();

  try {
    // 1. Active calendar years (strictly PUBLISHED / ARCHIVED; active 10-year window 2026..2035)
    const yearsRes = await client.query(
      `SELECT year, status, tamil_year_span, days_count, calculation_completed,
              validation_completed, engine_version, published_at
       FROM calendar_years
       WHERE status IN ('PUBLISHED', 'ARCHIVED') AND year BETWEEN 2026 AND 2035
       ORDER BY year ASC`
    );
    const activeYears = yearsRes.rows.map((r) => Number(r.year));
    console.log('Active published years:', activeYears.join(', '));

    let totalCalDays = 0;
    let totalPanDays = 0;
    let totalGocDays = 0;
    let totalBytes = 0;

    // 2. Per-year calendar_days, panchangam_daily (Pollachi baseline), daily_gochara_positions
    for (const yr of activeYears) {
      const calRes = await client.query(
        `SELECT date_ist, calendar_year, month_num, day_num, tamil_date,
                tamil_month, tamil_year, weekday, paksha, tithi, nakshatra,
                yoga, karana, is_amavasai, is_pournami, is_ekadashi,
                is_pradosham, is_sashti, is_muhurtham, is_karinaal,
                festivals, vrathams, holidays, special_note
         FROM calendar_days
         WHERE calendar_year = $1
         ORDER BY date_ist ASC`,
        [yr]
      );
      const calRows = calRes.rows.map((r) => ({
        ...r,
        date_ist: isoDate(r.date_ist),
      }));
      totalCalDays += calRows.length;
      totalBytes += writeJson(path.join(OUT_DIR, `calendar-${yr}.json`), calRows);

      const panRes = await client.query(
        `SELECT *
         FROM panchangam_daily
         WHERE location_id = 'pollachi'
           AND validation_status = 'PUBLISHED'
           AND EXTRACT(YEAR FROM date_ist) = $1
         ORDER BY date_ist ASC`,
        [yr]
      );
      const panMap = {};
      for (const r of panRes.rows) {
        const d = isoDate(r.date_ist);
        const clean = { ...r, date_ist: d };
        delete clean.id;
        delete clean.created_at;
        delete clean.updated_at;
        delete clean.validated_by;
        delete clean.validated_at;
        delete clean.published_by;
        delete clean.published_at;
        delete clean.calculation_run_id;
        delete clean.validation_notes;
        delete clean.source_type;
        if (clean.tithi_end_ist) clean.tithi_end_ist = new Date(clean.tithi_end_ist).toISOString();
        if (clean.nakshatra_end_ist) clean.nakshatra_end_ist = new Date(clean.nakshatra_end_ist).toISOString();
        if (clean.yoga_end_ist) clean.yoga_end_ist = new Date(clean.yoga_end_ist).toISOString();
        if (clean.karana_end_ist) clean.karana_end_ist = new Date(clean.karana_end_ist).toISOString();
        panMap[d] = clean;
      }
      totalPanDays += Object.keys(panMap).length;
      totalBytes += writeJson(path.join(OUT_DIR, `panchangam-${yr}.json`), panMap);

      const gocRes = await client.query(
        `SELECT date_ist, planet_code, rasi_code, longitude_deg, speed_deg_per_day,
                is_retrograde, nakshatra_code, nakshatra_pada
         FROM daily_gochara_positions
         WHERE validation_status = 'PUBLISHED'
           AND EXTRACT(YEAR FROM date_ist) = $1
         ORDER BY date_ist ASC, planet_code ASC`,
        [yr]
      );
      const gocMap = {};
      for (const r of gocRes.rows) {
        const d = isoDate(r.date_ist);
        if (!gocMap[d]) gocMap[d] = [];
        // Compact tuple: [planet, rasiCode, lonDeg, speed, isRetro(0/1), nakCode, nakPada]
        gocMap[d].push([
          r.planet_code,
          Number(r.rasi_code),
          r.longitude_deg !== null ? Number(Number(r.longitude_deg).toFixed(2)) : null,
          r.speed_deg_per_day !== null ? Number(Number(r.speed_deg_per_day).toFixed(3)) : null,
          r.is_retrograde ? 1 : 0,
          r.nakshatra_code !== null ? Number(r.nakshatra_code) : null,
          r.nakshatra_pada !== null ? Number(r.nakshatra_pada) : null,
        ]);
      }
      totalGocDays += Object.keys(gocMap).length;
      totalBytes += writeJson(path.join(OUT_DIR, `gochara-${yr}.json`), gocMap);

      console.log(
        `  Year ${yr}: cal=${calRows.length}, panchangam=${Object.keys(panMap).length}, gochara=${Object.keys(gocMap).length}`
      );
    }

    // 3. Cultural datasets (Festivals, Vrathams, Muhurthams, Holidays + Published Enterprise Festivals)
    const festRes = await client.query(`SELECT * FROM festivals WHERE published = TRUE ORDER BY date_ist ASC`);
    const vrathRes = await client.query(`SELECT * FROM vrathams WHERE published = TRUE ORDER BY date_ist ASC`);
    const muhRes = await client.query(`SELECT * FROM muhurthams WHERE published = TRUE ORDER BY date_ist ASC`);
    const holRes = await client.query(`SELECT * FROM holidays WHERE published = TRUE ORDER BY date_ist ASC`);
    const entFestRes = await client.query(
      `SELECT fo.id, fo.calendar_year, fo.start_date_ist::text AS start_date_ist, fo.end_date_ist::text AS end_date_ist,
              fo.tamil_date_label, fo.date_calculation_type, fo.date_status,
              fo.holiday_classification, fo.holiday_region_code,
              fo.govt_order_number, fo.govt_order_date::text AS govt_order_date,
              fo.is_tentative, fo.display_priority,
              fm.id AS festival_id, fm.festival_code,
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
       WHERE fo.workflow_status = 'PUBLISHED' AND fo.calendar_year BETWEEN 2026 AND 2035
       ORDER BY fo.start_date_ist ASC, fo.display_priority ASC`
    );

    const normalizeDateRow = (r) => ({ ...r, date_ist: isoDate(r.date_ist) });
    const cultural = {
      festivals: festRes.rows.map(normalizeDateRow),
      vrathams: vrathRes.rows.map(normalizeDateRow),
      muhurthams: muhRes.rows.map(normalizeDateRow),
      holidays: holRes.rows.map(normalizeDateRow),
      enterpriseFestivals: entFestRes.rows,
    };
    totalBytes += writeJson(path.join(OUT_DIR, 'cultural.json'), cultural);

    // 4. Home Page Services + uploaded custom service icons/images
    const hsRes = await client.query(
      `SELECT id, slug, title_ta, title_en, description_ta, description_en,
              button_text_ta, button_text_en, destination_url, action_type,
              icon_key, image_url, image_media_id, display_order, coming_soon
       FROM home_page_services
       WHERE is_enabled = TRUE
       ORDER BY display_order ASC, created_at ASC`
    );
    const homeServices = [];
    for (const row of hsRes.rows) {
      let offlineImageUrl = null;
      if (row.image_media_id) {
        const mediaRes = await client.query(
          `SELECT id, mime_type, data FROM home_service_media WHERE id = $1 LIMIT 1`,
          [row.image_media_id]
        );
        if (mediaRes.rows.length > 0) {
          const m = mediaRes.rows[0];
          const ext = extFromMime(m.mime_type);
          const fname = `${m.id}.${ext}`;
          fs.writeFileSync(path.join(MEDIA_DIR, fname), m.data);
          offlineImageUrl = `/offline-pack/media/${fname}`;
        }
      }
      const comingSoon = Boolean(row.coming_soon);
      homeServices.push({
        id: String(row.id),
        slug: String(row.slug),
        titleTa: String(row.title_ta),
        titleEn: String(row.title_en),
        descriptionTa: String(row.description_ta),
        descriptionEn: String(row.description_en),
        buttonTextTa: String(row.button_text_ta),
        buttonTextEn: String(row.button_text_en),
        destinationUrl: comingSoon ? null : row.destination_url ? String(row.destination_url) : null,
        actionType: String(row.action_type),
        iconKey: String(row.icon_key ?? 'custom'),
        imageUrl: offlineImageUrl || (row.image_url ? String(row.image_url) : null),
        displayOrder: Number(row.display_order ?? 1),
        comingSoon,
      });
    }
    totalBytes += writeJson(path.join(OUT_DIR, 'home-services.json'), homeServices);

    // 5. Published Rasi Palan & Nakshatra Palan (Current & Upcoming Years 2026–2027 with FULL transit/phase metadata!)
    // Fixes prior ORDER BY DESC bug that exported 2034–2035 instead of 2026–2027, and includes ALL rich transit fields!
    const rasiLatestRes = await client.query(
      `SELECT h.id, h.rasi_code, h.period, h.period_key, h.calendar_system,
              h.period_start_date, h.period_end_date, h.period_label, h.scope,
              h.one_line_summary, h.general, h.career, h.business, h.work_business,
              h.finance, h.family, h.marriage, h.relationships, h.education,
              h.health, h.travel,
              h.favorable_factors, h.attention_points,
              h.favorable_days_or_periods, h.attention_days_or_periods,
              h.important_dates, h.major_transits, h.yearly_phases,
              h.lucky_number, h.lucky_colour, h.lucky_rule_attribution,
              h.remedy, h.disclaimer, h.structured_factors, h.rules_version, h.updated_at
       FROM horoscope_entries h
       WHERE h.status = 'PUBLISHED'
         AND (
           (h.period = 'daily' AND h.period_key >= '2026-12-20')
           OR (h.period = 'weekly' AND h.period_key >= '2026-W50' AND h.period_key <= '2027-W08')
           OR (h.period = 'monthly' AND h.period_key >= '2026-01' AND h.period_key <= '2027-12')
           OR (h.period = 'yearly' AND h.period_key IN ('2026','2027','TAMIL-2026','TAMIL-2027'))
         )
       ORDER BY h.period, h.calendar_system, h.period_key ASC, h.rasi_code ASC`
    );

    const nakLatestRes = await client.query(
      `SELECT n.id, n.nakshatra_code, n.period, n.period_key, n.calendar_system,
              n.period_start_date, n.period_end_date, n.period_label, n.summary,
              n.career, n.business, n.finance, n.family, n.marriage, n.relationships,
              n.education, n.health, n.travel,
              n.favorable_factors, n.attention_points,
              n.favorable_days_or_periods, n.attention_days_or_periods,
              n.lucky_number, n.lucky_colour, n.lucky_rule_attribution,
              n.birth_vs_transit, n.remedy, n.disclaimer, n.structured_factors,
              n.rules_version, n.updated_at
       FROM nakshatra_palan_entries n
       WHERE n.status = 'PUBLISHED'
         AND (
           (n.period = 'daily' AND n.period_key >= '2026-12-20')
           OR (n.period = 'weekly' AND n.period_key >= '2026-W50' AND n.period_key <= '2027-W08')
           OR (n.period = 'monthly' AND n.period_key >= '2026-01' AND n.period_key <= '2027-12')
           OR (n.period = 'yearly' AND n.period_key IN ('2026','2027','TAMIL-2026','TAMIL-2027'))
         )
       ORDER BY n.period, n.calendar_system, n.period_key ASC, n.nakshatra_code ASC`
    );

    const predictions = {
      rasi: rasiLatestRes.rows.map((r) => ({
        ...r,
        period_start_date: r.period_start_date ? isoDate(r.period_start_date) : null,
        period_end_date: r.period_end_date ? isoDate(r.period_end_date) : null,
      })),
      nakshatra: nakLatestRes.rows.map((r) => ({
        ...r,
        period_start_date: r.period_start_date ? isoDate(r.period_start_date) : null,
        period_end_date: r.period_end_date ? isoDate(r.period_end_date) : null,
      })),
    };
    totalBytes += writeJson(path.join(OUT_DIR, 'predictions-current.json'), predictions);

    // 6. Biodata Template Config (Admin-configured — matches GET /api/v1/public/biodata/template)
    let biodataTemplate = null;
    try {
      const bioRes = await client.query(
        `SELECT config_json, price_inr, updated_at FROM biodata_template_config WHERE id = 1 LIMIT 1`
      );
      if (bioRes.rows[0]) {
        biodataTemplate = {
          priceInr: Number(bioRes.rows[0].price_inr ?? 10),
          configJson: bioRes.rows[0].config_json || {},
          updatedAt: bioRes.rows[0].updated_at ?? null,
        };
      }
    } catch (e) {
      console.warn('biodata_template_config skipped:', e.message);
    }
    if (biodataTemplate) {
      totalBytes += writeJson(path.join(OUT_DIR, 'biodata-template.json'), biodataTemplate);
    }

    // 6b. Verified Approved & Active Astrologers + Live Admin-Configured Plans
    const planRes = await client.query(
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
    totalBytes += writeJson(path.join(OUT_DIR, 'astrologer-plans.json'), planRes.rows);

    const astRes = await client.query(
      `SELECT a.id, a.name, a.photo_url, a.photo_media_id, a.initials, a.mobile, a.whatsapp,
              a.state, a.district, a.city, a.qualification, a.experience_years,
              a.services, a.languages, a.about, a.verification_status, a.ad_plan_id, a.ad_status,
              a.ad_expires_at, a.target_scope, a.target_locations,
              a.impressions, a.whatsapp_clicks, a.call_clicks, a.created_at,
              p.tier AS plan_tier, p.name AS plan_name, p.display_label AS plan_label,
              p.show_crown, COALESCE(p.priority, 100) AS plan_priority
       FROM astrologers a
       LEFT JOIN astrologer_ad_plans p ON p.id = a.ad_plan_id
       WHERE a.verification_status = 'APPROVED'
         AND a.ad_status = 'ACTIVE'
         AND (a.ad_expires_at IS NULL OR a.ad_expires_at > NOW())
       ORDER BY COALESCE(p.priority, 100) ASC, a.experience_years DESC, a.created_at DESC`
    );
    const offlineAstrologers = [];
    for (const row of astRes.rows) {
      let offlinePhoto = row.photo_url;
      if (row.photo_media_id) {
        const mRes = await client.query(
          `SELECT id, mime_type, data FROM astrologer_media WHERE id = $1 LIMIT 1`,
          [row.photo_media_id]
        );
        if (mRes.rows[0]) {
          const m = mRes.rows[0];
          const fname = `ast-${m.id}.${extFromMime(m.mime_type)}`;
          fs.writeFileSync(path.join(MEDIA_DIR, fname), m.data);
          offlinePhoto = `/offline-pack/media/${fname}`;
        }
      }
      offlineAstrologers.push({ ...row, photo_url: offlinePhoto });
    }
    totalBytes += writeJson(path.join(OUT_DIR, 'astrologers.json'), offlineAstrologers);

    // 7. Manifest (Schema v2 — location-scoped dataset registry + calculation metadata)
    const minYear = activeYears.length ? Math.min(...activeYears) : 2026;
    const maxYear = activeYears.length ? Math.max(...activeYears) : 2035;
    const calculationSettings = {
      method: 'Thirukanitham',
      ayanamsa: 'LAHIRI_CHITRAPAKSHA',
      ayanamsaJ2000Deg: 23.85305556,
      sunriseMethod: 'USNO_APPARENT_UPPER_LIMB',
      sunriseHorizonDeg: -0.8333,
    };
    const dateCoverage = {
      startDate: `${minYear}-01-01`,
      endDate: `${maxYear}-12-31`,
    };
    const manifest = {
      schemaVersion: 2,
      datasetVersion: '2026.12.2',
      algorithmVersion: '1.2.0-thirukanitham-unified',
      generatedAt: new Date().toISOString(),
      source: 'Vaishyu Self-Owned Skyfield + NASA JPL DE440s (Thirukanitham · Lahiri Chitrapaksha)',
      calculationSettings,
      dateCoverage,
      baselineLocation: {
        id: 'pollachi',
        cityName: 'Pollachi, Tamil Nadu',
        lat: 10.6580,
        lon: 77.0080,
        elevationM: 293,
        timezone: 'Asia/Kolkata',
        utcOffset: '+05:30',
      },
      locationDatasets: [
        {
          id: 'pollachi',
          cityName: 'Pollachi, Tamil Nadu',
          lat: 10.6580,
          lon: 77.0080,
          elevationM: 293,
          timezone: 'Asia/Kolkata',
          utcOffset: '+05:30',
          filePattern: 'panchangam-{year}.json',
          dateCoverage,
          datasetVersion: '2026.12.2',
          algorithmVersion: '1.2.0-thirukanitham-unified',
          calculationSettings,
        },
      ],
      activeYears,
      calendarYears: yearsRes.rows,
      counts: {
        calendarDays: totalCalDays,
        panchangamDays: totalPanDays,
        gocharaDays: totalGocDays,
        festivals: cultural.festivals.length,
        vrathams: cultural.vrathams.length,
        muhurthams: cultural.muhurthams.length,
        holidays: cultural.holidays.length,
        homeServices: homeServices.length,
        rasiEntries: predictions.rasi.length,
        nakshatraEntries: predictions.nakshatra.length,
      },
    };
    totalBytes += writeJson(path.join(OUT_DIR, 'manifest.json'), manifest);

    console.log('\nOffline Pack Export Complete!');
    console.log('Summary:', JSON.stringify(manifest.counts, null, 2));
    console.log(`Total uncompressed JSON size: ${(totalBytes / 1024 / 1024).toFixed(2)} MB`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('Offline pack export failed:', err);
  process.exit(1);
});
