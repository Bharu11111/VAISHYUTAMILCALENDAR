import React, { useEffect, useRef, useState } from 'react';
import {
  ADSENSE_PUBLISHER_PATTERN,
  ADSENSE_SLOT_PATTERN,
  AdvertisementConfigService,
  buildOfficialAdSenseScriptUrl,
  GOOGLE_OFFICIAL_ADMOB_TEST_UNITS,
  isAndroidNativeRuntime,
} from '@mithra/shared-utils';
import type {
  AdvertisementConfigState,
  AndroidAdSlotKey,
  WebsiteAdSlotKey,
} from '@mithra/types';

// Re-export AdvertisementConfigService so consumers can import all ad utilities from one place
export { AdvertisementConfigService };

// ============================================================================
// REACT ERROR BOUNDARY — Calendar continues working normally if any ad fails
// ============================================================================
class AdErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch() {
    // Fail silently — never disrupt calendar rendering
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

export function useAdvertisementConfig(): AdvertisementConfigState {
  const [config, setConfig] = useState<AdvertisementConfigState>(() =>
    AdvertisementConfigService.getConfig()
  );

  useEffect(() => {
    const refresh = () => setConfig(AdvertisementConfigService.getConfig());
    window.addEventListener('mithra:ad-config-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('mithra:ad-config-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  return config;
}

// ============================================================================
// 1. AdSenseLoader — Singleton script loader (Website ONLY, NEVER on Android)
// ============================================================================
const ADSENSE_SCRIPT_DOM_ID = 'mithra-google-adsense-script';

export function AdSenseLoader() {
  const config = useAdvertisementConfig();

  useEffect(() => {
    // Strictly prohibited inside Android Capacitor app
    if (isAndroidNativeRuntime()) return;
    // Do not load if AdSense is disabled
    if (!config.adsense.enabled) return;

    const safeUrl = buildOfficialAdSenseScriptUrl(config.adsense.publisherId);
    if (!safeUrl) return;

    // Prevent duplicate script injection
    if (document.getElementById(ADSENSE_SCRIPT_DOM_ID)) return;

    try {
      const script = document.createElement('script');
      script.id = ADSENSE_SCRIPT_DOM_ID;
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = safeUrl;
      document.head.appendChild(script);
    } catch {
      // Never crash calendar on script failure
    }
  }, [config.adsense.enabled, config.adsense.publisherId]);

  return null;
}

// ============================================================================
// 2. AdSensePlacement — Safe website slot (Never overlaps dates or navigation)
// ============================================================================
function AdSensePlacementInner({
  slotKey,
  className = '',
}: {
  slotKey: WebsiteAdSlotKey;
  className?: string;
}) {
  const config = useAdvertisementConfig();
  const pushedRef = useRef(false);

  // Never render AdSense inside Android app
  if (isAndroidNativeRuntime()) return null;

  const placement = AdvertisementConfigService.getPlacement(config, slotKey);
  const slotId = placement?.adUnitId?.trim() || '';
  const canRenderLive =
    config.adsense.enabled &&
    Boolean(placement?.enabled) &&
    ADSENSE_PUBLISHER_PATTERN.test(config.adsense.publisherId) &&
    ADSENSE_SLOT_PATTERN.test(slotId);

  useEffect(() => {
    if (!canRenderLive || pushedRef.current) return;
    try {
      const w = window as unknown as { adsbygoogle?: unknown[] };
      w.adsbygoogle = w.adsbygoogle || [];
      w.adsbygoogle.push({});
      pushedRef.current = true;
    } catch {
      // Ignore ad script push errors
    }
  }, [canRenderLive, slotId]);

  if (!canRenderLive) {
    if (!config.showDevPlaceholders) return null;
    return (
      <aside
        aria-label={`Ad Layout Placeholder: ${placement?.name ?? slotKey}`}
        className={`my-3 rounded-xl border border-dashed border-[#C59B27]/60 bg-[#FFFDF7] px-3 py-3 text-center text-[11px] text-[#7A5B0B] ${className}`}
      >
        <span className="font-bold">Ad Layout Placeholder</span> — {placement?.name ?? slotKey} (Website · Live Ads Disabled)
      </aside>
    );
  }

  return (
    <aside
      aria-label={`Advertisement: ${placement?.name ?? slotKey}`}
      className={`my-3 overflow-hidden rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-2 text-center ${className}`}
    >
      <div className="mb-1 text-[9px] uppercase tracking-wider text-[#7A6F58]">Advertisement</div>
      <ins
        className="adsbygoogle block"
        style={{ display: 'block', minHeight: '60px' }}
        data-ad-client={config.adsense.publisherId}
        data-ad-slot={slotId}
        data-ad-format="auto"
        data-full-width-responsive="true"
        data-adtest={config.privacy.umpStatus !== 'VERIFIED_ACTIVE' ? 'on' : undefined}
      />
    </aside>
  );
}

export function AdSensePlacement(props: { slotKey: WebsiteAdSlotKey; className?: string }) {
  return (
    <AdErrorBoundary>
      <AdSensePlacementInner {...props} />
    </AdErrorBoundary>
  );
}

// ============================================================================
// 3. AdMobBanner — Capacitor-compatible (@capacitor-community/admob) Android Banner
// ============================================================================
interface CapacitorAdMobPlugin {
  initialize?: (opts: { initializeForTesting?: boolean }) => Promise<void>;
  showBanner?: (opts: { adId: string; isTesting?: boolean; position?: string }) => Promise<void>;
  hideBanner?: () => Promise<void>;
  prepareInterstitial?: (opts: { adId: string; isTesting?: boolean }) => Promise<void>;
  showInterstitial?: () => Promise<void>;
  prepareRewardVideoAd?: (opts: { adId: string; isTesting?: boolean }) => Promise<void>;
  showRewardVideoAd?: () => Promise<unknown>;
}

function getCapacitorAdMobPlugin(): CapacitorAdMobPlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as { Capacitor?: { Plugins?: { AdMob?: CapacitorAdMobPlugin } } }).Capacitor;
  return cap?.Plugins?.AdMob ?? null;
}

export function AdMobBanner({ slotKey }: { slotKey: Extract<AndroidAdSlotKey, 'android_home_banner' | 'android_monthly_banner' | 'android_daily_banner'> }) {
  const config = useAdvertisementConfig();

  useEffect(() => {
    if (!isAndroidNativeRuntime() || !config.admob.enabled) return;
    const placement = AdvertisementConfigService.getPlacement(config, slotKey);
    if (!placement?.enabled) return;

    const plugin = getCapacitorAdMobPlugin();
    if (!plugin?.showBanner) return;

    // Never request production ads when Test Mode is enabled
    const effectiveAdId = config.admob.testMode
      ? GOOGLE_OFFICIAL_ADMOB_TEST_UNITS.banner
      : placement.adUnitId.trim();
    if (!effectiveAdId) return;

    plugin
      .initialize?.({ initializeForTesting: config.admob.testMode })
      .then(() =>
        plugin.showBanner?.({
          adId: effectiveAdId,
          isTesting: config.admob.testMode,
          position: 'BOTTOM_CENTER',
        })
      )
      .catch(() => {});

    return () => {
      plugin.hideBanner?.().catch(() => {});
    };
  }, [config, slotKey]);

  return null;
}

// ============================================================================
// 4. AdMobInterstitial — Frequency-capped native Android Interstitial controller
// ============================================================================
const interstitialSession = { count: 0, lastShownMs: 0 };

export function AdMobInterstitial({ triggerKey }: { triggerKey?: string }) {
  const config = useAdvertisementConfig();

  useEffect(() => {
    if (!triggerKey || !isAndroidNativeRuntime() || !config.admob.enabled) return;
    const placement = AdvertisementConfigService.getPlacement(config, 'android_interstitial');
    if (!placement?.enabled) return;

    const capMs = (placement.frequencyCapMinutes ?? 15) * 60_000;
    const maxPerSession = placement.maxImpressionsPerSession ?? 2;
    if (interstitialSession.count >= maxPerSession) return;
    if (Date.now() - interstitialSession.lastShownMs < capMs) return;

    const plugin = getCapacitorAdMobPlugin();
    if (!plugin?.prepareInterstitial || !plugin?.showInterstitial) return;

    const effectiveAdId = config.admob.testMode
      ? GOOGLE_OFFICIAL_ADMOB_TEST_UNITS.interstitial
      : placement.adUnitId.trim();
    if (!effectiveAdId) return;

    plugin
      .prepareInterstitial({ adId: effectiveAdId, isTesting: config.admob.testMode })
      .then(() => plugin.showInterstitial?.())
      .then(() => {
        interstitialSession.count += 1;
        interstitialSession.lastShownMs = Date.now();
      })
      .catch(() => {});
  }, [triggerKey, config]);

  return null;
}

// ============================================================================
// 5. AdMobRewarded — Opt-in Rewarded Ad button/controller for Android
// ============================================================================
export function AdMobRewarded({
  onRewardEarned,
  label = 'Watch Rewarded Ad',
}: {
  onRewardEarned?: () => void;
  label?: string;
}) {
  const config = useAdvertisementConfig();
  const [busy, setBusy] = useState(false);

  if (!isAndroidNativeRuntime() || !config.admob.enabled) return null;
  const placement = AdvertisementConfigService.getPlacement(config, 'android_rewarded');
  if (!placement?.enabled) return null;

  const handleWatch = async () => {
    const plugin = getCapacitorAdMobPlugin();
    if (!plugin?.prepareRewardVideoAd || !plugin?.showRewardVideoAd) return;

    const effectiveAdId = config.admob.testMode
      ? GOOGLE_OFFICIAL_ADMOB_TEST_UNITS.rewarded
      : placement.adUnitId.trim();
    if (!effectiveAdId) return;

    try {
      setBusy(true);
      await plugin.prepareRewardVideoAd({ adId: effectiveAdId, isTesting: config.admob.testMode });
      await plugin.showRewardVideoAd();
      onRewardEarned?.();
    } catch {
      // Gracefully ignore failures
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdErrorBoundary>
      <button
        type="button"
        disabled={busy}
        onClick={handleWatch}
        className="inline-flex items-center justify-center rounded-xl border border-[#C59B27] bg-[#FBF3DC] px-3.5 py-2 text-xs font-bold text-[#0F3D2E] disabled:opacity-50"
      >
        {busy ? 'Loading...' : label}
      </button>
    </AdErrorBoundary>
  );
}

export { MithraLocalAdSlot } from './MithraLocalAdSlot';
