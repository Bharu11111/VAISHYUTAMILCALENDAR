/**
 * Component 4: Traditional Lunar Calculation Engine (TypeScript — Phase B3).
 *
 * Bit-for-bit mathematical mirror of `engines/pure-vakya/python/pure_vakya/lunar.py`.
 * Implements verified Vakyakarana Chapter 1 (1282 CE) Moon Dhruva (212d 00' 07") and
 * Q1/Q2/Q3 cyclic lunar arcs (297d 48' 10", 337d 31' 01", 27d 44' 06"), canonical
 * Sanskrit Katapayadi decoder, 248-entry Vararuci table validator, and 3-point
 * Newton-Stirling quadratic interpolation.
 *
 * STRICT VERIFICATION GATE:
 *   Never fabricates 248 Vararuci Chandravakyas. Raises PendingVerificationError
 *   unless `vararuci_chandravakya_248` is independently verified in VakyaDataCore (or a
 *   validated table is explicitly injected for controlled tests).
 */

import {
  CYCLE_248_DAYS,
  VAKYAKARANA_SHODHYADINA,
  decomposeVakyakaranaKhanda,
  type KhandaDecomposition,
} from './ahargana.js';
import type { VakyaDataCore } from './dataCore.js';
import type { LunarEngine } from './engines.js';
import { normalizeDeg, signedAngleDiffDeg } from './solar.js';
import {
  type AharganaSnapshot,
  type ChandravakyaEntry,
  type LunarState,
  type SolarState,
} from './types.js';
import { VERIFIED_CHANDRAVAKYA_248_ENTRIES } from './verifiedChandravakya248.js';

export const CIRCLE_ARCSEC = 1_296_000;
export const MOON_DHRUVA_ARCSEC = 763_207; // 7r 02d 00' 07" = 212d 00' 07"
export const Q1_ARC_12372_ARCSEC = 1_072_090; // 9r 27d 48' 10" = 297d 48' 10"
export const Q2_ARC_3031_ARCSEC = 1_215_061; // 11r 07d 31' 01" = 337d 31' 01"
export const Q3_ARC_248_ARCSEC = 99_846; // 0r 27d 44' 06" = 27d 44' 06"

export const MOON_DHRUVA_DEG = MOON_DHRUVA_ARCSEC / 3600.0;
export const Q1_ARC_12372_DEG = Q1_ARC_12372_ARCSEC / 3600.0;
export const Q2_ARC_3031_DEG = Q2_ARC_3031_ARCSEC / 3600.0;
export const Q3_ARC_248_DEG = Q3_ARC_248_ARCSEC / 3600.0;

// Verified Vakyakarana Ch. 1 Verses I.12-14a (KSRI 1962 p. 254, Example 3) anomaly-drift constants
export const KSRI_ANOMALY_Q3_VINADIS = 32;
export const KSRI_ANOMALY_Q2_VINADIS = -8;
export const KSRI_ANOMALY_MEAN_MOTION_DEG = 13.0 + 11.0 / 60.0;

export const NAKSHATRA_SPAN_DEG = 360.0 / 27.0;
export const PADA_SPAN_DEG = NAKSHATRA_SPAN_DEG / 4.0;

const KATAPAYADI_TOKENS: ReadonlyArray<readonly [string, number]> = [
  ['kh', 2], ['gh', 4], ['ch', 7], ['jh', 9],
  ['ṭh', 2], ['ḍh', 4], ['th', 7], ['dh', 9],
  ['ph', 2], ['bh', 4],
  ['k', 1], ['g', 3], ['ṅ', 5], ['c', 6], ['j', 8], ['ñ', 0],
  ['ṭ', 1], ['ḍ', 3], ['ṇ', 5], ['t', 6], ['d', 8], ['n', 0],
  ['p', 1], ['b', 3], ['m', 5],
  ['y', 1], ['r', 2], ['l', 3], ['v', 4], ['ś', 5], ['ṣ', 6], ['s', 7], ['h', 8], ['ḷ', 9],
];

const VOWEL_TOKENS: ReadonlyArray<string> = [
  'ai', 'au', 'ṝ', 'ḹ', 'ā', 'ī', 'ū', 'ṛ', 'ḷ', 'a', 'i', 'u', 'e', 'o',
];

function isAlphaUnicode(ch: string): boolean {
  return /\p{L}/u.test(ch);
}

export function decodeKatapayadiDigits(phraseIast: string): number[] {
  const text = phraseIast.normalize('NFC').toLowerCase();
  let cleaned = '';
  for (const ch of text) {
    if (isAlphaUnicode(ch) && ch !== 'ḥ' && ch !== 'ṃ' && ch !== 'ṁ') {
      cleaned += ch;
    }
  }

  const digits: number[] = [];
  let i = 0;
  const n = cleaned.length;
  let pendingConsonantVal: number | null = null;

  while (i < n) {
    let matchedCons: readonly [string, number] | null = null;
    for (const pair of KATAPAYADI_TOKENS) {
      if (cleaned.startsWith(pair[0], i)) {
        if (pair[0] === 'ḷ' && pendingConsonantVal !== null) {
          break;
        }
        matchedCons = pair;
        break;
      }
    }
    if (matchedCons !== null) {
      pendingConsonantVal = matchedCons[1];
      i += matchedCons[0].length;
      continue;
    }

    let matchedVowel: string | null = null;
    for (const vtok of VOWEL_TOKENS) {
      if (cleaned.startsWith(vtok, i)) {
        matchedVowel = vtok;
        break;
      }
    }
    if (matchedVowel !== null) {
      digits.push(pendingConsonantVal !== null ? pendingConsonantVal : 0);
      pendingConsonantVal = null;
      i += matchedVowel.length;
      continue;
    }
    i += 1;
  }
  return digits;
}

export function decodeKatapayadiRdm(phraseIast: string): {
  rasi: number;
  degrees: number;
  minutes: number;
  decimalDegrees: number;
} {
  const digits = decodeKatapayadiDigits(phraseIast);
  if (digits.length === 0) {
    throw new Error(`No Katapayadi syllables found in phrase: ${phraseIast}`);
  }
  let value = 0;
  for (let i = digits.length - 1; i >= 0; i--) {
    value = value * 10 + digits[i];
  }
  const minutes = value % 100;
  const degrees = Math.floor(value / 100) % 100;
  const rasi = Math.floor(value / 10000);
  if (minutes < 0 || minutes >= 60 || degrees < 0 || degrees >= 30 || rasi < 0 || rasi >= 12) {
    throw new Error(`Decoded Katapayadi value ${value} (${rasi}r ${degrees}d ${minutes}') out of RDM range for ${phraseIast}`);
  }
  const decimalDegrees = rasi * 30.0 + degrees + minutes / 60.0;
  return { rasi, degrees, minutes, decimalDegrees };
}

export function computeLunarDhruvaBaseArcsec(khanda: KhandaDecomposition): number {
  const total =
    MOON_DHRUVA_ARCSEC +
    khanda.q1_12372 * Q1_ARC_12372_ARCSEC +
    khanda.q2_3031 * Q2_ARC_3031_ARCSEC +
    khanda.q3_248 * Q3_ARC_248_ARCSEC;
  return ((total % CIRCLE_ARCSEC) + CIRCLE_ARCSEC) % CIRCLE_ARCSEC;
}

export function computeLunarDhruvaBaseDeg(khanda: KhandaDecomposition): number {
  return computeLunarDhruvaBaseArcsec(khanda) / 3600.0;
}

export function computeLunarAnomalyDriftArcsec(
  khanda: KhandaDecomposition,
  dailyMotionDeg: number
): number {
  const anomVinadis = KSRI_ANOMALY_Q3_VINADIS * khanda.q3_248 + KSRI_ANOMALY_Q2_VINADIS * khanda.q2_3031;
  return (dailyMotionDeg - KSRI_ANOMALY_MEAN_MOTION_DEG) * anomVinadis;
}

export function validateChandravakyaEntries(
  entries: ReadonlyArray<ChandravakyaEntry>,
  symmetryToleranceArcmin = 3.0
): Map<number, ChandravakyaEntry> {
  if (entries.length !== CYCLE_248_DAYS) {
    throw new Error(`Chandravakya table requires exactly 248 entries, got ${entries.length}`);
  }
  const byIdx = new Map<number, ChandravakyaEntry>();
  for (const e of entries) {
    if (!Number.isInteger(e.index) || e.index < 1 || e.index > CYCLE_248_DAYS) {
      throw new Error(`Invalid Chandravakya index: ${e.index}`);
    }
    if (byIdx.has(e.index)) {
      throw new Error(`Duplicate Chandravakya index: ${e.index}`);
    }
    if (e.rasi < 0 || e.rasi > 11 || e.degrees < 0 || e.degrees > 29 || e.minutes < 0 || e.minutes > 59) {
      throw new Error(`Invalid RDM at index ${e.index}: ${e.rasi}r ${e.degrees}d ${e.minutes}'`);
    }
    const expectedDec = e.rasi * 30.0 + e.degrees + e.minutes / 60.0;
    if (Math.abs(e.decimalDegrees - expectedDec) > 1e-4) {
      throw new Error(`Decimal degree mismatch at index ${e.index}: ${e.decimalDegrees} vs ${expectedDec}`);
    }
    byIdx.set(e.index, e);
  }

  let prevDeg = 0.0;
  for (let idx = 1; idx <= CYCLE_248_DAYS; idx++) {
    const curDeg = byIdx.get(idx)!.decimalDegrees;
    const step = normalizeDeg(curDeg - prevDeg);
    if (step < 11.0 || step > 15.5) {
      throw new Error(`Implausible daily Moon motion at index ${idx}: ${step.toFixed(4)} deg/day`);
    }
    prevDeg = curDeg;
  }

  const v248 = byIdx.get(CYCLE_248_DAYS)!.decimalDegrees;
  const tolDeg = symmetryToleranceArcmin / 60.0;
  for (let n = 1; n < 124; n++) {
    const pairSum = normalizeDeg(byIdx.get(n)!.decimalDegrees + byIdx.get(CYCLE_248_DAYS - n)!.decimalDegrees);
    const errDeg = Math.abs(signedAngleDiffDeg(pairSum, v248));
    if (errDeg > tolDeg) {
      throw new Error(
        `Vararuci symmetry failed for pair (${n}, ${CYCLE_248_DAYS - n}): err=${(errDeg * 60).toFixed(2)}'`
      );
    }
  }
  return byIdx;
}

export class ChandravakyaTable {
  public readonly sourceLabel: string;
  private readonly byIndex: Map<number, ChandravakyaEntry>;

  constructor(
    entries: ReadonlyArray<ChandravakyaEntry>,
    sourceLabel = 'VERIFIED_TABLE',
    symmetryToleranceArcmin = 3.0
  ) {
    this.sourceLabel = sourceLabel;
    this.byIndex = validateChandravakyaEntries(entries, symmetryToleranceArcmin);
  }

  getEntry(index: number): ChandravakyaEntry {
    const found = this.byIndex.get(index);
    if (!found) {
      throw new Error(`Chandravakya index must be in 1..248, got ${index}`);
    }
    return found;
  }

  getLongitudeDeg(index: number): number {
    if (index === 0) return 0.0;
    return this.getEntry(index).decimalDegrees;
  }

  static fromJsonPayload(payload: Record<string, unknown>): ChandravakyaTable {
    const rawEntries = (payload.entries as ReadonlyArray<Record<string, unknown>>) ?? [];
    const parsed: ChandravakyaEntry[] = rawEntries.map((e) => {
      const val = (e.value && typeof e.value === 'object' ? (e.value as Record<string, unknown>) : e);
      const rasi = Number(val.rasi);
      const degrees = Number(val.degrees);
      const minutes = Number(val.minutes);
      return {
        index: Number(e.index),
        rasi,
        degrees,
        minutes,
        decimalDegrees: e.decimalDegrees !== undefined ? Number(e.decimalDegrees) : rasi * 30.0 + degrees + minutes / 60.0,
        katapayadiPhraseIast: String(e.katapayadiPhraseIast ?? ''),
      };
    });
    return new ChandravakyaTable(parsed, String(payload.tableId ?? 'vararuci_chandravakya_248'));
  }
}

let cachedDefaultVerifiedChandravakya248: ChandravakyaTable | null = null;

/**
 * Returns the cached, validated KSRI 1962 Appendix II (pp. 125-134) 248 Vararuci
 * Chandravakya table with zero runtime filesystem I/O (safe for Node, browser, Android).
 */
export function getVerifiedChandravakya248Table(): ChandravakyaTable {
  if (!cachedDefaultVerifiedChandravakya248) {
    cachedDefaultVerifiedChandravakya248 = new ChandravakyaTable(
      VERIFIED_CHANDRAVAKYA_248_ENTRIES,
      'vararuci_chandravakya_248',
      0.001
    );
  }
  return cachedDefaultVerifiedChandravakya248;
}

export class VakyakaranaLunarEngine implements LunarEngine {
  private readonly dataCore?: VakyaDataCore;
  private readonly injectedTable?: ChandravakyaTable;
  private cachedVerifiedTable?: ChandravakyaTable;

  constructor(options?: { dataCore?: VakyaDataCore; chandravakyaTable?: ChandravakyaTable }) {
    this.dataCore = options?.dataCore;
    this.injectedTable = options?.chandravakyaTable;
  }

  private requireTable(): ChandravakyaTable {
    if (this.injectedTable) return this.injectedTable;
    if (!this.cachedVerifiedTable) {
      if (this.dataCore) {
        const payload = this.dataCore.requireVerifiedTable('vararuci_chandravakya_248');
        this.cachedVerifiedTable = ChandravakyaTable.fromJsonPayload(payload);
      } else {
        this.cachedVerifiedTable = getVerifiedChandravakya248Table();
      }
    }
    return this.cachedVerifiedTable;
  }

  computeDhruvaBaseDeg(kaliAharganaInt: number): { khanda: KhandaDecomposition; dhruvaBaseDeg: number } {
    const khanda = decomposeVakyakaranaKhanda(kaliAharganaInt);
    return { khanda, dhruvaBaseDeg: computeLunarDhruvaBaseDeg(khanda) };
  }

  computeDailySunriseMoonDeg(kaliAharganaInt: number): {
    moonLonDeg: number;
    khanda: KhandaDecomposition;
    dhruvaBaseDeg: number;
    vakyaDeg: number;
  } {
    const table = this.requireTable();
    const khanda = decomposeVakyakaranaKhanda(kaliAharganaInt);
    const dhruvaBaseDeg = computeLunarDhruvaBaseDeg(khanda);
    const vakyaDeg = table.getLongitudeDeg(khanda.chandravakyaIndex);
    const gDay =
      khanda.chandravakyaIndex === 0
        ? normalizeDeg(table.getLongitudeDeg(CYCLE_248_DAYS) - table.getLongitudeDeg(CYCLE_248_DAYS - 1))
        : normalizeDeg(vakyaDeg - table.getLongitudeDeg(khanda.chandravakyaIndex - 1));
    const anomCorrArcsec = computeLunarAnomalyDriftArcsec(khanda, gDay);
    const moonLonDeg = normalizeDeg(dhruvaBaseDeg + vakyaDeg + anomCorrArcsec / 3600.0);
    return { moonLonDeg, khanda, dhruvaBaseDeg, vakyaDeg };
  }

  computeLunarStateFromAharganaDays(kaliAharganaDays: number, solar: SolarState): LunarState {
    this.requireTable();

    const kFloat = kaliAharganaDays - VAKYAKARANA_SHODHYADINA;
    const k0 = Math.floor(kFloat);
    const f = kFloat - k0;
    const ah0 = k0 + VAKYAKARANA_SHODHYADINA;

    const prev = this.computeDailySunriseMoonDeg(ah0 - 1);
    const curr = this.computeDailySunriseMoonDeg(ah0);
    const next = this.computeDailySunriseMoonDeg(ah0 + 1);

    const gFwd = normalizeDeg(next.moonLonDeg - curr.moonLonDeg);
    const gBwd = normalizeDeg(curr.moonLonDeg - prev.moonLonDeg);
    const d2 = gFwd - gBwd;

    const siderealLongitudeDeg = normalizeDeg(curr.moonLonDeg + f * gFwd + 0.5 * f * (f - 1.0) * d2);
    const dailyMotionDeg = 0.5 * (gFwd + gBwd) + f * d2;

    let rasiCode = Math.floor(siderealLongitudeDeg / 30.0) + 1;
    if (rasiCode > 12) rasiCode = 12;
    const rasiProgressDeg = siderealLongitudeDeg - (rasiCode - 1) * 30.0;

    let nakIdx0 = Math.floor(siderealLongitudeDeg / NAKSHATRA_SPAN_DEG);
    if (nakIdx0 >= 27) nakIdx0 = 26;
    const nakshatraCode = nakIdx0 + 1;
    const nakshatraProgressDeg = siderealLongitudeDeg - nakIdx0 * NAKSHATRA_SPAN_DEG;
    let nakshatraPada = Math.floor(nakshatraProgressDeg / PADA_SPAN_DEG) + 1;
    if (nakshatraPada > 4) nakshatraPada = 4;

    const bhujantaraSunriseShiftDeg = solar.bhujantaraDays * dailyMotionDeg;

    return {
      siderealLongitudeDeg,
      dailyMotionDeg,
      rasiCode,
      nakshatraCode,
      chandravakyaIndex: curr.khanda.chandravakyaIndex,
      nakshatraPada,
      dhruvaBaseDeg: curr.dhruvaBaseDeg,
      vakyaValueDeg: curr.vakyaDeg,
      bhujantaraSunriseShiftDeg,
      interpolationFractionDays: f,
      rasiProgressDeg,
      nakshatraProgressDeg,
    };
  }

  computeLunarState(ahargana: AharganaSnapshot, solar: SolarState): LunarState {
    return this.computeLunarStateFromAharganaDays(ahargana.kaliAharganaDays, solar);
  }
}
