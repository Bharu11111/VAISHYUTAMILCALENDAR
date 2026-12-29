/**
 * Component 11: Traditional Tamil Calendar Conversion Engine (TypeScript — Phase B4 VERIFIED).
 *
 * Bit-for-bit mathematical mirror of `engines/pure-vakya/python/pure_vakya/tamil_calendar.py`.
 * Implements the verified Tamil Astamaya (Sunset Sankranti) Rule and 60-year Prabhava Samvatsara cycle.
 */

import { VakyakaranaAharganaEngine, gregorianToJdn } from './ahargana.js';
import type { AharganaEngine, SunriseSunsetEngine, TamilCalendarEngine } from './engines.js';
import { MEAN_SOLAR_DAILY_MOTION_DEG, VakyakaranaSolarEngine } from './solar.js';
import {
  VakyakaranaSunriseSunsetEngine,
  formatOffsetIsoWithMs,
} from './sunriseSunset.js';
import type {
  BilingualText,
  ObserverLocation,
  SunriseSunsetResult,
  TamilCalendarDateResult,
} from './types.js';

export const TAMIL_SAMVATSARA_PRABHAVA_ANCHOR_YEAR = 1987;

export const TAMIL_SOLAR_MONTH_NAMES_BILINGUAL: ReadonlyArray<readonly [string, string]> = [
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

export const TAMIL_SAMVATSARAS_60: ReadonlyArray<readonly [string, string]> = [
  ['பிரபவ', 'Prabhava'], ['விபவ', 'Vibhava'], ['சுக்ல', 'Sukla'], ['பிரமோதூத', 'Pramodoota'],
  ['பிரஜோற்பத்தி', 'Prajothpatti'], ['ஆங்கீரச', 'Angirasa'], ['ஸ்ரீமுக', 'Srimukha'], ['பவ', 'Bhava'],
  ['யுவ', 'Yuva'], ['தாது', 'Dhatu'], ['ஈஸ்வர', 'Eswara'], ['வெகுதானிய', 'Bahudhanya'],
  ['பிரமாதி', 'Pramathi'], ['விக்ரம', 'Vikrama'], ['விஷு', 'Vishu'], ['சித்திரபானு', 'Chitrabhanu'],
  ['சுபானு', 'Subhanu'], ['தாரண', 'Tharana'], ['பார்த்திப', 'Parthiba'], ['விய', 'Viya'],
  ['சர்வஜித்', 'Sarvajith'], ['சர்வதாரி', 'Sarvadhari'], ['விரோதி', 'Virodhi'], ['விக்ருதி', 'Vikruthi'],
  ['கர', 'Kara'], ['நந்தன', 'Nandana'], ['விஜய', 'Vijaya'], ['ஜய', 'Jaya'],
  ['மன்மத', 'Manmatha'], ['துன்முகி', 'Dhunmuki'], ['ஹேவிளம்பி', 'Hevilambi'], ['விளம்பி', 'Vilambi'],
  ['விகாரி', 'Vikari'], ['சார்வரி', 'Sarvari'], ['பிலவ', 'Plava'], ['சுபகிருது', 'Subhakrithu'],
  ['சோபகிருது', 'Sobhakrithu'], ['குரோதி', 'Krodhi'], ['விசுவாவசு', 'Viswavasu'], ['பராபவ', 'Parabhava'],
  ['பிலவங்க', 'Plavanga'], ['கீலக', 'Keelaka'], ['சௌமிய', 'Saumya'], ['சாதாரண', 'Sadharana'],
  ['விரோதிகிருது', 'Virodhikrithu'], ['பரிதாபி', 'Parithabi'], ['பிரமாதீச', 'Pramadeecha'], ['ஆனந்த', 'Ananda'],
  ['ராக்ஷஸ', 'Rakshasa'], ['நள', 'Nala'], ['பிங்கள', 'Pingala'], ['காளயுக்தி', 'Kalayukthi'],
  ['சித்தார்த்தி', 'Siddharthi'], ['ரௌத்ரி', 'Raudri'], ['துன்மதி', 'Dunmathi'], ['துந்துபி', 'Dundubhi'],
  ['ருத்ரோத்காரி', 'Rudhrodhgari'], ['ரக்தாக்ஷி', 'Raktakshi'], ['குரோதன', 'Krodhana'], ['அக்ஷய', 'Akshaya'],
];

export function getTamilSamvatsara(chithiraiStartYear: number): {
  tamilYearIndex: number;
  tamilYear: BilingualText;
} {
  const idx = (((chithiraiStartYear - TAMIL_SAMVATSARA_PRABHAVA_ANCHOR_YEAR) % 60) + 60) % 60;
  const [ta, en] = TAMIL_SAMVATSARAS_60[idx];
  return { tamilYearIndex: idx + 1, tamilYear: { ta, en } };
}

export function getTamilMonthBilingual(monthId: number): BilingualText {
  if (!Number.isInteger(monthId) || monthId < 1 || monthId > 12) {
    throw new Error(`Invalid Tamil monthId: ${monthId}`);
  }
  const [en, ta] = TAMIL_SOLAR_MONTH_NAMES_BILINGUAL[monthId - 1];
  return { ta, en };
}

function parseYmd(dateIso: string): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!m) throw new Error(`Invalid dateIso: ${dateIso}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function addDaysYmd(dateIso: string, deltaDays: number): string {
  const [y, mo, d] = parseYmd(dateIso);
  const dt = new Date(Date.UTC(y, mo - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function diffDaysYmd(aIso: string, bIso: string): number {
  const [ay, am, ad] = parseYmd(aIso);
  const [by, bm, bd] = parseYmd(bIso);
  return gregorianToJdn(ay, am, ad) - gregorianToJdn(by, bm, bd);
}

function localCivilDateFromUnixMs(unixMs: number, offsetMinutes: number): string {
  const local = new Date(unixMs + offsetMinutes * 60_000);
  const yy = local.getUTCFullYear();
  const mm = String(local.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(local.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export class VakyakaranaTamilCalendarEngine implements TamilCalendarEngine {
  public readonly ahargana: AharganaEngine;
  public readonly solar: VakyakaranaSolarEngine;
  public readonly sunriseSunsetEngine: SunriseSunsetEngine;
  public readonly timezoneOffsetMinutes: number;

  constructor(options?: {
    ahargana?: AharganaEngine;
    solar?: VakyakaranaSolarEngine;
    sunriseSunsetEngine?: SunriseSunsetEngine;
    timezoneOffsetMinutes?: number;
  }) {
    this.ahargana = options?.ahargana ?? new VakyakaranaAharganaEngine();
    this.solar = options?.solar ?? new VakyakaranaSolarEngine();
    this.timezoneOffsetMinutes = options?.timezoneOffsetMinutes ?? 330;
    this.sunriseSunsetEngine =
      options?.sunriseSunsetEngine ??
      new VakyakaranaSunriseSunsetEngine({
        ahargana: this.ahargana,
        solar: this.solar,
        timezoneOffsetMinutes: this.timezoneOffsetMinutes,
      });
  }

  private resolveMonthStart(
    approxMs: number,
    rasiCode: number,
    location: ObserverLocation
  ): { monthStartDateIso: string; sankrantiLocalMs: number; sankrantiLocalIso: string } {
    const approxIso = formatOffsetIsoWithMs(approxMs, this.timezoneOffsetMinutes);
    const approxSnap = this.ahargana.computeAhargana(approxIso, location);
    const sank = this.solar.findSankranti(approxSnap, rasiCode);
    const sankMs = Date.parse(sank.sankrantiUtcIso);
    const sankrantiLocalIso = formatOffsetIsoWithMs(sankMs, this.timezoneOffsetMinutes);
    const sankCivilDate = localCivilDateFromUnixMs(sankMs, this.timezoneOffsetMinutes);

    const sankDaySrSs = this.sunriseSunsetEngine.computeSunriseSunset(sankCivilDate, location);
    const sankDaySunsetMs = Date.parse(sankDaySrSs.sunsetIst);
    const monthStartDateIso = sankMs <= sankDaySunsetMs ? sankCivilDate : addDaysYmd(sankCivilDate, 1);

    return { monthStartDateIso, sankrantiLocalMs: sankMs, sankrantiLocalIso };
  }

  convertToTamilDate(
    dateIso: string,
    location: ObserverLocation,
    sunriseSunset: SunriseSunsetResult
  ): TamilCalendarDateResult {
    const sunsetMs = Date.parse(sunriseSunset.sunsetIst);
    const snapSs = this.ahargana.computeAhargana(sunriseSunset.sunsetIst, location);
    const solSs = this.solar.computeSolarState(snapSs);

    let monthId = solSs.rasiCode;
    const approxSankMs = sunsetMs - (solSs.rasiProgressDeg / MEAN_SOLAR_DAILY_MOTION_DEG) * 86_400_000;
    let resolved = this.resolveMonthStart(approxSankMs, monthId, location);

    if (diffDaysYmd(dateIso, resolved.monthStartDateIso) < 0) {
      monthId = ((monthId - 2 + 12) % 12) + 1;
      resolved = this.resolveMonthStart(approxSankMs - 30.0 * 86_400_000, monthId, location);
    } else {
      const nextMonthId = (monthId % 12) + 1;
      const daysToNext = (30.0 - solSs.rasiProgressDeg) / MEAN_SOLAR_DAILY_MOTION_DEG;
      if (daysToNext < 1.5) {
        const nextResolved = this.resolveMonthStart(sunsetMs + daysToNext * 86_400_000, nextMonthId, location);
        if (diffDaysYmd(dateIso, nextResolved.monthStartDateIso) >= 0) {
          monthId = nextMonthId;
          resolved = nextResolved;
        }
      }
    }

    const tamilDay = diffDaysYmd(dateIso, resolved.monthStartDateIso) + 1;
    const [startYear] = parseYmd(resolved.monthStartDateIso);
    const chithiraiYear = monthId <= 9 ? startYear : startYear - 1;
    const { tamilYearIndex, tamilYear } = getTamilSamvatsara(chithiraiYear);

    return {
      gregorianDateIso: dateIso,
      tamilYearIndex,
      tamilYear,
      tamilMonthId: monthId,
      tamilMonth: getTamilMonthBilingual(monthId),
      tamilDay,
      sankrantiIst: resolved.sankrantiLocalIso,
      isMonthStart: tamilDay === 1,
    };
  }
}
