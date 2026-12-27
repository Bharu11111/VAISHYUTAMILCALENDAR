import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Filter,
  Flag,
  Flame,
  Globe,
  History,
  Image as ImageIcon,
  Landmark,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { MithraButton, MithraCard, PillBadge, SectionTitle } from '@mithra/ui';
import { getStoredStaffToken, MithraApi, resolveApiBaseUrl } from '@mithra/api-client';
import { useAdminStore } from '../store/useAdminStore';

// ============================================================================
// SHARED CONSTANTS & HELPERS
// ============================================================================

const YEARS_LIST = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035, 2036];
const MONTHS_LIST = [
  { num: 1, name: 'January' },
  { num: 2, name: 'February' },
  { num: 3, name: 'March' },
  { num: 4, name: 'April' },
  { num: 5, name: 'May' },
  { num: 6, name: 'June' },
  { num: 7, name: 'July' },
  { num: 8, name: 'August' },
  { num: 9, name: 'September' },
  { num: 10, name: 'October' },
  { num: 11, name: 'November' },
  { num: 12, name: 'December' },
];

const RELIGION_OPTIONS = [
  'TAMIL_TRADITIONAL',
  'HINDU',
  'ISLAMIC',
  'CHRISTIAN',
  'JAIN',
  'BUDDHIST',
  'SIKH',
  'NATIONAL',
  'SECULAR_SPECIAL',
  'MULTI_FAITH',
] as const;

const CALC_TYPE_OPTIONS = [
  'FIXED',
  'PANCHANGAM_CALCULATED',
  'LUNAR_CALCULATED',
  'OFFICIALLY_ANNOUNCED',
  'MANUALLY_VERIFIED',
] as const;

const HOLIDAY_CLASS_OPTIONS = [
  { value: 'NONE', label: 'Not a Govt Holiday' },
  { value: 'TN_PUBLIC_HOLIDAY', label: 'TN Public Holiday' },
  { value: 'TN_OPTIONAL_HOLIDAY', label: 'TN Optional Holiday' },
  { value: 'TN_NATIONAL_HOLIDAY', label: 'TN National Holiday' },
] as const;

const WORKFLOW_OPTIONS = [
  'DRAFT',
  'TENTATIVE',
  'UNDER_VERIFICATION',
  'VERIFIED',
  'OFFICIALLY_CONFIRMED',
  'APPROVED',
  'PUBLISHED',
  'ARCHIVED',
] as const;

function WorkflowBadge({ status, tentative }: { status: string; tentative?: boolean }) {
  const s = (status || 'DRAFT').toUpperCase();
  const cls =
    s === 'PUBLISHED'
      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
      : s === 'APPROVED' || s === 'OFFICIALLY_CONFIRMED' || s === 'VERIFIED'
        ? 'bg-sky-100 text-sky-800 border-sky-300'
        : s === 'TENTATIVE'
          ? 'bg-amber-100 text-amber-900 border-amber-300'
          : s === 'UNDER_VERIFICATION'
            ? 'bg-purple-100 text-purple-800 border-purple-300'
            : 'bg-gray-100 text-gray-700 border-gray-300';
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${cls}`}>{s}</span>
      {tentative && s !== 'TENTATIVE' && (
        <span className="inline-flex rounded-full border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">
          TENTATIVE
        </span>
      )}
    </span>
  );
}

function HolidayBadge({ cls }: { cls: string }) {
  if (!cls || cls === 'NONE') return <span className="text-[10px] text-[#5C665E]">—</span>;
  const label =
    cls === 'TN_PUBLIC_HOLIDAY'
      ? 'TN Public Holiday'
      : cls === 'TN_OPTIONAL_HOLIDAY'
        ? 'TN Optional Holiday'
        : 'TN National Holiday';
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-red-300 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-800">
      <Landmark className="h-3 w-3" /> {label}
    </span>
  );
}

function KpiBox({ label, value, sub, tone = 'default' }: { label: string; value: string | number; sub?: string; tone?: 'default' | 'gold' | 'red' }) {
  const cls =
    tone === 'gold'
      ? 'border-[#C59B27]/60 bg-gradient-to-br from-[#FBF3DC] to-[#FDFBF4]'
      : tone === 'red'
        ? 'border-red-300 bg-red-50/70'
        : 'border-[#E6DEC8] bg-white';
  return (
    <div className={`rounded-2xl border p-4 shadow-xs ${cls}`}>
      <div className="text-[11px] font-bold uppercase tracking-wider text-[#5C665E]">{label}</div>
      <div className="mt-1 font-serif text-2xl font-extrabold text-[#0F3D2E] tabular-nums">{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-[#5C665E]">{sub}</div>}
    </div>
  );
}

function resolveAssetUrl(url: unknown): string | null {
  if (!url || typeof url !== 'string') return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${resolveApiBaseUrl()}${url.startsWith('/') ? '' : '/'}${url}`;
}

async function downloadCalendarExport(
  staffId: string,
  scope: 'year' | 'categories' | 'holidays',
  year: number,
  format: 'csv' | 'excel'
) {
  const headers: Record<string, string> = { 'X-Mithra-Staff-Id': staffId };
  const token = getStoredStaffToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(
    `${resolveApiBaseUrl()}/api/v1/admin/calendar/export?scope=${scope}&year=${year}&format=${format}`,
    { headers }
  );
  if (!res.ok) throw new Error(`Export failed (HTTP ${res.status})`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `vaishyu_${scope}_${year}.${format === 'excel' ? 'xls' : 'csv'}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// ============================================================================
// 1. FESTIVAL DASHBOARD (/calendar-cms/dashboard)
// ============================================================================

export function FestivalDashboardPage() {
  const { currentStaffId, showToast } = useAdminStore();
  const [year, setYear] = useState(2027);
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await MithraApi.adminCalGetFestivalDashboard(currentStaffId, year);
      setData(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load festival dashboard');
    } finally {
      setLoading(false);
    }
  }, [currentStaffId, year, showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const kpis = (data?.kpis ?? {}) as Record<string, number>;
  const byCategory = (data?.byCategory ?? []) as Array<Record<string, unknown>>;
  const missing = (data?.missingReport ?? {}) as Record<string, unknown>;
  const blockers = (missing.blockers ?? []) as string[];
  const warnings = (missing.warnings ?? []) as string[];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle
          title="Enterprise Festival & TN Holiday Dashboard"
          subtitle="India-wide religious & cultural festivals with strictly separated Tamil Nadu Government Holiday governance."
        />
        <div className="flex items-center gap-2">
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-xl border border-[#C59B27]/60 bg-white px-3 py-2 text-xs font-bold text-[#0F3D2E]"
          >
            {YEARS_LIST.map((y) => (
              <option key={y} value={y}>Calendar Year {y}</option>
            ))}
          </select>
          <MithraButton variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </MithraButton>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiBox label="Festival Masters (India-Wide)" value={kpis.active_masters ?? 0} sub={`${kpis.active_categories ?? 0} active categories`} tone="gold" />
        <KpiBox label={`${year} Occurrences`} value={kpis.year_occurrences ?? 0} sub={`Published: ${kpis.year_published ?? 0}`} />
        <KpiBox label={`${year} TN Govt Holidays`} value={kpis.year_tn_holidays ?? 0} sub="Strictly Tamil Nadu notified" tone="red" />
        <KpiBox label="Tentative / Verification" value={kpis.year_tentative ?? 0} sub={`Sources: ${kpis.total_sources ?? 0} · Assets: ${kpis.total_assets ?? 0}`} />
      </div>

      {/* Pre-Publish Readiness Alerts */}
      {(blockers.length > 0 || warnings.length > 0) && (
        <MithraCard className="p-4 space-y-2 text-xs">
          <div className="font-serif text-sm font-bold text-[#0F3D2E]">
            {year} Publish Readiness & Missing-Data Check
          </div>
          {blockers.map((b, i) => (
            <div key={i} className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-red-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
              <span><b>Blocker:</b> {b}</span>
            </div>
          ))}
          {warnings.map((w, i) => (
            <div key={i} className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span><b>Note:</b> {w}</span>
            </div>
          ))}
        </MithraCard>
      )}

      {/* Category Breakdown */}
      <MithraCard className="p-4">
        <h3 className="mb-3 font-serif text-sm font-bold text-[#0F3D2E]">
          India-Wide Category Coverage ({year})
        </h3>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {byCategory.map((c) => (
            <div key={String(c.code)} className="flex items-center justify-between rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: String(c.color_hex || '#C59B27') }} />
                <div>
                  <div className="font-bold text-[#0F3D2E]">{String(c.name_en)}</div>
                  <div className="text-[11px] text-[#5C665E]">{String(c.name_ta)}</div>
                </div>
              </div>
              <div className="text-right">
                <div className="font-bold text-[#0F3D2E]">{Number(c.year_occurrences_count)} in {year}</div>
                <div className="text-[10px] text-[#5C665E]">{Number(c.masters_count)} masters</div>
              </div>
            </div>
          ))}
        </div>
      </MithraCard>
    </div>
  );
}

// ============================================================================
// 2. FESTIVAL MASTER CATALOG CMS (/calendar-cms/masters)
// ============================================================================

export function FestivalMasterPage() {
  const { currentStaffId, showToast } = useAdminStore();
  const [masters, setMasters] = useState<Array<Record<string, unknown>>>([]);
  const [categories, setCategories] = useState<Array<Record<string, unknown>>>([]);
  const [regions, setRegions] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [relFilter, setRelFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [form, setForm] = useState({
    festivalCode: '',
    nameTa: '',
    nameEn: '',
    descriptionTa: '',
    descriptionEn: '',
    categoryId: '',
    religionClassification: 'HINDU',
    dateCalculationType: 'MANUALLY_VERIFIED',
    fixedMonth: '',
    fixedDay: '',
    defaultDurationDays: '1',
    associatedRegions: ['ALL_INDIA'] as string[],
    requiresAnnualVerification: true,
    isIslamicLunar: false,
    isActive: true,
    altNameRegion: 'TN',
    altNameTa: '',
    altNameEn: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [mData, cData, rData] = await Promise.all([
        MithraApi.adminCalGetFestivals(currentStaffId, {
          category: catFilter || undefined,
          religion: relFilter || undefined,
          q: search.trim() || undefined,
        }),
        MithraApi.adminCalGetCategories(currentStaffId),
        MithraApi.getCalendarFestivalRegions(),
      ]);
      setMasters(mData || []);
      setCategories(cData || []);
      setRegions(rData || []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load festival masters');
    } finally {
      setLoading(false);
    }
  }, [currentStaffId, catFilter, relFilter, search, showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      festivalCode: '',
      nameTa: '',
      nameEn: '',
      descriptionTa: '',
      descriptionEn: '',
      categoryId: String(categories[0]?.id ?? ''),
      religionClassification: 'HINDU',
      dateCalculationType: 'MANUALLY_VERIFIED',
      fixedMonth: '',
      fixedDay: '',
      defaultDurationDays: '1',
      associatedRegions: ['ALL_INDIA'],
      requiresAnnualVerification: true,
      isIslamicLunar: false,
      isActive: true,
      altNameRegion: 'TN',
      altNameTa: '',
      altNameEn: '',
    });
    setModalOpen(true);
  };

  const openEdit = (m: Record<string, unknown>) => {
    setEditingId(String(m.id));
    setForm({
      festivalCode: String(m.festival_code || ''),
      nameTa: String(m.name_ta || ''),
      nameEn: String(m.name_en || ''),
      descriptionTa: String(m.description_ta || ''),
      descriptionEn: String(m.description_en || ''),
      categoryId: String(m.category_id || ''),
      religionClassification: String(m.religion_classification || 'HINDU'),
      dateCalculationType: String(m.date_calculation_type || 'MANUALLY_VERIFIED'),
      fixedMonth: m.fixed_month ? String(m.fixed_month) : '',
      fixedDay: m.fixed_day ? String(m.fixed_day) : '',
      defaultDurationDays: String(m.default_duration_days ?? 1),
      associatedRegions: Array.isArray(m.associated_regions) ? m.associated_regions.map(String) : ['ALL_INDIA'],
      requiresAnnualVerification: Boolean(m.requires_annual_verification),
      isIslamicLunar: Boolean(m.is_islamic_lunar),
      isActive: Boolean(m.is_active),
      altNameRegion: 'TN',
      altNameTa: '',
      altNameEn: '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Record<string, unknown> = {
      festivalCode: form.festivalCode.trim().toUpperCase().replace(/[^A-Z0-9_]+/g, '_'),
      nameTa: form.nameTa.trim() || form.nameEn.trim(),
      nameEn: form.nameEn.trim(),
      descriptionTa: form.descriptionTa.trim(),
      descriptionEn: form.descriptionEn.trim(),
      categoryId: form.categoryId,
      religionClassification: form.religionClassification,
      dateCalculationType: form.dateCalculationType,
      fixedMonth: form.fixedMonth ? Number(form.fixedMonth) : null,
      fixedDay: form.fixedDay ? Number(form.fixedDay) : null,
      defaultDurationDays: Number(form.defaultDurationDays) || 1,
      associatedRegions: form.associatedRegions.length ? form.associatedRegions : ['ALL_INDIA'],
      requiresAnnualVerification: form.requiresAnnualVerification,
      isIslamicLunar: form.isIslamicLunar || form.religionClassification === 'ISLAMIC',
      isActive: form.isActive,
    };
    if (form.altNameEn.trim()) {
      payload.translations = [
        { regionCode: form.altNameRegion || null, nameTa: form.altNameTa.trim(), nameEn: form.altNameEn.trim() },
      ];
    }
    try {
      if (editingId) {
        await MithraApi.adminCalUpdateFestival(currentStaffId, editingId, payload);
        showToast('Festival master updated (annual occurrences preserved).');
      } else {
        await MithraApi.adminCalCreateFestival(currentStaffId, payload);
        showToast('Festival master created.');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle
          title="Festival Master Catalog (Reusable India-Wide Masters)"
          subtitle="Manage master definitions, regional alternate names, date calculation rules, and durations without overwriting yearly dates."
        />
        <MithraButton variant="primary" size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" /> Add Festival Master
        </MithraButton>
      </div>

      <MithraCard className="p-4 flex flex-wrap items-center gap-2.5 text-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#5C665E]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Tamil name, English name, or code..."
            className="w-full rounded-xl border border-[#DED6C1] bg-white pl-9 pr-3 py-2"
          />
        </div>
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="rounded-xl border border-[#DED6C1] bg-white px-3 py-2 font-semibold">
          <option value="">All Categories</option>
          {categories.map((c) => <option key={String(c.id)} value={String(c.code)}>{String(c.name_en)}</option>)}
        </select>
        <select value={relFilter} onChange={(e) => setRelFilter(e.target.value)} className="rounded-xl border border-[#DED6C1] bg-white px-3 py-2 font-semibold">
          <option value="">All Classifications</option>
          {RELIGION_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </MithraCard>

      <MithraCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0F3D2E] text-[#FBF3DC]">
              <tr>
                <th className="px-4 py-3">Festival (Tamil / English)</th>
                <th className="px-4 py-3">Category & Religion</th>
                <th className="px-4 py-3">Calculation Rule</th>
                <th className="px-4 py-3">Regions & Regional Names</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE9D8] bg-white">
              {loading ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-[#5C665E]">Loading festival catalog...</td></tr>
              ) : (
                masters.map((m) => {
                  const trans = (m.translations ?? []) as Array<{ regionCode?: string; nameEn: string }>;
                  const regs = Array.isArray(m.associated_regions) ? m.associated_regions.map(String) : [];
                  return (
                    <tr key={String(m.id)} className="hover:bg-[#FDFBF4]">
                      <td className="px-4 py-2.5">
                        <div className="font-bold text-[#0F3D2E]">{String(m.name_ta)}</div>
                        <div className="text-[11px] font-semibold text-[#5C665E]">{String(m.name_en)}</div>
                        <div className="font-mono text-[10px] text-[#8F6E13]">{String(m.festival_code)}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-[#0F3D2E]">{String(m.category_en)}</div>
                        <div className="text-[10px] text-[#5C665E]">{String(m.religion_classification)}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <PillBadge tone={m.date_calculation_type === 'FIXED' ? 'green' : 'gold'}>
                          {String(m.date_calculation_type)}
                        </PillBadge>
                        {Boolean(m.fixed_month && m.fixed_day) && (
                          <div className="mt-0.5 text-[10px] text-[#5C665E]">Fixed: {String(m.fixed_month)}/{String(m.fixed_day)}</div>
                        )}
                        <div className="text-[10px] text-[#5C665E]">Duration: {Number(m.default_duration_days ?? 1)}d</div>
                      </td>
                      <td className="px-4 py-2.5 max-w-[240px]">
                        <div className="flex flex-wrap gap-1">
                          {regs.map((r) => (
                            <span key={r} className="rounded bg-[#FBF3DC] px-1.5 py-0.5 text-[9.5px] font-bold text-[#0F3D2E]">{r}</span>
                          ))}
                        </div>
                        {trans.length > 0 && (
                          <div className="mt-1 text-[10px] text-[#5C665E]">
                            Also: {trans.map((t) => `${t.nameEn}${t.regionCode ? ` (${t.regionCode})` : ''}`).join(', ')}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button type="button" onClick={() => openEdit(m)} className="rounded-lg border border-[#DED6C1] bg-[#FDFBF4] px-2.5 py-1 text-[11px] font-bold text-[#0F3D2E]">
                          <Edit3 className="inline h-3 w-3 mr-1" /> Edit
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </MithraCard>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleSave} className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#C59B27]/60 bg-[#FDFBF4] p-5 shadow-2xl space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-[#E6DEC8] pb-2.5">
              <h3 className="font-serif text-base font-bold text-[#0F3D2E]">
                {editingId ? 'Edit Festival Master' : 'Create Festival Master'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}><X className="h-4 w-4" /></button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="font-bold text-[#0F3D2E]">Unique Festival Code *</label>
                <input required disabled={Boolean(editingId)} value={form.festivalCode} onChange={(e) => setForm((s) => ({ ...s, festivalCode: e.target.value }))} placeholder="E.g. THAI_PONGAL" className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2 font-mono" />
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">Category *</label>
                <select required value={form.categoryId} onChange={(e) => setForm((s) => ({ ...s, categoryId: e.target.value }))} className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2">
                  {categories.map((c) => <option key={String(c.id)} value={String(c.id)}>{String(c.name_en)} ({String(c.name_ta)})</option>)}
                </select>
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">Tamil Name *</label>
                <input required value={form.nameTa} onChange={(e) => setForm((s) => ({ ...s, nameTa: e.target.value }))} className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2" />
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">English Name *</label>
                <input required value={form.nameEn} onChange={(e) => setForm((s) => ({ ...s, nameEn: e.target.value }))} className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2" />
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">Religion / Cultural Classification</label>
                <select value={form.religionClassification} onChange={(e) => setForm((s) => ({ ...s, religionClassification: e.target.value, isIslamicLunar: e.target.value === 'ISLAMIC' }))} className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2">
                  {RELIGION_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">Date Calculation Type</label>
                <select value={form.dateCalculationType} onChange={(e) => setForm((s) => ({ ...s, dateCalculationType: e.target.value }))} className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2">
                  {CALC_TYPE_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              {form.dateCalculationType === 'FIXED' && (
                <>
                  <div>
                    <label className="font-bold text-[#0F3D2E]">Fixed Month (1–12)</label>
                    <input type="number" min={1} max={12} value={form.fixedMonth} onChange={(e) => setForm((s) => ({ ...s, fixedMonth: e.target.value }))} className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2" />
                  </div>
                  <div>
                    <label className="font-bold text-[#0F3D2E]">Fixed Day (1–31)</label>
                    <input type="number" min={1} max={31} value={form.fixedDay} onChange={(e) => setForm((s) => ({ ...s, fixedDay: e.target.value }))} className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2" />
                  </div>
                </>
              )}
              <div>
                <label className="font-bold text-[#0F3D2E]">Default Duration (Days)</label>
                <input type="number" min={1} max={30} value={form.defaultDurationDays} onChange={(e) => setForm((s) => ({ ...s, defaultDurationDays: e.target.value }))} className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2" />
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">Optional Alternate Regional Name (En)</label>
                <input value={form.altNameEn} onChange={(e) => setForm((s) => ({ ...s, altNameEn: e.target.value }))} placeholder="e.g. Uttarayan" className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2" />
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold text-[#0F3D2E]">Associated States / Regions</label>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {regions.map((rg) => {
                    const code = String(rg.code);
                    const sel = form.associatedRegions.includes(code);
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() =>
                          setForm((s) => ({
                            ...s,
                            associatedRegions: sel ? s.associatedRegions.filter((x) => x !== code) : [...s.associatedRegions, code],
                          }))
                        }
                        className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold ${sel ? 'bg-[#0F3D2E] text-[#FBF3DC] border-[#0F3D2E]' : 'bg-white text-[#0F3D2E] border-[#DED6C1]'}`}
                      >
                        {String(rg.name_en)} ({code})
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold text-[#0F3D2E]">Description (Tamil)</label>
                <textarea rows={2} value={form.descriptionTa} onChange={(e) => setForm((s) => ({ ...s, descriptionTa: e.target.value }))} className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white p-2" />
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold text-[#0F3D2E]">Description (English)</label>
                <textarea rows={2} value={form.descriptionEn} onChange={(e) => setForm((s) => ({ ...s, descriptionEn: e.target.value }))} className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white p-2" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <MithraButton variant="outline" size="sm" type="button" onClick={() => setModalOpen(false)}>Cancel</MithraButton>
              <MithraButton variant="primary" size="sm" type="submit">Save Festival Master</MithraButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 3-8. YEARLY FESTIVAL CALENDAR + SPECIALIZED SCOPED VIEWS
//      (Yearly Calendar, TN Govt Holidays, National Days, Religious, Fasting, Regional)
// ============================================================================

export function YearlyFestivalOccurrencesView({
  title,
  subtitle,
  presetCategory,
  presetReligion,
  tnHolidaysOnly = false,
  regionalFocus = false,
}: {
  title: string;
  subtitle: string;
  presetCategory?: string;
  presetReligion?: string;
  tnHolidaysOnly?: boolean;
  regionalFocus?: boolean;
}) {
  const { currentStaffId, showToast } = useAdminStore();
  const [viewMode, setViewMode] = useState<'table' | 'calendar'>('table');
  const [year, setYear] = useState(2027);
  const [month, setMonth] = useState<number>(0); // 0 = All Months
  const [category, setCategory] = useState(presetCategory || '');
  const [religion, setReligion] = useState(presetReligion || '');
  const [region, setRegion] = useState(regionalFocus ? 'KL' : '');
  const [dateType, setDateType] = useState('');
  const [holidayType, setHolidayType] = useState(tnHolidaysOnly ? 'ALL' : 'ALL');
  const [wfStatus, setWfStatus] = useState('ALL');
  const [search, setSearch] = useState('');

  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [masters, setMasters] = useState<Array<Record<string, unknown>>>([]);
  const [categories, setCategories] = useState<Array<Record<string, unknown>>>([]);
  const [regions, setRegions] = useState<Array<Record<string, unknown>>>([]);
  const [sources, setSources] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [form, setForm] = useState({
    festivalId: '',
    startDateIst: `${year}-01-14`,
    endDateIst: `${year}-01-14`,
    dateCalculationType: 'MANUALLY_VERIFIED',
    dateStatus: 'CONFIRMED',
    holidayClassification: tnHolidaysOnly ? 'TN_PUBLIC_HOLIDAY' : 'NONE',
    govtOrderNumber: '',
    govtOrderDate: '',
    govtOrderSourceUrl: '',
    displayPriority: '60',
    adminNotes: '',
    regions: tnHolidaysOnly ? ['TN'] : ['ALL_INDIA'],
    sourceId: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [oData, mData, cData, rData, sData] = await Promise.all([
        MithraApi.adminCalGetOccurrences(currentStaffId, {
          year,
          month: month > 0 ? month : undefined,
          category: category || undefined,
          religion: religion || undefined,
          region: region || undefined,
          dateType: dateType || undefined,
          holidayType: holidayType !== 'ALL' ? holidayType : undefined,
          workflowStatus: wfStatus !== 'ALL' ? wfStatus : undefined,
          tnHolidaysOnly: tnHolidaysOnly || undefined,
          q: search.trim() || undefined,
        }),
        MithraApi.adminCalGetFestivals(currentStaffId),
        MithraApi.adminCalGetCategories(currentStaffId),
        MithraApi.getCalendarFestivalRegions(),
        MithraApi.adminCalGetSources(currentStaffId),
      ]);
      setRows(oData || []);
      setMasters(mData || []);
      setCategories(cData || []);
      setRegions(rData || []);
      setSources(sData || []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load occurrences');
    } finally {
      setLoading(false);
    }
  }, [currentStaffId, year, month, category, religion, region, dateType, holidayType, wfStatus, tnHolidaysOnly, search, showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const openAdd = () => {
    setEditingId(null);
    setForm({
      festivalId: String(masters[0]?.id ?? ''),
      startDateIst: `${year}-01-14`,
      endDateIst: `${year}-01-14`,
      dateCalculationType: tnHolidaysOnly ? 'OFFICIALLY_ANNOUNCED' : 'MANUALLY_VERIFIED',
      dateStatus: 'CONFIRMED',
      holidayClassification: tnHolidaysOnly ? 'TN_PUBLIC_HOLIDAY' : 'NONE',
      govtOrderNumber: '',
      govtOrderDate: '',
      govtOrderSourceUrl: '',
      displayPriority: '60',
      adminNotes: '',
      regions: tnHolidaysOnly ? ['TN'] : ['ALL_INDIA'],
      sourceId: '',
    });
    setModalOpen(true);
  };

  const openEdit = (o: Record<string, unknown>) => {
    setEditingId(String(o.id));
    setForm({
      festivalId: String(o.festival_id),
      startDateIst: String(o.start_date_str || o.start_date_ist).slice(0, 10),
      endDateIst: String(o.end_date_str || o.end_date_ist).slice(0, 10),
      dateCalculationType: String(o.date_calculation_type || 'MANUALLY_VERIFIED'),
      dateStatus: String(o.date_status || 'CONFIRMED'),
      holidayClassification: String(o.holiday_classification || 'NONE'),
      govtOrderNumber: String(o.govt_order_number || ''),
      govtOrderDate: o.govt_order_date_str ? String(o.govt_order_date_str).slice(0, 10) : '',
      govtOrderSourceUrl: String(o.govt_order_source_url || ''),
      displayPriority: String(o.display_priority ?? 50),
      adminNotes: String(o.admin_notes || ''),
      regions: Array.isArray(o.regions) ? o.regions.map(String) : ['ALL_INDIA'],
      sourceId: '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const isHol = form.holidayClassification !== 'NONE';
    const payload = {
      festivalId: form.festivalId,
      calendarYear: Number(form.startDateIst.slice(0, 4)),
      startDateIst: form.startDateIst,
      endDateIst: form.endDateIst || form.startDateIst,
      dateCalculationType: form.dateCalculationType,
      dateStatus: form.dateStatus,
      holidayClassification: form.holidayClassification,
      holidayRegionCode: isHol ? 'TN' : null,
      govtOrderNumber: isHol ? form.govtOrderNumber.trim() || null : null,
      govtOrderDate: isHol && form.govtOrderDate ? form.govtOrderDate : null,
      govtOrderSourceUrl: isHol ? form.govtOrderSourceUrl.trim() || null : null,
      displayPriority: Number(form.displayPriority) || 50,
      adminNotes: form.adminNotes.trim(),
      regions: form.regions,
      sourceIds: form.sourceId ? [form.sourceId] : [],
    };
    try {
      if (editingId) {
        await MithraApi.adminCalUpdateOccurrence(currentStaffId, editingId, payload);
        showToast('Yearly occurrence updated.');
      } else {
        await MithraApi.adminCalCreateOccurrence(currentStaffId, payload);
        showToast('Yearly occurrence added.');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const handleVerify = async (id: string, official = false) => {
    try {
      await MithraApi.adminCalVerifyOccurrence(currentStaffId, id, { officiallyConfirmed: official });
      showToast(official ? 'Marked Officially Confirmed.' : 'Marked Verified.');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Verify failed');
    }
  };

  const handleApprove = async (id: string) => {
    try {
      await MithraApi.adminCalApproveOccurrence(currentStaffId, id);
      showToast('Occurrence approved.');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Approval failed');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await MithraApi.adminCalDeleteOccurrence(currentStaffId, id);
      showToast('Occurrence deleted.');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  // Calendar grid helper (when Calendar View selected)
  const calMonth = month > 0 ? month : 1;
  const daysInCalMonth = new Date(Date.UTC(year, calMonth, 0)).getUTCDate();
  const firstDow = new Date(Date.UTC(year, calMonth - 1, 1)).getUTCDay();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle title={title} subtitle={subtitle} />
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#DED6C1] bg-white p-0.5 text-xs">
            <button type="button" onClick={() => setViewMode('table')} className={`rounded-lg px-2.5 py-1 font-bold ${viewMode === 'table' ? 'bg-[#0F3D2E] text-[#FBF3DC]' : 'text-[#5C665E]'}`}>
              <List className="inline h-3.5 w-3.5 mr-1" /> Table
            </button>
            <button type="button" onClick={() => setViewMode('calendar')} className={`rounded-lg px-2.5 py-1 font-bold ${viewMode === 'calendar' ? 'bg-[#0F3D2E] text-[#FBF3DC]' : 'text-[#5C665E]'}`}>
              <LayoutGrid className="inline h-3.5 w-3.5 mr-1" /> Calendar
            </button>
          </div>
          <MithraButton variant="primary" size="sm" onClick={openAdd}>
            <Plus className="h-4 w-4" /> {tnHolidaysOnly ? 'Add TN Govt Holiday' : 'Add Yearly Occurrence'}
          </MithraButton>
        </div>
      </div>

      {/* 9 Enterprise Filters */}
      <MithraCard className="p-4 space-y-2.5 text-xs">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="rounded-xl border border-[#C59B27]/60 bg-[#FDFBF4] px-2.5 py-2 font-bold text-[#0F3D2E]">
            {YEARS_LIST.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="rounded-xl border border-[#DED6C1] bg-white px-2.5 py-2 font-semibold">
            <option value={0}>All Months</option>
            {MONTHS_LIST.map((m) => <option key={m.num} value={m.num}>{m.name}</option>)}
          </select>
          {!presetCategory && (
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl border border-[#DED6C1] bg-white px-2.5 py-2 font-semibold">
              <option value="">All Categories</option>
              {categories.map((c) => <option key={String(c.id)} value={String(c.code)}>{String(c.name_en)}</option>)}
            </select>
          )}
          <select value={religion} onChange={(e) => setReligion(e.target.value)} className="rounded-xl border border-[#DED6C1] bg-white px-2.5 py-2 font-semibold">
            <option value="">All Religions</option>
            {RELIGION_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <select value={region} onChange={(e) => setRegion(e.target.value)} className="rounded-xl border border-[#DED6C1] bg-white px-2.5 py-2 font-semibold">
            <option value="">All States / Regions</option>
            {regions.map((rg) => <option key={String(rg.code)} value={String(rg.code)}>{String(rg.name_en)} ({String(rg.code)})</option>)}
          </select>
          <select value={dateType} onChange={(e) => setDateType(e.target.value)} className="rounded-xl border border-[#DED6C1] bg-white px-2.5 py-2 font-semibold">
            <option value="">All Date Types</option>
            {CALC_TYPE_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={holidayType} onChange={(e) => setHolidayType(e.target.value)} className="rounded-xl border border-[#DED6C1] bg-white px-2.5 py-2 font-semibold">
            <option value="ALL">All Holiday Types</option>
            {HOLIDAY_CLASS_OPTIONS.map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}
          </select>
          <select value={wfStatus} onChange={(e) => setWfStatus(e.target.value)} className="rounded-xl border border-[#DED6C1] bg-white px-2.5 py-2 font-semibold">
            <option value="ALL">All Workflow Statuses</option>
            {WORKFLOW_OPTIONS.map((w) => <option key={w} value={w}>{w}</option>)}
          </select>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search festival or GO No..." className="col-span-2 rounded-xl border border-[#DED6C1] bg-white px-3 py-2" />
        </div>
      </MithraCard>

      {viewMode === 'calendar' ? (
        <MithraCard className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-sm font-bold text-[#0F3D2E]">
              {MONTHS_LIST[calMonth - 1]?.name} {year} — Festival & TN Holiday Grid
            </h3>
            <span className="text-xs text-[#5C665E]">Select a month in the filter above to switch months</span>
          </div>
          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-[#0F3D2E]">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="rounded bg-[#0F3D2E] py-1.5 text-[#FBF3DC]">{d}</div>
            ))}
            {Array.from({ length: firstDow }).map((_, i) => <div key={`e-${i}`} className="min-h-[78px] rounded-xl bg-[#FDFBF4]" />)}
            {Array.from({ length: daysInCalMonth }).map((_, idx) => {
              const day = idx + 1;
              const iso = `${year}-${String(calMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const dayItems = rows.filter((r) => {
                const s = String(r.start_date_str || r.start_date_ist).slice(0, 10);
                const e = String(r.end_date_str || r.end_date_ist).slice(0, 10);
                return iso >= s && iso <= e;
              });
              return (
                <div key={iso} className="min-h-[78px] rounded-xl border border-[#E6DEC8] bg-white p-1.5 text-left">
                  <div className="text-[11px] font-extrabold text-[#0F3D2E]">{day}</div>
                  <div className="mt-1 space-y-0.5">
                    {dayItems.slice(0, 3).map((it) => (
                      <div
                        key={String(it.id)}
                        className={`truncate rounded px-1 py-0.5 text-[9px] font-bold ${
                          it.holiday_classification !== 'NONE'
                            ? 'bg-red-100 text-red-800'
                            : it.is_tentative
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-emerald-50 text-emerald-900'
                        }`}
                        title={String(it.master_name_en)}
                      >
                        {String(it.master_name_en)}
                      </div>
                    ))}
                    {dayItems.length > 3 && <div className="text-[9px] font-bold text-[#8F6E13]">+{dayItems.length - 3} more</div>}
                  </div>
                </div>
              );
            })}
          </div>
        </MithraCard>
      ) : (
        <MithraCard className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0F3D2E] text-[#FBF3DC]">
                <tr>
                  <th className="px-4 py-3">Date (IST)</th>
                  <th className="px-4 py-3">Festival</th>
                  <th className="px-4 py-3">TN Holiday / GO</th>
                  <th className="px-4 py-3">Regions & Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Workflow Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9D8] bg-white">
                {loading ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-[#5C665E]">Loading yearly occurrences...</td></tr>
                ) : rows.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-[#5C665E]">No occurrences match these filters for {year}. Use "Calendar Year Management" to generate or click Add.</td></tr>
                ) : (
                  rows.map((r) => {
                    const start = String(r.start_date_str || r.start_date_ist).slice(0, 10);
                    const end = String(r.end_date_str || r.end_date_ist).slice(0, 10);
                    const tamilLbl = (r.tamil_date_label ?? {}) as { ta?: string; en?: string };
                    return (
                      <tr key={String(r.id)} className="hover:bg-[#FDFBF4]">
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <div className="font-bold text-[#0F3D2E]">{start}{end !== start ? ` → ${end}` : ''}</div>
                          {tamilLbl.ta && <div className="text-[10.5px] text-[#5C665E]">{tamilLbl.ta}</div>}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-bold text-[#0F3D2E]">{String(r.override_title_ta || r.master_name_ta)}</div>
                          <div className="text-[11px] text-[#5C665E]">{String(r.override_title_en || r.master_name_en)}</div>
                          <div className="text-[10px] text-[#8F6E13]">{String(r.category_en)}</div>
                        </td>
                        <td className="px-4 py-2.5 space-y-1">
                          <HolidayBadge cls={String(r.holiday_classification)} />
                          {Boolean(r.govt_order_number) && (
                            <div className="text-[10px] font-semibold text-[#0F3D2E]">GO: {String(r.govt_order_number)}</div>
                          )}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="text-[10px] font-bold text-[#0F3D2E]">{String(r.date_calculation_type)}</div>
                          <div className="text-[10px] text-[#5C665E]">{Array.isArray(r.regions) ? r.regions.join(', ') : ''}</div>
                        </td>
                        <td className="px-4 py-2.5">
                          <WorkflowBadge status={String(r.workflow_status)} tentative={Boolean(r.is_tentative)} />
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-wrap justify-end gap-1">
                            <button type="button" onClick={() => openEdit(r)} className="rounded-lg border border-[#DED6C1] bg-[#FDFBF4] px-2 py-1 text-[10.5px] font-bold text-[#0F3D2E]">Edit</button>
                            {['DRAFT', 'TENTATIVE', 'UNDER_VERIFICATION'].includes(String(r.workflow_status)) && (
                              <button type="button" onClick={() => void handleVerify(String(r.id), Boolean(r.is_islamic_lunar))} className="rounded-lg bg-sky-700 px-2 py-1 text-[10.5px] font-bold text-white">
                                {r.is_islamic_lunar ? 'Confirm' : 'Verify'}
                              </button>
                            )}
                            {['VERIFIED', 'OFFICIALLY_CONFIRMED', 'TENTATIVE'].includes(String(r.workflow_status)) && (
                              <button type="button" onClick={() => void handleApprove(String(r.id))} className="rounded-lg bg-emerald-700 px-2 py-1 text-[10.5px] font-bold text-white">
                                Approve
                              </button>
                            )}
                            <button type="button" onClick={() => void handleDelete(String(r.id))} className="rounded-lg border border-red-200 bg-red-50 p-1 text-red-700">
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </MithraCard>
      )}

      {/* Add / Edit Occurrence Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleSave} className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#C59B27]/60 bg-[#FDFBF4] p-5 shadow-2xl space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-[#E6DEC8] pb-2">
              <h3 className="font-serif text-base font-bold text-[#0F3D2E]">
                {editingId ? 'Edit Yearly Festival / Holiday' : tnHolidaysOnly ? 'Add Tamil Nadu Government Holiday' : 'Add Yearly Festival Occurrence'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}><X className="h-4 w-4" /></button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="font-bold text-[#0F3D2E]">Festival Master *</label>
                <select required disabled={Boolean(editingId)} value={form.festivalId} onChange={(e) => setForm((s) => ({ ...s, festivalId: e.target.value }))} className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2">
                  {masters.map((m) => <option key={String(m.id)} value={String(m.id)}>{String(m.name_en)} — {String(m.name_ta)} ({String(m.festival_code)})</option>)}
                </select>
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">Start Date (IST) *</label>
                <input required type="date" value={form.startDateIst} onChange={(e) => setForm((s) => ({ ...s, startDateIst: e.target.value, endDateIst: s.endDateIst < e.target.value ? e.target.value : s.endDateIst }))} className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2" />
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">End Date (IST) *</label>
                <input required type="date" value={form.endDateIst} onChange={(e) => setForm((s) => ({ ...s, endDateIst: e.target.value }))} className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2" />
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">Date Calculation Type</label>
                <select value={form.dateCalculationType} onChange={(e) => setForm((s) => ({ ...s, dateCalculationType: e.target.value }))} className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2">
                  {CALC_TYPE_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">Tamil Nadu Holiday Classification</label>
                <select value={form.holidayClassification} onChange={(e) => setForm((s) => ({ ...s, holidayClassification: e.target.value }))} className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2 font-bold">
                  {HOLIDAY_CLASS_OPTIONS.map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}
                </select>
              </div>
              {form.holidayClassification !== 'NONE' && (
                <>
                  <div>
                    <label className="font-bold text-[#991B1B]">TN Government Order (G.O.) No *</label>
                    <input value={form.govtOrderNumber} onChange={(e) => setForm((s) => ({ ...s, govtOrderNumber: e.target.value }))} placeholder="e.g. G.O. (Ms) No. 782" className="mt-1 w-full rounded-xl border border-red-200 bg-white px-3 py-2" />
                  </div>
                  <div>
                    <label className="font-bold text-[#991B1B]">G.O. Date</label>
                    <input type="date" value={form.govtOrderDate} onChange={(e) => setForm((s) => ({ ...s, govtOrderDate: e.target.value }))} className="mt-1 w-full rounded-xl border border-red-200 bg-white px-3 py-2" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="font-bold text-[#991B1B]">Official TN Govt Source URL</label>
                    <input value={form.govtOrderSourceUrl} onChange={(e) => setForm((s) => ({ ...s, govtOrderSourceUrl: e.target.value }))} placeholder="https://www.tn.gov.in/..." className="mt-1 w-full rounded-xl border border-red-200 bg-white px-3 py-2" />
                  </div>
                </>
              )}
              <div>
                <label className="font-bold text-[#0F3D2E]">Verification Source</label>
                <select value={form.sourceId} onChange={(e) => setForm((s) => ({ ...s, sourceId: e.target.value }))} className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2">
                  <option value="">Optional Source Reference</option>
                  {sources.map((sc) => <option key={String(sc.id)} value={String(sc.id)}>{String(sc.title)} ({String(sc.source_type)})</option>)}
                </select>
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">Display Priority (1–100)</label>
                <input type="number" min={1} max={100} value={form.displayPriority} onChange={(e) => setForm((s) => ({ ...s, displayPriority: e.target.value }))} className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2" />
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold text-[#0F3D2E]">Admin Notes</label>
                <textarea rows={2} value={form.adminNotes} onChange={(e) => setForm((s) => ({ ...s, adminNotes: e.target.value }))} className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white p-2" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <MithraButton variant="outline" size="sm" type="button" onClick={() => setModalOpen(false)}>Cancel</MithraButton>
              <MithraButton variant="primary" size="sm" type="submit">Save Occurrence</MithraButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// Named wrappers for submenus 3–8
export const YearlyFestivalCalendarPage = () => (
  <YearlyFestivalOccurrencesView
    title="Yearly Festival Calendar"
    subtitle="Manage annual India-wide festivals and Tamil Nadu government holidays in Calendar Grid or Table View."
  />
);
export const TnGovtHolidaysPage = () => (
  <YearlyFestivalOccurrencesView
    title="Tamil Nadu Government Holidays"
    subtitle="Dedicated registry for officially notified Tamil Nadu Public, Optional, and National Holidays with G.O. verification."
    tnHolidaysOnly
  />
);
export const NationalDaysCmsPage = () => (
  <YearlyFestivalOccurrencesView
    title="Indian National Days"
    subtitle="Republic Day, Independence Day, Gandhi Jayanti, and national commemorations."
    presetCategory="NATIONAL_DAYS"
  />
);
export const ReligiousFestivalsCmsPage = () => (
  <YearlyFestivalOccurrencesView
    title="Religious Festivals (Multi-Faith India)"
    subtitle="Tamil, Hindu, Islamic (tentative until moon sighting), Christian, Jain, Buddhist, and Sikh festivals."
    presetReligion="HINDU"
  />
);
export const FastingObservancesCmsPage = () => (
  <YearlyFestivalOccurrencesView
    title="Fasting & Monthly Observances"
    subtitle="Amavasai, Pournami, Ekadashi, Pradosham, and Sashti calculated from the internal DE440s Panchangam engine."
    presetCategory="FASTING_OBSERVANCES"
  />
);
export const RegionalFestivalsCmsPage = () => (
  <YearlyFestivalOccurrencesView
    title="Regional State Festivals (India-Wide)"
    subtitle="State-scoped cultural festivals (Onam, Vishu, Durga Puja, Chhath Puja, Vaisakhi, Ugadi) kept strictly separate from TN Govt Holidays."
    regionalFocus
  />
);

// ============================================================================
// 9. FESTIVAL IMAGES & CONTENT (/calendar-cms/assets)
// ============================================================================

export function FestivalAssetsPage() {
  const { currentStaffId, showToast } = useAdminStore();
  const [assets, setAssets] = useState<Array<Record<string, unknown>>>([]);
  const [title, setTitle] = useState('');
  const [assetKind, setAssetKind] = useState<'FESTIVAL_IMAGE' | 'GOVT_ORDER_PDF' | 'SOURCE_DOCUMENT'>('FESTIVAL_IMAGE');
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await MithraApi.adminCalGetAssets(currentStaffId);
      setAssets(res || []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load assets');
    }
  }, [currentStaffId, showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUpload = (file: File) => {
    setUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await MithraApi.adminCalUploadAsset(currentStaffId, {
          assetKind,
          title: title.trim() || file.name,
          fileName: file.name,
          mimeType: file.type,
          base64Data: String(reader.result || ''),
        });
        setTitle('');
        showToast('Asset uploaded successfully.');
        await load();
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Upload failed');
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Festival Images & Government Order Documents"
        subtitle="Upload verified festival artwork (JPG/PNG/WEBP) and official Tamil Nadu Government Order PDFs (max 8 MB)."
      />
      <MithraCard className="p-4 flex flex-wrap items-center gap-3 text-xs">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Asset title (e.g. TN 2027 Holiday G.O.)" className="flex-1 min-w-[200px] rounded-xl border border-[#DED6C1] px-3 py-2" />
        <select value={assetKind} onChange={(e) => setAssetKind(e.target.value as typeof assetKind)} className="rounded-xl border border-[#DED6C1] bg-white px-3 py-2 font-semibold">
          <option value="FESTIVAL_IMAGE">Festival Image</option>
          <option value="GOVT_ORDER_PDF">TN Government Order PDF</option>
          <option value="SOURCE_DOCUMENT">Source Document</option>
        </select>
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-4 py-2 font-bold text-[#FBF3DC]">
          <Upload className="h-3.5 w-3.5" /> {uploading ? 'Uploading...' : 'Select File'}
          <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUpload(f); }} />
        </label>
      </MithraCard>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {assets.map((a) => (
          <MithraCard key={String(a.id)} className="p-3.5 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <PillBadge tone={a.asset_kind === 'GOVT_ORDER_PDF' ? 'gold' : 'green'}>{String(a.asset_kind)}</PillBadge>
              <span className="text-[10px] text-[#5C665E]">{Math.round(Number(a.file_size_bytes) / 1024)} KB</span>
            </div>
            <div className="font-bold text-[#0F3D2E] truncate">{String(a.title)}</div>
            {String(a.mime_type).startsWith('image/') && (
              <img src={resolveAssetUrl(a.asset_url) || ''} alt={String(a.title)} className="h-28 w-full rounded-xl object-cover border border-[#E6DEC8]" />
            )}
            <a href={resolveAssetUrl(a.asset_url) || '#'} target="_blank" rel="noreferrer" className="inline-block font-bold text-[#0F3D2E] underline">
              Open / Preview Asset ↗
            </a>
          </MithraCard>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 10. SOURCES & VERIFICATION (/calendar-cms/sources)
// ============================================================================

export function FestivalSourcesPage() {
  const { currentStaffId, showToast } = useAdminStore();
  const [sources, setSources] = useState<Array<Record<string, unknown>>>([]);
  const [form, setForm] = useState({
    sourceType: 'GOVT_ORDER',
    title: '',
    sourceUrl: '',
    documentReference: '',
    publicationDate: '',
    notes: '',
  });

  const load = useCallback(async () => {
    try {
      const res = await MithraApi.adminCalGetSources(currentStaffId);
      setSources(res || []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load sources');
    }
  }, [currentStaffId, showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await MithraApi.adminCalCreateSource(currentStaffId, {
        ...form,
        publicationDate: form.publicationDate || null,
      });
      setForm({ sourceType: 'GOVT_ORDER', title: '', sourceUrl: '', documentReference: '', publicationDate: '', notes: '' });
      showToast('Verification source registered.');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add source');
    }
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Sources & Verification Registry"
        subtitle="Track official Tamil Nadu Government Orders, official websites, religious authority announcements, and Panchangam references."
      />
      <MithraCard className="p-4">
        <form onSubmit={handleAdd} className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
          <select value={form.sourceType} onChange={(e) => setForm((s) => ({ ...s, sourceType: e.target.value }))} className="rounded-xl border border-[#DED6C1] bg-white px-3 py-2 font-semibold">
            <option value="GOVT_ORDER">Government Order (G.O.)</option>
            <option value="GOVT_WEBSITE">Official Government Website</option>
            <option value="RELIGIOUS_AUTHORITY">Religious Authority Announcement</option>
            <option value="PANCHANGAM_REF">Panchangam Reference</option>
            <option value="OFFICIAL_CALENDAR">Official Calendar Publication</option>
            <option value="EDITORIAL_REF">Editorial Reference</option>
          </select>
          <input required value={form.title} onChange={(e) => setForm((s) => ({ ...s, title: e.target.value }))} placeholder="Source Title *" className="rounded-xl border border-[#DED6C1] px-3 py-2" />
          <input value={form.documentReference} onChange={(e) => setForm((s) => ({ ...s, documentReference: e.target.value }))} placeholder="Document / G.O. Ref No" className="rounded-xl border border-[#DED6C1] px-3 py-2" />
          <input value={form.sourceUrl} onChange={(e) => setForm((s) => ({ ...s, sourceUrl: e.target.value }))} placeholder="Official Source URL" className="rounded-xl border border-[#DED6C1] px-3 py-2" />
          <input type="date" value={form.publicationDate} onChange={(e) => setForm((s) => ({ ...s, publicationDate: e.target.value }))} className="rounded-xl border border-[#DED6C1] px-3 py-2" />
          <MithraButton variant="primary" size="sm" type="submit"><Plus className="h-3.5 w-3.5" /> Register Source</MithraButton>
        </form>
      </MithraCard>

      <MithraCard className="overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#0F3D2E] text-[#FBF3DC]">
            <tr>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Title & Ref</th>
              <th className="px-4 py-3">Official URL</th>
              <th className="px-4 py-3">Verified By</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE9D8] bg-white">
            {sources.length === 0 ? (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-[#5C665E]">No sources registered yet.</td></tr>
            ) : (
              sources.map((s) => (
                <tr key={String(s.id)}>
                  <td className="px-4 py-2.5"><PillBadge tone="gold">{String(s.source_type)}</PillBadge></td>
                  <td className="px-4 py-2.5">
                    <div className="font-bold text-[#0F3D2E]">{String(s.title)}</div>
                    <div className="text-[10px] text-[#5C665E]">{String(s.document_reference || '—')}</div>
                  </td>
                  <td className="px-4 py-2.5 text-[11px] text-sky-700 truncate max-w-[220px]">{String(s.source_url || '—')}</td>
                  <td className="px-4 py-2.5 text-[11px] text-[#5C665E]">{String(s.verified_by_name || 'Admin')}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </MithraCard>
    </div>
  );
}

// ============================================================================
// 11. CALENDAR YEAR MANAGEMENT & ANNUAL GENERATOR (/calendar-cms/years)
// ============================================================================

export function CalendarYearGeneratorPage() {
  const { currentStaffId, showToast } = useAdminStore();
  const [year, setYear] = useState(2027);
  const [report, setReport] = useState<Record<string, unknown> | null>(null);
  const [busy, setBusy] = useState(false);
  const [overrideReason, setOverrideReason] = useState('');

  const loadReport = useCallback(async () => {
    try {
      const res = await MithraApi.adminCalGetMissingReport(currentStaffId, year);
      setReport(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load year readiness report');
    }
  }, [currentStaffId, year, showToast]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handleGenerate = async () => {
    setBusy(true);
    try {
      const res = await MithraApi.adminCalGenerateYear(currentStaffId, year, {
        includeFixedDates: true,
        includePanchangamObservances: true,
      });
      showToast(`Generated ${Number(res.fixedGenerated ?? 0)} fixed & ${Number(res.panchangamGenerated ?? 0)} DE440s Panchangam dates for ${year}.`);
      await loadReport();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Generation failed');
    } finally {
      setBusy(false);
    }
  };

  const handleApproveYear = async () => {
    setBusy(true);
    try {
      await MithraApi.adminCalApproveYear(currentStaffId, year);
      showToast(`Approved all verified occurrences for ${year}.`);
      await loadReport();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Approve failed');
    } finally {
      setBusy(false);
    }
  };

  const handlePublishYear = async (override = false) => {
    if (override && !overrideReason.trim()) {
      showToast('Super Admin override requires a mandatory audit note.');
      return;
    }
    setBusy(true);
    try {
      const res = await MithraApi.adminCalPublishYear(currentStaffId, year, {
        overrideValidation: override,
        overrideReason: override ? overrideReason.trim() : undefined,
      });
      showToast(`Published ${Number(res.publishedCount ?? 0)} occurrences for ${year} (Sync v${Number(res.syncVersion ?? 1)}).`);
      setOverrideReason('');
      await loadReport();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Publish blocked');
    } finally {
      setBusy(false);
    }
  };

  const summary = (report?.summary ?? {}) as Record<string, number>;
  const blockers = (report?.blockers ?? []) as string[];
  const warnings = (report?.warnings ?? []) as string[];
  const yearRec = (report?.yearRecord ?? {}) as Record<string, unknown>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle
          title="Calendar Year Management & Annual Generator"
          subtitle="Generate fixed-date festivals + DE440s Panchangam observances, inspect missing-data blockers, approve, and publish for Website & Android Offline Sync."
        />
        <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="rounded-xl border border-[#C59B27]/60 bg-white px-3 py-2 text-xs font-bold text-[#0F3D2E]">
          {YEARS_LIST.map((y) => <option key={y} value={y}>Year {y}</option>)}
        </select>
      </div>

      <MithraCard className="p-5 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-serif text-base font-bold text-[#0F3D2E]">
              Year {year} Festival Lifecycle — Status: <WorkflowBadge status={String(yearRec.festival_workflow_status || 'DRAFT')} />
            </div>
            <div className="text-[11px] text-[#5C665E]">
              Offline Sync Version: <b>v{Number(yearRec.festival_sync_version ?? 0)}</b> · Total Occurrences: <b>{summary.total_occurrences ?? 0}</b> · TN Govt Holidays: <b>{summary.tn_holidays_total ?? 0}</b>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <MithraButton variant="outline" size="sm" onClick={() => void handleGenerate()} disabled={busy}>
              <Sparkles className="h-3.5 w-3.5" /> 1. Generate Fixed & DE440s Dates
            </MithraButton>
            <MithraButton variant="outline" size="sm" onClick={() => void handleApproveYear()} disabled={busy}>
              <CheckCircle2 className="h-3.5 w-3.5" /> 2. Approve Year
            </MithraButton>
            <MithraButton variant="primary" size="sm" onClick={() => void handlePublishYear(false)} disabled={busy}>
              <CalendarCheck2 className="h-3.5 w-3.5" /> 3. Publish Year
            </MithraButton>
          </div>
        </div>

        {/* Missing-Data Pre-Publish Report */}
        {blockers.length > 0 && (
          <div className="space-y-2 rounded-xl border border-red-200 bg-red-50/80 p-4">
            <div className="font-bold text-red-900">Publish Validation Blockers ({blockers.length})</div>
            <ul className="list-disc pl-5 space-y-1 text-red-800">
              {blockers.map((b, i) => <li key={i}>{b}</li>)}
            </ul>
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-red-200 pt-3">
              <input
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="Super Admin mandatory audit reason for publish override..."
                className="flex-1 min-w-[240px] rounded-xl border border-red-300 bg-white px-3 py-1.5"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void handlePublishYear(true)}
                className="rounded-xl bg-red-700 px-3 py-1.5 font-bold text-white hover:bg-red-800"
              >
                Super Admin Override & Publish
              </button>
            </div>
          </div>
        )}

        {warnings.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
            <b>Advisory Warnings:</b> {warnings.join(' · ')}
          </div>
        )}
      </MithraCard>
    </div>
  );
}

// ============================================================================
// 12. IMPORT & EXPORT (/calendar-cms/import-export)
// ============================================================================

export function FestivalImportExportPage() {
  const { currentStaffId, showToast } = useAdminStore();
  const [year, setYear] = useState(2027);
  const [csvText, setCsvText] = useState(
    'festival_code,start_date_ist,end_date_ist,holiday_classification,holiday_region_code,govt_order_number,govt_order_date,notes\nREPUBLIC_DAY,2027-01-26,2027-01-26,TN_NATIONAL_HOLIDAY,TN,,,'
  );
  const [validation, setValidation] = useState<Record<string, unknown> | null>(null);
  const [busy, setBusy] = useState(false);

  const handleValidate = async () => {
    setBusy(true);
    try {
      const res = await MithraApi.adminCalValidateImport(currentStaffId, csvText);
      setValidation(res);
      showToast(`Validated: ${Number(res.validCount ?? 0)} valid, ${Number(res.errorCount ?? 0)} errors, ${Number(res.duplicateCount ?? 0)} duplicates.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Validation failed');
    } finally {
      setBusy(false);
    }
  };

  const handleCommit = async () => {
    const rows = (validation?.validRows ?? []) as Array<Record<string, unknown>>;
    if (!rows.length) return;
    setBusy(true);
    try {
      const res = await MithraApi.adminCalCommitImport(currentStaffId, rows);
      showToast(`Imported ${Number(res.importedCount ?? 0)} rows for Admin review (never auto-published).`);
      setValidation(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Festival & TN Holiday Import / Export"
        subtitle="Validate CSV imports with error & duplicate detection before saving; export Yearly Calendars, TN Holidays, and Categories in CSV or Excel."
      />

      {/* Export Controls */}
      <MithraCard className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-bold text-[#0F3D2E]">Export Year:</span>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="rounded-xl border border-[#DED6C1] bg-white px-3 py-1.5 font-bold">
            {YEARS_LIST.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <MithraButton variant="outline" size="sm" onClick={() => void downloadCalendarExport(currentStaffId, 'year', year, 'csv')}>
            <Download className="h-3.5 w-3.5" /> Yearly CSV
          </MithraButton>
          <MithraButton variant="outline" size="sm" onClick={() => void downloadCalendarExport(currentStaffId, 'year', year, 'excel')}>
            <FileSpreadsheet className="h-3.5 w-3.5" /> Yearly Excel
          </MithraButton>
          <MithraButton variant="outline" size="sm" onClick={() => void downloadCalendarExport(currentStaffId, 'holidays', year, 'csv')}>
            <Landmark className="h-3.5 w-3.5" /> TN Holidays CSV
          </MithraButton>
          <MithraButton variant="gold" size="sm" onClick={() => void downloadCalendarExport(currentStaffId, 'categories', year, 'csv')}>
            <Download className="h-3.5 w-3.5" /> Categories CSV
          </MithraButton>
        </div>
      </MithraCard>

      {/* Validated CSV Import */}
      <MithraCard className="p-5 space-y-3 text-xs">
        <div className="font-serif text-sm font-bold text-[#0F3D2E]">Validated Bulk CSV Import</div>
        <textarea
          rows={6}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          className="w-full rounded-xl border border-[#DED6C1] bg-white p-3 font-mono text-[11px]"
        />
        <div className="flex gap-2">
          <MithraButton variant="outline" size="sm" onClick={() => void handleValidate()} disabled={busy}>
            1. Validate & Preview CSV
          </MithraButton>
          {Boolean(validation && Number(validation.validCount ?? 0) > 0) && (
            <MithraButton variant="primary" size="sm" onClick={() => void handleCommit()} disabled={busy}>
              2. Confirm & Import ({Number(validation?.validCount)} Rows)
            </MithraButton>
          )}
        </div>
        {validation && (
          <div className="rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3 space-y-1">
            <div>
              Valid: <b className="text-emerald-700">{Number(validation.validCount)}</b> · Errors:{' '}
              <b className="text-red-700">{Number(validation.errorCount)}</b> · Duplicates:{' '}
              <b className="text-amber-700">{Number(validation.duplicateCount)}</b>
            </div>
            {((validation.errors ?? []) as Array<{ rowNumber: number; message: string }>).map((e, i) => (
              <div key={i} className="text-red-700">Row {e.rowNumber}: {e.message}</div>
            ))}
          </div>
        )}
      </MithraCard>
    </div>
  );
}

// ============================================================================
// 13. FESTIVAL SETTINGS & CATEGORY MANAGER (/calendar-cms/settings)
// ============================================================================

export function FestivalSettingsPage() {
  const { currentStaffId, showToast } = useAdminStore();
  const [categories, setCategories] = useState<Array<Record<string, unknown>>>([]);
  const [settings, setSettings] = useState({
    requireGovtOrderForTnHolidays: true,
    enforceIslamicTentativeUntilConfirmed: true,
    blockPublishWhenTnHolidaysIncomplete: true,
    minRequiredTnPublicHolidays: 1,
    allowSuperAdminPublishOverride: true,
  });
  const [newCat, setNewCat] = useState({ code: '', nameTa: '', nameEn: '', colorHex: '#C59B27' });

  const load = useCallback(async () => {
    try {
      const [cData, sData] = await Promise.all([
        MithraApi.adminCalGetCategories(currentStaffId),
        MithraApi.adminCalGetFestivalSettings(currentStaffId),
      ]);
      setCategories(cData || []);
      if (sData) {
        setSettings({
          requireGovtOrderForTnHolidays: sData.require_govt_order_for_tn_holidays !== false,
          enforceIslamicTentativeUntilConfirmed: sData.enforce_islamic_tentative_until_confirmed !== false,
          blockPublishWhenTnHolidaysIncomplete: sData.block_publish_when_tn_holidays_incomplete !== false,
          minRequiredTnPublicHolidays: Number(sData.min_required_tn_public_holidays ?? 1),
          allowSuperAdminPublishOverride: sData.allow_super_admin_publish_override !== false,
        });
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load settings');
    }
  }, [currentStaffId, showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await MithraApi.adminCalUpdateFestivalSettings(currentStaffId, settings);
      showToast('Festival governance settings saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await MithraApi.adminCalCreateCategory(currentStaffId, {
        code: newCat.code.trim().toUpperCase().replace(/[^A-Z0-9_]+/g, '_'),
        nameTa: newCat.nameTa.trim() || newCat.nameEn.trim(),
        nameEn: newCat.nameEn.trim(),
        colorHex: newCat.colorHex,
      });
      setNewCat({ code: '', nameTa: '', nameEn: '', colorHex: '#C59B27' });
      showToast('New festival category created.');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Category create failed');
    }
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Festival Settings & Category Management"
        subtitle="Configure publish validation guardrails, Tamil Nadu holiday G.O. rules, Islamic tentative enforcement, and custom categories."
      />
      <MithraCard className="p-5">
        <form onSubmit={handleSaveSettings} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(
              [
                ['requireGovtOrderForTnHolidays', 'Require TN Government Order reference for TN Holidays'],
                ['enforceIslamicTentativeUntilConfirmed', 'Keep Islamic lunar dates Tentative until officially confirmed'],
                ['blockPublishWhenTnHolidaysIncomplete', 'Block year publishing when mandatory TN Holidays are missing'],
                ['allowSuperAdminPublishOverride', 'Allow Super Admin audited override on publish'],
              ] as const
            ).map(([k, lbl]) => (
              <label key={k} className="flex items-center justify-between rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3 font-semibold text-[#0F3D2E]">
                <span>{lbl}</span>
                <input type="checkbox" checked={Boolean(settings[k])} onChange={(e) => setSettings((s) => ({ ...s, [k]: e.target.checked }))} className="h-4 w-4 accent-[#0F3D2E]" />
              </label>
            ))}
          </div>
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2">
              <span className="font-bold text-[#0F3D2E]">Min Required TN Public Holidays:</span>
              <input type="number" min={0} max={50} value={settings.minRequiredTnPublicHolidays} onChange={(e) => setSettings((s) => ({ ...s, minRequiredTnPublicHolidays: Number(e.target.value) }))} className="w-20 rounded-xl border border-[#DED6C1] px-2.5 py-1.5" />
            </div>
            <MithraButton variant="primary" size="sm" type="submit"><Save className="h-3.5 w-3.5" /> Save Rules</MithraButton>
          </div>
        </form>
      </MithraCard>

      <MithraCard className="p-5 space-y-3 text-xs">
        <h3 className="font-serif text-sm font-bold text-[#0F3D2E]">Festival Categories ({categories.length})</h3>
        <form onSubmit={handleAddCategory} className="flex flex-wrap gap-2">
          <input required value={newCat.code} onChange={(e) => setNewCat((s) => ({ ...s, code: e.target.value }))} placeholder="CODE (e.g. TEMPLE_FEST)" className="rounded-xl border border-[#DED6C1] px-3 py-1.5 font-mono" />
          <input required value={newCat.nameEn} onChange={(e) => setNewCat((s) => ({ ...s, nameEn: e.target.value }))} placeholder="English Name" className="rounded-xl border border-[#DED6C1] px-3 py-1.5" />
          <input value={newCat.nameTa} onChange={(e) => setNewCat((s) => ({ ...s, nameTa: e.target.value }))} placeholder="தமிழ் பெயர்" className="rounded-xl border border-[#DED6C1] px-3 py-1.5" />
          <input type="color" value={newCat.colorHex} onChange={(e) => setNewCat((s) => ({ ...s, colorHex: e.target.value }))} className="h-8 w-12 rounded border border-[#DED6C1]" />
          <MithraButton variant="primary" size="sm" type="submit"><Plus className="h-3.5 w-3.5" /> Add Category</MithraButton>
        </form>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => (
            <div key={String(c.id)} className="flex items-center justify-between rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] px-3 py-2">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: String(c.color_hex) }} />
                <div>
                  <div className="font-bold text-[#0F3D2E]">{String(c.name_en)}</div>
                  <div className="text-[10px] text-[#5C665E]">{String(c.name_ta)} · {Number(c.masters_count)} masters</div>
                </div>
              </div>
              <PillBadge tone={c.is_active ? 'green' : 'neutral'}>{c.is_active ? 'ACTIVE' : 'OFF'}</PillBadge>
            </div>
          ))}
        </div>
      </MithraCard>
    </div>
  );
}

// ============================================================================
// 14. AUDIT HISTORY (/calendar-cms/audit)
// ============================================================================

export function FestivalAuditHistoryPage() {
  const { currentStaffId, showToast } = useAdminStore();
  const [logs, setLogs] = useState<Array<Record<string, unknown>>>([]);

  useEffect(() => {
    MithraApi.adminCalGetFestivalAuditLogs(currentStaffId, 150)
      .then((res) => setLogs(res || []))
      .catch((err) => showToast(err instanceof Error ? err.message : 'Failed to load audit logs'));
  }, [currentStaffId, showToast]);

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Festival & Holiday Audit History"
        subtitle="Immutable record of all master updates, TN holiday verifications, approvals, Super Admin overrides, and year publications."
      />
      <MithraCard className="overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#0F3D2E] text-[#FBF3DC]">
            <tr>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Entity</th>
              <th className="px-4 py-3">Summary</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Timestamp (IST)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE9D8] bg-white">
            {logs.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-[#5C665E]">No audit events recorded yet.</td></tr>
            ) : (
              logs.map((l) => (
                <tr key={String(l.id)}>
                  <td className="px-4 py-2 font-bold text-[#0F3D2E]">{String(l.action)}</td>
                  <td className="px-4 py-2"><PillBadge tone="neutral">{String(l.entity_type)}</PillBadge></td>
                  <td className="px-4 py-2">{String(l.summary)}</td>
                  <td className="px-4 py-2 text-[#5C665E]">{String(l.actor_name)} ({String(l.actor_role)})</td>
                  <td className="px-4 py-2 text-[11px] text-[#5C665E]">
                    {new Date(String(l.created_at)).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </MithraCard>
    </div>
  );
}
