import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Sparkles } from 'lucide-react';
import { MithraApi, resolveApiBaseUrl } from '@mithra/api-client';
import { detectAnalyticsPlatform, getOrCreateAnonymousIdentity } from '@mithra/shared-utils';
import { useUserStore } from '../store/useUserStore';
import { fetchWithOfflineFallback, getOfflineHomeServicesRaw } from '../lib/offlineStore';

export interface PublicHomeServiceCard {
  id: string;
  slug: string;
  titleTa: string;
  titleEn: string;
  descriptionTa: string;
  descriptionEn: string;
  buttonTextTa: string;
  buttonTextEn: string;
  destinationUrl: string | null;
  actionType: 'EXTERNAL_URL' | 'PLAY_STORE' | 'APP_LINK' | 'INTERNAL_ROUTE';
  iconKey: string;
  imageUrl: string | null;
  displayOrder: number;
  comingSoon: boolean;
}

function resolveServiceImageSrc(url: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('/api/')) {
    return `${resolveApiBaseUrl()}${url}`;
  }
  return url;
}

function isValidNavigableUrl(url: string | null, actionType: PublicHomeServiceCard['actionType']): boolean {
  if (!url || !url.trim()) return false;
  const trimmed = url.trim();
  if (actionType === 'INTERNAL_ROUTE') {
    const lower = trimmed.toLowerCase();
    return (
      trimmed.startsWith('/') &&
      !trimmed.startsWith('//') &&
      !lower.startsWith('/admin') &&
      !lower.startsWith('/api') &&
      !lower.startsWith('/internal') &&
      lower !== '/biodata-pdf' &&
      !lower.startsWith('/biodata-pdf/')
    );
  }
  try {
    const parsed = new URL(trimmed);
    const proto = parsed.protocol.toLowerCase();
    if (actionType === 'PLAY_STORE' || actionType === 'APP_LINK') {
      return proto === 'https:' || proto === 'market:';
    }
    return proto === 'https:';
  } catch {
    return false;
  }
}

function TinyLotusGold({ className = 'h-3.5 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 18" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      <path d="M14 2C16 6 16.5 9.5 14 14C11.5 9.5 12 6 14 2Z" fill="#F4DA84" />
      <path d="M14 14C9.5 12 7 8.5 7 5.5C11 7 13 10 14 14Z" fill="#DFB852" />
      <path d="M14 14C18.5 12 21 8.5 21 5.5C17 7 15 10 14 14Z" fill="#DFB852" />
      <path d="M14 14.5C7 14 3.5 11.5 2 9C6.5 9.5 10.5 11.5 14 14.5Z" fill="#C99B2E" />
      <path d="M14 14.5C21 14 24.5 11.5 26 9C21.5 9.5 17.5 11.5 14 14.5Z" fill="#C99B2E" />
    </svg>
  );
}

/** Traditional South Indian gold ornamental corner filigree */
function CornerFiligree({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={`pointer-events-none select-none ${className}`}>
      <path
        d="M4 60C4 34 22 14 54 8M4 48C10 30 24 18 44 14M4 36C10 24 20 16 34 12"
        stroke="#E5C158"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.38"
      />
      <path
        d="M10 58C14 44 24 34 40 30M18 58C22 48 30 42 42 39"
        stroke="#F6DC84"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.28"
      />
      <circle cx="14" cy="50" r="2" fill="#F6DC84" opacity="0.35" />
      <circle cx="26" cy="40" r="1.6" fill="#E5C158" opacity="0.32" />
    </svg>
  );
}

/** High-detail South Indian royal gold vector icons for each of the 4 service cards */
export function RoyalServiceVectorIcon({ iconKey }: { iconKey: string }) {
  // Card 1: Premium gold biodata document with profile silhouette and download symbol
  if (iconKey === 'biodata') {
    return (
      <svg viewBox="0 0 56 56" fill="none" aria-hidden="true" className="h-11 w-11 sm:h-12 sm:w-12">
        <defs>
          <linearGradient id="goldBio" x1="8" y1="6" x2="48" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF0A8" />
            <stop offset="55%" stopColor="#E7BF52" />
            <stop offset="100%" stopColor="#B88318" />
          </linearGradient>
        </defs>
        {/* Document body */}
        <path
          d="M13 8C13 6.34 14.34 5 16 5H33L42 14V44C42 45.66 40.66 47 39 47H16C14.34 47 13 45.66 13 44V8Z"
          fill="#073422"
          stroke="url(#goldBio)"
          strokeWidth="2.4"
        />
        <path d="M33 5V14H42" stroke="url(#goldBio)" strokeWidth="2.2" strokeLinejoin="round" />
        {/* Profile head & shoulders inside biodata */}
        <circle cx="24" cy="18" r="3.6" fill="url(#goldBio)" />
        <path d="M18.5 25.5C18.5 22.8 20.9 21.5 24 21.5C27.1 21.5 29.5 22.8 29.5 25.5" stroke="url(#goldBio)" strokeWidth="2.1" strokeLinecap="round" />
        {/* Biodata text lines */}
        <path d="M18 31H35M18 36H30M18 41H27" stroke="url(#goldBio)" strokeWidth="2" strokeLinecap="round" />
        {/* Circular gold download badge */}
        <circle cx="40" cy="40" r="10" fill="url(#goldBio)" stroke="#052619" strokeWidth="2" />
        <path d="M40 35V43M40 43L36.8 39.8M40 43L43.2 39.8M36.5 45.2H43.5" stroke="#052619" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  // Card 2: Elegant intertwined gold wedding rings with royal crest sparkle
  if (iconKey === 'matrimony') {
    return (
      <svg viewBox="0 0 56 56" fill="none" aria-hidden="true" className="h-11 w-11 sm:h-12 sm:w-12">
        <defs>
          <linearGradient id="goldRing" x1="6" y1="10" x2="50" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF2B2" />
            <stop offset="50%" stopColor="#E8C054" />
            <stop offset="100%" stopColor="#B88318" />
          </linearGradient>
        </defs>
        {/* Top diamond crown over left ring */}
        <path d="M20.5 13L24 17.5H17L20.5 13Z" fill="#FFF2B2" stroke="#D4A12A" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M28 8V11.5M23 9.5L24.8 12M33 9.5L31.2 12" stroke="#F6DC84" strokeWidth="1.6" strokeLinecap="round" />
        {/* Left ring */}
        <circle cx="21" cy="32" r="12.5" stroke="url(#goldRing)" strokeWidth="3.8" />
        <circle cx="21" cy="32" r="10.2" stroke="#FFF4C2" strokeWidth="0.9" opacity="0.65" />
        {/* Right intertwined ring */}
        <circle cx="35" cy="32" r="12.5" stroke="url(#goldRing)" strokeWidth="3.8" />
        <circle cx="35" cy="32" r="10.2" stroke="#FFF4C2" strokeWidth="0.9" opacity="0.65" />
        {/* Subtle overlap highlight to show true interlocking */}
        <path d="M27.8 21.8C30.4 24.4 31.8 28 31.8 32" stroke="url(#goldRing)" strokeWidth="3.8" strokeLinecap="round" />
      </svg>
    );
  }

  // Card 3: Premium gold 12-sign zodiac astrology wheel
  if (iconKey === 'astro-eleven') {
    return (
      <svg viewBox="0 0 56 56" fill="none" aria-hidden="true" className="h-11 w-11 sm:h-12 sm:w-12">
        <defs>
          <linearGradient id="goldWheel" x1="6" y1="6" x2="50" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF2B2" />
            <stop offset="55%" stopColor="#E6BE50" />
            <stop offset="100%" stopColor="#B58016" />
          </linearGradient>
        </defs>
        {/* Outer zodiac ring & inner ring */}
        <circle cx="28" cy="28" r="22" fill="#062E1E" stroke="url(#goldWheel)" strokeWidth="2.6" />
        <circle cx="28" cy="28" r="14.5" stroke="url(#goldWheel)" strokeWidth="1.8" />
        {/* 12 Zodiac house radial divisions (every 30 deg) */}
        {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const x1 = 28 + 14.5 * Math.cos(rad);
          const y1 = 28 + 14.5 * Math.sin(rad);
          const x2 = 28 + 22 * Math.cos(rad);
          const y2 = 28 + 22 * Math.sin(rad);
          const dotRad = ((deg + 15) * Math.PI) / 180;
          const dx = 28 + 18.2 * Math.cos(dotRad);
          const dy = 28 + 18.2 * Math.sin(dotRad);
          return (
            <g key={deg}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="url(#goldWheel)" strokeWidth="1.2" opacity="0.85" />
              <circle cx={dx} cy={dy} r="1.2" fill="#FFF2B2" />
            </g>
          );
        })}
        {/* Central golden Surya starburst */}
        <path
          d="M28 16.5L30.4 23.2L37.4 23.2L31.8 27.4L33.9 34.2L28 30L22.1 34.2L24.2 27.4L18.6 23.2L25.6 23.2L28 16.5Z"
          fill="url(#goldWheel)"
        />
        <circle cx="28" cy="26.5" r="2.8" fill="#062E1E" />
      </svg>
    );
  }

  // Card 4: Elegant sculpted gold advertising megaphone with broadcast waves
  if (iconKey === 'mithra-ads') {
    return (
      <svg viewBox="0 0 56 56" fill="none" aria-hidden="true" className="h-11 w-11 sm:h-12 sm:w-12">
        <defs>
          <linearGradient id="goldMega" x1="8" y1="12" x2="48" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF2B2" />
            <stop offset="55%" stopColor="#E6BE50" />
            <stop offset="100%" stopColor="#B58016" />
          </linearGradient>
        </defs>
        {/* Megaphone horn */}
        <path
          d="M11 23.5C11 21.8 12.3 20.5 14 20.5H20L36.5 12.5V41.5L20 33.5H14C12.3 33.5 11 32.2 11 30.5V23.5Z"
          fill="url(#goldMega)"
          stroke="#052619"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Handle */}
        <path
          d="M17.5 33.5L20.5 43.5C21 45 22.8 45.4 24 44.5C25 43.8 25.3 42.4 24.8 41.2L22.5 34.5"
          stroke="url(#goldMega)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {/* Rim & radiant sound waves */}
        <ellipse cx="36.5" cy="27" rx="2.6" ry="14" fill="#073422" stroke="#FFF2B2" strokeWidth="1.6" />
        <path d="M42 20.5C45 23 45 31 42 33.5" stroke="#F6DC84" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M46 16C50.5 20.5 50.5 33.5 46 38" stroke="#E5C158" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }

  return <Sparkles className="h-9 w-9 text-[#F6DC84]" />;
}

export function OtherServicesSection() {
  const navigate = useNavigate();
  const { lang, showToast } = useUserStore();
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const query = useQuery<PublicHomeServiceCard[]>({
    queryKey: ['vaishyu-public-home-services'],
    queryFn: async () =>
      fetchWithOfflineFallback<PublicHomeServiceCard[]>({
        cacheKey: 'home-services',
        onlineFn: async () => {
          const res = await MithraApi.getPublicHomeServices();
          return (res.items ?? []) as unknown as PublicHomeServiceCard[];
        },
        offlineFn: async () =>
          (await getOfflineHomeServicesRaw()) as unknown as PublicHomeServiceCard[],
      }),
    staleTime: 20_000,
    refetchOnWindowFocus: true,
    retry: 0,
  });

  const cards = query.data ?? [];
  if (!query.isLoading && cards.length === 0) {
    return null;
  }

  const handleCardClick = (card: PublicHomeServiceCard) => {
    // 1. Validate Coming Soon & Destination URL FIRST — never navigate or count click if invalid!
    if (card.comingSoon) {
      showToast(
        lang === 'ta'
          ? `${card.titleTa} — விரைவில் அறிமுகமாகும்.`
          : `${card.titleEn} — Coming Soon.`
      );
      return;
    }

    if (!isValidNavigableUrl(card.destinationUrl, card.actionType)) {
      showToast(
        lang === 'ta'
          ? `${card.titleTa} — இணைப்பு நிர்வாகியால் விரைவில் சேர்க்கப்படும்.`
          : `${card.titleEn} — Destination link is not configured yet.`
      );
      return;
    }

    // 2. Start safe navigation first
    const dest = card.destinationUrl!.trim();
    let navigationStarted = false;
    if (card.actionType === 'INTERNAL_ROUTE' && dest.startsWith('/')) {
      navigate(dest);
      navigationStarted = true;
    } else {
      const win = window.open(dest, '_blank', 'noopener,noreferrer');
      // Even if a strict popup blocker returns null on some mobile webviews, fall back cleanly only if user initiated click
      if (win) {
        navigationStarted = true;
      } else {
        window.location.assign(dest);
        navigationStarted = true;
      }
    }

    // 3. Record click analytics ONLY when navigation actually started for a valid destination!
    if (navigationStarted) {
      try {
        const anon = getOrCreateAnonymousIdentity();
        const plat = detectAnalyticsPlatform();
        void MithraApi.trackHomeServiceClick(card.id, {
          anonymousSessionId: anon.sessionId,
          platform: plat,
        }).catch(() => {});
      } catch {
        // Never disrupt user navigation
      }
    }
  };

  return (
    <section aria-labelledby="other-services-heading" className="relative pt-3">
      {/* Floating Centered Deep Emerald Header Pill */}
      <div className="relative z-20 -mb-4 flex items-center justify-center">
        <div className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#E5C158] bg-[#063120] px-5 py-1.5 shadow-md">
          <TinyLotusGold />
          <h2
            id="other-services-heading"
            className="font-serif text-[15px] font-extrabold tracking-wide text-[#F6DC84] sm:text-base"
          >
            {lang === 'ta' ? 'இதர சேவைகள்' : 'Other Services'}
          </h2>
          <TinyLotusGold />
        </div>
      </div>

      {/* Warm Ivory Outer Frame Matching the Royal South Indian Calendar Identity */}
      <div className="rounded-2xl border-2 border-[#D4AF37] bg-[#FDF7E7] px-2.5 pb-3.5 pt-7 shadow-[0_10px_26px_-10px_rgba(7,54,35,0.22)] sm:px-4 sm:pb-4">
        {query.isLoading ? (
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-[196px] animate-pulse rounded-2xl border-2 border-[#D4AF37]/60 bg-[#083B26]"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
            {cards.map((card) => {
              const title = lang === 'ta' ? card.titleTa : card.titleEn;
              const desc = lang === 'ta' ? card.descriptionTa : card.descriptionEn;
              const btnLabel = lang === 'ta' ? card.buttonTextTa : card.buttonTextEn;
              const imgSrc = resolveServiceImageSrc(card.imageUrl);
              const hasValidLink = !card.comingSoon && isValidNavigableUrl(card.destinationUrl, card.actionType);

              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handleCardClick(card)}
                  style={{
                    background:
                      'linear-gradient(155deg, #105B3D 0%, #09412A 52%, #05281A 100%)',
                  }}
                  className="group relative flex min-h-[196px] w-full flex-col items-center justify-between overflow-hidden rounded-2xl border-2 border-[#D4AF37] px-2.5 pb-3 pt-4 text-center text-[#FFF8E7] shadow-[inset_0_0_0_1px_rgba(246,220,132,0.22),0_10px_20px_-10px_rgba(4,28,18,0.6)] transition duration-200 hover:-translate-y-1 hover:border-[#F6DC84] hover:shadow-[inset_0_0_0_1px_rgba(246,220,132,0.4),0_14px_26px_-10px_rgba(212,175,55,0.45)] active:scale-[0.98] sm:min-h-[214px] sm:px-4 sm:pb-3.5 sm:pt-5"
                >
                  {/* Traditional South Indian Ornamental Corner Filigrees */}
                  <CornerFiligree className="absolute bottom-0 left-0 h-14 w-14 sm:h-16 sm:w-16" />
                  <CornerFiligree className="absolute right-0 top-0 h-12 w-12 rotate-180 opacity-80 sm:h-14 sm:w-14" />

                  {/* Coming Soon Pill (Top-Right) */}
                  {card.comingSoon && (
                    <span className="absolute right-2 top-2 z-20 rounded-full border border-[#FFF0A8] bg-[#D4A536] px-2 py-0.5 text-[9.5px] font-extrabold text-[#05281A] shadow-xs">
                      {lang === 'ta' ? 'விரைவில்' : 'Soon'}
                    </span>
                  )}

                  {/* Top Circular Antique Gold Medallion + Icon or Uploaded Image */}
                  <div className="relative z-10 flex flex-col items-center">
                    <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-2 border-[#F4DA84] bg-[#062B1C] shadow-[0_0_18px_-2px_rgba(244,218,132,0.42)] transition-transform duration-200 group-hover:scale-105 sm:h-[72px] sm:w-[72px]">
                      {imgSrc && !failedImages[card.id] ? (
                        <img
                          src={imgSrc}
                          alt={title}
                          className="h-full w-full object-cover"
                          loading="lazy"
                          onError={() => setFailedImages((prev) => ({ ...prev, [card.id]: true }))}
                        />
                      ) : (
                        <RoyalServiceVectorIcon iconKey={card.iconKey} />
                      )}
                    </div>

                    {/* Crisp Ivory Tamil/English Title & Description (Real HTML/React Text) */}
                    <h3 className="mt-2.5 break-words font-serif text-[14px] font-extrabold leading-snug text-[#FFF8E7] sm:text-[16.5px]">
                      {title}
                    </h3>
                    <p className="mt-1 line-clamp-2 px-0.5 text-[11px] font-medium leading-snug text-[#DDEEE6] sm:text-[12.5px]">
                      {desc}
                    </p>
                  </div>

                  {/* Bottom Action Row: Label + Circular Gold Arrow Button */}
                  <div className="relative z-10 mt-3 flex w-full items-center justify-between gap-1.5 border-t border-[#D4AF37]/30 pt-2">
                    <span
                      className={`truncate text-[11px] font-extrabold sm:text-xs ${
                        hasValidLink ? 'text-[#F6DC84]' : 'text-[#D4C494]/90'
                      }`}
                    >
                      {card.comingSoon
                        ? lang === 'ta'
                          ? 'விரைவில்'
                          : 'Coming Soon'
                        : btnLabel}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full shadow transition-transform duration-150 sm:h-7 sm:w-7 ${
                        hasValidLink
                          ? 'bg-gradient-to-br from-[#F7DF84] via-[#E5BE4B] to-[#C69322] text-[#05281A] group-hover:translate-x-0.5'
                          : 'border border-[#D4AF37]/50 bg-[#073623] text-[#D4C494]'
                      }`}
                    >
                      <ArrowRight className="h-3.5 w-3.5 stroke-[2.6]" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
