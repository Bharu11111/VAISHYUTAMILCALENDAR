import type {
  AnalyticsDeviceCategory,
  AnalyticsIntegrationConfig,
  AnalyticsLiveOverviewMetrics,
  AnalyticsPageViewEvent,
  AnalyticsPlatform,
  AnalyticsTrafficSource,
  DeviceReportRow,
  HourlyTrafficRow,
  LiveVisitorSession,
  LocationReportRow,
  PlatformDailyTrendRow,
  TopPageReportRow,
  TrafficSourceReportRow,
} from '@mithra/types';
import { isAndroidNativeRuntime } from './advertisementConfig';
import { getNowIstDisplay, getTodayIst } from './istDateFilter';

// ============================================================================
// VAISHYU TAMIL CALENDAR — SELF-HOSTED ENTERPRISE ANALYTICS HELPERS
// ============================================================================
// Core Guarantees:
// - ZERO personal information collected (anonymous sessionId & visitor hash only).
// - Self-hosted Fastify + MySQL + SSE backend (ZERO Supabase or Firebase Analytics).
// - Heartbeat every 30 seconds; online threshold = 90 seconds.
// - Expired sessions automatically pruned from active counts.
// - Deduplicates active sessions by sessionId across Website & Android App.
// - ZERO fake visitor counts or fabricated production reports.
// - Google Analytics 4 remains strictly optional and disabled by default.
// ============================================================================

export const ANALYTICS_HEARTBEAT_INTERVAL_MS = 30_000;
export const ANALYTICS_ONLINE_WINDOW_MS = 90_000;

const SESSION_ID_STORAGE_KEY = 'mithra-anon-session-id-v1';
const VISITOR_TOKEN_STORAGE_KEY = 'mithra-anon-visitor-token-v1';
const VISITOR_SEEN_BEFORE_KEY = 'mithra-anon-visitor-returning-v1';
const ANALYTICS_CONFIG_KEY = 'mithra-analytics-config-v1';
const GA4_SCRIPT_DOM_ID = 'mithra-ga4-gtag-script';

export const GA4_MEASUREMENT_PATTERN = /^G-[A-Z0-9]{10}$/;

export const TRAFFIC_SOURCE_LABELS: Record<AnalyticsTrafficSource, string> = {
  GOOGLE_SEARCH: 'Google Search',
  FACEBOOK: 'Facebook',
  DIRECT: 'Direct',
  REFERRAL: 'Referral',
  OTHER: 'Other Sources',
};

export const DEFAULT_ANALYTICS_CONFIG: AnalyticsIntegrationConfig = {
  ga4Enabled: false,
  ga4MeasurementId: '',
  ga4ReportingConnected: false,
  supabaseRealtimeEnabled: false,
  presenceHeartbeatSeconds: 30,
  presenceTimeoutSeconds: 90,
  respectUserConsent: true,
};

/**
 * Generates a collision-resistant anonymous session ID (`anon_...`) containing ZERO PII.
 */
export function generateAnonymousSessionId(): string {
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return `anon_${cryptoObj.randomUUID().replace(/-/g, '')}`;
  }
  const rand = Math.random().toString(36).slice(2, 14) + Date.now().toString(36);
  return `anon_${rand}`;
}

export function getOrCreateAnonymousIdentity(): {
  sessionId: string;
  visitorTokenHash: string;
  isReturning: boolean;
} {
  if (typeof window === 'undefined') {
    return {
      sessionId: generateAnonymousSessionId(),
      visitorTokenHash: 'vis_ssr_anonymous',
      isReturning: false,
    };
  }

  let sessionId = window.sessionStorage.getItem(SESSION_ID_STORAGE_KEY);
  if (!sessionId || !/^anon_[a-zA-Z0-9_-]{12,64}$/.test(sessionId)) {
    sessionId = generateAnonymousSessionId();
    window.sessionStorage.setItem(SESSION_ID_STORAGE_KEY, sessionId);
  }

  let visitorTokenHash = window.localStorage.getItem(VISITOR_TOKEN_STORAGE_KEY);
  const previouslySeen = window.localStorage.getItem(VISITOR_SEEN_BEFORE_KEY) === '1';

  if (!visitorTokenHash) {
    visitorTokenHash = `vis_${generateAnonymousSessionId().slice(5, 21)}`;
    window.localStorage.setItem(VISITOR_TOKEN_STORAGE_KEY, visitorTokenHash);
  }

  // Mark seen for subsequent sessions
  window.localStorage.setItem(VISITOR_SEEN_BEFORE_KEY, '1');

  return {
    sessionId,
    visitorTokenHash,
    isReturning: previouslySeen,
  };
}

export function detectAnalyticsPlatform(): AnalyticsPlatform {
  return isAndroidNativeRuntime() ? 'ANDROID_APP' : 'WEBSITE';
}

export function detectDeviceCategory(width?: number, userAgent?: string): AnalyticsDeviceCategory {
  const ua = (userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '')).toLowerCase();
  const w = width ?? (typeof window !== 'undefined' ? window.innerWidth : 1280);

  if (/ipad|tablet|(android(?!.*mobile))/.test(ua) || (w >= 768 && w < 1024)) {
    return 'TABLET';
  }
  if (/mobi|android|iphone|ipod/.test(ua) || w < 768) {
    return 'MOBILE';
  }
  return 'DESKTOP';
}

export function classifyTrafficSource(
  referrer: string,
  searchParamsStr: string = '',
  currentHostname: string = ''
): { source: AnalyticsTrafficSource; referrerDomain: string; utmSource: string; utmMedium: string; utmCampaign: string } {
  const params = new URLSearchParams(searchParamsStr);
  const utmSource = (params.get('utm_source') ?? '').trim().toLowerCase();
  const utmMedium = (params.get('utm_medium') ?? '').trim().toLowerCase();
  const utmCampaign = (params.get('utm_campaign') ?? '').trim();

  let referrerDomain = '';
  if (referrer) {
    try {
      const parsed = new URL(referrer);
      referrerDomain = parsed.hostname.toLowerCase().replace(/^www\./, '');
    } catch {
      referrerDomain = '';
    }
  }

  // Ignore self-referrals
  const normalizedHost = currentHostname.toLowerCase().replace(/^www\./, '');
  if (referrerDomain && normalizedHost && referrerDomain === normalizedHost) {
    referrerDomain = '';
  }

  if (utmSource.includes('google') || /(^|\.)google\./.test(referrerDomain)) {
    return { source: 'GOOGLE_SEARCH', referrerDomain: referrerDomain || 'google.com', utmSource, utmMedium, utmCampaign };
  }
  if (
    utmSource.includes('facebook') ||
    utmSource === 'fb' ||
    /(^|\.)(facebook\.com|fb\.com|m\.facebook\.com|l\.facebook\.com)$/.test(referrerDomain)
  ) {
    return { source: 'FACEBOOK', referrerDomain: referrerDomain || 'facebook.com', utmSource, utmMedium, utmCampaign };
  }
  if (!referrerDomain && !utmSource) {
    return { source: 'DIRECT', referrerDomain: '', utmSource, utmMedium, utmCampaign };
  }
  if (referrerDomain) {
    return { source: 'REFERRAL', referrerDomain, utmSource, utmMedium, utmCampaign };
  }
  return { source: 'OTHER', referrerDomain: utmSource, utmSource, utmMedium, utmCampaign };
}

/**
 * Maps SPA & Capacitor routes to clear, human-readable page names for Top Pages reports.
 */
export function resolveMithraPageName(pathname: string): string {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  if (clean === '/') return 'Home';
  if (clean === '/calendar') return 'Monthly Calendar';
  if (clean.startsWith('/calendar/day/')) return 'Daily Calendar';
  if (clean === '/panchangam') return 'Panchangam';
  if (clean === '/horoscope') return 'Rasi Palan';
  if (clean === '/gochara') return 'Gochara';
  if (clean === '/muhurtham') return 'Muhurtham';
  if (clean === '/vratham') return 'Vratham';
  if (clean === '/festivals') return 'Festivals';
  if (clean === '/astrologers') return 'Astrologers';
  if (clean === '/services') return 'Astrology Services';
  if (clean === '/premium') return 'Premium Hub';
  if (clean === '/premium/daily-horoscope') return 'Daily Horoscope Subscription';
  if (clean === '/premium/biodata') return 'Matrimonial Biodata PDF';
  if (clean === '/more') return 'More';
  if (clean === '/holidays') return 'Holidays';
  if (clean === '/profile') return 'My Profile';
  if (clean.startsWith('/reference/')) return 'Cultural Reference';
  return clean;
}

export function getIstHour(referenceDate: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    hour12: false,
  }).formatToParts(referenceDate);
  const raw = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  return Number.isNaN(raw) ? 0 : raw % 24;
}

export function formatIstDateTime(isoUtc: string): string {
  try {
    const dt = new Date(isoUtc);
    if (Number.isNaN(dt.getTime())) return isoUtc;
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
  } catch {
    return isoUtc;
  }
}

/**
 * Checks whether a session is strictly online based on the 90-second heartbeat window.
 */
export function isSessionCurrentlyOnline(
  session: Pick<LiveVisitorSession, 'isOnline' | 'lastHeartbeatAt'>,
  nowMs: number = Date.now(),
  timeoutMs: number = ANALYTICS_ONLINE_WINDOW_MS
): boolean {
  if (!session.isOnline) return false;
  const lastMs = Date.parse(session.lastHeartbeatAt);
  if (Number.isNaN(lastMs)) return false;
  return nowMs - lastMs <= timeoutMs && nowMs - lastMs >= -15_000;
}

/**
 * Prunes expired sessions (>90s since last heartbeat) and deduplicates by `sessionId`.
 */
export function getActiveOnlineSessions(
  sessions: LiveVisitorSession[],
  nowMs: number = Date.now(),
  timeoutMs: number = ANALYTICS_ONLINE_WINDOW_MS
): LiveVisitorSession[] {
  const dedup = new Map<string, LiveVisitorSession>();
  for (const s of sessions) {
    if (!isSessionCurrentlyOnline(s, nowMs, timeoutMs)) continue;
    const existing = dedup.get(s.sessionId);
    if (!existing || Date.parse(s.lastHeartbeatAt) > Date.parse(existing.lastHeartbeatAt)) {
      dedup.set(s.sessionId, s);
    }
  }
  return Array.from(dedup.values()).sort(
    (a, b) => Date.parse(b.lastHeartbeatAt) - Date.parse(a.lastHeartbeatAt)
  );
}

// ============================================================================
// GOOGLE ANALYTICS 4 SAFE LOADER (Only loads with validated G-XXXXXXXXXX ID)
// ============================================================================

export function buildOfficialGa4ScriptUrl(measurementId: string): string | null {
  const trimmed = measurementId.trim().toUpperCase();
  if (!GA4_MEASUREMENT_PATTERN.test(trimmed)) return null;
  return `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(trimmed)}`;
}

export function ensureGa4Initialized(config: AnalyticsIntegrationConfig): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (!config.ga4Enabled) return false;
  const scriptUrl = buildOfficialGa4ScriptUrl(config.ga4MeasurementId);
  if (!scriptUrl) return false;

  if (!document.getElementById(GA4_SCRIPT_DOM_ID)) {
    const script = document.createElement('script');
    script.id = GA4_SCRIPT_DOM_ID;
    script.async = true;
    script.src = scriptUrl;
    document.head.appendChild(script);
  }

  const w = window as unknown as {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  };
  w.dataLayer = w.dataLayer || [];
  if (!w.gtag) {
    w.gtag = function gtag(...args: unknown[]) {
      w.dataLayer?.push(args);
    };
    w.gtag('js', new Date());
    w.gtag('config', config.ga4MeasurementId.trim().toUpperCase(), {
      anonymize_ip: true,
      send_page_view: false, // Tracked explicitly on SPA route changes
    });
  }
  return true;
}

export function emitGa4PageView(
  config: AnalyticsIntegrationConfig,
  routePath: string,
  pageName: string,
  platform: AnalyticsPlatform
): void {
  if (typeof window === 'undefined') return;
  if (!config.ga4Enabled || !GA4_MEASUREMENT_PATTERN.test(config.ga4MeasurementId.trim().toUpperCase())) {
    return;
  }
  const w = window as unknown as { gtag?: (...args: unknown[]) => void };
  if (typeof w.gtag === 'function') {
    w.gtag('event', 'page_view', {
      page_path: routePath,
      page_title: pageName,
      app_platform: platform,
    });
  }
}

// ============================================================================
// SELF-HOSTED ANALYTICS CONFIG HELPERS (ZERO SUPABASE DEPENDENCY)
// ============================================================================

export const AnalyticsTrackingService = {
  getConfig(): AnalyticsIntegrationConfig {
    const base: AnalyticsIntegrationConfig = {
      ...DEFAULT_ANALYTICS_CONFIG,
      supabaseRealtimeEnabled: false,
    };
    if (typeof window === 'undefined') return base;
    try {
      const raw = window.localStorage.getItem(ANALYTICS_CONFIG_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw) as Partial<AnalyticsIntegrationConfig>;
      return {
        ...base,
        ...parsed,
        supabaseRealtimeEnabled: false,
      };
    } catch {
      return base;
    }
  },

  saveAdminConfig(next: AnalyticsIntegrationConfig): void {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(
      ANALYTICS_CONFIG_KEY,
      JSON.stringify({ ...next, supabaseRealtimeEnabled: false })
    );
  },
};

// ============================================================================
// PURE IST AGGREGATION FUNCTIONS (Verified via unit tests; zero fake numbers)
// ============================================================================

export function computeLiveOverviewMetrics(
  sessions: LiveVisitorSession[],
  pageViews: AnalyticsPageViewEvent[],
  nowDate: Date = new Date()
): AnalyticsLiveOverviewMetrics {
  const nowMs = nowDate.getTime();
  const todayIst = getTodayIst(nowDate);

  const onlineSessions = getActiveOnlineSessions(sessions, nowMs);
  const websiteLive = onlineSessions.filter((s) => s.platform === 'WEBSITE').length;
  const androidAppLive = onlineSessions.filter((s) => s.platform === 'ANDROID_APP').length;

  const todayPageViews = pageViews.filter((pv) => pv.viewedDateIst === todayIst);
  const todaySessions = sessions.filter((s) => s.createdDateIst === todayIst);

  const uniqueVisitorMap = new Map<string, boolean>(); // visitorTokenHash -> isReturning
  for (const s of todaySessions) {
    uniqueVisitorMap.set(s.visitorTokenHash || s.sessionId, s.isReturning);
  }
  for (const pv of todayPageViews) {
    const key = pv.visitorTokenHash || pv.sessionId;
    if (!uniqueVisitorMap.has(key)) {
      uniqueVisitorMap.set(key, pv.isReturning);
    }
  }

  let todayNewVisitors = 0;
  let todayReturningVisitors = 0;
  for (const isRet of uniqueVisitorMap.values()) {
    if (isRet) todayReturningVisitors += 1;
    else todayNewVisitors += 1;
  }

  return {
    currentlyOnline: onlineSessions.length, // Deduplicated by sessionId across Website & Android
    websiteLive,
    androidAppLive,
    todayUniqueVisitors: uniqueVisitorMap.size,
    todayTotalPageViews: todayPageViews.length,
    todayNewVisitors,
    todayReturningVisitors,
    lastUpdatedIst: getNowIstDisplay(nowDate),
  };
}

export function computeTopPagesReport(pageViews: AnalyticsPageViewEvent[]): TopPageReportRow[] {
  const total = pageViews.length;
  const map = new Map<
    string,
    {
      routePath: string;
      pageName: string;
      pageViews: number;
      visitors: Set<string>;
      websiteViews: number;
      androidViews: number;
    }
  >();

  for (const pv of pageViews) {
    const key = pv.routePath;
    const entry = map.get(key) ?? {
      routePath: pv.routePath,
      pageName: pv.pageName,
      pageViews: 0,
      visitors: new Set<string>(),
      websiteViews: 0,
      androidViews: 0,
    };
    entry.pageViews += 1;
    entry.visitors.add(pv.visitorTokenHash || pv.sessionId);
    if (pv.platform === 'ANDROID_APP') entry.androidViews += 1;
    else entry.websiteViews += 1;
    map.set(key, entry);
  }

  return Array.from(map.values())
    .map((e) => ({
      routePath: e.routePath,
      pageName: e.pageName,
      pageViews: e.pageViews,
      uniqueVisitors: e.visitors.size,
      percentageOfTotal: total > 0 ? Number(((e.pageViews / total) * 100).toFixed(1)) : 0,
      websiteViews: e.websiteViews,
      androidViews: e.androidViews,
    }))
    .sort((a, b) => b.pageViews - a.pageViews);
}

export function computeTrafficSourcesReport(
  pageViews: AnalyticsPageViewEvent[]
): TrafficSourceReportRow[] {
  const sources: AnalyticsTrafficSource[] = [
    'GOOGLE_SEARCH',
    'FACEBOOK',
    'DIRECT',
    'REFERRAL',
    'OTHER',
  ];
  const totalViews = pageViews.length;

  return sources
    .map((src) => {
      const rows = pageViews.filter((pv) => pv.trafficSource === src);
      const uniqueMap = new Map<string, boolean>();
      for (const r of rows) {
        uniqueMap.set(r.visitorTokenHash || r.sessionId, r.isReturning);
      }
      let newVisitors = 0;
      let returningVisitors = 0;
      for (const isRet of uniqueMap.values()) {
        if (isRet) returningVisitors += 1;
        else newVisitors += 1;
      }
      return {
        source: src,
        label: TRAFFIC_SOURCE_LABELS[src],
        visitors: uniqueMap.size,
        pageViews: rows.length,
        percentage: totalViews > 0 ? Number(((rows.length / totalViews) * 100).toFixed(1)) : 0,
        newVisitors,
        returningVisitors,
      };
    })
    .sort((a, b) => b.pageViews - a.pageViews);
}

export function computePlatformDailyTrends(
  pageViews: AnalyticsPageViewEvent[]
): PlatformDailyTrendRow[] {
  const byDate = new Map<
    string,
    {
      webVisitors: Set<string>;
      appVisitors: Set<string>;
      combinedSessions: Set<string>;
      webViews: number;
      appViews: number;
    }
  >();

  for (const pv of pageViews) {
    const bucket = byDate.get(pv.viewedDateIst) ?? {
      webVisitors: new Set<string>(),
      appVisitors: new Set<string>(),
      combinedSessions: new Set<string>(),
      webViews: 0,
      appViews: 0,
    };
    const visitorKey = pv.visitorTokenHash || pv.sessionId;
    bucket.combinedSessions.add(visitorKey);
    if (pv.platform === 'ANDROID_APP') {
      bucket.appVisitors.add(visitorKey);
      bucket.appViews += 1;
    } else {
      bucket.webVisitors.add(visitorKey);
      bucket.webViews += 1;
    }
    byDate.set(pv.viewedDateIst, bucket);
  }

  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateIst, b]) => ({
      dateIst,
      websiteVisitors: b.webVisitors.size,
      androidVisitors: b.appVisitors.size,
      combinedUniqueVisitors: b.combinedSessions.size,
      websitePageViews: b.webViews,
      androidScreenViews: b.appViews,
    }));
}

export function computeDeviceReport(pageViews: AnalyticsPageViewEvent[]): DeviceReportRow[] {
  const categories: AnalyticsDeviceCategory[] = ['MOBILE', 'TABLET', 'DESKTOP'];
  const total = pageViews.length;

  return categories
    .map((cat) => {
      const rows = pageViews.filter((pv) => pv.deviceCategory === cat);
      const visitors = new Set(rows.map((r) => r.visitorTokenHash || r.sessionId));
      return {
        deviceCategory: cat,
        visitors: visitors.size,
        pageViews: rows.length,
        percentage: total > 0 ? Number(((rows.length / total) * 100).toFixed(1)) : 0,
        websiteViews: rows.filter((r) => r.platform === 'WEBSITE').length,
        androidViews: rows.filter((r) => r.platform === 'ANDROID_APP').length,
      };
    })
    .sort((a, b) => b.pageViews - a.pageViews);
}

export function computeLocationReport(pageViews: AnalyticsPageViewEvent[]): LocationReportRow[] {
  const total = pageViews.length;
  const map = new Map<
    string,
    { countryCode: string; regionName: string; cityName: string; visitors: Set<string>; pageViews: number }
  >();

  for (const pv of pageViews) {
    const countryCode = pv.countryCode || 'Unknown';
    const regionName = pv.regionName || 'Not Available';
    const cityName = pv.cityName || 'Not Available';
    const key = `${countryCode}|${regionName}|${cityName}`;
    const entry = map.get(key) ?? {
      countryCode,
      regionName,
      cityName,
      visitors: new Set<string>(),
      pageViews: 0,
    };
    entry.pageViews += 1;
    entry.visitors.add(pv.visitorTokenHash || pv.sessionId);
    map.set(key, entry);
  }

  return Array.from(map.values())
    .map((e) => ({
      countryCode: e.countryCode,
      regionName: e.regionName,
      cityName: e.cityName,
      visitors: e.visitors.size,
      pageViews: e.pageViews,
      percentage: total > 0 ? Number(((e.pageViews / total) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.pageViews - a.pageViews);
}

export function computeHourlyTrafficReport(
  pageViews: AnalyticsPageViewEvent[]
): HourlyTrafficRow[] {
  const buckets = Array.from({ length: 24 }, (_, hour) => ({
    hourIst: hour,
    label: `${String(hour).padStart(2, '0')}:00`,
    pageViews: 0,
    visitors: new Set<string>(),
    websiteViews: 0,
    androidViews: 0,
  }));

  for (const pv of pageViews) {
    const h = Math.max(0, Math.min(23, pv.viewedHourIst));
    const b = buckets[h];
    b.pageViews += 1;
    b.visitors.add(pv.visitorTokenHash || pv.sessionId);
    if (pv.platform === 'ANDROID_APP') b.androidViews += 1;
    else b.websiteViews += 1;
  }

  return buckets.map((b) => ({
    hourIst: b.hourIst,
    label: b.label,
    pageViews: b.pageViews,
    uniqueVisitors: b.visitors.size,
    websiteViews: b.websiteViews,
    androidViews: b.androidViews,
  }));
}
