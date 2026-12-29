/**
 * Component 2: Ahargana and Epoch Conversion Engine (TypeScript — Phase B1 VERIFIED).
 *
 * Bit-for-bit mathematical mirror of `engines/pure-vakya/python/pure_vakya/ahargana.py`.
 * Zero external astronomy libraries. Pure deterministic integer & IEEE-754 arithmetic.
 *
 * Source provenance: `engines/pure-vakya/data/verified/ahargana-constants.v1.json`.
 */

import type { AharganaEngine } from './engines.js';
import type {
  AharganaSnapshot,
  CalendarSystem,
  EpochConvention,
  ObserverLocation,
} from './types.js';

export const KALI_EPOCH_JDN = 588466;
export const KALI_EPOCH_JD_LMT_MIDNIGHT = 588465.5;
export const KALI_EPOCH_JD_LMT_SUNRISE = 588465.75;
export const VAKYAKARANA_SHODHYADINA = 1600984;
export const CYCLE_12372_DAYS = 12372;
export const CYCLE_3031_DAYS = 3031;
export const CYCLE_248_DAYS = 248;
export const DESANTARA_MIN_PER_DEG = 4.0;
export const UJJAIN_PRIME_MERIDIAN_DEG = 75.76666666666667;

export interface KhandaDecomposition {
  khandaInt: number;
  q1_12372: number;
  q2_3031: number;
  q3_248: number;
  chandravakyaIndex: number; // 0 on exact 248-day boundary; 1..247 for Vararuci entries #1..#247
}

export interface CivilDayAharganaResult {
  jdn: number;
  kaliAharganaInt: number;
  khanda: KhandaDecomposition;
  desantaraMinutes: number;
  desantaraNazhigai: number;
  weekdayIndex: number;
}

function floorDivMod(dividend: number, divisor: number): [number, number] {
  const q = Math.floor(dividend / divisor);
  const r = dividend - q * divisor;
  return [q, r];
}

export function isGregorianLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function isJulianLeapYear(year: number): boolean {
  return year % 4 === 0;
}

export function validateCalendarDate(
  year: number,
  month: number,
  day: number,
  calendarSystem: CalendarSystem = 'GREGORIAN'
): void {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    throw new Error(`Date components must be integers: ${year}-${month}-${day}`);
  }
  if (month < 1 || month > 12) {
    throw new Error(`Invalid month: ${month}`);
  }
  const feb = (calendarSystem === 'GREGORIAN' ? isGregorianLeapYear(year) : isJulianLeapYear(year)) ? 29 : 28;
  const maxDays = [31, feb, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  if (day < 1 || day > maxDays) {
    throw new Error(`Invalid ${calendarSystem} date: ${year}-${month}-${day}`);
  }
}

export function gregorianToJdn(year: number, month: number, day: number): number {
  validateCalendarDate(year, month, day, 'GREGORIAN');
  const a = Math.floor((14 - month) / 12);
  const yy = year + 4800 - a;
  const mm = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * mm + 2) / 5) +
    365 * yy +
    Math.floor(yy / 4) -
    Math.floor(yy / 100) +
    Math.floor(yy / 400) -
    32045
  );
}

export function julianToJdn(year: number, month: number, day: number): number {
  validateCalendarDate(year, month, day, 'JULIAN');
  const a = Math.floor((14 - month) / 12);
  const yy = year + 4800 - a;
  const mm = month + 12 * a - 3;
  return day + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - 32083;
}

export function jdnToGregorian(jdn: number): [number, number, number] {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);
  return [year, month, day];
}

export function jdnToJulian(jdn: number): [number, number, number] {
  const c = jdn + 32082;
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = d - 4800 + Math.floor(m / 10);
  return [year, month, day];
}

export function historicalToJdn(year: number, month: number, day: number): { jdn: number; calendarSystem: CalendarSystem } {
  const key = year * 10000 + month * 100 + day;
  if (key >= 15821005 && key <= 15821014) {
    throw new Error(`Non-existent Gregorian reform gap date: ${year}-${month}-${day}`);
  }
  if (key <= 15821004) {
    return { jdn: julianToJdn(year, month, day), calendarSystem: 'JULIAN' };
  }
  return { jdn: gregorianToJdn(year, month, day), calendarSystem: 'GREGORIAN' };
}

export function weekdayIndexFromJdn(jdn: number): number {
  return ((jdn % 7) + 7) % 7;
}

export function kaliAharganaIntFromJdn(jdn: number): number {
  return jdn - KALI_EPOCH_JDN;
}

export function jdnFromKaliAharganaInt(kaliAharganaInt: number): number {
  return kaliAharganaInt + KALI_EPOCH_JDN;
}

export function decomposeVakyakaranaKhanda(kaliAharganaInt: number): KhandaDecomposition {
  const khandaInt = kaliAharganaInt - VAKYAKARANA_SHODHYADINA;
  const [q1, r1] = floorDivMod(khandaInt, CYCLE_12372_DAYS);
  const [q2, r2] = floorDivMod(r1, CYCLE_3031_DAYS);
  const [q3, r3] = floorDivMod(r2, CYCLE_248_DAYS);
  return {
    khandaInt,
    q1_12372: q1,
    q2_3031: q2,
    q3_248: q3,
    chandravakyaIndex: r3,
  };
}

export function computeDesantara(
  observerLonDeg: number,
  referenceMeridianDeg: number = UJJAIN_PRIME_MERIDIAN_DEG
): { desantaraMinutes: number; desantaraNazhigai: number } {
  if (!Number.isFinite(observerLonDeg) || observerLonDeg < -180 || observerLonDeg > 180) {
    throw new Error(`Invalid observer longitude: ${observerLonDeg}`);
  }
  if (!Number.isFinite(referenceMeridianDeg) || referenceMeridianDeg < -180 || referenceMeridianDeg > 180) {
    throw new Error(`Invalid reference meridian longitude: ${referenceMeridianDeg}`);
  }
  const desantaraMinutes = (observerLonDeg - referenceMeridianDeg) * DESANTARA_MIN_PER_DEG;
  return {
    desantaraMinutes,
    desantaraNazhigai: desantaraMinutes / 24.0,
  };
}

export function kaliEpochJdUtc(
  referenceMeridianDeg: number = UJJAIN_PRIME_MERIDIAN_DEG,
  epochConvention: EpochConvention = 'AUDAYIKA'
): number {
  const baseLmt = epochConvention === 'AUDAYIKA' ? KALI_EPOCH_JD_LMT_SUNRISE : KALI_EPOCH_JD_LMT_MIDNIGHT;
  return baseLmt - referenceMeridianDeg / 360.0;
}

const ISO_WITH_TZ_RE =
  /^(-?\d{4,})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(Z|([+-])(\d{2}):(\d{2}))$/;

export function parseIsoWithOffsetToJdUtc(
  localTimeIso: string,
  calendarSystem: CalendarSystem = 'GREGORIAN'
): { civilDateIso: string; year: number; month: number; day: number; jdnUtc: number; utcDayFraction: number; jdUtc: number } {
  const m = ISO_WITH_TZ_RE.exec(localTimeIso.trim());
  if (!m) {
    throw new Error(`localTimeIso must be an ISO-8601 timestamp with explicit timezone offset: ${localTimeIso}`);
  }
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const hour = Number(m[4]);
  const minute = Number(m[5]);
  const second = m[6] ? Number(m[6]) : 0;
  const fracStr = m[7] ? `0.${m[7]}` : '0';
  const fracSec = Number(fracStr);

  if (hour > 23 || minute > 59 || second > 59) {
    throw new Error(`Invalid time in ISO string: ${localTimeIso}`);
  }

  let offsetMinutes = 0;
  if (m[8] !== 'Z') {
    const sign = m[9] === '+' ? 1 : -1;
    offsetMinutes = sign * (Number(m[10]) * 60 + Number(m[11]));
  }

  const localJdn = calendarSystem === 'GREGORIAN' ? gregorianToJdn(year, month, day) : julianToJdn(year, month, day);
  // Normalize exact UTC integer JDN and UTC day fraction [0, 1) identically to Python astimezone(UTC)
  const totalUtcSeconds = hour * 3600 + minute * 60 + second + fracSec - offsetMinutes * 60;
  const dayShift = Math.floor(totalUtcSeconds / 86400);
  const utcSecInDay = totalUtcSeconds - dayShift * 86400;
  const jdnUtc = localJdn + dayShift;
  const utcDayFraction = utcSecInDay / 86400;
  const jdUtc = jdnUtc - 0.5 + utcDayFraction;

  return {
    civilDateIso: `${m[1]}-${m[2]}-${m[3]}`,
    year,
    month,
    day,
    jdnUtc,
    utcDayFraction,
    jdUtc,
  };
}

export class VakyakaranaAharganaEngine implements AharganaEngine {
  public readonly referenceMeridianDeg: number;
  public readonly epochConvention: EpochConvention;
  public readonly calendarSystem: CalendarSystem;

  constructor(options?: {
    referenceMeridianDeg?: number;
    epochConvention?: EpochConvention;
    calendarSystem?: CalendarSystem;
  }) {
    const refLon = options?.referenceMeridianDeg ?? UJJAIN_PRIME_MERIDIAN_DEG;
    if (!Number.isFinite(refLon) || refLon < -180 || refLon > 180) {
      throw new Error(`Invalid referenceMeridianDeg: ${refLon}`);
    }
    this.referenceMeridianDeg = refLon;
    this.epochConvention = options?.epochConvention ?? 'AUDAYIKA';
    this.calendarSystem = options?.calendarSystem ?? 'GREGORIAN';
  }

  computeCivilDayAhargana(
    year: number,
    month: number,
    day: number,
    location: ObserverLocation,
    calendarSystem?: CalendarSystem
  ): CivilDayAharganaResult {
    const cal = calendarSystem ?? this.calendarSystem;
    const jdn = cal === 'GREGORIAN' ? gregorianToJdn(year, month, day) : julianToJdn(year, month, day);
    const kaliAharganaInt = kaliAharganaIntFromJdn(jdn);
    const khanda = decomposeVakyakaranaKhanda(kaliAharganaInt);
    const { desantaraMinutes, desantaraNazhigai } = computeDesantara(
      location.longitude,
      this.referenceMeridianDeg
    );
    const weekdayIndex = weekdayIndexFromJdn(jdn);
    return { jdn, kaliAharganaInt, khanda, desantaraMinutes, desantaraNazhigai, weekdayIndex };
  }

  computeAhargana(localTimeIso: string, location: ObserverLocation): AharganaSnapshot {
    const parsed = parseIsoWithOffsetToJdUtc(localTimeIso, this.calendarSystem);
    const civil = this.computeCivilDayAhargana(
      parsed.year,
      parsed.month,
      parsed.day,
      location,
      this.calendarSystem
    );
    const epochLmtFrac = this.epochConvention === 'AUDAYIKA' ? 0.25 : 0.0;
    const fracOffset = parsed.utcDayFraction - epochLmtFrac + this.referenceMeridianDeg / 360.0;
    const kaliAharganaDays = parsed.jdnUtc - KALI_EPOCH_JDN + fracOffset;
    const khandaRemainderDays = parsed.jdnUtc - KALI_EPOCH_JDN - VAKYAKARANA_SHODHYADINA + fracOffset;

    return {
      civilDateIso: parsed.civilDateIso,
      localTimeIso,
      kaliAharganaDays,
      khandaRemainderDays,
      q1_12372: civil.khanda.q1_12372,
      q2_3031: civil.khanda.q2_3031,
      q3_248: civil.khanda.q3_248,
      chandravakyaIndex: civil.khanda.chandravakyaIndex,
      desantaraMinutes: civil.desantaraMinutes,
      jdn: civil.jdn,
      kaliAharganaInt: civil.kaliAharganaInt,
      khandaInt: civil.khanda.khandaInt,
      desantaraNazhigai: civil.desantaraNazhigai,
      weekdayIndex: civil.weekdayIndex,
      calendarSystem: this.calendarSystem,
      epochConvention: this.epochConvention,
      referenceMeridianDeg: this.referenceMeridianDeg,
    };
  }
}
