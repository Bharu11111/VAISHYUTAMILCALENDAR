/**
 * Phase F2 Cross-Platform Parity Verification Suite — Budha (Mercury) 528 Grahavakyas (Python <-> TypeScript).
 *
 * Verifies:
 *   1. All 528 Budha Mahavakya entries match verbatim between `data/verified/budha-grahavakya.v1.json` (Python)
 *      and `VERIFIED_BUDHA_GRAHAVAKYA_528` (TypeScript).
 *   2. 25 dates spanning 2000..2030 (covering all revolutions, Rev 1 Day-0 Apogee 210° boundary,
 *      2027 Makara retrograde, and Chennai benchmark dates) match bit-for-bit between Python and TS
 *      (< 1e-11 deg longitude delta, < 1e-12 deg/day speed delta, identical Rasi/Nakshatra/Pada/Retrograde).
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
const TMP_BUNDLE = path.join(REPO_ROOT, 'node_modules', '.cache', 'pure-vakya-f2-mercury-test.cjs');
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

// 1. Verify all 528 Budha rows match JSON verbatim
const budhaJson = JSON.parse(
  fs.readFileSync(path.join(ENGINE_ROOT, 'data', 'verified', 'budha-grahavakya.v1.json'), 'utf8')
);
assert.equal(budhaJson.entries.length, 528);
assert.equal(tsVakya.VERIFIED_BUDHA_GRAHAVAKYA_528.length, 528);

for (let i = 0; i < 528; i++) {
  const je = budhaJson.entries[i];
  const te = tsVakya.VERIFIED_BUDHA_GRAHAVAKYA_528[i];
  assert.equal(te.sequenceNumber, je.sequenceNumber);
  assert.equal(te.revolution, je.revolution);
  assert.equal(te.revolutionEntryIndex, je.revolutionEntryIndex);
  assert.equal(te.elapsedDays, je.elapsedDays);
  assert.equal(te.rasi, je.value.rasi);
  assert.equal(te.degrees, je.value.degrees);
  assert.equal(te.minutes, je.value.minutes);
  assert.equal(te.samskaraVarna, je.samskaraVarna);
  assert.equal(te.eventMarker, je.eventMarker);
  assert.equal(te.printedPage, je.printedPage);
  assert.equal(te.pdfPage, je.pdfPage);
  assert.ok(Math.abs(te.decimalDegrees - je.decimalDegrees) < 1e-10);
}

// 2. Python <-> TypeScript parity across 25 diverse dates spanning 2000-2030
const testDates = [
  '2000-01-15', '2002-04-01', '2004-06-15', '2006-09-01', '2008-11-15',
  '2011-02-01', '2013-05-15', '2015-08-01', '2017-10-15', '2020-01-01',
  '2022-03-15', '2024-06-01', '2025-04-14', '2026-01-01', '2026-04-14',
  '2026-12-31', '2027-01-02', '2027-01-15', '2027-02-01', '2027-02-15',
  '2027-03-01', '2027-03-15', '2027-06-01', '2028-04-14', '2030-04-14',
];

const pyExe = path.join(REPO_ROOT, 'services', 'astrology-engine', '.venv', 'Scripts', 'python.exe');
const pyScript = `
import json, sys
sys.path.insert(0, ${JSON.stringify(path.join(ENGINE_ROOT, 'python'))})
from pure_vakya import PureVakyaEngine, calculate_daily_panchangam

dates = json.loads(sys.stdin.read())
eng = PureVakyaEngine.create_phase_b5_default()
out = [
    calculate_daily_panchangam(ds, 13.0827, 80.2707, "Asia/Kolkata", location_id="chennai", engine=eng)["planets"]
    for ds in dates
]
print(json.dumps(out))
`;

const pyPlanets = JSON.parse(
  execFileSync(pyExe, ['-c', pyScript], {
    input: JSON.stringify(testDates),
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
  })
);

let maxLonDelta = 0;
let maxSpdDelta = 0;

for (let i = 0; i < testDates.length; i++) {
  const ds = testDates[i];
  const p = pyPlanets[i];
  const t = tsVakya.calculateDailyPanchangam({
    date: ds,
    latitude: 13.0827,
    longitude: 80.2707,
    timezone: 'Asia/Kolkata',
    locationId: 'chennai',
  }).planets;

  assert.equal(t.verifiedCount, 6);
  assert.equal(p.verifiedCount, 6);
  assert.deepEqual(t.pendingPlanets, ['JU', 'VE', 'SA']);
  assert.deepEqual(p.pendingPlanets, ['JU', 'VE', 'SA']);

  const tm = t.positions.ME;
  const pm = p.positions.ME;
  assert.ok(tm && pm, `${ds}: ME missing`);
  const lonDelta = Math.abs(tm.siderealLongitudeDeg - pm.siderealLongitudeDeg);
  const spdDelta = Math.abs(tm.dailyMotionDeg - pm.dailyMotionDeg);
  maxLonDelta = Math.max(maxLonDelta, lonDelta);
  maxSpdDelta = Math.max(maxSpdDelta, spdDelta);
  assert.ok(lonDelta < 1e-11, `${ds} Mercury lon delta ${lonDelta}`);
  assert.ok(spdDelta < 1e-12, `${ds} Mercury speed delta ${spdDelta}`);
  assert.equal(tm.rasiCode, pm.rasiCode, `${ds} rasi mismatch`);
  assert.equal(tm.nakshatraCode, pm.nakshatraCode, `${ds} nakshatra mismatch`);
  assert.equal(tm.nakshatraPada, pm.nakshatraPada, `${ds} pada mismatch`);
  assert.equal(tm.isRetrograde, pm.isRetrograde, `${ds} retrograde mismatch`);
}

console.log(
  `PHASE F2 MERCURY (BUDHA) PYTHON <-> TYPESCRIPT PARITY: 528/528 Vakyas + ${testDates.length} dates (2000-2030) PASSED (max lon delta = ${maxLonDelta.toExponential(2)} deg, max speed delta = ${maxSpdDelta.toExponential(2)} deg/d)`
);
