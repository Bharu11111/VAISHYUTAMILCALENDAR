/**
 * Component 12: Traditional Tamil Daily Timings Engine (TypeScript — Phase B5 VERIFIED).
 *
 * Bit-for-bit mathematical mirror of `engines/pure-vakya/python/pure_vakya/daily_timings.py`.
 * Source provenance: `engines/pure-vakya/data/verified/daily-timings-vakyakarana.v1.json`.
 */

import { gregorianToJdn, weekdayIndexFromJdn } from './ahargana.js';
import type { DailyTimingsEngine, SunriseSunsetEngine } from './engines.js';
import { VakyakaranaSunriseSunsetEngine, formatOffsetIso } from './sunriseSunset.js';
import type {
  BilingualText,
  DailyTimingsResult,
  GowriPanchangamSlot,
  LimbSegment,
  NakshatraDayResult,
  ObserverLocation,
  SunriseSunsetResult,
  TimeWindowResult,
  TithiDayResult,
} from './types.js';

export const DAYTIME_MUHURTA_COUNT = 15;
export const ABHIJIT_MUHURTA_SLOT_1BASED = 8;
export const ABHIJIT_OMITTED_WEEKDAYS: ReadonlySet<number> = new Set([2]); // Wednesday

interface WeekdayRuleRow {
  rahuDaySlice: number;
  yamaDaySlice: number;
  yamaNightSlice: number;
  kuligaiDaySlice: number;
  nallaMorning: string;
  nallaEvening: string;
  gowriMorning: string;
  gowriEvening: string;
  durmuhurthamSlots: readonly number[];
  soolam: BilingualText;
  parigaram: BilingualText;
}

const WEEKDAY_TABLE: Record<number, WeekdayRuleRow> = {
  6: { rahuDaySlice: 7, yamaDaySlice: 4, yamaNightSlice: 0, kuligaiDaySlice: 6, nallaMorning: '07:45 AM - 08:45 AM', nallaEvening: '03:15 PM - 04:15 PM', gowriMorning: '10:45 AM - 11:45 AM', gowriEvening: '01:45 PM - 02:45 PM', durmuhurthamSlots: [14], soolam: { ta: 'மேற்கு', en: 'West' }, parigaram: { ta: 'வெல்லம்', en: 'Jaggery' } },
  0: { rahuDaySlice: 1, yamaDaySlice: 3, yamaNightSlice: 6, kuligaiDaySlice: 5, nallaMorning: '06:15 AM - 07:15 AM', nallaEvening: '04:45 PM - 05:45 PM', gowriMorning: '09:15 AM - 10:15 AM', gowriEvening: '07:30 PM - 08:30 PM', durmuhurthamSlots: [9, 12], soolam: { ta: 'கிழக்கு', en: 'East' }, parigaram: { ta: 'தயிர்', en: 'Curd' } },
  1: { rahuDaySlice: 6, yamaDaySlice: 2, yamaNightSlice: 5, kuligaiDaySlice: 4, nallaMorning: '07:45 AM - 08:45 AM', nallaEvening: '04:45 PM - 05:45 PM', gowriMorning: '01:45 PM - 02:45 PM', gowriEvening: '07:30 PM - 08:30 PM', durmuhurthamSlots: [4], soolam: { ta: 'வடக்கு', en: 'North' }, parigaram: { ta: 'பால்', en: 'Milk' } },
  2: { rahuDaySlice: 4, yamaDaySlice: 1, yamaNightSlice: 4, kuligaiDaySlice: 3, nallaMorning: '09:15 AM - 10:15 AM', nallaEvening: '04:45 PM - 05:45 PM', gowriMorning: '10:45 AM - 11:45 AM', gowriEvening: '06:30 PM - 07:30 PM', durmuhurthamSlots: [8], soolam: { ta: 'வடக்கு', en: 'North' }, parigaram: { ta: 'பால்', en: 'Milk' } },
  3: { rahuDaySlice: 5, yamaDaySlice: 0, yamaNightSlice: 3, kuligaiDaySlice: 2, nallaMorning: '10:45 AM - 11:45 AM', nallaEvening: '12:15 PM - 01:15 PM', gowriMorning: '12:15 PM - 01:15 PM', gowriEvening: '06:30 PM - 07:30 PM', durmuhurthamSlots: [6, 12], soolam: { ta: 'தெற்கு', en: 'South' }, parigaram: { ta: 'தைலம்', en: 'Oil' } },
  4: { rahuDaySlice: 3, yamaDaySlice: 6, yamaNightSlice: 2, kuligaiDaySlice: 1, nallaMorning: '09:15 AM - 10:15 AM', nallaEvening: '04:45 PM - 05:45 PM', gowriMorning: '12:15 PM - 01:15 PM', gowriEvening: '06:30 PM - 07:30 PM', durmuhurthamSlots: [4, 12], soolam: { ta: 'மேற்கு', en: 'West' }, parigaram: { ta: 'வெல்லம்', en: 'Jaggery' } },
  5: { rahuDaySlice: 2, yamaDaySlice: 5, yamaNightSlice: 1, kuligaiDaySlice: 0, nallaMorning: '07:45 AM - 08:45 AM', nallaEvening: '04:45 PM - 05:45 PM', gowriMorning: '10:45 AM - 11:45 AM', gowriEvening: '09:30 PM - 10:30 PM', durmuhurthamSlots: [1, 2], soolam: { ta: 'கிழக்கு', en: 'East' }, parigaram: { ta: 'தயிர்', en: 'Curd' } },
};

const GOWRI_STATES: Record<string, { ta: string; en: string; auspicious: boolean }> = {
  UTHI: { ta: 'உத்தி', en: 'Uthi', auspicious: true },
  AMIRDHA: { ta: 'அமிர்தம்', en: 'Amirdha', auspicious: true },
  ROGAM: { ta: 'ரோகம்', en: 'Rogam', auspicious: false },
  LAABAM: { ta: 'லாபம்', en: 'Laabam', auspicious: true },
  DHANAM: { ta: 'தனம்', en: 'Dhanam', auspicious: true },
  SUGAM: { ta: 'சுகம்', en: 'Sugam', auspicious: true },
  SORAM: { ta: 'சோரம்', en: 'Soram', auspicious: false },
  VISHAM: { ta: 'விஷம்', en: 'Visham', auspicious: false },
};

const GOWRI_DAY_SEQS: Record<number, readonly string[]> = {
  6: ['UTHI', 'AMIRDHA', 'ROGAM', 'LAABAM', 'DHANAM', 'SUGAM', 'SORAM', 'VISHAM'],
  0: ['AMIRDHA', 'VISHAM', 'ROGAM', 'LAABAM', 'DHANAM', 'SUGAM', 'SORAM', 'UTHI'],
  1: ['ROGAM', 'LAABAM', 'DHANAM', 'SUGAM', 'SORAM', 'UTHI', 'VISHAM', 'AMIRDHA'],
  2: ['LAABAM', 'DHANAM', 'SUGAM', 'SORAM', 'VISHAM', 'UTHI', 'AMIRDHA', 'ROGAM'],
  3: ['DHANAM', 'SUGAM', 'SORAM', 'UTHI', 'AMIRDHA', 'VISHAM', 'ROGAM', 'LAABAM'],
  4: ['SUGAM', 'SORAM', 'UTHI', 'VISHAM', 'AMIRDHA', 'ROGAM', 'LAABAM', 'DHANAM'],
  5: ['SORAM', 'UTHI', 'VISHAM', 'AMIRDHA', 'ROGAM', 'LAABAM', 'DHANAM', 'SUGAM'],
};

const GOWRI_NIGHT_SEQS: Record<number, readonly string[]> = {
  6: ['DHANAM', 'SUGAM', 'SORAM', 'VISHAM', 'UTHI', 'AMIRDHA', 'ROGAM', 'LAABAM'],
  0: ['SUGAM', 'SORAM', 'UTHI', 'AMIRDHA', 'VISHAM', 'ROGAM', 'LAABAM', 'DHANAM'],
  1: ['SORAM', 'UTHI', 'VISHAM', 'AMIRDHA', 'ROGAM', 'LAABAM', 'DHANAM', 'SUGAM'],
  2: ['UTHI', 'AMIRDHA', 'ROGAM', 'LAABAM', 'DHANAM', 'SUGAM', 'SORAM', 'VISHAM'],
  3: ['AMIRDHA', 'VISHAM', 'ROGAM', 'LAABAM', 'DHANAM', 'SUGAM', 'SORAM', 'UTHI'],
  4: ['ROGAM', 'LAABAM', 'DHANAM', 'SUGAM', 'SORAM', 'UTHI', 'VISHAM', 'AMIRDHA'],
  5: ['LAABAM', 'DHANAM', 'SUGAM', 'SORAM', 'UTHI', 'VISHAM', 'AMIRDHA', 'ROGAM'],
};

const MEL_NOKKU_NAKSHATRAS = new Set([4, 6, 8, 12, 21, 22, 23, 24, 26]);
const KEEL_NOKKU_NAKSHATRAS = new Set([2, 3, 9, 10, 11, 16, 19, 20, 25]);

const AMRITA_YOGA_NAKSHATRAS: Record<number, ReadonlySet<number>> = {
  6: new Set([1, 4, 8, 12, 13, 14, 21, 22, 26, 27]),
  0: new Set([4, 5, 7, 13, 22, 23, 24]),
  1: new Set([1, 5, 7, 12, 13, 15, 21]),
  2: new Set([4, 5, 6, 12, 13, 15, 17, 21, 22]),
  3: new Set([1, 7, 8, 13, 15, 16, 17, 22, 27]),
  4: new Set([1, 3, 7, 11, 13, 16, 17, 27]),
  5: new Set([4, 5, 8, 12, 13, 15, 17, 22, 23]),
};

const MARANA_YOGA_NAKSHATRAS: Record<number, ReadonlySet<number>> = {
  6: new Set([2, 3, 5, 10, 16, 17, 19, 25]),
  0: new Set([3, 10, 16, 18, 20, 21, 27]),
  1: new Set([4, 6, 8, 14, 17, 23, 24, 26]),
  2: new Set([1, 2, 7, 9, 10, 14, 20, 27]),
  3: new Set([2, 5, 6, 11, 14, 18, 24]),
  4: new Set([4, 8, 9, 10, 14, 18, 19, 21, 25]),
  5: new Set([1, 3, 6, 7, 9, 11, 14, 16, 19, 27]),
};

function pythonWeekdayFromDateIso(dateIso: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!m) throw new Error(`Invalid dateIso: ${dateIso}`);
  return weekdayIndexFromJdn(gregorianToJdn(Number(m[1]), Number(m[2]), Number(m[3])));
}

function nextDateIso(dateIso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!m) throw new Error(`Invalid dateIso: ${dateIso}`);
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function format12hClockFromMs(unixMs: number, offsetMinutes = 330): string {
  const rounded = new Date(unixMs + 30_000 + offsetMinutes * 60_000);
  const hour24 = rounded.getUTCHours();
  const minute = rounded.getUTCMinutes();
  const ampm = hour24 < 12 ? 'AM' : 'PM';
  let hour12 = hour24 % 12;
  if (hour12 === 0) hour12 = 12;
  return `${String(hour12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${ampm}`;
}

export function format12hWindowFromMs(startMs: number, endMs: number, offsetMinutes = 330): string {
  return `${format12hClockFromMs(startMs, offsetMinutes)} - ${format12hClockFromMs(endMs, offsetMinutes)}`;
}

function fixedEighthWindowStr(sliceIdx: number, isNight: boolean): string {
  const baseMin = (isNight ? 18 * 60 : 6 * 60) + sliceIdx * 90;
  const sMin = baseMin % 1440;
  const eMin = (baseMin + 90) % 1440;
  const fmt = (totalM: number) => {
    const h24 = Math.floor(totalM / 60);
    const m = totalM % 60;
    const ampm = h24 < 12 ? 'AM' : 'PM';
    let h12 = h24 % 12;
    if (h12 === 0) h12 = 12;
    return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`;
  };
  return `${fmt(sMin)} - ${fmt(eMin)}`;
}

function interpolateSpan(
  startMs: number,
  endMs: number,
  fracStart: number,
  fracEnd: number,
  offsetMinutes = 330
): TimeWindowResult {
  const spanSec = (endMs - startMs) / 1000.0;
  const sMs = startMs + Math.floor(spanSec * fracStart + 0.5) * 1000;
  const eMs = startMs + Math.floor(spanSec * fracEnd + 0.5) * 1000;
  return {
    startsAtIst: formatOffsetIso(sMs, offsetMinutes),
    endsAtIst: formatOffsetIso(eMs, offsetMinutes),
    formatted12h: format12hWindowFromMs(sMs, eMs, offsetMinutes),
  };
}

export function getNokkuNaal(nakshatraCode: number): BilingualText {
  if (!Number.isInteger(nakshatraCode) || nakshatraCode < 1 || nakshatraCode > 27) {
    throw new Error(`Invalid nakshatraCode: ${nakshatraCode}`);
  }
  if (MEL_NOKKU_NAKSHATRAS.has(nakshatraCode)) return { ta: 'மேல் நோக்கு நாள்', en: 'Mel Nokku Naal (Upward)' };
  if (KEEL_NOKKU_NAKSHATRAS.has(nakshatraCode)) return { ta: 'கீழ் நோக்கு நாள்', en: 'Keel Nokku Naal (Downward)' };
  return { ta: 'சம நோக்கு நாள்', en: 'Sama Nokku Naal (Neutral)' };
}

export function getNethiram(nakshatraCode: number): BilingualText {
  if (!Number.isInteger(nakshatraCode) || nakshatraCode < 1 || nakshatraCode > 27) {
    throw new Error(`Invalid nakshatraCode: ${nakshatraCode}`);
  }
  const rem = ((nakshatraCode - 1) % 9) + 1;
  if (rem <= 3) return { ta: 'இரண்டு கண்', en: '2 Eyes (Full Vision)' };
  if (rem <= 6) return { ta: 'ஒரு கண்', en: '1 Eye (Half Vision)' };
  return { ta: 'கண் இல்லை', en: '0 Eyes (Blind Day)' };
}

export function getJeevan(tithiCode: number): BilingualText {
  if (!Number.isInteger(tithiCode) || tithiCode < 1 || tithiCode > 30) {
    throw new Error(`Invalid tithiCode: ${tithiCode}`);
  }
  if (tithiCode >= 27 && tithiCode <= 30) return { ta: 'உயிரற்றவை', en: 'No Life (0 Jeevan)' };
  if (tithiCode === 1 || tithiCode === 8 || tithiCode === 9 || (tithiCode >= 23 && tithiCode <= 26)) {
    return { ta: 'அரை வாழ்க்கை', en: 'Half Life (1/2 Jeevan)' };
  }
  return { ta: 'முழு வாழ்க்கை', en: 'Full Life (1 Jeevan)' };
}

export function getAmritadiYoga(pythonWeekday: number, nakshatraCode: number): { code: number; name: BilingualText } {
  if (AMRITA_YOGA_NAKSHATRAS[pythonWeekday].has(nakshatraCode)) {
    return { code: 1, name: { ta: 'அமிர்த யோகம்', en: 'Amrita Yoga' } };
  }
  if (MARANA_YOGA_NAKSHATRAS[pythonWeekday].has(nakshatraCode)) {
    return { code: 3, name: { ta: 'மரண யோகம்', en: 'Marana Yoga' } };
  }
  return { code: 2, name: { ta: 'சித்த யோகம்', en: 'Siddha Yoga' } };
}

export function computeSunriseSplitAmritadiSegments(
  dateIso: string,
  sunriseIst: string,
  nakshatraSegments: ReadonlyArray<LimbSegment>
): LimbSegment[] {
  const curWd = pythonWeekdayFromDateIso(dateIso);
  const prevWd = (curWd + 6) % 7;
  const srMs = Date.parse(sunriseIst);
  const raw: LimbSegment[] = [];

  for (const seg of nakshatraSegments) {
    const startMs = seg.startsAtIst === null ? null : Date.parse(seg.startsAtIst);
    const endMs = seg.endsAtIst === null ? null : Date.parse(seg.endsAtIst);
    const beforeSr = startMs === null || startMs < srMs;
    const afterSr = endMs === null || endMs > srMs;

    if (beforeSr && afterSr) {
      const y1 = getAmritadiYoga(prevWd, seg.code);
      const y2 = getAmritadiYoga(curWd, seg.code);
      raw.push({ code: y1.code, name: y1.name, startsAtIst: seg.startsAtIst, endsAtIst: sunriseIst });
      raw.push({ code: y2.code, name: y2.name, startsAtIst: sunriseIst, endsAtIst: seg.endsAtIst });
    } else if (beforeSr) {
      const y1 = getAmritadiYoga(prevWd, seg.code);
      raw.push({ code: y1.code, name: y1.name, startsAtIst: seg.startsAtIst, endsAtIst: seg.endsAtIst });
    } else {
      const y2 = getAmritadiYoga(curWd, seg.code);
      raw.push({ code: y2.code, name: y2.name, startsAtIst: seg.startsAtIst, endsAtIst: seg.endsAtIst });
    }
  }

  const merged: LimbSegment[] = [];
  for (const seg of raw) {
    const last = merged[merged.length - 1];
    if (last && last.code === seg.code) {
      merged[merged.length - 1] = {
        code: last.code,
        name: last.name,
        startsAtIst: last.startsAtIst,
        endsAtIst: seg.endsAtIst,
      };
    } else {
      merged.push(seg);
    }
  }
  return merged;
}

export function computeGowriPanchangam(
  pythonWeekday: number,
  sunriseIst: string,
  sunsetIst: string,
  nextSunriseIst: string,
  offsetMinutes = 330
): { daySlots: GowriPanchangamSlot[]; nightSlots: GowriPanchangamSlot[] } {
  const srMs = Date.parse(sunriseIst);
  const ssMs = Date.parse(sunsetIst);
  const nextSrMs = Date.parse(nextSunriseIst);

  const daySlots: GowriPanchangamSlot[] = GOWRI_DAY_SEQS[pythonWeekday].map((code, idx) => {
    const win = interpolateSpan(srMs, ssMs, idx / 8.0, (idx + 1) / 8.0, offsetMinutes);
    const st = GOWRI_STATES[code];
    return {
      slotIndex: idx + 1,
      period: 'DAY',
      code,
      name: { ta: st.ta, en: st.en },
      auspicious: st.auspicious,
      startsAtIst: win.startsAtIst,
      endsAtIst: win.endsAtIst,
      formatted12h: win.formatted12h,
    };
  });

  const nightSlots: GowriPanchangamSlot[] = GOWRI_NIGHT_SEQS[pythonWeekday].map((code, idx) => {
    const win = interpolateSpan(ssMs, nextSrMs, idx / 8.0, (idx + 1) / 8.0, offsetMinutes);
    const st = GOWRI_STATES[code];
    return {
      slotIndex: idx + 1,
      period: 'NIGHT',
      code,
      name: { ta: st.ta, en: st.en },
      auspicious: st.auspicious,
      startsAtIst: win.startsAtIst,
      endsAtIst: win.endsAtIst,
      formatted12h: win.formatted12h,
    };
  });
  return { daySlots, nightSlots };
}

export function computeMuhurtaWindows(
  pythonWeekday: number,
  sunriseIst: string,
  sunsetIst: string,
  offsetMinutes = 330
): { abhijit: TimeWindowResult | null; durmuhurthamWindows: TimeWindowResult[] } {
  const srMs = Date.parse(sunriseIst);
  const ssMs = Date.parse(sunsetIst);

  let abhijit: TimeWindowResult | null = null;
  if (!ABHIJIT_OMITTED_WEEKDAYS.has(pythonWeekday)) {
    const idx0 = ABHIJIT_MUHURTA_SLOT_1BASED - 1;
    abhijit = interpolateSpan(srMs, ssMs, idx0 / DAYTIME_MUHURTA_COUNT, (idx0 + 1) / DAYTIME_MUHURTA_COUNT, offsetMinutes);
  }
  const durmuhurthamWindows = WEEKDAY_TABLE[pythonWeekday].durmuhurthamSlots.map((slot1b) => {
    const idx0 = slot1b - 1;
    return interpolateSpan(srMs, ssMs, idx0 / DAYTIME_MUHURTA_COUNT, (idx0 + 1) / DAYTIME_MUHURTA_COUNT, offsetMinutes);
  });
  return { abhijit, durmuhurthamWindows };
}

export class VakyakaranaDailyTimingsEngine implements DailyTimingsEngine {
  public readonly sunriseSunsetEngine: SunriseSunsetEngine;
  public readonly timezoneOffsetMinutes: number;

  constructor(options?: { sunriseSunsetEngine?: SunriseSunsetEngine; timezoneOffsetMinutes?: number }) {
    this.timezoneOffsetMinutes = options?.timezoneOffsetMinutes ?? 330;
    this.sunriseSunsetEngine =
      options?.sunriseSunsetEngine ??
      new VakyakaranaSunriseSunsetEngine({ timezoneOffsetMinutes: this.timezoneOffsetMinutes });
  }

  computeSolarOnlyTimings(dateIso: string, location: ObserverLocation, sunriseSunset: SunriseSunsetResult) {
    const wd = pythonWeekdayFromDateIso(dateIso);
    const row = WEEKDAY_TABLE[wd];
    const nextSrSs = this.sunriseSunsetEngine.computeSunriseSunset(nextDateIso(dateIso), location);

    const srMs = Date.parse(sunriseSunset.sunriseIst);
    const ssMs = Date.parse(sunriseSunset.sunsetIst);
    const nextSrMs = Date.parse(nextSrSs.sunriseIst);

    const rahuKalamSunriseScaled = interpolateSpan(srMs, ssMs, row.rahuDaySlice / 8.0, (row.rahuDaySlice + 1) / 8.0, this.timezoneOffsetMinutes);
    const yamagandamDaySunriseScaled = interpolateSpan(srMs, ssMs, row.yamaDaySlice / 8.0, (row.yamaDaySlice + 1) / 8.0, this.timezoneOffsetMinutes);
    const yamagandamNightSunriseScaled = interpolateSpan(ssMs, nextSrMs, row.yamaNightSlice / 8.0, (row.yamaNightSlice + 1) / 8.0, this.timezoneOffsetMinutes);
    const kuligaiSunriseScaled = interpolateSpan(srMs, ssMs, row.kuligaiDaySlice / 8.0, (row.kuligaiDaySlice + 1) / 8.0, this.timezoneOffsetMinutes);

    const { daySlots, nightSlots } = computeGowriPanchangam(
      wd,
      sunriseSunset.sunriseIst,
      sunriseSunset.sunsetIst,
      nextSrSs.sunriseIst,
      this.timezoneOffsetMinutes
    );
    const { abhijit, durmuhurthamWindows } = computeMuhurtaWindows(
      wd,
      sunriseSunset.sunriseIst,
      sunriseSunset.sunsetIst,
      this.timezoneOffsetMinutes
    );

    return {
      rahuKalam: fixedEighthWindowStr(row.rahuDaySlice, false),
      yamagandamDay: fixedEighthWindowStr(row.yamaDaySlice, false),
      yamagandamNight: fixedEighthWindowStr(row.yamaNightSlice, true),
      kuligai: fixedEighthWindowStr(row.kuligaiDaySlice, false),
      nallaNeramMorning: row.nallaMorning,
      nallaNeramEvening: row.nallaEvening,
      gowriNallaNeramMorning: row.gowriMorning,
      gowriNallaNeramEvening: row.gowriEvening,
      abhijitMuhurtham: abhijit ? abhijit.formatted12h : null,
      durmuhurtham: durmuhurthamWindows.length > 0 ? durmuhurthamWindows.map((w) => w.formatted12h).join(', ') : null,
      amirthaKalam: null as string | null,
      soolam: row.soolam,
      parigaram: row.parigaram,
      rahuKalamSunriseScaled,
      yamagandamDaySunriseScaled,
      yamagandamNightSunriseScaled,
      kuligaiSunriseScaled,
      abhijitWindow: abhijit,
      durmuhurthamWindows,
      gowriPanchangamDay: daySlots,
      gowriPanchangamNight: nightSlots,
    };
  }

  computeDailyTimings(
    dateIso: string,
    location: ObserverLocation,
    sunriseSunset: SunriseSunsetResult,
    tithi: TithiDayResult,
    nakshatra: NakshatraDayResult
  ): DailyTimingsResult {
    const base = this.computeSolarOnlyTimings(dateIso, location, sunriseSunset);
    const amritadiYogaSegments = computeSunriseSplitAmritadiSegments(
      dateIso,
      sunriseSunset.sunriseIst,
      nakshatra.segments
    );
    return {
      ...base,
      amritadiYogaSegments,
      nethiram: getNethiram(nakshatra.sunriseNakshatraCode),
      jeevan: getJeevan(tithi.sunriseTithiCode),
      nokkuNaal: getNokkuNaal(nakshatra.sunriseNakshatraCode),
    };
  }
}
