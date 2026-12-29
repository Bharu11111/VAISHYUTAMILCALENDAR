import type { BilingualText, CalendarDayRecord, HolidayItem, PanchangamDailyRecord } from '@mithra/types';

export interface DailyHeroArtwork {
  src: string;
  fallbackSrc: string;
  badge: BilingualText;
  isSpecialDay: boolean;
}

const DEFAULT_FALLBACK = '/assets/home-gopuram-sunlit.jpg';

/** Ruling Navagraha / Weekday Deity (வாரம் அதிபதி தெய்வம்) for regular days (0=Sun..6=Sat) */
const WEEKDAY_DEITY_HERO: Record<number, { src: string; badge: BilingualText }> = {
  0: {
    src: '/assets/hero/hero-day-sun.jpg',
    badge: { ta: 'ஞாயிறு · சூரிய பகவான்', en: 'Sunday · Lord Surya' },
  },
  1: {
    src: '/assets/hero/hero-day-mon.jpg',
    badge: { ta: 'திங்கள் · சந்திர பகவான்', en: 'Monday · Lord Chandra' },
  },
  2: {
    src: '/assets/hero/hero-murugan.jpg',
    badge: { ta: 'செவ்வாய் · முருகப் பெருமான்', en: 'Tuesday · Lord Murugan' },
  },
  3: {
    src: '/assets/hero/hero-vishnu.jpg',
    badge: { ta: 'புதன் · பெருமாள் / புதன் வழிபாடு', en: 'Wednesday · Lord Perumal & Budhan' },
  },
  4: {
    src: '/assets/hero/hero-shiva.jpg',
    badge: { ta: 'வியாழன் · குரு / தட்சிணாமூர்த்தி', en: 'Thursday · Lord Guru & Shiva' },
  },
  5: {
    src: '/assets/hero/hero-amman.jpg',
    badge: { ta: 'வெள்ளி · அம்மன் / சுக்கிரன் வழிபாடு', en: 'Friday · Goddess Amman & Shukran' },
  },
  6: {
    src: '/assets/hero/hero-diwali.jpg',
    badge: { ta: 'சனி · சனி பகவான் தீப வழிபாடு', en: 'Saturday · Lord Saneeswaran Deepam' },
  },
};

function getJsWeekdayFromIso(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return new Date().getDay();
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
}

/**
 * Dynamically resolves the Home Hero right-half artwork for any date (100% offline-safe local assets):
 *   1. National Days (Republic Day, Independence Day, Gandhi Jayanti)
 *   2. Major Festivals & Sacred Vrathams (Diwali, Pongal, Shiva/Pradosham, Murugan/Sashti,
 *      Vinayagar/Sankatahara Chaturthi, Vishnu/Ekadashi, Amman/Navaratri/Tamil New Year,
 *      Islamic Eid/Ramzan/Milad, Christian Christmas/Easter/Good Friday)
 *   3. Tamil Nadu Government Holidays
 *   4. Regular Days -> Weekday Ruling Navagraha Deity (Surya, Chandra, Sevvai, Budhan, Guru, Shukran, Sani)
 */
export function resolveDailyHeroArtwork(params: {
  isoDate: string;
  day: CalendarDayRecord | null;
  panchangam: PanchangamDailyRecord | null;
  festivals?: { date: string; name: BilingualText }[];
  holidays?: HolidayItem[];
}): DailyHeroArtwork {
  const { isoDate, day, festivals = [], holidays = [] } = params;
  const mmdd = isoDate.slice(5, 10);

  // Gather all festival, vratham & holiday labels occurring on isoDate
  const dayFests = festivals.filter((f) => f.date === isoDate);
  const dayHolidays = holidays.filter((h) => h.date === isoDate);

  const labelChunks: string[] = [];
  if (day) {
    day.festivals.forEach((f) => labelChunks.push(f.en, f.ta));
    day.vrathams.forEach((v) => labelChunks.push(v.en, v.ta));
    if (day.specialNote) labelChunks.push(day.specialNote.en, day.specialNote.ta);
  }
  dayFests.forEach((f) => labelChunks.push(f.name.en, f.name.ta));
  dayHolidays.forEach((h) => labelChunks.push(h.name.en, h.name.ta));

  const haystack = labelChunks.join(' ').toLowerCase();
  const primaryFestBadge: BilingualText | null =
    dayFests[0]?.name ?? day?.festivals[0] ?? dayHolidays[0]?.name ?? null;

  // 1. Indian National Days (Fixed Gregorian Dates or Keyword Match)
  if (
    mmdd === '01-26' ||
    mmdd === '08-15' ||
    mmdd === '10-02' ||
    /republic day|independence day|gandhi jayanti|குடியரசு தினம்|சுதந்திர தினம்|காந்தி ஜெயந்தி/.test(haystack)
  ) {
    const nationalBadge =
      primaryFestBadge ??
      (mmdd === '01-26'
        ? { ta: 'குடியரசு தினம்', en: 'Republic Day' }
        : mmdd === '08-15'
          ? { ta: 'சுதந்திர தினம்', en: 'Independence Day' }
          : { ta: 'காந்தி ஜெயந்தி', en: 'Gandhi Jayanti' });
    return {
      src: '/assets/hero/hero-national.jpg',
      fallbackSrc: DEFAULT_FALLBACK,
      badge: nationalBadge,
      isSpecialDay: true,
    };
  }

  // 2. Major Religious & Cultural Festivals (Matched from DB/Offline Festivals & Vrathams)
  if (/diwali|deepavali|karthigai deepam|தீபாவளி|கார்த்திகை தீபம்|திருக்கார்த்திகை/.test(haystack)) {
    return {
      src: '/assets/hero/hero-diwali.jpg',
      fallbackSrc: DEFAULT_FALLBACK,
      badge: primaryFestBadge ?? { ta: 'தீபத் திருநாள்', en: 'Festival of Lights' },
      isSpecialDay: true,
    };
  }

  if (/pongal|bhogi|makar sankranti|பொங்கல்|போகி|மாட்டுப் பொங்கல்|காணும் பொங்கல்/.test(haystack)) {
    return {
      src: '/assets/hero/hero-pongal.jpg',
      fallbackSrc: DEFAULT_FALLBACK,
      badge: primaryFestBadge ?? { ta: 'தைப் பொங்கல்', en: 'Thai Pongal' },
      isSpecialDay: true,
    };
  }

  if (/christmas|good friday|easter|palm sunday|maundy|pentecost|கிறிஸ்துமஸ்|புனித வெள்ளி|ஈஸ்டர்/.test(haystack) || mmdd === '12-25') {
    return {
      src: '/assets/hero/hero-christmas.jpg',
      fallbackSrc: DEFAULT_FALLBACK,
      badge: primaryFestBadge ?? { ta: 'கிறிஸ்துமஸ் திருநாள்', en: 'Christmas' },
      isSpecialDay: true,
    };
  }

  if (/ramzan|ramadan|eid|bakrid|muharram|ashura|milad|islamic|ரம்ஜான்|பக்ரீத்|மொஹரம்|மிலாது/.test(haystack)) {
    return {
      src: '/assets/hero/hero-eid.jpg',
      fallbackSrc: DEFAULT_FALLBACK,
      badge: primaryFestBadge ?? { ta: 'இஸ்லாமிய திருநாள்', en: 'Islamic Festival' },
      isSpecialDay: true,
    };
  }

  if (/shivaratri|sivarathri|pradosham|thiruvathirai|arudra|shiva|சிவராத்திரி|பிரதோஷம்|திருவாதிரை|ஆருத்ரா/.test(haystack) || day?.isPradosham) {
    return {
      src: '/assets/hero/hero-shiva.jpg',
      fallbackSrc: DEFAULT_FALLBACK,
      badge: primaryFestBadge ?? { ta: 'பிரதோஷம் · சிவ வழிபாடு', en: 'Pradosham · Lord Shiva' },
      isSpecialDay: true,
    };
  }

  if (/thai poosam|thaipoosam|panguni uthiram|vaikasi visakam|skanda|sashti|shashti|murugan|தைப்பூசம்|பங்குனி உத்திரம்|வைகாசி விசாகம்|கந்த சஷ்டி|சஷ்டி/.test(haystack) || day?.isSashti) {
    return {
      src: '/assets/hero/hero-murugan.jpg',
      fallbackSrc: DEFAULT_FALLBACK,
      badge: primaryFestBadge ?? { ta: 'சஷ்டி · முருகன் வழிபாடு', en: 'Sashti · Lord Murugan' },
      isSpecialDay: true,
    };
  }

  if (/vinayagar|vinayaka|ganesh|pillaiyar|sankatahara|விநாயகர்|கணேஷ்|சங்கடஹர சதுர்த்தி|சதுர்த்தி/.test(haystack)) {
    return {
      src: '/assets/hero/hero-vinayagar.jpg',
      fallbackSrc: DEFAULT_FALLBACK,
      badge: primaryFestBadge ?? { ta: 'விநாயகர் வழிபாடு', en: 'Lord Vinayagar' },
      isSpecialDay: true,
    };
  }

  if (/ekadashi|ekadasi|krishna|janmashtami|ram navami|rama navami|vishnu|perumal|vaikunta|ஏகாதசி|கிருஷ்ண|ராம நவமி|வைகுண்ட/.test(haystack) || day?.isEkadashi) {
    return {
      src: '/assets/hero/hero-vishnu.jpg',
      fallbackSrc: DEFAULT_FALLBACK,
      badge: primaryFestBadge ?? { ta: 'ஏகாதசி · பெருமாள் வழிபாடு', en: 'Ekadashi · Lord Perumal' },
      isSpecialDay: true,
    };
  }

  if (
    /navaratri|navratri|ayudha|vijayadashami|dussehra|varalakshmi|aadi perukku|aadi pooram|tamil new year|puthandu|ugadi|onam|vishu|amman|durga|chithirai|நவராத்திரி|ஆயுத பூஜை|விஜயதசமி|தமிழ் புத்தாண்டு|ஆடிப்பெருக்கு|ஆடிப்பூரம்|வரலட்சுமி|ஓணம்|அம்மன்/.test(
      haystack
    ) ||
    day?.isPournami
  ) {
    return {
      src: '/assets/hero/hero-amman.jpg',
      fallbackSrc: DEFAULT_FALLBACK,
      badge: primaryFestBadge ?? { ta: 'பௌர்ணமி · மங்கள திருநாள்', en: 'Pournami · Auspicious Day' },
      isSpecialDay: true,
    };
  }

  // 3. Tamil Nadu Government Holidays (Thiruvalluvar Day, May Day, Ambedkar Jayanti, etc.)
  if (dayHolidays.length > 0 || (day && day.holidays.includes('GOVT')) || mmdd === '05-01' || mmdd === '01-15') {
    return {
      src: '/assets/hero/hero-govt-holiday.jpg',
      fallbackSrc: DEFAULT_FALLBACK,
      badge: primaryFestBadge ?? { ta: 'அரசு விடுமுறை', en: 'TN Govt Holiday' },
      isSpecialDay: true,
    };
  }

  // 4. Regular Days -> Ruling Navagraha / Weekday Deity
  const wd = getJsWeekdayFromIso(isoDate);
  const deity = WEEKDAY_DEITY_HERO[wd] ?? WEEKDAY_DEITY_HERO[0];
  return {
    src: deity.src,
    fallbackSrc: DEFAULT_FALLBACK,
    badge: deity.badge,
    isSpecialDay: false,
  };
}
