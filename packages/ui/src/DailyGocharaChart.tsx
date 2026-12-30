import React from 'react';
import { AlertCircle, Orbit } from 'lucide-react';
import type {
  DailyGocharaRecord,
  Language,
  NavagrahaCode,
  RasiCode,
} from '@mithra/types';
import { cn } from './utils';

const SOUTH_INDIAN_HOUSES: {
  rasi: RasiCode;
  row: number;
  col: number;
  ta: string;
  en: string;
}[] = [
  { rasi: 12, row: 0, col: 0, ta: 'மீனம்', en: 'Meenam' },
  { rasi: 1, row: 0, col: 1, ta: 'மேஷம்', en: 'Mesham' },
  { rasi: 2, row: 0, col: 2, ta: 'ரிஷபம்', en: 'Rishabam' },
  { rasi: 3, row: 0, col: 3, ta: 'மிதுனம்', en: 'Mithunam' },
  { rasi: 11, row: 1, col: 0, ta: 'கும்பம்', en: 'Kumbam' },
  { rasi: 4, row: 1, col: 3, ta: 'கடகம்', en: 'Kadagam' },
  { rasi: 10, row: 2, col: 0, ta: 'மகரம்', en: 'Magaram' },
  { rasi: 5, row: 2, col: 3, ta: 'சிம்மம்', en: 'Simmam' },
  { rasi: 9, row: 3, col: 0, ta: 'தனுசு', en: 'Dhanusu' },
  { rasi: 8, row: 3, col: 1, ta: 'விருச்சிகம்', en: 'Viruchigam' },
  { rasi: 7, row: 3, col: 2, ta: 'துலாம்', en: 'Thulam' },
  { rasi: 6, row: 3, col: 3, ta: 'கன்னி', en: 'Kanni' },
];

// Full Tamil & English planet labels — ZERO abbreviations
const PLANET_META: Record<
  NavagrahaCode,
  { ta: string; en: string; pillBg: string; pillText: string; dot: string }
> = {
  SU: { ta: 'சூரியன்', en: 'Sun', pillBg: 'bg-[#FEF3C7]', pillText: 'text-[#92400E]', dot: '#D97706' },
  MO: { ta: 'சந்திரன்', en: 'Moon', pillBg: 'bg-[#E0F2FE]', pillText: 'text-[#075985]', dot: '#0284C7' },
  MA: { ta: 'செவ்வாய்', en: 'Mars', pillBg: 'bg-[#FEE2E2]', pillText: 'text-[#991B1B]', dot: '#DC2626' },
  ME: { ta: 'புதன்', en: 'Mercury', pillBg: 'bg-[#DCFCE7]', pillText: 'text-[#166534]', dot: '#15803D' },
  JU: { ta: 'குரு', en: 'Jupiter', pillBg: 'bg-[#FBF3DC]', pillText: 'text-[#7A5B0B]', dot: '#B45309' },
  VE: { ta: 'சுக்கிரன்', en: 'Venus', pillBg: 'bg-[#FCE7F3]', pillText: 'text-[#9D174D]', dot: '#BE185D' },
  SA: { ta: 'சனி', en: 'Saturn', pillBg: 'bg-[#E2E8F0]', pillText: 'text-[#1E293B]', dot: '#334155' },
  RA: { ta: 'ராகு', en: 'Rahu', pillBg: 'bg-[#F3E8FF]', pillText: 'text-[#6B21A8]', dot: '#7E22CE' },
  KE: { ta: 'கேது', en: 'Ketu', pillBg: 'bg-[#FFEDD5]', pillText: 'text-[#9A3412]', dot: '#C2410C' },
};

const PLANET_ORDER: NavagrahaCode[] = ['SU', 'MO', 'MA', 'ME', 'JU', 'VE', 'SA', 'RA', 'KE'];

export function DailyGocharaChart({
  record,
  isLoading = false,
  lang = 'ta',
  selectedDateLabel,
  tamilDateLabel,
  highlightRasi,
  highlightLabel,
  className,
}: {
  record?: DailyGocharaRecord;
  isLoading?: boolean;
  lang?: Language;
  selectedDateLabel: string;
  tamilDateLabel: string;
  highlightRasi?: RasiCode;
  highlightLabel?: { ta: string; en: string };
  className?: string;
}) {
  if (isLoading) {
    return (
      <div className={cn('animate-pulse space-y-3', className)}>
        <div className="aspect-square max-w-[460px] mx-auto rounded-xl border-2 border-[#C59B27]/40 bg-[#F6F0DF]/70" />
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-8 rounded-lg bg-[#F6F0DF]" />
          ))}
        </div>
      </div>
    );
  }

  if (!record || !record.available || record.positions.length === 0) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center rounded-2xl border border-[#C59B27]/50 bg-[#FFFDF7] p-6 text-center',
          className
        )}
      >
        <AlertCircle className="h-8 w-8 text-[#B0861C]" />
        <p className="mt-2 font-serif text-sm font-bold text-[#0F3D2E]">
          {record?.unavailableMessage
            ? lang === 'ta'
              ? record.unavailableMessage.ta
              : record.unavailableMessage.en
            : lang === 'ta'
              ? 'கோச்சாரத் தகவல்கள் தற்போது கிடைக்கவில்லை'
              : 'Gochara planetary transit data is currently unavailable.'}
        </p>
      </div>
    );
  }

  // Group 9 Vedic planets by Rasi house (supports multiple planets per house cleanly)
  const planetsByHouse: Record<RasiCode, NavagrahaCode[]> = {
    1: [], 2: [], 3: [], 4: [], 5: [], 6: [],
    7: [], 8: [], 9: [], 10: [], 11: [], 12: [],
  };
  for (const pos of record.positions) {
    planetsByHouse[pos.rasiCode].push(pos.planet);
  }

  const renderCell = (row: number, col: number) => {
    if (row === 1 && col === 1) {
      return (
        <div
          key="gochara-center"
          className="col-span-2 row-span-2 flex flex-col items-center justify-center border border-[#C59B27]/70 bg-gradient-to-br from-[#0F3D2E] via-[#124937] to-[#08241B] p-2 text-center text-[#FDFBF4]"
        >
          <Orbit className="h-4 w-4 text-[#E5C76B] sm:h-5 sm:w-5" />
          <div className="mt-1 font-serif text-[12px] font-extrabold leading-tight text-white sm:text-base">
            {lang === 'ta' ? 'இன்றைய கோச்சாரம்' : 'Daily Gochara'}
          </div>
          <div className="mt-1 rounded-full bg-[#C59B27] px-2 py-0.5 text-[10px] font-extrabold text-[#08241B] sm:text-xs">
            {selectedDateLabel}
          </div>
          <div className="mt-1 text-[10px] font-semibold text-[#E5C76B] sm:text-xs">
            {tamilDateLabel}
          </div>
          <div className="mt-1 text-[9px] text-[#E6F2ED]/80">
            {record.isDemoData
              ? lang === 'ta' ? 'மாதிரி தரவு (DEMO)' : 'Sample Demo Data'
              : record.sourceType === 'PURE_VAKYA_ENGINE'
                ? lang === 'ta' ? 'பாரம்பரிய தமிழ் பஞ்சாங்கம்' : 'Pure Traditional Vakya'
                : lang === 'ta' ? 'திருக்கணிதம் · DE440s' : 'Thirukanitham · DE440s'}
          </div>
        </div>
      );
    }
    if ((row === 1 && col === 2) || (row === 2 && col === 1) || (row === 2 && col === 2)) {
      return null;
    }

    const house = SOUTH_INDIAN_HOUSES.find((h) => h.row === row && h.col === col);
    if (!house) return null;

    const planets = planetsByHouse[house.rasi];
    const hasPlanets = planets.length > 0;
    const isHighlighted = highlightRasi === house.rasi;

    return (
      <div
        key={house.rasi}
        className={cn(
          'flex min-h-[76px] sm:min-h-[96px] flex-col justify-between border border-[#C59B27]/70 p-1 sm:p-1.5 transition-colors',
          isHighlighted
            ? 'bg-[#FBF3DC] ring-2 ring-inset ring-[#D4AF37]'
            : hasPlanets
              ? 'bg-[#FFFDF6]'
              : 'bg-white'
        )}
      >
        {/* Full Tamil / English Rasi Name + Optional Reference Highlight */}
        <div className="flex items-start justify-between gap-0.5">
          <div className="text-[9px] sm:text-[11px] font-bold leading-tight text-[#7A5B0B] break-words">
            {lang === 'ta' ? house.ta : house.en}
          </div>
          {isHighlighted && (
            <span className="shrink-0 rounded bg-[#073623] px-1 py-0.5 text-[7.5px] sm:text-[8.5px] font-extrabold leading-none text-[#F4DA84]">
              {highlightLabel
                ? lang === 'ta'
                  ? highlightLabel.ta
                  : highlightLabel.en
                : lang === 'ta'
                  ? 'சந்திர ராசி'
                  : 'Moon'}
            </span>
          )}
        </div>

        {/* Stacked Full-Name Planet Chips — fits multiple planets cleanly at 360px+ with zero overlap */}
        <div className="mt-1 flex flex-col gap-0.5 sm:flex-row sm:flex-wrap sm:gap-1">
          {planets.map((code) => {
            const pm = PLANET_META[code];
            return (
              <span
                key={code}
                className={cn(
                  'inline-flex items-center gap-1 rounded px-1 py-0.5 text-[9.5px] sm:text-[11px] font-bold leading-tight',
                  pm.pillBg,
                  pm.pillText
                )}
              >
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: pm.dot }}
                  aria-hidden="true"
                />
                <span className="break-words">{lang === 'ta' ? pm.ta : pm.en}</span>
              </span>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className={cn('space-y-3', className)}>
      {/* Traditional South Indian 12-House Square Chart */}
      <div className="mx-auto w-full max-w-[560px] overflow-hidden rounded-xl border-2 border-[#0F3D2E] bg-[#FDFBF4] shadow-sm">
        <div className="grid grid-cols-4">
          {[0, 1, 2, 3].map((row) => [0, 1, 2, 3].map((col) => renderCell(row, col)))}
        </div>
      </div>

      {/* 9-Planet Color & Position Legend (Full Tamil / English Names) */}
      <div className="rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3">
        <div className="mb-2 text-[11px] font-bold text-[#0F3D2E]">
          {record.pendingPlanets && record.pendingPlanets.length > 0
            ? lang === 'ta'
              ? 'சரிபார்க்கப்பட்ட கிரக நிலைகள் (சூரியன், சந்திரன், ராகு, கேது)'
              : 'Verified Planetary Positions (Sun, Moon, Rahu & Ketu)'
            : lang === 'ta'
              ? 'நவக்கிரக கோச்சார நிலை (9 கிரகங்கள்)'
              : 'Nine Vedic Planets Transit Legend'}
        </div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 text-[11px]">
          {PLANET_ORDER.map((code) => {
            const pm = PLANET_META[code];
            const pos = record.positions.find((p) => p.planet === code);
            const house = SOUTH_INDIAN_HOUSES.find((h) => h.rasi === pos?.rasiCode);
            return (
              <div
                key={code}
                className="flex items-center justify-between gap-1.5 rounded-lg border border-[#E6DEC8]/80 bg-white px-2 py-1.5"
              >
                <span className="inline-flex items-center gap-1.5 font-bold text-[#0F3D2E] min-w-0">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: pm.dot }}
                  />
                  <span className="truncate">{lang === 'ta' ? pm.ta : pm.en}</span>
                </span>
                <span className="shrink-0 font-semibold text-[#7A5B0B] tabular-nums">
                  {house ? (lang === 'ta' ? house.ta : house.en) : '—'}
                  {typeof pos?.degreeInRasi === 'number' ? ` ${pos.degreeInRasi.toFixed(1)}°` : ''}
                  {pos?.isRetrograde ? (lang === 'ta' ? ' (வ)' : ' (R)') : ''}
                </span>
              </div>
            );
          })}
        </div>
        {record.pendingPlanets && record.pendingPlanets.length > 0 && (
          <div className="mt-2 rounded-lg border border-[#EAD499] bg-[#FFFDF5] px-2.5 py-1.5 text-[10.5px] font-medium text-[#5C665E]">
            {lang === 'ta'
              ? 'செவ்வாய், புதன், குரு, சுக்கிரன், சனி கிரக நிலைகள் முதன்மை அட்டவணை சரிபார்ப்பில் உள்ளன.'
              : 'Mars, Mercury, Jupiter, Venus & Saturn await primary Appendix III Grahavakya verification.'}
          </div>
        )}
      </div>
    </div>
  );
}
