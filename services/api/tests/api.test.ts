import assert from 'node:assert/strict';
import test from 'node:test';
import { buildApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import type { DatabaseClient, DbExecutor, QueryResultLike } from '../src/db/pool.js';
import type { FirebaseService, VerifiedFirebaseIdentity } from '../src/services/firebase.js';
import type { StorageService } from '../src/services/gcs.js';

interface RecordedQuery {
  sql: string;
  params: unknown[];
}

function createFakeDb(
  handler: (sql: string, params: unknown[]) => QueryResultLike
): { db: DatabaseClient; queries: RecordedQuery[] } {
  const queries: RecordedQuery[] = [];
  const exec: DbExecutor = {
    async query(sql, params = []) {
      queries.push({ sql, params });
      return handler(sql, params);
    },
  };
  const db: DatabaseClient = {
    ...exec,
    async withTransaction(fn) {
      return fn(exec);
    },
    async healthCheck() {
      return { ok: true, latencyMs: 1, contentVersion: 42 };
    },
    async close() {},
  };
  return { db, queries };
}

function createFakeFirebase(tokens: Record<string, VerifiedFirebaseIdentity>): FirebaseService {
  return {
    async verifyIdToken(token: string) {
      const id = tokens[token];
      if (!id) throw new Error('invalid or revoked firebase token');
      return id;
    },
    async revokeRefreshTokens() {},
    async deleteUser() {},
    async sendPushMulticast({ tokens: t }) {
      return { successCount: t.length, failureCount: 0, invalidTokens: [] };
    },
  };
}

const fakeStorage: StorageService = {
  async createSignedUploadUrl({ bucketKind, folder, fileName }) {
    return {
      bucket: `vaishyu-${bucketKind}`,
      objectPath: `${folder}/${fileName}`,
      uploadUrl: 'https://storage.googleapis.com/signed-upload-mock',
      publicUrl: bucketKind === 'public_media' ? `https://storage.googleapis.com/vaishyu-public-media/${folder}/${fileName}` : null,
      expiresInSeconds: 600,
    };
  },
  async createSignedDownloadUrl(_bucket, path) {
    return `https://storage.googleapis.com/signed-read/${path}`;
  },
  async deleteObject() {},
};

const testEnv = loadEnv({
  NODE_ENV: 'test',
  AUTH_MODE: 'firebase',
  FIREBASE_PROJECT_ID: 'mithra-tamil-calender',
  INTERNAL_JOB_TOKEN: 'super-secure-internal-scheduler-token-2026',
  CORS_ALLOWED_ORIGINS: 'https://vaishyutamilcalendar.in,https://admin.vaishyutamilcalendar.in,https://localhost',
  RATE_LIMIT_MAX_PER_MIN: '50',
  AUTH_RATE_LIMIT_MAX_PER_MIN: '3',
});

test('1. GET /health reports vaishyu-api readiness and exact Firebase project_id', async () => {
  const { db } = createFakeDb(() => ({ rows: [], rowCount: 0 }));
  const { app } = await buildApp({ env: testEnv, db, firebase: createFakeFirebase({}), storage: fakeStorage });

  const res = await app.inject({ method: 'GET', url: '/health' });
  assert.equal(res.statusCode, 200);
  const body = res.json();
  assert.equal(body.ok, true);
  assert.equal(body.data.service, 'vaishyu-api');
  assert.equal(body.data.firebaseProjectId, 'mithra-tamil-calender');
  assert.equal(body.data.database.contentVersion, 42);
  await app.close();
});

test('2. CORS strictly rejects unauthorized origins and allows vaishyutamilcalendar.in', async () => {
  const { db } = createFakeDb(() => ({ rows: [], rowCount: 0 }));
  const { app } = await buildApp({ env: testEnv, db, firebase: createFakeFirebase({}), storage: fakeStorage });

  const allowed = await app.inject({
    method: 'GET',
    url: '/health',
    headers: { origin: 'https://vaishyutamilcalendar.in' },
  });
  assert.equal(allowed.statusCode, 200);
  assert.equal(allowed.headers['access-control-allow-origin'], 'https://vaishyutamilcalendar.in');

  const blocked = await app.inject({
    method: 'GET',
    url: '/health',
    headers: { origin: 'https://evil-domain.example' },
  });
  assert.equal(blocked.statusCode, 403);
  await app.close();
});

test('3. Firebase ID Token auth rejects missing (401 UNAUTHORIZED) and invalid/revoked (401 INVALID_TOKEN) tokens', async () => {
  const { db } = createFakeDb(() => ({ rows: [], rowCount: 0 }));
  const { app } = await buildApp({ env: testEnv, db, firebase: createFakeFirebase({}), storage: fakeStorage });

  const noHeader = await app.inject({ method: 'GET', url: '/api/v1/me' });
  assert.equal(noHeader.statusCode, 401);
  assert.equal(noHeader.json().error.code, 'UNAUTHORIZED');

  const badToken = await app.inject({
    method: 'GET',
    url: '/api/v1/me',
    headers: { authorization: 'Bearer tampered-or-expired-jwt' },
  });
  assert.equal(badToken.statusCode, 401);
  assert.equal(badToken.json().error.code, 'INVALID_TOKEN');

  const adminNoToken = await app.inject({ method: 'GET', url: '/api/v1/admin/me' });
  assert.equal(adminNoToken.statusCode, 401);
  assert.equal(adminNoToken.json().error.code, 'UNAUTHORIZED');

  await app.close();
});

test('4. Firebase Phone OTP session exchange provisions user and returns profile + entitlements', async () => {
  const { db } = createFakeDb((sql) => {
    if (sql.includes('SELECT id, account_status, archive_account_ref FROM users')) {
      return { rows: [], rowCount: 0 };
    }
    if (sql.includes('INSERT INTO users')) {
      return { rows: [{ id: '00000000-0000-0000-0000-000000000111' }], rowCount: 1 };
    }
    if (sql.includes('FROM users u') && sql.includes('JOIN user_profiles p')) {
      return {
        rows: [
          {
            id: '00000000-0000-0000-0000-000000000111',
            mobile_e164: '+919842211001',
            account_status: 'ACTIVE',
            display_name: 'Karthik',
            preferred_language: 'ta',
          },
        ],
        rowCount: 1,
      };
    }
    return { rows: [], rowCount: 0 };
  });

  const firebase = createFakeFirebase({
    'valid-phone-otp-token': {
      uid: 'fb-phone-uid-1',
      phoneNumber: '+919842211001',
      emailVerified: false,
      claims: {},
    },
  });
  const { app } = await buildApp({ env: testEnv, db, firebase, storage: fakeStorage });

  const res = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/session',
    headers: { authorization: 'Bearer valid-phone-otp-token', 'x-vaishyu-platform': 'ANDROID_APP' },
    payload: { displayName: 'Karthik', preferredLanguage: 'ta', locationId: 'pollachi' },
  });
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().data.user.mobile_e164, '+919842211001');
  assert.ok(Array.isArray(res.json().data.entitlements));
  await app.close();
});

test('5. Zod input validation returns 400 VALIDATION_ERROR for malformed dates and payloads', async () => {
  const { db } = createFakeDb(() => ({ rows: [], rowCount: 0 }));
  const { app } = await buildApp({ env: testEnv, db, firebase: createFakeFirebase({}), storage: fakeStorage });

  const badDate = await app.inject({ method: 'GET', url: '/api/v1/panchangam/daily?date=25-12-2026' });
  assert.equal(badDate.statusCode, 400);
  assert.equal(badDate.json().error.code, 'VALIDATION_ERROR');

  const badMonth = await app.inject({ method: 'GET', url: '/api/v1/calendar/month?year=2027&month=15' });
  assert.equal(badMonth.statusCode, 400);
  assert.equal(badMonth.json().error.code, 'VALIDATION_ERROR');

  const badAnalytics = await app.inject({
    method: 'POST',
    url: '/api/v1/analytics/heartbeat',
    payload: { sessionId: 'not-anon-prefix' },
  });
  assert.equal(badAnalytics.statusCode, 400);
  assert.equal(badAnalytics.json().error.code, 'VALIDATION_ERROR');

  await app.close();
});

test('6. Rate limiting blocks excessive auth requests with 429 RATE_LIMITED', async () => {
  const { db } = createFakeDb(() => ({ rows: [], rowCount: 0 }));
  const { app } = await buildApp({ env: testEnv, db, firebase: createFakeFirebase({}), storage: fakeStorage });

  // AUTH_RATE_LIMIT_MAX_PER_MIN is set to 3 in testEnv
  for (let i = 0; i < 3; i++) {
    const r = await app.inject({ method: 'POST', url: '/api/v1/auth/session', payload: {} });
    assert.equal(r.statusCode, 401);
  }
  const fourth = await app.inject({ method: 'POST', url: '/api/v1/auth/session', payload: {} });
  assert.equal(fourth.statusCode, 429);
  assert.equal(fourth.json().error.code, 'RATE_LIMITED');
  await app.close();
});

test('7. GET /api/v1/gochara/daily returns official Tamil unavailable fallback instead of fabricated planets', async () => {
  const { db } = createFakeDb(() => ({ rows: [], rowCount: 0 }));
  const { app } = await buildApp({ env: testEnv, db, firebase: createFakeFirebase({}), storage: fakeStorage });

  const res = await app.inject({ method: 'GET', url: '/api/v1/gochara/daily?date=2031-04-14' });
  assert.equal(res.statusCode, 200);
  const body = res.json();
  assert.equal(body.data.available, false);
  assert.equal(body.data.unavailableMessage.ta, 'கோச்சாரத் தகவல்கள் தற்போது கிடைக்கவில்லை');
  await app.close();
});

test('8. Admin RBAC enforces role permissions (DENIED + SUCCESS audit logs) and blocks SUSPENDED staff', async () => {
  const { db, queries } = createFakeDb((sql, params) => {
    if (sql.includes('FROM staff_users s')) {
      const uid = params[0];
      if (uid === 'fb-editor-1') {
        return {
          rows: [
            {
              staff_id: '00000000-0000-0000-0000-000000000002',
              firebase_uid: 'fb-editor-1',
              name: 'Content Editor',
              email: 'editor@vaishyutamilcalendar.in',
              status: 'ACTIVE',
              role_id: '00000000-0000-0000-0000-000000000010',
              role_code: 'CONTENT_EDITOR',
              role_name: 'Calendar & Astrology Editor',
              permissions: { calendar: ['view', 'create', 'edit'] },
              mithra_ads_permissions: ['view_ad_reports'],
            },
          ],
          rowCount: 1,
        };
      }
      if (uid === 'fb-suspended-1') {
        return {
          rows: [
            {
              staff_id: '00000000-0000-0000-0000-000000000003',
              firebase_uid: 'fb-suspended-1',
              name: 'Suspended Staff',
              email: 'old@vaishyutamilcalendar.in',
              status: 'SUSPENDED',
              role_id: '00000000-0000-0000-0000-000000000010',
              role_code: 'CONTENT_EDITOR',
              role_name: 'Editor',
              permissions: { settings: ['edit'] },
              mithra_ads_permissions: [],
            },
          ],
          rowCount: 1,
        };
      }
    }
    if (sql.includes('INSERT INTO holidays')) {
      return { rows: [{ id: 'hol-1', date_ist: '2027-01-14' }], rowCount: 1 };
    }
    if (sql.includes('UPDATE system_settings')) {
      return { rows: [{ content_version: '43' }], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  });

  const firebase = createFakeFirebase({
    'editor-token': { uid: 'fb-editor-1', email: 'editor@vaishyutamilcalendar.in', emailVerified: true, claims: {} },
    'suspended-token': { uid: 'fb-suspended-1', email: 'old@vaishyutamilcalendar.in', emailVerified: true, claims: {} },
  });

  const { app } = await buildApp({ env: testEnv, db, firebase, storage: fakeStorage });

  // A. Editor lacks settings:edit -> 403 + DENIED audit log
  const denied = await app.inject({
    method: 'PUT',
    url: '/api/v1/admin/settings',
    headers: { authorization: 'Bearer editor-token' },
    payload: { maintenanceMode: true },
  });
  assert.equal(denied.statusCode, 403);
  assert.equal(denied.json().error.code, 'FORBIDDEN_PERMISSION');
  assert.ok(queries.some((q) => q.sql.includes('INSERT INTO admin_audit_logs') && q.params.includes('DENIED')));

  // B. Editor lacks Mithra Ads 'manage_advertisers' -> 403
  const adsDenied = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/mithra-ads/advertisers',
    headers: { authorization: 'Bearer editor-token' },
    payload: { businessName: 'Test Shop', contactPerson: 'Ravi', businessCategory: 'Jewellery', mobileNumber: '9842211001' },
  });
  assert.equal(adsDenied.statusCode, 403);

  // C. Suspended staff blocked -> 403 STAFF_ACCESS_DENIED
  const susp = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/me',
    headers: { authorization: 'Bearer suspended-token' },
  });
  assert.equal(susp.statusCode, 403);
  assert.equal(susp.json().error.code, 'STAFF_ACCESS_DENIED');

  // D. Editor HAS calendar:create -> 201 + SUCCESS audit log
  const allowed = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/holidays',
    headers: { authorization: 'Bearer editor-token' },
    payload: {
      dateIst: '2027-01-14',
      holidayType: 'GOVT',
      name: { ta: 'தைப் பொங்கல்', en: 'Thai Pongal' },
      region: { ta: 'தமிழ்நாடு', en: 'Tamil Nadu' },
    },
  });
  assert.equal(allowed.statusCode, 201);
  assert.ok(queries.some((q) => q.sql.includes('INSERT INTO admin_audit_logs') && q.params.includes('SUCCESS')));

  await app.close();
});

test('9. Calendar Year Publish gate blocks unvalidated years from being published', async () => {
  const { db } = createFakeDb((sql) => {
    if (sql.includes('FROM staff_users s')) {
      return {
        rows: [
          {
            staff_id: '00000000-0000-0000-0000-000000000001',
            firebase_uid: 'fb-super-1',
            name: 'Super Admin',
            email: 'founder@vaishyutamilcalendar.in',
            status: 'ACTIVE',
            role_id: '00000000-0000-0000-0000-000000000001',
            role_code: 'SUPER_ADMIN',
            role_name: 'Super Admin',
            permissions: { calendar: ['view', 'create', 'edit', 'publish'] },
            mithra_ads_permissions: [],
          },
        ],
        rowCount: 1,
      };
    }
    if (sql.includes('FROM calendar_years WHERE year = $1')) {
      return {
        rows: [{ calculation_completed: true, validation_completed: false, status: 'CALCULATED' }],
        rowCount: 1,
      };
    }
    return { rows: [], rowCount: 0 };
  });

  const firebase = createFakeFirebase({
    'super-token': { uid: 'fb-super-1', email: 'founder@vaishyutamilcalendar.in', emailVerified: true, claims: {} },
  });
  const { app } = await buildApp({ env: testEnv, db, firebase, storage: fakeStorage });

  const res = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/calendar/years/2030/publish',
    headers: { authorization: 'Bearer super-token' },
  });
  assert.equal(res.statusCode, 400);
  assert.equal(res.json().error.code, 'VALIDATION_REQUIRED');
  await app.close();
});

test('10. Personalized Daily Astrology Reports strictly require server entitlement', async () => {
  const { db } = createFakeDb((sql) => {
    if (sql.includes('FROM users')) {
      return {
        rows: [
          {
            id: '00000000-0000-0000-0000-000000000099',
            firebase_uid: 'fb-user-99',
            mobile_e164: '+919842211001',
            archive_account_ref: 'ARC-TEST01',
            account_status: 'ACTIVE',
          },
        ],
        rowCount: 1,
      };
    }
    return { rows: [], rowCount: 0 };
  });

  const firebase = createFakeFirebase({
    'user-token': { uid: 'fb-user-99', phoneNumber: '+919842211001', emailVerified: false, claims: {} },
  });
  const { app } = await buildApp({ env: testEnv, db, firebase, storage: fakeStorage });

  const res = await app.inject({
    method: 'GET',
    url: '/api/v1/me/daily-reports',
    headers: { authorization: 'Bearer user-token' },
  });
  assert.equal(res.statusCode, 403);
  assert.equal(res.json().error.code, 'PREMIUM_ENTITLEMENT_REQUIRED');
  await app.close();
});

test('11. ads.txt endpoint blocks XSS/script injection with 400 UNSAFE_ADS_TXT', async () => {
  const { db } = createFakeDb((sql) => {
    if (sql.includes('FROM staff_users s')) {
      return {
        rows: [
          {
            staff_id: '00000000-0000-0000-0000-000000000001',
            firebase_uid: 'fb-super-1',
            name: 'Super Admin',
            email: 'founder@vaishyutamilcalendar.in',
            status: 'ACTIVE',
            role_id: '00000000-0000-0000-0000-000000000001',
            role_code: 'SUPER_ADMIN',
            role_name: 'Super Admin',
            permissions: { ad_management: ['view', 'edit'] },
            mithra_ads_permissions: [],
          },
        ],
        rowCount: 1,
      };
    }
    return { rows: [], rowCount: 0 };
  });
  const firebase = createFakeFirebase({
    'super-token': { uid: 'fb-super-1', email: 'founder@vaishyutamilcalendar.in', emailVerified: true, claims: {} },
  });
  const { app } = await buildApp({ env: testEnv, db, firebase, storage: fakeStorage });

  const res = await app.inject({
    method: 'PUT',
    url: '/api/v1/admin/advertisement/ads-txt',
    headers: { authorization: 'Bearer super-token' },
    payload: { websiteAdsTxt: '<script>alert(1)</script>', androidAppAdsTxt: '' },
  });
  assert.equal(res.statusCode, 400);
  assert.equal(res.json().error.code, 'UNSAFE_ADS_TXT');
  await app.close();
});

test('12. Internal 7-day cleanup job rejects missing/wrong token and executes with valid token', async () => {
  const { db } = createFakeDb((sql) => {
    if (sql.includes('DELETE FROM personalized_daily_astrology_reports')) {
      return { rows: [{ gcs_pdf_object_path: 'reports/expired-1.pdf' }], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  });
  const { app } = await buildApp({ env: testEnv, db, firebase: createFakeFirebase({}), storage: fakeStorage });

  const unauth = await app.inject({ method: 'POST', url: '/internal/jobs/cleanup-expired-daily-reports' });
  assert.equal(unauth.statusCode, 401);

  const okRes = await app.inject({
    method: 'POST',
    url: '/internal/jobs/cleanup-expired-daily-reports',
    headers: { 'x-internal-job-token': 'super-secure-internal-scheduler-token-2026' },
  });
  assert.equal(okRes.statusCode, 200);
  assert.equal(okRes.json().data.deletedRowCount, 1);
  await app.close();
});
