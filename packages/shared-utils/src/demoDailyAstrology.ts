import type {
  BilingualText,
  DailyGocharaPlanetPosition,
  DailyGocharaRecord,
  DailyRasiPalanItem,
  DailyRasiPalanRecord,
  NavagrahaCode,
  RasiCode,
} from '@mithra/types';
import { RASIS } from './constants';

// Full Tamil & English names for the 9 Vedic planets (ZERO abbreviations)
export const NAVAGRAHA_INFO: Record<
  NavagrahaCode,
  {
    name: BilingualText;
    badgeBg: string;
    badgeText: string;
    dotColor: string;
  }
> = {
  SU: { name: { ta: 'சூரியன்', en: 'Sun' }, badgeBg: 'bg-[#FEF3C7]', badgeText: 'text-[#92400E]', dotColor: '#D97706' },
  MO: { name: { ta: 'சந்திரன்', en: 'Moon' }, badgeBg: 'bg-[#E0F2FE]', badgeText: 'text-[#075985]', dotColor: '#0284C7' },
  MA: { name: { ta: 'செவ்வாய்', en: 'Mars' }, badgeBg: 'bg-[#FEE2E2]', badgeText: 'text-[#991B1B]', dotColor: '#DC2626' },
  ME: { name: { ta: 'புதன்', en: 'Mercury' }, badgeBg: 'bg-[#DCFCE7]', badgeText: 'text-[#166534]', dotColor: '#15803D' },
  JU: { name: { ta: 'குரு', en: 'Jupiter' }, badgeBg: 'bg-[#FBF3DC]', badgeText: 'text-[#7A5B0B]', dotColor: '#B45309' },
  VE: { name: { ta: 'சுக்கிரன்', en: 'Venus' }, badgeBg: 'bg-[#FCE7F3]', badgeText: 'text-[#9D174D]', dotColor: '#BE185D' },
  SA: { name: { ta: 'சனி', en: 'Saturn' }, badgeBg: 'bg-[#E2E8F0]', badgeText: 'text-[#1E293B]', dotColor: '#334155' },
  RA: { name: { ta: 'ராகு', en: 'Rahu' }, badgeBg: 'bg-[#F3E8FF]', badgeText: 'text-[#6B21A8]', dotColor: '#7E22CE' },
  KE: { name: { ta: 'கேது', en: 'Ketu' }, badgeBg: 'bg-[#FFEDD5]', badgeText: 'text-[#9A3412]', dotColor: '#C2410C' },
};

export const NAVAGRAHA_ORDER: NavagrahaCode[] = [
  'SU', 'MO', 'MA', 'ME', 'JU', 'VE', 'SA', 'RA', 'KE',
];

function wrapRasi(val: number): RasiCode {
  return ((((Math.floor(val) - 1) % 12) + 12) % 12 + 1) as RasiCode;
}

function daysSinceAnchor(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  const targetUtc = Date.UTC(y, m - 1, d);
  const anchorUtc = Date.UTC(2027, 0, 1);
  return Math.round((targetUtc - anchorUtc) / 86400000);
}

/**
 * Date-based Daily Gochara (Current Planetary Transit) Demo Provider.
 *
 * IMPORTANT:
 * - Strictly separated from personal birth-chart calculations and Rasi Palan predictions.
 * - Prototype DEMO DATA only — does NOT invent degrees, retrograde flags, or live ephemeris accuracy.
 * - Designed to swap directly to `GET /api/v1/astrology/gochara/daily?date=YYYY-MM-DD` (Phase 5 Thirukanitham + Lahiri Engine).
 * - Returns `available: false` with the exact Tamil fallback message outside the demo horizon (2024–2035).
 */
export async function fetchDemoDailyGochara(isoDate: string): Promise<DailyGocharaRecord> {
  const [year, month, day] = isoDate.split('-').map(Number);
  const validFormat = /^\d{4}-\d{2}-\d{2}$/.test(isoDate) && !Number.isNaN(year);

  if (!validFormat || year < 2024 || year > 2035) {
    return {
      date: isoDate,
      available: false,
      sourceType: 'DEMO_SAMPLE',
      positions: [],
      unavailableMessage: {
        ta: 'கோச்சாரத் தகவல்கள் தற்போது கிடைக்கவில்லை',
        en: 'Gochara planetary transit data is currently unavailable for this date.',
      },
      isDemoData: true,
    };
  }

  const deltaDays = daysSinceAnchor(isoDate);

  // Sample transit progression across the 12 Rasis so Prev/Next day navigation clearly updates
  // Moon (~2.25 days/sign) and solar/inner/outer transit windows cleanly without random values.
  const sunSign = wrapRasi(month + (day >= 14 ? 9 : 8)); // Solar month ingress around 14th
  const moonSign = wrapRasi(5 + Math.floor(deltaDays / 2.28)); // Moon transits every ~2.25 days
  const mercurySign = wrapRasi(sunSign + (deltaDays % 27 < 9 ? 0 : deltaDays % 27 < 18 ? 1 : -1));
  const venusSign = wrapRasi(sunSign + (Math.floor(deltaDays / 26) % 3) - 1);
  const marsSign = wrapRasi(8 + Math.floor(deltaDays / 45));
  const jupiterSign = wrapRasi(4 + Math.floor((deltaDays + 180) / 365)); // ~1 year per sign
  const saturnSign = wrapRasi(12 + Math.floor((deltaDays + 260) / 912)); // ~2.5 years per sign
  const rahuSign = wrapRasi(10 - Math.floor((deltaDays + 30) / 548)); // Retrograde ~1.5 years per sign
  const ketuSign = wrapRasi(rahuSign + 6); // Always 7th sign opposite Rahu

  const positions: DailyGocharaPlanetPosition[] = [
    { planet: 'SU', rasiCode: sunSign },
    { planet: 'MO', rasiCode: moonSign },
    { planet: 'MA', rasiCode: marsSign },
    { planet: 'ME', rasiCode: mercurySign },
    { planet: 'JU', rasiCode: jupiterSign },
    { planet: 'VE', rasiCode: venusSign },
    { planet: 'SA', rasiCode: saturnSign },
    { planet: 'RA', rasiCode: rahuSign },
    { planet: 'KE', rasiCode: ketuSign },
  ];

  return {
    date: isoDate,
    available: true,
    sourceType: 'DEMO_SAMPLE',
    positions,
    isDemoData: true,
  };
}

// ============================================================================
// DAILY 12 RASI PALAN DEMO PROVIDER (Synchronized with Selected Date)
// ============================================================================

const DAILY_THEMES: {
  keyword: BilingualText;
  tone: 'positive' | 'balanced' | 'caution';
  oneLine: BilingualText;
  detailed: BilingualText;
  workFinance: BilingualText;
  familyHealth: BilingualText;
  luckyColour: BilingualText;
  remedy: BilingualText;
}[] = [
  {
    keyword: { ta: 'நட்பு', en: 'Harmony' },
    tone: 'positive',
    oneLine: { ta: 'நண்பர்கள் மற்றும் சக பணியாளர்களின் முழு ஆதரவு கிடைக்கும்.', en: 'Warm support from friends and colleagues brightens the day.' },
    detailed: { ta: 'இன்று புதிய அறிமுகங்கள் மற்றும் பழைய நட்புகள் வழியாக மனமகிழ்ச்சியான செய்திகள் வந்து சேரும். கூட்டு முயற்சிகளில் எதிர்பார்த்த வெற்றி கிட்டும்.', en: 'Constructive conversations and long-standing friendships bring encouraging updates and smooth progress on shared goals.' },
    workFinance: { ta: 'அலுவலகப் பணிகள் குறித்த நேரத்தில் முடியும்; மிதமான பணவரவு உண்டு.', en: 'Workplace tasks finish on schedule with steady inflow.' },
    familyHealth: { ta: 'குடும்பத்தில் இனிமையான உரையாடல்; உடல் உற்சாகம் நன்றாக இருக்கும்.', en: 'Pleasant family atmosphere and steady energy levels.' },
    luckyColour: { ta: 'இளம் பச்சை', en: 'Emerald Green' },
    remedy: { ta: 'விநாயகருக்கு அருகம்புல் சாற்றி வழிபடவும்.', en: 'Offer Arugampul to Lord Vinayagar.' },
  },
  {
    keyword: { ta: 'உயர்வு', en: 'Growth' },
    tone: 'positive',
    oneLine: { ta: 'தொழில் மற்றும் தனிப்பட்ட முயற்சிகளில் மதிப்பு உயரும் நாள்.', en: 'Steady rise in recognition across work and personal efforts.' },
    detailed: { ta: 'நீண்ட நாட்களாகத் திட்டமிட்டிருந்த செயலைத் தொடங்க நல்ல சூழல் உருவாகும். மேலதிகாரிகள் மற்றும் பெரியவர்களின் ஆசி கிட்டும்.', en: 'Favourable conditions emerge for advancing planned initiatives with encouragement from elders and mentors.' },
    workFinance: { ta: 'வியாபாரத்தில் புதிய ஆர்டர்கள்; சேமிப்பு உயர வாய்ப்பு.', en: 'Fresh business enquiries and improved savings potential.' },
    familyHealth: { ta: 'வீட்டில் சுப நிகழ்வு குறித்த பேச்சுகள் மகிழ்ச்சி தரும்.', en: 'Auspicious household discussions bring cheer.' },
    luckyColour: { ta: 'பொன்னிற மஞ்சள்', en: 'Antique Gold' },
    remedy: { ta: 'தட்சிணாமூர்த்திக்கு மஞ்சள் மலர் அர்ச்சனை செய்யவும்.', en: 'Offer yellow flowers to Lord Dakshinamurthy.' },
  },
  {
    keyword: { ta: 'கவனம்', en: 'Mindful' },
    tone: 'caution',
    oneLine: { ta: 'அவசர முடிவுகளைத் தவிர்த்து நிதானமாக செயல்பட வேண்டிய நாள்.', en: 'Avoid rushed choices and move with calm deliberation today.' },
    detailed: { ta: 'பேச்சிலும் பணப் பரிவர்த்தனையிலும் தெளிவுடன் செயல்படுவது நன்மை தரும். பயணங்களில் தேவையான முன் எச்சரிக்கை அவசியம்.', en: 'Clear communication and careful financial verification prevent unnecessary misunderstandings.' },
    workFinance: { ta: 'முக்கிய ஆவணங்களை இருமுறை சரிபார்த்து கையொப்பமிடவும்.', en: 'Double-check important documents and expenses before committing.' },
    familyHealth: { ta: 'போதுமான ஓய்வும் நேரத்திற்கு உணவும் ஆரோக்கியத்தைக் காக்கும்.', en: 'Timely meals and adequate rest keep stress low.' },
    luckyColour: { ta: 'வெள்ளை', en: 'Ivory White' },
    remedy: { ta: 'சிவபெருமானுக்கு நெய் தீபம் ஏற்றி தியானம் செய்யவும்.', en: 'Light a ghee lamp to Lord Shiva and meditate.' },
  },
  {
    keyword: { ta: 'மகிழ்ச்சி', en: 'Joyful' },
    tone: 'positive',
    oneLine: { ta: 'குடும்பத்தில் உற்சாகமும் மனநிறைவும் நிறைந்த சுப தினம்.', en: 'Heartwarming family moments and inner contentment prevail.' },
    detailed: { ta: 'இல்லத்தில் விருந்தினர் வருகை அல்லது இனிமையான சந்திப்பு மனதை இலகுவாக்கும். தடைப்பட்டிருந்த வீட்டுப் பணிகள் எளிதில் நிறைவேறும்.', en: 'Pleasant gatherings or warm news from relatives lift spirits while pending home tasks wrap up smoothly.' },
    workFinance: { ta: 'பணியிடத்தில் சுமுகமான சூழல்; தேவையான நிதி உதவிகள் கிடைக்கும்.', en: 'Smooth workflow at the office with comfortable cash flow.' },
    familyHealth: { ta: 'பெற்றோர் மற்றும் குழந்தைகளுடன் மகிழ்ச்சியான நேரம் செலவிடுவீர்கள்.', en: 'Quality family bonding supports emotional wellbeing.' },
    luckyColour: { ta: 'சந்தன நிறம்', en: 'Sandal Cream' },
    remedy: { ta: 'மகாலட்சுமி தாயாருக்கு தாமரை மலர் சாற்றவும்.', en: 'Offer lotus flowers to Goddess Mahalakshmi.' },
  },
  {
    keyword: { ta: 'முன்னேற்றம்', en: 'Progress' },
    tone: 'positive',
    oneLine: { ta: 'நிலுவையில் இருந்த பணிகள் வேகமெடுத்து முன்னேற்றம் தரும்.', en: 'Pending responsibilities pick up pace with visible progress.' },
    detailed: { ta: 'தன்னம்பிக்கையுடன் எடுக்கும் முயற்சிகள் பாராட்டைப் பெற்றுத் தரும். மாணவர்கள் மற்றும் கலைத்துறையினருக்குச் சிறப்பான நாள்.', en: 'Confident execution earns appreciation; especially productive for students and creative professionals.' },
    workFinance: { ta: 'தொழில் விரிவாக்க சிந்தனைகள் வடிவம் பெறும்.', en: 'Business growth ideas take practical shape.' },
    familyHealth: { ta: 'உடல் நலனில் முன்னேற்றம்; மனதில் புதிய உற்சாகம்.', en: 'Renewed vitality and positive outlook.' },
    luckyColour: { ta: 'குங்கும சிவப்பு', en: 'Vermilion' },
    remedy: { ta: 'சூரிய நமஸ்காரம் செய்து ஆதித்ய ஹ்ருதயம் கேட்கவும்.', en: 'Offer morning prayers to Surya Bhagavan.' },
  },
  {
    keyword: { ta: 'லாபம்', en: 'Gain' },
    tone: 'positive',
    oneLine: { ta: 'வணிகம் மற்றும் முதலீடுகளில் எதிர்பார்த்த லாபம் கிடைக்கும்.', en: 'Favourable returns in commerce and planned investments.' },
    detailed: { ta: 'புத்திசாலித்தனமான திட்டமிடல் மூலம் வரவு அதிகரிக்கும். பழைய பாக்கிகள் வசூலாகவும் புதிய ஒப்பந்தங்கள் கைகூடவும் வாய்ப்புண்டு.', en: 'Thoughtful planning improves returns, with overdue receivables clearing and new deals aligning.' },
    workFinance: { ta: 'வியாபார லாபம் மற்றும் நிதி நிலைமை வலுப்பெறும்.', en: 'Strengthening trade margins and financial clarity.' },
    familyHealth: { ta: 'குடும்பத் தேவைகளை நிறைவேற்றுவீர்கள்; ஆரோக்கியம் சீராகும்.', en: 'Household needs are met comfortably with stable health.' },
    luckyColour: { ta: 'ஆழ்ந்த பச்சை', en: 'Deep Green' },
    remedy: { ta: 'பெருமாள் கோவிலில் துளசி மாலை சாற்றி வழிபடவும்.', en: 'Offer Tulasi garland at a Perumal temple.' },
  },
  {
    keyword: { ta: 'சுபம்', en: 'Auspicious' },
    tone: 'positive',
    oneLine: { ta: 'சுப காரியப் பேச்சுகளும் ஆன்மீக ஈடுபாடும் நிறைந்த நாள்.', en: 'Auspicious day for family milestones and spiritual harmony.' },
    detailed: { ta: 'திருமண பேச்சுவார்த்தைகள் மற்றும் குடும்ப ஆலோசனைகளில் சுப முடிவுகள் எட்டப்படும். ஆலய தரிசனம் மன அமைதியைத் தரும்.', en: 'Matrimonial talks and family consultations move toward auspicious outcomes; temple visits bring peace.' },
    workFinance: { ta: 'கூட்டுத் தொழிலில் ஒற்றுமை மற்றும் நியாயமான வருமானம்.', en: 'Balanced partnerships and fair financial flow.' },
    familyHealth: { ta: 'தம்பதியரிடையே அன்பும் புரிதலும் கூடும்.', en: 'Warm harmony and mutual understanding at home.' },
    luckyColour: { ta: 'இளம் நீலம்', en: 'Sky Blue' },
    remedy: { ta: 'அம்மன் சந்நிதியில் விளக்கேற்றி வழிபடவும்.', en: 'Light a lamp at an Amman shrine.' },
  },
  {
    keyword: { ta: 'பொறுமை', en: 'Patience' },
    tone: 'caution',
    oneLine: { ta: 'பொறுமையுடன் காத்திருந்தால் எதிர்பார்த்த நன்மை தானாக அமையும்.', en: 'Steady patience turns delays into lasting advantages.' },
    detailed: { ta: 'சில பணிகளில் சிறிய தாமதம் தோன்றினாலும், அமைதியாகத் தொடர்ந்தால் மாலைக்குள் நல்ல தீர்வு கிடைக்கும். விவாதங்களைத் தவிர்க்கவும்.', en: 'Minor mid-day delays resolve cleanly by evening when handled calmly without heated debates.' },
    workFinance: { ta: 'தேவையற்ற செலவுகளைக் குறைத்து திட்டமிட்டு செலவிடவும்.', en: 'Trim discretionary spending and stick to planned budgets.' },
    familyHealth: { ta: 'தியானம் மற்றும் இளஞ்சூடான நீர் அருந்துவது நன்மை தரும்.', en: 'Quiet meditation and good hydration restore balance.' },
    luckyColour: { ta: 'பவள சிவப்பு', en: 'Coral Red' },
    remedy: { ta: 'முருகப்பெருமானுக்கு கந்த சஷ்டி கவசம் பாராயணம் செய்யவும்.', en: 'Recite Kanda Sashti Kavasam for inner strength.' },
  },
  {
    keyword: { ta: 'வெற்றி', en: 'Success' },
    tone: 'positive',
    oneLine: { ta: 'போட்டி, தேர்வு மற்றும் முக்கிய சந்திப்புகளில் வெற்றி கிட்டும்.', en: 'Favourable outcomes in interviews, exams, and key meetings.' },
    detailed: { ta: 'உங்கள் திறமை வெளிப்படும் நாள். நெடுநாள் முயற்சிக்கு அங்கீகாரம் கிடைத்து மனதில் தன்னம்பிக்கை பெருகும்.', en: 'Your preparation shines today, earning recognition and decisive progress on important milestones.' },
    workFinance: { ta: 'தொழில் முன்னேற்றம் மற்றும் புதிய பொறுப்புகள் தேடி வரும்.', en: 'Career advancement and rewarding new responsibilities.' },
    familyHealth: { ta: 'சுறுசுறுப்பும் ஆரோக்கியமும் துணை நிற்கும்.', en: 'Strong vitality and upbeat mood all day.' },
    luckyColour: { ta: 'மஞ்சள்', en: 'Saffron Gold' },
    remedy: { ta: 'குரு பகவானை வணங்கி பெரியவர்களின் ஆசி பெறவும்.', en: 'Seek elders’ blessings and pray to Guru Bhagavan.' },
  },
  {
    keyword: { ta: 'முயற்சி', en: 'Effort' },
    tone: 'balanced',
    oneLine: { ta: 'விடாமுயற்சியும் ஒழுங்கும் நிலையான பலனைத் தரும் நாள்.', en: 'Disciplined effort lays the groundwork for reliable rewards.' },
    detailed: { ta: 'அன்றாடப் பணிகளை அட்டவணைப்படி முடிப்பது நல்ல திருப்தியைத் தரும். உழைப்புக்கு ஏற்ற மதிப்பு நிச்சயம் உண்டு.', en: 'Structured routines and steady follow-through bring quiet satisfaction and dependable results.' },
    workFinance: { ta: 'கடின உழைப்புக்குப் பலன் உண்டு; சிக்கனத்தில் கவனம் தேவை.', en: 'Hard work pays off steadily; maintain mindful savings.' },
    familyHealth: { ta: 'நடைப்பயிற்சி மற்றும் சீரான தூக்கம் உற்சாகத்தைத் தரும்.', en: 'A light walk and consistent rest sustain stamina.' },
    luckyColour: { ta: 'கருநீலம்', en: 'Royal Blue' },
    remedy: { ta: 'ஆஞ்சநேயர் சந்நிதியில் வெற்றிலை மாலை சாற்றவும்.', en: 'Offer prayers to Lord Anjaneyar.' },
  },
  {
    keyword: { ta: 'நற்பலன்', en: 'Favourable' },
    tone: 'balanced',
    oneLine: { ta: 'புதிய சிந்தனைகளும் சமூக மதிப்பும் நற்பலன்களைத் தரும்.', en: 'Fresh ideas and community goodwill bring favourable outcomes.' },
    detailed: { ta: 'ஆக்கப்பூர்வமான யோசனைகளுக்கு வரவேற்பு கிடைக்கும். தொழில்நுட்பம் மற்றும் கல்வி சார்ந்த முயற்சிகளில் நல்ல முன்னேற்றம்.', en: 'Constructive ideas gain traction, particularly in learning, technology, and community work.' },
    workFinance: { ta: 'எதிர்பாராத சிறு நன்மைகள் மற்றும் சீரான வருமானம்.', en: 'Steady income with pleasant small gains.' },
    familyHealth: { ta: 'குடும்ப உறுப்பினர்களின் ஆதரவு மன அமைதி தரும்.', en: 'Supportive home environment brings calm.' },
    luckyColour: { ta: 'மயில் நீலம்', en: 'Peacock Blue' },
    remedy: { ta: 'நவகிரக சந்நிதியில் எள் தீபம் ஏற்றி வழிபடவும்.', en: 'Light a sesame oil lamp at Navagraha shrine.' },
  },
  {
    keyword: { ta: 'தனவரவு', en: 'Prosperity' },
    tone: 'positive',
    oneLine: { ta: 'பணவரவு மற்றும் ஆன்மீக நிறைவு தரும் மங்களகரமான நாள்.', en: 'Encouraging financial flow paired with spiritual serenity.' },
    detailed: { ta: 'நீண்ட நாள் ஆசைகள் நிறைவேறும் அறிகுறிகள் தென்படும். சேமிப்பு மற்றும் குடும்ப நலனுக்கான நல்ல முடிவுகள் அமையும்.', en: 'Encouraging signs appear for long-held goals, supporting wise family and savings choices.' },
    workFinance: { ta: 'தனவரவு அதிகரிக்கும்; சேமிப்புத் திட்டம் தொடங்க நல்ல நாள்.', en: 'Healthy cash inflow; good day to organize savings.' },
    familyHealth: { ta: 'மனம் அமைதியாகவும் உடல் ஆரோக்கியமாகவும் இருக்கும்.', en: 'Peaceful mindset and balanced physical health.' },
    luckyColour: { ta: 'பொன் மஞ்சள்', en: 'Warm Gold' },
    remedy: { ta: 'அன்னதானம் அல்லது ஏழைகளுக்கு உதவி செய்யவும்.', en: 'Offer Annadhanam or small acts of charity.' },
  },
];

export async function fetchDemoDailyRasiPalan(isoDate: string): Promise<DailyRasiPalanRecord> {
  const [year] = isoDate.split('-').map(Number);
  const validFormat = /^\d{4}-\d{2}-\d{2}$/.test(isoDate) && !Number.isNaN(year);

  if (!validFormat || year < 2024 || year > 2035) {
    return {
      date: isoDate,
      available: false,
      sourceType: 'DEMO_SAMPLE',
      items: [],
      unavailableMessage: {
        ta: 'இன்றைய 12 ராசி பலன்கள் தற்போது கிடைக்கவில்லை',
        en: 'Daily 12 Rasi predictions are currently unavailable for this date.',
      },
      isDemoData: true,
    };
  }

  const deltaDays = daysSinceAnchor(isoDate);

  const items: DailyRasiPalanItem[] = RASIS.map((rasi, idx) => {
    const themeIdx = (((idx + deltaDays) % DAILY_THEMES.length) + DAILY_THEMES.length) % DAILY_THEMES.length;
    const theme = DAILY_THEMES[themeIdx];
    return {
      rasiCode: rasi.code,
      keyword: theme.keyword,
      tone: theme.tone,
      oneLine: theme.oneLine,
      detailed: theme.detailed,
      workFinance: theme.workFinance,
      familyHealth: theme.familyHealth,
      luckyColour: theme.luckyColour,
      luckyNumber: String((((rasi.code * 2 + deltaDays) % 9) + 9) % 9 + 1),
      remedy: theme.remedy,
    };
  });

  return {
    date: isoDate,
    available: true,
    sourceType: 'DEMO_SAMPLE',
    items,
    isDemoData: true,
  };
}
