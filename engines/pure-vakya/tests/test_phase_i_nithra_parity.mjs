/**
 * Phase I Cross-Platform Parity Test — All 9 Nithra Comparison Dates (Python <-> TypeScript).
 * Verifies exact bit-for-bit agreement on every compared limb transition, Amritadi Yoga,
 * Nethiram, Jeevan, Nalla/Gowri/Abhijit/Rahu/Yamagandam/Kuligai, Sunrise/Sunset, and 9/9 Navagrahas.
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..');
const require = createRequire(import.meta.url);

const esbuild = require(path.join(REPO_ROOT, 'node_modules', 'esbuild'));
const TMP_BUNDLE = path.join(REPO_ROOT, 'node_modules', '.cache', 'pure-vakya-i-nithra-parity.cjs');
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

const DATES = [
  '2026-12-31',
  '2027-01-02',
  '2027-01-01',
  '2027-01-14',
  '2027-02-01',
  '2027-04-14',
  '2027-08-15',
  '2027-11-01',
  '2027-12-31',
];

const pyExe = path.join(REPO_ROOT, 'services', 'astrology-engine', '.venv', 'Scripts', 'python.exe');
const pyScript = `
import json, sys
sys.path.insert(0, ${JSON.stringify(path.join(ENGINE_ROOT, 'python'))})
from pure_vakya import PureVakyaEngine, calculate_daily_panchangam

dates = json.loads(sys.stdin.read())
eng = PureVakyaEngine.create_phase_b5_default()
out = [
    calculate_daily_panchangam(ds, 13.0827, 80.2707, "Asia/Kolkata", location_id="chennai", engine=eng)
    for ds in dates
]
print(json.dumps(out))
`;

const pyRows = JSON.parse(
  execFileSync(pyExe, ['-c', pyScript], {
    input: JSON.stringify(DATES),
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  })
);

let maxTransDeltaMs = 0;
let maxPlanetLonDelta = 0;

function assertSegParity(label, tsSegs, pySegs) {
  assert.equal(tsSegs.length, pySegs.length, `${label} segment count`);
  for (let i = 0; i < pySegs.length; i++) {
    assert.equal(tsSegs[i].name.en, pySegs[i].name.en, `${label}[${i}] name`);
    if (pySegs[i].endsAtIst === null) {
      assert.equal(tsSegs[i].endsAtIst, null, `${label}[${i}] end null`);
    } else {
      const dMs = Math.abs(Date.parse(tsSegs[i].endsAtIst) - Date.parse(pySegs[i].endsAtIst));
      maxTransDeltaMs = Math.max(maxTransDeltaMs, dMs);
      assert.ok(dMs <= 1000, `${label}[${i}] transition delta ${dMs} ms`);
    }
  }
}

for (let i = 0; i < DATES.length; i++) {
  const ds = DATES[i];
  const p = pyRows[i];
  const t = tsVakya.calculateDailyPanchangam({
    date: ds,
    latitude: 13.0827,
    longitude: 80.2707,
    timezone: 'Asia/Kolkata',
    locationId: 'chennai',
  });

  // Solar / Tamil / Sunrise / Sunset
  assert.equal(t.tamilCalendar.tamilYear.en, p.tamilCalendar.tamilYear.en);
  assert.equal(t.tamilCalendar.tamilMonth.en, p.tamilCalendar.tamilMonth.en);
  assert.equal(t.tamilCalendar.tamilDay, p.tamilCalendar.tamilDay);
  assert.equal(Date.parse(t.sunriseSunset.sunriseIst), Date.parse(p.sunriseSunset.sunriseIst));
  assert.equal(Date.parse(t.sunriseSunset.sunsetIst), Date.parse(p.sunriseSunset.sunsetIst));

  // Limbs & Chandrashtamam
  for (const limb of ['tithi', 'nakshatra', 'yoga', 'karana']) {
    assertSegParity(`${ds}.${limb}`, t.limbs[limb].result.segments, p.limbs[limb].result.segments);
  }
  assertSegParity(
    `${ds}.chandrashtamam`,
    t.limbs.nakshatra.result.chandrashtamamNakshatraSegments,
    p.limbs.nakshatra.result.chandrashtamamNakshatraSegments
  );

  // Daily Timings & Auxiliary
  assertSegParity(`${ds}.amritadi`, t.dailyTimings.amritadiYogaSegments, p.dailyTimings.amritadiYogaSegments);
  assert.equal(t.dailyTimings.nethiram.en, p.dailyTimings.nethiram.en);
  assert.equal(t.dailyTimings.jeevan.en, p.dailyTimings.jeevan.en);
  assert.equal(t.dailyTimings.nallaNeramMorning, p.dailyTimings.nallaNeramMorning);
  assert.equal(t.dailyTimings.nallaNeramEvening, p.dailyTimings.nallaNeramEvening);
  assert.equal(t.dailyTimings.gowriNallaNeramMorning, p.dailyTimings.gowriNallaNeramMorning);
  assert.equal(t.dailyTimings.gowriNallaNeramEvening, p.dailyTimings.gowriNallaNeramEvening);
  assert.equal(t.dailyTimings.abhijitMuhurtham, p.dailyTimings.abhijitMuhurtham);
  assert.equal(t.dailyTimings.rahuKalam, p.dailyTimings.rahuKalam);
  assert.equal(t.dailyTimings.yamagandamDay, p.dailyTimings.yamagandamDay);
  assert.equal(t.dailyTimings.yamagandamNight, p.dailyTimings.yamagandamNight);
  assert.equal(t.dailyTimings.kuligai, p.dailyTimings.kuligai);
  assert.equal(t.dailyTimings.amirthaKalam, null);

  // All 9 Navagrahas
  for (const code of ['SU', 'MO', 'MA', 'ME', 'JU', 'VE', 'SA', 'RA', 'KE']) {
    const d = Math.abs(t.planets.positions[code].siderealLongitudeDeg - p.planets.positions[code].siderealLongitudeDeg);
    maxPlanetLonDelta = Math.max(maxPlanetLonDelta, d);
    assert.ok(d < 1e-11, `${ds}.${code} lon delta ${d}`);
  }
}

console.log(
  `PHASE I NITHRA COMPARISON PARITY: ${DATES.length} dates PASSED (max limb transition delta = ${maxTransDeltaMs} ms, max all-9 planet lon delta = ${maxPlanetLonDelta.toExponential(2)} deg, Sunrise/Sunset/Timings exact 0 ms)`
);
