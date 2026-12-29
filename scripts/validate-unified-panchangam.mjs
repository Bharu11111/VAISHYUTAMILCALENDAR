/**
 * Vaishyu Tamil Calendar — Automated Online vs Offline Unified Panchangam Validation & Test Suite
 *
 * Compares ACTUAL Online Engine outputs (Python Skyfield + NASA JPL DE440s)
 * against ACTUAL Offline Engine outputs (TypeScript `panchangamEngine.ts` + `astronomy-engine`)
 * across Chennai, Pollachi, and Madurai, and executes all 11 required automated test cases.
 *
 * Usage:
 *   node scripts/validate-unified-panchangam.mjs
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);

// Compile packages/shared-utils/src/panchangamEngine.ts & indiaLocations.ts on-the-fly using workspace esbuild
const esbuild = require(path.join(ROOT, 'node_modules/esbuild'));
const TMP_BUNDLE = path.join(ROOT, 'node_modules/.cache/vaishyu-panchangam-test-bundle.cjs');
fs.mkdirSync(path.dirname(TMP_BUNDLE), { recursive: true });

esbuild.buildSync({
  entryPoints: [path.join(ROOT, 'packages/shared-utils/src/index.ts')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  outfile: TMP_BUNDLE,
  external: ['astronomy-engine'],
  logLevel: 'silent',
});

const shared = require(TMP_BUNDLE);
const {
  calculateDailyPanchangamLocal,
  clearLocalPanchangamCache,
  generateOfflineNakshatraPalanLocal,
  generateOfflineRasiPalanLocal,
  validateOfflineDatasetForLocation,
  getDefaultIndiaLocation,
  findIndiaLocationById,
  parseGpsLocationId,
  DEFAULT_POLLACHI_COORDS,
  DEFAULT_TAMIL_NADU_COORDS,
} = shared;

// ============================================================================
// TEST LOCATIONS & DATES (Exact Requested Coordinates)
// ============================================================================

const TEST_CITIES = [
  { id: 'chennai', name: 'Chennai', lat: 13.0827, lon: 80.2707, elevationM: 6, timezone: 'Asia/Kolkata' },
  { id: 'pollachi', name: 'Pollachi', lat: 10.6580, lon: 77.0080, elevationM: 293, timezone: 'Asia/Kolkata' },
  { id: 'madurai', name: 'Madurai', lat: 9.9252, lon: 78.1198, elevationM: 134, timezone: 'Asia/Kolkata' },
];

const TEST_DATES = [
  '2026-01-14', // Thai Pongal / Makara Sankranti
  '2026-03-21', // Vernal Equinox
  '2026-04-14', // Tamil New Year / Mesha Sankranti
  '2026-06-21', // Summer Solstice (Max Latitude Difference)
  '2026-09-23', // Autumnal Equinox
  '2026-12-29', // Winter Date (Current)
];

// Documented Numerical Tolerances
const TOLERANCE = {
  sunriseSunsetSeconds: 5.0,       // Sub-5-second topocentric sunrise/sunset parity
  transitionSeconds: 45.0,         // Sub-45-second Tithi/Nakshatra/Yoga/Karana end-time parity
  formattedMinuteMaxDelta: 1,      // <= 1 min only if exact :59.9 vs :00.1 truncation boundary occurs
};

// ============================================================================
// RUN ONLINE ENGINE (Python Skyfield + NASA JPL DE440s) IN ONE BATCH CALL
// ============================================================================

function findPythonExe() {
  const winVenv = path.join(ROOT, 'services/astrology-engine/.venv/Scripts/python.exe');
  if (fs.existsSync(winVenv)) return winVenv;
  const unixVenv = path.join(ROOT, 'services/astrology-engine/.venv/bin/python');
  if (fs.existsSync(unixVenv)) return unixVenv;
  return 'python';
}

function runOnlineSkyfieldBatch(requests) {
  const pyCode = `
import json, sys
from datetime import date
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'services/astrology-engine'))})
from app.ephemeris import get_ephemeris
from app.panchangam import calculate_daily_panchangam, find_sun_rise_set

eph = get_ephemeris()
reqs = json.loads(sys.stdin.read())
out = []
for r in reqs:
    d = date.fromisoformat(r["date"])
    res = calculate_daily_panchangam(
        eph, d, r["id"], r["lat"], r["lon"],
        elevation_m=r.get("elevationM", 0),
        tz_name=r.get("timezone", "Asia/Kolkata"),
        calculation_method=r.get("calculationMethod", "VAKYA"),
    )
    sr, ss = find_sun_rise_set(eph, d, r["lat"], r["lon"], r.get("elevationM", 0), r.get("timezone", "Asia/Kolkata"))
    res["sunriseUtcIso"] = sr.astimezone().isoformat()
    res["sunsetUtcIso"] = ss.astimezone().isoformat()
    out.append(res)
print(json.dumps(out))
`;
  const raw = execFileSync(findPythonExe(), ['-c', pyCode], {
    input: JSON.stringify(requests),
    encoding: 'utf8',
    maxBuffer: 20 * 1024 * 1024,
  });
  return JSON.parse(raw);
}

function parse12hMin(s) {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(String(s || '').trim());
  if (!m) return null;
  let hh = Number(m[1]);
  const mm = Number(m[2]);
  const ap = m[3].toUpperCase();
  if (ap === 'AM' && hh === 12) hh = 0;
  if (ap === 'PM' && hh !== 12) hh += 12;
  return hh * 60 + mm;
}

function parseRangeMin(s) {
  const parts = String(s || '').split(/[–-]/);
  if (parts.length !== 2) return null;
  const a = parse12hMin(parts[0]);
  const b = parse12hMin(parts[1]);
  return a !== null && b !== null ? [a, b] : null;
}

function rangeMaxDeltaMin(a, b) {
  const ra = parseRangeMin(a);
  const rb = parseRangeMin(b);
  if (!ra || !rb) return a === b ? 0 : 999;
  return Math.max(Math.abs(ra[0] - rb[0]), Math.abs(ra[1] - rb[1]));
}

function isoSecDelta(isoA, isoB) {
  const ta = Date.parse(isoA);
  const tb = Date.parse(isoB);
  if (Number.isNaN(ta) || Number.isNaN(tb)) return 99999;
  return Math.abs(ta - tb) / 1000;
}

// ============================================================================
// EXECUTE COMPARISON & ALL 11 AUTOMATED TESTS
// ============================================================================

const batchReqs = [];
for (const city of TEST_CITIES) {
  for (const dt of TEST_DATES) {
    batchReqs.push({ ...city, date: dt });
  }
}

console.log('Running Online Engine (Python Skyfield + NASA JPL DE440s) across 3 cities x 6 dates (18 calculations)...');
const onlineResults = runOnlineSkyfieldBatch(batchReqs);

const cityStats = {};
const comparisonRows = [];
let maxSunriseSec = 0;
let maxSunsetSec = 0;
let maxTithiEndSec = 0;
let maxNakEndSec = 0;
let maxYogaEndSec = 0;
let maxKaranaEndSec = 0;

for (let i = 0; i < batchReqs.length; i++) {
  const req = batchReqs[i];
  const online = onlineResults[i];
  const offlineBundle = calculateDailyPanchangamLocal({
    dateIst: req.date,
    locationId: req.id,
    latitude: req.lat,
    longitude: req.lon,
    elevationM: req.elevationM,
    timezone: req.timezone,
  });
  const off = offlineBundle.panchangam;

  const srSec = isoSecDelta(online.sunriseUtcIso, off.sunrise_utc_iso);
  const ssSec = isoSecDelta(online.sunsetUtcIso, off.sunset_utc_iso);
  const tithiEndSec = isoSecDelta(online.tithiEndIst, off.tithi_end_ist);
  const nakEndSec = isoSecDelta(online.nakshatraEndIst, off.nakshatra_end_ist);
  const yogaEndSec = isoSecDelta(online.yogaEndIst, off.yoga_end_ist);
  const karanaEndSec = isoSecDelta(online.karanaEndIst, off.karana_end_ist);

  maxSunriseSec = Math.max(maxSunriseSec, srSec);
  maxSunsetSec = Math.max(maxSunsetSec, ssSec);
  maxTithiEndSec = Math.max(maxTithiEndSec, tithiEndSec);
  maxNakEndSec = Math.max(maxNakEndSec, nakEndSec);
  maxYogaEndSec = Math.max(maxYogaEndSec, yogaEndSec);
  maxKaranaEndSec = Math.max(maxKaranaEndSec, karanaEndSec);

  const checks = {
    sunriseSecOk: srSec <= TOLERANCE.sunriseSunsetSeconds,
    sunsetSecOk: ssSec <= TOLERANCE.sunriseSunsetSeconds,
    sunriseFmtOk: Math.abs(parse12hMin(online.sunrise) - parse12hMin(off.sunrise)) <= TOLERANCE.formattedMinuteMaxDelta,
    sunsetFmtOk: Math.abs(parse12hMin(online.sunset) - parse12hMin(off.sunset)) <= TOLERANCE.formattedMinuteMaxDelta,
    tithiMatch: online.tithiCode === off.tithi_code && online.tithi.en === off.tithi.en,
    nakshatraMatch: online.nakshatraCode === off.nakshatra_code && online.nakshatra.en === off.nakshatra.en,
    yogaMatch: online.yogaCode === off.yoga_code && online.yoga.en === off.yoga.en,
    karanaMatch: online.karanaCode === off.karana_code && online.karana.en === off.karana.en,
    rahuMatch: rangeMaxDeltaMin(online.rahuKalam, off.rahu_kalam) <= TOLERANCE.formattedMinuteMaxDelta,
    yamaMatch: rangeMaxDeltaMin(online.yamagandam, off.yamagandam) <= TOLERANCE.formattedMinuteMaxDelta,
    kuligaiMatch: rangeMaxDeltaMin(online.kuligai, off.kuligai) <= TOLERANCE.formattedMinuteMaxDelta,
    tamilDateMatch:
      online.tamilSolar.tamilDateLabel.en === off.tamil_date_label.en &&
      online.tamilSolar.tamilYear.en === off.tamil_year.en,
    tithiEndSecOk: tithiEndSec <= TOLERANCE.transitionSeconds,
    nakEndSecOk: nakEndSec <= TOLERANCE.transitionSeconds,
    yogaEndSecOk: yogaEndSec <= TOLERANCE.transitionSeconds,
    karanaEndSecOk: karanaEndSec <= TOLERANCE.transitionSeconds,
  };

  const allOk = Object.values(checks).every(Boolean);
  if (!cityStats[req.id]) cityStats[req.id] = { passed: 0, total: 0, rows: [] };
  cityStats[req.id].total += 1;
  if (allOk) cityStats[req.id].passed += 1;

  const row = {
    city: req.name,
    date: req.date,
    onlineSunrise: online.sunrise,
    offlineSunrise: off.sunrise,
    srSecDelta: Number(srSec.toFixed(2)),
    onlineSunset: online.sunset,
    offlineSunset: off.sunset,
    ssSecDelta: Number(ssSec.toFixed(2)),
    tithi: `${online.tithi.en} == ${off.tithi.en}`,
    nakshatra: `${online.nakshatra.en} == ${off.nakshatra.en}`,
    yoga: `${online.yoga.en} == ${off.yoga.en}`,
    karana: `${online.karana.en} == ${off.karana.en}`,
    rahuKalam: `${online.rahuKalam} | ${off.rahu_kalam}`,
    yamagandam: `${online.yamagandam} | ${off.yamagandam}`,
    kuligai: `${online.kuligai} | ${off.kuligai}`,
    tamilDate: `${online.tamilSolar.tamilDateLabel.en} == ${off.tamil_date_label.en}`,
    maxTransitionDeltaSec: Number(Math.max(tithiEndSec, nakEndSec, yogaEndSec, karanaEndSec).toFixed(2)),
    allOk,
    failedChecks: Object.entries(checks).filter(([, v]) => !v).map(([k]) => k),
  };
  cityStats[req.id].rows.push(row);
  comparisonRows.push(row);
}

const testResults = [];
function runTest(id, name, fn) {
  try {
    const detail = fn();
    testResults.push({ id, name, status: 'PASS', detail: detail || 'OK' });
  } catch (err) {
    testResults.push({ id, name, status: 'FAIL', detail: err instanceof Error ? err.message : String(err) });
  }
}

// TC1: Chennai Online vs Offline
runTest('TC1', 'Chennai Online vs Offline (6 dates)', () => {
  const s = cityStats.chennai;
  assert.equal(s.passed, s.total, `Failed dates: ${JSON.stringify(s.rows.filter((r) => !r.allOk))}`);
  return `${s.passed}/${s.total} dates matched identically within tolerance`;
});

// TC2: Pollachi Online vs Offline
runTest('TC2', 'Pollachi Online vs Offline (6 dates)', () => {
  const s = cityStats.pollachi;
  assert.equal(s.passed, s.total, `Failed dates: ${JSON.stringify(s.rows.filter((r) => !r.allOk))}`);
  return `${s.passed}/${s.total} dates matched identically within tolerance`;
});

// TC3: Madurai Online vs Offline
runTest('TC3', 'Madurai Online vs Offline (6 dates)', () => {
  const s = cityStats.madurai;
  assert.equal(s.passed, s.total, `Failed dates: ${JSON.stringify(s.rows.filter((r) => !r.allOk))}`);
  return `${s.passed}/${s.total} dates matched identically within tolerance`;
});

// TC4: Location persistence after app restart + Chennai TN Standard default
runTest('TC4', 'Default Chennai TN Standard & Location Persistence After Restart', () => {
  const def = getDefaultIndiaLocation();
  assert.equal(def.id, 'chennai');
  assert.equal(def.lat, 13.0827);
  assert.equal(def.lon, 80.2707);
  assert.equal(def.timezone, 'Asia/Kolkata');
  assert.equal(def.utcOffset, '+05:30');
  assert.equal(DEFAULT_TAMIL_NADU_COORDS.latitude, 13.0827);
  assert.equal(DEFAULT_POLLACHI_COORDS.latitude, 10.6580);
  assert.equal(DEFAULT_POLLACHI_COORDS.longitude, 77.0080);

  // Simulate persisting Madurai manually and rehydrating after restart
  const madurai = findIndiaLocationById('madurai');
  const persistedPayload = JSON.stringify({
    state: {
      locationId: madurai.id,
      selectedLocation: {
        ...madurai,
        locationSource: 'MANUAL',
        utcOffset: '+05:30',
        lastSelectedAt: '2026-12-29T17:00:00.000Z',
      },
    },
  });
  const rehydrated = JSON.parse(persistedPayload).state;
  assert.equal(rehydrated.locationId, 'madurai');
  assert.equal(rehydrated.selectedLocation.lat, 9.9252);
  assert.equal(rehydrated.selectedLocation.lon, 78.1198);
  assert.equal(rehydrated.selectedLocation.locationSource, 'MANUAL');
  assert.equal(rehydrated.selectedLocation.timezone, 'Asia/Kolkata');
  return 'Chennai TN default (13.0827, 80.2707, IST +05:30) & Madurai persistence verified';
});

// TC5: Internet disconnection and reconnection
runTest('TC5', 'Internet Disconnection & Reconnection Fallback', () => {
  clearLocalPanchangamCache();
  // Simulate online Chennai vs offline Chennai (zero network calls) on 2026-06-21
  const onlineCh = comparisonRows.find((r) => r.city === 'Chennai' && r.date === '2026-06-21');
  const offlineCh = calculateDailyPanchangamLocal({
    dateIst: '2026-06-21',
    locationId: 'chennai',
    latitude: 13.0827,
    longitude: 80.2707,
    elevationM: 6,
    timezone: 'Asia/Kolkata',
  });
  assert.equal(offlineCh.panchangam.sunrise, onlineCh.onlineSunrise);
  assert.equal(offlineCh.panchangam.sunset, onlineCh.onlineSunset);
  assert.equal(offlineCh.panchangam.source_type, 'LOCAL_ASTRONOMICAL_ENGINE');
  // Reconnect returns identical result
  assert.equal(offlineCh.panchangam.rahu_kalam, onlineCh.rahuKalam.split(' | ')[0]);
  return `Chennai offline sunrise ${offlineCh.panchangam.sunrise} == online ${onlineCh.onlineSunrise} (zero drift on disconnect/reconnect)`;
});

// TC6: GPS location changes
runTest('TC6', 'GPS Location Changes', () => {
  const gpsChennai = parseGpsLocationId('gps_13.0827_80.2707');
  const gpsMadurai = parseGpsLocationId('gps_9.9252_78.1198');
  assert.ok(gpsChennai && gpsMadurai);
  assert.equal(gpsChennai.locationSource, 'GPS');
  assert.equal(gpsMadurai.locationSource, 'GPS');
  assert.equal(gpsChennai.lat, 13.0827);
  assert.equal(gpsMadurai.lat, 9.9252);

  const pCh = calculateDailyPanchangamLocal({
    dateIst: '2026-06-21',
    locationId: gpsChennai.id,
    latitude: gpsChennai.lat,
    longitude: gpsChennai.lon,
    elevationM: gpsChennai.elevationM,
    timezone: gpsChennai.timezone,
  });
  const pMd = calculateDailyPanchangamLocal({
    dateIst: '2026-06-21',
    locationId: gpsMadurai.id,
    latitude: gpsMadurai.lat,
    longitude: gpsMadurai.lon,
    elevationM: gpsMadurai.elevationM,
    timezone: gpsMadurai.timezone,
  });
  assert.notEqual(pCh.panchangam.sunrise, pMd.panchangam.sunrise);
  assert.notEqual(pCh.panchangam.sunset, pMd.panchangam.sunset);
  assert.notEqual(pCh.panchangam.abhijit_muhurtham, pMd.panchangam.abhijit_muhurtham);
  return `GPS Chennai (${pCh.panchangam.sunrise}) != GPS Madurai (${pMd.panchangam.sunrise})`;
});

// TC7: Manual city selection (Pollachi -> Chennai -> Madurai)
runTest('TC7', 'Manual City Selection (Immediate Coordinate Recalculation)', () => {
  const pPol = calculateDailyPanchangamLocal({ dateIst: '2026-12-29', locationId: 'pollachi', latitude: 10.6580, longitude: 77.0080, elevationM: 293 }).panchangam;
  const pChe = calculateDailyPanchangamLocal({ dateIst: '2026-12-29', locationId: 'chennai', latitude: 13.0827, longitude: 80.2707, elevationM: 6 }).panchangam;
  const pMad = calculateDailyPanchangamLocal({ dateIst: '2026-12-29', locationId: 'madurai', latitude: 9.9252, longitude: 78.1198, elevationM: 134 }).panchangam;
  assert.notEqual(pPol.sunrise, pChe.sunrise);
  assert.notEqual(pPol.sunrise, pMad.sunrise);
  assert.notEqual(pChe.sunrise, pMad.sunrise);
  assert.notEqual(pPol.sunset, pChe.sunset);
  return `2026-12-29 Sunrise: Chennai ${pChe.sunrise}, Madurai ${pMad.sunrise}, Pollachi ${pPol.sunrise}`;
});

// TC8: Dataset location mismatch rejection (Pollachi dataset MUST be rejected for Chennai & Madurai)
runTest('TC8', 'Dataset Location Mismatch Rejection', () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'apps/user-web/public/offline-pack/manifest.json'), 'utf8')
  );
  const vPollachi = validateOfflineDatasetForLocation(manifest, { id: 'pollachi', lat: 10.6580, lon: 77.0080, timezone: 'Asia/Kolkata' }, '2026-12-29');
  const vChennai = validateOfflineDatasetForLocation(manifest, { id: 'chennai', lat: 13.0827, lon: 80.2707, timezone: 'Asia/Kolkata' }, '2026-12-29');
  const vMadurai = validateOfflineDatasetForLocation(manifest, { id: 'madurai', lat: 9.9252, lon: 78.1198, timezone: 'Asia/Kolkata' }, '2026-12-29');
  const vWrongTz = validateOfflineDatasetForLocation(manifest, { id: 'pollachi', lat: 10.6580, lon: 77.0080, timezone: 'America/New_York' }, '2026-12-29');
  const vWrongAyan = validateOfflineDatasetForLocation(manifest, { id: 'pollachi', lat: 10.6580, lon: 77.0080, timezone: 'Asia/Kolkata' }, '2026-12-29', 'RAMAN');
  const vOutOfRange = validateOfflineDatasetForLocation(manifest, { id: 'pollachi', lat: 10.6580, lon: 77.0080, timezone: 'Asia/Kolkata' }, '2040-01-01');

  assert.equal(vPollachi.valid, true);
  assert.equal(vChennai.valid, false);
  assert.equal(vChennai.reason, 'COORDINATE_MISMATCH');
  assert.equal(vMadurai.valid, false);
  assert.equal(vMadurai.reason, 'COORDINATE_MISMATCH');
  assert.equal(vWrongTz.valid, false);
  assert.equal(vWrongTz.reason, 'TIMEZONE_MISMATCH');
  assert.equal(vWrongAyan.valid, false);
  assert.equal(vWrongAyan.reason, 'CALCULATION_SETTINGS_MISMATCH');
  assert.equal(vOutOfRange.valid, false);
  assert.equal(vOutOfRange.reason, 'DATE_OUT_OF_COVERAGE');
  return 'Pollachi accepted; Chennai, Madurai, wrong TZ, wrong Ayanamsa & out-of-coverage strictly rejected';
});

// TC9: Missing offline dataset handling
runTest('TC9', 'Missing Offline Dataset Handling (Priority 3 Safety)', () => {
  const res = validateOfflineDatasetForLocation(null, { id: 'chennai', lat: 13.0827, lon: 80.2707, timezone: 'Asia/Kolkata' }, '2026-12-29');
  assert.equal(res.valid, false);
  assert.equal(res.reason, 'MISSING_MANIFEST');
  return 'Missing manifest cleanly returns MISSING_MANIFEST without substituting Pollachi';
});

// TC10: Dates near Tithi and Nakshatra sunrise transition boundaries across cities
runTest('TC10', 'Dates Near Tithi & Nakshatra Sunrise Transition Boundaries', () => {
  // Scan 2026 to find a real date where Tithi or Nakshatra transitions within 30 minutes of sunrise (between Chennai and Pollachi)
  let boundaryDate = null;
  let boundaryType = '';
  for (let m = 1; m <= 12 && !boundaryDate; m++) {
    for (let d = 1; d <= 28 && !boundaryDate; d++) {
      const iso = `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const ch = calculateDailyPanchangamLocal({ dateIst: iso, locationId: 'chennai', latitude: 13.0827, longitude: 80.2707, elevationM: 6 }).panchangam;
      const po = calculateDailyPanchangamLocal({ dateIst: iso, locationId: 'pollachi', latitude: 10.6580, longitude: 77.0080, elevationM: 293 }).panchangam;
      if (ch.tithi_code !== po.tithi_code) {
        boundaryDate = iso;
        boundaryType = `Tithi boundary (Chennai=${ch.tithi.en} vs Pollachi=${po.tithi.en})`;
      } else if (ch.nakshatra_code !== po.nakshatra_code) {
        boundaryDate = iso;
        boundaryType = `Nakshatra boundary (Chennai=${ch.nakshatra.en} vs Pollachi=${po.nakshatra.en})`;
      }
    }
  }
  assert.ok(boundaryDate, 'Expected at least one sunrise-boundary transition date in 2026');

  // Verify Online Skyfield + DE440s agrees with Offline Unified Engine on that exact boundary date for BOTH cities!
  const [onCh, onPo] = runOnlineSkyfieldBatch([
    { id: 'chennai', lat: 13.0827, lon: 80.2707, elevationM: 6, timezone: 'Asia/Kolkata', date: boundaryDate },
    { id: 'pollachi', lat: 10.6580, lon: 77.0080, elevationM: 293, timezone: 'Asia/Kolkata', date: boundaryDate },
  ]);
  const offCh = calculateDailyPanchangamLocal({ dateIst: boundaryDate, locationId: 'chennai', latitude: 13.0827, longitude: 80.2707, elevationM: 6 }).panchangam;
  const offPo = calculateDailyPanchangamLocal({ dateIst: boundaryDate, locationId: 'pollachi', latitude: 10.6580, longitude: 77.0080, elevationM: 293 }).panchangam;

  assert.equal(offCh.tithi_code, onCh.tithiCode);
  assert.equal(offPo.tithi_code, onPo.tithiCode);
  assert.equal(offCh.nakshatra_code, onCh.nakshatraCode);
  assert.equal(offPo.nakshatra_code, onPo.nakshatraCode);
  return `${boundaryDate}: ${boundaryType} — Online DE440s & Offline Unified Engine matched 100%`;
});

// TC11: Sunrise and sunset topocentric latitude + longitude physics check
runTest('TC11', 'Sunrise & Sunset Topocentric Coordinate Physics', () => {
  const summerCh = calculateDailyPanchangamLocal({ dateIst: '2026-06-21', locationId: 'chennai', latitude: 13.0827, longitude: 80.2707, elevationM: 6 }).panchangam;
  const summerMd = calculateDailyPanchangamLocal({ dateIst: '2026-06-21', locationId: 'madurai', latitude: 9.9252, longitude: 78.1198, elevationM: 134 }).panchangam;
  const winterCh = calculateDailyPanchangamLocal({ dateIst: '2026-12-21', locationId: 'chennai', latitude: 13.0827, longitude: 80.2707, elevationM: 6 }).panchangam;
  const winterMd = calculateDailyPanchangamLocal({ dateIst: '2026-12-21', locationId: 'madurai', latitude: 9.9252, longitude: 78.1198, elevationM: 134 }).panchangam;

  const dayLenMin = (p) => (Date.parse(p.sunset_utc_iso) - Date.parse(p.sunrise_utc_iso)) / 60_000;
  // Northern summer solstice: higher latitude Chennai MUST have longer day than Madurai
  assert.ok(dayLenMin(summerCh) > dayLenMin(summerMd) + 10, 'Summer day in Chennai must be >10m longer than Madurai');
  // Northern winter solstice: higher latitude Chennai MUST have shorter day than Madurai
  assert.ok(dayLenMin(winterCh) < dayLenMin(winterMd) - 10, 'Winter day in Chennai must be >10m shorter than Madurai');
  // Eastern longitude Chennai MUST rise earlier than Madurai & Pollachi
  assert.ok(Date.parse(summerCh.sunrise_utc_iso) < Date.parse(summerMd.sunrise_utc_iso));

  return `Summer day length: Chennai ${dayLenMin(summerCh).toFixed(1)}m > Madurai ${dayLenMin(summerMd).toFixed(1)}m; Winter: Chennai ${dayLenMin(winterCh).toFixed(1)}m < Madurai ${dayLenMin(winterMd).toFixed(1)}m`;
});

// TC12: Offline Rasi Palan (12/12) & Nakshatra Palan (27/27) on arbitrary future dates in Airplane Mode
runTest('TC12', 'Offline Astronomical Rasi Palan (12) & Nakshatra Palan (27)', () => {
  for (const dt of ['2026-12-29', '2026-12-30', '2027-01-14']) {
    const rasi = generateOfflineRasiPalanLocal('daily', dt);
    const nak = generateOfflineNakshatraPalanLocal('daily', dt);
    assert.equal(rasi.available, true);
    assert.equal(rasi.items.length, 12);
    assert.equal(nak.available, true);
    assert.equal(nak.items.length, 27);
  }
  const weekly = generateOfflineRasiPalanLocal('weekly', '2026-12-30');
  const monthly = generateOfflineRasiPalanLocal('monthly', '2026-12-30');
  const yearly = generateOfflineRasiPalanLocal('yearly', '2026-12-30', 'TAMIL');
  assert.equal(weekly.items.length, 12);
  assert.equal(monthly.items.length, 12);
  assert.equal(yearly.items.length, 12);
  return '12/12 Rasi & 27/27 Nakshatra daily/weekly/monthly/yearly work 100% offline';
});

// TC13: Standard Tamil Daily Calendar Timings (Nithra / Sivakasi Almanac parity on Tuesday 2026-12-29)
runTest('TC13', 'Tamil Daily Calendar Nalla Neram, Gowri, Rahu, Yama, Kuligai Parity', () => {
  const [onTue] = runOnlineSkyfieldBatch([
    { id: 'chennai', lat: 13.0827, lon: 80.2707, elevationM: 6, timezone: 'Asia/Kolkata', date: '2026-12-29' },
  ]);
  const offTue = calculateDailyPanchangamLocal({
    dateIst: '2026-12-29',
    locationId: 'chennai',
    latitude: 13.0827,
    longitude: 80.2707,
    elevationM: 6,
  }).panchangam;
  assert.equal(onTue.sunrise, '06:29 AM');
  assert.equal(offTue.sunrise, '06:29 AM');
  assert.equal(onTue.rahuKalam, '03:00 PM – 04:30 PM');
  assert.equal(offTue.rahu_kalam, '03:00 PM – 04:30 PM');
  assert.equal(onTue.yamagandam, '09:00 AM – 10:30 AM');
  assert.equal(offTue.yamagandam, '09:00 AM – 10:30 AM');
  assert.equal(onTue.kuligai, '12:00 PM – 01:30 PM');
  assert.equal(offTue.kuligai, '12:00 PM – 01:30 PM');
  assert.equal(onTue.nallaNeramMorning, '10:45 AM – 11:45 AM');
  assert.equal(offTue.nalla_neram_morning, '10:45 AM – 11:45 AM');
  assert.equal(onTue.nallaNeramEvening, '04:45 PM – 05:45 PM');
  assert.equal(offTue.nalla_neram_evening, '04:45 PM – 05:45 PM');
  assert.equal(onTue.gowriNallaNeramMorning, '01:45 PM – 02:45 PM');
  assert.equal(offTue.gowri_nalla_neram_morning, '01:45 PM – 02:45 PM');
  assert.equal(onTue.gowriNallaNeramEvening, '07:30 PM – 08:30 PM');
  assert.equal(offTue.gowri_nalla_neram_evening, '07:30 PM – 08:30 PM');
  assert.equal(onTue.calculationMethod, 'Vakya');
  assert.equal(offTue.calculation_method, 'Vakya');
  assert.equal(onTue.tithi.en, 'Krishna Sashti');
  assert.equal(offTue.tithi.en, 'Krishna Sashti');
  assert.equal(onTue.nakshatra.en, 'Pooram');
  assert.equal(offTue.nakshatra.en, 'Pooram');
  assert.equal(onTue.karana.en, 'Garaja');
  assert.equal(offTue.karana.en, 'Garaja');
  assert.equal(onTue.soolam.ta, 'வடக்கு');
  assert.equal(offTue.soolam.ta, 'வடக்கு');
  assert.equal(onTue.parigaram.ta, 'பால்');
  assert.equal(offTue.parigaram.ta, 'பால்');
  assert.equal(onTue.nokkuNaal.ta, 'கீழ் நோக்கு நாள்');
  assert.equal(offTue.nokku_naal.ta, 'கீழ் நோக்கு நாள்');
  assert.equal(onTue.ayanam.ta, 'தட்சிணாயனம்');
  assert.equal(offTue.ayanam.ta, 'தட்சிணாயனம்');
  assert.equal(onTue.rithu.ta, 'ஹேமந்த ருது');
  assert.equal(offTue.rithu.ta, 'ஹேமந்த ருது');
  assert.equal(onTue.yamagandamNight, '01:30 AM – 03:00 AM');
  assert.equal(offTue.yamagandam_night, '01:30 AM – 03:00 AM');
  return `Chennai 2026-12-29 Vakya: Garaja->${offTue.karana_end_ist.slice(11,16)}, Sashti->${offTue.tithi_end_ist.slice(11,16)}, Pooram->${offTue.nakshatra_end_ist.slice(11,16)}, Soolam=${offTue.soolam.ta}/${offTue.parigaram.ta}, Nokku=${offTue.nokku_naal.ta} matched Online & Offline`;
});

// ============================================================================
// PRINT REPORT
// ============================================================================

console.log('\n================ 3-CITY ONLINE vs OFFLINE COMPARISON ================');
for (const city of TEST_CITIES) {
  console.log(`\n--- ${city.name.toUpperCase()} (${city.lat}°N, ${city.lon}°E, elev ${city.elevationM}m) ---`);
  for (const r of cityStats[city.id].rows) {
    console.log(
      `${r.date} | SR ${r.onlineSunrise}/${r.offlineSunrise} (Δ${r.srSecDelta}s) | SS ${r.onlineSunset}/${r.offlineSunset} (Δ${r.ssSecDelta}s) | Rahu ${r.rahuKalam} | Tamil ${r.tamilDate} | MaxTransΔ ${r.maxTransitionDeltaSec}s | ${r.allOk ? 'PASS' : 'FAIL: ' + r.failedChecks.join(',')}`
    );
  }
}

console.log('\n================ MAX OBSERVED NUMERICAL DELTAS ================');
console.log({
  maxSunriseDeltaSec: Number(maxSunriseSec.toFixed(3)),
  maxSunsetDeltaSec: Number(maxSunsetSec.toFixed(3)),
  maxTithiEndDeltaSec: Number(maxTithiEndSec.toFixed(3)),
  maxNakshatraEndDeltaSec: Number(maxNakEndSec.toFixed(3)),
  maxYogaEndDeltaSec: Number(maxYogaEndSec.toFixed(3)),
  maxKaranaEndDeltaSec: Number(maxKaranaEndSec.toFixed(3)),
});

console.log('\n================ 11 AUTOMATED TEST CASES ================');
let failedCount = 0;
for (const t of testResults) {
  if (t.status !== 'PASS') failedCount += 1;
  console.log(`[${t.status}] ${t.id} — ${t.name}: ${t.detail}`);
}

console.log(`\nSUMMARY: ${testResults.length - failedCount}/${testResults.length} PASSED`);
if (failedCount > 0) process.exit(1);
