import type {
  BilingualText,
  CalendarDayRecord,
  CalendarYearRecord,
  FestivalRecord,
  HolidayItem,
  HolidayType,
  LocationInfo,
  MuhurthamRecord,
  PanchangamDailyRecord,
  VrathamRecord,
} from '@mithra/types';
import { LOCATIONS, NAKSHATRAS, RASIS, TAMIL_MONTHS } from './constants';

// ============================================================================
// FULL 60-YEAR TAMIL SAMVATSARA CYCLE (Supports Unlimited Past & Future Years)
// Anchor: Chithirai 1, 1987 = Index 0 (Prabhava / பிரபவ)
// ============================================================================
export const TAMIL_SAMVATSARAS_60: BilingualText[] = [
  { ta: 'பிரபவ', en: 'Prabhava' }, { ta: 'விபவ', en: 'Vibhava' }, { ta: 'சுக்ல', en: 'Sukla' },
  { ta: 'பிரமோதூத', en: 'Pramodoota' }, { ta: 'பிரஜோற்பத்தி', en: 'Prajothpatti' }, { ta: 'ஆங்கீரச', en: 'Angirasa' },
  { ta: 'ஸ்ரீமுக', en: 'Srimukha' }, { ta: 'பவ', en: 'Bhava' }, { ta: 'யுவ', en: 'Yuva' },
  { ta: 'தாது', en: 'Dhatu' }, { ta: 'ஈஸ்வர', en: 'Eswara' }, { ta: 'வெகுதானிய', en: 'Bahudhanya' },
  { ta: 'பிரமாதி', en: 'Pramathi' }, { ta: 'விக்ரம', en: 'Vikrama' }, { ta: 'விஷு', en: 'Vishu' },
  { ta: 'சித்திரபானு', en: 'Chitrabhanu' }, { ta: 'சுபானு', en: 'Subhanu' }, { ta: 'தாரண', en: 'Tharana' },
  { ta: 'பார்த்திப', en: 'Parthiba' }, { ta: 'விய', en: 'Viya' }, { ta: 'சர்வஜித்', en: 'Sarvajith' },
  { ta: 'சர்வதாரி', en: 'Sarvadhari' }, { ta: 'விரோதி', en: 'Virodhi' }, { ta: 'விக்ருதி', en: 'Vikruthi' },
  { ta: 'கர', en: 'Kara' }, { ta: 'நந்தன', en: 'Nandana' }, { ta: 'விஜய', en: 'Vijaya' },
  { ta: 'ஜய', en: 'Jaya' }, { ta: 'மன்மத', en: 'Manmatha' }, { ta: 'துன்முகி', en: 'Dhunmuki' },
  { ta: 'ஹேவிளம்பி', en: 'Hevilambi' }, { ta: 'விளம்பி', en: 'Vilambi' }, { ta: 'விகாரி', en: 'Vikari' },
  { ta: 'சார்வரி', en: 'Sarvari' }, { ta: 'பிலவ', en: 'Plava' }, { ta: 'சுபகிருது', en: 'Subhakrithu' },
  { ta: 'சோபகிருது', en: 'Sobhakrithu' }, { ta: 'குரோதி', en: 'Krodhi' }, { ta: 'விசுவாவசு', en: 'Viswavasu' },
  { ta: 'பராபவ', en: 'Parabhava' }, { ta: 'பிலவங்க', en: 'Plavanga' }, { ta: 'கீலக', en: 'Keelaka' },
  { ta: 'சௌமிய', en: 'Saumya' }, { ta: 'சாதாரண', en: 'Sadharana' }, { ta: 'விரோதிகிருது', en: 'Virodhikrithu' },
  { ta: 'பரிதாபி', en: 'Parithabi' }, { ta: 'பிரமாதீச', en: 'Pramadeecha' }, { ta: 'ஆனந்த', en: 'Ananda' },
  { ta: 'ராக்ஷஸ', en: 'Rakshasa' }, { ta: 'நள', en: 'Nala' }, { ta: 'பிங்கள', en: 'Pingala' },
  { ta: 'காளயுக்தி', en: 'Kalayukthi' }, { ta: 'சித்தார்த்தி', en: 'Siddharthi' }, { ta: 'ரௌத்ரி', en: 'Raudri' },
  { ta: 'துன்மதி', en: 'Dunmathi' }, { ta: 'துந்துபி', en: 'Dundubhi' }, { ta: 'ருத்ரோத்காரி', en: 'Rudhrodhgari' },
  { ta: 'ரக்தாக்ஷி', en: 'Raktakshi' }, { ta: 'குரோதன', en: 'Krodhana' }, { ta: 'அக்ஷய', en: 'Akshaya' },
];

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getTamilSamvatsara(chithiraiStartYear: number): BilingualText {
  const idx = (((chithiraiStartYear - 1987) % 60) + 60) % 60;
  return TAMIL_SAMVATSARAS_60[idx];
}

export function getTamilYearSpanLabel(gregorianYear: number): BilingualText {
  const firstPart = getTamilSamvatsara(gregorianYear - 1);
  const secondPart = getTamilSamvatsara(gregorianYear);
  return {
    ta: `${firstPart.ta} – ${secondPart.ta}`,
    en: `${firstPart.en} – ${secondPart.en}`,
  };
}

// Automatically detect current date strictly in Asia/Kolkata (IST, UTC+05:30)
// Prevents UTC/device timezone drift (e.g. showing yesterday's Rasi Palan around midnight).
export function getLocalTodayInfo(referenceDate: Date = new Date()): {
  year: number;
  month: number;
  day: number;
  isoDate: string;
  timezone: string;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(referenceDate);
  const year = Number(parts.find((p) => p.type === 'year')?.value ?? referenceDate.getUTCFullYear());
  const month = Number(parts.find((p) => p.type === 'month')?.value ?? referenceDate.getUTCMonth() + 1);
  const day = Number(parts.find((p) => p.type === 'day')?.value ?? referenceDate.getUTCDate());
  return {
    year,
    month,
    day,
    isoDate: formatIsoDate(year, month, day),
    timezone: 'Asia/Kolkata',
  };
}

// Default Multi-Year Platform Catalog (2025 Archived, 2026-2029 Published, 2030 Draft — NEVER auto-published)
export const DEMO_CALENDAR_YEARS: CalendarYearRecord[] = [
  {
    year: 2025,
    status: 'ARCHIVED',
    tamilYearSpan: getTamilYearSpanLabel(2025),
    daysCount: 365,
    calculationCompleted: true,
    validationCompleted: true,
    engineVersion: '0.1.0-demo-preview',
    calculatedAt: '2024-10-12 IST',
    validatedAt: '2024-10-20 IST',
    publishedAt: '2024-11-01 IST',
    archivedAt: '2026-01-05 IST',
    validationNotes: 'Historical archive preserved read-only for users.',
    isDemoData: true,
  },
  {
    year: 2026,
    status: 'PUBLISHED',
    tamilYearSpan: getTamilYearSpanLabel(2026),
    daysCount: 365,
    calculationCompleted: true,
    validationCompleted: true,
    engineVersion: '0.1.0-demo-preview',
    calculatedAt: '2025-10-10 IST',
    validatedAt: '2025-10-18 IST',
    publishedAt: '2025-11-01 IST',
    validationNotes: 'Thirukanitham + Lahiri verified (Demo).',
    isDemoData: true,
  },
  {
    year: 2027,
    status: 'PUBLISHED',
    tamilYearSpan: getTamilYearSpanLabel(2027),
    daysCount: 365,
    calculationCompleted: true,
    validationCompleted: true,
    engineVersion: '0.1.0-demo-preview',
    calculatedAt: '2026-10-15 IST',
    validatedAt: '2026-10-22 IST',
    publishedAt: '2026-11-01 IST',
    validationNotes: 'Primary launch year validated against Tamil Panchangam benchmarks (Demo).',
    isDemoData: true,
  },
  {
    year: 2028,
    status: 'PUBLISHED',
    tamilYearSpan: getTamilYearSpanLabel(2028),
    daysCount: 366,
    calculationCompleted: true,
    validationCompleted: true,
    engineVersion: '0.1.0-demo-preview',
    calculatedAt: '2026-11-20 IST',
    validatedAt: '2026-11-25 IST',
    publishedAt: '2026-12-01 IST',
    validationNotes: 'Leap year (366 days) calculated & validated (Demo).',
    isDemoData: true,
  },
  {
    year: 2029,
    status: 'PUBLISHED',
    tamilYearSpan: getTamilYearSpanLabel(2029),
    daysCount: 365,
    calculationCompleted: true,
    validationCompleted: true,
    engineVersion: '0.1.0-demo-preview',
    calculatedAt: '2026-12-05 IST',
    validatedAt: '2026-12-10 IST',
    publishedAt: '2026-12-15 IST',
    validationNotes: 'Future year published for advance Muhurtham & festival planning (Demo).',
    isDemoData: true,
  },
  {
    year: 2030,
    status: 'DRAFT',
    tamilYearSpan: getTamilYearSpanLabel(2030),
    daysCount: 365,
    calculationCompleted: false,
    validationCompleted: false,
    engineVersion: 'Pending Engine Run',
    validationNotes: 'Awaiting Thirukanitham calculation & validation before publishing.',
    isDemoData: true,
  },
];

const WEEKDAYS: BilingualText[] = [
  { ta: 'ஞாயிறு', en: 'Sunday' },
  { ta: 'திங்கள்', en: 'Monday' },
  { ta: 'செவ்வாய்', en: 'Tuesday' },
  { ta: 'புதன்', en: 'Wednesday' },
  { ta: 'வியாழன்', en: 'Thursday' },
  { ta: 'வெள்ளி', en: 'Friday' },
  { ta: 'சனி', en: 'Saturday' },
];

const TITHIS: BilingualText[] = [
  { ta: 'பிரதமை', en: 'Prathama' }, { ta: 'துவிதியை', en: 'Dwitiya' }, { ta: 'திருதியை', en: 'Tritiya' },
  { ta: 'சதுர்த்தி', en: 'Chaturthi' }, { ta: 'பஞ்சமி', en: 'Panchami' }, { ta: 'சஷ்டி', en: 'Sashti' },
  { ta: 'சப்தமி', en: 'Saptami' }, { ta: 'அஷ்டமி', en: 'Ashtami' }, { ta: 'நவமி', en: 'Navami' },
  { ta: 'தசமி', en: 'Dashami' }, { ta: 'ஏகாதசி', en: 'Ekadashi' }, { ta: 'துவாதசி', en: 'Dwadashi' },
  { ta: 'திரயோதசி', en: 'Trayodashi' }, { ta: 'சதுர்தசி', en: 'Chaturdashi' },
  { ta: 'பௌர்ணமி', en: 'Pournami' }, { ta: 'அமாவாசை', en: 'Amavasai' },
];

const YOGAS: BilingualText[] = [
  { ta: 'விஷ்கம்பம்', en: 'Vishkambha' }, { ta: 'பிரீதி', en: 'Priti' }, { ta: 'ஆயுஷ்மான்', en: 'Ayushman' },
  { ta: 'சௌபாக்கியம்', en: 'Saubhagya' }, { ta: 'சோபனம்', en: 'Shobhana' }, { ta: 'சுகர்மம்', en: 'Sukarma' },
  { ta: 'திருதி', en: 'Dhriti' }, { ta: 'விருத்தி', en: 'Vriddhi' }, { ta: 'துருவம்', en: 'Dhruva' },
  { ta: 'ஹர்ஷணம்', en: 'Harshana' }, { ta: 'சித்தி', en: 'Siddhi' }, { ta: 'சுபம்', en: 'Shubha' },
  { ta: 'பிரம்மம்', en: 'Brahma' },
];

const KARANAS: BilingualText[] = [
  { ta: 'பவம்', en: 'Bava' }, { ta: 'பாலவம்', en: 'Balava' }, { ta: 'கௌலவம்', en: 'Kaulava' },
  { ta: 'தைதுலம்', en: 'Taitila' }, { ta: 'கரசை', en: 'Garaja' }, { ta: 'வணிசை', en: 'Vanija' },
  { ta: 'பத்திரை', en: 'Vishti' }, { ta: 'சகுனி', en: 'Shakuni' },
];

const AMRITADI_YOGAS: BilingualText[] = [
  { ta: 'சித்த யோகம்', en: 'Siddha Yoga' },
  { ta: 'அமிர்த யோகம்', en: 'Amrita Yoga' },
  { ta: 'சித்த யோகம் (மாலை அமிர்தம்)', en: 'Siddha Yoga (Evening Amrita)' },
  { ta: 'மரண யோகம் (காலை 10:15 வரை)', en: 'Marana Yoga (till 10:15 AM)' },
];

// Dynamic Year-Parameterized Holidays Generator (Zero hardcoded single-year limits!)
export function getDemoHolidaysForYear(year: number): HolidayItem[] {
  const newTamilYear = getTamilSamvatsara(year);
  const lunarShift = ((year - 2027) * 11) % 20; // Demo lunar-festival date offset across years
  const clampDay = (baseDay: number, offset: number, maxDay = 28) => {
    const val = baseDay + offset;
    if (val < 1) return Math.min(maxDay, val + 26);
    if (val > maxDay) return ((val - 1) % maxDay) + 1;
    return val;
  };
  const pongalDay = isLeapYear(year) ? 15 : 14;
  const deepavaliDay = clampDay(29, -lunarShift, 30);
  const vinayagarDay = clampDay(14, -Math.round(lunarShift / 2), 28);
  const shivaratriDay = clampDay(6, -Math.round(lunarShift / 3), 28);
  const karthigaiDay = clampDay(14, -Math.round(lunarShift / 2), 29);

  return [
    { id: `h-${year}-1`, date: formatIsoDate(year, 1, 1), type: 'BANK', name: { ta: 'ஆங்கிலப் புத்தாண்டு', en: "New Year's Day" }, region: { ta: 'தமிழ்நாடு', en: 'Tamil Nadu' }, isDemoData: true },
    { id: `h-${year}-2`, date: formatIsoDate(year, 1, pongalDay), type: 'GOVT', name: { ta: 'தைப் பொங்கல்', en: 'Thai Pongal' }, region: { ta: 'தமிழ்நாடு', en: 'Tamil Nadu' }, isDemoData: true },
    { id: `h-${year}-3`, date: formatIsoDate(year, 1, pongalDay + 1), type: 'GOVT', name: { ta: 'திருவள்ளுவர் தினம் / மாட்டுப் பொங்கல்', en: 'Thiruvalluvar Day / Mattu Pongal' }, region: { ta: 'தமிழ்நாடு', en: 'Tamil Nadu' }, isDemoData: true },
    { id: `h-${year}-4`, date: formatIsoDate(year, 1, pongalDay + 2), type: 'GOVT', name: { ta: 'உழவர் திருநாள் / காணும் பொங்கல்', en: 'Uzhavar Thirunal' }, region: { ta: 'தமிழ்நாடு', en: 'Tamil Nadu' }, isDemoData: true },
    { id: `h-${year}-5`, date: formatIsoDate(year, 1, 26), type: 'GOVT', name: { ta: 'குடியரசு தினம்', en: 'Republic Day' }, region: { ta: 'இந்தியா முழுவதும்', en: 'All India' }, isDemoData: true },
    { id: `h-${year}-6`, date: formatIsoDate(year, 3, shivaratriDay), type: 'SCHOOL', name: { ta: 'மகா சிவராத்திரி (மாதிரி)', en: 'Maha Shivaratri (Demo)' }, region: { ta: 'தமிழ்நாடு', en: 'Tamil Nadu' }, isDemoData: true },
    { id: `h-${year}-7`, date: formatIsoDate(year, 4, 1), type: 'BANK', name: { ta: 'வங்கி ஆண்டு கணக்கு முடிவு', en: 'Annual Bank Closing' }, region: { ta: 'இந்தியா முழுவதும்', en: 'All India' }, isDemoData: true },
    { id: `h-${year}-8`, date: formatIsoDate(year, 4, 14), type: 'GOVT', name: { ta: `தமிழ் புத்தாண்டு (${newTamilYear.ta} ஆண்டு) & அம்பேத்கர் ஜெயந்தி`, en: `Tamil New Year (${newTamilYear.en}) & Ambedkar Jayanti` }, region: { ta: 'தமிழ்நாடு', en: 'Tamil Nadu' }, isDemoData: true },
    { id: `h-${year}-9`, date: formatIsoDate(year, 5, 1), type: 'GOVT', name: { ta: 'மே தினம் (தொழிலாளர் தினம்)', en: 'May Day' }, region: { ta: 'தமிழ்நாடு', en: 'Tamil Nadu' }, isDemoData: true },
    { id: `h-${year}-10`, date: formatIsoDate(year, 8, 15), type: 'GOVT', name: { ta: 'சுதந்திர தினம்', en: 'Independence Day' }, region: { ta: 'இந்தியா முழுவதும்', en: 'All India' }, isDemoData: true },
    { id: `h-${year}-11`, date: formatIsoDate(year, 9, vinayagarDay), type: 'GOVT', name: { ta: 'விநாயகர் சதுர்த்தி (மாதிரி)', en: 'Vinayagar Chaturthi (Demo)' }, region: { ta: 'தமிழ்நாடு', en: 'Tamil Nadu' }, isDemoData: true },
    { id: `h-${year}-12`, date: formatIsoDate(year, 10, 2), type: 'GOVT', name: { ta: 'காந்தி ஜெயந்தி', en: 'Gandhi Jayanti' }, region: { ta: 'இந்தியா முழுவதும்', en: 'All India' }, isDemoData: true },
    { id: `h-${year}-13`, date: formatIsoDate(year, 10, 9), type: 'GOVT', name: { ta: 'ஆயுத பூஜை / சரஸ்வதி பூஜை (மாதிரி)', en: 'Ayudha Pooja / Saraswathi Pooja (Demo)' }, region: { ta: 'தமிழ்நாடு', en: 'Tamil Nadu' }, isDemoData: true },
    { id: `h-${year}-14`, date: formatIsoDate(year, 10, 10), type: 'SCHOOL', name: { ta: 'விஜயதசமி (மாதிரி)', en: 'Vijayadashami (Demo)' }, region: { ta: 'தமிழ்நாடு', en: 'Tamil Nadu' }, isDemoData: true },
    { id: `h-${year}-15`, date: formatIsoDate(year, 10, deepavaliDay), type: 'GOVT', name: { ta: 'தீபாவளி பண்டிகை (மாதிரி)', en: 'Deepavali (Demo)' }, region: { ta: 'தமிழ்நாடு', en: 'Tamil Nadu' }, isDemoData: true },
    { id: `h-${year}-16`, date: formatIsoDate(year, 11, karthigaiDay), type: 'SCHOOL', name: { ta: 'திருக்கார்த்திகை தீபம் (மாதிரி)', en: 'Karthigai Deepam (Demo)' }, region: { ta: 'தமிழ்நாடு', en: 'Tamil Nadu' }, isDemoData: true },
    { id: `h-${year}-17`, date: formatIsoDate(year, 12, 25), type: 'GOVT', name: { ta: 'கிறிஸ்துமஸ்', en: 'Christmas' }, region: { ta: 'இந்தியா முழுவதும்', en: 'All India' }, isDemoData: true },
  ];
}

// Backwards-compatible default alias
export const DEMO_HOLIDAYS_2027: HolidayItem[] = getDemoHolidaysForYear(2027);

export function getDemoFestivalsForYear(year: number): FestivalRecord[] {
  const holidays = getDemoHolidaysForYear(year);
  const newTamilYear = getTamilSamvatsara(year);
  const findDate = (substr: string, fallback: string) =>
    holidays.find((h) => h.name.en.includes(substr))?.date ?? fallback;

  return [
    { id: `fest-${year}-1`, name: { ta: 'தைப் பொங்கல்', en: 'Thai Pongal' }, date: findDate('Thai Pongal', `${year}-01-14`), tamilDateLabel: { ta: 'தை 1', en: 'Thai 1' }, category: 'major', region: { ta: 'தமிழ்நாடு முழுவதும்', en: 'All Tamil Nadu' }, description: { ta: 'சூரிய பகவானுக்கு நன்றி செலுத்தும் தமிழர் திருநாள் மற்றும் உத்தராயண ஆரம்பம்.', en: 'Tamil harvest thanksgiving festival marking Thai 1 and Uttarayanam.' }, accentColor: '#C59B27', notifyEnabled: true, published: true, isDemoData: true },
    { id: `fest-${year}-2`, name: { ta: 'தைப்பூசம் (பழனி தேர்த்திருவிழா)', en: 'Thai Poosam (Palani Temple Festival)' }, date: `${year}-01-22`, tamilDateLabel: { ta: 'தை 9', en: 'Thai 9' }, category: 'temple', region: { ta: 'பழனி / தமிழ்நாடு', en: 'Palani & Tamil Nadu' }, description: { ta: 'முருகன் கோவில்களில் காவடி, பால்குடம் மற்றும் தேரோட்ட வைபவம்.', en: 'Grand Kavadi and chariot celebrations across Murugan temples.' }, accentColor: '#B91C1C', notifyEnabled: true, published: true, isDemoData: true },
    { id: `fest-${year}-3`, name: { ta: `தமிழ் புத்தாண்டு (${newTamilYear.ta} ஆண்டு)`, en: `Tamil New Year (${newTamilYear.en})` }, date: `${year}-04-14`, tamilDateLabel: { ta: 'சித்திரை 1', en: 'Chithirai 1' }, category: 'major', region: { ta: 'தமிழ்நாடு முழுவதும்', en: 'All Tamil Nadu' }, description: { ta: `${newTamilYear.ta} தமிழ் புத்தாண்டு பிறப்பு, பஞ்சாங்கம் வாசிப்பு மற்றும் மாங்காய் பச்சடி.`, en: `Welcoming Tamil New Year ${newTamilYear.en} with Panchangam reading and celebrations.` }, accentColor: '#0F3D2E', notifyEnabled: true, published: true, isDemoData: true },
    { id: `fest-${year}-4`, name: { ta: 'ஆடிப் பெருக்கு (பதினெட்டாம் பெருக்கு)', en: 'Aadi Perukku' }, date: `${year}-08-03`, tamilDateLabel: { ta: 'ஆடி 18', en: 'Aadi 18' }, category: 'regional', region: { ta: 'காவிரி & கொங்கு மண்டலம்', en: 'Cauvery & Kongu Region' }, description: { ta: 'ஆறுகளுக்கு நன்றி செலுத்தும் பதினெட்டாம் பெருக்கு திருநாள்.', en: 'Auspicious 18th day of Aadi celebrating rivers, fertility, and prosperity.' }, accentColor: '#0F3D2E', notifyEnabled: true, published: true, isDemoData: true },
    { id: `fest-${year}-5`, name: { ta: 'விநாயகர் சதுர்த்தி', en: 'Vinayagar Chaturthi' }, date: findDate('Vinayagar', `${year}-09-04`), tamilDateLabel: { ta: 'ஆவணி', en: 'Avani' }, category: 'major', region: { ta: 'தமிழ்நாடு முழுவதும்', en: 'All Tamil Nadu' }, description: { ta: 'விநாயகப் பெருமான் அவதார தினம் — கொழுக்கட்டை நிவேதன சிறப்பு வழிபாடு.', en: 'Birthday of Lord Vinayagar celebrated with Kozhukattai offerings.' }, accentColor: '#C59B27', notifyEnabled: true, published: true, isDemoData: true },
    { id: `fest-${year}-6`, name: { ta: 'நவராத்திரி & ஆயுத பூஜை', en: 'Navaratri & Ayudha Pooja' }, date: findDate('Ayudha', `${year}-10-09`), tamilDateLabel: { ta: 'புரட்டாசி', en: 'Purattasi' }, category: 'major', region: { ta: 'தமிழ்நாடு முழுவதும்', en: 'All Tamil Nadu' }, description: { ta: 'கொலு வழிபாடு, தொழில் கருவிகள் மற்றும் புத்தகங்களுக்கு சரஸ்வதி பூஜை.', en: 'Golu displays and Saraswathi/Ayudha Pooja honoring tools and learning.' }, accentColor: '#B91C1C', notifyEnabled: true, published: true, isDemoData: true },
    { id: `fest-${year}-7`, name: { ta: 'தீபாவளி பண்டிகை', en: 'Deepavali' }, date: findDate('Deepavali', `${year}-10-29`), tamilDateLabel: { ta: 'ஐப்பசி', en: 'Aippasi' }, category: 'major', region: { ta: 'இந்தியா முழுவதும்', en: 'All India' }, description: { ta: 'கங்கா ஸ்நானம், புத்தாடை, இனிப்புகள் மற்றும் ஒளித் திருநாள்.', en: 'Festival of lights beginning with auspicious early morning Ganga Snanam.' }, accentColor: '#C59B27', notifyEnabled: true, published: true, isDemoData: true },
    { id: `fest-${year}-8`, name: { ta: 'திருக்கார்த்திகை தீபம்', en: 'Karthigai Deepam' }, date: findDate('Karthigai', `${year}-11-14`), tamilDateLabel: { ta: 'கார்த்திகை', en: 'Karthigai' }, category: 'temple', region: { ta: 'திருவண்ணாமலை / தமிழ்நாடு', en: 'Tiruvannamalai & TN' }, description: { ta: 'அண்ணாமலை உச்சியில் மகா தீபம் மற்றும் இல்லங்களில் அகல் விளக்கு வழிபாடு.', en: 'Maha Deepam at Arunachala hill and rows of clay lamps across Tamil homes.' }, accentColor: '#B91C1C', notifyEnabled: true, published: true, isDemoData: true },
    { id: `fest-${year}-9`, name: { ta: 'ஆனைமலை மாசாணியம்மன் குண்டம் திருவிழா', en: 'Anaimalai Masani Amman Kundam Festival' }, date: `${year}-02-09`, tamilDateLabel: { ta: 'தை 27', en: 'Thai 27' }, category: 'regional', region: { ta: 'பொள்ளாச்சி / கோவை', en: 'Pollachi / Coimbatore' }, description: { ta: 'பொள்ளாச்சி ஆனைமலை அருள்மிகு மாசாணியம்மன் ஆலய பிரசித்தி பெற்ற குண்டம் திருவிழா.', en: 'Renowned regional temple festival at Arulmigu Masani Amman Temple, Anaimalai.' }, accentColor: '#0F3D2E', notifyEnabled: false, published: true, isDemoData: true },
  ];
}

export function getDemoMuhurthamsForYear(year: number): MuhurthamRecord[] {
  const shift = ((year - 2027) % 3 + 3) % 3;
  const d = (m: number, day: number) => formatIsoDate(year, m, Math.min(28, day + shift));
  return [
    { id: `muh-${year}-1`, category: 'marriage', date: d(1, 21), tamilDateLabel: { ta: `தை ${8 + shift}`, en: `Thai ${8 + shift}` }, timeRange: '07:30 AM – 09:00 AM', nakshatra: { ta: 'ரோகிணி', en: 'Rohini' }, tithi: { ta: 'சப்தமி', en: 'Saptami' }, rasi: { ta: 'ரிஷபம்', en: 'Rishabam' }, lagnam: { ta: 'மகர லக்னம்', en: 'Magaram Lagnam' }, location: 'Pollachi / Tamil Nadu', notes: { ta: 'வளர்பிறை சுப முகூர்த்தம் — திருமணத்திற்கு மிகவும் உகந்தது', en: 'Valarpirai Subha Muhurtham — Highly auspicious for weddings' }, published: true, isDemoData: true },
    { id: `muh-${year}-2`, category: 'marriage', date: d(5, 19), tamilDateLabel: { ta: `வைகாசி ${5 + shift}`, en: `Vaikasi ${5 + shift}` }, timeRange: '09:00 AM – 10:30 AM', nakshatra: { ta: 'உத்திரம்', en: 'Uthiram' }, tithi: { ta: 'பஞ்சமி', en: 'Panchami' }, rasi: { ta: 'சிம்மம்', en: 'Simmam' }, lagnam: { ta: 'மிதுன லக்னம்', en: 'Mithunam Lagnam' }, location: 'Pollachi / Tamil Nadu', notes: { ta: 'வைகாசி மாத சுப திருமண முகூர்த்தம்', en: 'Auspicious Vaikasi wedding Muhurtham' }, published: true, isDemoData: true },
    { id: `muh-${year}-3`, category: 'engagement', date: d(2, 5), tamilDateLabel: { ta: `தை ${23 + shift}`, en: `Thai ${23 + shift}` }, timeRange: '07:45 AM – 09:15 AM', nakshatra: { ta: 'அஸ்தம்', en: 'Hastham' }, tithi: { ta: 'துவிதியை', en: 'Dwitiya' }, rasi: { ta: 'கன்னி', en: 'Kanni' }, lagnam: { ta: 'கும்ப லக்னம்', en: 'Kumbam Lagnam' }, location: 'Tamil Nadu', notes: { ta: 'நிச்சயதார்த்தம் & சீர்வரிசை நிகழ்வுகளுக்கு சிறந்தது', en: 'Ideal for engagement ceremonies' }, published: true, isDemoData: true },
    { id: `muh-${year}-4`, category: 'housewarming', date: d(2, 14), tamilDateLabel: { ta: `மாசி ${2 + shift}`, en: `Maasi ${2 + shift}` }, timeRange: '06:00 AM – 07:30 AM', nakshatra: { ta: 'மிருகசீரிஷம்', en: 'Mrigashirsha' }, tithi: { ta: 'தசமி', en: 'Dashami' }, rasi: { ta: 'ரிஷபம்', en: 'Rishabam' }, lagnam: { ta: 'மகர லக்னம்', en: 'Magaram Lagnam' }, location: 'Tamil Nadu', notes: { ta: 'புதுமனை புகுவிழா (கிரகப்பிரவேசம்) சுப வேளை', en: 'Auspicious morning slot for Grihapravesam' }, published: true, isDemoData: true },
    { id: `muh-${year}-5`, category: 'vehicle_purchase', date: d(1, 24), tamilDateLabel: { ta: `தை ${11 + shift}`, en: `Thai ${11 + shift}` }, timeRange: '10:30 AM – 11:45 AM', nakshatra: { ta: 'புனர்பூசம்', en: 'Punarpoosam' }, tithi: { ta: 'தசமி', en: 'Dashami' }, rasi: { ta: 'மிதுனம்', en: 'Mithunam' }, lagnam: { ta: 'மீன லக்னம்', en: 'Meenam Lagnam' }, location: 'Tamil Nadu', notes: { ta: 'புதிய வாகனம் வாங்க மற்றும் பதிவு செய்ய உகந்த நேரம்', en: 'Favourable for vehicle delivery & registration' }, published: true, isDemoData: true },
    { id: `muh-${year}-6`, category: 'business_opening', date: d(4, 16), tamilDateLabel: { ta: `சித்திரை ${3 + shift}`, en: `Chithirai ${3 + shift}` }, timeRange: '09:15 AM – 10:30 AM', nakshatra: { ta: 'ரோகிணி', en: 'Rohini' }, tithi: { ta: 'திருதியை', en: 'Tritiya' }, rasi: { ta: 'ரிஷபம்', en: 'Rishabam' }, lagnam: { ta: 'ரிஷப லக்னம்', en: 'Rishabam Lagnam' }, location: 'Tamil Nadu', notes: { ta: 'புதிய கடை / தொழில் நிறுவனம் திறக்க அதிர்ஷ்ட நேரம்', en: 'Prosperous window for new shop / office opening' }, published: true, isDemoData: true },
    { id: `muh-${year}-7`, category: 'ear_piercing', date: d(6, 18), tamilDateLabel: { ta: `ஆனி ${4 + shift}`, en: `Aani ${4 + shift}` }, timeRange: '07:30 AM – 09:00 AM', nakshatra: { ta: 'பூசம்', en: 'Poosam' }, tithi: { ta: 'பஞ்சமி', en: 'Panchami' }, rasi: { ta: 'கடகம்', en: 'Kadagam' }, lagnam: { ta: 'மிதுன லக்னம்', en: 'Mithunam Lagnam' }, location: 'Tamil Nadu', notes: { ta: 'குழந்தைகள் காதணி விழா நடத்த உகந்த சுப நாள்', en: 'Auspicious for child ear piercing ceremony' }, published: true, isDemoData: true },
    { id: `muh-${year}-8`, category: 'naming_ceremony', date: d(8, 22), tamilDateLabel: { ta: `ஆவணி ${6 + shift}`, en: `Avani ${6 + shift}` }, timeRange: '09:00 AM – 10:15 AM', nakshatra: { ta: 'பூசம்', en: 'Poosam' }, tithi: { ta: 'திரயோதசி', en: 'Trayodashi' }, rasi: { ta: 'கடகம்', en: 'Kadagam' }, lagnam: { ta: 'கன்னி லக்னம்', en: 'Kanni Lagnam' }, location: 'Tamil Nadu', notes: { ta: 'பெயர் சூட்டு விழா & தொட்டில் போட சுப வேளை', en: 'Best window for naming & cradle ceremony' }, published: true, isDemoData: true },
    { id: `muh-${year}-9`, category: 'upanayanam', date: d(5, 24), tamilDateLabel: { ta: `வைகாசி ${10 + shift}`, en: `Vaikasi ${10 + shift}` }, timeRange: '06:30 AM – 08:00 AM', nakshatra: { ta: 'அஸ்தம்', en: 'Hastham' }, tithi: { ta: 'தசமி', en: 'Dashami' }, rasi: { ta: 'கன்னி', en: 'Kanni' }, lagnam: { ta: 'ரிஷப லக்னம்', en: 'Rishabam Lagnam' }, location: 'Tamil Nadu', notes: { ta: 'உத்தராயண சுப காலத்தில் உபநயனம் செய்ய உகந்தது', en: 'Uttarayanam auspicious slot for Upanayanam' }, published: true, isDemoData: true },
    { id: `muh-${year}-10`, category: 'bhoomi_pooja', date: d(2, 19), tamilDateLabel: { ta: `மாசி ${7 + shift}`, en: `Maasi ${7 + shift}` }, timeRange: '07:45 AM – 08:45 AM', nakshatra: { ta: 'உத்திரம்', en: 'Uthiram' }, tithi: { ta: 'சப்தமி', en: 'Saptami' }, rasi: { ta: 'சிம்மம்', en: 'Simmam' }, lagnam: { ta: 'கும்ப லக்னம்', en: 'Kumbam Lagnam' }, location: 'Tamil Nadu', notes: { ta: 'புதிய கட்டுமானம் / பூமி பூஜை தொடங்க சிறந்தது', en: 'Favourable for Bhoomi Pooja & foundation' }, published: true, isDemoData: true },
    { id: `muh-${year}-11`, category: 'vastu', date: d(11, 20), tamilDateLabel: { ta: `கார்த்திகை ${4 + shift}`, en: `Karthigai ${4 + shift}` }, timeRange: '09:38 AM – 10:14 AM', nakshatra: { ta: 'பூசம்', en: 'Poosam' }, tithi: { ta: 'ஏகாதசி', en: 'Ekadashi' }, rasi: { ta: 'கடகம்', en: 'Kadagam' }, lagnam: { ta: 'தனுசு லக்னம்', en: 'Dhanusu Lagnam' }, location: 'Tamil Nadu', notes: { ta: 'வாஸ்து புருஷர் விழித்திருக்கும் சுப வாஸ்து நாழிகை (36 நிமிடங்கள்)', en: '36-minute auspicious Vastu Purusha active window' }, published: true, isDemoData: true },
  ];
}

export function getDemoVrathamsForYear(year: number): VrathamRecord[] {
  const shift = ((year - 2027) % 4 + 4) % 4;
  const d = (m: number, day: number) => formatIsoDate(year, m, Math.min(28, day + shift));
  return [
    { id: `vr-${year}-1`, type: 'amavasai', name: { ta: 'தை அமாவாசை', en: 'Thai Amavasai' }, date: d(2, 4), tamilDateLabel: { ta: 'தை', en: 'Thai' }, timing: '06:22 AM – 05:14 PM', significance: { ta: 'முன்னோர்களுக்கு தர்ப்பணம் வழங்க மிகவும் விசேஷமான அமாவாசை.', en: 'Highly sacred day for ancestral Tharpanam and charity.' }, notifyEnabled: true, published: true, isDemoData: true },
    { id: `vr-${year}-2`, type: 'pournami', name: { ta: 'தைப்பூச பௌர்ணமி', en: 'Thai Pournami' }, date: d(1, 20), tamilDateLabel: { ta: 'தை', en: 'Thai' }, timing: 'Full Day', significance: { ta: 'பௌர்ணமி கிரிவலம் மற்றும் சத்யநாராயண பூஜைக்கு உகந்தது.', en: 'Sacred for Girivalam and Satyanarayana Pooja.' }, notifyEnabled: true, published: true, isDemoData: true },
    { id: `vr-${year}-3`, type: 'ekadashi', name: { ta: 'வைகுண்ட ஏகாதசி', en: 'Vaikunta Ekadashi' }, date: d(12, 10), tamilDateLabel: { ta: 'மார்கழி', en: 'Margazhi' }, timing: 'Sunrise to Next Sunrise', significance: { ta: 'மகாவிஷ்ணு பரமபத வாசல் தரிசனம் மற்றும் ஏகாதசி விரதம்.', en: 'Sacred fasting dedicated to Lord Vishnu and Paramapada Vasal.' }, notifyEnabled: true, published: true, isDemoData: true },
    { id: `vr-${year}-4`, type: 'pradosham', name: { ta: 'சனி மகா பிரதோஷம்', en: 'Sani Maha Pradosham' }, date: d(1, 18), tamilDateLabel: { ta: 'தை', en: 'Thai' }, timing: '04:30 PM – 06:00 PM', significance: { ta: 'நந்தி பகவான் மற்றும் சிவபெருமான் அபிஷேக தரிசனம்.', en: 'Evening Shiva & Nandi Abhishekam during Pradosha Kaalam.' }, notifyEnabled: true, published: true, isDemoData: true },
    { id: `vr-${year}-5`, type: 'sashti', name: { ta: 'கந்த சஷ்டி விரதம்', en: 'Skanda Sashti Vratham' }, date: d(11, 4), tamilDateLabel: { ta: 'ஐப்பசி', en: 'Aippasi' }, timing: '06:20 AM – 06:15 PM', significance: { ta: 'முருகப்பெருமான் அருள் வேண்டி சஷ்டி விரதம்.', en: 'Fasting dedicated to Lord Murugan for courage and family harmony.' }, notifyEnabled: true, published: true, isDemoData: true },
    { id: `vr-${year}-6`, type: 'sankatahara_chaturthi', name: { ta: 'சங்கடஹர சதுர்த்தி', en: 'Sankatahara Chaturthi' }, date: d(1, 24), tamilDateLabel: { ta: 'தை', en: 'Thai' }, timing: 'Moonrise 08:42 PM', significance: { ta: 'விநாயகர் வழிபாடு — தடைகள் நீங்கி காரிய சித்தி உண்டாகும்.', en: 'Worship Lord Ganesha until moonrise to remove obstacles.' }, notifyEnabled: true, published: true, isDemoData: true },
    { id: `vr-${year}-7`, type: 'krittikai', name: { ta: 'ஆடி கிருத்திகை', en: 'Aadi Krittikai' }, date: d(7, 25), tamilDateLabel: { ta: 'ஆடி', en: 'Aadi' }, timing: 'Full Day', significance: { ta: 'கார்த்திகை விரதம் இருந்து முருகனை தரிசிக்க விசேஷம்.', en: 'Special Krittikai fasting day for Lord Murugan.' }, notifyEnabled: false, published: true, isDemoData: true },
    { id: `vr-${year}-8`, type: 'shivaratri', name: { ta: 'மகா சிவராத்திரி', en: 'Maha Shivaratri' }, date: d(3, 5), tamilDateLabel: { ta: 'மாசி', en: 'Maasi' }, timing: '4 Kala Pooja (06:00 PM – 06:00 AM)', significance: { ta: 'நான்கு கால சிவபூஜை மற்றும் இரவு கண்விழித்து தியானம்.', en: 'All-night four-kala Shiva worship and meditation.' }, notifyEnabled: true, published: true, isDemoData: true },
    { id: `vr-${year}-9`, type: 'navaratri', name: { ta: 'சாரதா நவராத்திரி', en: 'Sharada Navaratri' }, date: d(10, 1), tamilDateLabel: { ta: 'புரட்டாசி', en: 'Purattasi' }, timing: '9 Days', significance: { ta: 'துர்கை, லட்சுமி, சரஸ்வதி தேவியரை வழிபடும் ஒன்பது இரவுகள்.', en: 'Nine sacred nights honoring Durga, Lakshmi, and Saraswathi.' }, notifyEnabled: true, published: true, isDemoData: true },
  ];
}

// Tamil month solar ingress reference day numbers (multi-year solar rule)
const TAMIL_MONTH_STARTS: { month: number; day: number; tamilMonthIdx: number }[] = [
  { month: 1, day: 14, tamilMonthIdx: 10 }, // Thai
  { month: 2, day: 13, tamilMonthIdx: 11 }, // Maasi
  { month: 3, day: 15, tamilMonthIdx: 12 }, // Panguni
  { month: 4, day: 14, tamilMonthIdx: 1 },  // Chithirai (Tamil New Year)
  { month: 5, day: 15, tamilMonthIdx: 2 },  // Vaikasi
  { month: 6, day: 15, tamilMonthIdx: 3 },  // Aani
  { month: 7, day: 17, tamilMonthIdx: 4 },  // Aadi
  { month: 8, day: 17, tamilMonthIdx: 5 },  // Avani
  { month: 9, day: 17, tamilMonthIdx: 6 },  // Purattasi
  { month: 10, day: 18, tamilMonthIdx: 7 }, // Aippasi
  { month: 11, day: 17, tamilMonthIdx: 8 }, // Karthigai
  { month: 12, day: 16, tamilMonthIdx: 9 }, // Margazhi
];

function getTamilDateInfo(year: number, month: number, day: number): {
  tamilDate: number;
  tamilMonth: BilingualText;
  tamilYear: BilingualText;
  isMonthStart: boolean;
  sunRasiCode: number;
} {
  const currentBoundary = TAMIL_MONTH_STARTS[month - 1];
  const prevBoundary = month === 1 ? TAMIL_MONTH_STARTS[11] : TAMIL_MONTH_STARTS[month - 2];

  let tamilMonthIdx: number;
  let tamilDate: number;
  let isMonthStart = false;

  if (day >= currentBoundary.day) {
    tamilMonthIdx = currentBoundary.tamilMonthIdx;
    tamilDate = day - currentBoundary.day + 1;
    isMonthStart = day === currentBoundary.day;
  } else {
    tamilMonthIdx = prevBoundary.tamilMonthIdx;
    const prevMonthDays = new Date(year, month - 1, 0).getDate();
    tamilDate = prevMonthDays - prevBoundary.day + 1 + day;
  }

  const tamilMonthObj = TAMIL_MONTHS.find((m) => m.index === tamilMonthIdx) ?? TAMIL_MONTHS[0];

  // Dynamic 60-year Samvatsara transition on Chithirai 1 (April 14) for ANY year!
  const afterChithirai1 = month > 4 || (month === 4 && day >= 14);
  const samvatsara = getTamilSamvatsara(afterChithirai1 ? year : year - 1);
  const tamilYear: BilingualText = {
    ta: `${samvatsara.ta} ஆண்டு`,
    en: `${samvatsara.en} Year`,
  };

  return {
    tamilDate,
    tamilMonth: tamilMonthObj.name,
    tamilYear,
    isMonthStart,
    sunRasiCode: tamilMonthIdx,
  };
}

function addMinutesToTime(baseHour: number, baseMin: number, deltaMin: number): string {
  const total = baseHour * 60 + baseMin + deltaMin;
  const wrapped = ((total % 1440) + 1440) % 1440;
  const h24 = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}

function dayIndexFromEpoch(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  const utc = Date.UTC(y, m - 1, d);
  const ref = Date.UTC(2027, 0, 1);
  return Math.round((utc - ref) / 86400000);
}

const RAHU_KALAM_BY_DOW = [
  '04:30 PM – 06:00 PM', '07:30 AM – 09:00 AM', '03:00 PM – 04:30 PM',
  '12:00 PM – 01:30 PM', '01:30 PM – 03:00 PM', '10:30 AM – 12:00 PM', '09:00 AM – 10:30 AM',
];
const YAMAGANDAM_BY_DOW = [
  '12:00 PM – 01:30 PM', '10:30 AM – 12:00 PM', '09:00 AM – 10:30 AM',
  '07:30 AM – 09:00 AM', '06:00 AM – 07:30 AM', '03:00 PM – 04:30 PM', '01:30 PM – 03:00 PM',
];
const KULIGAI_BY_DOW = [
  '03:00 PM – 04:30 PM', '01:30 PM – 03:00 PM', '12:00 PM – 01:30 PM',
  '10:30 AM – 12:00 PM', '09:00 AM – 10:30 AM', '07:30 AM – 09:00 AM', '06:00 AM – 07:30 AM',
];
const NALLA_NERAM_MORNING = [
  '07:30 AM – 08:30 AM', '06:15 AM – 07:15 AM', '07:45 AM – 08:45 AM',
  '09:15 AM – 10:15 AM', '10:30 AM – 11:30 AM', '09:15 AM – 10:15 AM', '07:45 AM – 08:45 AM',
];
const NALLA_NERAM_EVENING = [
  '03:15 PM – 04:15 PM', '04:45 PM – 05:45 PM', '04:45 PM – 05:45 PM',
  '04:45 PM – 05:45 PM', '04:45 PM – 05:45 PM', '04:45 PM – 05:45 PM', '04:45 PM – 05:45 PM',
];
const GOWRI_NALLA_NERAM_MORNING = [
  '10:30 AM – 11:30 AM', '09:30 AM – 10:30 AM', '01:30 PM – 02:30 PM',
  '10:30 AM – 11:30 AM', '12:30 PM – 01:30 PM', '12:30 PM – 01:30 PM', '10:30 AM – 11:30 AM',
];
const GOWRI_NALLA_NERAM_EVENING = [
  '01:30 PM – 02:30 PM', '07:30 PM – 08:30 PM', '07:30 PM – 08:30 PM',
  '06:30 PM – 07:30 PM', '06:30 PM – 07:30 PM', '06:30 PM – 07:30 PM', '09:30 PM – 10:30 PM',
];

export function formatIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getDemoCalendarDay(isoDate: string): CalendarDayRecord {
  const [year, month, day] = isoDate.split('-').map(Number);
  const dt = new Date(year, month - 1, day);
  const dow = dt.getDay();
  const idx = dayIndexFromEpoch(isoDate);
  const tamil = getTamilDateInfo(year, month, day);

  const lunarDay = (((idx + 22) % 30) + 30) % 30;
  const isValarpirai = lunarDay < 15;
  const paksha: BilingualText = isValarpirai
    ? { ta: 'வளர்பிறை (சுக்ல பக்ஷம்)', en: 'Valarpirai (Shukla Paksha)' }
    : { ta: 'தேய்பிறை (கிருஷ்ண பக்ஷம்)', en: 'Theipirai (Krishna Paksha)' };

  let tithiIndex: number;
  if (lunarDay === 14) tithiIndex = 14;
  else if (lunarDay === 29) tithiIndex = 15;
  else tithiIndex = lunarDay % 15;

  const tithi = TITHIS[tithiIndex];
  const nakIdx = (((idx + 12) % 27) + 27) % 27;
  const nakshatra = NAKSHATRAS[nakIdx].name;
  const yoga = YOGAS[(((idx * 3 + 5) % YOGAS.length) + YOGAS.length) % YOGAS.length];
  const karana = KARANAS[(((idx * 2 + 1) % KARANAS.length) + KARANAS.length) % KARANAS.length];

  const isAmavasai = lunarDay === 29;
  const isPournami = lunarDay === 14;
  const isEkadashi = lunarDay === 10 || lunarDay === 25;
  const isPradosham = lunarDay === 12 || lunarDay === 27;
  const isSashti = lunarDay === 5 || lunarDay === 20;
  const isSankatahara = lunarDay === 18;
  const isKrittikai = nakIdx === 2;
  const isKarinaal = [3, 12, 24].includes(tamil.tamilDate) && [4, 7, 10, 12].includes(month);

  const isMuhurtham =
    isValarpirai &&
    !isKarinaal &&
    ![7, 8].includes(tithiIndex) &&
    [0, 1, 3, 4, 5].includes(dow) &&
    (lunarDay === 2 || lunarDay === 4 || lunarDay === 6 || lunarDay === 9 || lunarDay === 11);

  const vrathams: BilingualText[] = [];
  if (isAmavasai) vrathams.push({ ta: 'அமாவாசை', en: 'Amavasai' });
  if (isPournami) vrathams.push({ ta: 'பௌர்ணமி விரதம்', en: 'Pournami Vratham' });
  if (isEkadashi) vrathams.push({ ta: 'ஏகாதசி விரதம்', en: 'Ekadashi Vratham' });
  if (isPradosham) vrathams.push({ ta: 'பிரதோஷம்', en: 'Pradosham' });
  if (isSashti) vrathams.push({ ta: 'சஷ்டி விரதம்', en: 'Sashti Vratham' });
  if (isSankatahara) vrathams.push({ ta: 'சங்கடஹர சதுர்த்தி', en: 'Sankatahara Chaturthi' });
  if (isKrittikai) vrathams.push({ ta: 'கிருத்திகை விரதம்', en: 'Krittikai Vratham' });

  const yearFestivals = getDemoFestivalsForYear(year);
  const yearHolidays = getDemoHolidaysForYear(year);

  const festivals = yearFestivals.filter((f) => f.date === isoDate).map((f) => f.name);
  const holidays: HolidayType[] = yearHolidays.filter((h) => h.date === isoDate).map((h) => h.type);

  let specialNote: BilingualText | undefined;
  if (festivals.length > 0) {
    specialNote = festivals[0];
  } else if (isMuhurtham) {
    specialNote = { ta: 'சுப முகூர்த்த தினம் — சுப காரியங்களுக்கு உகந்த நாள்', en: 'Subha Muhurtham Day — Auspicious for ceremonies' };
  } else if (isKarinaal) {
    specialNote = { ta: 'கரிநாள் — சுப காரியங்களைத் தவிர்ப்பது நல்லது', en: 'Karinaal — Avoid starting major auspicious events' };
  }

  return {
    date: isoDate,
    year,
    month,
    day,
    tamilDate: tamil.tamilDate,
    tamilMonth: tamil.tamilMonth,
    tamilYear: tamil.tamilYear,
    weekday: WEEKDAYS[dow],
    paksha,
    tithi,
    nakshatra,
    yoga,
    karana,
    isAmavasai,
    isPournami,
    isEkadashi,
    isPradosham,
    isSashti,
    isMuhurtham,
    isKarinaal,
    festivals,
    vrathams,
    holidays,
    specialNote,
    isDemoData: true,
  };
}

export function getDemoCalendarMonth(year: number, month: number): CalendarDayRecord[] {
  const daysInMonth = new Date(year, month, 0).getDate();
  const result: CalendarDayRecord[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    result.push(getDemoCalendarDay(formatIsoDate(year, month, d)));
  }
  return result;
}

export function getDemoPanchangam(isoDate: string, locationId = 'pollachi'): PanchangamDailyRecord {
  const location: LocationInfo = LOCATIONS.find((l) => l.id === locationId) ?? LOCATIONS[0];
  const dayRec = getDemoCalendarDay(isoDate);
  const [year, month, day] = isoDate.split('-').map(Number);
  const dt = new Date(year, month - 1, day);
  const dow = dt.getDay();
  const idx = dayIndexFromEpoch(isoDate);
  const tamil = getTamilDateInfo(year, month, day);

  const nakIdx = (((idx + 12) % 27) + 27) % 27;
  const nextNakIdx = (nakIdx + 1) % 27;
  const currentNak = NAKSHATRAS[nakIdx];
  const nextNak = NAKSHATRAS[nextNakIdx];

  const moonRasi = RASIS.find((r) => r.code === currentNak.rasiCode) ?? RASIS[0];
  const sunRasi = RASIS.find((r) => r.code === tamil.sunRasiCode) ?? RASIS[0];

  const affectedRasiCode = ((((moonRasi.code - 8) % 12) + 12) % 12) + 1;
  const affectedRasi = RASIS.find((r) => r.code === affectedRasiCode) ?? RASIS[0];
  const affectedNaks = NAKSHATRAS.filter((n) => n.rasiCode === affectedRasi.code);

  const seasonalOffset = Math.round(Math.cos(((month - 6) / 12) * Math.PI * 2) * -18);
  const locOffset = location.sunriseOffsetMinutes;

  const sunrise = addMinutesToTime(6, 18, seasonalOffset + locOffset);
  const sunset = addMinutesToTime(18, 22, -seasonalOffset + locOffset);
  const moonrise = addMinutesToTime(7 + (((idx % 12) + 12) % 12), (((idx * 17) % 60) + 60) % 60, locOffset);
  const moonset = addMinutesToTime(19 + (((idx % 10) + 10) % 10), (((idx * 23) % 60) + 60) % 60, locOffset);

  const nakEndHour = 14 + (((idx % 8) + 8) % 8);
  const nakEndMin = (((idx * 13) % 60) + 60) % 60;
  const nakTransitionStr = addMinutesToTime(nakEndHour, nakEndMin, locOffset);

  let tamilMonthChange: BilingualText | undefined;
  if (tamil.isMonthStart) {
    tamilMonthChange = {
      ta: `${tamil.tamilMonth.ta} மாதப் பிறப்பு (சூரிய சங்கிராந்தி)`,
      en: `${tamil.tamilMonth.en} Month Begins (Surya Sankranti)`,
    };
  }

  let ayanaChange: BilingualText | undefined;
  if (month === 1 && day === 14) {
    ayanaChange = { ta: 'உத்தராயண புண்ணிய காலம் ஆரம்பம்', en: 'Uttarayanam Begins' };
  } else if (month === 7 && day === 17) {
    ayanaChange = { ta: 'தட்சிணாயன புண்ணிய காலம் ஆரம்பம்', en: 'Dakshinayanam Begins' };
  }

  let eclipseInfo: BilingualText | undefined;
  if (month === 2 && day === 20) {
    eclipseInfo = { ta: 'சந்திர கிரகணம் (மாதிரி குறிப்பு)', en: 'Lunar Eclipse Reference (Demo)' };
  } else if (month === 8 && day === 2) {
    eclipseInfo = { ta: 'சூரிய கிரகணம் (மாதிரி குறிப்பு)', en: 'Solar Eclipse Reference (Demo)' };
  }

  return {
    date: isoDate,
    location,
    tamilDateLabel: {
      ta: `${tamil.tamilMonth.ta} ${tamil.tamilDate}`,
      en: `${tamil.tamilMonth.en} ${tamil.tamilDate}`,
    },
    tamilYear: tamil.tamilYear,
    weekday: dayRec.weekday,
    tithi: { ...dayRec.tithi, endTime: addMinutesToTime(16 + (((idx % 6) + 6) % 6), (((idx * 11) % 60) + 60) % 60, locOffset) },
    nakshatra: { ...currentNak.name, code: currentNak.code, endTime: nakTransitionStr },
    nextNakshatra: { ...nextNak.name, startTime: nakTransitionStr },
    yoga: { ...dayRec.yoga, endTime: addMinutesToTime(19 + (((idx % 4) + 4) % 4), (((idx * 19) % 60) + 60) % 60, locOffset) },
    karana: { ...dayRec.karana, endTime: addMinutesToTime(11 + (((idx % 5) + 5) % 5), (((idx * 7) % 60) + 60) % 60, locOffset) },
    paksha: dayRec.paksha,
    sunRasi: sunRasi.name,
    moonRasi: moonRasi.name,
    sunrise,
    sunset,
    moonrise,
    moonset,
    rahuKalam: RAHU_KALAM_BY_DOW[dow],
    yamagandam: YAMAGANDAM_BY_DOW[dow],
    kuligai: KULIGAI_BY_DOW[dow],
    nallaNeramMorning: NALLA_NERAM_MORNING[dow],
    nallaNeramEvening: NALLA_NERAM_EVENING[dow],
    gowriNallaNeramMorning: GOWRI_NALLA_NERAM_MORNING[dow],
    gowriNallaNeramEvening: GOWRI_NALLA_NERAM_EVENING[dow],
    abhijitMuhurtham: `${addMinutesToTime(11, 56, locOffset)} – ${addMinutesToTime(12, 44, locOffset)}`,
    durmuhurtham: `${addMinutesToTime(10, 12, locOffset)} – ${addMinutesToTime(11, 0, locOffset)}`,
    amritadiYoga: AMRITADI_YOGAS[(((idx % AMRITADI_YOGAS.length) + AMRITADI_YOGAS.length) % AMRITADI_YOGAS.length)],
    chandrashtamam: {
      rasi: affectedRasi.name,
      nakshatras: {
        ta: affectedNaks.map((n) => n.name.ta).join(', '),
        en: affectedNaks.map((n) => n.name.en).join(', '),
      },
    },
    tamilMonthChange,
    ayanaChange,
    eclipseInfo,
    engineVersion: '0.1.0-demo-preview',
    calculationMethod: 'Thirukanitham',
    ayanamsa: 'Lahiri (Chitrapaksha)',
    calculatedAtUtc: `${isoDate}T00:00:00Z`,
    isDemoData: true,
  };
}
