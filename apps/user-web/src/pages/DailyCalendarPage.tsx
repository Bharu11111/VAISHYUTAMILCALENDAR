import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Bell,
  BookmarkPlus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Heart,
  MapPin,
  Orbit,
  RotateCcw,
  Share2,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  formatIsoDate,
  getLocalTodayInfo,
  RASIS,
  t,
} from '@mithra/shared-utils';
import {
  CalendarEventBadge,
  CalendarEventIcon,
  DailyGocharaChart,
  KolamPattern,
  MithraButton,
  MithraCard,
  PillBadge,
  RasiMedallion,
  SolarHorizonArc,
} from '@mithra/ui';
import type { CalendarEventIconKind } from '@mithra/ui';
import type { HolidayType, RasiCode } from '@mithra/types';
import { useUserStore } from '../store/useUserStore';
import { AdMobBanner, AdSensePlacement, MithraLocalAdSlot } from '../components/ads';
import {
  formatIstTransitionTime,
  useCalendarDayBundle,
  useHolidaysQuery,
  useRasiPalanQuery,
} from '../lib/calendarQueries';

const ENGLISH_MONTHS_BILINGUAL = [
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

const HOLIDAY_TYPE_FULL: Record<HolidayType, { ta: string; en: string }> = {
  GOVT: { ta: 'அரசு விடுமுறை', en: 'Government Holiday' },
  BANK: { ta: 'வங்கி விடுமுறை', en: 'Bank Holiday' },
  SCHOOL: { ta: 'பள்ளி விடுமுறை', en: 'School Holiday' },
};

function isValidIsoDate(val?: string): val is string {
  if (!val || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

// Pure UTC calendar arithmetic — zero DST/midnight bugs across month-end, year-end & leap years
function shiftIsoDateUtc(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return formatIsoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function DailyCalendarPage() {
  const { date: paramDate } = useParams<{ date: string }>();
  const navigate = useNavigate();
  const {
    lang,
    locationId,
    selectedLocation,
    selectedDate,
    setSelectedDate,
    setLocationModalOpen,
    availableYears,
    addSavedRecord,
    favorites,
    toggleFavorite,
    showToast,
  } = useUserStore();

  const isDateFav = favorites.some((f) => f.id === `fav-date-${paramDate || selectedDate}`);

  const localToday = useMemo(() => getLocalTodayInfo(), []);
  const yearNums = useMemo(
    () => availableYears.map((y) => y.year).sort((a, b) => a - b),
    [availableYears]
  );
  const minDate = '2020-01-01';
  const maxDate = '2100-12-31';

  const activeDate = isValidIsoDate(paramDate) ? paramDate : selectedDate;
  const isOutOfRange = activeDate < minDate || activeDate > maxDate;
  const isViewingToday = activeDate === localToday.isoDate;
  const [expandedRasi, setExpandedRasi] = useState<RasiCode | null>(null);

  useEffect(() => {
    if (activeDate && activeDate !== selectedDate) {
      setSelectedDate(activeDate);
    }
    setExpandedRasi(null);
  }, [activeDate, selectedDate, setSelectedDate]);

  const [activeY, activeM, activeD] = useMemo(() => {
    const [y, m, d] = activeDate.split('-').map(Number);
    return [y || localToday.year, m || localToday.month, d || localToday.day];
  }, [activeDate, localToday]);

  const dayBundle = useCalendarDayBundle(activeDate, locationId);
  const holidaysQuery = useHolidaysQuery(activeY);
  const rasiPalanQuery = useRasiPalanQuery('daily');

  const day = dayBundle.data?.calendarDay ?? null;
  const panchangam = dayBundle.data?.panchangam ?? null;
  const gocharaRecord = dayBundle.data?.gochara;
  const holidayDetails = useMemo(
    () => (holidaysQuery.data ?? []).filter((h) => h.date === activeDate),
    [holidaysQuery.data, activeDate]
  );

  const prevDate = shiftIsoDateUtc(activeDate, -1);
  const nextDate = shiftIsoDateUtc(activeDate, 1);
  const canGoPrev = prevDate >= minDate;
  const canGoNext = nextDate <= maxDate;

  // Touch swipe left/right between days for true native feel
  const touchStartX = useRef<number | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < 65) return;
    if (dx < 0 && canGoNext) navigate(`/calendar/day/${nextDate}`);
    else if (dx > 0 && canGoPrev) navigate(`/calendar/day/${prevDate}`);
  };

  const engMonthName = ENGLISH_MONTHS_BILINGUAL[(day?.month ?? activeM) - 1] ?? ENGLISH_MONTHS_BILINGUAL[0];
  const formattedEnglishDate =
    lang === 'ta'
      ? `${day?.day ?? activeD} ${engMonthName.ta} ${day?.year ?? activeY}`
      : `${day?.day ?? activeD} ${engMonthName.en} ${day?.year ?? activeY}`;

  const specialEvents: { kind: CalendarEventIconKind; label: string; detail?: string }[] = [];
  if (day) {
    day.festivals.forEach((f) => specialEvents.push({ kind: 'festival', label: t(f, lang) }));
    if (day.isMuhurtham) {
      specialEvents.push({
        kind: 'muhurtham',
        label: lang === 'ta' ? 'சுப முகூர்த்த தினம்' : 'Subha Muhurtham Day',
        detail: lang === 'ta' ? 'திருமணம் & சுப காரியங்களுக்கு உகந்த நாள்' : 'Auspicious for marriages & sacred ceremonies',
      });
    }
    if (day.isAmavasai) {
      specialEvents.push({
        kind: 'amavasai',
        label: lang === 'ta' ? 'அமாவாசை விரதம்' : 'Amavasai Vratham',
        detail: lang === 'ta' ? 'முன்னோர் தர்ப்பணம் மற்றும் வழிபாட்டிற்கு உகந்தது' : 'Sacred for ancestral Tharpanam & prayers',
      });
    }
    if (day.isPournami) {
      specialEvents.push({
        kind: 'pournami',
        label: lang === 'ta' ? 'பௌர்ணமி விரதம்' : 'Pournami Vratham',
        detail: lang === 'ta' ? 'பௌர்ணமி பூஜை மற்றும் கிரிவலத்திற்கு சிறப்பு' : 'Auspicious for Pournami Pooja & Girivalam',
      });
    }
    if (day.isEkadashi) {
      specialEvents.push({
        kind: 'ekadashi',
        label: lang === 'ta' ? 'ஏகாதசி விரதம்' : 'Ekadashi Vratham',
        detail: lang === 'ta' ? 'மகாவிஷ்ணு வழிபாடு & உபவாச விரதம்' : 'Sacred fasting dedicated to Lord Vishnu',
      });
    }
    if (day.isPradosham) {
      specialEvents.push({
        kind: 'pradosham',
        label: lang === 'ta' ? 'பிரதோஷம்' : 'Pradosham',
        detail: lang === 'ta' ? 'மாலை 04:30 – 06:00 சிவபெருமான் & நந்தி தரிசனம்' : 'Evening 04:30 – 06:00 PM Shiva & Nandi worship',
      });
    }
    if (day.isSashti) {
      specialEvents.push({
        kind: 'sashti',
        label: lang === 'ta' ? 'சஷ்டி விரதம்' : 'Sashti Vratham',
        detail: lang === 'ta' ? 'முருகப்பெருமான் வழிபாடு & சஷ்டி விரதம்' : 'Dedicated to Lord Murugan',
      });
    }
    if (day.isKarinaal) {
      specialEvents.push({
        kind: 'karinaal',
        label: lang === 'ta' ? 'கரிநாள்' : 'Karinaal',
        detail: lang === 'ta' ? 'புதிய சுப காரியங்களைத் தவிர்ப்பது நல்லது' : 'Traditionally avoided for initiating major auspicious events',
      });
    }
  }

  const handleShare = () => {
    if (!day || !panchangam) return;
    const text =
      lang === 'ta'
        ? `வைஷ்யு தமிழ் காலண்டர் | ${formattedEnglishDate} (${t(day.tamilMonth, lang)} ${day.tamilDate}, ${t(day.tamilYear, lang)}, ${t(day.weekday, lang)}) | திதி: ${t(panchangam.tithi, lang)} | நட்சத்திரம்: ${t(panchangam.nakshatra, lang)} | நல்ல நேரம்: ${panchangam.nallaNeramMorning} | கௌரி நல்ல நேரம்: ${panchangam.gowriNallaNeramMorning} | ராகு காலம்: ${panchangam.rahuKalam}`
        : `Vaishyu Tamil Calendar | ${formattedEnglishDate} (${t(day.tamilMonth, lang)} ${day.tamilDate}, ${t(day.tamilYear, lang)}, ${t(day.weekday, lang)}) | Tithi: ${t(panchangam.tithi, lang)} | Star: ${t(panchangam.nakshatra, lang)} | Nalla Neram: ${panchangam.nallaNeramMorning} | Gowri: ${panchangam.gowriNallaNeramMorning} | Rahu: ${panchangam.rahuKalam}`;
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
    showToast(lang === 'ta' ? 'தினசரி பஞ்சாங்கம் நகலெடுக்கப்பட்டது!' : 'Daily Panchangam copied for sharing!');
  };

  if (dayBundle.isLoading) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-14 rounded-2xl bg-[#F3EFE2]" />
        <div className="h-44 rounded-2xl bg-[#F3EFE2]" />
        <div className="h-64 rounded-2xl bg-[#F3EFE2]" />
      </div>
    );
  }

  if (!day || !panchangam) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#EAE3D2] bg-white p-2">
          <button
            type="button"
            onClick={() => navigate(`/calendar?year=${activeY}&month=${activeM}`)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#FAF7F0] px-3 text-xs font-bold text-[#0F3D2E]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{lang === 'ta' ? 'காலண்டர்' : 'Calendar'}</span>
          </button>
          <div className="font-serif text-sm font-extrabold text-[#0F3D2E]">{formattedEnglishDate}</div>
          <button
            type="button"
            onClick={() => navigate(`/calendar/day/${localToday.isoDate}`)}
            className="inline-flex h-10 items-center gap-1 rounded-xl border border-[#C59B27]/50 bg-[#FBF5E4] px-3 text-xs font-bold text-[#6B500B]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{lang === 'ta' ? 'இன்று' : 'Today'}</span>
          </button>
        </div>
        <MithraCard ornate className="p-8 text-center space-y-2">
          <AlertCircle className="mx-auto h-9 w-9 text-[#B45309]" />
          <h2 className="font-serif text-base font-extrabold text-[#0F3D2E]">
            {dayBundle.isError
              ? lang === 'ta'
                ? 'பஞ்சாங்க கணக்கீடு பிழை ஏற்பட்டது'
                : 'Panchangam calculation error'
              : dayBundle.data?.unavailableMessage
                ? t(dayBundle.data.unavailableMessage, lang)
                : lang === 'ta'
                  ? `${activeDate} தேதிக்கான சரிபார்க்கப்பட்ட பஞ்சாங்கத் தகவல்கள் தற்போது கிடைக்கவில்லை.`
                  : `Validated Panchangam data is currently unavailable for ${activeDate}.`}
          </h2>
          <p className="text-xs text-[#55645C]">
            {dayBundle.isError && dayBundle.error instanceof Error
              ? dayBundle.error.message
              : lang === 'ta'
                ? 'வெளியிடப்பட்ட ஆண்டுகளுக்குள் (2026–2027) உள்ள தேதியைத் தேர்ந்தெடுக்கவும் அல்லது சரியான இடத்தைத் தேர்வு செய்யவும்.'
                : 'Please choose a date within published calendar years (2026–2027) or select a valid Indian location.'}
          </p>
        </MithraCard>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      {/* ====================================================================
          NATIVE STICKY DATE NAVIGATION BAR: Back | ← Selected Date → | Today
         ==================================================================== */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#EAE3D2] bg-white p-2 shadow-[0_2px_10px_rgba(15,61,46,0.04)]">
        <button
          type="button"
          onClick={() => navigate(`/calendar?year=${day.year}&month=${day.month}`)}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#FAF7F0] px-3 text-xs font-bold text-[#0F3D2E] transition active:scale-95"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden xs:inline">{lang === 'ta' ? 'காலண்டர்' : 'Calendar'}</span>
        </button>

        {/* Centered ← Date → Control */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!canGoPrev}
            onClick={() => navigate(`/calendar/day/${prevDate}`)}
            aria-label={lang === 'ta' ? 'முந்தைய நாள்' : 'Previous Day'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#EAE3D2] bg-[#FAF7F0] text-[#0F3D2E] transition active:scale-95 disabled:opacity-35"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div className="px-2 text-center">
            <div className="font-serif text-xs font-extrabold text-[#0F3D2E] sm:text-sm">
              {formattedEnglishDate}
            </div>
            <div className="text-[11px] font-semibold text-[#7A5B0B]">
              {t(day.tamilMonth, lang)} {day.tamilDate}
            </div>
          </div>

          <button
            type="button"
            disabled={!canGoNext}
            onClick={() => navigate(`/calendar/day/${nextDate}`)}
            aria-label={lang === 'ta' ? 'அடுத்த நாள்' : 'Next Day'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#EAE3D2] bg-[#FAF7F0] text-[#0F3D2E] transition active:scale-95 disabled:opacity-35"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => navigate(`/calendar/day/${localToday.isoDate}`)}
          className="inline-flex h-10 items-center gap-1 rounded-xl border border-[#C59B27]/50 bg-[#FBF5E4] px-3 text-xs font-bold text-[#6B500B] transition active:scale-95"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{lang === 'ta' ? 'இன்று' : 'Today'}</span>
        </button>
      </div>

      {isOutOfRange && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#B45309]/40 bg-[#FFFBEB] p-3 text-xs font-semibold text-[#92400E]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            {lang === 'ta'
              ? `இந்த தேதி (${activeDate}) வெளியிடப்பட்ட ஆண்டு வரம்பிற்கு (${minDate} – ${maxDate}) வெளியே உள்ளது.`
              : `This date (${activeDate}) is outside the published calendar range (${minDate} – ${maxDate}).`}
          </span>
        </div>
      )}

      {/* ====================================================================
          HERITAGE TAMIL ALMANAC HERO SHEET
         ==================================================================== */}
      <MithraCard ornate className="overflow-hidden border-[#C59B27]/60 shadow-[0_12px_28px_-10px_rgba(8,36,27,0.42)]">
        <div className="relative overflow-hidden bg-[#08241B] p-5 text-[#FAF7F0]">
          <img
            src="/assets/hero-temple-dawn.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-45"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#061E16]/95 via-[#0F3D2E]/88 to-[#0F3D2E]/60"
          />
          <KolamPattern className="absolute -right-12 -top-12 h-52 w-52 opacity-60" />

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <PillBadge tone="gold">{t(day.tamilYear, lang)}</PillBadge>
              <button
                type="button"
                onClick={() => setLocationModalOpen(true)}
                className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-[#FBF5E4]"
              >
                <MapPin className="h-3 w-3 text-[#E5C76B]" />
                {t(selectedLocation?.name ?? panchangam.location.name, lang)}
              </button>
            </div>
            <PillBadge tone="gold">{lang === 'ta' ? 'பாரம்பரிய தமிழ் பஞ்சாங்கம்' : 'Traditional Tamil Panchangam'}</PillBadge>
          </div>

          <div className="relative z-10 mt-4 flex items-center justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <div className="text-xs font-semibold text-[#E5C76B]">
                {formattedEnglishDate} · {t(day.weekday, lang)}
              </div>
              <h1 className="font-serif text-3xl font-extrabold leading-tight text-white sm:text-4xl">
                {t(day.tamilMonth, lang)} {day.tamilDate}
              </h1>
              <div className="text-xs text-[#D5E6DE]">
                {t(day.paksha, lang)} · {t(panchangam.amritadiYoga, lang)}
              </div>
            </div>

            <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-[#C59B27] bg-[#FAF7F0] text-[#0F3D2E] shadow-lg">
              <span className="w-full bg-[#C59B27] py-0.5 text-center text-[10px] font-extrabold uppercase text-[#08241B]">
                {t(engMonthName, lang)}
              </span>
              <span className="mt-0.5 font-serif text-3xl font-extrabold leading-none tabular-nums">
                {day.day}
              </span>
              <span className="text-[10px] font-bold text-[#55645C] tabular-nums">{day.year}</span>
            </div>
          </div>

          <div className="relative z-10 mt-4 flex flex-wrap items-center gap-2 border-t border-white/15 pt-3.5">
            <MithraButton
              variant="gold"
              size="sm"
              onClick={() => {
                addSavedRecord({
                  type: 'saved_date',
                  title: `${t(day.tamilMonth, lang)} ${day.tamilDate} (${formattedEnglishDate})`,
                  date: activeDate,
                  notes:
                    specialEvents[0]?.label ||
                    `${lang === 'ta' ? 'நட்சத்திரம்' : 'Star'}: ${t(panchangam.nakshatra, lang)}`,
                });
              }}
            >
              <Bell className="h-3.5 w-3.5" />
              {lang === 'ta' ? 'நினைவூட்டல் அமை' : 'Remind Me'}
            </MithraButton>
            <button
              type="button"
              onClick={() =>
                toggleFavorite({
                  id: `fav-date-${activeDate}`,
                  kind: 'date',
                  titleTa: `${day.tamilMonth.ta} ${day.tamilDate} (${activeDate})`,
                  titleEn: `${day.tamilMonth.en} ${day.tamilDate} (${activeDate})`,
                  subtitleTa: specialEvents[0]?.label || `${panchangam.nakshatra.ta} · ${panchangam.tithi.ta}`,
                  subtitleEn: specialEvents[0]?.label || `${panchangam.nakshatra.en} · ${panchangam.tithi.en}`,
                  to: `/calendar/day/${activeDate}`,
                })
              }
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition active:scale-95 ${
                isDateFav
                  ? 'border-[#F4DA84] bg-[#F4DA84]/20 text-[#F4DA84]'
                  : 'border-white/25 bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${isDateFav ? 'fill-[#F4DA84] text-[#F4DA84]' : ''}`} />
              {lang === 'ta' ? (isDateFav ? 'சேமிக்கப்பட்டது' : 'சேமி') : isDateFav ? 'Saved' : 'Favorite'}
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#F4DA84]/40 bg-white/10 px-3 text-xs font-bold text-[#FAF7F0] transition hover:bg-white/20 active:scale-95"
            >
              <Share2 className="h-3.5 w-3.5 text-[#F4DA84]" />
              {lang === 'ta' ? 'பகிர்' : 'Share'}
            </button>
            <button
              type="button"
              onClick={() =>
                addSavedRecord({
                  type: 'saved_date',
                  title: `${t(day.tamilMonth, lang)} ${day.tamilDate} (${activeDate})`,
                  date: activeDate,
                  notes: `${t(panchangam.tithi, lang)} · ${t(panchangam.nakshatra, lang)}`,
                })
              }
              className="inline-flex h-[38px] items-center gap-1.5 rounded-xl border border-[#E5C76B]/45 bg-white/10 px-3.5 text-xs font-semibold text-[#FBF5E4] transition active:scale-95"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              {lang === 'ta' ? 'தேதியைச் சேமி' : 'Save Date'}
            </button>
          </div>
        </div>
      </MithraCard>

      {/* SPECIAL EVENTS, VRATHAMS, FESTIVALS & HOLIDAYS */}
      {(specialEvents.length > 0 || holidayDetails.length > 0) && (
        <MithraCard className="border-[#C59B27]/45 bg-[#FFFDF7] p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#C59B27]" />
            <h2 className="font-serif text-[16px] font-bold text-[#0F3D2E]">
              {lang === 'ta' ? 'இன்றைய சிறப்பு நிகழ்வுகள் & பண்டிகைகள்' : 'Special Events & Festivals'}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {specialEvents.map((ev, idx) => (
              <div
                key={`${ev.kind}-${idx}`}
                className="flex items-start gap-3 rounded-2xl border border-[#EAE3D2] bg-white p-3"
              >
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FAF7F0]">
                  <CalendarEventIcon kind={ev.kind} size={22} />
                </div>
                <div className="min-w-0">
                  <div className="font-serif text-sm font-bold text-[#0F3D2E]">{ev.label}</div>
                  {ev.detail && <p className="mt-0.5 text-xs text-[#55645C]">{ev.detail}</p>}
                </div>
              </div>
            ))}
            {holidayDetails.map((h) => (
              <div
                key={h.id}
                className="flex items-start gap-3 rounded-2xl border border-[#B91C1C]/20 bg-[#FEF2F2]/70 p-3"
              >
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white">
                  <CalendarEventIcon kind="festival" size={20} />
                </div>
                <div className="min-w-0">
                  <div className="font-serif text-sm font-bold text-[#991B1B]">{t(h.name, lang)}</div>
                  <div className="mt-0.5 text-xs font-semibold text-[#7F1D1D]">
                    {t(HOLIDAY_TYPE_FULL[h.type], lang)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </MithraCard>
      )}

      {/* CORE PANCHA ANGAS (All 5 Angas with Exact Ending Date/Time & Next Element) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: { ta: 'திதி', en: 'Tithi' },
            value: t(panchangam.tithi, lang),
            endText: formatIstTransitionTime(panchangam.tithi.endIso, activeDate, lang) || panchangam.tithi.endTime,
            nextVal: panchangam.nextTithi ? t(panchangam.nextTithi, lang) : '',
          },
          {
            label: { ta: 'நட்சத்திரம்', en: 'Nakshatra' },
            value: `${t(panchangam.nakshatra, lang)}${panchangam.nakshatra.pada ? (lang === 'ta' ? ` · பாதம் ${panchangam.nakshatra.pada}` : ` · Pada ${panchangam.nakshatra.pada}`) : ''}`,
            endText: formatIstTransitionTime(panchangam.nakshatra.endIso, activeDate, lang) || panchangam.nakshatra.endTime,
            nextVal: panchangam.nextNakshatra ? t(panchangam.nextNakshatra, lang) : '',
          },
          {
            label: { ta: 'யோகம்', en: 'Yoga' },
            value: t(panchangam.yoga, lang),
            endText: formatIstTransitionTime(panchangam.yoga.endIso, activeDate, lang) || panchangam.yoga.endTime,
            nextVal: panchangam.nextYoga ? t(panchangam.nextYoga, lang) : '',
          },
          {
            label: { ta: 'கரணம்', en: 'Karana' },
            value: t(panchangam.karana, lang),
            endText: formatIstTransitionTime(panchangam.karana.endIso, activeDate, lang) || panchangam.karana.endTime,
            nextVal: panchangam.nextKarana ? t(panchangam.nextKarana, lang) : '',
          },
        ].map((item, idx) => (
          <MithraCard key={idx} className="p-4 space-y-1">
            <div className="text-xs font-bold text-[#7A5B0B]">{t(item.label, lang)}</div>
            <div className="font-serif text-base font-bold text-[#0F3D2E]">{item.value}</div>
            {item.endText && (
              <div className="text-xs font-semibold text-[#55645C]">
                {lang === 'ta' ? 'முடிவு:' : 'Ends:'} {item.endText}
              </div>
            )}
            {item.nextVal && (
              <div className="text-[11.5px] font-semibold text-[#0F3D2E]">
                {lang === 'ta' ? 'அடுத்து:' : 'Next:'} {item.nextVal}
              </div>
            )}
          </MithraCard>
        ))}
      </div>

      {/* VISUAL SUNRISE / SUNSET & MOON ARC */}
      <MithraCard className="p-4 sm:p-5">
        <h2 className="mb-3 font-serif text-[16px] font-bold text-[#0F3D2E]">
          {lang === 'ta' ? 'சூரிய & சந்திர நேரங்கள்' : 'Sun & Moon Timings'}
        </h2>
        <SolarHorizonArc
          sunrise={panchangam.sunrise}
          sunset={panchangam.sunset}
          moonrise={panchangam.moonrise}
          moonset={panchangam.moonset}
          lang={lang}
        />
        {panchangam.astronomicalSupplement && (
          <p className="mt-2 text-[11px] font-medium text-[#5C6660]">
            {lang === 'ta'
              ? `சந்திர உதயம் / அஸ்தமனம்: ${panchangam.astronomicalSupplement.methodLabel.ta} (பஞ்சாங்கக் கணிதத்திலிருந்து தனிப்பட்டது)`
              : `Moonrise / Moonset: ${panchangam.astronomicalSupplement.methodLabel.en} (separate from Pure Vakya)`}
          </p>
        )}
      </MithraCard>

      {/* GOOD TIMINGS + GOWRI NALLA NERAM vs RAHU, YAMAGANDAM, GULIKAI */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <MithraCard className="border-[#0F3D2E]/20 bg-[#F4FBF7] p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#0F3D2E]" />
            <h2 className="font-serif text-[16px] font-bold text-[#0F3D2E]">
              {lang === 'ta' ? 'நல்ல நேரம் & கௌரி நல்ல நேரம்' : 'Good Timings & Gowri Nalla Neram'}
            </h2>
          </div>

          <div className="space-y-2 text-xs">
            <div className="rounded-2xl bg-white p-3.5 border border-[#0F3D2E]/15">
              <div className="font-bold text-[#0F3D2E]">{lang === 'ta' ? 'நல்ல நேரம்' : 'Nalla Neram'}</div>
              <div className="mt-1 flex flex-wrap justify-between gap-2 font-semibold tabular-nums text-[#15241E]">
                <span>{lang === 'ta' ? 'காலை:' : 'Morning:'} {panchangam.nallaNeramMorning}</span>
                <span>{lang === 'ta' ? 'மாலை:' : 'Evening:'} {panchangam.nallaNeramEvening}</span>
              </div>
            </div>

            <div className="rounded-2xl bg-[#FFFDF4] p-3.5 border border-[#C59B27]/40">
              <div className="font-bold text-[#7A5B0B]">
                {lang === 'ta' ? 'கௌரி நல்ல நேரம்' : 'Gowri Nalla Neram'}
              </div>
              <div className="mt-1 flex flex-wrap justify-between gap-2 font-semibold tabular-nums text-[#15241E]">
                <span>{lang === 'ta' ? 'காலை:' : 'Morning:'} {panchangam.gowriNallaNeramMorning}</span>
                <span>{lang === 'ta' ? 'மாலை:' : 'Evening:'} {panchangam.gowriNallaNeramEvening}</span>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-2xl bg-white px-3.5 py-2.5 border border-[#EAE3D2]">
              <span className="font-semibold text-[#0F3D2E]">{lang === 'ta' ? 'அபிஜித் முகூர்த்தம்' : 'Abhijit Muhurtham'}</span>
              <span className="font-bold tabular-nums text-[#0F3D2E]">{panchangam.abhijitMuhurtham}</span>
            </div>

            {panchangam.amirthaKalam && (
              <div className="flex items-center justify-between rounded-2xl bg-[#FFFDF4] px-3.5 py-2.5 border border-[#C59B27]/40">
                <span className="font-semibold text-[#7A5B0B]">{lang === 'ta' ? 'அமிர்த காலம்' : 'Amirtha Kalam'}</span>
                <span className="font-bold tabular-nums text-[#0F3D2E]">{panchangam.amirthaKalam}</span>
              </div>
            )}
          </div>
        </MithraCard>

        <MithraCard className="border-[#B91C1C]/20 bg-[#FFF8F8] p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-[#B91C1C]" />
            <h2 className="font-serif text-[16px] font-bold text-[#991B1B]">
              {lang === 'ta' ? 'ராகு காலம், எமகண்டம் & குளிகை' : 'Rahu Kalam, Yamagandam & Gulikai'}
            </h2>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between rounded-2xl bg-white px-3.5 py-3 border border-[#B91C1C]/20">
              <span className="font-bold text-[#991B1B]">{lang === 'ta' ? 'ராகு காலம்' : 'Rahu Kalam'}</span>
              <span className="font-bold tabular-nums text-[#991B1B]">{panchangam.rahuKalam}</span>
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-white px-3.5 py-3 border border-[#EAE3D2]">
              <span className="font-bold text-[#15241E]">{lang === 'ta' ? 'எமகண்டம்' : 'Yamagandam'}</span>
              <span className="font-semibold tabular-nums text-[#15241E]">{panchangam.yamagandam}</span>
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-white px-3.5 py-3 border border-[#EAE3D2]">
              <span className="font-bold text-[#15241E]">{lang === 'ta' ? 'குளிகை' : 'Gulikai'}</span>
              <span className="font-semibold tabular-nums text-[#15241E]">{panchangam.kuligai}</span>
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-white px-3.5 py-2.5 border border-[#EAE3D2]">
              <span className="font-semibold text-[#55645C]">{lang === 'ta' ? 'துர்முகூர்த்தம்' : 'Durmuhurtham'}</span>
              <span className="font-semibold tabular-nums text-[#55645C]">{panchangam.durmuhurtham}</span>
            </div>
          </div>
        </MithraCard>
      </div>

      {/* CHANDRASHTAMAM CARD (Affected Rasi, Nakshatras & Exact Period) */}
      <MithraCard className="border-[#C59B27]/40 bg-[#FFFDF7] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold uppercase tracking-wide text-[#7A5B0B]">
              {lang === 'ta' ? 'இன்றைய சந்திராஷ்டமம்' : "Today's Chandrashtamam"}
            </div>
            <div className="mt-1 font-serif text-base font-extrabold text-[#0F3D2E]">
              {t(panchangam.chandrashtamam.rasi, lang)}{' '}
              {t(panchangam.chandrashtamam.nakshatras, lang) && (
                <span className="text-sm font-semibold text-[#55645C]">
                  ({t(panchangam.chandrashtamam.nakshatras, lang)})
                </span>
              )}
            </div>
          </div>
          {(panchangam.chandrashtamam.endsAtIso || panchangam.chandrashtamam.endsAt) && (
            <PillBadge tone="gold">
              {lang === 'ta' ? 'முடிவு:' : 'Until:'}{' '}
              {formatIstTransitionTime(panchangam.chandrashtamam.endsAtIso, activeDate, lang) ||
                panchangam.chandrashtamam.endsAt}
            </PillBadge>
          )}
        </div>
      </MithraCard>

      {/* SECTION 1: DAILY GOCHARA CHART (Immediately below Rahu/Yamagandam/Gulikai) */}
      <MithraCard ornate className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Orbit className="h-5 w-5 text-[#C59B27]" />
            <div>
              <h2 className="font-serif text-[17px] font-bold text-[#0F3D2E]">
                {lang === 'ta' ? 'இன்றைய கிரக கோச்சாரம்' : "Today's Planetary Gochara"}
              </h2>
              <p className="text-xs text-[#55645C]">
                {lang === 'ta'
                  ? 'தென்னிந்திய 12 ராசி கட்டம் — சரிபார்க்கப்பட்ட கிரக நிலைகள் (சூரியன், சந்திரன், ராகு, கேது)'
                  : 'South Indian 12-house transit chart — Verified planetary positions (Sun, Moon, Rahu & Ketu)'}
              </p>
            </div>
          </div>
          <PillBadge tone="gold">{lang === 'ta' ? 'பாரம்பரிய முறை' : 'Traditional'}</PillBadge>
        </div>

        <DailyGocharaChart
          record={gocharaRecord}
          isLoading={dayBundle.isLoading}
          lang={lang}
          selectedDateLabel={formattedEnglishDate}
          tamilDateLabel={`${t(day.tamilMonth, lang)} ${day.tamilDate}`}
        />
      </MithraCard>

      {/* SECTION 2: DAILY 12 RASI PALAN (Immediately below Gochara Chart) */}
      <MithraCard className="p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Star className="h-5 w-5 text-[#C59B27]" />
            <div>
              <h2 className="font-serif text-[17px] font-bold text-[#0F3D2E]">
                {lang === 'ta' ? 'இன்றைய 12 ராசி பலன்கள்' : "Today's 12 Rasi Palan"}
              </h2>
              <p className="text-xs text-[#55645C]">
                {lang === 'ta'
                  ? 'விரிவான பலனைக் காண ராசியைத் தட்டவும்'
                  : 'Tap any Rasi to expand detailed daily guidance'}
              </p>
            </div>
          </div>
        </div>

        {!isViewingToday ? (
          <div className="rounded-2xl border border-[#C59B27]/40 bg-[#FFFDF7] p-5 text-center space-y-2">
            <p className="text-sm font-bold text-[#0F3D2E]">
              {lang === 'ta'
                ? 'தினசரி 12 ராசி பலன்கள் இன்றைய தேதிக்கு மட்டுமே பார்க்கக் கிடைக்கும்.'
                : "Daily 12 Rasi Palan predictions are available for today's date only."}
            </p>
            <Link
              to="/horoscope"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0F3D2E] px-4 py-1.5 text-xs font-bold text-[#F4DA84] transition hover:bg-[#14523E]"
            >
              {lang === 'ta' ? 'இன்றைய ராசி பலன் பார்க்க →' : "View Today's Rasi Palan →"}
            </Link>
          </div>
        ) : rasiPalanQuery.isLoading ? (
          <div className="space-y-2 animate-pulse">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-14 rounded-2xl bg-[#F3EFE2]" />
            ))}
          </div>
        ) : !rasiPalanQuery.data || !rasiPalanQuery.data.available ? (
          <div className="rounded-2xl border border-[#C59B27]/40 bg-[#FFFDF7] p-5 text-center text-sm font-bold text-[#0F3D2E]">
            {lang === 'ta'
              ? `${activeDate} தேதிக்கான வெளியிடப்பட்ட 12 ராசி பலன்கள் தற்போது கிடைக்கவில்லை.`
              : `Published 12 Rasi Palan predictions are currently unavailable for ${activeDate}.`}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {rasiPalanQuery.data.items.map((item) => {
              const rasi = RASIS.find((r) => r.code === item.rasiCode)!;
              const isOpen = expandedRasi === item.rasiCode;

              return (
                <div
                  key={item.rasiCode}
                  className={`overflow-hidden rounded-2xl border transition ${
                    isOpen ? 'border-[#0F3D2E] bg-[#FAF7F0]' : 'border-[#EAE3D2] bg-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedRasi(isOpen ? null : item.rasiCode)}
                    aria-expanded={isOpen}
                    className="flex min-h-[60px] w-full items-center justify-between gap-2.5 p-3 text-left transition active:scale-[0.99]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <RasiMedallion rasiCode={item.rasiCode} active={isOpen} size={38} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-serif text-[15px] font-bold text-[#0F3D2E]">
                            {t(rasi.name, lang)}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-[#55645C]">
                          {t(item.general, lang)}
                        </p>
                      </div>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-[#0F3D2E]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-[#7C8880]" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="space-y-2.5 border-t border-[#EAE3D2] bg-white p-3.5 text-xs">
                      <p className="leading-relaxed text-[#15241E]">{t(item.general, lang)}</p>
                      <div className="grid grid-cols-1 gap-2">
                        <div className="rounded-xl bg-[#FAF7F0] p-2.5">
                          <div className="font-bold text-[#0F3D2E]">
                            {lang === 'ta' ? 'தொழில் & நிதி' : 'Work & Finance'}
                          </div>
                          <div className="mt-0.5 text-[#55645C]">{t(item.workBusiness, lang)} · {t(item.finance, lang)}</div>
                        </div>
                        <div className="rounded-xl bg-[#FAF7F0] p-2.5">
                          <div className="font-bold text-[#0F3D2E]">
                            {lang === 'ta' ? 'குடும்பம் & நலம்' : 'Family & Health'}
                          </div>
                          <div className="mt-0.5 text-[#55645C]">{t(item.family, lang)} · {t(item.health, lang)}</div>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <PillBadge tone="gold">
                          {lang === 'ta' ? 'அதிர்ஷ்ட எண்:' : 'Lucky #:'} {item.luckyNumber}
                        </PillBadge>
                        <PillBadge tone="green">{t(item.luckyColour, lang)}</PillBadge>
                      </div>
                      <div className="rounded-xl bg-[#EAF3EE] p-2.5 text-[#0F3D2E]">
                        <b>{lang === 'ta' ? 'வழிபாடு:' : 'Remedy:'}</b> {t(item.remedy, lang)}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </MithraCard>

      {/* Special Astronomical Transitions */}
      {(panchangam.tamilMonthChange || panchangam.ayanaChange || panchangam.eclipseInfo) && (
        <MithraCard className="p-4 text-xs space-y-2">
          <div className="font-serif text-sm font-bold text-[#0F3D2E]">
            {lang === 'ta' ? 'சிறப்பு வானியல் குறிப்புகள்' : 'Astronomical Highlights'}
          </div>
          <div className="flex flex-wrap gap-2">
            {panchangam.tamilMonthChange && (
              <CalendarEventBadge kind="festival" lang={lang} customLabel={t(panchangam.tamilMonthChange, lang)} />
            )}
            {panchangam.ayanaChange && (
              <CalendarEventBadge kind="muhurtham" lang={lang} customLabel={t(panchangam.ayanaChange, lang)} />
            )}
            {panchangam.eclipseInfo && (
              <CalendarEventBadge kind="amavasai" lang={lang} customLabel={t(panchangam.eclipseInfo, lang)} />
            )}
          </div>
        </MithraCard>
      )}

      {/* Safe Non-Intrusive Below-Content Ads */}
      <MithraLocalAdSlot
        webPlacementKey="mithra_web_daily_bottom"
        androidPlacementKey="mithra_app_daily_bottom"
      />
      <AdSensePlacement slotKey="web_daily_calendar" />
      <AdMobBanner slotKey="android_daily_banner" />
    </div>
  );
}
