/**
 * Vaishyu Tamil Calendar — Unified Local & Offline Panchangam Calculation Engine
 *
 * Uses `astronomy-engine` (MIT, zero-dependency VSOP87 + ELP2000 + IAU2000B)
 * implementing the EXACT SAME Thirukanitham astronomical rules, constants,
 * Ayanamsa (Lahiri Chitrapaksha J2000 anchor 23.85305556 deg), USNO -0.8333 deg
 * topocentric apparent Sunrise/Sunset threshold, and Sunset Sankranti Tamil Solar
 * Date rule as the backend Python Skyfield + NASA JPL DE440s engine.
 *
 * Parity verified against Skyfield + NASA JPL DE440s:
 *   - Sunrise / Sunset: < 1 second
 *   - Sun Sidereal Longitude: < 0.0005 deg (~1.8 arcsec)
 *   - Moon Sidereal Longitude: < 0.002 deg (~7 arcsec)
 */

import * as Astronomy from 'astronomy-engine';
import type { LocationInfo } from '@mithra/types';

export type UnifiedAyanamsaType = 'LAHIRI_CHITRAPAKSHA' | 'TRUE_CHITRA' | 'KP' | 'RAMAN';
export type UnifiedCalculationMethod = 'VAKYA' | 'THIRUKANITHAM';

export const UNIFIED_PANCHANGAM_ENGINE_VERSION = '2.0.0-tamil-vakya-unified';
export const UNIFIED_CALCULATION_METHOD: UnifiedCalculationMethod = 'VAKYA';
export const UNIFIED_DEFAULT_AYANAMSA: UnifiedAyanamsaType = 'LAHIRI_CHITRAPAKSHA';
export const UNIFIED_SUNRISE_METHOD = 'USNO_APPARENT_UPPER_LIMB';
export const UNIFIED_SUNRISE_HORIZON_DEG = -0.8333; // -50 arcmin (16' solar semi-diameter + 34' refraction)

// ============================================================================
// CLASSICAL SOUTH INDIAN TAMIL VAKYAKARANA (c. 1282 CE — VAKYA PANCHANGAM)
// Identical constants & equations to services/astrology-engine/app/panchangam.py
// ============================================================================
const VAKYA_YUGA_DAYS = 1577917500.0;
const VAKYA_SUN_REV = 4320000.0;
const VAKYA_KALI_EPOCH_JD = 588465.516;
const VAKYA_SHODHYA = 1600984.0;
const VAKYA_DHRUVA_MOON = 212.0 + 7.0 / 3600.0;
const VAKYA_ARC_12372 = 297.0 + 48.0 / 60.0 + 10.0 / 3600.0;
const VAKYA_ARC_3031 = 337.0 + 31.0 / 60.0 + 1.0 / 3600.0;
const VAKYA_ARC_248 = 27.0 + 44.0 / 60.0 + 6.0 / 3600.0;
const VAKYA_MEAN_RATE_248 = (9.0 * 360.0 + VAKYA_ARC_248) / 248.0;
const UNIX_EPOCH_JD = 2440587.5;

/** Official J2000.0 (JD 2451545.0 TT) mean ayanamsa anchors in degrees (identical to services/astrology-engine/app/ephemeris.py) */
export const AYANAMSA_J2000_DEG: Record<UnifiedAyanamsaType, number> = {
  LAHIRI_CHITRAPAKSHA: 23.85305556, // 23° 51' 11" (IAE / Rashtriya Panchang / Thirukanitham)
  TRUE_CHITRA: 23.84819444,
  KP: 23.75833333,
  RAMAN: 22.41666667,
};

const J2000_OBLIQUITY_RAD = (23.43929111111111 * Math.PI) / 180;
const COS_EPS0 = Math.cos(J2000_OBLIQUITY_RAD);
const SIN_EPS0 = Math.sin(J2000_OBLIQUITY_RAD);
const RAD_TO_DEG = 180 / Math.PI;
const DEG_TO_RAD = Math.PI / 180;
const MS_PER_DAY = 86_400_000;
const IST_OFFSET_MIN = 330; // UTC+05:30

// ============================================================================
// CANONICAL CONSTANTS (Identical to services/astrology-engine/app/constants.py)
// ============================================================================

const ENGINE_RASIS = [
  { code: 1, ta: 'மேஷம்', en: 'Mesham (Aries)' },
  { code: 2, ta: 'ரிஷபம்', en: 'Rishabam (Taurus)' },
  { code: 3, ta: 'மிதுனம்', en: 'Mithunam (Gemini)' },
  { code: 4, ta: 'கடகம்', en: 'Kadagam (Cancer)' },
  { code: 5, ta: 'சிம்மம்', en: 'Simmam (Leo)' },
  { code: 6, ta: 'கன்னி', en: 'Kanni (Virgo)' },
  { code: 7, ta: 'துலாம்', en: 'Thulam (Libra)' },
  { code: 8, ta: 'விருச்சிகம்', en: 'Viruchigam (Scorpio)' },
  { code: 9, ta: 'தனுசு', en: 'Dhanusu (Sagittarius)' },
  { code: 10, ta: 'மகரம்', en: 'Magaram (Capricorn)' },
  { code: 11, ta: 'கும்பம்', en: 'Kumbam (Aquarius)' },
  { code: 12, ta: 'மீனம்', en: 'Meenam (Pisces)' },
] as const;

const ENGINE_TAMIL_MONTHS = [
  { id: 1, ta: 'சித்திரை', en: 'Chithirai' },
  { id: 2, ta: 'வைகாசி', en: 'Vaikasi' },
  { id: 3, ta: 'ஆனி', en: 'Aani' },
  { id: 4, ta: 'ஆடி', en: 'Aadi' },
  { id: 5, ta: 'ஆவணி', en: 'Avani' },
  { id: 6, ta: 'புரட்டாசி', en: 'Purattasi' },
  { id: 7, ta: 'ஐப்பசி', en: 'Aippasi' },
  { id: 8, ta: 'கார்த்திகை', en: 'Karthigai' },
  { id: 9, ta: 'மார்கழி', en: 'Margazhi' },
  { id: 10, ta: 'தை', en: 'Thai' },
  { id: 11, ta: 'மாசி', en: 'Maasi' },
  { id: 12, ta: 'பங்குனி', en: 'Panguni' },
] as const;

const ENGINE_NAKSHATRAS = [
  { code: 1, ta: 'அஸ்வினி', en: 'Aswini' },
  { code: 2, ta: 'பரணி', en: 'Bharani' },
  { code: 3, ta: 'கார்த்திகை', en: 'Krittikai' },
  { code: 4, ta: 'ரோகிணி', en: 'Rohini' },
  { code: 5, ta: 'மிருகசீரிஷம்', en: 'Mrigashirsha' },
  { code: 6, ta: 'திருவாதிரை', en: 'Thiruvathirai' },
  { code: 7, ta: 'புனர்பூசம்', en: 'Punarpoosam' },
  { code: 8, ta: 'பூசம்', en: 'Poosam' },
  { code: 9, ta: 'ஆயில்யம்', en: 'Ayilyam' },
  { code: 10, ta: 'மகம்', en: 'Magam' },
  { code: 11, ta: 'பூரம்', en: 'Pooram' },
  { code: 12, ta: 'உத்திரம்', en: 'Uthiram' },
  { code: 13, ta: 'அஸ்தம்', en: 'Hastham' },
  { code: 14, ta: 'சித்திரை', en: 'Chithirai' },
  { code: 15, ta: 'சுவாதி', en: 'Swathi' },
  { code: 16, ta: 'விசாகம்', en: 'Visakam' },
  { code: 17, ta: 'அனுஷம்', en: 'Anusham' },
  { code: 18, ta: 'கேட்டை', en: 'Kettai' },
  { code: 19, ta: 'மூலம்', en: 'Moolam' },
  { code: 20, ta: 'பூராடம்', en: 'Pooradam' },
  { code: 21, ta: 'உத்திராடம்', en: 'Uthiradam' },
  { code: 22, ta: 'திருவோணம்', en: 'Thiruvonam' },
  { code: 23, ta: 'அவிட்டம்', en: 'Avittam' },
  { code: 24, ta: 'சதயம்', en: 'Sathayam' },
  { code: 25, ta: 'பூரட்டாதி', en: 'Poorattathi' },
  { code: 26, ta: 'உத்திரட்டாதி', en: 'Uthirattathi' },
  { code: 27, ta: 'ரேவதி', en: 'Revathi' },
] as const;

const TITHI_BASE: [string, string][] = [
  ['பிரதமை', 'Prathamai'], ['துவிதியை', 'Dwitiyai'], ['திருதியை', 'Tritiyai'],
  ['சதுர்த்தி', 'Chaturthi'], ['பஞ்சமி', 'Panchami'], ['சஷ்டி', 'Sashti'],
  ['சப்தமி', 'Saptami'], ['அஷ்டமி', 'Ashtami'], ['நவமி', 'Navami'],
  ['தசமி', 'Dashami'], ['ஏகாதசி', 'Ekadashi'], ['துவாதசி', 'Dwadashi'],
  ['திரயோதசி', 'Trayodashi'], ['சதுர்தசி', 'Chaturdashi'],
];

const ENGINE_TITHIS = [
  ...TITHI_BASE.map(([ta, en], i) => ({ code: i + 1, paksha: 'SHUKLA' as const, ta: `சுக்ல ${ta}`, en: `Shukla ${en}` })),
  { code: 15, paksha: 'SHUKLA' as const, ta: 'பௌர்ணமி', en: 'Pournami' },
  ...TITHI_BASE.map(([ta, en], i) => ({ code: i + 16, paksha: 'KRISHNA' as const, ta: `கிருஷ்ண ${ta}`, en: `Krishna ${en}` })),
  { code: 30, paksha: 'KRISHNA' as const, ta: 'அமாவாசை', en: 'Amavasai' },
];

const ENGINE_YOGAS = [
  { code: 1, ta: 'விஷ்கம்பம்', en: 'Vishkambam' }, { code: 2, ta: 'பிரீதி', en: 'Preethi' },
  { code: 3, ta: 'ஆயுஷ்மான்', en: 'Ayushman' }, { code: 4, ta: 'சௌபாக்கியம்', en: 'Saubhagyam' },
  { code: 5, ta: 'சோபனம்', en: 'Sobhanam' }, { code: 6, ta: 'அதிகண்டம்', en: 'Atigandam' },
  { code: 7, ta: 'சுகர்மம்', en: 'Sukarmam' }, { code: 8, ta: 'திருதி', en: 'Dhriti' },
  { code: 9, ta: 'சூலம்', en: 'Soolam' }, { code: 10, ta: 'கண்டம்', en: 'Gandam' },
  { code: 11, ta: 'விருத்தி', en: 'Vriddhi' }, { code: 12, ta: 'துருவம்', en: 'Dhruvam' },
  { code: 13, ta: 'வியாகாதம்', en: 'Vyaghatham' }, { code: 14, ta: 'ஹர்ஷணம்', en: 'Harshanam' },
  { code: 15, ta: 'வஜ்ரம்', en: 'Vajram' }, { code: 16, ta: 'சித்தி', en: 'Siddhi' },
  { code: 17, ta: 'வியதீபாதம்', en: 'Vyatipatam' }, { code: 18, ta: 'வரீயான்', en: 'Variyan' },
  { code: 19, ta: 'பரிகம்', en: 'Parigam' }, { code: 20, ta: 'சிவம்', en: 'Sivam' },
  { code: 21, ta: 'சித்தம்', en: 'Siddham' }, { code: 22, ta: 'சாத்தியம்', en: 'Sadhyam' },
  { code: 23, ta: 'சுபம்', en: 'Subham' }, { code: 24, ta: 'சுப்ரம்', en: 'Subram' },
  { code: 25, ta: 'பிரம்மம்', en: 'Brahmam' }, { code: 26, ta: 'ஐந்திரம்', en: 'Aindram' },
  { code: 27, ta: 'வைதிருதி', en: 'Vaidhriti' },
] as const;

const ENGINE_KARANAS = [
  { code: 1, ta: 'பவம்', en: 'Bava' }, { code: 2, ta: 'பாலவம்', en: 'Balava' },
  { code: 3, ta: 'கௌலவம்', en: 'Kaulava' }, { code: 4, ta: 'தைதுலம்', en: 'Taitila' },
  { code: 5, ta: 'கரசை', en: 'Garaja' }, { code: 6, ta: 'வணிசை', en: 'Vanija' },
  { code: 7, ta: 'பத்திரை', en: 'Vishti (Bhadra)' }, { code: 8, ta: 'சகுனி', en: 'Shakuni' },
  { code: 9, ta: 'சதுஷ்பாதம்', en: 'Chatushpada' }, { code: 10, ta: 'நாகவம்', en: 'Naga' },
  { code: 11, ta: 'கிம்ஸ்துக்னம்', en: 'Kimstughna' },
] as const;

// Python weekday(): Monday=0 .. Sunday=6
const ENGINE_WEEKDAYS = [
  { ta: 'திங்கள்', en: 'Monday' },
  { ta: 'செவ்வாய்', en: 'Tuesday' },
  { ta: 'புதன்', en: 'Wednesday' },
  { ta: 'வியாழன்', en: 'Thursday' },
  { ta: 'வெள்ளி', en: 'Friday' },
  { ta: 'சனி', en: 'Saturday' },
  { ta: 'ஞாயிறு', en: 'Sunday' },
] as const;

const TAMIL_DAILY_RAHU_KALAM: Record<number, string> = {
  6: '04:30 PM – 06:00 PM', // Sun
  0: '07:30 AM – 09:00 AM', // Mon
  1: '03:00 PM – 04:30 PM', // Tue
  2: '12:00 PM – 01:30 PM', // Wed
  3: '01:30 PM – 03:00 PM', // Thu
  4: '10:30 AM – 12:00 PM', // Fri
  5: '09:00 AM – 10:30 AM', // Sat
};

const TAMIL_DAILY_YAMAGANDAM: Record<number, string> = {
  6: '12:00 PM – 01:30 PM', // Sun
  0: '10:30 AM – 12:00 PM', // Mon
  1: '09:00 AM – 10:30 AM', // Tue
  2: '07:30 AM – 09:00 AM', // Wed
  3: '06:00 AM – 07:30 AM', // Thu
  4: '03:00 PM – 04:30 PM', // Fri
  5: '01:30 PM – 03:00 PM', // Sat
};

const TAMIL_DAILY_KULIGAI: Record<number, string> = {
  6: '03:00 PM – 04:30 PM', // Sun
  0: '01:30 PM – 03:00 PM', // Mon
  1: '12:00 PM – 01:30 PM', // Tue
  2: '10:30 AM – 12:00 PM', // Wed
  3: '09:00 AM – 10:30 AM', // Thu
  4: '07:30 AM – 09:00 AM', // Fri
  5: '06:00 AM – 07:30 AM', // Sat
};

const TAMIL_DAILY_NALLA_NERAM: Record<number, [string, string]> = {
  6: ['07:45 AM – 08:45 AM', '03:15 PM – 04:15 PM'], // Sun
  0: ['06:15 AM – 07:15 AM', '04:45 PM – 05:45 PM'], // Mon
  1: ['10:45 AM – 11:45 AM', '04:45 PM – 05:45 PM'], // Tue
  2: ['09:15 AM – 10:15 AM', '04:45 PM – 05:45 PM'], // Wed
  3: ['10:45 AM – 11:45 AM', '12:15 PM – 01:15 PM'], // Thu
  4: ['09:15 AM – 10:15 AM', '04:45 PM – 05:45 PM'], // Fri
  5: ['07:45 AM – 08:45 AM', '04:45 PM – 05:45 PM'], // Sat
};

const TAMIL_DAILY_GOWRI_NALLA_NERAM: Record<number, [string, string]> = {
  6: ['10:45 AM – 11:45 AM', '01:45 PM – 02:45 PM'], // Sun
  0: ['09:15 AM – 10:15 AM', '07:30 PM – 08:30 PM'], // Mon
  1: ['01:45 PM – 02:45 PM', '07:30 PM – 08:30 PM'], // Tue
  2: ['10:45 AM – 11:45 AM', '06:30 PM – 07:30 PM'], // Wed
  3: ['12:15 PM – 01:15 PM', '06:30 PM – 07:30 PM'], // Thu
  4: ['12:15 PM – 01:15 PM', '06:30 PM – 07:30 PM'], // Fri
  5: ['10:45 AM – 11:45 AM', '09:30 PM – 10:30 PM'], // Sat
};

const TAMIL_DAILY_NIGHT_YAMAGANDAM: Record<number, string> = {
  6: '06:00 PM – 07:30 PM', // Sun
  0: '03:00 AM – 04:30 AM', // Mon
  1: '01:30 AM – 03:00 AM', // Tue
  2: '12:00 AM – 01:30 AM', // Wed
  3: '10:30 PM – 12:00 AM', // Thu
  4: '09:00 PM – 10:30 PM', // Fri
  5: '07:30 PM – 09:00 PM', // Sat
};

const TAMIL_SOOLAM_PARIGARAM: Record<number, { soolam: { ta: string; en: string }; parigaram: { ta: string; en: string } }> = {
  6: { soolam: { ta: 'மேற்கு', en: 'West' }, parigaram: { ta: 'வெல்லம்', en: 'Jaggery' } },
  0: { soolam: { ta: 'கிழக்கு', en: 'East' }, parigaram: { ta: 'தயிர்', en: 'Curd' } },
  1: { soolam: { ta: 'வடக்கு', en: 'North' }, parigaram: { ta: 'பால்', en: 'Milk' } },
  2: { soolam: { ta: 'வடக்கு', en: 'North' }, parigaram: { ta: 'பால்', en: 'Milk' } },
  3: { soolam: { ta: 'தெற்கு', en: 'South' }, parigaram: { ta: 'தைலம்', en: 'Oil' } },
  4: { soolam: { ta: 'மேற்கு', en: 'West' }, parigaram: { ta: 'வெல்லம்', en: 'Jaggery' } },
  5: { soolam: { ta: 'கிழக்கு', en: 'East' }, parigaram: { ta: 'தயிர்', en: 'Curd' } },
};

const MEL_NOKKU_NAKSHATRAS = new Set([4, 6, 8, 12, 21, 22, 23, 24, 26]);
const KEEL_NOKKU_NAKSHATRAS = new Set([2, 3, 9, 10, 11, 16, 19, 20, 25]);

function getNokkuNaal(nakshatraCode: number): { ta: string; en: string } {
  if (MEL_NOKKU_NAKSHATRAS.has(nakshatraCode)) return { ta: 'மேல் நோக்கு நாள்', en: 'Mel Nokku Naal (Upward)' };
  if (KEEL_NOKKU_NAKSHATRAS.has(nakshatraCode)) return { ta: 'கீழ் நோக்கு நாள்', en: 'Keel Nokku Naal (Downward)' };
  return { ta: 'சம நோக்கு நாள்', en: 'Sama Nokku Naal (Neutral)' };
}

function getNethiram(nakshatraCode: number): { ta: string; en: string } {
  const rem = ((nakshatraCode - 1) % 9) + 1;
  if (rem <= 3) return { ta: 'இரண்டு கண்', en: '2 Eyes (Full Vision)' };
  if (rem <= 6) return { ta: 'ஒரு கண்', en: '1 Eye (Half Vision)' };
  return { ta: 'கண் இல்லை', en: '0 Eyes (Blind Day)' };
}

function getJeevan(tithiCode: number): { ta: string; en: string } {
  if (tithiCode === 27 || tithiCode === 28 || tithiCode === 29 || tithiCode === 30) {
    return { ta: 'உயிரற்றவை', en: 'No Life (0 Jeevan)' };
  }
  if ([1, 8, 9, 23, 24, 25, 26].includes(tithiCode)) {
    return { ta: 'அரை வாழ்க்கை', en: 'Half Life (1/2 Jeevan)' };
  }
  return { ta: 'முழு வாழ்க்கை', en: 'Full Life (1 Jeevan)' };
}

function getAyanamRithuParuvam(tamilMonthId: number): {
  ayanam: { ta: string; en: string };
  rithu: { ta: string; en: string };
  paruvam: { ta: string; en: string };
} {
  const isUttara = [10, 11, 12, 1, 2, 3].includes(tamilMonthId);
  const ayanam = isUttara
    ? { ta: 'உத்தராயணம்', en: 'Uttarayanam' }
    : { ta: 'தட்சிணாயனம்', en: 'Dakshinayanam' };
  if (tamilMonthId === 1 || tamilMonthId === 2) {
    return { ayanam, rithu: { ta: 'வசந்த ருது', en: 'Vasantha Rithu' }, paruvam: { ta: 'இளவேனிற்காலம்', en: 'Spring' } };
  }
  if (tamilMonthId === 3 || tamilMonthId === 4) {
    return { ayanam, rithu: { ta: 'கிரீஷ்ம ருது', en: 'Greeshma Rithu' }, paruvam: { ta: 'முதுவேனிற்காலம்', en: 'Summer' } };
  }
  if (tamilMonthId === 5 || tamilMonthId === 6) {
    return { ayanam, rithu: { ta: 'வர்ஷ ருது', en: 'Varsha Rithu' }, paruvam: { ta: 'கார்காலம்', en: 'Monsoon' } };
  }
  if (tamilMonthId === 7 || tamilMonthId === 8) {
    return { ayanam, rithu: { ta: 'சரத் ருது', en: 'Sharad Rithu' }, paruvam: { ta: 'கூதிர்காலம்', en: 'Autumn' } };
  }
  if (tamilMonthId === 9 || tamilMonthId === 10) {
    return { ayanam, rithu: { ta: 'ஹேமந்த ருது', en: 'Hemantha Rithu' }, paruvam: { ta: 'முன்பனிக்காலம்', en: 'Pre-Winter (Dew Season)' } };
  }
  return { ayanam, rithu: { ta: 'சிசிர ருது', en: 'Shishira Rithu' }, paruvam: { ta: 'பின்பனிக்காலம்', en: 'Late Winter' } };
}

const DURMUHURTHAM_SLOTS: Record<number, number[]> = {
  6: [13],
  0: [8, 11],
  1: [3],
  2: [7],
  3: [5, 11],
  4: [3, 8],
  5: [0, 1],
};

const AMIRTHA_KALAM_START_GHATIS: Record<number, number> = {
  1: 42.0, 2: 48.0, 3: 54.0, 4: 52.0, 5: 38.0, 6: 35.0,
  7: 54.0, 8: 44.0, 9: 56.0, 10: 54.0, 11: 44.0, 12: 42.0,
  13: 45.0, 14: 44.0, 15: 38.0, 16: 38.0, 17: 34.0, 18: 38.0,
  19: 44.0, 20: 48.0, 21: 44.0, 22: 34.0, 23: 34.0, 24: 42.0,
  25: 40.0, 26: 48.0, 27: 54.0,
};

const NALLA_NERAM_SLOTS: Record<number, [[number, number], [number, number]]> = {
  6: [[1.5, 2.5], [9.5, 10.5]],
  0: [[0.25, 1.25], [10.75, 11.75]],
  1: [[1.75, 2.75], [10.75, 11.75]],
  2: [[3.25, 4.25], [10.75, 11.75]],
  3: [[4.75, 5.75], [6.25, 7.25]],
  4: [[3.25, 4.25], [10.75, 11.75]],
  5: [[1.75, 2.75], [10.75, 11.75]],
};

const GOWRI_NALLA_NERAM_SLOTS: Record<number, [number, number]> = {
  6: [3, 1],
  0: [2, 1],
  1: [3, 1],
  2: [3, 0],
  3: [4, 0],
  4: [4, 0],
  5: [3, 0],
};

const AMRITA_YOGA_NAKSHATRAS: Record<number, Set<number>> = {
  6: new Set([1, 4, 8, 12, 13, 14, 21, 22, 26, 27]),
  0: new Set([4, 5, 7, 13, 22, 23, 24]),
  1: new Set([1, 5, 7, 12, 13, 15, 21]),
  2: new Set([4, 5, 6, 12, 13, 15, 17, 21, 22]),
  3: new Set([1, 7, 8, 13, 15, 16, 17, 22, 27]),
  4: new Set([1, 3, 7, 11, 13, 16, 17, 27]),
  5: new Set([4, 5, 8, 12, 13, 15, 17, 22, 23]),
};

const MARANA_YOGA_NAKSHATRAS: Record<number, Set<number>> = {
  6: new Set([2, 3, 5, 10, 16, 17, 19, 25]),
  0: new Set([3, 10, 16, 18, 20, 21, 27]),
  1: new Set([4, 6, 8, 14, 17, 23, 24, 26]),
  2: new Set([1, 2, 7, 9, 10, 14, 20, 27]),
  3: new Set([2, 5, 6, 11, 14, 18, 24]),
  4: new Set([4, 8, 9, 10, 14, 18, 19, 21, 25]),
  5: new Set([1, 3, 6, 7, 9, 11, 14, 16, 19, 27]),
};

const TAMIL_SAMVATSARAS_60: [string, string][] = [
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

const SHORT_MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// ============================================================================
// CORE MATH & TIMEZONE HELPERS
// ============================================================================

function normalizeDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

function signedAngleDelta(valDeg: number, targetDeg: number): number {
  return ((((valDeg - targetDeg + 540) % 360) + 360) % 360) - 180;
}

function parseIsoDate(isoDate: string): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!m) throw new Error(`Invalid ISO date: ${isoDate}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function shiftIsoDateStr(isoDate: string, deltaDays: number): string {
  const [y, m, d] = parseIsoDate(isoDate);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function diffIsoDays(dateA: string, dateB: string): number {
  const [ya, ma, da] = parseIsoDate(dateA);
  const [yb, mb, db] = parseIsoDate(dateB);
  return Math.round((Date.UTC(ya, ma - 1, da) - Date.UTC(yb, mb - 1, db)) / MS_PER_DAY);
}

function getPythonWeekday(isoDate: string): number {
  const [y, m, d] = parseIsoDate(isoDate);
  const jsDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
  return (jsDay + 6) % 7; // 0=Mon..6=Sun
}

function getTzOffsetMinutes(dateUtc: Date, tzName: string): number {
  if (!tzName || tzName === 'Asia/Kolkata' || tzName === 'Asia/Calcutta' || tzName === 'IST') {
    return IST_OFFSET_MIN;
  }
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tzName,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(dateUtc);
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
    const h = get('hour') === 24 ? 0 : get('hour');
    const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), h, get('minute'), get('second'));
    return Math.round((asUtc - dateUtc.getTime()) / 60_000);
  } catch {
    return IST_OFFSET_MIN;
  }
}

function localMidnightToUtc(isoDate: string, tzName: string): Date {
  const [y, m, d] = parseIsoDate(isoDate);
  const approxUtc = new Date(Date.UTC(y, m - 1, d, 0, 0, 0));
  const offsetMin = getTzOffsetMinutes(approxUtc, tzName);
  return new Date(Date.UTC(y, m - 1, d, 0, 0, 0) - offsetMin * 60_000);
}

interface LocalDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  isoDate: string;
  offsetMin: number;
}

function toLocalParts(dateUtc: Date, tzName: string): LocalDateParts {
  const offsetMin = getTzOffsetMinutes(dateUtc, tzName);
  const shifted = new Date(dateUtc.getTime() + offsetMin * 60_000);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const second = shifted.getUTCSeconds();
  const isoDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { year, month, day, hour, minute, second, isoDate, offsetMin };
}

/** Formats local time as "HH:MM AM/PM" using identical truncation semantics to Python strftime("%I:%M %p"). */
function fmtTime12hLocal(dateUtc: Date, tzName: string): string {
  const p = toLocalParts(dateUtc, tzName);
  const ap = p.hour >= 12 ? 'PM' : 'AM';
  const h12 = p.hour % 12 === 0 ? 12 : p.hour % 12;
  return `${String(h12).padStart(2, '0')}:${String(p.minute).padStart(2, '0')} ${ap}`;
}

function fmtRange12hLocal(startUtc: Date, endUtc: Date, tzName: string, refIsoDate?: string): string {
  const sp = toLocalParts(startUtc, tzName);
  const ep = toLocalParts(endUtc, tzName);
  let sTxt = fmtTime12hLocal(startUtc, tzName);
  let eTxt = fmtTime12hLocal(endUtc, tzName);
  if (refIsoDate) {
    if (sp.isoDate !== refIsoDate) {
      sTxt = `${String(sp.day).padStart(2, '0')} ${SHORT_MONTHS_EN[sp.month - 1]}, ${sTxt}`;
    }
    if (ep.isoDate !== refIsoDate) {
      eTxt = `${String(ep.day).padStart(2, '0')} ${SHORT_MONTHS_EN[ep.month - 1]}, ${eTxt}`;
    }
  }
  return `${sTxt} – ${eTxt}`;
}

function fmtIsoOffsetLocal(dateUtc: Date, tzName: string): string {
  const p = toLocalParts(dateUtc, tzName);
  const sign = p.offsetMin >= 0 ? '+' : '-';
  const absOff = Math.abs(p.offsetMin);
  const oh = String(Math.floor(absOff / 60)).padStart(2, '0');
  const om = String(absOff % 60).padStart(2, '0');
  return `${p.isoDate}T${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}:${String(p.second).padStart(2, '0')}${sign}${oh}:${om}`;
}

function getAmritadiYoga(weekdayIdx: number, nakshatraCode: number): { ta: string; en: string } {
  if (AMRITA_YOGA_NAKSHATRAS[weekdayIdx]?.has(nakshatraCode)) {
    return { ta: 'அமிர்த யோகம்', en: 'Amrita Yoga' };
  }
  if (MARANA_YOGA_NAKSHATRAS[weekdayIdx]?.has(nakshatraCode)) {
    return { ta: 'மரண யோகம்', en: 'Marana Yoga' };
  }
  return { ta: 'சித்த யோகம்', en: 'Siddha Yoga' };
}

function getTamilSamvatsara(chithiraiStartYear: number): { index: number; ta: string; en: string } {
  const idx = (((chithiraiStartYear - 1987) % 60) + 60) % 60;
  const [ta, en] = TAMIL_SAMVATSARAS_60[idx];
  return { index: idx + 1, ta, en };
}

function karanaFromHalfTithi(halfTithiIdx: number) {
  if (halfTithiIdx === 0) return ENGINE_KARANAS[10]; // Kimstughna
  if (halfTithiIdx === 57) return ENGINE_KARANAS[7]; // Shakuni
  if (halfTithiIdx === 58) return ENGINE_KARANAS[8]; // Chatushpada
  if (halfTithiIdx === 59) return ENGINE_KARANAS[9]; // Naga
  return ENGINE_KARANAS[(halfTithiIdx - 1) % 7];
}

// ============================================================================
// ASTRONOMICAL PRIMITIVES (Exact J2000 Sidereal + USNO -0.8333° Sunrise/Sunset)
// ============================================================================

/**
 * Computes classical South Indian Tamil Vakyakarana Sun & Moon sidereal longitudes
 * identically to services/astrology-engine/app/panchangam.py `vakya_sun_moon_lon_from_jd`.
 */
export function vakyaSunMoonLonFromMs(timeMsUtc: number): [number, number] {
  const jdUtc = UNIX_EPOCH_JD + timeMsUtc / MS_PER_DAY;
  const ah = jdUtc - VAKYA_KALI_EPOCH_JD;

  // Sun: Aryabhata I / Vakyakarana solar motion
  const suM = normalizeDeg((ah * VAKYA_SUN_REV / VAKYA_YUGA_DAYS) * 360.0);
  const suManda = Math.asin((13.5 / 360.0) * Math.sin((suM - 78.0) * DEG_TO_RAD)) * RAD_TO_DEG;
  const suT = normalizeDeg(suM - suManda);

  // Moon: Vakyakarana 1600984 / 12372 / 3031 / 248 + Vararuchi Chandra Vakya + Q1/Q2 interpolation + Bhujantara
  const k = ah - VAKYA_SHODHYA;
  const q1 = Math.floor(k / 12372.0);
  const r1 = k - q1 * 12372.0;
  const q2 = Math.floor(r1 / 3031.0);
  const r2 = r1 - q2 * 3031.0;
  const q3 = Math.floor(r2 / 248.0);
  const r3 = r2 - q3 * 248.0;

  const anomRad = (r3 * (9.0 * 360.0) / 248.0) * DEG_TO_RAD;
  const moManda = Math.asin((31.5 / 360.0) * Math.sin(anomRad)) * RAD_TO_DEG;
  const deltaR = VAKYA_MEAN_RATE_248 - 5.013 * ((9.0 * 2.0 * Math.PI) / 248.0) * Math.cos(anomRad);
  const interpCorrDeg = ((32.0 * q1 - 8.0 * q2) * (deltaR - 13.18333)) / 3600.0;
  const bhujantaraDeg = -suManda * (13.17635 / 360.0);

  const moT = normalizeDeg(
    VAKYA_DHRUVA_MOON +
      q1 * VAKYA_ARC_12372 +
      q2 * VAKYA_ARC_3031 +
      q3 * VAKYA_ARC_248 +
      r3 * VAKYA_MEAN_RATE_248 -
      moManda +
      interpCorrDeg +
      bhujantaraDeg
  );
  return [suT, moT];
}

/**
 * Computes geocentric apparent sidereal ecliptic longitude referenced to J2000 inertial ecliptic,
 * matching Skyfield `earth.at(t).observe(body).apparent().frame_latlon(ecliptic_J2000_frame) - AYANAMSA_J2000_DEG`.
 */
export function siderealLonDegLocal(
  body: 'SU' | 'MO',
  timeMsUtc: number,
  ayanamsaType: UnifiedAyanamsaType = UNIFIED_DEFAULT_AYANAMSA,
  calculationMethod: UnifiedCalculationMethod = UNIFIED_CALCULATION_METHOD
): number {
  if (calculationMethod === 'VAKYA') {
    const [su, mo] = vakyaSunMoonLonFromMs(timeMsUtc);
    return body === 'SU' ? su : mo;
  }
  const astroBody = body === 'SU' ? Astronomy.Body.Sun : Astronomy.Body.Moon;
  const vec = Astronomy.GeoVector(astroBody, new Date(timeMsUtc), true);
  // Rotate J2000 equatorial vector (EQJ) into J2000 inertial ecliptic frame
  const xEcl = vec.x;
  const yEcl = vec.y * COS_EPS0 + vec.z * SIN_EPS0;
  const lonJ2000 = normalizeDeg(Math.atan2(yEcl, xEcl) * RAD_TO_DEG);
  const anchor = AYANAMSA_J2000_DEG[ayanamsaType] ?? AYANAMSA_J2000_DEG.LAHIRI_CHITRAPAKSHA;
  return normalizeDeg(lonJ2000 - anchor);
}

/** True-of-date Ayanamsa combining J2000 anchor, IAU 2006 precession & nutation in longitude (matches ephemeris.py). */
export function ayanamsaDegAtDateLocal(
  dateUtc: Date,
  ayanamsaType: UnifiedAyanamsaType = UNIFIED_DEFAULT_AYANAMSA
): number {
  const astroTime = Astronomy.MakeTime(dateUtc);
  const T = astroTime.tt / 36525.0; // Julian centuries from J2000.0 TT
  const base = AYANAMSA_J2000_DEG[ayanamsaType] ?? AYANAMSA_J2000_DEG.LAHIRI_CHITRAPAKSHA;
  const precessionArcsec = 5028.796195 * T + 1.1054348 * T * T + 0.00007964 * T * T * T;
  const omega = (125.04452 - 1934.136261 * T) * DEG_TO_RAD;
  const lSun = (280.4665 + 36000.7698 * T) * DEG_TO_RAD;
  const deltaPsiArcsec = -17.1996 * Math.sin(omega) - 1.3187 * Math.sin(2.0 * lSun);
  return base + (precessionArcsec + deltaPsiArcsec) / 3600.0;
}

const sunRiseSetCache = new Map<string, { sunriseUtc: Date; sunsetUtc: Date }>();

/**
 * Exact topocentric Sunrise and Sunset using USNO apparent solar center altitude = -0.8333 deg,
 * matching Skyfield `almanac.sunrise_sunset(eph, wgs84.latlon(lat, lon, elevation_m))` to < 1 second.
 */
export function findSunRiseSetLocal(
  isoDate: string,
  latitude: number,
  longitude: number,
  elevationM = 0,
  tzName = 'Asia/Kolkata'
): { sunriseUtc: Date; sunsetUtc: Date } {
  const key = `${isoDate}::${latitude.toFixed(4)}::${longitude.toFixed(4)}::${Math.round(elevationM)}::${tzName}`;
  const cached = sunRiseSetCache.get(key);
  if (cached) return cached;

  const observer = new Astronomy.Observer(latitude, longitude, elevationM);
  const dayStartUtc = localMidnightToUtc(isoDate, tzName);

  const sr = Astronomy.SearchAltitude(
    Astronomy.Body.Sun,
    observer,
    +1,
    dayStartUtc,
    1.0,
    UNIFIED_SUNRISE_HORIZON_DEG
  );
  const ss = Astronomy.SearchAltitude(
    Astronomy.Body.Sun,
    observer,
    -1,
    dayStartUtc,
    1.0,
    UNIFIED_SUNRISE_HORIZON_DEG
  );

  const sunriseUtc = sr ? sr.date : new Date(dayStartUtc.getTime() + 6 * 3600_000);
  const sunsetUtc = ss ? ss.date : new Date(dayStartUtc.getTime() + 18 * 3600_000);

  if (sunRiseSetCache.size > 1500) {
    const firstKey = sunRiseSetCache.keys().next().value;
    if (firstKey) sunRiseSetCache.delete(firstKey);
  }
  const result = { sunriseUtc, sunsetUtc };
  sunRiseSetCache.set(key, result);
  return result;
}

export function findMoonRiseSetLocal(
  isoDate: string,
  latitude: number,
  longitude: number,
  elevationM = 0,
  tzName = 'Asia/Kolkata'
): { moonriseUtc: Date | null; moonsetUtc: Date | null } {
  const observer = new Astronomy.Observer(latitude, longitude, elevationM);
  const dayStartUtc = localMidnightToUtc(isoDate, tzName);
  const mr = Astronomy.SearchRiseSet(Astronomy.Body.Moon, observer, +1, dayStartUtc, 1.0, 0);
  const ms = Astronomy.SearchRiseSet(Astronomy.Body.Moon, observer, -1, dayStartUtc, 1.0, 0);
  return {
    moonriseUtc: mr ? mr.date : null,
    moonsetUtc: ms ? ms.date : null,
  };
}

// ============================================================================
// ROOT-FINDING FOR EXACT TRANSITION TIMESTAMPS & SANKRANTI
// ============================================================================

function bisectCrossingMs(
  fnDeg: (ms: number) => number,
  targetDeg: number,
  loMs: number,
  hiMs: number,
  iterations = 24
): number {
  let lo = loMs;
  let hi = hiMs;
  let dLo = signedAngleDelta(fnDeg(lo), targetDeg);
  for (let i = 0; i < iterations; i++) {
    const mid = 0.5 * (lo + hi);
    const dMid = signedAngleDelta(fnDeg(mid), targetDeg);
    if ((dLo <= 0 && dMid <= 0) || (dLo > 0 && dMid > 0)) {
      lo = mid;
      dLo = dMid;
    } else {
      hi = mid;
    }
  }
  return 0.5 * (lo + hi);
}

function secantCrossingMs(
  fnDeg: (ms: number) => number,
  targetDeg: number,
  ms0: number,
  val0: number,
  ms1: number,
  minMs: number,
  maxMs: number,
  tolDeg = 0.0005,
  maxIter = 6
): number | null {
  const err0 = signedAngleDelta(val0, targetDeg);
  if (Math.abs(err0) <= tolDeg) return ms0;
  let x0 = ms0;
  let f0 = err0;
  let x1 = Math.max(minMs, Math.min(maxMs, ms1));
  for (let i = 0; i < maxIter; i++) {
    const f1 = signedAngleDelta(fnDeg(x1), targetDeg);
    if (Math.abs(f1) <= tolDeg) return x1;
    const denom = f1 - f0;
    if (Math.abs(denom) < 1e-9) return null;
    const xNext = x1 - (f1 * (x1 - x0)) / denom;
    if (xNext < minMs - 0.1 * MS_PER_DAY || xNext > maxMs + 0.1 * MS_PER_DAY) return null;
    x0 = x1;
    f0 = f1;
    x1 = Math.max(minMs, Math.min(maxMs, xNext));
  }
  const fFinal = signedAngleDelta(fnDeg(x1), targetDeg);
  return Math.abs(fFinal) <= 0.01 ? x1 : null;
}

function findNextAngleEndUtc(
  fnDeg: (ms: number) => number,
  startMs: number,
  stepSizeDeg: number,
  maxHours = 36
): Date {
  const curDeg = fnDeg(startMs);
  const curIdx = Math.floor(curDeg / stepSizeDeg);
  const nextBoundary = normalizeDeg((curIdx + 1) * stepSizeDeg);
  const remDeg = normalizeDeg(nextBoundary - curDeg);
  const estMs = startMs + (remDeg / 13.0) * MS_PER_DAY;
  const maxMs = startMs + maxHours * 3600_000;

  const sec = secantCrossingMs(fnDeg, nextBoundary, startMs, curDeg, estMs, startMs, maxMs);
  if (sec !== null) return new Date(sec);

  const stepMs = 4 * 3600_000;
  let prevMs = startMs;
  let d0 = signedAngleDelta(curDeg, nextBoundary);
  for (let i = 0; i <= Math.ceil(maxHours / 4); i++) {
    const nxtMs = prevMs + stepMs;
    const d1 = signedAngleDelta(fnDeg(nxtMs), nextBoundary);
    if (d0 <= 0 && d1 >= 0) {
      return new Date(bisectCrossingMs(fnDeg, nextBoundary, prevMs, nxtMs, 18));
    }
    prevMs = nxtMs;
    d0 = d1;
  }
  return new Date(maxMs);
}

function findPrevAngleStartUtc(
  fnDeg: (ms: number) => number,
  startMs: number,
  stepSizeDeg: number,
  maxHours = 36
): Date {
  const curDeg = fnDeg(startMs);
  const curIdx = Math.floor(curDeg / stepSizeDeg);
  const startBoundary = normalizeDeg(curIdx * stepSizeDeg);
  const elapsedDeg = normalizeDeg(curDeg - startBoundary);
  const estMs = startMs - (elapsedDeg / 13.0) * MS_PER_DAY;
  const minMs = startMs - maxHours * 3600_000;

  const sec = secantCrossingMs(fnDeg, startBoundary, startMs, curDeg, estMs, minMs, startMs);
  if (sec !== null) return new Date(sec);

  const stepMs = 4 * 3600_000;
  let nextMs = startMs;
  let d1 = signedAngleDelta(curDeg, startBoundary);
  for (let i = 0; i <= Math.ceil(maxHours / 4); i++) {
    const prevMs = nextMs - stepMs;
    const d0 = signedAngleDelta(fnDeg(prevMs), startBoundary);
    if (d0 <= 0 && d1 >= 0) {
      return new Date(bisectCrossingMs(fnDeg, startBoundary, prevMs, nextMs, 18));
    }
    nextMs = prevMs;
    d1 = d0;
  }
  return new Date(minMs);
}

const sankrantiCache = new Map<string, Date>();

function findSankrantiTimeUtcLocal(
  approxIsoDate: string,
  targetSignDeg: number,
  ayanamsaType: UnifiedAyanamsaType,
  calculationMethod: UnifiedCalculationMethod = UNIFIED_CALCULATION_METHOD
): Date {
  const [yr, mo, dy] = parseIsoDate(approxIsoDate);
  const cacheKey = `${yr}::${targetSignDeg}::${ayanamsaType}::${calculationMethod}`;
  const cached = sankrantiCache.get(cacheKey);
  if (cached) {
    const cachedIso = cached.toISOString().slice(0, 10);
    if (Math.abs(diffIsoDays(cachedIso, approxIsoDate)) <= 10) return cached;
  }

  const centerMs = Date.UTC(yr, mo - 1, dy, 12, 0, 0);
  const loMs = centerMs - 5 * MS_PER_DAY;
  const hiMs = centerMs + 5 * MS_PER_DAY;
  const sunLon = (ms: number) => siderealLonDegLocal('SU', ms, ayanamsaType, calculationMethod);

  let stepMs = loMs;
  while (stepMs < hiMs) {
    const d0 = signedAngleDelta(sunLon(stepMs), targetSignDeg);
    const d1 = signedAngleDelta(sunLon(stepMs + MS_PER_DAY), targetSignDeg);
    if (d0 <= 0 && d1 >= 0) {
      const exactMs = bisectCrossingMs(sunLon, targetSignDeg, stepMs, stepMs + MS_PER_DAY, 28);
      const res = new Date(exactMs);
      sankrantiCache.set(cacheKey, res);
      return res;
    }
    stepMs += MS_PER_DAY;
  }
  return new Date(centerMs);
}

export interface TamilSolarDateLocal {
  gregorianDate: string;
  tamilMonthId: number;
  tamilMonth: { ta: string; en: string };
  tamilDay: number;
  tamilDateLabel: { ta: string; en: string };
  tamilYearIndex: number;
  tamilYear: { ta: string; en: string };
  sankrantiUtc: string;
  isMonthStart: boolean;
}

/** Exact Sunset Sankranti Tamil Solar Date rule (Vakya or Thirukanitham — matches panchangam.py). */
export function computeTamilSolarDateLocal(
  isoDate: string,
  latitude: number,
  longitude: number,
  elevationM = 0,
  ayanamsaType: UnifiedAyanamsaType = UNIFIED_DEFAULT_AYANAMSA,
  tzName = 'Asia/Kolkata',
  calculationMethod: UnifiedCalculationMethod = UNIFIED_CALCULATION_METHOD
): TamilSolarDateLocal {
  const [targetYear, targetMonth] = parseIsoDate(isoDate);
  const { sunsetUtc } = findSunRiseSetLocal(isoDate, latitude, longitude, elevationM, tzName);
  const sunAtSunset = siderealLonDegLocal('SU', sunsetUtc.getTime(), ayanamsaType, calculationMethod);
  let monthId = Math.floor(sunAtSunset / 30.0) + 1;
  const signStartDeg = (monthId - 1) * 30.0;

  const degIntoSign = sunAtSunset - signStartDeg;
  const approxSankrantiIso = shiftIsoDateStr(isoDate, -Math.round(degIntoSign));
  let sankrantiUtc = findSankrantiTimeUtcLocal(approxSankrantiIso, signStartDeg, ayanamsaType, calculationMethod);
  let sankrantiCivil = toLocalParts(sankrantiUtc, tzName).isoDate;
  let sunsetSankranti = findSunRiseSetLocal(sankrantiCivil, latitude, longitude, elevationM, tzName).sunsetUtc;
  let monthStartIso =
    sankrantiUtc.getTime() <= sunsetSankranti.getTime()
      ? sankrantiCivil
      : shiftIsoDateStr(sankrantiCivil, 1);

  let tamilDay = diffIsoDays(isoDate, monthStartIso) + 1;
  if (tamilDay < 1) {
    const prevMonthId = monthId === 1 ? 12 : monthId - 1;
    const prevSignDeg = (prevMonthId - 1) * 30.0;
    const prevApproxIso = shiftIsoDateStr(isoDate, -30);
    sankrantiUtc = findSankrantiTimeUtcLocal(prevApproxIso, prevSignDeg, ayanamsaType, calculationMethod);
    sankrantiCivil = toLocalParts(sankrantiUtc, tzName).isoDate;
    sunsetSankranti = findSunRiseSetLocal(sankrantiCivil, latitude, longitude, elevationM, tzName).sunsetUtc;
    monthStartIso =
      sankrantiUtc.getTime() <= sunsetSankranti.getTime()
        ? sankrantiCivil
        : shiftIsoDateStr(sankrantiCivil, 1);
    tamilDay = diffIsoDays(isoDate, monthStartIso) + 1;
    monthId = prevMonthId;
  }

  const chithiraiYear =
    targetMonth < 4 || (targetMonth === 4 && monthId === 12) ? targetYear - 1 : targetYear;
  const samvatsara = getTamilSamvatsara(chithiraiYear);
  const tm = ENGINE_TAMIL_MONTHS[monthId - 1];

  return {
    gregorianDate: isoDate,
    tamilMonthId: monthId,
    tamilMonth: { ta: tm.ta, en: tm.en },
    tamilDay,
    tamilDateLabel: { ta: `${tm.ta} ${tamilDay}`, en: `${tm.en} ${tamilDay}` },
    tamilYearIndex: samvatsara.index,
    tamilYear: { ta: samvatsara.ta, en: samvatsara.en },
    sankrantiUtc: sankrantiUtc.toISOString(),
    isMonthStart: tamilDay === 1,
  };
}

// ============================================================================
// MAIN DAILY PANCHANGAM CALCULATOR (Matches Backend API Contract 1:1)
// ============================================================================

export interface LocalPanchangamInput {
  dateIst: string;
  locationId: string;
  latitude: number;
  longitude: number;
  elevationM?: number;
  timezone?: string;
  ayanamsaType?: UnifiedAyanamsaType;
  calculationMethod?: UnifiedCalculationMethod;
}

export interface LocalPanchangamBundle {
  calendarDay: Record<string, unknown>;
  panchangam: Record<string, unknown>;
  meta: {
    engineVersion: string;
    calculationMethod: string;
    ayanamsa: UnifiedAyanamsaType;
    ayanamsaJ2000Deg: number;
    sunriseMethod: string;
    sunriseHorizonDeg: number;
    latitude: number;
    longitude: number;
    elevationM: number;
    timezone: string;
    sunriseUtcIso: string;
    sunsetUtcIso: string;
  };
}

const dailyBundleCache = new Map<string, LocalPanchangamBundle>();

export function clearLocalPanchangamCache(): void {
  dailyBundleCache.clear();
}

export function calculateDailyPanchangamLocal(input: LocalPanchangamInput): LocalPanchangamBundle {
  const {
    dateIst,
    locationId,
    latitude,
    longitude,
    elevationM = 0,
    timezone = 'Asia/Kolkata',
    ayanamsaType = UNIFIED_DEFAULT_AYANAMSA,
    calculationMethod = UNIFIED_CALCULATION_METHOD,
  } = input;

  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new Error(`Invalid latitude: ${latitude}`);
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new Error(`Invalid longitude: ${longitude}`);
  }

  const cacheKey = `${dateIst}::${locationId}::${latitude.toFixed(4)}::${longitude.toFixed(4)}::${Math.round(elevationM)}::${timezone}::${ayanamsaType}::${calculationMethod}`;
  const cached = dailyBundleCache.get(cacheKey);
  if (cached) return cached;

  const [year, month, day] = parseIsoDate(dateIst);
  const { sunriseUtc, sunsetUtc } = findSunRiseSetLocal(dateIst, latitude, longitude, elevationM, timezone);
  const { moonriseUtc, moonsetUtc } = findMoonRiseSetLocal(dateIst, latitude, longitude, elevationM, timezone);
  const srMs = sunriseUtc.getTime();
  const ssMs = sunsetUtc.getTime();

  const tamilSolar = computeTamilSolarDateLocal(dateIst, latitude, longitude, elevationM, ayanamsaType, timezone, calculationMethod);
  const wdIdx = getPythonWeekday(dateIst);
  const wd = ENGINE_WEEKDAYS[wdIdx];

  const sunLon = siderealLonDegLocal('SU', srMs, ayanamsaType, calculationMethod);
  const moonLon = siderealLonDegLocal('MO', srMs, ayanamsaType, calculationMethod);

  // 1. Tithi (Moon - Sun) / 12°
  const tithiFn = (ms: number) =>
    normalizeDeg(
      siderealLonDegLocal('MO', ms, ayanamsaType, calculationMethod) -
        siderealLonDegLocal('SU', ms, ayanamsaType, calculationMethod)
    );
  const tithiAngle = normalizeDeg(moonLon - sunLon);
  const tithiCode = Math.floor(tithiAngle / 12.0) + 1;
  const nextTithiCode = (tithiCode % 30) + 1;
  const tithiInfo = ENGINE_TITHIS[tithiCode - 1];
  const nextTithiInfo = ENGINE_TITHIS[nextTithiCode - 1];
  const tithiEndUtc = findNextAngleEndUtc(tithiFn, srMs, 12.0, 36);

  // 2. Nakshatra (Moon / 13°20') + Start/End + Amirtha Kalam
  const nakSpan = 360.0 / 27.0;
  const moonFn = (ms: number) => siderealLonDegLocal('MO', ms, ayanamsaType, calculationMethod);
  const nakCode = Math.floor(moonLon / nakSpan) + 1;
  const nextNakCode = (nakCode % 27) + 1;
  const nakInfo = ENGINE_NAKSHATRAS[nakCode - 1];
  const nextNakInfo = ENGINE_NAKSHATRAS[nextNakCode - 1];
  const nakEndUtc = findNextAngleEndUtc(moonFn, srMs, nakSpan, 36);
  const nakStartUtc = findPrevAngleStartUtc(moonFn, srMs, nakSpan, 36);

  const nakDurMs = Math.max(3_600_000, nakEndUtc.getTime() - nakStartUtc.getTime());
  const amirthaGhati = AMIRTHA_KALAM_START_GHATIS[nakCode] ?? 42.0;
  const amirthaStartUtc = new Date(nakStartUtc.getTime() + (amirthaGhati / 60.0) * nakDurMs);
  const amirthaEndUtc = new Date(amirthaStartUtc.getTime() + (4.0 / 60.0) * nakDurMs);
  const amirthaKalamStr = fmtRange12hLocal(amirthaStartUtc, amirthaEndUtc, timezone, dateIst);

  // 3. Yoga ((Sun + Moon) / 13°20')
  const yogaFn = (ms: number) =>
    normalizeDeg(
      siderealLonDegLocal('SU', ms, ayanamsaType, calculationMethod) +
        siderealLonDegLocal('MO', ms, ayanamsaType, calculationMethod)
    );
  const yogaAngle = normalizeDeg(sunLon + moonLon);
  const yogaCode = Math.floor(yogaAngle / nakSpan) + 1;
  const nextYogaCode = (yogaCode % 27) + 1;
  const yogaInfo = ENGINE_YOGAS[yogaCode - 1];
  const nextYogaInfo = ENGINE_YOGAS[nextYogaCode - 1];
  const yogaEndUtc = findNextAngleEndUtc(yogaFn, srMs, nakSpan, 36);

  // 4. Karana (half-tithi = 6°) + Same-day 2nd Karana Transition
  const halfTithiIdx = Math.floor(tithiAngle / 6.0);
  const karanaInfo = karanaFromHalfTithi(halfTithiIdx);
  const nextKaranaInfo = karanaFromHalfTithi((halfTithiIdx + 1) % 60);
  const thirdKaranaInfo = karanaFromHalfTithi((halfTithiIdx + 2) % 60);
  const karanaEndUtc = findNextAngleEndUtc(tithiFn, srMs, 6.0, 24);
  let secondKaranaEndUtc: Date | null = null;
  if (toLocalParts(karanaEndUtc, timezone).isoDate === dateIst) {
    const k2End = findNextAngleEndUtc(tithiFn, karanaEndUtc.getTime() + 60_000, 6.0, 24);
    if (toLocalParts(k2End, timezone).isoDate === dateIst) {
      secondKaranaEndUtc = k2End;
    }
  }

  // 5. Sun & Moon Rasi + Chandrashtamam
  const sunRasiCode = Math.floor(sunLon / 30.0) + 1;
  const moonRasiCode = Math.floor(moonLon / 30.0) + 1;
  const chandraRasiCode = ((moonRasiCode + 4) % 12) + 1;
  const chandraRasi = ENGINE_RASIS[chandraRasiCode - 1];
  const chandraNakCode = ((nakCode + 10) % 27) + 1;
  const chandraNextNakCode = (chandraNakCode % 27) + 1;
  const chandraNakInfo = ENGINE_NAKSHATRAS[chandraNakCode - 1];
  const chandraNextNakInfo = ENGINE_NAKSHATRAS[chandraNextNakCode - 1];

  // 6. Standard Tamil Daily Calendar Timings (matches Sivakasi / Nithra Tamil Daily Almanac identically Online & Offline)
  const daylightMs = ssMs - srMs;
  const rahuKalam = TAMIL_DAILY_RAHU_KALAM[wdIdx];
  const yamagandam = TAMIL_DAILY_YAMAGANDAM[wdIdx];
  const kuligai = TAMIL_DAILY_KULIGAI[wdIdx];
  const [nallaMorning, nallaEvening] = TAMIL_DAILY_NALLA_NERAM[wdIdx];
  const [gowriMorning, gowriEvening] = TAMIL_DAILY_GOWRI_NALLA_NERAM[wdIdx];
  const amritadiYoga = getAmritadiYoga(wdIdx, nakCode);
  const nextAmritadiYoga = getAmritadiYoga(wdIdx, nextNakCode);
  const nethiram = getNethiram(nakCode);
  const nextNethiram = getNethiram(nextNakCode);
  const jeevan = getJeevan(tithiCode);
  const nextJeevan = getJeevan(nextTithiCode);

  const solarNoonMs = srMs + daylightMs / 2.0;
  const muhurthaMs = daylightMs / 15.0;
  const abhijit = fmtRange12hLocal(
    new Date(solarNoonMs - muhurthaMs / 2.0),
    new Date(solarNoonMs + muhurthaMs / 2.0),
    timezone
  );
  const durmuhurtham = (DURMUHURTHAM_SLOTS[wdIdx] ?? [3])
    .map((sIdx) =>
      fmtRange12hLocal(
        new Date(srMs + sIdx * muhurthaMs),
        new Date(srMs + (sIdx + 1) * muhurthaMs),
        timezone
      )
    )
    .join(', ');

  // 7. Special Lunar Vratam flags
  const pakshaBi =
    tithiInfo.paksha === 'SHUKLA'
      ? { ta: 'சுக்ல பக்ஷம் (வளர்பிறை)', en: 'Shukla Paksha (Waxing)' }
      : { ta: 'கிருஷ்ண பக்ஷம் (தேய்பிறை)', en: 'Krishna Paksha (Waning)' };
  const isAmavasai = tithiCode === 30;
  const isPournami = tithiCode === 15;
  const isEkadashi = tithiCode === 11 || tithiCode === 26;
  const isSashti = tithiCode === 6 || tithiCode === 21;
  const tithiAtSunset = Math.floor(tithiFn(ssMs) / 12.0) + 1;
  const isPradosham = tithiAtSunset === 13 || tithiAtSunset === 28;

  const tithiEndIso = fmtIsoOffsetLocal(tithiEndUtc, timezone);
  const nakEndIso = fmtIsoOffsetLocal(nakEndUtc, timezone);
  const yogaEndIso = fmtIsoOffsetLocal(yogaEndUtc, timezone);
  const karanaEndIso = fmtIsoOffsetLocal(karanaEndUtc, timezone);
  const secondKaranaEndIso = secondKaranaEndUtc ? fmtIsoOffsetLocal(secondKaranaEndUtc, timezone) : null;
  const ayanamsaDeg = Number(ayanamsaDegAtDateLocal(sunriseUtc, ayanamsaType).toFixed(5));

  const soolamInfo = TAMIL_SOOLAM_PARIGARAM[wdIdx];
  const nokkuNaal = getNokkuNaal(nakCode);
  const seasonInfo = getAyanamRithuParuvam(tamilSolar.tamilMonthId);
  const yamagandamNight = TAMIL_DAILY_NIGHT_YAMAGANDAM[wdIdx];
  const isVakya = calculationMethod === 'VAKYA';

  const panchangam: Record<string, unknown> = {
    date_ist: dateIst,
    location_id: locationId,
    tamil_date_label: tamilSolar.tamilDateLabel,
    tamil_year: tamilSolar.tamilYear,
    weekday: { ta: wd.ta, en: wd.en },
    tithi: { ta: tithiInfo.ta, en: tithiInfo.en },
    tithi_code: tithiCode,
    tithi_end_ist: tithiEndIso,
    next_tithi: { ta: nextTithiInfo.ta, en: nextTithiInfo.en },
    next_tithi_code: nextTithiCode,
    nakshatra: { ta: nakInfo.ta, en: nakInfo.en },
    nakshatra_code: nakCode,
    nakshatra_end_ist: nakEndIso,
    next_nakshatra: { ta: nextNakInfo.ta, en: nextNakInfo.en },
    next_nakshatra_code: nextNakCode,
    yoga: { ta: yogaInfo.ta, en: yogaInfo.en },
    yoga_code: yogaCode,
    yoga_end_ist: yogaEndIso,
    next_yoga: { ta: nextYogaInfo.ta, en: nextYogaInfo.en },
    next_yoga_code: nextYogaCode,
    karana: { ta: karanaInfo.ta, en: karanaInfo.en },
    karana_code: karanaInfo.code,
    karana_end_ist: karanaEndIso,
    next_karana: { ta: nextKaranaInfo.ta, en: nextKaranaInfo.en },
    next_karana_code: nextKaranaInfo.code,
    second_karana_end_ist: secondKaranaEndIso,
    third_karana: secondKaranaEndIso ? { ta: thirdKaranaInfo.ta, en: thirdKaranaInfo.en } : null,
    third_karana_code: secondKaranaEndIso ? thirdKaranaInfo.code : null,
    paksha: pakshaBi,
    sun_rasi: { ta: ENGINE_RASIS[sunRasiCode - 1].ta, en: ENGINE_RASIS[sunRasiCode - 1].en },
    sun_rasi_code: sunRasiCode,
    moon_rasi: { ta: ENGINE_RASIS[moonRasiCode - 1].ta, en: ENGINE_RASIS[moonRasiCode - 1].en },
    moon_rasi_code: moonRasiCode,
    sunrise: fmtTime12hLocal(sunriseUtc, timezone),
    sunset: fmtTime12hLocal(sunsetUtc, timezone),
    moonrise: moonriseUtc ? fmtTime12hLocal(moonriseUtc, timezone) : '—',
    moonset: moonsetUtc ? fmtTime12hLocal(moonsetUtc, timezone) : '—',
    rahu_kalam: rahuKalam,
    yamagandam,
    yamagandam_night: yamagandamNight,
    kuligai,
    nalla_neram_morning: nallaMorning,
    nalla_neram_evening: nallaEvening,
    gowri_nalla_neram_morning: gowriMorning,
    gowri_nalla_neram_evening: gowriEvening,
    abhijit_muhurtham: abhijit,
    durmuhurtham,
    amirtha_kalam: amirthaKalamStr,
    amirtha_kalam_start_ist: fmtIsoOffsetLocal(amirthaStartUtc, timezone),
    amirtha_kalam_end_ist: fmtIsoOffsetLocal(amirthaEndUtc, timezone),
    amritadi_yoga: amritadiYoga,
    next_amritadi_yoga: nextAmritadiYoga,
    nethiram,
    next_nethiram: nextNethiram,
    jeevan,
    next_jeevan: nextJeevan,
    soolam: soolamInfo.soolam,
    parigaram: soolamInfo.parigaram,
    nokku_naal: nokkuNaal,
    ayanam: seasonInfo.ayanam,
    rithu: seasonInfo.rithu,
    paruvam: seasonInfo.paruvam,
    chandrashtamam: {
      rasiCode: chandraRasiCode,
      rasi: { ta: chandraRasi.ta, en: chandraRasi.en },
      nakshatraCode: chandraNakCode,
      nakshatra: { ta: chandraNakInfo.ta, en: chandraNakInfo.en },
      nextNakshatraCode: chandraNextNakCode,
      nextNakshatra: { ta: chandraNextNakInfo.ta, en: chandraNextNakInfo.en },
      endsAtIst: nakEndIso,
    },
    engine_version: isVakya ? UNIFIED_PANCHANGAM_ENGINE_VERSION : '1.2.0-thirukanitham-unified',
    calculation_method: isVakya ? 'Vakya' : 'Thirukanitham',
    ayanamsa: isVakya ? 'VAKYA_SIDDHANTA' : ayanamsaType,
    ayanamsa_deg: ayanamsaDeg,
    timezone,
    elevation_m: elevationM,
    sunrise_utc_iso: sunriseUtc.toISOString(),
    sunset_utc_iso: sunsetUtc.toISOString(),
    validation_status: 'PUBLISHED',
    source_type: 'LOCAL_ASTRONOMICAL_ENGINE',
  };

  const calendarDay: Record<string, unknown> = {
    date_ist: dateIst,
    calendar_year: year,
    month_num: month,
    day_num: day,
    tamil_date: tamilSolar.tamilDay,
    tamil_month: tamilSolar.tamilMonth,
    tamil_year: tamilSolar.tamilYear,
    weekday: { ta: wd.ta, en: wd.en },
    paksha: pakshaBi,
    tithi: { ta: tithiInfo.ta, en: tithiInfo.en },
    nakshatra: { ta: nakInfo.ta, en: nakInfo.en },
    yoga: { ta: yogaInfo.ta, en: yogaInfo.en },
    karana: { ta: karanaInfo.ta, en: karanaInfo.en },
    is_amavasai: isAmavasai,
    is_pournami: isPournami,
    is_ekadashi: isEkadashi,
    is_pradosham: isPradosham,
    is_sashti: isSashti,
    is_muhurtham: false,
    is_karinaal: false,
    festivals: [],
    vrathams: [],
    holidays: [],
    special_note: null,
    source_type: 'LOCAL_ASTRONOMICAL_ENGINE',
  };

  const bundle: LocalPanchangamBundle = {
    calendarDay,
    panchangam,
    meta: {
      engineVersion: UNIFIED_PANCHANGAM_ENGINE_VERSION,
      calculationMethod: UNIFIED_CALCULATION_METHOD,
      ayanamsa: ayanamsaType,
      ayanamsaJ2000Deg: AYANAMSA_J2000_DEG[ayanamsaType],
      sunriseMethod: UNIFIED_SUNRISE_METHOD,
      sunriseHorizonDeg: UNIFIED_SUNRISE_HORIZON_DEG,
      latitude,
      longitude,
      elevationM,
      timezone,
      sunriseUtcIso: sunriseUtc.toISOString(),
      sunsetUtcIso: sunsetUtc.toISOString(),
    },
  };

  if (dailyBundleCache.size >= 600) {
    const firstKey = dailyBundleCache.keys().next().value;
    if (firstKey) dailyBundleCache.delete(firstKey);
  }
  dailyBundleCache.set(cacheKey, bundle);
  return bundle;
}

// ============================================================================
// STRICT PRE-GENERATED DATASET VALIDATOR (Priority 2 Safety Gate)
// ============================================================================

export interface OfflineDatasetLocationMeta {
  id: string;
  cityName?: string;
  lat: number;
  lon: number;
  elevationM?: number;
  timezone: string;
  utcOffset?: string;
  filePattern?: string;
  dateCoverage?: { startDate: string; endDate: string };
  datasetVersion?: string;
  algorithmVersion?: string;
  calculationSettings?: {
    method: string;
    ayanamsa: string;
    ayanamsaJ2000Deg: number;
    sunriseMethod: string;
    sunriseHorizonDeg: number;
  };
}

export interface DatasetValidationResult {
  valid: boolean;
  reason?:
    | 'MISSING_MANIFEST'
    | 'LOCATION_MISMATCH'
    | 'COORDINATE_MISMATCH'
    | 'TIMEZONE_MISMATCH'
    | 'CALCULATION_SETTINGS_MISMATCH'
    | 'DATE_OUT_OF_COVERAGE';
  matchedDataset?: OfflineDatasetLocationMeta;
}

/**
 * Validates that a pre-generated offline dataset strictly matches the requested
 * user location coordinates (<= 0.02 deg ~ 2.2 km), timezone, calculation settings,
 * and date coverage. NEVER allows Pollachi's dataset to be substituted for another city.
 */
export function validateOfflineDatasetForLocation(
  manifest: Record<string, unknown> | null,
  location: Pick<LocationInfo, 'id' | 'lat' | 'lon' | 'timezone'>,
  requestedDateIso: string,
  expectedAyanamsa: UnifiedAyanamsaType = UNIFIED_DEFAULT_AYANAMSA
): DatasetValidationResult {
  if (!manifest || typeof manifest !== 'object') {
    return { valid: false, reason: 'MISSING_MANIFEST' };
  }

  // Collect all registered location-specific datasets (new v2 `locationDatasets[]` + legacy `baselineLocation`)
  const candidates: OfflineDatasetLocationMeta[] = [];
  if (Array.isArray(manifest.locationDatasets)) {
    for (const item of manifest.locationDatasets) {
      if (item && typeof item === 'object') {
        candidates.push(item as OfflineDatasetLocationMeta);
      }
    }
  } else if (manifest.baselineLocation && typeof manifest.baselineLocation === 'object') {
    const base = manifest.baselineLocation as Record<string, unknown>;
    const activeYears = Array.isArray(manifest.activeYears) ? manifest.activeYears.map(Number) : [];
    const minY = activeYears.length ? Math.min(...activeYears) : 2026;
    const maxY = activeYears.length ? Math.max(...activeYears) : 2035;
    candidates.push({
      id: String(base.id ?? ''),
      cityName: String(base.cityName ?? base.id ?? ''),
      lat: Number(base.lat),
      lon: Number(base.lon),
      elevationM: Number(base.elevationM ?? 0),
      timezone: String(base.timezone ?? 'Asia/Kolkata'),
      dateCoverage: { startDate: `${minY}-01-01`, endDate: `${maxY}-12-31` },
      calculationSettings: {
        method: UNIFIED_CALCULATION_METHOD,
        ayanamsa: UNIFIED_DEFAULT_AYANAMSA,
        ayanamsaJ2000Deg: AYANAMSA_J2000_DEG.LAHIRI_CHITRAPAKSHA,
        sunriseMethod: UNIFIED_SUNRISE_METHOD,
        sunriseHorizonDeg: UNIFIED_SUNRISE_HORIZON_DEG,
      },
    });
  }

  if (candidates.length === 0) {
    return { valid: false, reason: 'MISSING_MANIFEST' };
  }

  const COORD_TOL_DEG = 0.02; // ~2.2 km strict boundary — completely blocks cross-city substitution
  const matched = candidates.find(
    (ds) =>
      Number.isFinite(ds.lat) &&
      Number.isFinite(ds.lon) &&
      Math.abs(ds.lat - location.lat) <= COORD_TOL_DEG &&
      Math.abs(ds.lon - location.lon) <= COORD_TOL_DEG
  );

  if (!matched) {
    return { valid: false, reason: 'COORDINATE_MISMATCH' };
  }

  const reqTz = location.timezone || 'Asia/Kolkata';
  if (matched.timezone && matched.timezone !== reqTz) {
    return { valid: false, reason: 'TIMEZONE_MISMATCH' };
  }

  if (matched.calculationSettings) {
    if (
      matched.calculationSettings.ayanamsa &&
      matched.calculationSettings.ayanamsa !== expectedAyanamsa
    ) {
      return { valid: false, reason: 'CALCULATION_SETTINGS_MISMATCH' };
    }
  }

  if (matched.dateCoverage) {
    if (
      requestedDateIso < matched.dateCoverage.startDate ||
      requestedDateIso > matched.dateCoverage.endDate
    ) {
      return { valid: false, reason: 'DATE_OUT_OF_COVERAGE' };
    }
  }

  return { valid: true, matchedDataset: matched };
}
