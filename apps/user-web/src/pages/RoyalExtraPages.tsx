import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  Calendar,
  ChevronRight,
  Clock,
  Globe,
  Heart,
  HelpCircle,
  Info,
  Landmark,
  MapPin,
  Palette,
  Plus,
  Shield,
  Sparkles,
  Star,
  Trash2,
  Type,
  User,
} from 'lucide-react';
import { getLocalTodayInfo, LOCATIONS, NAKSHATRAS, RASIS, t } from '@mithra/shared-utils';
import { getLocalApiOverride, resolveApiBaseUrl, setLocalApiOverride } from '@mithra/api-client';
import {
  DemoBadge,
  GoldenLotusDivider,
  HeritageCornerFlourish,
  MithraButton,
  MithraCard,
  MobilePageHeader,
  PillBadge,
} from '@mithra/ui';
import type { SavedRecord } from '@mithra/types';
import { useUserStore } from '../store/useUserStore';
import { useNakshatraPalanQuery } from '../lib/calendarQueries';

// ============================================================================
// PAGE 6: NAKSHATRA PALAN (நட்சத்திர பலன்கள் — Live 27 Birth Stars, Current Period Only)
// ============================================================================
export function NakshatraPalanPage() {
  const { lang, user, favorites, toggleFavorite } = useUserStore();
  const [localToday, setLocalToday] = useState(() => getLocalTodayInfo());
  useEffect(() => {
    const refreshToday = () => {
      const latest = getLocalTodayInfo();
      setLocalToday((prev) => (prev.isoDate === latest.isoDate ? prev : latest));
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
  const [selectedCode, setSelectedCode] = useState<number>(user.nakshatraCode ?? 1);
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('daily');
  const [yearlyCalendarSystem, setYearlyCalendarSystem] = useState<'ENGLISH' | 'TAMIL'>('ENGLISH');
  const [selectedYear, setSelectedYear] = useState<number>(localToday.year);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(
    `${localToday.year}-${String(localToday.month).padStart(2, '0')}`
  );

  const star = useMemo(
    () => NAKSHATRAS.find((n) => n.code === selectedCode) ?? NAKSHATRAS[0],
    [selectedCode]
  );
  const linkedRasi = useMemo(
    () => RASIS.find((r) => r.code === star.rasiCode) ?? RASIS[0],
    [star]
  );

  const effectiveCalSys: 'ENGLISH' | 'TAMIL' = period === 'yearly' ? yearlyCalendarSystem : 'ENGLISH';
  const activePeriodKey =
    period === 'daily'
      ? localToday.isoDate
      : period === 'yearly'
        ? effectiveCalSys === 'TAMIL'
          ? `TAMIL-${selectedYear}`
          : String(selectedYear)
        : period === 'monthly'
          ? selectedMonthKey
          : undefined;
  const nakQuery = useNakshatraPalanQuery(period, selectedCode, effectiveCalSys, activePeriodKey);
  const entry = useMemo(
    () => nakQuery.data?.items.find((n) => n.nakshatraCode === selectedCode) ?? null,
    [nakQuery.data, selectedCode]
  );

  const favId = `fav-nak-${star.code}`;
  const isFav = favorites.some((f) => f.id === favId);

  return (
    <div className="space-y-4">
      <MobilePageHeader
        title={lang === 'ta' ? 'நட்சத்திர பலன்கள்' : 'Nakshatra Palan'}
        subtitle={
          lang === 'ta'
            ? '27 ஜென்ம நட்சத்திரங்களுக்கான நடப்பு காலகட்ட பலன் · திருக்கணிதம்'
            : 'All 27 Vedic Birth Stars · Current Period Only (Thirukanitham)'
        }
        rightAction={
          <PillBadge tone="gold">
            {lang === 'ta' ? 'நடப்பு பலன்' : 'Current Only'}
          </PillBadge>
        }
      />

      {/* Celestial Star Hero + 27-Nakshatra Selector */}
      <div
        style={{ background: 'radial-gradient(circle at 50% 15%, #164C5E 0%, #0A3327 55%, #061E16 100%)' }}
        className="relative overflow-hidden rounded-3xl border-2 border-[#D9B14C] p-5 text-center text-white shadow-[0_12px_28px_-10px_rgba(6,30,22,0.55)]"
      >
        <HeritageCornerFlourish className="absolute bottom-0 left-0 h-14 w-16 opacity-50" />
        <div className="relative z-10 mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#F4DA84] bg-[#072A1D] shadow-[0_0_24px_rgba(244,218,132,0.35)]">
          <Star className="h-8 w-8 fill-[#F4DA84] text-[#F4DA84]" />
        </div>

        <h2 className="relative z-10 mt-3 font-serif text-2xl font-extrabold text-white">
          {t(star.name, lang)}
        </h2>
        <p className="relative z-10 mt-0.5 text-xs font-semibold text-[#F4DA84]">
          {lang === 'ta'
            ? `${star.code}வது நட்சத்திரம் · ராசி: ${linkedRasi.name.ta} · அதிபதி: ${star.lord.ta}`
            : `Star #${star.code} · Rasi: ${linkedRasi.name.en} · Lord: ${star.lord.en}`}
        </p>

        {/* 27 Nakshatra Cream-Gold Selector + Favorite */}
        <div className="relative z-10 mx-auto mt-4 flex max-w-md items-center gap-2">
          <select
            aria-label={lang === 'ta' ? 'நட்சத்திரம் தேர்ந்தெடு' : 'Select Nakshatra'}
            value={selectedCode}
            onChange={(e) => setSelectedCode(Number(e.target.value))}
            className="h-11 flex-1 rounded-xl border-2 border-[#D9B14C] bg-[#FBF5E6] px-3.5 text-sm font-bold text-[#093726] outline-none"
          >
            {NAKSHATRAS.map((n) => (
              <option key={n.code} value={n.code}>
                {n.code}. {t(n.name, lang)}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() =>
              toggleFavorite({
                id: favId,
                kind: 'nakshatra',
                titleTa: `${star.name.ta} நட்சத்திரம்`,
                titleEn: `${star.name.en} Nakshatra`,
                subtitleTa: `${star.code}வது நட்சத்திரம் · ${linkedRasi.name.ta}`,
                subtitleEn: `Star #${star.code} · ${linkedRasi.name.en}`,
                to: '/nakshatra',
              })
            }
            aria-label="Favorite Nakshatra"
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 transition active:scale-95 ${isFav
              ? 'border-[#F4DA84] bg-[#F4DA84] text-[#062419]'
              : 'border-[#D9B14C]/70 bg-white/10 text-[#F4DA84]'
              }`}
          >
            <Heart className={`h-5 w-5 ${isFav ? 'fill-[#B91C1C] text-[#B91C1C]' : ''}`} />
          </button>
        </div>

        {/* Period Pills (Locked to Current IST Period Only) */}
        <div className="relative z-10 mx-auto mt-4 grid max-w-md grid-cols-4 gap-1.5 rounded-2xl border border-[#F4DA84]/30 bg-black/25 p-1 text-xs font-bold">
          {(
            [
              ['daily', { ta: 'இன்று', en: 'Today' }],
              ['weekly', { ta: 'வாரம்', en: 'Week' }],
              ['monthly', { ta: 'மாதம்', en: 'Month' }],
              ['yearly', { ta: 'வருடம்', en: 'Year' }],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setPeriod(k)}
              className={`rounded-xl py-2 transition ${period === k
                ? 'bg-gradient-to-br from-[#F4DA84] to-[#C99A2E] text-[#062419] shadow-xs'
                : 'text-[#DCE9E2] hover:text-white'
                }`}
            >
              {t(lbl, lang)}
            </button>
          ))}
        </div>

        {period === 'monthly' && (
          <div className="relative z-10 mx-auto mt-2.5 max-w-xs">
            <select
              value={selectedMonthKey}
              onChange={(e) => setSelectedMonthKey(e.target.value)}
              className="w-full rounded-full border border-[#F4DA84]/60 bg-[#072A1D] px-3 py-1 text-center text-xs font-bold text-[#F4DA84]"
            >
              {[localToday.year, localToday.year + 1].flatMap((yr) =>
                Array.from({ length: 12 }, (_, idx) => {
                  const mk = `${yr}-${String(idx + 1).padStart(2, '0')}`;
                  return (
                    <option key={mk} value={mk}>
                      {mk}
                    </option>
                  );
                })
              )}
            </select>
          </div>
        )}

        {period === 'yearly' && (
          <div className="relative z-10 mt-2.5 flex flex-wrap items-center justify-center gap-2">
            {[localToday.year, localToday.year + 1].map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setSelectedYear(yr)}
                className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition ${selectedYear === yr
                  ? 'bg-[#F4DA84] text-[#062419]'
                  : 'bg-white/10 text-[#E5EFE9] hover:bg-white/20'
                  }`}
              >
                {yr}
              </button>
            ))}
            {(['ENGLISH', 'TAMIL'] as const).map((cs) => (
              <button
                key={cs}
                type="button"
                onClick={() => setYearlyCalendarSystem(cs)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${yearlyCalendarSystem === cs
                  ? 'bg-[#F4DA84] text-[#062419]'
                  : 'bg-white/10 text-[#E5EFE9] hover:bg-white/20'
                  }`}
              >
                {cs === 'ENGLISH'
                  ? lang === 'ta'
                    ? 'ஆங்கில வருடம்'
                    : 'English Year'
                  : lang === 'ta'
                    ? 'தமிழ் வருடம்'
                    : 'Tamil Solar Year'}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Ivory-Gold Live Prediction Details Card */}
      <MithraCard ornate className="space-y-4 p-5">
        <div className="text-center">
          <h3 className="font-serif text-lg font-extrabold text-[#093726]">
            {lang === 'ta' ? `${star.name.ta} நட்சத்திர பலன்` : `${star.name.en} Star Guidance`}
          </h3>
          {entry?.periodLabel && (
            <p className="mt-0.5 text-xs font-semibold text-[#7A5B0B]">
              {t(entry.periodLabel, lang)}
            </p>
          )}
          <GoldenLotusDivider className="my-2" />
        </div>

        {nakQuery.isLoading ? (
          <div className="animate-pulse p-5 text-center text-xs font-bold text-[#55645C]">
            {lang === 'ta' ? 'நட்சத்திர பலன்கள் ஏற்றுகிறது…' : 'Loading Nakshatra guidance…'}
          </div>
        ) : !entry ? (
          <div className="rounded-2xl border border-[#E6DEC8] bg-[#FDFBF4] p-5 text-center space-y-1.5">
            <p className="font-serif text-sm font-extrabold text-[#093726]">
              {nakQuery.data?.unavailableMessage
                ? t(nakQuery.data.unavailableMessage, lang)
                : lang === 'ta'
                  ? 'தற்போதைய காலகட்ட நட்சத்திர பலன் தயாராகிக் கொண்டிருக்கிறது. சிறிது நேரம் கழித்து மீண்டும் பார்க்கவும்.'
                  : 'Current period Nakshatra prediction is being prepared and will appear shortly once published.'}
            </p>
          </div>
        ) : (
          <>
            <p className="rounded-2xl border border-[#E6DEC8] bg-[#FDFBF4] p-4 text-sm leading-relaxed text-[#15241E]">
              {t(entry.summary, lang)}
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              {[
                { ta: 'தொழில் / வேலை', en: 'Career & Work', val: entry.career },
                { ta: 'வியாபாரம்', en: 'Business', val: entry.business },
                { ta: 'பணவரவு / நிதி', en: 'Finance', val: entry.finance },
                { ta: 'குடும்பம்', en: 'Family', val: entry.family },
                { ta: 'திருமணம்', en: 'Marriage', val: entry.marriage },
                { ta: 'உறவுகள் & நட்பு', en: 'Relationships', val: entry.relationships },
                { ta: 'கல்வி', en: 'Education', val: entry.education },
                { ta: 'ஆரோக்கியம்', en: 'Health', val: entry.health },
                { ta: 'பயணம்', en: 'Travel', val: entry.travel },
              ].map((d) => (
                <div key={d.en} className="rounded-2xl border border-[#E6DEC8] bg-white p-3.5">
                  <div className="font-extrabold text-[#093726]">
                    {lang === 'ta' ? d.ta : d.en}
                  </div>
                  <p className="mt-1 leading-relaxed text-[#2C3E35]">{t(d.val, lang)}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-[#D9B14C]/60 bg-[#FBF5E4] p-4 text-center">
                <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-[#7A5B0B]">
                  <Palette className="h-3.5 w-3.5" />
                  {lang === 'ta' ? 'அதிர்ஷ்ட நிறம்' : 'Lucky Colour'}
                </div>
                <div className="mt-1 font-serif text-lg font-extrabold text-[#093726]">
                  {t(entry.luckyColour, lang)}
                </div>
              </div>
              <div className="rounded-2xl border border-[#D9B14C]/60 bg-[#FBF5E4] p-4 text-center">
                <div className="text-xs font-bold text-[#7A5B0B]">
                  {lang === 'ta' ? 'அதிர்ஷ்ட எண்' : 'Lucky Number'}
                </div>
                <div className="mt-1 font-serif text-2xl font-extrabold tabular-nums text-[#093726]">
                  {entry.luckyNumber}
                </div>
              </div>
              <div className="rounded-2xl border border-[#0F3D2E]/25 bg-[#EAF3EE] p-4 text-center">
                <div className="text-xs font-bold text-[#0F3D2E]">
                  {lang === 'ta' ? 'நட்சத்திர அதிபதி' : 'Ruling Planet'}
                </div>
                <div className="mt-1 font-serif text-lg font-extrabold text-[#093726]">
                  {t(star.lord, lang)}
                </div>
              </div>
            </div>

            {entry.remedy && (
              <div className="flex items-center gap-3 rounded-xl border border-[#B8D89B] bg-[#DFEFCD] px-4 py-3">
                <span className="shrink-0 font-serif text-2xl font-extrabold leading-none text-[#14532D]">
                  ॐ
                </span>
                <div className="min-w-0 text-xs">
                  <div className="font-extrabold text-[#14532D]">
                    {lang === 'ta' ? 'பரிகாரம்' : 'Remedy'}
                  </div>
                  <p className="mt-0.5 font-bold leading-snug text-[#073623]">
                    {t(entry.remedy, lang)}
                  </p>
                </div>
              </div>
            )}
          </>
        )}
      </MithraCard>
    </div>
  );
}

// ============================================================================
// PAGE 11: TEMPLES GUIDE (கோவில்கள் — Sample Tamil Nadu Cultural Guide)
// ============================================================================
const SAMPLE_TEMPLES = [
  {
    id: 'tpl-meenakshi',
    name: { ta: 'மீனாட்சி சுந்தரேஸ்வரர் கோவில்', en: 'Meenakshi Sundareswarar Temple' },
    city: { ta: 'மதுரை', en: 'Madurai' },
    deity: { ta: 'அன்னை மீனாட்சி & சுந்தரேஸ்வரர்', en: 'Goddess Meenakshi & Lord Sundareswarar' },
    timings: '05:00 AM – 12:30 PM · 04:00 PM – 09:30 PM',
    history: {
      ta: 'மதுரை நகரின் இதயமாக விளங்கும் பழமையான பாண்டிய மற்றும் நாயக்கர் கட்டிடக்கலை திருத்தலம். 14 பிரம்மாண்ட கோபுரங்களும் ஆயிரங்கால் மண்டபமும் உலகப் புகழ்பெற்றவை.',
      en: 'Historic Dravidian architectural landmark in Madurai celebrated for its 14 towering gopurams and the iconic Thousand Pillar Hall.',
    },
    worship: {
      ta: 'காலை விஸ்வரூப தரிசனம், உச்சிகால பூஜை மற்றும் இரவு பள்ளியறை தீபாராதனை மிகச் சிறப்பு. வெள்ளிக்கிழமை அம்மன் வழிபாடு விசேஷம்.',
      en: 'Morning Vishwaroopa Darshan, Uchikala Pooja, and evening Palliarai Deeparadhana are key daily rituals.',
    },
    festival: {
      ta: 'சித்திரை திருவிழா (மீனாட்சி திருக்கல்யாணம் & தேரோட்டம்), ஆவணி மூலத் திருவிழா மற்றும் நவராத்திரி கொலு.',
      en: 'Chithirai Festival (Meenakshi Thirukalyanam), Avani Moolam, and Navaratri celebrations.',
    },
  },
  {
    id: 'tpl-bigtemple',
    name: { ta: 'பிரகதீஸ்வரர் பெருவுடையார் கோவில்', en: 'Brihadeeswarar Big Temple' },
    city: { ta: 'தஞ்சாவூர்', en: 'Thanjavur' },
    deity: { ta: 'ஸ்ரீ பெருவுடையார் & பெரியநாயகி', en: 'Lord Brihadeeswarar & Periyanayaki' },
    timings: '06:00 AM – 12:30 PM · 04:00 PM – 08:30 PM',
    history: {
      ta: 'மாமன்னர் ராஜராஜ சோழனால் கி.பி. 1010-இல் கட்டப்பட்ட யுனெஸ்கோ உலக பாரம்பரியத் தலம். 216 அடி உயர கருங்கல் விமானம் தமிழ் கட்டிடக்கலையின் சிகரம்.',
      en: 'Built by Emperor Rajaraja Chola I in 1010 CE, a UNESCO World Heritage monument renowned for its 216-ft granite vimana.',
    },
    worship: {
      ta: 'பிரதோஷ நாளில் ஒரே கல்லால் செதுக்கப்பட்ட பிரம்மாண்ட நந்திக்கு சிறப்பு அபிஷேகம் நடைபெறும்.',
      en: 'Pradosham abhishekam to the monolithic Nandi and Mahashivaratri prayers draw devotees year-round.',
    },
    festival: {
      ta: 'சித்திரை பெருவிழா, சதய விழா (ராஜராஜ சோழன் பிறந்த நட்சத்திரம்) மற்றும் மகாசிவராத்திரி.',
      en: 'Chithirai Brahmostavam, Sadhaya Vizha, and Mahashivaratri.',
    },
  },
  {
    id: 'tpl-palani',
    name: { ta: 'தண்டாயுதபாணி சுவாமி மலைக்கோவில்', en: 'Dhandayuthapani Swamy Temple' },
    city: { ta: 'பழனி', en: 'Palani' },
    deity: { ta: 'ஸ்ரீ முருகப்பெருமான் (ஆறுபடை வீடு)', en: 'Lord Murugan (Arupadai Veedu)' },
    timings: '06:00 AM – 08:00 PM',
    history: {
      ta: 'முருகப்பெருமானின் மூன்றாம் படைவீடான பழனி மலையில் சித்தர் போகர் பிரதிஷ்டை செய்த நவபாஷாண திருமேனி வழிபடப்படுகிறது.',
      en: 'Third of the Arupadai Veedu abodes of Lord Murugan, revered for the Navapashanam idol consecrated by Siddhar Bogar.',
    },
    worship: {
      ta: 'பஞ்சாமிர்த அபிஷேகம், சஷ்டி மற்றும் கார்த்திகை தின சிறப்பு தரிசனம்.',
      en: 'Panchamirtham abhishekam, Sashti, and Krithigai star darshan.',
    },
    festival: {
      ta: 'தைப்பூசம், பங்குனி உத்திரம், கந்த சஷ்டி மற்றும் வைகாசி விசாகம்.',
      en: 'Thai Poosam, Panguni Uthiram, Kanda Sashti, and Vaikasi Visakam.',
    },
  },
  {
    id: 'tpl-thiruvannamalai',
    name: { ta: 'அருணாச்சலேஸ்வரர் கோவில்', en: 'Arunachaleswarar Temple' },
    city: { ta: 'திருவண்ணாமலை', en: 'Thiruvannamalai' },
    deity: { ta: 'அண்ணாமலையார் & உண்ணாமுலையம்மன்', en: 'Lord Annamalaiyar & Unnamulai Amman' },
    timings: '05:30 AM – 12:30 PM · 03:30 PM – 09:30 PM',
    history: {
      ta: 'பஞ்சபூத தலங்களில் அக்னி தலமாக விளங்கும் 25 ஏக்கர் பரப்பளவிலான புனித திருத்தலம் மற்றும் 14 கி.மீ. கிரிவல பாதை.',
      en: 'Agni (Fire) abode among the Pancha Bootha Sthalams, famous for its sacred 14 km Pournami Girivalam path.',
    },
    worship: {
      ta: 'ஒவ்வொரு பௌர்ணமியன்றும் இலட்சக்கணக்கான பக்தர்கள் கிரிவலம் வந்து அண்ணாமலையாரை தரிசிக்கின்றனர்.',
      en: 'Monthly Pournami Girivalam circumambulation and daily six-kala poojas.',
    },
    festival: {
      ta: 'கார்த்திகை மகா தீபம் (மலை உச்சியில் ஏற்றப்படும் திருத்தீபம்).',
      en: 'Karthigai Maha Deepam lit atop Annamalai Hill.',
    },
  },
];

export function TemplesPage() {
  const { lang, favorites, toggleFavorite } = useUserStore();
  const [selectedId, setSelectedId] = useState(SAMPLE_TEMPLES[0].id);
  const [infoTab, setInfoTab] = useState<'history' | 'worship' | 'festival'>('history');

  const activeTemple = SAMPLE_TEMPLES.find((x) => x.id === selectedId) ?? SAMPLE_TEMPLES[0];
  const favId = `fav-${activeTemple.id}`;
  const isFav = favorites.some((f) => f.id === favId);

  return (
    <div className="space-y-4">
      <MobilePageHeader
        title={lang === 'ta' ? 'தமிழக கோவில்கள்' : 'Tamil Nadu Temples'}
        subtitle={
          lang === 'ta'
            ? 'வரலாறு, வழிபாடு & திருவிழா தகவல்கள் (மாதிரி வழிகாட்டி)'
            : 'History, Worship & Festivals Guide (Sample Data)'
        }
        rightAction={<DemoBadge lang={lang} />}
      />

      {/* Featured Temple Hero Card (Matches Reference Image 1 Screen 11) */}
      <div className="relative overflow-hidden rounded-3xl border-2 border-[#D9B14C] bg-[#08241B] text-white shadow-[0_12px_28px_-10px_rgba(6,36,25,0.5)]">
        <img
          src="/assets/hero-temple-dawn.jpg"
          alt={t(activeTemple.name, lang)}
          className="h-44 w-full object-cover object-center sm:h-56"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#062419] via-[#062419]/55 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#F4DA84]/55 bg-[#062419]/80 px-2.5 py-0.5 text-[11px] font-bold text-[#F4DA84]">
                <MapPin className="h-3 w-3" /> {t(activeTemple.city, lang)}
              </span>
              <h2 className="mt-1.5 font-serif text-xl font-extrabold text-white sm:text-2xl">
                {t(activeTemple.name, lang)}
              </h2>
              <p className="text-xs text-[#DCE9E2]">{t(activeTemple.deity, lang)}</p>
            </div>
            <button
              type="button"
              onClick={() =>
                toggleFavorite({
                  id: favId,
                  kind: 'temple',
                  titleTa: activeTemple.name.ta,
                  titleEn: activeTemple.name.en,
                  subtitleTa: activeTemple.city.ta,
                  subtitleEn: activeTemple.city.en,
                  to: '/temples',
                })
              }
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 transition active:scale-95 ${isFav
                ? 'border-[#F4DA84] bg-[#F4DA84] text-[#B91C1C]'
                : 'border-[#F4DA84]/60 bg-[#062419]/80 text-[#F4DA84]'
                }`}
              aria-label="Save Temple to Favorites"
            >
              <Heart className={`h-5 w-5 ${isFav ? 'fill-[#B91C1C]' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* 3 Royal Emerald Tabs: வரலாறு | வழிபாடு | திருவிழா */}
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            ['history', BookOpen, { ta: 'வரலாறு', en: 'History' }],
            ['worship', Sparkles, { ta: 'வழிபாடு', en: 'Worship' }],
            ['festival', Calendar, { ta: 'திருவிழா', en: 'Festivals' }],
          ] as const
        ).map(([k, Icon, lbl]) => {
          const act = infoTab === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setInfoTab(k)}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 px-3 py-3 text-xs font-extrabold transition active:scale-95 ${act
                ? 'border-[#F4DA84] bg-[#093726] text-[#F4DA84] shadow-md'
                : 'border-[#DFC78A] bg-[#FBF5E4] text-[#093726]'
                }`}
            >
              <Icon className="h-4 w-4" />
              <span>{t(lbl, lang)}</span>
            </button>
          );
        })}
      </div>

      <MithraCard ornate className="space-y-2.5 p-5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#7A5B0B]">
          <Clock className="h-3.5 w-3.5" />
          <span className="tabular-nums">{activeTemple.timings}</span>
        </div>
        <p className="text-sm leading-relaxed text-[#15241E]">
          {t(activeTemple[infoTab], lang)}
        </p>
      </MithraCard>

      {/* Other Iconic Temples Grid */}
      <div className="space-y-2.5">
        <h3 className="font-serif text-base font-extrabold text-[#093726]">
          {lang === 'ta' ? 'பிற முக்கிய ஆலயங்கள்' : 'More Iconic Temples'}
        </h3>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {SAMPLE_TEMPLES.map((tpl) => {
            const active = tpl.id === selectedId;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setSelectedId(tpl.id)}
                className={`flex items-center justify-between gap-3 rounded-2xl border-2 p-3.5 text-left transition active:scale-[0.98] ${active
                  ? 'border-[#D9B14C] bg-[#093726] text-white shadow-md'
                  : 'border-[#E6DEC8] bg-white text-[#093726] hover:border-[#D9B14C]'
                  }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] ${active
                      ? 'border-[#F4DA84] bg-[#062419] text-[#F4DA84]'
                      : 'border-[#D9B14C] bg-[#FBF5E4] text-[#093726]'
                      }`}
                  >
                    <Landmark className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate font-serif text-sm font-bold">{t(tpl.name, lang)}</div>
                    <div className={`text-xs ${active ? 'text-[#F4DA84]' : 'text-[#5C6B63]'}`}>
                      {t(tpl.city, lang)}
                    </div>
                  </div>
                </div>
                <ChevronRight className={`h-4 w-4 shrink-0 ${active ? 'text-[#F4DA84]' : 'text-[#A67C12]'}`} />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// PAGE 12: REMINDERS (நினைவூட்டல்கள் — Wired Live to useUserStore)
// ============================================================================
export function RemindersPage() {
  const {
    lang,
    savedRecords,
    reminderEnabledMap,
    toggleReminderEnabled,
    addSavedRecord,
    removeSavedRecord,
  } = useUserStore();

  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('2027-01-22');
  const [type, setType] = useState<SavedRecord['type']>('saved_date');
  const [notes, setNotes] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addSavedRecord({ type, title: title.trim(), date, notes: notes.trim() || undefined });
    setTitle('');
    setNotes('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-4">
      <MobilePageHeader
        title={lang === 'ta' ? 'நினைவூட்டல்கள்' : 'Reminders'}
        subtitle={
          lang === 'ta'
            ? 'விரதம், பண்டிகை & குடும்ப முக்கிய நாட்கள்'
            : 'Vratham, Festival & Family Event Alerts'
        }
        rightAction={<PillBadge tone="gold">{savedRecords.length}</PillBadge>}
      />

      <MithraCard ornate className="space-y-3 p-4 sm:p-5">
        {savedRecords.length === 0 ? (
          <div className="py-8 text-center text-sm text-[#5C6B63]">
            {lang === 'ta'
              ? 'நினைவூட்டல்கள் எதுவும் இல்லை. கீழே உள்ள பொத்தானால் புதிய நினைவூட்டலைச் சேர்க்கவும்.'
              : 'No reminders yet. Tap below to add your first reminder.'}
          </div>
        ) : (
          <div className="space-y-2.5">
            {savedRecords.map((rec) => {
              const isOn = reminderEnabledMap[rec.id] ?? true;
              return (
                <div
                  key={rec.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#E5D4A6] bg-[#FDFBF4] px-3.5 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#D9B14C] bg-[#093726] text-[#F4DA84]">
                      <Bell className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate font-serif text-sm font-bold text-[#093726]">
                        {rec.title}
                      </div>
                      <div className="text-xs text-[#5C6B63] tabular-nums">
                        {rec.date} {rec.notes ? `· ${rec.notes}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {/* Royal Emerald Toggle Switch */}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isOn}
                      onClick={() => toggleReminderEnabled(rec.id)}
                      className={`relative inline-flex h-7 w-12 items-center rounded-full border transition-colors ${isOn
                        ? 'border-[#093726] bg-[#0F3D2E]'
                        : 'border-[#D6CCB4] bg-[#E8E1CE]'
                        }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${isOn ? 'translate-x-6' : 'translate-x-1'
                          }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSavedRecord(rec.id)}
                      aria-label="Delete reminder"
                      className="flex h-8 w-8 items-center justify-center rounded-xl text-[#991B1B] hover:bg-[#FEF2F2]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#D9B14C] bg-gradient-to-r from-[#06281C] via-[#0B3D2B] to-[#06281C] px-4 py-2.5 text-sm font-extrabold text-[#F4DA84] shadow-md transition active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          <span>{lang === 'ta' ? '+ புதிய நினைவூட்டல் சேர்' : '+ Add New Reminder'}</span>
        </button>

        {showAdd && (
          <form onSubmit={handleAdd} className="space-y-3 rounded-2xl border border-[#DFC78A] bg-white p-4 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-bold text-[#093726]">
                  {lang === 'ta' ? 'தலைப்பு *' : 'Title *'}
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={lang === 'ta' ? 'உ.ம்: தைப்பூசம் விரதம்' : 'e.g. Thai Poosam Vratham'}
                  className="h-10 w-full rounded-xl border border-[#DED6C1] px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-[#093726]">
                  {lang === 'ta' ? 'தேதி *' : 'Date *'}
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#DED6C1] px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-[#093726]">
                  {lang === 'ta' ? 'வகை' : 'Category'}
                </label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as SavedRecord['type'])}
                  className="h-10 w-full rounded-xl border border-[#DED6C1] px-3"
                >
                  <option value="saved_date">{lang === 'ta' ? 'விரதம் / பண்டிகை' : 'Festival / Vratham'}</option>
                  <option value="birthday">{lang === 'ta' ? 'பிறந்தநாள்' : 'Birthday'}</option>
                  <option value="anniversary">{lang === 'ta' ? 'திருமண நாள்' : 'Anniversary'}</option>
                  <option value="note">{lang === 'ta' ? 'குறிப்பு' : 'Personal Note'}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold text-[#093726]">
                  {lang === 'ta' ? 'குறிப்பு' : 'Notes'}
                </label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={lang === 'ta' ? 'நேரம் அல்லது கோவில் குறிப்பு...' : 'Time or temple note...'}
                  className="h-10 w-full rounded-xl border border-[#DED6C1] px-3"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <MithraButton type="button" variant="outline" size="sm" onClick={() => setShowAdd(false)}>
                {lang === 'ta' ? 'ரத்து' : 'Cancel'}
              </MithraButton>
              <MithraButton type="submit" variant="gold" size="sm">
                {lang === 'ta' ? 'சேமி' : 'Save Reminder'}
              </MithraButton>
            </div>
          </form>
        )}
      </MithraCard>
    </div>
  );
}

// ============================================================================
// PAGE 13: MY FAVORITES (எனது சேமிப்புகள் — Wired Live to useUserStore)
// ============================================================================
export function FavoritesPage() {
  const { lang, favorites, toggleFavorite } = useUserStore();

  return (
    <div className="space-y-4">
      <MobilePageHeader
        title={lang === 'ta' ? 'எனது சேமிப்புகள்' : 'My Favorites'}
        subtitle={
          lang === 'ta'
            ? 'விருப்பமான பண்டிகைகள், நட்சத்திரம், கோவில்கள் & நாட்கள்'
            : 'Saved Festivals, Nakshatras, Temples & Important Dates'
        }
        rightAction={<PillBadge tone="gold">{favorites.length}</PillBadge>}
      />

      <MithraCard ornate className="space-y-3 p-4 sm:p-5">
        {favorites.length === 0 ? (
          <div className="space-y-3 py-8 text-center">
            <Heart className="mx-auto h-10 w-10 text-[#C59B27]" />
            <p className="text-sm text-[#5C6B63]">
              {lang === 'ta'
                ? 'சேமிக்கப்பட்டவை எதுவும் இல்லை. தினசரி தாள், நட்சத்திரம் அல்லது கோவில்களில் ♥ அழுத்தி சேமிக்கலாம்.'
                : 'No favorites saved yet. Tap the heart icon on Daily Details, Nakshatra, or Temples.'}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Link to="/festivals">
                <MithraButton variant="gold" size="sm">{lang === 'ta' ? 'பண்டிகைகள்' : 'Explore Festivals'}</MithraButton>
              </Link>
              <Link to="/temples">
                <MithraButton variant="primary" size="sm">{lang === 'ta' ? 'கோவில்கள்' : 'Explore Temples'}</MithraButton>
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {favorites.map((fav) => (
              <div
                key={fav.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#E5D4A6] bg-[#FDFBF4] px-3.5 py-3"
              >
                <Link to={fav.to} className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#FCA5A5] bg-[#FEF2F2] text-[#DC2626]">
                    <Heart className="h-4 w-4 fill-[#DC2626]" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate font-serif text-sm font-bold text-[#093726]">
                      {lang === 'ta' ? fav.titleTa : fav.titleEn}
                    </div>
                    <div className="truncate text-xs text-[#5C6B63]">
                      {lang === 'ta' ? fav.subtitleTa : fav.subtitleEn}
                    </div>
                  </div>
                </Link>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Link
                    to={fav.to}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#F5DC87] to-[#D4A536] text-[#06281C]"
                    aria-label="Open item"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(fav)}
                    aria-label="Remove favorite"
                    className="flex h-8 w-8 items-center justify-center rounded-xl text-[#991B1B] hover:bg-[#FEF2F2]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </MithraCard>
    </div>
  );
}

// ============================================================================
// PAGE 15: SETTINGS (அமைப்புகள் — Matches Reference Image 1 Screen 15 & Image 2 Screen 10)
// ============================================================================
export function SettingsPage() {
  const {
    lang,
    setLang,
    fontScale,
    setFontScale,
    locationId,
    setLocationModalOpen,
    showToast,
  } = useUserStore();

  const currentLoc = LOCATIONS.find((l) => l.id === locationId) ?? LOCATIONS[0];
  const [apiInput, setApiInput] = useState(() => getLocalApiOverride() || resolveApiBaseUrl());
  const [apiStatus, setApiStatus] = useState<'idle' | 'testing' | 'ok' | 'error'>('idle');
  const [apiMessage, setApiMessage] = useState('');

  const handleTestApiConnection = async (targetUrl?: string) => {
    const url = (targetUrl ?? apiInput).trim().replace(/\/+$/, '');
    if (!url) return;
    setApiStatus('testing');
    setApiMessage('');
    try {
      const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(5000) });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; data?: { service?: string } };
      if (res.ok && json.ok) {
        setApiStatus('ok');
        setApiMessage(
          lang === 'ta'
            ? `இணைப்பு வெற்றி ✓ (${json.data?.service || 'vaishyu-api'})`
            : `Connected ✓ (${json.data?.service || 'vaishyu-api'})`
        );
      } else {
        setApiStatus('error');
        setApiMessage(`HTTP ${res.status}`);
      }
    } catch (err) {
      setApiStatus('error');
      setApiMessage(
        lang === 'ta'
          ? 'சர்வரை அணுக முடியவில்லை — லேப்டாப் Wi-Fi Private ஆக உள்ளதா & IP சரியா என சரிபார்க்கவும்.'
          : `Unreachable (${err instanceof Error ? err.message : 'Network error'})`
      );
    }
  };

  const handleSaveApiOverride = () => {
    const trimmed = apiInput.trim().replace(/\/+$/, '');
    if (trimmed && !/^https?:\/\//i.test(trimmed)) {
      showToast('URL must start with http:// or https://');
      return;
    }
    setLocalApiOverride(trimmed || null);
    showToast(
      lang === 'ta'
        ? 'சர்வர் முகவரி சேமிக்கப்பட்டது — ஆப் புதுப்பிக்கப்படுகிறது...'
        : 'Server URL saved — reloading app...'
    );
    setTimeout(() => window.location.reload(), 400);
  };

  return (
    <div className="space-y-4">
      <MobilePageHeader
        title={lang === 'ta' ? 'அமைப்புகள்' : 'Settings'}
        subtitle={
          lang === 'ta'
            ? 'மொழி, இடம், எழுத்து அளவு & அறிவிப்பு விருப்பங்கள்'
            : 'Language, Location, Font Size & App Preferences'
        }
      />

      <MithraCard ornate className="divide-y divide-[#EFE5CA] overflow-hidden">
        {/* 1. Language Switch */}
        <button
          type="button"
          onClick={() => setLang(lang === 'ta' ? 'en' : 'ta')}
          className="flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[#FBF5E4]/60"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E5C158] bg-[#093726] text-[#F4DA84]">
              <Globe className="h-4 w-4" />
            </span>
            <div>
              <div className="text-sm font-bold text-[#093726]">
                {lang === 'ta' ? 'மொழி / Language' : 'Language / மொழி'}
              </div>
              <div className="text-xs text-[#5C6B63]">
                {lang === 'ta' ? 'தற்போது: தமிழ்' : 'Current: English'}
              </div>
            </div>
          </div>
          <span className="rounded-full border border-[#D9B14C] bg-[#FBF5E4] px-3 py-1 text-xs font-extrabold text-[#093726]">
            {lang === 'ta' ? 'தமிழ் → EN' : 'English → தமிழ்'}
          </span>
        </button>

        {/* 2. Location Selection */}
        <button
          type="button"
          onClick={() => setLocationModalOpen(true)}
          className="flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[#FBF5E4]/60"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E5C158] bg-[#093726] text-[#F4DA84]">
              <MapPin className="h-4 w-4" />
            </span>
            <div>
              <div className="text-sm font-bold text-[#093726]">
                {lang === 'ta' ? 'இடம் தேர்வு' : 'Panchangam Location'}
              </div>
              <div className="text-xs text-[#5C6B63]">{t(currentLoc.name, lang)}</div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-[#A67C12]" />
        </button>

        {/* 3. Readable Tamil Font Size Switch */}
        <div className="flex min-h-[58px] items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E5C158] bg-[#093726] text-[#F4DA84]">
              <Type className="h-4 w-4" />
            </span>
            <div>
              <div className="text-sm font-bold text-[#093726]">
                {lang === 'ta' ? 'எழுத்து அளவு' : 'Tamil Font Size'}
              </div>
              <div className="text-xs text-[#5C6B63]">
                {lang === 'ta'
                  ? fontScale === 'large' ? 'பெரிய எழுத்து (Large)' : 'சாதாரண அளவு (Normal)'
                  : fontScale === 'large' ? 'Large Readable Text' : 'Standard Size'}
              </div>
            </div>
          </div>
          <div className="inline-flex rounded-xl border border-[#D9B14C]/60 bg-[#FBF5E4] p-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setFontScale('normal')}
              className={`rounded-lg px-2.5 py-1 transition ${fontScale === 'normal' ? 'bg-[#093726] text-[#F4DA84]' : 'text-[#093726]'
                }`}
            >
              A
            </button>
            <button
              type="button"
              onClick={() => setFontScale('large')}
              className={`rounded-lg px-2.5 py-1 text-sm transition ${fontScale === 'large' ? 'bg-[#093726] text-[#F4DA84]' : 'text-[#093726]'
                }`}
            >
              A+
            </button>
          </div>
        </div>

        {/* 4. Notification Center */}
        <Link
          to="/notifications"
          className="flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[#FBF5E4]/60"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E5C158] bg-[#093726] text-[#F4DA84]">
              <Bell className="h-4 w-4" />
            </span>
            <div>
              <div className="text-sm font-bold text-[#093726]">
                {lang === 'ta' ? 'அறிவிப்புகள்' : 'Notification Settings'}
              </div>
              <div className="text-xs text-[#5C6B63]">
                {lang === 'ta' ? 'தினசரி பலன், விரதம் & பண்டிகை நினைவூட்டல்' : 'Daily Horoscope, Vratham & Festival Alerts'}
              </div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-[#A67C12]" />
        </Link>

        {/* 5. Account / Contact / Legal / Delete Account Links */}
        {[
          { to: '/account', icon: User, ta: 'எனது கணக்கு & சுயவிவரம்', en: 'My Account & Profile' },
          { to: '/payment-history', icon: Info, ta: 'சந்தா & கட்டண வரலாறு', en: 'Subscription & Payment History' },
          { to: '/reference/support', icon: HelpCircle, ta: 'தொடர்புக்கு (Contact Us)', en: 'Contact & Help Support' },
          { to: '/reference/about', icon: Info, ta: 'எங்களை பற்றி (About App)', en: 'About Vaishyu Tamil Calendar' },
          { to: '/reference/privacy', icon: Shield, ta: 'தனியுரிமைக் கொள்கை', en: 'Privacy Policy' },
          { to: '/reference/terms', icon: Shield, ta: 'விதிமுறைகள் & நிபந்தனைகள்', en: 'Terms & Conditions' },
          { to: '/reference/refund', icon: Shield, ta: 'பணத்தைத் திரும்பப் பெறும் கொள்கை', en: 'Refund Policy' },
        ].map((row) => {
          const RIcon = row.icon;
          return (
            <Link
              key={row.to}
              to={row.to}
              className="flex min-h-[54px] items-center justify-between gap-3 px-4 py-3 transition hover:bg-[#FBF5E4]/60"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E5C158] bg-[#093726] text-[#F4DA84]">
                  <RIcon className="h-4 w-4" />
                </span>
                <span className="text-sm font-bold text-[#093726]">
                  {lang === 'ta' ? row.ta : row.en}
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-[#A67C12]" />
            </Link>
          );
        })}

        <Link
          to="/delete-account"
          className="flex min-h-[54px] items-center justify-between gap-3 bg-[#FFF8F8] px-4 py-3 transition hover:bg-[#FEE2E2]/60"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C]">
              <Trash2 className="h-4 w-4" />
            </span>
            <span className="text-sm font-bold text-[#991B1B]">
              {lang === 'ta' ? 'கணக்கை நீக்கு (Delete Account)' : 'Delete Account'}
            </span>
          </div>
          <ChevronRight className="h-4 w-4 text-[#B91C1C]" />
        </Link>
      </MithraCard>

      {/* Local Testing API Server Config (Hidden on production vaishyutamilcalendar.in domain) */}
      {typeof window !== 'undefined' && !window.location.hostname.endsWith('vaishyutamilcalendar.in') && (
        <MithraCard className="p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="font-bold text-[#093726]">
              {lang === 'ta' ? 'லோக்கல் சர்வர் இணைப்பு (Local Testing API)' : 'Local API Server (Testing)'}
            </div>
            <PillBadge tone={apiStatus === 'ok' ? 'green' : apiStatus === 'error' ? 'red' : 'gold'}>
              {apiStatus === 'ok'
                ? 'CONNECTED'
                : apiStatus === 'error'
                  ? 'BLOCKED / OFFLINE'
                  : 'DEV CONFIG'}
            </PillBadge>
          </div>
          <p className="text-[11px] text-[#5C6B63]">
            {lang === 'ta'
              ? 'Wi-Fi / Hotspot IP மாறினால் புதிய APK build இல்லாமலேயே இங்கே லேப்டாப் IP முகவரியை மாற்றி சேமிக்கலாம்.'
              : 'If your laptop Wi-Fi/Hotspot IP changes, update it here without rebuilding the APK.'}
          </p>
          <input
            type="url"
            value={apiInput}
            onChange={(e) => setApiInput(e.target.value)}
            placeholder="http://192.168.1.9:8085"
            className="h-10 w-full rounded-xl border border-[#DED6C1] bg-white px-3 font-mono text-xs text-[#093726]"
          />
          <div className="flex flex-wrap gap-2">
            <MithraButton size="sm" variant="primary" onClick={handleSaveApiOverride}>
              {lang === 'ta' ? 'சேமி & புதுப்பி' : 'Save & Reload'}
            </MithraButton>
            <MithraButton
              size="sm"
              variant="outline"
              disabled={apiStatus === 'testing'}
              onClick={() => void handleTestApiConnection()}
            >
              {apiStatus === 'testing'
                ? lang === 'ta' ? 'சோதிக்கிறது...' : 'Testing…'
                : lang === 'ta' ? 'இணைப்பைச் சோதி' : 'Test Connection'}
            </MithraButton>
          </div>
          {apiMessage && (
            <div
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${apiStatus === 'ok'
                ? 'bg-[#ECFDF5] text-[#166534]'
                : 'bg-[#FFF5F5] text-[#991B1B]'
                }`}
            >
              {apiMessage}
            </div>
          )}
        </MithraCard>
      )}
    </div>
  );
}
