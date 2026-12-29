/**
 * Phase B2 Cross-Platform Parity Test Suite (Python <-> TypeScript) — Pure Vakya Solar Engine.
 *
 * Compiles `engines/pure-vakya/typescript/src/index.ts` via workspace esbuild, runs BOTH
 * TypeScript and Python `VakyakaranaSolarEngine` across:
 *   - All verified solar constants JSON checks
 *   - All 12 Rasi (Saura-masa) solar durations & Rasi-entry Bhujantara values
 *   - All 6 major 2026-2027 Tamil Vakya Sankrantis
 *   - 12 timestamps across 2026-2027 & 5 cities (full SolarState fields)
 *
 * Asserts bit-level / < 1e-10 parity between Python and TypeScript with zero external ephemeris.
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
const TMP_BUNDLE = path.join(REPO_ROOT, 'node_modules', '.cache', 'pure-vakya-b2-test.cjs');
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

// Verify solar-arya-vakyakarana.v1.json matches TS constants verbatim
const solarJson = JSON.parse(
  fs.readFileSync(path.join(ENGINE_ROOT, 'data', 'verified', 'solar-arya-vakyakarana.v1.json'), 'utf8')
);
assert.equal(solarJson.verificationStatus, 'VERIFIED');
assert.equal(tsVakya.MAHAYUGA_CIVIL_DAYS, solarJson.constants.mahayugaCivilDays.value);
assert.equal(tsVakya.MAHAYUGA_SOLAR_REVOLUTIONS, solarJson.constants.mahayugaSolarRevolutions.value);
assert.equal(tsVakya.SOLAR_APOGEE_DEG, solarJson.constants.solarApogeeDeg.value);
assert.equal(tsVakya.SOLAR_MANDA_EPICYCLE_DEG, solarJson.constants.solarMandaEpicycleDeg.value);
assert.equal(tsVakya.BHUJANTARA_MIN_PER_DEG, solarJson.constants.bhujantaraFactorMinutesPerDeg.value);

const CITIES = {
  chennai: { locationId: 'chennai', nameEn: 'Chennai', nameTa: 'சென்னை', latitude: 13.0827, longitude: 80.2707, elevationM: 6, timezone: 'Asia/Kolkata' },
  pollachi: { locationId: 'pollachi', nameEn: 'Pollachi', nameTa: 'பொள்ளாச்சி', latitude: 10.6580, longitude: 77.0080, elevationM: 293, timezone: 'Asia/Kolkata' },
  madurai: { locationId: 'madurai', nameEn: 'Madurai', nameTa: 'மதுரை', latitude: 9.9252, longitude: 78.1198, elevationM: 134, timezone: 'Asia/Kolkata' },
  ujjain: { locationId: 'ujjain', nameEn: 'Ujjain', nameTa: 'உஜ்ஜயினி', latitude: 23.1765, longitude: tsVakya.UJJAIN_PRIME_MERIDIAN_DEG, elevationM: 494, timezone: 'Asia/Kolkata' },
  kanchipuram: { locationId: 'kanchipuram', nameEn: 'Kanchipuram', nameTa: 'காஞ்சிபுரம்', latitude: 12.8342, longitude: 79.75, elevationM: 83, timezone: 'Asia/Kolkata' },
};

const SOLAR_STATE_CASES = [
  { iso: '2026-01-14T18:31:44+05:30', city: 'chennai' },
  { iso: '2026-04-14T09:01:08+05:30', city: 'chennai' },
  { iso: '2026-07-16T06:00:00+05:30', city: 'pollachi' },
  { iso: '2026-10-17T12:00:00+05:30', city: 'madurai' },
  { iso: '2026-12-31T06:30:00+05:30', city: 'chennai' },
  { iso: '2026-12-31T18:21:00+05:30', city: 'chennai' },
  { iso: '2027-01-02T06:30:00+05:30', city: 'chennai' },
  { iso: '2027-01-02T18:34:00+05:30', city: 'chennai' },
  { iso: '2027-01-15T06:35:00+05:30', city: 'pollachi' },
  { iso: '2027-02-01T06:35:00+05:30', city: 'madurai' },
  { iso: '2027-03-01T05:16:00+05:30', city: 'ujjain' },
  { iso: '2027-03-15T18:19:00+05:30', city: 'kanchipuram' },
];

const SANKRANTI_CASES = [
  { iso: '2026-01-14T12:00:00+05:30', rasiCode: 10, label: 'Makara 2026' },
  { iso: '2026-04-14T12:00:00+05:30', rasiCode: 1, label: 'Mesha 2026' },
  { iso: '2027-01-15T12:00:00+05:30', rasiCode: 10, label: 'Makara 2027' },
  { iso: '2027-02-13T12:00:00+05:30', rasiCode: 11, label: 'Kumbha 2027' },
  { iso: '2027-03-15T12:00:00+05:30', rasiCode: 12, label: 'Meena 2027' },
  { iso: '2027-04-14T12:00:00+05:30', rasiCode: 1, label: 'Mesha 2027' },
];

const pyExe = path.join(REPO_ROOT, 'services', 'astrology-engine', '.venv', 'Scripts', 'python.exe');
const pyScript = `
import json, sys
from datetime import datetime
sys.path.insert(0, ${JSON.stringify(path.join(ENGINE_ROOT, 'python'))})
from pure_vakya import ObserverLocation, VakyakaranaAharganaEngine, VakyakaranaSolarEngine

payload = json.loads(sys.stdin.read())
cities = {k: ObserverLocation(v["locationId"], v["nameEn"], v["nameTa"], v["latitude"], v["longitude"], v["elevationM"], v["timezone"]) for k, v in payload["cities"].items()}
ah_eng = VakyakaranaAharganaEngine()
sol_eng = VakyakaranaSolarEngine()

rasi_out = [
    {
        "rasiCode": r.rasi_code,
        "tamilMonthEn": r.tamil_month_en,
        "tamilMonthTa": r.tamil_month_ta,
        "durationDays": r.duration_days,
        "days": r.days,
        "nazhigai": r.nazhigai,
        "vinazhigai": r.vinazhigai,
        "entryBhujantaraVinazhigai": r.entry_bhujantara_vinazhigai,
    }
    for r in sol_eng.get_twelve_rasi_durations()
]

state_out = []
for c in payload["stateCases"]:
    snap = ah_eng.compute_ahargana(datetime.fromisoformat(c["iso"]), cities[c["city"]])
    st = sol_eng.compute_solar_state(snap)
    state_out.append({
        "siderealLongitudeDeg": st.sidereal_longitude_deg,
        "dailyMotionDeg": st.daily_motion_deg,
        "rasiCode": st.rasi_code,
        "bhujantaraMinutes": st.bhujantara_minutes,
        "meanLongitudeDeg": st.mean_longitude_deg,
        "mandaAnomalyDeg": st.manda_anomaly_deg,
        "mandaphalaDeg": st.mandaphala_deg,
        "bhujantaraVinazhigai": st.bhujantara_vinazhigai,
        "bhujantaraDays": st.bhujantara_days,
        "rasiProgressDeg": st.rasi_progress_deg,
    })

sank_out = []
for s in payload["sankrantiCases"]:
    snap = ah_eng.compute_ahargana(datetime.fromisoformat(s["iso"]), cities["chennai"])
    res = sol_eng.find_sankranti(snap, s["rasiCode"])
    sank_out.append({
        "rasiCode": res.rasi_code,
        "targetLongitudeDeg": res.target_longitude_deg,
        "sankrantiKaliAharganaDays": res.sankranti_kali_ahargana_days,
        "sankrantiJdUtc": res.sankranti_jd_utc,
        "sankrantiUtcIso": res.sankranti_utc_iso,
    })

print(json.dumps({"rasi": rasi_out, "states": state_out, "sankrantis": sank_out}))
`;

const pyRaw = execFileSync(pyExe, ['-c', pyScript], {
  input: JSON.stringify({
    cities: CITIES,
    stateCases: SOLAR_STATE_CASES,
    sankrantiCases: SANKRANTI_CASES,
  }),
  encoding: 'utf8',
});
const pyRes = JSON.parse(pyRaw);

const tsAh = new tsVakya.VakyakaranaAharganaEngine();
const tsSol = new tsVakya.VakyakaranaSolarEngine();

let maxAngleDeltaDeg = 0;
let maxDurationDeltaDays = 0;
let maxSankrantiDeltaDays = 0;

// 1. 12 Rasi solar durations parity
const tsRasi = tsSol.getTwelveRasiDurations();
assert.equal(tsRasi.length, 12);
for (let i = 0; i < 12; i++) {
  const p = pyRes.rasi[i];
  const t = tsRasi[i];
  assert.equal(t.rasiCode, p.rasiCode);
  assert.equal(t.tamilMonthEn, p.tamilMonthEn);
  assert.equal(t.tamilMonthTa, p.tamilMonthTa);
  assert.equal(t.days, p.days);
  assert.equal(t.nazhigai, p.nazhigai);
  assert.equal(t.vinazhigai, p.vinazhigai);

  const dDur = Math.abs(t.durationDays - p.durationDays);
  const dBhuj = Math.abs(t.entryBhujantaraVinazhigai - p.entryBhujantaraVinazhigai);
  maxDurationDeltaDays = Math.max(maxDurationDeltaDays, dDur);
  assert.ok(dDur < 1e-11, `Rasi ${t.rasiCode} duration delta: ${dDur}`);
  assert.ok(dBhuj < 1e-10, `Rasi ${t.rasiCode} Bhujantara delta: ${dBhuj}`);
}

// 2. Solar state parity across 12 dates & 5 cities
for (let i = 0; i < SOLAR_STATE_CASES.length; i++) {
  const c = SOLAR_STATE_CASES[i];
  const p = pyRes.states[i];
  const snap = tsAh.computeAhargana(c.iso, CITIES[c.city]);
  const t = tsSol.computeSolarState(snap);

  assert.equal(t.rasiCode, p.rasiCode, `Rasi mismatch on ${c.iso}`);
  for (const field of [
    'siderealLongitudeDeg',
    'meanLongitudeDeg',
    'mandaAnomalyDeg',
    'mandaphalaDeg',
    'dailyMotionDeg',
    'bhujantaraMinutes',
    'bhujantaraVinazhigai',
    'bhujantaraDays',
    'rasiProgressDeg',
  ]) {
    const delta = Math.abs(t[field] - p[field]);
    if (field.endsWith('Deg')) maxAngleDeltaDeg = Math.max(maxAngleDeltaDeg, delta);
    assert.ok(delta < 1e-10, `SolarState.${field} parity drift on ${c.iso}: ${delta}`);
  }
}

// 3. 2026-2027 Sankranti parity
for (let i = 0; i < SANKRANTI_CASES.length; i++) {
  const s = SANKRANTI_CASES[i];
  const p = pyRes.sankrantis[i];
  const snap = tsAh.computeAhargana(s.iso, CITIES.chennai);
  const t = tsSol.findSankranti(snap, s.rasiCode);

  assert.equal(t.rasiCode, p.rasiCode);
  assert.equal(t.targetLongitudeDeg, p.targetLongitudeDeg);
  const dAh = Math.abs(t.sankrantiKaliAharganaDays - p.sankrantiKaliAharganaDays);
  const dJd = Math.abs(t.sankrantiJdUtc - p.sankrantiJdUtc);
  const dMs = Math.abs(Date.parse(t.sankrantiUtcIso) - Date.parse(p.sankrantiUtcIso));
  maxSankrantiDeltaDays = Math.max(maxSankrantiDeltaDays, dAh, dJd);
  assert.ok(dAh < 1e-10, `${s.label} Ahargana delta: ${dAh}`);
  assert.ok(dJd < 1e-9, `${s.label} JD UTC delta: ${dJd}`);
  assert.ok(dMs <= 1, `${s.label} ISO timestamp delta: ${dMs} ms`);
}

// Invalid Rasi guard in TypeScript
const anySnap = tsAh.computeAhargana('2027-01-15T06:30:00+05:30', CITIES.chennai);
assert.throws(() => tsSol.findSankranti(anySnap, 0));
assert.throws(() => tsSol.findSankranti(anySnap, 13));

console.log(
  `PHASE B2 PYTHON <-> TYPESCRIPT PARITY: 12 Rasi durations + ${SOLAR_STATE_CASES.length} solar states + ${SANKRANTI_CASES.length} Sankrantis PASSED (max angle delta = ${maxAngleDeltaDeg.toExponential(2)} deg, max duration delta = ${maxDurationDeltaDays.toExponential(2)} days, max Sankranti delta = ${maxSankrantiDeltaDays.toExponential(2)} days)`
);
