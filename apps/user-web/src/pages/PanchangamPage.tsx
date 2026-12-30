import React, { useEffect, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Leaf,
  MapPin,
  Moon,
  Orbit,
  Scale,
  Share2,
  Star,
  Sun,
} from 'lucide-react';
import {
  formatIsoDate,
  getLocalTodayInfo,
  resolveIndiaLocationById,
  t,
} from '@mithra/shared-utils';
import { DailyGocharaChart, GoldenLotusDivider } from '@mithra/ui';
import type { RasiCode } from '@mithra/types';
import { useUserStore } from '../store/useUserStore';
import { AdSensePlacement, MithraLocalAdSlot } from '../components/ads';
import { useCalendarDayBundle } from '../lib/calendarQueries';
import {
  buildChandrashtamamNarrative,
  buildConstantOrTransitionNarrative,
  buildKaranaNarrative,
  buildTransitionNarrative,
} from '../lib/panchangamNarrative';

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

function isValidIsoDate(val: string | null): val is string {
  if (!val || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function shiftUtcDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return formatIsoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

function TempleWatermarkSvg({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 96" fill="none" aria-hidden="true" className={className}>
      <g fill="#D4AF37">
        <rect x="8" y="76" width="64" height="20" rx="1" />
        <rect x="33" y="80" width="14" height="16" fill="#FAF0D7" />
        <polygon points="13,76 67,76 62,60 18,60" />
        <polygon points="18,60 62,60 57,46 23,46" />
        <polygon points="23,46 57,46 52,33 28,33" />
        <polygon points="28,33 52,33 48,22 32,22" />
        <path d="M31 22C34 14 46 14 49 22H31Z" />
        <circle cx="35" cy="13" r="1.8" />
        <circle cx="40" cy="10.5" r="2.2" />
        <circle cx="45" cy="13" r="1.8" />
      </g>
    </svg>
  );
}

function SunriseSmallSvg() {
  return (
    <svg width="22" height="18" viewBox="0 0 26 20" fill="none" aria-hidden="true" className="shrink-0">
      <path d="M13 2V5M6 6L8 8M20 6L18 8M2 14H24" stroke="#D97706" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M7.5 14A5.5 5.5 0 0 1 18.5 14" fill="#F59E0B" />
      <path d="M6 17.5H20" stroke="#D4AF37" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function SunsetSmallSvg() {
  return (
    <svg width="22" height="18" viewBox="0 0 26 20" fill="none" aria-hidden="true" className="shrink-0">
      <path d="M13 3V6M6 7L8 9M20 7L18 9M2 14H24" stroke="#C2410C" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M7.5 14A5.5 5.5 0 0 1 18.5 14" fill="#EA580C" />
      <path d="M7 17.5H19" stroke="#D4AF37" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function LotusSmallSvg() {
  return (
    <svg width="26" height="20" viewBox="0 0 32 22" fill="none" aria-hidden="true" className="shrink-0">
      <path d="M16 2C18.5 7 19 11.5 16 17C13 11.5 13.5 7 16 2Z" fill="#F59E0B" />
      <path d="M16 17C10.5 14.5 7.5 10.5 7.5 6.5C12.5 8 15 12 16 17Z" fill="#FB923C" />
      <path d="M16 17C21.5 14.5 24.5 10.5 24.5 6.5C19.5 8 17 12 16 17Z" fill="#FB923C" />
      <path d="M16 18.5C9 18 4 15 2.5 12C8 12.5 12.5 14.5 16 18.5Z" fill="#EA580C" />
      <path d="M16 18.5C23 18 28 15 29.5 12C24 12.5 19.5 14.5 16 18.5Z" fill="#EA580C" />
    </svg>
  );
}

export function PanchangamPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    lang,
    locationId,
    selectedLocation,
    selectedDate,
    setSelectedDate,
    setLocationModalOpen,
    addSavedRecord,
    showToast,
    panchangamOverrides,
  } = useUserStore();

  const paramDate = searchParams.get('date');
  const activeDate = isValidIsoDate(paramDate) ? paramDate : selectedDate;

  // Synchronize URL ?date= parameter into shared selectedDate without ever resetting to today
  useEffect(() => {
    if (isValidIsoDate(paramDate) && paramDate !== selectedDate) {
      setSelectedDate(paramDate);
    }
  }, [paramDate, selectedDate, setSelectedDate]);

  const handleSelectDate = (nextDate: string) => {
    setSelectedDate(nextDate);
    setSearchParams({ date: nextDate }, { replace: true });
  };

  const localToday = useMemo(() => getLocalTodayInfo(), []);
  const dayBundle = useCalendarDayBundle(activeDate, locationId);

  const [activeY, activeM, activeD] = useMemo(() => {
    const [y, m, d] = activeDate.split('-').map(Number);
    return [y || localToday.year, m || localToday.month, d || localToday.day];
  }, [activeDate, localToday]);

  const day = dayBundle.data?.calendarDay ?? null;
  const p = useMemo(() => {
    const base = dayBundle.data?.panchangam ?? null;
    if (!base) return null;
    const override = panchangamOverrides[`${activeDate}::${locationId}`];
    return override ? { ...base, ...override } : base;
  }, [dayBundle.data?.panchangam, activeDate, locationId, panchangamOverrides]);

  const gocharaRecord = dayBundle.data?.gochara;
  const locationInfo = useMemo(
    () => selectedLocation || resolveIndiaLocationById(locationId),
    [selectedLocation, locationId]
  );

  const moonRasiCode: RasiCode | undefined = useMemo(() => {
    const moPos = gocharaRecord?.positions.find((pos) => pos.planet === 'MO');
    return moPos?.rasiCode;
  }, [gocharaRecord]);

  const engMonth = ENGLISH_MONTHS_TA[(day?.month ?? activeM) - 1] ?? ENGLISH_MONTHS_TA[0];
  const englishDateLabel =
    lang === 'ta'
      ? `${day?.day ?? activeD} ${engMonth.ta} ${day?.year ?? activeY}`
      : `${day?.day ?? activeD} ${engMonth.en} ${day?.year ?? activeY}`;
  const tamilDateWeekdayLabel = p ? `${t(p.tamilDateLabel, lang)} – ${t(p.weekday, lang)}` : '';

  // Build "இன்றைய விசேஷங்கள்" bullet list from actual day + Panchangam data
  const specialsList = useMemo(() => {
    if (!day || !p) return [];
    const list: string[] = [];
    day.festivals.forEach((f) => list.push(t(f, lang)));
    if (day.isPournami) list.push(lang === 'ta' ? 'பௌர்ணமி விரதம் & வழிபாடு' : 'Pournami Vratham & Worship');
    if (day.isAmavasai) list.push(lang === 'ta' ? 'அமாவாசை விரதம்' : 'Amavasai Observance');
    if (day.isEkadashi) list.push(lang === 'ta' ? 'ஏகாதசி விரதம்' : 'Ekadashi Vratham');
    if (day.isPradosham) list.push(lang === 'ta' ? 'மாலை 04:30 – 06:00 பிரதோஷம்' : 'Evening Pradosham Worship');
    if (day.isSashti) list.push(lang === 'ta' ? 'சஷ்டி விரதம்' : 'Sashti Vratham');
    if (day.isMuhurtham) list.push(lang === 'ta' ? 'சுப முகூர்த்த தினம்' : 'Subha Muhurtham Day');
    list.push(
      lang === 'ta'
        ? `${p.nakshatra.ta} நட்சத்திர விசேஷம்`
        : `${p.nakshatra.en} Nakshatra Observance`
    );
    if (list.length < 3) {
      list.push(
        lang === 'ta'
          ? `${p.amritadiYoga.ta} · ${p.tamilYear.ta}`
          : `${p.amritadiYoga.en} · ${p.tamilYear.en}`
      );
    }
    return list.slice(0, 3);
  }, [day, p, lang]);

  const sharePanchangam = () => {
    if (!p) return;
    const summary = `Vaishyu Panchangam (${p.date}, ${t(p.location.name, lang)}): ${t(p.tamilDateLabel, lang)} | Tithi: ${t(p.tithi, lang)} | Star: ${t(p.nakshatra, lang)} | Nalla Neram: ${p.nallaNeramMorning} | Rahu: ${p.rahuKalam}`;
    if (navigator.clipboard) navigator.clipboard.writeText(summary).catch(() => {});
    showToast(lang === 'ta' ? 'பஞ்சாங்க விவரம் நகலெடுக்கப்பட்டது!' : 'Panchangam copied for sharing!');
  };

  const handleAddReminder = () => {
    if (!p) return;
    addSavedRecord({
      type: 'saved_date',
      title: `${t(p.tamilDateLabel, lang)} — ${t(p.nakshatra, lang)}`,
      date: p.date,
      notes: `${lang === 'ta' ? 'நல்ல நேரம்' : 'Nalla Neram'}: ${p.nallaNeramMorning}`,
    });
  };

  return (
    <div className="mx-auto max-w-2xl space-y-3.5 pb-4">
      {/* ====================================================================
          TOP ORNATE DATE STEPPER + இன்றைய பஞ்சாங்கம் BANNER
         ==================================================================== */}
      <section className="relative overflow-hidden rounded-2xl border border-[#E5D4A6] bg-gradient-to-b from-[#FFFDF6] via-[#FBF4E0] to-[#F7ECD0] px-3 py-4 text-center shadow-xs sm:px-5">
        {/* Subtle Left & Right Temple Watermarks (Matches Reference Image) */}
        <TempleWatermarkSvg className="pointer-events-none absolute -left-2 bottom-0 h-24 w-20 opacity-25" />
        <TempleWatermarkSvg className="pointer-events-none absolute -right-2 bottom-0 h-24 w-20 opacity-25" />

        <div className="relative z-10 space-y-2.5">
          {/* Top Row: Back to Calendar + Location Pill + Engine Source Badge */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => navigate(`/calendar?year=${day?.year ?? activeY}&month=${day?.month ?? activeM}`)}
                className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/70 bg-[#FFFDF5] px-2.5 py-1 text-[11px] font-bold text-[#073623] shadow-2xs transition hover:border-[#C59B27] active:scale-95"
              >
                <ArrowLeft className="h-3 w-3 shrink-0" />
                <span>{lang === 'ta' ? 'காலண்டர்' : 'Calendar'}</span>
              </button>
              <button
                type="button"
                onClick={() => setLocationModalOpen(true)}
                className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/70 bg-[#073623] px-3 py-1 text-[11px] font-bold text-[#F4DA84] shadow-xs transition active:scale-95"
              >
                <MapPin className="h-3 w-3 shrink-0" />
                <span>{t(p?.location.name ?? locationInfo.name, lang)}</span>
              </button>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#0F3D2E]/25 bg-[#E6F2ED] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#073623]">
              {p?.calculationMethod === 'Thirukanitham'
                ? lang === 'ta' ? 'திருக்கணிதம் · DE440s' : 'Thirukanitham · DE440s'
                : lang === 'ta' ? 'பாரம்பரிய தமிழ் பஞ்சாங்கம்' : 'Traditional Tamil Panchangam'}
            </span>
          </div>

          {/* Row 1: < | இன்று | > */}
          <div className="flex items-center justify-between gap-2 px-1">
            <button
              type="button"
              onClick={() => handleSelectDate(shiftUtcDate(activeDate, -1))}
              aria-label="Previous Day"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#D4AF37] bg-[#073623] text-[#F4DA84] shadow transition hover:bg-[#0B4A31] active:scale-95"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => handleSelectDate(localToday.isoDate)}
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full border-2 border-[#D4AF37] bg-gradient-to-b from-[#0C4A31] to-[#062C1D] px-6 py-1.5 font-serif text-base font-extrabold text-white shadow-md transition hover:brightness-110 active:scale-95"
            >
              <CalendarDays className="h-4 w-4 text-[#F4DA84]" />
              <span>{lang === 'ta' ? 'இன்று' : 'Today'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectDate(shiftUtcDate(activeDate, 1))}
              aria-label="Next Day"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#D4AF37] bg-[#073623] text-[#F4DA84] shadow transition hover:bg-[#0B4A31] active:scale-95"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          {/* Row 2: Ornate Deep Emerald Title Pill */}
          <div className="mx-auto inline-flex items-center justify-center rounded-full border-2 border-[#D4AF37] bg-[#073623] px-7 py-1.5 shadow-md">
            <h1 className="font-serif text-lg font-extrabold text-[#F6DC84] sm:text-xl">
              {lang === 'ta' ? 'இன்றைய பஞ்சாங்கம்' : "Today's Panchangam"}
            </h1>
          </div>

          {/* Row 3: English Date */}
          <div className="font-serif text-base font-extrabold text-[#073623] sm:text-lg">
            {englishDateLabel}
          </div>

          {/* Row 4: Prominent Dynamic Tamil Month & Date – Tamil Weekday */}
          {p && (
            <div className="mx-auto inline-flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#073623] px-4 py-1.5 font-serif text-sm font-extrabold text-[#F6DC84] shadow-xs sm:text-[15px]">
              <span>{tamilDateWeekdayLabel}</span>
            </div>
          )}

          <GoldenLotusDivider className="max-w-[260px]" />

          {/* Row 5: Tamil Year • Paksha Pill */}
          {p && (
            <div className="mx-auto inline-flex items-center justify-center rounded-full border border-[#DFC06B] bg-[#FFFDF5] px-5 py-1 text-xs font-extrabold text-[#073623] shadow-2xs sm:text-[13px]">
              {t(p.tamilYear, lang)} · {t(p.paksha, lang)}
            </div>
          )}
        </div>
      </section>

      {dayBundle.isLoading ? (
        <div className="animate-pulse space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl border border-[#E5D4A6] bg-[#FAF4E3]" />
          ))}
        </div>
      ) : !p || !day ? (
        <section className="rounded-2xl border-2 border-[#D4AF37] bg-[#FFFDF5] p-6 text-center shadow-xs">
          <AlertCircle className="mx-auto h-9 w-9 text-[#B45309]" />
          <h2 className="mt-2 font-serif text-base font-extrabold text-[#073623]">
            {dayBundle.isError
              ? lang === 'ta'
                ? 'பஞ்சாங்க கணக்கீடு பிழை ஏற்பட்டது'
                : 'Panchangam calculation error'
              : dayBundle.data?.unavailableMessage
                ? t(dayBundle.data.unavailableMessage, lang)
                : lang === 'ta'
                  ? 'இந்த தேதிக்கான பஞ்சாங்கத் தகவல்கள் தற்போது கிடைக்கவில்லை'
                  : 'Validated Panchangam data is currently unavailable for this date'}
          </h2>
          <p className="mt-1 text-xs text-[#55645C]">
            {dayBundle.isError && dayBundle.error instanceof Error
              ? `${t(locationInfo.name, lang)} (${locationInfo.lat.toFixed(4)}°N, ${locationInfo.lon.toFixed(4)}°E): ${dayBundle.error.message}`
              : lang === 'ta'
                ? `${activeDate} · ${t(locationInfo.name, lang)} (${locationInfo.lat.toFixed(2)}°N, ${locationInfo.lon.toFixed(2)}°E)`
                : `${activeDate} · ${t(locationInfo.name, lang)} (${locationInfo.lat.toFixed(2)}°N, ${locationInfo.lon.toFixed(2)}°E)`}
          </p>
        </section>
      ) : (
      <>

      {/* ====================================================================
          SECTION 1: சூரியன் & சந்திரன்
         ==================================================================== */}
      <section className="overflow-hidden rounded-2xl border-[1.5px] border-[#D4AF37] bg-[#FFFDF5] shadow-xs">
        <div className="flex items-center justify-center gap-2 bg-[#073623] px-4 py-2 text-[#F6DC84]">
          <Sun className="h-4 w-4 fill-[#F6DC84]" />
          <h2 className="font-serif text-[14.5px] font-extrabold sm:text-[15.5px]">
            {lang === 'ta' ? 'சூரியன் & சந்திரன்' : 'Sun & Moon Timings'}
          </h2>
        </div>

        <div className="grid grid-cols-2 divide-x divide-[#EAD499] px-2 py-2.5 text-[11.5px] sm:px-4 sm:text-[13px]">
          <div className="space-y-2 pr-2 sm:pr-3">
            <div className="flex items-center justify-between gap-1">
              <span className="flex items-center gap-1.5 font-bold text-[#15241E]">
                <SunriseSmallSvg />
                <span>{lang === 'ta' ? 'சூரிய உதயம்' : 'Sunrise'}</span>
              </span>
              <span className="font-extrabold tabular-nums text-[#073623]">: {p.sunrise}</span>
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="flex items-center gap-1.5 font-bold text-[#15241E]">
                <SunsetSmallSvg />
                <span>{lang === 'ta' ? 'சூரிய அஸ்தமனம்' : 'Sunset'}</span>
              </span>
              <span className="font-extrabold tabular-nums text-[#073623]">: {p.sunset}</span>
            </div>
          </div>

          <div className="space-y-2 pl-2 sm:pl-3">
            <div className="flex items-center justify-between gap-1">
              <span className="flex items-center gap-1.5 font-bold text-[#15241E]">
                <Moon className="h-4 w-4 shrink-0 fill-[#1E293B] text-[#1E293B]" />
                <span>{lang === 'ta' ? 'சந்திர உதயம்' : 'Moonrise'}</span>
              </span>
              <span className="font-extrabold tabular-nums text-[#073623]">: {p.moonrise}</span>
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="flex items-center gap-1.5 font-bold text-[#15241E]">
                <Moon className="h-4 w-4 shrink-0 text-[#475569]" />
                <span>{lang === 'ta' ? 'சந்திர அஸ்தமனம்' : 'Moonset'}</span>
              </span>
              <span className="font-extrabold tabular-nums text-[#073623]">: {p.moonset}</span>
            </div>
            {p.astronomicalSupplement && (
              <div className="text-right text-[9.5px] font-semibold text-[#5C6660]">
                {lang === 'ta'
                  ? `(${p.astronomicalSupplement.methodLabel.ta})`
                  : `(${p.astronomicalSupplement.methodLabel.en})`}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ====================================================================
          SECTION 2: பஞ்சாங்கம் (CLEAN 2×4 DETAILED ALMANAC GRID — ZERO TRUNCATION)
         ==================================================================== */}
      <section className="overflow-hidden rounded-2xl border-[1.5px] border-[#D4AF37] bg-[#FFFDF5] shadow-xs">
        <div className="flex items-center justify-center gap-2 bg-[#073623] px-4 py-2 text-[#F6DC84]">
          <span className="font-serif text-base font-extrabold leading-none">ॐ</span>
          <h2 className="font-serif text-[14.5px] font-extrabold sm:text-[15.5px]">
            {lang === 'ta' ? 'பஞ்சாங்கம்' : 'Daily Panchangam'}
          </h2>
        </div>

        <div className="grid grid-cols-2 divide-x divide-[#EAD499]">
          {[
            {
              title: { ta: 'திதி', en: 'Tithi' },
              body: buildTransitionNarrative(
                p.tithi,
                p.nextTithi,
                p.tithi.endIso,
                activeDate,
                lang,
                { shortTithi: true }
              ),
              highlight: false,
            },
            {
              title: { ta: 'நட்சத்திரம்', en: 'Nakshatra' },
              body: `${buildTransitionNarrative(
                p.nakshatra,
                p.nextNakshatra,
                p.nakshatra.endIso,
                activeDate,
                lang
              )}${p.nakshatra.pada ? (lang === 'ta' ? ` (பாதம் ${p.nakshatra.pada})` : ` (Pada ${p.nakshatra.pada})`) : ''}`,
              highlight: false,
            },
            {
              title: { ta: 'நாமயோகம்', en: 'Namayogam' },
              body: buildTransitionNarrative(
                p.yoga,
                p.nextYoga,
                p.yoga.endIso,
                activeDate,
                lang
              ),
              highlight: false,
            },
            {
              title: { ta: 'அமிர்தாதி யோகம்', en: 'Amritadi Yogam' },
              body: buildConstantOrTransitionNarrative(
                p.amritadiYoga,
                p.nextAmritadiYoga,
                p.amritadiYogaEndIso ?? p.nakshatra.endIso,
                activeDate,
                lang
              ),
              highlight: false,
            },
            {
              title: { ta: 'கரணம்', en: 'Karanam' },
              body: buildKaranaNarrative(p, activeDate, lang),
              highlight: false,
            },
            {
              title: { ta: 'சந்திராஷ்டமம்', en: 'Chandrashtamam' },
              body: buildChandrashtamamNarrative(p, activeDate, lang),
              highlight: true,
            },
            {
              title: { ta: 'நேத்திரம்', en: 'Nethiram' },
              body: buildConstantOrTransitionNarrative(
                p.nethiram,
                p.nextNethiram,
                p.nakshatra.endIso,
                activeDate,
                lang
              ),
              highlight: false,
            },
            {
              title: { ta: 'ஜீவன்', en: 'Jeevan' },
              body: buildConstantOrTransitionNarrative(
                p.jeevan,
                p.nextJeevan,
                p.tithi.endIso,
                activeDate,
                lang
              ),
              highlight: false,
            },
          ].map((cell, idx) => (
            <div
              key={idx}
              className={`flex flex-col items-center justify-center border-b border-[#EAD499] px-2.5 py-3 text-center sm:px-4 sm:py-3.5 ${
                idx >= 6 ? 'border-b-0' : ''
              } ${cell.highlight ? 'bg-[#FFF7F5]' : 'bg-[#FFFDF5]'}`}
            >
              <div
                className={`font-serif text-[13px] font-extrabold sm:text-[14.5px] ${
                  cell.highlight ? 'text-[#991B1B]' : 'text-[#9A6B06]'
                }`}
              >
                {t(cell.title, lang)}
              </div>
              <p
                className={`mt-1.5 text-[12px] font-bold leading-[1.5] sm:text-[13.5px] ${
                  cell.highlight ? 'text-[#7F1D1D]' : 'text-[#15241E]'
                }`}
              >
                {cell.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ====================================================================
          SECTION 3: யோகங்கள் & ராசிகள்
         ==================================================================== */}
      <section className="overflow-hidden rounded-2xl border-[1.5px] border-[#D4AF37] bg-[#FFFDF5] shadow-xs">
        <div className="flex items-center justify-center gap-2 bg-[#073623] px-4 py-2 text-[#F6DC84]">
          <Star className="h-4 w-4 fill-[#F6DC84]" />
          <h2 className="font-serif text-[14.5px] font-extrabold sm:text-[15.5px]">
            {lang === 'ta' ? 'யோகங்கள் & ராசிகள்' : 'Yogas & Planetary Signs'}
          </h2>
        </div>

        <div className="grid grid-cols-3 divide-x divide-[#EAD499] px-1.5 py-2.5 text-center sm:px-3">
          <div className="flex min-w-0 flex-col items-center justify-center gap-1 px-1">
            <LotusSmallSvg />
            <div className="text-[11px] font-extrabold leading-snug text-[#073623] sm:text-xs">
              {t(p.amritadiYoga, lang)}
            </div>
          </div>

          <div className="flex min-w-0 flex-col items-center justify-center gap-1 px-1">
            <Sun className="h-5 w-5 fill-[#F59E0B] text-[#D97706]" />
            <div className="text-[10.5px] font-bold text-[#5C6B63]">
              {lang === 'ta' ? 'சூரிய ராசி' : 'Sun Rasi'}
            </div>
            <div className="font-serif text-xs font-extrabold text-[#073623] sm:text-[13px]">
              {t(p.sunRasi, lang)}
            </div>
          </div>

          <div className="flex min-w-0 flex-col items-center justify-center gap-1 px-1">
            <Moon className="h-5 w-5 fill-[#1E293B] text-[#1E293B]" />
            <div className="text-[10.5px] font-bold text-[#5C6B63]">
              {lang === 'ta' ? 'சந்திர ராசி' : 'Moon Rasi'}
            </div>
            <div className="font-serif text-xs font-extrabold text-[#073623] sm:text-[13px]">
              {t(p.moonRasi, lang)}
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          SECTION 4: சுப நேரங்கள் (AUSPICIOUS TIMINGS + GOWRI PANCHANGAM LINK)
         ==================================================================== */}
      <section className="overflow-hidden rounded-2xl border-[1.5px] border-[#D4AF37] bg-[#FFFDF5] shadow-xs">
        <div className="flex items-center justify-between gap-2 bg-[#073623] px-4 py-2 text-[#F6DC84]">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            <h2 className="font-serif text-[14.5px] font-extrabold sm:text-[15.5px]">
              {lang === 'ta' ? 'சுப நேரங்கள்' : 'Auspicious Timings'}
            </h2>
          </div>
          <Link
            to={`/good-times?date=${activeDate}`}
            className="rounded-full border border-[#F6DC84]/60 bg-white/10 px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#F6DC84] hover:bg-white/20"
          >
            {lang === 'ta' ? '16 கௌரி பஞ்சாங்கம் →' : '16-Slot Gowri →'}
          </Link>
        </div>

        <div className="divide-y divide-[#F0E3BC] px-3 py-1.5 text-[12px] sm:px-4 sm:text-[13px]">
          {[
            { lbl: { ta: 'நல்ல நேரம் – காலை', en: 'Nalla Neram – AM' }, val: p.nallaNeramMorning },
            { lbl: { ta: 'நல்ல நேரம் – மாலை', en: 'Nalla Neram – PM' }, val: p.nallaNeramEvening },
            { lbl: { ta: 'கௌரி நல்ல நேரம் – காலை', en: 'Gowri Nalla Neram – AM' }, val: p.gowriNallaNeramMorning },
            { lbl: { ta: 'கௌரி நல்ல நேரம் – மாலை', en: 'Gowri Nalla Neram – PM' }, val: p.gowriNallaNeramEvening },
            { lbl: { ta: 'அபிஜித் முகூர்த்தம்', en: 'Abhijit Muhurtham' }, val: p.abhijitMuhurtham },
            ...(p.amirthaKalam
              ? [{ lbl: { ta: 'அமிர்த காலம்', en: 'Amirtha Kalam' }, val: p.amirthaKalam }]
              : []),
          ].map((row, idx) => (
            <div key={idx} className="flex items-center justify-between gap-2 py-2">
              <span className="flex min-w-0 items-center gap-2 font-bold text-[#15241E]">
                <CheckCircle2 className="h-4 w-4 shrink-0 fill-[#15803D] text-white" />
                <span className="truncate">{t(row.lbl, lang)}</span>
              </span>
              <span className="shrink-0 font-extrabold tabular-nums text-[#073623]">
                : {row.val}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* ====================================================================
          SECTION 5: தவிர்க்க வேண்டிய நேரங்கள் (CRIMSON HEADER + SOFT BLUSH)
         ==================================================================== */}
      <section className="overflow-hidden rounded-2xl border-[1.5px] border-[#DC886E] bg-[#FFF2EB] shadow-xs">
        <div className="flex items-center justify-center gap-2 bg-gradient-to-r from-[#991B1B] via-[#B91C1C] to-[#991B1B] px-4 py-2 text-white">
          <Ban className="h-4 w-4" />
          <h2 className="font-serif text-[14.5px] font-extrabold sm:text-[15.5px]">
            {lang === 'ta' ? 'தவிர்க்க வேண்டிய நேரங்கள்' : 'Inauspicious / Caution Timings'}
          </h2>
        </div>

        <div className="divide-y divide-[#F3CFC0] px-3 py-1.5 text-[12px] sm:px-4 sm:text-[13px]">
          {[
            { lbl: { ta: 'ராகு காலம்', en: 'Rahu Kalam' }, val: p.rahuKalam },
            { lbl: { ta: 'எமகண்டம் (பகல்)', en: 'Yamagandam (Day)' }, val: p.yamagandam },
            ...(p.yamagandamNight
              ? [{ lbl: { ta: 'எமகண்டம் (இரவு)', en: 'Yamagandam (Night)' }, val: p.yamagandamNight }]
              : []),
            { lbl: { ta: 'குளிகை', en: 'Kuligai' }, val: p.kuligai },
            { lbl: { ta: 'துர்முகூர்த்தம்', en: 'Durmuhurtham' }, val: p.durmuhurtham },
          ].map((row, idx) => (
            <div key={idx} className="grid grid-cols-12 items-center gap-2 py-2">
              <div className="col-span-6 flex min-w-0 items-center gap-2 font-bold text-[#7F1D1D]">
                <AlertCircle className="h-4 w-4 shrink-0 fill-[#DC2626] text-white" />
                <span className="truncate">{t(row.lbl, lang)}</span>
              </div>
              <div className="col-span-6 border-l border-[#EAB8A6] pl-2.5 font-extrabold tabular-nums text-[#7F1D1D]">
                : {row.val}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ====================================================================
          SECTION 6: தமிழ் தினசரி பஞ்சாங்க விவரம் (சூலம், பரிகாரம், நோக்கு, அயனம், ருது)
         ==================================================================== */}
      {(p.soolam || p.nokkuNaal || p.ayanam) && (
        <section className="overflow-hidden rounded-2xl border-[1.5px] border-[#D4AF37] bg-[#FFFDF5] shadow-xs">
          <div className="flex items-center justify-center gap-2 bg-[#073623] px-4 py-2 text-[#F6DC84]">
            <CalendarDays className="h-4 w-4" />
            <h2 className="font-serif text-[14.5px] font-extrabold sm:text-[15.5px]">
              {lang === 'ta' ? 'தமிழ் தினசரி குறிப்புகள்' : 'Tamil Daily Almanac Details'}
            </h2>
          </div>

          <div className="grid grid-cols-2 divide-x divide-y divide-[#EAD499] text-center text-xs sm:grid-cols-3">
            {p.soolam && (
              <div className="p-2.5">
                <div className="text-[10.5px] font-bold text-[#5C6B63]">{lang === 'ta' ? 'சூலம்' : 'Soolam'}</div>
                <div className="mt-0.5 font-serif text-xs font-extrabold text-[#991B1B] sm:text-[13px]">{t(p.soolam, lang)}</div>
              </div>
            )}
            {p.parigaram && (
              <div className="p-2.5">
                <div className="text-[10.5px] font-bold text-[#5C6B63]">{lang === 'ta' ? 'பரிகாரம்' : 'Parigaram'}</div>
                <div className="mt-0.5 font-serif text-xs font-extrabold text-[#073623] sm:text-[13px]">{t(p.parigaram, lang)}</div>
              </div>
            )}
            {p.nokkuNaal && (
              <div className="p-2.5">
                <div className="text-[10.5px] font-bold text-[#5C6B63]">{lang === 'ta' ? 'நோக்கு நாள்' : 'Nokku Naal'}</div>
                <div className="mt-0.5 font-serif text-xs font-extrabold text-[#073623] sm:text-[13px]">{t(p.nokkuNaal, lang)}</div>
              </div>
            )}
            {p.ayanam && (
              <div className="p-2.5">
                <div className="text-[10.5px] font-bold text-[#5C6B63]">{lang === 'ta' ? 'அயனம்' : 'Ayanam'}</div>
                <div className="mt-0.5 font-serif text-xs font-extrabold text-[#073623] sm:text-[13px]">{t(p.ayanam, lang)}</div>
              </div>
            )}
            {p.rithu && (
              <div className="p-2.5">
                <div className="text-[10.5px] font-bold text-[#5C6B63]">{lang === 'ta' ? 'ருது' : 'Rithu'}</div>
                <div className="mt-0.5 font-serif text-xs font-extrabold text-[#073623] sm:text-[13px]">{t(p.rithu, lang)}</div>
              </div>
            )}
            {p.paruvam && (
              <div className="p-2.5">
                <div className="text-[10.5px] font-bold text-[#5C6B63]">{lang === 'ta' ? 'பருவம்' : 'Season'}</div>
                <div className="mt-0.5 font-serif text-xs font-extrabold text-[#073623] sm:text-[13px]">{t(p.paruvam, lang)}</div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ====================================================================
          SECTION 7: இன்றைய சந்திராஷ்டமம்
         ==================================================================== */}
      <section className="overflow-hidden rounded-2xl border-[1.5px] border-[#D4AF37] bg-[#FFFDF5] shadow-xs">
        <div className="flex items-center justify-center gap-2 bg-[#073623] px-4 py-2 text-[#F6DC84]">
          <Moon className="h-4 w-4 fill-[#F6DC84]" />
          <h2 className="font-serif text-[14.5px] font-extrabold sm:text-[15.5px]">
            {lang === 'ta' ? 'இன்றைய சந்திராஷ்டமம்' : "Today's Chandrashtamam"}
          </h2>
        </div>

        <div className="flex items-start gap-3 px-4 py-3 text-xs sm:text-[13.5px]">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#DFC06B] bg-[#FBF4DF] text-[#92400E]">
            <Scale className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-extrabold leading-snug text-[#991B1B]">
              {buildChandrashtamamNarrative(p, activeDate, lang)}
            </p>
            <p className="text-[11.5px] font-bold leading-snug text-[#3D4E46] sm:text-xs">
              <span className="text-[#073623]">
                {t(p.chandrashtamam.rasi, lang)} {lang === 'ta' ? 'ராசி' : 'Rasi'}
              </span>{' '}
              –{' '}
              {lang === 'ta'
                ? 'இந்த நட்சத்திர அன்பர்கள் இன்று புதிய முயற்சிகள் மற்றும் அவசர முடிவுகளைத் தவிர்த்து அமைதியாகச் செயல்படுவது நன்மை தரும்.'
                : 'Natives of this star are advised to avoid hasty decisions and stick to calm, routine activities today.'}
            </p>
          </div>
        </div>
      </section>

      {/* ====================================================================
          SECTION 8: இன்றைய கிரக கோச்சாரம் (SOUTH INDIAN 12-HOUSE GOCHARA CHART)
          Positioned immediately below Today's Chandrashtamam
         ==================================================================== */}
      <section className="overflow-hidden rounded-2xl border-[1.5px] border-[#D4AF37] bg-[#FFFDF5] shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#073623] px-4 py-2 text-[#F6DC84]">
          <div className="flex items-center gap-2">
            <Orbit className="h-4 w-4 text-[#F6DC84]" />
            <h2 className="font-serif text-[14.5px] font-extrabold sm:text-[15.5px]">
              {lang === 'ta' ? 'இன்றைய கிரக கோச்சாரம்' : 'Daily Gochara Chart'}
            </h2>
          </div>
          <span className="rounded-full border border-[#F6DC84]/40 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-[#F6DC84]">
            {lang === 'ta' ? 'பாரம்பரிய தமிழ் பஞ்சாங்கம்' : 'Pure Traditional Tamil'}
          </span>
        </div>

        <div className="space-y-2.5 p-3 sm:p-4">
          <p className="text-center text-[11px] font-semibold text-[#55645C]">
            {lang === 'ta'
              ? 'தென்னிந்திய 12 ராசி கட்டம் · சரிபார்க்கப்பட்ட கிரக நிலைகள் (சூரியன், சந்திரன், ராகு, கேது)'
              : 'South Indian 12-House Fixed-Sign Chart · Verified Sidereal Planetary Positions (Sun, Moon, Rahu & Ketu)'}
          </p>

          <DailyGocharaChart
            record={gocharaRecord}
            isLoading={dayBundle.isLoading}
            lang={lang}
            selectedDateLabel={englishDateLabel}
            tamilDateLabel={t(p.tamilDateLabel, lang)}
            highlightRasi={moonRasiCode}
            highlightLabel={{ ta: 'சந்திர ராசி', en: 'Moon Rasi' }}
          />
        </div>
      </section>

      {/* ====================================================================
          SECTION 9: இன்றைய விசேஷங்கள் + BOTTOM பகிர் / நினைவூட்டல் PILLS
         ==================================================================== */}
      <section className="overflow-hidden rounded-2xl border-[1.5px] border-[#D4AF37] bg-[#FFFDF5] shadow-xs">
        <div className="flex items-center justify-center gap-2 bg-[#073623] px-4 py-2 text-[#F6DC84]">
          <Star className="h-4 w-4 fill-[#F6DC84]" />
          <h2 className="font-serif text-[14.5px] font-extrabold sm:text-[15.5px]">
            {lang === 'ta' ? 'இன்றைய விசேஷங்கள்' : "Today's Highlights"}
          </h2>
        </div>

        <div className="flex items-center gap-3.5 px-3.5 py-3.5 sm:px-4">
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-[#D4AF37] bg-[#073623] p-0.5 shadow-sm sm:h-20 sm:w-20">
            <img
              src="/assets/home-festival-lamp.jpg"
              alt={lang === 'ta' ? 'மங்கள தீபம்' : 'Sacred Lamp'}
              className="h-full w-full rounded-full object-cover"
            />
          </div>
          <ul className="min-w-0 flex-1 space-y-1.5 text-[12.5px] font-bold text-[#15241E] sm:text-[13.5px]">
            {specialsList.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <Leaf className="mt-0.5 h-3.5 w-3.5 shrink-0 fill-[#15803D] text-[#15803D]" />
                <span className="leading-snug">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Twin Pill Action Buttons: பகிர் | நினைவூட்டல் (Matches Reference Image Bottom) */}
      <div className="grid grid-cols-2 gap-3 pt-0.5">
        <button
          type="button"
          onClick={sharePanchangam}
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-full border-2 border-[#DFC06B] bg-[#FFFDF5] px-4 py-2 text-sm font-extrabold text-[#073623] shadow-xs transition hover:border-[#C59B27] hover:bg-[#FBF5E4] active:scale-95"
        >
          <Share2 className="h-4 w-4 text-[#073623]" />
          <span>{lang === 'ta' ? 'பகிர்' : 'Share'}</span>
        </button>

        <button
          type="button"
          onClick={handleAddReminder}
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-full border-2 border-[#DFC06B] bg-[#FFFDF5] px-4 py-2 text-sm font-extrabold text-[#073623] shadow-xs transition hover:border-[#C59B27] hover:bg-[#FBF5E4] active:scale-95"
        >
          <Bell className="h-4 w-4 fill-[#073623] text-[#073623]" />
          <span>{lang === 'ta' ? 'நினைவூட்டல்' : 'Remind Me'}</span>
        </button>
      </div>
      </>
      )}

      {/* Non-intrusive ad slots (hidden when disabled) */}
      <MithraLocalAdSlot
        webPlacementKey="mithra_web_panchangam_bottom"
        androidPlacementKey="mithra_app_panchangam_bottom"
      />
      <AdSensePlacement slotKey="web_panchangam" />
    </div>
  );
}
