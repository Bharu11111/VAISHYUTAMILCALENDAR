import assert from 'node:assert/strict';
import test from 'node:test';
import { buildApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import { createPgDatabase } from '../dist/db/pool.js';
import { createAstrologyEngineClient } from '../dist/services/astrologyEngine.js';
import type { FirebaseService } from '../src/services/firebase.js';
import type { StorageService } from '../src/services/gcs.js';

const DATABASE_URL =
  process.env.DATABASE_URL || 'postgresql://postgres:vaishyu_local_dev@127.0.0.1:5432/vaishyu_calendar';
const ASTROLOGY_ENGINE_URL = process.env.ASTROLOGY_ENGINE_URL || 'http://127.0.0.1:8090';

const fakeFirebase: FirebaseService = {
  async verifyIdToken() {
    throw new Error('not used in public phase A tests');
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

test('Phase A1: Migration 0011 schema, configurable rolling window defaults, and existing 2026–2027 preservation', async () => {
  const env = loadEnv({
    NODE_ENV: 'test',
    AUTH_MODE: 'firebase',
    DATABASE_URL,
    PGSSLMODE: 'disable',
    ASTROLOGY_ENGINE_URL,
    FIREBASE_PROJECT_ID: 'mithra-tamil-calender',
    INTERNAL_JOB_TOKEN: '',
  });
  const db = createPgDatabase(env);
  try {
    const s = await db.query<{
      rolling_window_years: number;
      allow_lifetime_on_demand_calendar: boolean;
      rolling_scheduler_config: Record<string, unknown>;
    }>(
      `SELECT rolling_window_years, allow_lifetime_on_demand_calendar, rolling_scheduler_config
       FROM system_settings WHERE id = 1`
    );
    assert.equal(Number(s.rows[0].rolling_window_years), 10);
    assert.equal(Boolean(s.rows[0].allow_lifetime_on_demand_calendar), true);
    assert.equal(s.rows[0].rolling_scheduler_config.timezone, 'Asia/Kolkata');

    // Verify new audit tables exist & existing 2026-2027 calendar_days are 100% preserved
    const tables = await db.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public'
         AND table_name IN ('rolling_maintenance_runs', 'rolling_validation_audits')
       ORDER BY table_name`
    );
    assert.deepEqual(
      tables.rows.map((r) => r.table_name),
      ['rolling_maintenance_runs', 'rolling_validation_audits']
    );

    const existingDays = await db.query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM calendar_days WHERE calendar_year IN (2026, 2027)`
    );
    assert.equal(Number(existingDays.rows[0].cnt), 730);
  } finally {
    await db.close();
  }
});

test('Phase A2: Bootstrap exposes rollingWindow metadata & Calendar supports lifetime on-demand DE440s calculation beyond 10 years (2040 & leap year 2028)', async () => {
  const env = loadEnv({
    NODE_ENV: 'test',
    AUTH_MODE: 'firebase',
    DATABASE_URL,
    PGSSLMODE: 'disable',
    ASTROLOGY_ENGINE_URL,
    FIREBASE_PROJECT_ID: 'mithra-tamil-calender',
    INTERNAL_JOB_TOKEN: '',
  });
  const db = createPgDatabase(env);
  const engine = createAstrologyEngineClient(env);
  const { app } = await buildApp({ env, db, firebase: fakeFirebase, storage: fakeStorage, engine });

  try {
    // 1. Bootstrap rollingWindow
    const bootRes = await app.inject({ method: 'GET', url: '/api/v1/public/bootstrap' });
    assert.equal(bootRes.statusCode, 200);
    const boot = bootRes.json().data;
    assert.equal(boot.rollingWindow.windowSize, 10);
    assert.equal(boot.rollingWindow.endYear - boot.rollingWindow.startYear + 1, 10);
    assert.equal(boot.rollingWindow.nextYearToAdd, boot.rollingWindow.endYear + 1);
    assert.equal(boot.rollingWindow.allowLifetimeOnDemandCalendar, true);

    // 2. Lifetime beyond-10-year month (April 2040 — Tamil New Year month!)
    const month2040 = await app.inject({ method: 'GET', url: '/api/v1/calendar/month?year=2040&month=4' });
    assert.equal(month2040.statusCode, 200);
    const m40 = month2040.json().data;
    assert.equal(m40.available, true);
    assert.equal(m40.sourceType, 'LIVE_ENGINE_ON_DEMAND');
    assert.equal(m40.days.length, 30);
    const chithirai1 = m40.days.find(
      (d: Record<string, unknown>) =>
        Number(d.tamil_date) === 1 && (d.tamil_month as Record<string, string>)?.en === 'Chithirai'
    );
    assert.ok(chithirai1, 'Expected Chithirai 1 Tamil New Year transition in April 2040');

    // 3. Leap year February 2028 must return 29 days cleanly!
    const feb2028 = await app.inject({ method: 'GET', url: '/api/v1/calendar/month?year=2028&month=2' });
    assert.equal(feb2028.statusCode, 200);
    const f28 = feb2028.json().data;
    assert.equal(f28.available, true);
    assert.equal(f28.days.length, 29);

    // 4. Lifetime beyond-10-year daily bundle (2040-04-14) with Panchangam + 9-planet Gochara!
    const day2040 = await app.inject({
      method: 'GET',
      url: '/api/v1/calendar/day/2040-04-14?locationId=pollachi',
    });
    assert.equal(day2040.statusCode, 200);
    const d40 = day2040.json().data;
    assert.equal(d40.available, true);
    assert.equal(d40.sourceType, 'LIVE_ENGINE_ON_DEMAND');
    assert.ok(d40.panchangam?.sunrise && d40.panchangam?.sunset);
    assert.equal(d40.gochara.available, true);
    assert.equal(d40.gochara.positions.length, 9);

    // 5. On-demand Tamil date conversion for 2040-04-14
    const conv = await app.inject({ method: 'GET', url: '/api/v1/calendar/convert/to-tamil?date=2040-04-14' });
    assert.equal(conv.statusCode, 200);
    const cv = conv.json().data;
    assert.equal(cv.available, true);
    assert.equal(cv.sourceType, 'LIVE_ENGINE_ON_DEMAND');
    assert.ok(cv.mapping.tamil_month_ta);

    // 6. Validate stored 2026 & 2027 years via engine validator
    const v2026 = await engine.validateYear({ year: 2026 });
    const v2027 = await engine.validateYear({ year: 2027 });
    assert.equal(v2026.valid, true, `2026 validation errors: ${JSON.stringify(v2026.errors)}`);
    assert.equal(v2027.valid, true, `2027 validation errors: ${JSON.stringify(v2027.errors)}`);
    assert.equal(v2026.actualDays, 365);
    assert.equal(v2027.actualDays, 365);

    // 7. Verify English ordinal fix (zero "1th", "2th", or "3th" in generated predictions)
    const predDaily = await engine.generatePredictions({ period: 'daily', targetDate: '2026-12-25' });
    const rawJson = JSON.stringify(predDaily);
    assert.equal(/\b(1th|2th|3th)\b/.test(rawJson), false, 'Found malformed English ordinal (1th/2th/3th) in prediction output');
  } finally {
    await app.close();
    await db.close();
  }
});
