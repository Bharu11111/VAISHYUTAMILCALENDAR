import assert from 'node:assert/strict';
import test from 'node:test';
import { buildApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import { createPgDatabase } from '../dist/db/pool.js';
import type { FirebaseService } from '../src/services/firebase.js';
import type { StorageService } from '../src/services/gcs.js';

const DATABASE_URL =
  process.env.DATABASE_URL || 'postgresql://postgres:vaishyu_local_dev@127.0.0.1:5432/vaishyu_calendar';
const ASTROLOGY_ENGINE_URL = process.env.ASTROLOGY_ENGINE_URL || 'http://127.0.0.1:8090';

// Independent Parashara D9 Navamsa reference formula (element-based):
// Fire (1,5,9) -> start 1 (Aries); Earth (2,6,10) -> start 10 (Capricorn);
// Air (3,7,11) -> start 7 (Libra); Water (4,8,12) -> start 4 (Cancer).
function independentParasharaNavamsa(siderealLon: number): number {
  const lon = ((siderealLon % 360) + 360) % 360;
  const rasi = Math.floor(lon / 30) + 1;
  const degInRasi = lon % 30;
  const navamsaIndex0 = Math.floor((degInRasi * 9) / 30); // 0..8
  const elementGroup = (rasi - 1) % 4; // 0=Fire, 1=Earth, 2=Air, 3=Water
  const startSign = [1, 10, 7, 4][elementGroup];
  return ((startSign - 1 + navamsaIndex0) % 12) + 1;
}

const VIMSHOTTARI_YEARS: Record<string, number> = {
  KE: 7, VE: 20, SU: 6, MO: 10, MA: 7, RA: 18, JU: 16, SA: 19, ME: 17,
};
const NAKSHATRA_LORD_SEQ = ['KE', 'VE', 'SU', 'MO', 'MA', 'RA', 'JU', 'SA', 'ME'];

const fakeFirebase: FirebaseService = {
  async verifyIdToken(token: string) {
    if (token === 'bio-super-admin') {
      return {
        uid: 'fb-bio-super',
        email: 'bio.super@vaishyutamilcalendar.in',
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

test('Automatic Jathagam in Matrimonial Biodata: Multi-Location Astronomical Cross-Check, D1/D9 Parashara Math, Vimshottari Dasha/Bhukti Continuity, Birth-Time Accuracy & Admin Config Sync', async () => {
  const env = loadEnv({
    NODE_ENV: 'test',
    AUTH_MODE: 'firebase',
    DATABASE_URL,
    ASTROLOGY_ENGINE_URL,
    PGSSLMODE: 'disable',
    FIREBASE_PROJECT_ID: 'mithra-tamil-calender',
    INTERNAL_JOB_TOKEN: '',
  });
  const db = createPgDatabase(env);
  const { app } = await buildApp({ env, db, firebase: fakeFirebase, storage: fakeStorage });

  const adminHeaders = { authorization: 'Bearer bio-super-admin' };
  let createdStaffId: string | null = null;
  let origTemplateRow: { config_json: Record<string, unknown>; price_inr: number } | null = null;

  try {
    // Provision temporary SUPER_ADMIN for template config sync test
    const superRole = await db.query<{ id: string }>(`SELECT id FROM staff_roles WHERE code = 'SUPER_ADMIN' LIMIT 1`);
    const sRes = await db.query<{ id: string }>(
      `INSERT INTO staff_users (firebase_uid, name, email, role_id, status)
       VALUES ('fb-bio-super', 'Bio Super Admin', 'bio.super@vaishyutamilcalendar.in', $1, 'ACTIVE')
       ON CONFLICT (email) DO UPDATE SET firebase_uid = EXCLUDED.firebase_uid, status = 'ACTIVE'
       RETURNING id`,
      [superRole.rows[0].id]
    );
    createdStaffId = sRes.rows[0].id;

    // ------------------------------------------------------------------------
    // 1. MULTI-LOCATION KNOWN BIRTH EXAMPLES WITH INDEPENDENT CROSS-CHECKS
    // ------------------------------------------------------------------------
    const cases = [
      {
        label: 'Chennai 1995-05-15 06:45 IST',
        payload: {
          birthDate: '1995-05-15',
          birthTime: '06:45',
          birthTimeAccuracy: 'EXACT',
          birthPlaceName: 'Chennai, Tamil Nadu, India',
          latitude: 13.0827,
          longitude: 80.2707,
          timezone: 'Asia/Kolkata',
        },
        expectedUtcPrefix: '1995-05-15T01:15:00',
        expectedAyanamsaRange: [23.75, 23.82] as [number, number],
      },
      {
        label: 'Madurai 1992-11-22 18:30 IST',
        payload: {
          birthDate: '1992-11-22',
          birthTime: '18:30',
          birthTimeAccuracy: 'EXACT',
          birthPlaceName: 'Madurai, Tamil Nadu, India',
          latitude: 9.9252,
          longitude: 78.1198,
          timezone: 'Asia/Kolkata',
        },
        expectedUtcPrefix: '1992-11-22T13:00:00',
        expectedAyanamsaRange: [23.72, 23.79] as [number, number],
      },
      {
        label: 'Singapore 1998-08-03 14:15 SGT (Non-IST Timezone)',
        payload: {
          birthDate: '1998-08-03',
          birthTime: '14:15',
          birthTimeAccuracy: 'EXACT',
          birthPlaceName: 'Singapore',
          latitude: 1.3521,
          longitude: 103.8198,
          timezone: 'Asia/Singapore',
        },
        expectedUtcPrefix: '1998-08-03T06:15:00',
        expectedAyanamsaRange: [23.80, 23.87] as [number, number],
      },
      {
        label: 'Pollachi 2000-01-14 09:00 IST (Thai Pongal Makara Sankranti)',
        payload: {
          birthDate: '2000-01-14',
          birthTime: '09:00',
          birthTimeAccuracy: 'EXACT',
          birthPlaceName: 'Pollachi, Tamil Nadu, India',
          latitude: 10.6582,
          longitude: 77.0087,
          timezone: 'Asia/Kolkata',
        },
        expectedUtcPrefix: '2000-01-14T03:30:00',
        expectedAyanamsaRange: [23.83, 23.88] as [number, number],
      },
    ];

    const calculatedOutputs: Array<{ label: string; data: Record<string, unknown> }> = [];

    for (const c of cases) {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/jathagam/calculate',
        payload: c.payload,
      });
      assert.equal(res.statusCode, 200, `${c.label} failed: ${res.body}`);
      const data = res.json().data;
      calculatedOutputs.push({ label: c.label, data });

      // A. Exact UTC conversion & coordinates preserved (never Pollachi substituted)
      assert.ok(
        String(data.birthInput.birthUtc).startsWith(c.expectedUtcPrefix),
        `${c.label}: expected UTC ${c.expectedUtcPrefix}, got ${data.birthInput.birthUtc}`
      );
      assert.equal(data.birthInput.latitude, c.payload.latitude);
      assert.equal(data.birthInput.longitude, c.payload.longitude);
      assert.equal(data.birthInput.timezone, c.payload.timezone);

      // B. Lahiri Ayanamsa within IAE/Thirukanitham astronomical tolerance
      const ayan = Number(data.ayanamsaDeg);
      assert.ok(
        ayan >= c.expectedAyanamsaRange[0] && ayan <= c.expectedAyanamsaRange[1],
        `${c.label}: Lahiri ayanamsa ${ayan} outside expected ${c.expectedAyanamsaRange.join('-')}`
      );

      // C. Tamil Birth Date computed
      assert.ok(data.tamilBirthDate?.tamilDateLabel?.ta, `${c.label}: Tamil birth date missing`);

      // D. All 10 points (LG + 9 Navagrahas) present and verified against independent formulas
      const pts = data.planetaryPositions as Array<{
        planetCode: string;
        siderealLongitude: number;
        rasiCode: number;
        nakshatraCode: number;
        pada: number;
        navamsaRasiCode: number;
      }>;
      assert.equal(pts.length, 10, `${c.label}: expected LG + 9 planets`);
      const codes = pts.map((p) => p.planetCode);
      assert.deepEqual(codes, ['LG', 'SU', 'MO', 'MA', 'ME', 'JU', 'VE', 'SA', 'RA', 'KE']);

      // Rahu and Ketu must be exactly 180 deg apart
      const rahu = pts.find((p) => p.planetCode === 'RA')!;
      const ketu = pts.find((p) => p.planetCode === 'KE')!;
      const nodeSep = Math.abs(((ketu.siderealLongitude - rahu.siderealLongitude + 360) % 360) - 180);
      assert.ok(nodeSep < 0.01, `${c.label}: Rahu-Ketu separation drift ${nodeSep}`);

      // Independent verification of Rasi, Nakshatra, Pada, and Parashara D9 Navamsa for every single point
      let d9DiffersFromD1Count = 0;
      for (const p of pts) {
        const expectedRasi = Math.floor(p.siderealLongitude / 30) + 1;
        const expectedNak = Math.floor((p.siderealLongitude * 27) / 360) + 1;
        const expectedPada = (Math.floor((p.siderealLongitude * 108) / 360) % 4) + 1;
        const expectedD9 = independentParasharaNavamsa(p.siderealLongitude);
        assert.equal(p.rasiCode, expectedRasi, `${c.label} ${p.planetCode} D1 mismatch`);
        assert.equal(p.nakshatraCode, expectedNak, `${c.label} ${p.planetCode} Nakshatra mismatch`);
        assert.equal(p.pada, expectedPada, `${c.label} ${p.planetCode} Pada mismatch`);
        assert.equal(p.navamsaRasiCode, expectedD9, `${c.label} ${p.planetCode} Parashara D9 mismatch`);
        if (p.navamsaRasiCode !== p.rasiCode) d9DiffersFromD1Count++;
      }
      assert.ok(d9DiffersFromD1Count >= 5, `${c.label}: D9 chart must not copy D1 positions`);

      // Verify D1 & D9 chart grids contain all 10 points cleanly
      const d1Count = Object.values(data.rasiChartD1 as Record<string, string[]>).reduce((a, b) => a + b.length, 0);
      const d9Count = Object.values(data.navamsaChartD9 as Record<string, string[]>).reduce((a, b) => a + b.length, 0);
      assert.equal(d1Count, 10);
      assert.equal(d9Count, 10);

      // E. Independent Vimshottari Dasha balance & Bhukti continuity verification
      const moon = pts.find((p) => p.planetCode === 'MO')!;
      const moonNakPos = (moon.siderealLongitude * 27) / 360;
      const moonNakIdx = Math.floor(moonNakPos);
      const expectedLord = NAKSHATRA_LORD_SEQ[moonNakIdx % 9];
      const expectedBalYears = VIMSHOTTARI_YEARS[expectedLord] * (1 - (moonNakPos - moonNakIdx));
      const bal = data.vimshottariDasha.birthDashaBalance;
      assert.equal(bal.lordCode, expectedLord, `${c.label}: Dasha balance lord mismatch`);
      assert.ok(
        Math.abs(bal.remainingYears - expectedBalYears) < 0.005,
        `${c.label}: Dasha balance years ${bal.remainingYears} != expected ${expectedBalYears}`
      );

      // Verify full 9-Mahadasha timeline continuity and Bhukti schedules
      const timeline = data.vimshottariDasha.mahadashaTimeline as Array<{
        lordCode: string;
        fullYears: number;
        startUtc: string;
        endUtc: string;
        bhuktis: Array<{ lordCode: string; startUtc: string; endUtc: string; durationDays: number }>;
      }>;
      assert.equal(timeline.length, 9);
      for (let i = 0; i < timeline.length; i++) {
        const md = timeline[i];
        assert.ok(md.bhuktis.length >= 1 && md.bhuktis.length <= 9);
        if (i > 0) {
          // Non-birth Mahadashas must have all 9 Bhuktis and match exact classical MD*Bhukti/120 duration
          assert.equal(md.bhuktis.length, 9, `${c.label} MD ${md.lordCode} must have 9 Bhuktis`);
          assert.equal(md.startUtc, timeline[i - 1].endUtc, `${c.label}: gap between Mahadashas`);
          for (const b of md.bhuktis) {
            const expectedDays = (md.fullYears * 365.2425 * VIMSHOTTARI_YEARS[b.lordCode]) / 120;
            assert.ok(
              Math.abs(b.durationDays - expectedDays) < 0.05,
              `${c.label} ${md.lordCode}-${b.lordCode} Bhukti days ${b.durationDays} != ${expectedDays}`
            );
          }
        }
        // Bhuktis within each Mahadasha must be contiguous
        for (let j = 1; j < md.bhuktis.length; j++) {
          assert.equal(md.bhuktis[j].startUtc, md.bhuktis[j - 1].endUtc);
        }
        assert.equal(md.bhuktis[md.bhuktis.length - 1].endUtc, md.endUtc);
      }

      // Active running Mahadasha & Bhukti must be populated
      assert.ok(data.vimshottariDasha.activeOnDate?.mahadasha?.lordCode);
      assert.ok(data.vimshottariDasha.activeOnDate?.bhukti?.lordCode);
    }

    // Verify 2000-01-14 09:00 IST (morning before 22:53 IST Makara Sankranti): Sun ~269.41 deg (Margazhi 30)
    const pongalEveSun = (calculatedOutputs[3].data.planetaryPositions as Array<{ planetCode: string; siderealLongitude: number }>).find(
      (p) => p.planetCode === 'SU'
    )!;
    assert.ok(
      pongalEveSun.siderealLongitude >= 269.3 && pongalEveSun.siderealLongitude <= 269.6,
      `Expected 2000-01-14 09:00 IST Sun ~269.41 deg (prior to 22:53 IST Makara Sankranti), got ${pongalEveSun.siderealLongitude}°`
    );

    // Cross-check 2000-01-15 06:30 IST (Thai 1 / Pongal sunrise): Sun MUST have crossed 270° into Makaram!
    const thai1Res = await app.inject({
      method: 'POST',
      url: '/api/v1/jathagam/calculate',
      payload: {
        birthDate: '2000-01-15',
        birthTime: '06:30',
        birthTimeAccuracy: 'EXACT',
        birthPlaceName: 'Pollachi, Tamil Nadu, India',
        latitude: 10.6582,
        longitude: 77.0087,
        timezone: 'Asia/Kolkata',
      },
    });
    assert.equal(thai1Res.statusCode, 200);
    const thai1Data = thai1Res.json().data;
    const thai1Sun = (thai1Data.planetaryPositions as Array<{ planetCode: string; siderealLongitude: number; rasiCode: number }>).find(
      (p) => p.planetCode === 'SU'
    )!;
    assert.equal(thai1Sun.rasiCode, 10, 'Sun must be in Makaram (Rasi 10) on Thai 1 (2000-01-15 06:30 IST)');
    assert.ok(thai1Sun.siderealLongitude >= 270.1 && thai1Sun.siderealLongitude <= 270.6);
    assert.equal(thai1Data.tamilBirthDate.tamilDateLabel.en, 'Thai 1');

    // ------------------------------------------------------------------------
    // 2. BIRTH TIME UNKNOWN & APPROXIMATE ACCURACY ENFORCEMENT
    // ------------------------------------------------------------------------
    const unknownRes = await app.inject({
      method: 'POST',
      url: '/api/v1/jathagam/calculate',
      payload: {
        birthDate: '1995-05-15',
        birthTime: null,
        birthTimeAccuracy: 'UNKNOWN',
        birthPlaceName: 'Chennai, Tamil Nadu, India',
        latitude: 13.0827,
        longitude: 80.2707,
        timezone: 'Asia/Kolkata',
      },
    });
    assert.equal(unknownRes.statusCode, 200);
    const unk = unknownRes.json().data;
    assert.equal(unk.lagna, null, 'Lagna must be NULL when birth time is unknown');
    assert.equal(unk.navamsaChartD9, null, 'D9 Navamsa must be NULL when birth time is unknown');
    assert.equal(unk.lagnaReliable, false);
    assert.equal(unk.navamsaReliable, false);
    assert.ok(unk.accuracyWarning?.ta && unk.accuracyWarning?.en, 'Accuracy warning required for UNKNOWN time');
    const unkD1Planets = Object.values(unk.rasiChartD1 as Record<string, string[]>).flat();
    assert.ok(!unkD1Planets.includes('LG'), 'LG must not appear in D1 when birth time is unknown');
    assert.equal(unkD1Planets.length, 9);

    const approxRes = await app.inject({
      method: 'POST',
      url: '/api/v1/jathagam/calculate',
      payload: {
        birthDate: '1995-05-15',
        birthTime: '06:45',
        birthTimeAccuracy: 'APPROXIMATE',
        latitude: 13.0827,
        longitude: 80.2707,
        timezone: 'Asia/Kolkata',
      },
    });
    assert.equal(approxRes.statusCode, 200);
    assert.equal(approxRes.json().data.lagnaReliable, false);
    assert.ok(approxRes.json().data.accuracyWarning?.ta);

    // ------------------------------------------------------------------------
    // 3. STRICT VALIDATION (Missing birthTime on EXACT, Invalid TZ, Missing Coords)
    // ------------------------------------------------------------------------
    const badNoTime = await app.inject({
      method: 'POST',
      url: '/api/v1/jathagam/calculate',
      payload: {
        birthDate: '1995-05-15',
        birthTimeAccuracy: 'EXACT',
        latitude: 13.0827,
        longitude: 80.2707,
        timezone: 'Asia/Kolkata',
      },
    });
    assert.equal(badNoTime.statusCode, 400);

    const badTz = await app.inject({
      method: 'POST',
      url: '/api/v1/jathagam/calculate',
      payload: {
        birthDate: '1995-05-15',
        birthTime: '06:45',
        latitude: 13.0827,
        longitude: 80.2707,
        timezone: 'Mars/Olympus_Mons',
      },
    });
    assert.equal(badTz.statusCode, 400);

    // ------------------------------------------------------------------------
    // 4. ADMIN BIODATA HOROSCOPE CONFIG SYNC -> PUBLIC ENDPOINT
    // ------------------------------------------------------------------------
    const origRes = await db.query<{ config_json: Record<string, unknown>; price_inr: number }>(
      `SELECT config_json, price_inr FROM biodata_template_config WHERE id = 1`
    );
    origTemplateRow = origRes.rows[0] ?? { config_json: {}, price_inr: 10 };

    const putCfg = await app.inject({
      method: 'PUT',
      url: '/api/v1/admin/biodata/template',
      headers: adminHeaders,
      payload: {
        priceInr: 10,
        configJson: {
          horoscopeConfig: {
            autoJathagamEnabled: true,
            showRasiChart: true,
            showNavamsaChart: true,
            showDashaBhukti: true,
            showPlanetaryDetails: false,
            chartStyle: 'royal_gold',
            labelLanguage: 'ta',
          },
        },
      },
    });
    assert.equal(putCfg.statusCode, 200);

    const pubCfg = await app.inject({ method: 'GET', url: '/api/v1/public/biodata/template' });
    assert.equal(pubCfg.statusCode, 200);
    assert.equal(pubCfg.json().data.configJson.horoscopeConfig.chartStyle, 'royal_gold');
    assert.equal(pubCfg.json().data.configJson.horoscopeConfig.showPlanetaryDetails, false);
    assert.equal(pubCfg.json().data.configJson.horoscopeConfig.labelLanguage, 'ta');
  } finally {
    if (origTemplateRow) {
      await db
        .query(`UPDATE biodata_template_config SET config_json = $1::jsonb, price_inr = $2 WHERE id = 1`, [
          JSON.stringify(origTemplateRow.config_json),
          origTemplateRow.price_inr,
        ])
        .catch(() => {});
    }
    if (createdStaffId) {
      await db.query(`DELETE FROM admin_audit_logs WHERE actor_staff_id = $1`, [createdStaffId]).catch(() => {});
      await db.query(`DELETE FROM staff_users WHERE id = $1`, [createdStaffId]).catch(() => {});
    }
    await app.close();
    await db.close();
  }
});
