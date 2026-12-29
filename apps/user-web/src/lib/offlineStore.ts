/**
 * Vaishyu Tamil Calendar — Location-Based Unified Online & Offline Store
 *
 * Strategy:
 *   1. Online-first with fast timeout (~4.5s) and instant bypass when navigator.onLine === false.
 *   2. Fresh online API responses are cached in localStorage keyed by exact (date, locationId, lat, lon).
 *   3. Offline Panchangam Priority (strictly location-accurate, NEVER substitutes Pollachi for another city):
 *        Priority 1: Local Unified Astronomical Panchangam Engine (@mithra/shared-utils `calculateDailyPanchangamLocal`)
 *                    using the user's saved latitude, longitude, elevation, and timezone.
 *        Priority 2: Verified location-specific pre-generated dataset ONLY if manifest coordinates (<= 0.02°),
 *                    timezone, calculation settings, and date coverage strictly match the user's location.
 *        Priority 3: Explicit unavailable error state with clear Tamil/English guidance.
 */
import { useEffect, useState } from 'react';
import { MithraApi } from '@mithra/api-client';
import {
  calculateDailyPanchangamLocal,
  generateOfflineNakshatraPalanLocal,
  generateOfflineRasiPalanLocal,
  validateOfflineDatasetForLocation,
} from '@mithra/shared-utils';
import type { HoroscopePeriod, LocationInfo } from '@mithra/types';

const CACHE_PREFIX = 'vaishyu_offline_v4::';
const MAX_CACHE_ENTRIES = 80;
const ONLINE_READ_TIMEOUT_MS = 4500;
const UNREACHABLE_COOLDOWN_MS = 15_000;

// ============================================================================
// REACTIVE OFFLINE STATUS TRACKER + SMART CIRCUIT BREAKER
// ============================================================================

type OfflineListener = (usingOffline: boolean) => void;
const COOLDOWN_SS_KEY = 'vaishyu_api_unreachable_at';

function readInitialCooldown(): number {
  try {
    const raw = sessionStorage.getItem(COOLDOWN_SS_KEY);
    return raw ? Number(raw) || 0 : 0;
  } catch {
    return 0;
  }
}

let lastApiUnreachableAt = readInitialCooldown();
let currentUsingOffline =
  (typeof navigator !== 'undefined' && navigator.onLine === false) ||
  (lastApiUnreachableAt > 0 && Date.now() - lastApiUnreachableAt < UNREACHABLE_COOLDOWN_MS);
const listeners = new Set<OfflineListener>();

export function reportOfflineFallback(isOffline: boolean): void {
  if (!isOffline) {
    lastApiUnreachableAt = 0;
    try { sessionStorage.removeItem(COOLDOWN_SS_KEY); } catch {}
  } else {
    lastApiUnreachableAt = Date.now();
    try { sessionStorage.setItem(COOLDOWN_SS_KEY, String(lastApiUnreachableAt)); } catch {}
  }
  if (currentUsingOffline === isOffline) return;
  currentUsingOffline = isOffline;
  for (const fn of listeners) {
    try {
      fn(isOffline);
    } catch {
      // Ignore listener errors
    }
  }
}

export function isOfflineFallbackActive(): boolean {
  return currentUsingOffline;
}

export function useOfflineStatus(): boolean {
  const [offline, setOffline] = useState<boolean>(currentUsingOffline);
  useEffect(() => {
    const onChange: OfflineListener = (val) => setOffline(val);
    listeners.add(onChange);
    const handleOnline = () => reportOfflineFallback(false);
    const handleOffline = () => reportOfflineFallback(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      listeners.delete(onChange);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);
  return offline;
}

// ============================================================================
// LOCAL SYNC CACHE (Persists live API updates for offline reuse)
// ============================================================================

function writeSyncCache<T>(key: string, data: T): void {
  try {
    const fullKey = `${CACHE_PREFIX}${key}`;
    const payload = JSON.stringify({ ts: Date.now(), data });
    // Skip very large payloads (> 350 KB) to keep localStorage fast and safe
    if (payload.length > 350_000) return;

    // Enforce bounded entry count
    const existingKeys: { k: string; ts: number }[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX)) {
        try {
          const parsed = JSON.parse(localStorage.getItem(k) || '{}') as { ts?: number };
          existingKeys.push({ k, ts: Number(parsed.ts || 0) });
        } catch {
          existingKeys.push({ k, ts: 0 });
        }
      }
    }
    if (existingKeys.length >= MAX_CACHE_ENTRIES) {
      existingKeys.sort((a, b) => a.ts - b.ts);
      const toRemove = existingKeys.slice(0, existingKeys.length - MAX_CACHE_ENTRIES + 5);
      for (const item of toRemove) localStorage.removeItem(item.k);
    }

    localStorage.setItem(fullKey, payload);
  } catch {
    // Ignore quota/private-mode storage errors
  }
}

function readSyncCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data?: T };
    return parsed.data !== undefined ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * Races an online fetch with a fast timeout (and instant bypass if navigator.onLine === false).
 * On success, persists result to local sync cache and clears offline flag.
 * On failure/timeout, marks offline mode and falls back to sync cache -> bundled offline pack.
 */
export async function fetchWithOfflineFallback<T>(options: {
  cacheKey: string;
  onlineFn: () => Promise<T>;
  offlineFn: () => Promise<T>;
  timeoutMs?: number;
  preferSyncCacheWhenOffline?: boolean;
  /** Prevent poisoning localStorage sync cache with empty/unavailable API responses */
  shouldCacheOnline?: (data: T) => boolean;
  /** Ensure a cached entry is still valid (e.g. matches today's IST date for daily Rasi Palan) */
  validateCache?: (data: T) => boolean;
}): Promise<T> {
  const {
    cacheKey,
    onlineFn,
    offlineFn,
    timeoutMs = ONLINE_READ_TIMEOUT_MS,
    preferSyncCacheWhenOffline = true,
    shouldCacheOnline,
    validateCache,
  } = options;

  const isBrowserOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const inUnreachableCooldown =
    lastApiUnreachableAt > 0 && Date.now() - lastApiUnreachableAt < UNREACHABLE_COOLDOWN_MS;

  if (!isBrowserOffline && !inUnreachableCooldown) {
    try {
      const liveData = await new Promise<T>((resolve, reject) => {
        let settled = false;
        const timer = setTimeout(() => {
          if (!settled) {
            settled = true;
            reject(new Error('ONLINE_TIMEOUT'));
          }
        }, timeoutMs);

        onlineFn()
          .then((res) => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              resolve(res);
            }
          })
          .catch((err) => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              reject(err);
            }
          });
      });

      reportOfflineFallback(false);
      if (!shouldCacheOnline || shouldCacheOnline(liveData)) {
        writeSyncCache(cacheKey, liveData);
      }
      return liveData;
    } catch {
      // Fall through to local sync cache / bundled DE440s pack
    }
  }

  reportOfflineFallback(true);

  if (preferSyncCacheWhenOffline) {
    const cached = readSyncCache<T>(cacheKey);
    if (cached !== null && (!validateCache || validateCache(cached))) return cached;
  }

  return offlineFn();
}

// ============================================================================
// BUNDLED OFFLINE PACK FETCHERS (Memoized in Memory)
// ============================================================================

const jsonPromiseCache = new Map<string, Promise<unknown | null>>();

function loadPackJson<T>(relativePath: string): Promise<T | null> {
  if (!jsonPromiseCache.has(relativePath)) {
    const promise = fetch(`/offline-pack/${relativePath}`, { cache: 'force-cache' })
      .then((res) => {
        if (!res.ok) return null;
        return res.json();
      })
      .catch(() => null);
    jsonPromiseCache.set(relativePath, promise);
  }
  return jsonPromiseCache.get(relativePath) as Promise<T | null>;
}

// ============================================================================
// PUBLIC OFFLINE PACK READERS (Priority 1 Local Engine -> Priority 2 Verified Dataset -> Priority 3 Unavailable)
// ============================================================================

export async function getOfflineManifest(): Promise<Record<string, unknown> | null> {
  return loadPackJson<Record<string, unknown>>('manifest.json');
}

export async function getOfflineCalendarMonthRaw(
  year: number,
  month: number
): Promise<Record<string, unknown>> {
  const yearRows = await loadPackJson<Record<string, unknown>[]>(`calendar-${year}.json`);
  if (Array.isArray(yearRows)) {
    const days = yearRows.filter((r) => Number(r.month_num) === month);
    if (days.length > 0) {
      return {
        available: true,
        year,
        month,
        yearStatus: 'PUBLISHED',
        sourceType: 'OFFLINE_VERIFIED_DE440S',
        days,
      };
    }
  }
  // Local Astronomical Fallback: generate any month grid offline even if JSON pack is not cached
  try {
    const numDays = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const days: Record<string, unknown>[] = [];
    for (let d = 1; d <= numDays; d++) {
      const iso = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const b = calculateDailyPanchangamLocal({
        dateIst: iso,
        locationId: 'chennai',
        latitude: 13.0827,
        longitude: 80.2707,
        elevationM: 6,
        timezone: 'Asia/Kolkata',
      });
      days.push(b.calendarDay);
    }
    return {
      available: days.length > 0,
      year,
      month,
      yearStatus: 'PUBLISHED',
      sourceType: 'LOCAL_ASTRONOMICAL_ENGINE',
      days,
    };
  } catch {
    return {
      available: false,
      year,
      month,
      days: [],
      unavailableMessage: {
        ta: `${year} ஆண்டிற்கான ஆஃப்லைன் காலண்டர் தரவு தொகுப்பில் இல்லை.`,
        en: `Offline calendar data for ${year} is unavailable.`,
      },
    };
  }
}

export async function getOfflineCalendarDayRaw(
  date: string,
  loc: LocationInfo,
  options?: { disableLocalEngine?: boolean }
): Promise<Record<string, unknown>> {
  const year = Number(date.slice(0, 4));
  const [manifest, calYear, gocYear] = await Promise.all([
    getOfflineManifest(),
    loadPackJson<Record<string, unknown>[]>(`calendar-${year}.json`),
    loadPackJson<Record<string, unknown[][]>>(`gochara-${year}.json`),
  ]);

  const bundledCalDay = Array.isArray(calYear)
    ? calYear.find((r) => String(r.date_ist ?? '').slice(0, 10) === date) ?? null
    : null;

  const tuples = gocYear && Array.isArray(gocYear[date]) ? gocYear[date] : [];
  const gochara =
    tuples.length > 0
      ? {
          date,
          available: true,
          positions: tuples.map((t) => ({
            planet_code: t[0],
            rasi_code: t[1],
            longitude_deg: t[2],
            speed_deg_per_day: t[3],
            is_retrograde: Boolean(t[4]),
            nakshatra_code: t[5],
            nakshatra_pada: t[6],
            source_type: 'EPHEMERIS_ENGINE',
          })),
        }
      : {
          date,
          available: false,
          positions: [],
        };

  // PRIORITY 1: Local Unified Astronomical Panchangam Engine using user's exact saved lat/lon/elevation/timezone
  if (!options?.disableLocalEngine) {
    try {
      const localBundle = calculateDailyPanchangamLocal({
        dateIst: date,
        locationId: loc.id,
        latitude: loc.lat,
        longitude: loc.lon,
        elevationM: loc.elevationM ?? 0,
        timezone: loc.timezone || 'Asia/Kolkata',
      });

      // Preserve cultural metadata (festivals, holidays, muhurtham, karinaal) from bundled calendar if available
      // while keeping location-exact astronomical fields (Tamil date, Tithi, Nakshatra, Yoga, Karana, Paksha)
      const mergedCalendarDay: Record<string, unknown> = bundledCalDay
        ? {
            ...bundledCalDay,
            tamil_date: localBundle.calendarDay.tamil_date,
            tamil_month: localBundle.calendarDay.tamil_month,
            tamil_year: localBundle.calendarDay.tamil_year,
            weekday: localBundle.calendarDay.weekday,
            paksha: localBundle.calendarDay.paksha,
            tithi: localBundle.calendarDay.tithi,
            nakshatra: localBundle.calendarDay.nakshatra,
            yoga: localBundle.calendarDay.yoga,
            karana: localBundle.calendarDay.karana,
            is_amavasai: localBundle.calendarDay.is_amavasai,
            is_pournami: localBundle.calendarDay.is_pournami,
            is_ekadashi: localBundle.calendarDay.is_ekadashi,
            is_pradosham: localBundle.calendarDay.is_pradosham,
            is_sashti: localBundle.calendarDay.is_sashti,
            source_type: 'LOCAL_ASTRONOMICAL_ENGINE',
          }
        : localBundle.calendarDay;

      return {
        date,
        locationId: loc.id,
        available: true,
        sourceType: 'LOCAL_ASTRONOMICAL_ENGINE',
        calendarDay: mergedCalendarDay,
        panchangam: localBundle.panchangam,
        gochara,
      };
    } catch {
      // Fall through strictly to Priority 2 (location-verified dataset only)
    }
  }

  // PRIORITY 2: Location-Specific Verified Pre-Generated Dataset (STRICT coordinate & settings check; NEVER substitute Pollachi)
  const validation = validateOfflineDatasetForLocation(manifest, loc, date);
  if (validation.valid && validation.matchedDataset) {
    const filePattern = validation.matchedDataset.filePattern || 'panchangam-{year}.json';
    const panYear = await loadPackJson<Record<string, Record<string, unknown>>>(
      filePattern.replace('{year}', String(year))
    );
    const exactPan = panYear && panYear[date] ? panYear[date] : null;
    if (exactPan && bundledCalDay) {
      return {
        date,
        locationId: loc.id,
        available: true,
        sourceType: 'OFFLINE_LOCATION_VERIFIED_DATASET',
        calendarDay: bundledCalDay,
        panchangam: exactPan,
        gochara,
      };
    }
  }

  // PRIORITY 3: Clear Unavailable Message — Never silently substitute another city's Panchangam
  return {
    date,
    locationId: loc.id,
    available: false,
    errorCode:
      validation.reason === 'COORDINATE_MISMATCH' || validation.reason === 'LOCATION_MISMATCH'
        ? 'OFFLINE_DATASET_LOCATION_MISMATCH'
        : 'OFFLINE_LOCATION_DATA_UNAVAILABLE',
    sourceType: 'OFFLINE_UNAVAILABLE',
    calendarDay: null,
    panchangam: null,
    gochara,
    unavailableMessage: {
      ta: `தேர்ந்தெடுக்கப்பட்ட இடம் (${loc.name.ta}) மற்றும் தேதி (${date}) ஆகியவற்றுக்கான துல்லியமான ஆஃப்லைன் பஞ்சாங்கத் தரவு தற்போது கிடைக்கவில்லை. இணைய இணைப்பை இயக்கி மீண்டும் முயற்சிக்கவும்.`,
      en: `Accurate offline Panchangam data is unavailable for ${loc.name.en} on ${date}. Please connect to the internet and retry.`,
    },
  };
}

interface OfflineCulturalBundle {
  festivals: Record<string, unknown>[];
  vrathams: Record<string, unknown>[];
  muhurthams: Record<string, unknown>[];
  holidays: Record<string, unknown>[];
  enterpriseFestivals?: Record<string, unknown>[];
}

export async function getOfflineFestivalsRaw(
  year?: number,
  category?: string
): Promise<Record<string, unknown>[]> {
  const bundle = await loadPackJson<OfflineCulturalBundle>('cultural.json');
  let list = bundle?.festivals ?? [];
  if (year) list = list.filter((r) => String(r.date_ist ?? '').startsWith(`${year}-`));
  if (category) list = list.filter((r) => String(r.category ?? '') === category);
  return list;
}

export async function getOfflineVrathamsRaw(
  year?: number,
  type?: string
): Promise<Record<string, unknown>[]> {
  const bundle = await loadPackJson<OfflineCulturalBundle>('cultural.json');
  let list = bundle?.vrathams ?? [];
  if (year) list = list.filter((r) => String(r.date_ist ?? '').startsWith(`${year}-`));
  if (type) list = list.filter((r) => String(r.vratham_type ?? '') === type);
  return list;
}

export async function getOfflineMuhurthamsRaw(
  year?: number,
  category?: string
): Promise<Record<string, unknown>[]> {
  const bundle = await loadPackJson<OfflineCulturalBundle>('cultural.json');
  let list = bundle?.muhurthams ?? [];
  if (year) list = list.filter((r) => String(r.date_ist ?? '').startsWith(`${year}-`));
  if (category) list = list.filter((r) => String(r.category ?? '') === category);
  return list;
}

export async function getOfflineHolidaysRaw(year?: number): Promise<Record<string, unknown>[]> {
  const bundle = await loadPackJson<OfflineCulturalBundle>('cultural.json');
  let list = bundle?.holidays ?? [];
  if (year) list = list.filter((r) => String(r.date_ist ?? '').startsWith(`${year}-`));
  return list;
}

export async function getOfflineHomeServicesRaw(): Promise<Record<string, unknown>[]> {
  const list = await loadPackJson<Record<string, unknown>[]>('home-services.json');
  return Array.isArray(list) ? list : [];
}

export async function getOfflineAstrologersRaw(): Promise<Record<string, unknown>[]> {
  const list = await loadPackJson<Record<string, unknown>[]>('astrologers.json');
  return Array.isArray(list) ? list : [];
}

export async function getOfflineAstrologerPlansRaw(): Promise<Record<string, unknown>[]> {
  const list = await loadPackJson<Record<string, unknown>[]>('astrologer-plans.json');
  return Array.isArray(list) ? list : [];
}

export async function getOfflineBiodataTemplateRaw(): Promise<{
  priceInr: number;
  configJson: Record<string, unknown>;
  updatedAt: string | null;
}> {
  const tpl = await loadPackJson<{
    priceInr: number;
    configJson: Record<string, unknown>;
    updatedAt: string | null;
  }>('biodata-template.json');
  return tpl ?? { priceInr: 10, configJson: {}, updatedAt: null };
}

interface OfflinePredictionsBundle {
  rasi: Record<string, unknown>[];
  nakshatra: Record<string, unknown>[];
}

export function getTodayIstKey(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '12';
  const d = parts.find((p) => p.type === 'day')?.value ?? '28';
  return `${y}-${m}-${d}`;
}

function pickBestPeriodItems(
  rows: Record<string, unknown>[],
  period: HoroscopePeriod,
  calendarSystem: 'ENGLISH' | 'TAMIL',
  requestedPeriodKey?: string
): { periodKey: string; items: Record<string, unknown>[] } {
  const effCal = period === 'yearly' ? calendarSystem : 'ENGLISH';
  const scoped = rows.filter(
    (r) => String(r.period) === period && String(r.calendar_system ?? 'ENGLISH') === effCal
  );
  const todayIst = getTodayIstKey();

  if (requestedPeriodKey) {
    const normReq =
      period === 'yearly' && effCal === 'TAMIL' && /^\d{4}$/.test(requestedPeriodKey)
        ? `TAMIL-${requestedPeriodKey}`
        : requestedPeriodKey;
    const exact = scoped.filter((r) => String(r.period_key ?? '') === normReq);
    // Strict date match: NEVER silently substitute yesterday's or another period's prediction!
    return { periodKey: normReq, items: exact };
  }

  if (!scoped.length) {
    return { periodKey: period === 'daily' ? todayIst : '', items: [] };
  }

  // Daily predictions must match today's exact IST date — NEVER serve yesterday's prediction as today's!
  if (period === 'daily') {
    const todayRows = scoped.filter((r) => String(r.period_key ?? '') === todayIst);
    return { periodKey: todayIst, items: todayRows };
  }

  // Weekly / Monthly / Yearly: strictly pick the active period window covering today's IST date.
  const covering = scoped.find((r) => {
    const s = String(r.period_start_date ?? '').slice(0, 10);
    const e = String(r.period_end_date ?? '').slice(0, 10);
    return Boolean(s && e && todayIst >= s && todayIst <= e);
  });
  if (!covering) {
    return { periodKey: '', items: [] };
  }
  const chosenKey = String(covering.period_key ?? '');
  return {
    periodKey: chosenKey,
    items: scoped.filter((r) => String(r.period_key ?? '') === chosenKey),
  };
}

export async function getOfflineRasiPalanRaw(
  period: HoroscopePeriod,
  calendarSystem: 'ENGLISH' | 'TAMIL' = 'ENGLISH',
  rasiCode?: number,
  requestedPeriodKey?: string
): Promise<Record<string, unknown>> {
  const bundle = await loadPackJson<OfflinePredictionsBundle>('predictions-current.json');
  const { periodKey, items: allItems } = pickBestPeriodItems(
    bundle?.rasi ?? [],
    period,
    calendarSystem,
    requestedPeriodKey
  );
  const items = rasiCode ? allItems.filter((r) => Number(r.rasi_code) === rasiCode) : allItems;
  if (items.length > 0) {
    const first = items[0];
    return {
      available: true,
      period,
      periodKey,
      currentPeriodWindow:
        first?.period_start_date && first?.period_end_date
          ? {
              startDate: String(first.period_start_date).slice(0, 10),
              endDate: String(first.period_end_date).slice(0, 10),
            }
          : undefined,
      items,
    };
  }
  // Local Astronomical Gochara Fallback: works 100% offline in Airplane Mode for ANY date/period
  return generateOfflineRasiPalanLocal(
    period,
    getTodayIstKey(),
    calendarSystem,
    rasiCode,
    requestedPeriodKey
  );
}

export async function getOfflineNakshatraPalanRaw(
  period: HoroscopePeriod,
  calendarSystem: 'ENGLISH' | 'TAMIL' = 'ENGLISH',
  nakshatraCode?: number,
  requestedPeriodKey?: string
): Promise<Record<string, unknown>> {
  const bundle = await loadPackJson<OfflinePredictionsBundle>('predictions-current.json');
  const { periodKey, items: allItems } = pickBestPeriodItems(
    bundle?.nakshatra ?? [],
    period,
    calendarSystem,
    requestedPeriodKey
  );
  const items = nakshatraCode
    ? allItems.filter((r) => Number(r.nakshatra_code) === nakshatraCode)
    : allItems;
  if (items.length > 0) {
    const first = items[0];
    return {
      available: true,
      period,
      periodKey,
      currentPeriodWindow:
        first?.period_start_date && first?.period_end_date
          ? {
              startDate: String(first.period_start_date).slice(0, 10),
              endDate: String(first.period_end_date).slice(0, 10),
            }
          : undefined,
      items,
    };
  }
  // Local Astronomical Tarabala Fallback: works 100% offline in Airplane Mode for ANY date/period
  return generateOfflineNakshatraPalanLocal(
    period,
    getTodayIstKey(),
    calendarSystem,
    nakshatraCode,
    requestedPeriodKey
  );
}

// ============================================================================
// VERSIONED INCREMENTAL OFFLINE SYNC FOR ENTERPRISE FESTIVALS & TN HOLIDAYS
// ============================================================================

export interface SyncedFestivalOccurrence {
  id: string;
  festival_master_id: string;
  slug: string;
  category_code: string;
  category_name_ta: string;
  category_name_en: string;
  category_color: string;
  title_ta: string;
  title_en: string;
  short_desc_ta?: string | null;
  short_desc_en?: string | null;
  full_desc_ta?: string | null;
  full_desc_en?: string | null;
  religion_community: string;
  start_date_ist: string;
  end_date_ist: string;
  is_multi_day: boolean;
  is_tentative: boolean;
  tentative_note?: string | null;
  holiday_classification: 'NONE' | 'TN_PUBLIC_HOLIDAY' | 'TN_OPTIONAL_HOLIDAY' | 'TN_NATIONAL_HOLIDAY';
  govt_order_number?: string | null;
  govt_order_date?: string | null;
  display_priority: number;
  icon_key?: string | null;
  primary_image_url?: string | null;
  region_codes?: string[];
  region_names_en?: string[];
  region_names_ta?: string[];
}

export interface SyncedFestivalYearBundle {
  year: number;
  syncVersion: number;
  syncedAt: string | null;
  festivalWorkflowStatus: string;
  categories: Array<Record<string, unknown>>;
  occurrences: SyncedFestivalOccurrence[];
  fromCache: boolean;
}

const FEST_SYNC_PREFIX = 'vaishyu_fest_sync_v1::';

export function readCachedYearFestivals(year: number): SyncedFestivalYearBundle | null {
  try {
    const raw = localStorage.getItem(`${FEST_SYNC_PREFIX}${year}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SyncedFestivalYearBundle;
    if (!Array.isArray(parsed.occurrences)) return null;
    return { ...parsed, fromCache: true };
  } catch {
    return null;
  }
}

function writeCachedYearFestivals(bundle: SyncedFestivalYearBundle): void {
  try {
    localStorage.setItem(`${FEST_SYNC_PREFIX}${bundle.year}`, JSON.stringify(bundle));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearCachedYearFestivals(year?: number): void {
  try {
    if (year !== undefined) {
      localStorage.removeItem(`${FEST_SYNC_PREFIX}${year}`);
      return;
    }
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(FEST_SYNC_PREFIX)) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore
  }
}

export function filterSyncedFestivalsForDate(
  occurrences: SyncedFestivalOccurrence[],
  dateIst: string
): SyncedFestivalOccurrence[] {
  return occurrences
    .filter((o) => {
      const s = String(o.start_date_ist ?? '').slice(0, 10);
      const e = String(o.end_date_ist ?? s).slice(0, 10);
      return Boolean(s) && dateIst >= s && dateIst <= e;
    })
    .sort((a, b) => (a.display_priority ?? 50) - (b.display_priority ?? 50));
}

export async function syncYearlyFestivalsOffline(
  year: number,
  options: { forceFull?: boolean; timeoutMs?: number } = {}
): Promise<SyncedFestivalYearBundle> {
  const { forceFull = false, timeoutMs = ONLINE_READ_TIMEOUT_MS } = options;
  const cached = readCachedYearFestivals(year);
  const sinceVersion = forceFull ? 0 : (cached?.syncVersion ?? 0);

  const isBrowserOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const inCooldown =
    !forceFull && lastApiUnreachableAt > 0 && Date.now() - lastApiUnreachableAt < UNREACHABLE_COOLDOWN_MS;

  if (!isBrowserOffline && !inCooldown) {
    try {
      const res = await new Promise<Awaited<ReturnType<typeof MithraApi.syncCalendarFestivalsOffline>>>(
        (resolve, reject) => {
          let done = false;
          const timer = setTimeout(() => {
            if (!done) {
              done = true;
              reject(new Error('FEST_SYNC_TIMEOUT'));
            }
          }, timeoutMs);
          MithraApi.syncCalendarFestivalsOffline(year, sinceVersion, forceFull)
            .then((data) => {
              if (!done) {
                done = true;
                clearTimeout(timer);
                resolve(data);
              }
            })
            .catch((err) => {
              if (!done) {
                done = true;
                clearTimeout(timer);
                reject(err);
              }
            });
        }
      );

      if (res.upToDate && cached) {
        return {
          ...cached,
          syncVersion: Number(res.syncVersion ?? cached.syncVersion),
          festivalWorkflowStatus: String(res.festivalWorkflowStatus ?? cached.festivalWorkflowStatus),
          fromCache: true,
        };
      }

      const normalized: SyncedFestivalOccurrence[] = (res.occurrences ?? []).map((o) => {
        const startStr = String(o.start_date_ist ?? '').slice(0, 10);
        const endStr = String(o.end_date_ist ?? startStr).slice(0, 10);
        const regs = Array.isArray(o.regions)
          ? o.regions.map(String)
          : Array.isArray(o.region_codes)
            ? o.region_codes.map(String)
            : [];
        return {
          id: String(o.id),
          festival_master_id: String(o.festival_id ?? o.festival_master_id ?? ''),
          slug: String(o.festival_code ?? o.slug ?? ''),
          category_code: String(o.category_code ?? ''),
          category_name_ta: String(o.category_ta ?? o.category_name_ta ?? ''),
          category_name_en: String(o.category_en ?? o.category_name_en ?? ''),
          category_color: String(o.category_color ?? '#C59B27'),
          title_ta: String(o.name_ta ?? o.title_ta ?? ''),
          title_en: String(o.name_en ?? o.title_en ?? ''),
          short_desc_ta: typeof (o.description_ta ?? o.short_desc_ta) === 'string' ? String(o.description_ta ?? o.short_desc_ta) : null,
          short_desc_en: typeof (o.description_en ?? o.short_desc_en) === 'string' ? String(o.description_en ?? o.short_desc_en) : null,
          full_desc_ta: typeof o.full_desc_ta === 'string' ? o.full_desc_ta : null,
          full_desc_en: typeof o.full_desc_en === 'string' ? o.full_desc_en : null,
          religion_community: String(o.religion_classification ?? o.religion_community ?? 'TAMIL_TRADITIONAL'),
          start_date_ist: startStr,
          end_date_ist: endStr,
          is_multi_day: Boolean(o.is_multi_day) || (Boolean(startStr && endStr) && endStr > startStr),
          is_tentative: Boolean(o.is_tentative),
          tentative_note: typeof o.tentative_note === 'string' ? o.tentative_note : null,
          holiday_classification: (String(o.holiday_classification ?? 'NONE') as SyncedFestivalOccurrence['holiday_classification']),
          govt_order_number: typeof o.govt_order_number === 'string' ? o.govt_order_number : null,
          govt_order_date: typeof o.govt_order_date === 'string' ? o.govt_order_date : null,
          display_priority: Number(o.display_priority ?? 50),
          icon_key: typeof (o.category_icon ?? o.icon_key) === 'string' ? String(o.category_icon ?? o.icon_key) : null,
          primary_image_url: typeof (o.image_url ?? o.primary_image_url) === 'string' ? String(o.image_url ?? o.primary_image_url) : null,
          region_codes: regs,
          region_names_en: Array.isArray(o.region_names_en) ? o.region_names_en.map(String) : regs,
          region_names_ta: Array.isArray(o.region_names_ta) ? o.region_names_ta.map(String) : regs,
        };
      });

      const freshBundle: SyncedFestivalYearBundle = {
        year,
        syncVersion: Number(res.syncVersion ?? 0),
        syncedAt: new Date().toISOString(),
        festivalWorkflowStatus: String(res.festivalWorkflowStatus ?? 'DRAFT'),
        categories: res.categories ?? [],
        occurrences: normalized,
        fromCache: false,
      };
      writeCachedYearFestivals(freshBundle);
      return freshBundle;
    } catch {
      // Fall back silently to locally synced cache
    }
  }

  if (cached && cached.occurrences.length > 0) return cached;

  // Fallback to bundled offline-pack cultural.json enterpriseFestivals so fresh APK works 100% offline!
  const culturalPack = await loadPackJson<OfflineCulturalBundle>('cultural.json');
  const bundledForYear = (culturalPack?.enterpriseFestivals ?? []).filter(
    (o) => Number(o.calendar_year) === year
  );
  if (bundledForYear.length > 0) {
    const normalizedBundled: SyncedFestivalOccurrence[] = bundledForYear.map((o) => {
      const startStr = String(o.start_date_ist ?? '').slice(0, 10);
      const endStr = String(o.end_date_ist ?? startStr).slice(0, 10);
      const regs = Array.isArray(o.regions) ? o.regions.map(String) : [];
      return {
        id: String(o.id),
        festival_master_id: String(o.festival_id ?? ''),
        slug: String(o.festival_code ?? ''),
        category_code: String(o.category_code ?? ''),
        category_name_ta: String(o.category_ta ?? ''),
        category_name_en: String(o.category_en ?? ''),
        category_color: String(o.category_color ?? '#C59B27'),
        title_ta: String(o.name_ta ?? ''),
        title_en: String(o.name_en ?? ''),
        short_desc_ta: typeof o.description_ta === 'string' ? o.description_ta : null,
        short_desc_en: typeof o.description_en === 'string' ? o.description_en : null,
        full_desc_ta: null,
        full_desc_en: null,
        religion_community: String(o.religion_classification ?? 'TAMIL_TRADITIONAL'),
        start_date_ist: startStr,
        end_date_ist: endStr,
        is_multi_day: Boolean(startStr && endStr && endStr > startStr),
        is_tentative: Boolean(o.is_tentative),
        tentative_note: null,
        holiday_classification: (String(o.holiday_classification ?? 'NONE') as SyncedFestivalOccurrence['holiday_classification']),
        govt_order_number: typeof o.govt_order_number === 'string' ? o.govt_order_number : null,
        govt_order_date: typeof o.govt_order_date === 'string' ? o.govt_order_date : null,
        display_priority: Number(o.display_priority ?? 50),
        icon_key: typeof o.category_icon === 'string' ? o.category_icon : null,
        primary_image_url: null,
        region_codes: regs,
        region_names_en: regs,
        region_names_ta: regs,
      };
    });
    return {
      year,
      syncVersion: 1,
      syncedAt: null,
      festivalWorkflowStatus: 'PUBLISHED',
      categories: [],
      occurrences: normalizedBundled,
      fromCache: true,
    };
  }

  return cached ?? {
    year,
    syncVersion: 0,
    syncedAt: null,
    festivalWorkflowStatus: 'DRAFT',
    categories: [],
    occurrences: [],
    fromCache: true,
  };
}
