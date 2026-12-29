/**
 * Phase B4 Cross-Platform Parity Test Suite (Python <-> TypeScript) — Sunrise, Sunset & Tamil Calendar.
 *
 * Compiles `engines/pure-vakya/typescript/src/index.ts` via workspace esbuild and compares
 * Python vs TypeScript across:
 *   - Verified `sunrise-tamil-vakyakarana.v1.json` constants verbatim
 *   - 6 Tamil Nadu locations (Chennai, Coimbatore, Pollachi, Madurai, Tirunelveli, Kanyakumari)
 *     x 8 key seasonal & Sankranti boundary dates = 48 full Sunrise/Sunset + Tamil Calendar pairs
 *   - Asserts exact second-level Sunrise/Sunset match, exact Tamil date/month/year match, and
 *     < 1e-10 parity on Palabha, Carantara, Dinardha, Ayanamsa, and Udayantara.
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
const TMP_BUNDLE = path.join(REPO_ROOT, 'node_modules', '.cache', 'pure-vakya-b4-test.cjs');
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

// 1. Verify sunrise-tamil-vakyakarana.v1.json constants verbatim
const srJson = JSON.parse(
  fs.readFileSync(path.join(ENGINE_ROOT, 'data', 'verified', 'sunrise-tamil-vakyakarana.v1.json'), 'utf8')
);
assert.equal(srJson.verificationStatus, 'VERIFIED');
assert.equal(tsVakya.GNOMON_HEIGHT_ANGULAS, srJson.constants.gnomonHeightAngulas.value);
assert.equal(tsVakya.PARAMA_KRANTI_OBLIQUITY_DEG, srJson.constants.obliquityParamaKrantiDeg.value);
assert.equal(tsVakya.AYANAMSA_BASE_KALI_YEAR, srJson.constants.vakyakaranaAyanamsaRule.baseKaliYear);
assert.equal(tsVakya.AYANAMSA_CORRECTION_DIVISOR, srJson.constants.vakyakaranaAyanamsaRule.correctionDivisor);
assert.equal(tsVakya.EQUINOCTIAL_HALF_DAY_NAZHIGAI, srJson.constants.equinoctialHalfDayNazhigai.value);
assert.equal(tsVakya.IST_STANDARD_MERIDIAN_DEG, srJson.constants.tamilCalendarRules.istStandardMeridianDeg);

const TN_CITIES = [
  { locationId: 'chennai', nameEn: 'Chennai', nameTa: 'சென்னை', latitude: 13.0827, longitude: 80.2707, elevationM: 6, timezone: 'Asia/Kolkata' },
  { locationId: 'coimbatore', nameEn: 'Coimbatore', nameTa: 'கோயம்புத்தூர்', latitude: 11.0168, longitude: 76.9558, elevationM: 411, timezone: 'Asia/Kolkata' },
  { locationId: 'pollachi', nameEn: 'Pollachi', nameTa: 'பொள்ளாச்சி', latitude: 10.6580, longitude: 77.0080, elevationM: 293, timezone: 'Asia/Kolkata' },
  { locationId: 'madurai', nameEn: 'Madurai', nameTa: 'மதுரை', latitude: 9.9252, longitude: 78.1198, elevationM: 134, timezone: 'Asia/Kolkata' },
  { locationId: 'tirunelveli', nameEn: 'Tirunelveli', nameTa: 'திருநெல்வேலி', latitude: 8.7139, longitude: 77.7567, elevationM: 47, timezone: 'Asia/Kolkata' },
  { locationId: 'kanyakumari', nameEn: 'Kanyakumari', nameTa: 'கன்னியாகுமரி', latitude: 8.0883, longitude: 77.5385, elevationM: 30, timezone: 'Asia/Kolkata' },
];

const DATES = [
  '2026-01-14', // Thai Sankranti after sunset (Margazhi 30)
  '2026-01-15', // Thai 1 (Viswavasu)
  '2026-04-14', // Chithirai 1 (Parabhava)
  '2026-06-21', // Summer solstice
  '2026-08-17', // Avani Sankranti after sunset (Aadi 32)
  '2026-08-18', // Avani 1
  '2026-12-31', // Margazhi 16 (Parabhava)
  '2027-04-14', // Chithirai 1 (Plavanga)
];

const pyExe = path.join(REPO_ROOT, 'services', 'astrology-engine', '.venv', 'Scripts', 'python.exe');
const pyScript = `
import json, sys
from datetime import date
sys.path.insert(0, ${JSON.stringify(path.join(ENGINE_ROOT, 'python'))})
from pure_vakya import ObserverLocation, PureVakyaEngine

payload = json.loads(sys.stdin.read())
eng = PureVakyaEngine.create_phase_b4_default()
rows = []
for c in payload["cities"]:
    loc = ObserverLocation(c["locationId"], c["nameEn"], c["nameTa"], c["latitude"], c["longitude"], c["elevationM"], c["timezone"])
    for ds in payload["dates"]:
        d = date.fromisoformat(ds)
        sr = eng.sunrise_sunset.compute_sunrise_sunset(d, loc)
        tc = eng.tamil_calendar.convert_to_tamil_date(d, loc, sr)
        rows.append({
            "city": c["locationId"], "date": ds,
            "sunriseIst": sr.sunrise_ist.isoformat(),
            "sunsetIst": sr.sunset_ist.isoformat(),
            "palabhaAngulas": sr.palabha_angulas,
            "carantaraMinutes": sr.carantara_minutes,
            "dinardhaNazhigai": sr.dinardha_nazhigai,
            "ayanamsaDeg": sr.ayanamsa_deg,
            "udayantaraMinutes": sr.udayantara_minutes,
            "bhujantaraMinutes": sr.bhujantara_minutes,
            "desantaraMinutes": sr.desantara_minutes,
            "tamilYearIndex": tc.tamil_year_index,
            "tamilYearEn": tc.tamil_year.en,
            "tamilYearTa": tc.tamil_year.ta,
            "tamilMonthId": tc.tamil_month_id,
            "tamilMonthEn": tc.tamil_month.en,
            "tamilMonthTa": tc.tamil_month.ta,
            "tamilDay": tc.tamil_day,
            "isMonthStart": tc.is_month_start,
            "sankrantiIst": tc.sankranti_ist.isoformat(),
        })
print(json.dumps(rows))
`;

const pyRaw = execFileSync(pyExe, ['-c', pyScript], {
  input: JSON.stringify({ cities: TN_CITIES, dates: DATES }),
  encoding: 'utf8',
});
const pyRows = JSON.parse(pyRaw);

const tsSrEng = new tsVakya.VakyakaranaSunriseSunsetEngine();
const tsTcEng = new tsVakya.VakyakaranaTamilCalendarEngine({ sunriseSunsetEngine: tsSrEng });

let idx = 0;
let maxFloatDelta = 0;
let maxTimeDeltaMs = 0;

for (const city of TN_CITIES) {
  for (const ds of DATES) {
    const p = pyRows[idx++];
    const sr = tsSrEng.computeSunriseSunset(ds, city);
    const tc = tsTcEng.convertToTamilDate(ds, city, sr);

    const dSrMs = Math.abs(Date.parse(sr.sunriseIst) - Date.parse(p.sunriseIst));
    const dSsMs = Math.abs(Date.parse(sr.sunsetIst) - Date.parse(p.sunsetIst));
    const dSankMs = Math.abs(Date.parse(tc.sankrantiIst) - Date.parse(p.sankrantiIst));
    maxTimeDeltaMs = Math.max(maxTimeDeltaMs, dSrMs, dSsMs, dSankMs);

    assert.equal(dSrMs, 0, `Sunrise mismatch on ${city.locationId} ${ds}: TS=${sr.sunriseIst} PY=${p.sunriseIst}`);
    assert.equal(dSsMs, 0, `Sunset mismatch on ${city.locationId} ${ds}: TS=${sr.sunsetIst} PY=${p.sunsetIst}`);
    assert.ok(dSankMs <= 2, `Sankranti mismatch on ${city.locationId} ${ds}: ${dSankMs} ms`);

    for (const [tsVal, pyVal, label] of [
      [sr.palabhaAngulas, p.palabhaAngulas, 'palabha'],
      [sr.carantaraMinutes, p.carantaraMinutes, 'carantara'],
      [sr.dinardhaNazhigai, p.dinardhaNazhigai, 'dinardha'],
      [sr.ayanamsaDeg, p.ayanamsaDeg, 'ayanamsa'],
      [sr.udayantaraMinutes, p.udayantaraMinutes, 'udayantara'],
      [sr.bhujantaraMinutes, p.bhujantaraMinutes, 'bhujantara'],
      [sr.desantaraMinutes, p.desantaraMinutes, 'desantara'],
    ]) {
      const delta = Math.abs(tsVal - pyVal);
      maxFloatDelta = Math.max(maxFloatDelta, delta);
      assert.ok(delta < 1e-10, `${label} parity drift on ${city.locationId} ${ds}: ${delta}`);
    }

    assert.equal(tc.tamilYearIndex, p.tamilYearIndex);
    assert.equal(tc.tamilYear.en, p.tamilYearEn);
    assert.equal(tc.tamilYear.ta, p.tamilYearTa);
    assert.equal(tc.tamilMonthId, p.tamilMonthId);
    assert.equal(tc.tamilMonth.en, p.tamilMonthEn);
    assert.equal(tc.tamilMonth.ta, p.tamilMonthTa);
    assert.equal(tc.tamilDay, p.tamilDay);
    assert.equal(tc.isMonthStart, p.isMonthStart);
  }
}

console.log(
  `PHASE B4 PYTHON <-> TYPESCRIPT PARITY: ${TN_CITIES.length} Tamil Nadu cities x ${DATES.length} dates (${pyRows.length} pairs) PASSED (max float delta = ${maxFloatDelta.toExponential(2)}, max timestamp delta = ${maxTimeDeltaMs} ms, Sunrise/Sunset exact 0 ms)`
);
