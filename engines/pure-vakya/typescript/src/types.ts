/**
 * Canonical TypeScript domain types, provenance records, and strict verification
 * exceptions mirroring `engines/pure-vakya/python/pure_vakya/types.py`.
 */

export type VerificationStatus =
  | 'PENDING_VERIFICATION'
  | 'TRANSCRIBED_UNVERIFIED'
  | 'CHECKSUM_VERIFIED'
  | 'INDEPENDENTLY_CONFIRMED';

export type CalendarSystem = 'GREGORIAN' | 'JULIAN';
export type EpochConvention = 'AUDAYIKA' | 'ARDHARATRIKA';

export class PendingVerificationError extends Error {
  public readonly component: string;
  public readonly reason: string;

  constructor(component: string, reason: string) {
    super(`[${component}] PENDING_VERIFICATION: ${reason}`);
    this.name = 'PendingVerificationError';
    this.component = component;
    this.reason = reason;
  }
}

export interface IndependentTranscriptionConfirmation {
  confirmed: boolean;
  primaryTranscriber: string | null;
  independentVerifier: string | null;
  verifiedAtUtc: string | null;
  checksumPassed: boolean;
  notes: string;
}

export interface ProvenanceRecord {
  sourceReference: string;
  edition: string;
  pageNumber: string;
  verificationStatus: VerificationStatus;
  independentTranscriptionConfirmation: IndependentTranscriptionConfirmation;
}

export interface ObserverLocation {
  locationId: string;
  nameEn: string;
  nameTa: string;
  latitude: number;
  longitude: number;
  elevationM?: number;
  timezone?: string;
}

export interface BilingualText {
  ta: string;
  en: string;
}

export interface AharganaSnapshot {
  civilDateIso: string;
  localTimeIso: string;
  kaliAharganaDays: number;
  khandaRemainderDays: number;
  q1_12372: number;
  q2_3031: number;
  q3_248: number;
  chandravakyaIndex: number;
  desantaraMinutes: number;
  jdn: number;
  kaliAharganaInt: number;
  khandaInt: number;
  desantaraNazhigai: number;
  weekdayIndex: number;
  calendarSystem: CalendarSystem;
  epochConvention: EpochConvention;
  referenceMeridianDeg: number;
}

export interface SolarState {
  siderealLongitudeDeg: number;
  dailyMotionDeg: number;
  rasiCode: number;
  bhujantaraMinutes: number;
  meanLongitudeDeg: number;
  mandaAnomalyDeg: number;
  mandaphalaDeg: number;
  bhujantaraVinazhigai: number;
  bhujantaraDays: number;
  rasiProgressDeg: number;
}

export interface RasiSolarDuration {
  rasiCode: number;
  tamilMonthEn: string;
  tamilMonthTa: string;
  durationDays: number;
  days: number;
  nazhigai: number;
  vinazhigai: number;
  entryBhujantaraVinazhigai: number;
}

export interface SolarSankrantiResult {
  rasiCode: number;
  targetLongitudeDeg: number;
  sankrantiKaliAharganaDays: number;
  sankrantiJdUtc: number;
  sankrantiUtcIso: string;
}

export interface ChandravakyaEntry {
  index: number;
  rasi: number;
  degrees: number;
  minutes: number;
  decimalDegrees: number;
  katapayadiPhraseIast?: string;
}

export interface LunarState {
  siderealLongitudeDeg: number;
  dailyMotionDeg: number;
  rasiCode: number;
  nakshatraCode: number;
  chandravakyaIndex: number;
  nakshatraPada: number;
  dhruvaBaseDeg: number;
  vakyaValueDeg: number;
  bhujantaraSunriseShiftDeg: number;
  interpolationFractionDays: number;
  rasiProgressDeg: number;
  nakshatraProgressDeg: number;
}

export interface InstantLimbSnapshot {
  tithiCode: number;
  tithiPaksha: 'SHUKLA' | 'KRISHNA';
  tithiProgressDeg: number;
  nakshatraCode: number;
  nakshatraPada: number;
  nakshatraProgressDeg: number;
  chandrashtamamNakshatraCode: number;
  yogaCode: number;
  yogaProgressDeg: number;
  karanaSlotIndex: number;
  karanaCode: number;
  karanaProgressDeg: number;
}

export interface LimbSegment {
  code: number;
  name: BilingualText;
  startsAtIst: string | null;
  endsAtIst: string | null;
}

export interface TithiDayResult {
  sunriseTithiCode: number;
  paksha: 'SHUKLA' | 'KRISHNA';
  segments: LimbSegment[];
}

export interface NakshatraDayResult {
  sunriseNakshatraCode: number;
  segments: LimbSegment[];
  chandrashtamamNakshatraSegments: LimbSegment[];
  chandrashtamamRasiCode: number;
}

export interface YogaDayResult {
  sunriseYogaCode: number;
  segments: LimbSegment[];
}

export interface KaranaDayResult {
  sunriseKaranaCode: number;
  segments: LimbSegment[];
}

export type PlanetCode = 'SU' | 'MO' | 'MA' | 'ME' | 'JU' | 'VE' | 'SA' | 'RA' | 'KE';

export interface PlanetPosition {
  planetCode: PlanetCode;
  siderealLongitudeDeg: number;
  rasiCode: number;
  nakshatraCode: number;
  nakshatraPada: number;
  isRetrograde: boolean;
  sourceTableId: string;
  dailyMotionDeg?: number;
}

export interface PlanetaryTransitResult {
  planetCode: PlanetCode;
  targetRasiCode: number;
  targetLongitudeDeg: number;
  transitKaliAharganaDays: number;
  transitJdUtc: number;
  transitUtcIso: string;
  isRetrograde: boolean;
}

export interface GrahavakyaEntry {
  index: number;
  elapsedDays: number;
  siderealLongitudeDeg: number;
  isRetrograde?: boolean;
}

export interface NinePlanetDayResult {
  referenceTimeIst: string;
  positions: Partial<Record<PlanetCode, PlanetPosition>>;
  pendingPlanets?: readonly PlanetCode[];
}

export interface SunriseSunsetResult {
  sunriseIst: string;
  sunsetIst: string;
  dinardhaNazhigai: number;
  carantaraMinutes: number;
  bhujantaraMinutes: number;
  desantaraMinutes: number;
  palabhaAngulas?: number;
  ayanamsaDeg?: number;
  sayanaSunDeg?: number;
  solarDeclinationDeg?: number;
  carantaraNazhigai?: number;
  carakhandasVinazhigai?: readonly [number, number, number];
  udayantaraMinutes?: number;
  localMeridianOffsetMinutes?: number;
  dayDurationNazhigai?: number;
}

export interface TamilCalendarDateResult {
  gregorianDateIso: string;
  tamilYearIndex: number;
  tamilYear: BilingualText;
  tamilMonthId: number;
  tamilMonth: BilingualText;
  tamilDay: number;
  sankrantiIst: string;
  isMonthStart: boolean;
}

export interface TimeWindowResult {
  startsAtIst: string;
  endsAtIst: string;
  formatted12h: string;
}

export interface GowriPanchangamSlot {
  slotIndex: number;
  period: 'DAY' | 'NIGHT';
  code: string;
  name: BilingualText;
  auspicious: boolean;
  startsAtIst: string;
  endsAtIst: string;
  formatted12h: string;
}

export interface DailyTimingsResult {
  rahuKalam: string;
  yamagandamDay: string;
  yamagandamNight: string;
  kuligai: string;
  nallaNeramMorning: string;
  nallaNeramEvening: string;
  gowriNallaNeramMorning: string;
  gowriNallaNeramEvening: string;
  amirthaKalam: string | null;
  durmuhurtham: string | null;
  amritadiYogaSegments: LimbSegment[];
  nethiram: BilingualText;
  jeevan: BilingualText;
  soolam: BilingualText;
  parigaram: BilingualText;
  nokkuNaal: BilingualText;
  abhijitMuhurtham?: string | null;
  rahuKalamSunriseScaled?: TimeWindowResult | null;
  yamagandamDaySunriseScaled?: TimeWindowResult | null;
  yamagandamNightSunriseScaled?: TimeWindowResult | null;
  kuligaiSunriseScaled?: TimeWindowResult | null;
  abhijitWindow?: TimeWindowResult | null;
  durmuhurthamWindows?: TimeWindowResult[];
  gowriPanchangamDay?: GowriPanchangamSlot[];
  gowriPanchangamNight?: GowriPanchangamSlot[];
}

export interface ValidationIssue {
  severity: 'ERROR' | 'WARNING' | 'INFO';
  component: string;
  code: string;
  message: string;
}

export interface ValidationReport {
  passed: boolean;
  checkedAtUtc: string;
  issues: ValidationIssue[];
}

export interface DailyVakyaPanchangamBundle {
  dateIst: string;
  location: ObserverLocation;
  engineVersion: string;
  tamilCalendar: TamilCalendarDateResult;
  sunriseSunset: SunriseSunsetResult;
  tithi: TithiDayResult;
  nakshatra: NakshatraDayResult;
  yoga: YogaDayResult;
  karana: KaranaDayResult;
  ninePlanets: NinePlanetDayResult;
  dailyTimings: DailyTimingsResult;
}
