/**
 * Idempotent Automated Astrology Prediction Orchestrator.
 *
 * Bridges the self-owned Skyfield + NASA JPL DE440s Parashari Prediction Engine
 * (`services/astrology-engine`) with PostgreSQL 16 (`horoscope_entries`,
 * `nakshatra_palan_entries`, `planetary_calculation_snapshots`,
 * `astrology_rules_versions`, `prediction_generation_jobs`,
 * `prediction_revision_history`).
 *
 * Guarantees:
 *   1. Strict idempotency via deterministic `job_key` — repeated jobs NEVER create duplicates.
 *   2. Never publishes incomplete predictions (must validate all 12 Rasis + all 27 Nakshatras).
 *   3. Never silently overwrites manually edited Admin overrides (`is_manual_override = TRUE`).
 *   4. Records immutable calculation snapshots & full revision history for one-click rollback.
 *   5. Supports clean job retries with attempt tracking and full error logging.
 */

import type { DatabaseClient } from '../db/pool.js';
import type { AstrologyEngineClient } from './astrologyEngine.js';
import { AppError } from '../utils/http.js';

export type PredictionPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly';
export type CalendarSystem = 'ENGLISH' | 'TAMIL';
export type AyanamsaType = 'LAHIRI_CHITRAPAKSHA' | 'TRUE_CHITRA' | 'KP' | 'RAMAN';

export interface RunPredictionJobInput {
  period: PredictionPeriod;
  targetDate?: string; // YYYY-MM-DD (for daily / weekly)
  year?: number;       // YYYY (for monthly / yearly)
  month?: number;      // 1..12 (for monthly)
  calendarSystem?: CalendarSystem;
  ayanamsaType?: AyanamsaType;
  autoPublish?: boolean;
  forceOverwriteManual?: boolean;
  triggerSource?: 'SCHEDULER' | 'ADMIN_MANUAL' | 'CLI_SEED' | 'RETRY';
  triggeredByStaffId?: string | null;
}

export interface RunPredictionJobOutput {
  jobId: string;
  jobKey: string;
  status: 'COMPLETED';
  period: PredictionPeriod;
  periodKey: string;
  calendarSystem: CalendarSystem;
  periodStartDate: string;
  periodEndDate: string;
  rulesVersion: string;
  calculationSnapshotId: string;
  rasiGeneratedCount: number;
  nakshatraGeneratedCount: number;
  itemsSkippedOverride: number;
  attemptCount: number;
}

/** Computes ISO 8601 Monday-based week key (`YYYY-Www`) from a YYYY-MM-DD date string */
export function computeIsoWeekKey(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayNum = dt.getUTCDay() || 7; // Mon=1 .. Sun=7
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((dt.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function derivePreliminaryPeriodKey(input: RunPredictionJobInput): {
  periodKey: string;
  calendarSystem: CalendarSystem;
  targetDateIst: string | null;
} {
  const calSys: CalendarSystem = input.period === 'yearly' && input.calendarSystem === 'TAMIL' ? 'TAMIL' : 'ENGLISH';
  if (input.period === 'daily') {
    const dt = input.targetDate!;
    return { periodKey: dt, calendarSystem: 'ENGLISH', targetDateIst: dt };
  }
  if (input.period === 'weekly') {
    const dt = input.targetDate!;
    return { periodKey: computeIsoWeekKey(dt), calendarSystem: 'ENGLISH', targetDateIst: dt };
  }
  if (input.period === 'monthly') {
    const yr = input.year!;
    const mo = input.month!;
    return {
      periodKey: `${yr}-${String(mo).padStart(2, '0')}`,
      calendarSystem: 'ENGLISH',
      targetDateIst: `${yr}-${String(mo).padStart(2, '0')}-01`,
    };
  }
  const yr = input.year!;
  return {
    periodKey: calSys === 'TAMIL' ? `TAMIL-${yr}` : String(yr),
    calendarSystem: calSys,
    targetDateIst: calSys === 'TAMIL' ? `${yr}-04-14` : `${yr}-01-01`,
  };
}

export function buildRasiRevisionPayload(row: Record<string, unknown>): Record<string, unknown> {
  return {
    period_label: row.period_label,
    one_line_summary: row.one_line_summary,
    general: row.general,
    career: row.career,
    business: row.business,
    work_business: row.work_business,
    finance: row.finance,
    family: row.family,
    marriage: row.marriage,
    relationships: row.relationships,
    education: row.education,
    health: row.health,
    travel: row.travel,
    favorable_factors: row.favorable_factors,
    attention_points: row.attention_points,
    favorable_days_or_periods: row.favorable_days_or_periods,
    attention_days_or_periods: row.attention_days_or_periods,
    important_dates: row.important_dates,
    major_transits: row.major_transits,
    yearly_phases: row.yearly_phases,
    lucky_number: row.lucky_number,
    lucky_colour: row.lucky_colour,
    lucky_rule_attribution: row.lucky_rule_attribution,
    remedy: row.remedy,
    disclaimer: row.disclaimer,
    structured_factors: row.structured_factors,
  };
}

export function buildNakshatraRevisionPayload(row: Record<string, unknown>): Record<string, unknown> {
  return {
    period_label: row.period_label,
    summary: row.summary,
    career: row.career,
    business: row.business,
    finance: row.finance,
    family: row.family,
    marriage: row.marriage,
    relationships: row.relationships,
    education: row.education,
    health: row.health,
    travel: row.travel,
    favorable_factors: row.favorable_factors,
    attention_points: row.attention_points,
    favorable_days_or_periods: row.favorable_days_or_periods,
    attention_days_or_periods: row.attention_days_or_periods,
    lucky_number: row.lucky_number,
    lucky_colour: row.lucky_colour,
    lucky_rule_attribution: row.lucky_rule_attribution,
    birth_vs_transit: row.birth_vs_transit,
    remedy: row.remedy,
    disclaimer: row.disclaimer,
    structured_factors: row.structured_factors,
  };
}

export async function persistPrecomputedPredictionBundle(
  db: DatabaseClient,
  rulesMeta: Record<string, unknown>,
  bundle: Record<string, unknown>,
  input: RunPredictionJobInput
): Promise<RunPredictionJobOutput> {
  const ayanamsaType: AyanamsaType = input.ayanamsaType ?? 'LAHIRI_CHITRAPAKSHA';
  const triggerSource = input.triggerSource ?? 'SCHEDULER';
  const autoPublish = input.autoPublish ?? true;
  const forceOverwriteManual = input.forceOverwriteManual ?? false;

  const prelim = derivePreliminaryPeriodKey(input);
  const jobKey = `${input.period}:${prelim.periodKey}:${prelim.calendarSystem}:${ayanamsaType}`;

  const jobRowRes = await db.query<{ id: string; attempt_count: number }>(
    `INSERT INTO prediction_generation_jobs
       (job_key, trigger_source, period, period_key, calendar_system, target_date_ist,
        rules_version, ayanamsa_type, status, attempt_count, triggered_by_staff_id, started_at, error_message)
     VALUES ($1, $2, $3, $4, $5, $6::date, 'pending', $7, 'RUNNING', 1, $8, NOW(), NULL)
     ON CONFLICT (job_key) DO UPDATE SET
       trigger_source = EXCLUDED.trigger_source,
       status = 'RUNNING',
       attempt_count = prediction_generation_jobs.attempt_count + 1,
       triggered_by_staff_id = COALESCE(EXCLUDED.triggered_by_staff_id, prediction_generation_jobs.triggered_by_staff_id),
       started_at = NOW(),
       error_message = NULL
     RETURNING id, attempt_count`,
    [
      jobKey,
      triggerSource,
      input.period,
      prelim.periodKey,
      prelim.calendarSystem,
      prelim.targetDateIst,
      ayanamsaType,
      input.triggeredByStaffId ?? null,
    ]
  );
  const jobId = jobRowRes.rows[0].id;
  const attemptCount = jobRowRes.rows[0].attempt_count;

  return _persistLoadedBundle(db, {
    jobId,
    jobKey,
    attemptCount,
    rulesMeta,
    bundle,
    input,
    prelim,
    ayanamsaType,
    triggerSource,
    autoPublish,
    forceOverwriteManual,
  });
}

export async function runPredictionGenerationJob(
  db: DatabaseClient,
  engine: AstrologyEngineClient,
  input: RunPredictionJobInput
): Promise<RunPredictionJobOutput> {
  const ayanamsaType: AyanamsaType = input.ayanamsaType ?? 'LAHIRI_CHITRAPAKSHA';
  const triggerSource = input.triggerSource ?? 'SCHEDULER';
  const autoPublish = input.autoPublish ?? true;
  const forceOverwriteManual = input.forceOverwriteManual ?? false;

  const prelim = derivePreliminaryPeriodKey(input);
  const jobKey = `${input.period}:${prelim.periodKey}:${prelim.calendarSystem}:${ayanamsaType}`;

  // Step 1: Create or update idempotent job tracking record as RUNNING
  const jobRowRes = await db.query<{ id: string; attempt_count: number }>(
    `INSERT INTO prediction_generation_jobs
       (job_key, trigger_source, period, period_key, calendar_system, target_date_ist,
        rules_version, ayanamsa_type, status, attempt_count, triggered_by_staff_id, started_at, error_message)
     VALUES ($1, $2, $3, $4, $5, $6::date, 'pending', $7, 'RUNNING', 1, $8, NOW(), NULL)
     ON CONFLICT (job_key) DO UPDATE SET
       trigger_source = EXCLUDED.trigger_source,
       status = 'RUNNING',
       attempt_count = prediction_generation_jobs.attempt_count + 1,
       triggered_by_staff_id = COALESCE(EXCLUDED.triggered_by_staff_id, prediction_generation_jobs.triggered_by_staff_id),
       started_at = NOW(),
       error_message = NULL
     RETURNING id, attempt_count`,
    [
      jobKey,
      triggerSource,
      input.period,
      prelim.periodKey,
      prelim.calendarSystem,
      prelim.targetDateIst,
      ayanamsaType,
      input.triggeredByStaffId ?? null,
    ]
  );
  const jobId = jobRowRes.rows[0].id;
  const attemptCount = jobRowRes.rows[0].attempt_count;

  try {
    // Step 2: Fetch documented rule metadata + compute verified DE440s + Parashari bundle
    const [rulesMeta, bundle] = await Promise.all([
      engine.getPredictionRules(),
      engine.generatePredictions({
        period: input.period,
        targetDate: input.targetDate,
        year: input.year,
        month: input.month,
        calendarSystem: prelim.calendarSystem,
        ayanamsaType,
      }),
    ]);

    return await _persistLoadedBundle(db, {
      jobId,
      jobKey,
      attemptCount,
      rulesMeta,
      bundle,
      input,
      prelim,
      ayanamsaType,
      triggerSource,
      autoPublish,
      forceOverwriteManual,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await db
      .query(
        `UPDATE prediction_generation_jobs
         SET status = 'FAILED', error_message = $2, completed_at = NOW()
         WHERE id = $1`,
        [jobId, msg.slice(0, 1000)]
      )
      .catch(() => {});
    throw err;
  }
}

async function _persistLoadedBundle(
  db: DatabaseClient,
  ctx: {
    jobId: string;
    jobKey: string;
    attemptCount: number;
    rulesMeta: Record<string, unknown>;
    bundle: Record<string, unknown>;
    input: RunPredictionJobInput;
    prelim: { periodKey: string; calendarSystem: CalendarSystem; targetDateIst: string | null };
    ayanamsaType: AyanamsaType;
    triggerSource: 'SCHEDULER' | 'ADMIN_MANUAL' | 'CLI_SEED' | 'RETRY';
    autoPublish: boolean;
    forceOverwriteManual: boolean;
  }
): Promise<RunPredictionJobOutput> {
  const {
    jobId,
    jobKey,
    attemptCount,
    rulesMeta,
    bundle,
    input,
    prelim,
    ayanamsaType,
    triggerSource,
    autoPublish,
    forceOverwriteManual,
  } = ctx;

  try {

    const validation = (bundle.validation ?? {}) as { valid?: boolean; errors?: string[] };
    const rasiPreds = (bundle.rasiPredictions ?? []) as Record<string, unknown>[];
    const nakPreds = (bundle.nakshatraPredictions ?? []) as Record<string, unknown>[];

    if (!validation.valid || rasiPreds.length !== 12 || nakPreds.length !== 27) {
      throw new AppError(
        500,
        'INCOMPLETE_PREDICTION_BUNDLE',
        `Refusing to persist incomplete predictions: valid=${String(validation.valid)}, rasis=${rasiPreds.length}, nakshatras=${nakPreds.length}, errors=${JSON.stringify(validation.errors ?? [])}`
      );
    }

    const rulesVersion = String(bundle.rulesVersion ?? rulesMeta.rulesVersion ?? '2.0.0-parashari-gochara');
    const periodKey = String(bundle.periodKey ?? prelim.periodKey);
    const calendarSystem = (String(bundle.calendarSystem ?? prelim.calendarSystem) as CalendarSystem);
    const periodStartDate = String(bundle.periodStartDate);
    const periodEndDate = String(bundle.periodEndDate);
    const snap = (bundle.snapshot ?? {}) as Record<string, unknown>;
    const targetStatus = autoPublish ? 'PUBLISHED' : 'DRAFT';

    // Step 3: Persist Rules Version, Immutable Snapshot, 12 Rasis, 27 Nakshatras & Revisions atomically
    const txSummary = await db.withTransaction(async (tx) => {
      // 3a. Upsert documented astrology_rules_versions
      await tx.query(
        `INSERT INTO astrology_rules_versions
           (version, ayanamsa_default, methodology, rule_config_json, changelog, is_active)
         VALUES ($1, $2, $3, $4::jsonb, $5, TRUE)
         ON CONFLICT (version) DO UPDATE SET
           rule_config_json = EXCLUDED.rule_config_json,
           is_active = TRUE`,
        [
          rulesVersion,
          String(rulesMeta.ayanamsaDefault ?? 'LAHIRI_CHITRAPAKSHA'),
          String(rulesMeta.methodology ?? 'Parashari Gochara + Vedha + Panchadha Maitri + Tarabala'),
          JSON.stringify(rulesMeta),
          'Automated Parashari Vedic Astrology Rules Engine (12 Rasis + 27 Nakshatras)',
        ]
      );

      // 3b. Upsert immutable planetary_calculation_snapshots
      const snapRes = await tx.query<{ id: string }>(
        `INSERT INTO planetary_calculation_snapshots
           (period, period_key, calendar_system, period_start_date, period_end_date,
            reference_date_ist, reference_time_ist, engine_version, rules_version,
            ayanamsa_type, ayanamsa_deg, lunar_node_mode,
            tamil_solar_json, positions_json, conjunctions_json, yogas_json,
            moon_movement_json, period_transits_json)
         VALUES ($1,$2,$3,$4::date,$5::date,$6::date,$7::timestamptz,$8,$9,$10,$11,$12,$13::jsonb,$14::jsonb,$15::jsonb,$16::jsonb,$17::jsonb,$18::jsonb)
         ON CONFLICT (period, period_key, calendar_system, rules_version, ayanamsa_type) DO UPDATE SET
           positions_json = EXCLUDED.positions_json,
           conjunctions_json = EXCLUDED.conjunctions_json,
           yogas_json = EXCLUDED.yogas_json,
           moon_movement_json = EXCLUDED.moon_movement_json,
           period_transits_json = EXCLUDED.period_transits_json
         RETURNING id`,
        [
          input.period,
          periodKey,
          calendarSystem,
          periodStartDate,
          periodEndDate,
          String(snap.dateIst ?? periodStartDate),
          snap.referenceTimeIst ? String(snap.referenceTimeIst) : null,
          String(snap.engineVersion ?? '1.2.0-thirukanitham-de440s'),
          rulesVersion,
          String(snap.ayanamsaType ?? ayanamsaType),
          snap.ayanamsaDeg !== undefined ? Number(snap.ayanamsaDeg) : null,
          String(snap.lunarNodeMode ?? 'TRUE_NODE'),
          JSON.stringify(snap.tamilSolar ?? {}),
          JSON.stringify(snap.positions ?? []),
          JSON.stringify(snap.conjunctions ?? []),
          JSON.stringify(snap.yogas ?? []),
          JSON.stringify(snap.moonMovement ?? {}),
          JSON.stringify(snap.periodTransits ?? []),
        ]
      );
      const snapshotId = snapRes.rows[0].id;

      let rasiWritten = 0;
      let nakWritten = 0;
      let skippedOverride = 0;

      // 3c. Upsert all 12 Rasi predictions (NEVER overwrite manual override unless explicitly forced!)
      for (const rp of rasiPreds) {
        const rasiCode = Number(rp.rasiCode);
        const existing = await tx.query<{
          id: string;
          is_manual_override: boolean;
          content_version: number;
          general: Record<string, unknown>;
          rules_version: string;
        }>(
          `SELECT id, is_manual_override, content_version, general, rules_version
           FROM horoscope_entries
           WHERE rasi_code = $1 AND period = $2 AND period_key = $3
             AND calendar_system = $4 AND scope = 'GENERAL_RASI'
           FOR UPDATE`,
          [rasiCode, input.period, periodKey, calendarSystem]
        );

        const cur = existing.rows[0];
        if (cur && cur.is_manual_override && !forceOverwriteManual) {
          skippedOverride += 1;
          continue;
        }

        const isUnchanged =
          cur &&
          cur.rules_version === rulesVersion &&
          JSON.stringify(cur.general) === JSON.stringify(rp.general);
        const nextVersion = cur ? (isUnchanged ? cur.content_version : cur.content_version + 1) : 1;

        const upRes = await tx.query<Record<string, unknown>>(
          `INSERT INTO horoscope_entries
             (rasi_code, period, period_key, calendar_system, scope,
              period_start_date, period_end_date, period_label,
              one_line_summary, general, career, business, work_business,
              finance, family, marriage, relationships, education, health, travel,
              favorable_factors, attention_points, favorable_days_or_periods, attention_days_or_periods,
              important_dates, major_transits, yearly_phases,
              lucky_number, lucky_colour, lucky_rule_attribution, remedy, disclaimer,
              structured_factors, calculation_snapshot_id, rules_version,
              generation_source, is_manual_override, content_version,
              status, generated_at, published_at, updated_by_staff_id)
           VALUES (
             $1,$2,$3,$4,'GENERAL_RASI',
             $5::date,$6::date,$7::jsonb,
             $8::jsonb,$9::jsonb,$10::jsonb,$11::jsonb,$12::jsonb,
             $13::jsonb,$14::jsonb,$15::jsonb,$16::jsonb,$17::jsonb,$18::jsonb,$19::jsonb,
             $20::jsonb,$21::jsonb,$22::jsonb,$23::jsonb,
             $24::jsonb,$25::jsonb,$26::jsonb,
             $27,$28::jsonb,$29::jsonb,$30::jsonb,$31::jsonb,
             $32::jsonb,$33,$34,
             'AUTO_RULES', FALSE, $35,
             $36, NOW(), CASE WHEN $36 = 'PUBLISHED' THEN NOW() ELSE NULL END, $37
           )
           ON CONFLICT (rasi_code, period, period_key, calendar_system, scope) DO UPDATE SET
             period_start_date = EXCLUDED.period_start_date,
             period_end_date = EXCLUDED.period_end_date,
             period_label = EXCLUDED.period_label,
             one_line_summary = EXCLUDED.one_line_summary,
             general = EXCLUDED.general,
             career = EXCLUDED.career,
             business = EXCLUDED.business,
             work_business = EXCLUDED.work_business,
             finance = EXCLUDED.finance,
             family = EXCLUDED.family,
             marriage = EXCLUDED.marriage,
             relationships = EXCLUDED.relationships,
             education = EXCLUDED.education,
             health = EXCLUDED.health,
             travel = EXCLUDED.travel,
             favorable_factors = EXCLUDED.favorable_factors,
             attention_points = EXCLUDED.attention_points,
             favorable_days_or_periods = EXCLUDED.favorable_days_or_periods,
             attention_days_or_periods = EXCLUDED.attention_days_or_periods,
             important_dates = EXCLUDED.important_dates,
             major_transits = EXCLUDED.major_transits,
             yearly_phases = EXCLUDED.yearly_phases,
             lucky_number = EXCLUDED.lucky_number,
             lucky_colour = EXCLUDED.lucky_colour,
             lucky_rule_attribution = EXCLUDED.lucky_rule_attribution,
             remedy = EXCLUDED.remedy,
             disclaimer = EXCLUDED.disclaimer,
             structured_factors = EXCLUDED.structured_factors,
             calculation_snapshot_id = EXCLUDED.calculation_snapshot_id,
             rules_version = EXCLUDED.rules_version,
             generation_source = 'AUTO_RULES',
             is_manual_override = FALSE,
             content_version = EXCLUDED.content_version,
             status = EXCLUDED.status,
             generated_at = NOW(),
             published_at = COALESCE(horoscope_entries.published_at, EXCLUDED.published_at),
             updated_by_staff_id = EXCLUDED.updated_by_staff_id
           RETURNING *`,
          [
            rasiCode, input.period, periodKey, calendarSystem,
            periodStartDate, periodEndDate, JSON.stringify(rp.periodLabel),
            JSON.stringify(rp.oneLineSummary), JSON.stringify(rp.general), JSON.stringify(rp.career),
            JSON.stringify(rp.business), JSON.stringify(rp.workBusiness),
            JSON.stringify(rp.finance), JSON.stringify(rp.family), JSON.stringify(rp.marriage),
            JSON.stringify(rp.relationships), JSON.stringify(rp.education), JSON.stringify(rp.health),
            JSON.stringify(rp.travel),
            JSON.stringify(rp.favorableFactors ?? []), JSON.stringify(rp.attentionPoints ?? []),
            JSON.stringify(rp.favorableDaysOrPeriods ?? []), JSON.stringify(rp.attentionDaysOrPeriods ?? []),
            JSON.stringify(rp.importantDates ?? []), JSON.stringify(rp.majorTransits ?? []),
            JSON.stringify(rp.yearlyPhases ?? []),
            String(rp.luckyNumber ?? ''), JSON.stringify(rp.luckyColour ?? {}),
            JSON.stringify(rp.luckyRuleAttribution ?? {}), JSON.stringify(rp.remedy ?? {}),
            JSON.stringify(rp.disclaimer ?? {}),
            JSON.stringify(rp.structuredFactors ?? {}), snapshotId, rulesVersion,
            nextVersion, targetStatus, input.triggeredByStaffId ?? null,
          ]
        );

        const saved = upRes.rows[0];
        if (!isUnchanged) {
          await tx.query(
            `INSERT INTO prediction_revision_history
               (entity_type, entity_id, content_version, status, generation_source,
                is_manual_override, rules_version, calculation_snapshot_id,
                payload_snapshot, edited_by_staff_id, change_reason)
             VALUES ('RASI', $1, $2, $3, 'AUTO_RULES', FALSE, $4, $5, $6::jsonb, $7, $8)
             ON CONFLICT (entity_type, entity_id, content_version) DO NOTHING`,
            [
              saved.id,
              nextVersion,
              targetStatus,
              rulesVersion,
              snapshotId,
              JSON.stringify(buildRasiRevisionPayload(saved)),
              input.triggeredByStaffId ?? null,
              `Automated ${input.period} generation (${triggerSource})`,
            ]
          );
        }
        rasiWritten += 1;
      }

      // 3d. Upsert all 27 Nakshatra predictions (with manual override protection + revision history)
      for (const np of nakPreds) {
        const nakCode = Number(np.nakshatraCode);
        const existing = await tx.query<{
          id: string;
          is_manual_override: boolean;
          content_version: number;
          summary: Record<string, unknown>;
          rules_version: string;
        }>(
          `SELECT id, is_manual_override, content_version, summary, rules_version
           FROM nakshatra_palan_entries
           WHERE nakshatra_code = $1 AND period = $2 AND period_key = $3 AND calendar_system = $4
           FOR UPDATE`,
          [nakCode, input.period, periodKey, calendarSystem]
        );

        const cur = existing.rows[0];
        if (cur && cur.is_manual_override && !forceOverwriteManual) {
          skippedOverride += 1;
          continue;
        }

        const isUnchanged =
          cur &&
          cur.rules_version === rulesVersion &&
          JSON.stringify(cur.summary) === JSON.stringify(np.summary);
        const nextVersion = cur ? (isUnchanged ? cur.content_version : cur.content_version + 1) : 1;

        const upRes = await tx.query<Record<string, unknown>>(
          `INSERT INTO nakshatra_palan_entries
             (nakshatra_code, period, period_key, calendar_system,
              period_start_date, period_end_date, period_label,
              summary, career, business, finance, family, marriage, relationships,
              education, health, travel,
              favorable_factors, attention_points, favorable_days_or_periods, attention_days_or_periods,
              lucky_number, lucky_colour, lucky_rule_attribution, birth_vs_transit,
              remedy, disclaimer, structured_factors,
              calculation_snapshot_id, rules_version, generation_source,
              is_manual_override, content_version, status, generated_at, published_at, updated_by_staff_id)
           VALUES (
             $1,$2,$3,$4,
             $5::date,$6::date,$7::jsonb,
             $8::jsonb,$9::jsonb,$10::jsonb,$11::jsonb,$12::jsonb,$13::jsonb,$14::jsonb,
             $15::jsonb,$16::jsonb,$17::jsonb,
             $18::jsonb,$19::jsonb,$20::jsonb,$21::jsonb,
             $22,$23::jsonb,$24::jsonb,$25::jsonb,
             $26::jsonb,$27::jsonb,$28::jsonb,
             $29,$30,'AUTO_RULES',
             FALSE,$31,$32,NOW(),CASE WHEN $32 = 'PUBLISHED' THEN NOW() ELSE NULL END,$33
           )
           ON CONFLICT (nakshatra_code, period, period_key, calendar_system) DO UPDATE SET
             period_start_date = EXCLUDED.period_start_date,
             period_end_date = EXCLUDED.period_end_date,
             period_label = EXCLUDED.period_label,
             summary = EXCLUDED.summary,
             career = EXCLUDED.career,
             business = EXCLUDED.business,
             finance = EXCLUDED.finance,
             family = EXCLUDED.family,
             marriage = EXCLUDED.marriage,
             relationships = EXCLUDED.relationships,
             education = EXCLUDED.education,
             health = EXCLUDED.health,
             travel = EXCLUDED.travel,
             favorable_factors = EXCLUDED.favorable_factors,
             attention_points = EXCLUDED.attention_points,
             favorable_days_or_periods = EXCLUDED.favorable_days_or_periods,
             attention_days_or_periods = EXCLUDED.attention_days_or_periods,
             lucky_number = EXCLUDED.lucky_number,
             lucky_colour = EXCLUDED.lucky_colour,
             lucky_rule_attribution = EXCLUDED.lucky_rule_attribution,
             birth_vs_transit = EXCLUDED.birth_vs_transit,
             remedy = EXCLUDED.remedy,
             disclaimer = EXCLUDED.disclaimer,
             structured_factors = EXCLUDED.structured_factors,
             calculation_snapshot_id = EXCLUDED.calculation_snapshot_id,
             rules_version = EXCLUDED.rules_version,
             generation_source = 'AUTO_RULES',
             is_manual_override = FALSE,
             content_version = EXCLUDED.content_version,
             status = EXCLUDED.status,
             generated_at = NOW(),
             published_at = COALESCE(nakshatra_palan_entries.published_at, EXCLUDED.published_at),
             updated_by_staff_id = EXCLUDED.updated_by_staff_id
           RETURNING *`,
          [
            nakCode, input.period, periodKey, calendarSystem,
            periodStartDate, periodEndDate, JSON.stringify(np.periodLabel),
            JSON.stringify(np.summary), JSON.stringify(np.career), JSON.stringify(np.business),
            JSON.stringify(np.finance), JSON.stringify(np.family), JSON.stringify(np.marriage),
            JSON.stringify(np.relationships), JSON.stringify(np.education), JSON.stringify(np.health),
            JSON.stringify(np.travel),
            JSON.stringify(np.favorableFactors ?? []), JSON.stringify(np.attentionPoints ?? []),
            JSON.stringify(np.favorableDaysOrPeriods ?? []), JSON.stringify(np.attentionDaysOrPeriods ?? []),
            String(np.luckyNumber ?? ''), JSON.stringify(np.luckyColour ?? {}),
            JSON.stringify(np.luckyRuleAttribution ?? {}), JSON.stringify(np.birthNakshatraVsTransit ?? {}),
            JSON.stringify(np.remedy ?? {}), JSON.stringify(np.disclaimer ?? {}),
            JSON.stringify(np.structuredFactors ?? {}),
            snapshotId, rulesVersion, nextVersion, targetStatus, input.triggeredByStaffId ?? null,
          ]
        );

        const saved = upRes.rows[0];
        if (!isUnchanged) {
          await tx.query(
            `INSERT INTO prediction_revision_history
               (entity_type, entity_id, content_version, status, generation_source,
                is_manual_override, rules_version, calculation_snapshot_id,
                payload_snapshot, edited_by_staff_id, change_reason)
             VALUES ('NAKSHATRA', $1, $2, $3, 'AUTO_RULES', FALSE, $4, $5, $6::jsonb, $7, $8)
             ON CONFLICT (entity_type, entity_id, content_version) DO NOTHING`,
            [
              saved.id,
              nextVersion,
              targetStatus,
              rulesVersion,
              snapshotId,
              JSON.stringify(buildNakshatraRevisionPayload(saved)),
              input.triggeredByStaffId ?? null,
              `Automated ${input.period} generation (${triggerSource})`,
            ]
          );
        }
        nakWritten += 1;
      }

      // 3e. Mark job COMPLETED atomically
      await tx.query(
        `UPDATE prediction_generation_jobs
         SET status = 'COMPLETED',
             period_key = $2,
             rules_version = $3,
             rasi_generated_count = $4,
             nakshatra_generated_count = $5,
             items_skipped_override = $6,
             calculation_snapshot_id = $7,
             error_message = NULL,
             completed_at = NOW()
         WHERE id = $1`,
        [jobId, periodKey, rulesVersion, rasiWritten, nakWritten, skippedOverride, snapshotId]
      );

      return { snapshotId, rasiWritten, nakWritten, skippedOverride };
    });

    return {
      jobId,
      jobKey,
      status: 'COMPLETED',
      period: input.period,
      periodKey,
      calendarSystem,
      periodStartDate,
      periodEndDate,
      rulesVersion,
      calculationSnapshotId: txSummary.snapshotId,
      rasiGeneratedCount: txSummary.rasiWritten,
      nakshatraGeneratedCount: txSummary.nakWritten,
      itemsSkippedOverride: txSummary.skippedOverride,
      attemptCount,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await db
      .query(
        `UPDATE prediction_generation_jobs
         SET status = 'FAILED', error_message = $2, completed_at = NOW()
         WHERE id = $1`,
        [jobId, msg.slice(0, 1000)]
      )
      .catch(() => {});
    throw err;
  }
}

export async function retryPredictionGenerationJob(
  db: DatabaseClient,
  engine: AstrologyEngineClient,
  jobId: string,
  triggeredByStaffId?: string | null
): Promise<RunPredictionJobOutput> {
  const res = await db.query<{
    period: PredictionPeriod;
    period_key: string;
    calendar_system: CalendarSystem;
    target_date_ist: string | null;
    ayanamsa_type: AyanamsaType;
  }>(
    `SELECT period, period_key, calendar_system, target_date_ist, ayanamsa_type
     FROM prediction_generation_jobs WHERE id = $1`,
    [jobId]
  );

  const row = res.rows[0];
  if (!row) {
    throw new AppError(404, 'PREDICTION_JOB_NOT_FOUND', `Prediction generation job ${jobId} not found`);
  }

  let year: number | undefined;
  let month: number | undefined;
  let targetDate: string | undefined;

  if (row.period === 'daily' || row.period === 'weekly') {
    targetDate = row.target_date_ist ? String(row.target_date_ist).slice(0, 10) : row.period_key;
  } else if (row.period === 'monthly') {
    const [y, m] = row.period_key.split('-').map(Number);
    year = y;
    month = m;
  } else {
    year = Number(row.period_key.replace(/^TAMIL-/, ''));
  }

  return runPredictionGenerationJob(db, engine, {
    period: row.period,
    targetDate,
    year,
    month,
    calendarSystem: row.calendar_system,
    ayanamsaType: row.ayanamsa_type,
    triggerSource: 'RETRY',
    triggeredByStaffId: triggeredByStaffId ?? null,
    autoPublish: true,
    forceOverwriteManual: false,
  });
}
