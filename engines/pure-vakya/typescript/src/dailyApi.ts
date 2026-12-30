/**
 * Phase C — Unified Pure Traditional Vakya Daily Panchangam API (TypeScript).
 *
 * Key-for-key, value-for-value mirror of `engines/pure-vakya/python/pure_vakya/daily_api.py`.
 * Zero external runtime dependencies — runs identically in Node.js, browser (user-web / admin-web),
 * and offline Capacitor Android builds.
 */

import { VakyakaranaAharganaEngine, decomposeVakyakaranaKhanda } from './ahargana.js';
import { VakyakaranaDailyTimingsEngine } from './dailyTimings.js';
import type { VakyaDataCore } from './dataCore.js';
import {
  VakyakaranaKaranaEngine,
  VakyakaranaNakshatraEngine,
  VakyakaranaTithiEngine,
  VakyakaranaYogaEngine,
} from './limbs.js';
import {
  ChandravakyaTable,
  VakyakaranaLunarEngine,
  computeLunarDhruvaBaseArcsec,
  computeLunarDhruvaBaseDeg,
} from './lunar.js';
import { VakyakaranaNinePlanetEngine, type StarPlanetEvaluator } from './planets.js';
import { VakyakaranaSolarEngine } from './solar.js';
import { VakyakaranaSunriseSunsetEngine } from './sunriseSunset.js';
import { VakyakaranaTamilCalendarEngine } from './tamilCalendar.js';
import {
  PendingVerificationError,
  type BilingualText,
  type GowriPanchangamSlot,
  type KaranaDayResult,
  type LimbSegment,
  type NakshatraDayResult,
  type ObserverLocation,
  type PlanetCode,
  type PlanetPosition,
  type TimeWindowResult,
  type TithiDayResult,
  type YogaDayResult,
} from './types.js';

export const PHASE_C_API_VERSION = '0.7.0-phase-c-unified-api';

export const KNOWN_TIMEZONE_OFFSETS_MIN: Readonly<Record<string, number>> = {
  'Asia/Kolkata': 330,
  'Asia/Calcutta': 330,
  'Asia/Colombo': 330,
  IST: 330,
  UTC: 0,
  'Etc/UTC': 0,
  GMT: 0,
  'Europe/London': 0,
  'Asia/Dubai': 240,
  'Asia/Muscat': 240,
  'Asia/Riyadh': 180,
  'Asia/Singapore': 480,
  'Asia/Kuala_Lumpur': 480,
  'Asia/Hong_Kong': 480,
  'Australia/Sydney': 600,
  'America/New_York': -300,
};

const FIXED_OFFSET_RE = /^([+-])(\d{2}):(\d{2})$/;

export function resolveTimezoneOffsetMinutes(tzName: string, explicitOffsetMinutes?: number): number {
  if (explicitOffsetMinutes !== undefined) {
    if (explicitOffsetMinutes < -720 || explicitOffsetMinutes > 840) {
      throw new Error(`timezoneOffsetMinutes out of range [-720, +840]: ${explicitOffsetMinutes}`);
    }
    return Math.trunc(explicitOffsetMinutes);
  }
  if (tzName in KNOWN_TIMEZONE_OFFSETS_MIN) {
    return KNOWN_TIMEZONE_OFFSETS_MIN[tzName];
  }
  const m = FIXED_OFFSET_RE.exec(tzName.trim());
  if (m) {
    const sign = m[1] === '+' ? 1 : -1;
    return sign * (Number(m[2]) * 60 + Number(m[3]));
  }
  throw new Error(
    `Unsupported timezone '${tzName}'. Pass a supported IANA name (e.g. 'Asia/Kolkata'), '±HH:MM' offset string, or explicit timezoneOffsetMinutes.`
  );
}

export interface DailyPanchangamRequest {
  date: string; // YYYY-MM-DD
  latitude: number;
  longitude: number;
  timezone?: string;
  timezoneOffsetMinutes?: number;
  locationId?: string;
  locationNameEn?: string;
  locationNameTa?: string;
  elevationM?: number;
  dataCore?: VakyaDataCore;
  chandravakyaTable?: ChandravakyaTable;
  starPlanetTables?: Partial<Record<PlanetCode, StarPlanetEvaluator>>;
}

export interface PendingCalculationNotice {
  section: string;
  status: 'PENDING_VERIFICATION';
  requiredTableId: string;
  reason: string;
}

export interface UnifiedDailyPanchangamResponse {
  engineVersion: string;
  calculationMethod: 'PURE_TRADITIONAL_VAKYA';
  overallStatus: 'COMPLETE_VERIFIED' | 'PARTIAL_PENDING_PRIMARY_TABLES';
  request: {
    gregorianDate: string;
    latitude: number;
    longitude: number;
    timezone: string;
    timezoneOffsetMinutes: number;
    locationId: string;
    locationNameEn: string;
    locationNameTa: string;
  };
  ahargana: {
    status: 'VERIFIED';
    jdn: number;
    kaliAharganaInt: number;
    kaliAharganaDays: number;
    khandaInt: number;
    q1_12372: number;
    q2_3031: number;
    q3_248: number;
    chandravakyaIndex: number;
    weekdayIndex: number;
    desantaraMinutes: number;
    desantaraNazhigai: number;
    referenceMeridianDeg: number;
    epochConvention: string;
  };
  sunriseSunset: {
    status: 'VERIFIED';
    sunriseIst: string;
    sunsetIst: string;
    palabhaAngulas: number;
    carantaraMinutes: number;
    carantaraNazhigai: number;
    dinardhaNazhigai: number;
    dayDurationNazhigai: number;
    ayanamsaDeg: number;
    sayanaSunDeg: number;
    solarDeclinationDeg: number;
    udayantaraMinutes: number;
    bhujantaraMinutes: number;
    desantaraMinutes: number;
    localMeridianOffsetMinutes: number;
  };
  tamilCalendar: {
    status: 'VERIFIED';
    gregorianDateIso: string;
    tamilYearIndex: number;
    tamilYear: BilingualText;
    tamilMonthId: number;
    tamilMonth: BilingualText;
    tamilDay: number;
    sankrantiIst: string;
    isMonthStart: boolean;
  };
  solar: {
    status: 'VERIFIED';
    siderealLongitudeDeg: number;
    meanLongitudeDeg: number;
    mandaAnomalyDeg: number;
    mandaphalaDeg: number;
    dailyMotionDeg: number;
    rasiCode: number;
    rasiProgressDeg: number;
    bhujantaraMinutes: number;
    bhujantaraVinazhigai: number;
  };
  lunar: {
    status: 'VERIFIED' | 'PENDING_VERIFICATION';
    dhruvaBaseArcsec: number;
    dhruvaBaseDeg: number;
    chandravakyaIndex: number;
    state: {
      siderealLongitudeDeg: number;
      dailyMotionDeg: number;
      rasiCode: number;
      nakshatraCode: number;
      nakshatraPada: number;
      chandravakyaIndex: number;
      vakyaValueDeg: number;
      bhujantaraSunriseShiftDeg: number;
    } | null;
    pendingReason: string | null;
  };
  limbs: {
    tithi: { status: 'VERIFIED' | 'PENDING_VERIFICATION'; requiredTableId: string; result: TithiDayResult | null; reason?: string };
    nakshatra: { status: 'VERIFIED' | 'PENDING_VERIFICATION'; requiredTableId: string; result: NakshatraDayResult | null; reason?: string };
    yoga: { status: 'VERIFIED' | 'PENDING_VERIFICATION'; requiredTableId: string; result: YogaDayResult | null; reason?: string };
    karana: { status: 'VERIFIED' | 'PENDING_VERIFICATION'; requiredTableId: string; result: KaranaDayResult | null; reason?: string };
  };
  planets: {
    status: 'VERIFIED' | 'PARTIAL_PENDING_PRIMARY_TABLES';
    referenceTimeIst: string;
    verifiedCount: number;
    totalCount: number;
    pendingPlanets: PlanetCode[];
    positions: Partial<Record<PlanetCode, PlanetPosition>>;
  };
  dailyTimings: {
    status: 'VERIFIED';
    lunarIndicatorsStatus: 'VERIFIED' | 'PENDING_VERIFICATION';
    rahuKalam: string;
    yamagandamDay: string;
    yamagandamNight: string;
    kuligai: string;
    nallaNeramMorning: string;
    nallaNeramEvening: string;
    gowriNallaNeramMorning: string;
    gowriNallaNeramEvening: string;
    abhijitMuhurtham: string | null;
    durmuhurtham: string | null;
    amirthaKalam: string | null;
    soolam: BilingualText;
    parigaram: BilingualText;
    rahuKalamSunriseScaled: TimeWindowResult;
    yamagandamDaySunriseScaled: TimeWindowResult;
    yamagandamNightSunriseScaled: TimeWindowResult;
    kuligaiSunriseScaled: TimeWindowResult;
    abhijitWindow: TimeWindowResult | null;
    durmuhurthamWindows: TimeWindowResult[];
    gowriPanchangamDay: GowriPanchangamSlot[];
    gowriPanchangamNight: GowriPanchangamSlot[];
    amritadiYogaSegments: LimbSegment[] | null;
    nethiram: BilingualText | null;
    jeevan: BilingualText | null;
    nokkuNaal: BilingualText | null;
  };
  pendingCalculations: PendingCalculationNotice[];
}

export function calculateDailyPanchangam(req: DailyPanchangamRequest): UnifiedDailyPanchangamResponse {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(req.date)) {
    throw new Error(`Invalid date format (expected YYYY-MM-DD): ${req.date}`);
  }
  if (!(req.latitude > -65.0 && req.latitude < 65.0)) {
    throw new Error(`latitude ${req.latitude} outside traditional Vakya domain (-65, +65)`);
  }
  if (req.longitude < -180.0 || req.longitude > 180.0) {
    throw new Error(`longitude ${req.longitude} outside [-180, +180]`);
  }

  const timezone = req.timezone ?? 'Asia/Kolkata';
  const tzOffsetMin = resolveTimezoneOffsetMinutes(timezone, req.timezoneOffsetMinutes);
  const location: ObserverLocation = {
    locationId: req.locationId ?? 'custom',
    nameEn: req.locationNameEn ?? 'Custom Location',
    nameTa: req.locationNameTa ?? 'தேர்ந்தெடுக்கப்பட்ட இடம்',
    latitude: req.latitude,
    longitude: req.longitude,
    elevationM: req.elevationM ?? 0,
    timezone,
  };

  const ahEng = new VakyakaranaAharganaEngine();
  const solEng = new VakyakaranaSolarEngine();
  const lunEng = new VakyakaranaLunarEngine({
    dataCore: req.dataCore,
    chandravakyaTable: req.chandravakyaTable,
  });
  const srEng = new VakyakaranaSunriseSunsetEngine({
    ahargana: ahEng,
    solar: solEng,
    timezoneOffsetMinutes: tzOffsetMin,
  });
  const tcEng = new VakyakaranaTamilCalendarEngine({
    ahargana: ahEng,
    solar: solEng,
    sunriseSunsetEngine: srEng,
    timezoneOffsetMinutes: tzOffsetMin,
  });
  const dtEng = new VakyakaranaDailyTimingsEngine({
    sunriseSunsetEngine: srEng,
    timezoneOffsetMinutes: tzOffsetMin,
  });
  const plEng = new VakyakaranaNinePlanetEngine({
    ahargana: ahEng,
    solar: solEng,
    lunar: lunEng,
    dataCore: req.dataCore,
    starPlanetTables: req.starPlanetTables,
  });

  const tithiEng = new VakyakaranaTithiEngine(ahEng, solEng, lunEng);
  const nakEng = new VakyakaranaNakshatraEngine(ahEng, solEng, lunEng);
  const yogaEng = new VakyakaranaYogaEngine(ahEng, solEng, lunEng);
  const karanaEng = new VakyakaranaKaranaEngine(ahEng, solEng, lunEng);

  // 1. Sunrise/Sunset + Tamil Calendar
  const srSs = srEng.computeSunriseSunset(req.date, location);
  const tamilCal = tcEng.convertToTamilDate(req.date, location, srSs);

  // 2. Ahargana + Solar at Sunrise
  const ahSr = ahEng.computeAhargana(srSs.sunriseIst, location);
  const solarSr = solEng.computeSolarState(ahSr);

  // 3. Lunar Dhruva Base + gated full Lunar state
  const khSr = decomposeVakyakaranaKhanda(ahSr.kaliAharganaInt);
  const dhruvaBaseArcsec = computeLunarDhruvaBaseArcsec(khSr);
  const dhruvaBaseDeg = computeLunarDhruvaBaseDeg(khSr);

  const pendingCalcs: PendingCalculationNotice[] = [];
  let lunarStatus: 'VERIFIED' | 'PENDING_VERIFICATION' = 'VERIFIED';
  let lunarState: UnifiedDailyPanchangamResponse['lunar']['state'] = null;
  let lunarPendingReason: string | null = null;

  try {
    const lun = lunEng.computeLunarState(ahSr, solarSr);
    lunarState = {
      siderealLongitudeDeg: lun.siderealLongitudeDeg,
      dailyMotionDeg: lun.dailyMotionDeg,
      rasiCode: lun.rasiCode,
      nakshatraCode: lun.nakshatraCode,
      nakshatraPada: lun.nakshatraPada,
      chandravakyaIndex: lun.chandravakyaIndex,
      vakyaValueDeg: lun.vakyaValueDeg,
      bhujantaraSunriseShiftDeg: lun.bhujantaraSunriseShiftDeg,
    };
  } catch (err) {
    if (err instanceof PendingVerificationError) {
      lunarStatus = 'PENDING_VERIFICATION';
      lunarPendingReason = err.reason;
      pendingCalcs.push({
        section: 'lunar',
        status: 'PENDING_VERIFICATION',
        requiredTableId: 'vararuci_chandravakya_248',
        reason: err.reason,
      });
    } else {
      throw err;
    }
  }

  // 4. Limbs (gated on verified 248 Chandravakya table)
  let tithiRes: TithiDayResult | null = null;
  let nakRes: NakshatraDayResult | null = null;

  const evalLimb = <T>(
    section: string,
    fn: () => T
  ): { status: 'VERIFIED' | 'PENDING_VERIFICATION'; requiredTableId: string; result: T | null; reason?: string } => {
    try {
      return { status: 'VERIFIED', requiredTableId: 'vararuci_chandravakya_248', result: fn() };
    } catch (err) {
      if (err instanceof PendingVerificationError) {
        pendingCalcs.push({
          section,
          status: 'PENDING_VERIFICATION',
          requiredTableId: 'vararuci_chandravakya_248',
          reason: err.reason,
        });
        return { status: 'PENDING_VERIFICATION', requiredTableId: 'vararuci_chandravakya_248', result: null, reason: err.reason };
      }
      throw err;
    }
  };

  const tithiOut = evalLimb('limbs.tithi', () => {
    tithiRes = tithiEng.computeDayTithi(req.date, location, srSs);
    return tithiRes;
  });
  const nakOut = evalLimb('limbs.nakshatra', () => {
    nakRes = nakEng.computeDayNakshatra(req.date, location, srSs);
    return nakRes;
  });
  const yogaOut = evalLimb('limbs.yoga', () => yogaEng.computeDayYoga(req.date, location, srSs));
  const karanaOut = evalLimb('limbs.karana', () => karanaEng.computeDayKarana(req.date, location, srSs));

  // 5. Planets (SU, RA, KE always live; MO & 5 star planets gated)
  const planetsRes = plEng.computeVerifiedPlanets(srSs.sunriseIst, location);
  const pendingPlanets = [...(planetsRes.pendingPlanets ?? [])];
  const planetsStatus = pendingPlanets.length === 0 ? 'VERIFIED' : 'PARTIAL_PENDING_PRIMARY_TABLES';
  if (pendingPlanets.length > 0) {
    pendingCalcs.push({
      section: 'planets',
      status: 'PENDING_VERIFICATION',
      requiredTableId: 'vakyakarana_grahavakya_nine_planets',
      reason: `Pending primary Vakya tables for planets: ${pendingPlanets.join(', ')}`,
    });
  }

  // 6. Daily Timings
  let dailyTimings: UnifiedDailyPanchangamResponse['dailyTimings'];
  if (tithiRes !== null && nakRes !== null) {
    const fullDt = dtEng.computeDailyTimings(req.date, location, srSs, tithiRes, nakRes);
    dailyTimings = {
      status: 'VERIFIED',
      lunarIndicatorsStatus: 'VERIFIED',
      rahuKalam: fullDt.rahuKalam,
      yamagandamDay: fullDt.yamagandamDay,
      yamagandamNight: fullDt.yamagandamNight,
      kuligai: fullDt.kuligai,
      nallaNeramMorning: fullDt.nallaNeramMorning,
      nallaNeramEvening: fullDt.nallaNeramEvening,
      gowriNallaNeramMorning: fullDt.gowriNallaNeramMorning,
      gowriNallaNeramEvening: fullDt.gowriNallaNeramEvening,
      abhijitMuhurtham: fullDt.abhijitMuhurtham ?? null,
      durmuhurtham: fullDt.durmuhurtham,
      amirthaKalam: fullDt.amirthaKalam,
      soolam: fullDt.soolam,
      parigaram: fullDt.parigaram,
      rahuKalamSunriseScaled: fullDt.rahuKalamSunriseScaled!,
      yamagandamDaySunriseScaled: fullDt.yamagandamDaySunriseScaled!,
      yamagandamNightSunriseScaled: fullDt.yamagandamNightSunriseScaled!,
      kuligaiSunriseScaled: fullDt.kuligaiSunriseScaled!,
      abhijitWindow: fullDt.abhijitWindow ?? null,
      durmuhurthamWindows: fullDt.durmuhurthamWindows ?? [],
      gowriPanchangamDay: fullDt.gowriPanchangamDay ?? [],
      gowriPanchangamNight: fullDt.gowriPanchangamNight ?? [],
      amritadiYogaSegments: fullDt.amritadiYogaSegments,
      nethiram: fullDt.nethiram,
      jeevan: fullDt.jeevan,
      nokkuNaal: fullDt.nokkuNaal,
    };
  } else {
    const baseDt = dtEng.computeSolarOnlyTimings(req.date, location, srSs);
    dailyTimings = {
      status: 'VERIFIED',
      lunarIndicatorsStatus: 'PENDING_VERIFICATION',
      ...baseDt,
      amritadiYogaSegments: null,
      nethiram: null,
      jeevan: null,
      nokkuNaal: null,
    };
    pendingCalcs.push({
      section: 'dailyTimings.lunarIndicators',
      status: 'PENDING_VERIFICATION',
      requiredTableId: 'vararuci_chandravakya_248',
      reason: 'Amritadi Yoga, Nethiram, Jeevan, and Nokku Naal depend on verified 248 Vararuci Chandravakya Moon.',
    });
  }

  pendingCalcs.push({
    section: 'dailyTimings.amirthaKalam',
    status: 'PENDING_VERIFICATION',
    requiredTableId: 'tamil_traditional_daily_timings',
    reason: 'Nakshatra-based Amirtha Kalam / Varjyam ghati table awaits primary verification.',
  });

  return {
    engineVersion: PHASE_C_API_VERSION,
    calculationMethod: 'PURE_TRADITIONAL_VAKYA',
    overallStatus: pendingCalcs.length === 0 ? 'COMPLETE_VERIFIED' : 'PARTIAL_PENDING_PRIMARY_TABLES',
    request: {
      gregorianDate: req.date,
      latitude: location.latitude,
      longitude: location.longitude,
      timezone,
      timezoneOffsetMinutes: tzOffsetMin,
      locationId: location.locationId,
      locationNameEn: location.nameEn,
      locationNameTa: location.nameTa,
    },
    ahargana: {
      status: 'VERIFIED',
      jdn: ahSr.jdn,
      kaliAharganaInt: ahSr.kaliAharganaInt,
      kaliAharganaDays: ahSr.kaliAharganaDays,
      khandaInt: ahSr.khandaInt,
      q1_12372: ahSr.q1_12372,
      q2_3031: ahSr.q2_3031,
      q3_248: ahSr.q3_248,
      chandravakyaIndex: ahSr.chandravakyaIndex,
      weekdayIndex: ahSr.weekdayIndex,
      desantaraMinutes: ahSr.desantaraMinutes,
      desantaraNazhigai: ahSr.desantaraNazhigai,
      referenceMeridianDeg: ahSr.referenceMeridianDeg,
      epochConvention: ahSr.epochConvention,
    },
    sunriseSunset: {
      status: 'VERIFIED',
      sunriseIst: srSs.sunriseIst,
      sunsetIst: srSs.sunsetIst,
      palabhaAngulas: srSs.palabhaAngulas!,
      carantaraMinutes: srSs.carantaraMinutes,
      carantaraNazhigai: srSs.carantaraNazhigai!,
      dinardhaNazhigai: srSs.dinardhaNazhigai,
      dayDurationNazhigai: srSs.dayDurationNazhigai!,
      ayanamsaDeg: srSs.ayanamsaDeg!,
      sayanaSunDeg: srSs.sayanaSunDeg!,
      solarDeclinationDeg: srSs.solarDeclinationDeg!,
      udayantaraMinutes: srSs.udayantaraMinutes!,
      bhujantaraMinutes: srSs.bhujantaraMinutes,
      desantaraMinutes: srSs.desantaraMinutes,
      localMeridianOffsetMinutes: srSs.localMeridianOffsetMinutes!,
    },
    tamilCalendar: {
      status: 'VERIFIED',
      gregorianDateIso: tamilCal.gregorianDateIso,
      tamilYearIndex: tamilCal.tamilYearIndex,
      tamilYear: tamilCal.tamilYear,
      tamilMonthId: tamilCal.tamilMonthId,
      tamilMonth: tamilCal.tamilMonth,
      tamilDay: tamilCal.tamilDay,
      sankrantiIst: tamilCal.sankrantiIst,
      isMonthStart: tamilCal.isMonthStart,
    },
    solar: {
      status: 'VERIFIED',
      siderealLongitudeDeg: solarSr.siderealLongitudeDeg,
      meanLongitudeDeg: solarSr.meanLongitudeDeg,
      mandaAnomalyDeg: solarSr.mandaAnomalyDeg,
      mandaphalaDeg: solarSr.mandaphalaDeg,
      dailyMotionDeg: solarSr.dailyMotionDeg,
      rasiCode: solarSr.rasiCode,
      rasiProgressDeg: solarSr.rasiProgressDeg,
      bhujantaraMinutes: solarSr.bhujantaraMinutes,
      bhujantaraVinazhigai: solarSr.bhujantaraVinazhigai,
    },
    lunar: {
      status: lunarStatus,
      dhruvaBaseArcsec,
      dhruvaBaseDeg,
      chandravakyaIndex: ahSr.chandravakyaIndex,
      state: lunarState,
      pendingReason: lunarPendingReason,
    },
    limbs: {
      tithi: tithiOut,
      nakshatra: nakOut,
      yoga: yogaOut,
      karana: karanaOut,
    },
    planets: {
      status: planetsStatus,
      referenceTimeIst: planetsRes.referenceTimeIst,
      verifiedCount: Object.keys(planetsRes.positions).length,
      totalCount: 9,
      pendingPlanets,
      positions: planetsRes.positions,
    },
    dailyTimings,
    pendingCalculations: pendingCalcs,
  };
}
