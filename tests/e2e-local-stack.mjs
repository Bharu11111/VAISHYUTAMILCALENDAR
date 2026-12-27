/**
 * Vaishyu Tamil Calendar — Local End-to-End (E2E) Full-Stack Verification Script
 * STRICTLY LOCAL ONLY (Zero GCP billing, zero cloud deployment, zero APK build).
 *
 * Tests together:
 *   1. Docker & Nginx configuration hygiene + frontend secret-leak scan
 *   2. Live Local PostgreSQL 16.11 (`vaishyu_calendar`)
 *   3. Live Self-Owned Astrology Engine (`services/astrology-engine` on 127.0.0.1:18090)
 *   4. Live Compiled Central REST API (`services/api/dist/index.js` on 127.0.0.1:18085)
 *   5. Cross-service API -> Astrology Engine -> PostgreSQL end-to-end flows
 *   6. Production build artifacts (`apps/user-web/dist` & `apps/admin-web/dist`)
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const ENGINE_PORT = 18090;
const API_PORT = 18085;
const INTERNAL_TOKEN = 'local-e2e-verification-token-2026-secure';
const DATABASE_URL =
  process.env.TEST_DATABASE_URL || 'postgres://postgres:vaishyu_local_dev@127.0.0.1:5432/vaishyu_calendar';

const results = [];

async function runCheck(name, fn) {
  const start = Date.now();
  try {
    await fn();
    results.push({ name, status: 'PASS', ms: Date.now() - start });
    console.log(`  PASS  ${name} (${Date.now() - start}ms)`);
  } catch (err) {
    results.push({ name, status: 'FAIL', ms: Date.now() - start, error: err?.message || String(err) });
    console.error(`  FAIL  ${name}: ${err?.message || err}`);
  }
}

async function waitForHealth(url, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
      if (res.ok) return await res.json();
    } catch {
      // Retry until ready
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Service failed to become healthy within ${timeoutMs}ms: ${url}`);
}

function walkFiles(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, exts, out);
    else if (exts.some((e) => entry.name.endsWith(e))) out.push(full);
  }
  return out;
}

async function main() {
  console.log('\n=== Vaishyu Tamil Calendar — Local Full-Stack E2E Verification ===\n');

  // 1. Static Docker, Nginx & Secret Hygiene Verification
  await runCheck('E2E-01: All 4 Cloud Run Dockerfiles exist, run non-root, and expose expected ports', async () => {
    const dockerfiles = [
      { rel: 'apps/user-web/Dockerfile', port: 'EXPOSE 8080', user: 'USER nginx' },
      { rel: 'apps/admin-web/Dockerfile', port: 'EXPOSE 8080', user: 'USER nginx' },
      { rel: 'services/api/Dockerfile', port: 'EXPOSE 8080', user: 'USER appuser' },
      { rel: 'services/astrology-engine/Dockerfile', port: 'EXPOSE 8090', user: 'USER appuser' },
    ];
    for (const df of dockerfiles) {
      const content = fs.readFileSync(path.join(ROOT, df.rel), 'utf8');
      assert.ok(content.includes(df.port), `${df.rel} missing ${df.port}`);
      assert.ok(content.includes(df.user), `${df.rel} missing non-root ${df.user}`);
    }
    const dockerignore = fs.readFileSync(path.join(ROOT, '.dockerignore'), 'utf8');
    assert.ok(dockerignore.includes('.env') && dockerignore.includes('apps/mobile/android'));
  });

  await runCheck('E2E-02: Website & Admin Nginx configs enforce SPA routing, /healthz & security headers', async () => {
    const webNginx = fs.readFileSync(path.join(ROOT, 'apps/user-web/nginx.conf'), 'utf8');
    const adminNginx = fs.readFileSync(path.join(ROOT, 'apps/admin-web/nginx.conf'), 'utf8');
    assert.ok(webNginx.includes('listen 8080') && webNginx.includes('try_files $uri $uri/ /index.html') && webNginx.includes('/healthz'));
    assert.ok(adminNginx.includes('listen 8080') && adminNginx.includes('noindex, nofollow') && adminNginx.includes('X-Frame-Options "DENY"'));
  });

  await runCheck('E2E-03: Frontend source code contains zero exposed backend secrets or private keys', async () => {
    const files = [
      ...walkFiles(path.join(ROOT, 'apps/user-web/src'), ['.ts', '.tsx']),
      ...walkFiles(path.join(ROOT, 'apps/admin-web/src'), ['.ts', '.tsx']),
    ];
    const forbiddenPatterns = [
      /BEGIN (RSA |EC )?PRIVATE KEY/i,
      /postgres(ql)?:\/\/[^/\s]+:[^@\s]+@/i,
      /RAZORPAY_KEY_SECRET\s*[:=]\s*['"][^'"]{6,}/i,
      /service_role[_-]?key\s*[:=]\s*['"][^'"]{6,}/i,
      /eyJ[A-Za-z0-9_-]{30,}\.[A-Za-z0-9_-]{30,}\.[A-Za-z0-9_-]{20,}/,
    ];
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf8');
      for (const pat of forbiddenPatterns) {
        assert.ok(!pat.test(text), `Potential secret pattern ${pat} found in ${file}`);
      }
    }
  });

  await runCheck('E2E-04: Production Vite build bundles exist for User Website and Admin Panel', async () => {
    assert.ok(fs.existsSync(path.join(ROOT, 'apps/user-web/dist/index.html')));
    assert.ok(fs.existsSync(path.join(ROOT, 'apps/admin-web/dist/index.html')));
  });

  // 2. Boot Real Local Astrology Engine + Real Compiled Central Fastify API
  const pyExe = path.join(ROOT, 'services/astrology-engine/.venv/Scripts/python.exe');
  assert.ok(fs.existsSync(pyExe), `Missing engine Python venv at ${pyExe}`);

  const engineProc = spawn(
    pyExe,
    ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', String(ENGINE_PORT)],
    {
      cwd: path.join(ROOT, 'services/astrology-engine'),
      env: { ...process.env, INTERNAL_JOB_TOKEN: INTERNAL_TOKEN, DATABASE_URL },
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );

  const apiProc = spawn(process.execPath, [path.join(ROOT, 'services/api/dist/index.js')], {
    cwd: path.join(ROOT, 'services/api'),
    env: {
      ...process.env,
      NODE_ENV: 'development',
      PORT: String(API_PORT),
      HOST: '127.0.0.1',
      LOG_LEVEL: 'error',
      DATABASE_URL,
      AUTH_MODE: 'firebase',
      FIREBASE_PROJECT_ID: 'mithra-tamil-calender',
      ASTROLOGY_ENGINE_URL: `http://127.0.0.1:${ENGINE_PORT}`,
      INTERNAL_JOB_TOKEN: INTERNAL_TOKEN,
      CORS_ALLOWED_ORIGINS: 'https://vaishyutamilcalendar.in,https://admin.vaishyutamilcalendar.in,http://localhost:5173',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  try {
    await runCheck('E2E-05: Live Astrology Engine (/health) loads local NASA JPL de440s.bsp offline', async () => {
      const h = await waitForHealth(`http://127.0.0.1:${ENGINE_PORT}/health`);
      assert.equal(h.ok, true);
      assert.equal(h.ephemerisFile, 'de440s.bsp');
      assert.equal(h.ephemerisLoaded, true);
    });

    await runCheck('E2E-06: Live Central API (/health) connects to PostgreSQL 16.11 & verifies Firebase project_id', async () => {
      const h = await waitForHealth(`http://127.0.0.1:${API_PORT}/health`);
      assert.equal(h.ok, true);
      assert.equal(h.data.service, 'vaishyu-api');
      assert.equal(h.data.firebaseProjectId, 'mithra-tamil-calender');
      assert.equal(h.data.database.ok, true);
    });

    await runCheck('E2E-07: Live Public Bootstrap, Masters (12/12/27/30/27/11) & Locations (11) from PostgreSQL', async () => {
      const [bootRes, mastersRes, locRes] = await Promise.all([
        fetch(`http://127.0.0.1:${API_PORT}/api/v1/public/bootstrap`),
        fetch(`http://127.0.0.1:${API_PORT}/api/v1/public/masters`),
        fetch(`http://127.0.0.1:${API_PORT}/api/v1/public/locations`),
      ]);
      assert.equal(bootRes.status, 200);
      assert.equal(mastersRes.status, 200);
      assert.equal(locRes.status, 200);
      const masters = (await mastersRes.json()).data;
      assert.equal(masters.tamilMonths.length, 12);
      assert.equal(masters.rasis.length, 12);
      assert.equal(masters.nakshatras.length, 27);
      assert.equal(masters.tithis.length, 30);
      assert.equal(masters.yogas.length, 27);
      assert.equal(masters.karanas.length, 11);
      assert.equal((await locRes.json()).data.length, 11);
    });

    await runCheck('E2E-08: Cross-Service Live Jathagam (vaishyu-api -> vaishyu-astrology-engine -> Skyfield DE440s)', async () => {
      const res = await fetch(`http://127.0.0.1:${API_PORT}/api/v1/jathagam/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          birthDate: '1994-05-18',
          birthTime: '06:45',
          latitude: 10.6582,
          longitude: 77.0087,
          timezone: 'Asia/Kolkata',
          targetDate: '2027-01-14',
        }),
      });
      assert.equal(res.status, 200);
      const data = (await res.json()).data;
      assert.equal(data.lagna.rasiCode, 2); // Rishabam
      assert.equal(data.planetaryPositions.length, 10);
      assert.equal(Object.values(data.rasiChartD1).flat().length, 10);
      assert.equal(Object.values(data.navamsaChartD9).flat().length, 10);
      assert.ok(data.vimshottariDasha.activeOnDate.sookshmaDasha.lordCode);
    });

    await runCheck('E2E-09: Unpublished Gochara returns official Tamil fallback & never fabricates data', async () => {
      const res = await fetch(`http://127.0.0.1:${API_PORT}/api/v1/gochara/daily?date=2031-04-14`);
      assert.equal(res.status, 200);
      const data = (await res.json()).data;
      assert.equal(data.available, false);
      assert.equal(data.unavailableMessage.ta, 'கோச்சாரத் தகவல்கள் தற்போது கிடைக்கவில்லை');
    });

    await runCheck('E2E-10: Live Zero-PII Analytics Heartbeat/Pageview, CORS, Auth 401 & Internal Job Token', async () => {
      const hb = await fetch(`http://127.0.0.1:${API_PORT}/api/v1/analytics/heartbeat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: 'anon_e2elocalstack001',
          platform: 'WEBSITE',
          route: '/panchangam',
          pageName: 'Panchangam',
        }),
      });
      assert.equal(hb.status, 200);

      const unauthUser = await fetch(`http://127.0.0.1:${API_PORT}/api/v1/me`);
      assert.equal(unauthUser.status, 401);

      const unauthAdmin = await fetch(`http://127.0.0.1:${API_PORT}/api/v1/admin/me`);
      assert.equal(unauthAdmin.status, 401);

      const badOrigin = await fetch(`http://127.0.0.1:${API_PORT}/health`, {
        headers: { Origin: 'https://unauthorized.example' },
      });
      assert.equal(badOrigin.status, 403);

      const goodOrigin = await fetch(`http://127.0.0.1:${API_PORT}/health`, {
        headers: { Origin: 'https://vaishyutamilcalendar.in' },
      });
      assert.equal(goodOrigin.status, 200);

      const jobUnauth = await fetch(`http://127.0.0.1:${API_PORT}/internal/jobs/expire-analytics-sessions`, {
        method: 'POST',
      });
      assert.equal(jobUnauth.status, 401);

      const jobAuth = await fetch(`http://127.0.0.1:${API_PORT}/internal/jobs/expire-analytics-sessions`, {
        method: 'POST',
        headers: { 'X-Internal-Job-Token': INTERNAL_TOKEN },
      });
      assert.equal(jobAuth.status, 200);

      const adsTxt = await fetch(`http://127.0.0.1:${API_PORT}/ads.txt`);
      assert.equal(adsTxt.status, 200);
    });
  } finally {
    apiProc.kill('SIGTERM');
    engineProc.kill('SIGTERM');
    // Clean up synthetic E2E analytics session row from PostgreSQL
    try {
      const pg = await import('../services/api/node_modules/pg/lib/index.js');
      const Client = pg.default?.Client ?? pg.Client;
      const client = new Client({ connectionString: DATABASE_URL });
      await client.connect();
      await client.query(`DELETE FROM analytics_active_sessions WHERE session_id = 'anon_e2elocalstack001'`);
      await client.end();
    } catch {
      // Ignore cleanup errors
    }
  }

  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  console.log(`\n=== E2E Summary: ${passed} Passed, ${failed} Failed (${results.length} Total) ===\n`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('[e2e] Fatal error:', err);
  process.exit(1);
});
