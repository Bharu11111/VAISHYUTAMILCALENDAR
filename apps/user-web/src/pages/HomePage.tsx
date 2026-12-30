import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Check,
  Clock,
  Hourglass,
  Moon,
  Sparkles,
  Star,
  Sun,
} from 'lucide-react';
import {
  getLocalTodayInfo,
  RASIS,
  t,
} from '@mithra/shared-utils';
import { GoldenLotusDivider } from '@mithra/ui';
import { useUserStore } from '../store/useUserStore';
import { GoldenZodiacEmblem, WESTERN_RASI_NAMES } from '../components/GoldenZodiacEmblem';
import { OtherServicesSection } from '../components/OtherServicesSection';
import { HomeAstrologerPlacementSlot } from '../components/HomeAstrologerPlacementSlot';
import { MithraLocalAdSlot } from '../components/ads';
import { useCalendarDayBundle, useFestivalsQuery, useHolidaysQuery } from '../lib/calendarQueries';
import {
  buildChandrashtamamNarrative,
  buildKaranaNarrative,
  buildTransitionNarrative,
  formatAlmanacUntilPhrase,
} from '../lib/panchangamNarrative';
import { resolveDailyHeroArtwork } from '../lib/dailyHeroArtwork';

const ENGLISH_MONTHS_TA = [
  { ta: 'ஜனவரி', en: 'January' },
  { ta: 'பிப்ரவரி', en: 'February' },
  { ta: 'மார்ச்', en: 'March' },
  { ta: 'ஏப்ரல்', en: 'April' },
  { ta: 'மே', en: 'May' },
  { ta: 'ஜூன்', en: 'June' },
  { ta: 'ஜூலை', en: 'July' },
  { ta: 'ஆகஸ்ட்', en: 'August' },
  { ta: 'செப்டம்பர்', en: 'September' },
  { ta: 'அக்டோபர்', en: 'October' },
  { ta: 'நவம்பர்', en: 'November' },
  { ta: 'டிசம்பர்', en: 'December' },
];

/** Authentic traditional Chandrashtamam guidance tailored by affected Rasi & Nakshatra(s) */
function getChandrashtamamPalan(
  rasi: { ta: string; en: string },
  nakshatras: { ta: string; en: string },
  endsAt?: string
): { ta: string; en: string } {
  const rasiKey = (rasi.en || '').toLowerCase();
  const endTa = endsAt ? ` (${endsAt} வரை)` : '';
  const endEn = endsAt ? ` (until ${endsAt})` : '';

  if (rasiKey.includes('mesham') || rasiKey.includes('aries') || rasiKey.includes('simmam') || rasiKey.includes('leo') || rasiKey.includes('dhanusu') || rasiKey.includes('sagittarius')) {
    return {
      ta: `${rasi.ta} ராசி (${nakshatras.ta} நட்சத்திரம்) அன்பர்களுக்கு இன்று சந்திராஷ்டமம்${endTa}. அவசர முடிவுகள், கோபம் மற்றும் தேவையற்ற வாக்குவாதங்களைத் தவிர்த்து அமைதியாகச் செயல்படவும்; புதிய முதலீடுகள் மற்றும் முக்கிய ஒப்பந்தங்களை ஒத்திவைத்து விநாயகர் வழிபாடு செய்வது நன்மை தரும்.`,
      en: `Chandrashtamam applies to ${rasi.en} (${nakshatras.en} star)${endEn}. Stay calm, avoid hasty decisions or heated discussions, postpone high-risk new ventures, and focus on steady routine tasks with quiet prayer.`,
    };
  }
  if (rasiKey.includes('rishabam') || rasiKey.includes('taurus') || rasiKey.includes('kanni') || rasiKey.includes('virgo') || rasiKey.includes('magaram') || rasiKey.includes('capricorn')) {
    return {
      ta: `${rasi.ta} ராசி (${nakshatras.ta} நட்சத்திரம்) அன்பர்களுக்கு இன்று சந்திராஷ்டமம்${endTa}. பணப் பரிவர்த்தனைகள் மற்றும் ஆவணங்களில் கூடுதல் கவனம் தேவை; மன அழுத்தத்தைத் தவிர்த்து வழக்கமான பணிகளில் நிதானமாக ஈடுபடவும். குலதெய்வ வழிபாடு மன அமைதி தரும்.`,
      en: `Chandrashtamam applies to ${rasi.en} (${nakshatras.en} star)${endEn}. Double-check financial transactions and documents, avoid stress or over-exertion, stick to familiar routines, and take a moment for gratitude.`,
    };
  }
  if (rasiKey.includes('mithunam') || rasiKey.includes('gemini') || rasiKey.includes('thulam') || rasiKey.includes('libra') || rasiKey.includes('kumbam') || rasiKey.includes('aquarius')) {
    return {
      ta: `${rasi.ta} ராசி (${nakshatras.ta} நட்சத்திரம்) அன்பர்களுக்கு இன்று சந்திராஷ்டமம்${endTa}. பேச்சில் நிதானம் காக்கவும்; பயணங்கள் மற்றும் குடும்ப விவாதங்களில் பொறுமை அவசியம். புதிய முயற்சிகளைத் தள்ளி வைத்து, தியானம் மற்றும் இறைவழிபாட்டில் ஈடுபடுவது சிறந்தது.`,
      en: `Chandrashtamam applies to ${rasi.en} (${nakshatras.en} star)${endEn}. Practice measured speech, be extra patient in travel and family conversations, defer major new initiatives, and maintain calm focus.`,
    };
  }
  return {
    ta: `${rasi.ta} ராசி (${nakshatras.ta} நட்சத்திரம்) அன்பர்களுக்கு இன்று சந்திராஷ்டமம்${endTa}. உணர்ச்சிவசப்படாமல் நிதானமாகச் செயல்படவும்; உடல்நலம் மற்றும் வாகனப் பயணங்களில் கவனம் தேவை. சுப காரியத் தொடக்கங்களைத் தவிர்த்து இறை வழிபாடு மேற்கொள்வது நலம் தரும்.`,
    en: `Chandrashtamam applies to ${rasi.en} (${nakshatras.en} star)${endEn}. Stay emotionally grounded, take care with health and travel, postpone major auspicious starts, and devote time to calm reflection.`,
  };
}

function TinyLotus({ className = 'h-4 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 18" fill="none" aria-hidden="true" className={className}>
      <path d="M14 2C16 6 16.5 9.5 14 14C11.5 9.5 12 6 14 2Z" fill="#F4DA84" />
      <path d="M14 14C9.5 12 7 8.5 7 5.5C11 7 13 10 14 14Z" fill="#DFB852" />
      <path d="M14 14C18.5 12 21 8.5 21 5.5C17 7 15 10 14 14Z" fill="#DFB852" />
      <path d="M14 15C8 14.5 3.5 12 2 9.5C7 10 11 11.5 14 15Z" fill="#C99A2E" />
      <path d="M14 15C20 14.5 24.5 12 26 9.5C21 10 17 11.5 14 15Z" fill="#C99A2E" />
    </svg>
  );
}

/** Subtle traditional South Indian mango leaf accent for card corners */
function MangoLeafCorner({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 44 36"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none h-7 w-9 opacity-90 sm:h-8 sm:w-10 ${flip ? '-scale-x-100' : ''}`}
    >
      <path d="M2 2 C16 2, 29 9, 36 22 C22 23, 10 16, 2 2 Z" fill="url(#leafGradA)" />
      <path d="M2 2 C12 10, 21 15, 34 21" stroke="#D9F99D" strokeWidth="1.1" strokeOpacity="0.7" />
      <path d="M0 10 C9 12, 16 19, 17 31 C8 28, 2 21, 0 10 Z" fill="url(#leafGradB)" />
      <defs>
        <linearGradient id="leafGradA" x1="2" y1="2" x2="36" y2="22" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2F8F37" />
          <stop offset="1" stopColor="#84CC16" />
        </linearGradient>
        <linearGradient id="leafGradB" x1="0" y1="10" x2="17" y2="31" gradientUnits="userSpaceOnUse">
          <stop stopColor="#166534" />
          <stop offset="1" stopColor="#4D7C0F" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/** Golden Temple Arch Frame clipping the serene Chandrashtamam moon & meditation artwork */
function ChandrashtamamArchArt() {
  return (
    <div className="relative h-[126px] w-[88px] shrink-0 sm:h-[148px] sm:w-[104px]">
      <svg viewBox="0 0 110 156" className="h-full w-full drop-shadow-[0_6px_12px_rgba(7,35,24,0.22)]" aria-hidden="true">
        <defs>
          <clipPath id="templeArchClip">
            <path d="M8 148 L8 50 Q8 28 32 19 Q48 13 55 4 Q62 13 78 19 Q102 28 102 50 L102 148 Q102 151 99 151 L11 151 Q8 151 8 148 Z" />
          </clipPath>
          <linearGradient id="archGoldBorder" x1="0" y1="0" x2="110" y2="156" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FBE58C" />
            <stop offset="50%" stopColor="#D4A334" />
            <stop offset="100%" stopColor="#B88218" />
          </linearGradient>
        </defs>
        <image
          href="/assets/chandrashtamam-moon.jpg"
          x="6"
          y="2"
          width="98"
          height="152"
          preserveAspectRatio="xMidYMid slice"
          clipPath="url(#templeArchClip)"
        />
        <path
          d="M8 148 L8 50 Q8 28 32 19 Q48 13 55 4 Q62 13 78 19 Q102 28 102 50 L102 148 Q102 151 99 151 L11 151 Q8 151 8 148 Z"
          fill="none"
          stroke="url(#archGoldBorder)"
          strokeWidth="3.6"
        />
        <path
          d="M11 146 L11 51 Q11 31 34 22 Q49 16 55 8 Q61 16 76 22 Q99 31 99 51 L99 146 Z"
          fill="none"
          stroke="#FFF5C8"
          strokeOpacity="0.65"
          strokeWidth="1"
        />
      </svg>
    </div>
  );
}

function SunriseSvg() {
  return (
    <svg width="24" height="20" viewBox="0 0 28 22" fill="none" aria-hidden="true" className="mx-auto">
      <path d="M14 3V6M6.5 6.5L8.6 8.6M21.5 6.5L19.4 8.6M3 15H25" stroke="#D97706" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M8 15A6 6 0 0 1 20 15" fill="#F59E0B" stroke="#B45309" strokeWidth="1.2" />
      <path d="M7 18.5H21" stroke="#D4AF37" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function SunsetSvg() {
  return (
    <svg width="24" height="20" viewBox="0 0 28 22" fill="none" aria-hidden="true" className="mx-auto">
      <path d="M14 4V7M6.5 7.5L8.6 9.6M21.5 7.5L19.4 9.6M3 15H25" stroke="#C2410C" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M8 15A6 6 0 0 1 20 15" fill="#EA580C" stroke="#9A3412" strokeWidth="1.2" />
      <path d="M8 18.5H20" stroke="#D4AF37" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/** 6 Bespoke Golden Icons Matching the Reference Home Services Grid */
function HomeServiceIcon({ kind }: { kind: 'astrologers' | 'muhurtham' | 'vratham' | 'festivals' | 'services' | 'premium' }) {
  return (
    <svg width="42" height="42" viewBox="0 0 56 56" fill="none" aria-hidden="true" className="mx-auto drop-shadow-[0_2px_6px_rgba(244,218,132,0.28)]">
      {kind === 'astrologers' && (
        <>
          <circle cx="28" cy="28" r="22" stroke="#F4DA84" strokeWidth="2.4" />
          <circle cx="28" cy="28" r="14.5" stroke="#DFB852" strokeWidth="1.6" />
          <path d="M28 6V13.5M28 42.5V50M6 28H13.5M42.5 28H50M12.4 12.4L17.8 17.8M38.2 38.2L43.6 43.6M43.6 12.4L38.2 17.8M17.8 38.2L12.4 43.6" stroke="#F4DA84" strokeWidth="1.6" />
          <path d="M28 18L30.5 25L37.5 27.5L30.5 30L28 37L25.5 30L18.5 27.5L25.5 25L28 18Z" fill="#F4DA84" />
          <circle cx="28" cy="27.5" r="3.6" fill="#073623" stroke="#F4DA84" strokeWidth="1.3" />
        </>
      )}
      {kind === 'muhurtham' && (
        <>
          <rect x="8" y="13" width="32" height="29" rx="5" stroke="#F4DA84" strokeWidth="2.6" fill="rgba(244,218,132,0.10)" />
          <path d="M16 8V15M32 8V15M8 21H40" stroke="#F4DA84" strokeWidth="2.6" strokeLinecap="round" />
          <rect x="14" y="25" width="4.5" height="4.5" rx="1" fill="#F4DA84" />
          <rect x="21.5" y="25" width="4.5" height="4.5" rx="1" fill="#F4DA84" />
          <rect x="14" y="32" width="4.5" height="4.5" rx="1" fill="#F4DA84" />
          <circle cx="38" cy="36" r="10.5" fill="#073623" stroke="#F4DA84" strokeWidth="2.6" />
          <path d="M38 30.5V36.5L42 38.8" stroke="#F4DA84" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {kind === 'vratham' && (
        <>
          <path d="M28 8C33.5 16 35.5 20.5 35.5 25C35.5 29 32.2 32 28 32C23.8 32 20.5 29 20.5 25C20.5 20.5 22.5 16 28 8Z" fill="#FBE58C" />
          <path d="M28 16C30.3 19.6 31.3 22.2 31.3 25C31.3 27 29.8 28.5 28 28.5C26.2 28.5 24.7 27 24.7 25C24.7 22.2 25.7 19.6 28 16Z" fill="#FFFDF4" />
          <path d="M9 33C13.5 41 20 44.5 28 44.5C36 44.5 42.5 41 47 33C41.5 34.8 35 35.8 28 35.8C21 35.8 14.5 34.8 9 33Z" fill="#E6BE52" />
          <rect x="19" y="45" width="18" height="3.5" rx="1.75" fill="#C99A2E" />
        </>
      )}
      {kind === 'festivals' && (
        <>
          {/* Festive Golden Pongal / Kalash Pot */}
          <path d="M28 9C31 11.5 31 15 28 17.5C25 15 25 11.5 28 9Z" fill="#FFF6CC" />
          <path d="M20 19C22 14.5 25 14 28 14C31 14 34 14.5 36 19" stroke="#F4DA84" strokeWidth="2" strokeLinecap="round" />
          <rect x="19" y="18" width="18" height="5" rx="2.5" fill="#F4DA84" />
          <path d="M18 23C13 27 12 36 16.5 42.5C19.5 46 36.5 46 39.5 42.5C44 36 43 27 38 23H18Z" fill="url(#potGold)" stroke="#C99A2E" strokeWidth="1.2" />
          <path d="M16 32C22 35 34 35 40 32" stroke="#073623" strokeWidth="1.5" strokeOpacity="0.45" />
          <defs>
            <linearGradient id="potGold" x1="14" y1="23" x2="42" y2="45" gradientUnits="userSpaceOnUse">
              <stop stopColor="#FCE794" />
              <stop offset="0.55" stopColor="#DFB343" />
              <stop offset="1" stopColor="#B58319" />
            </linearGradient>
          </defs>
        </>
      )}
      {kind === 'services' && (
        <>
          {/* Golden Vedic Astrology Scroll / Jathagam Leaf */}
          <rect x="11" y="10" width="34" height="6" rx="3" fill="#F4DA84" />
          <rect x="11" y="40" width="34" height="6" rx="3" fill="#DFB852" />
          <rect x="15" y="16" width="26" height="24" fill="url(#scrollGold)" stroke="#C99A2E" strokeWidth="1.2" />
          <rect x="20" y="20" width="16" height="16" rx="1.5" stroke="#073623" strokeWidth="1.6" />
          <path d="M25.3 20V36M30.7 20V36M20 25.3H36M20 30.7H36" stroke="#073623" strokeWidth="1.2" />
          <defs>
            <linearGradient id="scrollGold" x1="15" y1="16" x2="41" y2="40" gradientUnits="userSpaceOnUse">
              <stop stopColor="#FAE38E" />
              <stop offset="1" stopColor="#D4A536" />
            </linearGradient>
          </defs>
        </>
      )}
      {kind === 'premium' && (
        <>
          <path d="M9 38L13 18L22.5 27L28 14L33.5 27L43 18L47 38H9Z" fill="url(#crownGold)" stroke="#B58319" strokeWidth="1.3" strokeLinejoin="round" />
          <rect x="11" y="40.5" width="34" height="4.5" rx="2.25" fill="#DFB852" />
          <circle cx="28" cy="10.5" r="2.6" fill="#FFF7D6" />
          <circle cx="12.5" cy="15" r="2.2" fill="#F4DA84" />
          <circle cx="43.5" cy="15" r="2.2" fill="#F4DA84" />
          <circle cx="28" cy="31" r="2.5" fill="#073623" />
          <defs>
            <linearGradient id="crownGold" x1="9" y1="14" x2="47" y2="38" gradientUnits="userSpaceOnUse">
              <stop stopColor="#FCE794" />
              <stop offset="1" stopColor="#D4A536" />
            </linearGradient>
          </defs>
        </>
      )}
    </svg>
  );
}

export function HomePage() {
  const { lang, locationId, panchangamOverrides } = useUserStore();

  // Home Page STRICTLY displays today's actual local date ONLY — never overwritten
  // when the user selects another date in the Monthly Calendar.
  const [todayDate, setTodayDate] = useState<string>(() => getLocalTodayInfo().isoDate);

  useEffect(() => {
    const refreshToday = () => {
      const latest = getLocalTodayInfo().isoDate;
      setTodayDate((prev) => (prev === latest ? prev : latest));
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshToday();
    };
    window.addEventListener('focus', refreshToday);
    document.addEventListener('visibilitychange', onVisibility);
    const timer = setInterval(refreshToday, 60_000);
    return () => {
      window.removeEventListener('focus', refreshToday);
      document.removeEventListener('visibilitychange', onVisibility);
      clearInterval(timer);
    };
  }, []);

  const [todayYear, todayMonth, todayDay] = useMemo(() => {
    const [y, m, d] = todayDate.split('-').map(Number);
    return [y || 2026, m || 12, d || 26];
  }, [todayDate]);

  const dayBundle = useCalendarDayBundle(todayDate, locationId);
  const festsThisYear = useFestivalsQuery(todayYear);
  const festsNextYear = useFestivalsQuery(todayYear + 1);
  const holidaysThisYear = useHolidaysQuery(todayYear);

  const day = dayBundle.data?.calendarDay ?? null;
  const panchangam = useMemo(() => {
    const base = dayBundle.data?.panchangam ?? null;
    if (!base) return null;
    const override = panchangamOverrides[`${todayDate}::${locationId}`];
    return override ? { ...base, ...override } : base;
  }, [dayBundle.data?.panchangam, todayDate, locationId, panchangamOverrides]);

  const heroArtwork = useMemo(
    () =>
      resolveDailyHeroArtwork({
        isoDate: todayDate,
        day,
        panchangam,
        festivals: festsThisYear.data,
        holidays: holidaysThisYear.data,
      }),
    [todayDate, day, panchangam, festsThisYear.data, holidaysThisYear.data]
  );

  const activeChandraStar = panchangam?.chandrashtamam.nakshatra ?? panchangam?.chandrashtamam.nakshatras;
  const chandraUntilPhrase = panchangam
    ? formatAlmanacUntilPhrase(panchangam.chandrashtamam.endsAtIso ?? panchangam.nakshatra.endIso, todayDate, lang, true)
    : '';

  // Pick the next upcoming validated festival relative to todayDate (including next year for Dec dates)
  const { nextFestival, daysUntilFestival, festDayNum, festMonthLabel } = useMemo(() => {
    const combined = [...(festsThisYear.data ?? []), ...(festsNextYear.data ?? [])].sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    const upcoming = combined.find((f) => f.date >= todayDate) ?? null;
    if (!upcoming) {
      return { nextFestival: null, daysUntilFestival: 0, festDayNum: 0, festMonthLabel: '' };
    }
    const [sy, sm, sd] = todayDate.split('-').map(Number);
    const [fy, fm, fd] = upcoming.date.split('-').map(Number);
    const diffMs = Date.UTC(fy, fm - 1, fd) - Date.UTC(sy, sm - 1, sd);
    const daysDiff = Math.max(0, Math.round(diffMs / 86_400_000));
    const mInfo = ENGLISH_MONTHS_TA[(fm || 1) - 1] ?? ENGLISH_MONTHS_TA[0];
    return {
      nextFestival: upcoming,
      daysUntilFestival: daysDiff,
      festDayNum: fd,
      festMonthLabel: t(mInfo, lang),
    };
  }, [festsThisYear.data, festsNextYear.data, todayDate, lang]);

  const monthLabel = ENGLISH_MONTHS_TA[(day?.month ?? todayMonth) - 1] ?? ENGLISH_MONTHS_TA[0];
  const weekdayLabel = day ? t(day.weekday, lang) : '';
  const dataUnavailable = !dayBundle.isLoading && (!day || !panchangam);

  const mainServices: {
    to: string;
    kind: 'astrologers' | 'muhurtham' | 'vratham' | 'festivals' | 'services' | 'premium';
    title: { ta: string; en: string };
    sub: { ta: string; en: string };
  }[] = [
    {
      to: '/astrologers',
      kind: 'astrologers',
      title: { ta: 'ஜோதிடர்கள்', en: 'Astrologers' },
      sub: { ta: 'ஜோதிட ஆலோசனை', en: 'Consultations' },
    },
    {
      to: '/muhurtham',
      kind: 'muhurtham',
      title: { ta: 'முகூர்த்தம்', en: 'Muhurtham' },
      sub: { ta: 'சுப முகூர்த்த நேரங்கள்', en: 'Auspicious Dates' },
    },
    {
      to: '/vratham',
      kind: 'vratham',
      title: { ta: 'விரதம்', en: 'Vratham' },
      sub: { ta: 'விரத நாட்கள்', en: 'Fasting Days' },
    },
    {
      to: '/festivals',
      kind: 'festivals',
      title: { ta: 'பண்டிகைகள்', en: 'Festivals' },
      sub: { ta: 'முக்கிய விழாக்கள்', en: 'Major Festivals' },
    },
    {
      to: '/services',
      kind: 'services',
      title: { ta: 'ஜோதிட கணக்குகள்', en: 'Astrology Tools' },
      sub: { ta: 'ராசி, நட்சத்திரம்', en: 'Rasi & Charts' },
    },
    {
      to: '/premium',
      kind: 'premium',
      title: { ta: 'பிரீமியம்', en: 'Premium' },
      sub: { ta: 'மேம்பட்ட சேவைகள்', en: 'Special Features' },
    },
  ];

  return (
    <div className="mx-auto max-w-2xl lg:max-w-4xl space-y-5 pb-3">
      {/* ====================================================================
          SECTION 1: SUNLIT GOPURAM HERO DATE CARD + 4-COLUMN TIMING STRIP
         ==================================================================== */}
      <section className="space-y-2.5">
        <Link
          to={`/panchangam?date=${todayDate}`}
          className="group relative block overflow-hidden rounded-2xl border-2 border-[#D4AF37] bg-[#FDF6E3] shadow-[0_10px_24px_-12px_rgba(7,54,35,0.28)] transition hover:border-[#C59B27]"
        >
          {/* Dynamic Daily Festival / Holiday / Weekday Deity Artwork on Right Half (100% Offline Local Assets) */}
          <img
            src={heroArtwork.src}
            alt={t(heroArtwork.badge, lang)}
            onError={(e) => {
              if (!e.currentTarget.src.endsWith(heroArtwork.fallbackSrc)) {
                e.currentTarget.src = heroArtwork.fallbackSrc;
              }
            }}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right transition-opacity duration-300"
          />
          {/* Smooth Cream Scrim on Left for Razor-Sharp Date Readability */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#FDF6E3] via-[#FDF6E3]/92 via-52% to-transparent"
          />

          <div className="relative z-10 max-w-[70%] px-4 py-4 sm:max-w-[62%] sm:px-5 sm:py-5">
            {/* Top-Left Deep Emerald Pill + Dynamic Special/Deity Badge */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5C158]/55 bg-[#073623] px-3 py-1 text-xs font-extrabold text-[#F6DC84] shadow-xs">
                <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {panchangam
                    ? lang === 'ta'
                      ? `இன்று · ${t(panchangam.tamilYear, lang)}`
                      : `Today · ${t(panchangam.tamilYear, lang)}`
                    : lang === 'ta'
                      ? 'இன்று'
                      : 'Today'}
                </span>
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-extrabold shadow-2xs ${
                  heroArtwork.isSpecialDay
                    ? 'border-[#C81E1E]/35 bg-[#991B1B] text-[#FEF08A]'
                    : 'border-[#D4AF37]/70 bg-[#FFFDF5]/95 text-[#073623]'
                }`}
              >
                <Sparkles className="h-3 w-3 shrink-0" />
                <span>{t(heroArtwork.badge, lang)}</span>
              </span>
            </div>

            {/* Big Deep Emerald English Day Number + Month/Year & Weekday */}
            <div className="mt-2.5 flex items-center gap-3">
              <div className="font-serif text-[52px] font-black leading-none tracking-tight text-[#073822] tabular-nums sm:text-[64px]">
                {day?.day ?? todayDay}
              </div>
              <div className="min-w-0 leading-snug">
                <div className="font-serif text-[16.5px] font-extrabold text-[#073822] sm:text-xl">
                  {t(monthLabel, lang)} {day?.year ?? todayYear}
                </div>
                <div className="font-serif text-[15px] font-bold text-[#0B4229] sm:text-lg">
                  {weekdayLabel || (dayBundle.isLoading ? '…' : '—')}
                </div>
              </div>
            </div>

            {/* Prominent Dynamic Tamil Date Pill (Matches Panchangam Logic) */}
            <div className="mt-2 inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#073623]/95 px-3 py-1.5 text-[12.5px] font-extrabold text-[#F6DC84] shadow-xs sm:text-sm">
              <span>{lang === 'ta' ? 'தமிழ் தேதி:' : 'Tamil Date:'}</span>
              <span className="text-white">
                {panchangam
                  ? t(panchangam.tamilDateLabel, lang)
                  : dayBundle.isLoading
                    ? lang === 'ta' ? 'ஏற்றுகிறது…' : 'Loading…'
                    : lang === 'ta' ? 'தகவல் கிடைக்கவில்லை' : 'Unavailable'}
              </span>
            </div>

            {/* Gold Lotus Divider */}
            <GoldenLotusDivider className="mx-0 my-2 max-w-[225px]" />

            {/* Today's Nakshatra */}
            <div className="font-serif text-[14px] font-extrabold text-[#073623] sm:text-base">
              {day
                ? `${t(day.nakshatra, lang)} ${lang === 'ta' ? 'நட்சத்திரம்' : 'Nakshatra'}`
                : dayBundle.isLoading
                  ? lang === 'ta' ? 'பஞ்சாங்கம் ஏற்றுகிறது…' : 'Loading Panchangam…'
                  : lang === 'ta'
                    ? 'இந்த தேதிக்கான தரவுகள் தற்போது கிடைக்கவில்லை'
                    : 'Validated data unavailable for this date'}
            </div>
          </div>
        </Link>

        {/* 4-Column Quick Timing Strip (Sunrise, Sunset, Rahu Kalam, Yamagandam) */}
        {dataUnavailable ? (
          <div className="rounded-2xl border-[1.5px] border-[#DFC06B] bg-[#FFFDF5] px-3 py-3 text-center text-xs font-bold text-[#7A5B0B] shadow-[0_4px_14px_-6px_rgba(7,54,35,0.12)]">
            {lang === 'ta'
              ? 'இந்த தேதிக்கான சூரிய உதயம், ராகு காலம் & எமகண்டம் தரவுகள் தற்போது கிடைக்கவில்லை.'
              : 'Sunrise, Sunset, Rahu Kalam & Yamagandam data are currently unavailable for this date.'}
          </div>
        ) : (
        <div className="grid grid-cols-4 divide-x divide-[#EAD499] rounded-2xl border-[1.5px] border-[#DFC06B] bg-[#FFFDF5] py-2.5 text-center shadow-[0_4px_14px_-6px_rgba(7,54,35,0.12)]">
          <div className="min-w-0 px-1">
            <SunriseSvg />
            <div className="mt-1 text-[10px] font-bold leading-tight text-[#3D4E46] sm:text-xs">
              {lang === 'ta' ? 'சூரிய உதயம்' : 'Sunrise'}
            </div>
            <div className="mt-0.5 text-[10.5px] font-extrabold tabular-nums text-[#073623] sm:text-xs">
              {panchangam?.sunrise ?? '…'}
            </div>
          </div>

          <div className="min-w-0 px-1">
            <SunsetSvg />
            <div className="mt-1 text-[10px] font-bold leading-tight text-[#3D4E46] sm:text-xs">
              {lang === 'ta' ? 'சூரிய அஸ்தமனம்' : 'Sunset'}
            </div>
            <div className="mt-0.5 text-[10.5px] font-extrabold tabular-nums text-[#073623] sm:text-xs">
              {panchangam?.sunset ?? '…'}
            </div>
          </div>

          <div className="min-w-0 px-1">
            <Clock className="mx-auto h-5 w-5 text-[#073623]" strokeWidth={2} />
            <div className="mt-1 text-[10px] font-bold leading-tight text-[#3D4E46] sm:text-xs">
              {lang === 'ta' ? 'ராகு காலம்' : 'Rahu Kalam'}
            </div>
            <div className="mt-0.5 text-[9.5px] font-extrabold leading-tight tabular-nums text-[#073623] sm:text-[11.5px]">
              {panchangam?.rahuKalam ?? '…'}
            </div>
          </div>

          <div className="min-w-0 px-1">
            <TinyLotus className="mx-auto h-5 w-6" />
            <div className="mt-1 text-[10px] font-bold leading-tight text-[#3D4E46] sm:text-xs">
              {lang === 'ta' ? 'எமகண்டம்' : 'Yamagandam'}
            </div>
            <div className="mt-0.5 text-[10px] font-extrabold leading-tight tabular-nums text-[#073623] sm:text-xs">
              {panchangam ? panchangam.yamagandam.split('–')[0].trim() : '…'}
            </div>
          </div>
        </div>
        )}
      </section>

      {/* ====================================================================
          SECTION 2: இன்றைய பஞ்சாங்கம் (ROYAL PREMIUM REDESIGN + சந்திராஷ்டம பலன்)
         ==================================================================== */}
      <section className="relative pt-3.5">
        {/* Floating Deep Emerald Header Pill with Golden Lotuses */}
        <div className="relative z-20 -mb-5 flex items-center justify-center">
          <div
            style={{
              background: 'linear-gradient(180deg, #0D5734 0%, #06351E 100%)',
            }}
            className="inline-flex items-center gap-2 rounded-full border-2 border-[#E5C158] px-5 py-1.5 shadow-[0_6px_16px_-4px_rgba(6,53,30,0.55)] ring-1 ring-[#FFF3B8]/50 sm:px-6"
          >
            <TinyLotus className="h-4 w-5" />
            <h2 className="font-serif text-[16px] font-extrabold tracking-wide text-white sm:text-[18px]">
              {lang === 'ta' ? 'இன்றைய பஞ்சாங்கம்' : "Today's Panchangam"}
            </h2>
            <TinyLotus className="h-4 w-5" />
          </div>
        </div>

        {/* Outer Warm Cream & Gold Luxury Frame with Mango Leaf Accents */}
        <div
          style={{
            background: 'linear-gradient(180deg, #FFFDF5 0%, #FDF4DC 55%, #FFFBF0 100%)',
          }}
          className="relative overflow-hidden rounded-[22px] border-2 border-[#D4AF37] px-2.5 pb-3 pt-7 shadow-[0_12px_28px_-12px_rgba(7,54,35,0.24)] sm:px-4 sm:pb-4 sm:pt-8"
        >
          {/* Decorative Mango Leaf Accents */}
          <div className="pointer-events-none absolute -left-0.5 -top-0.5 z-10">
            <MangoLeafCorner />
          </div>
          <div className="pointer-events-none absolute -right-0.5 -top-0.5 z-10">
            <MangoLeafCorner flip />
          </div>

          {dataUnavailable ? (
            <div className="py-5 text-center text-xs font-bold text-[#7A5B0B]">
              {lang === 'ta'
                ? `${todayDate} தேதிக்கான சரிபார்க்கப்பட்ட பஞ்சாங்கத் தகவல்கள் தற்போது கிடைக்கவில்லை.`
                : `Validated Panchangam data is currently unavailable for ${todayDate}.`}
            </div>
          ) : (
            <div className="space-y-3">
              {/* TOP INNER PANEL: 6 Panchangam Rows (Left) + Nalla Neram Card & CTA (Right) */}
              <div className="rounded-2xl border border-[#E6CE8A] bg-[#FFFDF7]/92 p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] sm:p-3.5">
                <div className="grid grid-cols-12 items-stretch gap-2 sm:gap-3.5">
                  {/* Left Column: 6 Core Panchangam Details with Jewel Icon Badges */}
                  <div className="col-span-7 min-w-0 space-y-2 text-[11.5px] leading-snug sm:space-y-2.5 sm:text-[13.5px]">
                    <div className="flex items-start gap-2">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#1A7F44] to-[#0E542B] text-white shadow-xs sm:h-6 sm:w-6">
                        <CalendarDays className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <span className="font-extrabold text-[#15241E]">
                          {lang === 'ta' ? 'தமிழ் தேதி :' : 'Tamil Date:'}{' '}
                        </span>
                        <span className="font-bold text-[#073623]">
                          {day ? `${day.tamilDate} (${t(day.tamilMonth, lang)})` : '…'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#F59E0B] to-[#D97706] text-white shadow-xs sm:h-6 sm:w-6">
                        <Star className="h-3 w-3 fill-[#FEF08A] text-[#FEF08A] sm:h-3.5 sm:w-3.5" />
                      </span>
                      <div className="min-w-0 leading-snug">
                        <span className="font-extrabold text-[#15241E]">
                          {lang === 'ta' ? 'நட்சத்திரம் :' : 'Nakshatra:'}{' '}
                        </span>
                        <span className="font-bold text-[#073623]">
                          {panchangam
                            ? buildTransitionNarrative(
                                panchangam.nakshatra,
                                panchangam.nextNakshatra,
                                panchangam.nakshatra.endIso,
                                todayDate,
                                lang
                              )
                            : '…'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#1E40AF] to-[#172554] text-white shadow-xs sm:h-6 sm:w-6">
                        <Moon className="h-3 w-3 fill-white text-white sm:h-3.5 sm:w-3.5" />
                      </span>
                      <div className="min-w-0 leading-snug">
                        <span className="font-extrabold text-[#15241E]">
                          {lang === 'ta' ? 'திதி :' : 'Tithi:'}{' '}
                        </span>
                        <span className="font-bold text-[#073623]">
                          {panchangam
                            ? buildTransitionNarrative(
                                panchangam.tithi,
                                panchangam.nextTithi,
                                panchangam.tithi.endIso,
                                todayDate,
                                lang,
                                { shortTithi: true }
                              )
                            : '…'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#E5B84B] bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] text-[#B45309] shadow-xs sm:h-6 sm:w-6">
                        <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                      </span>
                      <div className="min-w-0 leading-snug">
                        <span className="font-extrabold text-[#15241E]">
                          {lang === 'ta' ? 'நாமயோகம் :' : 'Namayogam:'}{' '}
                        </span>
                        <span className="font-bold text-[#073623]">
                          {panchangam
                            ? buildTransitionNarrative(
                                panchangam.yoga,
                                panchangam.nextYoga,
                                panchangam.yoga.endIso,
                                todayDate,
                                lang
                              )
                            : '…'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#EA580C] to-[#B45309] text-white shadow-xs sm:h-6 sm:w-6">
                        <Hourglass className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                      </span>
                      <div className="min-w-0 leading-snug">
                        <span className="font-extrabold text-[#15241E]">
                          {lang === 'ta' ? 'கரணம் :' : 'Karanam:'}{' '}
                        </span>
                        <span className="font-bold text-[#073623]">
                          {panchangam ? buildKaranaNarrative(panchangam, todayDate, lang) : '…'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#DC2626] to-[#991B1B] text-[#FEF08A] shadow-xs sm:h-6 sm:w-6">
                        <AlertTriangle className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                      </span>
                      <div className="min-w-0 leading-snug">
                        <span className="font-extrabold text-[#15241E]">
                          {lang === 'ta' ? 'சந்திராஷ்டமம் :' : 'Chandrashtamam:'}{' '}
                        </span>
                        <span className="font-extrabold text-[#991B1B]">
                          {panchangam ? buildChandrashtamamNarrative(panchangam, todayDate, lang) : '…'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Nalla Neram Card + Glossy Emerald CTA Pill */}
                  <div className="col-span-5 min-w-0 flex flex-col justify-between border-l border-[#EAD499] pl-2 sm:pl-3.5">
                    <div className="space-y-2.5">
                      {/* Soft Golden Header Box for Nalla Neram */}
                      <div className="flex items-center justify-center gap-1.5 rounded-xl border border-[#F0D68A] bg-gradient-to-b from-[#FFF6D6] to-[#FBE8AD] px-2 py-1.5 shadow-2xs">
                        <Sun className="h-4 w-4 shrink-0 fill-[#F59E0B] text-[#D97706] sm:h-5 sm:w-5" />
                        <span className="font-serif text-[12.5px] font-extrabold text-[#073623] sm:text-[15px]">
                          {lang === 'ta' ? 'நல்ல நேரம்' : 'Nalla Neram'}
                        </span>
                      </div>

                      {/* Morning & Evening Timings with Green Check Badges */}
                      <div className="space-y-2 text-[11px] sm:text-[12.5px]">
                        <div className="flex items-start gap-1.5">
                          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#15803D] text-white">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                          <div className="min-w-0 leading-snug">
                            <div className="font-extrabold text-[#15241E]">
                              {lang === 'ta' ? 'காலை :' : 'Morning :'}
                            </div>
                            <div className="font-bold tabular-nums text-[#073623]">
                              {panchangam?.nallaNeramMorning ?? '—'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-start gap-1.5">
                          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#15803D] text-white">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                          <div className="min-w-0 leading-snug">
                            <div className="font-extrabold text-[#15241E]">
                              {lang === 'ta' ? 'மாலை :' : 'Evening :'}
                            </div>
                            <div className="font-bold tabular-nums text-[#073623]">
                              {panchangam?.nallaNeramEvening ?? '—'}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Glossy Deep Emerald & Gold Pill Buttons (Full Panchangam + Good Times) */}
                    <div className="mt-3 flex flex-col gap-1.5">
                      <Link
                        to={`/panchangam?date=${todayDate}`}
                        style={{
                          background: 'linear-gradient(180deg, #0E6137 0%, #06381F 100%)',
                        }}
                        className="inline-flex items-center justify-between gap-1.5 rounded-full border-2 border-[#E5C158] px-2.5 py-2 text-[10.5px] font-extrabold text-white shadow-[0_6px_14px_-4px_rgba(6,56,31,0.55)] transition hover:brightness-110 active:scale-95 sm:px-3.5 sm:text-xs"
                      >
                        <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#F6DC84] sm:h-4 sm:w-4" />
                        <span className="text-center leading-tight">
                          {lang === 'ta' ? 'முழு விவரம் பார்க்க' : 'View Full'}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#F6DC84]" />
                      </Link>
                      <Link
                        to={`/good-times?date=${todayDate}`}
                        className="inline-flex items-center justify-center gap-1 rounded-full border border-[#D4AF37] bg-[#FFF8DF] px-2.5 py-1 text-[10px] font-extrabold text-[#073623] transition hover:bg-[#FBEEC1] sm:text-[11px]"
                      >
                        <Clock className="h-3 w-3 shrink-0 text-[#92400E]" />
                        <span>{lang === 'ta' ? 'கௌரி பஞ்சாங்கம்' : 'Good Times & Gowri'}</span>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>

              {/* BOTTOM INNER SUB-CARD: சந்திராஷ்டம பலன் (Crimson Pill + Temple Arch Moon Art) */}
              {panchangam?.chandrashtamam && (
                <div className="relative mt-2 rounded-2xl border-[1.5px] border-[#DFC06B] bg-gradient-to-b from-[#FFFDF4] via-[#FEF6E0] to-[#FBEFC9] px-2.5 pb-3 pt-6 shadow-xs sm:px-3.5 sm:pb-3.5">
                  {/* Floating Centered Crimson Pill Header */}
                  <div className="absolute inset-x-0 -top-3.5 flex justify-center px-2">
                    <div
                      style={{
                        background: 'linear-gradient(90deg, #991B1B 0%, #C81E1E 50%, #991B1B 100%)',
                      }}
                      className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#F4DA84] px-3.5 py-1 text-[11.5px] font-extrabold text-white shadow-md sm:px-4 sm:text-[13px]"
                    >
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 fill-[#FACC15] text-[#991B1B]" />
                      <span className="truncate font-serif tracking-wide">
                        {lang === 'ta'
                          ? `சந்திராஷ்டம பலன் : ${activeChandraStar ? t(activeChandraStar, lang) : ''}`
                          : `Chandrashtamam : ${activeChandraStar ? t(activeChandraStar, lang) : ''}`}
                      </span>
                    </div>
                  </div>

                  {/* Arch Artwork (Left) + Golden Time Pill & Guidance Text (Right) */}
                  <div className="flex items-start gap-2.5 sm:gap-3.5">
                    <ChandrashtamamArchArt />

                    <div className="min-w-0 flex-1 space-y-1.5">
                      {chandraUntilPhrase && (
                        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#D4A536] bg-gradient-to-b from-[#FCE794] to-[#E5BE4B] px-2.5 py-0.5 text-[11px] font-extrabold text-[#1E1402] shadow-2xs tabular-nums sm:text-xs">
                          <Clock className="h-3.5 w-3.5 shrink-0 text-[#5C3D02]" />
                          <span>{buildChandrashtamamNarrative(panchangam, todayDate, lang)}</span>
                        </div>
                      )}

                      <p className="text-[11.5px] font-semibold leading-[1.6] text-[#1A241E] sm:text-[13px]">
                        {t(
                          getChandrashtamamPalan(
                            panchangam.chandrashtamam.rasi,
                            activeChandraStar ?? panchangam.chandrashtamam.nakshatras,
                            panchangam.chandrashtamam.endsAt
                          ),
                          lang
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Dynamic Admin-Managed Home Page Top Astrologer Placement Slot (renders only when active) */}
      <HomeAstrologerPlacementSlot slot="HOME_TOP" />

      {/* VAISHYU ADS MANAGER — Home Top Live Slot (renders only when an active ad exists) */}
      <MithraLocalAdSlot webPlacementKey="HOME_TOP" androidPlacementKey="MOBILE_APP_HOME" />

      {/* ====================================================================
          SECTION 3: இதர சேவைகள் (OTHER SERVICES — Dynamic Admin-Managed 2-Col Grid)
         ==================================================================== */}
      <OtherServicesSection />

      {/* Dynamic Admin-Managed Home Page Middle Astrologer Placement Slot */}
      <HomeAstrologerPlacementSlot slot="HOME_MIDDLE" />

      {/* VAISHYU ADS MANAGER — Home Middle Live Slot */}
      <MithraLocalAdSlot webPlacementKey="HOME_MIDDLE" androidPlacementKey="MOBILE_APP_CONTENT" />

      {/* ====================================================================
          SECTION 4: 12 ராசி பலன்கள் (12 ROYAL RASI CARDS)
          Desktop/Tablet: 6×2 Grid | Mobile: 2×6 Responsive Grid
         ==================================================================== */}
      <section className="relative pt-3">
        <div className="relative z-20 -mb-4 flex items-center justify-center">
          <div className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#E5C158] bg-[#063120] px-5 py-1.5 shadow-md">
            <TinyLotus className="h-3.5 w-4" />
            <h2 className="font-serif text-[15px] font-extrabold tracking-wide text-[#F6DC84] sm:text-base">
              {lang === 'ta' ? '12 ராசி பலன்கள்' : '12 Rasi Palan'}
            </h2>
            <TinyLotus className="h-3.5 w-4" />
          </div>
        </div>

        <div className="rounded-2xl border-2 border-[#D4AF37] bg-[#FFFDF5] px-2.5 pb-3 pt-7 shadow-[0_10px_24px_-10px_rgba(7,54,35,0.2)] sm:px-3.5 sm:pb-3.5">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6 sm:gap-2.5">
            {RASIS.map((r) => (
              <Link
                key={r.code}
                to={`/horoscope?rasi=${r.code}`}
                style={{
                  background:
                    'radial-gradient(circle at 50% 24%, #105B3D 0%, #093E28 58%, #05281A 100%)',
                }}
                className="group flex min-w-0 flex-row items-center gap-2.5 rounded-xl border-[1.5px] border-[#D4AF37] px-2.5 py-2.5 text-left text-white shadow-[0_6px_14px_-6px_rgba(6,44,29,0.5)] transition duration-150 hover:-translate-y-0.5 hover:border-[#F6DC84] hover:shadow-[0_10px_20px_-8px_rgba(212,175,55,0.55)] active:scale-[0.97] md:flex-col md:justify-center md:gap-1.5 md:px-1.5 md:py-3 md:text-center"
              >
                <GoldenZodiacEmblem code={r.code} size={40} uidPrefix="homeRasi" />
                <div className="min-w-0 flex-1 md:flex-none">
                  <div className="truncate font-serif text-[14px] font-extrabold leading-tight text-[#F6DC84] md:text-[13px]">
                    {t(r.name, lang)}
                  </div>
                  <div className="truncate text-[10.5px] font-semibold text-[#DCECE4]/90 md:text-[10px]">
                    {WESTERN_RASI_NAMES[r.code]}
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#F4DA84]/80 transition-transform group-hover:translate-x-0.5 md:hidden" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ====================================================================
          SECTION 5: முக்கிய சேவைகள் (Deep Emerald Frame + 3×2 Gold-Trim Cards)
         ==================================================================== */}
      <section className="relative pt-3">
        {/* Floating Centered Header Pill */}
        <div className="relative z-20 -mb-4 flex items-center justify-center">
          <div className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#E5C158] bg-[#063120] px-5 py-1.5 shadow-md">
            <TinyLotus className="h-3.5 w-4" />
            <h2 className="font-serif text-[15px] font-extrabold tracking-wide text-[#F6DC84] sm:text-base">
              {lang === 'ta' ? 'முக்கிய சேவைகள்' : 'Main Services'}
            </h2>
            <TinyLotus className="h-3.5 w-4" />
          </div>
        </div>

        {/* Outer Deep Emerald Container */}
        <div className="rounded-2xl border-2 border-[#D4AF37] bg-[#063120] px-2.5 pb-3 pt-7 shadow-[0_12px_28px_-10px_rgba(6,49,32,0.45)] sm:px-3.5 sm:pb-3.5">
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {mainServices.map((svc) => (
              <Link
                key={svc.to}
                to={svc.to}
                style={{
                  background:
                    'linear-gradient(180deg, #0F593B 0%, #09412A 58%, #062B1C 100%)',
                }}
                className="group relative flex min-h-[124px] min-w-0 flex-col items-center justify-start overflow-hidden rounded-xl border border-[#DFC06B]/85 px-1.5 pb-6 pt-3 text-center text-white shadow-inner transition duration-200 hover:-translate-y-0.5 hover:border-[#F6DC84] active:scale-[0.97] sm:min-h-[144px] sm:px-2.5 sm:pt-3.5"
              >
                <HomeServiceIcon kind={svc.kind} />

                <div className="mt-2 font-serif text-[12.5px] font-extrabold leading-tight text-white sm:text-[14.5px]">
                  {t(svc.title, lang)}
                </div>
                <div className="mt-1 px-1 text-[10px] font-medium leading-tight text-[#DCECE4] sm:text-[11px]">
                  {t(svc.sub, lang)}
                </div>

                {/* Bottom-Right Small Gold Arrow Circle */}
                <span
                  aria-hidden="true"
                  className="absolute bottom-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-[#F6DC84] to-[#D4A536] text-[#063120] shadow transition-transform duration-150 group-hover:translate-x-0.5 sm:bottom-2 sm:right-2 sm:h-6 sm:w-6"
                >
                  <ArrowRight className="h-3 w-3 stroke-[2.6]" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Dynamic Admin-Managed Home Page Bottom Astrologer Placement Slot */}
      <HomeAstrologerPlacementSlot slot="HOME_BOTTOM" />

      {/* VAISHYU ADS MANAGER — Home Bottom Live Slot */}
      <MithraLocalAdSlot webPlacementKey="HOME_BOTTOM" androidPlacementKey="MOBILE_APP_BOTTOM" />

      {/* ====================================================================
          SECTION 4: வரும் பண்டிகைகள் (Deep Emerald Frame + Lamp + Countdown)
         ==================================================================== */}
      <section className="relative pt-3">
        {/* Floating Centered Header Pill */}
        <div className="relative z-20 -mb-4 flex items-center justify-center">
          <div className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#E5C158] bg-[#073623] px-5 py-1.5 shadow-md">
            <TinyLotus className="h-3.5 w-4" />
            <h2 className="font-serif text-[15px] font-extrabold text-[#F6DC84] sm:text-base">
              {lang === 'ta' ? 'வரும் பண்டிகைகள்' : 'Upcoming Festivals'}
            </h2>
            <TinyLotus className="h-3.5 w-4" />
          </div>
        </div>

        <div className="rounded-2xl border-2 border-[#D4AF37] bg-[#073623] p-2.5 pt-6 shadow-[0_10px_24px_-10px_rgba(7,54,35,0.45)]">
          {nextFestival ? (
          <Link
            to="/festivals"
            className="flex items-stretch overflow-hidden rounded-xl bg-[#FFFDF5] transition hover:brightness-[0.99] active:scale-[0.99]"
          >
            {/* Left: Warm Glowing Tamil Deepam Artwork */}
            <div className="relative w-[108px] shrink-0 overflow-hidden sm:w-[144px]">
              <img
                src="/assets/home-festival-lamp.jpg"
                alt={t(nextFestival.name, lang)}
                className="h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-r from-transparent to-[#FFFDF5]"
              />
            </div>

            {/* Center: Festival Name & Days Remaining Countdown */}
            <div className="flex flex-1 flex-col items-center justify-center px-2 py-3 text-center">
              <div className="font-serif text-[16px] font-extrabold leading-snug text-[#073623] sm:text-lg">
                {t(nextFestival.name, lang)}
              </div>
              <div className="mt-0.5 text-xs font-bold text-[#3D4E46]">
                {daysUntilFestival === 0
                  ? lang === 'ta' ? 'இன்று திருநாள்' : 'Today'
                  : lang === 'ta' ? 'இன்னும்' : 'In'}
              </div>
              {daysUntilFestival > 0 && (
                <div className="mt-0.5 font-serif text-lg font-black leading-tight text-[#B91C1C] tabular-nums sm:text-xl">
                  {daysUntilFestival} {lang === 'ta' ? 'நாட்கள்' : 'Days'}
                </div>
              )}
            </div>

            {/* Right: Crisp Date Box */}
            <div className="flex w-[76px] shrink-0 flex-col items-center justify-center border-l border-[#EAD499] bg-[#FDF8E8] px-2 py-2.5 text-center sm:w-[92px]">
              <CalendarDays className="h-4 w-4 text-[#073623]" />
              <div className="mt-1 font-serif text-2xl font-black leading-none text-[#073623] tabular-nums">
                {festDayNum}
              </div>
              <div className="mt-1 text-[11px] font-bold leading-tight text-[#3D4E46]">
                {festMonthLabel}
              </div>
            </div>
          </Link>
          ) : (
            <div className="rounded-xl bg-[#FFFDF5] px-4 py-4 text-center text-xs font-bold text-[#55645C]">
              {festsThisYear.isLoading
                ? lang === 'ta' ? 'பண்டிகை விவரங்கள் ஏற்றுகிறது…' : 'Loading upcoming festivals…'
                : lang === 'ta' ? 'வரும் பண்டிகை விவரங்கள் தற்போது கிடைக்கவில்லை.' : 'Upcoming festival records are currently unavailable.'}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
