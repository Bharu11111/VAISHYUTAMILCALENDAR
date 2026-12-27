// Asia/Kolkata (IST) Global Date Filter & Server-Ready Query Utilities
// Guarantees inclusive date boundaries without UTC/local timezone off-by-one bugs.

export type DateFilterPreset =
  | 'all'
  | 'today'
  | 'yesterday'
  | 'last_7_days'
  | 'last_30_days'
  | 'this_month'
  | 'last_month'
  | 'this_year'
  | 'custom';

export interface DateFilterValue {
  preset: DateFilterPreset;
  from?: string; // YYYY-MM-DD (used when preset === 'custom')
  to?: string; // YYYY-MM-DD (used when preset === 'custom')
}

export interface ResolvedDateRange {
  preset: DateFilterPreset;
  from: string | null; // Inclusive YYYY-MM-DD in Asia/Kolkata
  to: string | null; // Inclusive YYYY-MM-DD in Asia/Kolkata
  label: string;
  timezone: 'Asia/Kolkata';
}

export const DATE_PRESET_OPTIONS: { value: DateFilterPreset; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'last_7_days', label: 'Last 7 Days' },
  { value: 'last_30_days', label: 'Last 30 Days' },
  { value: 'this_month', label: 'This Month' },
  { value: 'last_month', label: 'Last Month' },
  { value: 'this_year', label: 'This Year' },
  { value: 'custom', label: 'Custom Date Range' },
];

/**
 * Returns the current calendar date (YYYY-MM-DD) strictly in Asia/Kolkata (IST).
 */
export function getTodayIst(referenceDate: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(referenceDate);

  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function getNowIstDisplay(referenceDate: Date = new Date()): string {
  return (
    new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(referenceDate) + ' IST'
  );
}

/**
 * Shifts a YYYY-MM-DD date by N days purely in calendar arithmetic (zero DST/TZ drift).
 */
export function shiftIstDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function lastDayOfMonth(year: number, month1To12: number): number {
  return new Date(Date.UTC(year, month1To12, 0)).getUTCDate();
}

/**
 * Resolves any DateFilterValue into inclusive Asia/Kolkata YYYY-MM-DD bounds.
 */
export function resolveIstDateRange(
  filter: DateFilterValue,
  referenceDate: Date = new Date()
): ResolvedDateRange {
  const today = getTodayIst(referenceDate);
  const [y, m] = today.split('-').map(Number);

  switch (filter.preset) {
    case 'all':
      return { preset: 'all', from: null, to: null, label: 'All Dates', timezone: 'Asia/Kolkata' };
    case 'today':
      return { preset: 'today', from: today, to: today, label: `Today (${today})`, timezone: 'Asia/Kolkata' };
    case 'yesterday': {
      const yest = shiftIstDate(today, -1);
      return { preset: 'yesterday', from: yest, to: yest, label: `Yesterday (${yest})`, timezone: 'Asia/Kolkata' };
    }
    case 'last_7_days': {
      const start = shiftIstDate(today, -6); // Inclusive 7 calendar days
      return {
        preset: 'last_7_days',
        from: start,
        to: today,
        label: `Last 7 Days (${start} → ${today})`,
        timezone: 'Asia/Kolkata',
      };
    }
    case 'last_30_days': {
      const start = shiftIstDate(today, -29); // Inclusive 30 calendar days
      return {
        preset: 'last_30_days',
        from: start,
        to: today,
        label: `Last 30 Days (${start} → ${today})`,
        timezone: 'Asia/Kolkata',
      };
    }
    case 'this_month': {
      const start = `${y}-${String(m).padStart(2, '0')}-01`;
      const end = `${y}-${String(m).padStart(2, '0')}-${String(lastDayOfMonth(y, m)).padStart(2, '0')}`;
      return {
        preset: 'this_month',
        from: start,
        to: end,
        label: `This Month (${start} → ${end})`,
        timezone: 'Asia/Kolkata',
      };
    }
    case 'last_month': {
      const prevY = m === 1 ? y - 1 : y;
      const prevM = m === 1 ? 12 : m - 1;
      const start = `${prevY}-${String(prevM).padStart(2, '0')}-01`;
      const end = `${prevY}-${String(prevM).padStart(2, '0')}-${String(lastDayOfMonth(prevY, prevM)).padStart(2, '0')}`;
      return {
        preset: 'last_month',
        from: start,
        to: end,
        label: `Last Month (${start} → ${end})`,
        timezone: 'Asia/Kolkata',
      };
    }
    case 'this_year': {
      const start = `${y}-01-01`;
      const end = `${y}-12-31`;
      return {
        preset: 'this_year',
        from: start,
        to: end,
        label: `This Year (${start} → ${end})`,
        timezone: 'Asia/Kolkata',
      };
    }
    case 'custom': {
      const rawFrom = filter.from && /^\d{4}-\d{2}-\d{2}$/.test(filter.from) ? filter.from : today;
      const rawTo = filter.to && /^\d{4}-\d{2}-\d{2}$/.test(filter.to) ? filter.to : rawFrom;
      const [from, to] = rawFrom <= rawTo ? [rawFrom, rawTo] : [rawTo, rawFrom];
      return {
        preset: 'custom',
        from,
        to,
        label: `Custom (${from} → ${to})`,
        timezone: 'Asia/Kolkata',
      };
    }
  }
}

/**
 * Extracts an Asia/Kolkata YYYY-MM-DD calendar date from:
 * - "YYYY-MM-DD"
 * - "YYYY-MM-DD HH:mm IST"
 * - ISO-8601 UTC timestamp "YYYY-MM-DDTHH:mm:ssZ" (converted to Asia/Kolkata!)
 */
export function extractIstDate(rawTimestamp?: string): string | null {
  if (!rawTimestamp) return null;
  const trimmed = rawTimestamp.trim();
  // Full UTC ISO timestamp -> convert properly to Asia/Kolkata
  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return getTodayIst(parsed);
    }
  }
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

/**
 * Inclusive Asia/Kolkata date range check.
 */
export function isTimestampInIstRange(
  rawTimestamp: string | undefined,
  range: ResolvedDateRange
): boolean {
  if (!range.from && !range.to) return true;
  const recordDate = extractIstDate(rawTimestamp);
  if (!recordDate) return false;
  if (range.from && recordDate < range.from) return false;
  if (range.to && recordDate > range.to) return false;
  return true;
}

/**
 * Builds standardized backend query params for Phase 3+ server-side filtering & pagination.
 */
export function buildAdminQueryParams(params: {
  dateRange: ResolvedDateRange;
  search?: string;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  extra?: Record<string, string | undefined>;
}): URLSearchParams {
  const qs = new URLSearchParams();
  qs.set('tz', 'Asia/Kolkata');
  qs.set('date_preset', params.dateRange.preset);
  if (params.dateRange.from) qs.set('date_from', params.dateRange.from);
  if (params.dateRange.to) qs.set('date_to', params.dateRange.to);
  if (params.search?.trim()) qs.set('q', params.search.trim());
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('page_size', String(params.pageSize));
  if (params.sortBy) qs.set('sort_by', params.sortBy);
  if (params.sortDir) qs.set('sort_dir', params.sortDir);
  if (params.extra) {
    for (const [k, v] of Object.entries(params.extra)) {
      if (v && v !== 'ALL') qs.set(k, v);
    }
  }
  return qs;
}
