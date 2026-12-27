import assert from 'node:assert/strict';
import test from 'node:test';
import { buildApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import { createPgDatabase } from '../dist/db/pool.js';
import { addUtcDays } from '../dist/services/rollingScheduler.js';
import { todayIstDate } from '../dist/utils/http.js';
import type { FirebaseService } from '../src/services/firebase.js';
import type { StorageService } from '../src/services/gcs.js';

const DATABASE_URL =
  process.env.DATABASE_URL || 'postgresql://postgres:vaishyu_local_dev@127.0.0.1:5432/vaishyu_calendar';

// Valid minimal 1×1 PNG bytes (magic header 89 50 4E 47 0D 0A 1A 0A)
const VALID_1X1_PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const fakeFirebase: FirebaseService = {
  async verifyIdToken(token: string) {
    if (token === 'super-admin-token') {
      return {
        uid: 'fb-hs-super-admin',
        email: 'hs.superadmin@vaishyutamilcalendar.in',
        emailVerified: true,
        claims: {},
      };
    }
    if (token === 'editor-no-settings-token') {
      return {
        uid: 'fb-hs-editor',
        email: 'hs.editor@vaishyutamilcalendar.in',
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

test('Home Page Other Services (இதர சேவைகள்): Seeded 4 Cards, RBAC, Link Safety, Image Upload, Live Reflection, Disable/Coming Soon, Click Dedup & IST Analytics', async () => {
  const env = loadEnv({
    NODE_ENV: 'test',
    AUTH_MODE: 'firebase',
    DATABASE_URL,
    PGSSLMODE: 'disable',
    FIREBASE_PROJECT_ID: 'mithra-tamil-calender',
    INTERNAL_JOB_TOKEN: 'hs-test-token',
  });
  const db = createPgDatabase(env);
  const { app } = await buildApp({ env, db, firebase: fakeFirebase, storage: fakeStorage });

  const adminHeaders = { authorization: 'Bearer super-admin-token' };
  const editorHeaders = { authorization: 'Bearer editor-no-settings-token' };

  const createdStaffIds: string[] = [];
  let createdCardId: string | null = null;
  let uploadedMediaId: string | null = null;
  let originalCard1: Record<string, unknown> | null = null;
  let originalBiodataTemplateRow: { config_json: Record<string, unknown>; price_inr: number } | null = null;
  const createdClickIds: string[] = [];

  try {
    // Provision temporary SUPER_ADMIN and CONTENT_EDITOR (lacks settings:edit)
    const [superRole, editorRole] = await Promise.all([
      db.query<{ id: string }>(`SELECT id FROM staff_roles WHERE code = 'SUPER_ADMIN' LIMIT 1`),
      db.query<{ id: string }>(`SELECT id FROM staff_roles WHERE code = 'CONTENT_EDITOR' LIMIT 1`),
    ]);
    const s1 = await db.query<{ id: string }>(
      `INSERT INTO staff_users (firebase_uid, name, email, role_id, status)
       VALUES ('fb-hs-super-admin', 'HS Super Admin', 'hs.superadmin@vaishyutamilcalendar.in', $1, 'ACTIVE')
       ON CONFLICT (email) DO UPDATE SET firebase_uid = EXCLUDED.firebase_uid, status = 'ACTIVE'
       RETURNING id`,
      [superRole.rows[0].id]
    );
    createdStaffIds.push(s1.rows[0].id);

    if (editorRole.rows[0]) {
      const s2 = await db.query<{ id: string }>(
        `INSERT INTO staff_users (firebase_uid, name, email, role_id, status)
         VALUES ('fb-hs-editor', 'HS Content Editor', 'hs.editor@vaishyutamilcalendar.in', $1, 'ACTIVE')
         ON CONFLICT (email) DO UPDATE SET firebase_uid = EXCLUDED.firebase_uid, status = 'ACTIVE'
         RETURNING id`,
        [editorRole.rows[0].id]
      );
      createdStaffIds.push(s2.rows[0].id);
    }

    // 1. Verify 4 active cards in order; Card 1 (matrimonial-biodata) is INTERNAL_ROUTE -> /premium/biodata & enabled!
    const pub1 = await app.inject({ method: 'GET', url: '/api/v1/public/home-services' });
    assert.equal(pub1.statusCode, 200);
    const initialCards = pub1.json().data.items as Array<Record<string, unknown>>;
    assert.equal(initialCards.length, 4);
    assert.deepEqual(
      initialCards.map((c) => c.slug),
      ['matrimonial-biodata', 'mithra-tamil-matrimony', 'astro-eleven', 'mithra-ads']
    );
    originalCard1 = initialCards[0];
    assert.equal(originalCard1.titleTa, 'திருமண பயோடேட்டா');
    assert.equal(originalCard1.actionType, 'INTERNAL_ROUTE');
    assert.equal(originalCard1.destinationUrl, '/premium/biodata');
    assert.equal(originalCard1.comingSoon, false);

    // 1b. Verify Admin endpoint returns verified public internalRoutes (includes /premium/biodata, excludes /biodata-pdf & /admin)
    const adminList = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/home-services',
      headers: adminHeaders,
    });
    assert.equal(adminList.statusCode, 200);
    const internalRoutes = adminList.json().data.internalRoutes as Array<{ path: string }>;
    assert.ok(Array.isArray(internalRoutes) && internalRoutes.some((r) => r.path === '/premium/biodata'));
    assert.ok(!internalRoutes.some((r) => r.path.includes('admin') || r.path === '/biodata-pdf'));

    // 1c. Verify clicking Card 1 (Internal Route -> /premium/biodata) records click analytics cleanly
    const bioClick = await app.inject({
      method: 'POST',
      url: `/api/v1/public/home-services/${String(originalCard1.id)}/click`,
      payload: { anonymousSessionId: 'anon_hs_biodata_internal_test', platform: 'WEBSITE' },
    });
    assert.equal(bioClick.statusCode, 200);
    assert.equal(bioClick.json().data.recorded, true);
    assert.equal(bioClick.json().data.actionType, 'INTERNAL_ROUTE');
    if (bioClick.json().data.clickId) createdClickIds.push(String(bioClick.json().data.clickId));

    // 1d. Verify Admin Biodata PDF Template persists in PostgreSQL and syncs live to public /api/v1/public/biodata/template
    const origTplRes = await db.query<{ config_json: Record<string, unknown>; price_inr: number }>(
      `SELECT config_json, price_inr FROM biodata_template_config WHERE id = 1`
    );
    originalBiodataTemplateRow = origTplRes.rows[0] ?? { config_json: {}, price_inr: 10 };

    const putTpl = await app.inject({
      method: 'PUT',
      url: '/api/v1/admin/biodata/template',
      headers: adminHeaders,
      payload: {
        priceInr: 15,
        configJson: {
          headerTitleTa: 'ஸ்ரீ கணேசாய நமஹ — திருமண பயோடேட்டா',
          headerTitleEn: 'Sri Ganesaya Namaha — Matrimonial Biodata',
          deityImagePreset: 'murugan',
          headerBgHex: '#0F3D2E',
          headerTextHex: '#FBF3DC',
        },
      },
    });
    assert.equal(putTpl.statusCode, 200);

    const pubTpl = await app.inject({ method: 'GET', url: '/api/v1/public/biodata/template' });
    assert.equal(pubTpl.statusCode, 200);
    assert.equal(pubTpl.json().data.priceInr, 15);
    assert.equal(pubTpl.json().data.configJson.deityImagePreset, 'murugan');
    assert.equal(pubTpl.json().data.configJson.headerTitleTa, 'ஸ்ரீ கணேசாய நமஹ — திருமண பயோடேட்டா');
    assert.equal(pubTpl.json().data.updated_by_staff_id, undefined, 'Public biodata template must never expose staff IDs');

    // 2. Public users CANNOT access Admin-only Home Page Services routes (401) & non-settings staff get 403
    for (const url of ['/api/v1/admin/home-services', '/api/v1/admin/home-services/analytics']) {
      const unauth = await app.inject({ method: 'GET', url });
      assert.equal(unauth.statusCode, 401);
    }
    if (editorRole.rows[0]) {
      const forbidden = await app.inject({
        method: 'POST',
        url: '/api/v1/admin/home-services',
        headers: editorHeaders,
        payload: {
          titleTa: 'Test',
          titleEn: 'Test',
          descriptionTa: 'Desc',
          descriptionEn: 'Desc',
          buttonTextTa: 'Go',
          buttonTextEn: 'Go',
        },
      });
      assert.equal(forbidden.statusCode, 403);
    }

    // 3. Link & Access Safety: reject Admin URLs, /biodata-pdf (Admin route!), http://, javascript:, credentials in URL, unknown internal paths
    const unsafeUrls: Array<{ url: string; actionType: string }> = [
      { url: 'https://admin.vaishyutamilcalendar.in/settings', actionType: 'EXTERNAL_URL' },
      { url: 'http://insecure.example.com', actionType: 'EXTERNAL_URL' },
      { url: 'javascript:alert(1)', actionType: 'EXTERNAL_URL' },
      { url: 'https://user:secret@example.com/path', actionType: 'EXTERNAL_URL' },
      { url: '/admin/dashboard', actionType: 'INTERNAL_ROUTE' },
      { url: '/biodata-pdf', actionType: 'INTERNAL_ROUTE' },
      { url: '/api/v1/admin/me', actionType: 'INTERNAL_ROUTE' },
      { url: '/non-existent-unapproved-route', actionType: 'INTERNAL_ROUTE' },
      { url: 'http://localhost:5174/dashboard', actionType: 'EXTERNAL_URL' },
    ];
    for (const bad of unsafeUrls) {
      const res = await app.inject({
        method: 'PUT',
        url: `/api/v1/admin/home-services/${String(originalCard1.id)}`,
        headers: adminHeaders,
        payload: { destinationUrl: bad.url, actionType: bad.actionType },
      });
      assert.equal(res.statusCode, 400, `Expected 400 rejecting unsafe URL: ${bad.url}`);
    }

    // 4. Image Upload: reject spoofed PNG bytes (400), accept real PNG & serve cleanly from public media route
    const badImg = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/home-services/upload-image',
      headers: adminHeaders,
      payload: {
        fileName: 'evil.png',
        mimeType: 'image/png',
        base64Data: Buffer.from('<svg onload=alert(1)></svg>').toString('base64'),
      },
    });
    assert.equal(badImg.statusCode, 400);
    assert.equal(badImg.json().error.code, 'INVALID_IMAGE_FORMAT');

    const goodImg = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/home-services/upload-image',
      headers: adminHeaders,
      payload: {
        fileName: 'biodata-card.png',
        mimeType: 'image/png',
        base64Data: `data:image/png;base64,${VALID_1X1_PNG_B64}`,
      },
    });
    assert.equal(goodImg.statusCode, 200);
    uploadedMediaId = goodImg.json().data.mediaId;
    const uploadedUrl = goodImg.json().data.imageUrl as string;

    const mediaFetch = await app.inject({ method: 'GET', url: uploadedUrl });
    assert.equal(mediaFetch.statusCode, 200);
    assert.equal(mediaFetch.headers['content-type'], 'image/png');
    assert.equal(mediaFetch.headers['x-content-type-options'], 'nosniff');

    // 5. Admin updates Card 1 with HTTPS URL + uploaded image -> immediately reflected on Public Home Page!
    const updRes = await app.inject({
      method: 'PUT',
      url: `/api/v1/admin/home-services/${String(originalCard1.id)}`,
      headers: adminHeaders,
      payload: {
        destinationUrl: 'https://vaishyutamilcalendar.in/biodata',
        actionType: 'EXTERNAL_URL',
        imageMediaId: uploadedMediaId,
        imageUrl: uploadedUrl,
      },
    });
    assert.equal(updRes.statusCode, 200);

    const pubAfterUpd = await app.inject({ method: 'GET', url: '/api/v1/public/home-services' });
    const updatedCard1 = (pubAfterUpd.json().data.items as Array<Record<string, unknown>>).find(
      (c) => c.id === originalCard1!.id
    );
    assert.equal(updatedCard1?.destinationUrl, 'https://vaishyutamilcalendar.in/biodata');
    assert.equal(updatedCard1?.imageUrl, uploadedUrl);

    // 6. Coming Soon mode hides destinationUrl on public API so invalid/unready links cannot open!
    const csRes = await app.inject({
      method: 'PUT',
      url: `/api/v1/admin/home-services/${String(originalCard1.id)}`,
      headers: adminHeaders,
      payload: { comingSoon: true },
    });
    assert.equal(csRes.statusCode, 200);
    const pubCs = await app.inject({ method: 'GET', url: '/api/v1/public/home-services' });
    const csCard1 = (pubCs.json().data.items as Array<Record<string, unknown>>).find(
      (c) => c.id === originalCard1!.id
    );
    assert.equal(csCard1?.comingSoon, true);
    assert.equal(csCard1?.destinationUrl, null, 'Coming Soon cards must not expose active destination URL');

    // 7. Create a 5th dynamic card, verify public visibility, then disable it & confirm hidden from public!
    const create5 = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/home-services',
      headers: adminHeaders,
      payload: {
        slug: 'test-dynamic-temple-seva',
        titleTa: 'கோவில் சேவைகள்',
        titleEn: 'Temple Services',
        descriptionTa: 'ஆன்மீக சேவைகள் மற்றும் வழிபாட்டு விவரங்கள்.',
        descriptionEn: 'Temple and spiritual services.',
        buttonTextTa: 'பார்க்க',
        buttonTextEn: 'Explore',
        destinationUrl: 'https://vaishyutamilcalendar.in/temples',
        actionType: 'EXTERNAL_URL',
        displayOrder: 5,
        isEnabled: true,
        comingSoon: false,
      },
    });
    assert.equal(create5.statusCode, 201);
    createdCardId = create5.json().data.item.id;

    const pubWith5 = await app.inject({ method: 'GET', url: '/api/v1/public/home-services' });
    assert.equal(pubWith5.json().data.items.length, 5);

    // Disable 5th card -> MUST disappear from public endpoint!
    await app.inject({
      method: 'PUT',
      url: `/api/v1/admin/home-services/${createdCardId}`,
      headers: adminHeaders,
      payload: { isEnabled: false },
    });
    const pubDisabled5 = await app.inject({ method: 'GET', url: '/api/v1/public/home-services' });
    assert.equal(pubDisabled5.json().data.items.length, 4);

    // Re-enable 5th card for click analytics testing!
    await app.inject({
      method: 'PUT',
      url: `/api/v1/admin/home-services/${createdCardId}`,
      headers: adminHeaders,
      payload: { isEnabled: true },
    });

    // 8. Verify unconfigured / Coming Soon clicks are NOT recorded as successful clicks!
    const unconfClick = await app.inject({
      method: 'POST',
      url: `/api/v1/public/home-services/${String(originalCard1.id)}/click`,
      payload: { anonymousSessionId: 'anon_hs_unconfigured_check', platform: 'WEBSITE' },
    });
    assert.equal(unconfClick.statusCode, 200);
    assert.equal(unconfClick.json().data.recorded, false);
    assert.equal(unconfClick.json().data.reason, 'COMING_SOON');

    // Click Tracking + 5s Accidental Duplicate Protection + Distinct Total Clicks vs Unique Anonymous Sessions + IST Date Filters
    const clickA1 = await app.inject({
      method: 'POST',
      url: `/api/v1/public/home-services/${createdCardId}/click`,
      payload: { anonymousSessionId: 'anon_hs_sess_alpha', platform: 'WEBSITE' },
    });
    assert.equal(clickA1.statusCode, 200);
    assert.equal(clickA1.json().data.recorded, true);

    // Immediate accidental double-click from same session within 5s -> deduplicated!
    const clickADup = await app.inject({
      method: 'POST',
      url: `/api/v1/public/home-services/${createdCardId}/click`,
      payload: { anonymousSessionId: 'anon_hs_sess_alpha', platform: 'WEBSITE' },
    });
    assert.equal(clickADup.statusCode, 200);
    assert.equal(clickADup.json().data.recorded, false);
    assert.equal(clickADup.json().data.deduplicated, true);

    // Different anonymous session -> recorded!
    const clickB1 = await app.inject({
      method: 'POST',
      url: `/api/v1/public/home-services/${createdCardId}/click`,
      payload: { anonymousSessionId: 'anon_hs_sess_beta', platform: 'ANDROID_APP' },
    });
    assert.equal(clickB1.statusCode, 200);
    assert.equal(clickB1.json().data.recorded, true);

    // Simulate genuine subsequent click from alpha (>10s later) + 1 click from yesterday IST
    const today = todayIstDate();
    const yesterday = addUtcDays(today, -1);
    await db.query(
      `UPDATE home_service_clicks SET clicked_at = NOW() - INTERVAL '15 seconds' WHERE id = $1`,
      [clickA1.json().data.clickId]
    );
    const clickA2 = await app.inject({
      method: 'POST',
      url: `/api/v1/public/home-services/${createdCardId}/click`,
      payload: { anonymousSessionId: 'anon_hs_sess_alpha', platform: 'WEBSITE' },
    });
    assert.equal(clickA2.json().data.recorded, true);

    await db.query(
      `INSERT INTO home_service_clicks (service_id, clicked_at, clicked_date_ist, action_type, platform, anonymous_session_id)
       VALUES ($1, NOW() - INTERVAL '1 day', $2::date, 'EXTERNAL_URL', 'WEBSITE', 'anon_hs_sess_gamma')`,
      [createdCardId, yesterday]
    );

    const anaRes = await app.inject({
      method: 'GET',
      url: `/api/v1/admin/home-services/analytics?fromDate=${yesterday}&toDate=${today}`,
      headers: adminHeaders,
    });
    assert.equal(anaRes.statusCode, 200);
    const ana = anaRes.json().data;
    const svcRow = (ana.perService as Array<Record<string, unknown>>).find(
      (r) => r.serviceId === createdCardId
    ) as {
      today: { totalClicks: number; uniqueAnonymousSessions: number };
      yesterday: { totalClicks: number; uniqueAnonymousSessions: number };
      last7Days: { totalClicks: number; uniqueAnonymousSessions: number };
      total: { totalClicks: number; uniqueAnonymousSessions: number };
    };
    assert.ok(svcRow);
    // Today: 3 total clicks (alpha×2 + beta×1), 2 unique anonymous sessions (alpha, beta)!
    assert.equal(svcRow.today.totalClicks, 3);
    assert.equal(svcRow.today.uniqueAnonymousSessions, 2);
    // Yesterday: 1 click (gamma)
    assert.equal(svcRow.yesterday.totalClicks, 1);
    assert.equal(svcRow.yesterday.uniqueAnonymousSessions, 1);
    // Last 7 days / Total: 4 total clicks, 3 unique anonymous sessions!
    assert.equal(svcRow.last7Days.totalClicks, 4);
    assert.equal(svcRow.last7Days.uniqueAnonymousSessions, 3);
    assert.equal(svcRow.total.totalClicks, 4);
    assert.equal(svcRow.total.uniqueAnonymousSessions, 3);
  } finally {
    // Restore Card 1 cleanly to its verified INTERNAL_ROUTE (/premium/biodata) & clean temporary test rows
    if (originalCard1) {
      await db
        .query(
          `UPDATE home_page_services
           SET action_type = 'INTERNAL_ROUTE',
               destination_url = '/premium/biodata',
               image_media_id = NULL,
               image_url = NULL,
               coming_soon = FALSE,
               is_enabled = TRUE
           WHERE id = $1`,
          [originalCard1.id]
        )
        .catch(() => {});
    }
    if (originalBiodataTemplateRow) {
      await db
        .query(
          `UPDATE biodata_template_config SET config_json = $1::jsonb, price_inr = $2 WHERE id = 1`,
          [JSON.stringify(originalBiodataTemplateRow.config_json), originalBiodataTemplateRow.price_inr]
        )
        .catch(() => {});
    }
    for (const cid of createdClickIds) {
      await db.query(`DELETE FROM home_service_clicks WHERE id = $1`, [cid]).catch(() => {});
    }
    if (createdCardId) {
      await db.query(`DELETE FROM home_page_services WHERE id = $1`, [createdCardId]).catch(() => {});
    }
    if (uploadedMediaId) {
      await db.query(`DELETE FROM home_service_media WHERE id = $1`, [uploadedMediaId]).catch(() => {});
    }
    for (const sid of createdStaffIds) {
      await db.query(`DELETE FROM admin_audit_logs WHERE actor_staff_id = $1`, [sid]).catch(() => {});
      await db.query(`DELETE FROM staff_users WHERE id = $1`, [sid]).catch(() => {});
    }
    await app.close();
    await db.close();
  }
});
