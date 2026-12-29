/**
 * Phase B1 Cross-Platform Parity Test Suite (Python <-> TypeScript).
 *
 * Compiles `engines/pure-vakya/typescript/src/index.ts` in memory via workspace esbuild,
 * executes BOTH TypeScript and Python `VakyakaranaAharganaEngine` across 20+ historical,
 * boundary, multi-city, and benchmark timestamps, and asserts bit-level / sub-microsecond parity.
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

// Compile TypeScript Pure Vakya engine to a temp cache file using workspace esbuild (zero new packages)
const esbuild = require(path.join(REPO_ROOT, 'node_modules', 'esbuild'));
const TMP_BUNDLE = path.join(REPO_ROOT, 'node_modules', '.cache', 'pure-vakya-b1-test.cjs');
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

const CITIES = {
  chennai: { locationId: 'chennai', nameEn: 'Chennai', nameTa: 'சென்னை', latitude: 13.0827, longitude: 80.2707, elevationM: 6, timezone: 'Asia/Kolkata' },
  pollachi: { locationId: 'pollachi', nameEn: 'Pollachi', nameTa: 'பொள்ளாச்சி', latitude: 10.6580, longitude: 77.0080, elevationM: 293, timezone: 'Asia/Kolkata' },
  madurai: { locationId: 'madurai', nameEn: 'Madurai', nameTa: 'மதுரை', latitude: 9.9252, longitude: 78.1198, elevationM: 134, timezone: 'Asia/Kolkata' },
  ujjain: { locationId: 'ujjain', nameEn: 'Ujjain', nameTa: 'உஜ்ஜயினி', latitude: 23.1765, longitude: tsVakya.UJJAIN_PRIME_MERIDIAN_DEG, elevationM: 494, timezone: 'Asia/Kolkata' },
  kanchipuram: { locationId: 'kanchipuram', nameEn: 'Kanchipuram', nameTa: 'காஞ்சிபுரம்', latitude: 12.8342, longitude: 79.75, elevationM: 83, timezone: 'Asia/Kolkata' },
};

const CIVIL_CASES = [
  { year: -3101, month: 2, day: 18, cal: 'JULIAN', city: 'ujjain', label: 'Kali Yuga Epoch (3102 BCE Feb 18 Julian)' },
  { year: 1282, month: 5, day: 22, cal: 'JULIAN', city: 'kanchipuram', label: 'Vakyakarana Epoch (1282 CE May 22 Julian)' },
  { year: 1582, month: 10, day: 4, cal: 'JULIAN', city: 'chennai', label: 'Last Julian day before Gregorian reform' },
  { year: 1582, month: 10, day: 15, cal: 'GREGORIAN', city: 'chennai', label: 'First Gregorian day after reform' },
  { year: 1900, month: 2, day: 28, cal: 'GREGORIAN', city: 'chennai', label: 'Non-leap century boundary (1900)' },
  { year: 1900, month: 3, day: 1, cal: 'GREGORIAN', city: 'chennai', label: 'Day after 1900-02-28' },
  { year: 2000, month: 2, day: 29, cal: 'GREGORIAN', city: 'pollachi', label: '400-year leap day (2000)' },
  { year: 2028, month: 2, day: 29, cal: 'GREGORIAN', city: 'madurai', label: 'Modern leap day (2028)' },
  { year: 2100, month: 3, day: 1, cal: 'GREGORIAN', city: 'chennai', label: 'Future non-leap century (2100)' },
];

const TIMESTAMP_CASES = [
  { iso: '2026-12-31T00:00:00+05:30', city: 'chennai', epoch: 'AUDAYIKA' },
  { iso: '2026-12-31T06:30:00+05:30', city: 'chennai', epoch: 'AUDAYIKA' },
  { iso: '2026-12-31T23:59:59+05:30', city: 'chennai', epoch: 'AUDAYIKA' },
  { iso: '2027-01-02T06:30:00+05:30', city: 'chennai', epoch: 'AUDAYIKA' },
  { iso: '2027-01-02T06:30:00+05:30', city: 'chennai', epoch: 'ARDHARATRIKA' },
  { iso: '2027-01-15T06:35:00+05:30', city: 'chennai', epoch: 'AUDAYIKA' },
  { iso: '2027-02-01T06:35:00+05:30', city: 'pollachi', epoch: 'AUDAYIKA' },
  { iso: '2027-02-15T12:00:00+05:30', city: 'madurai', epoch: 'AUDAYIKA' },
  { iso: '2027-03-01T05:16:00+05:30', city: 'ujjain', epoch: 'AUDAYIKA' },
  { iso: '2027-03-15T18:19:00+05:30', city: 'kanchipuram', epoch: 'AUDAYIKA' },
  { iso: '2000-01-01T12:00:00Z', city: 'ujjain', epoch: 'AUDAYIKA' },
];

// Verify JSON constants file matches TS exports verbatim
const constantsJson = JSON.parse(
  fs.readFileSync(path.join(ENGINE_ROOT, 'data', 'verified', 'ahargana-constants.v1.json'), 'utf8')
);
assert.equal(constantsJson.verificationStatus, 'VERIFIED');
assert.equal(tsVakya.KALI_EPOCH_JDN, constantsJson.constants.kaliEpochJdn.value);
assert.equal(tsVakya.VAKYAKARANA_SHODHYADINA, constantsJson.constants.vakyakaranaShodhyadina.value);
assert.equal(tsVakya.CYCLE_12372_DAYS, constantsJson.constants.vakyakaranaDivisors.cycle12372Days);
assert.equal(tsVakya.CYCLE_3031_DAYS, constantsJson.constants.vakyakaranaDivisors.cycle3031Days);
assert.equal(tsVakya.CYCLE_248_DAYS, constantsJson.constants.vakyakaranaDivisors.cycle248Days);

// Run Python engine in one batch for exact parity comparison
const pyExe = path.join(REPO_ROOT, 'services', 'astrology-engine', '.venv', 'Scripts', 'python.exe');
const pyScript = `
import json, sys
from datetime import datetime
sys.path.insert(0, ${JSON.stringify(path.join(ENGINE_ROOT, 'python'))})
from pure_vakya import ObserverLocation, VakyakaranaAharganaEngine, jdn_to_gregorian, jdn_to_julian

payload = json.loads(sys.stdin.read())
cities = {k: ObserverLocation(v["locationId"], v["nameEn"], v["nameTa"], v["latitude"], v["longitude"], v["elevationM"], v["timezone"]) for k, v in payload["cities"].items()}
eng = VakyakaranaAharganaEngine()
civil_out = []
for c in payload["civilCases"]:
    jdn, ah_int, kh, des_m, des_n, wd = eng.compute_civil_day_ahargana(c["year"], c["month"], c["day"], cities[c["city"]], c["cal"])
    civil_out.append({
        "jdn": jdn, "kaliAharganaInt": ah_int, "khandaInt": kh.khanda_int,
        "q1": kh.q1_12372, "q2": kh.q2_3031, "q3": kh.q3_248, "r3": kh.chandravakya_index,
        "desantaraMinutes": des_m, "desantaraNazhigai": des_n, "weekdayIndex": wd,
        "rtGreg": list(jdn_to_gregorian(jdn)), "rtJul": list(jdn_to_julian(jdn))
    })

ts_out = []
for t in payload["timestampCases"]:
    e = VakyakaranaAharganaEngine(epoch_convention=t["epoch"])
    snap = e.compute_ahargana(datetime.fromisoformat(t["iso"]), cities[t["city"]])
    ts_out.append({
        "jdn": snap.jdn, "kaliAharganaInt": snap.kali_ahargana_int, "khandaInt": snap.khanda_int,
        "q1": snap.q1_12372, "q2": snap.q2_3031, "q3": snap.q3_248, "r3": snap.chandravakya_index,
        "weekdayIndex": snap.weekday_index, "kaliAharganaDays": snap.kali_ahargana_days,
        "khandaRemainderDays": snap.khanda_remainder_days, "desantaraMinutes": snap.desantara_minutes,
        "desantaraNazhigai": snap.desantara_nazhigai
    })
print(json.dumps({"civil": civil_out, "timestamps": ts_out}))
`;

const pyRaw = execFileSync(pyExe, ['-c', pyScript], {
  input: JSON.stringify({ cities: CITIES, civilCases: CIVIL_CASES, timestampCases: TIMESTAMP_CASES }),
  encoding: 'utf8',
});
const pyRes = JSON.parse(pyRaw);

const tsEng = new tsVakya.VakyakaranaAharganaEngine();
let maxFloatDeltaDays = 0;

for (let i = 0; i < CIVIL_CASES.length; i++) {
  const c = CIVIL_CASES[i];
  const py = pyRes.civil[i];
  const ts = tsEng.computeCivilDayAhargana(c.year, c.month, c.day, CITIES[c.city], c.cal);

  assert.equal(ts.jdn, py.jdn, `JDN mismatch on ${c.label}`);
  assert.equal(ts.kaliAharganaInt, py.kaliAharganaInt, `KaliAharganaInt mismatch on ${c.label}`);
  assert.equal(ts.khanda.khandaInt, py.khandaInt, `KhandaInt mismatch on ${c.label}`);
  assert.equal(ts.khanda.q1_12372, py.q1);
  assert.equal(ts.khanda.q2_3031, py.q2);
  assert.equal(ts.khanda.q3_248, py.q3);
  assert.equal(ts.khanda.chandravakyaIndex, py.r3);
  assert.equal(ts.weekdayIndex, py.weekdayIndex);
  assert.ok(Math.abs(ts.desantaraMinutes - py.desantaraMinutes) < 1e-12);
  assert.ok(Math.abs(ts.desantaraNazhigai - py.desantaraNazhigai) < 1e-12);
  assert.deepEqual(tsVakya.jdnToGregorian(ts.jdn), py.rtGreg);
  assert.deepEqual(tsVakya.jdnToJulian(ts.jdn), py.rtJul);
}

for (let i = 0; i < TIMESTAMP_CASES.length; i++) {
  const t = TIMESTAMP_CASES[i];
  const py = pyRes.timestamps[i];
  const eng = new tsVakya.VakyakaranaAharganaEngine({ epochConvention: t.epoch });
  const ts = eng.computeAhargana(t.iso, CITIES[t.city]);

  assert.equal(ts.jdn, py.jdn);
  assert.equal(ts.kaliAharganaInt, py.kaliAharganaInt);
  assert.equal(ts.khandaInt, py.khandaInt);
  assert.equal(ts.q1_12372, py.q1);
  assert.equal(ts.q2_3031, py.q2);
  assert.equal(ts.q3_248, py.q3);
  assert.equal(ts.chandravakyaIndex, py.r3);
  assert.equal(ts.weekdayIndex, py.weekdayIndex);

  const deltaDays = Math.abs(ts.kaliAharganaDays - py.kaliAharganaDays);
  const deltaRem = Math.abs(ts.khandaRemainderDays - py.khandaRemainderDays);
  maxFloatDeltaDays = Math.max(maxFloatDeltaDays, deltaDays, deltaRem);
  assert.ok(deltaDays < 1e-10, `Fractional Ahargana parity drift on ${t.iso}: ${deltaDays}`);
  assert.ok(deltaRem < 1e-10, `Khanda remainder parity drift on ${t.iso}: ${deltaRem}`);
  assert.ok(Math.abs(ts.desantaraMinutes - py.desantaraMinutes) < 1e-12);
}

// Verify TypeScript rejects non-existent 1582 reform gap & non-leap 1900-02-29
assert.throws(() => tsVakya.historicalToJdn(1582, 10, 10));
assert.throws(() => tsVakya.gregorianToJdn(1900, 2, 29));
assert.throws(() => tsEng.computeAhargana('2027-01-02T06:30:00', CITIES.chennai)); // Missing tz offset

console.log(
  `PHASE B1 PYTHON <-> TYPESCRIPT PARITY: ${CIVIL_CASES.length} civil dates + ${TIMESTAMP_CASES.length} timestamps PASSED (max float delta = ${maxFloatDeltaDays.toExponential(2)} days)`
);
