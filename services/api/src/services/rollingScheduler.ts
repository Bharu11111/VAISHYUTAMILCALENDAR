/**
 * Rolling 10-Year Lifetime Calendar & Automated Astrology Prediction Scheduler.
 *
 * Implements all 6 idempotent, advisory-locked, IST-aware maintenance jobs:
 *   1. DAILY_PREDICTION      — Exact current Mon–Sun week (7 days ONLY; never pre-generates future weeks; preserves history)
 *   2. WEEKLY_PREDICTION     — Every Mon–Sun week across the rolling N-year window
 *   3. MONTHLY_PREDICTION    — Every month across the rolling N-year window
 *   4. YEARLY_PREDICTION     — Every English & Tamil solar year across the rolling N-year window
 *   5. CALENDAR_MAINTENANCE  — Ensures rolling N-year calendar window (e.g. 2026–2035 -> 2027–2036) is generated, validated & published
 *   6. VALIDATION_AUDIT      — Full health & coverage verification (12/12 Rasis, 27/27 Nakshatras, 365/366 leap days, failed jobs)
 *
 * Guarantees:
 *   - PostgreSQL session advisory locks (`pg_try_advisory_lock`) prevent duplicate concurrent runs.
 *   - Never deletes historical calendar or historical prediction records.
 *   - Never overwrites Admin manually edited predictions (`is_manual_override = TRUE`).
 *   - Supports both Cloud Scheduler HTTP triggers (`/internal/jobs/rolling/*`) and optional in-process local timer.
 */

import type { DatabaseClient } from '../db/pool.js';
import type { AstrologyEngineClient } from './astrologyEngine.js';
import {
  type AyanamsaType,
  type CalendarSystem,
  computeIsoWeekKey,
  persistPrecomputedPredictionBundle,
} from './predictionOrchestrator.js';
import { AppError, todayIstDate } from '../utils/http.js';
import { runAstrologerSubscriptionExpirySweep } from './astrologerExpiryService.js';

export type RollingJobType =
  | 'DAILY_PREDICTION'
  | 'WEEKLY_PREDICTION'
  | 'MONTHLY_PREDICTION'
  | 'YEARLY_PREDICTION'
  | 'CALENDAR_MAINTENANCE'
  | 'VALIDATION_AUDIT';

export const JOB_ADVISORY_LOCKS: Record<RollingJobType, number> = {
  DAILY_PREDICTION: 910001,
  WEEKLY_PREDICTION: 910002,
  MONTHLY_PREDICTION: 910003,
  YEARLY_PREDICTION: 910004,
  CALENDAR_MAINTENANCE: 910005,
  VALIDATION_AUDIT: 910006,
};

export interface RollingJobOptions {
  referenceDateIst?: string;
  triggerSource?: 'SCHEDULER' | 'ADMIN_MANUAL' | 'CLI_SEED' | 'RETRY';
  triggeredByStaffId?: string | null;
  ayanamsaType?: AyanamsaType;
  autoPublish?: boolean;
  forceRegenerate?: boolean;
  maxItems?: number;
  /** Optional explicit year subset (useful for targeted runs/tests) */
  onlyYears?: number[];
  attemptCount?: number;
}

export interface RollingWindowContext {
  referenceDateIst: string;
  currentYear: number;
  windowYears: number;
  windowStartYear: number;
  windowEndYear: number;
  nextYearToAdd: number;
  allowLifetimeOnDemandCalendar: boolean;
  schedulerConfig: Record<string, unknown>;
  currentWeekStart: string;
  currentWeekEnd: string;
  currentWeekDates: string[];
  currentWeekKey: string;
  currentMonthKey: string;
  currentEnglishYearKey: string;
  currentTamilYearKey: string;
}

export interface RollingJobRunResult {
  runId: string;
  jobType: RollingJobType;
  status: 'COMPLETED' | 'FAILED' | 'SKIPPED_LOCKED';
  skippedLocked?: boolean;
  referenceDateIst: string;
  windowStartYear: number;
  windowEndYear: number;
  itemsChecked: number;
  itemsGenerated: number;
  itemsSkipped: number;
  itemsFailed: number;
  engineVersion: string | null;
  rulesVersion: string | null;
  summary: Record<string, unknown>;
  errorMessage?: string | null;
}

// ── IST Pure Date Helpers (Zero UTC-offset drift) ───────────────────────────

export function addUtcDays(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function getCurrentWeekDatesIst(referenceDateIst: string): {
  weekStart: string;
  weekEnd: string;
  dates: string[];
  weekKey: string;
} {
  const [y, m, d] = referenceDateIst.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = dt.getUTCDay(); // 0=Sun, 1=Mon .. 6=Sat
  const offsetToMonday = dow === 0 ? -6 : 1 - dow;
  const weekStart = addUtcDays(referenceDateIst, offsetToMonday);
  const dates: string[] = [];
  for (let i = 0; i < 7; i += 1) {
    dates.push(addUtcDays(weekStart, i));
  }
  return {
    weekStart,
    weekEnd: dates[6],
    dates,
    weekKey: computeIsoWeekKey(weekStart),
  };
}

export function computeCurrentTamilYearKeyIst(referenceDateIst: string, tamilMonthIdOnRef?: number | null): string {
  const [y, m, d] = referenceDateIst.split('-').map(Number);
  if (tamilMonthIdOnRef) {
    // If April and still Panguni (12), Tamil solar year started previous Gregorian year
    if (m < 4 || (m === 4 && tamilMonthIdOnRef === 12)) {
      return `TAMIL-${y - 1}`;
    }
    return `TAMIL-${y}`;
  }
  if (m < 4 || (m === 4 && d < 14)) {
    return `TAMIL-${y - 1}`;
  }
  return `TAMIL-${y}`;
}

export function enumerateRollingWeeks(
  startYear: number,
  endYear: number
): Array<{ weekKey: string; mondayDate: string; sundayDate: string }> {
  const firstJan = `${startYear}-01-01`;
  const lastDec = `${endYear}-12-31`;
  const startWeek = getCurrentWeekDatesIst(firstJan);
  const seen = new Set<string>();
  const weeks: Array<{ weekKey: string; mondayDate: string; sundayDate: string }> = [];

  let cursor = startWeek.weekStart;
  while (cursor <= lastDec) {
    const weekKey = computeIsoWeekKey(cursor);
    if (!seen.has(weekKey)) {
      seen.add(weekKey);
      weeks.push({
        weekKey,
        mondayDate: cursor,
        sundayDate: addUtcDays(cursor, 6),
      });
    }
    cursor = addUtcDays(cursor, 7);
  }
  return weeks;
}

export function enumerateRollingMonths(startYear: number, endYear: number): Array<{ year: number; month: number; periodKey: string }> {
  const out: Array<{ year: number; month: number; periodKey: string }> = [];
  for (let y = startYear; y <= endYear; y += 1) {
    for (let m = 1; m <= 12; m += 1) {
      out.push({ year: y, month: m, periodKey: `${y}-${String(m).padStart(2, '0')}` });
    }
  }
  return out;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export async function getRollingWindowContext(
  db: DatabaseClient,
  referenceDateIst?: string
): Promise<RollingWindowContext> {
  const refDate = referenceDateIst || todayIstDate();
  const currentYear = Number(refDate.slice(0, 4));

  let windowYears = 10;
  let allowLifetimeOnDemandCalendar = true;
  let schedulerConfig: Record<string, unknown> = {};
  let tamilMonthIdOnRef: number | null = null;

  try {
    const [settingsRes, mapRes] = await Promise.all([
      db.query<{
        rolling_window_years?: number;
        allow_lifetime_on_demand_calendar?: boolean;
        rolling_scheduler_config?: Record<string, unknown>;
      }>(
        `SELECT rolling_window_years, allow_lifetime_on_demand_calendar, rolling_scheduler_config
         FROM system_settings WHERE id = 1`
      ),
      db.query<{ tamil_month_id: number }>(
        `SELECT tamil_month_id FROM english_tamil_date_map WHERE gregorian_date = $1::date LIMIT 1`,
        [refDate]
      ),
    ]);
    const row = settingsRes.rows[0];
    if (row) {
      windowYears = Math.max(1, Math.min(30, Number(row.rolling_window_years ?? 10)));
      allowLifetimeOnDemandCalendar = Boolean(row.allow_lifetime_on_demand_calendar ?? true);
      schedulerConfig = (row.rolling_scheduler_config ?? {}) as Record<string, unknown>;
    }
    if (mapRes.rows[0]) {
      tamilMonthIdOnRef = Number(mapRes.rows[0].tamil_month_id);
    }
  } catch {
    // Graceful defaults for fake unit-test DBs
  }

  const week = getCurrentWeekDatesIst(refDate);
  const windowEndYear = currentYear + windowYears - 1;
  return {
    referenceDateIst: refDate,
    currentYear,
    windowYears,
    windowStartYear: currentYear,
    windowEndYear,
    nextYearToAdd: windowEndYear + 1,
    allowLifetimeOnDemandCalendar,
    schedulerConfig,
    currentWeekStart: week.weekStart,
    currentWeekEnd: week.weekEnd,
    currentWeekDates: week.dates,
    currentWeekKey: week.weekKey,
    currentMonthKey: refDate.slice(0, 7),
    currentEnglishYearKey: String(currentYear),
    currentTamilYearKey: computeCurrentTamilYearKeyIst(refDate, tamilMonthIdOnRef),
  };
}

/** Promotes complete DRAFT future-staging period rows (12 Rasis + 27 Nakshatras) to PUBLISHED without regenerating */
async function promoteCompleteStagedPeriods(
  db: DatabaseClient,
  period: 'weekly' | 'monthly' | 'yearly',
  calendarSystem: CalendarSystem,
  candidateKeys: string[]
): Promise<string[]> {
  if (candidateKeys.length === 0) return [];
  const [rasiDraft, nakDraft] = await Promise.all([
    db.query<{ period_key: string; cnt: string }>(
      `SELECT period_key, COUNT(*)::text AS cnt
       FROM horoscope_entries
       WHERE period = $1 AND calendar_system = $2 AND status = 'DRAFT' AND scope = 'GENERAL_RASI'
         AND period_key = ANY($3::text[])
       GROUP BY period_key`,
      [period, calendarSystem, candidateKeys]
    ),
    db.query<{ period_key: string; cnt: string }>(
      `SELECT period_key, COUNT(*)::text AS cnt
       FROM nakshatra_palan_entries
       WHERE period = $1 AND calendar_system = $2 AND status = 'DRAFT'
         AND period_key = ANY($3::text[])
       GROUP BY period_key`,
      [period, calendarSystem, candidateKeys]
    ),
  ]);
  const rasiReady = new Set(rasiDraft.rows.filter((r) => Number(r.cnt) >= 12).map((r) => r.period_key));
  const readyKeys = nakDraft.rows
    .filter((r) => Number(r.cnt) >= 27 && rasiReady.has(r.period_key))
    .map((r) => r.period_key);

  if (readyKeys.length > 0) {
    await db.withTransaction(async (tx) => {
      await tx.query(
        `UPDATE horoscope_entries
         SET status = 'PUBLISHED', published_at = COALESCE(published_at, NOW())
         WHERE period = $1 AND calendar_system = $2 AND status = 'DRAFT' AND scope = 'GENERAL_RASI'
           AND period_key = ANY($3::text[])`,
        [period, calendarSystem, readyKeys]
      );
      await tx.query(
        `UPDATE nakshatra_palan_entries
         SET status = 'PUBLISHED', published_at = COALESCE(published_at, NOW())
         WHERE period = $1 AND calendar_system = $2 AND status = 'DRAFT'
           AND period_key = ANY($3::text[])`,
        [period, calendarSystem, readyKeys]
      );
    });
  }
  return readyKeys;
}

/** Finds all period_keys that ALREADY have complete published 12 Rasis AND 27 Nakshatras */
async function getCompletePublishedPeriodKeys(
  db: DatabaseClient,
  period: 'daily' | 'weekly' | 'monthly' | 'yearly',
  calendarSystem: CalendarSystem,
  candidateKeys: string[]
): Promise<Set<string>> {
  if (candidateKeys.length === 0) return new Set();
  const [rasiRes, nakRes] = await Promise.all([
    db.query<{ period_key: string; cnt: string }>(
      `SELECT period_key, COUNT(*)::text AS cnt
       FROM horoscope_entries
       WHERE period = $1 AND calendar_system = $2 AND status = 'PUBLISHED' AND scope = 'GENERAL_RASI'
         AND period_key = ANY($3::text[])
       GROUP BY period_key`,
      [period, calendarSystem, candidateKeys]
    ),
    db.query<{ period_key: string; cnt: string }>(
      `SELECT period_key, COUNT(*)::text AS cnt
       FROM nakshatra_palan_entries
       WHERE period = $1 AND calendar_system = $2 AND status = 'PUBLISHED'
         AND period_key = ANY($3::text[])
       GROUP BY period_key`,
      [period, calendarSystem, candidateKeys]
    ),
  ]);

  const completeRasi = new Set(rasiRes.rows.filter((r) => Number(r.cnt) >= 12).map((r) => r.period_key));
  const completeBoth = new Set(
    nakRes.rows
      .filter((r) => Number(r.cnt) >= 27 && completeRasi.has(r.period_key))
      .map((r) => r.period_key)
  );
  return completeBoth;
}

async function runWithLockAndAudit(
  db: DatabaseClient,
  jobType: RollingJobType,
  opts: RollingJobOptions,
  executor: (ctx: RollingWindowContext, runId: string) => Promise<{
    itemsChecked: number;
    itemsGenerated: number;
    itemsSkipped: number;
    itemsFailed: number;
    engineVersion: string | null;
    rulesVersion: string | null;
    summary: Record<string, unknown>;
  }>
): Promise<RollingJobRunResult> {
  const ctx = await getRollingWindowContext(db, opts.referenceDateIst);
  const triggerSource = opts.triggerSource ?? 'SCHEDULER';
  const attemptCount = opts.attemptCount ?? 1;

  const lockRunner = async (): Promise<RollingJobRunResult> => {
    const ins = await db.query<{ id: string }>(
      `INSERT INTO rolling_maintenance_runs
         (job_type, trigger_source, reference_date_ist, window_start_year, window_end_year,
          status, attempt_count, triggered_by_staff_id, started_at)
       VALUES ($1, $2, $3::date, $4, $5, 'RUNNING', $6, $7, NOW())
       RETURNING id`,
      [
        jobType,
        triggerSource,
        ctx.referenceDateIst,
        ctx.windowStartYear,
        ctx.windowEndYear,
        attemptCount,
        opts.triggeredByStaffId ?? null,
      ]
    );
    const runId = ins.rows[0].id;

    try {
      const out = await executor(ctx, runId);
      const finalStatus = out.itemsFailed > 0 && out.itemsGenerated === 0 ? 'FAILED' : 'COMPLETED';
      await db.query(
        `UPDATE rolling_maintenance_runs
         SET status = $2,
             items_checked = $3,
             items_generated = $4,
             items_skipped = $5,
             items_failed = $6,
             engine_version = $7,
             rules_version = $8,
             summary_json = $9::jsonb,
             completed_at = NOW()
         WHERE id = $1`,
        [
          runId,
          finalStatus,
          out.itemsChecked,
          out.itemsGenerated,
          out.itemsSkipped,
          out.itemsFailed,
          out.engineVersion,
          out.rulesVersion,
          JSON.stringify(out.summary),
        ]
      );
      return {
        runId,
        jobType,
        status: finalStatus,
        referenceDateIst: ctx.referenceDateIst,
        windowStartYear: ctx.windowStartYear,
        windowEndYear: ctx.windowEndYear,
        itemsChecked: out.itemsChecked,
        itemsGenerated: out.itemsGenerated,
        itemsSkipped: out.itemsSkipped,
        itemsFailed: out.itemsFailed,
        engineVersion: out.engineVersion,
        rulesVersion: out.rulesVersion,
        summary: out.summary,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await db
        .query(
          `UPDATE rolling_maintenance_runs
           SET status = 'FAILED', error_message = $2, completed_at = NOW()
           WHERE id = $1`,
          [runId, msg.slice(0, 1500)]
        )
        .catch(() => {});
      throw err;
    }
  };

  if (db.tryWithAdvisoryLock) {
    const locked = await db.tryWithAdvisoryLock(JOB_ADVISORY_LOCKS[jobType], lockRunner);
    if (!locked.acquired) {
      const skipIns = await db.query<{ id: string }>(
        `INSERT INTO rolling_maintenance_runs
           (job_type, trigger_source, reference_date_ist, window_start_year, window_end_year,
            status, attempt_count, triggered_by_staff_id, summary_json, started_at, completed_at)
         VALUES ($1, $2, $3::date, $4, $5, 'SKIPPED_LOCKED', $6, $7, $8::jsonb, NOW(), NOW())
         RETURNING id`,
        [
          jobType,
          triggerSource,
          ctx.referenceDateIst,
          ctx.windowStartYear,
          ctx.windowEndYear,
          attemptCount,
          opts.triggeredByStaffId ?? null,
          JSON.stringify({ reason: 'Concurrent execution prevented by PostgreSQL advisory lock' }),
        ]
      );
      return {
        runId: skipIns.rows[0].id,
        jobType,
        status: 'SKIPPED_LOCKED',
        skippedLocked: true,
        referenceDateIst: ctx.referenceDateIst,
        windowStartYear: ctx.windowStartYear,
        windowEndYear: ctx.windowEndYear,
        itemsChecked: 0,
        itemsGenerated: 0,
        itemsSkipped: 0,
        itemsFailed: 0,
        engineVersion: null,
        rulesVersion: null,
        summary: { reason: 'Concurrent execution prevented by PostgreSQL advisory lock' },
      };
    }
    return locked.result!;
  }

  return lockRunner();
}

// ── JOB 1: DAILY PREDICTIONS (EXACT CURRENT MON–SUN 7 DAYS ONLY) ────────────

export async function runDailyCurrentWeekJob(
  db: DatabaseClient,
  engine: AstrologyEngineClient,
  opts: RollingJobOptions = {}
): Promise<RollingJobRunResult> {
  const ayanamsaType: AyanamsaType = opts.ayanamsaType ?? 'LAHIRI_CHITRAPAKSHA';
  const autoPublish = opts.autoPublish ?? true;

  return runWithLockAndAudit(db, 'DAILY_PREDICTION', opts, async (ctx) => {
    const targetDates = ctx.currentWeekDates; // Exact 7 days Mon..Sun ONLY!
    const existingComplete = opts.forceRegenerate
      ? new Set<string>()
      : await getCompletePublishedPeriodKeys(db, 'daily', 'ENGLISH', targetDates);

    const missing = targetDates.filter((d) => !existingComplete.has(d));
    const skipped = targetDates.length - missing.length;

    let generated = 0;
    let failed = 0;
    let overridesPreserved = 0;
    let engineVersion: string | null = null;
    let rulesVersion: string | null = null;
    const generatedDates: string[] = [];

    if (missing.length > 0) {
      const rulesMeta = await engine.getPredictionRules();
      rulesVersion = String(rulesMeta.rulesVersion ?? '2.0.0-parashari-gochara');
      const batchRes = await engine.generatePredictionsBatch({
        items: missing.map((d) => ({ period: 'daily', targetDate: d, ayanamsaType })),
      });
      for (let i = 0; i < batchRes.bundles.length; i += 1) {
        const d = missing[i];
        const bundle = batchRes.bundles[i];
        try {
          const out = await persistPrecomputedPredictionBundle(db, rulesMeta, bundle, {
            period: 'daily',
            targetDate: d,
            ayanamsaType,
            autoPublish,
            triggerSource: opts.triggerSource ?? 'SCHEDULER',
            triggeredByStaffId: opts.triggeredByStaffId ?? null,
          });
          generated += 1;
          overridesPreserved += out.itemsSkippedOverride;
          generatedDates.push(d);
          const snap = (bundle.snapshot ?? {}) as Record<string, unknown>;
          engineVersion = String(snap.engineVersion ?? engineVersion ?? '1.2.0-thirukanitham-de440s');
          rulesVersion = out.rulesVersion;
        } catch {
          failed += 1;
        }
      }
    }

    return {
      itemsChecked: targetDates.length,
      itemsGenerated: generated,
      itemsSkipped: skipped,
      itemsFailed: failed,
      engineVersion,
      rulesVersion,
      summary: {
        weekKey: ctx.currentWeekKey,
        weekStart: ctx.currentWeekStart,
        weekEnd: ctx.currentWeekEnd,
        targetDates,
        generatedDates,
        overridesPreserved,
        futureWeeksPreGenerated: 0,
      },
    };
  });
}

// ── JOB 2: WEEKLY PREDICTIONS (ROLLING 10-YEAR WINDOW) ──────────────────────

export async function runWeeklyRollingJob(
  db: DatabaseClient,
  engine: AstrologyEngineClient,
  opts: RollingJobOptions = {}
): Promise<RollingJobRunResult> {
  const ayanamsaType: AyanamsaType = opts.ayanamsaType ?? 'LAHIRI_CHITRAPAKSHA';
  const autoPublish = opts.autoPublish ?? true;

  return runWithLockAndAudit(db, 'WEEKLY_PREDICTION', opts, async (ctx) => {
    const startY = opts.onlyYears?.length ? Math.min(...opts.onlyYears) : ctx.windowStartYear;
    const endY = opts.onlyYears?.length ? Math.max(...opts.onlyYears) : ctx.windowEndYear;
    const allWeeks = enumerateRollingWeeks(startY, endY).filter((w) => {
      if (!opts.onlyYears?.length) return true;
      const monY = Number(w.mondayDate.slice(0, 4));
      const sunY = Number(w.sundayDate.slice(0, 4));
      return opts.onlyYears.includes(monY) || opts.onlyYears.includes(sunY);
    });

    const existingComplete = opts.forceRegenerate
      ? new Set<string>()
      : await getCompletePublishedPeriodKeys(
          db,
          'weekly',
          'ENGLISH',
          allWeeks.map((w) => w.weekKey)
        );

    let missing = allWeeks.filter((w) => !existingComplete.has(w.weekKey));
    const skipped = allWeeks.length - missing.length;
    let promoted = 0;
    if (!opts.forceRegenerate && autoPublish && missing.length > 0) {
      const promotedKeys = await promoteCompleteStagedPeriods(
        db,
        'weekly',
        'ENGLISH',
        missing.map((w) => w.weekKey)
      );
      if (promotedKeys.length > 0) {
        const pSet = new Set(promotedKeys);
        promoted = promotedKeys.length;
        missing = missing.filter((w) => !pSet.has(w.weekKey));
      }
    }
    if (opts.maxItems && opts.maxItems > 0) {
      missing = missing.slice(0, opts.maxItems);
    }

    let generated = promoted;
    let failed = 0;
    let overridesPreserved = 0;
    let engineVersion: string | null = null;
    let rulesVersion: string | null = null;

    if (missing.length > 0) {
      const rulesMeta = await engine.getPredictionRules();
      rulesVersion = String(rulesMeta.rulesVersion ?? '2.0.0-parashari-gochara');
      const CHUNK = 13; // 1 quarter per batch HTTP call for resilient progress
      for (let offset = 0; offset < missing.length; offset += CHUNK) {
        const slice = missing.slice(offset, offset + CHUNK);
        const batchRes = await engine.generatePredictionsBatch({
          items: slice.map((w) => ({ period: 'weekly', targetDate: w.mondayDate, ayanamsaType })),
        });
        for (let i = 0; i < batchRes.bundles.length; i += 1) {
          const w = slice[i];
          const bundle = batchRes.bundles[i];
          try {
            const out = await persistPrecomputedPredictionBundle(db, rulesMeta, bundle, {
              period: 'weekly',
              targetDate: w.mondayDate,
              ayanamsaType,
              autoPublish,
              triggerSource: opts.triggerSource ?? 'SCHEDULER',
              triggeredByStaffId: opts.triggeredByStaffId ?? null,
            });
            generated += 1;
            overridesPreserved += out.itemsSkippedOverride;
            const snap = (bundle.snapshot ?? {}) as Record<string, unknown>;
            engineVersion = String(snap.engineVersion ?? engineVersion ?? '1.2.0-thirukanitham-de440s');
            rulesVersion = out.rulesVersion;
          } catch {
            failed += 1;
          }
        }
      }
    }

    return {
      itemsChecked: allWeeks.length,
      itemsGenerated: generated,
      itemsSkipped: skipped,
      itemsFailed: failed,
      engineVersion,
      rulesVersion,
      summary: {
        windowYears: `${startY}-${endY}`,
        totalWeeksInWindow: allWeeks.length,
        remainingMissing: Math.max(0, allWeeks.length - skipped - generated),
        overridesPreserved,
      },
    };
  });
}

// ── JOB 3: MONTHLY PREDICTIONS (ROLLING 10-YEAR WINDOW) ─────────────────────

export async function runMonthlyRollingJob(
  db: DatabaseClient,
  engine: AstrologyEngineClient,
  opts: RollingJobOptions = {}
): Promise<RollingJobRunResult> {
  const ayanamsaType: AyanamsaType = opts.ayanamsaType ?? 'LAHIRI_CHITRAPAKSHA';
  const autoPublish = opts.autoPublish ?? true;

  return runWithLockAndAudit(db, 'MONTHLY_PREDICTION', opts, async (ctx) => {
    const startY = opts.onlyYears?.length ? Math.min(...opts.onlyYears) : ctx.windowStartYear;
    const endY = opts.onlyYears?.length ? Math.max(...opts.onlyYears) : ctx.windowEndYear;
    const allMonths = enumerateRollingMonths(startY, endY).filter(
      (m) => !opts.onlyYears?.length || opts.onlyYears.includes(m.year)
    );

    const existingComplete = opts.forceRegenerate
      ? new Set<string>()
      : await getCompletePublishedPeriodKeys(
          db,
          'monthly',
          'ENGLISH',
          allMonths.map((m) => m.periodKey)
        );

    let missing = allMonths.filter((m) => !existingComplete.has(m.periodKey));
    const skipped = allMonths.length - missing.length;
    let promoted = 0;
    if (!opts.forceRegenerate && autoPublish && missing.length > 0) {
      const promotedKeys = await promoteCompleteStagedPeriods(
        db,
        'monthly',
        'ENGLISH',
        missing.map((m) => m.periodKey)
      );
      if (promotedKeys.length > 0) {
        const pSet = new Set(promotedKeys);
        promoted = promotedKeys.length;
        missing = missing.filter((m) => !pSet.has(m.periodKey));
      }
    }
    if (opts.maxItems && opts.maxItems > 0) {
      missing = missing.slice(0, opts.maxItems);
    }

    let generated = promoted;
    let failed = 0;
    let overridesPreserved = 0;
    let engineVersion: string | null = null;
    let rulesVersion: string | null = null;

    if (missing.length > 0) {
      const rulesMeta = await engine.getPredictionRules();
      rulesVersion = String(rulesMeta.rulesVersion ?? '2.0.0-parashari-gochara');
      const CHUNK = 12;
      for (let offset = 0; offset < missing.length; offset += CHUNK) {
        const slice = missing.slice(offset, offset + CHUNK);
        const batchRes = await engine.generatePredictionsBatch({
          items: slice.map((m) => ({ period: 'monthly', year: m.year, month: m.month, ayanamsaType })),
        });
        for (let i = 0; i < batchRes.bundles.length; i += 1) {
          const m = slice[i];
          const bundle = batchRes.bundles[i];
          try {
            const out = await persistPrecomputedPredictionBundle(db, rulesMeta, bundle, {
              period: 'monthly',
              year: m.year,
              month: m.month,
              ayanamsaType,
              autoPublish,
              triggerSource: opts.triggerSource ?? 'SCHEDULER',
              triggeredByStaffId: opts.triggeredByStaffId ?? null,
            });
            generated += 1;
            overridesPreserved += out.itemsSkippedOverride;
            const snap = (bundle.snapshot ?? {}) as Record<string, unknown>;
            engineVersion = String(snap.engineVersion ?? engineVersion ?? '1.2.0-thirukanitham-de440s');
            rulesVersion = out.rulesVersion;
          } catch {
            failed += 1;
          }
        }
      }
    }

    return {
      itemsChecked: allMonths.length,
      itemsGenerated: generated,
      itemsSkipped: skipped,
      itemsFailed: failed,
      engineVersion,
      rulesVersion,
      summary: {
        windowYears: `${startY}-${endY}`,
        totalMonthsInWindow: allMonths.length,
        remainingMissing: Math.max(0, allMonths.length - skipped - generated),
        overridesPreserved,
      },
    };
  });
}

// ── JOB 4: YEARLY PREDICTIONS (ROLLING 10-YEAR ENGLISH + TAMIL YEARS) ───────

export async function runYearlyRollingJob(
  db: DatabaseClient,
  engine: AstrologyEngineClient,
  opts: RollingJobOptions = {}
): Promise<RollingJobRunResult> {
  const ayanamsaType: AyanamsaType = opts.ayanamsaType ?? 'LAHIRI_CHITRAPAKSHA';
  const autoPublish = opts.autoPublish ?? true;

  return runWithLockAndAudit(db, 'YEARLY_PREDICTION', opts, async (ctx) => {
    const years: number[] = [];
    if (opts.onlyYears?.length) {
      years.push(...opts.onlyYears);
    } else {
      for (let y = ctx.windowStartYear; y <= ctx.windowEndYear; y += 1) years.push(y);
    }

    const targets: Array<{ year: number; calendarSystem: CalendarSystem; periodKey: string }> = [];
    for (const y of years) {
      targets.push({ year: y, calendarSystem: 'ENGLISH', periodKey: String(y) });
      targets.push({ year: y, calendarSystem: 'TAMIL', periodKey: `TAMIL-${y}` });
    }

    const [completeEn, completeTa] = opts.forceRegenerate
      ? [new Set<string>(), new Set<string>()]
      : await Promise.all([
          getCompletePublishedPeriodKeys(
            db,
            'yearly',
            'ENGLISH',
            targets.filter((t) => t.calendarSystem === 'ENGLISH').map((t) => t.periodKey)
          ),
          getCompletePublishedPeriodKeys(
            db,
            'yearly',
            'TAMIL',
            targets.filter((t) => t.calendarSystem === 'TAMIL').map((t) => t.periodKey)
          ),
        ]);

    let missing = targets.filter((t) =>
      t.calendarSystem === 'ENGLISH' ? !completeEn.has(t.periodKey) : !completeTa.has(t.periodKey)
    );
    const skipped = targets.length - missing.length;
    let promoted = 0;
    if (!opts.forceRegenerate && autoPublish && missing.length > 0) {
      const [promEn, promTa] = await Promise.all([
        promoteCompleteStagedPeriods(
          db,
          'yearly',
          'ENGLISH',
          missing.filter((t) => t.calendarSystem === 'ENGLISH').map((t) => t.periodKey)
        ),
        promoteCompleteStagedPeriods(
          db,
          'yearly',
          'TAMIL',
          missing.filter((t) => t.calendarSystem === 'TAMIL').map((t) => t.periodKey)
        ),
      ]);
      const pEnSet = new Set(promEn);
      const pTaSet = new Set(promTa);
      promoted = promEn.length + promTa.length;
      if (promoted > 0) {
        missing = missing.filter((t) =>
          t.calendarSystem === 'ENGLISH' ? !pEnSet.has(t.periodKey) : !pTaSet.has(t.periodKey)
        );
      }
    }
    if (opts.maxItems && opts.maxItems > 0) {
      missing = missing.slice(0, opts.maxItems);
    }

    let generated = promoted;
    let failed = 0;
    let overridesPreserved = 0;
    let engineVersion: string | null = null;
    let rulesVersion: string | null = null;

    if (missing.length > 0) {
      const rulesMeta = await engine.getPredictionRules();
      rulesVersion = String(rulesMeta.rulesVersion ?? '2.0.0-parashari-gochara');
      const CHUNK = 6;
      for (let offset = 0; offset < missing.length; offset += CHUNK) {
        const slice = missing.slice(offset, offset + CHUNK);
        const batchRes = await engine.generatePredictionsBatch({
          items: slice.map((t) => ({
            period: 'yearly',
            year: t.year,
            calendarSystem: t.calendarSystem,
            ayanamsaType,
          })),
        });
        for (let i = 0; i < batchRes.bundles.length; i += 1) {
          const t = slice[i];
          const bundle = batchRes.bundles[i];
          try {
            const out = await persistPrecomputedPredictionBundle(db, rulesMeta, bundle, {
              period: 'yearly',
              year: t.year,
              calendarSystem: t.calendarSystem,
              ayanamsaType,
              autoPublish,
              triggerSource: opts.triggerSource ?? 'SCHEDULER',
              triggeredByStaffId: opts.triggeredByStaffId ?? null,
            });
            generated += 1;
            overridesPreserved += out.itemsSkippedOverride;
            const snap = (bundle.snapshot ?? {}) as Record<string, unknown>;
            engineVersion = String(snap.engineVersion ?? engineVersion ?? '1.2.0-thirukanitham-de440s');
            rulesVersion = out.rulesVersion;
          } catch {
            failed += 1;
          }
        }
      }
    }

    return {
      itemsChecked: targets.length,
      itemsGenerated: generated,
      itemsSkipped: skipped,
      itemsFailed: failed,
      engineVersion,
      rulesVersion,
      summary: {
        yearsTargeted: years,
        totalYearlySets: targets.length,
        remainingMissing: Math.max(0, targets.length - skipped - generated),
        overridesPreserved,
      },
    };
  });
}

// ── JOB 5: CALENDAR ROLLING 10-YEAR MAINTENANCE ─────────────────────────────

export async function runCalendarRollingMaintenanceJob(
  db: DatabaseClient,
  engine: AstrologyEngineClient,
  opts: RollingJobOptions = {}
): Promise<RollingJobRunResult> {
  const ayanamsaType: AyanamsaType = opts.ayanamsaType ?? 'LAHIRI_CHITRAPAKSHA';
  const autoPublish = opts.autoPublish ?? true;

  return runWithLockAndAudit(db, 'CALENDAR_MAINTENANCE', opts, async (ctx) => {
    const years: number[] = [];
    if (opts.onlyYears?.length) {
      years.push(...opts.onlyYears);
    } else {
      for (let y = ctx.windowStartYear; y <= ctx.windowEndYear; y += 1) years.push(y);
    }

    const existingRes = await db.query<{
      year: number;
      status: string;
      validation_completed: boolean;
      days_count: number;
    }>(
      `SELECT cy.year, cy.status, cy.validation_completed,
              (SELECT COUNT(*)::int FROM calendar_days cd WHERE cd.calendar_year = cy.year) AS days_count
       FROM calendar_years cy
       WHERE cy.year = ANY($1::int[])`,
      [years]
    );
    const existingByYear = new Map(existingRes.rows.map((r) => [Number(r.year), r]));

    let generated = 0;
    let skipped = 0;
    let failed = 0;
    let engineVersion: string | null = null;
    const perYearResults: Array<Record<string, unknown>> = [];

    for (const y of years) {
      const expectedDays = isLeapYear(y) ? 366 : 365;
      const ex = existingByYear.get(y);
      if (
        !opts.forceRegenerate &&
        ex &&
        (ex.status === 'PUBLISHED' || ex.status === 'ARCHIVED') &&
        ex.validation_completed &&
        Number(ex.days_count) === expectedDays
      ) {
        skipped += 1;
        perYearResults.push({ year: y, action: 'SKIPPED_ALREADY_PUBLISHED', days: expectedDays });
        continue;
      }

      // Fast promotion path: if future rollover staging year is already VALIDATED with exact 365/366 days, promote directly to PUBLISHED!
      if (
        !opts.forceRegenerate &&
        autoPublish &&
        ex &&
        ex.status === 'VALIDATED' &&
        ex.validation_completed &&
        Number(ex.days_count) === expectedDays
      ) {
        await db.withTransaction(async (tx) => {
          await tx.query(
            `UPDATE calendar_years
             SET status = 'PUBLISHED', published_at = COALESCE(published_at, NOW())
             WHERE year = $1`,
            [y]
          );
          await tx.query(
            `UPDATE english_tamil_date_map SET validation_status = 'PUBLISHED' WHERE calendar_year = $1`,
            [y]
          );
          await tx.query(
            `UPDATE panchangam_daily SET validation_status = 'PUBLISHED' WHERE date_ist BETWEEN make_date($1,1,1) AND make_date($1,12,31)`,
            [y]
          );
          await tx.query(
            `UPDATE chandrashtamam_daily SET validation_status = 'PUBLISHED' WHERE date_ist BETWEEN make_date($1,1,1) AND make_date($1,12,31)`,
            [y]
          );
          await tx.query(
            `UPDATE daily_gochara_positions SET validation_status = 'PUBLISHED' WHERE date_ist BETWEEN make_date($1,1,1) AND make_date($1,12,31)`,
            [y]
          );
        });
        generated += 1;
        perYearResults.push({ year: y, action: 'PROMOTED_FROM_STAGING', status: 'PUBLISHED', days: expectedDays });
        continue;
      }

      if (opts.maxItems && generated >= opts.maxItems) {
        perYearResults.push({ year: y, action: 'DEFERRED_MAX_ITEMS' });
        continue;
      }

      try {
        // Generate default location ('pollachi') in DB; all other All-India cities & GPS calculate live on-demand via DE440s!
        const maint = await engine.maintainYear({
          year: y,
          ayanamsaType,
          autoPublish,
          forceRegenerate: Boolean(opts.forceRegenerate),
        });
        engineVersion = String(maint.engineVersion ?? engineVersion ?? '1.2.0-thirukanitham-de440s');
        const action = String(maint.action ?? 'GENERATED_AND_PUBLISHED');
        if (action === 'SKIPPED_ALREADY_PUBLISHED') {
          skipped += 1;
        } else {
          generated += 1;
        }
        perYearResults.push({
          year: y,
          action,
          status: maint.status,
          validation: maint.validation,
        });
      } catch (err) {
        failed += 1;
        perYearResults.push({
          year: y,
          action: 'FAILED',
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    return {
      itemsChecked: years.length,
      itemsGenerated: generated,
      itemsSkipped: skipped,
      itemsFailed: failed,
      engineVersion,
      rulesVersion: null,
      summary: {
        rollingWindow: `${ctx.windowStartYear}-${ctx.windowEndYear}`,
        nextYearToAdd: ctx.nextYearToAdd,
        perYearResults,
      },
    };
  });
}

// ── JOB 6: AUTOMATED VALIDATION & HEALTH AUDIT ──────────────────────────────

export async function getRollingMonitoringStatus(
  db: DatabaseClient,
  engine?: AstrologyEngineClient,
  referenceDateIst?: string
): Promise<Record<string, unknown>> {
  const ctx = await getRollingWindowContext(db, referenceDateIst);
  const expectedYears: number[] = [];
  for (let y = ctx.windowStartYear; y <= ctx.windowEndYear; y += 1) expectedYears.push(y);

  const expectedWeeks = enumerateRollingWeeks(ctx.windowStartYear, ctx.windowEndYear);
  const expectedMonths = enumerateRollingMonths(ctx.windowStartYear, ctx.windowEndYear);

  const [
    calYearsRes,
    histYearsRes,
    stagingYearsRes,
    dailyCurrentComplete,
    futureDailyRes,
    weeklyComplete,
    monthlyComplete,
    yearlyEnComplete,
    yearlyTaComplete,
    curDayCoverageRes,
    recentRunsRes,
    failedRunsRes,
    failedPredJobsRes,
    lastSuccessRes,
    latestAuditRes,
    rulesRes,
  ] = await Promise.all([
    db.query<{
      year: number;
      status: string;
      validation_completed: boolean;
      engine_version: string | null;
      published_at: string | null;
      actual_days: number;
    }>(
      `SELECT cy.year, cy.status, cy.validation_completed, cy.engine_version, cy.published_at,
              (SELECT COUNT(*)::int FROM calendar_days cd WHERE cd.calendar_year = cy.year) AS actual_days
       FROM calendar_years cy
       WHERE cy.year = ANY($1::int[])
       ORDER BY cy.year ASC`,
      [expectedYears]
    ),
    db.query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM calendar_years WHERE year < $1`,
      [ctx.windowStartYear]
    ),
    db.query<{ year: number; status: string; days_count: number }>(
      `SELECT year, status, days_count FROM calendar_years WHERE year > $1 ORDER BY year ASC`,
      [ctx.windowEndYear]
    ),
    getCompletePublishedPeriodKeys(db, 'daily', 'ENGLISH', ctx.currentWeekDates),
    db.query<{ cnt: string }>(
      `SELECT COUNT(DISTINCT period_key)::text AS cnt
       FROM horoscope_entries
       WHERE period = 'daily' AND status = 'PUBLISHED' AND period_start_date > $1::date`,
      [ctx.currentWeekEnd]
    ),
    getCompletePublishedPeriodKeys(
      db,
      'weekly',
      'ENGLISH',
      expectedWeeks.map((w) => w.weekKey)
    ),
    getCompletePublishedPeriodKeys(
      db,
      'monthly',
      'ENGLISH',
      expectedMonths.map((m) => m.periodKey)
    ),
    getCompletePublishedPeriodKeys(
      db,
      'yearly',
      'ENGLISH',
      expectedYears.map((y) => String(y))
    ),
    getCompletePublishedPeriodKeys(
      db,
      'yearly',
      'TAMIL',
      expectedYears.map((y) => `TAMIL-${y}`)
    ),
    Promise.all([
      db.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM horoscope_entries
         WHERE period = 'daily' AND period_key = $1 AND status = 'PUBLISHED' AND scope = 'GENERAL_RASI'`,
        [ctx.referenceDateIst]
      ),
      db.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM nakshatra_palan_entries
         WHERE period = 'daily' AND period_key = $1 AND status = 'PUBLISHED'`,
        [ctx.referenceDateIst]
      ),
    ]),
    db.query(
      `SELECT id, job_type, trigger_source, reference_date_ist, window_start_year, window_end_year,
              status, items_checked, items_generated, items_skipped, items_failed, attempt_count,
              engine_version, rules_version, error_message, started_at, completed_at
       FROM rolling_maintenance_runs
       ORDER BY created_at DESC LIMIT 20`
    ),
    db.query(
      `SELECT r.id, r.job_type, r.trigger_source, r.reference_date_ist, r.status, r.attempt_count, r.error_message, r.created_at
       FROM rolling_maintenance_runs r
       WHERE r.status = 'FAILED'
         AND NOT EXISTS (
           SELECT 1 FROM rolling_maintenance_runs s
           WHERE s.job_type = r.job_type
             AND s.status = 'COMPLETED'
             AND s.created_at > r.created_at
         )
       ORDER BY r.created_at DESC LIMIT 15`
    ),
    db.query(
      `SELECT id, job_key, period, period_key, calendar_system, status, attempt_count, error_message, created_at
       FROM prediction_generation_jobs
       WHERE status = 'FAILED'
       ORDER BY created_at DESC LIMIT 15`
    ),
    db.query<{ job_type: RollingJobType; last_completed_at: string }>(
      `SELECT job_type, MAX(completed_at)::text AS last_completed_at
       FROM rolling_maintenance_runs
       WHERE status = 'COMPLETED'
       GROUP BY job_type`
    ),
    db.query(
      `SELECT * FROM rolling_validation_audits ORDER BY created_at DESC LIMIT 1`
    ),
    db.query<{ version: string }>(
      `SELECT version FROM astrology_rules_versions WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1`
    ),
  ]);

  const byYear = new Map(calYearsRes.rows.map((r) => [Number(r.year), r]));
  const calendarYears = expectedYears.map((y) => {
    const row = byYear.get(y);
    const expectedDays = isLeapYear(y) ? 366 : 365;
    const actualDays = Number(row?.actual_days ?? 0);
    const ready = Boolean(
      row &&
        (row.status === 'PUBLISHED' || row.status === 'ARCHIVED') &&
        row.validation_completed &&
        actualDays === expectedDays
    );
    return {
      year: y,
      isLeapYear: isLeapYear(y),
      expectedDays,
      actualDays,
      status: row?.status ?? 'MISSING',
      validationCompleted: Boolean(row?.validation_completed),
      engineVersion: row?.engine_version ?? null,
      publishedAt: row?.published_at ?? null,
      ready,
    };
  });

  const calendarYearsReady = calendarYears.filter((c) => c.ready).length;
  const rasiTodayReady = Number(curDayCoverageRes[0].rows[0]?.cnt ?? 0);
  const nakTodayReady = Number(curDayCoverageRes[1].rows[0]?.cnt ?? 0);
  const futureDailyCount = Number(futureDailyRes.rows[0]?.cnt ?? 0);

  let engineHealthVersion: string | null = null;
  if (engine) {
    const h = await engine.health().catch(() => ({ ok: false as const, engineVersion: undefined }));
    if (h.ok && h.engineVersion) engineHealthVersion = h.engineVersion;
  }

  const lastSuccessMap: Record<string, string | null> = {};
  for (const r of lastSuccessRes.rows) {
    lastSuccessMap[r.job_type] = r.last_completed_at;
  }

  const allPredictionsReady =
    dailyCurrentComplete.size === 7 &&
    weeklyComplete.size === expectedWeeks.length &&
    monthlyComplete.size === expectedMonths.length &&
    yearlyEnComplete.size === expectedYears.length &&
    yearlyTaComplete.size === expectedYears.length;

  const overallStatus =
    calendarYearsReady === expectedYears.length &&
    allPredictionsReady &&
    rasiTodayReady === 12 &&
    nakTodayReady === 27 &&
    failedRunsRes.rows.length === 0
      ? 'HEALTHY'
      : calendarYearsReady > 0 && dailyCurrentComplete.size === 7
        ? 'DEGRADED'
        : 'ATTENTION_REQUIRED';

  return {
    referenceDateIst: ctx.referenceDateIst,
    overallStatus,
    rollingWindow: {
      windowYears: ctx.windowYears,
      startYear: ctx.windowStartYear,
      endYear: ctx.windowEndYear,
      label: `${ctx.windowStartYear}–${ctx.windowEndYear}`,
      nextYearToAdd: ctx.nextYearToAdd,
      allowLifetimeOnDemandCalendar: ctx.allowLifetimeOnDemandCalendar,
      historicalYearsPreserved: Number(histYearsRes.rows[0]?.cnt ?? 0),
      futureStagingYears: stagingYearsRes.rows.map((r) => ({
        year: Number(r.year),
        status: r.status,
        daysCount: Number(r.days_count),
      })),
      schedulerConfig: ctx.schedulerConfig,
    },
    calendarStatus: {
      readyYears: calendarYearsReady,
      expectedYears: expectedYears.length,
      years: calendarYears,
    },
    predictionStatus: {
      daily: {
        weekKey: ctx.currentWeekKey,
        weekStart: ctx.currentWeekStart,
        weekEnd: ctx.currentWeekEnd,
        readyDays: dailyCurrentComplete.size,
        expectedDays: 7,
        futureDaysOutsideCurrentWeek: futureDailyCount,
        complete: dailyCurrentComplete.size === 7,
      },
      weekly: {
        currentWeekKey: ctx.currentWeekKey,
        readyWeeks: weeklyComplete.size,
        expectedWeeks: expectedWeeks.length,
        complete: weeklyComplete.size === expectedWeeks.length,
      },
      monthly: {
        currentMonthKey: ctx.currentMonthKey,
        readyMonths: monthlyComplete.size,
        expectedMonths: expectedMonths.length,
        complete: monthlyComplete.size === expectedMonths.length,
      },
      yearly: {
        currentEnglishYearKey: ctx.currentEnglishYearKey,
        currentTamilYearKey: ctx.currentTamilYearKey,
        readyEnglishYears: yearlyEnComplete.size,
        readyTamilYears: yearlyTaComplete.size,
        expectedYears: expectedYears.length,
        complete:
          yearlyEnComplete.size === expectedYears.length &&
          yearlyTaComplete.size === expectedYears.length,
      },
    },
    coverage: {
      rasiReady: rasiTodayReady,
      rasiExpected: 12,
      rasiComplete: rasiTodayReady === 12,
      nakshatraReady: nakTodayReady,
      nakshatraExpected: 27,
      nakshatraComplete: nakTodayReady === 27,
    },
    versions: {
      engineVersion: engineHealthVersion ?? calendarYears.find((c) => c.engineVersion)?.engineVersion ?? '1.2.0-thirukanitham-de440s',
      rulesVersion: rulesRes.rows[0]?.version ?? '2.0.0-parashari-gochara',
    },
    lastSuccessfulRunByType: lastSuccessMap,
    failedRollingRuns: failedRunsRes.rows,
    failedPredictionJobs: failedPredJobsRes.rows,
    recentRuns: recentRunsRes.rows,
    latestAudit: latestAuditRes.rows[0] ?? null,
  };
}

export async function runValidationHealthAuditJob(
  db: DatabaseClient,
  engine?: AstrologyEngineClient,
  opts: RollingJobOptions = {}
): Promise<RollingJobRunResult> {
  return runWithLockAndAudit(db, 'VALIDATION_AUDIT', opts, async (ctx, runId) => {
    // Safely reap any orphaned RUNNING rows older than 60 minutes whose advisory lock is NOT active (zero deletion!)
    const lockRes = await db.query<{ objid: string }>(
      `SELECT objid::text AS objid FROM pg_locks WHERE locktype = 'advisory' AND granted = TRUE`
    );
    const activeLocks = new Set(lockRes.rows.map((r) => Number(r.objid)));
    const inactiveJobTypes = (Object.entries(JOB_ADVISORY_LOCKS) as Array<[RollingJobType, number]>)
      .filter(([, lockId]) => !activeLocks.has(lockId))
      .map(([jt]) => jt);

    let reapedStaleRuns = 0;
    if (inactiveJobTypes.length > 0) {
      const reapRes = await db.query(
        `UPDATE rolling_maintenance_runs
         SET status = 'FAILED',
             completed_at = NOW(),
             error_message = COALESCE(error_message, 'Automatically marked FAILED by health audit: orphaned RUNNING row >60m with no active advisory lock.')
         WHERE status = 'RUNNING'
           AND id <> $1
           AND started_at < NOW() - INTERVAL '60 minutes'
           AND job_type = ANY($2::text[])`,
        [runId, inactiveJobTypes]
      );
      reapedStaleRuns = reapRes.rowCount ?? 0;
    }

    const status = await getRollingMonitoringStatus(db, engine, ctx.referenceDateIst);
    const cal = status.calendarStatus as { readyYears: number; expectedYears: number };
    const cov = status.coverage as { rasiComplete: boolean; nakshatraComplete: boolean };
    const versions = status.versions as { engineVersion: string; rulesVersion: string };
    const overallStatus = String(status.overallStatus) as 'HEALTHY' | 'DEGRADED' | 'ATTENTION_REQUIRED';

    await db.query(
      `INSERT INTO rolling_validation_audits
         (run_id, reference_date_ist, window_start_year, window_end_year,
          overall_status, calendar_years_ready, calendar_years_expected,
          rasi_coverage_ok, nakshatra_coverage_ok, engine_version, rules_version, details_json)
       VALUES ($1, $2::date, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb)`,
      [
        runId,
        ctx.referenceDateIst,
        ctx.windowStartYear,
        ctx.windowEndYear,
        overallStatus,
        cal.readyYears,
        cal.expectedYears,
        cov.rasiComplete,
        cov.nakshatraComplete,
        versions.engineVersion,
        versions.rulesVersion,
        JSON.stringify({
          calendarStatus: status.calendarStatus,
          predictionStatus: status.predictionStatus,
          coverage: status.coverage,
        }),
      ]
    );

    return {
      itemsChecked: cal.expectedYears + 4,
      itemsGenerated: 1,
      itemsSkipped: 0,
      itemsFailed: 0,
      engineVersion: versions.engineVersion,
      rulesVersion: versions.rulesVersion,
      summary: {
        overallStatus,
        reapedStaleRuns,
        calendarYearsReady: cal.readyYears,
        calendarYearsExpected: cal.expectedYears,
        predictionStatus: status.predictionStatus,
        coverage: status.coverage,
      },
    };
  });
}

// ── DISPATCHER & FAILED-JOB RETRY ───────────────────────────────────────────

export async function runRollingJobByType(
  db: DatabaseClient,
  engine: AstrologyEngineClient,
  jobType: RollingJobType,
  opts: RollingJobOptions = {}
): Promise<RollingJobRunResult> {
  switch (jobType) {
    case 'DAILY_PREDICTION':
      return runDailyCurrentWeekJob(db, engine, opts);
    case 'WEEKLY_PREDICTION':
      return runWeeklyRollingJob(db, engine, opts);
    case 'MONTHLY_PREDICTION':
      return runMonthlyRollingJob(db, engine, opts);
    case 'YEARLY_PREDICTION':
      return runYearlyRollingJob(db, engine, opts);
    case 'CALENDAR_MAINTENANCE':
      return runCalendarRollingMaintenanceJob(db, engine, opts);
    case 'VALIDATION_AUDIT':
      return runValidationHealthAuditJob(db, engine, opts);
  }
}

export async function retryRollingMaintenanceRun(
  db: DatabaseClient,
  engine: AstrologyEngineClient,
  runId: string,
  triggeredByStaffId?: string | null
): Promise<RollingJobRunResult> {
  const res = await db.query<{
    job_type: RollingJobType;
    reference_date_ist: string;
    attempt_count: number;
  }>(
    `SELECT job_type, reference_date_ist::text AS reference_date_ist, attempt_count
     FROM rolling_maintenance_runs WHERE id = $1`,
    [runId]
  );
  const row = res.rows[0];
  if (!row) {
    throw new AppError(404, 'ROLLING_RUN_NOT_FOUND', `Rolling maintenance run ${runId} not found`);
  }
  return runRollingJobByType(db, engine, row.job_type, {
    referenceDateIst: String(row.reference_date_ist).slice(0, 10),
    triggerSource: 'RETRY',
    triggeredByStaffId: triggeredByStaffId ?? null,
    attemptCount: Number(row.attempt_count) + 1,
  });
}

// ── OPTIONAL IN-PROCESS AUTOMATIC SCHEDULER (IST-AWARE, ADVISORY-LOCKED) ────

function msUntilNextMidnightIst(nowMs = Date.now()): number {
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const DAY_MS = 24 * 60 * 60 * 1000;
  const istNow = nowMs + IST_OFFSET_MS;
  const msSinceIstMidnight = ((istNow % DAY_MS) + DAY_MS) % DAY_MS;
  // Trigger 5 seconds after 00:00:00 IST so the new IST calendar date is strictly active
  return Math.max(5_000, DAY_MS - msSinceIstMidnight + 5_000);
}

export function startLocalRollingScheduler(
  db: DatabaseClient,
  engine: AstrologyEngineClient,
  log: { info: (obj: unknown, msg?: string) => void; error: (obj: unknown, msg?: string) => void }
): () => void {
  let lastDailyCheckedDate = '';
  let midnightTimer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;

  const tick = async () => {
    try {
      // Always run lightweight idempotent astrologer subscription & placement expiry sweep
      const expRes = await runAstrologerSubscriptionExpirySweep(db, 'SCHEDULER');
      if (expRes.expiredSubscriptionsCount > 0 || expRes.expiredPlacementsCount > 0) {
        log.info(expRes, 'Automatic astrologer subscription/placement expiry sweep completed');
      }

      const today = todayIstDate();
      if (today === lastDailyCheckedDate) return;

      // Ensure current Mon-Sun IST daily predictions (12 Rasis + 27 Nakshatras) are published.
      // Advisory-locked & idempotent: never creates duplicates, never overwrites existing published rows.
      const dailyRes = await runDailyCurrentWeekJob(db, engine, {
        referenceDateIst: today,
        triggerSource: 'SCHEDULER',
        autoPublish: true,
      });

      // On first day of a new year/month or week boundary, idempotently ensure current year weekly/monthly/yearly exist
      const currentYearNum = Number(today.slice(0, 4));
      if (today.endsWith('-01-01') || today.endsWith('-04-14')) {
        await runYearlyRollingJob(db, engine, {
          referenceDateIst: today,
          triggerSource: 'SCHEDULER',
          autoPublish: true,
          onlyYears: [currentYearNum, currentYearNum + 1],
        }).catch((err) => log.error({ err, today }, 'Yearly rolling check failed'));
      }
      if (today.endsWith('-01')) {
        await runMonthlyRollingJob(db, engine, {
          referenceDateIst: today,
          triggerSource: 'SCHEDULER',
          autoPublish: true,
          onlyYears: [currentYearNum, currentYearNum + 1],
        }).catch((err) => log.error({ err, today }, 'Monthly rolling check failed'));
      }

      await runValidationHealthAuditJob(db, engine, { referenceDateIst: today, triggerSource: 'SCHEDULER' });
      if (dailyRes.status === 'COMPLETED') {
        lastDailyCheckedDate = today;
      }
      log.info({ today, status: dailyRes.status, generated: dailyRes.itemsGenerated }, 'Automatic IST midnight daily publishing & health audit completed');
    } catch (err) {
      log.error({ err }, 'Automatic IST rolling scheduler tick failed');
    }
  };

  const scheduleNextMidnightIst = () => {
    if (stopped) return;
    const delayMs = msUntilNextMidnightIst();
    midnightTimer = setTimeout(() => {
      void tick().finally(() => scheduleNextMidnightIst());
    }, delayMs);
    midnightTimer.unref?.();
  };

  // Run an initial idempotent IST check shortly after boot (e.g. after PM2 restart on VPS),
  // align an exact 00:00:05 IST midnight trigger, and keep a 10-minute safety check.
  const startupTimer = setTimeout(() => void tick(), 15_000);
  startupTimer.unref?.();
  scheduleNextMidnightIst();
  const timer = setInterval(() => void tick(), 10 * 60_000);
  timer.unref?.();
  return () => {
    stopped = true;
    clearTimeout(startupTimer);
    if (midnightTimer) clearTimeout(midnightTimer);
    clearInterval(timer);
  };
}
