import React from 'react';
import type { BilingualText, Language } from '@mithra/types';
import { cn } from './utils';

export type CalendarEventIconKind =
  | 'amavasai'
  | 'pournami'
  | 'muhurtham'
  | 'ekadashi'
  | 'pradosham'
  | 'sashti'
  | 'karinaal'
  | 'festival';

export const CALENDAR_EVENT_META: Record<
  CalendarEventIconKind,
  {
    label: BilingualText;
    bgClass: string;
    borderClass: string;
    textClass: string;
  }
> = {
  amavasai: {
    label: { ta: 'அமாவாசை', en: 'Amavasai' },
    bgClass: 'bg-[#1E293B]/10',
    borderClass: 'border-[#334155]/30',
    textClass: 'text-[#1E293B]',
  },
  pournami: {
    label: { ta: 'பௌர்ணமி', en: 'Pournami' },
    bgClass: 'bg-[#FEF3C7]',
    borderClass: 'border-[#D97706]/40',
    textClass: 'text-[#92400E]',
  },
  muhurtham: {
    label: { ta: 'சுப முகூர்த்தம்', en: 'Subha Muhurtham' },
    bgClass: 'bg-[#FBF3DC]',
    borderClass: 'border-[#C59B27]/50',
    textClass: 'text-[#7A5B0B]',
  },
  ekadashi: {
    label: { ta: 'ஏகாதசி', en: 'Ekadashi' },
    bgClass: 'bg-[#E0F2FE]',
    borderClass: 'border-[#0284C7]/35',
    textClass: 'text-[#075985]',
  },
  pradosham: {
    label: { ta: 'பிரதோஷம்', en: 'Pradosham' },
    bgClass: 'bg-[#F3E8FF]',
    borderClass: 'border-[#7E22CE]/35',
    textClass: 'text-[#6B21A8]',
  },
  sashti: {
    label: { ta: 'சஷ்டி', en: 'Sashti' },
    bgClass: 'bg-[#FFEDD5]',
    borderClass: 'border-[#EA580C]/40',
    textClass: 'text-[#9A3412]',
  },
  karinaal: {
    label: { ta: 'கரிநாள்', en: 'Karinaal' },
    bgClass: 'bg-[#FEE2E2]',
    borderClass: 'border-[#B91C1C]/35',
    textClass: 'text-[#991B1B]',
  },
  festival: {
    label: { ta: 'பண்டிகை', en: 'Festival' },
    bgClass: 'bg-[#E6F2ED]',
    borderClass: 'border-[#0F3D2E]/30',
    textClass: 'text-[#0F3D2E]',
  },
};

export function CalendarEventIcon({
  kind,
  size = 16,
  className,
}: {
  kind: CalendarEventIconKind;
  size?: number;
  className?: string;
}) {
  const title = `${CALENDAR_EVENT_META[kind].label.ta} (${CALENDAR_EVENT_META[kind].label.en})`;

  switch (kind) {
    // New Moon (Amavasai): Deep obsidian orb with golden outer lunar ring
    case 'amavasai':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={cn('shrink-0', className)} aria-label={title}>
          <circle cx="12" cy="12" r="9.5" stroke="#64748B" strokeWidth="1.4" strokeDasharray="2 2" />
          <circle cx="12" cy="12" r="7" fill="#1E293B" stroke="#0F172A" strokeWidth="1.2" />
          <path d="M9.5 8.5A4.8 4.8 0 0 0 15.5 14.5" stroke="#475569" strokeWidth="1" strokeLinecap="round" opacity="0.7" />
        </svg>
      );

    // Full Moon (Pournami): Luminous golden-ivory moon orb with gentle aura rays
    case 'pournami':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={cn('shrink-0', className)} aria-label={title}>
          <circle cx="12" cy="12" r="10" fill="#FEF3C7" stroke="#C59B27" strokeWidth="1.3" />
          <circle cx="12" cy="12" r="7.2" fill="#FDE047" stroke="#B45309" strokeWidth="1" />
          <circle cx="9.6" cy="10" r="1.1" fill="#F59E0B" opacity="0.45" />
          <circle cx="14.4" cy="13.8" r="1.5" fill="#F59E0B" opacity="0.35" />
          <circle cx="13.5" cy="9.2" r="0.8" fill="#F59E0B" opacity="0.4" />
        </svg>
      );

    // Subha Muhurtham: Traditional Sacred Kalash (Purnakumbha) with mango leaves & coconut
    case 'muhurtham':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={cn('shrink-0', className)} aria-label={title}>
          {/* Mango leaves */}
          <path d="M9 9.5C6.8 8.4 5.5 6.8 5.2 5.2C7.1 5.4 8.7 6.6 9.8 8.4" fill="#15803D" />
          <path d="M15 9.5C17.2 8.4 18.5 6.8 18.8 5.2C16.9 5.4 15.3 6.6 14.2 8.4" fill="#15803D" />
          {/* Sacred coconut */}
          <ellipse cx="12" cy="7" rx="2.7" ry="3.1" fill="#92400E" stroke="#78350F" strokeWidth="0.9" />
          {/* Kalash pot */}
          <path d="M8.5 10.5H15.5L14.8 12.2C16.8 13.4 17.6 15.6 16.8 18C16 20 14.2 21 12 21C9.8 21 8 20 7.2 18C6.4 15.6 7.2 13.4 9.2 12.2L8.5 10.5Z" fill="#C59B27" stroke="#7A5B0B" strokeWidth="1.2" strokeLinejoin="round" />
          {/* Tilak mark on Kalash */}
          <path d="M10.4 15.4H13.6M12 14V17.4" stroke="#B91C1C" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );

    // Ekadashi: Sacred Vishnu Thirunamam (Urdhva Pundra with crimson Srichurnam)
    case 'ekadashi':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={cn('shrink-0', className)} aria-label={title}>
          <circle cx="12" cy="12" r="10.2" fill="#E0F2FE" stroke="#0369A1" strokeWidth="1.2" />
          {/* Outer white/blue Namam U-shape */}
          <path d="M7.5 6.5V13.2C7.5 15.9 9.5 17.8 12 17.8C14.5 17.8 16.5 15.9 16.5 13.2V6.5" stroke="#0369A1" strokeWidth="2.4" strokeLinecap="round" />
          {/* Base padam */}
          <path d="M12 17.8V20" stroke="#0369A1" strokeWidth="2" strokeLinecap="round" />
          {/* Center crimson Srichurnam */}
          <path d="M12 6.8V15.2" stroke="#DC2626" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );

    // Pradosham: Sacred Shiva Lingam / Nandi crescent & Trishul emblem
    case 'pradosham':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={cn('shrink-0', className)} aria-label={title}>
          <circle cx="12" cy="12" r="10.2" fill="#F3E8FF" stroke="#6B21A8" strokeWidth="1.2" />
          {/* Lingam top */}
          <path d="M9.2 14.5V9.8C9.2 8.2 10.45 7 12 7C13.55 7 14.8 8.2 14.8 9.8V14.5" fill="#581C87" />
          {/* Three Vibhuti stripes */}
          <path d="M10.1 9.6H13.9M10.1 11.2H13.9M10.1 12.8H13.9" stroke="#FBF3DC" strokeWidth="0.9" strokeLinecap="round" />
          <circle cx="12" cy="11.2" r="0.65" fill="#DC2626" />
          {/* Avudaiyar pedestal */}
          <path d="M6.5 14.8H18.5C18.5 16.5 16.8 17.6 14.8 17.6H9.2C7.6 17.6 6.5 16.5 6.5 14.8Z" fill="#7E22CE" />
          <path d="M8.5 18.8H15.5" stroke="#581C87" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    // Sashti: Sacred Lord Murugan Vel (leaf-shaped golden spear with vibhuti)
    case 'sashti':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={cn('shrink-0', className)} aria-label={title}>
          <circle cx="12" cy="12" r="10.2" fill="#FFEDD5" stroke="#C2410C" strokeWidth="1.2" />
          {/* Vel spearhead */}
          <path d="M12 4C10 7.2 8.8 9.8 9.5 12.3C10 13.7 11 14.5 12 14.9C13 14.5 14 13.7 14.5 12.3C15.2 9.8 14 7.2 12 4Z" fill="#D97706" stroke="#9A3412" strokeWidth="1.1" strokeLinejoin="round" />
          {/* Vibhuti lines & Kumkum dot on Vel */}
          <path d="M10.5 9.6H13.5M10.4 11H13.6" stroke="#FFFBEB" strokeWidth="0.9" strokeLinecap="round" />
          <circle cx="12" cy="12.3" r="0.7" fill="#DC2626" />
          {/* Vel shaft */}
          <path d="M12 14.9V20" stroke="#9A3412" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M10.2 15.8H13.8" stroke="#9A3412" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );

    // Karinaal: Distinctive sacred crimson diamond caution emblem
    case 'karinaal':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={cn('shrink-0', className)} aria-label={title}>
          <path d="M12 3.2L20.8 12L12 20.8L3.2 12L12 3.2Z" fill="#FEE2E2" stroke="#B91C1C" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M9.2 9.2L14.8 14.8M14.8 9.2L9.2 14.8" stroke="#991B1B" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    // Festival: Traditional Temple Oil Lamp (Deepam)
    case 'festival':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={cn('shrink-0', className)} aria-label={title}>
          {/* Flame */}
          <path d="M12 4C10.5 6.4 9.8 8 10.4 9.6C10.8 10.6 11.4 11 12 11C12.6 11 13.2 10.6 13.6 9.6C14.2 8 13.5 6.4 12 4Z" fill="#F59E0B" stroke="#B45309" strokeWidth="0.9" />
          {/* Lamp bowl */}
          <path d="M5.5 12.2H18.5C17.8 15.2 15.2 17 12 17C8.8 17 6.2 15.2 5.5 12.2Z" fill="#0F3D2E" stroke="#C59B27" strokeWidth="1.2" strokeLinejoin="round" />
          {/* Stand */}
          <path d="M12 17V19.6M8.8 20H15.2" stroke="#0F3D2E" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
  }
}

export function CalendarEventBadge({
  kind,
  lang = 'ta',
  customLabel,
  className,
}: {
  kind: CalendarEventIconKind;
  lang?: Language;
  customLabel?: string;
  className?: string;
}) {
  const meta = CALENDAR_EVENT_META[kind];
  const label = customLabel ?? (lang === 'ta' ? meta.label.ta : meta.label.en);
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold',
        meta.bgClass,
        meta.borderClass,
        meta.textClass,
        className
      )}
    >
      <CalendarEventIcon kind={kind} size={15} />
      <span>{label}</span>
    </span>
  );
}
