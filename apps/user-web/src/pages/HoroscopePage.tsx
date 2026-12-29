import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  Briefcase,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  Compass,
  Heart,
  Orbit,
  Palette,
  Plane,
  PlusCircle,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import {
  getLocalTodayInfo,
  RASIS,
  t,
} from '@mithra/shared-utils';
import { GoldenLotusDivider } from '@mithra/ui';
import type { HoroscopePeriod, RasiCode } from '@mithra/types';
import { useUserStore } from '../store/useUserStore';
import { AdSensePlacement, MithraLocalAdSlot } from '../components/ads';
import { GoldenZodiacEmblem, WESTERN_RASI_NAMES } from '../components/GoldenZodiacEmblem';
import { useCalendarDayBundle, useRasiPalanQuery } from '../lib/calendarQueries';

const ENGLISH_MONTHS_TA = [
  { ta: 'ஜனவரி', en: 'January', shortEn: 'Jan' },
  { ta: 'பிப்ரவரி', en: 'February', shortEn: 'Feb' },
  { ta: 'மார்ச்', en: 'March', shortEn: 'Mar' },
  { ta: 'ஏப்ரல்', en: 'April', shortEn: 'Apr' },
  { ta: 'மே', en: 'May', shortEn: 'May' },
  { ta: 'ஜூன்', en: 'June', shortEn: 'Jun' },
  { ta: 'ஜூலை', en: 'July', shortEn: 'Jul' },
  { ta: 'ஆகஸ்ட்', en: 'August', shortEn: 'Aug' },
  { ta: 'செப்டம்பர்', en: 'September', shortEn: 'Sep' },
  { ta: 'அக்டோபர்', en: 'October', shortEn: 'Oct' },
  { ta: 'நவம்பர்', en: 'November', shortEn: 'Nov' },
  { ta: 'டிசம்பர்', en: 'December', shortEn: 'Dec' },
];

const BAND_META: Record<string, { ta: string; en: string; cls: string }> = {
  STRONG_FAVORABLE: { ta: 'மிகச் சிறப்பு', en: 'Highly Favorable', cls: 'bg-[#DCFCE7] text-[#14532D] border-[#86EFAC]' },
  MODERATE_FAVORABLE: { ta: 'சாதகம்', en: 'Favorable', cls: 'bg-[#E6F4EA] text-[#0F5132] border-[#A7F3D0]' },
  MIXED_BALANCED: { ta: 'சமநிலை', en: 'Balanced', cls: 'bg-[#FEF3C7] text-[#78350F] border-[#FCD34D]' },
  CAUTIOUS: { ta: 'நிதானம் தேவை', en: 'Cautious', cls: 'bg-[#FFEDD5] text-[#9A3412] border-[#FDBA74]' },
  CHALLENGING: { ta: 'அதிக கவனம்', en: 'Care Needed', cls: 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]' },
};

function translateRangeToTamil(rangeStr: string): string {
  let out = rangeStr;
  for (const m of ENGLISH_MONTHS_TA) {
    out = out.replace(new RegExp(`\\b${m.shortEn}\\b`, 'g'), m.ta);
    out = out.replace(new RegExp(`\\b${m.en}\\b`, 'g'), m.ta);
  }
  return out;
}

function formatDateDmy(isoStr?: string): string {
  if (!isoStr || isoStr.length < 10) return isoStr ?? '';
  const [y, m, d] = isoStr.slice(0, 10).split('-');
  return `${d}-${m}-${y}`;
}

function houseFromJanma(janmaRasi: number, transitRasiCode?: number): number | null {
  if (!transitRasiCode || transitRasiCode < 1 || transitRasiCode > 12) return null;
  return ((transitRasiCode - janmaRasi + 12) % 12) + 1;
}

function parseRasiParam(raw: string | null): RasiCode | null {
  if (!raw) return null;
  const num = Number(raw);
  if (Number.isInteger(num) && num >= 1 && num <= 12) return num as RasiCode;
  return null;
}

export function HoroscopePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { lang, user, locationId, horoscopeOverrides } = useUserStore();
  // Live Asia/Kolkata (IST) date watcher — auto-refreshes at midnight IST, focus & resume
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
    window.addEventListener('online', refreshToday);
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('resume', refreshToday);
    const timer = setInterval(refreshToday, 60_000);
    return () => {
      window.removeEventListener('focus', refreshToday);
      window.removeEventListener('online', refreshToday);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('resume', refreshToday);
      clearInterval(timer);
    };
  }, []);
  const detailCardRef = useRef<HTMLElement | null>(null);

  const paramRasi = parseRasiParam(searchParams.get('rasi'));
  const [selectedRasi, setSelectedRasi] = useState<RasiCode>(paramRasi ?? user.rasiCode ?? 1);
  const [period, setPeriod] = useState<HoroscopePeriod>('daily');
  const [yearlyCalendarSystem, setYearlyCalendarSystem] = useState<'ENGLISH' | 'TAMIL'>('ENGLISH');

  // Available selectable years: current year & upcoming year (e.g. 2026 & 2027)
  const selectableYears = useMemo(
    () => [localToday.year, localToday.year + 1],
    [localToday.year]
  );
  const [selectedYear, setSelectedYear] = useState<number>(localToday.year);

  // Selectable monthly periodKey across current & upcoming year (e.g. 2026-01..2027-12)
  const monthlyKeys = useMemo(() => {
    const list: { key: string; year: number; month: number }[] = [];
    for (const yr of selectableYears) {
      for (let m = 1; m <= 12; m++) {
        list.push({ key: `${yr}-${String(m).padStart(2, '0')}`, year: yr, month: m });
      }
    }
    return list;
  }, [selectableYears]);
  const defaultMonthKey = `${localToday.year}-${String(localToday.month).padStart(2, '0')}`;
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(defaultMonthKey);

  // Auto-select & reveal prediction details whenever navigated with ?rasi=1..12 (e.g. from Home Page)
  useEffect(() => {
    if (paramRasi) {
      setSelectedRasi(paramRasi);
      const timer = setTimeout(() => {
        detailCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 120);
      return () => clearTimeout(timer);
    }
  }, [paramRasi]);

  const handleSelectRasi = (code: RasiCode) => {
    setSelectedRasi(code);
    setSearchParams({ rasi: String(code) }, { replace: true });
  };

  const rasiInfo = RASIS.find((r) => r.code === selectedRasi) ?? RASIS[0];
  const effectiveCalSys: 'ENGLISH' | 'TAMIL' = period === 'yearly' ? yearlyCalendarSystem : 'ENGLISH';

  const activePeriodKey = useMemo(() => {
    if (period === 'daily') {
      return localToday.isoDate;
    }
    if (period === 'yearly') {
      return effectiveCalSys === 'TAMIL' ? `TAMIL-${selectedYear}` : String(selectedYear);
    }
    if (period === 'monthly') {
      return selectedMonthKey;
    }
    return undefined;
  }, [period, localToday.isoDate, effectiveCalSys, selectedYear, selectedMonthKey]);

  const dayBundle = useCalendarDayBundle(localToday.isoDate, locationId);
  const rasiQuery = useRasiPalanQuery(period, selectedRasi, effectiveCalSys, activePeriodKey);
  const day = dayBundle.data?.calendarDay ?? null;

  const entry = useMemo(() => {
    const base = rasiQuery.data?.items.find((h) => h.rasiCode === selectedRasi) ?? null;
    if (!base) return null;
    const override = horoscopeOverrides[`${period}::${selectedRasi}`];
    return override ? { ...base, ...override } : base;
  }, [rasiQuery.data, selectedRasi, period, horoscopeOverrides]);

  const engMonth = ENGLISH_MONTHS_TA[(day?.month ?? localToday.month) - 1] ?? ENGLISH_MONTHS_TA[0];
  const formattedToday =
    lang === 'ta'
      ? `${day?.day ?? localToday.day} ${engMonth.ta} ${day?.year ?? localToday.year}${day ? `, ${day.weekday.ta}` : ''}`
      : `${day?.day ?? localToday.day} ${engMonth.en} ${day?.year ?? localToday.year}${day ? `, ${day.weekday.en}` : ''}`;

  const currentWindow = rasiQuery.data?.currentPeriodWindow;
  const periodSubtitle = useMemo(() => {
    if (entry?.periodLabel) {
      const rawLbl = t(entry.periodLabel, lang);
      return lang === 'ta' ? translateRangeToTamil(rawLbl) : rawLbl;
    }
    if (period === 'daily') return `${lang === 'ta' ? 'இன்றைய பலன்' : "Today's Prediction"} – ${formattedToday}`;
    if (period === 'weekly' && currentWindow) {
      return `${lang === 'ta' ? 'இந்த வார பலன்' : 'This Week'} (${formatDateDmy(currentWindow.startDate)} – ${formatDateDmy(currentWindow.endDate)})`;
    }
    if (period === 'monthly') {
      const [my, mm] = selectedMonthKey.split('-').map(Number);
      const mObj = ENGLISH_MONTHS_TA[(mm || 1) - 1] ?? ENGLISH_MONTHS_TA[0];
      return `${t(mObj, lang)} ${my} · ${lang === 'ta' ? 'மாத கிரகப் பெயர்ச்சி பலன்' : 'Monthly Transit Forecast'}`;
    }
    return effectiveCalSys === 'TAMIL'
      ? lang === 'ta'
        ? `${selectedYear} தமிழ் வருட முழுப் பலன்`
        : `${selectedYear} Tamil Solar Year Forecast`
      : lang === 'ta'
        ? `${selectedYear} முழு வருட ராசி பலன் (ஜனவரி – டிசம்பர்)`
        : `${selectedYear} Full-Year Forecast (Jan – Dec)`;
  }, [entry, period, formattedToday, currentWindow, selectedMonthKey, selectedYear, effectiveCalSys, lang]);

  const periods: { key: HoroscopePeriod; label: { ta: string; en: string }; isStar?: boolean }[] = [
    { key: 'daily', label: { ta: 'தினசரி', en: 'Daily' } },
    { key: 'weekly', label: { ta: 'வார பலன்', en: 'Weekly' } },
    { key: 'monthly', label: { ta: 'மாத பலன்', en: 'Monthly' } },
    { key: 'yearly', label: { ta: 'வருட பலன்', en: 'Yearly' }, isStar: true },
  ];

  const monthIdx = monthlyKeys.findIndex((m) => m.key === selectedMonthKey);
  const shiftMonth = (delta: number) => {
    const nextIdx = monthIdx + delta;
    if (nextIdx >= 0 && nextIdx < monthlyKeys.length) {
      setSelectedMonthKey(monthlyKeys[nextIdx].key);
    }
  };

  const saturnPhase =
    entry?.structuredFactors?.saturnPhase && typeof entry.structuredFactors.saturnPhase === 'object'
      ? (entry.structuredFactors.saturnPhase as { ta?: string; en?: string })
      : null;

  const generalBandKey =
    typeof entry?.structuredFactors?.generalBand === 'string'
      ? entry.structuredFactors.generalBand
      : null;
  const generalBandMeta = generalBandKey ? BAND_META[generalBandKey] : null;

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-4">
      {/* ====================================================================
          TOP ORNATE TITLE PILL: ⭐ ராசி பலன்கள்
         ==================================================================== */}
      <div className="flex flex-col items-center gap-2.5 pt-1">
        <div className="flex w-full items-center justify-between gap-2">
          <Link
            to="/nakshatra"
            className="inline-flex items-center gap-1 rounded-full border border-[#DFC06B] bg-[#FFFDF5] px-3 py-1 text-[11px] font-extrabold text-[#073623] shadow-2xs transition hover:border-[#C59B27]"
          >
            <Sparkles className="h-3 w-3 text-[#C59B27]" />
            <span>{lang === 'ta' ? 'நட்சத்திர பலன்' : 'Nakshatra'}</span>
          </Link>
          <span className="rounded-full border border-[#0F3D2E]/25 bg-[#E6F2ED] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#073623]">
            {lang === 'ta' ? 'திருக்கணிதம் · DE440s' : 'Thirukanitham · DE440s'}
          </span>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border-2 border-[#D4AF37] bg-[#073623] px-7 py-1.5 shadow-md">
          <Star className="h-5 w-5 fill-[#F6DC84] text-[#F6DC84]" />
          <h1 className="font-serif text-lg font-extrabold text-[#F6DC84] sm:text-xl">
            {lang === 'ta' ? 'ராசி பலன்கள்' : '12 Rasi Palan'}
          </h1>
        </div>
      </div>

      {/* ====================================================================
          4 PERIOD TABS: தினசரி | வார பலன் | மாத பலன் | வருட பலன்
         ==================================================================== */}
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
        {periods.map((p) => {
          const active = period === p.key;
          return (
            <button
              key={p.key}
              type="button"
              onClick={() => setPeriod(p.key)}
              className={`flex min-h-[40px] items-center justify-center gap-1 rounded-xl border-[1.5px] px-1.5 py-2 text-[11.5px] font-extrabold transition active:scale-95 sm:gap-1.5 sm:text-xs ${
                active
                  ? 'border-[#B58319] bg-gradient-to-b from-[#FDE274] via-[#F2C335] to-[#D49A1A] text-[#06281C] shadow-[0_4px_12px_-2px_rgba(212,154,26,0.55)]'
                  : 'border-[#D4AF37]/75 bg-[#073623] text-white hover:bg-[#0B4A31]'
              }`}
            >
              {p.isStar ? (
                <Star className={`h-3.5 w-3.5 shrink-0 ${active ? 'fill-[#06281C]' : 'fill-[#F4DA84] text-[#F4DA84]'}`} />
              ) : (
                <CalendarDays className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-[#06281C]' : 'text-[#F4DA84]'}`} />
              )}
              <span className="truncate">{t(p.label, lang)}</span>
            </button>
          );
        })}
      </div>

      {/* Monthly Selector Bar (Browse Every Month's Planetary Transits & Forecast) */}
      {period === 'monthly' && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#DFC06B] bg-[#FFFDF5] px-3 py-2 shadow-2xs">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            disabled={monthIdx <= 0}
            aria-label="Previous Month"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#DFC06B] bg-white text-[#073623] disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <select
            aria-label={lang === 'ta' ? 'மாதம் தேர்ந்தெடு' : 'Select Month'}
            value={selectedMonthKey}
            onChange={(e) => setSelectedMonthKey(e.target.value)}
            className="flex-1 rounded-xl border border-[#DFC06B] bg-white px-3 py-1.5 text-center text-xs font-extrabold text-[#073623]"
          >
            {monthlyKeys.map((m) => (
              <option key={m.key} value={m.key}>
                {t(ENGLISH_MONTHS_TA[m.month - 1], lang)} {m.year}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            disabled={monthIdx >= monthlyKeys.length - 1}
            aria-label="Next Month"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#DFC06B] bg-white text-[#073623] disabled:opacity-35"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Yearly Selector Bar (2026 / 2027 + English Year vs Tamil Solar Year) */}
      {period === 'yearly' && (
        <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-[#DFC06B] bg-[#FFFDF5] px-3 py-2.5 shadow-2xs">
          <div className="inline-flex rounded-full border border-[#DFC06B] bg-white p-0.5">
            {selectableYears.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setSelectedYear(yr)}
                className={`rounded-full px-3.5 py-1 text-xs font-extrabold transition ${
                  selectedYear === yr
                    ? 'bg-[#073623] text-[#F4DA84] shadow-xs'
                    : 'text-[#073623] hover:bg-[#FAF2DC]'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-full border border-[#DFC06B] bg-white p-0.5">
            {(['ENGLISH', 'TAMIL'] as const).map((cs) => {
              const active = yearlyCalendarSystem === cs;
              return (
                <button
                  key={cs}
                  type="button"
                  onClick={() => setYearlyCalendarSystem(cs)}
                  className={`rounded-full px-3 py-1 text-xs font-extrabold transition ${
                    active
                      ? 'bg-gradient-to-b from-[#FDE274] to-[#D49A1A] text-[#06281C] shadow-xs'
                      : 'text-[#073623] hover:bg-[#FAF2DC]'
                  }`}
                >
                  {cs === 'ENGLISH'
                    ? lang === 'ta'
                      ? `ஆங்கில வருடம் (ஜன–டிச)`
                      : `English Year (Jan–Dec)`
                    : lang === 'ta'
                      ? 'தமிழ் புத்தாண்டு'
                      : 'Tamil Solar Year'}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ====================================================================
          4×3 ROYAL EMERALD & SCULPTED GOLD 12-RASI GRID
         ==================================================================== */}
      <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
        {RASIS.map((r) => {
          const active = r.code === selectedRasi;
          return (
            <button
              key={r.code}
              type="button"
              onClick={() => handleSelectRasi(r.code)}
              style={
                active
                  ? {
                      background:
                        'radial-gradient(circle at 50% 22%, #C9A02D 0%, #1B6B46 48%, #073220 100%)',
                    }
                  : {
                      background:
                        'radial-gradient(circle at 50% 25%, #0F593B 0%, #093E28 58%, #05281A 100%)',
                    }
              }
              className={`group flex min-w-0 flex-col items-center justify-center rounded-2xl border-2 px-1 py-2.5 text-center transition duration-150 active:scale-95 sm:py-3 ${
                active
                  ? 'border-[#F7DF84] shadow-[0_8px_20px_-6px_rgba(212,175,55,0.65)] ring-2 ring-[#F4DA84]/55'
                  : 'border-[#D4AF37]/80 shadow-sm hover:border-[#F4DA84]'
              }`}
            >
              <GoldenZodiacEmblem code={r.code} size={44} uidPrefix="horoGrid" />
              <div className="mt-1.5 max-w-full truncate font-serif text-[12.5px] font-extrabold leading-tight text-white sm:text-sm">
                {t(r.name, lang)}
              </div>
              <div className="max-w-full truncate text-[10px] font-semibold text-[#E5EFE9]/90 sm:text-[11px]">
                ({WESTERN_RASI_NAMES[r.code]})
              </div>
            </button>
          );
        })}
      </div>

      {/* Golden Lotus Divider */}
      <GoldenLotusDivider className="max-w-[280px]" />

      {/* ====================================================================
          SELECTED RASI COMPLETE ROYAL DETAIL CARD
         ==================================================================== */}
      <section
        ref={detailCardRef}
        className="scroll-mt-20 overflow-hidden rounded-2xl border-2 border-[#D4AF37] bg-[#FFFDF5] shadow-[0_10px_26px_-10px_rgba(7,54,35,0.24)]"
      >
        {/* Top Deep Emerald Banner with Selected Zodiac Emblem */}
        <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#062C1D] via-[#0B4730] to-[#062C1D] px-4 py-3 text-white">
          <div className="flex min-w-0 items-center gap-3">
            <GoldenZodiacEmblem code={rasiInfo.code} size={50} uidPrefix="horoDetail" />
            <div className="min-w-0">
              <h2 className="truncate font-serif text-lg font-extrabold text-white sm:text-xl">
                {t(rasiInfo.name, lang)}{' '}
                <span className="font-sans text-sm font-semibold text-[#F4DA84]">
                  ({WESTERN_RASI_NAMES[rasiInfo.code]})
                </span>
              </h2>
              <div className="text-[11.5px] font-bold text-[#F4DA84] sm:text-xs">
                {periodSubtitle}
              </div>
            </div>
          </div>

          {generalBandMeta && (
            <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10.5px] font-extrabold ${generalBandMeta.cls}`}>
              {lang === 'ta' ? generalBandMeta.ta : generalBandMeta.en}
            </span>
          )}
        </div>

        {rasiQuery.isLoading ? (
          <div className="animate-pulse p-6 text-center text-xs font-bold text-[#55645C]">
            {lang === 'ta' ? 'ராசி பலன்கள் ஏற்றுகிறது…' : 'Loading predictions…'}
          </div>
        ) : !entry ? (
          <div className="p-6 text-center space-y-2">
            <p className="font-serif text-sm font-extrabold text-[#073623]">
              {rasiQuery.data?.unavailableMessage
                ? t(rasiQuery.data.unavailableMessage, lang)
                : lang === 'ta'
                  ? 'தற்போதைய காலகட்ட பலன் தயாராகிக் கொண்டிருக்கிறது. சிறிது நேரம் கழித்து மீண்டும் பார்க்கவும்.'
                  : 'Prediction is being prepared and will appear shortly once published.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4 p-3.5 sm:p-5">
            {/* Active Saturn Phase Callout (if Ezharai / Ashtama / Kandaka / Ardhastama Sani) */}
            {saturnPhase && (saturnPhase.ta || saturnPhase.en) && (
              <div className="flex items-center gap-2 rounded-xl border border-[#DFC06B] bg-[#FBF4E1] px-3 py-2 text-xs font-bold text-[#7A5B0B]">
                <Orbit className="h-4 w-4 shrink-0 text-[#B45309]" />
                <span>{lang === 'ta' ? saturnPhase.ta : saturnPhase.en}</span>
              </div>
            )}

            {/* Complete General Overview Paragraph */}
            <div className="rounded-xl border border-[#EAD499] bg-white px-4 py-3.5">
              <div className="mb-1 text-[11px] font-extrabold uppercase tracking-wide text-[#7A5B0B]">
                {period === 'yearly'
                  ? lang === 'ta'
                    ? `${selectedYear} முழு வருடப் பொதுப் பலன்`
                    : `${selectedYear} Full-Year Overview`
                  : period === 'monthly'
                    ? lang === 'ta'
                      ? 'மாதப் பொதுப் பலன்'
                      : 'Monthly Overview'
                    : lang === 'ta'
                      ? 'பொதுப் பலன்'
                      : 'General Overview'}
              </div>
              <p className="font-serif text-[14px] font-bold leading-relaxed text-[#0B2B1E] sm:text-[15px]">
                {lang === 'ta' ? translateRangeToTamil(t(entry.general, 'ta')) : t(entry.general, 'en')}
              </p>
            </div>

            {/* FULL-YEAR 3-PHASE BREAKDOWN (Yearly Tab — Complete 12-Month Coverage!) */}
            {period === 'yearly' && entry.yearlyPhases.length > 0 && (
              <div className="rounded-xl border border-[#D4AF37] bg-gradient-to-b from-[#FBF6E6] to-white p-3.5 space-y-2.5">
                <div className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-[#073623]" />
                  <h3 className="font-serif text-sm font-extrabold text-[#073623]">
                    {lang === 'ta'
                      ? `${selectedYear} முழு வருட 3 கட்டப் பலன்கள் (12 மாதப் போக்கு)`
                      : `${selectedYear} Complete 3-Phase Annual Progression`}
                  </h3>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {entry.yearlyPhases.map((ph) => {
                    const bm = BAND_META[ph.band] ?? BAND_META.MIXED_BALANCED;
                    const rangeLabel = lang === 'ta' ? translateRangeToTamil(ph.range) : ph.range;
                    return (
                      <div
                        key={ph.phase}
                        className="rounded-xl border border-[#E5CFA0] bg-white p-2.5 shadow-2xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10.5px] font-extrabold text-[#7A5B0B]">
                            {lang === 'ta' ? `கட்டம் ${ph.phase}` : `Phase ${ph.phase}`}
                          </span>
                          <span className={`rounded-full border px-2 py-0.5 text-[9.5px] font-extrabold ${bm.cls}`}>
                            {lang === 'ta' ? bm.ta : bm.en}
                          </span>
                        </div>
                        <div className="text-xs font-extrabold text-[#073623]">{rangeLabel}</div>
                        <div className="text-[11px] font-semibold text-[#4A564E] space-y-0.5">
                          <div>
                            {lang === 'ta'
                              ? `குரு: ${ph.jupiterHouse}-ஆம் இடம்`
                              : `Jupiter: House ${ph.jupiterHouse}`}
                          </div>
                          <div>
                            {lang === 'ta'
                              ? `சனி: ${ph.saturnHouse}-ஆம் இடம்`
                              : `Saturn: House ${ph.saturnHouse}`}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* PLANETARY TRANSITS CARD (Monthly & Yearly — Real DE440s கிரகப் பெயர்ச்சிகள்!) */}
            {(period === 'monthly' || period === 'yearly') && entry.majorTransits.length > 0 && (
              <div className="rounded-xl border border-[#0F5132]/30 bg-[#F2F8F4] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Orbit className="h-4 w-4 text-[#073623]" />
                    <h3 className="font-serif text-sm font-extrabold text-[#073623]">
                      {period === 'monthly'
                        ? lang === 'ta'
                          ? 'இந்த மாத கிரகப் பெயர்ச்சிகள் (DE440s)'
                          : 'Monthly Planetary Transits (DE440s)'
                        : lang === 'ta'
                          ? `${selectedYear} முக்கிய கிரகப் பெயர்ச்சிகள் (குரு, சனி, ராகு–கேது, செவ்வாய்)`
                          : `${selectedYear} Major Planetary Transits`}
                    </h3>
                  </div>
                  <span className="rounded-full bg-[#073623] px-2 py-0.5 text-[10px] font-bold text-[#F4DA84]">
                    {entry.majorTransits.length}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {entry.majorTransits.map((tr, idx) => {
                    const targetCode = tr.toRasiCode ?? tr.rasiCode;
                    const hNum = tr.toHouseFromJanma ?? houseFromJanma(selectedRasi, targetCode);
                    const pName = t(tr.planet, lang);
                    const eventDesc =
                      tr.eventType === 'RASI_INGRESS' && tr.fromRasi && tr.toRasi
                        ? `${t(tr.fromRasi, lang)} → ${t(tr.toRasi, lang)}`
                        : tr.eventType === 'RETROGRADE_START'
                          ? `${tr.rasi ? `${t(tr.rasi, lang)} · ` : ''}${lang === 'ta' ? 'வக்ர ஆரம்பம்' : 'Retrograde Begins'}`
                          : tr.eventType === 'DIRECT_RESUME'
                            ? `${tr.rasi ? `${t(tr.rasi, lang)} · ` : ''}${lang === 'ta' ? 'நேர்கதி (வக்ர நிவர்த்தி)' : 'Resumes Direct'}`
                            : tr.toRasi
                              ? t(tr.toRasi, lang)
                              : tr.rasi
                                ? t(tr.rasi, lang)
                                : '';

                    return (
                      <div
                        key={`${tr.planetCode}-${tr.dateIst}-${idx}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#CFE4D6] bg-white px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="shrink-0 rounded-lg bg-[#073623] px-2 py-0.5 text-[10.5px] font-extrabold tabular-nums text-[#F4DA84]">
                            {formatDateDmy(tr.dateIst)}
                          </span>
                          <span className="font-extrabold text-[#073623]">{pName}:</span>
                          <span className="font-semibold text-[#2C3E35]">{eventDesc}</span>
                        </div>
                        {hNum && (
                          <span className="rounded-full bg-[#FBF3DC] px-2 py-0.5 text-[10px] font-extrabold text-[#7A5B0B]">
                            {lang === 'ta' ? `${hNum}-ஆம் இடம்` : `House ${hNum}`}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* LUCKY NUMBER & LUCKY COLOUR STRIP */}
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="flex items-center gap-2.5 rounded-xl border border-[#EAD499] bg-[#FBF6E6] p-3">
                <Star className="h-5 w-5 shrink-0 fill-[#F59E0B] text-[#B45309]" />
                <div className="min-w-0">
                  <div className="font-bold text-[#5C665E]">{lang === 'ta' ? 'அதிர்ஷ்ட எண்' : 'Lucky Number'}</div>
                  <div className="font-serif text-base font-extrabold tabular-nums text-[#073623]">
                    {entry.luckyNumber}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2.5 rounded-xl border border-[#EAD499] bg-[#FBF6E6] p-3">
                <Palette className="h-5 w-5 shrink-0 text-[#D97706]" />
                <div className="min-w-0">
                  <div className="font-bold text-[#5C665E]">{lang === 'ta' ? 'அதிர்ஷ்ட நிறம்' : 'Lucky Colour'}</div>
                  <div className="truncate font-serif text-sm font-extrabold text-[#073623]">
                    {t(entry.luckyColour, lang)}
                  </div>
                </div>
              </div>
            </div>

            {/* ALL 9 LIFE DOMAINS BREAKDOWN (Complete — Zero Truncated Domains!) */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
              {[
                {
                  key: 'career',
                  titleTa: 'தொழில் / வேலை',
                  titleEn: 'Career & Job',
                  icon: <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5132]" />,
                  val: entry.career ?? entry.workBusiness,
                },
                {
                  key: 'business',
                  titleTa: 'வியாபாரம் & தொழில்',
                  titleEn: 'Business & Trade',
                  icon: <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />,
                  val: entry.business,
                },
                {
                  key: 'finance',
                  titleTa: 'பணவரவு / நிதி',
                  titleEn: 'Finance & Wealth',
                  icon: <Coins className="mt-0.5 h-4 w-4 shrink-0 text-[#CA8A04]" />,
                  val: entry.finance,
                },
                {
                  key: 'family',
                  titleTa: 'குடும்பம்',
                  titleEn: 'Family Life',
                  icon: <Heart className="mt-0.5 h-4 w-4 shrink-0 fill-[#EF4444] text-[#DC2626]" />,
                  val: entry.family,
                },
                {
                  key: 'marriage',
                  titleTa: 'திருமணம் & இல்லறம்',
                  titleEn: 'Marriage & Partnership',
                  icon: <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#C026D3]" />,
                  val: entry.marriage,
                },
                {
                  key: 'relationships',
                  titleTa: 'உறவுகள் & நட்பு',
                  titleEn: 'Relationships',
                  icon: <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#0369A1]" />,
                  val: entry.relationships,
                },
                {
                  key: 'education',
                  titleTa: 'கல்வி & தேர்வு',
                  titleEn: 'Education & Study',
                  icon: <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-[#4338CA]" />,
                  val: entry.education,
                },
                {
                  key: 'health',
                  titleTa: 'ஆரோக்கியம்',
                  titleEn: 'Health & Wellness',
                  icon: <PlusCircle className="mt-0.5 h-4 w-4 shrink-0 fill-[#15803D] text-white" />,
                  val: entry.health,
                },
                {
                  key: 'travel',
                  titleTa: 'பயணம் & இடமாற்றம்',
                  titleEn: 'Travel & Movement',
                  icon: <Plane className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />,
                  val: entry.travel,
                },
              ]
                .filter((d) => d.val && (d.val.ta || d.val.en))
                .map((dom) => (
                  <div
                    key={dom.key}
                    className="flex items-start gap-2.5 rounded-xl border border-[#EAD499] bg-white p-3"
                  >
                    {dom.icon}
                    <div className="min-w-0">
                      <div className="font-extrabold text-[#073623]">
                        {lang === 'ta' ? dom.titleTa : dom.titleEn}
                      </div>
                      <p className="mt-1 font-medium leading-relaxed text-[#24382F]">
                        {t(dom.val!, lang)}
                      </p>
                    </div>
                  </div>
                ))}
            </div>

            {/* FAVORABLE FACTORS & ATTENTION POINTS */}
            {(entry.favorableFactors.length > 0 || entry.attentionPoints.length > 0) && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
                {entry.favorableFactors.length > 0 && (
                  <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3 space-y-1.5">
                    <div className="flex items-center gap-1.5 font-extrabold text-[#14532D]">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>{lang === 'ta' ? 'சாதகமான அம்சங்கள்' : 'Favorable Highlights'}</span>
                    </div>
                    <ul className="space-y-1 text-[#163B25]">
                      {entry.favorableFactors.map((ff, i) => (
                        <li key={i} className="leading-snug">• {t(ff, lang)}</li>
                      ))}
                    </ul>
                    {entry.favorableDaysOrPeriods.length > 0 && (
                      <div className="pt-1 border-t border-[#BBF7D0] space-y-0.5 text-[11px] font-bold text-[#0F5132]">
                        {entry.favorableDaysOrPeriods.map((fp, i) => (
                          <div key={i}>
                            ★{' '}
                            {fp.label
                              ? lang === 'ta'
                                ? translateRangeToTamil(t(fp.label, 'ta'))
                                : t(fp.label, 'en')
                              : `${formatDateDmy(fp.date)}${fp.weekday ? ` (${t(fp.weekday, lang)})` : ''}`}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {entry.attentionPoints.length > 0 && (
                  <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 space-y-1.5">
                    <div className="flex items-center gap-1.5 font-extrabold text-[#92400E]">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>{lang === 'ta' ? 'கவனம் தேவைப்படும் அம்சங்கள்' : 'Areas Needing Care'}</span>
                    </div>
                    <ul className="space-y-1 text-[#78350F]">
                      {entry.attentionPoints.map((ap, i) => (
                        <li key={i} className="leading-snug">• {t(ap, lang)}</li>
                      ))}
                    </ul>
                    {entry.attentionDaysOrPeriods.length > 0 && (
                      <div className="pt-1 border-t border-[#FDE68A] space-y-0.5 text-[11px] font-bold text-[#9A3412]">
                        {entry.attentionDaysOrPeriods.map((ap, i) => (
                          <div key={i}>
                            !{' '}
                            {ap.label
                              ? lang === 'ta'
                                ? translateRangeToTamil(t(ap.label, 'ta'))
                                : t(ap.label, 'en')
                              : `${formatDateDmy(ap.date)}${ap.weekday ? ` (${t(ap.weekday, lang)})` : ''}`}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Bottom Soft Sage-Green ॐ பரிகாரம் Box */}
            <div className="flex items-center gap-3 rounded-xl border border-[#B8D89B] bg-[#DFEFCD] px-4 py-3">
              <span className="shrink-0 font-serif text-3xl font-extrabold leading-none text-[#14532D]">
                ॐ
              </span>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#14532D]">
                  {lang === 'ta' ? 'பரிகாரம் & வழிகாட்டுதல்' : 'Remedy & Guidance'}
                </div>
                <p className="mt-0.5 text-[12.5px] font-bold leading-snug text-[#073623] sm:text-[13.5px]">
                  {t(entry.remedy, lang)}
                </p>
              </div>
            </div>

            {entry.disclaimer && (
              <p className="flex items-start gap-1.5 text-[10.5px] leading-relaxed text-[#6C7770]">
                <Compass className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B45309]" />
                <span>{t(entry.disclaimer, lang)}</span>
              </p>
            )}
          </div>
        )}
      </section>

      <MithraLocalAdSlot
        webPlacementKey="mithra_web_rasi_palan_bottom"
        androidPlacementKey="mithra_app_rasi_palan_bottom"
      />
      <AdSensePlacement slotKey="web_rasi_palan" />
    </div>
  );
}
