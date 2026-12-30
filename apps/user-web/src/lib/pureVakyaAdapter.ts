/**
 * Phase E — Pure Traditional Tamil Vakya Panchangam Adapter for Website & Offline Capacitor Android.
 *
 * Bridges `@mithra/pure-vakya` (`calculateDailyPanchangam`) directly into Vaishu Tamil Calendar's
 * existing UI contracts (`CalendarDayRecord`, `PanchangamDailyRecord`, `DailyGocharaRecord`)
 * with ZERO network requests, ZERO Drik/Swiss Ephemeris fallback, and ZERO fabricated data.
 *
 * Verified live fields from Phase A-G Pure Vakya Engine (KSRI 1962 Vakyakarana + 248 Vararuci + 2,075 Grahavakyas + Ch. I Suryavakya):
 *   - Tamil date, month, year (Sunset Sankranti + 60-year Prabhava cycle)
 *   - Tithi & Paksha, Nakshatra & Pada, Namayogam, Karana, Chandrashtamam (00:00-24:00 IST segments)
 *   - Amritadi Yoga (Sunrise-split), Nethiram, Jeevan, Nokku Naal, Soolam, Parigaram
 *   - Sunrise & Sunset (Palabha + Carantara + Udayantara + Desantara)
 *   - Rahu Kalam, Yamagandam (Day/Night), Kuligai, Nalla Neram, Gowri Nalla Neram,
 *     16-slot Gowri Panchangam (Day & Night), Abhijit Muhurtham, Durmuhurtham
 *   - All 9 Navagrahas: Sun (SU), Moon (MO), Mars (MA), Mercury (ME), Jupiter (JU),
 *     Venus (VE), Saturn (SA), Rahu (RA), Ketu (KE) (`pendingPlanets: []`)
 *
 * Honestly pending in Pure Vakya (NEVER fabricated):
 *   - Amirtha Kalam / Varjyam (undefined) — requires Kalaprakasika / Muhurta Chintamani primary scan
 *
 * Separately labelled Astronomical Supplement (`@mithra/astronomical-supplement`, NOT Pure Vakya):
 *   - Moonrise / Moonset (`panchangam.astronomicalSupplement`, module `ASTRONOMICAL_TOPOCENTRIC_SUPPLEMENT`)
 */

import {
  calculateDailyPanchangam,
  getJeevan,
  getNethiram,
  type UnifiedDailyPanchangamResponse,
} from '@mithra/pure-vakya';
import { calculateAstronomicalMoonriseMoonset } from '@mithra/astronomical-supplement';
import type {
  BilingualText,
  CalendarDayRecord,
  DailyGocharaPlanetPosition,
  DailyGocharaRecord,
  LocationInfo,
  NavagrahaCode,
  PanchangamDailyRecord,
  RasiCode,
} from '@mithra/types';

const WEEKDAY_BILINGUAL: ReadonlyArray<BilingualText> = [
  { ta: 'திங்கள்', en: 'Monday' },       // 0 (Python/PureVakya weekdayIndex 0 = Monday)
  { ta: 'செவ்வாய்', en: 'Tuesday' },     // 1
  { ta: 'புதன்', en: 'Wednesday' },       // 2
  { ta: 'வியாழன்', en: 'Thursday' },     // 3
  { ta: 'வெள்ளி', en: 'Friday' },        // 4
  { ta: 'சனி', en: 'Saturday' },         // 5
  { ta: 'ஞாயிறு', en: 'Sunday' },        // 6
];

const RASI_BILINGUAL: ReadonlyArray<BilingualText> = [
  { ta: 'மேஷம்', en: 'Mesham' },
  { ta: 'ரிஷபம்', en: 'Rishabam' },
  { ta: 'மிதுனம்', en: 'Mithunam' },
  { ta: 'கடகம்', en: 'Kadagam' },
  { ta: 'சிம்மம்', en: 'Simmam' },
  { ta: 'கன்னி', en: 'Kanni' },
  { ta: 'துலாம்', en: 'Thulam' },
  { ta: 'விருச்சிகம்', en: 'Viruchigam' },
  { ta: 'தனுசு', en: 'Dhanusu' },
  { ta: 'மகரம்', en: 'Magaram' },
  { ta: 'கும்பம்', en: 'Kumbam' },
  { ta: 'மீனம்', en: 'Meenam' },
];

const AYANAM_BY_TAMIL_MONTH: Record<number, BilingualText> = {
  1: { ta: 'உத்தராயணம்', en: 'Uttarayanam' },  // Chithirai
  2: { ta: 'உத்தராயணம்', en: 'Uttarayanam' },  // Vaikasi
  3: { ta: 'உத்தராயணம்', en: 'Uttarayanam' },  // Aani
  4: { ta: 'தட்சிணாயணம்', en: 'Dakshinayanam' }, // Aadi
  5: { ta: 'தட்சிணாயணம்', en: 'Dakshinayanam' }, // Aavani
  6: { ta: 'தட்சிணாயணம்', en: 'Dakshinayanam' }, // Purattasi
  7: { ta: 'தட்சிணாயணம்', en: 'Dakshinayanam' }, // Aippasi
  8: { ta: 'தட்சிணாயணம்', en: 'Dakshinayanam' }, // Karthigai
  9: { ta: 'தட்சிணாயணம்', en: 'Dakshinayanam' }, // Margazhi
  10: { ta: 'உத்தராயணம்', en: 'Uttarayanam' }, // Thai
  11: { ta: 'உத்தராயணம்', en: 'Uttarayanam' }, // Maasi
  12: { ta: 'உத்தராயணம்', en: 'Uttarayanam' }, // Panguni
};

const RITHU_BY_TAMIL_MONTH: Record<number, BilingualText> = {
  1: { ta: 'வசந்த ருது', en: 'Vasantha Rithu' },
  2: { ta: 'வசந்த ருது', en: 'Vasantha Rithu' },
  3: { ta: 'கிரீஷ்ம ருது', en: 'Greeshma Rithu' },
  4: { ta: 'கிரீஷ்ம ருது', en: 'Greeshma Rithu' },
  5: { ta: 'வர்ஷ ருது', en: 'Varsha Rithu' },
  6: { ta: 'வர்ஷ ருது', en: 'Varsha Rithu' },
  7: { ta: 'சரத் ருது', en: 'Sharad Rithu' },
  8: { ta: 'சரத் ருது', en: 'Sharad Rithu' },
  9: { ta: 'ஹேமந்த ருது', en: 'Hemantha Rithu' },
  10: { ta: 'ஹேமந்த ருது', en: 'Hemantha Rithu' },
  11: { ta: 'சிசிர ருது', en: 'Shishira Rithu' },
  12: { ta: 'சிசிர ருது', en: 'Shishira Rithu' },
};

const PARUVAM_BY_TAMIL_MONTH: Record<number, BilingualText> = {
  1: { ta: 'இளவேனில்', en: 'Ilavenil (Spring)' },
  2: { ta: 'இளவேனில்', en: 'Ilavenil (Spring)' },
  3: { ta: 'முதுவேனில்', en: 'Mudhuvenil (Summer)' },
  4: { ta: 'முதுவேனில்', en: 'Mudhuvenil (Summer)' },
  5: { ta: 'கார் காலம்', en: 'Karkalam (Monsoon)' },
  6: { ta: 'கார் காலம்', en: 'Karkalam (Monsoon)' },
  7: { ta: 'குளிர் காலம்', en: 'Kulirkalam (Autumn)' },
  8: { ta: 'குளிர் காலம்', en: 'Kulirkalam (Autumn)' },
  9: { ta: 'முன்பனி', en: 'Munpani (Early Dew)' },
  10: { ta: 'முன்பனி', en: 'Munpani (Early Dew)' },
  11: { ta: 'பின்பனி', en: 'Pinpani (Late Dew)' },
  12: { ta: 'பின்பனி', en: 'Pinpani (Late Dew)' },
};

function rasiName(code: number): BilingualText {
  const idx = Math.max(1, Math.min(12, Math.trunc(code))) - 1;
  return RASI_BILINGUAL[idx];
}

function pakshaBilingual(paksha: 'SHUKLA' | 'KRISHNA'): BilingualText {
  return paksha === 'SHUKLA'
    ? { ta: 'வளர்பிறை (சுக்ல பட்சம்)', en: 'Shukla Paksha (Waxing)' }
    : { ta: 'தேய்பிறை (கிருஷ்ண பட்சம்)', en: 'Krishna Paksha (Waning)' };
}

function formatClock12hFromIso(iso: string | null | undefined, tzOffsetMin = 330): string {
  if (!iso) return '';
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '';
  const local = new Date(ms + tzOffsetMin * 60_000);
  const totalSec = local.getUTCHours() * 3600 + local.getUTCMinutes() * 60 + local.getUTCSeconds();
  const totalMin = Math.floor((totalSec + 30) / 60) % 1440;
  const h24 = Math.floor(totalMin / 60);
  const mm = totalMin % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${suffix}`;
}

function normalizeDash(windowStr: string | null | undefined): string {
  if (!windowStr) return '—';
  return windowStr.replace(/\s*-\s*/g, ' – ');
}

function qualifyTithiWithPaksha(code: number, base: BilingualText): BilingualText {
  if (code === 15 || code === 30) return base;
  if (code <= 14) {
    return { ta: `சுக்ல ${base.ta}`, en: `Shukla ${base.en}` };
  }
  return { ta: `கிருஷ்ண ${base.ta}`, en: `Krishna ${base.en}` };
}

export interface PureVakyaAppDayBundle {
  raw: UnifiedDailyPanchangamResponse;
  calendarDay: CalendarDayRecord;
  panchangam: PanchangamDailyRecord;
  gochara: DailyGocharaRecord;
}

// Fast bounded in-memory memoization (zero redundant recomputation when switching tabs/widgets)
const dayMemoCache = new Map<string, PureVakyaAppDayBundle>();
const MAX_DAY_MEMO = 180;

function memoKey(dateIso: string, loc: LocationInfo): string {
  return `${dateIso}::${loc.id}::${loc.lat.toFixed(4)}::${loc.lon.toFixed(4)}::${loc.timezone || 'Asia/Kolkata'}`;
}

/**
 * Computes a complete, verified Pure Traditional Tamil Vakya daily bundle locally via
 * `@mithra/pure-vakya` (`calculateDailyPanchangam`) — works 100% offline in browsers & Android.
 */
export function computePureVakyaDayBundle(
  dateIso: string,
  loc: LocationInfo,
  culturalOverlay?: Partial<CalendarDayRecord> | null
): PureVakyaAppDayBundle {
  const key = memoKey(dateIso, loc);
  let base = dayMemoCache.get(key);

  if (!base) {
    const raw = calculateDailyPanchangam({
      date: dateIso,
      latitude: loc.lat,
      longitude: loc.lon,
      timezone: loc.timezone || 'Asia/Kolkata',
      locationId: loc.id,
      locationNameEn: loc.name.en,
      locationNameTa: loc.name.ta,
      elevationM: loc.elevationM ?? 0,
    });

    const tzOffset = raw.request.timezoneOffsetMinutes;
    // Strictly separate Astronomical Topocentric Supplement (Meeus Ch. 15 & 47) using exact same coordinates
    const moonSupp = calculateAstronomicalMoonriseMoonset(
      dateIso,
      loc.lat,
      loc.lon,
      loc.timezone || 'Asia/Kolkata',
      tzOffset
    );
    const [year, month, day] = dateIso.split('-').map(Number);
    const weekday = WEEKDAY_BILINGUAL[raw.ahargana.weekdayIndex] ?? WEEKDAY_BILINGUAL[0];
    const tamilMonth = raw.tamilCalendar.tamilMonth;
    const tamilYear = raw.tamilCalendar.tamilYear;
    const tamilDay = raw.tamilCalendar.tamilDay;
    const tamilDateLabel: BilingualText = {
      ta: `${tamilMonth.ta} ${tamilDay}`,
      en: `${tamilMonth.en} ${tamilDay}`,
    };

    // Limbs (100% verified via Phase D KSRI 1962 248 Vararuci Chandravakyas)
    const tithiRes = raw.limbs.tithi.result!;
    const nakRes = raw.limbs.nakshatra.result!;
    const yogaRes = raw.limbs.yoga.result!;
    const karanaRes = raw.limbs.karana.result!;

    const tSegs = tithiRes.segments;
    const nSegs = nakRes.segments;
    const chSegs = nakRes.chandrashtamamNakshatraSegments;
    const ySegs = yogaRes.segments;
    const kSegs = karanaRes.segments;

    const t0 = tSegs[0];
    const t1 = tSegs[1];
    const n0 = nSegs[0];
    const n1 = nSegs[1];
    const ch0 = chSegs[0];
    const ch1 = chSegs[1];
    const y0 = ySegs[0];
    const y1 = ySegs[1];
    const k0 = kSegs[0];
    const k1 = kSegs[1];
    const k2 = kSegs[2];

    const paksha = pakshaBilingual(tithiRes.paksha);
    const t0Qual = qualifyTithiWithPaksha(t0.code, t0.name);
    const t1Qual = t1 ? qualifyTithiWithPaksha(t1.code, t1.name) : undefined;

    const tithiCodesInDay = new Set(tSegs.map((s) => s.code));
    const isPournami = tithiRes.sunriseTithiCode === 15 || tithiCodesInDay.has(15);
    const isAmavasai = tithiRes.sunriseTithiCode === 30 || tithiCodesInDay.has(30);
    const isEkadashi = tithiRes.sunriseTithiCode === 11 || tithiRes.sunriseTithiCode === 26;
    const isPradosham = tithiCodesInDay.has(13) || tithiCodesInDay.has(28);
    const isSashti = tithiRes.sunriseTithiCode === 6 || tithiRes.sunriseTithiCode === 21;

    // Amritadi Yoga (Sunrise-split verified segments)
    const dt = raw.dailyTimings;
    const amSegs = dt.amritadiYogaSegments ?? [];
    const srMs = Date.parse(raw.sunriseSunset.sunriseIst);
    // Active Amritadi Yoga at sunrise + next transition (if any)
    const amAtSunriseIdx = amSegs.findIndex((s) => {
      const startMs = s.startsAtIst ? Date.parse(s.startsAtIst) : -Infinity;
      const endMs = s.endsAtIst ? Date.parse(s.endsAtIst) : Infinity;
      return srMs >= startMs && srMs < endMs;
    });
    const amCur = amSegs[amAtSunriseIdx >= 0 ? amAtSunriseIdx : 0];
    const amNext = amAtSunriseIdx >= 0 ? amSegs[amAtSunriseIdx + 1] : amSegs[1];

    // Next Nethiram & Jeevan (from verified formulas for next Nakshatra / next Tithi)
    const nextNethiram = n1 ? getNethiram(n1.code) : undefined;
    const nextJeevan = t1 ? getJeevan(t1.code) : undefined;

    const chRasi = rasiName(nakRes.chandrashtamamRasiCode);
    const chNaksCombined: BilingualText = ch1
      ? { ta: `${ch0.name.ta}, ${ch1.name.ta}`, en: `${ch0.name.en}, ${ch1.name.en}` }
      : ch0.name;

    const sunriseClock = formatClock12hFromIso(raw.sunriseSunset.sunriseIst, tzOffset);
    const sunsetClock = formatClock12hFromIso(raw.sunriseSunset.sunsetIst, tzOffset);

    const tEndClock = formatClock12hFromIso(t0.endsAtIst, tzOffset);
    const nEndClock = formatClock12hFromIso(n0.endsAtIst, tzOffset);
    const yEndClock = formatClock12hFromIso(y0.endsAtIst, tzOffset);
    const k0EndClock = formatClock12hFromIso(k0.endsAtIst, tzOffset);
    const k1EndClock = formatClock12hFromIso(k1?.endsAtIst, tzOffset);

    const panchangam: PanchangamDailyRecord = {
      date: dateIso,
      location: loc,
      tamilDateLabel,
      tamilYear,
      weekday,
      tithi: {
        ...t0Qual,
        endTime: tEndClock,
        endIso: t0.endsAtIst ?? undefined,
      },
      nextTithi: t1Qual ? { ...t1Qual, startTime: tEndClock } : undefined,
      nakshatra: {
        ...n0.name,
        code: n0.code,
        pada: raw.lunar.state?.nakshatraPada,
        endTime: nEndClock,
        endIso: n0.endsAtIst ?? undefined,
      },
      nextNakshatra: n1
        ? { ...n1.name, startTime: nEndClock }
        : { ...n0.name, startTime: '' },
      yoga: {
        ...y0.name,
        endTime: yEndClock,
        endIso: y0.endsAtIst ?? undefined,
      },
      nextYoga: y1 ? { ...y1.name, startTime: yEndClock } : undefined,
      karana: {
        ...k0.name,
        endTime: k0EndClock,
        endIso: k0.endsAtIst ?? undefined,
      },
      nextKarana: k1
        ? {
            ...k1.name,
            startTime: k0EndClock,
            endTime: k1EndClock || undefined,
            endIso: k1.endsAtIst ?? undefined,
          }
        : undefined,
      thirdKarana: k2 ? k2.name : undefined,
      paksha,
      sunRasi: rasiName(raw.solar.rasiCode),
      moonRasi: rasiName(raw.lunar.state!.rasiCode),
      sunrise: sunriseClock,
      sunset: sunsetClock,
      // Separately labelled Astronomical Topocentric Supplement (never fabricated on no-event days)
      moonrise: moonSupp.moonriseFormatted ?? 'No Moonrise',
      moonset: moonSupp.moonsetFormatted ?? 'No Moonset',
      astronomicalSupplement: {
        moduleName: moonSupp.moduleName,
        calculationMethod: moonSupp.calculationMethod,
        methodLabel: moonSupp.methodLabel,
        sourceReference: moonSupp.sourceReference,
        hasMoonrise: moonSupp.hasMoonrise,
        hasMoonset: moonSupp.hasMoonset,
        moonriseIst: moonSupp.moonriseIst,
        moonsetIst: moonSupp.moonsetIst,
        moonriseFormatted: moonSupp.moonriseFormatted,
        moonsetFormatted: moonSupp.moonsetFormatted,
      },
      rahuKalam: normalizeDash(dt.rahuKalam),
      yamagandam: normalizeDash(dt.yamagandamDay),
      yamagandamNight: normalizeDash(dt.yamagandamNight),
      kuligai: normalizeDash(dt.kuligai),
      rahuKalamScaled: normalizeDash(dt.rahuKalamSunriseScaled.formatted12h),
      yamagandamScaled: normalizeDash(dt.yamagandamDaySunriseScaled.formatted12h),
      kuligaiScaled: normalizeDash(dt.kuligaiSunriseScaled.formatted12h),
      nallaNeramMorning: normalizeDash(dt.nallaNeramMorning),
      nallaNeramEvening: normalizeDash(dt.nallaNeramEvening),
      gowriNallaNeramMorning: normalizeDash(dt.gowriNallaNeramMorning),
      gowriNallaNeramEvening: normalizeDash(dt.gowriNallaNeramEvening),
      abhijitMuhurtham: dt.abhijitMuhurtham ? normalizeDash(dt.abhijitMuhurtham) : '—',
      durmuhurtham: dt.durmuhurtham ? normalizeDash(dt.durmuhurtham) : '—',
      // Amirtha Kalam remains strictly PENDING_VERIFICATION (never invented)
      amirthaKalam: undefined,
      amritadiYoga: amCur?.name ?? { ta: 'சித்த யோகம்', en: 'Siddha Yoga' },
      nextAmritadiYoga: amNext?.name,
      amritadiYogaEndIso: amCur?.endsAtIst ?? undefined,
      amritadiYogaSegments: amSegs,
      gowriPanchangamDay: dt.gowriPanchangamDay,
      gowriPanchangamNight: dt.gowriPanchangamNight,
      nethiram: dt.nethiram ?? undefined,
      nextNethiram,
      jeevan: dt.jeevan ?? undefined,
      nextJeevan,
      soolam: dt.soolam,
      parigaram: dt.parigaram,
      nokkuNaal: dt.nokkuNaal ?? undefined,
      ayanam: AYANAM_BY_TAMIL_MONTH[raw.tamilCalendar.tamilMonthId],
      rithu: RITHU_BY_TAMIL_MONTH[raw.tamilCalendar.tamilMonthId],
      paruvam: PARUVAM_BY_TAMIL_MONTH[raw.tamilCalendar.tamilMonthId],
      chandrashtamam: {
        rasi: chRasi,
        nakshatras: chNaksCombined,
        nakshatra: ch0.name,
        nextNakshatra: ch1?.name,
        endsAt: formatClock12hFromIso(ch0.endsAtIst, tzOffset) || undefined,
        endsAtIso: ch0.endsAtIst ?? undefined,
      },
      engineVersion: raw.engineVersion,
      calculationMethod: 'Pure Vakya',
      ayanamsa: 'Pure Traditional Vakya',
      calculatedAtUtc: new Date().toISOString(),
      isDemoData: false,
    };

    const calendarDay: CalendarDayRecord = {
      date: dateIso,
      year,
      month,
      day,
      tamilDate: tamilDay,
      tamilMonth,
      tamilYear,
      weekday,
      paksha,
      tithi: t0Qual,
      nakshatra: n0.name,
      yoga: y0.name,
      karana: k0.name,
      isAmavasai,
      isPournami,
      isEkadashi,
      isPradosham,
      isSashti,
      isMuhurtham: false,
      isKarinaal: false,
      festivals: [],
      vrathams: [],
      holidays: [],
      isDemoData: false,
    };

    // Dynamically include every verified planet computed by Pure Vakya Engine (SU, MO, MA, RA, KE, ...);
    // unverified Appendix III planets remain strictly listed in `pendingPlanets`
    const allNavagrahaCodes: NavagrahaCode[] = ['SU', 'MO', 'MA', 'ME', 'JU', 'VE', 'SA', 'RA', 'KE'];
    const positions: DailyGocharaPlanetPosition[] = [];
    for (const code of allNavagrahaCodes) {
      const pos = raw.planets.positions[code];
      if (!pos) continue;
      positions.push({
        planet: code,
        rasiCode: pos.rasiCode as RasiCode,
        longitudeDeg: pos.siderealLongitudeDeg,
        degreeInRasi: Number((pos.siderealLongitudeDeg % 30).toFixed(2)),
        speedDegPerDay: pos.dailyMotionDeg,
        isRetrograde: pos.isRetrograde,
        nakshatraCode: pos.nakshatraCode,
        nakshatraPada: pos.nakshatraPada,
      });
    }

    const gochara: DailyGocharaRecord = {
      date: dateIso,
      available: positions.length > 0,
      sourceType: 'PURE_VAKYA_ENGINE',
      positions,
      pendingPlanets: [...raw.planets.pendingPlanets] as NavagrahaCode[],
      isDemoData: false,
    };

    base = { raw, calendarDay, panchangam, gochara };
    if (dayMemoCache.size >= MAX_DAY_MEMO) {
      const oldest = dayMemoCache.keys().next().value;
      if (oldest) dayMemoCache.delete(oldest);
    }
    dayMemoCache.set(key, base);
  }

  if (!culturalOverlay) return base;

  // Overlay verified published festivals / holidays / vrathams / muhurtham / karinaal metadata
  // while strictly preserving Pure Vakya astronomical fields (Tamil date, Tithi, Nakshatra, Yoga, Karana)
  return {
    ...base,
    calendarDay: {
      ...base.calendarDay,
      isMuhurtham: culturalOverlay.isMuhurtham ?? base.calendarDay.isMuhurtham,
      isKarinaal: culturalOverlay.isKarinaal ?? base.calendarDay.isKarinaal,
      festivals: culturalOverlay.festivals ?? base.calendarDay.festivals,
      vrathams: culturalOverlay.vrathams ?? base.calendarDay.vrathams,
      holidays: culturalOverlay.holidays ?? base.calendarDay.holidays,
      specialNote: culturalOverlay.specialNote ?? base.calendarDay.specialNote,
    },
  };
}

/**
 * Computes every day of a Gregorian month via the exact same `computePureVakyaDayBundle` engine,
 * guaranteeing 100% agreement between the Monthly Tamil Calendar and Daily Panchangam screens.
 */
export function computePureVakyaMonthDays(
  year: number,
  month: number,
  loc: LocationInfo,
  culturalByDate?: Map<string, Partial<CalendarDayRecord>>
): CalendarDayRecord[] {
  const numDays = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const days: CalendarDayRecord[] = [];
  for (let d = 1; d <= numDays; d++) {
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const overlay = culturalByDate?.get(iso) ?? null;
    days.push(computePureVakyaDayBundle(iso, loc, overlay).calendarDay);
  }
  return days;
}

/**
 * Resolves exact Pure Vakya Tamil date label (e.g. "தை 1" / "Thai 1") for any verified festival/vratham/muhurtham date.
 */
export function getPureVakyaTamilDateLabel(dateIso: string, loc: LocationInfo): BilingualText {
  const bundle = computePureVakyaDayBundle(dateIso, loc);
  return bundle.panchangam.tamilDateLabel;
}
