/**
 * Phase B3 Cross-Platform Parity Test Suite (Python <-> TypeScript) — Pure Vakya Lunar & Limb Engines.
 *
 * Compiles `engines/pure-vakya/typescript/src/index.ts` via workspace esbuild, runs BOTH
 * TypeScript and Python Phase B3 engines across:
 *   - Verified `lunar-vakyakarana-dhruva.v1.json` constants verbatim
 *   - All 5 verified Vararuci Katapayadi landmark decodings
 *   - 10 Dhruva + Q1/Q2/Q3 base longitudes (0.00e+0 exact integer-arcsecond parity)
 *   - 12 LunarState evaluations & instantaneous limb snapshots (using a shared TEST-ONLY
 *     in-memory symmetric 248-entry mathematical fixture; zero fabricated production data)
 *   - Full civil-day (00:00-24:00 IST) Tithi, Nakshatra, Chandrashtamam, Namayogam, and Karana
 *     segment transitions (exact codes, bilingual names, and transition timestamps <= 2 ms)
 *   - Strict PendingVerificationError verification when no verified 248 table is loaded.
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
const TMP_BUNDLE = path.join(REPO_ROOT, 'node_modules', '.cache', 'pure-vakya-b3-test.cjs');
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

// 1. Verify JSON constants verbatim against TypeScript exports
const lunarJson = JSON.parse(
  fs.readFileSync(path.join(ENGINE_ROOT, 'data', 'verified', 'lunar-vakyakarana-dhruva.v1.json'), 'utf8')
);
assert.equal(lunarJson.verificationStatus, 'VERIFIED');
assert.equal(tsVakya.MOON_DHRUVA_ARCSEC, lunarJson.constants.moonDhruva.totalArcseconds);
assert.equal(tsVakya.Q1_ARC_12372_ARCSEC, lunarJson.constants.q1Arc12372Days.totalArcseconds);
assert.equal(tsVakya.Q2_ARC_3031_ARCSEC, lunarJson.constants.q2Arc3031Days.totalArcseconds);
assert.equal(tsVakya.Q3_ARC_248_ARCSEC, lunarJson.constants.q3Arc248Days.totalArcseconds);
assert.equal(
  (4 * tsVakya.Q2_ARC_3031_ARCSEC + tsVakya.Q3_ARC_248_ARCSEC) % tsVakya.CIRCLE_ARCSEC,
  tsVakya.Q1_ARC_12372_ARCSEC
);

// 2. Verify strict PendingVerificationError gate when an explicitly pending DataCore is supplied,
//    AND verify default Phase D LunarEngine unlocks with verified KSRI 1962 248 Chandravakyas!
const pendingRaw = JSON.parse(
  fs.readFileSync(path.join(ENGINE_ROOT, 'data', 'pending', 'chandravakya-248.pending.json'), 'utf8')
);
const pendingCore = new tsVakya.InMemoryVakyaDataCore([pendingRaw]);
const gatedTsLunar = new tsVakya.VakyakaranaLunarEngine({ dataCore: pendingCore });
const unlockedTsLunar = new tsVakya.VakyakaranaLunarEngine();
const tsAh = new tsVakya.VakyakaranaAharganaEngine();
const tsSol = new tsVakya.VakyakaranaSolarEngine();
const CHENNAI = { locationId: 'chennai', nameEn: 'Chennai', nameTa: 'சென்னை', latitude: 13.0827, longitude: 80.2707, elevationM: 6, timezone: 'Asia/Kolkata' };
const POLLACHI = { locationId: 'pollachi', nameEn: 'Pollachi', nameTa: 'பொள்ளாச்சி', latitude: 10.6580, longitude: 77.0080, elevationM: 293, timezone: 'Asia/Kolkata' };
const CITIES = { chennai: CHENNAI, pollachi: POLLACHI };

const sampleSnap = tsAh.computeAhargana('2027-01-02T06:30:00+05:30', CHENNAI);
const sampleSol = tsSol.computeSolarState(sampleSnap);
assert.throws(() => gatedTsLunar.computeLunarState(sampleSnap, sampleSol), tsVakya.PendingVerificationError);
assert.equal(unlockedTsLunar.computeLunarState(sampleSnap, sampleSol).nakshatraCode, 15);

// Build shared TEST-ONLY in-memory symmetric 248-entry harness fixture (never persisted)
function buildTestOnlySymmetricEntries() {
  const meanStep = (9.0 * 360.0 + (27.0 + 44.0 / 60.0)) / 248.0;
  const entries = [];
  for (let n = 1; n <= 248; n++) {
    const anomRad = (2.0 * Math.PI * 9.0 * n) / 248.0;
    const degRaw = (((n * meanStep - 5.0 * Math.sin(anomRad)) % 360.0) + 360.0) % 360.0;
    const totalMin = Math.round(degRaw * 60.0) % (360 * 60);
    const rasi = Math.floor(totalMin / 1800);
    const rem = totalMin % 1800;
    const degrees = Math.floor(rem / 60);
    const minutes = rem % 60;
    entries.push({
      index: n,
      rasi,
      degrees,
      minutes,
      decimalDegrees: rasi * 30.0 + degrees + minutes / 60.0,
    });
  }
  return entries;
}

const TEST_FIXTURE_ENTRIES = buildTestOnlySymmetricEntries();
const LANDMARKS = lunarJson.constants.verifiedKatapayadiLandmarks;
const DHRUVA_AH_CASES = [
  1600984, 1600984 + 248, 1600984 + 3031, 1600984 + 12372, 1600984 - 500,
  1872940, 1872942, 1872955, 1872972, 1873014,
];
const STATE_CASES = [
  { iso: '2026-12-31T00:00:00+05:30', city: 'chennai' },
  { iso: '2026-12-31T06:30:00+05:30', city: 'chennai' },
  { iso: '2026-12-31T18:21:00+05:30', city: 'chennai' },
  { iso: '2026-12-31T21:50:00+05:30', city: 'chennai' },
  { iso: '2027-01-02T06:23:00+05:30', city: 'chennai' },
  { iso: '2027-01-02T06:30:00+05:30', city: 'chennai' },
  { iso: '2027-01-02T18:34:00+05:30', city: 'chennai' },
  { iso: '2027-01-02T23:38:00+05:30', city: 'chennai' },
  { iso: '2027-01-15T06:35:00+05:30', city: 'pollachi' },
  { iso: '2027-02-01T12:00:00+05:30', city: 'chennai' },
  { iso: '2027-03-01T06:20:00+05:30', city: 'pollachi' },
  { iso: '2027-03-15T18:19:00+05:30', city: 'chennai' },
];
const DAY_SCAN_DATE = '2027-01-02';
const DAY_SR_ISO = '2027-01-02T06:30:00+05:30';

// Run Python engine in one batch
const pyExe = path.join(REPO_ROOT, 'services', 'astrology-engine', '.venv', 'Scripts', 'python.exe');
const pyScript = `
import json, sys
from datetime import date, datetime
sys.path.insert(0, ${JSON.stringify(path.join(ENGINE_ROOT, 'python'))})
from pure_vakya import (
    ChandravakyaEntry, ChandravakyaTable, ObserverLocation, PureVakyaEngine, SunriseSunsetResult,
    compute_lunar_dhruva_base_arcsec, compute_lunar_dhruva_base_deg, decode_katapayadi_rdm,
    decompose_vakyakarana_khanda, evaluate_instant_limbs
)

payload = json.loads(sys.stdin.read())
cities = {k: ObserverLocation(v["locationId"], v["nameEn"], v["nameTa"], v["latitude"], v["longitude"], v["elevationM"], v["timezone"]) for k, v in payload["cities"].items()}
entries = [ChandravakyaEntry(e["index"], e["rasi"], e["degrees"], e["minutes"], e["decimalDegrees"]) for e in payload["fixtureEntries"]]
tbl = ChandravakyaTable(entries, source_label="TEST_ONLY_PARITY_FIXTURE", symmetry_tolerance_arcmin=2.0)
eng = PureVakyaEngine.create_phase_b3_default(chandravakya_table=tbl)

lm_out = [list(decode_katapayadi_rdm(l["phraseIast"])) for l in payload["landmarks"]]
dh_out = []
for ah in payload["dhruvaAh"]:
    kh = decompose_vakyakarana_khanda(ah)
    dh_out.append({"arcsec": compute_lunar_dhruva_base_arcsec(kh), "deg": compute_lunar_dhruva_base_deg(kh)})

st_out = []
for c in payload["stateCases"]:
    snap = eng.ahargana.compute_ahargana(datetime.fromisoformat(c["iso"]), cities[c["city"]])
    sol = eng.solar.compute_solar_state(snap)
    lun = eng.lunar.compute_lunar_state(snap, sol)
    inst = evaluate_instant_limbs(sol, lun)
    st_out.append({
        "siderealLongitudeDeg": lun.sidereal_longitude_deg,
        "dailyMotionDeg": lun.daily_motion_deg,
        "rasiCode": lun.rasi_code,
        "nakshatraCode": lun.nakshatra_code,
        "nakshatraPada": lun.nakshatra_pada,
        "chandravakyaIndex": lun.chandravakya_index,
        "dhruvaBaseDeg": lun.dhruva_base_deg,
        "vakyaValueDeg": lun.vakya_value_deg,
        "bhujantaraSunriseShiftDeg": lun.bhujantara_sunrise_shift_deg,
        "inst": {
            "tithiCode": inst.tithi_code, "tithiPaksha": inst.tithi_paksha, "tithiProgressDeg": inst.tithi_progress_deg,
            "nakshatraCode": inst.nakshatra_code, "nakshatraPada": inst.nakshatra_pada,
            "chandrashtamamNakshatraCode": inst.chandrashtamam_nakshatra_code,
            "yogaCode": inst.yoga_code, "karanaSlotIndex": inst.karana_slot_index, "karanaCode": inst.karana_code,
        }
    })

sr_dt = datetime.fromisoformat(payload["daySrIso"])
sr_stub = SunriseSunsetResult(sr_dt, sr_dt, 14.25, -15.0, -2.7, 18.0)
d_obj = date.fromisoformat(payload["dayScanDate"])
def ser_segs(segs):
    return [{"code": s.code, "ta": s.name.ta, "en": s.name.en, "start": s.starts_at_ist.isoformat() if s.starts_at_ist else None, "end": s.ends_at_ist.isoformat() if s.ends_at_ist else None} for s in segs]

t_day = eng.tithi.compute_day_tithi(d_obj, cities["chennai"], sr_stub)
n_day = eng.nakshatra.compute_day_nakshatra(d_obj, cities["chennai"], sr_stub)
y_day = eng.yoga.compute_day_yoga(d_obj, cities["chennai"], sr_stub)
k_day = eng.karana.compute_day_karana(d_obj, cities["chennai"], sr_stub)

print(json.dumps({
    "landmarks": lm_out,
    "dhruva": dh_out,
    "states": st_out,
    "dayScan": {
        "tithi": {"sr": t_day.sunrise_tithi_code, "paksha": t_day.paksha, "segs": ser_segs(t_day.segments)},
        "nakshatra": {"sr": n_day.sunrise_nakshatra_code, "chRasi": n_day.chandrashtamam_rasi_code, "segs": ser_segs(n_day.segments), "chSegs": ser_segs(n_day.chandrashtamam_nakshatra_segments)},
        "yoga": {"sr": y_day.sunrise_yoga_code, "segs": ser_segs(y_day.segments)},
        "karana": {"sr": k_day.sunrise_karana_code, "segs": ser_segs(k_day.segments)},
    }
}))
`;

const pyRaw = execFileSync(pyExe, ['-c', pyScript], {
  input: JSON.stringify({
    cities: CITIES,
    fixtureEntries: TEST_FIXTURE_ENTRIES,
    landmarks: LANDMARKS,
    dhruvaAh: DHRUVA_AH_CASES,
    stateCases: STATE_CASES,
    dayScanDate: DAY_SCAN_DATE,
    daySrIso: DAY_SR_ISO,
  }),
  encoding: 'utf8',
});
const pyRes = JSON.parse(pyRaw);

// 3. Landmark Katapayadi parity
for (let i = 0; i < LANDMARKS.length; i++) {
  const lm = LANDMARKS[i];
  const ts = tsVakya.decodeKatapayadiRdm(lm.phraseIast);
  const py = pyRes.landmarks[i];
  assert.deepEqual([ts.rasi, ts.degrees, ts.minutes], [py[0], py[1], py[2]]);
  assert.ok(Math.abs(ts.decimalDegrees - py[3]) < 1e-14);
}

// 4. Exact Dhruva + Q1/Q2/Q3 parity (integer arcseconds == 0.00e+0 drift)
for (let i = 0; i < DHRUVA_AH_CASES.length; i++) {
  const kh = tsVakya.decomposeVakyakaranaKhanda(DHRUVA_AH_CASES[i]);
  const tsArc = tsVakya.computeLunarDhruvaBaseArcsec(kh);
  const tsDeg = tsVakya.computeLunarDhruvaBaseDeg(kh);
  assert.equal(tsArc, pyRes.dhruva[i].arcsec);
  assert.equal(tsDeg, pyRes.dhruva[i].deg);
}

// 5. LunarState + InstantLimbSnapshot parity
const tsTbl = new tsVakya.ChandravakyaTable(TEST_FIXTURE_ENTRIES, 'TEST_ONLY_PARITY_FIXTURE', 2.0);
const tsLun = new tsVakya.VakyakaranaLunarEngine({ chandravakyaTable: tsTbl });
let maxMoonDeltaDeg = 0;
let maxGatiDeltaDeg = 0;

for (let i = 0; i < STATE_CASES.length; i++) {
  const c = STATE_CASES[i];
  const p = pyRes.states[i];
  const snap = tsAh.computeAhargana(c.iso, CITIES[c.city]);
  const sol = tsSol.computeSolarState(snap);
  const lun = tsLun.computeLunarState(snap, sol);
  const inst = tsVakya.evaluateInstantLimbs(sol, lun);

  const dMoon = Math.abs(lun.siderealLongitudeDeg - p.siderealLongitudeDeg);
  const dGati = Math.abs(lun.dailyMotionDeg - p.dailyMotionDeg);
  maxMoonDeltaDeg = Math.max(maxMoonDeltaDeg, dMoon);
  maxGatiDeltaDeg = Math.max(maxGatiDeltaDeg, dGati);

  assert.ok(dMoon < 1e-10, `Moon longitude delta on ${c.iso}: ${dMoon}`);
  assert.ok(dGati < 1e-10, `Moon gati delta on ${c.iso}: ${dGati}`);
  assert.equal(lun.rasiCode, p.rasiCode);
  assert.equal(lun.nakshatraCode, p.nakshatraCode);
  assert.equal(lun.nakshatraPada, p.nakshatraPada);
  assert.equal(lun.chandravakyaIndex, p.chandravakyaIndex);
  assert.ok(Math.abs(lun.bhujantaraSunriseShiftDeg - p.bhujantaraSunriseShiftDeg) < 1e-11);

  assert.equal(inst.tithiCode, p.inst.tithiCode);
  assert.equal(inst.tithiPaksha, p.inst.tithiPaksha);
  assert.equal(inst.nakshatraCode, p.inst.nakshatraCode);
  assert.equal(inst.nakshatraPada, p.inst.nakshatraPada);
  assert.equal(inst.chandrashtamamNakshatraCode, p.inst.chandrashtamamNakshatraCode);
  assert.equal(inst.yogaCode, p.inst.yogaCode);
  assert.equal(inst.karanaSlotIndex, p.inst.karanaSlotIndex);
  assert.equal(inst.karanaCode, p.inst.karanaCode);
}

// 6. Full civil-day 00:00-24:00 IST transition scanner parity across all 4 limbs
const tsSrStub = { sunriseIst: DAY_SR_ISO, sunsetIst: DAY_SR_ISO, dinardhaNazhigai: 14.25, carantaraMinutes: -15.0, bhujantaraMinutes: -2.7, desantaraMinutes: 18.0 };
const tsT = new tsVakya.VakyakaranaTithiEngine(tsAh, tsSol, tsLun).computeDayTithi(DAY_SCAN_DATE, CHENNAI, tsSrStub);
const tsN = new tsVakya.VakyakaranaNakshatraEngine(tsAh, tsSol, tsLun).computeDayNakshatra(DAY_SCAN_DATE, CHENNAI, tsSrStub);
const tsY = new tsVakya.VakyakaranaYogaEngine(tsAh, tsSol, tsLun).computeDayYoga(DAY_SCAN_DATE, CHENNAI, tsSrStub);
const tsK = new tsVakya.VakyakaranaKaranaEngine(tsAh, tsSol, tsLun).computeDayKarana(DAY_SCAN_DATE, CHENNAI, tsSrStub);

let maxTransitionDeltaMs = 0;
function compareSegs(label, tsSegs, pySegs) {
  assert.equal(tsSegs.length, pySegs.length, `${label} segment count mismatch`);
  for (let i = 0; i < tsSegs.length; i++) {
    assert.equal(tsSegs[i].code, pySegs[i].code, `${label}[${i}] code mismatch`);
    assert.equal(tsSegs[i].name.ta, pySegs[i].ta, `${label}[${i}] Tamil name mismatch`);
    assert.equal(tsSegs[i].name.en, pySegs[i].en, `${label}[${i}] English name mismatch`);
    if (pySegs[i].end === null) {
      assert.equal(tsSegs[i].endsAtIst, null);
    } else {
      const dMs = Math.abs(Date.parse(tsSegs[i].endsAtIst) - Date.parse(pySegs[i].end));
      maxTransitionDeltaMs = Math.max(maxTransitionDeltaMs, dMs);
      assert.ok(dMs <= 2, `${label}[${i}] end time delta ${dMs} ms`);
    }
  }
}

assert.equal(tsT.sunriseTithiCode, pyRes.dayScan.tithi.sr);
assert.equal(tsT.paksha, pyRes.dayScan.tithi.paksha);
compareSegs('Tithi', tsT.segments, pyRes.dayScan.tithi.segs);

assert.equal(tsN.sunriseNakshatraCode, pyRes.dayScan.nakshatra.sr);
assert.equal(tsN.chandrashtamamRasiCode, pyRes.dayScan.nakshatra.chRasi);
compareSegs('Nakshatra', tsN.segments, pyRes.dayScan.nakshatra.segs);
compareSegs('Chandrashtamam', tsN.chandrashtamamNakshatraSegments, pyRes.dayScan.nakshatra.chSegs);

assert.equal(tsY.sunriseYogaCode, pyRes.dayScan.yoga.sr);
compareSegs('Yoga', tsY.segments, pyRes.dayScan.yoga.segs);

assert.equal(tsK.sunriseKaranaCode, pyRes.dayScan.karana.sr);
compareSegs('Karana', tsK.segments, pyRes.dayScan.karana.segs);

console.log(
  `PHASE B3 PYTHON <-> TYPESCRIPT PARITY: ${LANDMARKS.length} Katapayadi + ${DHRUVA_AH_CASES.length} Dhruva bases + ${STATE_CASES.length} lunar/limb states + 4 full-day limb scans PASSED (max Moon delta = ${maxMoonDeltaDeg.toExponential(2)} deg, max Gati delta = ${maxGatiDeltaDeg.toExponential(2)} deg/day, max limb transition delta = ${maxTransitionDeltaMs} ms)`
);
