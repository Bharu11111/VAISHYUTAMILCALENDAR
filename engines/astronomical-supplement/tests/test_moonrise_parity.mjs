/**
 * Cross-Platform Parity Test — ASTRONOMICAL_TOPOCENTRIC_SUPPLEMENT (Python <-> TypeScript)
 * Validates all 365 days of 2027 across Chennai, Pollachi, and Coimbatore (1,095 day-city pairs).
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SUPP_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(SUPP_ROOT, '..', '..');
const require = createRequire(import.meta.url);

const esbuild = require(path.join(REPO_ROOT, 'node_modules', 'esbuild'));
const TMP_BUNDLE = path.join(REPO_ROOT, 'node_modules', '.cache', 'astronomical-supplement-parity.cjs');
fs.mkdirSync(path.dirname(TMP_BUNDLE), { recursive: true });
esbuild.buildSync({
  entryPoints: [path.join(SUPP_ROOT, 'typescript', 'src', 'index.ts')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  outfile: TMP_BUNDLE,
  logLevel: 'silent',
});

const tsSupp = require(TMP_BUNDLE);

const CITIES = [
  { id: 'chennai', lat: 13.0827, lon: 80.2707 },
  { id: 'pollachi', lat: 10.6580, lon: 77.0080 },
  { id: 'coimbatore', lat: 11.0168, lon: 76.9558 },
];

const dates2027 = [];
for (let m = 0; m < 12; m++) {
  const dt = new Date(Date.UTC(2027, m, 1));
  while (dt.getUTCMonth() === m) {
    dates2027.push(dt.toISOString().slice(0, 10));
    dt.setUTCDate(dt.getUTCDate() + 1);
  }
}
assert.equal(dates2027.length, 365);

const tsStart = performance.now();
const tsRows = [];
for (const c of CITIES) {
  for (const ds of dates2027) {
    tsRows.push(tsSupp.calculateAstronomicalMoonriseMoonset(ds, c.lat, c.lon, 'Asia/Kolkata', 330));
  }
}
const tsMs = performance.now() - tsStart;

const pyExe = path.join(REPO_ROOT, 'services', 'astrology-engine', '.venv', 'Scripts', 'python.exe');
const pyScript = `
import json, sys, time
sys.path.insert(0, ${JSON.stringify(path.join(SUPP_ROOT, 'python'))})
from astronomical_supplement import calculate_astronomical_moonrise_moonset
inp = json.loads(sys.stdin.read())
t0 = time.perf_counter()
rows = [
    calculate_astronomical_moonrise_moonset(ds, c["lat"], c["lon"], "Asia/Kolkata", 330)
    for c in inp["cities"]
    for ds in inp["dates"]
]
print(json.dumps({"ms": (time.perf_counter() - t0) * 1000.0, "rows": rows}))
`;

const pyData = JSON.parse(
  execFileSync(pyExe, ['-c', pyScript], {
    input: JSON.stringify({ cities: CITIES, dates: dates2027 }),
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  })
);

assert.equal(tsRows.length, 1095);
assert.equal(pyData.rows.length, 1095);

let maxDeltaMs = 0;
let noRiseCount = 0;
let noSetCount = 0;
const sampleRows = {};

for (let i = 0; i < 1095; i++) {
  const t = tsRows[i];
  const p = pyData.rows[i];
  assert.equal(t.hasMoonrise, p.hasMoonrise, `${t.dateIso} hasMoonrise`);
  assert.equal(t.hasMoonset, p.hasMoonset, `${t.dateIso} hasMoonset`);
  if (!t.hasMoonrise) noRiseCount++;
  else {
    const d = Math.abs(Date.parse(t.moonriseIst) - Date.parse(p.moonriseIst));
    maxDeltaMs = Math.max(maxDeltaMs, d);
    assert.ok(d <= 1000, `${t.dateIso} moonrise delta ${d} ms`);
    assert.equal(t.moonriseFormatted, p.moonriseFormatted);
  }
  if (!t.hasMoonset) noSetCount++;
  else {
    const d = Math.abs(Date.parse(t.moonsetIst) - Date.parse(p.moonsetIst));
    maxDeltaMs = Math.max(maxDeltaMs, d);
    assert.ok(d <= 1000, `${t.dateIso} moonset delta ${d} ms`);
    assert.equal(t.moonsetFormatted, p.moonsetFormatted);
  }
  if (i < 365 && ['2027-01-01', '2027-01-12', '2027-01-14', '2027-02-01', '2027-04-14', '2027-08-15', '2027-11-01', '2027-12-31'].includes(t.dateIso)) {
    sampleRows[t.dateIso] = { rise: t.moonriseFormatted ?? 'No Moonrise', set: t.moonsetFormatted ?? 'No Moonset' };
  }
}

console.log(
  `ASTRONOMICAL SUPPLEMENT PARITY (1,095 pairs): PASSED | max delta = ${maxDeltaMs} ms | ` +
    `TS = ${tsMs.toFixed(1)} ms (${(tsMs / 1095).toFixed(3)} ms/day) | ` +
    `Python = ${pyData.ms.toFixed(1)} ms (${(pyData.ms / 1095).toFixed(3)} ms/day) | ` +
    `total no-rise = ${noRiseCount}, total no-set = ${noSetCount}`
);
console.log('Chennai 8-date samples:', JSON.stringify(sampleRows));
