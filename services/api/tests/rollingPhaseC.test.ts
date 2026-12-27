import assert from 'node:assert/strict';
import test from 'node:test';
import { buildApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import { createPgDatabase } from '../dist/db/pool.js';
import { createAstrologyEngineClient } from '../dist/services/astrologyEngine.js';
import { todayIstDate } from '../dist/utils/http.js';
import { addUtcDays, computeCurrentTamilYearKeyIst, getCurrentWeekDatesIst } from '../dist/services/rollingScheduler.js';
import type { FirebaseService } from '../src/services/firebase.js';
import type { StorageService } from '../src/services/gcs.js';

const DATABASE_URL =
  process.env.DATABASE_URL || 'postgresql://postgres:vaishyu_local_dev@127.0.0.1:5432/vaishyu_calendar';
const ASTROLOGY_ENGINE_URL = process.env.ASTROLOGY_ENGINE_URL || 'http://127.0.0.1:8090';

const fakeFirebase: FirebaseService = {
  async verifyIdToken() {
    throw new Error('not used in public phase C test');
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

test('Phase C: Current-Period-Only Public Prediction Enforcement (Daily/Weekly/Monthly/Yearly EN+TA) & Unrestricted Future Calendar/Panchangam', async () => {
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
    const today = todayIstDate();
    const tomorrow = addUtcDays(today, 1);
    const yesterday = addUtcDays(today, -1);
    const curWeek = getCurrentWeekDatesIst(today);
    const nextWeekKey = getCurrentWeekDatesIst(addUtcDays(today, 7)).weekKey;
    const prevWeekKey = getCurrentWeekDatesIst(addUtcDays(today, -7)).weekKey;
    const curYear = Number(today.slice(0, 4));
    const curMonth = Number(today.slice(5, 7));
    const nextMonthKey =
      curMonth === 12 ? `${curYear + 1}-01` : `${curYear}-${String(curMonth + 1).padStart(2, '0')}`;
    const nextYearKey = String(curYear + 1);
    const prevYearKey = String(curYear - 1);
    const curTamilYearKey = computeCurrentTamilYearKeyIst(today);
    const nextTamilYearKey = `TAMIL-${Number(curTamilYearKey.replace('TAMIL-', '')) + 1}`;

    // 1. Omitted periodKey automatically serves CURRENT IST period (200 OK) for ALL 4 horizons
    for (const ep of ['/api/v1/rasi-palan', '/api/v1/nakshatra-palan']) {
      for (const period of ['daily', 'weekly', 'monthly', 'yearly']) {
        const res = await app.inject({ method: 'GET', url: `${ep}?period=${period}` });
        assert.equal(res.statusCode, 200, `${ep}?period=${period} failed: ${res.body}`);
        const d = res.json().data;
        assert.equal(d.accessPolicy, 'CURRENT_PERIOD_ONLY');
        assert.ok(d.currentPeriodWindow?.startDate && d.currentPeriodWindow?.endDate);
      }
      // Tamil Yearly current year allowed
      const taYr = await app.inject({ method: 'GET', url: `${ep}?period=yearly&calendarSystem=TAMIL` });
      assert.equal(taYr.statusCode, 200);
      assert.equal(taYr.json().data.periodKey, curTamilYearKey);
    }

    // 2. Daily current day returns 12 Rasis & 27 Nakshatras
    const todayRasi = await app.inject({ method: 'GET', url: `/api/v1/rasi-palan?period=daily&periodKey=${today}` });
    assert.equal(todayRasi.statusCode, 200);
    assert.equal(todayRasi.json().data.items.length, 12);

    const todayNak = await app.inject({ method: 'GET', url: `/api/v1/nakshatra-palan?period=daily&periodKey=${today}` });
    assert.equal(todayNak.statusCode, 200);
    assert.equal(todayNak.json().data.items.length, 27);

    // 3. BLOCK tomorrow & yesterday on Daily Rasi & Nakshatra (HTTP 403 PREDICTION_PERIOD_RESTRICTED)
    for (const ep of ['/api/v1/rasi-palan', '/api/v1/nakshatra-palan']) {
      for (const blockedDate of [tomorrow, yesterday]) {
        const res = await app.inject({ method: 'GET', url: `${ep}?period=daily&periodKey=${blockedDate}` });
        assert.equal(res.statusCode, 403, `Expected 403 for ${ep} daily ${blockedDate}`);
        assert.equal(res.json().error.code, 'PREDICTION_PERIOD_RESTRICTED');
        assert.ok(res.json().error.details?.ta, 'Must provide Tamil restriction message');
      }
    }

    // 4. BLOCK future & past weeks on Weekly Rasi & Nakshatra (allow current Mon-Sun week)
    const curWkOk = await app.inject({ method: 'GET', url: `/api/v1/rasi-palan?period=weekly&periodKey=${curWeek.weekKey}` });
    assert.equal(curWkOk.statusCode, 200);
    for (const badWk of [nextWeekKey, prevWeekKey]) {
      const r1 = await app.inject({ method: 'GET', url: `/api/v1/rasi-palan?period=weekly&periodKey=${badWk}` });
      const r2 = await app.inject({ method: 'GET', url: `/api/v1/nakshatra-palan?period=weekly&periodKey=${badWk}` });
      assert.equal(r1.statusCode, 403);
      assert.equal(r2.statusCode, 403);
      assert.equal(r1.json().error.code, 'PREDICTION_PERIOD_RESTRICTED');
    }

    // 5. BLOCK future month on Monthly Rasi & Nakshatra
    const badMo1 = await app.inject({ method: 'GET', url: `/api/v1/rasi-palan?period=monthly&periodKey=${nextMonthKey}` });
    const badMo2 = await app.inject({ method: 'GET', url: `/api/v1/nakshatra-palan?period=monthly&periodKey=${nextMonthKey}` });
    assert.equal(badMo1.statusCode, 403);
    assert.equal(badMo2.statusCode, 403);

    // 6. BLOCK future & past years on Yearly (English & Tamil) Rasi & Nakshatra
    for (const url of [
      `/api/v1/rasi-palan?period=yearly&periodKey=${nextYearKey}&calendarSystem=ENGLISH`,
      `/api/v1/rasi-palan?period=yearly&periodKey=${prevYearKey}&calendarSystem=ENGLISH`,
      `/api/v1/rasi-palan?period=yearly&periodKey=${nextTamilYearKey}&calendarSystem=TAMIL`,
      `/api/v1/nakshatra-palan?period=yearly&periodKey=${nextYearKey}&calendarSystem=ENGLISH`,
    ]) {
      const r = await app.inject({ method: 'GET', url });
      assert.equal(r.statusCode, 403, `Expected 403 for ${url}`);
      assert.equal(r.json().error.code, 'PREDICTION_PERIOD_RESTRICTED');
    }

    // 7. CONFIRM Calendar & Panchangam future browsing remains 100% UNRESTRICTED (2027 & lifetime 2038!)
    const cal2027 = await app.inject({ method: 'GET', url: '/api/v1/calendar/month?year=2027&month=1' });
    assert.equal(cal2027.statusCode, 200);
    assert.equal(cal2027.json().data.available, true);

    const cal2038 = await app.inject({ method: 'GET', url: '/api/v1/calendar/month?year=2038&month=4' });
    assert.equal(cal2038.statusCode, 200);
    assert.equal(cal2038.json().data.available, true);
    assert.equal(cal2038.json().data.sourceType, 'LIVE_ENGINE_ON_DEMAND');

    const pan2038 = await app.inject({ method: 'GET', url: '/api/v1/panchangam/daily?date=2038-04-14&locationId=pollachi' });
    assert.equal(pan2038.statusCode, 200);
    assert.equal(pan2038.json().data.available, true);
  } finally {
    await app.close();
    await db.close();
  }
});
