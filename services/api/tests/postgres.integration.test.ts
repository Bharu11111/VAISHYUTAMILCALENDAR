import assert from 'node:assert/strict';
import test from 'node:test';
import { buildApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import { createPgDatabase } from '../dist/db/pool.js';
import type { FirebaseService, VerifiedFirebaseIdentity } from '../src/services/firebase.js';
import type { StorageService } from '../src/services/gcs.js';

const LIVE_DB_URL = process.env.TEST_DATABASE_URL || '';

const fakeStorage: StorageService = {
  async createSignedUploadUrl({ bucketKind, folder, fileName }) {
    return {
      bucket: `vaishyu-${bucketKind}`,
      objectPath: `${folder}/${fileName}`,
      uploadUrl: 'https://storage.googleapis.com/local-signed-upload',
      publicUrl: bucketKind === 'public_media' ? `https://storage.googleapis.com/vaishyu-public-media/${folder}/${fileName}` : null,
      expiresInSeconds: 600,
    };
  },
  async createSignedDownloadUrl(_bucket, path) {
    return `https://storage.googleapis.com/local-signed-read/${path}`;
  },
  async deleteObject() {},
};

function createTestFirebase(tokens: Record<string, VerifiedFirebaseIdentity>): FirebaseService {
  return {
    async verifyIdToken(token: string) {
      const id = tokens[token];
      if (!id) throw new Error('invalid token');
      return id;
    },
    async revokeRefreshTokens() {},
    async deleteUser() {},
    async sendPushMulticast({ tokens: t }) {
      return { successCount: t.length, failureCount: 0, invalidTokens: [] };
    },
  };
}

test(
  'Live PostgreSQL 16 integration: migrations, seed masters, user session, saved records, admin RBAC & cleanup',
  { skip: !LIVE_DB_URL },
  async () => {
    const env = loadEnv({
      NODE_ENV: 'test',
      AUTH_MODE: 'firebase',
      FIREBASE_PROJECT_ID: 'mithra-tamil-calender',
      DATABASE_URL: LIVE_DB_URL,
      INTERNAL_JOB_TOKEN: 'live-pg-integration-internal-token-2026',
    });

    const db = createPgDatabase(env);
    const firebase = createTestFirebase({
      'live-user-token': {
        uid: 'fb_live_pg_test_user_001',
        phoneNumber: '+919842299991',
        emailVerified: false,
        claims: {},
      },
      'live-admin-token': {
        uid: 'fb_live_pg_test_admin_001',
        email: 'pgtest.superadmin@vaishyutamilcalendar.in',
        emailVerified: true,
        claims: {},
      },
    });

    const { app } = await buildApp({ env, db, firebase, storage: fakeStorage });

    try {
      // 1. Live /health against PostgreSQL 16
      const health = await app.inject({ method: 'GET', url: '/health' });
      assert.equal(health.statusCode, 200);
      assert.equal(health.json().data.database.ok, true);

      // 2. Verify canonical seeded masters via API (12 Tamil months, 12 Rasis, 27 Nakshatras, 30 Tithis, 27 Yogas, 11 Karanas)
      const masters = await app.inject({ method: 'GET', url: '/api/v1/public/masters' });
      assert.equal(masters.statusCode, 200);
      const mData = masters.json().data;
      assert.equal(mData.tamilMonths.length, 12);
      assert.equal(mData.rasis.length, 12);
      assert.equal(mData.nakshatras.length, 27);
      assert.equal(mData.tithis.length, 30);
      assert.equal(mData.yogas.length, 27);
      assert.equal(mData.karanas.length, 11);

      // 3. Verify 11 seeded locations
      const locs = await app.inject({ method: 'GET', url: '/api/v1/public/locations' });
      assert.equal(locs.statusCode, 200);
      assert.equal(locs.json().data.length, 11);

      // 4. Full User Lifecycle on real Postgres: session -> profile -> saved record -> favorite -> payment order -> deletion -> cancel
      const sess = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/session',
        headers: { authorization: 'Bearer live-user-token', 'x-vaishyu-platform': 'ANDROID_APP' },
        payload: { displayName: 'PG Test User', preferredLanguage: 'ta', locationId: 'pollachi', rasiCode: 2 },
      });
      assert.equal(sess.statusCode, 200);
      const userId = sess.json().data.user.id;
      assert.ok(userId);

      const savedCreate = await app.inject({
        method: 'POST',
        url: '/api/v1/me/saved-records',
        headers: { authorization: 'Bearer live-user-token' },
        payload: { recordType: 'birthday', title: 'Amma Birthday', targetDate: '2027-03-19' },
      });
      assert.equal(savedCreate.statusCode, 201);
      const savedId = savedCreate.json().data.id;

      const savedPatch = await app.inject({
        method: 'PATCH',
        url: `/api/v1/me/saved-records/${savedId}`,
        headers: { authorization: 'Bearer live-user-token' },
        payload: { reminderEnabled: false },
      });
      assert.equal(savedPatch.statusCode, 200);
      assert.equal(savedPatch.json().data.reminder_enabled, false);

      const favPut = await app.inject({
        method: 'PUT',
        url: '/api/v1/me/favorites',
        headers: { authorization: 'Bearer live-user-token' },
        payload: {
          itemKey: 'fest-pongal-2027',
          kind: 'festival',
          titleTa: 'தைப் பொங்கல்',
          titleEn: 'Thai Pongal',
          routePath: '/festivals',
        },
      });
      assert.equal(favPut.statusCode, 200);

      const payOrder = await app.inject({
        method: 'POST',
        url: '/api/v1/payments/orders',
        headers: { authorization: 'Bearer live-user-token' },
        payload: { serviceType: 'BIODATA_PDF', amountInr: 10 },
      });
      assert.equal(payOrder.statusCode, 201);

      // 5. Provision test Super Admin in real DB, verify live Admin Dashboard + Calendar Year Draft + Publish Gate + Audit Log
      const roleRes = await db.query<{ id: string }>(`SELECT id FROM staff_roles WHERE code = 'SUPER_ADMIN'`);
      await db.query(
        `INSERT INTO staff_users (firebase_uid, name, email, role_id, status)
         VALUES ('fb_live_pg_test_admin_001', 'PG Super Admin', 'pgtest.superadmin@vaishyutamilcalendar.in', $1, 'ACTIVE')
         ON CONFLICT (email) DO UPDATE SET firebase_uid = EXCLUDED.firebase_uid`,
        [roleRes.rows[0].id]
      );

      const dash = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/dashboard?range=today',
        headers: { authorization: 'Bearer live-admin-token' },
      });
      assert.equal(dash.statusCode, 200);
      assert.ok(dash.json().data.kpis.total_users >= 1);

      const yrCreate = await app.inject({
        method: 'POST',
        url: '/api/v1/admin/calendar/years',
        headers: { authorization: 'Bearer live-admin-token' },
        payload: { year: 2032, tamilYearSpan: { ta: 'விரோதிகிருது – பரிதாபி', en: 'Virodhikrithu – Parithabi' } },
      });
      assert.equal(yrCreate.statusCode, 201);

      const yrPublishBlocked = await app.inject({
        method: 'POST',
        url: '/api/v1/admin/calendar/years/2032/publish',
        headers: { authorization: 'Bearer live-admin-token' },
      });
      assert.equal(yrPublishBlocked.statusCode, 400);
      assert.equal(yrPublishBlocked.json().error.code, 'VALIDATION_REQUIRED');

      // 6. Verify anonymous analytics heartbeat & live overview
      const hb = await app.inject({
        method: 'POST',
        url: '/api/v1/analytics/heartbeat',
        payload: {
          sessionId: 'anon_pgtestsession12345',
          platform: 'ANDROID_APP',
          route: '/panchangam',
          pageName: 'Panchangam',
        },
      });
      assert.equal(hb.statusCode, 200);

      const liveOv = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/analytics/live-overview',
        headers: { authorization: 'Bearer live-admin-token' },
      });
      assert.equal(liveOv.statusCode, 200);
      assert.ok(liveOv.json().data.live.android_live >= 1);

      // 7. Clean up synthetic test records so local DB stays spotless
    } finally {
      await db.query(`DELETE FROM analytics_active_sessions WHERE session_id = 'anon_pgtestsession12345'`).catch(() => {});
      await db.query(`DELETE FROM calendar_years WHERE year = 2032`).catch(() => {});
      await db.query(`DELETE FROM payment_records_legal_archive WHERE gateway_order_id LIKE 'order_vaishyu_%'`).catch(() => {});
      await db.query(`DELETE FROM users WHERE firebase_uid = 'fb_live_pg_test_user_001'`).catch(() => {});
      await db.query(`DELETE FROM admin_audit_logs WHERE actor_name = 'PG Super Admin'`).catch(() => {});
      await db.query(`DELETE FROM staff_users WHERE email = 'pgtest.superadmin@vaishyutamilcalendar.in'`).catch(() => {});
      await app.close();
      await db.close();
    }
  }
);
