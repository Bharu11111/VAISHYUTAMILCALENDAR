/**
 * Component 3: Traditional Solar Calculation Engine (TypeScript — Phase B2 VERIFIED).
 *
 * Bit-for-bit mathematical mirror of `engines/pure-vakya/python/pure_vakya/solar.py`.
 * Implements verified First Arya-Siddhanta (Aryabhatiya, 499 CE) & Vakyakarana Chapter 1 (1282 CE)
 * solar calculations with zero external ephemeris libraries.
 *
 * Source provenance: `engines/pure-vakya/data/verified/solar-arya-vakyakarana.v1.json`.
 */

import { kaliEpochJdUtc, UJJAIN_PRIME_MERIDIAN_DEG } from './ahargana.js';
import type { SolarEngine } from './engines.js';
import type {
  AharganaSnapshot,
  EpochConvention,
  RasiSolarDuration,
  SolarSankrantiResult,
  SolarState,
} from './types.js';

export const MAHAYUGA_CIVIL_DAYS = 1577917500;
export const MAHAYUGA_SOLAR_REVOLUTIONS = 4320000;
export const SIDEREAL_SOLAR_YEAR_DAYS = MAHAYUGA_CIVIL_DAYS / MAHAYUGA_SOLAR_REVOLUTIONS; // 365.25868055555555
export const MEAN_SOLAR_DAILY_MOTION_DEG = 360.0 / SIDEREAL_SOLAR_YEAR_DAYS;
export const SOLAR_APOGEE_DEG = 78.0;
export const SOLAR_MANDA_EPICYCLE_DEG = 13.5;
export const SOLAR_EPICYCLE_RATIO = SOLAR_MANDA_EPICYCLE_DEG / 360.0; // 0.0375
export const BHUJANTARA_MIN_PER_DEG = -4.0;
const UNIX_EPOCH_JD_UTC = 2440587.5;
const DEG_TO_RAD = Math.PI / 180.0;
const RAD_TO_DEG = 180.0 / Math.PI;

const TAMIL_SOLAR_MONTH_NAMES: ReadonlyArray<readonly [string, string]> = [
  ['Chithirai', 'சித்திரை'],
  ['Vaikasi', 'வைகாசி'],
  ['Aani', 'ஆனி'],
  ['Aadi', 'ஆடி'],
  ['Avani', 'ஆவணி'],
  ['Purattasi', 'புரட்டாசி'],
  ['Aippasi', 'ஐப்பசி'],
  ['Karthigai', 'கார்த்திகை'],
  ['Margazhi', 'மார்கழி'],
  ['Thai', 'தை'],
  ['Maasi', 'மாசி'],
  ['Panguni', 'பங்குனி'],
];

export function normalizeDeg(angleDeg: number): number {
  return ((angleDeg % 360.0) + 360.0) % 360.0;
}

export function signedAngleDiffDeg(aDeg: number, bDeg: number): number {
  return (((aDeg - bDeg + 180.0) % 360.0) + 360.0) % 360.0 - 180.0;
}

export function computeMeanSolarLongitudeDeg(kaliAharganaDays: number): number {
  return normalizeDeg(kaliAharganaDays * MEAN_SOLAR_DAILY_MOTION_DEG);
}

export function computeSolarMandaphalaDeg(meanLonDeg: number): {
  mandaAnomalyDeg: number;
  mandaphalaDeg: number;
} {
  const mandaAnomalyDeg = normalizeDeg(meanLonDeg - SOLAR_APOGEE_DEG);
  const mandaphalaDeg = Math.asin(SOLAR_EPICYCLE_RATIO * Math.sin(mandaAnomalyDeg * DEG_TO_RAD)) * RAD_TO_DEG;
  return { mandaAnomalyDeg, mandaphalaDeg };
}

export function computeSolarBhujantara(mandaphalaDeg: number): {
  bhujantaraMinutes: number;
  bhujantaraVinazhigai: number;
  bhujantaraDays: number;
} {
  const bhujantaraMinutes = BHUJANTARA_MIN_PER_DEG * mandaphalaDeg;
  const bhujantaraVinazhigai = bhujantaraMinutes * 2.5;
  const bhujantaraDays = bhujantaraMinutes / 1440.0;
  return { bhujantaraMinutes, bhujantaraVinazhigai, bhujantaraDays };
}

export function computeTrueSolarStateFromAharganaDays(kaliAharganaDays: number): SolarState {
  const meanLongitudeDeg = computeMeanSolarLongitudeDeg(kaliAharganaDays);
  const { mandaAnomalyDeg, mandaphalaDeg } = computeSolarMandaphalaDeg(meanLongitudeDeg);
  const siderealLongitudeDeg = normalizeDeg(meanLongitudeDeg - mandaphalaDeg);

  const anomRad = mandaAnomalyDeg * DEG_TO_RAD;
  const sinA = Math.sin(anomRad);
  const cosA = Math.cos(anomRad);
  const denom = Math.sqrt(Math.max(1e-15, 1.0 - (SOLAR_EPICYCLE_RATIO * sinA) ** 2));
  const dailyMotionDeg = MEAN_SOLAR_DAILY_MOTION_DEG * (1.0 - (SOLAR_EPICYCLE_RATIO * cosA) / denom);

  let rasiCode = Math.floor(siderealLongitudeDeg / 30.0) + 1;
  if (rasiCode > 12) rasiCode = 12;
  const rasiProgressDeg = siderealLongitudeDeg - (rasiCode - 1) * 30.0;
  const { bhujantaraMinutes, bhujantaraVinazhigai, bhujantaraDays } = computeSolarBhujantara(mandaphalaDeg);

  return {
    siderealLongitudeDeg,
    dailyMotionDeg,
    rasiCode,
    bhujantaraMinutes,
    meanLongitudeDeg,
    mandaAnomalyDeg,
    mandaphalaDeg,
    bhujantaraVinazhigai,
    bhujantaraDays,
    rasiProgressDeg,
  };
}

function solveTrueSunCrossingAhargana(approxAharganaDays: number, targetLonDeg: number): number {
  let lo = approxAharganaDays - 5.0;
  let hi = approxAharganaDays + 5.0;
  const target = normalizeDeg(targetLonDeg);

  const eLo = signedAngleDiffDeg(computeTrueSolarStateFromAharganaDays(lo).siderealLongitudeDeg, target);
  const eHi = signedAngleDiffDeg(computeTrueSolarStateFromAharganaDays(hi).siderealLongitudeDeg, target);
  if (!(eLo <= 0.0 && eHi >= 0.0)) {
    const cur = computeTrueSolarStateFromAharganaDays(approxAharganaDays).siderealLongitudeDeg;
    const shiftDays = -signedAngleDiffDeg(cur, target) / MEAN_SOLAR_DAILY_MOTION_DEG;
    const center = approxAharganaDays + shiftDays;
    lo = center - 5.0;
    hi = center + 5.0;
  }

  for (let i = 0; i < 60; i++) {
    const mid = 0.5 * (lo + hi);
    const err = signedAngleDiffDeg(computeTrueSolarStateFromAharganaDays(mid).siderealLongitudeDeg, target);
    if (err < 0.0) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

export function computeTwelveRasiSolarDurations(): RasiSolarDuration[] {
  const sankrantis: number[] = [];
  for (let k = 0; k < 12; k++) {
    sankrantis.push(solveTrueSunCrossingAhargana((k * 30.0) / MEAN_SOLAR_DAILY_MOTION_DEG, k * 30.0));
  }
  sankrantis.push(sankrantis[0] + SIDEREAL_SOLAR_YEAR_DAYS);

  const out: RasiSolarDuration[] = [];
  for (let idx = 0; idx < 12; idx++) {
    const durationDays = sankrantis[idx + 1] - sankrantis[idx];
    let days = Math.floor(durationDays);
    const remN = (durationDays - days) * 60.0;
    let nazhigai = Math.floor(remN);
    let vinazhigai = Math.round((remN - nazhigai) * 60.0);
    if (vinazhigai === 60) {
      vinazhigai = 0;
      nazhigai += 1;
    }
    if (nazhigai === 60) {
      nazhigai = 0;
      days += 1;
    }
    const entryState = computeTrueSolarStateFromAharganaDays(sankrantis[idx]);
    const [tamilMonthEn, tamilMonthTa] = TAMIL_SOLAR_MONTH_NAMES[idx];
    out.push({
      rasiCode: idx + 1,
      tamilMonthEn,
      tamilMonthTa,
      durationDays,
      days,
      nazhigai,
      vinazhigai,
      entryBhujantaraVinazhigai: entryState.bhujantaraVinazhigai,
    });
  }
  return out;
}

export class VakyakaranaSolarEngine implements SolarEngine {
  public readonly referenceMeridianDeg: number;
  public readonly epochConvention: EpochConvention;

  constructor(options?: { referenceMeridianDeg?: number; epochConvention?: EpochConvention }) {
    this.referenceMeridianDeg = options?.referenceMeridianDeg ?? UJJAIN_PRIME_MERIDIAN_DEG;
    this.epochConvention = options?.epochConvention ?? 'AUDAYIKA';
  }

  computeSolarState(ahargana: AharganaSnapshot): SolarState {
    return computeTrueSolarStateFromAharganaDays(ahargana.kaliAharganaDays);
  }

  getTwelveRasiDurations(): RasiSolarDuration[] {
    return computeTwelveRasiSolarDurations();
  }

  findSankranti(approxAhargana: AharganaSnapshot, targetRasiCode: number): SolarSankrantiResult {
    if (!Number.isInteger(targetRasiCode) || targetRasiCode < 1 || targetRasiCode > 12) {
      throw new Error(`Invalid targetRasiCode: ${targetRasiCode}`);
    }
    const targetLongitudeDeg = (targetRasiCode - 1) * 30.0;
    const sankAh = solveTrueSunCrossingAhargana(approxAhargana.kaliAharganaDays, targetLongitudeDeg);
    const epochJdUtc = kaliEpochJdUtc(approxAhargana.referenceMeridianDeg, approxAhargana.epochConvention);
    const sankJdUtc = epochJdUtc + sankAh;
    const unixMs = Math.round((sankJdUtc - UNIX_EPOCH_JD_UTC) * 86400_000);
    return {
      rasiCode: targetRasiCode,
      targetLongitudeDeg,
      sankrantiKaliAharganaDays: sankAh,
      sankrantiJdUtc: sankJdUtc,
      sankrantiUtcIso: new Date(unixMs).toISOString(),
    };
  }
}
