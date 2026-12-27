import type {
  AdPlanConfig,
  AdminAuditLog,
  AstrologerProfile,
  BiodataDraft,
  BiodataTemplateConfig,
  DailyGenerationBatch,
  FeedbackRecord,
  FestivalRecord,
  GocharaTransitRecord,
  HoroscopeEntry,
  HoroscopePeriod,
  MuhurthamRecord,
  NotificationCampaign,
  PaymentTransaction,
  RasiCode,
  SouthIndianChartData,
  StaffRole,
  StaffUser,
  SubscriptionPlanConfig,
  SystemSettings,
  UserActivityRecord,
  UserProfile,
  UserSubscriptionRecord,
  VrathamRecord,
} from '@mithra/types';
import { RASIS } from './constants';
import { getTodayIst, shiftIstDate } from './istDateFilter';

const IST_TODAY = getTodayIst();
const istDay = (delta: number) => shiftIstDate(IST_TODAY, delta);

// ============================================================================
// DEMO HOROSCOPES (12 Rasis × Daily/Weekly/Monthly/Yearly × 10 Sections)
// ============================================================================

const LUCKY_COLOURS = [
  { ta: 'பொன்னிற மஞ்சள்', en: 'Antique Gold' },
  { ta: 'ஆழ்ந்த பச்சை', en: 'Deep Emerald Green' },
  { ta: 'வெள்ளை / சந்தனம்', en: 'Ivory White' },
  { ta: 'இளம் நீலம்', en: 'Sky Blue' },
  { ta: 'குங்கும சிவப்பு', en: 'Vermilion Red' },
  { ta: 'மயில் நீலம்', en: 'Peacock Blue' },
];

const REMEDIES = [
  { ta: 'அருகிலுள்ள விநாயகர் கோவிலில் அருகம்புல் மாலை சாற்றி வழிபடவும்.', en: 'Offer Arugampul garland at a nearby Vinayagar temple.' },
  { ta: 'முருகப்பெருமானுக்கு நெய் தீபம் ஏற்றி கந்த சஷ்டி கவசம் பாராயணம் செய்யவும்.', en: 'Light a ghee lamp for Lord Murugan and recite Kanda Sashti Kavasam.' },
  { ta: 'மகாலட்சுமி தாயாருக்கு தாமரை மலர் சாற்றி வணங்கவும்.', en: 'Offer lotus flowers to Goddess Mahalakshmi in the evening.' },
  { ta: 'சிவபெருமானுக்கு வில்வ இலை அர்ச்சனை செய்து பிரதோஷ வழிபாடு மேற்கொள்ளவும்.', en: 'Perform Vilva Archana to Lord Shiva for mental clarity and peace.' },
  { ta: 'நவகிரக சந்நிதியில் எள் தீபம் ஏற்றி ஏழைகளுக்கு அன்னதானம் செய்யவும்.', en: 'Light a sesame oil lamp at Navagraha shrine and donate food.' },
  { ta: 'துளசி மாடத்திற்கு தீபம் ஏற்றி விஷ்ணு சஹஸ்ரநாமம் கேட்கவும்.', en: 'Light a lamp near Tulasi and listen to Vishnu Sahasranamam.' },
];

export function generateDemoHoroscopes(): HoroscopeEntry[] {
  const periods: { key: HoroscopePeriod; label: { ta: string; en: string } }[] = [
    { key: 'daily', label: { ta: 'இன்றைய பலன் (ஜன 14, 2027)', en: 'Today (Jan 14, 2027)' } },
    { key: 'weekly', label: { ta: 'வாரப் பலன் (ஜன 11 – ஜன 17)', en: 'Weekly (Jan 11 – Jan 17, 2027)' } },
    { key: 'monthly', label: { ta: 'மாதப் பலன் (தை மாதம் 2027)', en: 'Monthly (Thai / Jan 2027)' } },
    { key: 'yearly', label: { ta: 'ஆண்டுப் பலன் (பிலவங்க 2027)', en: 'Yearly (2027 Plavanga)' } },
  ];

  const entries: HoroscopeEntry[] = [];
  for (const rasi of RASIS) {
    for (const p of periods) {
      const idx = rasi.code;
      entries.push({
        id: `horo-${p.key}-${rasi.code}`,
        rasiCode: rasi.code,
        period: p.key,
        periodLabel: p.label,
        scope: 'GENERAL_RASI',
        general: {
          ta: `${rasi.name.ta} ராசி அன்பர்களுக்கு ${p.key === 'daily' ? 'இன்று' : 'இந்த காலகட்டத்தில்'} புதிய முயற்சிகளில் சாதகமான முன்னேற்றம் காணப்படும். திட்டமிட்ட செயல்கள் குறித்த நேரத்தில் நிறைவேறும்.`,
          en: `For ${rasi.name.en} natives, ${p.key === 'daily' ? 'today brings' : 'this period brings'} steady clarity and constructive momentum. Planned tasks conclude smoothly with timely support.`,
        },
        workBusiness: {
          ta: 'அலுவலகத்தில் உயரதிகாரிகளின் பாராட்டு கிடைக்கும். வியாபாரத்தில் புதிய வாடிக்கையாளர்கள் மற்றும் கூட்டாண்மை வாய்ப்புகள் உருவாகும்.',
          en: 'Recognition from leadership is likely at work. Business owners may close new regional partnerships and see steadier order flow.',
        },
        finance: {
          ta: 'வரவு செலவு சமநிலையில் இருக்கும். பழைய பாக்கிகள் வசூலாகும்; நீண்ட கால சேமிப்பில் கவனம் செலுத்தவும்.',
          en: 'Income and expenses remain balanced. Pending receivables clear gradually; prioritize disciplined long-term savings.',
        },
        family: {
          ta: 'குடும்பத்தில் மகிழ்ச்சியும் ஒற்றுமையும் நிலவும். பெரியவர்களின் ஆலோசனை சுப முடிவுகளுக்கு வழிகாட்டும்.',
          en: 'Warm harmony prevails at home. Advice from elders helps resolve pending household decisions amicably.',
        },
        marriage: {
          ta: 'திருமண பேச்சுவார்த்தைகள் சுபமாக முன்னேறும். தம்பதியரிடையே புரிதலும் அன்பும் அதிகரிக்கும்.',
          en: 'Matrimonial discussions progress favourably. Married couples experience deeper mutual understanding and trust.',
        },
        education: {
          ta: 'மாணவர்களுக்கு கவனம் மற்றும் நினைவாற்றல் சிறப்பாக இருக்கும். போட்டித் தேர்வுகளுக்கு தயாராவோருக்கு நல்ல முன்னேற்றம்.',
          en: 'Students show sharp focus and strong retention. Competitive exam aspirants benefit from structured revision.',
        },
        health: {
          ta: 'உடல் ஆரோக்கியம் சீராக இருக்கும். போதுமான ஓய்வும் சத்தான உணவும் உற்சாகத்தை அதிகரிக்கும்.',
          en: 'Overall vitality remains steady. Adequate hydration, restful sleep, and mindful meals sustain high energy.',
        },
        luckyNumber: String(((idx * 3) % 9) + 1),
        luckyColour: LUCKY_COLOURS[idx % LUCKY_COLOURS.length],
        remedy: REMEDIES[idx % REMEDIES.length],
        status: 'PUBLISHED',
        updatedAt: '2027-01-13T16:30:00Z',
        isDemoData: true,
      });
    }
  }
  return entries;
}

// ============================================================================
// DEFAULT COMMERCIAL CONFIGS (All Admin-Configurable, Never Hardcoded)
// ============================================================================

export const DEMO_SUBSCRIPTION_PLAN: SubscriptionPlanConfig = {
  id: 'plan-daily-horoscope-30',
  name: { ta: 'பிரீமியம் தினசரி ராசி பலன் (30 நாட்கள்)', en: 'Premium Daily Horoscope (30 Days)' },
  priceInr: 30,
  durationDays: 30,
  generationTimeIst: '22:00',
  validationTimeIst: '23:00',
  notificationTimeIst: '00:00',
  isActive: true,
};

export const DEMO_SUBSCRIBERS: UserSubscriptionRecord[] = [
  { id: 'sub-101', userId: 'usr-01', userName: 'கார்த்திகேயன் சுப்பிரமணியம்', mobile: '9842211001', rasiCode: 2, planId: 'plan-daily-horoscope-30', pricePaidInr: 30, startDate: istDay(0), endDate: istDay(30), status: 'ACTIVE', paymentId: 'DEMO_PAY_9001' },
  { id: 'sub-102', userId: 'usr-02', userName: 'மீனாட்சி சுந்தரம்', mobile: '9894022334', rasiCode: 6, planId: 'plan-daily-horoscope-30', pricePaidInr: 30, startDate: istDay(-1), endDate: istDay(29), status: 'ACTIVE', paymentId: 'DEMO_PAY_9002' },
  { id: 'sub-103', userId: 'usr-03', userName: 'Aravind Krishnan', mobile: '9443144556', rasiCode: 1, planId: 'plan-daily-horoscope-30', pricePaidInr: 30, startDate: istDay(-38), endDate: istDay(-8), status: 'EXPIRED', paymentId: 'DEMO_PAY_8840' },
  { id: 'sub-104', userId: 'usr-04', userName: 'கவிதா நடராஜன்', mobile: '9789055667', rasiCode: 7, planId: 'plan-daily-horoscope-30', pricePaidInr: 30, startDate: istDay(-4), endDate: istDay(26), status: 'ACTIVE', paymentId: 'DEMO_PAY_9018' },
  { id: 'sub-105', userId: 'usr-06', userName: 'லட்சுமி நாராயணன்', mobile: '9843166778', rasiCode: 4, planId: 'plan-daily-horoscope-30', pricePaidInr: 30, startDate: istDay(-14), endDate: istDay(16), status: 'ACTIVE', paymentId: 'DEMO_PAY_9024' },
];

export const DEMO_GENERATION_BATCHES: DailyGenerationBatch[] = [
  { id: 'batch-2027-01-15', targetDate: '2027-01-15', generatedAt: '2027-01-14 22:01 IST', validatedAt: '2027-01-14 23:00 IST', status: 'VALIDATED', subscribersTargeted: 1420, deliveredCount: 0, failedCount: 0, notes: 'Ready for 12:00 AM IST midnight push approval' },
  { id: 'batch-2027-01-14', targetDate: '2027-01-14', generatedAt: '2027-01-13 22:00 IST', validatedAt: '2027-01-13 23:02 IST', notifiedAt: '2027-01-14 00:00 IST', status: 'DELIVERED', subscribersTargeted: 1412, deliveredCount: 1408, failedCount: 4, notes: '4 stale device tokens skipped cleanly' },
  { id: 'batch-2027-01-13', targetDate: '2027-01-13', generatedAt: '2027-01-12 22:00 IST', validatedAt: '2027-01-12 23:00 IST', notifiedAt: '2027-01-13 00:00 IST', status: 'DELIVERED', subscribersTargeted: 1395, deliveredCount: 1392, failedCount: 3 },
];

// ============================================================================
// BIODATA TEMPLATE & SAMPLE DRAFT (Manual Rasi + Navamsa Chart)
// ============================================================================

export const DEMO_BIODATA_TEMPLATE: BiodataTemplateConfig = {
  id: 'tpl-default-v1',
  deityImagePreset: 'ganesha',
  headerLogoText: 'VAISHYU',
  headerTitleTa: 'வைஷ்யூ தமிழ் காலண்டர் – திருமண சுயவிவரம்',
  headerTitleEn: 'Vaishyu Tamil Calendar – Matrimonial Biodata',
  companyName: 'Vaishyu Tamil Calendar',
  headerBgHex: '#0F3D2E',
  headerTextHex: '#FBF3DC',
  contactInfo: 'Pollachi, Tamil Nadu',
  website: 'vaishyutamilcalendar.in',
  address: 'Vaishyu Tamil Calendar, Pollachi – 642001',
  footerText: {
    ta: 'வைஷ்யூ தமிழ் காலண்டர் மூலம் உருவாக்கப்பட்ட சுப திருமண சுயவிவரம்',
    en: 'Generated via Vaishyu Tamil Calendar Self-Service Biodata Studio',
  },
  disclaimer: {
    ta: 'குறிப்பு: திருக்கணித லாஹிரி அயனாம்சம் (NASA JPL DE440s) அடிப்படையில் ஜாதக கட்டங்கள் மற்றும் விம்ஷோத்தரி தசா புக்தி தானியங்கியாக கணிக்கப்படுகின்றன.',
    en: 'Disclaimer: Horoscope charts (D1/D9) and Vimshottari Dasha/Bhukti are automatically calculated using Thirukanitham Lahiri Ayanamsa (NASA JPL DE440s).',
  },
  priceInr: 10,
  horoscopeConfig: {
    autoJathagamEnabled: true,
    showRasiChart: true,
    showNavamsaChart: true,
    showDashaBhukti: true,
    showPlanetaryDetails: true,
    chartStyle: 'classic',
    labelLanguage: 'auto',
  },
  fields: [
    { key: 'name', section: 'personal', label: { ta: 'பெயர்', en: 'Full Name' }, mandatory: true, visible: true, order: 1 },
    { key: 'dob', section: 'personal', label: { ta: 'பிறந்த தேதி', en: 'Date of Birth' }, mandatory: true, visible: true, order: 2 },
    { key: 'birthTime', section: 'personal', label: { ta: 'பிறந்த நேரம்', en: 'Birth Time' }, mandatory: true, visible: true, order: 3 },
    { key: 'birthPlace', section: 'personal', label: { ta: 'பிறந்த ஊர்', en: 'Birth Place' }, mandatory: true, visible: true, order: 4 },
    { key: 'height', section: 'personal', label: { ta: 'உயரம்', en: 'Height' }, mandatory: true, visible: true, order: 5 },
    { key: 'caste', section: 'personal', label: { ta: 'சாதி / உட்பிரிவு', en: 'Caste / Sub-caste' }, mandatory: false, visible: true, order: 6 },
    { key: 'rasi', section: 'horoscope', label: { ta: 'ராசி', en: 'Rasi' }, mandatory: true, visible: true, order: 7 },
    { key: 'nakshatra', section: 'horoscope', label: { ta: 'நட்சத்திரம் / பாதம்', en: 'Nakshatra / Pada' }, mandatory: true, visible: true, order: 8 },
    { key: 'kuladeivam', section: 'horoscope', label: { ta: 'குலதெய்வம்', en: 'Kuladeivam' }, mandatory: false, visible: true, order: 9 },
    { key: 'education', section: 'education', label: { ta: 'கல்வித் தகுதி', en: 'Education & Degree' }, mandatory: true, visible: true, order: 10 },
    { key: 'occupation', section: 'education', label: { ta: 'தொழில் / பணி', en: 'Occupation & Company' }, mandatory: true, visible: true, order: 11 },
    { key: 'fatherName', section: 'family', label: { ta: 'தந்தை பெயர்', en: "Father's Name" }, mandatory: true, visible: true, order: 12 },
    { key: 'motherName', section: 'family', label: { ta: 'தாய் பெயர்', en: "Mother's Name" }, mandatory: true, visible: true, order: 13 },
  ],
};

export const SAMPLE_RASI_CHART: SouthIndianChartData = {
  1: ['LG', 'JU'],
  2: ['MO'],
  3: [],
  4: ['MA'],
  5: ['RA'],
  6: [],
  7: ['VE'],
  8: ['SU', 'ME'],
  9: [],
  10: ['SA'],
  11: ['KE'],
  12: [],
};

export const SAMPLE_NAVAMSA_CHART: SouthIndianChartData = {
  1: ['SU'],
  2: [],
  3: ['LG', 'VE'],
  4: ['SA'],
  5: [],
  6: ['MO', 'ME'],
  7: ['RA'],
  8: [],
  9: ['JU'],
  10: [],
  11: ['MA'],
  12: ['KE'],
};

export const DEMO_BIODATA_DRAFT: BiodataDraft = {
  id: 'bio-demo-001',
  language: 'ta',
  profileFor: 'bride',
  birthTimeAccuracy: 'EXACT',
  birthPlaceDetails: null,
  generatedJathagam: null,
  personal: {
    name: 'திவ்யா சுப்பிரமணியம் (Divya Subramaniam)',
    gender: 'Female',
    dob: '1999-05-18',
    age: '27',
    birthTime: '06:42',
    birthPlace: '',
    height: '5 ft 4 in (163 cm)',
    weight: '54 kg',
    maritalStatus: 'திருமணமாகாதவர் (Never Married)',
    physicalFitness: 'நல்ல ஆரோக்கியம் (Normal)',
    religion: 'இந்து (Hindu)',
    caste: 'கொங்கு வேளாளர்',
    subCaste: 'கண்ணன் கூட்டம்',
    motherTongue: 'தமிழ் (Tamil)',
    nationality: 'இந்தியர் (Indian)',
    currentLocation: 'கோயம்புத்தூர் (Coimbatore)',
    displayContactPhone: '',
  },
  horoscope: {
    rasi: 'ரிஷபம் (Rishabam)',
    nakshatra: 'ரோகிணி (Rohini)',
    pada: '2-ம் பாதம் (Pada 2)',
    lagnam: 'மேஷம் (Mesham)',
    gothram: 'சிவ கோத்திரம்',
    kuladeivam: 'அருள்மிகு மாசாணியம்மன், ஆனைமலை',
    rahuKetuDosham: 'இல்லை (No)',
    saniDosham: 'இல்லை (No)',
    otherNotes: 'சுத்த ஜாதகம் — திருமணப் பொருத்தம் பார்க்க உகந்தது.',
  },
  education: {
    education: 'B.E. Computer Science',
    degree: 'B.E. (Honours)',
    occupation: 'Senior Software Engineer',
    company: 'Zoho Corporation',
    workLocation: 'கோயம்புத்தூர் / சென்னை',
    monthlyIncome: '₹1,15,000 / மாதம்',
  },
  family: {
    fatherName: 'சுப்பிரமணியம் கே.',
    fatherOccupation: 'தென்னை விவசாயம் & வணிகம்',
    motherName: 'லட்சுமி சுப்பிரமணியம்',
    motherOccupation: 'இல்லத்தரசி',
    siblings: '1 சகோதரர் (திருமணமானவர்)',
    familyStatus: 'உயர் நடுத்தர குடும்பம்',
    familyType: 'தனிக்குடும்பம் (Nuclear)',
    familyLocation: 'பொள்ளாச்சி, கோயம்புத்தூர் மாவட்டம்',
  },
  rasiChart: SAMPLE_RASI_CHART,
  navamsaChart: SAMPLE_NAVAMSA_CHART,
  paymentStatus: 'UNPAID',
  isDemoData: true,
};

// ============================================================================
// ASTROLOGER MARKETPLACE (Paid Only — Basic starts ₹500)
// ============================================================================

export const DEMO_AD_PLANS: AdPlanConfig[] = [
  {
    id: 'ad-basic',
    tier: 'BASIC',
    name: { ta: 'அடிப்படை திட்டம்', en: 'Basic Listing' },
    priceInr: 500,
    durationDays: 30,
    priority: 10,
    placement: 'City / Town Directory',
    targetingScope: 'CITY',
    displayLabel: { ta: 'சரிபார்க்கப்பட்ட ஜோதிடர்', en: 'Verified Listing' },
    showCrown: false,
    maxSlots: 200,
    activeSlots: 64,
    isAvailable: true,
  },
  {
    id: 'ad-featured',
    tier: 'FEATURED',
    name: { ta: 'சிறப்பு திட்டம்', en: 'Featured Plan' },
    priceInr: 1500,
    durationDays: 30,
    priority: 30,
    placement: 'District Top Shelf',
    targetingScope: 'DISTRICT',
    displayLabel: { ta: 'சிறப்பு ஜோதிடர்', en: 'Featured' },
    showCrown: false,
    maxSlots: 60,
    activeSlots: 28,
    isAvailable: true,
  },
  {
    id: 'ad-premium',
    tier: 'PREMIUM',
    name: { ta: 'பிரீமியம் திட்டம்', en: 'Premium Multi-District' },
    priceInr: 3500,
    durationDays: 45,
    priority: 60,
    placement: 'Multi-District & State Highlight',
    targetingScope: 'MULTI_DISTRICT',
    displayLabel: { ta: 'பிரீமியம் ஜோதிடர்', en: 'Premium' },
    showCrown: true,
    maxSlots: 25,
    activeSlots: 14,
    isAvailable: true,
  },
  {
    id: 'ad-celebrity',
    tier: 'CELEBRITY_SPONSORED',
    name: { ta: 'செலிபிரிட்டி ஸ்பான்சர்டு', en: 'Celebrity Sponsored' },
    priceInr: 7500,
    durationDays: 60,
    priority: 100,
    placement: 'Home Spotlight + All India Top Pin',
    targetingScope: 'ALL_INDIA',
    displayLabel: { ta: 'சிறப்பு ஸ்பான்சர்டு', en: 'Celebrity Sponsored' },
    showCrown: true,
    maxSlots: 8,
    activeSlots: 3,
    isAvailable: true,
  },
];

export const DEMO_ASTROLOGERS: AstrologerProfile[] = [
  {
    id: 'ast-01',
    name: { ta: 'ஜோதிட ரத்னா சி. சண்முகசுந்தரம்', en: 'Jothida Ratna C. Shanmugasundaram' },
    initials: 'SS',
    mobile: '9842212345',
    whatsapp: '9842212345',
    state: 'Tamil Nadu',
    district: 'Coimbatore',
    city: 'Pollachi',
    qualification: { ta: 'M.A. ஜோதிட சாஸ்திரம், திருக்கணித வல்லுநர்', en: 'M.A. Astrology, Thirukanitham Specialist' },
    experienceYears: 24,
    services: ['jathagam', 'marriage_compatibility', 'prasannam', 'dosha_pariharam'],
    languages: ['தமிழ்', 'English'],
    about: {
      ta: '24 ஆண்டுகளாக பொள்ளாச்சி மற்றும் கொங்கு மண்டலத்தில் பாரம்பரிய திருக்கணித ஜாதகம், திருமணப் பொருத்தம் மற்றும் தேவ பிரசன்னம் வழங்கி வருகிறார்.',
      en: '24+ years guiding families across Pollachi and Kongu region with Thirukanitham Jathagam, 10-Porutham marriage matching, and Deva Prasannam.',
    },
    certificates: [
      { name: 'MA_Astrology_Degree_Cert.pdf', verified: true },
      { name: 'Aadhaar_Identity_Masked.pdf', verified: true },
    ],
    verificationStatus: 'APPROVED',
    adPlanId: 'ad-celebrity',
    adStatus: 'ACTIVE',
    adExpiresAt: '2027-03-10',
    targetScope: 'ALL_INDIA',
    targetLocations: ['All India', 'Tamil Nadu', 'Coimbatore', 'Pollachi'],
    impressions: 18420,
    whatsappClicks: 642,
    callClicks: 418,
    createdAt: '2026-11-12',
    isDemoData: true,
  },
  {
    id: 'ast-02',
    name: { ta: 'ஸ்ரீ வித்யா வாஸ்து & ஜோதிடர் கே. பாலசுப்பிரமணியன்', en: 'Sri Vidya K. Balasubramanian' },
    initials: 'KB',
    mobile: '9443087654',
    whatsapp: '9443087654',
    state: 'Tamil Nadu',
    district: 'Coimbatore',
    city: 'Coimbatore',
    qualification: { ta: 'ஜோதிட பூஷணம் & வாஸ்து நிபுணர்', en: 'Jothida Bhooshanam & Vastu Consultant' },
    experienceYears: 18,
    services: ['jathagam', 'vastu', 'numerology', 'gochara'],
    languages: ['தமிழ்', 'English', 'Malayalam'],
    about: {
      ta: 'கோயம்புத்தூர், திருப்பூர் மற்றும் ஈரோடு மாவட்டங்களில் வீடு மற்றும் தொழில் வாஸ்து, எண் கணிதம் மற்றும் கோச்சார பரிகார ஆலோசனை.',
      en: 'Residential & industrial Vastu, Numerology, and Gochara transit remedies across Coimbatore, Tiruppur, and Erode districts.',
    },
    certificates: [{ name: 'Vastu_Diploma_Cert.pdf', verified: true }],
    verificationStatus: 'APPROVED',
    adPlanId: 'ad-premium',
    adStatus: 'ACTIVE',
    adExpiresAt: '2027-02-25',
    targetScope: 'MULTI_DISTRICT',
    targetLocations: ['Coimbatore', 'Tiruppur', 'Erode'],
    impressions: 11230,
    whatsappClicks: 389,
    callClicks: 245,
    createdAt: '2026-12-01',
    isDemoData: true,
  },
  {
    id: 'ast-03',
    name: { ta: 'பண்டிட் ஆர். நாராயண சாஸ்திரி', en: 'Pandit R. Narayana Sastri' },
    initials: 'NS',
    mobile: '9840155432',
    whatsapp: '9840155432',
    state: 'Tamil Nadu',
    district: 'Chennai',
    city: 'Chennai',
    qualification: { ta: 'சம்ஸ்கிருத & ஜோதிட சிரோமணி', en: 'Sanskrit & Jyotisha Siromani' },
    experienceYears: 21,
    services: ['jathagam', 'marriage_compatibility', 'dosha_pariharam', 'gochara'],
    languages: ['தமிழ்', 'English', 'Telugu'],
    about: {
      ta: 'சென்னை மயிலாப்பூரில் பாரம்பரிய ஜாதக கணிப்பு, ராகு-கேது & செவ்வாய் தோஷ நிவர்த்தி ஆலோசனை.',
      en: 'Traditional Mylapore-based astrologer specializing in Jathagam analysis, marriage compatibility, and Rahu-Ketu/Chevvai Dosha guidance.',
    },
    certificates: [{ name: 'Jyotisha_Siromani.pdf', verified: true }],
    verificationStatus: 'APPROVED',
    adPlanId: 'ad-featured',
    adStatus: 'ACTIVE',
    adExpiresAt: '2027-02-18',
    targetScope: 'DISTRICT',
    targetLocations: ['Chennai'],
    impressions: 8450,
    whatsappClicks: 267,
    callClicks: 190,
    createdAt: '2026-12-10',
    isDemoData: true,
  },
  {
    id: 'ast-04',
    name: { ta: 'ஜோதிடர் எம். மீனாட்சி அம்மன்', en: 'Astrologer M. Meenakshi Amman' },
    initials: 'MA',
    mobile: '9789211223',
    whatsapp: '9789211223',
    state: 'Tamil Nadu',
    district: 'Madurai',
    city: 'Madurai',
    qualification: { ta: 'Diploma in Vedic Astrology & Numerology', en: 'Diploma in Vedic Astrology & Numerology' },
    experienceYears: 12,
    services: ['marriage_compatibility', 'numerology', 'prasannam'],
    languages: ['தமிழ்', 'English'],
    about: {
      ta: 'மதுரையில் குழந்தை பெயர் சூட்டல் எண் கணிதம், திருமணப் பொருத்தம் மற்றும் சோழி பிரசன்னம்.',
      en: 'Baby naming numerology, marriage matching, and Sozhi Prasannam specialist based in Madurai.',
    },
    certificates: [{ name: 'Astrology_Diploma.pdf', verified: true }],
    verificationStatus: 'APPROVED',
    adPlanId: 'ad-basic',
    adStatus: 'ACTIVE',
    adExpiresAt: '2027-02-10',
    targetScope: 'CITY',
    targetLocations: ['Madurai'],
    impressions: 3920,
    whatsappClicks: 128,
    callClicks: 94,
    createdAt: '2026-12-20',
    isDemoData: true,
  },
  {
    id: 'ast-05',
    name: { ta: 'ஜோதிடர் வி. திருநாவுக்கரசு (ஒப்புதல் நிலுவை)', en: 'Astrologer V. Thirunavukkarasu (Pending)' },
    initials: 'VT',
    mobile: '9944188990',
    whatsapp: '9944188990',
    state: 'Tamil Nadu',
    district: 'Trichy',
    city: 'Trichy',
    qualification: { ta: 'B.A. ஜோதிடம், பாரம்பரிய கணிப்பு', en: 'B.A. Astrology, Traditional Calculations' },
    experienceYears: 9,
    services: ['jathagam', 'vastu', 'dosha_pariharam'],
    languages: ['தமிழ்'],
    about: {
      ta: 'திருச்சி ஸ்ரீரங்கம் பகுதியில் ஜாதகம் மற்றும் வாஸ்து ஆலோசனை வழங்கி வருகிறேன்.',
      en: 'Providing Jathagam and Vastu consultation around Srirangam, Trichy.',
    },
    certificates: [{ name: 'BA_Astrology_Trichy.pdf', verified: false }],
    verificationStatus: 'PENDING',
    adPlanId: 'ad-featured',
    adStatus: 'PENDING_PAYMENT',
    targetScope: 'DISTRICT',
    targetLocations: ['Trichy'],
    impressions: 0,
    whatsappClicks: 0,
    callClicks: 0,
    createdAt: '2027-01-12',
    isDemoData: true,
  },
];

// ============================================================================
// MUHURTHAM, VRATHAM, FESTIVALS & GOCHARA DEMO DATA
// ============================================================================

export const DEMO_MUHURTHAMS: MuhurthamRecord[] = [
  { id: 'muh-1', category: 'marriage', date: '2027-01-21', tamilDateLabel: { ta: 'தை 8', en: 'Thai 8' }, timeRange: '07:30 AM – 09:00 AM', nakshatra: { ta: 'ரோகிணி', en: 'Rohini' }, tithi: { ta: 'சப்தமி', en: 'Saptami' }, rasi: { ta: 'ரிஷபம்', en: 'Rishabam' }, lagnam: { ta: 'மகர லக்னம்', en: 'Magaram Lagnam' }, location: 'Pollachi / Tamil Nadu', notes: { ta: 'வளர்பிறை சுப முகூர்த்தம் — திருமணத்திற்கு மிகவும் உகந்தது', en: 'Valarpirai Subha Muhurtham — Highly auspicious for weddings' }, published: true, isDemoData: true },
  { id: 'muh-2', category: 'marriage', date: '2027-01-29', tamilDateLabel: { ta: 'தை 16', en: 'Thai 16' }, timeRange: '09:00 AM – 10:30 AM', nakshatra: { ta: 'உத்திரம்', en: 'Uthiram' }, tithi: { ta: 'பஞ்சமி', en: 'Panchami' }, rasi: { ta: 'சிம்மம்', en: 'Simmam' }, lagnam: { ta: 'மீன லக்னம்', en: 'Meenam Lagnam' }, location: 'Pollachi / Tamil Nadu', notes: { ta: 'திருமணம் & நிச்சயதார்த்தத்திற்கு சுபம்', en: 'Auspicious for Marriage & Engagement' }, published: true, isDemoData: true },
  { id: 'muh-3', category: 'engagement', date: '2027-02-05', tamilDateLabel: { ta: 'தை 23', en: 'Thai 23' }, timeRange: '07:45 AM – 09:15 AM', nakshatra: { ta: 'அஸ்தம்', en: 'Hastham' }, tithi: { ta: 'துவிதியை', en: 'Dwitiya' }, rasi: { ta: 'கன்னி', en: 'Kanni' }, lagnam: { ta: 'கும்ப லக்னம்', en: 'Kumbam Lagnam' }, location: 'Tamil Nadu', notes: { ta: 'நிச்சயதார்த்தம் & சீர்வரிசை நிகழ்வுகளுக்கு சிறந்தது', en: 'Ideal for engagement ceremonies' }, published: true, isDemoData: true },
  { id: 'muh-4', category: 'housewarming', date: '2027-02-14', tamilDateLabel: { ta: 'மாசி 2', en: 'Maasi 2' }, timeRange: '06:00 AM – 07:30 AM', nakshatra: { ta: 'மிருகசீரிஷம்', en: 'Mrigashirsha' }, tithi: { ta: 'தசமி', en: 'Dashami' }, rasi: { ta: 'ரிஷபம்', en: 'Rishabam' }, lagnam: { ta: 'மகர லக்னம்', en: 'Magaram Lagnam' }, location: 'Tamil Nadu', notes: { ta: 'புதுமனை புகுவிழா (கிரகப்பிரவேசம்) சுப வேளை', en: 'Auspicious morning slot for Grihapravesam' }, published: true, isDemoData: true },
  { id: 'muh-5', category: 'vehicle_purchase', date: '2027-01-24', tamilDateLabel: { ta: 'தை 11', en: 'Thai 11' }, timeRange: '10:30 AM – 11:45 AM', nakshatra: { ta: 'புனர்பூசம்', en: 'Punarpoosam' }, tithi: { ta: 'தசமி', en: 'Dashami' }, rasi: { ta: 'மிதுனம்', en: 'Mithunam' }, lagnam: { ta: 'மீன லக்னம்', en: 'Meenam Lagnam' }, location: 'Tamil Nadu', notes: { ta: 'புதிய வாகனம் வாங்க மற்றும் பதிவு செய்ய உகந்த நேரம்', en: 'Favourable for vehicle delivery & registration' }, published: true, isDemoData: true },
  { id: 'muh-6', category: 'business_opening', date: '2027-04-16', tamilDateLabel: { ta: 'சித்திரை 3', en: 'Chithirai 3' }, timeRange: '09:15 AM – 10:30 AM', nakshatra: { ta: 'ரோகிணி', en: 'Rohini' }, tithi: { ta: 'திருதியை', en: 'Tritiya' }, rasi: { ta: 'ரிஷபம்', en: 'Rishabam' }, lagnam: { ta: 'ரிஷப லக்னம்', en: 'Rishabam Lagnam' }, location: 'Tamil Nadu', notes: { ta: 'புதிய கடை / தொழில் நிறுவனம் திறக்க அதிர்ஷ்ட நேரம்', en: 'Prosperous window for new shop / office opening' }, published: true, isDemoData: true },
  { id: 'muh-7', category: 'ear_piercing', date: '2027-05-19', tamilDateLabel: { ta: 'வைகாசி 5', en: 'Vaikasi 5' }, timeRange: '07:30 AM – 09:00 AM', nakshatra: { ta: 'பூசம்', en: 'Poosam' }, tithi: { ta: 'பஞ்சமி', en: 'Panchami' }, rasi: { ta: 'கடகம்', en: 'Kadagam' }, lagnam: { ta: 'மிதுன லக்னம்', en: 'Mithunam Lagnam' }, location: 'Tamil Nadu', notes: { ta: 'குழந்தைகள் காதணி விழா நடத்த உகந்த சுப நாள்', en: 'Auspicious for child ear piercing ceremony' }, published: true, isDemoData: true },
  { id: 'muh-8', category: 'naming_ceremony', date: '2027-01-27', tamilDateLabel: { ta: 'தை 14', en: 'Thai 14' }, timeRange: '09:00 AM – 10:15 AM', nakshatra: { ta: 'பூசம்', en: 'Poosam' }, tithi: { ta: 'திரயோதசி', en: 'Trayodashi' }, rasi: { ta: 'கடகம்', en: 'Kadagam' }, lagnam: { ta: 'மீன லக்னம்', en: 'Meenam Lagnam' }, location: 'Tamil Nadu', notes: { ta: 'பெயர் சூட்டு விழா & தொட்டில் போட சுப வேளை', en: 'Best window for naming & cradle ceremony' }, published: true, isDemoData: true },
  { id: 'muh-9', category: 'upanayanam', date: '2027-05-24', tamilDateLabel: { ta: 'வைகாசி 10', en: 'Vaikasi 10' }, timeRange: '06:30 AM – 08:00 AM', nakshatra: { ta: 'அஸ்தம்', en: 'Hastham' }, tithi: { ta: 'தசமி', en: 'Dashami' }, rasi: { ta: 'கன்னி', en: 'Kanni' }, lagnam: { ta: 'ரிஷப லக்னம்', en: 'Rishabam Lagnam' }, location: 'Tamil Nadu', notes: { ta: 'உத்தராயண சுப காலத்தில் உபநயனம் செய்ய உகந்தது', en: 'Uttarayanam auspicious slot for Upanayanam' }, published: true, isDemoData: true },
  { id: 'muh-10', category: 'bhoomi_pooja', date: '2027-02-19', tamilDateLabel: { ta: 'மாசி 7', en: 'Maasi 7' }, timeRange: '07:45 AM – 08:45 AM', nakshatra: { ta: 'உத்திரம்', en: 'Uthiram' }, tithi: { ta: 'சப்தமி', en: 'Saptami' }, rasi: { ta: 'சிம்மம்', en: 'Simmam' }, lagnam: { ta: 'கும்ப லக்னம்', en: 'Kumbam Lagnam' }, location: 'Tamil Nadu', notes: { ta: 'புதிய கட்டுமானம் / பூமி பூஜை தொடங்க சிறந்தது', en: 'Favourable for Bhoomi Pooja & foundation' }, published: true, isDemoData: true },
  { id: 'muh-11', category: 'vastu', date: '2027-01-25', tamilDateLabel: { ta: 'தை 12', en: 'Thai 12' }, timeRange: '09:38 AM – 10:14 AM', nakshatra: { ta: 'பூசம்', en: 'Poosam' }, tithi: { ta: 'ஏகாதசி', en: 'Ekadashi' }, rasi: { ta: 'கடகம்', en: 'Kadagam' }, lagnam: { ta: 'மீன லக்னம்', en: 'Meenam Lagnam' }, location: 'Tamil Nadu', notes: { ta: 'வாஸ்து புருஷர் விழித்திருக்கும் சுப வாஸ்து நாழிகை (36 நிமிடங்கள்)', en: '36-minute auspicious Vastu Purusha active window' }, published: true, isDemoData: true },
];

export const DEMO_VRATHAMS: VrathamRecord[] = [
  { id: 'vr-1', type: 'amavasai', name: { ta: 'தை அமாவாசை', en: 'Thai Amavasai' }, date: '2027-02-06', tamilDateLabel: { ta: 'தை 24', en: 'Thai 24' }, timing: '06:22 AM – 05:14 PM', significance: { ta: 'முன்னோர்களுக்கு தர்ப்பணம் வழங்க மிகவும் விசேஷமான அமாவாசை.', en: 'Highly sacred day for ancestral Tharpanam and charity.' }, notifyEnabled: true, published: true, isDemoData: true },
  { id: 'vr-2', type: 'pournami', name: { ta: 'தைப்பூச பௌர்ணமி', en: 'Thai Pournami' }, date: '2027-01-22', tamilDateLabel: { ta: 'தை 9', en: 'Thai 9' }, timing: 'Full Day', significance: { ta: 'பௌர்ணமி கிரிவலம் மற்றும் சத்யநாராயண பூஜைக்கு உகந்தது.', en: 'Sacred for Girivalam and Satyanarayana Pooja.' }, notifyEnabled: true, published: true, isDemoData: true },
  { id: 'vr-3', type: 'ekadashi', name: { ta: 'சட்திலா ஏகாதசி', en: 'Shattila Ekadashi' }, date: '2027-01-18', tamilDateLabel: { ta: 'தை 5', en: 'Thai 5' }, timing: 'Sunrise to Next Sunrise', significance: { ta: 'மகாவிஷ்ணு வழிபாடு மற்றும் எள் தானம் சிறந்தது.', en: 'Fasting dedicated to Lord Vishnu with sesame charity.' }, notifyEnabled: true, published: true, isDemoData: true },
  { id: 'vr-4', type: 'pradosham', name: { ta: 'சனி மகா பிரதோஷம்', en: 'Sani Maha Pradosham' }, date: '2027-01-20', tamilDateLabel: { ta: 'தை 7', en: 'Thai 7' }, timing: '04:30 PM – 06:00 PM', significance: { ta: 'நந்தி பகவான் மற்றும் சிவபெருமான் அபிஷேக தரிசனம்.', en: 'Evening Shiva & Nandi Abhishekam during Pradosha Kaalam.' }, notifyEnabled: true, published: true, isDemoData: true },
  { id: 'vr-5', type: 'sashti', name: { ta: 'தை சஷ்டி விரதம்', en: 'Thai Sashti Vratham' }, date: '2027-01-28', tamilDateLabel: { ta: 'தை 15', en: 'Thai 15' }, timing: '06:20 AM – 06:15 PM', significance: { ta: 'முருகப்பெருமான் அருள் வேண்டி சஷ்டி விரதம்.', en: 'Fasting dedicated to Lord Murugan for courage and family harmony.' }, notifyEnabled: true, published: true, isDemoData: true },
  { id: 'vr-6', type: 'sankatahara_chaturthi', name: { ta: 'சங்கடஹர சதுர்த்தி', en: 'Sankatahara Chaturthi' }, date: '2027-01-26', tamilDateLabel: { ta: 'தை 13', en: 'Thai 13' }, timing: 'Moonrise 08:42 PM', significance: { ta: 'விநாயகர் வழிபாடு — தடைகள் நீங்கி காரிய சித்தி உண்டாகும்.', en: 'Worship Lord Ganesha until moonrise to remove obstacles.' }, notifyEnabled: true, published: true, isDemoData: true },
  { id: 'vr-7', type: 'krittikai', name: { ta: 'தை கிருத்திகை', en: 'Thai Krittikai' }, date: '2027-01-17', tamilDateLabel: { ta: 'தை 4', en: 'Thai 4' }, timing: 'Full Day', significance: { ta: 'கார்த்திகை விரதம் இருந்து முருகனை தரிசிக்க விசேஷம்.', en: 'Special Krittikai fasting day for Lord Murugan.' }, notifyEnabled: false, published: true, isDemoData: true },
  { id: 'vr-8', type: 'shivaratri', name: { ta: 'மகா சிவராத்திரி', en: 'Maha Shivaratri' }, date: '2027-03-06', tamilDateLabel: { ta: 'மாசி 22', en: 'Maasi 22' }, timing: '4 Kala Pooja (06:00 PM – 06:00 AM)', significance: { ta: 'நான்கு கால சிவபூஜை மற்றும் இரவு கண்விழித்து தியானம்.', en: 'All-night four-kala Shiva worship and meditation.' }, notifyEnabled: true, published: true, isDemoData: true },
  { id: 'vr-9', type: 'navaratri', name: { ta: 'சாரதா நவராத்திரி', en: 'Sharada Navaratri' }, date: '2027-10-01', tamilDateLabel: { ta: 'புரட்டாசி 15', en: 'Purattasi 15' }, timing: '9 Days (Oct 1 – Oct 9)', significance: { ta: 'துர்கை, லட்சுமி, சரஸ்வதி தேவியரை வழிபடும் ஒன்பது இரவுகள்.', en: 'Nine sacred nights honoring Durga, Lakshmi, and Saraswathi.' }, notifyEnabled: true, published: true, isDemoData: true },
];

export const DEMO_FESTIVALS: FestivalRecord[] = [
  { id: 'fest-1', name: { ta: 'தைப் பொங்கல்', en: 'Thai Pongal' }, date: '2027-01-14', tamilDateLabel: { ta: 'தை 1', en: 'Thai 1' }, category: 'major', region: { ta: 'தமிழ்நாடு முழுவதும்', en: 'All Tamil Nadu' }, description: { ta: 'சூரிய பகவானுக்கு நன்றி செலுத்தும் தமிழர் திருநாள் மற்றும் உத்தராயண ஆரம்பம்.', en: 'Tamil harvest thanksgiving festival marking Thai 1 and Uttarayanam.' }, accentColor: '#C59B27', notifyEnabled: true, published: true, isDemoData: true },
  { id: 'fest-2', name: { ta: 'தைப்பூசம் (பழனி தேர்த்திருவிழா)', en: 'Thai Poosam (Palani Temple Festival)' }, date: '2027-01-22', tamilDateLabel: { ta: 'தை 9', en: 'Thai 9' }, category: 'temple', region: { ta: 'பழனி / தமிழ்நாடு', en: 'Palani & Tamil Nadu' }, description: { ta: 'முருகன் கோவில்களில் காவடி, பால்குடம் மற்றும் தேரோட்ட வைபவம்.', en: 'Grand Kavadi and chariot celebrations across Murugan temples.' }, accentColor: '#B91C1C', notifyEnabled: true, published: true, isDemoData: true },
  { id: 'fest-3', name: { ta: 'தமிழ் புத்தாண்டு (பிலவங்க ஆண்டு)', en: 'Tamil New Year (Plavanga)' }, date: '2027-04-14', tamilDateLabel: { ta: 'சித்திரை 1', en: 'Chithirai 1' }, category: 'major', region: { ta: 'தமிழ்நாடு முழுவதும்', en: 'All Tamil Nadu' }, description: { ta: 'பிலவங்க தமிழ் புத்தாண்டு பிறப்பு, பஞ்சாங்கம் வாசிப்பு மற்றும் மாங்காய் பச்சடி.', en: 'Welcoming the Tamil New Year Plavanga with Panchangam reading and celebrations.' }, accentColor: '#0F3D2E', notifyEnabled: true, published: true, isDemoData: true },
  { id: 'fest-4', name: { ta: 'விநாயகர் சதுர்த்தி', en: 'Vinayagar Chaturthi' }, date: '2027-09-04', tamilDateLabel: { ta: 'ஆவணி 19', en: 'Avani 19' }, category: 'major', region: { ta: 'தமிழ்நாடு முழுவதும்', en: 'All Tamil Nadu' }, description: { ta: 'விநாயகப் பெருமான் அவதார தினம் — கொழுக்கட்டை நிவேதன சிறப்பு வழிபாடு.', en: 'Birthday of Lord Vinayagar celebrated with Kozhukattai offerings.' }, accentColor: '#C59B27', notifyEnabled: true, published: true, isDemoData: true },
  { id: 'fest-5', name: { ta: 'நவராத்திரி & ஆயுத பூஜை', en: 'Navaratri & Ayudha Pooja' }, date: '2027-10-09', tamilDateLabel: { ta: 'புரட்டாசி 23', en: 'Purattasi 23' }, category: 'major', region: { ta: 'தமிழ்நாடு முழுவதும்', en: 'All Tamil Nadu' }, description: { ta: 'கொலு வழிபாடு, தொழில் கருவிகள் மற்றும் புத்தகங்களுக்கு சரஸ்வதி பூஜை.', en: 'Golu displays and Saraswathi/Ayudha Pooja honoring tools and learning.' }, accentColor: '#B91C1C', notifyEnabled: true, published: true, isDemoData: true },
  { id: 'fest-6', name: { ta: 'தீபாவளி பண்டிகை', en: 'Deepavali' }, date: '2027-10-29', tamilDateLabel: { ta: 'ஐப்பசி 12', en: 'Aippasi 12' }, category: 'major', region: { ta: 'இந்தியா முழுவதும்', en: 'All India' }, description: { ta: 'கங்கா ஸ்நானம், புத்தாடை, இனிப்புகள் மற்றும் ஒளித் திருநாள்.', en: 'Festival of lights beginning with auspicious early morning Ganga Snanam.' }, accentColor: '#C59B27', notifyEnabled: true, published: true, isDemoData: true },
  { id: 'fest-7', name: { ta: 'திருக்கார்த்திகை தீபம்', en: 'Karthigai Deepam' }, date: '2027-11-14', tamilDateLabel: { ta: 'ஐப்பசி 28', en: 'Aippasi 28' }, category: 'temple', region: { ta: 'திருவண்ணாமலை / தமிழ்நாடு', en: 'Tiruvannamalai & TN' }, description: { ta: 'அண்ணாமலை உச்சியில் மகா தீபம் மற்றும் இல்லங்களில் அகல் விளக்கு வழிபாடு.', en: 'Maha Deepam at Arunachala hill and rows of clay lamps across Tamil homes.' }, accentColor: '#B91C1C', notifyEnabled: true, published: true, isDemoData: true },
  { id: 'fest-8', name: { ta: 'ஆனைமலை மாசாணியம்மன் குண்டம் திருவிழா', en: 'Anaimalai Masani Amman Kundam Festival' }, date: '2027-02-09', tamilDateLabel: { ta: 'தை 27', en: 'Thai 27' }, category: 'regional', region: { ta: 'பொள்ளாச்சி / கோவை', en: 'Pollachi / Coimbatore' }, description: { ta: 'பொள்ளாச்சி ஆனைமலை அருள்மிகு மாசாணியம்மன் ஆலய பிரசித்தி பெற்ற குண்டம் திருவிழா.', en: 'Renowned regional temple festival at Arulmigu Masani Amman Temple, Anaimalai.' }, accentColor: '#0F3D2E', notifyEnabled: false, published: true, isDemoData: true },
];

function buildRasiEffects(planetTa: string, planetEn: string): GocharaTransitRecord['rasiEffects'] {
  const map = {} as GocharaTransitRecord['rasiEffects'];
  for (const r of RASIS) {
    const mod = r.code % 3;
    const rating = mod === 1 ? 'benefic' : mod === 2 ? 'mixed' : 'caution';
    map[r.code] = {
      rating,
      summary: {
        ta: `${r.name.ta} ராசிக்கு இந்த ${planetTa} ${
          rating === 'benefic'
            ? 'யோக பலன்களையும், தொழில் மற்றும் பொருளாதார உயர்வையும் தரும்.'
            : rating === 'mixed'
              ? 'சமமான பலன்களைத் தரும்; திட்டமிட்ட முயற்சிகள் கைகூடும்.'
              : 'நிதானமும் பொறுமையும் தேவைப்படும் காலம்; முதலீடுகளில் கவனம் தேவை.'
        }`,
        en: `For ${r.name.en}, this ${planetEn} brings ${
          rating === 'benefic'
            ? 'auspicious career growth, recognition, and financial expansion.'
            : rating === 'mixed'
              ? 'balanced results where steady planning yields reliable progress.'
              : 'a phase calling for patience, measured decisions, and conservative spending.'
        }`,
      },
      remedy: REMEDIES[r.code % REMEDIES.length],
    };
  }
  return map;
}

export const DEMO_GOCHARA_TRANSITS: GocharaTransitRecord[] = [
  { id: 'goc-guru', planet: 'guru', title: { ta: 'குரு பெயர்ச்சி 2027 (கடகம் → சிம்மம்)', en: 'Guru Peyarchi 2027 (Kadagam → Simmam)' }, fromRasi: 4, toRasi: 5, startDate: '2027-06-26', endDate: '2028-07-14', summary: { ta: 'தேவகுரு வியாழன் சிம்ம ராசியில் சஞ்சரிப்பதால் 12 ராசிகளுக்கும் ஏற்படும் முக்கிய யோக மாற்றங்கள்.', en: 'Jupiter transits into Simmam (Leo), reshaping fortune, family milestones, and spiritual growth across all 12 Rasis.' }, rasiEffects: buildRasiEffects('குரு பெயர்ச்சி', 'Jupiter Transit'), published: true, isDemoData: true },
  { id: 'goc-sani', planet: 'sani', title: { ta: 'சனி பெயர்ச்சி 2027 (மீனம் சஞ்சாரம்)', en: 'Sani Peyarchi 2027 (Transit in Meenam)' }, fromRasi: 11, toRasi: 12, startDate: '2026-03-29', endDate: '2028-06-03', summary: { ta: 'நீதிமான் சனி பகவான் மீன ராசியில் சஞ்சரிக்கும் ஏழரை, அஷ்டம மற்றும் கண்டக சனி பலன்கள்.', en: 'Saturn continues its disciplined transit through Meenam (Pisces), governing Sade Sati and karmic rewards.' }, rasiEffects: buildRasiEffects('சனி பெயர்ச்சி', 'Saturn Transit'), published: true, isDemoData: true },
  { id: 'goc-rahu', planet: 'rahu', title: { ta: 'ராகு பெயர்ச்சி 2027 (மகரம் சஞ்சாரம்)', en: 'Rahu Peyarchi 2027 (Magaram)' }, fromRasi: 11, toRasi: 10, startDate: '2026-12-05', endDate: '2028-06-24', summary: { ta: 'நிழல் கிரகம் ராகு மகர ராசியில் சஞ்சரிப்பதால் ஏற்படும் தொழில் & வெளிநாட்டு வாய்ப்புகள்.', en: 'Rahu in Magaram activates career ambition, technology, and overseas breakthroughs.' }, rasiEffects: buildRasiEffects('ராகு பெயர்ச்சி', 'Rahu Transit'), published: true, isDemoData: true },
  { id: 'goc-ketu', planet: 'ketu', title: { ta: 'கேது பெயர்ச்சி 2027 (கடகம் சஞ்சாரம்)', en: 'Ketu Peyarchi 2027 (Kadagam)' }, fromRasi: 5, toRasi: 4, startDate: '2026-12-05', endDate: '2028-06-24', summary: { ta: 'ஞானகாரகன் கேது கடக ராசியில் சஞ்சரிப்பதால் ஆன்மீக ஈடுபாடு மற்றும் மனத்தெளிவு.', en: 'Ketu in Kadagam deepens intuition, domestic introspection, and spiritual clarity.' }, rasiEffects: buildRasiEffects('கேது பெயர்ச்சி', 'Ketu Transit'), published: true, isDemoData: true },
  { id: 'goc-mars', planet: 'mars', title: { ta: 'செவ்வாய் பெயர்ச்சி (மாதாந்திர சஞ்சாரம்)', en: 'Mars Transit (Simmam → Kanni)' }, fromRasi: 5, toRasi: 6, startDate: '2027-01-19', endDate: '2027-03-04', summary: { ta: 'பூமிகாரகன் செவ்வாய் பெயர்ச்சி சொத்து, வீரம் மற்றும் ஆரோக்கியத்தில் ஏற்படுத்தும் மாற்றங்கள்.', en: 'Mars transit influencing property matters, drive, and vitality.' }, rasiEffects: buildRasiEffects('செவ்வாய் பெயர்ச்சி', 'Mars Transit'), published: true, isDemoData: true },
  { id: 'goc-sun', planet: 'sun', title: { ta: 'சூரிய பெயர்ச்சி — தை மாத மகர சங்கிராந்தி', en: 'Sun Transit — Makara Sankranti (Thai)' }, fromRasi: 9, toRasi: 10, startDate: '2027-01-14', endDate: '2027-02-12', summary: { ta: 'சூரியன் மகர ராசியில் பிரவேசிக்கும் உத்தராயண தொடக்கப் பலன்கள்.', en: 'Solar ingress into Magaram marking Uttarayanam and administrative vitality.' }, rasiEffects: buildRasiEffects('சூரிய பெயர்ச்சி', 'Sun Transit'), published: true, isDemoData: true },
  { id: 'goc-mercury', planet: 'mercury', title: { ta: 'புதன் பெயர்ச்சி (மகரம்)', en: 'Mercury Transit (Magaram)' }, fromRasi: 9, toRasi: 10, startDate: '2027-01-12', endDate: '2027-01-31', summary: { ta: 'வித்யாகாரகன் புதன் கல்வி, வணிகம் மற்றும் தகவல் தொடர்பில் தரும் பலன்கள்.', en: 'Mercury transit impacting commerce, agreements, and academic performance.' }, rasiEffects: buildRasiEffects('புதன் பெயர்ச்சி', 'Mercury Transit'), published: true, isDemoData: true },
  { id: 'goc-venus', planet: 'venus', title: { ta: 'சுக்கிரன் பெயர்ச்சி (கும்பம்)', en: 'Venus Transit (Kumbam)' }, fromRasi: 10, toRasi: 11, startDate: '2027-01-22', endDate: '2027-02-16', summary: { ta: 'களத்திரகாரகன் சுக்கிரன் திருமண யோகம், கலை மற்றும் சுகபோகங்களில் தரும் பலன்கள்.', en: 'Venus transit enhancing relationships, creative pursuits, and comforts.' }, rasiEffects: buildRasiEffects('சுக்கிரன் பெயர்ச்சி', 'Venus Transit'), published: true, isDemoData: true },
];

// ============================================================================
// ADMIN DEMO USERS, PAYMENTS, CAMPAIGNS, RBAC, AUDIT LOGS & SETTINGS
// ============================================================================

export const DEMO_USERS: UserProfile[] = [
  {
    id: 'usr-01',
    name: 'கார்த்திகேயன் சுப்பிரமணியம்',
    mobile: '9842211001',
    rasiCode: 2,
    nakshatraCode: 4,
    dob: '1994-06-15',
    locationId: 'pollachi',
    state: 'Tamil Nadu',
    district: 'Coimbatore',
    city: 'Pollachi',
    accountStatus: 'ACTIVE',
    registrationSource: 'Android App',
    deviceType: 'Android',
    lastActiveAt: `${istDay(0)} 09:42 IST`,
    language: 'ta',
    birthDetails: { dob: '1994-06-15', birthTime: '06:35', birthPlace: 'Pollachi, Tamil Nadu', gender: 'male', birthTimeAccurate: true },
    notificationPrefs: { dailyPanchangam: true, festivals: true, chandrashtamam: true, premiumHoroscope: true },
    createdAt: istDay(0),
    isDemoData: true,
  },
  {
    id: 'usr-02',
    name: 'மீனாட்சி சுந்தரம்',
    mobile: '9894022334',
    rasiCode: 6,
    nakshatraCode: 13,
    locationId: 'coimbatore',
    state: 'Tamil Nadu',
    district: 'Coimbatore',
    city: 'Coimbatore',
    accountStatus: 'ACTIVE',
    registrationSource: 'Mobile Web',
    deviceType: 'Android',
    lastActiveAt: `${istDay(0)} 08:15 IST`,
    language: 'ta',
    notificationPrefs: { dailyPanchangam: true, festivals: true, chandrashtamam: false, premiumHoroscope: true },
    createdAt: istDay(0),
    isDemoData: true,
  },
  {
    id: 'usr-03',
    name: 'Aravind Krishnan',
    mobile: '9443144556',
    rasiCode: 1,
    nakshatraCode: 1,
    locationId: 'chennai',
    state: 'Tamil Nadu',
    district: 'Chennai',
    city: 'Chennai',
    accountStatus: 'ACTIVE',
    registrationSource: 'Desktop Web',
    deviceType: 'Web',
    lastActiveAt: `${istDay(-1)} 19:20 IST`,
    language: 'en',
    notificationPrefs: { dailyPanchangam: false, festivals: true, chandrashtamam: true, premiumHoroscope: false },
    createdAt: istDay(-1),
    isDemoData: true,
  },
  {
    id: 'usr-04',
    name: 'கவிதா நடராஜன்',
    mobile: '9789055667',
    rasiCode: 7,
    nakshatraCode: 15,
    locationId: 'madurai',
    state: 'Tamil Nadu',
    district: 'Madurai',
    city: 'Madurai',
    accountStatus: 'INACTIVE',
    registrationSource: 'Android App',
    deviceType: 'Android',
    lastActiveAt: `${istDay(-4)} 14:10 IST`,
    language: 'ta',
    deletionRequested: true,
    notificationPrefs: { dailyPanchangam: true, festivals: true, chandrashtamam: true, premiumHoroscope: true },
    createdAt: istDay(-1),
    isDemoData: true,
  },
  {
    id: 'usr-05',
    name: 'சரவணன் பழனிசாமி',
    mobile: '9842512098',
    rasiCode: 5,
    nakshatraCode: 10,
    locationId: 'tiruppur',
    state: 'Tamil Nadu',
    district: 'Tiruppur',
    city: 'Tiruppur',
    accountStatus: 'ACTIVE',
    registrationSource: 'Android App',
    deviceType: 'Android',
    lastActiveAt: `${istDay(0)} 10:05 IST`,
    language: 'ta',
    notificationPrefs: { dailyPanchangam: true, festivals: true, chandrashtamam: true, premiumHoroscope: false },
    createdAt: istDay(-3),
    isDemoData: true,
  },
  {
    id: 'usr-06',
    name: 'லட்சுமி நாராயணன்',
    mobile: '9843166778',
    rasiCode: 4,
    nakshatraCode: 8,
    locationId: 'erode',
    state: 'Tamil Nadu',
    district: 'Erode',
    city: 'Erode',
    accountStatus: 'ACTIVE',
    registrationSource: 'Mobile Web',
    deviceType: 'iOS',
    lastActiveAt: `${istDay(-2)} 21:00 IST`,
    language: 'ta',
    notificationPrefs: { dailyPanchangam: true, festivals: true, chandrashtamam: false, premiumHoroscope: true },
    createdAt: istDay(-5),
    isDemoData: true,
  },
  {
    id: 'usr-07',
    name: 'பிரியா தர்ஷினி',
    mobile: '9788033445',
    rasiCode: 9,
    nakshatraCode: 19,
    locationId: 'trichy',
    state: 'Tamil Nadu',
    district: 'Tiruchirappalli',
    city: 'Trichy',
    accountStatus: 'ACTIVE',
    registrationSource: 'Android App',
    deviceType: 'Android',
    lastActiveAt: `${istDay(-6)} 11:30 IST`,
    language: 'ta',
    notificationPrefs: { dailyPanchangam: true, festivals: true, chandrashtamam: true, premiumHoroscope: false },
    createdAt: istDay(-11),
    isDemoData: true,
  },
  {
    id: 'usr-08',
    name: 'Vigneshwaran S.',
    mobile: '9600177889',
    rasiCode: 11,
    nakshatraCode: 24,
    locationId: 'salem',
    state: 'Tamil Nadu',
    district: 'Salem',
    city: 'Salem',
    accountStatus: 'INACTIVE',
    registrationSource: 'Desktop Web',
    deviceType: 'Web',
    lastActiveAt: `${istDay(-35)} 16:40 IST`,
    language: 'en',
    notificationPrefs: { dailyPanchangam: false, festivals: true, chandrashtamam: false, premiumHoroscope: false },
    createdAt: istDay(-36),
    isDemoData: true,
  },
  {
    id: 'usr-09',
    name: 'அருண்மொழி தேவன்',
    mobile: '9442099881',
    rasiCode: 12,
    nakshatraCode: 27,
    locationId: 'thanjavur',
    state: 'Tamil Nadu',
    district: 'Thanjavur',
    city: 'Thanjavur',
    accountStatus: 'ACTIVE',
    registrationSource: 'Android App',
    deviceType: 'Android',
    lastActiveAt: `${istDay(-1)} 07:50 IST`,
    language: 'ta',
    notificationPrefs: { dailyPanchangam: true, festivals: true, chandrashtamam: true, premiumHoroscope: true },
    createdAt: istDay(-40),
    isDemoData: true,
  },
  {
    id: 'usr-10',
    name: 'Deepak Ramamurthy',
    mobile: '9900144552',
    rasiCode: 3,
    nakshatraCode: 7,
    locationId: 'bengaluru',
    state: 'Karnataka',
    district: 'Bengaluru',
    city: 'Bengaluru',
    accountStatus: 'ACTIVE',
    registrationSource: 'Mobile Web',
    deviceType: 'iOS',
    lastActiveAt: `${istDay(-9)} 18:15 IST`,
    language: 'en',
    notificationPrefs: { dailyPanchangam: true, festivals: true, chandrashtamam: false, premiumHoroscope: false },
    createdAt: istDay(-75),
    isDemoData: true,
  },
];

export const DEMO_USER_ACTIVITIES: UserActivityRecord[] = [
  { id: 'act-1', userId: 'usr-01', userName: 'கார்த்திகேயன் சுப்பிரமணியம்', activityDate: `${istDay(0)} 09:42 IST`, lastLoginAt: `${istDay(0)} 06:15 IST`, deviceType: 'Android', activityType: 'PANCHANGAM_VIEW', sessionsTracked: null, isDemoData: true },
  { id: 'act-2', userId: 'usr-02', userName: 'மீனாட்சி சுந்தரம்', activityDate: `${istDay(0)} 08:15 IST`, lastLoginAt: `${istDay(0)} 08:10 IST`, deviceType: 'Android', activityType: 'CALENDAR_VIEW', sessionsTracked: null, isDemoData: true },
  { id: 'act-3', userId: 'usr-05', userName: 'சரவணன் பழனிசாமி', activityDate: `${istDay(0)} 10:05 IST`, lastLoginAt: `${istDay(0)} 10:00 IST`, deviceType: 'Android', activityType: 'HOROSCOPE_READ', sessionsTracked: null, isDemoData: true },
  { id: 'act-4', userId: 'usr-03', userName: 'Aravind Krishnan', activityDate: `${istDay(-1)} 19:20 IST`, lastLoginAt: `${istDay(-1)} 19:12 IST`, deviceType: 'Web', activityType: 'BIODATA_DRAFT', sessionsTracked: null, isDemoData: true },
  { id: 'act-5', userId: 'usr-09', userName: 'அருண்மொழி தேவன்', activityDate: `${istDay(-1)} 07:50 IST`, lastLoginAt: `${istDay(-1)} 07:45 IST`, deviceType: 'Android', activityType: 'LOGIN', sessionsTracked: null, isDemoData: true },
  { id: 'act-6', userId: 'usr-06', userName: 'லட்சுமி நாராயணன்', activityDate: `${istDay(-2)} 21:00 IST`, lastLoginAt: `${istDay(-2)} 20:55 IST`, deviceType: 'iOS', activityType: 'HOROSCOPE_READ', sessionsTracked: null, isDemoData: true },
  { id: 'act-7', userId: 'usr-04', userName: 'கவிதா நடராஜன்', activityDate: `${istDay(-4)} 14:10 IST`, lastLoginAt: `${istDay(-4)} 14:00 IST`, deviceType: 'Android', activityType: 'CALENDAR_VIEW', sessionsTracked: null, isDemoData: true },
  { id: 'act-8', userId: 'usr-07', userName: 'பிரியா தர்ஷினி', activityDate: `${istDay(-6)} 11:30 IST`, lastLoginAt: `${istDay(-6)} 11:25 IST`, deviceType: 'Android', activityType: 'PANCHANGAM_VIEW', sessionsTracked: null, isDemoData: true },
  { id: 'act-9', userId: 'usr-10', userName: 'Deepak Ramamurthy', activityDate: `${istDay(-9)} 18:15 IST`, lastLoginAt: `${istDay(-9)} 18:10 IST`, deviceType: 'iOS', activityType: 'LOGIN', sessionsTracked: null, isDemoData: true },
];

export const DEMO_FEEDBACKS: FeedbackRecord[] = [
  { id: 'FB-1001', userId: 'usr-01', userName: 'கார்த்திகேயன் சுப்பிரமணியம்', category: 'PANCHANGAM_TIMING', subject: 'Pollachi Gowri Nalla Neram display is very clear', message: 'Love the new Daily Calendar screen with full Tamil labels and Gowri Nalla Neram.', submittedAt: `${istDay(0)} 09:50 IST`, status: 'PENDING', isDemoData: true },
  { id: 'FB-1002', userId: 'usr-03', userName: 'Aravind Krishnan', category: 'BIODATA_PDF', subject: 'Requesting extra Kuladeivam town field in Biodata', message: 'Would be great to add an optional Kuladeivam village name field on the 1-page biodata.', submittedAt: `${istDay(-1)} 16:25 IST`, status: 'REVIEWED', isDemoData: true },
  { id: 'FB-1003', userId: 'usr-05', userName: 'சரவணன் பழனிசாமி', category: 'CALENDAR_ACCURACY', subject: 'Request regional temple festival dates for Tiruppur', message: 'Please include Avinashi Appar temple car festival dates for 2027.', submittedAt: `${istDay(-4)} 11:40 IST`, status: 'PENDING', isDemoData: true },
  { id: 'FB-1004', userId: 'usr-07', userName: 'பிரியா தர்ஷினி', category: 'FEATURE_REQUEST', subject: 'Widget for Today Tamil Date on Android', message: 'Looking forward to Android home-screen widget in Capacitor release.', submittedAt: `${istDay(-12)} 14:15 IST`, status: 'RESOLVED', isDemoData: true },
  { id: 'FB-1005', userId: 'usr-08', userName: 'Vigneshwaran S.', category: 'APP_BUG', subject: 'Date selector alignment on small screens', message: 'Checked on 360px screen — much cleaner after mobile header update.', submittedAt: `${istDay(-33)} 10:05 IST`, status: 'RESOLVED', isDemoData: true },
];

export const DEMO_PAYMENTS: PaymentTransaction[] = [
  { id: 'pay-1', transactionRef: 'DEMO_RZP_9001', userId: 'usr-01', userName: 'கார்த்திகேயன் சுப்பிரமணியம்', serviceType: 'HOROSCOPE_SUBSCRIPTION', amountInr: 30, status: 'SUCCESS', method: 'UPI', createdAt: `${istDay(0)} 09:12 IST`, isDemoData: true },
  { id: 'pay-2', transactionRef: 'DEMO_RZP_9002', userId: 'usr-02', userName: 'மீனாட்சி சுந்தரம்', serviceType: 'BIODATA_PDF', amountInr: 10, status: 'SUCCESS', method: 'UPI QR', createdAt: `${istDay(0)} 10:25 IST`, isDemoData: true },
  { id: 'pay-3', transactionRef: 'DEMO_RZP_9003', userId: 'ast-01', userName: 'ஜோதிட ரத்னா சி. சண்முகசுந்தரம்', serviceType: 'ASTROLOGER_AD', amountInr: 7500, status: 'SUCCESS', method: 'NetBanking', createdAt: `${istDay(-1)} 15:40 IST`, isDemoData: true },
  { id: 'pay-4', transactionRef: 'DEMO_RZP_9004', userId: 'ast-02', userName: 'ஸ்ரீ வித்யா கே. பாலசுப்பிரமணியன்', serviceType: 'ASTROLOGER_AD', amountInr: 3500, status: 'SUCCESS', method: 'UPI', createdAt: `${istDay(-3)} 11:18 IST`, isDemoData: true },
  { id: 'pay-5', transactionRef: 'DEMO_RZP_9005', userId: 'usr-03', userName: 'Aravind Krishnan', serviceType: 'BIODATA_PDF', amountInr: 10, status: 'FAILED', method: 'Card', createdAt: `${istDay(-4)} 18:05 IST`, isDemoData: true },
  { id: 'pay-6', transactionRef: 'DEMO_RZP_9006', userId: 'ast-04', userName: 'ஜோதிடர் எம். மீனாட்சி அம்மன்', serviceType: 'ASTROLOGER_AD', amountInr: 500, status: 'SUCCESS', method: 'UPI', createdAt: `${istDay(-12)} 14:30 IST`, isDemoData: true },
  { id: 'pay-7', transactionRef: 'DEMO_RZP_9007', userId: 'usr-06', userName: 'லட்சுமி நாராயணன்', serviceType: 'HOROSCOPE_SUBSCRIPTION', amountInr: 30, status: 'SUCCESS', method: 'UPI', createdAt: `${istDay(-35)} 08:20 IST`, isDemoData: true },
];

export const DEMO_CAMPAIGNS: NotificationCampaign[] = [
  { id: 'cmp-1', title: { ta: 'இன்றைய பஞ்சாங்க சிறப்பு அறிவிப்பு', en: "Today's Morning Panchangam Alert" }, body: { ta: 'இன்றைய நல்ல நேரம் மற்றும் கௌரி நல்ல நேரம் காண்க.', en: "Check today's Nalla Neram and Gowri Nalla Neram." }, type: 'FESTIVAL', targetAudience: 'All Tamil Nadu Users', scheduledFor: `${istDay(0)} 05:30 IST`, status: 'SENT', sentCount: 24500, deliveredCount: 24180, failedCount: 320 },
  { id: 'cmp-2', title: { ta: 'இன்றைய பிரீமியம் ராசி பலன் தயார்', en: 'Daily Premium Horoscope Midnight Push' }, body: { ta: 'உங்கள் நட்சத்திரத்திற்கான 10 அம்ச பலன்கள் மற்றும் பரிகாரம்.', en: 'Read your 10-point daily guidance, lucky colour & remedy.' }, type: 'PREMIUM_HOROSCOPE', targetAudience: 'Active ₹30 Subscribers', scheduledFor: `${istDay(0)} 23:59 IST`, status: 'PENDING', sentCount: 0, deliveredCount: 0, failedCount: 0 },
  { id: 'cmp-3', title: { ta: 'சந்திராஷ்டம எச்சரிக்கை — மிதுன ராசி', en: 'Chandrashtamam Alert — Mithunam Rasi' }, body: { ta: 'இன்று புதிய முதலீடுகள் மற்றும் முக்கிய முடிவுகளில் நிதானம் காக்கவும்.', en: 'Stay mindful today on major decisions and travel.' }, type: 'CHANDRASHTAMAM', targetAudience: 'Mithunam Users', scheduledFor: `${istDay(-1)} 06:00 IST`, status: 'SENT', sentCount: 1980, deliveredCount: 1955, failedCount: 25 },
  { id: 'cmp-4', title: { ta: 'பிரதோஷ விரத நினைவூட்டல்', en: 'Pradosham Evening Reminder' }, body: { ta: 'மாலை 04:30 – 06:00 பிரதோஷ வழிபாடு.', en: 'Evening Pradosham worship from 04:30 PM – 06:00 PM.' }, type: 'CUSTOM', targetAudience: 'Vratham Subscribers', scheduledFor: `${istDay(-5)} 16:00 IST`, status: 'FAILED', sentCount: 4100, deliveredCount: 0, failedCount: 4100 },
];

export const DEMO_STAFF_ROLES: StaffRole[] = [
  {
    id: 'role-super-admin',
    name: 'Super Admin',
    description: 'Full unrestricted access including Astrology Engine configuration, RBAC, and Payment controls.',
    permissions: {
      dashboard: ['view', 'export'],
      users: ['view', 'create', 'edit', 'delete', 'export'],
      calendar: ['view', 'create', 'edit', 'delete', 'publish'],
      panchangam: ['view', 'create', 'edit', 'publish'],
      astrology_engine: ['view', 'edit', 'approve'],
      horoscope: ['view', 'create', 'edit', 'delete', 'publish'],
      subscriptions: ['view', 'edit', 'approve', 'export', 'manage_payments'],
      biodata_pdf: ['view', 'edit', 'publish', 'manage_payments'],
      astrologers: ['view', 'edit', 'approve', 'delete'],
      ad_plans: ['view', 'create', 'edit', 'delete', 'manage_payments'],
      ad_management: ['view', 'create', 'edit', 'publish'],
      mithra_ads: ['view', 'create', 'edit', 'delete', 'approve', 'publish', 'export'],
      analytics_reports: ['view', 'edit', 'export'],
      muhurtham: ['view', 'create', 'edit', 'delete', 'publish'],
      vratham_festivals: ['view', 'create', 'edit', 'delete', 'publish'],
      gochara: ['view', 'create', 'edit', 'delete', 'publish'],
      notifications: ['view', 'create', 'publish'],
      payments: ['view', 'export', 'manage_payments'],
      reports: ['view', 'export'],
      staff_permissions: ['view', 'create', 'edit', 'delete'],
      settings: ['view', 'edit'],
    },
  },
  {
    id: 'role-content-editor',
    name: 'Astrology Content Editor',
    description: 'Manages Horoscopes, Calendar Festivals, Vratham, Muhurtham, and Gochara drafts (No Engine or Payment access).',
    permissions: {
      dashboard: ['view'],
      calendar: ['view', 'create', 'edit'],
      mithra_ads: ['view', 'create', 'edit'],
      horoscope: ['view', 'create', 'edit', 'publish'],
      muhurtham: ['view', 'create', 'edit', 'publish'],
      vratham_festivals: ['view', 'create', 'edit', 'publish'],
      gochara: ['view', 'create', 'edit', 'publish'],
      notifications: ['view', 'create'],
    },
  },
  {
    id: 'role-verification-officer',
    name: 'Astrologer Verification Officer',
    description: 'Reviews astrologer documents and approves/rejects marketplace registrations (No Payment/Engine config).',
    permissions: {
      dashboard: ['view'],
      astrologers: ['view', 'edit', 'approve'],
      ad_plans: ['view'],
      reports: ['view'],
    },
  },
  {
    id: 'role-finance',
    name: 'Finance & Subscriptions Manager',
    description: 'Views revenue reports, reconciles Biodata, Subscription & Ad payments (Read-only on content).',
    permissions: {
      dashboard: ['view', 'export'],
      subscriptions: ['view', 'export', 'manage_payments'],
      biodata_pdf: ['view', 'manage_payments'],
      ad_management: ['view'],
      mithra_ads: ['view', 'export'],
      analytics_reports: ['view', 'export'],
      payments: ['view', 'export', 'manage_payments'],
      reports: ['view', 'export'],
    },
  },
];

export const DEMO_STAFF_USERS: StaffUser[] = [
  { id: 'stf-1', name: 'Mithra Founder (Super Admin)', email: 'founder@mithradigital.demo', roleId: 'role-super-admin', status: 'ACTIVE', lastLogin: '2027-01-14 08:45 IST' },
  { id: 'stf-2', name: 'Senthilvelan (Chief Editor)', email: 'editor@mithradigital.demo', roleId: 'role-content-editor', status: 'ACTIVE', lastLogin: '2027-01-14 09:10 IST' },
  { id: 'stf-3', name: 'Priya Dharshini (Verification)', email: 'verify@mithradigital.demo', roleId: 'role-verification-officer', status: 'ACTIVE', lastLogin: '2027-01-13 17:20 IST' },
  { id: 'stf-4', name: 'Ramesh Babu (Accounts)', email: 'finance@mithradigital.demo', roleId: 'role-finance', status: 'ACTIVE', lastLogin: '2027-01-14 10:02 IST' },
];

export const DEMO_AUDIT_LOGS: AdminAuditLog[] = [
  { id: 'aud-1', actorName: 'Mithra Founder (Super Admin)', actorRole: 'Super Admin', module: 'biodata_pdf', action: 'UPDATE_TEMPLATE', summary: 'Verified header title & ₹10 price for Tamil/English 1-page Biodata PDF', status: 'SUCCESS', timestamp: `${istDay(0)} 09:05 IST` },
  { id: 'aud-2', actorName: 'Priya Dharshini (Verification)', actorRole: 'Astrologer Verification Officer', module: 'astrologers', action: 'APPROVE_PROFILE', summary: 'Approved Astrologer M. Meenakshi Amman after certificate check', status: 'SUCCESS', timestamp: `${istDay(-1)} 17:15 IST` },
  { id: 'aud-3', actorName: 'Senthilvelan (Chief Editor)', actorRole: 'Astrology Content Editor', module: 'horoscope', action: 'PUBLISH_DAILY_BATCH', summary: 'Published 12 Rasi Daily Horoscopes for today', status: 'SUCCESS', timestamp: `${istDay(-1)} 22:14 IST` },
  { id: 'aud-4', actorName: 'Senthilvelan (Chief Editor)', actorRole: 'Astrology Content Editor', module: 'astrology_engine', action: 'EDIT_ENGINE_CONFIG', summary: 'Blocked unauthorized edit to Thirukanitham Ayanamsa parameters (403)', status: 'DENIED', timestamp: `${istDay(-3)} 14:40 IST` },
  { id: 'aud-5', actorName: 'Ramesh Babu (Accounts)', actorRole: 'Finance & Subscriptions Manager', module: 'payments', action: 'EXPORT_REVENUE_CSV', summary: 'Exported filtered revenue report for last month', status: 'SUCCESS', timestamp: `${istDay(-14)} 11:20 IST` },
];

export const DEMO_SYSTEM_SETTINGS: SystemSettings = {
  appName: { ta: 'வைஷ்யூ தமிழ் காலண்டர்', en: 'Vaishyu Tamil Calendar' },
  defaultLocationId: 'pollachi',
  timezone: 'Asia/Kolkata',
  currency: 'INR',
  supportEmail: 'support@vaishyutamilcalendar.in',
  supportPhone: '+91 98422 00000',
  maintenanceMode: false,
  featureToggles: {
    dailyHoroscopeSubscription: true,
    biodataPdfGenerator: true,
    astrologerMarketplace: true,
    gocharaModule: true,
    ecosystemShortcuts: true,
  },
  termsSummary: {
    ta: 'வைஷ்யூ தமிழ் காலண்டர் ஜோதிட மற்றும் பஞ்சாங்க தகவல்கள் பாரம்பரிய திருக்கணித அடிப்படையில் வழங்கப்படுகின்றன.',
    en: 'Vaishyu Tamil Calendar provides Panchangam and astrology guidance based on traditional Thirukanitham conventions.',
  },
  privacySummary: {
    ta: 'பயனர்களின் பிறந்த தேதி, பிறந்த நேரம், ஊர் மற்றும் குடும்ப விவரங்கள் பாதுகாக்கப்படுகின்றன. சுயவிவர PDF-ல் தனிப்பட்ட தொலைபேசி எண் இயல்பாக பகிரப்படாது.',
    en: 'User birth time, birth place, and family details remain strictly private. Biodata PDFs never expose private account phone numbers by default.',
  },
  ecosystemShortcuts: [
    { id: 'eco-1', name: { ta: 'மித்ரா மேட்ரிமோனி', en: 'Mithra Matrimony' }, tagline: { ta: 'நம்பகமான தமிழ் திருமண தளம்', en: 'Trusted Tamil Matrimony' }, url: 'https://matrimony.mithradigital.demo', iconKey: 'matrimony', enabled: true },
    { id: 'eco-2', name: { ta: 'மித்ரா ஷாப்பிங்', en: 'Mithra Shopping' }, tagline: { ta: 'பூஜை பொருட்கள் & பாரம்பரியம்', en: 'Pooja & Cultural Store' }, url: 'https://shopping.mithradigital.demo', iconKey: 'shopping', enabled: true },
    { id: 'eco-3', name: { ta: 'ஆஸ்ட்ரோ 11', en: 'Astro 11' }, tagline: { ta: 'சிறப்பு ஜோதிட வழிகாட்டி', en: 'Astrology Insights Hub' }, url: 'https://astro11.mithradigital.demo', iconKey: 'astro11', enabled: true },
    { id: 'eco-4', name: { ta: 'மித்ரா கிளாசிஃபைட்', en: 'Mithra Classified' }, tagline: { ta: 'உள்ளூர் விளம்பரங்கள்', en: 'Local Tamil Classifieds' }, url: 'https://classified.mithradigital.demo', iconKey: 'classified', enabled: true },
  ],
};
