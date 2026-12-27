import test from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../dist/app.js';
import { createPgDatabase } from '../dist/db/pool.js';
import { loadEnv } from '../dist/config/env.js';
import { createAstrologyEngineClient } from '../dist/services/astrologyEngine.js';

const LIVE_PG_URL = process.env.TEST_DATABASE_URL?.trim();
const LIVE_ENGINE_URL = process.env.TEST_ASTROLOGY_ENGINE_URL?.trim() || 'http://127.0.0.1:8090';

test(
  'Stage 2 Automated Predictions: Daily/Weekly/Monthly/Yearly (EN+TA), Idempotency, Manual Override Lock, Publish/Unpublish, Rollback & Job Retry',
  { skip: !LIVE_PG_URL ? 'Set TEST_DATABASE_URL to run live PostgreSQL + DE440s prediction tests' : false },
  async () => {
    const baseEnv = loadEnv({
      NODE_ENV: 'test',
      DATABASE_URL: LIVE_PG_URL,
      ASTROLOGY_ENGINE_URL: LIVE_ENGINE_URL,
      PGSSLMODE: 'disable',
      INTERNAL_JOB_TOKEN: 'stage2-job-secret-2026',
    });

    const db = createPgDatabase(baseEnv);
    const engine = createAstrologyEngineClient(baseEnv);

    // Ensure astrology engine daemon is reachable
    const engHealth = await engine.health();
    assert.equal(engHealth.ok, true, 'Astrology engine daemon must be running on TEST_ASTROLOGY_ENGINE_URL');

    // Provision temporary Super Admin staff user for RBAC-authenticated Admin API tests (cleaned up in finally)
    const roleRes = await db.query<{ id: string }>(`SELECT id FROM staff_roles WHERE code = 'SUPER_ADMIN'`);
    assert.ok(roleRes.rows[0], 'Expected seeded SUPER_ADMIN role in staff_roles');
    const adminUid = 'fb_stage2_pred_test_admin_001';
    const adminEmail = 'stage2.pred.admin@vaishyutamilcalendar.in';
    await db.query(
      `INSERT INTO staff_users (firebase_uid, name, email, role_id, status)
       VALUES ($1, 'Stage 2 Pred Admin', $2, $3, 'ACTIVE')
       ON CONFLICT (email) DO UPDATE SET firebase_uid = EXCLUDED.firebase_uid, status = 'ACTIVE'`,
      [adminUid, adminEmail, roleRes.rows[0].id]
    );

    const fakeFirebase = {
      verifyIdToken: async (token: string) => {
        if (token === 'valid-admin-token') {
          return { uid: adminUid, email: adminEmail, emailVerified: true, claims: {} };
        }
        throw new Error('INVALID_TOKEN');
      },
      revokeRefreshTokens: async () => {},
      deleteUser: async () => {},
      sendPushMulticast: async () => ({ successCount: 0, failureCount: 0, invalidTokens: [] }),
    };

    const fakeStorage = {
      createSignedUploadUrl: async () => ({
        bucket: 'vaishyu-local',
        objectPath: 'test/file',
        uploadUrl: 'https://storage.googleapis.com/local',
        publicUrl: null,
        expiresInSeconds: 600,
      }),
      createSignedDownloadUrl: async () => 'https://storage.googleapis.com/local',
      deleteObject: async () => {},
    };

    const { app } = await buildApp({ env: baseEnv, db, firebase: fakeFirebase, storage: fakeStorage, engine });
    const jobHeaders = { 'x-internal-job-token': 'stage2-job-secret-2026' };
    const adminHeaders = { authorization: 'Bearer valid-admin-token' };

    try {
      // 0. Baseline existing calendar/panchangam/gochara row counts (must remain untouched!)
      const beforeCounts = await db.query<{ tbl: string; cnt: string }>(
        `SELECT 'calendar_days' AS tbl, COUNT(*)::text AS cnt FROM calendar_days
         UNION ALL SELECT 'panchangam_daily', COUNT(*)::text FROM panchangam_daily
         UNION ALL SELECT 'daily_gochara_positions', COUNT(*)::text FROM daily_gochara_positions`
      );
      const beforeMap = Object.fromEntries(beforeCounts.rows.map((r) => [r.tbl, Number(r.cnt)]));

      // 1. Auth guard check on internal prediction scheduler job
      const unauthJob = await app.inject({
        method: 'POST',
        url: '/internal/jobs/generate-predictions/daily',
        payload: { targetDate: '2026-12-25' },
      });
      assert.equal(unauthJob.statusCode, 401);

      // 2. Generate Daily Predictions (2026-12-25 and 2026-12-26) via Scheduler Job
      const d1Res = await app.inject({
        method: 'POST',
        url: '/internal/jobs/generate-predictions/daily',
        headers: jobHeaders,
        payload: { targetDate: '2026-12-25', autoPublish: true },
      });
      assert.equal(d1Res.statusCode, 200, d1Res.body);
      const d1 = d1Res.json().data;
      assert.equal(d1.status, 'COMPLETED');
      assert.equal(d1.rasiGeneratedCount, 12);
      assert.equal(d1.nakshatraGeneratedCount, 27);
      assert.equal(d1.rulesVersion, '2.0.0-parashari-gochara');

      const d2Res = await app.inject({
        method: 'POST',
        url: '/internal/jobs/generate-predictions/daily',
        headers: jobHeaders,
        payload: { targetDate: '2026-12-26', autoPublish: true },
      });
      assert.equal(d2Res.statusCode, 200);
      assert.equal(d2Res.json().data.rasiGeneratedCount, 12);
      assert.equal(d2Res.json().data.nakshatraGeneratedCount, 27);

      // Verify Public API returns all 12 Rasis & 27 Nakshatras for TODAY, blocks tomorrow (403), while Admin API sees both dates & confirms dynamic change
      const pubRasi1 = await app.inject({ method: 'GET', url: '/api/v1/rasi-palan?period=daily&periodKey=2026-12-25' });
      const pubRasiBlocked = await app.inject({ method: 'GET', url: '/api/v1/rasi-palan?period=daily&periodKey=2026-12-26' });
      const adminRasi2 = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/predictions/rasi?period=daily&periodKey=2026-12-26',
        headers: adminHeaders,
      });
      const pubNak1 = await app.inject({ method: 'GET', url: '/api/v1/nakshatra-palan?period=daily&periodKey=2026-12-25' });

      assert.equal(pubRasi1.statusCode, 200);
      assert.equal(pubRasi1.json().data.accessPolicy, 'CURRENT_PERIOD_ONLY');
      assert.equal(pubRasi1.json().data.items.length, 12);
      assert.equal(pubRasiBlocked.statusCode, 403);
      assert.equal(pubRasiBlocked.json().error.code, 'PREDICTION_PERIOD_RESTRICTED');
      assert.equal(adminRasi2.statusCode, 200);
      assert.equal(adminRasi2.json().data.length, 12);
      assert.equal(pubNak1.json().data.items.length, 27);
      assert.notEqual(
        pubRasi1.json().data.items[0].general.ta,
        adminRasi2.json().data[0].general.ta,
        'Daily predictions must change dynamically across adjacent dates'
      );

      // 3. Generate Weekly (Mon-Sun 2026-W52), Monthly (2027-01), English Yearly (2027), Tamil Yearly (TAMIL-2027)
      const wkRes = await app.inject({
        method: 'POST',
        url: '/internal/jobs/generate-predictions/weekly',
        headers: jobHeaders,
        payload: { targetDate: '2026-12-25' },
      });
      assert.equal(wkRes.statusCode, 200);
      assert.equal(wkRes.json().data.periodStartDate, '2026-12-21');
      assert.equal(wkRes.json().data.periodEndDate, '2026-12-27');
      assert.equal(wkRes.json().data.rasiGeneratedCount, 12);
      assert.equal(wkRes.json().data.nakshatraGeneratedCount, 27);

      const moRes = await app.inject({
        method: 'POST',
        url: '/internal/jobs/generate-predictions/monthly',
        headers: jobHeaders,
        payload: { year: 2027, month: 1 },
      });
      assert.equal(moRes.statusCode, 200);
      assert.equal(moRes.json().data.periodKey, '2027-01');
      assert.equal(moRes.json().data.rasiGeneratedCount, 12);
      assert.equal(moRes.json().data.nakshatraGeneratedCount, 27);

      const yrEnRes = await app.inject({
        method: 'POST',
        url: '/internal/jobs/generate-predictions/yearly',
        headers: jobHeaders,
        payload: { year: 2027, calendarSystem: 'ENGLISH' },
      });
      assert.equal(yrEnRes.statusCode, 200);
      assert.equal(yrEnRes.json().data.periodKey, '2027');
      assert.equal(yrEnRes.json().data.calendarSystem, 'ENGLISH');

      const yrTaRes = await app.inject({
        method: 'POST',
        url: '/internal/jobs/generate-predictions/yearly',
        headers: jobHeaders,
        payload: { year: 2027, calendarSystem: 'TAMIL' },
      });
      assert.equal(yrTaRes.statusCode, 200);
      assert.equal(yrTaRes.json().data.periodKey, 'TAMIL-2027');
      assert.equal(yrTaRes.json().data.calendarSystem, 'TAMIL');

      // Verify future year 2027 is blocked on Public API (403) while Admin API accesses both English & Tamil 2027 cleanly without collision
      const pubYrFutureBlocked = await app.inject({ method: 'GET', url: '/api/v1/rasi-palan?period=yearly&periodKey=2027&calendarSystem=ENGLISH' });
      assert.equal(pubYrFutureBlocked.statusCode, 403);
      assert.equal(pubYrFutureBlocked.json().error.code, 'PREDICTION_PERIOD_RESTRICTED');

      const adminYrEn = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/predictions/rasi?period=yearly&periodKey=2027&calendarSystem=ENGLISH',
        headers: adminHeaders,
      });
      const adminYrTa = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/predictions/rasi?period=yearly&periodKey=TAMIL-2027&calendarSystem=TAMIL',
        headers: adminHeaders,
      });
      assert.equal(adminYrEn.json().data.length, 12);
      assert.equal(adminYrTa.json().data.length, 12);
      assert.notEqual(adminYrEn.json().data[0].general.ta, adminYrTa.json().data[0].general.ta);

      // 4. Idempotency check: re-running 2026-12-25 creates ZERO duplicate rows
      const d1Repeat = await app.inject({
        method: 'POST',
        url: '/internal/jobs/generate-predictions/daily',
        headers: jobHeaders,
        payload: { targetDate: '2026-12-25' },
      });
      assert.equal(d1Repeat.statusCode, 200);
      assert.ok(d1Repeat.json().data.attemptCount >= 2);
      const countDec25 = await db.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM horoscope_entries WHERE period = 'daily' AND period_key = '2026-12-25'`
      );
      assert.equal(Number(countDec25.rows[0].cnt), 12);

      // 5. Admin Manual Override Lock + Protection During Automated Regeneration
      const meshamItem = pubRasi1.json().data.items[0];
      const originalGeneralTa = meshamItem.general.ta;
      const customEditorialTa = 'நிர்வாகி திருத்திய சிறப்பு மேஷ ராசி பலன் — திட்டமிட்ட முயற்சிகள் வெற்றி தரும்.';

      const overrideRes = await app.inject({
        method: 'PUT',
        url: `/api/v1/admin/predictions/rasi/${meshamItem.id}`,
        headers: adminHeaders,
        payload: {
          general: { ta: customEditorialTa, en: 'Admin curated Mesham prediction for verification.' },
          changeReason: 'Stage 2 automated override protection test',
        },
      });
      assert.equal(overrideRes.statusCode, 200, overrideRes.body);
      assert.equal(overrideRes.json().data.is_manual_override, true);
      assert.equal(overrideRes.json().data.generation_source, 'MANUAL_ADMIN');
      const editedVersion = overrideRes.json().data.content_version;
      assert.ok(editedVersion >= 2);

      // Trigger automated regeneration -> MUST skip Mesham override!
      const regenRes = await app.inject({
        method: 'POST',
        url: '/internal/jobs/generate-predictions/daily',
        headers: jobHeaders,
        payload: { targetDate: '2026-12-25' },
      });
      assert.equal(regenRes.statusCode, 200);
      assert.ok(regenRes.json().data.itemsSkippedOverride >= 1);

      const afterRegen = await app.inject({
        method: 'GET',
        url: '/api/v1/rasi-palan?period=daily&periodKey=2026-12-25&rasiCode=1',
      });
      assert.equal(afterRegen.json().data.items[0].general.ta, customEditorialTa, 'Automated regen must NEVER overwrite manual override');

      // 6. Admin Unpublish -> hidden from public API -> Republish -> visible again
      const unpubRes = await app.inject({
        method: 'POST',
        url: `/api/v1/admin/predictions/rasi/${meshamItem.id}/unpublish`,
        headers: adminHeaders,
      });
      assert.equal(unpubRes.statusCode, 200);
      const hiddenPub = await app.inject({
        method: 'GET',
        url: '/api/v1/rasi-palan?period=daily&periodKey=2026-12-25&rasiCode=1',
      });
      assert.equal(hiddenPub.json().data.items.length, 0);

      const repubRes = await app.inject({
        method: 'POST',
        url: `/api/v1/admin/predictions/rasi/${meshamItem.id}/publish`,
        headers: adminHeaders,
      });
      assert.equal(repubRes.statusCode, 200);

      // 7. Revision History & One-Click Version Rollback back to v1
      const revRes = await app.inject({
        method: 'GET',
        url: `/api/v1/admin/predictions/rasi/${meshamItem.id}/revisions`,
        headers: adminHeaders,
      });
      assert.equal(revRes.statusCode, 200);
      assert.ok(revRes.json().data.length >= 2);

      const rollbackRes = await app.inject({
        method: 'POST',
        url: `/api/v1/admin/predictions/rasi/${meshamItem.id}/rollback`,
        headers: adminHeaders,
        payload: { targetVersion: 1, reason: 'Restore original Parashari v1 prediction' },
      });
      assert.equal(rollbackRes.statusCode, 200, rollbackRes.body);
      assert.equal(rollbackRes.json().data.general.ta, originalGeneralTa);
      assert.equal(rollbackRes.json().data.is_manual_override, false);

      // 8. Failed Job Retry Flow (simulate a FAILED job for 2027-01-14 and retry via Admin API)
      const failSeed = await db.query<{ id: string }>(
        `INSERT INTO prediction_generation_jobs
           (job_key, trigger_source, period, period_key, calendar_system, target_date_ist,
            rules_version, ayanamsa_type, status, attempt_count, error_message)
         VALUES ('daily:2027-01-14:ENGLISH:LAHIRI_CHITRAPAKSHA', 'SCHEDULER', 'daily', '2027-01-14', 'ENGLISH', '2027-01-14'::date,
                 '2.0.0-parashari-gochara', 'LAHIRI_CHITRAPAKSHA', 'FAILED', 1, 'Simulated transient timeout')
         ON CONFLICT (job_key) DO UPDATE SET status = 'FAILED', error_message = 'Simulated transient timeout'
         RETURNING id`
      );
      const retryRes = await app.inject({
        method: 'POST',
        url: `/api/v1/admin/predictions/jobs/${failSeed.rows[0].id}/retry`,
        headers: adminHeaders,
      });
      assert.equal(retryRes.statusCode, 200, retryRes.body);
      assert.equal(retryRes.json().data.status, 'COMPLETED');
      assert.equal(retryRes.json().data.rasiGeneratedCount, 12);
      assert.equal(retryRes.json().data.nakshatraGeneratedCount, 27);

      // 9. Verify existing Calendar, Panchangam & Gochara data were 100% untouched!
      const afterCounts = await db.query<{ tbl: string; cnt: string }>(
        `SELECT 'calendar_days' AS tbl, COUNT(*)::text AS cnt FROM calendar_days
         UNION ALL SELECT 'panchangam_daily', COUNT(*)::text FROM panchangam_daily
         UNION ALL SELECT 'daily_gochara_positions', COUNT(*)::text FROM daily_gochara_positions`
      );
      const afterMap = Object.fromEntries(afterCounts.rows.map((r) => [r.tbl, Number(r.cnt)]));
      assert.deepEqual(afterMap, beforeMap, 'Existing calendar, Panchangam, and Gochara tables must remain untouched');
    } finally {
      await db.query(`DELETE FROM staff_users WHERE email = $1`, [adminEmail]).catch(() => {});
      await app.close();
      await db.close();
    }
  }
);
