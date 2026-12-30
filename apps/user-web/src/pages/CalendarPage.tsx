import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Archive,
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Hourglass,
  Landmark,
  Moon,
  RotateCcw,
  Sparkles,
  Star,
} from 'lucide-react';
import { resolveApiBaseUrl } from '@mithra/api-client';
import {
  getLocalTodayInfo,
  getTamilYearSpanLabel,
  t,
} from '@mithra/shared-utils';
import {
  BottomSheet,
  CALENDAR_EVENT_META,
  CalendarEventIcon,
  GoldenLotusDivider,
  MithraButton,
  MithraCard,
  PillBadge,
} from '@mithra/ui';
import type { CalendarEventIconKind } from '@mithra/ui';
import type { CalendarDayRecord } from '@mithra/types';
import { useUserStore } from '../store/useUserStore';
import { AdMobBanner, AdSensePlacement, MithraLocalAdSlot } from '../components/ads';
import {
  useCalendarDayBundle,
  useCalendarMonthQuery,
  useEnterpriseYearFestivalsQuery,
  useFestivalsQuery,
  useHolidaysQuery,
  useMuhurthamsQuery,
  useVrathamsQuery,
} from '../lib/calendarQueries';
import { filterSyncedFestivalsForDate } from '../lib/offlineStore';
import type { SyncedFestivalOccurrence } from '../lib/offlineStore';

const MONTH_NAMES = [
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

const WEEKDAY_SHORT = [
  { ta: 'ஞா', en: 'Sun' },
  { ta: 'தி', en: 'Mon' },
  { ta: 'செ', en: 'Tue' },
  { ta: 'பு', en: 'Wed' },
  { ta: 'வி', en: 'Thu' },
  { ta: 'வெ', en: 'Fri' },
  { ta: 'ச', en: 'Sat' },
];

const LEGEND_KINDS: CalendarEventIconKind[] = [
  'amavasai',
  'pournami',
  'muhurtham',
  'ekadashi',
  'pradosham',
  'sashti',
  'karinaal',
  'festival',
];

type DayFilter = 'all' | 'festivals' | 'muhurtham' | 'vratham' | 'holidays' | 'karinaal';

function getDayEventIcons(d: CalendarDayRecord): CalendarEventIconKind[] {
  const icons: CalendarEventIconKind[] = [];
  if (d.festivals.length > 0) icons.push('festival');
  if (d.isMuhurtham) icons.push('muhurtham');
  if (d.isAmavasai) icons.push('amavasai');
  if (d.isPournami) icons.push('pournami');
  if (d.isEkadashi) icons.push('ekadashi');
  if (d.isPradosham) icons.push('pradosham');
  if (d.isSashti) icons.push('sashti');
  if (d.isKarinaal) icons.push('karinaal');
  return icons;
}

function GoldTempleIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" aria-hidden="true" className={className}>
      <path d="M5 24H23V20H5V24Z" fill="#F4DA84" />
      <path d="M7 20L8.5 15H19.5L21 20H7Z" fill="#DFB852" />
      <path d="M9.5 15L11 10.5H17L18.5 15H9.5Z" fill="#F4DA84" />
      <path d="M11.5 10.5L13 6.5H15L16.5 10.5H11.5Z" fill="#DFB852" />
      <rect x="12" y="19" width="4" height="5" fill="#073623" />
      <circle cx="14" cy="4.5" r="1.5" fill="#FFF7D6" />
    </svg>
  );
}

function CrimsonTempleBadge() {
  return (
    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E5C158] bg-gradient-to-b from-[#FFF7E6] to-[#F8E7C0] shadow-2xs">
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <path d="M4 24H24V19.5H4V24Z" fill="#B91C1C" />
        <path d="M6.5 19.5L8 14.5H20L21.5 19.5H6.5Z" fill="#DC2626" />
        <path d="M9 14.5L10.5 10H17.5L19 14.5H9Z" fill="#B91C1C" />
        <path d="M11 10L12.5 6H15.5L17 10H11Z" fill="#DC2626" />
        <rect x="12" y="19" width="4" height="5" fill="#FDE68A" />
        <circle cx="14" cy="4.2" r="1.4" fill="#D97706" />
      </svg>
    </div>
  );
}

function SunriseMiniIcon() {
  return (
    <svg width="18" height="16" viewBox="0 0 24 20" fill="none" aria-hidden="true" className="shrink-0">
      <path d="M12 2V5M5.5 6L7.5 8M18.5 6L16.5 8M2 14H22" stroke="#D97706" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M7 14A5 5 0 0 1 17 14" fill="#F59E0B" />
    </svg>
  );
}

function SunsetMiniIcon() {
  return (
    <svg width="18" height="16" viewBox="0 0 24 20" fill="none" aria-hidden="true" className="shrink-0">
      <path d="M12 3V6M5.5 7L7.5 9M18.5 7L16.5 9M2 14H22" stroke="#C2410C" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M7 14A5 5 0 0 1 17 14" fill="#EA580C" />
    </svg>
  );
}

function TinyLotusGreen() {
  return (
    <svg width="16" height="14" viewBox="0 0 28 18" fill="none" aria-hidden="true" className="shrink-0">
      <path d="M14 2C16 6 16.5 9.5 14 14C11.5 9.5 12 6 14 2Z" fill="#15803D" />
      <path d="M14 14C9.5 12 7 8.5 7 5.5C11 7 13 10 14 14Z" fill="#166534" />
      <path d="M14 14C18.5 12 21 8.5 21 5.5C17 7 15 10 14 14Z" fill="#166534" />
    </svg>
  );
}

export function CalendarPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { lang, locationId, selectedDate, setSelectedDate, availableYears } = useUserStore();

  const localToday = useMemo(() => getLocalTodayInfo(), []);
  const sortedYears = useMemo(
    () => [...availableYears].sort((a, b) => a.year - b.year),
    [availableYears]
  );
  const yearNumbers = sortedYears.map((y) => y.year);
  // Allow full rolling 10-year window AND lifetime on-demand DE440s browsing (2020..2100)
  const minYear = Math.min(yearNumbers[0] ?? localToday.year, 2020);
  const maxYear = Math.max(yearNumbers[yearNumbers.length - 1] ?? (localToday.year + 9), 2100);

  // Resolve initial month/year from URL query first, then selectedDate, then localToday
  const qYear = Number(searchParams.get('year'));
  const qMonth = Number(searchParams.get('month'));
  const [selY, selM] = selectedDate.split('-').map(Number);

  const initialYear =
    qYear >= minYear && qYear <= maxYear
      ? qYear
      : selY >= minYear && selY <= maxYear
        ? selY
        : localToday.year;

  const initialMonth =
    qMonth >= 1 && qMonth <= 12
      ? qMonth
      : selM >= 1 && selM <= 12
        ? selM
        : localToday.month;

  const [viewMode, setViewMode] = useState<'monthly' | 'yearly'>('monthly');
  const [year, setYear] = useState<number>(initialYear);
  const [month, setMonth] = useState<number>(initialMonth);
  const [filter, setFilter] = useState<DayFilter>('all');
  const [monthListTab, setMonthListTab] = useState<'all' | 'govt_holiday' | 'festival' | 'vratham' | 'muhurtham'>('all');
  const [pickerOpen, setPickerOpen] = useState(false);

  // Sync URL query params so Browser/Android Back & Refresh restore exact month/year
  useEffect(() => {
    setSearchParams({ year: String(year), month: String(month) }, { replace: true });
  }, [year, month, setSearchParams]);

  // Touch horizontal swipe for native month switching
  const touchStartX = useRef<number | null>(null);
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < 55) return;
    if (dx < 0) nextMonth();
    else prevMonth();
  };

  const currentYearMeta = sortedYears.find((y) => y.year === year);
  const monthQuery = useCalendarMonthQuery(year, month);
  const days = monthQuery.data?.days ?? [];
  const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();

  const yearFestivalsQuery = useFestivalsQuery(year);
  const yearMuhurthamsQuery = useMuhurthamsQuery(year);
  const yearHolidaysQuery = useHolidaysQuery(year);
  const yearVrathamsQuery = useVrathamsQuery(year);
  const enterpriseYearFestQuery = useEnterpriseYearFestivalsQuery(year);
  const selectedYearNum = Number(selectedDate.slice(0, 4)) || year;
  const enterpriseSelectedYearFestQuery = useEnterpriseYearFestivalsQuery(selectedYearNum);

  const enterpriseOccurrencesForMonth = enterpriseYearFestQuery.data?.occurrences ?? [];
  const activeDateEnterpriseFestivals = useMemo(
    () =>
      filterSyncedFestivalsForDate(
        enterpriseSelectedYearFestQuery.data?.occurrences ?? [],
        selectedDate
      ),
    [enterpriseSelectedYearFestQuery.data?.occurrences, selectedDate]
  );

  const getEnterpriseEventsForDate = (dateIso: string): SyncedFestivalOccurrence[] =>
    filterSyncedFestivalsForDate(enterpriseOccurrencesForMonth, dateIso);

  const formatTnHolidayLabel = (cls: SyncedFestivalOccurrence['holiday_classification']) => {
    if (cls === 'TN_PUBLIC_HOLIDAY') {
      return lang === 'ta' ? 'தமிழ்நாடு அரசு பொது விடுமுறை' : 'TN Govt Public Holiday';
    }
    if (cls === 'TN_OPTIONAL_HOLIDAY') {
      return lang === 'ta' ? 'தமிழ்நாடு விருப்ப விடுமுறை' : 'TN Govt Optional Holiday';
    }
    if (cls === 'TN_NATIONAL_HOLIDAY') {
      return lang === 'ta' ? 'தமிழ்நாடு / தேசிய விடுமுறை' : 'TN / National Holiday';
    }
    return '';
  };

  const resolveFestivalImageUrl = (rawUrl?: string | null): string | null => {
    if (!rawUrl) return null;
    if (/^https?:\/\//i.test(rawUrl) || rawUrl.startsWith('data:')) return rawUrl;
    return `${resolveApiBaseUrl()}${rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`}`;
  };

  // Build deduplicated chronological list of THAT month's Govt Holidays, Festivals, Virathams & Muhurthams
  const monthlyImportantDays = useMemo(() => {
    const mmPrefix = `${year}-${String(month).padStart(2, '0')}`;
    const dayLookup = new Map(days.map((d) => [d.date, d]));
    type MonthlyItem = {
      key: string;
      date: string;
      dayNum: number;
      weekdayLabel: string;
      tamilLabel: string;
      kind: 'govt_holiday' | 'festival' | 'vratham' | 'muhurtham';
      titleTa: string;
      titleEn: string;
      subtitleTa?: string;
      subtitleEn?: string;
      badgeTa: string;
      badgeEn: string;
      isTentative?: boolean;
      govtOrderNo?: string | null;
      priority: number;
    };

    const items: MonthlyItem[] = [];
    const seenKeys = new Set<string>();

    const pushUnique = (item: MonthlyItem) => {
      const normKey = `${item.date}::${item.kind}::${item.titleEn.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18)}`;
      if (seenKeys.has(normKey)) return;
      seenKeys.add(normKey);
      items.push(item);
    };

    const getDayMeta = (dateIso: string) => {
      const dRec = dayLookup.get(dateIso);
      const dayNum = Number(dateIso.slice(8, 10)) || 1;
      const dow = new Date(`${dateIso}T00:00:00Z`).getUTCDay();
      return {
        dayNum,
        weekdayLabel: dRec ? t(dRec.weekday, lang) : t(WEEKDAY_SHORT[dow] ?? WEEKDAY_SHORT[0], lang),
        tamilLabel: dRec ? `${t(dRec.tamilMonth, lang)} ${dRec.tamilDate}` : '',
      };
    };

    // 1. Published Enterprise Festivals & Tamil Nadu Government Holidays
    for (const o of enterpriseOccurrencesForMonth) {
      if (!o.start_date_ist.startsWith(mmPrefix)) continue;
      const isHol = o.holiday_classification !== 'NONE';
      const dm = getDayMeta(o.start_date_ist);
      pushUnique({
        key: `ent-${o.id}`,
        date: o.start_date_ist,
        ...dm,
        kind: isHol ? 'govt_holiday' : 'festival',
        titleTa: o.title_ta,
        titleEn: o.title_en,
        subtitleTa: o.short_desc_ta ?? undefined,
        subtitleEn: o.short_desc_en ?? undefined,
        badgeTa: isHol ? 'தமிழ்நாடு அரசு விடுமுறை' : o.category_name_ta || 'பண்டிகை',
        badgeEn: isHol ? 'TN Govt Holiday' : o.category_name_en || 'Festival',
        isTentative: o.is_tentative,
        govtOrderNo: o.govt_order_number,
        priority: isHol ? 1 : 2,
      });
    }

    // 2. Statutory Tamil Nadu Government Holidays from `holidays`
    for (const h of yearHolidaysQuery.data ?? []) {
      if (!h.date.startsWith(mmPrefix)) continue;
      const dm = getDayMeta(h.date);
      pushUnique({
        key: `hol-${h.id}`,
        date: h.date,
        ...dm,
        kind: 'govt_holiday',
        titleTa: h.name.ta,
        titleEn: h.name.en,
        subtitleTa: h.region.ta,
        subtitleEn: h.region.en,
        badgeTa: 'அரசு விடுமுறை',
        badgeEn: 'TN Govt Holiday',
        priority: 1,
      });
    }

    // 3. Festivals from `festivals` (skip if same date+title already added as Govt Holiday)
    const holDateTitles = new Set(
      items
        .filter((i) => i.kind === 'govt_holiday')
        .map((i) => `${i.date}::${i.titleEn.toLowerCase().slice(0, 12)}`)
    );
    for (const f of yearFestivalsQuery.data ?? []) {
      if (!f.date.startsWith(mmPrefix)) continue;
      if (holDateTitles.has(`${f.date}::${f.name.en.toLowerCase().slice(0, 12)}`)) continue;
      const dm = getDayMeta(f.date);
      pushUnique({
        key: `fest-${f.id}`,
        date: f.date,
        ...dm,
        kind: 'festival',
        titleTa: f.name.ta,
        titleEn: f.name.en,
        subtitleTa: f.description.ta,
        subtitleEn: f.description.en,
        badgeTa: f.category === 'temple' ? 'ஆலய விழா' : f.category === 'regional' ? 'சிறப்பு தினம்' : 'முக்கிய பண்டிகை',
        badgeEn: f.category === 'temple' ? 'Temple Festival' : f.category === 'regional' ? 'Special Day' : 'Major Festival',
        priority: 2,
      });
    }

    // 4. DE440s Monthly Virathams (Amavasai, Pournami, Ekadashi, Pradosham, Sashti, Krittikai, Sankatahara Chaturthi)
    for (const v of yearVrathamsQuery.data ?? []) {
      if (!v.date.startsWith(mmPrefix)) continue;
      const dm = getDayMeta(v.date);
      pushUnique({
        key: `vr-${v.id}`,
        date: v.date,
        ...dm,
        kind: 'vratham',
        titleTa: v.name.ta,
        titleEn: v.name.en,
        subtitleTa: v.timing,
        subtitleEn: v.significance.en,
        badgeTa: 'விரத நாள்',
        badgeEn: 'Fasting / Vratham',
        priority: 3,
      });
    }

    // 5. Classical Valarpirai Subha Muhurtham Days
    for (const m of yearMuhurthamsQuery.data ?? []) {
      if (!m.date.startsWith(mmPrefix)) continue;
      const dm = getDayMeta(m.date);
      pushUnique({
        key: `muh-${m.id}`,
        date: m.date,
        ...dm,
        kind: 'muhurtham',
        titleTa: m.category === 'marriage' ? 'வளர்பிறை திருமண முகூர்த்தம்' : 'வளர்பிறை சுப முகூர்த்தம்',
        titleEn: m.category === 'marriage' ? 'Valarpirai Marriage Muhurtham' : 'Valarpirai Auspicious Muhurtham',
        subtitleTa: `${m.timeRange} · ${m.nakshatra.ta}`,
        subtitleEn: `${m.timeRange} · ${m.nakshatra.en}`,
        badgeTa: 'சுப முகூர்த்தம்',
        badgeEn: 'Muhurtham',
        priority: 4,
      });
    }

    return items.sort((a, b) => a.date.localeCompare(b.date) || a.priority - b.priority);
  }, [
    year,
    month,
    days,
    lang,
    enterpriseOccurrencesForMonth,
    yearHolidaysQuery.data,
    yearFestivalsQuery.data,
    yearVrathamsQuery.data,
    yearMuhurthamsQuery.data,
  ]);

  const filteredMonthlyImportantDays = useMemo(
    () =>
      monthListTab === 'all'
        ? monthlyImportantDays
        : monthlyImportantDays.filter((i) => i.kind === monthListTab),
    [monthlyImportantDays, monthListTab]
  );

  const tamilMonthsInView = Array.from(new Set(days.map((d) => t(d.tamilMonth, lang)))).join(' – ');
  const tamilYearSpan = t(getTamilYearSpanLabel(year), lang);

  // Active Day for the Lamp Panchangam Detail Card & Today's Specials Card below the grid
  const activeDayBundle = useCalendarDayBundle(selectedDate, locationId);
  const activeDay = useMemo(() => {
    const inCurrentMonth = days.find((d) => d.date === selectedDate);
    return inCurrentMonth ?? activeDayBundle.data?.calendarDay ?? null;
  }, [days, selectedDate, activeDayBundle.data?.calendarDay]);

  const activePanchangam = activeDayBundle.data?.panchangam ?? null;

  // Determine the highlight title & description for "இன்றைய விசேஷங்கள்"
  const todaySpecial = useMemo(() => {
    if (!activeDay || !activePanchangam) {
      return {
        title: lang === 'ta' ? 'தகவல் கிடைக்கவில்லை' : 'Data Unavailable',
        desc:
          lang === 'ta'
            ? `${selectedDate} தேதிக்கான சரிபார்க்கப்பட்ட பஞ்சாங்கத் தகவல்கள் தற்போது கிடைக்கவில்லை.`
            : `Validated Panchangam data is currently unavailable for ${selectedDate}.`,
      };
    }
    if (activeDay.festivals.length > 0) {
      return {
        title: t(activeDay.festivals[0], lang),
        desc:
          lang === 'ta'
            ? `இன்று ${activeDay.festivals[0].ta} திருநாள் மற்றும் ${activePanchangam.nakshatra.ta} நட்சத்திரம்.`
            : `Today observes ${activeDay.festivals[0].en} with ${activePanchangam.nakshatra.en} star.`,
      };
    }
    if (activeDay.isPournami) {
      return {
        title: lang === 'ta' ? 'பௌர்ணமி விரதம் & வழிபாடு' : 'Pournami Vratham & Worship',
        desc:
          lang === 'ta'
            ? `இன்று பௌர்ணமி மற்றும் ${activePanchangam.nakshatra.ta} நட்சத்திரம் உள்ளது.`
            : `Today is Pournami aligned with ${activePanchangam.nakshatra.en} Nakshatra.`,
      };
    }
    if (activeDay.isAmavasai) {
      return {
        title: lang === 'ta' ? 'அமாவாசை விரதம்' : 'Amavasai Observance',
        desc:
          lang === 'ta'
            ? `இன்று அமாவாசை திதி மற்றும் ${activePanchangam.nakshatra.ta} நட்சத்திரம் உள்ளது.`
            : `Today is Amavasai aligned with ${activePanchangam.nakshatra.en} Nakshatra.`,
      };
    }
    if (activeDay.isPradosham) {
      return {
        title: lang === 'ta' ? 'பிரதோஷம் · சிவ வழிபாடு' : 'Pradosham · Shiva Worship',
        desc:
          lang === 'ta'
            ? 'மாலை 04:30 – 06:00 சிவபெருமான் & நந்தி தரிசனத்திற்கு உகந்த நாள்.'
            : 'Evening 04:30 – 06:00 PM is auspicious for Shiva & Nandi darshan.',
      };
    }
    if (activeDay.isEkadashi) {
      return {
        title: lang === 'ta' ? 'ஏகாதசி விரதம்' : 'Ekadashi Vratham',
        desc:
          lang === 'ta'
            ? `இன்று ஏகாதசி விரதம் மற்றும் ${activePanchangam.nakshatra.ta} நட்சத்திரம் உள்ளது.`
            : `Sacred Ekadashi fasting day with ${activePanchangam.nakshatra.en} star.`,
      };
    }
    if (activeDay.isMuhurtham) {
      return {
        title: lang === 'ta' ? 'சுப முகூர்த்த தினம்' : 'Subha Muhurtham Day',
        desc:
          lang === 'ta'
            ? `திருமணம் & சுப காரியங்களுக்கு உகந்த ${activePanchangam.nakshatra.ta} நட்சத்திர நாள்.`
            : `Auspicious ceremony day aligned with ${activePanchangam.nakshatra.en} star.`,
      };
    }
    return {
      title:
        lang === 'ta'
          ? `${activePanchangam.nakshatra.ta} நட்சத்திரம்`
          : `${activePanchangam.nakshatra.en} Nakshatra`,
      desc:
        lang === 'ta'
          ? `இன்று ${activePanchangam.nakshatra.ta} நட்சத்திரம் மற்றும் ${activePanchangam.yoga.ta} உள்ளது.`
          : `Today features ${activePanchangam.nakshatra.en} Nakshatra and ${activePanchangam.yoga.en}.`,
    };
  }, [activeDay, activePanchangam, lang, selectedDate]);

  const matchesFilter = (d: CalendarDayRecord): boolean => {
    const entItems = getEnterpriseEventsForDate(d.date);
    if (filter === 'all') return true;
    if (filter === 'festivals') return d.festivals.length > 0 || entItems.length > 0;
    if (filter === 'muhurtham') return d.isMuhurtham;
    if (filter === 'vratham') {
      return (
        d.vrathams.length > 0 ||
        entItems.some((e) => e.category_code === 'FASTING_OBSERVANCES')
      );
    }
    if (filter === 'holidays') {
      return (
        d.holidays.length > 0 ||
        entItems.some((e) => e.holiday_classification !== 'NONE')
      );
    }
    if (filter === 'karinaal') return d.isKarinaal;
    return true;
  };

  const prevMonth = () => {
    if (month === 1) {
      if (year > minYear) {
        setYear((y) => y - 1);
        setMonth(12);
      }
    } else {
      setMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (month === 12) {
      if (year < maxYear) {
        setYear((y) => y + 1);
        setMonth(1);
      }
    } else {
      setMonth((m) => m + 1);
    }
  };

  const jumpToToday = () => {
    setYear(yearNumbers.includes(localToday.year) ? localToday.year : minYear);
    setMonth(localToday.month);
    setSelectedDate(localToday.isoDate);
    setViewMode('monthly');
  };

  const handleOpenDay = (d: CalendarDayRecord) => {
    setSelectedDate(d.date);
    navigate(`/panchangam?date=${d.date}`);
  };

  const activeMonthLabel = MONTH_NAMES[(activeDay?.month ?? month) - 1] ?? MONTH_NAMES[0];

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-3">
      {/* ====================================================================
          1. EXISTING TOP MONTH/YEAR CONTROL CARD (PRESERVED EXACTLY!)
         ==================================================================== */}
      <div className="relative overflow-hidden rounded-2xl border-2 border-[#D4AF37] bg-gradient-to-br from-[#062C1D] via-[#0B3E2B] to-[#114F38] p-4 text-[#FAF7F0] shadow-[0_10px_26px_-10px_rgba(6,44,29,0.48)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#F4DA84]">
            {tamilMonthsInView || t(MONTH_NAMES[month - 1], lang)} · {tamilYearSpan}
          </span>
          <div className="flex items-center gap-1.5">
            {currentYearMeta?.status === 'ARCHIVED' ? (
              <PillBadge tone="neutral">
                <Archive className="h-3 w-3" />
                {lang === 'ta' ? 'வரலாறு' : 'Archive'}
              </PillBadge>
            ) : (
              <PillBadge tone="gold">
                {lang === 'ta' ? 'பாரம்பரிய தமிழ் காலண்டர்' : 'Traditional Tamil Calendar'}
              </PillBadge>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={prevMonth}
              disabled={year === minYear && month === 1}
              aria-label="Previous Month"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5C158]/40 bg-white/10 text-white transition hover:bg-white/20 active:scale-95 disabled:opacity-35"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="flex h-10 items-center gap-1.5 rounded-xl border border-[#E5C158]/50 bg-[#061E16]/60 px-3.5 text-sm font-extrabold text-white shadow-xs transition hover:bg-[#061E16]/85 active:scale-[0.98]"
            >
              <span className="font-serif text-base sm:text-lg">
                {t(MONTH_NAMES[month - 1], lang)} {year}
              </span>
              <ChevronDown className="h-4 w-4 text-[#F4DA84]" />
            </button>

            <button
              type="button"
              onClick={nextMonth}
              disabled={year === maxYear && month === 12}
              aria-label="Next Month"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5C158]/40 bg-white/10 text-white transition hover:bg-white/20 active:scale-95 disabled:opacity-35"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={jumpToToday}
              className="flex h-10 items-center gap-1 rounded-xl border border-[#A67C12] bg-gradient-to-br from-[#F4DA84] to-[#C99A2E] px-3 text-xs font-extrabold text-[#061E16] shadow-xs transition hover:brightness-105 active:scale-95"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{lang === 'ta' ? 'இன்று' : 'Today'}</span>
            </button>
          </div>

          {/* Monthly / Yearly Segmented Control */}
          <div className="inline-flex rounded-xl border border-[#E5C158]/35 bg-[#061E16]/55 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setViewMode('monthly')}
              className={`rounded-lg px-3 py-1.5 transition ${
                viewMode === 'monthly'
                  ? 'bg-gradient-to-br from-[#F4DA84] to-[#C99A2E] text-[#061E16] shadow-xs'
                  : 'text-[#FAF7F0]/85 hover:text-white'
              }`}
            >
              {lang === 'ta' ? 'மாதம்' : 'Month'}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('yearly')}
              className={`rounded-lg px-3 py-1.5 transition ${
                viewMode === 'yearly'
                  ? 'bg-gradient-to-br from-[#F4DA84] to-[#C99A2E] text-[#061E16] shadow-xs'
                  : 'text-[#FAF7F0]/85 hover:text-white'
              }`}
            >
              {lang === 'ta' ? 'ஆண்டு' : 'Year'}
            </button>
          </div>
        </div>
      </div>

      {/* ====================================================================
          2. EXISTING FILTER CHIPS ROW (PRESERVED EXACTLY!)
         ==================================================================== */}
      {viewMode === 'monthly' && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
          {(
            [
              ['all', { ta: 'அனைத்தும்', en: 'All' }],
              ['festivals', { ta: 'பண்டிகைகள்', en: 'Festivals' }],
              ['muhurtham', { ta: 'முகூர்த்தம்', en: 'Muhurtham' }],
              ['vratham', { ta: 'விரதம்', en: 'Vratham' }],
              ['holidays', { ta: 'விடுமுறை', en: 'Holidays' }],
              ['karinaal', { ta: 'கரிநாள்', en: 'Karinaal' }],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition active:scale-95 ${
                filter === k
                  ? 'border border-[#073623] bg-[#073623] text-[#F4DA84] shadow-xs'
                  : 'border border-[#DFC06B] bg-[#FFFDF5] text-[#073623] hover:border-[#C59B27]'
              }`}
            >
              {t(lbl, lang)}
            </button>
          ))}
        </div>
      )}

      {viewMode === 'monthly' ? (
        <>
          {/* ================================================================
              3. ROYAL EMERALD-HEADER MONTHLY CALENDAR GRID + BEAUTIFIED LEGEND
             ================================================================ */}
          <div className="overflow-hidden rounded-2xl border-2 border-[#D4AF37] bg-[#FFFDF5] shadow-[0_8px_24px_-10px_rgba(7,54,35,0.18)]">
            <div onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd} className="select-none">
              {/* Royal Deep Emerald Weekday Header Strip (Matches Image 1) */}
              <div className="grid grid-cols-7 divide-x divide-[#D4AF37]/30 bg-[#073623] text-center">
                {WEEKDAY_SHORT.map((w, idx) => (
                  <div
                    key={idx}
                    className={`py-2.5 font-serif text-xs font-extrabold sm:text-sm ${
                      idx === 0 ? 'text-[#FCA5A5]' : 'text-[#F4DA84]'
                    }`}
                  >
                    {t(w, lang)}
                  </div>
                ))}
              </div>

              {/* 7-Column Royal Ivory Calendar Grid */}
              <div className="grid grid-cols-7 gap-1 p-2 sm:gap-1.5 sm:p-3">
                {Array.from({ length: firstDow }).map((_, i) => (
                  <div
                    key={`empty-${i}`}
                    className="min-h-[58px] rounded-xl bg-[#F7F0DC]/55 sm:min-h-[74px]"
                  />
                ))}

                {days.map((d) => {
                  const isSelected = d.date === selectedDate;
                  const isToday = d.date === localToday.isoDate;
                  const isSunday = new Date(Date.UTC(d.year, d.month - 1, d.day)).getUTCDay() === 0;
                  const dimmed = !matchesFilter(d);
                  const entEvents = getEnterpriseEventsForDate(d.date);
                  const hasTnGovtHoliday = entEvents.some((e) => e.holiday_classification !== 'NONE');
                  const baseIcons = getDayEventIcons(d);
                  const mergedIcons: CalendarEventIconKind[] =
                    entEvents.length > 0 && !baseIcons.includes('festival')
                      ? ['festival', ...baseIcons]
                      : baseIcons;
                  const eventIcons = mergedIcons.slice(0, 2);
                  const extraCount = Math.max(0, entEvents.length - 1);

                  return (
                    <button
                      key={d.date}
                      type="button"
                      onClick={() => handleOpenDay(d)}
                      aria-label={`${d.date} ${t(d.tamilMonth, lang)} ${d.tamilDate}`}
                      className={`flex min-h-[58px] min-w-0 flex-col justify-between rounded-xl border p-1.5 text-left transition active:scale-95 sm:min-h-[74px] sm:p-2 ${
                        isSelected
                          ? 'border-[#D4AF37] bg-[#073623] text-white shadow-md ring-1 ring-[#F4DA84]/60'
                          : isToday
                            ? 'border-2 border-[#073623] bg-[#F7E8B6]'
                            : hasTnGovtHoliday
                              ? 'border-[#DC2626]/60 bg-[#FEF2F2]'
                              : d.isMuhurtham
                                ? 'border-[#DFC06B] bg-[#FFFBF0]'
                                : 'border-[#EBD9A8]/80 bg-white hover:border-[#C59B27] hover:bg-[#FFFBF0]'
                      } ${dimmed ? 'opacity-25' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-0.5">
                        <span
                          className={`text-[14.5px] font-extrabold leading-none tabular-nums sm:text-base ${
                            isSelected
                              ? 'text-white'
                              : isSunday || d.holidays.length > 0 || hasTnGovtHoliday
                                ? 'text-[#B91C1C]'
                                : 'text-[#0B2B1E]'
                          }`}
                        >
                          {d.day}
                        </span>
                        <span
                          className={`text-[10.5px] font-bold leading-none tabular-nums sm:text-[11.5px] ${
                            isSelected ? 'text-[#F4DA84]' : 'text-[#0F5132]'
                          }`}
                        >
                          {d.tamilDate}
                        </span>
                      </div>

                      <div className="mt-1 flex min-h-[18px] items-center justify-center gap-0.5">
                        {hasTnGovtHoliday && (
                          <span
                            title={lang === 'ta' ? 'தமிழ்நாடு அரசு விடுமுறை' : 'TN Govt Holiday'}
                            className={`rounded px-1 text-[8px] font-extrabold leading-tight ${
                              isSelected
                                ? 'bg-[#FCA5A5] text-[#450A0A]'
                                : 'bg-[#B91C1C] text-white'
                            }`}
                          >
                            TN
                          </span>
                        )}
                        {eventIcons.map((kind) => (
                          <CalendarEventIcon key={kind} kind={kind} size={15} />
                        ))}
                        {extraCount > 0 && (
                          <span
                            className={`text-[9px] font-extrabold ${
                              isSelected ? 'text-[#F4DA84]' : 'text-[#7A5B0B]'
                            }`}
                          >
                            +{extraCount}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ==============================================================
                4. BEAUTIFIED சிறப்பு தினக் குறியீடுகள் (ROYAL GOLD LEGEND)
               ============================================================== */}
            <div className="border-t-2 border-[#EBD69C] bg-gradient-to-b from-[#FBF4E1] to-[#F7ECD0] px-3 py-3.5 sm:px-4">
              <div className="mb-2.5 text-center">
                <div className="font-serif text-[13.5px] font-extrabold text-[#073623] sm:text-sm">
                  {lang === 'ta' ? 'சிறப்பு தினக் குறியீடுகள்' : 'Special Day Symbols'}
                </div>
                <GoldenLotusDivider className="mt-1 max-w-[220px]" />
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {LEGEND_KINDS.map((kind) => (
                  <div
                    key={kind}
                    className="flex items-center gap-2 rounded-xl border border-[#DFC06B] bg-[#FFFDF7] px-2.5 py-2 shadow-[0_2px_6px_-2px_rgba(7,54,35,0.08)]"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#E5C158]/70 bg-[#FAF2DC]">
                      <CalendarEventIcon kind={kind} size={17} />
                    </span>
                    <span className="truncate text-[12px] font-bold text-[#073623]">
                      {t(CALENDAR_EVENT_META[kind].label, lang)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ================================================================
              5. IMAGE 1 GLOWING LAMP (விளக்கு) PANCHANGAM DETAIL CARD
             ================================================================ */}
          {!monthQuery.isLoading && !monthQuery.data?.available && (
            <div className="rounded-2xl border-2 border-[#D4AF37] bg-[#FFFDF5] p-5 text-center text-xs font-bold text-[#7A5B0B]">
              {monthQuery.data?.unavailableMessage
                ? t(monthQuery.data.unavailableMessage, lang)
                : lang === 'ta'
                  ? `${year} ஆண்டிற்கான காலண்டர் தரவுகள் தற்போது கிடைக்கவில்லை.`
                  : `Validated calendar data is currently unavailable for ${year}.`}
            </div>
          )}

          {activeDay && activePanchangam ? (
          <section className="relative pt-3">
            {/* Floating Centered Deep Emerald Date Pill */}
            <div className="relative z-20 -mb-4 flex items-center justify-center">
              <div className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#E5C158] bg-[#073623] px-5 py-1.5 shadow-md">
                <GoldTempleIcon className="h-4 w-4 shrink-0" />
                <span className="font-serif text-[14px] font-extrabold text-[#F6DC84] sm:text-[15px]">
                  {activeDay.day} {t(activeMonthLabel, lang)} {activeDay.year} – {t(activeDay.weekday, lang)}
                </span>
              </div>
            </div>

            <div className="rounded-2xl border-2 border-[#D4AF37] bg-[#FFFDF5] px-3 pb-3.5 pt-7 shadow-[0_10px_24px_-10px_rgba(7,54,35,0.22)] sm:px-4">
              {/* Top 2-Part Split: Left Ornate Lamp Medallion + Right Panchangam Rows */}
              <div className="flex items-center gap-3 sm:gap-4">
                {/* Left: Ornate Gold Circular Lamp Medallion + Tamil Month Ribbon */}
                <div className="flex w-[112px] shrink-0 flex-col items-center sm:w-[136px]">
                  <div className="relative flex h-[106px] w-[106px] items-center justify-center rounded-full border-[3px] border-[#D4AF37] bg-[#073623] p-1 shadow-[0_6px_18px_-4px_rgba(7,54,35,0.45)] ring-2 ring-[#F4DA84]/45 sm:h-[124px] sm:w-[124px]">
                    <img
                      src="/assets/home-festival-lamp.jpg"
                      alt={lang === 'ta' ? 'மங்கள விளக்கு' : 'Sacred Tamil Deepam'}
                      className="h-full w-full rounded-full object-cover"
                    />
                  </div>
                  <div className="-mt-3 relative z-10 rounded-full border-[1.5px] border-[#E5C158] bg-[#073623] px-3 py-1 text-center font-serif text-[11.5px] font-extrabold text-[#F6DC84] shadow sm:px-3.5 sm:text-xs">
                    {t(activeDay.tamilMonth, lang)} {lang === 'ta' ? 'மாதம்' : 'Month'}
                  </div>
                </div>

                {/* Right: 4 Pancha Angas + Sunrise/Sunset */}
                <div className="min-w-0 flex-1 space-y-1.5 text-[12px] sm:text-[13.5px]">
                  <div className="flex items-center gap-1.5">
                    <Star className="h-3.5 w-3.5 shrink-0 fill-[#EAB308] text-[#B45309]" />
                    <span className="font-bold text-[#15241E]">
                      {lang === 'ta' ? 'நட்சத்திரம்' : 'Star'} :
                    </span>
                    <span className="truncate font-bold text-[#073623]">
                      {t(activePanchangam.nakshatra, lang)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Moon className="h-3.5 w-3.5 shrink-0 fill-[#073623] text-[#073623]" />
                    <span className="font-bold text-[#15241E]">
                      {lang === 'ta' ? 'திதி' : 'Tithi'} :
                    </span>
                    <span className="truncate font-bold text-[#073623]">
                      {t(activePanchangam.tithi, lang)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#0F5132]" />
                    <span className="font-bold text-[#15241E]">
                      {lang === 'ta' ? 'யோகம்' : 'Yogam'} :
                    </span>
                    <span className="truncate font-bold text-[#073623]">
                      {t(activePanchangam.yoga, lang)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Hourglass className="h-3.5 w-3.5 shrink-0 text-[#B45309]" />
                    <span className="font-bold text-[#15241E]">
                      {lang === 'ta' ? 'கரணம்' : 'Karanam'} :
                    </span>
                    <span className="truncate font-bold text-[#073623]">
                      {t(activePanchangam.karana, lang)}
                    </span>
                  </div>

                  <div className="border-t border-[#EAD499] pt-1.5 space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1.5 font-bold text-[#15241E]">
                        <SunriseMiniIcon />
                        {lang === 'ta' ? 'சூரிய உதயம்' : 'Sunrise'}
                      </span>
                      <span className="font-extrabold tabular-nums text-[#073623]">
                        {activePanchangam.sunrise}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1.5 font-bold text-[#15241E]">
                        <SunsetMiniIcon />
                        {lang === 'ta' ? 'சூரிய அஸ்தமனம்' : 'Sunset'}
                      </span>
                      <span className="font-extrabold tabular-nums text-[#073623]">
                        {activePanchangam.sunset}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Soft Sage-Green 3-Column Strip: Rahu, Yamagandam, Kuligai */}
              <div className="mt-3.5 grid grid-cols-3 divide-x divide-[#A8C98A] rounded-xl border border-[#B8D89B] bg-[#DFEFCD] px-1 py-2 text-center">
                <div className="min-w-0 px-1">
                  <div className="flex items-center justify-center gap-1 text-[10.5px] font-extrabold text-[#073623] sm:text-xs">
                    <Clock className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{lang === 'ta' ? 'ராகு காலம்' : 'Rahu'}</span>
                  </div>
                  <div className="mt-0.5 text-[9.5px] font-bold leading-tight tabular-nums text-[#163B25] sm:text-[11px]">
                    {activePanchangam.rahuKalam}
                  </div>
                </div>

                <div className="min-w-0 px-1">
                  <div className="flex items-center justify-center gap-1 text-[10.5px] font-extrabold text-[#073623] sm:text-xs">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#15803D]" />
                    <span className="truncate">{lang === 'ta' ? 'எமகண்டம்' : 'Yama'}</span>
                  </div>
                  <div className="mt-0.5 text-[9.5px] font-bold leading-tight tabular-nums text-[#163B25] sm:text-[11px]">
                    {activePanchangam.yamagandam}
                  </div>
                </div>

                <div className="min-w-0 px-1">
                  <div className="flex items-center justify-center gap-1 text-[10.5px] font-extrabold text-[#073623] sm:text-xs">
                    <TinyLotusGreen />
                    <span className="truncate">{lang === 'ta' ? 'குளிகை' : 'Kuligai'}</span>
                  </div>
                  <div className="mt-0.5 text-[9.5px] font-bold leading-tight tabular-nums text-[#163B25] sm:text-[11px]">
                    {activePanchangam.kuligai}
                  </div>
                </div>
              </div>
            </div>
          </section>
          ) : null}

          {/* ================================================================
              6. IMAGE 1 இன்றைய விசேஷங்கள் + VERIFIED FESTIVALS & TN GOVT HOLIDAYS
             ================================================================ */}
          <section className="rounded-2xl border-2 border-[#D4AF37] bg-[#073623] p-2.5 shadow-[0_10px_24px_-10px_rgba(7,54,35,0.42)] space-y-2">
            <div className="flex items-center justify-center gap-2 pb-1 pt-0.5">
              <span className="h-[1px] w-10 bg-gradient-to-r from-transparent to-[#F4DA84]/70" />
              <h2 className="font-serif text-[15px] font-extrabold text-[#F6DC84] sm:text-base">
                {lang === 'ta' ? 'இன்றைய விசேஷங்கள் & பண்டிகைகள்' : "Today's Festivals & Highlights"}
              </h2>
              <span className="h-[1px] w-10 bg-gradient-to-l from-transparent to-[#F4DA84]/70" />
            </div>

            {/* Verified Enterprise Festivals, Multi-Day Spans, Tentative Lunar Dates & TN Govt Holidays */}
            {activeDateEnterpriseFestivals.length > 0 && (
              <div className="space-y-2">
                {activeDateEnterpriseFestivals.map((fest) => {
                  const isTnHoliday = fest.holiday_classification !== 'NONE';
                  const imgUrl = resolveFestivalImageUrl(fest.primary_image_url);
                  const descText =
                    lang === 'ta'
                      ? fest.short_desc_ta || fest.full_desc_ta || fest.short_desc_en
                      : fest.short_desc_en || fest.full_desc_en || fest.short_desc_ta;
                  const regionsLabel =
                    lang === 'ta'
                      ? (fest.region_names_ta ?? []).filter(Boolean).join(', ')
                      : (fest.region_names_en ?? []).filter(Boolean).join(', ');

                  return (
                    <div
                      key={fest.id}
                      className={`rounded-xl border p-3 ${
                        isTnHoliday
                          ? 'border-[#DC2626]/60 bg-[#FFF8F6]'
                          : 'border-[#E5C158] bg-[#FFFDF5]'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        {imgUrl ? (
                          <img
                            src={imgUrl}
                            alt={lang === 'ta' ? fest.title_ta : fest.title_en}
                            className="h-12 w-12 shrink-0 rounded-xl border border-[#DFC06B] object-cover"
                          />
                        ) : (
                          <CrimsonTempleBadge />
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-serif text-[14.5px] font-extrabold text-[#073623]">
                              {lang === 'ta' ? fest.title_ta : fest.title_en}
                            </span>
                            {lang === 'ta' && fest.title_en && fest.title_en !== fest.title_ta && (
                              <span className="text-[11px] font-semibold text-[#55645C]">
                                ({fest.title_en})
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {isTnHoliday && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#B91C1C] px-2 py-0.5 text-[10px] font-extrabold text-white">
                                <Landmark className="h-3 w-3" />
                                {formatTnHolidayLabel(fest.holiday_classification)}
                                {fest.govt_order_number ? ` · ${fest.govt_order_number}` : ''}
                              </span>
                            )}
                            {fest.is_tentative && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400 bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                                <AlertTriangle className="h-3 w-3" />
                                {lang === 'ta'
                                  ? 'கணிப்புத் தேதி (பிறை தரிசனத்திற்கு உட்பட்டது)'
                                  : 'Tentative (Subject to Moon Sighting)'}
                              </span>
                            )}
                            {fest.is_multi_day && (
                              <span className="rounded-full border border-[#D4AF37] bg-[#FBF3DC] px-2 py-0.5 text-[10px] font-bold text-[#7A5B0B]">
                                {fest.start_date_ist} → {fest.end_date_ist}
                              </span>
                            )}
                            {fest.category_name_en && (
                              <span className="rounded-full bg-[#EAF5EF] px-2 py-0.5 text-[10px] font-bold text-[#0F5132]">
                                {lang === 'ta' ? fest.category_name_ta : fest.category_name_en}
                              </span>
                            )}
                            {regionsLabel && (
                              <span className="rounded-full bg-[#F3F0E6] px-2 py-0.5 text-[10px] font-semibold text-[#55645C]">
                                {regionsLabel}
                              </span>
                            )}
                          </div>

                          {descText && (
                            <p className="text-xs font-medium leading-relaxed text-[#2C3E35]">
                              {descText}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Panchangam Highlight & Fasting Summary Card */}
            <Link
              to={`/panchangam?date=${activeDay?.date ?? selectedDate}`}
              className="group flex items-center justify-between gap-3 rounded-xl border border-[#E5C158] bg-[#FFFDF5] px-3 py-3 transition hover:bg-[#FFF9E6] active:scale-[0.99]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <CrimsonTempleBadge />
                <div className="min-w-0">
                  <div className="truncate font-serif text-[14.5px] font-extrabold text-[#8B1A1A] sm:text-[15.5px]">
                    {todaySpecial.title}
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs font-medium text-[#2C3E35]">
                    {todaySpecial.desc}
                  </p>
                  {activeDay && activeDay.vrathams.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {activeDay.vrathams.map((v, i) => (
                        <span
                          key={i}
                          className="rounded-full bg-[#FBF3DC] px-2 py-0.5 text-[10px] font-bold text-[#7A5B0B]"
                        >
                          {t(v, lang)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-[#073623] transition-transform group-hover:translate-x-0.5" />
            </Link>
          </section>

          {/* ================================================================
              7. CHRONOLOGICAL MONTHLY HOLIDAYS, GOVT HOLIDAYS, FESTIVALS & IMPORTANT DAYS
             ================================================================ */}
          <section className="overflow-hidden rounded-2xl border-2 border-[#D4AF37] bg-[#FFFDF5] shadow-[0_10px_24px_-10px_rgba(7,54,35,0.22)]">
            <div className="bg-gradient-to-r from-[#062C1D] via-[#0B4730] to-[#062C1D] px-4 py-3 text-center">
              <h2 className="font-serif text-[15px] font-extrabold text-[#F6DC84] sm:text-base">
                {lang === 'ta'
                  ? `${t(MONTH_NAMES[month - 1], 'ta')} ${year} — அரசு விடுமுறை, பண்டிகைகள் & முக்கிய நாட்கள்`
                  : `${t(MONTH_NAMES[month - 1], 'en')} ${year} — Govt Holidays, Festivals & Important Days`}
              </h2>
              <p className="mt-0.5 text-[11px] font-semibold text-[#E5EFE9]/85">
                {tamilMonthsInView || t(MONTH_NAMES[month - 1], lang)} · {tamilYearSpan}
              </p>
            </div>

            {/* Inner Category Filter Chips with Live Counts */}
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto border-b border-[#EAD499] bg-[#FBF6E6] px-3 py-2.5">
              {(
                [
                  ['all', lang === 'ta' ? 'அனைத்தும்' : 'All', monthlyImportantDays.length],
                  [
                    'govt_holiday',
                    lang === 'ta' ? 'அரசு விடுமுறை' : 'Govt Holidays',
                    monthlyImportantDays.filter((i) => i.kind === 'govt_holiday').length,
                  ],
                  [
                    'festival',
                    lang === 'ta' ? 'பண்டிகைகள்' : 'Festivals',
                    monthlyImportantDays.filter((i) => i.kind === 'festival').length,
                  ],
                  [
                    'vratham',
                    lang === 'ta' ? 'விரதம்' : 'Vratham',
                    monthlyImportantDays.filter((i) => i.kind === 'vratham').length,
                  ],
                  [
                    'muhurtham',
                    lang === 'ta' ? 'முகூர்த்தம்' : 'Muhurtham',
                    monthlyImportantDays.filter((i) => i.kind === 'muhurtham').length,
                  ],
                ] as const
              ).map(([tabKey, label, cnt]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setMonthListTab(tabKey)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                    monthListTab === tabKey
                      ? tabKey === 'govt_holiday'
                        ? 'bg-[#B91C1C] text-white shadow-xs'
                        : 'bg-[#073623] text-[#F4DA84] shadow-xs'
                      : 'border border-[#DFC06B] bg-white text-[#073623] hover:border-[#C59B27]'
                  }`}
                >
                  <span>{label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] tabular-nums ${
                      monthListTab === tabKey ? 'bg-white/20 text-white' : 'bg-[#FBF3DC] text-[#7A5B0B]'
                    }`}
                  >
                    {cnt}
                  </span>
                </button>
              ))}
            </div>

            {/* Chronological Line-by-Line Monthly Events List */}
            <div className="divide-y divide-[#EFE3C2]">
              {filteredMonthlyImportantDays.length === 0 ? (
                <div className="p-6 text-center text-xs font-semibold text-[#5C665E]">
                  {lang === 'ta'
                    ? `${t(MONTH_NAMES[month - 1], 'ta')} ${year} மாதத்தில் இந்தப் பிரிவில் நிகழ்வுகள் இல்லை.`
                    : `No events in this category for ${t(MONTH_NAMES[month - 1], 'en')} ${year}.`}
                </div>
              ) : (
                filteredMonthlyImportantDays.map((item) => {
                  const isGovt = item.kind === 'govt_holiday';
                  const isFest = item.kind === 'festival';
                  const isMuh = item.kind === 'muhurtham';
                  const tileCls = isGovt
                    ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
                    : isFest
                      ? 'border-[#E5C158] bg-[#FFF8E1] text-[#7A5B0B]'
                      : isMuh
                        ? 'border-[#FCD34D] bg-[#FEFCE8] text-[#854D0E]'
                        : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D]';
                  const badgeCls = isGovt
                    ? 'bg-[#B91C1C] text-white'
                    : isFest
                      ? 'bg-[#073623] text-[#F4DA84]'
                      : isMuh
                        ? 'bg-[#D97706] text-white'
                        : 'bg-[#E6F4EA] text-[#0F5132] border border-[#A7F3D0]';

                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setSelectedDate(item.date);
                        navigate(`/panchangam?date=${item.date}`);
                      }}
                      className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition hover:bg-[#FFF9E8] active:bg-[#FBF3DC]"
                    >
                      {/* Chronological Date Badge */}
                      <div
                        className={`flex w-14 shrink-0 flex-col items-center justify-center rounded-xl border py-1.5 text-center ${tileCls}`}
                      >
                        <span className="font-serif text-lg font-extrabold leading-none tabular-nums">
                          {String(item.dayNum).padStart(2, '0')}
                        </span>
                        <span className="mt-0.5 text-[10px] font-bold leading-tight">
                          {item.weekdayLabel}
                        </span>
                      </div>

                      {/* Event Title, Badges & Tamil Date */}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${badgeCls}`}>
                            {isGovt && <Landmark className="h-2.5 w-2.5" />}
                            {lang === 'ta' ? item.badgeTa : item.badgeEn}
                          </span>
                          {item.tamilLabel && (
                            <span className="text-[10.5px] font-bold text-[#0F5132]">
                              {item.tamilLabel}
                            </span>
                          )}
                          {item.isTentative && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[9.5px] font-extrabold text-amber-900">
                              {lang === 'ta' ? 'கணிப்புத் தேதி' : 'Tentative'}
                            </span>
                          )}
                        </div>
                        <div className="font-serif text-[13.5px] font-extrabold leading-snug text-[#073623] sm:text-sm">
                          {lang === 'ta' ? item.titleTa : item.titleEn}
                        </div>
                        {(item.subtitleTa || item.subtitleEn) && (
                          <p className="line-clamp-1 text-[11px] font-medium text-[#4A564E]">
                            {lang === 'ta' ? item.subtitleTa || item.subtitleEn : item.subtitleEn || item.subtitleTa}
                          </p>
                        )}
                      </div>

                      <ChevronRight className="h-4 w-4 shrink-0 text-[#7A5B0B]" />
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* Non-intrusive below-calendar ad slots (Hidden when disabled) */}
          <MithraLocalAdSlot
            webPlacementKey="mithra_web_monthly_bottom"
            androidPlacementKey="mithra_app_monthly_bottom"
          />
          <AdSensePlacement slotKey="web_monthly_calendar" />
          <AdMobBanner slotKey="android_monthly_banner" />
        </>
      ) : (
        /* Yearly 12-Month Overview Cards (From Real PostgreSQL API Data) */
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {MONTH_NAMES.map((mName, idx) => {
            const mNum = idx + 1;
            const mmPrefix = `${year}-${String(mNum).padStart(2, '0')}`;
            const entMonthItems = enterpriseOccurrencesForMonth.filter(
              (o) => o.start_date_ist.startsWith(mmPrefix) || o.end_date_ist.startsWith(mmPrefix)
            );
            const festCount =
              (yearFestivalsQuery.data ?? []).filter((f) => f.date.startsWith(mmPrefix)).length +
              entMonthItems.length;
            const muhCount = (yearMuhurthamsQuery.data ?? []).filter((m) => m.date.startsWith(mmPrefix)).length;
            const holCount =
              (yearHolidaysQuery.data ?? []).filter((h) => h.date.startsWith(mmPrefix)).length +
              entMonthItems.filter((o) => o.holiday_classification !== 'NONE').length;

            return (
              <MithraCard key={mNum} ornate className="flex flex-col justify-between p-4">
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif text-base font-bold text-[#073623]">
                      {t(mName, lang)} {year}
                    </h3>
                    <PillBadge tone="gold">{lang === 'ta' ? `மாதம் ${mNum}` : `Month ${mNum}`}</PillBadge>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-xl bg-[#FAF7F0] p-2">
                      <div className="font-bold text-[#073623]">{festCount}</div>
                      <div className="text-[11px] text-[#55645C]">
                        {lang === 'ta' ? 'பண்டிகை' : 'Festivals'}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FBF5E4] p-2">
                      <div className="font-bold text-[#7A5B0B]">{muhCount}</div>
                      <div className="text-[11px] text-[#7A5B0B]">
                        {lang === 'ta' ? 'முகூர்த்தம்' : 'Muhurtham'}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FEF2F2] p-2">
                      <div className="font-bold text-[#991B1B]">{holCount}</div>
                      <div className="text-[11px] text-[#991B1B]">
                        {lang === 'ta' ? 'விடுமுறை' : 'Holidays'}
                      </div>
                    </div>
                  </div>
                </div>
                <MithraButton
                  variant="outline"
                  size="sm"
                  className="mt-3 w-full"
                  onClick={() => {
                    setMonth(mNum);
                    setViewMode('monthly');
                  }}
                >
                  <CalendarIcon className="h-3.5 w-3.5" />
                  {lang === 'ta' ? 'மாதத்தைத் திற' : 'Open Month'}
                </MithraButton>
              </MithraCard>
            );
          })}
        </div>
      )}

      {/* Native Month & Year Picker Bottom Sheet */}
      <BottomSheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title={lang === 'ta' ? 'மாதம் & ஆண்டு தேர்ந்தெடு' : 'Select Month & Year'}
        subtitle={
          lang === 'ta'
            ? 'விரைவாக எந்த மாதத்திற்கும் செல்லலாம்'
            : 'Jump directly to any published year & month'
        }
      >
        <div className="space-y-4">
          <div>
            <div className="mb-2 text-xs font-bold text-[#073623]">
              {lang === 'ta' ? 'ஆண்டு (Year)' : 'Year'}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {sortedYears.map((y) => (
                <button
                  key={y.year}
                  type="button"
                  onClick={() => setYear(y.year)}
                  className={`rounded-2xl border py-2.5 text-center text-sm font-bold transition active:scale-95 ${
                    y.year === year
                      ? 'border-[#073623] bg-[#073623] text-[#F4DA84]'
                      : 'border-[#EAE3D2] bg-white text-[#15241E]'
                  }`}
                >
                  {y.year}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 text-xs font-bold text-[#073623]">
              {lang === 'ta' ? 'மாதம் (Month)' : 'Month'}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {MONTH_NAMES.map((mName, idx) => {
                const mVal = idx + 1;
                return (
                  <button
                    key={mVal}
                    type="button"
                    onClick={() => {
                      setMonth(mVal);
                      setViewMode('monthly');
                      setPickerOpen(false);
                    }}
                    className={`rounded-2xl border py-2.5 text-center text-xs font-bold transition active:scale-95 ${
                      mVal === month
                        ? 'border-[#D4AF37] bg-[#FBF5E4] text-[#073623]'
                        : 'border-[#EAE3D2] bg-white text-[#15241E]'
                    }`}
                  >
                    {t(mName, lang)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
