/**
 * Idempotent Local Rolling 10-Year Backfill & Maintenance Runner.
 *
 * Uses the exact same advisory-locked `rollingScheduler.ts` jobs as production:
 *   1. Calendar Maintenance for rolling window (e.g. 2026–2035) — skips already published years!
 *   2. Daily Predictions for exact current Mon–Sun week ONLY (7 days; 0 future-week daily rows).
 *   3. Yearly Predictions (English & Tamil Solar Years) across rolling 10-year window.
 *   4. Monthly Predictions (120 months) across rolling 10-year window.
 *   5. Weekly Predictions (~522 Mon–Sun weeks) across rolling 10-year window.
 *   6. Automated Validation & Health Audit.
 */

import { loadEnv } from '../dist/config/env.js';
import { createPgDatabase } from '../dist/db/pool.js';
import { createAstrologyEngineClient } from '../dist/services/astrologyEngine.js';
import {
  getRollingWindowContext,
  runCalendarRollingMaintenanceJob,
  runDailyCurrentWeekJob,
  runMonthlyRollingJob,
  runValidationHealthAuditJob,
  runWeeklyRollingJob,
  runYearlyRollingJob,
} from '../dist/services/rollingScheduler.js';

async function main() {
  const refDateArg = process.argv[2] || undefined;
  const env = loadEnv({
    NODE_ENV: 'development',
    DATABASE_URL:
      process.env.DATABASE_URL || 'postgresql://postgres:vaishyu_local_dev@127.0.0.1:5432/vaishyu_calendar',
    PGSSLMODE: 'disable',
    ASTROLOGY_ENGINE_URL: process.env.ASTROLOGY_ENGINE_URL || 'http://127.0.0.1:8090',
  });

  const db = createPgDatabase(env);
  const engine = createAstrologyEngineClient(env);

  try {
    const ctx = await getRollingWindowContext(db, refDateArg);
    console.log(
      `[rolling-backfill] Reference IST: ${ctx.referenceDateIst} | Window: ${ctx.windowStartYear}-${ctx.windowEndYear} (${ctx.windowYears}y) | Next year to add: ${ctx.nextYearToAdd}`
    );

    const t0 = Date.now();

    // 1. Calendar Rolling 10-Year Maintenance (year by year for clear progress logs)
    for (let y = ctx.windowStartYear; y <= ctx.windowEndYear; y += 1) {
      const tY = Date.now();
      const res = await runCalendarRollingMaintenanceJob(db, engine, {
        referenceDateIst: ctx.referenceDateIst,
        onlyYears: [y],
        triggerSource: 'CLI_SEED',
      });
      console.log(
        `[calendar ${y}] status=${res.status} gen=${res.itemsGenerated} skip=${res.itemsSkipped} fail=${res.itemsFailed} (${((Date.now() - tY) / 1000).toFixed(1)}s)`
      );
    }

    // 2. Daily Predictions — EXACT CURRENT MON–SUN WEEK ONLY (7 days)
    const tD = Date.now();
    const dRes = await runDailyCurrentWeekJob(db, engine, {
      referenceDateIst: ctx.referenceDateIst,
      triggerSource: 'CLI_SEED',
    });
    console.log(
      `[daily ${ctx.currentWeekStart}..${ctx.currentWeekEnd}] status=${dRes.status} gen=${dRes.itemsGenerated} skip=${dRes.itemsSkipped} fail=${dRes.itemsFailed} (${((Date.now() - tD) / 1000).toFixed(1)}s)`
    );

    // 3. Yearly Predictions (English & Tamil Years across 10-year window)
    const tYr = Date.now();
    const yRes = await runYearlyRollingJob(db, engine, {
      referenceDateIst: ctx.referenceDateIst,
      triggerSource: 'CLI_SEED',
    });
    console.log(
      `[yearly ${ctx.windowStartYear}-${ctx.windowEndYear}] status=${yRes.status} gen=${yRes.itemsGenerated} skip=${yRes.itemsSkipped} fail=${yRes.itemsFailed} (${((Date.now() - tYr) / 1000).toFixed(1)}s)`
    );

    // 4. Monthly Predictions (120 months across 10-year window, year by year)
    for (let y = ctx.windowStartYear; y <= ctx.windowEndYear; y += 1) {
      const tM = Date.now();
      const mRes = await runMonthlyRollingJob(db, engine, {
        referenceDateIst: ctx.referenceDateIst,
        onlyYears: [y],
        triggerSource: 'CLI_SEED',
      });
      console.log(
        `[monthly ${y}] status=${mRes.status} gen=${mRes.itemsGenerated} skip=${mRes.itemsSkipped} fail=${mRes.itemsFailed} (${((Date.now() - tM) / 1000).toFixed(1)}s)`
      );
    }

    // 5. Weekly Predictions (~522 Mon–Sun weeks across 10-year window, year by year)
    for (let y = ctx.windowStartYear; y <= ctx.windowEndYear; y += 1) {
      const tW = Date.now();
      const wRes = await runWeeklyRollingJob(db, engine, {
        referenceDateIst: ctx.referenceDateIst,
        onlyYears: [y],
        triggerSource: 'CLI_SEED',
      });
      console.log(
        `[weekly ${y}] status=${wRes.status} gen=${wRes.itemsGenerated} skip=${wRes.itemsSkipped} fail=${wRes.itemsFailed} (${((Date.now() - tW) / 1000).toFixed(1)}s)`
      );
    }

    // 6. Final Automated Validation & Health Audit
    const aRes = await runValidationHealthAuditJob(db, engine, {
      referenceDateIst: ctx.referenceDateIst,
      triggerSource: 'CLI_SEED',
    });
    console.log(
      `[audit] overallStatus=${String(aRes.summary.overallStatus)} | totalElapsed=${((Date.now() - t0) / 1000).toFixed(1)}s`
    );
    console.log(JSON.stringify(aRes.summary, null, 2));
  } finally {
    await db.close();
  }
}

main().catch((err) => {
  console.error('[rolling-backfill] FAILED:', err);
  process.exit(1);
});
