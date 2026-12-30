/**
 * Phase F1 Cross-Platform Parity Verification Suite — Kuja (Mars) 570 Grahavakyas (Python <-> TypeScript).
 *
 * Verifies:
 *   1. All 570 Kuja Mahavakya entries match verbatim between `data/verified/kuja-grahavakya.v1.json` (Python)
 *      and `VERIFIED_KUJA_GRAHAVAKYA_570` (TypeScript), including revolutions, days, r/d/m, samskara,
 *      event markers, and printed/PDF page numbers.
 *   2. KSRI 1962 Chapter II Worked Example 7 (Kali 1,844,004-00 -> 3r 11° 13' 55") matches to 0" exact in TS,
 *      and Example 9 (Kali 1,848,500-00 -> Dhruva -215', Rev 3 Day 76-02) matches identically in TS.
 *   3. 25 dates spanning 2000..2030 (covering all 15 Mars revolutions, Rev 1 Day-0 Apogee 118° boundary,
 *      2027 Simha/Kataka retrograde, and Chennai benchmark dates) match bit-for-bit between Python and TS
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
const TMP_BUNDLE = path.join(REPO_ROOT, 'node_modules', '.cache', 'pure-vakya-f1-mars-test.cjs');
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

// 1. Verify all 570 Kuja rows match JSON verbatim
const kujaJson = JSON.parse(
  fs.readFileSync(path.join(ENGINE_ROOT, 'data', 'verified', 'kuja-grahavakya.v1.json'), 'utf8')
);
assert.equal(kujaJson.entries.length, 570);
assert.equal(tsVakya.VERIFIED_KUJA_GRAHAVAKYA_570.length, 570);

for (let i = 0; i < 570; i++) {
  const je = kujaJson.entries[i];
  const te = tsVakya.VERIFIED_KUJA_GRAHAVAKYA_570[i];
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

// 2. Verify KSRI 1962 Worked Example 7 & Example 9 in TypeScript
const kujaTbl = tsVakya.getDefaultVerifiedKujaTable();
const ex7Dec = kujaTbl.decomposeMandalas(1_844_004.0);
assert.equal(ex7Dec.revolution, 12);
assert.ok(Math.abs(ex7Dec.remDays - 259.1) < 1e-9);
assert.equal(ex7Dec.dhruvaArcmin, -852);
const ex7Eval = kujaTbl.evaluate(1_844_004.0);
const ex7Sec = Math.round((((ex7Eval.siderealLongitudeDeg % 360) + 360) % 360) * 3600) % 1_296_000;
const ex7TargetSec = 3 * 108_000 + 11 * 3_600 + 13 * 60 + 55; // 3r 11° 13' 55"
assert.equal(ex7Sec, ex7TargetSec, `KSRI Ex.7 TS mismatch: ${ex7Sec} vs ${ex7TargetSec}`);

const ex9Dec = kujaTbl.decomposeMandalas(1_848_500.0);
assert.equal(ex9Dec.revolution, 3);
assert.ok(Math.abs(ex9Dec.remDays - (76.0 + 2.0 / 60.0)) < 1e-9);
assert.equal(ex9Dec.dhruvaArcmin, -215);

// 3. Python <-> TypeScript parity across 25 diverse dates spanning 2000-2030 (including all Revs & 2027 retro)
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

  assert.equal(t.verifiedCount, 5);
  assert.equal(p.verifiedCount, 5);
  assert.deepEqual(t.pendingPlanets, ['ME', 'JU', 'VE', 'SA']);
  assert.deepEqual(p.pendingPlanets, ['ME', 'JU', 'VE', 'SA']);

  const tm = t.positions.MA;
  const pm = p.positions.MA;
  assert.ok(tm && pm, `${ds}: MA missing`);
  const lonDelta = Math.abs(tm.siderealLongitudeDeg - pm.siderealLongitudeDeg);
  const spdDelta = Math.abs(tm.dailyMotionDeg - pm.dailyMotionDeg);
  maxLonDelta = Math.max(maxLonDelta, lonDelta);
  maxSpdDelta = Math.max(maxSpdDelta, spdDelta);
  assert.ok(lonDelta < 1e-11, `${ds} Mars lon delta ${lonDelta}`);
  assert.ok(spdDelta < 1e-12, `${ds} Mars speed delta ${spdDelta}`);
  assert.equal(tm.rasiCode, pm.rasiCode, `${ds} rasi mismatch`);
  assert.equal(tm.nakshatraCode, pm.nakshatraCode, `${ds} nakshatra mismatch`);
  assert.equal(tm.nakshatraPada, pm.nakshatraPada, `${ds} pada mismatch`);
  assert.equal(tm.isRetrograde, pm.isRetrograde, `${ds} retrograde mismatch`);
}

console.log(
  `PHASE F1 MARS (KUJA) PYTHON <-> TYPESCRIPT PARITY: 570/570 Vakyas + KSRI Ex.7 (0") + Ex.9 + ${testDates.length} dates (2000-2030) PASSED (max lon delta = ${maxLonDelta.toExponential(2)} deg, max speed delta = ${maxSpdDelta.toExponential(2)} deg/d)`
);
