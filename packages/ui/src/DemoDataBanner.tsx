import React from 'react';
import { FlaskConical } from 'lucide-react';
import type { Language } from '@mithra/types';
import { cn } from './utils';

export function DemoBadge({
  lang = 'ta',
  className,
}: {
  lang?: Language;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-[#C59B27]/50 bg-[#FBF3DC] px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-[#7A5B0B]',
        className
      )}
    >
      <FlaskConical className="h-3 w-3 shrink-0" />
      {lang === 'ta' ? 'மாதிரி தரவு · DEMO DATA' : 'DEMO DATA'}
    </span>
  );
}

export function DemoDataRibbon({
  lang = 'ta',
  compact = false,
}: {
  lang?: Language;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-2 border-b border-[#C59B27]/40 bg-gradient-to-r from-[#FBF3DC] via-[#FFF9E8] to-[#FBF3DC] text-[#5C4408]',
        compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-xs'
      )}
    >
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded bg-[#0F3D2E] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FBF3DC]">
          <FlaskConical className="h-3 w-3" />
          DEMO DATA
        </span>
        <span className="font-medium">
          {lang === 'ta'
            ? 'முன்னோட்ட வடிவமைப்பு — மாதிரி தரவுகள், மாதிரி உள்நுழைவு மற்றும் மாதிரி கட்டணம் மட்டுமே.'
            : 'Interactive Frontend Prototype — DEMO DATA, mock OTP auth & mock payments only (no live cloud/DB).'}
        </span>
      </div>
    </div>
  );
}
