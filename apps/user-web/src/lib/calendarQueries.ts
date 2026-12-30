import { useQuery } from '@tanstack/react-query';
import { MithraApi } from '@mithra/api-client';
import {
  findIndiaLocationById,
  resolveIndiaLocationById,
} from '@mithra/shared-utils';
import type {
  BilingualText,
  CalendarDayRecord,
  DailyGocharaPlanetPosition,
  DailyGocharaRecord,
  HolidayType,
  HoroscopeEntry,
  HoroscopePeriod,
  Language,
  LocationInfo,
  NavagrahaCode,
  PanchangamDailyRecord,
  RasiCode,
} from '@mithra/types';
import { useUserStore } from '../store/useUserStore';
import {
  fetchWithOfflineFallback,
  getOfflineFestivalsRaw,
  getOfflineHolidaysRaw,
  getOfflineMuhurthamsRaw,
  getOfflineNakshatraPalanRaw,
  getOfflineRasiPalanRaw,
  getOfflineVrathamsRaw,
  getTodayIstKey,
  syncYearlyFestivalsOffline,
} from './offlineStore';
import type { SyncedFestivalYearBundle } from './offlineStore';
import {
  computePureVakyaDayBundle,
  computePureVakyaMonthDays,
  getPureVakyaTamilDateLabel,
} from './pureVakyaAdapter';

const MONTHS_SHORT_TA = ['ஜன', 'பிப்', 'மார்', 'ஏப்', 'மே', 'ஜூன்', 'ஜூலை', 'ஆக', 'செப்', 'அக்', 'நவ', 'டிச'];
const MONTHS_SHORT_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function asBilingual(val: unknown, fallback = 'தகவல் கிடைக்கவில்லை'): BilingualText {
  if (val && typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    return {
      ta: typeof obj.ta === 'string' && obj.ta ? obj.ta : fallback,
      en: typeof obj.en === 'string' && obj.en ? obj.en : fallback,
    };
  }
  return { ta: fallback, en: fallback };
}

/**
 * Formats an astronomical ISO timestamp in Asia/Kolkata (IST).
 * If the transition crosses midnight into another civil date, prefixes the date cleanly
 * (e.g. "26 டிச, 12:14 AM" or "26 Dec, 12:14 AM") so midnight crossings are never ambiguous.
 */
export function formatIstTransitionTime(
  iso: unknown,
  activeDateIso: string,
  lang: Language = 'en'
): string {
  if (typeof iso !== 'string' || !iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(dt);
  const y = parts.find((p) => p.type === 'year')?.value ?? '';
  const m = parts.find((p) => p.type === 'month')?.value ?? '';
  const d = parts.find((p) => p.type === 'day')?.value ?? '';
  const eventDateIso = `${y}-${m}-${d}`;

  const timeStr = dt
    .toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
    .toUpperCase();

  if (eventDateIso !== activeDateIso && m && d) {
    const mIdx = Math.max(0, Math.min(11, Number(m) - 1));
    const mLabel = lang === 'ta' ? MONTHS_SHORT_TA[mIdx] : MONTHS_SHORT_EN[mIdx];
    return `${Number(d)} ${mLabel}, ${timeStr}`;
  }
  return timeStr;
}

function hasValidCoordinates(loc?: LocationInfo | null): loc is LocationInfo {
  return Boolean(
    loc &&
      typeof loc.lat === 'number' &&
      typeof loc.lon === 'number' &&
      Number.isFinite(loc.lat) &&
      Number.isFinite(loc.lon) &&
      loc.lat >= -90 &&
      loc.lat <= 90 &&
      loc.lon >= -180 &&
      loc.lon <= 180
  );
}

function resolveLocationStrict(locationId: string, overrideLoc?: LocationInfo): LocationInfo | null {
  if (hasValidCoordinates(overrideLoc) && overrideLoc.id === locationId) return overrideLoc;
  const exact = findIndiaLocationById(locationId);
  if (hasValidCoordinates(exact)) return exact;
  return null;
}

function resolveLocation(locationId: string, overrideLoc?: LocationInfo): LocationInfo {
  return resolveLocationStrict(locationId, overrideLoc) ?? resolveIndiaLocationById(locationId);
}

export function mapApiCalendarDay(row: Record<string, unknown>): CalendarDayRecord {
  const dateStr = String(row.date_ist ?? '').slice(0, 10);
  const [y, m, d] = dateStr.split('-').map(Number);
  const festsRaw = Array.isArray(row.festivals) ? row.festivals : [];
  const vrathRaw = Array.isArray(row.vrathams) ? row.vrathams : [];
  const holsRaw = Array.isArray(row.holidays) ? row.holidays : [];

  return {
    date: dateStr,
    year: Number(row.calendar_year ?? y),
    month: Number(row.month_num ?? m),
    day: Number(row.day_num ?? d),
    tamilDate: Number(row.tamil_date ?? 1),
    tamilMonth: asBilingual(row.tamil_month),
    tamilYear: asBilingual(row.tamil_year),
    weekday: asBilingual(row.weekday),
    paksha: asBilingual(row.paksha),
    tithi: asBilingual(row.tithi),
    nakshatra: asBilingual(row.nakshatra),
    yoga: asBilingual(row.yoga),
    karana: asBilingual(row.karana),
    isAmavasai: Boolean(row.is_amavasai),
    isPournami: Boolean(row.is_pournami),
    isEkadashi: Boolean(row.is_ekadashi),
    isPradosham: Boolean(row.is_pradosham),
    isSashti: Boolean(row.is_sashti),
    isMuhurtham: Boolean(row.is_muhurtham),
    isKarinaal: Boolean(row.is_karinaal),
    festivals: festsRaw.map((f) => asBilingual(f)),
    vrathams: vrathRaw.map((v) => asBilingual(v)),
    holidays: holsRaw.filter((h): h is HolidayType => h === 'GOVT' || h === 'BANK' || h === 'SCHOOL'),
    specialNote: row.special_note ? asBilingual(row.special_note) : undefined,
    isDemoData: false,
  };
}

function fallbackNethiramFromNak(nakCode: number): BilingualText {
  const rem = ((((nakCode || 1) - 1) % 9) + 9) % 9 + 1;
  if (rem <= 3) return { ta: 'இரண்டு கண்', en: '2 Eyes (Full Vision)' };
  if (rem <= 6) return { ta: 'ஒரு கண்', en: '1 Eye (Half Vision)' };
  return { ta: 'கண் இல்லை', en: '0 Eyes (Blind Day)' };
}

function fallbackJeevanFromTithi(tithiCode: number): BilingualText {
  const code = tithiCode || 1;
  if (code === 27 || code === 28 || code === 29 || code === 30) {
    return { ta: 'உயிரற்றவை', en: 'No Life (0 Jeevan)' };
  }
  if ([1, 8, 9, 23, 24, 25, 26].includes(code)) {
    return { ta: 'அரை வாழ்க்கை', en: 'Half Life (1/2 Jeevan)' };
  }
  return { ta: 'முழு வாழ்க்கை', en: 'Full Life (1 Jeevan)' };
}

export function mapApiPanchangam(
  row: Record<string, unknown>,
  locationId: string,
  overrideLoc?: LocationInfo
): PanchangamDailyRecord {
  const dateStr = String(row.date_ist ?? '').slice(0, 10);
  const chRaw = (row.chandrashtamam ?? {}) as Record<string, unknown>;
  const chRasi = asBilingual(chRaw.rasi);
  const chNak1 = chRaw.nakshatra ? asBilingual(chRaw.nakshatra) : null;
  const chNak2 = chRaw.nextNakshatra ? asBilingual(chRaw.nextNakshatra) : null;
  const chNaks: BilingualText = chRaw.nakshatras
    ? asBilingual(chRaw.nakshatras)
    : chNak1 && chNak2
      ? { ta: `${chNak1.ta}, ${chNak2.ta}`, en: `${chNak1.en}, ${chNak2.en}` }
      : chNak1 ?? { ta: 'தகவல் கிடைக்கவில்லை', en: 'Unavailable' };

  const tithiEndIso = typeof row.tithi_end_ist === 'string' ? row.tithi_end_ist : undefined;
  const nakEndIso = typeof row.nakshatra_end_ist === 'string' ? row.nakshatra_end_ist : undefined;
  const yogaEndIso = typeof row.yoga_end_ist === 'string' ? row.yoga_end_ist : undefined;
  const karanaEndIso = typeof row.karana_end_ist === 'string' ? row.karana_end_ist : undefined;
  const secondKaranaEndIso = typeof row.second_karana_end_ist === 'string' ? row.second_karana_end_ist : undefined;
  const chEndsIso = typeof chRaw.endsAtIst === 'string' ? chRaw.endsAtIst : nakEndIso;

  const tithiEnd = formatIstTransitionTime(tithiEndIso, dateStr, 'en');
  const nakEnd = formatIstTransitionTime(nakEndIso, dateStr, 'en');
  const yogaEnd = formatIstTransitionTime(yogaEndIso, dateStr, 'en');
  const karanaEnd = formatIstTransitionTime(karanaEndIso, dateStr, 'en');
  const secondKaranaEnd = formatIstTransitionTime(secondKaranaEndIso, dateStr, 'en');
  const chEnd = formatIstTransitionTime(chEndsIso, dateStr, 'en');

  return {
    date: dateStr,
    location: resolveLocation(String(row.location_id ?? locationId), overrideLoc),
    tamilDateLabel: asBilingual(row.tamil_date_label),
    tamilYear: asBilingual(row.tamil_year),
    weekday: asBilingual(row.weekday),
    tithi: { ...asBilingual(row.tithi), endTime: tithiEnd, endIso: tithiEndIso },
    nextTithi: row.next_tithi ? { ...asBilingual(row.next_tithi), startTime: tithiEnd } : undefined,
    nakshatra: {
      ...asBilingual(row.nakshatra),
      code: Number(row.nakshatra_code ?? 1),
      endTime: nakEnd,
      endIso: nakEndIso,
    },
    nextNakshatra: { ...asBilingual(row.next_nakshatra), startTime: nakEnd },
    yoga: { ...asBilingual(row.yoga), endTime: yogaEnd, endIso: yogaEndIso },
    nextYoga: row.next_yoga ? { ...asBilingual(row.next_yoga), startTime: yogaEnd } : undefined,
    karana: { ...asBilingual(row.karana), endTime: karanaEnd, endIso: karanaEndIso },
    nextKarana: row.next_karana
      ? {
          ...asBilingual(row.next_karana),
          startTime: karanaEnd,
          endTime: secondKaranaEnd || undefined,
          endIso: secondKaranaEndIso,
        }
      : undefined,
    thirdKarana: row.third_karana ? asBilingual(row.third_karana) : undefined,
    paksha: asBilingual(row.paksha),
    sunRasi: asBilingual(row.sun_rasi),
    moonRasi: asBilingual(row.moon_rasi),
    sunrise: String(row.sunrise ?? ''),
    sunset: String(row.sunset ?? ''),
    moonrise: String(row.moonrise ?? ''),
    moonset: String(row.moonset ?? ''),
    rahuKalam: String(row.rahu_kalam ?? ''),
    yamagandam: String(row.yamagandam ?? ''),
    yamagandamNight: typeof row.yamagandam_night === 'string' ? row.yamagandam_night : undefined,
    kuligai: String(row.kuligai ?? ''),
    nallaNeramMorning: String(row.nalla_neram_morning ?? ''),
    nallaNeramEvening: String(row.nalla_neram_evening ?? ''),
    gowriNallaNeramMorning: String(row.gowri_nalla_neram_morning ?? ''),
    gowriNallaNeramEvening: String(row.gowri_nalla_neram_evening ?? ''),
    abhijitMuhurtham: String(row.abhijit_muhurtham ?? ''),
    durmuhurtham: String(row.durmuhurtham ?? ''),
    amirthaKalam: typeof row.amirtha_kalam === 'string' && row.amirtha_kalam ? row.amirtha_kalam : undefined,
    amritadiYoga: asBilingual(row.amritadi_yoga),
    nextAmritadiYoga: row.next_amritadi_yoga ? asBilingual(row.next_amritadi_yoga) : undefined,
    nethiram: row.nethiram
      ? asBilingual(row.nethiram)
      : fallbackNethiramFromNak(Number(row.nakshatra_code ?? 1)),
    nextNethiram: row.next_nethiram
      ? asBilingual(row.next_nethiram)
      : fallbackNethiramFromNak(Number(row.next_nakshatra_code ?? ((Number(row.nakshatra_code ?? 1) % 27) + 1))),
    jeevan: row.jeevan
      ? asBilingual(row.jeevan)
      : fallbackJeevanFromTithi(Number(row.tithi_code ?? 1)),
    nextJeevan: row.next_jeevan
      ? asBilingual(row.next_jeevan)
      : fallbackJeevanFromTithi(Number(row.next_tithi_code ?? ((Number(row.tithi_code ?? 1) % 30) + 1))),
    soolam: row.soolam ? asBilingual(row.soolam) : undefined,
    parigaram: row.parigaram ? asBilingual(row.parigaram) : undefined,
    nokkuNaal: row.nokku_naal ? asBilingual(row.nokku_naal) : undefined,
    ayanam: row.ayanam ? asBilingual(row.ayanam) : undefined,
    rithu: row.rithu ? asBilingual(row.rithu) : undefined,
    paruvam: row.paruvam ? asBilingual(row.paruvam) : undefined,
    chandrashtamam: {
      rasi: chRasi,
      nakshatras: chNaks,
      nakshatra: chNak1 ?? undefined,
      nextNakshatra: chNak2 ?? undefined,
      endsAt: chEnd || undefined,
      endsAtIso: chEndsIso,
    },
    engineVersion: String(row.engine_version ?? '2.0.0-tamil-vakya-unified'),
    calculationMethod: String(row.calculation_method ?? 'Vakya').toLowerCase() === 'thirukanitham' ? 'Thirukanitham' : 'Vakya',
    ayanamsa: String(row.calculation_method ?? 'Vakya').toLowerCase() === 'thirukanitham' ? 'Lahiri (Chitrapaksha)' : 'Vakya Siddhanta',
    calculatedAtUtc: String(row.calculated_at_utc ?? ''),
    isDemoData: false,
  };
}

export function mapApiGochara(
  date: string,
  raw?: Record<string, unknown> | null
): DailyGocharaRecord {
  if (!raw || !raw.available || !Array.isArray(raw.positions) || raw.positions.length === 0) {
    return {
      date,
      available: false,
      sourceType: 'EPHEMERIS_ENGINE',
      positions: [],
      unavailableMessage: raw?.unavailableMessage
        ? asBilingual(raw.unavailableMessage)
        : {
            ta: 'கோச்சாரத் தகவல்கள் தற்போது கிடைக்கவில்லை',
            en: 'Gochara planetary transit data is currently unavailable for this date.',
          },
      isDemoData: false,
    };
  }

  const positions: DailyGocharaPlanetPosition[] = raw.positions.map((p: Record<string, unknown>) => {
    const lon = p.longitude_deg !== undefined && p.longitude_deg !== null ? Number(p.longitude_deg) : undefined;
    return {
      planet: String(p.planet_code) as NavagrahaCode,
      rasiCode: Number(p.rasi_code) as RasiCode,
      longitudeDeg: lon,
      degreeInRasi: lon !== undefined ? Number((lon % 30).toFixed(2)) : undefined,
      speedDegPerDay: p.speed_deg_per_day !== undefined ? Number(p.speed_deg_per_day) : undefined,
      isRetrograde: Boolean(p.is_retrograde),
      nakshatraCode: p.nakshatra_code !== undefined ? Number(p.nakshatra_code) : undefined,
      nakshatraPada: p.nakshatra_pada !== undefined ? Number(p.nakshatra_pada) : undefined,
    };
  });

  return {
    date,
    available: true,
    sourceType: 'EPHEMERIS_ENGINE',
    positions,
    isDemoData: false,
  };
}

export interface DayBundleResult {
  date: string;
  locationId: string;
  available: boolean;
  errorCode?: string;
  calendarDay: CalendarDayRecord | null;
  panchangam: PanchangamDailyRecord | null;
  gochara: DailyGocharaRecord;
  unavailableMessage?: BilingualText;
}

async function buildCulturalOverlayForYear(year: number): Promise<Map<string, Partial<CalendarDayRecord>>> {
  const [festRows, holRows, vrRows, muhRows] = await Promise.all([
    getOfflineFestivalsRaw(year).catch(() => []),
    getOfflineHolidaysRaw(year).catch(() => []),
    getOfflineVrathamsRaw(year).catch(() => []),
    getOfflineMuhurthamsRaw(year).catch(() => []),
  ]);

  const byDate = new Map<string, Partial<CalendarDayRecord>>();
  const ensure = (d: string) => {
    let cur = byDate.get(d);
    if (!cur) {
      cur = { festivals: [], vrathams: [], holidays: [], isMuhurtham: false };
      byDate.set(d, cur);
    }
    return cur;
  };

  for (const f of festRows) {
    const d = String(f.date_ist ?? '').slice(0, 10);
    if (!d) continue;
    ensure(d).festivals!.push(asBilingual(f.name ?? f.title));
  }
  for (const h of holRows) {
    const d = String(h.date_ist ?? '').slice(0, 10);
    const hType = String(h.holiday_type ?? 'GOVT');
    if (!d || (hType !== 'GOVT' && hType !== 'BANK' && hType !== 'SCHOOL')) continue;
    const list = ensure(d).holidays!;
    if (!list.includes(hType)) list.push(hType);
  }
  for (const v of vrRows) {
    const d = String(v.date_ist ?? '').slice(0, 10);
    if (!d) continue;
    ensure(d).vrathams!.push(asBilingual(v.name ?? v.title));
  }
  for (const m of muhRows) {
    const d = String(m.date_ist ?? '').slice(0, 10);
    if (!d) continue;
    ensure(d).isMuhurtham = true;
  }
  return byDate;
}

export function useCalendarDayBundle(date: string, locationId: string, explicitLocation?: LocationInfo) {
  const storeLoc = useUserStore((s) => s.selectedLocation);
  const resolvedLoc =
    (hasValidCoordinates(explicitLocation) ? explicitLocation : null) ??
    (hasValidCoordinates(storeLoc) && storeLoc.id === locationId ? storeLoc : null) ??
    findIndiaLocationById(locationId);

  return useQuery<DayBundleResult>({
    queryKey: [
      'vaishyu-pure-vakya-day-bundle',
      date,
      resolvedLoc?.id ?? locationId,
      resolvedLoc?.lat ?? 'invalid',
      resolvedLoc?.lon ?? 'invalid',
      resolvedLoc?.elevationM ?? 0,
      resolvedLoc?.timezone ?? 'Asia/Kolkata',
    ],
    queryFn: async () => {
      if (!resolvedLoc) {
        return {
          date,
          locationId,
          available: false,
          errorCode: 'LOCATION_NOT_RESOLVED',
          calendarDay: null,
          panchangam: null,
          gochara: mapApiGochara(date, null),
          unavailableMessage: {
            ta: `தேர்ந்தெடுக்கப்பட்ட இடத்தின் (${locationId}) ஆயத்தொலைவுகளைக் கண்டறிய முடியவில்லை. வேறு இந்திய நகரத்தைத் தேர்ந்தெடுக்கவும்.`,
            en: `Could not resolve coordinates for location "${locationId}". Please select a valid Indian city or town.`,
          },
        };
      }

      // Phase E: Compute Pure Traditional Tamil Vakya Panchangam locally (100% offline-first,
      // zero unnecessary API calls, identical on Website & Capacitor Android).
      const yearNum = Number(date.slice(0, 4)) || 2027;
      const culturalMap = await buildCulturalOverlayForYear(yearNum);
      const overlay = culturalMap.get(date) ?? null;
      const bundle = computePureVakyaDayBundle(date, resolvedLoc, overlay);

      return {
        date,
        locationId: resolvedLoc.id,
        available: true,
        calendarDay: bundle.calendarDay,
        panchangam: bundle.panchangam,
        gochara: bundle.gochara,
      };
    },
    staleTime: 300_000,
    retry: 0,
  });
}

export interface MonthCalendarResult {
  year: number;
  month: number;
  available: boolean;
  yearStatus?: string;
  days: CalendarDayRecord[];
  unavailableMessage?: BilingualText;
}

export function useCalendarMonthQuery(year: number, month: number) {
  const storeLoc = useUserStore((s) => s.selectedLocation);
  const locationId = useUserStore((s) => s.locationId);
  const resolvedLoc = resolveLocation(locationId, storeLoc);

  return useQuery<MonthCalendarResult>({
    queryKey: [
      'vaishyu-pure-vakya-calendar-month',
      year,
      month,
      resolvedLoc.id,
      resolvedLoc.lat.toFixed(4),
      resolvedLoc.lon.toFixed(4),
    ],
    queryFn: async () => {
      // Phase E: Every day of the Monthly Tamil Calendar is computed from the exact same
      // Pure Vakya `calculateDailyPanchangam` engine as Daily Panchangam (100% consistency, offline-first),
      // overlaid strictly with verified published festivals/holidays/vrathams/muhurthams.
      const culturalMap = await buildCulturalOverlayForYear(year);
      const days = computePureVakyaMonthDays(year, month, resolvedLoc, culturalMap);
      return {
        year,
        month,
        available: days.length > 0,
        yearStatus: 'PUBLISHED',
        days,
      };
    },
    staleTime: 300_000,
    retry: 0,
  });
}

export function useFestivalsQuery(year: number, category?: 'major' | 'temple' | 'regional') {
  const storeLoc = useUserStore((s) => s.selectedLocation);
  const locationId = useUserStore((s) => s.locationId);
  const resolvedLoc = resolveLocation(locationId, storeLoc);

  return useQuery({
    queryKey: ['vaishyu-festivals', year, category ?? 'all', resolvedLoc.id],
    queryFn: async () => {
      const rows = await fetchWithOfflineFallback({
        cacheKey: `festivals::${year}::${category ?? 'all'}`,
        onlineFn: () => MithraApi.getFestivals(year, undefined, category),
        offlineFn: () => getOfflineFestivalsRaw(year, category),
        shouldCacheOnline: (data) => Array.isArray(data) && data.length > 0,
      });
      return rows.map((r) => {
        const dateIso = String(r.date_ist ?? '').slice(0, 10);
        const tamilDateLabel = /^\d{4}-\d{2}-\d{2}$/.test(dateIso)
          ? getPureVakyaTamilDateLabel(dateIso, resolvedLoc)
          : asBilingual(r.tamil_date_label);
        return {
          id: String(r.id),
          date: dateIso,
          category: String(r.category ?? 'major') as 'major' | 'temple' | 'regional',
          name: asBilingual(r.name ?? r.title),
          tamilDateLabel,
          description: asBilingual(r.description),
          region: asBilingual(r.region, 'தமிழ்நாடு'),
          accentColor: String(r.accent_color ?? '#B45309'),
        };
      });
    },
    staleTime: 60_000,
    retry: 0,
  });
}

export function useVrathamsQuery(year: number, type?: string) {
  const storeLoc = useUserStore((s) => s.selectedLocation);
  const locationId = useUserStore((s) => s.locationId);
  const resolvedLoc = resolveLocation(locationId, storeLoc);

  return useQuery({
    queryKey: ['vaishyu-vrathams', year, type ?? 'all', resolvedLoc.id],
    queryFn: async () => {
      const rows = await fetchWithOfflineFallback({
        cacheKey: `vrathams::${year}::${type ?? 'all'}`,
        onlineFn: () => MithraApi.getVrathams(year, undefined, type),
        offlineFn: () => getOfflineVrathamsRaw(year, type),
        shouldCacheOnline: (data) => Array.isArray(data) && data.length > 0,
      });
      return rows.map((r) => {
        const dateIso = String(r.date_ist ?? '').slice(0, 10);
        const tamilDateLabel = /^\d{4}-\d{2}-\d{2}$/.test(dateIso)
          ? getPureVakyaTamilDateLabel(dateIso, resolvedLoc)
          : asBilingual(r.tamil_date_label);
        return {
          id: String(r.id),
          date: dateIso,
          type: String(r.vratham_type ?? ''),
          name: asBilingual(r.name ?? r.title),
          tamilDateLabel,
          timing: String(r.timing ?? r.timing_text ?? ''),
          significance: asBilingual(r.significance ?? r.fasting_rules),
        };
      });
    },
    staleTime: 60_000,
    retry: 0,
  });
}

export function useMuhurthamsQuery(year: number, category?: string) {
  const storeLoc = useUserStore((s) => s.selectedLocation);
  const locationId = useUserStore((s) => s.locationId);
  const resolvedLoc = resolveLocation(locationId, storeLoc);

  return useQuery({
    queryKey: ['vaishyu-muhurthams', year, category ?? 'all', resolvedLoc.id],
    queryFn: async () => {
      const rows = await fetchWithOfflineFallback({
        cacheKey: `muhurthams::${year}::${category ?? 'all'}`,
        onlineFn: () => MithraApi.getMuhurthams(year, undefined, category),
        offlineFn: () => getOfflineMuhurthamsRaw(year, category),
        shouldCacheOnline: (data) => Array.isArray(data) && data.length > 0,
      });
      return rows.map((r) => {
        const dateIso = String(r.date_ist ?? '').slice(0, 10);
        const tamilDateLabel = /^\d{4}-\d{2}-\d{2}$/.test(dateIso)
          ? getPureVakyaTamilDateLabel(dateIso, resolvedLoc)
          : asBilingual(r.tamil_date_label);
        return {
          id: String(r.id),
          date: dateIso,
          category: String(r.category ?? 'marriage'),
          tamilDateLabel,
          timeRange: String(r.time_range ?? ''),
          nakshatra: asBilingual(r.nakshatra),
          tithi: asBilingual(r.tithi),
          rasi: asBilingual(r.rasi),
          lagnam: asBilingual(r.lagnam),
          notes: asBilingual(r.notes),
          location: String(r.location_id ?? resolvedLoc.id),
        };
      });
    },
    staleTime: 60_000,
    retry: 0,
  });
}

export function useHolidaysQuery(year: number) {
  return useQuery({
    queryKey: ['vaishyu-holidays', year],
    queryFn: async () => {
      const rows = await fetchWithOfflineFallback({
        cacheKey: `holidays::${year}`,
        onlineFn: () => MithraApi.getHolidays(year),
        offlineFn: () => getOfflineHolidaysRaw(year),
        shouldCacheOnline: (data) => Array.isArray(data) && data.length > 0,
      });
      return rows.map((r) => ({
        id: String(r.id),
        date: String(r.date_ist ?? '').slice(0, 10),
        type: String(r.holiday_type ?? 'GOVT') as HolidayType,
        name: asBilingual(r.name),
        region: asBilingual(r.region, 'தமிழ்நாடு'),
      }));
    },
    staleTime: 60_000,
    retry: 0,
  });
}

/**
 * Versioned incremental offline-synced Enterprise Festivals & Tamil Nadu Government Holidays.
 * Serves published occurrences only, supports multi-day spans, tentative lunar dates, and TN Govt Holiday badges.
 */
export function useEnterpriseYearFestivalsQuery(year: number) {
  return useQuery<SyncedFestivalYearBundle>({
    queryKey: ['vaishyu-enterprise-festivals-sync', year],
    queryFn: () => syncYearlyFestivalsOffline(year),
    staleTime: 60_000,
    retry: 0,
  });
}

export interface LiveTransitEvent {
  planetCode: string;
  planet: BilingualText;
  eventType: string;
  dateIst: string;
  fromRasi?: BilingualText;
  toRasi?: BilingualText;
  rasi?: BilingualText;
  fromRasiCode?: number;
  toRasiCode?: number;
  rasiCode?: number;
  toHouseFromJanma?: number;
  isRetrograde?: boolean;
}

export interface LiveYearlyPhase {
  phase: number;
  range: string;
  score: number;
  band: string;
  jupiterHouse: number;
  saturnHouse: number;
}

export interface LivePeriodMarker {
  date?: string;
  range?: string;
  weekday?: BilingualText;
  label?: BilingualText;
  reason?: BilingualText;
  score?: number;
}

export interface LiveRasiPredictionItem extends HoroscopeEntry {
  periodKey: string;
  calendarSystem: 'ENGLISH' | 'TAMIL';
  periodStartDate?: string;
  periodEndDate?: string;
  oneLineSummary?: BilingualText;
  career?: BilingualText;
  business?: BilingualText;
  relationships?: BilingualText;
  travel?: BilingualText;
  favorableFactors: BilingualText[];
  attentionPoints: BilingualText[];
  favorableDaysOrPeriods: LivePeriodMarker[];
  attentionDaysOrPeriods: LivePeriodMarker[];
  importantDates: LivePeriodMarker[];
  majorTransits: LiveTransitEvent[];
  yearlyPhases: LiveYearlyPhase[];
  structuredFactors?: Record<string, unknown>;
  disclaimer?: BilingualText;
  rulesVersion?: string;
}

export interface LiveNakshatraPredictionItem {
  id: string;
  nakshatraCode: number;
  period: HoroscopePeriod;
  periodKey: string;
  calendarSystem: 'ENGLISH' | 'TAMIL';
  periodStartDate?: string;
  periodEndDate?: string;
  periodLabel: BilingualText;
  summary: BilingualText;
  career: BilingualText;
  business: BilingualText;
  finance: BilingualText;
  family: BilingualText;
  marriage: BilingualText;
  relationships: BilingualText;
  education: BilingualText;
  health: BilingualText;
  travel: BilingualText;
  favorableFactors: BilingualText[];
  attentionPoints: BilingualText[];
  favorableDaysOrPeriods: LivePeriodMarker[];
  attentionDaysOrPeriods: LivePeriodMarker[];
  luckyNumber: string;
  luckyColour: BilingualText;
  birthVsTransit?: Record<string, unknown>;
  remedy: BilingualText;
  disclaimer?: BilingualText;
  structuredFactors?: Record<string, unknown>;
  rulesVersion?: string;
  updatedAt: string;
}

function asBilingualList(val: unknown): BilingualText[] {
  if (!Array.isArray(val)) return [];
  return val.map((item) => asBilingual(item, '')).filter((b) => Boolean(b.ta || b.en));
}

function asArrayOfObjects<T>(val: unknown): T[] {
  return Array.isArray(val) ? (val.filter((x) => x && typeof x === 'object') as T[]) : [];
}

/**
 * Fetches 12 Rasi Palan (supports current/upcoming Year 2026 & 2027 and full-month transit views).
 */
export function useRasiPalanQuery(
  period: HoroscopePeriod,
  rasiCode?: RasiCode,
  calendarSystem: 'ENGLISH' | 'TAMIL' = 'ENGLISH',
  periodKey?: string
) {
  // Always pin daily predictions to exact IST date so cache/API never serves yesterday's prediction!
  const effectiveKey = period === 'daily' ? (periodKey || getTodayIstKey()) : periodKey;
  return useQuery<{
    available: boolean;
    periodKey: string;
    currentPeriodWindow?: { startDate: string; endDate: string };
    unavailableMessage?: BilingualText;
    items: LiveRasiPredictionItem[];
  }>({
    queryKey: ['vaishyu-rasi-palan-v2', period, calendarSystem, effectiveKey ?? 'current', rasiCode ?? 'all'],
    queryFn: async () => {
      const raw = await fetchWithOfflineFallback({
        cacheKey: `rasi-v2::${period}::${calendarSystem}::${effectiveKey ?? 'current'}::${rasiCode ?? 'all'}`,
        onlineFn: () => MithraApi.getRasiPalan(period, effectiveKey, rasiCode, calendarSystem),
        offlineFn: () => getOfflineRasiPalanRaw(period, calendarSystem, rasiCode, effectiveKey),
        shouldCacheOnline: (res) => Boolean(res?.available && Array.isArray(res?.items) && res.items.length > 0),
        validateCache: (res) =>
          Boolean(
            res?.available &&
              Array.isArray(res?.items) &&
              res.items.length > 0 &&
              (!effectiveKey || String(res.periodKey ?? '') === effectiveKey)
          ),
      });
      const rows = Array.isArray(raw.items) ? (raw.items as Record<string, unknown>[]) : [];
      const items: LiveRasiPredictionItem[] = rows.map((h) => ({
        id: String(h.id),
        rasiCode: Number(h.rasi_code) as RasiCode,
        period: String(h.period) as HoroscopePeriod,
        periodKey: String(h.period_key ?? raw.periodKey ?? ''),
        calendarSystem: (String(h.calendar_system ?? calendarSystem) === 'TAMIL' ? 'TAMIL' : 'ENGLISH'),
        periodStartDate: h.period_start_date ? String(h.period_start_date).slice(0, 10) : undefined,
        periodEndDate: h.period_end_date ? String(h.period_end_date).slice(0, 10) : undefined,
        periodLabel: asBilingual(h.period_label),
        scope: (String(h.scope ?? 'free').toLowerCase() === 'premium' ? 'premium' : 'free') as HoroscopeEntry['scope'],
        oneLineSummary: h.one_line_summary ? asBilingual(h.one_line_summary) : undefined,
        general: asBilingual(h.general),
        career: h.career ? asBilingual(h.career) : undefined,
        business: h.business ? asBilingual(h.business) : undefined,
        workBusiness: asBilingual(h.work_business ?? h.career),
        finance: asBilingual(h.finance),
        family: asBilingual(h.family),
        marriage: asBilingual(h.marriage),
        relationships: h.relationships ? asBilingual(h.relationships) : undefined,
        education: asBilingual(h.education),
        health: asBilingual(h.health),
        travel: h.travel ? asBilingual(h.travel) : undefined,
        favorableFactors: asBilingualList(h.favorable_factors),
        attentionPoints: asBilingualList(h.attention_points),
        favorableDaysOrPeriods: asArrayOfObjects<LivePeriodMarker>(h.favorable_days_or_periods),
        attentionDaysOrPeriods: asArrayOfObjects<LivePeriodMarker>(h.attention_days_or_periods),
        importantDates: asArrayOfObjects<LivePeriodMarker>(h.important_dates),
        majorTransits: asArrayOfObjects<LiveTransitEvent>(h.major_transits),
        yearlyPhases: asArrayOfObjects<LiveYearlyPhase>(h.yearly_phases),
        structuredFactors:
          h.structured_factors && typeof h.structured_factors === 'object'
            ? (h.structured_factors as Record<string, unknown>)
            : undefined,
        luckyNumber: String(h.lucky_number ?? '—'),
        luckyColour: asBilingual(h.lucky_colour),
        remedy: asBilingual(h.remedy),
        disclaimer: h.disclaimer ? asBilingual(h.disclaimer) : undefined,
        rulesVersion: h.rules_version ? String(h.rules_version) : undefined,
        status: 'PUBLISHED' as const,
        updatedAt: String(h.updated_at ?? ''),
        isDemoData: false as unknown as true,
      }));
      return {
        available: Boolean(raw.available) && items.length > 0,
        periodKey: String(raw.periodKey ?? ''),
        currentPeriodWindow: raw.currentPeriodWindow as { startDate: string; endDate: string } | undefined,
        unavailableMessage: raw.unavailableMessage ? asBilingual(raw.unavailableMessage) : undefined,
        items,
      };
    },
    staleTime: 60_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    retry: 1,
  });
}

/**
 * Fetches 27 Birth Nakshatra Palan (supports current/upcoming Year 2026 & 2027 and monthly browsing).
 */
export function useNakshatraPalanQuery(
  period: HoroscopePeriod,
  nakshatraCode?: number,
  calendarSystem: 'ENGLISH' | 'TAMIL' = 'ENGLISH',
  periodKey?: string
) {
  // Always pin daily predictions to exact IST date so cache/API never serves yesterday's prediction!
  const effectiveKey = period === 'daily' ? (periodKey || getTodayIstKey()) : periodKey;
  return useQuery<{
    available: boolean;
    periodKey: string;
    currentPeriodWindow?: { startDate: string; endDate: string };
    unavailableMessage?: BilingualText;
    items: LiveNakshatraPredictionItem[];
  }>({
    queryKey: ['vaishyu-nakshatra-palan-v2', period, calendarSystem, effectiveKey ?? 'current', nakshatraCode ?? 'all'],
    queryFn: async () => {
      const raw = await fetchWithOfflineFallback({
        cacheKey: `nakshatra-v2::${period}::${calendarSystem}::${effectiveKey ?? 'current'}::${nakshatraCode ?? 'all'}`,
        onlineFn: () => MithraApi.getNakshatraPalan(period, effectiveKey, nakshatraCode, calendarSystem),
        offlineFn: () => getOfflineNakshatraPalanRaw(period, calendarSystem, nakshatraCode, effectiveKey),
        shouldCacheOnline: (res) => Boolean(res?.available && Array.isArray(res?.items) && res.items.length > 0),
        validateCache: (res) =>
          Boolean(
            res?.available &&
              Array.isArray(res?.items) &&
              res.items.length > 0 &&
              (!effectiveKey || String(res.periodKey ?? '') === effectiveKey)
          ),
      });
      const rows = Array.isArray(raw.items) ? (raw.items as Record<string, unknown>[]) : [];
      const items: LiveNakshatraPredictionItem[] = rows.map((n) => ({
        id: String(n.id),
        nakshatraCode: Number(n.nakshatra_code),
        period: String(n.period) as HoroscopePeriod,
        periodKey: String(n.period_key ?? raw.periodKey ?? ''),
        calendarSystem: (String(n.calendar_system ?? calendarSystem) === 'TAMIL' ? 'TAMIL' : 'ENGLISH'),
        periodStartDate: n.period_start_date ? String(n.period_start_date).slice(0, 10) : undefined,
        periodEndDate: n.period_end_date ? String(n.period_end_date).slice(0, 10) : undefined,
        periodLabel: asBilingual(n.period_label),
        summary: asBilingual(n.summary),
        career: asBilingual(n.career),
        business: asBilingual(n.business),
        finance: asBilingual(n.finance),
        family: asBilingual(n.family),
        marriage: asBilingual(n.marriage),
        relationships: asBilingual(n.relationships),
        education: asBilingual(n.education),
        health: asBilingual(n.health),
        travel: asBilingual(n.travel),
        favorableFactors: asBilingualList(n.favorable_factors),
        attentionPoints: asBilingualList(n.attention_points),
        favorableDaysOrPeriods: asArrayOfObjects<LivePeriodMarker>(n.favorable_days_or_periods),
        attentionDaysOrPeriods: asArrayOfObjects<LivePeriodMarker>(n.attention_days_or_periods),
        luckyNumber: String(n.lucky_number ?? '—'),
        luckyColour: asBilingual(n.lucky_colour),
        birthVsTransit:
          n.birth_vs_transit && typeof n.birth_vs_transit === 'object'
            ? (n.birth_vs_transit as Record<string, unknown>)
            : undefined,
        remedy: asBilingual(n.remedy),
        disclaimer: n.disclaimer ? asBilingual(n.disclaimer) : undefined,
        structuredFactors:
          n.structured_factors && typeof n.structured_factors === 'object'
            ? (n.structured_factors as Record<string, unknown>)
            : undefined,
        rulesVersion: n.rules_version ? String(n.rules_version) : undefined,
        updatedAt: String(n.updated_at ?? ''),
      }));
      return {
        available: Boolean(raw.available) && items.length > 0,
        periodKey: String(raw.periodKey ?? ''),
        currentPeriodWindow: raw.currentPeriodWindow as { startDate: string; endDate: string } | undefined,
        unavailableMessage: raw.unavailableMessage ? asBilingual(raw.unavailableMessage) : undefined,
        items,
      };
    },
    staleTime: 60_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    retry: 1,
  });
}
