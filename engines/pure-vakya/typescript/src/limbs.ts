/**
 * Components 5-8: Pure Vakya Tithi, Nakshatra (with Chandrashtamam), Namayogam, and
 * Karana Calculation Engines (TypeScript — Phase B3).
 *
 * Bit-for-bit mathematical mirror of Python `tithi.py`, `nakshatra.py`, `yoga.py`, and `karana.py`.
 * Scans the full IST civil day (00:00:00 IST - 24:00:00 IST) with 40-step pure bisection
 * so pre-sunrise transitions are never dropped.
 */

import type { AharganaEngine, KaranaEngine, LunarEngine, NakshatraEngine, SolarEngine, TithiEngine, YogaEngine } from './engines.js';
import { NAKSHATRA_SPAN_DEG, PADA_SPAN_DEG } from './lunar.js';
import { normalizeDeg } from './solar.js';
import type {
  BilingualText,
  InstantLimbSnapshot,
  KaranaDayResult,
  LimbSegment,
  LunarState,
  NakshatraDayResult,
  ObserverLocation,
  SolarState,
  SunriseSunsetResult,
  TithiDayResult,
  YogaDayResult,
} from './types.js';

export const TITHI_SPAN_DEG = 12.0;
export const YOGA_SPAN_DEG = NAKSHATRA_SPAN_DEG;
export const KARANA_SPAN_DEG = 6.0;
const IST_OFFSET_MS = 5.5 * 3600_000;

export const TITHI_NAMES: ReadonlyArray<readonly [string, string]> = [
  ['Prathama', 'பிரதமை'], ['Dwitiya', 'துவிதியை'], ['Tritiya', 'திருதியை'],
  ['Chaturthi', 'சதுர்த்தி'], ['Panchami', 'பஞ்சமி'], ['Shashthi', 'சஷ்டி'],
  ['Saptami', 'சப்தமி'], ['Ashtami', 'அஷ்டமி'], ['Navami', 'நவமி'],
  ['Dashami', 'தசமி'], ['Ekadashi', 'ஏகாதசி'], ['Dwadashi', 'துவாதசி'],
  ['Trayodashi', 'திரயோதசி'], ['Chaturdashi', 'சதுர்தசி'], ['Pournami', 'பௌர்ணமி'],
  ['Prathama', 'பிரதமை'], ['Dwitiya', 'துவிதியை'], ['Tritiya', 'திருதியை'],
  ['Chaturthi', 'சதுர்த்தி'], ['Panchami', 'பஞ்சமி'], ['Shashthi', 'சஷ்டி'],
  ['Saptami', 'சப்தமி'], ['Ashtami', 'அஷ்டமி'], ['Navami', 'நவமி'],
  ['Dashami', 'தசமி'], ['Ekadashi', 'ஏகாதசி'], ['Dwadashi', 'துவாதசி'],
  ['Trayodashi', 'திரயோதசி'], ['Chaturdashi', 'சதுர்தசி'], ['Amavasai', 'அமாவாசை'],
];

export const NAKSHATRA_NAMES: ReadonlyArray<readonly [string, string]> = [
  ['Ashwini', 'அஸ்வினி'], ['Bharani', 'பரணி'], ['Krittika', 'கார்த்திகை'],
  ['Rohini', 'ரோகிணி'], ['Mrigashirsha', 'மிருகசீரிஷம்'], ['Thiruvathirai', 'திருவாதிரை'],
  ['Punarpoosam', 'புனர்பூசம்'], ['Poosam', 'பூசம்'], ['Ayilyam', 'ஆயில்யம்'],
  ['Magam', 'மகம்'], ['Pooram', 'பூரம்'], ['Uthiram', 'உத்திரம்'],
  ['Hastham', 'அஸ்தம்'], ['Chithirai', 'சித்திரை'], ['Swathi', 'சுவாதி'],
  ['Visakam', 'விசாகம்'], ['Anusham', 'அனுஷம்'], ['Kettai', 'கேட்டை'],
  ['Moolam', 'மூலம்'], ['Pooradam', 'பூராடம்'], ['Uthiradam', 'உத்திராடம்'],
  ['Thiruvonam', 'திருவோணம்'], ['Avittam', 'அவிட்டம்'], ['Sathayam', 'சதயம்'],
  ['Poorattathi', 'பூரட்டாதி'], ['Uthirattathi', 'உத்திரட்டாதி'], ['Revathi', 'ரேவதி'],
];

export const YOGA_NAMES: ReadonlyArray<readonly [string, string]> = [
  ['Vishkambham', 'விஷ்கம்பம்'], ['Preethi', 'பிரீதி'], ['Ayushman', 'ஆயுஷ்மான்'],
  ['Sowbhagyam', 'சௌபாக்கியம்'], ['Sobhanam', 'சோபனம்'], ['Athigandam', 'அதிகண்டம்'],
  ['Sukarmam', 'சுகர்மம்'], ['Dhrithi', 'திருதி'], ['Soolam', 'சூலம்'],
  ['Gandam', 'கண்டம்'], ['Viruthi', 'விருத்தி'], ['Dhruvam', 'துருவம்'],
  ['Vyagatham', 'வியாகாதம்'], ['Harshanam', 'ஹர்ஷணம்'], ['Vajram', 'வஜ்ரம்'],
  ['Siddhi', 'சித்தி'], ['Vyathipatham', 'வியதீபாதம்'], ['Variyan', 'வரியான்'],
  ['Parigam', 'பரிகம்'], ['Sivam', 'சிவம்'], ['Siddham', 'சித்தம்'],
  ['Sadhyam', 'சாத்தியம்'], ['Subham', 'சுபம்'], ['Subram', 'சுப்ரம்'],
  ['Brahmam', 'பிரம்மம்'], ['Indram', 'இந்திரம்'], ['Vaidhrithi', 'வைதிருதி'],
];

export const KARANA_NAMES: ReadonlyArray<readonly [string, string]> = [
  ['Bava', 'பவம்'], ['Balava', 'பாலவம்'], ['Kaulava', 'கௌலவம்'],
  ['Taitula', 'தைதுலம்'], ['Garija', 'கரசை'], ['Vanija', 'வணிசை'],
  ['Vishti', 'பத்திரை'], ['Shakuni', 'சகுனி'], ['Chatushpada', 'சதுஷ்பாதம்'],
  ['Naga', 'நாகவம்'], ['Kimstughna', 'கிம்ஸ்துக்னம்'],
];

export function tithiBilingualName(code: number): BilingualText {
  if (!Number.isInteger(code) || code < 1 || code > 30) throw new Error(`Invalid tithiCode: ${code}`);
  const [en, ta] = TITHI_NAMES[code - 1];
  return { ta, en };
}

export function nakshatraBilingualName(code: number): BilingualText {
  if (!Number.isInteger(code) || code < 1 || code > 27) throw new Error(`Invalid nakshatraCode: ${code}`);
  const [en, ta] = NAKSHATRA_NAMES[code - 1];
  return { ta, en };
}

export function yogaBilingualName(code: number): BilingualText {
  if (!Number.isInteger(code) || code < 1 || code > 27) throw new Error(`Invalid yogaCode: ${code}`);
  const [en, ta] = YOGA_NAMES[code - 1];
  return { ta, en };
}

export function karanaBilingualName(code: number): BilingualText {
  if (!Number.isInteger(code) || code < 1 || code > 11) throw new Error(`Invalid karanaCode: ${code}`);
  const [en, ta] = KARANA_NAMES[code - 1];
  return { ta, en };
}

export function chandrashtamamNakshatraCode(transitNakshatraCode: number): number {
  if (!Number.isInteger(transitNakshatraCode) || transitNakshatraCode < 1 || transitNakshatraCode > 27) {
    throw new Error(`Invalid transitNakshatraCode: ${transitNakshatraCode}`);
  }
  return ((transitNakshatraCode - 1 + 11) % 27) + 1;
}

export function karanaCodeFromSlot(slotIndex: number): number {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex > 59) {
    throw new Error(`Invalid Karana slotIndex: ${slotIndex}`);
  }
  if (slotIndex === 0) return 11;
  if (slotIndex === 57) return 8;
  if (slotIndex === 58) return 9;
  if (slotIndex === 59) return 10;
  return ((slotIndex - 1) % 7) + 1;
}

export function evaluateTithiFromLongitudes(sunLonDeg: number, moonLonDeg: number): {
  tithiCode: number;
  paksha: 'SHUKLA' | 'KRISHNA';
  progressDeg: number;
} {
  const elong = normalizeDeg(moonLonDeg - sunLonDeg);
  let idx0 = Math.floor(elong / TITHI_SPAN_DEG);
  if (idx0 >= 30) idx0 = 29;
  const tithiCode = idx0 + 1;
  const paksha = tithiCode <= 15 ? 'SHUKLA' : 'KRISHNA';
  return { tithiCode, paksha, progressDeg: elong - idx0 * TITHI_SPAN_DEG };
}

export function evaluateNakshatraFromLongitude(moonLonDeg: number): {
  nakshatraCode: number;
  pada: number;
  progressDeg: number;
  chandrashtamamNakshatraCode: number;
} {
  const lon = normalizeDeg(moonLonDeg);
  let idx0 = Math.floor(lon / NAKSHATRA_SPAN_DEG);
  if (idx0 >= 27) idx0 = 26;
  const nakshatraCode = idx0 + 1;
  const progressDeg = lon - idx0 * NAKSHATRA_SPAN_DEG;
  let pada = Math.floor(progressDeg / PADA_SPAN_DEG) + 1;
  if (pada > 4) pada = 4;
  return {
    nakshatraCode,
    pada,
    progressDeg,
    chandrashtamamNakshatraCode: chandrashtamamNakshatraCode(nakshatraCode),
  };
}

export function evaluateYogaFromLongitudes(sunLonDeg: number, moonLonDeg: number): {
  yogaCode: number;
  progressDeg: number;
} {
  const combined = normalizeDeg(sunLonDeg + moonLonDeg);
  let idx0 = Math.floor(combined / YOGA_SPAN_DEG);
  if (idx0 >= 27) idx0 = 26;
  return { yogaCode: idx0 + 1, progressDeg: combined - idx0 * YOGA_SPAN_DEG };
}

export function evaluateKaranaFromLongitudes(sunLonDeg: number, moonLonDeg: number): {
  slotIndex: number;
  karanaCode: number;
  progressDeg: number;
} {
  const elong = normalizeDeg(moonLonDeg - sunLonDeg);
  let slotIndex = Math.floor(elong / KARANA_SPAN_DEG);
  if (slotIndex >= 60) slotIndex = 59;
  return {
    slotIndex,
    karanaCode: karanaCodeFromSlot(slotIndex),
    progressDeg: elong - slotIndex * KARANA_SPAN_DEG,
  };
}

export function evaluateInstantLimbs(solar: SolarState, lunar: LunarState): InstantLimbSnapshot {
  const t = evaluateTithiFromLongitudes(solar.siderealLongitudeDeg, lunar.siderealLongitudeDeg);
  const n = evaluateNakshatraFromLongitude(lunar.siderealLongitudeDeg);
  const y = evaluateYogaFromLongitudes(solar.siderealLongitudeDeg, lunar.siderealLongitudeDeg);
  const k = evaluateKaranaFromLongitudes(solar.siderealLongitudeDeg, lunar.siderealLongitudeDeg);
  return {
    tithiCode: t.tithiCode,
    tithiPaksha: t.paksha,
    tithiProgressDeg: t.progressDeg,
    nakshatraCode: n.nakshatraCode,
    nakshatraPada: n.pada,
    nakshatraProgressDeg: n.progressDeg,
    chandrashtamamNakshatraCode: n.chandrashtamamNakshatraCode,
    yogaCode: y.yogaCode,
    yogaProgressDeg: y.progressDeg,
    karanaSlotIndex: k.slotIndex,
    karanaCode: k.karanaCode,
    karanaProgressDeg: k.progressDeg,
  };
}

function unixMsToIstIso(unixMs: number): string {
  const ist = new Date(unixMs + IST_OFFSET_MS);
  const yyyy = ist.getUTCFullYear();
  const mm = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(ist.getUTCDate()).padStart(2, '0');
  const hh = String(ist.getUTCHours()).padStart(2, '0');
  const mi = String(ist.getUTCMinutes()).padStart(2, '0');
  const ss = String(ist.getUTCSeconds()).padStart(2, '0');
  const ms = String(ist.getUTCMilliseconds()).padStart(3, '0');
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}.${ms}+05:30`;
}

export function scanCivilDayLimbSegments(
  dateIso: string,
  codeAtIso: (isoIst: string) => number,
  nameForCode: (code: number) => BilingualText,
  sampleMinutes = 30
): LimbSegment[] {
  const startMs = Date.parse(`${dateIso}T00:00:00.000+05:30`);
  if (Number.isNaN(startMs)) throw new Error(`Invalid civil dateIso: ${dateIso}`);
  const endMs = startMs + 86_400_000;
  const stepMs = sampleMinutes * 60_000;

  let tPrev = startMs;
  let cPrev = codeAtIso(unixMsToIstIso(tPrev));
  const transitions: Array<{ endIso: string; nextCode: number }> = [];

  let tCur = tPrev + stepMs;
  while (tCur <= endMs) {
    const cCur = codeAtIso(unixMsToIstIso(tCur));
    if (cCur !== cPrev) {
      let lo = tPrev;
      let hi = tCur;
      const cLo = cPrev;
      for (let i = 0; i < 40; i++) {
        const mid = 0.5 * (lo + hi);
        if (codeAtIso(unixMsToIstIso(mid)) === cLo) lo = mid;
        else hi = mid;
      }
      transitions.push({ endIso: unixMsToIstIso(hi), nextCode: cCur });
      cPrev = cCur;
    }
    tPrev = tCur;
    tCur += stepMs;
  }

  const segments: LimbSegment[] = [];
  let curCode = codeAtIso(unixMsToIstIso(startMs));
  let segStart: string | null = null;
  for (const tr of transitions) {
    segments.push({
      code: curCode,
      name: nameForCode(curCode),
      startsAtIst: segStart,
      endsAtIst: tr.endIso,
    });
    segStart = tr.endIso;
    curCode = tr.nextCode;
  }
  segments.push({
    code: curCode,
    name: nameForCode(curCode),
    startsAtIst: segStart,
    endsAtIst: null,
  });
  return segments;
}

export class VakyakaranaTithiEngine implements TithiEngine {
  constructor(
    private readonly ahargana: AharganaEngine,
    private readonly solar: SolarEngine,
    private readonly lunar: LunarEngine
  ) {}

  private evalAt(iso: string, location: ObserverLocation) {
    const snap = this.ahargana.computeAhargana(iso, location);
    const sol = this.solar.computeSolarState(snap);
    const lun = this.lunar.computeLunarState(snap, sol);
    return evaluateTithiFromLongitudes(sol.siderealLongitudeDeg, lun.siderealLongitudeDeg);
  }

  computeDayTithi(dateIso: string, location: ObserverLocation, sunriseSunset: SunriseSunsetResult): TithiDayResult {
    const sr = this.evalAt(sunriseSunset.sunriseIst, location);
    const segments = scanCivilDayLimbSegments(
      dateIso,
      (iso) => this.evalAt(iso, location).tithiCode,
      tithiBilingualName
    );
    return { sunriseTithiCode: sr.tithiCode, paksha: sr.paksha, segments };
  }
}

export class VakyakaranaNakshatraEngine implements NakshatraEngine {
  constructor(
    private readonly ahargana: AharganaEngine,
    private readonly solar: SolarEngine,
    private readonly lunar: LunarEngine
  ) {}

  private moonLonAt(iso: string, location: ObserverLocation): number {
    const snap = this.ahargana.computeAhargana(iso, location);
    const sol = this.solar.computeSolarState(snap);
    const lun = this.lunar.computeLunarState(snap, sol);
    return lun.siderealLongitudeDeg;
  }

  computeDayNakshatra(
    dateIso: string,
    location: ObserverLocation,
    sunriseSunset: SunriseSunsetResult
  ): NakshatraDayResult {
    const srMoon = this.moonLonAt(sunriseSunset.sunriseIst, location);
    const srNak = evaluateNakshatraFromLongitude(srMoon);
    const srMoonRasi = Math.min(12, Math.floor(srMoon / 30.0) + 1);
    const chandrashtamamRasiCode = ((srMoonRasi - 1 + 5) % 12) + 1;

    const segments = scanCivilDayLimbSegments(
      dateIso,
      (iso) => evaluateNakshatraFromLongitude(this.moonLonAt(iso, location)).nakshatraCode,
      nakshatraBilingualName
    );
    const chandrashtamamNakshatraSegments: LimbSegment[] = segments.map((seg) => {
      const chCode = chandrashtamamNakshatraCode(seg.code);
      return {
        code: chCode,
        name: nakshatraBilingualName(chCode),
        startsAtIst: seg.startsAtIst,
        endsAtIst: seg.endsAtIst,
      };
    });
    return {
      sunriseNakshatraCode: srNak.nakshatraCode,
      segments,
      chandrashtamamNakshatraSegments,
      chandrashtamamRasiCode,
    };
  }
}

export class VakyakaranaYogaEngine implements YogaEngine {
  constructor(
    private readonly ahargana: AharganaEngine,
    private readonly solar: SolarEngine,
    private readonly lunar: LunarEngine
  ) {}

  private yogaAt(iso: string, location: ObserverLocation): number {
    const snap = this.ahargana.computeAhargana(iso, location);
    const sol = this.solar.computeSolarState(snap);
    const lun = this.lunar.computeLunarState(snap, sol);
    return evaluateYogaFromLongitudes(sol.siderealLongitudeDeg, lun.siderealLongitudeDeg).yogaCode;
  }

  computeDayYoga(dateIso: string, location: ObserverLocation, sunriseSunset: SunriseSunsetResult): YogaDayResult {
    const srCode = this.yogaAt(sunriseSunset.sunriseIst, location);
    const segments = scanCivilDayLimbSegments(dateIso, (iso) => this.yogaAt(iso, location), yogaBilingualName);
    return { sunriseYogaCode: srCode, segments };
  }
}

export class VakyakaranaKaranaEngine implements KaranaEngine {
  constructor(
    private readonly ahargana: AharganaEngine,
    private readonly solar: SolarEngine,
    private readonly lunar: LunarEngine
  ) {}

  private karanaAt(iso: string, location: ObserverLocation): number {
    const snap = this.ahargana.computeAhargana(iso, location);
    const sol = this.solar.computeSolarState(snap);
    const lun = this.lunar.computeLunarState(snap, sol);
    return evaluateKaranaFromLongitudes(sol.siderealLongitudeDeg, lun.siderealLongitudeDeg).karanaCode;
  }

  computeDayKarana(dateIso: string, location: ObserverLocation, sunriseSunset: SunriseSunsetResult): KaranaDayResult {
    const srCode = this.karanaAt(sunriseSunset.sunriseIst, location);
    const segments = scanCivilDayLimbSegments(dateIso, (iso) => this.karanaAt(iso, location), karanaBilingualName);
    return { sunriseKaranaCode: srCode, segments };
  }
}
