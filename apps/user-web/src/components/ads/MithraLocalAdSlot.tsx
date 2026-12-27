import React, { useEffect, useMemo, useRef } from 'react';
import { ExternalLink, MapPin, MessageCircle, Phone } from 'lucide-react';
import { MithraApi } from '@mithra/api-client';
import {
  buildValidatedCtaRedirectUrl,
  getOrCreateAnonymousIdentity,
  getTodayIst,
  isAndroidNativeRuntime,
  LOCATIONS,
  mapCtaToClickType,
  MithraAdsStorageService,
  selectEligibleMithraAd,
} from '@mithra/shared-utils';
import type { MithraAdPlacementKey } from '@mithra/types';
import { useUserStore } from '../../store/useUserStore';

/**
 * Mithra Ads Manager — First-Party Local Business Ad Renderer
 *
 * - Completely independent from Google AdSense and Google AdMob.
 * - Automatically resolves Website vs Android App platform & placement key.
 * - Uses user's selected calendar location (never silent GPS) with All Users fallback.
 * - Clearly labelled "விளம்பரம்" (Tamil) / "Sponsored" (English).
 * - Tracks deduplicated impressions on viewport visibility (IntersectionObserver)
 *   and validates destinations before redirecting WhatsApp / Call / Website / Directions.
 * - Renders nothing when Mithra Ads is disabled or no eligible campaign matches.
 */
export function MithraLocalAdSlot({
  webPlacementKey,
  androidPlacementKey,
  className = '',
}: {
  webPlacementKey?: MithraAdPlacementKey;
  androidPlacementKey?: MithraAdPlacementKey;
  className?: string;
}) {
  const { lang, locationId } = useUserStore();
  const isAndroid = isAndroidNativeRuntime();
  const platform = isAndroid ? 'ANDROID_APP' : 'WEBSITE';
  const placementKey = isAndroid ? androidPlacementKey : webPlacementKey;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const trackedImpressionRef = useRef<string>('');
  const rotationSeedRef = useRef<number>(Math.floor(Date.now() / 1000));

  const currentLoc = useMemo(
    () => LOCATIONS.find((l) => l.id === locationId) ?? null,
    [locationId]
  );

  const bundle = useMemo(() => MithraAdsStorageService.loadState(), [placementKey, locationId]);

  const delivered = useMemo(() => {
    if (!placementKey) return null;
    return selectEligibleMithraAd(bundle, {
      platform,
      placementKey,
      todayIst: getTodayIst(),
      visitorLocation: currentLoc
        ? {
            countryCode: 'IN',
            state: currentLoc.state.en,
            district: currentLoc.district.en,
            city: currentLoc.name.en,
          }
        : null,
      sessionImpressionCounts: MithraAdsStorageService.getSessionImpressionCounts(),
      recentCampaignIds: MithraAdsStorageService.getRecentCampaignIds(),
      rotationSeed: rotationSeedRef.current,
    });
  }, [bundle, platform, placementKey, currentLoc]);

  // Viewport-verified, deduplicated impression tracking
  useEffect(() => {
    if (!delivered || !placementKey || !containerRef.current) return;
    const key = `${delivered.campaign.id}:${placementKey}`;
    if (trackedImpressionRef.current === key) return;

    const recordNow = () => {
      if (trackedImpressionRef.current === key) return;
      trackedImpressionRef.current = key;
      const identity = getOrCreateAnonymousIdentity();
      MithraAdsStorageService.recordImpression(
        {
          id: `mimp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          campaignId: delivered.campaign.id,
          advertiserId: delivered.campaign.advertiserId,
          placementKey,
          platform,
          sessionId: identity.sessionId,
          dedupKey: '',
          regionName: currentLoc?.state.en ?? '',
          cityName: currentLoc?.name.en ?? '',
          viewedAt: new Date().toISOString(),
          viewedDateIst: getTodayIst(),
        },
        bundle.settings.impressionDedupWindowSeconds,
        bundle.settings.botFilteringEnabled
      );
      if (/^[0-9a-f-]{36}$/i.test(delivered.campaign.id)) {
        void MithraApi.trackMithraAdEvent({
          campaignId: delivered.campaign.id,
          placementKey,
          eventType: 'IMPRESSION',
          platform,
          anonymousSessionId: identity.sessionId,
        }).catch(() => {});
      }
    };

    if (typeof IntersectionObserver === 'undefined') {
      recordNow();
      return;
    }

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.4)) {
          recordNow();
          obs.disconnect();
        }
      },
      { threshold: 0.4 }
    );
    obs.observe(containerRef.current);
    return () => obs.disconnect();
  }, [delivered, placementKey, platform, currentLoc, bundle.settings]);

  if (!delivered || !placementKey) return null;

  const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 768;
  const activeBanner =
    (isAndroid || isMobileViewport ? delivered.mobileBanner : delivered.desktopBanner) ||
    delivered.primaryBanner;

  const disclosureLabel =
    lang === 'ta' ? bundle.settings.disclosureLabelTa : bundle.settings.disclosureLabelEn;

  const handleCtaClick = () => {
    const validated = buildValidatedCtaRedirectUrl(
      delivered.campaign,
      delivered.advertiserName,
      bundle.settings.defaultWhatsappTemplate
    );
    if (!validated.valid || !validated.url) return;

    const identity = getOrCreateAnonymousIdentity();
    MithraAdsStorageService.recordClick(
      {
        id: `mclk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        campaignId: delivered.campaign.id,
        advertiserId: delivered.campaign.advertiserId,
        placementKey,
        platform,
        clickType: mapCtaToClickType(delivered.campaign.ctaType),
        sessionId: identity.sessionId,
        trackingRef: validated.trackingRef,
        destinationValidated: true,
        regionName: currentLoc?.state.en ?? '',
        cityName: currentLoc?.name.en ?? '',
        clickedAt: new Date().toISOString(),
        clickedDateIst: getTodayIst(),
      },
      bundle.settings.botFilteringEnabled
    );

    if (validated.url.startsWith('tel:')) {
      window.location.href = validated.url;
    } else {
      window.open(validated.url, '_blank', 'noopener,noreferrer');
    }
  };

  const ctaLabel = (() => {
    switch (delivered.campaign.ctaType) {
      case 'WHATSAPP_ENQUIRY':
        return lang === 'ta' ? 'WhatsApp தொடர்பு' : 'WhatsApp Enquiry';
      case 'CALL_NOW':
        return lang === 'ta' ? 'அழைக்கவும்' : 'Call Now';
      case 'GET_DIRECTIONS':
        return lang === 'ta' ? 'வழிகாட்டி' : 'Get Directions';
      default:
        return lang === 'ta' ? 'விவரம் காண்க' : 'Visit Website';
    }
  })();

  const CtaIcon =
    delivered.campaign.ctaType === 'WHATSAPP_ENQUIRY'
      ? MessageCircle
      : delivered.campaign.ctaType === 'CALL_NOW'
        ? Phone
        : delivered.campaign.ctaType === 'GET_DIRECTIONS'
          ? MapPin
          : ExternalLink;

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={`${disclosureLabel}: ${delivered.advertiserName}`}
      className={`overflow-hidden rounded-2xl border border-[#C59B27]/50 bg-white shadow-sm ${className}`}
    >
      <div className="flex items-center justify-between border-b border-[#E6DEC8] bg-[#FDFBF4] px-3 py-1 text-[10px]">
        <span className="rounded bg-[#FEF3C7] px-1.5 py-0.5 font-bold text-[#7A5B0B]">
          {disclosureLabel}
        </span>
        <span className="truncate font-semibold text-[#5C665E]">{delivered.advertiserName}</span>
      </div>

      <button
        type="button"
        onClick={handleCtaClick}
        className="block w-full text-left transition hover:opacity-95 focus:outline-none"
      >
        {activeBanner?.previewUrl && (
          <div className="w-full bg-[#FDFBF4] flex items-center justify-center">
            <img
              src={activeBanner.previewUrl}
              alt={`${delivered.advertiserName} — ${delivered.campaign.campaignName}`}
              className="max-h-32 w-full object-contain sm:max-h-36"
              loading="lazy"
            />
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-[#0F3D2E] sm:text-sm">
              {delivered.campaign.campaignName}
            </div>
            {delivered.campaign.description && (
              <div className="truncate text-[11px] text-[#5C665E]">
                {delivered.campaign.description}
              </div>
            )}
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-3 py-1.5 text-[11px] font-bold text-[#FBF3DC]">
            <CtaIcon className="h-3.5 w-3.5 text-[#E5C76B]" />
            {ctaLabel}
          </span>
        </div>
      </button>
    </div>
  );
}
