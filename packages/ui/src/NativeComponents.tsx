import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Moon, Sun, Sunrise, Sunset, X } from 'lucide-react';
import type { Language, RasiCode, TransitPlanetKey } from '@mithra/types';
import { cn } from './utils';

// ============================================================================
// 1. NATIVE ANDROID BOTTOM SHEET (Replaces raw HTML <select> & date popups)
// ============================================================================
export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4 animate-mithra-fade"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="fixed inset-0 bg-[#08241B]/60 transition-opacity"
        onClick={onClose}
      />
      <div className="relative z-10 flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] bg-[#FAF7F0] shadow-2xl sm:rounded-[24px] animate-mithra-sheet">
        {/* Native Drag Handle */}
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-[#D6CCB4]" />
        </div>

        {/* Sheet Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#EAE3D2] px-5 py-3.5">
          <div className="min-w-0">
            <h3 className="font-serif text-[17px] font-bold leading-snug text-[#0F3D2E]">
              {title}
            </h3>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[#55645C] leading-relaxed">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EFE9DA] text-[#0F3D2E] transition active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {/* Optional Sticky Footer */}
        {footer && (
          <div className="border-t border-[#EAE3D2] bg-white px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 2. UNIFIED SUB-PAGE MOBILE APP BAR (Consistent Back + Title + Right Action)
// ============================================================================
export function MobilePageHeader({
  title,
  subtitle,
  backTo,
  rightAction,
  className,
}: {
  title: string;
  subtitle?: string;
  backTo?: string;
  rightAction?: React.ReactNode;
  className?: string;
}) {
  const navigate = useNavigate();

  const handleBack = () => {
    if (backTo) {
      navigate(backTo);
    } else if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  return (
    <div
      style={{ background: 'radial-gradient(circle at 80% 20%, #14583F 0%, #0A3B29 55%, #06281C 100%)' }}
      className={cn(
        'relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl border-2 border-[#D9B14C] px-4 py-3.5 text-white shadow-[0_10px_24px_-10px_rgba(6,40,28,0.48)]',
        className
      )}
    >
      <HeritageCornerFlourish className="absolute bottom-0 left-0 h-10 w-12 opacity-45" />
      <div className="relative z-10 flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={handleBack}
          aria-label="Go Back"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#F4DA84]/45 bg-white/10 text-[#F4DA84] transition hover:bg-white/20 active:scale-95"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate font-serif text-[17px] font-extrabold leading-snug text-white sm:text-xl">
            {title}
          </h1>
          {subtitle && (
            <p className="truncate text-xs font-medium text-[#F4DA84]/90">{subtitle}</p>
          )}
        </div>
      </div>
      {rightAction && <div className="relative z-10 shrink-0">{rightAction}</div>}
    </div>
  );
}

// ============================================================================
// 3. ORIGINAL TAMIL KOLAM / TEMPLE LATTICE WATERMARK (Subtle 4–6% Hero Texture)
// ============================================================================
export function KolamPattern({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 240 240"
      className={cn('pointer-events-none select-none', className)}
      fill="none"
    >
      <g stroke="#E5C76B" strokeWidth="1.2" opacity="0.16">
        <circle cx="120" cy="120" r="96" strokeDasharray="3 5" />
        <circle cx="120" cy="120" r="72" />
        <circle cx="120" cy="120" r="46" strokeDasharray="2 4" />
        <path d="M120 18 L142 98 L222 120 L142 142 L120 222 L98 142 L18 120 L98 98 Z" />
        <path d="M48 48 L120 84 L192 48 L156 120 L192 192 L120 156 L48 192 L84 120 Z" />
        <circle cx="120" cy="120" r="14" />
        <circle cx="120" cy="24" r="4" fill="#E5C76B" />
        <circle cx="216" cy="120" r="4" fill="#E5C76B" />
        <circle cx="120" cy="216" r="4" fill="#E5C76B" />
        <circle cx="24" cy="120" r="4" fill="#E5C76B" />
      </g>
    </svg>
  );
}

// ============================================================================
// 4. MITHRA BRAND SACRED EMBLEM (Unified App Icon, Favicon & In-App Logo)
// ============================================================================
export function MithraBrandEmblem({ size = 40 }: { size?: number }) {
  return (
    <div
      style={{ width: size, height: size }}
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#06281A] shadow-[0_2px_10px_rgba(244,218,132,0.32)]"
    >
      <img
        src="/assets/brand-logo.png"
        alt="Vaishyu Tamil Calendar Logo"
        width={size}
        height={size}
        decoding="async"
        className="h-full w-full object-cover"
      />
    </div>
  );
}

// ============================================================================
// 5. PARAMETRIC SOLAR & LUNAR HORIZON ARC (Visual Sunrise/Sunset/Moon Widget)
// ============================================================================
export function SolarHorizonArc({
  sunrise,
  sunset,
  moonrise,
  moonset,
  lang = 'ta',
}: {
  sunrise: string;
  sunset: string;
  moonrise: string;
  moonset: string;
  lang?: Language;
}) {
  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-b from-[#FBF5E4] to-[#FAF7F0] px-4 pt-3 pb-3.5 border border-[#EAE3D2]">
        <svg viewBox="0 0 320 82" className="mx-auto w-full max-w-[320px]" fill="none" aria-hidden="true">
          {/* Horizon baseline */}
          <line x1="16" y1="68" x2="304" y2="68" stroke="#DFC78A" strokeWidth="1.4" strokeDasharray="4 4" />
          {/* Full unbroken solar horizon arc */}
          <path
            d="M 32 68 Q 160 -12 288 68"
            stroke="url(#solarArcGrad)"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          {/* Glowing Sun orb at zenith */}
          <circle cx="160" cy="28" r="14" fill="#F59E0B" fillOpacity="0.18" />
          <circle cx="160" cy="28" r="8" fill="#F59E0B" stroke="#FFFBEB" strokeWidth="2.2" />
          {/* Sunrise & Sunset horizon anchors */}
          <circle cx="32" cy="68" r="4.2" fill="#C59B27" />
          <circle cx="288" cy="68" r="4.2" fill="#0F3D2E" />
          <defs>
            <linearGradient id="solarArcGrad" x1="32" y1="68" x2="288" y2="68" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#C59B27" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#0F3D2E" />
            </linearGradient>
          </defs>
        </svg>

        <div className="mt-1 flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5">
            <Sunrise className="h-4 w-4 text-[#C59B27]" />
            <div>
              <div className="text-[11px] font-medium text-[#55645C]">
                {lang === 'ta' ? 'சூரிய உதயம்' : 'Sunrise'}
              </div>
              <div className="font-bold tabular-nums text-[#0F3D2E]">{sunrise}</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-right">
            <div>
              <div className="text-[11px] font-medium text-[#55645C]">
                {lang === 'ta' ? 'சூரிய அஸ்தமனம்' : 'Sunset'}
              </div>
              <div className="font-bold tabular-nums text-[#0F3D2E]">{sunset}</div>
            </div>
            <Sunset className="h-4 w-4 text-[#B91C1C]" />
          </div>
        </div>
      </div>

      {/* Moonrise & Moonset clean twin strip */}
      <div className="grid grid-cols-2 gap-2.5 text-xs">
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#EAE3D2] bg-white px-3.5 py-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EAF3EE] text-[#0F3D2E]">
            <Moon className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-[#55645C] truncate">
              {lang === 'ta' ? 'சந்திர உதயம்' : 'Moonrise'}
            </div>
            <div className="font-bold tabular-nums text-[#0F3D2E]">{moonrise}</div>
          </div>
        </div>
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#EAE3D2] bg-white px-3.5 py-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F5F1E6] text-[#6B5A32]">
            <Sun className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-[#55645C] truncate">
              {lang === 'ta' ? 'சந்திர அஸ்தமனம்' : 'Moonset'}
            </div>
            <div className="font-bold tabular-nums text-[#0F3D2E]">{moonset}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 6. ORIGINAL 12 RASI DUAL-TONE HERITAGE MEDALLIONS (Mesham -> Meenam)
// ============================================================================
const RASI_GLYPH_PATHS: Record<RasiCode, React.ReactNode> = {
  // 1 Mesham (Ram horns)
  1: <path d="M12 19V11.5C12 9 10 7.5 8 8.5C6.5 9.3 6.5 11.2 7.5 12M12 11.5C12 9 14 7.5 16 8.5C17.5 9.3 17.5 11.2 16.5 12" />,
  // 2 Rishabam (Bull head & horns)
  2: (
    <>
      <circle cx="12" cy="14.5" r="4" />
      <path d="M7.5 7.5C8.2 9.8 9.8 10.8 12 10.8C14.2 10.8 15.8 9.8 16.5 7.5" />
    </>
  ),
  // 3 Mithunam (Twins pillars)
  3: <path d="M7.5 7.5C9.5 8.5 14.5 8.5 16.5 7.5M7.5 17.5C9.5 16.5 14.5 16.5 16.5 17.5M10 8.2V16.8M14 8.2V16.8" />,
  // 4 Kadagam (Crab spirals)
  4: (
    <>
      <circle cx="9.2" cy="10.2" r="2.2" />
      <circle cx="14.8" cy="14.8" r="2.2" />
      <path d="M10.8 8.5C13.5 7.8 16.2 9.2 17 11.5M13.2 16.5C10.5 17.2 7.8 15.8 7 13.5" />
    </>
  ),
  // 5 Simmam (Lion mane)
  5: (
    <>
      <circle cx="9.2" cy="14.5" r="2.3" />
      <path d="M11 13C11.4 9.6 13.6 8 15.6 9.2C17.2 10.2 16.8 13.2 15.2 15.2C14.3 16.3 15 17.6 16.8 17.2" />
    </>
  ),
  // 6 Kanni (Sacred wheat/maiden loop)
  6: <path d="M7.5 8.5V16M7.5 10.5C8.5 8.5 10.5 8.5 10.5 10.5V16M10.5 10.5C11.5 8.5 13.5 8.5 13.5 10.5V15.2C13.5 16.6 15.2 17.2 16.4 16M13.5 12.2C15.5 10.6 17.2 11.6 16.2 14L13.5 17.5" />,
  // 7 Thulam (Scales of balance)
  7: <path d="M6.5 16.5H17.5M6.5 13.5H9.2C9.2 11.5 10.4 10 12 10C13.6 10 14.8 11.5 14.8 13.5H17.5" />,
  // 8 Viruchigam (Scorpion arrow)
  8: <path d="M7 9V15.5M7 10.8C8 8.8 10 8.8 10 10.8V15.5M10 10.8C11 8.8 13 8.8 13 10.8V15.2C13 16.8 14.8 17.2 16.5 15.8L17.5 14.5M15.2 14.2H17.6V16.6" />,
  // 9 Dhanusu (Bow & arrow)
  9: <path d="M7.5 16.5L16.5 7.5M11.8 7.5H16.5V12.2M8.8 11.8L12.5 15.5" />,
  // 10 Magaram (Makara crest)
  10: <path d="M7.5 9V15.5M7.5 11C8.8 8.8 11 9 11 11.2V16.2C11 17.4 12.8 18 14.2 17C16 15.8 16.8 13.2 15.2 12.2C13.8 11.4 12.4 12.8 13.2 14.4C13.9 15.8 15.8 16.2 17 15.2" />,
  // 11 Kumbam (Sacred water waves)
  11: <path d="M6.5 10.8L8.8 8.8L11 10.8L13.2 8.8L15.4 10.8L17.5 8.8M6.5 15.2L8.8 13.2L11 15.2L13.2 13.2L15.4 15.2L17.5 13.2" />,
  // 12 Meenam (Twin fish arcs)
  12: <path d="M8.5 7.8C10.8 10.2 10.8 14.2 8.5 16.6M15.5 7.8C13.2 10.2 13.2 14.2 15.5 16.6M7.2 12.2H16.8" />,
};

export function RasiMedallion({
  rasiCode,
  active = false,
  size = 36,
  className,
}: {
  rasiCode: RasiCode;
  active?: boolean;
  size?: number;
  className?: string;
}) {
  return (
    <div
      style={{ width: size, height: size }}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full border transition-colors',
        active
          ? 'border-[#E5C76B] bg-gradient-to-br from-[#C59B27] to-[#9B7514] text-[#08241B] shadow-sm'
          : 'border-[#E6DEC8] bg-[#FAF7F0] text-[#0F3D2E]',
        className
      )}
    >
      <svg
        width={Math.round(size * 0.62)}
        height={Math.round(size * 0.62)}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {RASI_GLYPH_PATHS[rasiCode]}
      </svg>
    </div>
  );
}

// ============================================================================
// 7. ORIGINAL 6 HOME SERVICE CULTURAL EMBLEMS (Royal Emerald + Gold Circular Badge)
// ============================================================================
export type ServiceEmblemKind =
  | 'astrologers'
  | 'muhurtham'
  | 'vratham'
  | 'festivals'
  | 'services'
  | 'premium';

export function GoldenLotusDivider({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('mx-auto flex w-full max-w-[340px] items-center justify-center gap-2', className)}
    >
      <span className="h-[1.5px] flex-1 bg-gradient-to-r from-transparent to-[#D7AE47]" />
      <svg width="44" height="20" viewBox="0 0 48 24" fill="none">
        <path d="M24 2C27 7 28 12 24 18C20 12 21 7 24 2Z" fill="#D7AE47" />
        <path d="M24 18C18 15 15 10 15 6C20 8 23 12 24 18Z" fill="#E6C35C" />
        <path d="M24 18C30 15 33 10 33 6C28 8 25 12 24 18Z" fill="#E6C35C" />
        <path d="M24 19C16 18 10 15 8 11C14 12 20 14 24 19Z" fill="#C99A2E" />
        <path d="M24 19C32 18 38 15 40 11C34 12 28 14 24 19Z" fill="#C99A2E" />
        <rect x="4" y="13" width="4" height="4" transform="rotate(45 4 13)" fill="#D7AE47" />
        <rect x="44" y="13" width="4" height="4" transform="rotate(45 44 13)" fill="#D7AE47" />
      </svg>
      <span className="h-[1.5px] flex-1 bg-gradient-to-r from-[#D7AE47] to-transparent" />
    </div>
  );
}

export function HeritageCornerMandala({
  side = 'left',
  className,
}: {
  side?: 'left' | 'right';
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 140 140"
      fill="none"
      aria-hidden="true"
      className={cn(
        'pointer-events-none select-none',
        side === 'right' && '-scale-x-100',
        className
      )}
    >
      <g stroke="#D7AE47" strokeWidth="1.1">
        <circle cx="0" cy="0" r="120" strokeDasharray="3 4" />
        <circle cx="0" cy="0" r="96" />
        <circle cx="0" cy="0" r="72" strokeDasharray="2 3" />
        <circle cx="0" cy="0" r="48" />
        <path d="M0 0L125 0M0 0L116 48M0 0L88 88M0 0L48 116M0 0L0 125" />
        <path d="M18 68Q42 42 68 18M34 94Q64 64 94 34M52 114Q84 84 114 52" />
      </g>
    </svg>
  );
}

export function HeritageCornerFlourish({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 70 54"
      fill="none"
      aria-hidden="true"
      className={cn('pointer-events-none select-none', className)}
    >
      <g stroke="#D7AE47" strokeWidth="1.2">
        <path d="M2 52C2 32 16 18 34 18C24 26 20 38 20 52" />
        <path d="M2 42C12 38 22 38 30 52" />
        <path d="M12 52C14 40 24 30 42 30C34 36 32 44 32 52" />
        <path d="M24 52C30 44 40 40 54 42C46 46 42 49 40 52" />
        <circle cx="10" cy="30" r="2" fill="#D7AE47" />
        <circle cx="24" cy="24" r="1.6" fill="#D7AE47" />
      </g>
    </svg>
  );
}

export function ServiceEmblem({
  kind,
  size = 64,
}: {
  kind: ServiceEmblemKind;
  size?: number;
}) {
  const iconSize = Math.round(size * 0.64);

  return (
    <div
      style={{
        width: size,
        height: size,
        background: 'radial-gradient(circle at 50% 35%, #124F38 0%, #072A1D 78%)',
        boxShadow:
          '0 0 0 3px rgba(215, 174, 71, 0.18), 0 6px 16px rgba(0, 0, 0, 0.35), inset 0 0 12px rgba(244, 218, 132, 0.22)',
      }}
      className="relative flex shrink-0 items-center justify-center rounded-full border-[2.25px] border-[#E5C158] transition-transform duration-200 group-hover:scale-105"
    >
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 56 56"
        fill="none"
        aria-hidden="true"
        className="relative z-10"
      >
        {kind === 'astrologers' && (
          <>
            <circle cx="28" cy="28" r="24" stroke="#E8C55B" strokeWidth="1.4" strokeDasharray="2.5 2.5" opacity="0.82" />
            <circle cx="28" cy="28" r="18.5" stroke="#D7AE47" strokeWidth="1.1" opacity="0.65" />
            <circle cx="28" cy="18.5" r="5" fill="#F4DA84" />
            <path d="M25.2 15.5C26.2 13.8 29.8 13.8 30.8 15.5" stroke="#083324" strokeWidth="1.2" strokeLinecap="round" />
            <path d="M23.5 23.5C24.8 25.5 31.2 25.5 32.5 23.5" fill="#D7AE47" />
            <path d="M18 39C19.5 31 23 26.5 28 26.5C33 26.5 36.5 31 38 39H18Z" fill="#F4DA84" />
            <path d="M15 41.5C18 37.5 23 36.5 28 36.5C33 36.5 38 37.5 41 41.5" stroke="#E8C55B" strokeWidth="3" strokeLinecap="round" />
            <path d="M24 27L28 33L32 27" stroke="#083324" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {kind === 'muhurtham' && (
          <>
            <rect x="9" y="13" width="32" height="29" rx="5" stroke="#F4DA84" strokeWidth="2.6" fill="rgba(244,218,132,0.08)" />
            <path d="M17 8V15M33 8V15M9 21H41" stroke="#F4DA84" strokeWidth="2.6" strokeLinecap="round" />
            <rect x="15" y="25" width="4.5" height="4.5" rx="1" fill="#E8C55B" />
            <rect x="22.5" y="25" width="4.5" height="4.5" rx="1" fill="#E8C55B" />
            <rect x="15" y="32" width="4.5" height="4.5" rx="1" fill="#E8C55B" />
            <circle cx="38" cy="36" r="10.5" fill="#072A1D" stroke="#F4DA84" strokeWidth="2.6" />
            <path d="M38 30.5V36.5L42 38.8" stroke="#F4DA84" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {kind === 'vratham' && (
          <>
            <path d="M28 7V11M17 12L20 15M39 12L36 15M12 22H16M40 22H44" stroke="#E8C55B" strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
            <path d="M28 12C32.5 18.5 34.5 22.5 34.5 26.5C34.5 30.2 31.6 33 28 33C24.4 33 21.5 30.2 21.5 26.5C21.5 22.5 23.5 18.5 28 12Z" fill="#F6E08E" />
            <path d="M28 19C30 22.2 31 24.5 31 26.8C31 28.6 29.7 30 28 30C26.3 30 25 28.6 25 26.8C25 24.5 26 22.2 28 19Z" fill="#FFFDF2" />
            <path d="M12 34C16 40.5 21.5 43.5 28 43.5C34.5 43.5 40 40.5 44 34C39 35.5 33.5 36.2 28 36.2C22.5 36.2 17 35.5 12 34Z" fill="#E6BE52" />
            <rect x="20" y="44" width="16" height="3.2" rx="1.6" fill="#C99A2E" />
          </>
        )}
        {kind === 'festivals' && (
          <>
            <circle cx="28" cy="14" r="3" fill="#F4DA84" />
            <circle cx="24" cy="12" r="2" fill="#E5C158" opacity="0.8" />
            <circle cx="32" cy="12" r="2" fill="#E5C158" opacity="0.8" />
            <g transform="rotate(-14 21 26)">
              <path d="M21 15C16.5 15 14 19 13.5 25L11.5 33H30.5L28.5 25C28 19 25.5 15 21 15Z" fill="#F2D479" stroke="#083324" strokeWidth="1.2" />
              <ellipse cx="21" cy="33.5" rx="9.5" ry="2.5" fill="#C99A2E" />
              <circle cx="21" cy="36.8" r="2.6" fill="#F4DA84" />
            </g>
            <g transform="rotate(14 35 28)">
              <path d="M35 17C30.5 17 28 21 27.5 27L25.5 35H44.5L42.5 27C42 21 39.5 17 35 17Z" fill="#E6BE52" stroke="#083324" strokeWidth="1.2" />
              <ellipse cx="35" cy="35.5" rx="9.5" ry="2.5" fill="#B58722" />
              <circle cx="35" cy="38.8" r="2.6" fill="#F4DA84" />
            </g>
            <circle cx="28" cy="45" r="2.2" fill="#F4DA84" />
          </>
        )}
        {kind === 'services' && (
          <>
            <circle cx="28" cy="28" r="22" stroke="#F4DA84" strokeWidth="2.2" />
            <circle cx="28" cy="28" r="14.5" stroke="#D7AE47" strokeWidth="1.6" />
            <path d="M28 6V13.5M28 42.5V50M6 28H13.5M42.5 28H50M12.4 12.4L17.8 17.8M38.2 38.2L43.6 43.6M43.6 12.4L38.2 17.8M17.8 38.2L12.4 43.6" stroke="#E8C55B" strokeWidth="1.5" />
            <path d="M28 17L30.6 24.4L38 27L30.6 29.6L28 37L25.4 29.6L18 27L25.4 24.4L28 17Z" fill="#F4DA84" />
            <circle cx="28" cy="27" r="4" fill="#072A1D" stroke="#F4DA84" strokeWidth="1.4" />
          </>
        )}
        {kind === 'premium' && (
          <>
            <path d="M10 38L14 19L23 27L28 15L33 27L42 19L46 38H10Z" fill="#F4DA84" stroke="#B58722" strokeWidth="1.4" strokeLinejoin="round" />
            <rect x="12" y="40.5" width="32" height="4.5" rx="2.2" fill="#D7AE47" />
            <circle cx="28" cy="11.5" r="2.6" fill="#FFF7D6" />
            <circle cx="13.5" cy="16" r="2" fill="#F4DA84" />
            <circle cx="42.5" cy="16" r="2" fill="#F4DA84" />
            <circle cx="28" cy="31" r="2.5" fill="#072A1D" />
          </>
        )}
      </svg>
    </div>
  );
}

// ============================================================================
// 8. NAVAGRAHA PLANET MEDALLION (Gochara & Astrology Tools)
// ============================================================================
export function NavagrahaBadge({
  planet,
  active = false,
  size = 38,
}: {
  planet: TransitPlanetKey;
  active?: boolean;
  size?: number;
}) {
  const colors: Record<TransitPlanetKey, string> = {
    guru: '#B45309',
    sani: '#334155',
    rahu: '#6B21A8',
    ketu: '#9A3412',
    mars: '#B91C1C',
    sun: '#D97706',
    mercury: '#15803D',
    venus: '#BE185D',
  };
  const symbols: Record<TransitPlanetKey, string> = {
    guru: 'கு',
    sani: 'ச',
    rahu: 'ரா',
    ketu: 'கே',
    mars: 'செ',
    sun: 'சூ',
    mercury: 'பு',
    venus: 'சு',
  };

  return (
    <div
      style={{
        width: size,
        height: size,
        borderColor: active ? '#E5C76B' : `${colors[planet]}33`,
        backgroundColor: active ? '#C59B27' : `${colors[planet]}14`,
        color: active ? '#08241B' : colors[planet],
      }}
      className="inline-flex shrink-0 items-center justify-center rounded-full border font-serif text-sm font-extrabold"
    >
      {symbols[planet]}
    </div>
  );
}
