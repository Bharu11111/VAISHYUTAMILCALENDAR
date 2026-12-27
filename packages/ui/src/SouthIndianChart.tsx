import React, { useState } from 'react';
import { RotateCcw, Sparkles } from 'lucide-react';
import type { BiodataChartStyle, Language, PlanetCode, RasiCode, SouthIndianChartData } from '@mithra/types';
import { cn } from './utils';

// Traditional South Indian 4x4 perimeter mapping (Clockwise from Mesham at Row 0, Col 1)
const SOUTH_INDIAN_GRID: { rasi: RasiCode; row: number; col: number; labelTa: string; labelEn: string }[] = [
  { rasi: 12, row: 0, col: 0, labelTa: 'மீனம்', labelEn: 'Meenam' },
  { rasi: 1, row: 0, col: 1, labelTa: 'மேஷம்', labelEn: 'Mesham' },
  { rasi: 2, row: 0, col: 2, labelTa: 'ரிஷபம்', labelEn: 'Rishabam' },
  { rasi: 3, row: 0, col: 3, labelTa: 'மிதுனம்', labelEn: 'Mithunam' },
  { rasi: 11, row: 1, col: 0, labelTa: 'கும்பம்', labelEn: 'Kumbam' },
  { rasi: 4, row: 1, col: 3, labelTa: 'கடகம்', labelEn: 'Kadagam' },
  { rasi: 10, row: 2, col: 0, labelTa: 'மகரம்', labelEn: 'Magaram' },
  { rasi: 5, row: 2, col: 3, labelTa: 'சிம்மம்', labelEn: 'Simmam' },
  { rasi: 9, row: 3, col: 0, labelTa: 'தனுசு', labelEn: 'Dhanusu' },
  { rasi: 8, row: 3, col: 1, labelTa: 'விருச்சிகம்', labelEn: 'Viruchigam' },
  { rasi: 7, row: 3, col: 2, labelTa: 'துலாம்', labelEn: 'Thulam' },
  { rasi: 6, row: 3, col: 3, labelTa: 'கன்னி', labelEn: 'Kanni' },
];

const PLANET_DISPLAY: Record<PlanetCode, { ta: string; en: string; fullTa: string; fullEn: string }> = {
  LG: { ta: 'லக்', en: 'Asc', fullTa: 'லக்னம்', fullEn: 'Lagnam' },
  SU: { ta: 'சூ', en: 'Su', fullTa: 'சூரியன்', fullEn: 'Sun' },
  MO: { ta: 'சந்', en: 'Mo', fullTa: 'சந்திரன்', fullEn: 'Moon' },
  MA: { ta: 'செ', en: 'Ma', fullTa: 'செவ்வாய்', fullEn: 'Mars' },
  ME: { ta: 'பு', en: 'Me', fullTa: 'புதன்', fullEn: 'Mercury' },
  JU: { ta: 'கு', en: 'Ju', fullTa: 'குரு', fullEn: 'Jupiter' },
  VE: { ta: 'சு', en: 'Ve', fullTa: 'சுக்கிரன்', fullEn: 'Venus' },
  SA: { ta: 'ச', en: 'Sa', fullTa: 'சனி', fullEn: 'Saturn' },
  RA: { ta: 'ரா', en: 'Ra', fullTa: 'ராகு', fullEn: 'Rahu' },
  KE: { ta: 'கே', en: 'Ke', fullTa: 'கேது', fullEn: 'Ketu' },
  MN: { ta: 'மா', en: 'Mn', fullTa: 'மாந்தி', fullEn: 'Mandi' },
};

const ALL_PLANET_CODES: PlanetCode[] = ['LG', 'SU', 'MO', 'MA', 'ME', 'JU', 'VE', 'SA', 'RA', 'KE', 'MN'];

export function SouthIndianChart({
  title,
  subtitle,
  data,
  lang = 'ta',
  editable = false,
  compact = false,
  chartStyle = 'classic',
  retrogradePlanets = [],
  onChange,
  onLoadSample,
  className,
}: {
  title: string;
  subtitle?: string;
  data: SouthIndianChartData;
  lang?: Language;
  editable?: boolean;
  compact?: boolean;
  chartStyle?: BiodataChartStyle;
  retrogradePlanets?: PlanetCode[];
  onChange?: (next: SouthIndianChartData) => void;
  onLoadSample?: () => void;
  className?: string;
}) {
  const [selectedRasi, setSelectedRasi] = useState<RasiCode>(1);

  const outerBorderCls =
    chartStyle === 'royal_gold'
      ? 'border-2 border-[#C59B27] bg-[#FFFDF5]'
      : chartStyle === 'minimal'
        ? 'border border-[#94A3B8] bg-white'
        : 'border-2 border-[#0F3D2E] bg-[#FDFBF4]';
  const cellBorderCls =
    chartStyle === 'royal_gold'
      ? 'border-[#C59B27]'
      : chartStyle === 'minimal'
        ? 'border-[#CBD5E1]'
        : 'border-[#C59B27]/70';
  const centerBgCls =
    chartStyle === 'royal_gold'
      ? 'bg-gradient-to-br from-[#FBF3DC] to-[#F3E2B3]'
      : chartStyle === 'minimal'
        ? 'bg-[#F8FAFC]'
        : 'bg-gradient-to-br from-[#FDFBF4] to-[#F6F0DF]';

  const togglePlanetInHouse = (rasi: RasiCode, planet: PlanetCode) => {
    if (!editable || !onChange) return;
    const currentInHouse = data[rasi] ?? [];
    const existsHere = currentInHouse.includes(planet);

    // Move planet cleanly: each planet occupies at most 1 house in a chart
    const next: SouthIndianChartData = { ...data };
    for (let r = 1 as RasiCode; r <= 12; r = (r + 1) as RasiCode) {
      next[r] = (data[r] ?? []).filter((p) => p !== planet);
    }
    if (!existsHere) {
      next[rasi] = [...next[rasi], planet];
    }
    onChange(next);
  };

  const clearChart = () => {
    if (!editable || !onChange) return;
    onChange({
      1: [], 2: [], 3: [], 4: [], 5: [], 6: [],
      7: [], 8: [], 9: [], 10: [], 11: [], 12: [],
    });
  };

  const renderCell = (row: number, col: number) => {
    // Center 2x2 area (rows 1..2, cols 1..2)
    if (row === 1 && col === 1) {
      return (
        <div
          key="center"
          className={cn(
            'col-span-2 row-span-2 flex flex-col items-center justify-center border p-2 text-center',
            cellBorderCls,
            centerBgCls
          )}
        >
          <span className={cn('font-serif font-bold text-[#0F3D2E]', compact ? 'text-xs' : 'text-sm sm:text-base')}>
            {title}
          </span>
          {subtitle && (
            <span className={cn('mt-0.5 text-[#7A5B0B]', compact ? 'text-[9px]' : 'text-[11px]')}>
              {subtitle}
            </span>
          )}
          {editable && (
            <span className="mt-1.5 rounded-full bg-[#0F3D2E]/10 px-2 py-0.5 text-[10px] font-semibold text-[#0F3D2E]">
              {lang === 'ta' ? 'கட்டத்தைத் தொட்டு கிரகம் சேர்க்கவும்' : 'Tap a house to place planets'}
            </span>
          )}
        </div>
      );
    }
    if ((row === 1 && col === 2) || (row === 2 && col === 1) || (row === 2 && col === 2)) {
      return null;
    }

    const cell = SOUTH_INDIAN_GRID.find((c) => c.row === row && c.col === col);
    if (!cell) return null;

    const planets = data[cell.rasi] ?? [];
    const hasLagnam = planets.includes('LG');
    const isSelected = editable && selectedRasi === cell.rasi;

    return (
      <button
        key={cell.rasi}
        type="button"
        disabled={!editable}
        onClick={() => editable && setSelectedRasi(cell.rasi)}
        className={cn(
          'relative flex flex-col justify-between border p-1.5 text-left transition-colors',
          cellBorderCls,
          compact ? 'min-h-[46px]' : 'min-h-[68px] sm:min-h-[78px]',
          editable ? 'cursor-pointer hover:bg-[#FBF3DC]/60' : 'cursor-default',
          isSelected ? 'bg-[#FBF3DC] ring-2 ring-inset ring-[#0F3D2E]' : 'bg-white'
        )}
      >
        {/* Traditional diagonal Lagnam lines in top-left corner */}
        {hasLagnam && (
          <svg
            className="pointer-events-none absolute left-0 top-0 h-5 w-5 text-[#B91C1C]"
            viewBox="0 0 20 20"
            aria-hidden="true"
          >
            <line x1="0" y1="14" x2="14" y2="0" stroke="currentColor" strokeWidth="1.4" />
            <line x1="0" y1="19" x2="19" y2="0" stroke="currentColor" strokeWidth="1.4" />
          </svg>
        )}

        <span
          className={cn(
            'block truncate font-medium text-[#7A6F58]',
            compact ? 'text-[8px]' : 'text-[10px]',
            hasLagnam && 'pl-3'
          )}
        >
          {lang === 'ta' ? cell.labelTa : cell.labelEn}
        </span>

        <div className="mt-1 flex flex-wrap gap-1">
          {planets.map((p) => {
            const isRetro = retrogradePlanets.includes(p) && p !== 'RA' && p !== 'KE' && p !== 'LG' && p !== 'SU' && p !== 'MO';
            return (
              <span
                key={p}
                className={cn(
                  'rounded px-1 py-0.5 font-bold leading-none',
                  compact ? 'text-[9px]' : 'text-[11px]',
                  p === 'LG'
                    ? 'bg-[#B91C1C] text-white'
                    : chartStyle === 'royal_gold'
                      ? 'bg-[#FBF3DC] text-[#5C4408] border border-[#C59B27]/50'
                      : 'bg-[#0F3D2E]/10 text-[#0F3D2E]'
                )}
              >
                {lang === 'ta' ? PLANET_DISPLAY[p].ta : PLANET_DISPLAY[p].en}
                {isRetro ? (lang === 'ta' ? '(வ)' : '(R)') : ''}
              </span>
            );
          })}
        </div>
      </button>
    );
  };

  const selectedCellInfo = SOUTH_INDIAN_GRID.find((c) => c.rasi === selectedRasi);

  return (
    <div className={cn('space-y-3', className)}>
      <div className={cn('overflow-hidden rounded-xl shadow-xs', outerBorderCls)}>
        <div className="grid grid-cols-4">
          {[0, 1, 2, 3].map((row) => [0, 1, 2, 3].map((col) => renderCell(row, col)))}
        </div>
      </div>

      {editable && (
        <div className="rounded-xl border border-[#C59B27]/40 bg-[#FDFBF4] p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-[#0F3D2E]">
              {lang === 'ta'
                ? `தேர்ந்தெடுத்த வீடு: ${selectedCellInfo?.labelTa}`
                : `Selected House: ${selectedCellInfo?.labelEn}`}
            </div>
            <div className="flex items-center gap-2">
              {onLoadSample && (
                <button
                  type="button"
                  onClick={onLoadSample}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#C59B27]/50 bg-[#FBF3DC] px-2.5 py-1 text-[11px] font-semibold text-[#7A5B0B] hover:bg-[#F5E7BC]"
                >
                  <Sparkles className="h-3 w-3" />
                  {lang === 'ta' ? 'மாதிரி நிரப்பு' : 'Load Demo'}
                </button>
              )}
              <button
                type="button"
                onClick={clearChart}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#5C665E] hover:bg-[#F3EFE2]"
              >
                <RotateCcw className="h-3 w-3" />
                {lang === 'ta' ? 'அழி' : 'Clear'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
            {ALL_PLANET_CODES.map((code) => {
              const isInSelected = (data[selectedRasi] ?? []).includes(code);
              const assignedHouse = (Object.entries(data) as [string, PlanetCode[]][]).find(([, list]) =>
                list.includes(code)
              )?.[0];
              const isElsewhere = assignedHouse && Number(assignedHouse) !== selectedRasi;

              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => togglePlanetInHouse(selectedRasi, code)}
                  className={cn(
                    'flex items-center justify-between rounded-lg border px-2 py-1.5 text-left text-xs font-medium transition',
                    isInSelected
                      ? 'border-[#0F3D2E] bg-[#0F3D2E] text-[#FDFBF4]'
                      : isElsewhere
                        ? 'border-[#C59B27]/50 bg-[#FBF3DC]/70 text-[#5C4408] hover:border-[#0F3D2E]'
                        : 'border-[#E6DEC8] bg-white text-[#24322A] hover:border-[#0F3D2E]'
                  )}
                >
                  <span className="font-bold">
                    {lang === 'ta' ? PLANET_DISPLAY[code].ta : PLANET_DISPLAY[code].en}
                  </span>
                  <span className="truncate pl-1 text-[10px] opacity-80">
                    {lang === 'ta' ? PLANET_DISPLAY[code].fullTa : PLANET_DISPLAY[code].fullEn}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] text-[#6B726C]">
            {lang === 'ta'
              ? 'குறிப்பு: சுயவிவர ஜாதக கட்டங்கள் தானாக கணிக்கப்படாது — உங்கள் ஜாதக நோட்டின்படி கிரகங்களை நேரடியாகத் தேர்வு செய்யவும்.'
              : 'Manual Entry: Charts are never auto-calculated for Matrimonial Biodata — place each planet directly from your family horoscope.'}
          </p>
        </div>
      )}
    </div>
  );
}
