import assert from 'node:assert/strict';
import test from 'node:test';
import pg from 'pg';
import { buildApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import { createPgDatabase } from '../dist/db/pool.js';
import { createAstrologyEngineClient } from '../dist/services/astrologyEngine.js';
import { JOB_ADVISORY_LOCKS } from '../dist/services/rollingScheduler.js';
import type { FirebaseService } from '../src/services/firebase.js';
import type { StorageService } from '../src/services/gcs.js';

const DATABASE_URL =
  process.env.DATABASE_URL || 'postgresql://postgres:vaishyu_local_dev@127.0.0.1:5432/vaishyu_calendar';
const ASTROLOGY_ENGINE_URL = process.env.ASTROLOGY_ENGINE_URL || 'http://127.0.0.1:8090';
const INTERNAL_TOKEN = 'phase-b-rolling-test-token-2026';

const fakeFirebase: FirebaseService = {
  async verifyIdToken(token: string) {
    if (token === 'admin-phase-b-token') {
      return {
        uid: 'fb-phase-b-super-admin',
        email: 'phaseb-admin@vaishyutamilcalendar.in',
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

test('Phase B: 6-Job Rolling Scheduler — 7-Day Current Week Daily Rule, Idempotency, Advisory Lock, Override Protection, Retry & Admin Monitoring', async () => {
  const env = loadEnv({
    NODE_ENV: 'test',
    AUTH_MODE: 'firebase',
    DATABASE_URL,
    PGSSLMODE: 'disable',
    ASTROLOGY_ENGINE_URL,
    FIREBASE_PROJECT_ID: 'mithra-tamil-calender',
    INTERNAL_JOB_TOKEN: INTERNAL_TOKEN,
  });
  const db = createPgDatabase(env);
  const engine = createAstrologyEngineClient(env);
  const { app } = await buildApp({ env, db, firebase: fakeFirebase, storage: fakeStorage, engine });

  // Provision temporary SUPER_ADMIN staff user for Admin RBAC tests
  let tempStaffId: string | null = null;
  try {
    const roleRes = await db.query<{ id: string }>(`SELECT id FROM staff_roles WHERE code = 'SUPER_ADMIN' LIMIT 1`);
    const staffIns = await db.query<{ id: string }>(
      `INSERT INTO staff_users (firebase_uid, name, email, role_id, status)
       VALUES ('fb-phase-b-super-admin', 'Phase B Admin', 'phaseb-admin@vaishyutamilcalendar.in', $1, 'ACTIVE')
       ON CONFLICT (email) DO UPDATE SET firebase_uid = EXCLUDED.firebase_uid, status = 'ACTIVE'
       RETURNING id`,
      [roleRes.rows[0].id]
    );
    tempStaffId = staffIns.rows[0].id;

    // Clean any test future daily rows after 2026-12-27 so assertion is strict
    await db.query(`DELETE FROM horoscope_entries WHERE period = 'daily' AND period_start_date > '2026-12-27'::date`);
    await db.query(`DELETE FROM nakshatra_palan_entries WHERE period = 'daily' AND period_start_date > '2026-12-27'::date`);

    // 1. Auth guard check on internal rolling job endpoint
    const unauthJob = await app.inject({
      method: 'POST',
      url: '/internal/jobs/rolling/daily-predictions',
      payload: { referenceDateIst: '2026-12-25' },
    });
    assert.equal(unauthJob.statusCode, 401);

    // 2. Job 1: Daily Prediction Maintenance for referenceDateIst = 2026-12-25 (exact Mon 2026-12-21 .. Sun 2026-12-27)
    const dailyRun1 = await app.inject({
      method: 'POST',
      url: '/internal/jobs/rolling/daily-predictions',
      headers: { 'x-internal-job-token': INTERNAL_TOKEN },
      payload: { referenceDateIst: '2026-12-25' },
    });
    assert.equal(dailyRun1.statusCode, 200);
    const d1 = dailyRun1.json().data;
    assert.equal(d1.status, 'COMPLETED');
    assert.equal(d1.itemsChecked, 7);
    assert.equal(d1.itemsGenerated + d1.itemsSkipped, 7);
    assert.equal(d1.itemsFailed, 0);
    assert.equal(d1.summary.weekStart, '2026-12-21');
    assert.equal(d1.summary.weekEnd, '2026-12-27');
    assert.equal(d1.summary.futureWeeksPreGenerated, 0);

    // Verify all 7 days have 12 Rasis + 27 Nakshatras and ZERO future-week daily predictions exist!
    const countWeekRasi = await db.query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM horoscope_entries
       WHERE period = 'daily' AND status = 'PUBLISHED' AND period_start_date BETWEEN '2026-12-21'::date AND '2026-12-27'::date`
    );
    assert.equal(Number(countWeekRasi.rows[0].cnt), 7 * 12);

    const countWeekNak = await db.query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM nakshatra_palan_entries
       WHERE period = 'daily' AND status = 'PUBLISHED' AND period_start_date BETWEEN '2026-12-21'::date AND '2026-12-27'::date`
    );
    assert.equal(Number(countWeekNak.rows[0].cnt), 7 * 27);

    const futureDaily = await db.query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM horoscope_entries WHERE period = 'daily' AND period_start_date > '2026-12-27'::date`
    );
    assert.equal(Number(futureDaily.rows[0].cnt), 0);

    // 3. Re-running Job 1 immediately must be 100% idempotent (0 generated, 7 skipped!)
    const dailyRun2 = await app.inject({
      method: 'POST',
      url: '/internal/jobs/rolling/daily-predictions',
      headers: { 'x-internal-job-token': INTERNAL_TOKEN },
      payload: { referenceDateIst: '2026-12-25' },
    });
    assert.equal(dailyRun2.statusCode, 200);
    const d2 = dailyRun2.json().data;
    assert.equal(d2.itemsGenerated, 0);
    assert.equal(d2.itemsSkipped, 7);

    // 4. Manual Override Lock Protection during forced regeneration
    const customGeneral = { ta: 'நிர்வாகி திருத்திய சிறப்புப் பலன்', en: 'Admin curated manual override text' };
    await db.query(
      `UPDATE horoscope_entries
       SET is_manual_override = TRUE, generation_source = 'MANUAL_ADMIN', general = $1::jsonb
       WHERE rasi_code = 1 AND period = 'daily' AND period_key = '2026-12-25' AND calendar_system = 'ENGLISH'`,
      [JSON.stringify(customGeneral)]
    );
    const dailyForce = await app.inject({
      method: 'POST',
      url: '/internal/jobs/rolling/daily-predictions',
      headers: { 'x-internal-job-token': INTERNAL_TOKEN },
      payload: { referenceDateIst: '2026-12-25', forceRegenerate: true },
    });
    assert.equal(dailyForce.statusCode, 200);
    assert.ok(Number(dailyForce.json().data.summary.overridesPreserved) >= 1);

    const afterForce = await db.query<{ general: Record<string, string>; is_manual_override: boolean }>(
      `SELECT general, is_manual_override FROM horoscope_entries
       WHERE rasi_code = 1 AND period = 'daily' AND period_key = '2026-12-25' AND calendar_system = 'ENGLISH'`
    );
    assert.equal(afterForce.rows[0].is_manual_override, true);
    assert.equal(afterForce.rows[0].general.en, customGeneral.en);

    // Restore Mesham 2026-12-25 back to non-override state cleanly
    await db.query(
      `UPDATE horoscope_entries SET is_manual_override = FALSE, generation_source = 'AUTO_RULES'
       WHERE rasi_code = 1 AND period = 'daily' AND period_key = '2026-12-25' AND calendar_system = 'ENGLISH'`
    );

    // 5. PostgreSQL Advisory Lock Concurrency Protection (SKIPPED_LOCKED when another worker holds lock)
    const lockClient = new pg.Client({ connectionString: DATABASE_URL });
    await lockClient.connect();
    try {
      const held = await lockClient.query<{ locked: boolean }>(
        'SELECT pg_try_advisory_lock($1::bigint) AS locked',
        [JOB_ADVISORY_LOCKS.DAILY_PREDICTION]
      );
      assert.equal(held.rows[0].locked, true);

      const blockedRun = await app.inject({
        method: 'POST',
        url: '/internal/jobs/rolling/daily-predictions',
        headers: { 'x-internal-job-token': INTERNAL_TOKEN },
        payload: { referenceDateIst: '2026-12-25' },
      });
      assert.equal(blockedRun.statusCode, 200);
      assert.equal(blockedRun.json().data.status, 'SKIPPED_LOCKED');
      assert.equal(blockedRun.json().data.skippedLocked, true);
    } finally {
      await lockClient.query('SELECT pg_advisory_unlock($1::bigint)', [JOB_ADVISORY_LOCKS.DAILY_PREDICTION]).catch(() => {});
      await lockClient.end();
    }

    // 6. Batched Weekly (2 weeks), Monthly (2 months), Yearly (2026 EN + TA) rolling jobs
    const [wRes, mRes, yRes] = await Promise.all([
      app.inject({
        method: 'POST',
        url: '/internal/jobs/rolling/weekly-predictions',
        headers: { 'x-internal-job-token': INTERNAL_TOKEN },
        payload: { referenceDateIst: '2026-12-25', onlyYears: [2026], maxItems: 2 },
      }),
      app.inject({
        method: 'POST',
        url: '/internal/jobs/rolling/monthly-predictions',
        headers: { 'x-internal-job-token': INTERNAL_TOKEN },
        payload: { referenceDateIst: '2026-12-25', onlyYears: [2026], maxItems: 2 },
      }),
      app.inject({
        method: 'POST',
        url: '/internal/jobs/rolling/yearly-predictions',
        headers: { 'x-internal-job-token': INTERNAL_TOKEN },
        payload: { referenceDateIst: '2026-12-25', onlyYears: [2026] },
      }),
    ]);
    assert.equal(wRes.statusCode, 200);
    assert.equal(mRes.statusCode, 200);
    assert.equal(yRes.statusCode, 200);
    assert.equal(wRes.json().data.itemsFailed, 0);
    assert.equal(mRes.json().data.itemsFailed, 0);
    assert.equal(yRes.json().data.itemsFailed, 0);

    // 7. Job 6: Validation Audit + Failed-Run Retry
    const auditRes = await app.inject({
      method: 'POST',
      url: '/internal/jobs/rolling/validation-audit',
      headers: { 'x-internal-job-token': INTERNAL_TOKEN },
      payload: { referenceDateIst: '2026-12-25' },
    });
    assert.equal(auditRes.statusCode, 200);
    assert.equal(auditRes.json().data.status, 'COMPLETED');

    const failedIns = await db.query<{ id: string }>(
      `INSERT INTO rolling_maintenance_runs
         (job_type, trigger_source, reference_date_ist, window_start_year, window_end_year, status, attempt_count, error_message)
       VALUES ('VALIDATION_AUDIT', 'SCHEDULER', '2026-12-25'::date, 2026, 2035, 'FAILED', 1, 'Simulated transient network error')
       RETURNING id`
    );
    const retryRes = await app.inject({
      method: 'POST',
      url: `/internal/jobs/rolling/retry/${failedIns.rows[0].id}`,
      headers: { 'x-internal-job-token': INTERNAL_TOKEN },
    });
    assert.equal(retryRes.statusCode, 200);
    assert.equal(retryRes.json().data.status, 'COMPLETED');

    // 8. Admin Monitoring Endpoint RBAC & Data Completeness
    const unauthStatus = await app.inject({ method: 'GET', url: '/api/v1/admin/rolling/status' });
    assert.equal(unauthStatus.statusCode, 401);

    const statusRes = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/rolling/status?referenceDateIst=2026-12-25',
      headers: { authorization: 'Bearer admin-phase-b-token' },
    });
    assert.equal(statusRes.statusCode, 200);
    const st = statusRes.json().data;
    assert.equal(st.rollingWindow.startYear, 2026);
    assert.equal(st.rollingWindow.endYear, 2035);
    assert.equal(st.rollingWindow.nextYearToAdd, 2036);
    assert.equal(st.predictionStatus.daily.readyDays, 7);
    assert.equal(st.predictionStatus.daily.expectedDays, 7);
    assert.equal(st.predictionStatus.daily.futureDaysOutsideCurrentWeek, 0);
    assert.equal(st.coverage.rasiReady, 12);
    assert.equal(st.coverage.nakshatraReady, 27);
    assert.ok(st.latestAudit);

    // Clean up simulated failed run
    await db.query(`DELETE FROM rolling_maintenance_runs WHERE id = $1`, [failedIns.rows[0].id]);
  } finally {
    if (tempStaffId) {
      await db.query(`DELETE FROM admin_audit_logs WHERE staff_id = $1`, [tempStaffId]).catch(() => {});
      await db.query(`DELETE FROM staff_users WHERE id = $1`, [tempStaffId]).catch(() => {});
    }
    await app.close();
    await db.close();
  }
});
