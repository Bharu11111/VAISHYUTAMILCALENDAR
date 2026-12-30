/**
 * ASTRONOMICAL_TOPOCENTRIC_SUPPLEMENT — Topocentric Moonrise & Moonset Engine (TypeScript).
 *
 * Bit-for-bit mirror of `engines/astronomical-supplement/python/astronomical_supplement/moonrise.py`.
 * Strictly isolated from `engines/pure-vakya/` (canonical KSRI 1962 Vakyakarana).
 *
 * Scientific Reference:
 *   Jean Meeus, *Astronomical Algorithms* (2nd ed., Willmann-Bell, 1998): Ch. 7, 10, 12, 15, 22, 47.
 */

export const ASTRONOMICAL_SUPPLEMENT_MODULE_NAME = 'ASTRONOMICAL_TOPOCENTRIC_SUPPLEMENT' as const;
export const ASTRONOMICAL_SUPPLEMENT_SOURCE_REF =
  'Jean Meeus, Astronomical Algorithms (2nd ed., 1998), Ch. 15 & 47' as const;

const EARTH_RADIUS_KM = 6378.14;
const UNIX_EPOCH_JD = 2440587.5;
const DEG_TO_RAD = Math.PI / 180.0;
const RAD_TO_DEG = 180.0 / Math.PI;

export interface AstronomicalMoonSupplementResult {
  moduleName: typeof ASTRONOMICAL_SUPPLEMENT_MODULE_NAME;
  calculationMethod: typeof ASTRONOMICAL_SUPPLEMENT_MODULE_NAME;
  methodLabel: { ta: string; en: string };
  sourceReference: string;
  dateIso: string;
  latitude: number;
  longitude: number;
  timezone: string;
  hasMoonrise: boolean;
  hasMoonset: boolean;
  moonriseIst: string | null;
  moonsetIst: string | null;
  moonriseFormatted: string | null;
  moonsetFormatted: string | null;
}

const LR_TERMS: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
  [0, 0, 1, 0, 6288774.0, -20905355.0],
  [2, 0, -1, 0, 1274027.0, -3699111.0],
  [2, 0, 0, 0, 658314.0, -2955968.0],
  [0, 0, 2, 0, 213618.0, -569925.0],
  [0, 1, 0, 0, -185116.0, 48888.0],
  [0, 0, 0, 2, -114332.0, -3149.0],
  [2, 0, -2, 0, 58793.0, 246158.0],
  [2, -1, -1, 0, 57066.0, -152138.0],
  [2, 0, 1, 0, 53322.0, -170733.0],
  [2, -1, 0, 0, 45758.0, -204586.0],
  [0, 1, -1, 0, -40923.0, -129620.0],
  [1, 0, 0, 0, -34720.0, 108743.0],
  [0, 1, 1, 0, -30383.0, 104755.0],
  [2, 0, 0, -2, 15327.0, 10321.0],
  [0, 0, 1, 2, -12528.0, 0.0],
  [0, 0, 1, -2, 10980.0, 79661.0],
  [4, 0, -1, 0, 10675.0, -34782.0],
  [0, 0, 3, 0, 10034.0, -23210.0],
  [4, 0, -2, 0, 8548.0, -21636.0],
  [2, 1, -1, 0, -7888.0, 24208.0],
  [2, 1, 0, 0, -6766.0, 30824.0],
  [1, 0, -1, 0, -5163.0, -8379.0],
  [1, 1, 0, 0, 4987.0, -16675.0],
  [2, -1, 1, 0, 4036.0, -12831.0],
  [2, 0, 2, 0, 3994.0, -10445.0],
  [4, 0, 0, 0, 3861.0, -11650.0],
  [2, 0, -3, 0, 3665.0, 14403.0],
  [0, 1, -2, 0, -2689.0, -7003.0],
  [2, 0, -1, 2, -2602.0, 0.0],
  [2, -1, -2, 0, 2390.0, 10056.0],
];

const B_TERMS: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [0, 0, 0, 1, 5128122.0],
  [0, 0, 1, 1, 280602.0],
  [0, 0, 1, -1, 277693.0],
  [2, 0, 0, -1, 173237.0],
  [2, 0, -1, 1, 55413.0],
  [2, 0, -1, -1, 46271.0],
  [2, 0, 0, 1, 32573.0],
  [0, 0, 2, 1, 17198.0],
  [2, 0, 1, -1, 9266.0],
  [0, 0, 2, -1, 8822.0],
  [2, -1, 0, -1, 8216.0],
  [2, 0, -2, -1, 4324.0],
  [2, 0, 1, 1, 4200.0],
  [2, 1, 0, -1, -3359.0],
  [2, -1, -1, 1, 2463.0],
  [2, -1, 0, 1, 2211.0],
  [2, -1, -1, -1, 2065.0],
  [0, 1, -1, -1, -1870.0],
];

function normDeg(deg: number): number {
  return ((deg % 360.0) + 360.0) % 360.0;
}

function deltaTSeconds(yearDecimal: number): number {
  const t = yearDecimal - 2000.0;
  return 62.92 + 0.32217 * t + 0.005589 * t * t;
}

function lunarEclipticAndParallax(jdTt: number): [number, number, number] {
  const T = (jdTt - 2451545.0) / 36525.0;
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;

  const Lp = normDeg(218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841.0 - T4 / 65194000.0);
  const D = normDeg(297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868.0 - T4 / 113065000.0);
  const M = normDeg(357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000.0);
  const Mp = normDeg(134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699.0 - T4 / 14712000.0);
  const F = normDeg(93.272095 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000.0 + T4 / 863310000.0);

  const A1 = normDeg(119.75 + 131.849 * T);
  const A2 = normDeg(53.09 + 479264.29 * T);
  const A3 = normDeg(313.45 + 481266.484 * T);

  const E = 1.0 - 0.002516 * T - 0.0000074 * T2;
  const E2 = E * E;

  let sumL = 0.0;
  let sumR = 0.0;
  for (const [d, m, mp, f, cl, cr] of LR_TERMS) {
    const argRad = (d * D + m * M + mp * Mp + f * F) * DEG_TO_RAD;
    const ef = m === 0 ? 1.0 : Math.abs(m) === 1 ? E : E2;
    sumL += cl * ef * Math.sin(argRad);
    if (cr !== 0.0) sumR += cr * ef * Math.cos(argRad);
  }
  sumL +=
    3958.0 * Math.sin(A1 * DEG_TO_RAD) +
    1962.0 * Math.sin((Lp - F) * DEG_TO_RAD) +
    318.0 * Math.sin(A2 * DEG_TO_RAD);

  let sumB = 0.0;
  for (const [d, m, mp, f, cb] of B_TERMS) {
    const argRad = (d * D + m * M + mp * Mp + f * F) * DEG_TO_RAD;
    const ef = m === 0 ? 1.0 : Math.abs(m) === 1 ? E : E2;
    sumB += cb * ef * Math.sin(argRad);
  }
  sumB +=
    -2235.0 * Math.sin(Lp * DEG_TO_RAD) +
    382.0 * Math.sin(A3 * DEG_TO_RAD) +
    175.0 * Math.sin((A1 - F) * DEG_TO_RAD) +
    175.0 * Math.sin((A1 + F) * DEG_TO_RAD) +
    127.0 * Math.sin((Lp - Mp) * DEG_TO_RAD) -
    115.0 * Math.sin((Lp + Mp) * DEG_TO_RAD);

  const lonDeg = normDeg(Lp + sumL / 1_000_000.0);
  const latDeg = sumB / 1_000_000.0;
  const distKm = 385000.56 + sumR / 1_000.0;
  const parallaxDeg = Math.asin(EARTH_RADIUS_KM / distKm) * RAD_TO_DEG;
  return [lonDeg, latDeg, parallaxDeg];
}

function meanObliquityDeg(jdTt: number): number {
  const T = (jdTt - 2451545.0) / 36525.0;
  const arcsec = 84381.448 - 46.815 * T - 0.00059 * T * T + 0.001813 * T * T * T;
  return arcsec / 3600.0;
}

function gmstDeg(jdUt: number): number {
  const T = (jdUt - 2451545.0) / 36525.0;
  return normDeg(
    280.46061837 +
      360.98564736629 * (jdUt - 2451545.0) +
      0.000387933 * T * T -
      (T * T * T) / 38710000.0
  );
}

function lunarAltitudeMinusHorizonDeg(jdUt: number, latDeg: number, lonDeg: number, yearDec: number): number {
  const jdTt = jdUt + deltaTSeconds(yearDec) / 86400.0;
  const [lamDeg, betaDeg, parallaxDeg] = lunarEclipticAndParallax(jdTt);
  const epsRad = meanObliquityDeg(jdTt) * DEG_TO_RAD;
  const lamRad = lamDeg * DEG_TO_RAD;
  const betaRad = betaDeg * DEG_TO_RAD;

  let sinDelta = Math.sin(betaRad) * Math.cos(epsRad) + Math.cos(betaRad) * Math.sin(epsRad) * Math.sin(lamRad);
  sinDelta = Math.max(-1.0, Math.min(1.0, sinDelta));
  const deltaRad = Math.asin(sinDelta);

  const y = Math.sin(lamRad) * Math.cos(epsRad) - Math.tan(betaRad) * Math.sin(epsRad);
  const x = Math.cos(lamRad);
  const raDeg = normDeg(Math.atan2(y, x) * RAD_TO_DEG);

  const lstDeg = normDeg(gmstDeg(jdUt) + lonDeg);
  const haRad = (lstDeg - raDeg) * DEG_TO_RAD;
  const phiRad = latDeg * DEG_TO_RAD;

  let sinH = Math.sin(phiRad) * Math.sin(deltaRad) + Math.cos(phiRad) * Math.cos(deltaRad) * Math.cos(haRad);
  sinH = Math.max(-1.0, Math.min(1.0, sinH));
  const hGeoDeg = Math.asin(sinH) * RAD_TO_DEG;

  const h0Deg = 0.7275 * parallaxDeg - 0.5667;
  return hGeoDeg - h0Deg;
}

function formatOffsetIso(unixMs: number, tzOffsetMinutes: number): string {
  const shifted = new Date(unixMs + tzOffsetMinutes * 60_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const sign = tzOffsetMinutes >= 0 ? '+' : '-';
  const absOff = Math.abs(tzOffsetMinutes);
  const offH = pad(Math.floor(absOff / 60));
  const offM = pad(absOff % 60);
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}T${pad(
    shifted.getUTCHours()
  )}:${pad(shifted.getUTCMinutes())}:${pad(shifted.getUTCSeconds())}${sign}${offH}:${offM}`;
}

function format12h(unixMs: number, tzOffsetMinutes: number): string {
  const shifted = new Date(unixMs + 30_000 + tzOffsetMinutes * 60_000);
  const h24 = shifted.getUTCHours();
  const m = shifted.getUTCMinutes();
  const ampm = h24 < 12 ? 'AM' : 'PM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`;
}

function dayOfYearUtc(year: number, month: number, day: number): number {
  const start = Date.UTC(year, 0, 0);
  const cur = Date.UTC(year, month - 1, day);
  return Math.floor((cur - start) / 86_400_000);
}

/**
 * Calculates topocentric Moonrise and Moonset within local [00:00:00, 24:00:00).
 * Never fabricates or reuses a previous day's timestamp on no-moonrise / no-moonset days.
 */
export function calculateAstronomicalMoonriseMoonset(
  dateIso: string,
  latitude: number,
  longitude: number,
  timezoneName = 'Asia/Kolkata',
  timezoneOffsetMinutes = 330
): AstronomicalMoonSupplementResult {
  const clean = dateIso.trim().slice(0, 10);
  const [y, m, d] = clean.split('-').map(Number);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) {
    throw new Error(`Invalid dateIso: ${dateIso}`);
  }
  if (!(latitude > -65.0 && latitude < 65.0)) {
    throw new Error(`Latitude out of supported domain: ${latitude}`);
  }
  if (!(longitude >= -180.0 && longitude <= 180.0)) {
    throw new Error(`Longitude out of range: ${longitude}`);
  }

  const dayStartMs = Date.UTC(y, m - 1, d, 0, 0, 0) - timezoneOffsetMinutes * 60_000;
  const jdStartUt = UNIX_EPOCH_JD + dayStartMs / 86_400_000.0;
  const yearDec = y + (dayOfYearUtc(y, m, d) - 0.5) / 365.25;

  const steps = 96;
  const dtDays = 1.0 / steps;

  let moonriseSec: number | null = null;
  let moonsetSec: number | null = null;

  let prevJd = jdStartUt;
  let prevVal = lunarAltitudeMinusHorizonDeg(prevJd, latitude, longitude, yearDec);

  for (let i = 1; i <= steps; i++) {
    const curJd = jdStartUt + i * dtDays;
    const curVal = lunarAltitudeMinusHorizonDeg(curJd, latitude, longitude, yearDec);

    if (moonriseSec === null && prevVal < 0.0 && curVal >= 0.0) {
      let lo = prevJd;
      let hi = curJd;
      for (let it = 0; it < 30; it++) {
        const mid = 0.5 * (lo + hi);
        if (lunarAltitudeMinusHorizonDeg(mid, latitude, longitude, yearDec) < 0.0) lo = mid;
        else hi = mid;
      }
      const sec = Math.round((0.5 * (lo + hi) - jdStartUt) * 86400.0);
      if (sec >= 0 && sec < 86400) moonriseSec = sec;
    }

    if (moonsetSec === null && prevVal >= 0.0 && curVal < 0.0) {
      let lo = prevJd;
      let hi = curJd;
      for (let it = 0; it < 30; it++) {
        const mid = 0.5 * (lo + hi);
        if (lunarAltitudeMinusHorizonDeg(mid, latitude, longitude, yearDec) >= 0.0) lo = mid;
        else hi = mid;
      }
      const sec = Math.round((0.5 * (lo + hi) - jdStartUt) * 86400.0);
      if (sec >= 0 && sec < 86400) moonsetSec = sec;
    }

    prevJd = curJd;
    prevVal = curVal;
    if (moonriseSec !== null && moonsetSec !== null) break;
  }

  const riseMs = moonriseSec !== null ? dayStartMs + moonriseSec * 1000 : null;
  const setMs = moonsetSec !== null ? dayStartMs + moonsetSec * 1000 : null;

  return {
    moduleName: ASTRONOMICAL_SUPPLEMENT_MODULE_NAME,
    calculationMethod: ASTRONOMICAL_SUPPLEMENT_MODULE_NAME,
    methodLabel: { ta: 'வானியல் கணிதம்', en: 'Astronomical Calculation' },
    sourceReference: ASTRONOMICAL_SUPPLEMENT_SOURCE_REF,
    dateIso: clean,
    latitude,
    longitude,
    timezone: timezoneName,
    hasMoonrise: riseMs !== null,
    hasMoonset: setMs !== null,
    moonriseIst: riseMs !== null ? formatOffsetIso(riseMs, timezoneOffsetMinutes) : null,
    moonsetIst: setMs !== null ? formatOffsetIso(setMs, timezoneOffsetMinutes) : null,
    moonriseFormatted: riseMs !== null ? format12h(riseMs, timezoneOffsetMinutes) : null,
    moonsetFormatted: setMs !== null ? format12h(setMs, timezoneOffsetMinutes) : null,
  };
}
