import type {
  AdPlacementKey,
  AdPlacementRecord,
  AdvertisementConfigState,
} from '@mithra/types';

// Official Google AdMob documented TEST unit IDs (Used ONLY when AdMob Test Mode = true on Android)
// Source: https://developers.google.com/admob/android/test-ads
export const GOOGLE_OFFICIAL_ADMOB_TEST_UNITS = {
  banner: 'ca-app-pub-3940256099942544/6300978111',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
} as const;

export const ADSENSE_PUBLISHER_PATTERN = /^ca-pub-\d{16}$/;
export const ADSENSE_SLOT_PATTERN = /^\d{10}$/;
export const ADMOB_APP_ID_PATTERN = /^ca-app-pub-\d{16}~\d{10}$/;
export const ADMOB_UNIT_ID_PATTERN = /^ca-app-pub-\d{16}\/\d{10}$/;

const STORAGE_KEY = 'mithra-ad-management-config-v1';

// STRICT DEFAULTS:
// - ZERO fake Google IDs (all empty strings)
// - Live ads DISABLED by default
// - AdMob Test Mode ENABLED by default
export const DEFAULT_ADVERTISEMENT_CONFIG: AdvertisementConfigState = {
  adsense: {
    enabled: false,
    publisherId: '',
    scriptMode: 'OFFICIAL_AUTO_DERIVED',
    autoAdsEnabled: false,
    units: {
      homePage: '',
      monthlyCalendar: '',
      dailyCalendar: '',
      panchangam: '',
      rasiPalan: '',
      footer: '',
    },
  },
  admob: {
    enabled: false,
    androidAppId: '',
    lastBuiltAndroidAppId: '',
    testMode: true,
    sdkAdapter: '@capacitor-community/admob',
    units: {
      homeBanner: '',
      monthlyCalendarBanner: '',
      dailyCalendarBanner: '',
      interstitial: '',
      rewarded: '',
    },
  },
  placements: [
    // Website Placements (6)
    { key: 'web_home_banner', name: 'Home Page Banner', platform: 'WEBSITE', adType: 'BANNER', adUnitId: '', enabled: false, priority: 10 },
    { key: 'web_monthly_calendar', name: 'Monthly Calendar', platform: 'WEBSITE', adType: 'DISPLAY', adUnitId: '', enabled: false, priority: 20 },
    { key: 'web_daily_calendar', name: 'Daily Calendar', platform: 'WEBSITE', adType: 'DISPLAY', adUnitId: '', enabled: false, priority: 30 },
    { key: 'web_panchangam', name: 'Panchangam', platform: 'WEBSITE', adType: 'DISPLAY', adUnitId: '', enabled: false, priority: 40 },
    { key: 'web_rasi_palan', name: 'Rasi Palan', platform: 'WEBSITE', adType: 'DISPLAY', adUnitId: '', enabled: false, priority: 50 },
    { key: 'web_footer', name: 'Footer', platform: 'WEBSITE', adType: 'FOOTER', adUnitId: '', enabled: false, priority: 60 },
    // Android Placements (5)
    { key: 'android_home_banner', name: 'Home Banner', platform: 'ANDROID', adType: 'BANNER', adUnitId: '', enabled: false, priority: 10 },
    { key: 'android_monthly_banner', name: 'Monthly Calendar Banner', platform: 'ANDROID', adType: 'BANNER', adUnitId: '', enabled: false, priority: 20 },
    { key: 'android_daily_banner', name: 'Daily Calendar Banner', platform: 'ANDROID', adType: 'BANNER', adUnitId: '', enabled: false, priority: 30 },
    { key: 'android_interstitial', name: 'Interstitial', platform: 'ANDROID', adType: 'INTERSTITIAL', adUnitId: '', enabled: false, priority: 80, frequencyCapMinutes: 15, maxImpressionsPerSession: 2 },
    { key: 'android_rewarded', name: 'Rewarded', platform: 'ANDROID', adType: 'REWARDED', adUnitId: '', enabled: false, priority: 90, frequencyCapMinutes: 30, maxImpressionsPerSession: 3 },
  ],
  privacy: {
    privacyPolicyUrl: '',
    umpStatus: 'NOT_INTEGRATED',
    personalizedAdsEnabled: false,
    nonPersonalizedAdsEnabled: true,
    consentManagementStatus: 'PENDING_UMP_SDK',
  },
  adsTxt: {
    websiteAdsTxt: '',
    websiteVerificationStatus: 'NOT_CONFIGURED',
    androidAppAdsTxt: '',
    androidVerificationStatus: 'NOT_CONFIGURED',
  },
  showDevPlaceholders: false,
};

/**
 * Detects whether code is executing inside a native Android Capacitor WebView.
 * Ensures Google AdSense is NEVER loaded inside the Android app.
 */
export function isAndroidNativeRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string } }).Capacitor;
  if (cap?.isNativePlatform?.()) {
    return cap.getPlatform?.() === 'android' || true;
  }
  return false;
}

/**
 * Derives the ONLY permitted Google AdSense script URL strictly from a validated Publisher ID.
 * Never allows arbitrary untrusted scripts.
 */
export function buildOfficialAdSenseScriptUrl(publisherId: string): string | null {
  const trimmed = publisherId.trim();
  if (!ADSENSE_PUBLISHER_PATTERN.test(trimmed)) return null;
  return `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(trimmed)}`;
}

/**
 * Centralized Advertisement Configuration Service.
 * - Read-only for User Web / Android runtime (`getConfig`, `getPlacement`).
 * - Write operations restricted to Admin Panel (`saveAdminConfig`) — swaps cleanly to
 *   `GET /api/v1/ads/config` and RBAC-protected `PUT /api/v1/admin/advertisements/*` in Phase 3+.
 */
export const AdvertisementConfigService = {
  getConfig(): AdvertisementConfigState {
    if (typeof window === 'undefined') return DEFAULT_ADVERTISEMENT_CONFIG;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return DEFAULT_ADVERTISEMENT_CONFIG;
      const parsed = JSON.parse(raw) as Partial<AdvertisementConfigState>;
      return {
        ...DEFAULT_ADVERTISEMENT_CONFIG,
        ...parsed,
        adsense: { ...DEFAULT_ADVERTISEMENT_CONFIG.adsense, ...(parsed.adsense ?? {}), units: { ...DEFAULT_ADVERTISEMENT_CONFIG.adsense.units, ...(parsed.adsense?.units ?? {}) } },
        admob: { ...DEFAULT_ADVERTISEMENT_CONFIG.admob, ...(parsed.admob ?? {}), units: { ...DEFAULT_ADVERTISEMENT_CONFIG.admob.units, ...(parsed.admob?.units ?? {}) } },
        privacy: { ...DEFAULT_ADVERTISEMENT_CONFIG.privacy, ...(parsed.privacy ?? {}) },
        adsTxt: { ...DEFAULT_ADVERTISEMENT_CONFIG.adsTxt, ...(parsed.adsTxt ?? {}) },
        placements: Array.isArray(parsed.placements) && parsed.placements.length > 0 ? parsed.placements : DEFAULT_ADVERTISEMENT_CONFIG.placements,
      };
    } catch {
      return DEFAULT_ADVERTISEMENT_CONFIG;
    }
  },

  saveAdminConfig(next: AdvertisementConfigState): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent('mithra:ad-config-updated'));
    } catch {
      // Ignore storage quota errors gracefully
    }
  },

  getPlacement(config: AdvertisementConfigState, key: AdPlacementKey): AdPlacementRecord | undefined {
    return config.placements.find((p) => p.key === key);
  },

  getSetupWarnings(config: AdvertisementConfigState): string[] {
    const warnings: string[] = [];
    if (!config.adsense.publisherId) {
      warnings.push('Google AdSense Publisher ID is not configured.');
    } else if (!ADSENSE_PUBLISHER_PATTERN.test(config.adsense.publisherId)) {
      warnings.push('Google AdSense Publisher ID format is invalid (expected ca-pub-XXXXXXXXXXXXXXXX).');
    }
    if (!config.admob.androidAppId) {
      warnings.push('Google AdMob Android App ID is not configured.');
    } else if (!ADMOB_APP_ID_PATTERN.test(config.admob.androidAppId)) {
      warnings.push('Google AdMob Android App ID format is invalid (expected ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY).');
    }
    if (
      config.admob.androidAppId &&
      config.admob.lastBuiltAndroidAppId &&
      config.admob.androidAppId !== config.admob.lastBuiltAndroidAppId
    ) {
      warnings.push('Android App ID changed since last native build — a new Capacitor Android build is required.');
    }
    if (!config.privacy.privacyPolicyUrl) {
      warnings.push('Privacy Policy URL is missing in Privacy & Consent settings.');
    }
    if (config.privacy.umpStatus === 'NOT_INTEGRATED') {
      warnings.push('Google UMP Consent SDK is not integrated yet (required before live personalized ads).');
    }
    if (!config.adsTxt.websiteAdsTxt.trim()) {
      warnings.push('Website ads.txt record has not been configured.');
    }
    if (!config.adsTxt.androidAppAdsTxt.trim()) {
      warnings.push('Android app-ads.txt record has not been configured.');
    }
    return warnings;
  },
};
