import React, { useEffect, useMemo, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, MapPin, MessageCircle, Phone } from 'lucide-react';
import { MithraApi, resolveApiBaseUrl } from '@mithra/api-client';
import {
  getOrCreateAnonymousIdentity,
  isAndroidNativeRuntime,
  LOCATIONS,
} from '@mithra/shared-utils';
import { useUserStore } from '../../store/useUserStore';

interface ServedAdRow {
  id: string;
  campaign_name: string;
  description?: string | null;
  cta_type?: string | null;
  cta_destination?: string | null;
  business_name?: string | null;
  banner_url?: string | null;
  desktop_banner_url?: string | null;
  mobile_banner_url?: string | null;
  width_px?: number | null;
  height_px?: number | null;
  resolved_format?: string | null;
  ad_format?: string | null;
}

function resolveFullMediaUrl(url?: string | null): string {
  if (!url) return '';
  if (/^https?:\/\//i.test(url) || url.startsWith('data:')) return url;
  return `${resolveApiBaseUrl()}${url.startsWith('/') ? url : `/${url}`}`;
}

function buildSafeDestinationUrl(
  ctaType: string,
  destination: string,
  campaignName: string
): string | null {
  const dest = destination.trim();
  if (!dest) return null;
  if (ctaType === 'CALL_NOW') {
    const digits = dest.replace(/[^0-9+]/g, '');
    return digits.length >= 8 ? `tel:${digits}` : null;
  }
  if (ctaType === 'WHATSAPP_ENQUIRY') {
    if (/^https?:\/\//i.test(dest)) return dest;
    const digits = dest.replace(/[^0-9]/g, '');
    if (digits.length < 10) return null;
    const phone = digits.length === 10 ? `91${digits}` : digits;
    const msg = encodeURIComponent(
      `வணக்கம்! வைஷ்யூ தமிழ் காலண்டர் விளம்பரம் (${campaignName}) மூலம் தொடர்பு கொள்கிறேன்.`
    );
    return `https://wa.me/${phone}?text=${msg}`;
  }
  if (/^https?:\/\//i.test(dest)) return dest;
  return `https://${dest}`;
}

/**
 * VAISHYU ADS MANAGER — Unified Live Responsive Ad Renderer (Website + Android App)
 *
 * - Fetches ACTIVE/PUBLISHED campaigns live from PostgreSQL via GET /api/v1/ads/mithra/serve
 * - Zero stale cache (refreshes automatically on focus, reconnect, and every 20s)
 * - Universal 1080×1080 (1:1 Square) + Desktop/Mobile Banner + Medium Rectangle support
 * - Zero image distortion or stretching (aspect-ratio-preserving object-contain rendering)
 * - Viewport-verified impression tracking + validated click tracking to PostgreSQL
 * - Returns null cleanly when no active ad exists for the placement
 */
export function MithraLocalAdSlot({
  webPlacementKey,
  androidPlacementKey,
  className = '',
}: {
  webPlacementKey?: string;
  androidPlacementKey?: string;
  className?: string;
}) {
  const { lang, locationId } = useUserStore();
  const isAndroid = isAndroidNativeRuntime();
  const platform: 'WEBSITE' | 'ANDROID_APP' = isAndroid ? 'ANDROID_APP' : 'WEBSITE';
  const placementKey = isAndroid ? androidPlacementKey || webPlacementKey : webPlacementKey;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const trackedImpressionRef = useRef<string>('');

  const currentLoc = useMemo(
    () => LOCATIONS.find((l) => l.id === locationId) ?? null,
    [locationId]
  );

  const { data } = useQuery({
    queryKey: ['vaishyu-live-ad', platform, placementKey ?? '', currentLoc?.district.en ?? ''],
    enabled: Boolean(placementKey),
    queryFn: async () => {
      if (!placementKey) return { placement: '', campaigns: [] as ServedAdRow[] };
      const res = await MithraApi.serveMithraAds(placementKey, currentLoc?.district.en);
      return {
        placement: res.placement,
        campaigns: (res.campaigns ?? []) as unknown as ServedAdRow[],
      };
    },
    staleTime: 20_000,
    gcTime: 120_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    retry: 1,
  });

  const activeAd = data?.campaigns?.[0] ?? null;

  // Viewport-verified, deduplicated impression tracking
  useEffect(() => {
    if (!activeAd || !placementKey || !containerRef.current) return;
    const key = `${activeAd.id}:${placementKey}`;
    if (trackedImpressionRef.current === key) return;

    const recordNow = () => {
      if (trackedImpressionRef.current === key) return;
      trackedImpressionRef.current = key;
      const identity = getOrCreateAnonymousIdentity();
      if (/^[0-9a-f-]{36}$/i.test(activeAd.id)) {
        void MithraApi.trackMithraAdEvent({
          campaignId: activeAd.id,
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
        if (entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.35)) {
          recordNow();
          obs.disconnect();
        }
      },
      { threshold: 0.35 }
    );
    obs.observe(containerRef.current);
    return () => obs.disconnect();
  }, [activeAd, placementKey, platform]);

  if (!activeAd || !placementKey) return null;

  const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 768;
  const rawImgUrl =
    (isAndroid || isMobileViewport ? activeAd.mobile_banner_url : activeAd.desktop_banner_url) ||
    activeAd.banner_url;
  const imageUrl = resolveFullMediaUrl(rawImgUrl);
  if (!imageUrl) return null;

  const format = String(activeAd.resolved_format || activeAd.ad_format || 'SQUARE').toUpperCase();
  const ctaType = String(activeAd.cta_type || 'VISIT_WEBSITE');
  const advertiserName = String(activeAd.business_name || 'Vaishyu Ads');
  const disclosureLabel = lang === 'ta' ? 'விளம்பரம்' : 'Sponsored';

  // Format-aware container preserving exact aspect ratio with ZERO distortion/stretching
  const mediaContainerClass = (() => {
    switch (format) {
      case 'SQUARE':
        return 'mx-auto aspect-square w-full max-w-[360px]';
      case 'MEDIUM_RECTANGLE':
        return 'mx-auto aspect-[6/5] w-full max-w-[320px]';
      case 'DESKTOP_BANNER':
        return 'w-full max-h-[120px]';
      case 'MOBILE_BANNER':
        return 'mx-auto w-full max-w-[360px] max-h-[110px]';
      default:
        return 'w-full max-h-[380px]';
    }
  })();

  const handleCtaClick = () => {
    const targetUrl = buildSafeDestinationUrl(
      ctaType,
      String(activeAd.cta_destination || ''),
      activeAd.campaign_name
    );
    const identity = getOrCreateAnonymousIdentity();
    const eventType =
      ctaType === 'WHATSAPP_ENQUIRY'
        ? 'WHATSAPP_CLICK'
        : ctaType === 'CALL_NOW'
          ? 'CALL_CLICK'
          : 'CLICK';

    if (/^[0-9a-f-]{36}$/i.test(activeAd.id)) {
      void MithraApi.trackMithraAdEvent({
        campaignId: activeAd.id,
        placementKey,
        eventType,
        platform,
        anonymousSessionId: identity.sessionId,
      }).catch(() => {});
    }

    if (!targetUrl) return;
    if (targetUrl.startsWith('tel:')) {
      window.location.href = targetUrl;
    } else {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const ctaLabel = (() => {
    switch (ctaType) {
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
    ctaType === 'WHATSAPP_ENQUIRY'
      ? MessageCircle
      : ctaType === 'CALL_NOW'
        ? Phone
        : ctaType === 'GET_DIRECTIONS'
          ? MapPin
          : ExternalLink;

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={`${disclosureLabel}: ${advertiserName}`}
      className={`overflow-hidden rounded-2xl border border-[#C59B27]/55 bg-white shadow-sm ${className}`}
    >
      <div className="flex items-center justify-between border-b border-[#E6DEC8] bg-[#FDFBF4] px-3 py-1 text-[10px]">
        <span className="rounded bg-[#FEF3C7] px-1.5 py-0.5 font-bold text-[#7A5B0B]">
          {disclosureLabel}
        </span>
        <span className="truncate font-semibold text-[#5C665E]">{advertiserName}</span>
      </div>

      <button
        type="button"
        onClick={handleCtaClick}
        className="block w-full text-left transition hover:opacity-95 focus:outline-none"
      >
        <div className="w-full bg-[#FDFBF4] p-1.5">
          <div className={`flex items-center justify-center overflow-hidden rounded-xl ${mediaContainerClass}`}>
            <img
              src={imageUrl}
              alt={`${advertiserName} — ${activeAd.campaign_name}`}
              className="h-full w-full object-contain"
              loading="lazy"
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F0E9D6] px-3.5 py-2.5">
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-bold text-[#0F3D2E] sm:text-sm">
              {activeAd.campaign_name}
            </div>
            {activeAd.description && (
              <div className="truncate text-[11px] text-[#5C665E]">
                {activeAd.description}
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
