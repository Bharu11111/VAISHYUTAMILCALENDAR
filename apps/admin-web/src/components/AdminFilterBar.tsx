import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Filter,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  DATE_PRESET_OPTIONS,
  resolveIstDateRange,
} from '@mithra/shared-utils';
import type { DateFilterPreset, DateFilterValue, ResolvedDateRange } from '@mithra/shared-utils';
import { MithraButton, MithraCard, PillBadge } from '@mithra/ui';

export interface ActiveFilterChip {
  key: string;
  label: string;
  onRemove?: () => void;
}

export function AdminFilterBar({
  dateValue,
  onDateChange,
  allowAllDates = true,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search...',
  children,
  onApply,
  onReset,
  activeChips = [],
  totalCount,
  filteredCount,
}: {
  dateValue: DateFilterValue;
  onDateChange: (next: DateFilterValue) => void;
  allowAllDates?: boolean;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  children?: React.ReactNode;
  onApply: () => void;
  onReset: () => void;
  activeChips?: ActiveFilterChip[];
  totalCount?: number;
  filteredCount?: number;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const resolved: ResolvedDateRange = resolveIstDateRange(dateValue);

  const dateOptions = allowAllDates
    ? [{ value: 'all' as DateFilterPreset, label: 'All Dates' }, ...DATE_PRESET_OPTIONS]
    : DATE_PRESET_OPTIONS;

  const filterControls = (
    <div className="space-y-3 text-xs">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
        {/* Global IST Date Filter Dropdown */}
        <div className="space-y-1">
          <label className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-[#5C665E]">
            <Calendar className="h-3 w-3 text-[#C59B27]" />
            Date Range (IST)
          </label>
          <select
            value={dateValue.preset}
            onChange={(e) => {
              const preset = e.target.value as DateFilterPreset;
              onDateChange({
                preset,
                from: preset === 'custom' ? dateValue.from || resolved.from || '' : undefined,
                to: preset === 'custom' ? dateValue.to || resolved.to || '' : undefined,
              });
            }}
            className="w-full rounded-xl border border-[#C59B27]/60 bg-white px-2.5 py-2 text-xs font-semibold text-[#0F3D2E] outline-none focus:border-[#0F3D2E]"
            aria-label="Global Date Filter"
          >
            {dateOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Custom From / To Date Pickers */}
        {dateValue.preset === 'custom' && (
          <>
            <div className="space-y-1">
              <label className="block text-[10px] font-bold uppercase tracking-wide text-[#5C665E]">
                From Date (IST)
              </label>
              <input
                type="date"
                value={dateValue.from ?? ''}
                onChange={(e) => onDateChange({ ...dateValue, from: e.target.value })}
                className="w-full rounded-xl border border-[#DED6C1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F3D2E]"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[10px] font-bold uppercase tracking-wide text-[#5C665E]">
                To Date (IST)
              </label>
              <input
                type="date"
                value={dateValue.to ?? ''}
                onChange={(e) => onDateChange({ ...dateValue, to: e.target.value })}
                className="w-full rounded-xl border border-[#DED6C1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F3D2E]"
              />
            </div>
          </>
        )}

        {/* Optional Search Input */}
        {onSearchChange && (
          <div className="space-y-1">
            <label className="block text-[10px] font-bold uppercase tracking-wide text-[#5C665E]">
              Search
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#7A6F58]" />
              <input
                value={searchValue ?? ''}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full rounded-xl border border-[#DED6C1] bg-white py-2 pl-8 pr-2.5 text-xs outline-none focus:border-[#0F3D2E]"
              />
            </div>
          </div>
        )}

        {/* Module-specific additional filter dropdowns */}
        {children}
      </div>

      {/* Action Footer: Resolved IST Date Range + Record Count + Apply / Reset */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6DEC8] pt-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <PillBadge tone="gold">
            <Calendar className="h-3 w-3" />
            {resolved.label} · Asia/Kolkata
          </PillBadge>
          {typeof filteredCount === 'number' && (
            <span className="text-[11px] font-semibold text-[#4A564E] tabular-nums">
              Showing <b className="text-[#0F3D2E]">{filteredCount}</b>
              {typeof totalCount === 'number' ? ` of ${totalCount}` : ''} records
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <MithraButton
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              onReset();
              setMobileOpen(false);
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </MithraButton>
          <MithraButton
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              onApply();
              setMobileOpen(false);
            }}
          >
            <Filter className="h-3.5 w-3.5" /> Apply Filters
          </MithraButton>
        </div>
      </div>

      {/* Active Filter Indicator Chips */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[10px] font-bold uppercase text-[#6A746D]">Active:</span>
          {activeChips.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1 rounded-full border border-[#0F3D2E]/25 bg-[#E6F2ED] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F3D2E]"
            >
              <span>{chip.label}</span>
              {chip.onRemove && (
                <button
                  type="button"
                  onClick={chip.onRemove}
                  className="ml-0.5 rounded-full hover:bg-[#0F3D2E]/10"
                  aria-label={`Clear ${chip.label}`}
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-2">
      {/* Mobile Compact Filter Trigger */}
      <div className="flex items-center justify-between gap-2 md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl border border-[#0F3D2E] bg-white px-3.5 py-2 text-xs font-bold text-[#0F3D2E] shadow-xs"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#C59B27]" />
          <span>Filters {activeChips.length > 0 ? `(${activeChips.length})` : ''}</span>
        </button>
        {typeof filteredCount === 'number' && (
          <span className="text-xs font-semibold text-[#5C665E] tabular-nums">
            {filteredCount} records · {resolved.preset.replace('_', ' ')}
          </span>
        )}
      </div>

      {/* Mobile Collapsible Panel */}
      {mobileOpen && (
        <MithraCard className="border-[#C59B27]/50 bg-[#FFFDF7] p-3.5 md:hidden">
          {filterControls}
        </MithraCard>
      )}

      {/* Desktop Always-Visible Filter Bar Above Data Table */}
      <MithraCard className="hidden border-[#C59B27]/40 bg-[#FFFDF7] p-4 md:block">
        {filterControls}
      </MithraCard>
    </div>
  );
}

export function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="space-y-1">
      <label className="block text-[10px] font-bold uppercase tracking-wide text-[#5C665E]">
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-[#DED6C1] bg-white px-2.5 py-2 text-xs font-medium text-[#1C2A24] outline-none focus:border-[#0F3D2E]"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function SortableTh({
  label,
  column,
  sortBy,
  sortDir,
  onSort,
  align = 'left',
}: {
  label: string;
  column: string;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  onSort: (col: string) => void;
  align?: 'left' | 'right';
}) {
  const active = sortBy === column;
  return (
    <th className={`p-2.5 ${align === 'right' ? 'text-right' : 'text-left'}`}>
      <button
        type="button"
        onClick={() => onSort(column)}
        className={`inline-flex items-center gap-1 font-bold hover:text-[#7A5B0B] ${
          active ? 'text-[#0F3D2E]' : 'text-[#4A564E]'
        }`}
      >
        <span>{label}</span>
        {active ? (
          sortDir === 'asc' ? (
            <ArrowUp className="h-3 w-3 text-[#C59B27]" />
          ) : (
            <ArrowDown className="h-3 w-3 text-[#C59B27]" />
          )
        ) : (
          <ArrowUpDown className="h-3 w-3 opacity-45" />
        )}
      </button>
    </th>
  );
}

export function TablePaginationBar({
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
}: {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (next: number) => void;
  onPageSizeChange: (next: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6DEC8] pt-3 text-xs text-[#4A564E]">
      <div className="flex items-center gap-2">
        <span>Rows per page:</span>
        <select
          value={pageSize}
          onChange={(e) => {
            onPageSizeChange(Number(e.target.value));
            onPageChange(1);
          }}
          className="rounded-lg border border-[#DED6C1] bg-white px-2 py-1 text-xs font-bold text-[#0F3D2E]"
        >
          {[5, 10, 25, 50].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <span className="tabular-nums">
          Page <b>{safePage}</b> of <b>{totalPages}</b> ({totalItems} total)
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-[#DED6C1] bg-white px-2.5 py-1 font-semibold text-[#0F3D2E] hover:bg-[#FBF3DC] disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" /> Prev
        </button>
        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-[#DED6C1] bg-white px-2.5 py-1 font-semibold text-[#0F3D2E] hover:bg-[#FBF3DC] disabled:opacity-40"
        >
          Next <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function TableLoadingSkeleton({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="animate-pulse space-y-2 py-2" aria-label="Loading filtered records">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="grid gap-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: cols }).map((__, c) => (
            <div key={c} className="h-7 rounded-lg bg-[#F3EFE2]" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function TableEmptyState({
  title = 'No matching records found',
  description = 'Try adjusting your IST date range or clearing one of the active filters.',
  onReset,
}: {
  title?: string;
  description?: string;
  onReset?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#C59B27]/50 bg-[#FFFDF7] p-8 text-center">
      <Filter className="h-7 w-7 text-[#C59B27]" />
      <div className="mt-2 font-serif text-sm font-bold text-[#0F3D2E]">{title}</div>
      <p className="mt-1 max-w-md text-xs text-[#5C665E]">{description}</p>
      {onReset && (
        <MithraButton variant="outline" size="sm" className="mt-3" onClick={onReset}>
          <RotateCcw className="h-3.5 w-3.5" /> Reset Filters
        </MithraButton>
      )}
    </div>
  );
}
