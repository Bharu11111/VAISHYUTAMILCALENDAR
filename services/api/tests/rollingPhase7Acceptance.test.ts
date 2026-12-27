import assert from 'node:assert/strict';
import test from 'node:test';
import { buildApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import { createPgDatabase } from '../dist/db/pool.js';
import { createAstrologyEngineClient } from '../dist/services/astrologyEngine.js';
import {
  enumerateRollingMonths,
  enumerateRollingWeeks,
  isLeapYear,
  runCalendarRollingMaintenanceJob,
  runMonthlyRollingJob,
  runValidationHealthAuditJob,
  runWeeklyRollingJob,
  runYearlyRollingJob,
} from '../dist/services/rollingScheduler.js';
import type { FirebaseService } from '../src/services/firebase.js';
import type { StorageService } from '../src/services/gcs.js';

const DATABASE_URL =
  process.env.DATABASE_URL || 'postgresql://postgres:vaishyu_local_dev@127.0.0.1:5432/vaishyu_calendar';
const ASTROLOGY_ENGINE_URL = process.env.ASTROLOGY_ENGINE_URL || 'http://127.0.0.1:8090';

const fakeFirebase: FirebaseService = {
  async verifyIdToken(token: string) {
    if (token === 'phase7-admin-token') {
      return {
        uid: 'fb-phase7-super-admin',
        email: 'phase7.admin@vaishyutamilcalendar.in',
        emailVerified: true,
        claims: {},
      };
    }
    throw new Error('invalid token');
  },
  async revokeRefreshTokens() {},
  async deleteUser() {},
  async sendPushMulticast() {
    return { successCount: 0, failureCount: 0, invalidTokens: [] };
  },
};

const fakeStorage: StorageService = {
  async createSignedUploadUrl() {
    return { bucket: 'b', objectPath: 'o', uploadUrl: 'u', publicUrl: null, expiresInSeconds: 60 };
  },
  async createSignedDownloadUrl() {
    return 'u';
  },
  async deleteObject() {},
};

/** Restores 2036 rollover records back to future-staging status (VALIDATED / DRAFT) — NEVER deletes historical or staging data */
async function stage2036AsFutureRollover(db: ReturnType<typeof createPgDatabase>) {
  await db.withTransaction(async (tx) => {
    await tx.query(`UPDATE calendar_years SET status = 'VALIDATED' WHERE year = 2036 AND status = 'PUBLISHED'`);
    await tx.query(`UPDATE english_tamil_date_map SET validation_status = 'VALIDATED' WHERE calendar_year = 2036`);
    await tx.query(`UPDATE panchangam_daily SET validation_status = 'VALIDATED' WHERE date_ist BETWEEN '2036-01-01'::date AND '2036-12-31'::date`);
    await tx.query(`UPDATE chandrashtamam_daily SET validation_status = 'VALIDATED' WHERE date_ist BETWEEN '2036-01-01'::date AND '2036-12-31'::date`);
    await tx.query(`UPDATE daily_gochara_positions SET validation_status = 'VALIDATED' WHERE date_ist BETWEEN '2036-01-01'::date AND '2036-12-31'::date`);

    await tx.query(
      `UPDATE horoscope_entries SET status = 'DRAFT'
       WHERE status = 'PUBLISHED' AND (
         (period = 'monthly' AND period_start_date >= '2036-01-01'::date)
         OR (period = 'yearly' AND period_key IN ('2036', 'TAMIL-2036'))
         OR (period = 'weekly' AND period_start_date >= '2036-01-01'::date)
       )`
    );
    await tx.query(
      `UPDATE nakshatra_palan_entries SET status = 'DRAFT'
       WHERE status = 'PUBLISHED' AND (
         (period = 'monthly' AND period_start_date >= '2036-01-01'::date)
         OR (period = 'yearly' AND period_key IN ('2036', 'TAMIL-2036'))
         OR (period = 'weekly' AND period_start_date >= '2036-01-01'::date)
       )`
    );
  });
}

test('Phase 7 Full Acceptance Suite: Exact 10-Yr Active Window (2026–2035), Staged 2036 Rollover Simulation (2027→2027–2036), All-India Dynamic Location Panchangam & HEALTHY Monitor', async () => {
  const env = loadEnv({
    NODE_ENV: 'test',
    AUTH_MODE: 'firebase',
    DATABASE_URL,
    PGSSLMODE: 'disable',
    ASTROLOGY_ENGINE_URL,
    FIREBASE_PROJECT_ID: 'mithra-tamil-calender',
    INTERNAL_JOB_TOKEN: 'phase7-token',
  });
  const db = createPgDatabase(env);
  const engine = createAstrologyEngineClient(env);
  const { app } = await buildApp({ env, db, firebase: fakeFirebase, storage: fakeStorage, engine });

  let tempStaffId: string | null = null;
  try {
    const roleRes = await db.query<{ id: string }>(`SELECT id FROM staff_roles WHERE code = 'SUPER_ADMIN' LIMIT 1`);
    const staffIns = await db.query<{ id: string }>(
      `INSERT INTO staff_users (firebase_uid, name, email, role_id, status)
       VALUES ('fb-phase7-super-admin', 'Phase 7 Admin', 'phase7.admin@vaishyutamilcalendar.in', $1, 'ACTIVE')
       ON CONFLICT (email) DO UPDATE SET firebase_uid = EXCLUDED.firebase_uid, status = 'ACTIVE'
       RETURNING id`,
      [roleRes.rows[0].id]
    );
    tempStaffId = staffIns.rows[0].id;
    const adminHeaders = { authorization: 'Bearer phase7-admin-token' };

    // 1. VERIFY EXACT 10-YEAR ACTIVE PUBLISHED WINDOW FOR 2026 (2026–2035 ONLY; 2036 STAGED!)
    const pubYearsRes = await app.inject({ method: 'GET', url: '/api/v1/calendar/years' });
    assert.equal(pubYearsRes.statusCode, 200);
    const pubYears = (pubYearsRes.json().data as Array<{ year: number; status: string }>).map((r) => Number(r.year));
    assert.deepEqual(
      pubYears,
      [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035],
      'Active published calendar window for 2026 MUST be strictly 10 years: 2026–2035'
    );

    const expectedWeeks2026 = enumerateRollingWeeks(2026, 2035);
    const expectedMonths2026 = enumerateRollingMonths(2026, 2035);
    assert.equal(expectedMonths2026.length, 120);

    // Verify exact active PUBLISHED prediction counts strictly match 2026–2035 (120 months, 10 EN + 10 TA years, 523 weeks, 7 daily)
    const activePredCounts = await db.query<{
      period: string;
      calendar_system: string;
      periods: string;
      rows: string;
    }>(
      `SELECT period, calendar_system, COUNT(DISTINCT period_key)::text AS periods, COUNT(*)::text AS rows
       FROM horoscope_entries WHERE status = 'PUBLISHED' AND scope = 'GENERAL_RASI'
       GROUP BY 1,2 ORDER BY 1,2`
    );
    const byKey = Object.fromEntries(
      activePredCounts.rows.map((r) => [`${r.period}:${r.calendar_system}`, Number(r.periods)])
    );
    assert.equal(byKey['daily:ENGLISH'], 7, 'Active published daily must be exactly 7 days (current week)');
    assert.equal(byKey['monthly:ENGLISH'], 120, 'Active published monthly must be exactly 120 months (2026–2035)');
    assert.equal(byKey['weekly:ENGLISH'], expectedWeeks2026.length, 'Active published weekly must match 2026–2035');
    assert.equal(byKey['yearly:ENGLISH'], 10, 'Active published English yearly must be exactly 10 years');
    assert.equal(byKey['yearly:TAMIL'], 10, 'Active published Tamil yearly must be exactly 10 years');

    // Verify 2036 exists cleanly as future staging (VALIDATED / DRAFT) — NOT active in 2026
    const st26Res = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/rolling/status?referenceDateIst=2026-12-25',
      headers: adminHeaders,
    });
    assert.equal(st26Res.statusCode, 200);
    const st26 = st26Res.json().data;
    assert.equal(st26.overallStatus, 'HEALTHY');
    assert.equal(st26.rollingWindow.label, '2026–2035');
    assert.equal(st26.rollingWindow.nextYearToAdd, 2036);
    assert.ok(
      st26.rollingWindow.futureStagingYears.some((y: { year: number; status: string }) => y.year === 2036 && y.status === 'VALIDATED'),
      '2036 must be visible as separate VALIDATED future staging record'
    );

    // 2. SIMULATE YEAR TRANSITION TO 2027-01-01 -> ACTIVE WINDOW SHIFTS TO 2027–2036 (PRESERVING HISTORICAL 2026!)
    const calRoll = await runCalendarRollingMaintenanceJob(db, engine, {
      referenceDateIst: '2027-01-01',
      triggerSource: 'SCHEDULER',
    });
    assert.equal(calRoll.status, 'COMPLETED');
    assert.equal(calRoll.windowStartYear, 2027);
    assert.equal(calRoll.windowEndYear, 2036);
    assert.equal(calRoll.itemsFailed, 0);

    // Re-running Calendar Maintenance for 2027-01-01 MUST be 100% idempotent (0 generated, 10 skipped)
    const calRollRepeat = await runCalendarRollingMaintenanceJob(db, engine, {
      referenceDateIst: '2027-01-01',
      triggerSource: 'SCHEDULER',
    });
    assert.equal(calRollRepeat.itemsGenerated, 0);
    assert.equal(calRollRepeat.itemsSkipped, 10);

    const [yrRoll, moRoll, wkRoll] = await Promise.all([
      runYearlyRollingJob(db, engine, { referenceDateIst: '2027-01-01', triggerSource: 'SCHEDULER' }),
      runMonthlyRollingJob(db, engine, { referenceDateIst: '2027-01-01', triggerSource: 'SCHEDULER' }),
      runWeeklyRollingJob(db, engine, { referenceDateIst: '2027-01-01', triggerSource: 'SCHEDULER' }),
    ]);
    assert.equal(yrRoll.itemsFailed, 0);
    assert.equal(moRoll.itemsFailed, 0);
    assert.equal(wkRoll.itemsFailed, 0);

    const st27Res = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/rolling/status?referenceDateIst=2027-01-01',
      headers: adminHeaders,
    });
    const st27 = st27Res.json().data;
    assert.equal(st27.rollingWindow.label, '2027–2036');
    assert.equal(st27.rollingWindow.nextYearToAdd, 2037);
    assert.equal(st27.rollingWindow.historicalYearsPreserved, 1, 'Historical 2026 must remain preserved');
    assert.equal(st27.calendarStatus.readyYears, 10);
    assert.equal(st27.predictionStatus.yearly.readyEnglishYears, 10);
    assert.equal(st27.predictionStatus.yearly.readyTamilYears, 10);
    assert.equal(st27.predictionStatus.monthly.readyMonths, 120);
    assert.equal(st27.predictionStatus.weekly.complete, true);

    // Verify leap year 2036 has 366 days & historical 2026 still has 365 days
    const check26And36 = await db.query<{ year: number; day_cnt: number }>(
      `SELECT calendar_year AS year, COUNT(*)::int AS day_cnt FROM calendar_days
       WHERE calendar_year IN (2026, 2036) GROUP BY 1 ORDER BY 1`
    );
    assert.equal(Number(check26And36.rows[0].day_cnt), 365);
    assert.equal(Number(check26And36.rows[1].day_cnt), isLeapYear(2036) ? 366 : 365);

    // 3. ALL-INDIA DYNAMIC LOCATION VERIFICATION (ON 2028-04-14 WHERE ONLY POLLACHI IS PRE-STORED IN DB!)
    // Proves GPS & manual Indian cities dynamically calculate using their actual coordinates & NEVER return Pollachi's pre-generated timings!
    const [pollachiRes, karurRes, kolkataRes, mumbaiRes, delhiGpsRes] = await Promise.all([
      app.inject({ method: 'GET', url: '/api/v1/panchangam/daily?date=2028-04-14&locationId=pollachi' }),
      app.inject({ method: 'GET', url: '/api/v1/panchangam/daily?date=2028-04-14&locationId=karur' }),
      app.inject({ method: 'GET', url: '/api/v1/panchangam/daily?date=2028-04-14&locationId=kolkata' }),
      app.inject({ method: 'GET', url: '/api/v1/panchangam/daily?date=2028-04-14&locationId=mumbai' }),
      app.inject({
        method: 'GET',
        url: '/api/v1/panchangam/daily?date=2028-04-14&locationId=gps-28.6139-77.2090&lat=28.6139&lon=77.2090&timezone=Asia/Kolkata',
      }),
    ]);

    for (const r of [pollachiRes, karurRes, kolkataRes, mumbaiRes, delhiGpsRes]) {
      assert.equal(r.statusCode, 200);
      assert.equal(r.json().data.available, true);
    }

    const pPol = pollachiRes.json().data;
    const pKar = karurRes.json().data;
    const pKol = kolkataRes.json().data;
    const pMum = mumbaiRes.json().data;
    const pDel = delhiGpsRes.json().data;

    // Coordinates match actual selected locations (NOT Pollachi!)
    assert.ok(Math.abs(pKar.location.latitude - 10.9601) < 0.05);
    assert.ok(Math.abs(pKol.location.longitude - 88.3639) < 0.1);
    assert.ok(Math.abs(pMum.location.longitude - 72.8777) < 0.1);
    assert.ok(Math.abs(pDel.location.latitude - 28.6139) < 0.01);

    // Astronomical sunrise/sunset & Rahu Kalam MUST differ across East/West/North/South India!
    assert.notEqual(pKol.panchangam.sunrise, pPol.panchangam.sunrise, 'Kolkata sunrise (~45m earlier) must NEVER match Pollachi');
    assert.notEqual(pMum.panchangam.sunrise, pPol.panchangam.sunrise, 'Mumbai sunrise must NEVER match Pollachi');
    assert.notEqual(pDel.panchangam.sunrise, pPol.panchangam.sunrise, 'Delhi GPS sunrise must NEVER match Pollachi');
    assert.notEqual(pKar.panchangam.sunrise, pPol.panchangam.sunrise, 'Karur sunrise (~4m earlier) must dynamically differ from Pollachi');
    assert.notEqual(pKol.panchangam.rahu_kalam, pPol.panchangam.rahu_kalam, 'Kolkata Rahu Kalam must reflect local sunrise/sunset');

    // 4. LIFETIME ON-DEMAND BEYOND 10-YEAR WINDOW (YEAR 2042)
    const cal2042 = await app.inject({ method: 'GET', url: '/api/v1/calendar/month?year=2042&month=4' });
    assert.equal(cal2042.statusCode, 200);
    assert.equal(cal2042.json().data.available, true);
    assert.equal(cal2042.json().data.sourceType, 'LIVE_ENGINE_ON_DEMAND');
  } finally {
    // Always restore 2036 back to future staging (VALIDATED / DRAFT) so local dev DB stays strictly on active 2026–2035 window!
    await stage2036AsFutureRollover(db).catch(() => {});
    await runValidationHealthAuditJob(db, engine, {
      referenceDateIst: '2026-12-25',
      triggerSource: 'SCHEDULER',
    }).catch(() => {});
    if (tempStaffId) {
      await db.query(`DELETE FROM admin_audit_logs WHERE staff_id = $1`, [tempStaffId]).catch(() => {});
      await db.query(`DELETE FROM staff_users WHERE id = $1`, [tempStaffId]).catch(() => {});
    }
    await app.close();
    await db.close();
  }
});
