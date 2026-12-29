/**
 * Vaishyu Tamil Calendar — Astronomical Offline Rasi Palan & Nakshatra Palan Engine
 *
 * Computes deterministic, date-accurate Daily, Weekly, Monthly, and Yearly
 * Rasi Palan (12 Rasis) & Nakshatra Palan (27 Nakshatras) 100% locally offline
 * from actual Moon Transit Rasi & Nakshatra (Gochara House 1..12 + Classical 9-Fold Tarabala).
 *
 * Used strictly as an offline fallback when the device is in Airplane Mode and
 * the requested date/period is not yet cached from the live backend API.
 */

import type { HoroscopePeriod } from '@mithra/types';
import { calculateDailyPanchangamLocal } from './panchangamEngine';

const RASI_META = [
  { code: 1, ta: 'மேஷம்', en: 'Mesham', colorTa: 'சிகப்பு, தங்க நிறம்', colorEn: 'Red, Gold', luckyNum: 9, worshipTa: 'முருகன் வழிபாடு', worshipEn: 'Lord Murugan Worship' },
  { code: 2, ta: 'ரிஷபம்', en: 'Rishabam', colorTa: 'வெள்ளை, இளம் பச்சை', colorEn: 'White, Mint Green', luckyNum: 6, worshipTa: 'மகாலட்சுமி வழிபாடு', worshipEn: 'Goddess Mahalakshmi Worship' },
  { code: 3, ta: 'மிதுனம்', en: 'Mithunam', colorTa: 'பச்சை, மஞ்சள்', colorEn: 'Emerald Green, Yellow', luckyNum: 5, worshipTa: 'மகாவிஷ்ணு வழிபாடு', worshipEn: 'Lord Maha Vishnu Worship' },
  { code: 4, ta: 'கடகம்', en: 'Kadagam', colorTa: 'முத்து வெள்ளை, கிரீம்', colorEn: 'Pearl White, Cream', luckyNum: 2, worshipTa: 'அம்பாள் / பார்வதி வழிபாடு', worshipEn: 'Goddess Parvati Worship' },
  { code: 5, ta: 'சிம்மம்', en: 'Simmam', colorTa: 'ஆரஞ்சு, பொன்னிறம்', colorEn: 'Saffron, Gold', luckyNum: 1, worshipTa: 'சூரிய நமஸ்காரம் & சிவன் வழிபாடு', worshipEn: 'Surya Namaskar & Lord Shiva' },
  { code: 6, ta: 'கன்னி', en: 'Kanni', colorTa: 'மரகதப் பச்சை, சந்தன நிறம்', colorEn: 'Emerald, Sandalwood', luckyNum: 5, worshipTa: 'பெருமாள் வழிபாடு', worshipEn: 'Lord Perumal Worship' },
  { code: 7, ta: 'துலாம்', en: 'Thulam', colorTa: 'வெள்ளை, இளம் நீலம்', colorEn: 'White, Sky Blue', luckyNum: 6, worshipTa: 'மகாலட்சுமி வழிபாடு', worshipEn: 'Goddess Lakshmi Worship' },
  { code: 8, ta: 'விருச்சிகம்', en: 'Viruchigam', colorTa: 'அடர் சிவப்பு, காவி', colorEn: 'Crimson, Ochre', luckyNum: 9, worshipTa: 'முருகன் / துர்க்கை வழிபாடு', worshipEn: 'Lord Murugan & Durga Worship' },
  { code: 9, ta: 'தனுசு', en: 'Dhanusu', colorTa: 'மஞ்சள், தங்க நிறம்', colorEn: 'Yellow, Antique Gold', luckyNum: 3, worshipTa: 'தட்சிணாமூர்த்தி வழிபாடு', worshipEn: 'Lord Dakshinamurthy Worship' },
  { code: 10, ta: 'மகரம்', en: 'Magaram', colorTa: 'கருநீலம், சாம்பல்', colorEn: 'Deep Blue, Slate', luckyNum: 8, worshipTa: 'ஆஞ்சநேயர் வழிபாடு', worshipEn: 'Lord Hanuman Worship' },
  { code: 11, ta: 'கும்பம்', en: 'Kumbam', colorTa: 'நீலம், ஊதா', colorEn: 'Royal Blue, Violet', luckyNum: 8, worshipTa: 'சிவன் & விநாயகர் வழிபாடு', worshipEn: 'Lord Shiva & Ganesha Worship' },
  { code: 12, ta: 'மீனம்', en: 'Meenam', colorTa: 'மஞ்சள், இளம் தங்கம்', colorEn: 'Yellow, Soft Gold', luckyNum: 3, worshipTa: 'குரு பகவான் வழிபாடு', worshipEn: 'Lord Guru / Brihaspati Worship' },
] as const;

const NAKSHATRA_META = [
  { code: 1, ta: 'அஸ்வினி', en: 'Aswini', rasiCode: 1 },
  { code: 2, ta: 'பரணி', en: 'Bharani', rasiCode: 1 },
  { code: 3, ta: 'கார்த்திகை', en: 'Krittikai', rasiCode: 1 },
  { code: 4, ta: 'ரோகிணி', en: 'Rohini', rasiCode: 2 },
  { code: 5, ta: 'மிருகசீரிஷம்', en: 'Mrigashirsha', rasiCode: 2 },
  { code: 6, ta: 'திருவாதிரை', en: 'Thiruvathirai', rasiCode: 3 },
  { code: 7, ta: 'புனர்பூசம்', en: 'Punarpoosam', rasiCode: 3 },
  { code: 8, ta: 'பூசம்', en: 'Poosam', rasiCode: 4 },
  { code: 9, ta: 'ஆயில்யம்', en: 'Ayilyam', rasiCode: 4 },
  { code: 10, ta: 'மகம்', en: 'Magam', rasiCode: 5 },
  { code: 11, ta: 'பூரம்', en: 'Pooram', rasiCode: 5 },
  { code: 12, ta: 'உத்திரம்', en: 'Uthiram', rasiCode: 6 },
  { code: 13, ta: 'அஸ்தம்', en: 'Hastham', rasiCode: 6 },
  { code: 14, ta: 'சித்திரை', en: 'Chithirai', rasiCode: 7 },
  { code: 15, ta: 'சுவாதி', en: 'Swathi', rasiCode: 7 },
  { code: 16, ta: 'விசாகம்', en: 'Visakam', rasiCode: 7 },
  { code: 17, ta: 'அனுஷம்', en: 'Anusham', rasiCode: 8 },
  { code: 18, ta: 'கேட்டை', en: 'Kettai', rasiCode: 8 },
  { code: 19, ta: 'மூலம்', en: 'Moolam', rasiCode: 9 },
  { code: 20, ta: 'பூராடம்', en: 'Pooradam', rasiCode: 9 },
  { code: 21, ta: 'உத்திராடம்', en: 'Uthiradam', rasiCode: 10 },
  { code: 22, ta: 'திருவோணம்', en: 'Thiruvonam', rasiCode: 10 },
  { code: 23, ta: 'அவிட்டம்', en: 'Avittam', rasiCode: 11 },
  { code: 24, ta: 'சதயம்', en: 'Sathayam', rasiCode: 11 },
  { code: 25, ta: 'பூரட்டாதி', en: 'Poorattathi', rasiCode: 11 },
  { code: 26, ta: 'உத்திரட்டாதி', en: 'Uthirattathi', rasiCode: 12 },
  { code: 27, ta: 'ரேவதி', en: 'Revathi', rasiCode: 12 },
] as const;

interface HouseGuidance {
  rating: number;
  wordTa: string;
  wordEn: string;
  summaryTa: string;
  summaryEn: string;
  careerTa: string;
  careerEn: string;
  financeTa: string;
  financeEn: string;
  familyTa: string;
  familyEn: string;
  healthTa: string;
  healthEn: string;
  cautionTa: string;
  cautionEn: string;
}

/** Classical Vedic Moon Gochara Phala for Houses 1..12 from Janma Rasi */
const GOCHARA_HOUSE_PHALA: Record<number, HouseGuidance> = {
  1: {
    rating: 4,
    wordTa: 'மகிழ்ச்சி',
    wordEn: 'Harmony',
    summaryTa: 'ஜன்ம ராசியில் சந்திரன் சஞ்சரிப்பதால் மனதில் உற்சாகமும் சுறுசுறுப்பும் நிறைந்திருக்கும். சுப எண்ணங்களும் தன்னம்பிக்கையும் உயரும்.',
    summaryEn: 'Moon transiting your Janma Rasi brings freshness, enthusiasm, and steady self-confidence throughout the day.',
    careerTa: 'பணியிடத்தில் உங்கள் திறமைக்கு உரிய பாராட்டு கிடைக்கும்; முக்கிய வேலைகளை முன்னின்று முடிப்பீர்கள்.',
    careerEn: 'Your initiative is recognized at work; steady progress on key priorities.',
    financeTa: 'வரவுக்கு ஏற்ற செலவுகள் இருக்கும்; சுப காரியங்களுக்கான சிறு செலவுகள் மகிழ்ச்சி தரும்.',
    financeEn: 'Balanced income and expenses with pleasant spending on personal comfort.',
    familyTa: 'குடும்பத்தில் மகிழ்ச்சியும் ஒற்றுமையும் நிலவும்; உறவினர்களிடம் இனிய உரையாடல் அமையும்.',
    familyEn: 'Warmth and harmony at home with supportive conversations.',
    healthTa: 'உடல்நலம் சீராக இருக்கும்; நேரத்திற்கு உணவு எடுத்துக்கொள்வது நன்று.',
    healthEn: 'Good vitality; maintain regular meals and hydration.',
    cautionTa: 'அவசர உணர்ச்சிவசப்படுதலைத் தவிர்த்து நிதானமாக முடிவெடுக்கவும்.',
    cautionEn: 'Avoid impulsive emotional reactions when making decisions.',
  },
  2: {
    rating: 3,
    wordTa: 'நிதானம்',
    wordEn: 'Balance',
    summaryTa: 'இரண்டாம் வீட்டில் சந்திரன் சஞ்சரிப்பதால் பேச்சிலும் பணப் பரிவர்த்தனையிலும் நிதானம் காப்பது நன்மை தரும்.',
    summaryEn: 'Moon in the 2nd house highlights speech, family matters, and mindful financial planning.',
    careerTa: 'வழக்கமான பணிகள் சீராக நடைபெறும்; சக ஊழியர்களுடன் இனிமையாகப் பேசுவது சிறப்பு.',
    careerEn: 'Routine tasks move steadily; diplomatic communication helps teamwork.',
    financeTa: 'தேவையற்ற செலவுகளைக் கட்டுப்படுத்தி சேமிப்பில் கவனம் செலுத்துங்கள்.',
    financeEn: 'Keep discretionary spending controlled and prioritize savings.',
    familyTa: 'குடும்ப உறுப்பினர்களின் கருத்துகளுக்கு மதிப்பளித்தால் அமைதி நிலைக்கும்.',
    familyEn: 'Patience and attentive listening strengthen family harmony.',
    healthTa: 'கண் மற்றும் தொண்டை ஆரோக்கியத்தில் சிறிது கவனம் தேவை.',
    healthEn: 'Take simple care of eyes, throat, and restful sleep.',
    cautionTa: 'கடுமையான வார்த்தைகளைத் தவிர்ப்பது சிறந்த பாதுகாப்பாகும்.',
    cautionEn: 'Avoid harsh words or hasty financial commitments.',
  },
  3: {
    rating: 5,
    wordTa: 'வெற்றி',
    wordEn: 'Victory',
    summaryTa: 'மூன்றாம் வீட்டில் சந்திரன் சஞ்சரிப்பதால் துணிச்சலும் புதிய முயற்சிகளில் வெற்றியும் கைகூடும். நல்ல செய்திகள் தேடி வரும்.',
    summaryEn: 'Moon in the 3rd Upachaya house boosts courage, initiative, and encouraging news.',
    careerTa: 'தொழில் மற்றும் வியாபாரத்தில் புதிய வாய்ப்புகள் உருவாகும்; இலக்குகளை எளிதில் அடைவீர்கள்.',
    careerEn: 'Strong momentum in career and business with productive outcomes.',
    financeTa: 'எதிர்பார்த்த பணவரவு கிடைக்கும்; முயற்சிகளுக்கு தக்க லாபம் உண்டு.',
    financeEn: 'Favorable inflows and tangible returns on consistent efforts.',
    familyTa: 'சகோதரர்கள் மற்றும் நண்பர்களின் ஆதரவு மன நிறைவு தரும்.',
    familyEn: 'Helpful support from siblings, friends, and close associates.',
    healthTa: 'ஆரோக்கியமும் உற்சாகமும் சிறப்பாக இருக்கும்.',
    healthEn: 'High energy levels and steady physical well-being.',
    cautionTa: 'வெற்றியின் உற்சாகத்தில் முக்கிய ஆவணங்களை சரிபார்க்க மறக்க வேண்டாம்.',
    cautionEn: 'Double-check fine details even when momentum is strong.',
  },
  4: {
    rating: 3,
    wordTa: 'அமைதி',
    wordEn: 'Calmness',
    summaryTa: 'நான்காம் வீட்டில் சந்திரன் சஞ்சரிப்பதால் குடும்பப் பொறுப்புகளும் பணி அழுத்தமும் சற்று அதிகரிக்கலாம்; அமைதியுடன் செயல்படவும்.',
    summaryEn: 'Moon in the 4th house focuses attention on home comforts, rest, and emotional steadiness.',
    careerTa: 'பணிகளைத் திட்டமிட்டு ஒவ்வொன்றாக முடித்தால் அழுத்தம் குறையும்.',
    careerEn: 'Prioritizing tasks step-by-step keeps workplace stress low.',
    financeTa: 'வீடு மற்றும் வாகனப் பராமரிப்புச் செலவுகள் வரலாம்.',
    financeEn: 'Routine household or vehicle maintenance expenses may arise.',
    familyTa: 'தாயார் மற்றும் பெரியோர்களின் ஆசீர்வாதம் மன அமைதி தரும்.',
    familyEn: 'Time with elders and family brings comfort and reassurance.',
    healthTa: 'போதுமான ஓய்வும் மன அமைதியும் அவசியம்.',
    healthEn: 'Prioritize adequate rest and calm breathing.',
    cautionTa: 'தேவையற்ற சிந்தனைகளையும் மனச்சோர்வையும் தவிர்க்கவும்.',
    cautionEn: 'Avoid overthinking; keep your schedule unhurried.',
  },
  5: {
    rating: 4,
    wordTa: 'தெளிவு',
    wordEn: 'Clarity',
    summaryTa: 'ஐந்தாம் திரிகோண வீட்டில் சந்திரன் இருப்பதால் அறிவாற்றல், ஆன்மீக நாட்டம் மற்றும் குழந்தைகளால் மகிழ்ச்சி உண்டாகும்.',
    summaryEn: 'Moon in the 5th Trikona house favors creativity, wisdom, learning, and joyful moments.',
    careerTa: 'புதிய சிந்தனைகள் மற்றும் படைப்பாற்றல் மிக்க திட்டங்கள் பாராட்டு பெறும்.',
    careerEn: 'Creative ideas and thoughtful problem-solving stand out at work.',
    financeTa: 'தீர்க்கமான திட்டமிடலால் பொருளாதார நிலை மேம்படும்.',
    financeEn: 'Smart planning supports steady financial growth.',
    familyTa: 'பிள்ளைகளின் முன்னேற்றம் மற்றும் குடும்ப மகிழ்ச்சி உற்சாகம் தரும்.',
    familyEn: 'Happy news or quality time with children and loved ones.',
    healthTa: 'மனம் தெளிவாகவும் உடல் ஆரோக்கியமாகவும் இருக்கும்.',
    healthEn: 'Clear mind and balanced physical health.',
    cautionTa: 'யூக முதலீடுகளில் அவசரப்படாமல் நிதானமாகச் செயல்படவும்.',
    cautionEn: 'Avoid speculative risks; trust steady judgment.',
  },
  6: {
    rating: 5,
    wordTa: 'ஆதாயம்',
    wordEn: 'Gain',
    summaryTa: 'ஆறாம் உபஜய வீட்டில் சந்திரன் சஞ்சரிப்பதால் எதிர்ப்புகள் விலகி பணிகளில் வெற்றி மற்றும் பண ஆதாயம் கிட்டும்.',
    summaryEn: 'Moon in the 6th Upachaya house overcomes obstacles and delivers practical gains.',
    careerTa: 'போட்டிகளில் வெற்றி பெறுவீர்கள்; நிலுவையில் இருந்த வேலைகள் விரைந்து முடியும்.',
    careerEn: 'Pending assignments clear smoothly; strong advantage over competition.',
    financeTa: 'பழைய பாக்கிகள் வசூலாகும்; வரவு திருப்திகரமாக இருக்கும்.',
    financeEn: 'Delayed dues may clear with satisfying financial progress.',
    familyTa: 'குடும்பத் தேவைகளை நிறைவேற்றி மகிழ்வீர்கள்.',
    familyEn: 'Supportive atmosphere as practical family needs are fulfilled.',
    healthTa: 'உடல் நலனில் நல்ல முன்னேற்றமும் சுறுசுறுப்பும் காணப்படும்.',
    healthEn: 'Improved resilience and energetic stamina.',
    cautionTa: 'பணிச்சுமையால் உணவு நேரத்தைத் தவறவிடாமல் பார்த்துக்கொள்ளவும்.',
    cautionEn: 'Do not skip meals during a busy productive schedule.',
  },
  7: {
    rating: 5,
    wordTa: 'நன்மை',
    wordEn: 'Goodness',
    summaryTa: 'ஏழாம் வீட்டில் சந்திரன் சஞ்சரிப்பதால் கூட்டாளிகள், நண்பர்கள் மற்றும் வாழ்க்கைத் துணையின் ஒத்துழைப்பு சிறப்பாக இருக்கும்.',
    summaryEn: 'Moon in the 7th house brings favorable partnerships, warm relationships, and smooth travel.',
    careerTa: 'கூட்டு முயற்சிகள் மற்றும் வாடிக்கையாளர் சந்திப்புகள் நல்ல பலன் தரும்.',
    careerEn: 'Client meetings, collaborations, and partnerships yield positive results.',
    financeTa: 'வியாபார வரவு அதிகரிக்கும்; லாபகரமான ஒப்பந்தங்கள் அமையும்.',
    financeEn: 'Healthy business inflow and constructive commercial agreements.',
    familyTa: 'வாழ்க்கைத் துணையுடன் இனிமையான புரிதலும் மகிழ்ச்சியும் அதிகரிக்கும்.',
    familyEn: 'Affectionate understanding with spouse and loved ones.',
    healthTa: 'மனமகிழ்ச்சியும் நல்ல ஆரோக்கியமும் நீடிக்கும்.',
    healthEn: 'Cheerful mood and balanced well-being.',
    cautionTa: 'பயணங்களில் நேர மேலாண்மையைக் கடைப்பிடிக்கவும்.',
    cautionEn: 'Keep time buffers while commuting or traveling.',
  },
  8: {
    rating: 2,
    wordTa: 'கவனம் (சந்திராஷ்டமம்)',
    wordEn: 'Caution (Chandrashtamam)',
    summaryTa: 'இன்று எட்டாம் வீட்டில் சந்திரன் (சந்திராஷ்டமம்) சஞ்சரிப்பதால் முக்கிய முடிவுகள், புதிய முயற்சிகள் மற்றும் வாக்குவாதங்களைத் தவிர்த்து அமைதியாகச் செயல்படவும்.',
    summaryEn: 'Chandrashtamam (Moon in 8th house): stay calm, defer major new ventures, and avoid heated arguments.',
    careerTa: 'வழக்கமான பணிகளில் மட்டும் கவனம் செலுத்தவும்; அவசர முடிவுகளை ஒத்திவைப்பது நலம்.',
    careerEn: 'Stick to familiar routine tasks; postpone high-stakes decisions.',
    financeTa: 'புதிய முதலீடுகள் மற்றும் கடன் பரிவர்த்தனைகளை இன்று தவிர்ப்பது நல்லது.',
    financeEn: 'Avoid new investments, lending, or major purchases today.',
    familyTa: 'வீண் விவாதங்களைத் தவிர்த்து பொறுமையுடன் நடந்துகொள்ளவும்.',
    familyEn: 'Respond with patience to preserve domestic peace.',
    healthTa: 'வாகனப் பயணங்களில் கூடுதல் கவனம் தேவை; மன அமைதிக்காக தியானம் செய்யவும்.',
    healthEn: 'Drive carefully, avoid overexertion, and practice quiet prayer.',
    cautionTa: 'சந்திராஷ்டமம் உள்ளதால் விநாயகர் அல்லது குலதெய்வ வழிபாடு செய்வது சிறப்பு.',
    cautionEn: 'Offer a quiet prayer to Lord Ganesha and avoid risky shortcuts.',
  },
  9: {
    rating: 4,
    wordTa: 'பாக்கியம்',
    wordEn: 'Fortune',
    summaryTa: 'ஒன்பதாம் பாக்கிய ஸ்தானத்தில் சந்திரன் சஞ்சரிப்பதால் தெய்வ அனுகூலமும் பெரியோர்களின் ஆசியும் கிடைக்கும்.',
    summaryEn: 'Moon in the 9th house of fortune favors spiritual peace, mentorship, and auspicious guidance.',
    careerTa: 'உயர் அதிகாரிகள் மற்றும் அனுபவசாலிகளின் வழிகாட்டுதல் முன்னேற்றம் தரும்.',
    careerEn: 'Helpful guidance from mentors and senior colleagues.',
    financeTa: 'நல்ல வழிகளில் பணவரவும் சுப செலவுகளும் அமையும்.',
    financeEn: 'Steady financial prospects and meaningful charitable or family spending.',
    familyTa: 'தந்தை மற்றும் பெரியோருடன் இனிமையான உறவு மேம்படும்.',
    familyEn: 'Blessings and harmony with parents and elders.',
    healthTa: 'ஆன்மீக அமைதியால் மனமும் உடலும் புத்துணர்ச்சி பெறும்.',
    healthEn: 'Peaceful mindset supporting sound physical health.',
    cautionTa: 'வாக்குறுதிகளை அளிக்கும் முன் கால அவகாசத்தை உறுதிசெய்து கொள்ளவும்.',
    cautionEn: 'Verify timelines before making new commitments.',
  },
  10: {
    rating: 5,
    wordTa: 'உயர்வு',
    wordEn: 'Progress',
    summaryTa: 'பத்தாம் தொழில் ஸ்தானத்தில் சந்திரன் சஞ்சரிப்பதால் பணி, வியாபாரம் மற்றும் சமூக அந்தஸ்தில் நல்ல உயர்வு ஏற்படும்.',
    summaryEn: 'Moon in the 10th Karma house brings career recognition, accomplishment, and respect.',
    careerTa: 'முக்கிய பொறுப்புகளை சிறப்பாக நிறைவேற்றி பாராட்டு பெறுவீர்கள்.',
    careerEn: 'High visibility and accomplishment in professional responsibilities.',
    financeTa: 'தொழில் மூலம் எதிர்பார்த்த ஆதாயம் மற்றும் முன்னேற்றம் கிட்டும்.',
    financeEn: 'Solid earnings and constructive business momentum.',
    familyTa: 'உங்கள் சாதனையால் குடும்பத்தில் பெருமையும் மகிழ்ச்சியும் ஏற்படும்.',
    familyEn: 'Family shares pride and happiness in your progress.',
    healthTa: 'உடல் உற்சாகமும் தன்னம்பிக்கையும் சிறப்பாக இருக்கும்.',
    healthEn: 'Strong stamina and steady focus.',
    cautionTa: 'பணிச்சுமையுடன் குடும்பத்திற்கும் சிறிது நேரம் ஒதுக்குங்கள்.',
    cautionEn: 'Balance professional drive with family time.',
  },
  11: {
    rating: 5,
    wordTa: 'லாபம்',
    wordEn: 'Prosperity',
    summaryTa: 'பதினொன்றாம் லாப ஸ்தானத்தில் சந்திரன் சஞ்சரிப்பதால் தொட்ட காரியங்கள் துலங்கி எதிர்பார்த்த லாபமும் மகிழ்ச்சியும் சேரும்.',
    summaryEn: 'Moon in the 11th house of gains delivers fulfillment, strong networks, and prosperity.',
    careerTa: 'நண்பர்கள் மற்றும் சக ஊழியர்களின் உதவியால் முக்கிய இலக்குகள் நிறைவேறும்.',
    careerEn: 'Supportive networks help you achieve goals ahead of schedule.',
    financeTa: 'தனவரவு தாராளமாக இருக்கும்; நீண்டநாள் திட்டங்கள் பலன் தரும்.',
    financeEn: 'Favorable financial inflows and rewarding long-term plans.',
    familyTa: 'சுப செய்திகளும் மகிழ்ச்சியான சந்திப்புகளும் அமையும்.',
    familyEn: 'Joyful gatherings and encouraging family updates.',
    healthTa: 'உடல் ஆரோக்கியமும் மனமகிழ்ச்சியும் சிறப்பாக இருக்கும்.',
    healthEn: 'Vibrant health and optimistic outlook.',
    cautionTa: 'கிடைக்கும் லாபத்தின் ஒரு பகுதியை சேமிப்பில் ஒதுக்குவது நலம்.',
    cautionEn: 'Channel part of today’s gains into long-term savings.',
  },
  12: {
    rating: 3,
    wordTa: 'அமைதி & சிக்கனம்',
    wordEn: 'Rest & Restraint',
    summaryTa: 'பன்னிரண்டாம் வீட்டில் சந்திரன் சஞ்சரிப்பதால் சுபச் செலவுகள், ஓய்வு மற்றும் ஆன்மீக சிந்தனைகளுக்கு உகந்த நாளாகும்.',
    summaryEn: 'Moon in the 12th house favors quiet reflection, spiritual focus, and careful expense tracking.',
    careerTa: 'அமைதியாக பின்னணித் திட்டமிடல் செய்வதற்கு சிறந்த நேரம்.',
    careerEn: 'Good day for quiet planning, research, and wrapping up pending items.',
    financeTa: 'திட்டமிடாத செலவுகளைக் குறைத்து பட்ஜெட்டைப் பின்பற்றுங்கள்.',
    financeEn: 'Stick to your budget and avoid unplanned impulse spending.',
    familyTa: 'குடும்பத்துடன் அமைதியான நேரம் செலவிடுவது மன நிறைவு தரும்.',
    familyEn: 'Quiet evening time with family brings emotional calm.',
    healthTa: 'நல்ல தூக்கமும் போதுமான நீரும் அவசியம்.',
    healthEn: 'Prioritize deep sleep, hydration, and rest.',
    cautionTa: 'இரவு நேரப் பயணங்களையும் தேவையற்ற அலைச்சலையும் குறைத்துக் கொள்ளவும்.',
    cautionEn: 'Avoid unnecessary late-night travel or exhaustion.',
  },
};

const TARABALA_9: Array<{ ta: string; en: string; rating: number }> = [
  { ta: 'ஜன்ம தாரை — நிதானம் & சுய சிந்தனை', en: 'Janma Tara — Steady self-care & composure', rating: 3 },
  { ta: 'சம்பத் தாரை — செல்வம் & நல்ல வரவு', en: 'Sampat Tara — Wealth, growth & favorable returns', rating: 5 },
  { ta: 'விபத் தாரை — அவசரம் தவிர்த்து கவனம்', en: 'Vipat Tara — Extra care & calm patience', rating: 2 },
  { ta: 'க்ஷேம தாரை — நலம், பாதுகாப்பு & மகிழ்ச்சி', en: 'Kshema Tara — Well-being, comfort & harmony', rating: 5 },
  { ta: 'பிரத்யரி தாரை — விவாதம் தவிர்த்து அமைதி', en: 'Pratyari Tara — Avoid friction & stay diplomatic', rating: 3 },
  { ta: 'சாதக தாரை — முயற்சியில் வெற்றி & நிறைவு', en: 'Sadhaka Tara — Achievement & smooth success', rating: 5 },
  { ta: 'வத தாரை — முக்கிய முடிவுகளை ஒத்திவைக்கவும்', en: 'Vadha Tara — Defer major starts & stay cautious', rating: 2 },
  { ta: 'மைத்ர தாரை — நட்பு, ஒத்துழைப்பு & ஆதாயம்', en: 'Mitra Tara — Friendship, support & gains', rating: 4 },
  { ta: 'அதிமைத்ர தாரை — மிகச் சிறந்த சுப பலன்', en: 'Parama Mitra Tara — Highly auspicious & supportive', rating: 5 },
];

function resolvePeriodDateAndWindow(
  period: HoroscopePeriod,
  todayIst: string,
  requestedPeriodKey?: string
): { periodKey: string; refDate: string; startDate: string; endDate: string } {
  const [ty, tm] = todayIst.split('-').map(Number);
  if (period === 'daily') {
    const key = requestedPeriodKey && /^\d{4}-\d{2}-\d{2}$/.test(requestedPeriodKey) ? requestedPeriodKey : todayIst;
    return { periodKey: key, refDate: key, startDate: key, endDate: key };
  }
  if (period === 'weekly') {
    const d = new Date(`${todayIst}T00:00:00Z`);
    const dayOfWeek = d.getUTCDay(); // 0=Sun..6=Sat
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const mon = new Date(d.getTime() + mondayOffset * 86_400_000);
    const sun = new Date(mon.getTime() + 6 * 86_400_000);
    const s = mon.toISOString().slice(0, 10);
    const e = sun.toISOString().slice(0, 10);
    const key = requestedPeriodKey || `${ty}-W${String(Math.ceil((mon.getUTCDate() + 6) / 7)).padStart(2, '0')}`;
    return { periodKey: key, refDate: todayIst, startDate: s, endDate: e };
  }
  if (period === 'monthly') {
    const key = requestedPeriodKey && /^\d{4}-\d{2}$/.test(requestedPeriodKey)
      ? requestedPeriodKey
      : `${ty}-${String(tm).padStart(2, '0')}`;
    const [ky, km] = key.split('-').map(Number);
    const lastDay = new Date(Date.UTC(ky, km, 0)).getUTCDate();
    return {
      periodKey: key,
      refDate: `${ky}-${String(km).padStart(2, '0')}-15`,
      startDate: `${ky}-${String(km).padStart(2, '0')}-01`,
      endDate: `${ky}-${String(km).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
    };
  }
  const yr = requestedPeriodKey ? Number(requestedPeriodKey.replace(/[^0-9]/g, '').slice(0, 4)) || ty : ty;
  return {
    periodKey: requestedPeriodKey || String(yr),
    refDate: `${yr}-06-15`,
    startDate: `${yr}-01-01`,
    endDate: `${yr}-12-31`,
  };
}

/**
 * Generates authentic offline Rasi Palan for all 12 Rasis based on the exact
 * astronomical Moon transit Rasi & Nakshatra for the requested IST date/period.
 */
export function generateOfflineRasiPalanLocal(
  period: HoroscopePeriod,
  todayIst: string,
  calendarSystem: 'ENGLISH' | 'TAMIL' = 'ENGLISH',
  rasiCode?: number,
  requestedPeriodKey?: string
): Record<string, unknown> {
  const { periodKey, refDate, startDate, endDate } = resolvePeriodDateAndWindow(
    period,
    todayIst,
    requestedPeriodKey
  );

  const pan = calculateDailyPanchangamLocal({
    dateIst: refDate,
    locationId: 'chennai',
    latitude: 13.0827,
    longitude: 80.2707,
    elevationM: 6,
    timezone: 'Asia/Kolkata',
  }).panchangam;

  const transitMoonRasi = Number(pan.moon_rasi_code ?? 1);
  const transitNakTa = String((pan.nakshatra as { ta?: string })?.ta ?? '');
  const transitNakEn = String((pan.nakshatra as { en?: string })?.en ?? '');
  const tamilDateTa = String((pan.tamil_date_label as { ta?: string })?.ta ?? '');
  const tamilDateEn = String((pan.tamil_date_label as { en?: string })?.en ?? '');

  const items = RASI_META.filter((r) => !rasiCode || r.code === rasiCode).map((r) => {
    const house = ((transitMoonRasi - r.code + 12) % 12) + 1;
    const g = GOCHARA_HOUSE_PHALA[house];
    const luckyNum = ((r.luckyNum + transitMoonRasi - 1) % 9) + 1;

    return {
      id: `offline-rasi-${period}-${periodKey}-${r.code}`,
      rasi_code: r.code,
      period,
      period_key: periodKey,
      calendar_system: period === 'yearly' ? calendarSystem : 'ENGLISH',
      period_start_date: startDate,
      period_end_date: endDate,
      rating: g.rating,
      headline: {
        ta: `${r.ta} — ${g.wordTa} (${tamilDateTa} · ${transitNakTa})`,
        en: `${r.en} — ${g.wordEn} (${tamilDateEn} · ${transitNakEn})`,
      },
      summary: { ta: g.summaryTa, en: g.summaryEn },
      career: { ta: g.careerTa, en: g.careerEn },
      finance: { ta: g.financeTa, en: g.financeEn },
      family: { ta: g.familyTa, en: g.familyEn },
      health: { ta: g.healthTa, en: g.healthEn },
      caution: { ta: g.cautionTa, en: g.cautionEn },
      lucky_color: { ta: r.colorTa, en: r.colorEn },
      lucky_number: luckyNum,
      remedy: { ta: r.worshipTa, en: r.worshipEn },
      source_type: 'LOCAL_ASTRONOMICAL_ENGINE',
      validation_status: 'PUBLISHED',
    };
  });

  return {
    available: true,
    period,
    periodKey,
    currentPeriodWindow: { startDate, endDate },
    sourceType: 'LOCAL_ASTRONOMICAL_ENGINE',
    items,
  };
}

/**
 * Generates authentic offline Nakshatra Palan for all 27 Nakshatras based on
 * classical 9-fold Tarabala + Moon transit Gochara House for the requested IST date/period.
 */
export function generateOfflineNakshatraPalanLocal(
  period: HoroscopePeriod,
  todayIst: string,
  calendarSystem: 'ENGLISH' | 'TAMIL' = 'ENGLISH',
  nakshatraCode?: number,
  requestedPeriodKey?: string
): Record<string, unknown> {
  const { periodKey, refDate, startDate, endDate } = resolvePeriodDateAndWindow(
    period,
    todayIst,
    requestedPeriodKey
  );

  const pan = calculateDailyPanchangamLocal({
    dateIst: refDate,
    locationId: 'chennai',
    latitude: 13.0827,
    longitude: 80.2707,
    elevationM: 6,
    timezone: 'Asia/Kolkata',
  }).panchangam;

  const transitMoonRasi = Number(pan.moon_rasi_code ?? 1);
  const transitNakCode = Number(pan.nakshatra_code ?? 1);
  const transitNakTa = String((pan.nakshatra as { ta?: string })?.ta ?? '');
  const transitNakEn = String((pan.nakshatra as { en?: string })?.en ?? '');

  const items = NAKSHATRA_META.filter((n) => !nakshatraCode || n.code === nakshatraCode).map((n) => {
    const taraIdx = (transitNakCode - n.code + 27) % 9;
    const tara = TARABALA_9[taraIdx];
    const house = ((transitMoonRasi - n.rasiCode + 12) % 12) + 1;
    const g = GOCHARA_HOUSE_PHALA[house];
    const rMeta = RASI_META[n.rasiCode - 1];

    return {
      id: `offline-nak-${period}-${periodKey}-${n.code}`,
      nakshatra_code: n.code,
      rasi_code: n.rasiCode,
      period,
      period_key: periodKey,
      calendar_system: period === 'yearly' ? calendarSystem : 'ENGLISH',
      period_start_date: startDate,
      period_end_date: endDate,
      rating: tara.rating,
      headline: {
        ta: `${n.ta} — ${tara.ta}`,
        en: `${n.en} — ${tara.en}`,
      },
      summary: {
        ta: `இன்றைய ${transitNakTa} நட்சத்திர சஞ்சாரம் ${n.ta} நட்சத்திர அன்பர்களுக்கு ${tara.ta} பலனைத் தருகிறது. ${g.summaryTa}`,
        en: `Today's ${transitNakEn} lunar transit yields ${tara.en} for ${n.en} natives. ${g.summaryEn}`,
      },
      career: { ta: g.careerTa, en: g.careerEn },
      finance: { ta: g.financeTa, en: g.financeEn },
      family: { ta: g.familyTa, en: g.familyEn },
      health: { ta: g.healthTa, en: g.healthEn },
      caution: { ta: g.cautionTa, en: g.cautionEn },
      lucky_color: { ta: rMeta.colorTa, en: rMeta.colorEn },
      lucky_number: ((rMeta.luckyNum + taraIdx) % 9) + 1,
      remedy: { ta: rMeta.worshipTa, en: rMeta.worshipEn },
      source_type: 'LOCAL_ASTRONOMICAL_ENGINE',
      validation_status: 'PUBLISHED',
    };
  });

  return {
    available: true,
    period,
    periodKey,
    currentPeriodWindow: { startDate, endDate },
    sourceType: 'LOCAL_ASTRONOMICAL_ENGINE',
    items,
  };
}
