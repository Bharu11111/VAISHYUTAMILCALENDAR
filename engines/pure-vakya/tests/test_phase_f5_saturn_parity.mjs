/**
 * Phase F5 Cross-Platform Parity Verification Suite — Shani (Saturn) 551 Grahavakyas
 * & Complete 9/9 Navagrahas (Python <-> TypeScript).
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
const TMP_BUNDLE = path.join(REPO_ROOT, 'node_modules', '.cache', 'pure-vakya-f5-saturn-test.cjs');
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

const shaniJson = JSON.parse(
  fs.readFileSync(path.join(ENGINE_ROOT, 'data', 'verified', 'shani-grahavakya.v1.json'), 'utf8')
);
assert.equal(shaniJson.entries.length, 551);
assert.equal(tsVakya.VERIFIED_SHANI_GRAHAVAKYA_551.length, 551);

for (let i = 0; i < 551; i++) {
  const je = shaniJson.entries[i];
  const te = tsVakya.VERIFIED_SHANI_GRAHAVAKYA_551[i];
  assert.equal(te.sequenceNumber, je.sequenceNumber);
  assert.equal(te.revolution, je.revolution);
  assert.equal(te.elapsedDays, je.elapsedDays);
  assert.equal(te.rasi, je.value.rasi);
  assert.equal(te.degrees, je.value.degrees);
  assert.equal(te.minutes, je.value.minutes);
  assert.equal(te.samskaraVarna, je.samskaraVarna);
  assert.equal(te.printedPage, je.printedPage);
  assert.equal(te.pdfPage, je.pdfPage);
}

// Verify TS computeNinePlanets succeeds for all 9 Navagrahas
const chennai = {
  locationId: 'chennai',
  nameEn: 'Chennai',
  nameTa: 'சென்னை',
  latitude: 13.0827,
  longitude: 80.2707,
  elevationM: 6.0,
  timezone: 'Asia/Kolkata',
};
const tsPlanetsEngine = new tsVakya.VakyakaranaNinePlanetEngine();
const tsNine = tsPlanetsEngine.computeNinePlanets('2026-12-31T06:00:00+05:30', chennai);
assert.equal(tsNine.pendingPlanets.length, 0);
assert.deepEqual(
  Object.keys(tsNine.positions).sort(),
  ['JU', 'KE', 'MA', 'ME', 'MO', 'RA', 'SA', 'SU', 'VE']
);

const testDates = [
  '2000-01-01', '2005-06-15', '2010-12-31', '2015-04-14', '2020-05-15',
  '2021-12-20', '2022-04-14', '2023-12-20', '2023-12-21', '2024-06-01',
  '2025-04-14', '2026-03-06', '2026-03-07', '2026-10-15', '2026-12-31',
  '2027-01-02', '2027-04-14', '2028-04-14', '2029-04-14', '2030-04-14',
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
let maxAllLonDelta = 0;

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

  assert.equal(t.status, 'VERIFIED');
  assert.equal(p.status, 'VERIFIED');
  assert.equal(t.verifiedCount, 9);
  assert.equal(p.verifiedCount, 9);
  assert.deepEqual(t.pendingPlanets, []);
  assert.deepEqual(p.pendingPlanets, []);

  for (const code of ['SU', 'MO', 'MA', 'ME', 'JU', 'VE', 'SA', 'RA', 'KE']) {
    const tv = t.positions[code];
    const pv = p.positions[code];
    assert.ok(tv && pv, `${ds}: ${code} missing`);
    const lonDelta = Math.abs(tv.siderealLongitudeDeg - pv.siderealLongitudeDeg);
    const spdDelta = Math.abs(tv.dailyMotionDeg - pv.dailyMotionDeg);
    maxAllLonDelta = Math.max(maxAllLonDelta, lonDelta);
    if (code === 'SA') {
      maxLonDelta = Math.max(maxLonDelta, lonDelta);
      maxSpdDelta = Math.max(maxSpdDelta, spdDelta);
    }
    assert.ok(lonDelta < 1e-11, `${ds} ${code} lon delta ${lonDelta}`);
    assert.ok(spdDelta < (code === 'SA' ? 1e-12 : 1e-11), `${ds} ${code} speed delta ${spdDelta}`);
    assert.equal(tv.rasiCode, pv.rasiCode);
    assert.equal(tv.nakshatraCode, pv.nakshatraCode);
    assert.equal(tv.nakshatraPada, pv.nakshatraPada);
    assert.equal(tv.isRetrograde, pv.isRetrograde);
  }
}

console.log(
  `PHASE F5 SATURN (SHANI) & ALL 9/9 NAVAGRAHAS PARITY: 551/551 Vakyas + ${testDates.length} dates (2000-2030) PASSED (SA max lon delta = ${maxLonDelta.toExponential(2)} deg, SA max speed delta = ${maxSpdDelta.toExponential(2)} deg/d, all-9 max lon delta = ${maxAllLonDelta.toExponential(2)} deg)`
);
