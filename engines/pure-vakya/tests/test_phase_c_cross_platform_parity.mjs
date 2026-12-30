/**
 * Phase C Cross-Platform Parity & Performance Benchmark Suite (Python <-> TypeScript).
 *
 * Tests `calculateDailyPanchangam` across:
 *   - 6 Tamil Nadu locations: Chennai, Madurai, Coimbatore, Trichy, Pollachi, Kanyakumari
 *   - 12 dates spanning 2025-2030 (Tamil New Years, Sankrantis, Solstices, 2028 Leap Day, Rahu transits)
 *   - 72 full unified Daily Panchangam responses verified field-for-field between Python and TypeScript
 *   - Performance benchmark across 365 full daily Panchangam computations in BOTH TypeScript and Python!
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..');
const require = createRequire(import.meta.url);

const esbuild = require(path.join(REPO_ROOT, 'node_modules', 'esbuild'));
const TMP_BUNDLE = path.join(REPO_ROOT, 'node_modules', '.cache', 'pure-vakya-c-test.cjs');
fs.mkdirSync(path.dirname(TMP_BUNDLE), { recursive: true });
esbuild.buildSync({
  entryPoints: [path.join(ENGINE_ROOT, 'typescript', 'src', 'index.ts')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  outfile: TMP_BUNDLE,
  logLevel: 'silent',
});

const tsVakya = require(TMP_BUNDLE);

const TN_CITIES = [
  { id: 'chennai', en: 'Chennai', ta: 'சென்னை', lat: 13.0827, lon: 80.2707 },
  { id: 'madurai', en: 'Madurai', ta: 'மதுரை', lat: 9.9252, lon: 78.1198 },
  { id: 'coimbatore', en: 'Coimbatore', ta: 'கோயம்புத்தூர்', lat: 11.0168, lon: 76.9558 },
  { id: 'trichy', en: 'Tiruchirappalli', ta: 'திருச்சிராப்பள்ளி', lat: 10.7905, lon: 78.7047 },
  { id: 'pollachi', en: 'Pollachi', ta: 'பொள்ளாச்சி', lat: 10.6580, lon: 77.0080 },
  { id: 'kanyakumari', en: 'Kanyakumari', ta: 'கன்னியாகுமரி', lat: 8.0883, lon: 77.5385 },
];

const DATES_2025_2030 = [
  '2025-04-14', // Viswavasu Chithirai 1
  '2025-04-26', // Vakya Rahu -> Kumbha
  '2026-01-14', // After-sunset Makara Sankranti (Margazhi 30)
  '2026-01-15', // Thai 1
  '2026-04-14', // Parabhava Chithirai 1
  '2026-08-17', // After-sunset Simha Sankranti (Aadi 32)
  '2026-11-13', // Vakya Rahu -> Makara
  '2026-12-31', // Margazhi 16 (Nithra capture)
  '2027-04-14', // Plavanga Chithirai 1
  '2028-02-29', // Leap Day
  '2029-04-14', // Saumya Chithirai 1
  '2030-04-14', // Sadharana Chithirai 1
];

const pyExe = path.join(REPO_ROOT, 'services', 'astrology-engine', '.venv', 'Scripts', 'python.exe');
const pyScript = `
import json, sys, time
from datetime import date, timedelta
sys.path.insert(0, ${JSON.stringify(path.join(ENGINE_ROOT, 'python'))})
from pure_vakya import PureVakyaEngine, calculate_daily_panchangam

payload = json.loads(sys.stdin.read())
eng = PureVakyaEngine.create_phase_b5_default()
rows = []
for c in payload["cities"]:
    for ds in payload["dates"]:
        rows.append(calculate_daily_panchangam(
            ds, c["lat"], c["lon"], "Asia/Kolkata",
            location_id=c["id"], location_name_en=c["en"], location_name_ta=c["ta"], engine=eng
        ))

# 365-day Python benchmark (Chennai 2027)
t0 = time.perf_counter()
d = date(2027, 1, 1)
for _ in range(365):
    calculate_daily_panchangam(d, 13.0827, 80.2707, "Asia/Kolkata", engine=eng)
    d += timedelta(days=1)
py_bench_ms = (time.perf_counter() - t0) * 1000.0
print(json.dumps({"rows": rows, "pyBench365Ms": py_bench_ms}))
`;

const pyRaw = execFileSync(pyExe, ['-c', pyScript], {
  input: JSON.stringify({ cities: TN_CITIES, dates: DATES_2025_2030 }),
  encoding: 'utf8',
  maxBuffer: 16 * 1024 * 1024,
});
const pyRes = JSON.parse(pyRaw);

let idx = 0;
let maxFloatDelta = 0;
for (const c of TN_CITIES) {
  for (const ds of DATES_2025_2030) {
    const p = pyRes.rows[idx++];
    const t = tsVakya.calculateDailyPanchangam({
      date: ds,
      latitude: c.lat,
      longitude: c.lon,
      timezone: 'Asia/Kolkata',
      locationId: c.id,
      locationNameEn: c.en,
      locationNameTa: c.ta,
    });

    assert.equal(t.engineVersion, p.engineVersion);
    assert.equal(t.calculationMethod, p.calculationMethod);
    assert.equal(t.overallStatus, p.overallStatus);

    // Ahargana exact parity
    assert.equal(t.ahargana.jdn, p.ahargana.jdn);
    assert.equal(t.ahargana.kaliAharganaInt, p.ahargana.kaliAharganaInt);
    assert.equal(t.ahargana.khandaInt, p.ahargana.khandaInt);
    assert.equal(t.ahargana.chandravakyaIndex, p.ahargana.chandravakyaIndex);
    assert.equal(t.ahargana.weekdayIndex, p.ahargana.weekdayIndex);

    // Sunrise/Sunset exact 0 ms parity
    assert.equal(Date.parse(t.sunriseSunset.sunriseIst), Date.parse(p.sunriseSunset.sunriseIst));
    assert.equal(Date.parse(t.sunriseSunset.sunsetIst), Date.parse(p.sunriseSunset.sunsetIst));

    // Tamil Calendar exact parity
    assert.equal(t.tamilCalendar.tamilYearIndex, p.tamilCalendar.tamilYearIndex);
    assert.equal(t.tamilCalendar.tamilYear.en, p.tamilCalendar.tamilYear.en);
    assert.equal(t.tamilCalendar.tamilMonthId, p.tamilCalendar.tamilMonthId);
    assert.equal(t.tamilCalendar.tamilMonth.en, p.tamilCalendar.tamilMonth.en);
    assert.equal(t.tamilCalendar.tamilDay, p.tamilCalendar.tamilDay);
    assert.equal(t.tamilCalendar.isMonthStart, p.tamilCalendar.isMonthStart);

    // Solar & Lunar Dhruva exact parity
    maxFloatDelta = Math.max(
      maxFloatDelta,
      Math.abs(t.solar.siderealLongitudeDeg - p.solar.siderealLongitudeDeg),
      Math.abs(t.solar.mandaphalaDeg - p.solar.mandaphalaDeg),
      Math.abs(t.sunriseSunset.palabhaAngulas - p.sunriseSunset.palabhaAngulas),
      Math.abs(t.sunriseSunset.carantaraMinutes - p.sunriseSunset.carantaraMinutes)
    );
    assert.ok(maxFloatDelta < 1e-10);
    assert.equal(t.lunar.status, p.lunar.status);
    assert.equal(t.lunar.dhruvaBaseArcsec, p.lunar.dhruvaBaseArcsec);

    // Planets (SU, MO, RA, KE) exact parity + pending list
    assert.deepEqual(t.planets.pendingPlanets, p.planets.pendingPlanets);
    for (const code of ['SU', 'MO', 'RA', 'KE']) {
      assert.ok(Math.abs(t.planets.positions[code].siderealLongitudeDeg - p.planets.positions[code].siderealLongitudeDeg) < 1e-10);
      assert.equal(t.planets.positions[code].rasiCode, p.planets.positions[code].rasiCode);
      assert.equal(t.planets.positions[code].nakshatraCode, p.planets.positions[code].nakshatraCode);
    }

    // Daily Timings exact parity (0 ms across Rahu/Yama/Kuligai, Abhijit, Durmuhurtham, 16 Gowri slots)
    assert.equal(t.dailyTimings.rahuKalam, p.dailyTimings.rahuKalam);
    assert.equal(t.dailyTimings.yamagandamDay, p.dailyTimings.yamagandamDay);
    assert.equal(t.dailyTimings.yamagandamNight, p.dailyTimings.yamagandamNight);
    assert.equal(t.dailyTimings.kuligai, p.dailyTimings.kuligai);
    assert.equal(t.dailyTimings.abhijitMuhurtham, p.dailyTimings.abhijitMuhurtham);
    assert.equal(t.dailyTimings.durmuhurtham, p.dailyTimings.durmuhurtham);
    assert.equal(Date.parse(t.dailyTimings.rahuKalamSunriseScaled.startsAtIst), Date.parse(p.dailyTimings.rahuKalamSunriseScaled.startsAtIst));
    assert.equal(t.dailyTimings.gowriPanchangamDay.length, 8);
    assert.equal(t.dailyTimings.gowriPanchangamNight.length, 8);
    for (let s = 0; s < 8; s++) {
      assert.equal(t.dailyTimings.gowriPanchangamDay[s].code, p.dailyTimings.gowriPanchangamDay[s].code);
      assert.equal(Date.parse(t.dailyTimings.gowriPanchangamDay[s].startsAtIst), Date.parse(p.dailyTimings.gowriPanchangamDay[s].startsAtIst));
      assert.equal(t.dailyTimings.gowriPanchangamNight[s].code, p.dailyTimings.gowriPanchangamNight[s].code);
      assert.equal(Date.parse(t.dailyTimings.gowriPanchangamNight[s].endsAtIst), Date.parse(p.dailyTimings.gowriPanchangamNight[s].endsAtIst));
    }
  }
}

// 365-day TypeScript benchmark (Chennai 2027)
const tsStart = performance.now();
const d0 = new Date(Date.UTC(2027, 0, 1));
for (let i = 0; i < 365; i++) {
  const cur = new Date(d0.getTime() + i * 86_400_000);
  const iso = cur.toISOString().slice(0, 10);
  tsVakya.calculateDailyPanchangam({ date: iso, latitude: 13.0827, longitude: 80.2707, timezone: 'Asia/Kolkata' });
}
const tsBench365Ms = performance.now() - tsStart;

console.log(
  `PHASE C PYTHON <-> TYPESCRIPT PARITY: ${TN_CITIES.length} TN cities x ${DATES_2025_2030.length} dates (2025-2030, ${pyRes.rows.length} unified API responses) PASSED (max float delta = ${maxFloatDelta.toExponential(2)}, all timestamps exact 0 ms)`
);
console.log(
  `PHASE C 365-DAY BENCHMARK (Chennai 2027): Python = ${pyRes.pyBench365Ms.toFixed(1)} ms (${(pyRes.pyBench365Ms / 365).toFixed(3)} ms/day) | TypeScript = ${tsBench365Ms.toFixed(1)} ms (${(tsBench365Ms / 365).toFixed(3)} ms/day)`
);
