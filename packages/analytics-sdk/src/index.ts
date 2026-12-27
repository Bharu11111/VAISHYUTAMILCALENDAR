/**
 * @mithra/analytics-sdk — Lightweight Self-Hosted Website & Capacitor Android Analytics SDK
 *
 * - Zero third-party analytics dependencies (no Supabase, no Firebase Analytics, no mandatory GA4).
 * - Anonymous visitor IDs & session IDs only (zero PII, zero GPS).
 * - Website: SPA navigation, landing pages, referrers, UTM, 30s active-tab heartbeat, sendBeacon session_end.
 * - Capacitor Android: Persistent anonymous installId, appVersion, app_launch, foreground/background lifecycle,
 *   screen views, session duration, foreground-only heartbeat.
 * - Duplicate page view & duplicate event protection via unique client eventIds + route guard.
 * - Respects Admin/Staff traffic exclusion & user consent preferences.
 */

export type SdkPlatform = 'WEBSITE' | 'ANDROID_APP';
export type SdkDeviceCategory = 'MOBILE' | 'TABLET' | 'DESKTOP';

export interface VaishyuAnalyticsOptions {
  apiBaseUrl?: string;
  appVersion?: string;
  heartbeatIntervalMs?: number;
  sessionTimeoutMs?: number;
  isAdminOrStaff?: () => boolean;
  isConsentGranted?: () => boolean;
  resolvePageName?: (routePath: string) => string;
}

interface CollectPayload {
  type: 'heartbeat' | 'pageview' | 'event' | 'session_end';
  eventId?: string;
  visitorId: string;
  sessionId: string;
  platform: SdkPlatform;
  installId?: string | null;
  appVersion?: string | null;
  routePath: string;
  pageName: string;
  referrerDomain: string;
  trafficSource: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  deviceCategory: SdkDeviceCategory;
  osCategory: string;
  browserCategory: string;
  isReturning: boolean;
  isLanding: boolean;
  isAdminOrStaff: boolean;
  consentGranted: boolean;
  eventName?: string;
  eventCategory?: string;
  metadata?: Record<string, unknown> | null;
}

const VISITOR_ID_KEY = 'vaishyu_analytics_visitor_id_v2';
const INSTALL_ID_KEY = 'vaishyu_analytics_android_install_id_v2';
const SESSION_ID_KEY = 'vaishyu_analytics_session_id_v2';
const SESSION_LAST_ACT_KEY = 'vaishyu_analytics_session_last_act_v2';
const SEEN_BEFORE_KEY = 'vaishyu_analytics_returning_v2';
const ADMIN_EXCLUDE_KEY = 'vaishyu_analytics_exclude_admin_v1';

function randomId(prefix: string): string {
  const c = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (c && typeof c.randomUUID === 'function') {
    return `${prefix}_${c.randomUUID().replace(/-/g, '').slice(0, 24)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;
}

export function resolveAnalyticsApiBaseUrl(explicit?: string): string {
  if (explicit && explicit.trim()) return explicit.trim().replace(/\/+$/, '');
  const envUrl = (import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_ANALYTICS_API_URL;
  if (envUrl && envUrl.trim()) return envUrl.trim().replace(/\/+$/, '');

  if (typeof window !== 'undefined' && window.location) {
    const { protocol, hostname } = window.location;
    if (hostname.endsWith('vaishyutamilcalendar.in')) {
      return 'https://analytics.vaishyutamilcalendar.in';
    }
    if (protocol === 'capacitor:' || (protocol === 'https:' && hostname === 'localhost')) {
      return 'http://10.0.2.2:8086';
    }
    return `http://${hostname || 'localhost'}:8086`;
  }
  return 'http://localhost:8086';
}

export function detectNativeAndroidCapacitor(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string } })
    .Capacitor;
  if (cap?.isNativePlatform?.()) return true;
  if (cap?.getPlatform?.() === 'android') return true;
  return window.location?.protocol === 'capacitor:';
}

export function detectDeviceInfo(userAgent?: string, width?: number): {
  deviceCategory: SdkDeviceCategory;
  osCategory: string;
  browserCategory: string;
} {
  const ua = userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const l = ua.toLowerCase();
  const w = width ?? (typeof window !== 'undefined' ? window.innerWidth : 1280);

  let deviceCategory: SdkDeviceCategory = 'DESKTOP';
  if (/ipad|tablet|(android(?!.*mobile))/.test(l) || (w >= 768 && w < 1024)) {
    deviceCategory = 'TABLET';
  } else if (/mobi|android|iphone|ipod/.test(l) || w < 768) {
    deviceCategory = 'MOBILE';
  }

  let osCategory = 'Other';
  if (/android/.test(l)) osCategory = 'Android';
  else if (/iphone|ipad|ipod/.test(l)) osCategory = 'iOS';
  else if (/windows/.test(l)) osCategory = 'Windows';
  else if (/mac os x|macintosh/.test(l)) osCategory = 'macOS';
  else if (/linux/.test(l)) osCategory = 'Linux';

  let browserCategory = 'Other';
  if (detectNativeAndroidCapacitor() || /; wv\)/.test(l)) browserCategory = 'Android WebView';
  else if (/edg\//.test(l)) browserCategory = 'Edge';
  else if (/opr\/|opera/.test(l)) browserCategory = 'Opera';
  else if (/chrome|crios/.test(l)) browserCategory = 'Chrome';
  else if (/firefox|fxios/.test(l)) browserCategory = 'Firefox';
  else if (/safari/.test(l)) browserCategory = 'Safari';

  return { deviceCategory, osCategory, browserCategory };
}

export function parseTrafficAttribution(
  referrer: string,
  searchStr: string,
  currentHostname: string
): { source: string; referrerDomain: string; utmSource: string; utmMedium: string; utmCampaign: string } {
  const params = new URLSearchParams(searchStr || '');
  const utmSource = (params.get('utm_source') ?? '').trim().toLowerCase();
  const utmMedium = (params.get('utm_medium') ?? '').trim().toLowerCase();
  const utmCampaign = (params.get('utm_campaign') ?? '').trim();

  let referrerDomain = '';
  if (referrer) {
    try {
      referrerDomain = new URL(referrer).hostname.toLowerCase().replace(/^www\./, '');
    } catch {
      referrerDomain = '';
    }
  }
  const host = (currentHostname || '').toLowerCase().replace(/^www\./, '');
  if (referrerDomain && host && referrerDomain === host) referrerDomain = '';

  if (utmSource.includes('google') || /(^|\.)google\./.test(referrerDomain)) {
    return { source: 'GOOGLE_SEARCH', referrerDomain: referrerDomain || 'google.com', utmSource, utmMedium, utmCampaign };
  }
  if (utmSource.includes('facebook') || utmSource === 'fb' || /(^|\.)(facebook\.com|fb\.com)$/.test(referrerDomain)) {
    return { source: 'FACEBOOK', referrerDomain: referrerDomain || 'facebook.com', utmSource, utmMedium, utmCampaign };
  }
  if (utmSource.includes('whatsapp') || referrerDomain.includes('whatsapp')) {
    return { source: 'WHATSAPP', referrerDomain: referrerDomain || 'whatsapp.com', utmSource, utmMedium, utmCampaign };
  }
  if (utmSource.includes('instagram') || referrerDomain.includes('instagram')) {
    return { source: 'INSTAGRAM', referrerDomain: referrerDomain || 'instagram.com', utmSource, utmMedium, utmCampaign };
  }
  if (!referrerDomain && !utmSource) {
    return { source: 'DIRECT', referrerDomain: '', utmSource, utmMedium, utmCampaign };
  }
  if (referrerDomain) {
    return { source: 'REFERRAL', referrerDomain, utmSource, utmMedium, utmCampaign };
  }
  return { source: 'OTHER', referrerDomain: utmSource, utmSource, utmMedium, utmCampaign };
}

export class VaishyuAnalyticsClient {
  private readonly apiBaseUrl: string;
  private readonly appVersion: string;
  private heartbeatIntervalMs: number;
  private sessionTimeoutMs: number;
  private readonly options: VaishyuAnalyticsOptions;

  private platform: SdkPlatform;
  private visitorId = '';
  private installId: string | null = null;
  private sessionId = '';
  private isReturning = false;
  private currentRoute = '/';
  private currentPageName = 'Home';
  private lastTrackedPageKey = '';
  private lastTrackedPageTs = 0;
  private hasSentLanding = false;
  private heartbeatTimer: number | null = null;
  private isForeground = true;
  private cleanupFns: Array<() => void> = [];
  private attribution = { source: 'DIRECT', referrerDomain: '', utmSource: '', utmMedium: '', utmCampaign: '' };

  constructor(options: VaishyuAnalyticsOptions = {}) {
    this.options = options;
    this.apiBaseUrl = resolveAnalyticsApiBaseUrl(options.apiBaseUrl);
    this.appVersion = options.appVersion || '1.0.0';
    this.heartbeatIntervalMs = options.heartbeatIntervalMs ?? 30_000;
    this.sessionTimeoutMs = options.sessionTimeoutMs ?? 30 * 60_000;
    this.platform = detectNativeAndroidCapacitor() ? 'ANDROID_APP' : 'WEBSITE';

    this.initIdentity();
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      this.attribution = parseTrafficAttribution(
        document.referrer || '',
        window.location.search || '',
        window.location.hostname || ''
      );
    }
  }

  private initIdentity() {
    if (typeof window === 'undefined') {
      this.visitorId = randomId('vis');
      this.sessionId = randomId('ses');
      return;
    }
    try {
      const seenBefore = window.localStorage.getItem(SEEN_BEFORE_KEY) === '1';
      let vis = window.localStorage.getItem(VISITOR_ID_KEY);
      if (!vis) {
        vis = randomId('vis');
        window.localStorage.setItem(VISITOR_ID_KEY, vis);
      }
      window.localStorage.setItem(SEEN_BEFORE_KEY, '1');
      this.visitorId = vis;
      this.isReturning = seenBefore;

      if (this.platform === 'ANDROID_APP') {
        let inst = window.localStorage.getItem(INSTALL_ID_KEY);
        if (!inst) {
          inst = randomId('inst');
          window.localStorage.setItem(INSTALL_ID_KEY, inst);
        }
        this.installId = inst;
      }

      this.ensureFreshSession();
    } catch {
      this.visitorId = randomId('vis');
      this.sessionId = randomId('ses');
    }
  }

  private ensureFreshSession() {
    if (typeof window === 'undefined') return;
    try {
      const storage = this.platform === 'ANDROID_APP' ? window.localStorage : window.sessionStorage;
      const lastAct = Number(storage.getItem(SESSION_LAST_ACT_KEY) ?? '0');
      let sid = storage.getItem(SESSION_ID_KEY);
      const expired = !sid || (lastAct > 0 && Date.now() - lastAct > this.sessionTimeoutMs);
      if (expired) {
        sid = randomId('ses');
        storage.setItem(SESSION_ID_KEY, sid);
        this.hasSentLanding = false;
      }
      storage.setItem(SESSION_LAST_ACT_KEY, String(Date.now()));
      this.sessionId = sid!;
    } catch {
      if (!this.sessionId) this.sessionId = randomId('ses');
    }
  }

  private isExcludedAdmin(): boolean {
    if (this.options.isAdminOrStaff?.()) return true;
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem(ADMIN_EXCLUDE_KEY) === '1';
    } catch {
      return false;
    }
  }

  private isConsentAllowed(): boolean {
    if (this.options.isConsentGranted) return this.options.isConsentGranted();
    return true;
  }

  private buildBase(type: CollectPayload['type']): CollectPayload {
    this.ensureFreshSession();
    const dev = detectDeviceInfo();
    return {
      type,
      visitorId: this.visitorId,
      sessionId: this.sessionId,
      platform: this.platform,
      installId: this.installId,
      appVersion: this.platform === 'ANDROID_APP' ? this.appVersion : null,
      routePath: this.currentRoute || '/',
      pageName: this.currentPageName || 'Home',
      referrerDomain: this.attribution.referrerDomain,
      trafficSource: this.attribution.source,
      utmSource: this.attribution.utmSource,
      utmMedium: this.attribution.utmMedium,
      utmCampaign: this.attribution.utmCampaign,
      deviceCategory: dev.deviceCategory,
      osCategory: dev.osCategory,
      browserCategory: dev.browserCategory,
      isReturning: this.isReturning,
      isLanding: !this.hasSentLanding,
      isAdminOrStaff: this.isExcludedAdmin(),
      consentGranted: this.isConsentAllowed(),
    };
  }

  private dispatch(payload: CollectPayload, useBeacon = false) {
    if (typeof window === 'undefined') return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (!payload.consentGranted || payload.isAdminOrStaff) return;

    const url = `${this.apiBaseUrl}/api/analytics/v1/collect`;
    const body = JSON.stringify(payload);

    if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      try {
        const blob = new Blob([body], { type: 'application/json' });
        if (navigator.sendBeacon(url, blob)) return;
      } catch {
        // fall back to keepalive fetch
      }
    }

    void fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: useBeacon,
    }).catch(() => {
      // Analytics must never interrupt Calendar / Panchangam UX
    });
  }

  async syncRemoteConfig(): Promise<void> {
    try {
      const res = await fetch(`${this.apiBaseUrl}/api/analytics/v1/public/config`, {
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        ok?: boolean;
        data?: { heartbeatIntervalSeconds?: number; sessionTimeoutMinutes?: number };
      };
      if (json.data?.heartbeatIntervalSeconds) {
        const nextMs = Math.max(10_000, json.data.heartbeatIntervalSeconds * 1000);
        if (nextMs !== this.heartbeatIntervalMs) {
          this.heartbeatIntervalMs = nextMs;
          this.restartHeartbeatLoop();
        }
      }
      if (json.data?.sessionTimeoutMinutes) {
        this.sessionTimeoutMs = Math.max(5 * 60_000, json.data.sessionTimeoutMinutes * 60_000);
      }
    } catch {
      // Keep safe defaults
    }
  }

  trackPageView(routePath: string, searchStr = '', customPageName?: string) {
    const cleanRoute = routePath || '/';
    const key = `${cleanRoute}${searchStr || ''}`;
    const now = Date.now();
    // Prevent duplicate page views on React StrictMode double-mount or double clicks
    if (key === this.lastTrackedPageKey && now - this.lastTrackedPageTs < 2500) {
      return;
    }
    this.lastTrackedPageKey = key;
    this.lastTrackedPageTs = now;

    if (searchStr && searchStr.includes('utm_') && typeof window !== 'undefined') {
      this.attribution = parseTrafficAttribution(
        document.referrer || '',
        searchStr,
        window.location.hostname || ''
      );
    }

    this.currentRoute = cleanRoute;
    this.currentPageName =
      customPageName || (this.options.resolvePageName ? this.options.resolvePageName(cleanRoute) : cleanRoute);

    const payload = this.buildBase('pageview');
    payload.eventId = randomId('pv');
    this.hasSentLanding = true;
    this.dispatch(payload);
  }

  trackEvent(eventName: string, eventCategory = 'interaction', metadata?: Record<string, unknown>) {
    const payload = this.buildBase('event');
    payload.eventId = randomId('ev');
    payload.eventName = eventName;
    payload.eventCategory = eventCategory;
    payload.metadata = metadata ?? null;
    this.dispatch(payload);
  }

  sendHeartbeat() {
    if (!this.isForeground) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    const payload = this.buildBase('heartbeat');
    this.dispatch(payload);
  }

  sendSessionEnd() {
    const payload = this.buildBase('session_end');
    this.dispatch(payload, true);
  }

  private restartHeartbeatLoop() {
    if (typeof window === 'undefined') return;
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (!this.isForeground) return;
    this.heartbeatTimer = window.setInterval(() => this.sendHeartbeat(), this.heartbeatIntervalMs);
  }

  private pauseTracking() {
    this.isForeground = false;
    if (this.heartbeatTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    this.sendSessionEnd();
  }

  private resumeTracking() {
    this.isForeground = true;
    this.ensureFreshSession();
    this.sendHeartbeat();
    this.restartHeartbeatLoop();
  }

  start() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    void this.syncRemoteConfig();

    if (this.platform === 'ANDROID_APP') {
      this.trackEvent('app_launch', 'lifecycle', { appVersion: this.appVersion });
    }

    this.isForeground = document.visibilityState !== 'hidden';
    if (this.isForeground) {
      this.restartHeartbeatLoop();
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        if (this.platform === 'ANDROID_APP') this.trackEvent('app_foreground', 'lifecycle');
        this.resumeTracking();
      } else {
        if (this.platform === 'ANDROID_APP') this.trackEvent('app_background', 'lifecycle');
        this.pauseTracking();
      }
    };
    const onPageHide = () => this.pauseTracking();
    const onOnline = () => {
      if (this.isForeground) this.sendHeartbeat();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onPageHide);
    window.addEventListener('online', onOnline);

    this.cleanupFns.push(() => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
      window.removeEventListener('online', onOnline);
    });

    // Capacitor Android native foreground/background listener (zero background tracking!)
    try {
      const cap = (
        window as unknown as {
          Capacitor?: {
            isNativePlatform?: () => boolean;
            Plugins?: {
              App?: {
                addListener?: (
                  event: 'appStateChange',
                  cb: (state: { isActive: boolean }) => void
                ) => Promise<{ remove: () => Promise<void> }> | { remove: () => void };
              };
            };
          };
        }
      ).Capacitor;

      if (cap?.isNativePlatform?.() && cap.Plugins?.App?.addListener) {
        let handle: { remove?: () => Promise<void> | void } | null = null;
        const res = cap.Plugins.App.addListener('appStateChange', ({ isActive }) => {
          if (isActive) {
            this.trackEvent('app_foreground', 'lifecycle');
            this.resumeTracking();
          } else {
            this.trackEvent('app_background', 'lifecycle');
            this.pauseTracking();
          }
        });
        if (res && typeof (res as Promise<{ remove: () => Promise<void> }>).then === 'function') {
          void (res as Promise<{ remove: () => Promise<void> }>).then((h) => {
            handle = h;
          });
        } else if (res) {
          handle = res as { remove: () => void };
        }
        this.cleanupFns.push(() => {
          if (handle?.remove) void handle.remove();
        });
      }
    } catch {
      // Standard web browser
    }
  }

  stop() {
    if (this.heartbeatTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const fn of this.cleanupFns) fn();
    this.cleanupFns = [];
  }
}
