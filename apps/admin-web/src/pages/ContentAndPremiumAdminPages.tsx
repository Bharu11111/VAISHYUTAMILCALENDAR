import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Crown,
  FileText,
  RefreshCw,
  Save,
  Upload,
} from 'lucide-react';
import {
  DEMO_BIODATA_DRAFT,
  isTimestampInIstRange,
  RASIS,
  resolveIstDateRange,
  SAMPLE_NAVAMSA_CHART,
  SAMPLE_RASI_CHART,
} from '@mithra/shared-utils';
import type { DateFilterValue } from '@mithra/shared-utils';
import { DeityEmblem, MithraButton, MithraCard, PillBadge, SectionTitle, SouthIndianChart } from '@mithra/ui';
import type { HoroscopeEntry } from '@mithra/types';
import {
  AdminFilterBar,
  FilterSelect,
  TableEmptyState,
  TablePaginationBar,
} from '../components/AdminFilterBar';
import { useAdminStore } from '../store/useAdminStore';

// ============================================================================
// MODULE 6: RASI PALAN / HOROSCOPE MANAGEMENT (Date, Month, Year, 12 Tamil Rasis, Published/Draft)
// ============================================================================
export function HoroscopeAdminPage() {
  const { horoscopes, updateHoroscope } = useAdminStore();

  const [draftDate, setDraftDate] = useState<DateFilterValue>({ preset: 'all' });
  const [appliedDate, setAppliedDate] = useState<DateFilterValue>({ preset: 'all' });
  const [draftRasi, setDraftRasi] = useState('ALL');
  const [rasiFilter, setRasiFilter] = useState('ALL');
  const [draftPeriod, setDraftPeriod] = useState('daily');
  const [periodFilter, setPeriodFilter] = useState('daily');
  const [draftStatus, setDraftStatus] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [draftMonth, setDraftMonth] = useState('ALL');
  const [monthFilter, setMonthFilter] = useState('ALL');
  const [draftYear, setDraftYear] = useState('ALL');
  const [yearFilter, setYearFilter] = useState('ALL');
  const [draftSearch, setDraftSearch] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);

  const [editing, setEditing] = useState<HoroscopeEntry | null>(horoscopes[0]);
  const [genTa, setGenTa] = useState(horoscopes[0].general.ta);
  const [genEn, setGenEn] = useState(horoscopes[0].general.en);
  const [luckyNo, setLuckyNo] = useState(horoscopes[0].luckyNumber);
  const [remedyTa, setRemedyTa] = useState(horoscopes[0].remedy.ta);

  const range = useMemo(() => resolveIstDateRange(appliedDate), [appliedDate]);

  const filtered = useMemo(() => {
    return horoscopes
      .filter((h) => isTimestampInIstRange(h.updatedAt, range))
      .filter((h) => periodFilter === 'ALL' || h.period === periodFilter)
      .filter((h) => rasiFilter === 'ALL' || String(h.rasiCode) === rasiFilter)
      .filter((h) => statusFilter === 'ALL' || h.status === statusFilter)
      .filter((h) => yearFilter === 'ALL' || h.updatedAt.startsWith(yearFilter) || h.periodLabel.en.includes(yearFilter))
      .filter((h) => monthFilter === 'ALL' || h.updatedAt.slice(5, 7) === monthFilter.padStart(2, '0'))
      .filter(
        (h) =>
          !search.trim() ||
          h.general.ta.includes(search) ||
          h.general.en.toLowerCase().includes(search.toLowerCase())
      );
  }, [horoscopes, range, periodFilter, rasiFilter, statusFilter, yearFilter, monthFilter, search]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openEditor = (h: HoroscopeEntry) => {
    setEditing(h);
    setGenTa(h.general.ta);
    setGenEn(h.general.en);
    setLuckyNo(h.luckyNumber);
    setRemedyTa(h.remedy.ta);
  };

  const resetFilters = () => {
    setDraftDate({ preset: 'all' });
    setAppliedDate({ preset: 'all' });
    setDraftRasi('ALL');
    setRasiFilter('ALL');
    setDraftPeriod('daily');
    setPeriodFilter('daily');
    setDraftStatus('ALL');
    setStatusFilter('ALL');
    setDraftMonth('ALL');
    setMonthFilter('ALL');
    setDraftYear('ALL');
    setYearFilter('ALL');
    setDraftSearch('');
    setSearch('');
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="6. Rasi Palan (Horoscope) Management"
        subtitle="Filter by Date, Month, Year, 12 Tamil Rasis (மேஷம் – மீனம்), Period & Published/Draft status"
      />

      <AdminFilterBar
        dateValue={draftDate}
        onDateChange={setDraftDate}
        searchValue={draftSearch}
        onSearchChange={setDraftSearch}
        searchPlaceholder="Search Tamil / English text..."
        onApply={() => {
          setAppliedDate(draftDate);
          setRasiFilter(draftRasi);
          setPeriodFilter(draftPeriod);
          setStatusFilter(draftStatus);
          setMonthFilter(draftMonth);
          setYearFilter(draftYear);
          setSearch(draftSearch);
          setPage(1);
        }}
        onReset={resetFilters}
        activeChips={[
          ...(appliedDate.preset !== 'all' ? [{ key: 'd', label: range.label }] : []),
          ...(rasiFilter !== 'ALL' ? [{ key: 'r', label: `Rasi: ${RASIS.find((x) => String(x.code) === rasiFilter)?.name.ta}` }] : []),
          ...(periodFilter !== 'ALL' ? [{ key: 'p', label: `Period: ${periodFilter}` }] : []),
          ...(statusFilter !== 'ALL' ? [{ key: 's', label: `Status: ${statusFilter}` }] : []),
          ...(yearFilter !== 'ALL' ? [{ key: 'y', label: `Year: ${yearFilter}` }] : []),
          ...(monthFilter !== 'ALL' ? [{ key: 'm', label: `Month: ${monthFilter}` }] : []),
          ...(search ? [{ key: 'q', label: `Search: ${search}` }] : []),
        ]}
        totalCount={horoscopes.length}
        filteredCount={filtered.length}
      >
        <FilterSelect
          label="Rasi (ராசி)"
          value={draftRasi}
          onChange={setDraftRasi}
          options={[
            { value: 'ALL', label: 'அனைத்து 12 ராசிகள் (All)' },
            ...RASIS.map((r) => ({ value: String(r.code), label: `${r.name.ta} (${r.name.en})` })),
          ]}
        />
        <FilterSelect
          label="Period"
          value={draftPeriod}
          onChange={setDraftPeriod}
          options={[
            { value: 'ALL', label: 'All Periods' },
            { value: 'daily', label: 'Daily' },
            { value: 'weekly', label: 'Weekly' },
            { value: 'monthly', label: 'Monthly' },
            { value: 'yearly', label: 'Yearly' },
          ]}
        />
        <FilterSelect
          label="Status"
          value={draftStatus}
          onChange={setDraftStatus}
          options={[
            { value: 'ALL', label: 'All Statuses' },
            { value: 'PUBLISHED', label: 'Published' },
            { value: 'DRAFT', label: 'Draft' },
          ]}
        />
        <FilterSelect
          label="Year"
          value={draftYear}
          onChange={setDraftYear}
          options={[
            { value: 'ALL', label: 'All Years' },
            { value: '2026', label: '2026' },
            { value: '2027', label: '2027' },
            { value: '2028', label: '2028' },
          ]}
        />
        <FilterSelect
          label="Month"
          value={draftMonth}
          onChange={setDraftMonth}
          options={[
            { value: 'ALL', label: 'All Months' },
            ...Array.from({ length: 12 }).map((_, i) => ({
              value: String(i + 1),
              label: new Date(2027, i, 1).toLocaleString('en-US', { month: 'long' }),
            })),
          ]}
        />
      </AdminFilterBar>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <MithraCard className="p-3 lg:col-span-5 space-y-2">
          {paged.length === 0 ? (
            <TableEmptyState onReset={resetFilters} />
          ) : (
            <>
              <div className="space-y-1">
                {paged.map((entry) => {
                  const r = RASIS.find((x) => x.code === entry.rasiCode)!;
                  const active = editing?.id === entry.id;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => openEditor(entry)}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition ${
                        active ? 'bg-[#0F3D2E] text-[#FBF3DC] font-bold' : 'hover:bg-[#FDFBF4]'
                      }`}
                    >
                      <span>
                        {r.symbol} {r.name.ta} · <span className="uppercase text-[10px] opacity-80">{entry.period}</span>
                      </span>
                      <PillBadge tone={entry.status === 'PUBLISHED' ? 'green' : 'gold'}>{entry.status}</PillBadge>
                    </button>
                  );
                })}
              </div>
              <TablePaginationBar
                page={page}
                pageSize={pageSize}
                totalItems={filtered.length}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
            </>
          )}
        </MithraCard>

        {editing && (
          <MithraCard className="p-5 lg:col-span-7 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-base font-bold text-[#0F3D2E]">
                Editing: {RASIS.find((r) => r.code === editing.rasiCode)?.name.ta} ({RASIS.find((r) => r.code === editing.rasiCode)?.name.en}) · {editing.period.toUpperCase()}
              </h3>
              <PillBadge tone={editing.status === 'PUBLISHED' ? 'green' : 'gold'}>{editing.status}</PillBadge>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#0F3D2E]">General Prediction (Tamil)</label>
              <textarea rows={3} value={genTa} onChange={(e) => setGenTa(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] p-2.5" />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#0F3D2E]">General Prediction (English)</label>
              <textarea rows={3} value={genEn} onChange={(e) => setGenEn(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] p-2.5" />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-[#0F3D2E]">Lucky Number</label>
                <input value={luckyNo} onChange={(e) => setLuckyNo(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#0F3D2E]">Remedy (Tamil)</label>
                <input value={remedyTa} onChange={(e) => setRemedyTa(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <MithraButton
                variant="outline"
                onClick={() =>
                  updateHoroscope(editing.id, {
                    general: { ta: genTa, en: genEn },
                    luckyNumber: luckyNo,
                    remedy: { ...editing.remedy, ta: remedyTa },
                    status: 'DRAFT',
                  })
                }
              >
                Save as Draft
              </MithraButton>
              <MithraButton
                variant="gold"
                onClick={() =>
                  updateHoroscope(editing.id, {
                    general: { ta: genTa, en: genEn },
                    luckyNumber: luckyNo,
                    remedy: { ...editing.remedy, ta: remedyTa },
                    status: 'PUBLISHED',
                  })
                }
              >
                <Save className="h-4 w-4" /> Save & Publish
              </MithraButton>
            </div>
          </MithraCard>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// MODULE 7: DAILY HOROSCOPE SUBSCRIPTION (With Global IST Subscription Date Filter)
// ============================================================================
export function SubscriptionAdminPage() {
  const {
    subscriptionPlan,
    subscribers,
    generationBatches,
    updateSubscriptionPlan,
    approveDailyBatch,
    retryDailyBatch,
  } = useAdminStore();

  const [price, setPrice] = useState(String(subscriptionPlan.priceInr));
  const [duration, setDuration] = useState(String(subscriptionPlan.durationDays));
  const [genTime, setGenTime] = useState(subscriptionPlan.generationTimeIst);
  const [valTime, setValTime] = useState(subscriptionPlan.validationTimeIst);
  const [pushTime, setPushTime] = useState(subscriptionPlan.notificationTimeIst);

  // Subscriber filters
  const [draftDate, setDraftDate] = useState<DateFilterValue>({ preset: 'all' });
  const [appliedDate, setAppliedDate] = useState<DateFilterValue>({ preset: 'all' });
  const [draftStatus, setDraftStatus] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [draftPlan, setDraftPlan] = useState('ALL');
  const [planFilter, setPlanFilter] = useState('ALL');
  const [draftSearch, setDraftSearch] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const range = useMemo(() => resolveIstDateRange(appliedDate), [appliedDate]);

  const filteredSubs = useMemo(() => {
    return subscribers
      .filter((s) => isTimestampInIstRange(s.startDate, range))
      .filter((s) => statusFilter === 'ALL' || s.status === statusFilter)
      .filter((s) => planFilter === 'ALL' || s.planId === planFilter)
      .filter(
        (s) =>
          !search.trim() ||
          s.userName.toLowerCase().includes(search.toLowerCase()) ||
          s.mobile.includes(search) ||
          s.paymentId.toLowerCase().includes(search.toLowerCase())
      );
  }, [subscribers, range, statusFilter, planFilter, search]);

  const pagedSubs = filteredSubs.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-5">
      <SectionTitle
        title="7. Daily Horoscope Subscription Controls"
        subtitle="Commercial pricing (initial ₹30/30d), 10 PM / 11 PM / 12 AM IST schedule, batch approval & filtered subscriber cohort"
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <MithraCard className="p-5 lg:col-span-5 space-y-3 text-xs">
          <h3 className="font-serif text-base font-bold text-[#0F3D2E] flex items-center gap-2">
            <Crown className="h-4 w-4 text-[#C59B27]" /> Plan & Schedule Settings
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold">Price (INR)</label>
              <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] px-3 py-2 font-bold" />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Duration (Days)</label>
              <input type="number" value={duration} onChange={(e) => setDuration(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] px-3 py-2 font-bold" />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Pre-Gen (IST)</label>
              <input value={genTime} onChange={(e) => setGenTime(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Validation (IST)</label>
              <input value={valTime} onChange={(e) => setValTime(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-semibold">Midnight Push Target (IST)</label>
            <input value={pushTime} onChange={(e) => setPushTime(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
          </div>
          <MithraButton
            variant="primary"
            className="w-full"
            onClick={() =>
              updateSubscriptionPlan({
                priceInr: Number(price) || 30,
                durationDays: Number(duration) || 30,
                generationTimeIst: genTime,
                validationTimeIst: valTime,
                notificationTimeIst: pushTime,
              })
            }
          >
            Save Commercial Settings
          </MithraButton>
        </MithraCard>

        <MithraCard className="p-5 lg:col-span-7 space-y-3 text-xs">
          <h3 className="font-serif text-base font-bold text-[#0F3D2E] flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#C59B27]" /> Daily Batch Queue & Delivery Logs
          </h3>
          {generationBatches.map((b) => (
            <div key={b.id} className="rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#0F3D2E]">Target Date: {b.targetDate}</span>
                <PillBadge tone={b.status === 'DELIVERED' || b.status === 'APPROVED' ? 'green' : 'gold'}>
                  {b.status}
                </PillBadge>
              </div>
              <div className="text-[11px] text-[#5C665E]">
                Gen: {b.generatedAt} | Val: {b.validatedAt ?? 'Pending'} | Delivered: {b.deliveredCount}/{b.subscribersTargeted} (Failed: {b.failedCount})
              </div>
              <div className="flex gap-2">
                {b.status !== 'DELIVERED' && b.status !== 'APPROVED' && (
                  <MithraButton variant="gold" size="sm" onClick={() => approveDailyBatch(b.id)}>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve for 12:00 AM Push
                  </MithraButton>
                )}
                <MithraButton variant="outline" size="sm" onClick={() => retryDailyBatch(b.id)}>
                  <RefreshCw className="h-3.5 w-3.5" /> Safe Retry
                </MithraButton>
              </div>
            </div>
          ))}
        </MithraCard>
      </div>

      {/* Filtered Subscribers Directory */}
      <AdminFilterBar
        dateValue={draftDate}
        onDateChange={setDraftDate}
        searchValue={draftSearch}
        onSearchChange={setDraftSearch}
        searchPlaceholder="Subscriber name, mobile, payment ID..."
        onApply={() => {
          setAppliedDate(draftDate);
          setStatusFilter(draftStatus);
          setPlanFilter(draftPlan);
          setSearch(draftSearch);
          setPage(1);
        }}
        onReset={() => {
          setDraftDate({ preset: 'all' });
          setAppliedDate({ preset: 'all' });
          setDraftStatus('ALL');
          setStatusFilter('ALL');
          setDraftPlan('ALL');
          setPlanFilter('ALL');
          setDraftSearch('');
          setSearch('');
          setPage(1);
        }}
        totalCount={subscribers.length}
        filteredCount={filteredSubs.length}
      >
        <FilterSelect
          label="Subscription Plan"
          value={draftPlan}
          onChange={setDraftPlan}
          options={[
            { value: 'ALL', label: 'All Plans' },
            { value: 'plan-daily-horoscope-30', label: `Daily Horoscope (₹${subscriptionPlan.priceInr} / ${subscriptionPlan.durationDays}d)` },
          ]}
        />
        <FilterSelect
          label="Status"
          value={draftStatus}
          onChange={setDraftStatus}
          options={[
            { value: 'ALL', label: 'All Statuses' },
            { value: 'ACTIVE', label: 'Active' },
            { value: 'EXPIRED', label: 'Expired' },
            { value: 'CANCELLED', label: 'Cancelled' },
          ]}
        />
      </AdminFilterBar>

      <MithraCard className="p-4 text-xs space-y-3">
        {pagedSubs.length === 0 ? (
          <TableEmptyState />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4]">
                  <tr>
                    <th className="p-2">Subscriber</th>
                    <th className="p-2">Mobile</th>
                    <th className="p-2">Paid</th>
                    <th className="p-2">Subscription Date → Expiry</th>
                    <th className="p-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E9D6]">
                  {pagedSubs.map((s) => (
                    <tr key={s.id}>
                      <td className="p-2 font-bold text-[#0F3D2E]">{s.userName}</td>
                      <td className="p-2 tabular-nums">{s.mobile}</td>
                      <td className="p-2 font-bold">₹{s.pricePaidInr}</td>
                      <td className="p-2 tabular-nums">{s.startDate} → {s.endDate}</td>
                      <td className="p-2">
                        <PillBadge tone={s.status === 'ACTIVE' ? 'green' : 'red'}>{s.status}</PillBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TablePaginationBar
              page={page}
              pageSize={pageSize}
              totalItems={filteredSubs.length}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </>
        )}
      </MithraCard>
    </div>
  );
}

// ============================================================================
// MODULE 8: BIODATA PDF MANAGEMENT (Header Deity Image, Title, Colours, Fields, Price)
// ============================================================================
export function BiodataAdminPage() {
  const {
    biodataTemplate,
    updateBiodataTemplate,
    toggleBiodataField,
    hydrateBiodataTemplateFromBackend,
    saveBiodataTemplateToBackend,
    showToast,
  } = useAdminStore();
  const [previewLang, setPreviewLang] = useState<'ta' | 'en'>('ta');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void hydrateBiodataTemplateFromBackend();
  }, [hydrateBiodataTemplateFromBackend]);

  const handleExplicitSave = async () => {
    setSaving(true);
    try {
      await saveBiodataTemplateToBackend();
    } finally {
      setSaving(false);
    }
  };

  const horoscopeCfg = {
    autoJathagamEnabled: true,
    showRasiChart: true,
    showNavamsaChart: true,
    showDashaBhukti: true,
    showPlanetaryDetails: true,
    chartStyle: 'classic' as const,
    labelLanguage: 'auto' as const,
    ...(biodataTemplate.horoscopeConfig ?? {}),
  };

  const updateHoroscopeCfg = (patch: Partial<typeof horoscopeCfg>) => {
    updateBiodataTemplate({
      horoscopeConfig: { ...horoscopeCfg, ...patch },
    });
  };

  const effectivePreviewLang =
    horoscopeCfg.labelLanguage === 'auto' ? previewLang : horoscopeCfg.labelLanguage;

  const handleDeityUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      updateBiodataTemplate({ deityImagePreset: 'custom', deityImageCustomUrl: String(reader.result) });
      showToast('Custom Header Deity image updated & synced!');
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle
          title="8. Matrimonial Biodata PDF Management"
          subtitle="Configure Header Deity image, Tamil/English titles, colours, pricing, mandatory/optional fields & live 1-page preview — synced directly to public /premium/biodata"
        />
        <div className="flex items-center gap-2">
          <PillBadge tone="green">Public Route: /premium/biodata</PillBadge>
          <MithraButton size="sm" disabled={saving} onClick={() => void handleExplicitSave()}>
            <Save className="h-3.5 w-3.5" /> {saving ? 'Saving…' : 'Save & Sync Template'}
          </MithraButton>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <MithraCard className="p-5 xl:col-span-6 space-y-4 text-xs">
          <h3 className="font-serif text-base font-bold text-[#0F3D2E] flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#C59B27]" /> Header Branding & Commercial Controls
          </h3>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold">PDF Generation Price (INR)</label>
              <input
                type="number"
                value={biodataTemplate.priceInr}
                onChange={(e) => updateBiodataTemplate({ priceInr: Number(e.target.value) || 10 })}
                className="w-full rounded-xl border border-[#DED6C1] px-3 py-2 font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Deity Header Preset</label>
              <select
                value={biodataTemplate.deityImagePreset}
                onChange={(e) =>
                  updateBiodataTemplate({
                    deityImagePreset: e.target.value as typeof biodataTemplate.deityImagePreset,
                  })
                }
                className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
              >
                <option value="ganesha">Lord Vinayagar (ॐ / உ)</option>
                <option value="murugan">Lord Murugan (வேல்)</option>
                <option value="lakshmi">Goddess Mahalakshmi (ஸ்ரீ)</option>
                <option value="lamp">Traditional Temple Lamp</option>
                <option value="custom">Custom Uploaded Deity Image</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-dashed border-[#C59B27] bg-[#FDFBF4] p-3">
            <DeityEmblem preset={biodataTemplate.deityImagePreset} customUrl={biodataTemplate.deityImageCustomUrl} size={44} />
            <div>
              <div className="font-bold text-[#0F3D2E]">Upload Custom Deity / God Header Image</div>
              <label className="mt-1 inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0F3D2E] px-2.5 py-1 text-[11px] font-bold text-[#FBF3DC]">
                <Upload className="h-3 w-3" /> Choose Image
                <input type="file" accept="image/*" onChange={handleDeityUpload} className="hidden" />
              </label>
            </div>
          </div>

          <div className="space-y-2.5">
            <div>
              <label className="mb-1 block font-semibold">Header Title (English)</label>
              <input
                value={biodataTemplate.headerTitleEn}
                onChange={(e) => updateBiodataTemplate({ headerTitleEn: e.target.value })}
                className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Header Title (Tamil)</label>
              <input
                value={biodataTemplate.headerTitleTa}
                onChange={(e) => updateBiodataTemplate({ headerTitleTa: e.target.value })}
                className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold">Header BG Colour</label>
                <input
                  type="color"
                  value={biodataTemplate.headerBgHex}
                  onChange={(e) => updateBiodataTemplate({ headerBgHex: e.target.value })}
                  className="h-10 w-full cursor-pointer rounded-xl border border-[#DED6C1]"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Header Text Colour</label>
                <input
                  type="color"
                  value={biodataTemplate.headerTextHex}
                  onChange={(e) => updateBiodataTemplate({ headerTextHex: e.target.value })}
                  className="h-10 w-full cursor-pointer rounded-xl border border-[#DED6C1]"
                />
              </div>
            </div>
          </div>

          {/* AUTOMATIC JATHAGAM & HOROSCOPE PDF CONFIGURATION */}
          <div className="border-t border-[#E6DEC8] pt-3 space-y-3">
            <div className="font-bold text-[#0F3D2E] flex items-center justify-between">
              <span>Automatic Jathagam &amp; Horoscope PDF Controls</span>
              <PillBadge tone={horoscopeCfg.autoJathagamEnabled ? 'green' : 'gold'}>
                {horoscopeCfg.autoJathagamEnabled ? 'AUTO ENGINE ON' : 'DISABLED'}
              </PillBadge>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3">
              <label className="flex items-center gap-2 font-semibold text-[#0F3D2E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={horoscopeCfg.autoJathagamEnabled}
                  onChange={(e) => updateHoroscopeCfg({ autoJathagamEnabled: e.target.checked })}
                  className="h-4 w-4 accent-[#0F3D2E]"
                />
                Enable Automatic Jathagam
              </label>
              <label className="flex items-center gap-2 font-semibold text-[#0F3D2E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={horoscopeCfg.showRasiChart}
                  onChange={(e) => updateHoroscopeCfg({ showRasiChart: e.target.checked })}
                  className="h-4 w-4 accent-[#0F3D2E]"
                />
                Show Rasi Chart (D1)
              </label>
              <label className="flex items-center gap-2 font-semibold text-[#0F3D2E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={horoscopeCfg.showNavamsaChart}
                  onChange={(e) => updateHoroscopeCfg({ showNavamsaChart: e.target.checked })}
                  className="h-4 w-4 accent-[#0F3D2E]"
                />
                Show Navamsa Chart (D9)
              </label>
              <label className="flex items-center gap-2 font-semibold text-[#0F3D2E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={horoscopeCfg.showDashaBhukti}
                  onChange={(e) => updateHoroscopeCfg({ showDashaBhukti: e.target.checked })}
                  className="h-4 w-4 accent-[#0F3D2E]"
                />
                Show Dasha / Bhukti Summary
              </label>
              <label className="flex items-center gap-2 font-semibold text-[#0F3D2E] cursor-pointer sm:col-span-2">
                <input
                  type="checkbox"
                  checked={horoscopeCfg.showPlanetaryDetails}
                  onChange={(e) => updateHoroscopeCfg({ showPlanetaryDetails: e.target.checked })}
                  className="h-4 w-4 accent-[#0F3D2E]"
                />
                Show Planetary Details Strip (Rasi, Degree, Nakshatra, Pada)
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold">South Indian Chart Style</label>
                <select
                  value={horoscopeCfg.chartStyle}
                  onChange={(e) =>
                    updateHoroscopeCfg({
                      chartStyle: e.target.value as 'classic' | 'royal_gold' | 'minimal',
                    })
                  }
                  className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
                >
                  <option value="classic">Classic Emerald &amp; Gold</option>
                  <option value="royal_gold">Royal Antique Gold</option>
                  <option value="minimal">Minimal Print Clean</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Chart &amp; Horoscope Labels</label>
                <select
                  value={horoscopeCfg.labelLanguage}
                  onChange={(e) =>
                    updateHoroscopeCfg({
                      labelLanguage: e.target.value as 'auto' | 'ta' | 'en',
                    })
                  }
                  className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
                >
                  <option value="auto">Match Selected PDF Language</option>
                  <option value="ta">Always Tamil (தமிழ்)</option>
                  <option value="en">Always English</option>
                </select>
              </div>
            </div>
          </div>

          <div className="border-t border-[#E6DEC8] pt-3">
            <div className="mb-2 font-bold text-[#0F3D2E]">Configurable Biodata Form Fields</div>
            <div className="max-h-52 overflow-y-auto divide-y divide-[#F0E9D6] rounded-xl border border-[#E6DEC8]">
              {biodataTemplate.fields.map((f) => (
                <div key={f.key} className="flex items-center justify-between px-3 py-2">
                  <div>
                    <span className="font-semibold text-[#0F3D2E]">{f.label.en}</span>{' '}
                    <span className="text-[#6A746D]">({f.section})</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input type="checkbox" checked={f.visible} onChange={() => toggleBiodataField(f.key, 'visible')} /> Show
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input type="checkbox" checked={f.mandatory} onChange={() => toggleBiodataField(f.key, 'mandatory')} /> Required
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </MithraCard>

        <MithraCard className="p-4 xl:col-span-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-sm font-bold text-[#0F3D2E]">Live 1-Page PDF Preview</h3>
            <div className="inline-flex rounded-lg border border-[#E6DEC8] p-0.5 text-[11px] font-bold">
              <button type="button" onClick={() => setPreviewLang('ta')} className={`rounded px-2 py-1 ${previewLang === 'ta' ? 'bg-[#0F3D2E] text-white' : ''}`}>தமிழ்</button>
              <button type="button" onClick={() => setPreviewLang('en')} className={`rounded px-2 py-1 ${previewLang === 'en' ? 'bg-[#0F3D2E] text-white' : ''}`}>English</button>
            </div>
          </div>

          <div
            style={{ background: 'linear-gradient(180deg, #FFFDF5 0%, #FCF4DE 55%, #FFFBF0 100%)' }}
            className="overflow-hidden rounded-2xl border-2 border-[#C59B27] text-[10px] shadow-md"
          >
            <div
              style={{
                background: `linear-gradient(120deg, ${biodataTemplate.headerBgHex} 0%, #0E5832 55%, #073820 100%)`,
                color: biodataTemplate.headerTextHex,
              }}
              className="flex items-center gap-3 px-4 pb-6 pt-3"
            >
              <DeityEmblem preset={biodataTemplate.deityImagePreset} customUrl={biodataTemplate.deityImageCustomUrl} size={42} />
              <div className="flex-1 text-center pr-6">
                <div className="font-serif text-base font-extrabold text-[#F8DF88]">
                  {previewLang === 'ta' ? biodataTemplate.headerTitleTa.split('–')[0] : biodataTemplate.headerTitleEn.split('–')[0]}
                </div>
                <div className="text-[9px] opacity-85">{biodataTemplate.website}</div>
              </div>
            </div>
            <div className="-mt-4 flex justify-center">
              <span className="rounded-full border-2 border-[#B9891B] bg-gradient-to-b from-[#FFF5C8] to-[#ECC356] px-5 py-0.5 font-serif text-xs font-extrabold text-[#07361E] shadow-xs">
                {previewLang === 'ta' ? 'திருமண சுயவிவரம்' : 'Matrimonial Biodata'}
              </span>
            </div>
            <div className="p-3 space-y-2.5">
              <div className="flex justify-between gap-3">
                <div className="flex-1 overflow-hidden rounded-xl border border-[#C59B27] bg-[#FFFDF4]">
                  <div className="bg-gradient-to-r from-[#073D22] to-[#238148] px-2.5 py-1 font-serif text-[11px] font-bold text-white">
                    {previewLang === 'ta' ? 'தனிப்பட்ட விவரங்கள்' : 'Personal Details'}
                  </div>
                  <div className="p-2 space-y-0.5">
                    <div><b>Name:</b> {DEMO_BIODATA_DRAFT.personal.name}</div>
                    <div><b>DOB / Star:</b> {DEMO_BIODATA_DRAFT.personal.dob} · {DEMO_BIODATA_DRAFT.horoscope.nakshatra}</div>
                    <div><b>Education:</b> {DEMO_BIODATA_DRAFT.education.education} · {DEMO_BIODATA_DRAFT.education.occupation}</div>
                    <div><b>Family:</b> {DEMO_BIODATA_DRAFT.family.fatherName} &amp; {DEMO_BIODATA_DRAFT.family.motherName}</div>
                  </div>
                </div>
                <div className="flex h-24 w-20 shrink-0 items-center justify-center rounded-xl border-2 border-[#C59B27] bg-[#FDFBF4] text-[9px] font-bold text-[#7A5B0B]">
                  Top-Right Photo
                </div>
              </div>
              {(horoscopeCfg.showRasiChart || horoscopeCfg.showNavamsaChart) && (
                <div className={`grid gap-2 ${horoscopeCfg.showRasiChart && horoscopeCfg.showNavamsaChart ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  {horoscopeCfg.showRasiChart && (
                    <SouthIndianChart
                      title={effectivePreviewLang === 'ta' ? 'ராசி' : 'Rasi'}
                      data={SAMPLE_RASI_CHART}
                      lang={effectivePreviewLang}
                      chartStyle={horoscopeCfg.chartStyle}
                      compact
                    />
                  )}
                  {horoscopeCfg.showNavamsaChart && (
                    <SouthIndianChart
                      title={effectivePreviewLang === 'ta' ? 'நவாம்சம்' : 'Navamsa'}
                      data={SAMPLE_NAVAMSA_CHART}
                      lang={effectivePreviewLang}
                      chartStyle={horoscopeCfg.chartStyle}
                      compact
                    />
                  )}
                </div>
              )}
              {horoscopeCfg.showPlanetaryDetails && (
                <div className="rounded-lg border border-[#C59B27] bg-[#FFFDF4] px-2.5 py-1.5 text-[9px] text-[#0F3D2E]">
                  <b>{effectivePreviewLang === 'ta' ? 'கிரக நிலை:' : 'Planetary Summary:'}</b>{' '}
                  {effectivePreviewLang === 'ta'
                    ? 'சூ, சந், செ, பு, கு, சு, ச, ரா, கே — தானியங்கி திருக்கணித கணக்கீடு'
                    : 'Auto-calculated 9 Navagraha degrees, Nakshatra & Pada (Lahiri Ayanamsa)'}
                </div>
              )}
              {horoscopeCfg.showDashaBhukti && (
                <div className="rounded-lg border border-[#C59B27] bg-gradient-to-r from-[#FFF8DD] to-[#F7E19C] px-2.5 py-1.5 text-[9px] text-[#0B3B22]">
                  <b>{effectivePreviewLang === 'ta' ? 'தசா புக்தி:' : 'Vimshottari Dasha:'}</b>{' '}
                  {effectivePreviewLang === 'ta'
                    ? 'பிறப்பு திசை இருப்பு & நடப்பு மகாதிசை / புக்தி தானியங்கியாக நிரப்பப்படும்'
                    : 'Birth Dasha balance & current running Mahadasha / Bhukti auto-populated'}
                </div>
              )}
            </div>
            <div className="border-t border-[#C59B27] bg-gradient-to-r from-[#052816] via-[#0E5430] to-[#052816] py-1.5 text-center font-serif text-xs font-bold text-[#F8DF88]">
              {previewLang === 'ta' ? 'இனிய வாழ்த்துக்கள்...' : 'With Auspicious Blessings...'} · ₹{biodataTemplate.priceInr}
            </div>
          </div>
        </MithraCard>
      </div>
    </div>
  );
}
