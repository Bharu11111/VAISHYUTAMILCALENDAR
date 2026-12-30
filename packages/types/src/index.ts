// Shared Domain Types & API DTO Contracts for Mithra Tamil Calendar 2027
// Phase 1-2 Prototype: All demo data records include isDemoData: true for full transparency.

export type Language = 'ta' | 'en';

export interface BilingualText {
  ta: string;
  en: string;
}

export type RasiCode = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export interface RasiInfo {
  code: RasiCode;
  slug: string;
  name: BilingualText;
  symbol: string;
  lord: BilingualText;
  element: BilingualText;
  chandrashtamamRasi: RasiCode;
}

export interface NakshatraInfo {
  code: number; // 1..27
  name: BilingualText;
  rasiCode: RasiCode;
  lord: BilingualText;
  deity: BilingualText;
}

export type LocationSource = 'DEFAULT' | 'MANUAL' | 'GPS';

export interface LocationInfo {
  id: string;
  name: BilingualText;
  district: BilingualText;
  state: BilingualText;
  stateCode?: string;
  countryCode?: string;
  lat: number;
  lon: number;
  elevationM?: number;
  timezone: string;
  utcOffset?: string;
  locationSource?: LocationSource;
  lastSelectedAt?: string;
  sunriseOffsetMinutes: number;
  isDefault?: boolean;
  isGps?: boolean;
}

// ============================================================================
// USER & AUTH (Mock Auth in Phase 1-2; Firebase UID ready for Phase 3)
// ============================================================================

export interface UserBirthDetails {
  dob?: string;
  birthTime?: string;
  birthPlace?: string;
  gender?: 'male' | 'female' | 'other';
  birthTimeAccurate?: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  mobile: string;
  rasiCode?: RasiCode;
  nakshatraCode?: number;
  dob?: string;
  locationId: string;
  state?: string;
  district?: string;
  city?: string;
  accountStatus?: 'ACTIVE' | 'INACTIVE';
  registrationSource?: 'Android App' | 'Mobile Web' | 'Desktop Web';
  deviceType?: 'Android' | 'iOS' | 'Web';
  lastActiveAt?: string;
  language: Language;
  birthDetails?: UserBirthDetails;
  notificationPrefs: {
    dailyPanchangam: boolean;
    festivals: boolean;
    chandrashtamam: boolean;
    premiumHoroscope: boolean;
  };
  deletionRequested?: boolean;
  createdAt: string;
  isDemoData: true;
}

export interface UserActivityRecord {
  id: string;
  userId: string;
  userName: string;
  activityDate: string; // YYYY-MM-DD HH:mm IST
  lastLoginAt: string;
  deviceType: 'Android' | 'iOS' | 'Web';
  activityType: 'LOGIN' | 'CALENDAR_VIEW' | 'PANCHANGAM_VIEW' | 'HOROSCOPE_READ' | 'BIODATA_DRAFT';
  sessionsTracked: number | null; // null when backend session counter not enabled
  isDemoData: true;
}

export interface FeedbackRecord {
  id: string;
  userId: string;
  userName: string;
  category: 'CALENDAR_ACCURACY' | 'PANCHANGAM_TIMING' | 'BIODATA_PDF' | 'APP_BUG' | 'FEATURE_REQUEST';
  subject: string;
  message: string;
  submittedAt: string; // YYYY-MM-DD HH:mm IST
  status: 'PENDING' | 'REVIEWED' | 'RESOLVED';
  isDemoData: true;
}

export interface SavedRecord {
  id: string;
  type: 'birthday' | 'anniversary' | 'saved_date' | 'favorite' | 'note';
  title: string;
  date?: string;
  notes?: string;
  createdAt: string;
}

// ============================================================================
// CALENDAR & PANCHANGAM (2027+ Multi-Year Architecture)
// ============================================================================

export type HolidayType = 'GOVT' | 'BANK' | 'SCHOOL';

export type CalendarYearStatus = 'DRAFT' | 'CALCULATED' | 'VALIDATED' | 'PUBLISHED' | 'ARCHIVED';

export interface CalendarYearRecord {
  year: number;
  status: CalendarYearStatus;
  tamilYearSpan: BilingualText;
  daysCount: number; // 365 or 366
  calculationCompleted: boolean;
  validationCompleted: boolean;
  engineVersion: string;
  calculatedAt?: string;
  validatedAt?: string;
  publishedAt?: string;
  archivedAt?: string;
  validationNotes?: string;
  isDemoData?: boolean;
}

export interface HolidayItem {
  id: string;
  date: string; // YYYY-MM-DD
  type: HolidayType;
  name: BilingualText;
  region: BilingualText;
  isDemoData?: boolean;
}

export interface CalendarDayRecord {
  date: string; // YYYY-MM-DD
  year: number;
  month: number; // 1..12
  day: number;
  tamilDate: number;
  tamilMonth: BilingualText;
  tamilYear: BilingualText;
  weekday: BilingualText;
  paksha: BilingualText;
  tithi: BilingualText;
  nakshatra: BilingualText;
  yoga: BilingualText;
  karana: BilingualText;
  isAmavasai: boolean;
  isPournami: boolean;
  isEkadashi: boolean;
  isPradosham: boolean;
  isSashti: boolean;
  isMuhurtham: boolean;
  isKarinaal: boolean;
  festivals: BilingualText[];
  vrathams: BilingualText[];
  holidays: HolidayType[];
  specialNote?: BilingualText;
  isDemoData?: boolean;
}

export interface PanchangamDailyRecord {
  date: string;
  location: LocationInfo;
  tamilDateLabel: BilingualText;
  tamilYear: BilingualText;
  weekday: BilingualText;
  // All 22 required Panchangam elements + exact ISO transition timestamps
  tithi: BilingualText & { endTime: string; endIso?: string };
  nextTithi?: BilingualText & { startTime?: string };
  nakshatra: BilingualText & { code: number; pada?: number; endTime: string; endIso?: string };
  nextNakshatra: BilingualText & { startTime: string };
  yoga: BilingualText & { endTime: string; endIso?: string };
  nextYoga?: BilingualText & { startTime?: string };
  karana: BilingualText & { endTime: string; endIso?: string };
  nextKarana?: BilingualText & { startTime?: string; endTime?: string; endIso?: string };
  thirdKarana?: BilingualText;
  paksha: BilingualText;
  sunRasi: BilingualText;
  moonRasi: BilingualText;
  sunrise: string;
  sunset: string;
  moonrise: string;
  moonset: string;
  astronomicalSupplement?: {
    moduleName: 'ASTRONOMICAL_TOPOCENTRIC_SUPPLEMENT';
    calculationMethod: 'ASTRONOMICAL_TOPOCENTRIC_SUPPLEMENT';
    methodLabel: BilingualText;
    sourceReference: string;
    hasMoonrise: boolean;
    hasMoonset: boolean;
    moonriseIst: string | null;
    moonsetIst: string | null;
    moonriseFormatted: string | null;
    moonsetFormatted: string | null;
  };
  rahuKalam: string;
  yamagandam: string;
  yamagandamNight?: string;
  kuligai: string;
  nallaNeramMorning: string;
  nallaNeramEvening: string;
  gowriNallaNeramMorning: string;
  gowriNallaNeramEvening: string;
  abhijitMuhurtham: string;
  durmuhurtham: string;
  amirthaKalam?: string;
  amritadiYoga: BilingualText;
  nextAmritadiYoga?: BilingualText;
  amritadiYogaEndIso?: string;
  amritadiYogaSegments?: Array<{
    code: number;
    name: BilingualText;
    startsAtIst: string | null;
    endsAtIst: string | null;
  }>;
  gowriPanchangamDay?: Array<{
    slotIndex: number;
    period: 'DAY' | 'NIGHT';
    code: string;
    name: BilingualText;
    auspicious: boolean;
    startsAtIst: string;
    endsAtIst: string;
    formatted12h: string;
  }>;
  gowriPanchangamNight?: Array<{
    slotIndex: number;
    period: 'DAY' | 'NIGHT';
    code: string;
    name: BilingualText;
    auspicious: boolean;
    startsAtIst: string;
    endsAtIst: string;
    formatted12h: string;
  }>;
  rahuKalamScaled?: string;
  yamagandamScaled?: string;
  kuligaiScaled?: string;
  nethiram?: BilingualText;
  nextNethiram?: BilingualText;
  jeevan?: BilingualText;
  nextJeevan?: BilingualText;
  soolam?: BilingualText;
  parigaram?: BilingualText;
  nokkuNaal?: BilingualText;
  ayanam?: BilingualText;
  rithu?: BilingualText;
  paruvam?: BilingualText;
  chandrashtamam: {
    rasi: BilingualText;
    nakshatras: BilingualText;
    nakshatra?: BilingualText;
    nextNakshatra?: BilingualText;
    endsAt?: string;
    endsAtIso?: string;
  };
  tamilMonthChange?: BilingualText;
  ayanaChange?: BilingualText;
  eclipseInfo?: BilingualText;
  // Engine provenance
  engineVersion: string;
  calculationMethod: 'Pure Vakya' | 'Vakya' | 'Thirukanitham';
  ayanamsa: 'Pure Traditional Vakya' | 'Vakya Siddhanta' | 'Lahiri (Chitrapaksha)';
  calculatedAtUtc: string;
  isDemoData?: boolean;
}

// ============================================================================
// DAILY GOCHARA (CURRENT TRANSIT POSITIONS — DISTINCT FROM BIRTH CHART)
// ============================================================================

export type NavagrahaCode = 'SU' | 'MO' | 'MA' | 'ME' | 'JU' | 'VE' | 'SA' | 'RA' | 'KE';

export interface DailyGocharaPlanetPosition {
  planet: NavagrahaCode;
  rasiCode: RasiCode;
  longitudeDeg?: number;
  degreeInRasi?: number;
  speedDegPerDay?: number;
  isRetrograde?: boolean;
  nakshatraCode?: number;
  nakshatraPada?: number;
}

export interface DailyGocharaRecord {
  date: string; // YYYY-MM-DD
  available: boolean;
  sourceType: 'DEMO_SAMPLE' | 'EPHEMERIS_ENGINE' | 'PURE_VAKYA_ENGINE';
  positions: DailyGocharaPlanetPosition[];
  pendingPlanets?: NavagrahaCode[];
  unavailableMessage?: BilingualText;
  isDemoData?: boolean;
}

// ============================================================================
// DAILY 12 RASI PALAN (DATE-SYNCED DAILY PREDICTIONS)
// ============================================================================

export interface DailyRasiPalanItem {
  rasiCode: RasiCode;
  keyword: BilingualText; // Short 1-2 word summary (e.g., நட்பு, உயர்வு, கவனம்)
  tone: 'positive' | 'balanced' | 'caution';
  oneLine: BilingualText; // Compact 1-line summary
  detailed: BilingualText; // Expanded daily guidance
  workFinance: BilingualText;
  familyHealth: BilingualText;
  luckyColour: BilingualText;
  luckyNumber: string;
  remedy: BilingualText;
}

export interface DailyRasiPalanRecord {
  date: string; // YYYY-MM-DD
  available: boolean;
  sourceType: 'DEMO_SAMPLE' | 'HOROSCOPE_CMS';
  items: DailyRasiPalanItem[];
  unavailableMessage?: BilingualText;
  isDemoData: true;
}

// ============================================================================
// HOROSCOPE & PREMIUM DAILY SUBSCRIPTION
// ============================================================================

export type HoroscopePeriod = 'daily' | 'weekly' | 'monthly' | 'yearly';
export type HoroscopeScope = 'GENERAL_RASI' | 'NAKSHATRA' | 'PERSONALIZED_BIRTH_CHART';

export interface HoroscopeEntry {
  id: string;
  rasiCode: RasiCode;
  period: HoroscopePeriod;
  periodLabel: BilingualText;
  scope: HoroscopeScope;
  general: BilingualText;
  workBusiness: BilingualText;
  finance: BilingualText;
  family: BilingualText;
  marriage: BilingualText;
  education: BilingualText;
  health: BilingualText;
  luckyNumber: string;
  luckyColour: BilingualText;
  remedy: BilingualText;
  status: 'DRAFT' | 'PUBLISHED';
  updatedAt: string;
  isDemoData: true;
}

export interface SubscriptionPlanConfig {
  id: string;
  name: BilingualText;
  priceInr: number; // Initial ₹30, Admin-configurable
  durationDays: number; // Initial 30 days
  generationTimeIst: string; // 22:00
  validationTimeIst: string; // 23:00
  notificationTimeIst: string; // 00:00
  isActive: boolean;
}

export interface UserSubscriptionRecord {
  id: string;
  userId: string;
  userName: string;
  mobile: string;
  rasiCode: RasiCode;
  planId: string;
  pricePaidInr: number;
  startDate: string;
  endDate: string;
  status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED';
  paymentId: string;
}

export interface DailyGenerationBatch {
  id: string;
  targetDate: string;
  generatedAt: string;
  validatedAt?: string;
  notifiedAt?: string;
  status: 'PENDING' | 'GENERATED' | 'VALIDATED' | 'APPROVED' | 'DELIVERED' | 'FAILED';
  subscribersTargeted: number;
  deliveredCount: number;
  failedCount: number;
  notes?: string;
}

// ============================================================================
// SOUTH INDIAN CHART & MATRIMONIAL BIODATA PDF GENERATOR
// ============================================================================

export type PlanetCode =
  | 'SU' // Sun / சூ
  | 'MO' // Moon / சந்
  | 'MA' // Mars / செ
  | 'ME' // Mercury / பு
  | 'JU' // Jupiter / கு
  | 'VE' // Venus / சு
  | 'SA' // Saturn / ச
  | 'RA' // Rahu / ரா
  | 'KE' // Ketu / கே
  | 'LG' // Lagnam / லக்
  | 'MN'; // Mandi / மா

export type SouthIndianChartData = Record<RasiCode, PlanetCode[]>;

export interface BiodataFieldConfig {
  key: string;
  section: 'personal' | 'horoscope' | 'education' | 'family';
  label: BilingualText;
  mandatory: boolean;
  visible: boolean;
  order: number;
}

export type BirthTimeAccuracy = 'EXACT' | 'APPROXIMATE' | 'UNKNOWN';
export type BiodataChartStyle = 'classic' | 'royal_gold' | 'minimal';

export interface BiodataHoroscopeConfig {
  autoJathagamEnabled: boolean;
  showRasiChart: boolean;
  showNavamsaChart: boolean;
  showDashaBhukti: boolean;
  showPlanetaryDetails: boolean;
  chartStyle: BiodataChartStyle;
  labelLanguage: 'auto' | 'ta' | 'en';
}

export interface JathagamPlanetPosition {
  planetCode: PlanetCode;
  planet: BilingualText;
  siderealLongitude: number;
  rasiCode: RasiCode;
  rasi: BilingualText;
  degreeInRasi: number;
  degreeInRasiDms: string;
  nakshatraCode: number;
  nakshatra: BilingualText;
  pada: number;
  navamsaRasiCode: RasiCode;
  navamsaRasi: BilingualText;
  speedDegPerDay: number;
  isRetrograde: boolean;
}

export interface JathagamBhuktiPeriod {
  lordCode: PlanetCode;
  lord: BilingualText;
  startDate: string;
  endDate: string;
  startUtc: string;
  endUtc: string;
  durationDays: number;
}

export interface JathagamMahadashaPeriod {
  lordCode: PlanetCode;
  lord: BilingualText;
  fullYears: number;
  isBirthBalance?: boolean;
  startDate: string;
  endDate: string;
  startUtc: string;
  endUtc: string;
  bhuktis: JathagamBhuktiPeriod[];
}

export interface JathagamCalculationResult {
  engineVersion: string;
  calculationMethod: string;
  ayanamsaType: string;
  ayanamsaDeg: number;
  ayanamsaDms: string;
  lunarNodeMode: string;
  birthTimeAccuracy: BirthTimeAccuracy;
  lagnaReliable: boolean;
  navamsaReliable: boolean;
  accuracyWarning: BilingualText | null;
  birthInput: {
    birthDate: string;
    birthTime: string | null;
    birthTimeAccuracy: BirthTimeAccuracy;
    birthPlaceName?: string | null;
    timezone: string;
    birthUtc: string;
    latitude: number;
    longitude: number;
  };
  tamilBirthDate: {
    tamilMonth?: BilingualText;
    tamilDay?: number;
    tamilYear?: BilingualText;
    tamilDateLabel?: BilingualText;
    weekday?: BilingualText;
  } | null;
  lagna: JathagamPlanetPosition | null;
  moonRasi: {
    rasiCode: RasiCode;
    rasi: BilingualText;
    nakshatraCode: number;
    nakshatra: BilingualText;
    pada: number;
  };
  planetaryPositions: JathagamPlanetPosition[];
  rasiChartD1: SouthIndianChartData;
  navamsaChartD9: SouthIndianChartData | null;
  vimshottariDasha: {
    birthDashaBalance: {
      lordCode: PlanetCode;
      lord: BilingualText;
      remainingYears: number;
      remainingDays: number;
      years: number;
      months: number;
      days: number;
      labelTa: string;
      labelEn: string;
    };
    mahadashaTimeline: JathagamMahadashaPeriod[];
    activeOnDate: {
      referenceDate: string;
      referenceUtc: string;
      mahadasha: Omit<JathagamMahadashaPeriod, 'bhuktis'>;
      bhukti: JathagamBhuktiPeriod;
      pratyantardasha: {
        lordCode: PlanetCode;
        lord: BilingualText;
        startDate: string;
        endDate: string;
      };
      sookshmaDasha: {
        lordCode: PlanetCode;
        lord: BilingualText;
        startDate: string;
        endDate: string;
      };
    };
  };
}

export interface BirthPlaceDetails {
  countryCode: string;
  country: string;
  state: string;
  district: string;
  city: string;
  displayLabel: string;
  latitude: number;
  longitude: number;
  timezone: string;
  locationId?: string;
}

export interface BiodataTemplateConfig {
  id: string;
  deityImagePreset: 'ganesha' | 'murugan' | 'lakshmi' | 'lamp' | 'custom';
  deityImageCustomUrl?: string;
  headerLogoText: string;
  headerTitleTa: string;
  headerTitleEn: string;
  companyName: string;
  headerBgHex: string;
  headerTextHex: string;
  contactInfo: string;
  website: string;
  address: string;
  footerText: BilingualText;
  disclaimer: BilingualText;
  priceInr: number; // Initial ₹10, Admin-configurable
  fields: BiodataFieldConfig[];
  horoscopeConfig?: BiodataHoroscopeConfig;
}

export interface BiodataDraft {
  id: string;
  language: Language;
  profileFor: 'bride' | 'groom';
  photoDataUrl?: string;
  birthTimeAccuracy?: BirthTimeAccuracy;
  birthPlaceDetails?: BirthPlaceDetails | null;
  generatedJathagam?: JathagamCalculationResult | null;
  personal: {
    name: string;
    gender: 'Female' | 'Male';
    dob: string;
    age: string;
    birthTime: string;
    birthPlace: string;
    height: string;
    weight: string;
    maritalStatus: string;
    physicalFitness: string;
    religion: string;
    caste: string;
    subCaste: string;
    motherTongue: string;
    nationality: string;
    currentLocation: string;
    displayContactPhone?: string; // Opt-in only; never leaks account phone by default
  };
  horoscope: {
    rasi: string;
    nakshatra: string;
    pada: string;
    lagnam: string;
    gothram: string;
    kuladeivam: string;
    rahuKetuDosham: string;
    saniDosham: string;
    otherNotes: string;
  };
  education: {
    education: string;
    degree: string;
    occupation: string;
    company: string;
    workLocation: string;
    monthlyIncome: string;
  };
  family: {
    fatherName: string;
    fatherOccupation: string;
    motherName: string;
    motherOccupation: string;
    siblings: string;
    familyStatus: string;
    familyType: string;
    familyLocation: string;
  };
  rasiChart: SouthIndianChartData;
  navamsaChart: SouthIndianChartData;
  paymentStatus: 'UNPAID' | 'PAID_DEMO';
  paidAmountInr?: number;
  generatedAt?: string;
  isDemoData: true;
}

// ============================================================================
// ASTROLOGER MARKETPLACE (Paid Only — Basic starts ₹500)
// ============================================================================

export type AstrologerServiceKey =
  | 'jathagam'
  | 'marriage_compatibility'
  | 'numerology'
  | 'prasannam'
  | 'vastu'
  | 'dosha_pariharam'
  | 'gochara';

export type AdPlanTier = 'BASIC' | 'FEATURED' | 'PREMIUM' | 'CELEBRITY_SPONSORED';
export type GeoTargetScope = 'CITY' | 'DISTRICT' | 'MULTI_DISTRICT' | 'STATE' | 'ALL_INDIA';

export interface AdPlanConfig {
  id: string;
  tier: AdPlanTier;
  name: BilingualText;
  priceInr: number; // Basic starts at ₹500
  durationDays: number;
  priority: number; // Higher = shown first
  placement: string;
  targetingScope: GeoTargetScope;
  displayLabel: BilingualText;
  showCrown: boolean;
  maxSlots: number;
  activeSlots: number;
  isAvailable: boolean;
}

export interface AstrologerProfile {
  id: string;
  name: BilingualText;
  photoUrl?: string;
  initials: string;
  mobile: string;
  whatsapp: string;
  state: string;
  district: string;
  city: string;
  qualification: BilingualText;
  experienceYears: number;
  services: AstrologerServiceKey[];
  languages: string[];
  about: BilingualText;
  certificates: { name: string; verified: boolean }[];
  verificationStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectionReason?: string;
  adPlanId?: string;
  adStatus: 'NONE' | 'PENDING_PAYMENT' | 'ACTIVE' | 'EXPIRED';
  adExpiresAt?: string;
  targetScope: GeoTargetScope;
  targetLocations: string[]; // e.g., ["Coimbatore", "Tiruppur", "Erode"]
  impressions: number;
  whatsappClicks: number;
  callClicks: number;
  createdAt: string;
  isDemoData: true;
}

// ============================================================================
// MUHURTHAM, VRATHAM, FESTIVALS, GOCHARA
// ============================================================================

export type MuhurthamCategory =
  | 'marriage'
  | 'engagement'
  | 'housewarming'
  | 'vehicle_purchase'
  | 'business_opening'
  | 'ear_piercing'
  | 'naming_ceremony'
  | 'upanayanam'
  | 'bhoomi_pooja'
  | 'vastu';

export interface MuhurthamRecord {
  id: string;
  category: MuhurthamCategory;
  date: string;
  tamilDateLabel: BilingualText;
  timeRange: string;
  nakshatra: BilingualText;
  tithi: BilingualText;
  rasi: BilingualText;
  lagnam: BilingualText;
  location: string;
  notes: BilingualText;
  published: boolean;
  isDemoData: true;
}

export type VrathamType =
  | 'amavasai'
  | 'pournami'
  | 'ekadashi'
  | 'pradosham'
  | 'sashti'
  | 'sankatahara_chaturthi'
  | 'krittikai'
  | 'shivaratri'
  | 'navaratri';

export interface VrathamRecord {
  id: string;
  type: VrathamType;
  name: BilingualText;
  date: string;
  tamilDateLabel: BilingualText;
  timing: string;
  significance: BilingualText;
  notifyEnabled: boolean;
  published: boolean;
  isDemoData: true;
}

export interface FestivalRecord {
  id: string;
  name: BilingualText;
  date: string;
  tamilDateLabel: BilingualText;
  category: 'major' | 'temple' | 'regional';
  region: BilingualText;
  description: BilingualText;
  accentColor: string;
  notifyEnabled: boolean;
  published: boolean;
  isDemoData: true;
}

export type TransitPlanetKey =
  | 'guru'
  | 'sani'
  | 'rahu'
  | 'ketu'
  | 'mars'
  | 'sun'
  | 'mercury'
  | 'venus';

export interface GocharaTransitRecord {
  id: string;
  planet: TransitPlanetKey;
  title: BilingualText;
  fromRasi: RasiCode;
  toRasi: RasiCode;
  startDate: string;
  endDate: string;
  summary: BilingualText;
  rasiEffects: Record<RasiCode, { rating: 'benefic' | 'mixed' | 'caution'; summary: BilingualText; remedy: BilingualText }>;
  published: boolean;
  isDemoData: true;
}

// ============================================================================
// ECOSYSTEM SHORTCUTS, PAYMENTS, ADMIN RBAC & SETTINGS
// ============================================================================

export interface EcosystemShortcut {
  id: string;
  name: BilingualText;
  tagline: BilingualText;
  url: string;
  iconKey: 'matrimony' | 'shopping' | 'astro11' | 'classified';
  enabled: boolean;
}

export interface PaymentTransaction {
  id: string;
  transactionRef: string;
  userId: string;
  userName: string;
  serviceType: 'BIODATA_PDF' | 'HOROSCOPE_SUBSCRIPTION' | 'ASTROLOGER_AD';
  amountInr: number;
  status: 'SUCCESS' | 'FAILED' | 'PENDING' | 'REFUNDED';
  method: string;
  createdAt: string;
  isDemoData: true;
}

export type AdminModuleKey =
  | 'dashboard'
  | 'users'
  | 'calendar'
  | 'panchangam'
  | 'astrology_engine'
  | 'horoscope'
  | 'subscriptions'
  | 'biodata_pdf'
  | 'astrologers'
  | 'ad_plans'
  | 'ad_management'
  | 'mithra_ads'
  | 'analytics_reports'
  | 'muhurtham'
  | 'vratham_festivals'
  | 'gochara'
  | 'notifications'
  | 'payments'
  | 'reports'
  | 'staff_permissions'
  | 'settings';

export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'approve'
  | 'publish'
  | 'export'
  | 'manage_payments';

export interface StaffRole {
  id: string;
  name: string;
  description: string;
  permissions: Partial<Record<AdminModuleKey, PermissionAction[]>>;
}

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  roleId: string;
  status: 'ACTIVE' | 'SUSPENDED';
  lastLogin: string;
}

export interface AdminAuditLog {
  id: string;
  actorName: string;
  actorRole: string;
  module: AdminModuleKey;
  action: string;
  summary: string;
  status?: 'SUCCESS' | 'DENIED';
  timestamp: string;
}

export interface NotificationCampaign {
  id: string;
  title: BilingualText;
  body: BilingualText;
  type: 'FESTIVAL' | 'CHANDRASHTAMAM' | 'PREMIUM_HOROSCOPE' | 'CUSTOM';
  targetAudience: string;
  scheduledFor: string;
  status: 'SCHEDULED' | 'SENT' | 'DRAFT' | 'PENDING' | 'FAILED';
  sentCount: number;
  deliveredCount: number;
  failedCount?: number;
}

export interface SystemSettings {
  appName: BilingualText;
  defaultLocationId: string;
  timezone: string;
  currency: string;
  supportEmail: string;
  supportPhone: string;
  maintenanceMode: boolean;
  featureToggles: {
    dailyHoroscopeSubscription: boolean;
    biodataPdfGenerator: boolean;
    astrologerMarketplace: boolean;
    gocharaModule: boolean;
    ecosystemShortcuts: boolean;
  };
  termsSummary: BilingualText;
  privacySummary: BilingualText;
  ecosystemShortcuts: EcosystemShortcut[];
}

// ============================================================================
// CENTRALIZED ADVERTISEMENT MANAGEMENT (Google AdSense + Google AdMob)
// ============================================================================

export type AdPlatform = 'WEBSITE' | 'ANDROID';
export type AdPlacementType = 'BANNER' | 'DISPLAY' | 'INTERSTITIAL' | 'REWARDED' | 'FOOTER';

export type WebsiteAdSlotKey =
  | 'web_home_banner'
  | 'web_monthly_calendar'
  | 'web_daily_calendar'
  | 'web_panchangam'
  | 'web_rasi_palan'
  | 'web_footer';

export type AndroidAdSlotKey =
  | 'android_home_banner'
  | 'android_monthly_banner'
  | 'android_daily_banner'
  | 'android_interstitial'
  | 'android_rewarded';

export type AdPlacementKey = WebsiteAdSlotKey | AndroidAdSlotKey;

export interface AdSenseSettingsConfig {
  enabled: boolean; // Always defaults to false
  publisherId: string; // Empty by default — format: ca-pub-XXXXXXXXXXXXXXXX
  scriptMode: 'OFFICIAL_AUTO_DERIVED'; // Never stores arbitrary untrusted script HTML
  autoAdsEnabled: boolean;
  units: {
    homePage: string;
    monthlyCalendar: string;
    dailyCalendar: string;
    panchangam: string;
    rasiPalan: string;
    footer: string;
  };
  updatedAt?: string;
}

export interface AdMobSettingsConfig {
  enabled: boolean; // Always defaults to false
  androidAppId: string; // Empty by default — format: ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY
  lastBuiltAndroidAppId: string; // Tracks native build App ID to warn when rebuild is needed
  testMode: boolean; // Always defaults to true during development
  sdkAdapter: '@capacitor-community/admob';
  units: {
    homeBanner: string;
    monthlyCalendarBanner: string;
    dailyCalendarBanner: string;
    interstitial: string;
    rewarded: string;
  };
  updatedAt?: string;
}

export interface AdPlacementRecord {
  key: AdPlacementKey;
  name: string;
  platform: AdPlatform;
  adType: AdPlacementType;
  adUnitId: string;
  enabled: boolean;
  priority: number;
  frequencyCapMinutes?: number;
  maxImpressionsPerSession?: number;
}

export interface AdPrivacyConsentConfig {
  privacyPolicyUrl: string;
  umpStatus: 'NOT_INTEGRATED' | 'TESTING' | 'VERIFIED_ACTIVE';
  personalizedAdsEnabled: boolean;
  nonPersonalizedAdsEnabled: boolean;
  consentManagementStatus: 'PENDING_UMP_SDK' | 'CONFIGURED' | 'ACTIVE';
  updatedAt?: string;
}

export interface AdsTxtManagementConfig {
  websiteAdsTxt: string;
  websiteVerificationStatus: 'NOT_CONFIGURED' | 'PENDING_HOSTING_PUBLISH' | 'VERIFIED';
  websiteLastUpdated?: string;
  androidAppAdsTxt: string;
  androidVerificationStatus: 'NOT_CONFIGURED' | 'PENDING_HOSTING_PUBLISH' | 'VERIFIED';
  androidLastUpdated?: string;
}

export interface AdvertisementConfigState {
  adsense: AdSenseSettingsConfig;
  admob: AdMobSettingsConfig;
  placements: AdPlacementRecord[];
  privacy: AdPrivacyConsentConfig;
  adsTxt: AdsTxtManagementConfig;
  showDevPlaceholders: boolean;
}

// ============================================================================
// LIVE ANALYTICS & ANONYMOUS VISITOR TRACKING (Supabase Realtime + GA4)
// ============================================================================

export type AnalyticsPlatform = 'WEBSITE' | 'ANDROID_APP';
export type AnalyticsDeviceCategory = 'MOBILE' | 'TABLET' | 'DESKTOP';
export type AnalyticsTrafficSource =
  | 'GOOGLE_SEARCH'
  | 'FACEBOOK'
  | 'DIRECT'
  | 'REFERRAL'
  | 'OTHER';

export interface LiveVisitorSession {
  sessionId: string; // Anonymous session ID (e.g., anon_...) — ZERO PII
  visitorTokenHash: string; // Anonymous browser token for new vs returning check — ZERO PII
  platform: AnalyticsPlatform;
  currentRoute: string;
  currentPageName: string;
  deviceCategory: AnalyticsDeviceCategory;
  trafficSource: AnalyticsTrafficSource;
  referrerDomain: string;
  isReturning: boolean;
  countryCode: string;
  regionName: string;
  cityName: string;
  sessionStartedAt: string; // ISO UTC timestamp
  lastHeartbeatAt: string; // ISO UTC timestamp
  isOnline: boolean;
  endedAt?: string | null;
  createdDateIst: string; // YYYY-MM-DD in Asia/Kolkata
}

export interface AnalyticsPageViewEvent {
  id: string;
  sessionId: string;
  visitorTokenHash: string;
  platform: AnalyticsPlatform;
  routePath: string;
  pageName: string;
  deviceCategory: AnalyticsDeviceCategory;
  trafficSource: AnalyticsTrafficSource;
  referrerDomain: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  isReturning: boolean;
  countryCode: string;
  regionName: string;
  cityName: string;
  viewedAt: string; // ISO UTC timestamp
  viewedDateIst: string; // YYYY-MM-DD in Asia/Kolkata
  viewedHourIst: number; // 0..23 in Asia/Kolkata
}

export interface AnalyticsIntegrationConfig {
  ga4Enabled: boolean; // Default FALSE
  ga4MeasurementId: string; // Default '' — format G-XXXXXXXXXX
  ga4ReportingConnected: boolean; // Default FALSE (requires server-side GA4 Data API)
  supabaseRealtimeEnabled: boolean; // TRUE only when VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY are configured
  presenceHeartbeatSeconds: number; // 30s
  presenceTimeoutSeconds: number; // 90s
  respectUserConsent: boolean; // Default TRUE
  updatedAt?: string;
}

export interface AnalyticsLiveOverviewMetrics {
  currentlyOnline: number;
  websiteLive: number;
  androidAppLive: number;
  todayUniqueVisitors: number;
  todayTotalPageViews: number;
  todayNewVisitors: number;
  todayReturningVisitors: number;
  lastUpdatedIst: string;
}

export interface TopPageReportRow {
  routePath: string;
  pageName: string;
  pageViews: number;
  uniqueVisitors: number;
  percentageOfTotal: number;
  websiteViews: number;
  androidViews: number;
}

export interface TrafficSourceReportRow {
  source: AnalyticsTrafficSource;
  label: string;
  visitors: number;
  pageViews: number;
  percentage: number;
  newVisitors: number;
  returningVisitors: number;
}

export interface PlatformDailyTrendRow {
  dateIst: string;
  websiteVisitors: number;
  androidVisitors: number;
  combinedUniqueVisitors: number;
  websitePageViews: number;
  androidScreenViews: number;
}

export interface DeviceReportRow {
  deviceCategory: AnalyticsDeviceCategory;
  visitors: number;
  pageViews: number;
  percentage: number;
  websiteViews: number;
  androidViews: number;
}

export interface LocationReportRow {
  countryCode: string;
  regionName: string;
  cityName: string;
  visitors: number;
  pageViews: number;
  percentage: number;
}

export interface HourlyTrafficRow {
  hourIst: number;
  label: string;
  pageViews: number;
  uniqueVisitors: number;
  websiteViews: number;
  androidViews: number;
}

// ============================================================================
// MITHRA ADS MANAGER — OWN FIRST-PARTY LOCAL BUSINESS ADVERTISING PLATFORM
// (Completely independent from Google AdSense / Google AdMob)
// ============================================================================

export type MithraAdPlatform = 'WEBSITE' | 'ANDROID_APP';
export type MithraAdDisplayPlatform = 'WEBSITE' | 'ANDROID_APP' | 'BOTH';

export type MithraAdPlacementKey =
  // Website Placements (7)
  | 'mithra_web_home_banner'
  | 'mithra_web_monthly_bottom'
  | 'mithra_web_daily_bottom'
  | 'mithra_web_panchangam_bottom'
  | 'mithra_web_rasi_palan_bottom'
  | 'mithra_web_gochara_bottom'
  | 'mithra_web_footer_banner'
  // Android App Placements (6)
  | 'mithra_app_home_banner'
  | 'mithra_app_monthly_bottom'
  | 'mithra_app_daily_bottom'
  | 'mithra_app_panchangam_bottom'
  | 'mithra_app_rasi_palan_bottom'
  | 'mithra_app_gochara_bottom';

export type MithraAdCtaType =
  | 'WHATSAPP_ENQUIRY'
  | 'CALL_NOW'
  | 'VISIT_WEBSITE'
  | 'GET_DIRECTIONS'
  | 'CUSTOM_URL';

export type MithraAdCampaignStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'ACTIVE'
  | 'PAUSED'
  | 'COMPLETED'
  | 'REJECTED';

export type MithraAdRotationMode = 'FAIR_ROTATION' | 'PRIORITY_WEIGHTED' | 'SEQUENTIAL';

export type MithraAdLocationScope =
  | 'ALL_USERS'
  | 'ALL_INDIA'
  | 'STATE'
  | 'DISTRICT'
  | 'CITY'
  | 'MULTI_LOCATION';

export type MithraAdClickType =
  | 'BANNER_CLICK'
  | 'WHATSAPP_CLICK'
  | 'CALL_CLICK'
  | 'WEBSITE_CLICK'
  | 'DIRECTIONS_CLICK'
  | 'CUSTOM_URL_CLICK';

export type MithraAdsPermissionKey =
  // Staff-configurable permissions (12)
  | 'view_dashboard'
  | 'view_advertisers'
  | 'add_advertiser'
  | 'edit_advertiser'
  | 'create_campaign'
  | 'edit_campaign'
  | 'upload_banner'
  | 'submit_approval'
  | 'approve_campaign'
  | 'pause_campaign'
  | 'view_reports'
  | 'export_reports'
  // Admin-only permissions (5)
  | 'manage_placements'
  | 'manage_location_rules'
  | 'manage_delivery_settings'
  | 'manage_staff_permissions'
  | 'delete_campaigns';

export interface MithraAdvertiser {
  id: string;
  businessName: string;
  contactPerson: string;
  businessCategory: string;
  mobileNumber: string;
  whatsappNumber: string;
  email: string;
  businessAddress: string;
  state: string;
  district: string;
  cityTown: string;
  websiteUrl: string;
  internalNotes: string;
  createdBy: string;
  createdAt: string; // IST display or ISO
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
}

export interface MithraAdBanner {
  id: string;
  title: string;
  fileName: string;
  storagePath: string;
  previewUrl: string; // Validated image data URL or Supabase Storage HTTPS URL
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  fileSizeBytes: number;
  widthPx: number;
  heightPx: number;
  variant: 'DESKTOP' | 'MOBILE' | 'UNIVERSAL';
  contentHash: string; // Duplicate upload guard
  uploadedBy: string;
  createdAt: string;
}

export interface MithraAdPlacementConfig {
  key: MithraAdPlacementKey;
  name: string;
  platform: MithraAdPlatform;
  isActive: boolean;
  supportedBannerSize: string;
  positionLabel: string;
  maxAds: number;
  rotationMode: MithraAdRotationMode;
  frequencyCapPerSession: number;
  updatedAt?: string;
}

export interface MithraAdTargetingRule {
  scope: MithraAdLocationScope;
  states: string[];
  districts: string[];
  cities: string[];
}

export interface MithraAdCampaign {
  id: string;
  campaignName: string;
  advertiserId: string;
  description: string;
  bannerId: string;
  desktopBannerId?: string;
  mobileBannerId?: string;
  startDateIst: string; // YYYY-MM-DD (Asia/Kolkata)
  endDateIst: string; // YYYY-MM-DD (Asia/Kolkata)
  displayPlatform: MithraAdDisplayPlatform;
  placementKeys: MithraAdPlacementKey[];
  targetAudience: string;
  targeting: MithraAdTargetingRule;
  ctaType: MithraAdCtaType;
  ctaDestination: string;
  whatsappPrefillMessage?: string;
  priority: number; // 1..100
  frequencyCapPerSession: number;
  status: MithraAdCampaignStatus;
  internalNotes: string;
  rejectionReason?: string;
  createdBy: string;
  approvedBy?: string;
  approvedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MithraAdImpressionEvent {
  id: string;
  campaignId: string;
  advertiserId: string;
  placementKey: MithraAdPlacementKey;
  platform: MithraAdPlatform;
  sessionId: string;
  dedupKey: string;
  regionName: string;
  cityName: string;
  viewedAt: string;
  viewedDateIst: string;
}

export interface MithraAdClickEvent {
  id: string;
  campaignId: string;
  advertiserId: string;
  placementKey: MithraAdPlacementKey;
  platform: MithraAdPlatform;
  clickType: MithraAdClickType;
  sessionId: string;
  trackingRef: string;
  destinationValidated: boolean;
  regionName: string;
  cityName: string;
  clickedAt: string;
  clickedDateIst: string;
}

export interface MithraAdConfirmedLead {
  id: string;
  campaignId: string;
  advertiserId: string;
  conversionType: 'CONFIRMED_WHATSAPP_ENQUIRY' | 'CONFIRMED_CALL_LEAD' | 'WALK_IN' | 'ORDER_BOOKED';
  notes: string;
  verifiedBy: string;
  confirmedAt: string;
  confirmedDateIst: string;
}

export interface MithraAdActivityLog {
  id: string;
  actorName: string;
  actionType: string;
  entityType: 'ADVERTISER' | 'CAMPAIGN' | 'BANNER' | 'PLACEMENT' | 'TARGETING' | 'PERMISSION' | 'SETTINGS';
  entityId: string;
  summary: string;
  createdAt: string;
}

export interface MithraAdGlobalSettings {
  mithraAdsEnabled: boolean; // Independent of Google AdSense & Google AdMob (default FALSE)
  disclosureLabelTa: string; // விளம்பரம்
  disclosureLabelEn: string; // Sponsored
  defaultWhatsappTemplate: string;
  impressionDedupWindowSeconds: number;
  botFilteringEnabled: boolean;
  maxAdsPerPage: number;
  requireExplicitGpsConsent: boolean;
  updatedAt?: string;
}

export interface MithraAdsStateBundle {
  settings: MithraAdGlobalSettings;
  advertisers: MithraAdvertiser[];
  banners: MithraAdBanner[];
  placements: MithraAdPlacementConfig[];
  campaigns: MithraAdCampaign[];
  impressions: MithraAdImpressionEvent[];
  clicks: MithraAdClickEvent[];
  confirmedLeads: MithraAdConfirmedLead[];
  activityLogs: MithraAdActivityLog[];
  rolePermissions: Record<string, MithraAdsPermissionKey[]>;
}
