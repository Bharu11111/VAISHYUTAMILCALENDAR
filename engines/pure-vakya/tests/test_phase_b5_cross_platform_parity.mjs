/**
 * Phase B5 Cross-Platform Parity Test Suite (Python <-> TypeScript) — Daily Timings & Nine-Planet Vakya Engine.
 *
 * Compiles `engines/pure-vakya/typescript/src/index.ts` via workspace esbuild and verifies
 * exact parity between Python and TypeScript across:
 *   - Verified `daily-timings-vakyakarana.v1.json` & `planets-vakyakarana-nodes.v1.json` constants
 *   - 4 Tamil Nadu cities (Chennai, Pollachi, Madurai, Kanyakumari) x 7 weekdays (2025-2028) = 28 full daily timing checks:
 *       * Fixed & Sunrise/Sunset-scaled Rahu Kalam, Yamagandam (Day & Night), Kuligai (exact 0 ms)
 *       * Nalla Neram, Gowri Nalla Neram, Soolam, Parigaram
 *       * All 16 Gowri Panchangam slots (8 Day + 8 Night, exact 0 ms & exact Tamil/English names)
 *       * Abhijit Muhurtham (incl. Wednesday omission) & Durmuhurtham windows (exact 0 ms)
 *       * Sunrise-split Amritadi Yoga, Nethiram, Jeevan, Nokku Naal
 *   - Multi-year (2025-2028) Verified Vakya Planets (SU, RA, KE) + exact 2025 & 2026 Rahu Peyarchi transits
 *   - Strict PendingVerificationError verification on unverified 9-planet call in TypeScript.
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
const TMP_BUNDLE = path.join(REPO_ROOT, 'node_modules', '.cache', 'pure-vakya-b5-test.cjs');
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
const nodesJson = JSON.parse(
  fs.readFileSync(path.join(ENGINE_ROOT, 'data', 'verified', 'planets-vakyakarana-nodes.v1.json'), 'utf8')
);
assert.equal(nodesJson.verificationStatus, 'VERIFIED');
assert.equal(tsVakya.RAHU_SHODHYADINA, nodesJson.constants.rahuShodhyadina.value);
assert.equal(tsVakya.RAHU_BASE_CYCLE_DAYS, nodesJson.constants.rahuBaseCycleDays.value);
assert.equal(tsVakya.RAHU_CORR_NUMERATOR, nodesJson.constants.rahuCorrectionRatio.numerator);
assert.equal(tsVakya.RAHU_CORR_DENOMINATOR, nodesJson.constants.rahuCorrectionRatio.denominator);
assert.ok(Math.abs(tsVakya.RAHU_EFFECTIVE_PERIOD_DAYS - 6792.36) < 1e-12);

const TN_CITIES = [
  { locationId: 'chennai', nameEn: 'Chennai', nameTa: 'சென்னை', latitude: 13.0827, longitude: 80.2707, elevationM: 6, timezone: 'Asia/Kolkata' },
  { locationId: 'pollachi', nameEn: 'Pollachi', nameTa: 'பொள்ளாச்சி', latitude: 10.6580, longitude: 77.0080, elevationM: 293, timezone: 'Asia/Kolkata' },
  { locationId: 'madurai', nameEn: 'Madurai', nameTa: 'மதுரை', latitude: 9.9252, longitude: 78.1198, elevationM: 134, timezone: 'Asia/Kolkata' },
  { locationId: 'kanyakumari', nameEn: 'Kanyakumari', nameTa: 'கன்னியாகுமரி', latitude: 8.0883, longitude: 77.5385, elevationM: 30, timezone: 'Asia/Kolkata' },
];

// All 7 weekdays spanning 2025, 2026, 2027, 2028
const DATES = [
  '2025-04-27', // Sun
  '2026-06-22', // Mon
  '2026-12-22', // Tue
  '2027-01-06', // Wed (Abhijit omitted)
  '2026-12-31', // Thu (Nithra capture)
  '2027-01-15', // Fri (Thai 1)
  '2028-02-26', // Sat (Leap year)
];

const PLANET_CASES = [
  '2025-04-26T06:00:00+05:30',
  '2026-11-13T06:00:00+05:30',
  '2026-12-31T06:30:00+05:30',
  '2027-01-02T06:30:00+05:30',
  '2028-02-29T06:30:00+05:30',
];

const TRANSIT_CASES = [
  { iso: '2025-04-26T12:00:00+05:30', rasiCode: 11 },
  { iso: '2026-11-13T12:00:00+05:30', rasiCode: 10 },
];

const pyExe = path.join(REPO_ROOT, 'services', 'astrology-engine', '.venv', 'Scripts', 'python.exe');
const pyScript = `
import json, sys
from datetime import date, datetime
sys.path.insert(0, ${JSON.stringify(path.join(ENGINE_ROOT, 'python'))})
from pure_vakya import (
    BilingualText, LimbSegment, NakshatraDayResult, ObserverLocation, PureVakyaEngine, TithiDayResult
)

payload = json.loads(sys.stdin.read())
eng = PureVakyaEngine.create_phase_b5_default()

def ser_win(w):
    return None if w is None else {"start": w.starts_at_ist.isoformat(), "end": w.ends_at_ist.isoformat(), "fmt": w.formatted_12h}

def ser_slots(slots):
    return [{"idx": s.slot_index, "code": s.code, "ta": s.name.ta, "en": s.name.en, "ausp": s.auspicious, "start": s.starts_at_ist.isoformat(), "end": s.ends_at_ist.isoformat(), "fmt": s.formatted_12h} for s in slots]

timings_out = []
for c in payload["cities"]:
    loc = ObserverLocation(c["locationId"], c["nameEn"], c["nameTa"], c["latitude"], c["longitude"], c["elevationM"], c["timezone"])
    for ds in payload["dates"]:
        d = date.fromisoformat(ds)
        sr = eng.sunrise_sunset.compute_sunrise_sunset(d, loc)
        nak_switch = datetime.fromisoformat(f"{ds}T21:50:00+05:30")
        t_res = TithiDayResult(25, "KRISHNA", [])
        n_res = NakshatraDayResult(15, [LimbSegment(15, BilingualText("சுவாதி", "Swathi"), None, nak_switch), LimbSegment(16, BilingualText("விசாகம்", "Visakam"), nak_switch, None)], [], 12)
        dt = eng.daily_timings.compute_daily_timings(d, loc, sr, t_res, n_res)
        timings_out.append({
            "rahuKalam": dt.rahu_kalam, "yamagandamDay": dt.yamagandam_day, "yamagandamNight": dt.yamagandam_night,
            "kuligai": dt.kuligai, "nallaMorning": dt.nalla_neram_morning, "nallaEvening": dt.nalla_neram_evening,
            "gowriMorning": dt.gowri_nalla_neram_morning, "gowriEvening": dt.gowri_nalla_neram_evening,
            "abhijit": dt.abhijit_muhurtham, "durmuhurtham": dt.durmuhurtham, "amirthaKalam": dt.amirtha_kalam,
            "soolam": [dt.soolam.ta, dt.soolam.en], "parigaram": [dt.parigaram.ta, dt.parigaram.en],
            "nethiram": [dt.nethiram.ta, dt.nethiram.en], "jeevan": [dt.jeevan.ta, dt.jeevan.en], "nokku": [dt.nokku_naal.ta, dt.nokku_naal.en],
            "rahuScaled": ser_win(dt.rahu_kalam_sunrise_scaled),
            "yamaDayScaled": ser_win(dt.yamagandam_day_sunrise_scaled),
            "yamaNightScaled": ser_win(dt.yamagandam_night_sunrise_scaled),
            "kuligaiScaled": ser_win(dt.kuligai_sunrise_scaled),
            "abhijitWin": ser_win(dt.abhijit_window),
            "durmWins": [ser_win(w) for w in dt.durmuhurtham_windows],
            "gowriDay": ser_slots(dt.gowri_panchangam_day),
            "gowriNight": ser_slots(dt.gowri_panchangam_night),
            "amritadi": [{"code": s.code, "en": s.name.en, "start": s.starts_at_ist.isoformat() if s.starts_at_ist else None, "end": s.ends_at_ist.isoformat() if s.ends_at_ist else None} for s in dt.amritadi_yoga_segments],
        })

chennai = ObserverLocation("chennai", "Chennai", "சென்னை", 13.0827, 80.2707, 6.0, "Asia/Kolkata")
planets_out = []
for iso in payload["planetCases"]:
    res = eng.planets.compute_verified_planets(datetime.fromisoformat(iso), chennai)
    planets_out.append({
        "pending": list(res.pending_planets),
        "positions": {k: {"lon": v.sidereal_longitude_deg, "spd": v.daily_motion_deg, "rasi": v.rasi_code, "nak": v.nakshatra_code, "pada": v.nakshatra_pada, "retro": v.is_retrograde} for k, v in res.positions.items()}
    })

transits_out = []
for tc in payload["transitCases"]:
    snap = eng.ahargana.compute_ahargana(datetime.fromisoformat(tc["iso"]), chennai)
    tr = eng.planets.find_rahu_transit(snap, tc["rasiCode"])
    transits_out.append({"ah": tr.transit_kali_ahargana_days, "jd": tr.transit_jd_utc, "iso": tr.transit_utc_iso})

print(json.dumps({"timings": timings_out, "planets": planets_out, "transits": transits_out}))
`;

const pyRaw = execFileSync(pyExe, ['-c', pyScript], {
  input: JSON.stringify({ cities: TN_CITIES, dates: DATES, planetCases: PLANET_CASES, transitCases: TRANSIT_CASES }),
  encoding: 'utf8',
});
const pyRes = JSON.parse(pyRaw);

const tsSrEng = new tsVakya.VakyakaranaSunriseSunsetEngine();
const tsDtEng = new tsVakya.VakyakaranaDailyTimingsEngine({ sunriseSunsetEngine: tsSrEng });
const tsAhEng = new tsVakya.VakyakaranaAharganaEngine();
const tsPlEng = new tsVakya.VakyakaranaNinePlanetEngine({ ahargana: tsAhEng });

function assertWinEq(label, tsWin, pyWin) {
  if (pyWin === null) {
    assert.equal(tsWin, null, `${label} expected null`);
    return;
  }
  assert.equal(Date.parse(tsWin.startsAtIst), Date.parse(pyWin.start), `${label} start ms mismatch`);
  assert.equal(Date.parse(tsWin.endsAtIst), Date.parse(pyWin.end), `${label} end ms mismatch`);
  assert.equal(tsWin.formatted12h, pyWin.fmt, `${label} fmt mismatch`);
}

let idx = 0;
for (const city of TN_CITIES) {
  for (const ds of DATES) {
    const p = pyRes.timings[idx++];
    const sr = tsSrEng.computeSunriseSunset(ds, city);
    const nakSwitch = `${ds}T21:50:00+05:30`;
    const dt = tsDtEng.computeDailyTimings(
      ds,
      city,
      sr,
      { sunriseTithiCode: 25, paksha: 'KRISHNA', segments: [] },
      {
        sunriseNakshatraCode: 15,
        segments: [
          { code: 15, name: { ta: 'சுவாதி', en: 'Swathi' }, startsAtIst: null, endsAtIst: nakSwitch },
          { code: 16, name: { ta: 'விசாகம்', en: 'Visakam' }, startsAtIst: nakSwitch, endsAtIst: null },
        ],
        chandrashtamamNakshatraSegments: [],
        chandrashtamamRasiCode: 12,
      }
    );

    assert.equal(dt.rahuKalam, p.rahuKalam);
    assert.equal(dt.yamagandamDay, p.yamagandamDay);
    assert.equal(dt.yamagandamNight, p.yamagandamNight);
    assert.equal(dt.kuligai, p.kuligai);
    assert.equal(dt.nallaNeramMorning, p.nallaMorning);
    assert.equal(dt.nallaNeramEvening, p.nallaEvening);
    assert.equal(dt.gowriNallaNeramMorning, p.gowriMorning);
    assert.equal(dt.gowriNallaNeramEvening, p.gowriEvening);
    assert.equal(dt.abhijitMuhurtham, p.abhijit);
    assert.equal(dt.durmuhurtham, p.durmuhurtham);
    assert.equal(dt.amirthaKalam, null);
    assert.deepEqual([dt.soolam.ta, dt.soolam.en], p.soolam);
    assert.deepEqual([dt.parigaram.ta, dt.parigaram.en], p.parigaram);
    assert.deepEqual([dt.nethiram.ta, dt.nethiram.en], p.nethiram);
    assert.deepEqual([dt.jeevan.ta, dt.jeevan.en], p.jeevan);
    assert.deepEqual([dt.nokkuNaal.ta, dt.nokkuNaal.en], p.nokku);

    assertWinEq('rahuScaled', dt.rahuKalamSunriseScaled, p.rahuScaled);
    assertWinEq('yamaDayScaled', dt.yamagandamDaySunriseScaled, p.yamaDayScaled);
    assertWinEq('yamaNightScaled', dt.yamagandamNightSunriseScaled, p.yamaNightScaled);
    assertWinEq('kuligaiScaled', dt.kuligaiSunriseScaled, p.kuligaiScaled);
    assertWinEq('abhijitWin', dt.abhijitWindow, p.abhijitWin);
    assert.equal(dt.durmuhurthamWindows.length, p.durmWins.length);
    for (let k = 0; k < p.durmWins.length; k++) {
      assertWinEq(`durm[${k}]`, dt.durmuhurthamWindows[k], p.durmWins[k]);
    }

    for (const [label, tsSlots, pySlots] of [
      ['gowriDay', dt.gowriPanchangamDay, p.gowriDay],
      ['gowriNight', dt.gowriPanchangamNight, p.gowriNight],
    ]) {
      assert.equal(tsSlots.length, 8);
      for (let s = 0; s < 8; s++) {
        assert.equal(tsSlots[s].slotIndex, pySlots[s].idx);
        assert.equal(tsSlots[s].code, pySlots[s].code);
        assert.equal(tsSlots[s].name.ta, pySlots[s].ta);
        assert.equal(tsSlots[s].name.en, pySlots[s].en);
        assert.equal(tsSlots[s].auspicious, pySlots[s].ausp);
        assert.equal(Date.parse(tsSlots[s].startsAtIst), Date.parse(pySlots[s].start), `${label}[${s}] start`);
        assert.equal(Date.parse(tsSlots[s].endsAtIst), Date.parse(pySlots[s].end), `${label}[${s}] end`);
        assert.equal(tsSlots[s].formatted12h, pySlots[s].fmt);
      }
    }

    assert.equal(dt.amritadiYogaSegments.length, p.amritadi.length);
    for (let a = 0; a < p.amritadi.length; a++) {
      assert.equal(dt.amritadiYogaSegments[a].code, p.amritadi[a].code);
      assert.equal(dt.amritadiYogaSegments[a].name.en, p.amritadi[a].en);
      if (p.amritadi[a].start !== null) {
        assert.equal(Date.parse(dt.amritadiYogaSegments[a].startsAtIst), Date.parse(p.amritadi[a].start));
      }
      if (p.amritadi[a].end !== null) {
        assert.equal(Date.parse(dt.amritadiYogaSegments[a].endsAtIst), Date.parse(p.amritadi[a].end));
      }
    }
  }
}

// 2. Multi-year Verified Planets (SU, MO, RA, KE) + strict gate check
let maxPlanetDeltaDeg = 0;
for (let i = 0; i < PLANET_CASES.length; i++) {
  const iso = PLANET_CASES[i];
  const p = pyRes.planets[i];
  const t = tsPlEng.computeVerifiedPlanets(iso, TN_CITIES[0]);
  assert.deepEqual(t.pendingPlanets, p.pending);
  for (const code of ['SU', 'MO', 'RA', 'KE']) {
    const tv = t.positions[code];
    const pv = p.positions[code];
    const dLon = Math.abs(tv.siderealLongitudeDeg - pv.lon);
    maxPlanetDeltaDeg = Math.max(maxPlanetDeltaDeg, dLon);
    assert.ok(dLon < 1e-10, `${code} lon delta on ${iso}: ${dLon}`);
    assert.ok(Math.abs(tv.dailyMotionDeg - pv.spd) < 1e-10);
    assert.equal(tv.rasiCode, pv.rasi);
    assert.equal(tv.nakshatraCode, pv.nak);
    assert.equal(tv.nakshatraPada, pv.pada);
    assert.equal(tv.isRetrograde, pv.retro);
  }
}

// 3. Rahu Peyarchi transit parity
let maxTransitDeltaMs = 0;
for (let i = 0; i < TRANSIT_CASES.length; i++) {
  const tc = TRANSIT_CASES[i];
  const snap = tsAhEng.computeAhargana(tc.iso, TN_CITIES[0]);
  const t = tsPlEng.findRahuTransit(snap, tc.rasiCode);
  const p = pyRes.transits[i];
  assert.ok(Math.abs(t.transitKaliAharganaDays - p.ah) < 1e-10);
  const dMs = Math.abs(Date.parse(t.transitUtcIso) - Date.parse(p.iso));
  maxTransitDeltaMs = Math.max(maxTransitDeltaMs, dMs);
  assert.ok(dMs <= 1);
}

// All 9 Navagrahas unlocked in TypeScript (Phase F1-F5 complete: 2,075/2,075 Grahavakyas)!
const tsNine = tsPlEng.computeNinePlanets('2027-01-02T06:30:00+05:30', TN_CITIES[0]);
assert.equal(tsNine.pendingPlanets.length, 0);
assert.equal(Object.keys(tsNine.positions).length, 9);
// Pending stub class remains strictly gated
assert.throws(
  () => new tsVakya.PendingNinePlanetEngine().computeNinePlanets('2027-01-02T06:30:00+05:30', TN_CITIES[0]),
  tsVakya.PendingVerificationError
);

console.log(
  `PHASE B5 PYTHON <-> TYPESCRIPT PARITY: ${TN_CITIES.length} TN cities x ${DATES.length} weekdays (28 full daily timings + 448 Gowri slots) + ${PLANET_CASES.length} planet snapshots + ${TRANSIT_CASES.length} Rahu transits PASSED (max planet delta = ${maxPlanetDeltaDeg.toExponential(2)} deg, all timing windows exact 0 ms, Rahu transit delta = ${maxTransitDeltaMs} ms)`
);
