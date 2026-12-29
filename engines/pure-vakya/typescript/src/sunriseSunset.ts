/**
 * Component 10: Traditional Vakya Sunrise and Sunset Engine (TypeScript — Phase B4 VERIFIED).
 *
 * Bit-for-bit mathematical mirror of `engines/pure-vakya/python/pure_vakya/sunrise_sunset.py`.
 * Implements verified Vakyakarana (Ch. 1 & Ch. 3) & First Arya-Siddhanta Palabha, Carakhanda,
 * Carantara, Udayantara, Bhujantara, and Desantara-based geometric Sunrise & Sunset.
 *
 * Source provenance: `engines/pure-vakya/data/verified/sunrise-tamil-vakyakarana.v1.json`.
 */

import { VakyakaranaAharganaEngine } from './ahargana.js';
import type { AharganaEngine, SolarEngine, SunriseSunsetEngine } from './engines.js';
import {
  SIDEREAL_SOLAR_YEAR_DAYS,
  VakyakaranaSolarEngine,
  normalizeDeg,
  signedAngleDiffDeg,
} from './solar.js';
import type { ObserverLocation, SunriseSunsetResult } from './types.js';

export const GNOMON_HEIGHT_ANGULAS = 12.0;
export const PARAMA_KRANTI_OBLIQUITY_DEG = 24.0;
export const AYANAMSA_BASE_KALI_YEAR = 3600.0;
export const AYANAMSA_CORRECTION_DIVISOR = 121.0;
export const EQUINOCTIAL_HALF_DAY_NAZHIGAI = 15.0;
export const IST_STANDARD_MERIDIAN_DEG = 82.5;

const DEG_TO_RAD = Math.PI / 180.0;
const RAD_TO_DEG = 180.0 / Math.PI;

export function computePalabha(latitudeDeg: number): number {
  if (!(latitudeDeg > -65.0 && latitudeDeg < 65.0)) {
    throw new Error(`Observer latitude ${latitudeDeg} deg outside traditional Vakya domain (-65, +65)`);
  }
  return GNOMON_HEIGHT_ANGULAS * Math.tan(latitudeDeg * DEG_TO_RAD);
}

export function computeCarakhandasVinazhigai(palabhaAngulas: number): readonly [number, number, number] {
  return [10.0 * palabhaAngulas, 8.0 * palabhaAngulas, (10.0 / 3.0) * palabhaAngulas];
}

export function computeVakyakaranaAyanamsaDeg(kaliAharganaDays: number): number {
  const kaliYears = kaliAharganaDays / SIDEREAL_SOLAR_YEAR_DAYS;
  const ay = kaliYears - AYANAMSA_BASE_KALI_YEAR;
  return (ay - ay / AYANAMSA_CORRECTION_DIVISOR) / 60.0;
}

export function computeSolarDeclinationDeg(sayanaSunDeg: number): number {
  let sinDecl = Math.sin(PARAMA_KRANTI_OBLIQUITY_DEG * DEG_TO_RAD) * Math.sin(sayanaSunDeg * DEG_TO_RAD);
  if (sinDecl > 1.0) sinDecl = 1.0;
  if (sinDecl < -1.0) sinDecl = -1.0;
  return Math.asin(sinDecl) * RAD_TO_DEG;
}

export function computeCarantara(
  palabhaAngulas: number,
  declinationDeg: number
): {
  carantaraDeg: number;
  carantaraMinutes: number;
  carantaraNazhigai: number;
  carantaraVinazhigai: number;
} {
  let sinCara = (palabhaAngulas / GNOMON_HEIGHT_ANGULAS) * Math.tan(declinationDeg * DEG_TO_RAD);
  if (sinCara > 1.0) sinCara = 1.0;
  if (sinCara < -1.0) sinCara = -1.0;
  const carantaraDeg = Math.asin(sinCara) * RAD_TO_DEG;
  return {
    carantaraDeg,
    carantaraMinutes: carantaraDeg * 4.0,
    carantaraNazhigai: carantaraDeg / 6.0,
    carantaraVinazhigai: carantaraDeg * 10.0,
  };
}

export function computeUdayantaraMinutes(sayanaSunDeg: number): number {
  const epsRad = PARAMA_KRANTI_OBLIQUITY_DEG * DEG_TO_RAD;
  const sayRad = sayanaSunDeg * DEG_TO_RAD;
  const raDeg = normalizeDeg(Math.atan2(Math.cos(epsRad) * Math.sin(sayRad), Math.cos(sayRad)) * RAD_TO_DEG);
  return signedAngleDiffDeg(raDeg, sayanaSunDeg) * 4.0;
}

export function formatOffsetIso(unixMs: number, offsetMinutes: number): string {
  const local = new Date(unixMs + offsetMinutes * 60_000);
  const yyyy = local.getUTCFullYear();
  const mm = String(local.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(local.getUTCDate()).padStart(2, '0');
  const hh = String(local.getUTCHours()).padStart(2, '0');
  const mi = String(local.getUTCMinutes()).padStart(2, '0');
  const ss = String(local.getUTCSeconds()).padStart(2, '0');
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absMin = Math.abs(offsetMinutes);
  const oh = String(Math.floor(absMin / 60)).padStart(2, '0');
  const om = String(absMin % 60).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}${sign}${oh}:${om}`;
}

export function formatOffsetIsoWithMs(unixMs: number, offsetMinutes: number): string {
  const local = new Date(unixMs + offsetMinutes * 60_000);
  const yyyy = local.getUTCFullYear();
  const mm = String(local.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(local.getUTCDate()).padStart(2, '0');
  const hh = String(local.getUTCHours()).padStart(2, '0');
  const mi = String(local.getUTCMinutes()).padStart(2, '0');
  const ss = String(local.getUTCSeconds()).padStart(2, '0');
  const ms = String(local.getUTCMilliseconds()).padStart(3, '0');
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absMin = Math.abs(offsetMinutes);
  const oh = String(Math.floor(absMin / 60)).padStart(2, '0');
  const om = String(absMin % 60).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}.${ms}${sign}${oh}:${om}`;
}

function parseCivilDateMidnightMs(dateIso: string, offsetMinutes: number): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!m) throw new Error(`Invalid civil dateIso (expected YYYY-MM-DD): ${dateIso}`);
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  return Date.UTC(y, mo - 1, d, 0, 0, 0, 0) - offsetMinutes * 60_000;
}

export class VakyakaranaSunriseSunsetEngine implements SunriseSunsetEngine {
  public readonly ahargana: AharganaEngine;
  public readonly solar: SolarEngine;
  public readonly timezoneOffsetMinutes: number;

  constructor(options?: {
    ahargana?: AharganaEngine;
    solar?: SolarEngine;
    timezoneOffsetMinutes?: number;
  }) {
    this.ahargana = options?.ahargana ?? new VakyakaranaAharganaEngine();
    this.solar = options?.solar ?? new VakyakaranaSolarEngine();
    this.timezoneOffsetMinutes = options?.timezoneOffsetMinutes ?? 330;
  }

  computeSunriseSunset(dateIso: string, location: ObserverLocation): SunriseSunsetResult {
    const tzMeridianDeg = this.timezoneOffsetMinutes / 4.0;
    const localMeridianOffsetMin = (tzMeridianDeg - location.longitude) * 4.0;

    const palabha = computePalabha(location.latitude);
    const carakhandas = computeCarakhandasVinazhigai(palabha);
    const dayMidnightMs = parseCivilDateMidnightMs(dateIso, this.timezoneOffsetMinutes);

    let srMin = 360.0 + localMeridianOffsetMin;
    let desantaraMin = 0.0;
    let bhujantaraMin = 0.0;
    let ayanSr = 0.0;
    let sayanaSr = 0.0;
    let declSr = 0.0;
    let caraMinSr = 0.0;
    let caraNazSr = 0.0;
    let udayMinSr = 0.0;

    for (let iter = 0; iter < 2; iter++) {
      const isoSr = formatOffsetIsoWithMs(dayMidnightMs + Math.round(srMin * 60_000.0), this.timezoneOffsetMinutes);
      const snapSr = this.ahargana.computeAhargana(isoSr, location);
      const solSr = this.solar.computeSolarState(snapSr);
      ayanSr = computeVakyakaranaAyanamsaDeg(snapSr.kaliAharganaDays);
      sayanaSr = normalizeDeg(solSr.siderealLongitudeDeg + ayanSr);
      declSr = computeSolarDeclinationDeg(sayanaSr);
      const cara = computeCarantara(palabha, declSr);
      caraMinSr = cara.carantaraMinutes;
      caraNazSr = cara.carantaraNazhigai;
      udayMinSr = computeUdayantaraMinutes(sayanaSr);
      desantaraMin = snapSr.desantaraMinutes;
      bhujantaraMin = solSr.bhujantaraMinutes;
      srMin = 360.0 + localMeridianOffsetMin - caraMinSr + bhujantaraMin + udayMinSr;
    }

    let ssMin = 1080.0 + localMeridianOffsetMin;
    for (let iter = 0; iter < 2; iter++) {
      const isoSs = formatOffsetIsoWithMs(dayMidnightMs + Math.round(ssMin * 60_000.0), this.timezoneOffsetMinutes);
      const snapSs = this.ahargana.computeAhargana(isoSs, location);
      const solSs = this.solar.computeSolarState(snapSs);
      const ayanSs = computeVakyakaranaAyanamsaDeg(snapSs.kaliAharganaDays);
      const sayanaSs = normalizeDeg(solSs.siderealLongitudeDeg + ayanSs);
      const declSs = computeSolarDeclinationDeg(sayanaSs);
      const caraSs = computeCarantara(palabha, declSs);
      const udaySs = computeUdayantaraMinutes(sayanaSs);
      ssMin = 1080.0 + localMeridianOffsetMin + caraSs.carantaraMinutes + solSs.bhujantaraMinutes + udaySs;
    }

    const sunriseMs = dayMidnightMs + Math.round(srMin * 60.0) * 1000;
    const sunsetMs = dayMidnightMs + Math.round(ssMin * 60.0) * 1000;

    const dayDurationNazhigai = (ssMin - srMin) / 24.0;
    const dinardhaNazhigai = dayDurationNazhigai / 2.0;

    return {
      sunriseIst: formatOffsetIso(sunriseMs, this.timezoneOffsetMinutes),
      sunsetIst: formatOffsetIso(sunsetMs, this.timezoneOffsetMinutes),
      dinardhaNazhigai,
      carantaraMinutes: caraMinSr,
      bhujantaraMinutes: bhujantaraMin,
      desantaraMinutes: desantaraMin,
      palabhaAngulas: palabha,
      ayanamsaDeg: ayanSr,
      sayanaSunDeg: sayanaSr,
      solarDeclinationDeg: declSr,
      carantaraNazhigai: caraNazSr,
      carakhandasVinazhigai: carakhandas,
      udayantaraMinutes: udayMinSr,
      localMeridianOffsetMinutes: localMeridianOffsetMin,
      dayDurationNazhigai,
    };
  }
}
