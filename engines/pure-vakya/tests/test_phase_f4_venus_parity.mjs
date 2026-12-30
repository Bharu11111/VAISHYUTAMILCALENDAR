/**
 * Phase F4 Cross-Platform Parity Verification Suite — Shukra (Venus) 195 Grahavakyas (Python <-> TypeScript).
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
const TMP_BUNDLE = path.join(REPO_ROOT, 'node_modules', '.cache', 'pure-vakya-f4-venus-test.cjs');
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

const shukraJson = JSON.parse(
  fs.readFileSync(path.join(ENGINE_ROOT, 'data', 'verified', 'shukra-grahavakya.v1.json'), 'utf8')
);
assert.equal(shukraJson.entries.length, 195);
assert.equal(tsVakya.VERIFIED_SHUKRA_GRAHAVAKYA_195.length, 195);

for (let i = 0; i < 195; i++) {
  const je = shukraJson.entries[i];
  const te = tsVakya.VERIFIED_SHUKRA_GRAHAVAKYA_195[i];
  assert.equal(te.sequenceNumber, je.sequenceNumber);
  assert.equal(te.revolution, je.revolution);
  assert.equal(te.elapsedDays, je.elapsedDays);
  assert.equal(te.rasi, je.value.rasi);
  assert.equal(te.degrees, je.value.degrees);
  assert.equal(te.minutes, je.value.minutes);
  assert.equal(te.samskaraVarna, je.samskaraVarna);
  assert.equal(te.samskaraVarnaNeg, je.samskaraVarnaNeg);
  assert.equal(te.printedPage, je.printedPage);
  assert.equal(te.pdfPage, je.pdfPage);
}

// KSRI Example 8 in TypeScript
const veTbl = tsVakya.getDefaultVerifiedShukraTable();
const ex8Eval = veTbl.evaluate(1_844_004.0);
const ex8Sec = Math.round((((ex8Eval.siderealLongitudeDeg % 360) + 360) % 360) * 3600) % 1_296_000;
const ex8TargetSec = 6 * 108_000 + 2 * 3_600 + 26 * 60 + 27;
assert.equal(ex8Sec, ex8TargetSec);

const testDates = [
  '2020-05-15', '2021-12-20', '2022-04-14', '2023-08-01', '2024-06-01',
  '2025-03-15', '2025-04-14', '2026-01-01', '2026-04-14', '2026-10-15',
  '2026-12-31', '2027-01-02', '2027-01-15', '2027-02-15', '2027-03-15',
  '2027-06-01', '2028-04-14', '2029-04-14', '2030-04-14',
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

  assert.ok(t.verifiedCount >= 8 && t.verifiedCount === p.verifiedCount);
  assert.deepEqual(t.pendingPlanets, p.pendingPlanets);
  assert.ok(!t.pendingPlanets.includes('VE'));

  const tv = t.positions.VE;
  const pv = p.positions.VE;
  assert.ok(tv && pv, `${ds}: VE missing`);
  const lonDelta = Math.abs(tv.siderealLongitudeDeg - pv.siderealLongitudeDeg);
  const spdDelta = Math.abs(tv.dailyMotionDeg - pv.dailyMotionDeg);
  maxLonDelta = Math.max(maxLonDelta, lonDelta);
  maxSpdDelta = Math.max(maxSpdDelta, spdDelta);
  assert.ok(lonDelta < 1e-11, `${ds} Venus lon delta ${lonDelta}`);
  assert.ok(spdDelta < 1e-12, `${ds} Venus speed delta ${spdDelta}`);
  assert.equal(tv.rasiCode, pv.rasiCode);
  assert.equal(tv.nakshatraCode, pv.nakshatraCode);
  assert.equal(tv.nakshatraPada, pv.nakshatraPada);
  assert.equal(tv.isRetrograde, pv.isRetrograde);
}

console.log(
  `PHASE F4 VENUS (SHUKRA) PYTHON <-> TYPESCRIPT PARITY: 195/195 Vakyas + KSRI Ex.8 + ${testDates.length} dates (2020-2030) PASSED (max lon delta = ${maxLonDelta.toExponential(2)} deg, max speed delta = ${maxSpdDelta.toExponential(2)} deg/d)`
);
