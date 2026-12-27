import React from 'react';
import { X } from 'lucide-react';
import { cn } from './utils';

export function MithraCard({
  children,
  className,
  ornate = false,
}: {
  children: React.ReactNode;
  className?: string;
  ornate?: boolean;
}) {
  return (
    <div
      className={cn(
        'rounded-[20px] border bg-white transition-shadow',
        ornate
          ? 'border-[#C59B27]/45 bg-gradient-to-b from-white to-[#FAF7F0] shadow-[0_8px_24px_-14px_rgba(15,61,46,0.16)]'
          : 'border-[#EAE3D2] shadow-[0_2px_10px_rgba(15,61,46,0.04)]',
        className
      )}
    >
      {children}
    </div>
  );
}

export function MithraButton({
  children,
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'gold' | 'outline' | 'ghost' | 'danger' | 'whatsapp';
  size?: 'sm' | 'md' | 'lg';
}) {
  const variants: Record<string, string> = {
    primary: 'bg-[#0F3D2E] text-[#FDFBF4] hover:bg-[#16533F] border border-[#0F3D2E]',
    gold: 'bg-gradient-to-r from-[#C59B27] to-[#B0861C] text-[#08241B] font-semibold hover:brightness-105 border border-[#A67C1E]',
    outline: 'bg-white text-[#0F3D2E] border border-[#0F3D2E]/30 hover:bg-[#F6F0DF]',
    ghost: 'bg-transparent text-[#0F3D2E] hover:bg-[#F6F0DF]',
    danger: 'bg-[#B91C1C] text-white hover:bg-[#991B1B] border border-[#B91C1C]',
    whatsapp: 'bg-[#15803D] text-white hover:bg-[#166534] border border-[#15803D]',
  };
  const sizes: Record<string, string> = {
    sm: 'min-h-[38px] px-3.5 py-2 text-xs rounded-xl',
    md: 'min-h-[44px] px-4 py-2.5 text-sm rounded-xl',
    lg: 'min-h-[48px] px-5 py-3 text-sm sm:text-base rounded-2xl',
  };

  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 font-semibold transition-transform duration-150 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.97]',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function SectionTitle({
  title,
  subtitle,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex items-end justify-between gap-3', className)}>
      <div className="min-w-0">
        <h2 className="font-serif text-[17px] font-bold leading-snug tracking-tight text-[#0F3D2E] sm:text-xl">
          {title}
        </h2>
        {subtitle && <p className="mt-0.5 text-xs leading-relaxed text-[#55645C]">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function PillBadge({
  children,
  tone = 'green',
  className,
}: {
  children: React.ReactNode;
  tone?: 'green' | 'gold' | 'red' | 'neutral' | 'blue';
  className?: string;
}) {
  const tones: Record<string, string> = {
    green: 'bg-[#E6F2ED] text-[#0F3D2E] border-[#0F3D2E]/20',
    gold: 'bg-[#FBF3DC] text-[#7A5B0B] border-[#C59B27]/40',
    red: 'bg-[#FEE2E2] text-[#991B1B] border-[#B91C1C]/30',
    neutral: 'bg-[#F3EFE2] text-[#4A504B] border-[#DED6C1]',
    blue: 'bg-[#E0F2FE] text-[#075985] border-[#0284C7]/30',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function MithraModal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#08241B]/60 p-3 backdrop-blur-xs sm:p-5">
      <div
        className={cn(
          'relative flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-[#C59B27]/50 bg-[#FDFBF4] shadow-2xl',
          maxWidth
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E6DEC8] bg-[#0F3D2E] px-5 py-4 text-[#FDFBF4]">
          <div>
            <h3 className="font-serif text-base font-bold sm:text-lg">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-[#E5C76B]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#FBF3DC]/80 transition hover:bg-white/10 hover:text-white"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}
