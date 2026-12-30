/**
 * Phase F3 Cross-Platform Parity Verification Suite — Guru (Jupiter) 231 Grahavakyas (Python <-> TypeScript).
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
const TMP_BUNDLE = path.join(REPO_ROOT, 'node_modules', '.cache', 'pure-vakya-f3-jupiter-test.cjs');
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

const guruJson = JSON.parse(
  fs.readFileSync(path.join(ENGINE_ROOT, 'data', 'verified', 'guru-grahavakya.v1.json'), 'utf8')
);
assert.equal(guruJson.entries.length, 231);
assert.equal(tsVakya.VERIFIED_GURU_GRAHAVAKYA_231.length, 231);

for (let i = 0; i < 231; i++) {
  const je = guruJson.entries[i];
  const te = tsVakya.VERIFIED_GURU_GRAHAVAKYA_231[i];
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

const testDates = [
  '2018-04-14', '2019-11-05', '2020-11-20', '2021-11-13', '2022-04-13',
  '2023-04-22', '2024-05-01', '2025-05-11', '2025-05-15', '2026-05-26',
  '2026-06-02', '2026-12-31', '2027-01-02', '2027-04-14', '2027-06-25',
  '2027-12-31', '2028-04-14', '2029-04-14', '2030-04-14',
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

  assert.ok(t.verifiedCount >= 7 && t.verifiedCount === p.verifiedCount);
  assert.deepEqual(t.pendingPlanets, p.pendingPlanets);
  assert.ok(!t.pendingPlanets.includes('JU'));

  const tj = t.positions.JU;
  const pj = p.positions.JU;
  assert.ok(tj && pj, `${ds}: JU missing`);
  const lonDelta = Math.abs(tj.siderealLongitudeDeg - pj.siderealLongitudeDeg);
  const spdDelta = Math.abs(tj.dailyMotionDeg - pj.dailyMotionDeg);
  maxLonDelta = Math.max(maxLonDelta, lonDelta);
  maxSpdDelta = Math.max(maxSpdDelta, spdDelta);
  assert.ok(lonDelta < 1e-11, `${ds} Jupiter lon delta ${lonDelta}`);
  assert.ok(spdDelta < 1e-12, `${ds} Jupiter speed delta ${spdDelta}`);
  assert.equal(tj.rasiCode, pj.rasiCode);
  assert.equal(tj.nakshatraCode, pj.nakshatraCode);
  assert.equal(tj.nakshatraPada, pj.nakshatraPada);
  assert.equal(tj.isRetrograde, pj.isRetrograde);
}

console.log(
  `PHASE F3 JUPITER (GURU) PYTHON <-> TYPESCRIPT PARITY: 231/231 Vakyas + 2025/2026 Guru Peyarchi + ${testDates.length} dates (2018-2030) PASSED (max lon delta = ${maxLonDelta.toExponential(2)} deg, max speed delta = ${maxSpdDelta.toExponential(2)} deg/d)`
);
