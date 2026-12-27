export type AnalyticsDatePreset =
  | 'today'
  | 'yesterday'
  | 'last_7_days'
  | 'last_30_days'
  | 'this_month'
  | 'last_month'
  | 'this_year'
  | 'custom';

export interface IstDateRange {
  preset: AnalyticsDatePreset;
  fromDateIst: string; // YYYY-MM-DD (inclusive)
  toDateIst: string;   // YYYY-MM-DD (inclusive)
  label: string;
  timezone: 'Asia/Kolkata';
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Formats a JS Date strictly as MySQL UTC DATETIME(3): 'YYYY-MM-DD HH:MM:SS.mmm'
 */
export function toMysqlUtcDatetime(dt: Date = new Date()): string {
  const iso = dt.toISOString(); // always UTC
  return `${iso.slice(0, 10)} ${iso.slice(11, 23)}`;
}

/**
 * Returns YYYY-MM-DD in Asia/Kolkata (IST, UTC+05:30).
 */
export function getIstDateString(dt: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(dt);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

/**
 * Returns 0..23 hour in Asia/Kolkata (IST).
 */
export function getIstHour(dt: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    hour12: false,
  }).formatToParts(dt);
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  return Number.isNaN(h) ? 0 : h % 24;
}

export function formatIstDisplay(dt: Date = new Date()): string {
  return (
    new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(dt) + ' IST'
  );
}

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

function lastDayOfMonth(year: number, month1To12: number): number {
  return new Date(Date.UTC(year, month1To12, 0)).getUTCDate();
}

/**
 * Resolves all 8 enterprise IST date presets into inclusive YYYY-MM-DD bounds.
 */
export function resolveIstDateRange(
  preset: AnalyticsDatePreset = 'today',
  customFrom?: string,
  customTo?: string,
  refDate: Date = new Date()
): IstDateRange {
  const today = getIstDateString(refDate);
  const [y, m] = today.split('-').map(Number);

  switch (preset) {
    case 'today':
      return { preset, fromDateIst: today, toDateIst: today, label: `Today (${today})`, timezone: 'Asia/Kolkata' };
    case 'yesterday': {
      const yd = shiftIsoDate(today, -1);
      return { preset, fromDateIst: yd, toDateIst: yd, label: `Yesterday (${yd})`, timezone: 'Asia/Kolkata' };
    }
    case 'last_7_days': {
      const from = shiftIsoDate(today, -6);
      return { preset, fromDateIst: from, toDateIst: today, label: `Last 7 Days (${from} to ${today})`, timezone: 'Asia/Kolkata' };
    }
    case 'last_30_days': {
      const from = shiftIsoDate(today, -29);
      return { preset, fromDateIst: from, toDateIst: today, label: `Last 30 Days (${from} to ${today})`, timezone: 'Asia/Kolkata' };
    }
    case 'this_month': {
      const from = `${y}-${String(m).padStart(2, '0')}-01`;
      return { preset, fromDateIst: from, toDateIst: today, label: `This Month (${from} to ${today})`, timezone: 'Asia/Kolkata' };
    }
    case 'last_month': {
      const lmYear = m === 1 ? y - 1 : y;
      const lmMonth = m === 1 ? 12 : m - 1;
      const from = `${lmYear}-${String(lmMonth).padStart(2, '0')}-01`;
      const to = `${lmYear}-${String(lmMonth).padStart(2, '0')}-${String(lastDayOfMonth(lmYear, lmMonth)).padStart(2, '0')}`;
      return { preset, fromDateIst: from, toDateIst: to, label: `Last Month (${from} to ${to})`, timezone: 'Asia/Kolkata' };
    }
    case 'this_year': {
      const from = `${y}-01-01`;
      return { preset, fromDateIst: from, toDateIst: today, label: `This Year (${from} to ${today})`, timezone: 'Asia/Kolkata' };
    }
    case 'custom': {
      const f = customFrom && ISO_DATE_RE.test(customFrom) ? customFrom : today;
      const t = customTo && ISO_DATE_RE.test(customTo) ? customTo : f;
      const fromDateIst = f <= t ? f : t;
      const toDateIst = f <= t ? t : f;
      return {
        preset,
        fromDateIst,
        toDateIst,
        label: `Custom (${fromDateIst} to ${toDateIst})`,
        timezone: 'Asia/Kolkata',
      };
    }
  }
}
