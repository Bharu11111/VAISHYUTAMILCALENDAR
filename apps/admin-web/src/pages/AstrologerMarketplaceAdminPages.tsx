import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Crown,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  History,
  Layers,
  MapPin,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import { MithraButton, MithraCard as SectionCard } from '@mithra/ui';
import { getStoredStaffToken, MithraApi, resolveApiBaseUrl } from '@mithra/api-client';
import { useAdminStore } from '../store/useAdminStore';

// ============================================================================
// SHARED CONSTANTS, TYPES & HELPERS
// ============================================================================

const ALL_PLAN_FEATURES: Array<{ key: string; label: string; group: string }> = [
  { key: 'HOME_FEATURED_LISTING', label: 'Home Featured Listing', group: 'Home Page' },
  { key: 'TOP_LISTING', label: 'Top Listing Priority', group: 'Directory' },
  { key: 'MIDDLE_LISTING', label: 'Middle Listing Priority', group: 'Directory' },
  { key: 'BOTTOM_LISTING', label: 'Bottom Listing Slot', group: 'Directory' },
  { key: 'STATE_LEVEL_LISTING', label: 'State-Level Targeting', group: 'Location' },
  { key: 'DISTRICT_LEVEL_LISTING', label: 'District-Level Targeting', group: 'Location' },
  { key: 'CITY_LEVEL_LISTING', label: 'City-Level Targeting', group: 'Location' },
  { key: 'MULTI_DISTRICT_SELECTION', label: 'Multi-District Selection', group: 'Location' },
  { key: 'PRIORITY_SEARCH_LISTING', label: 'Priority Search Ranking', group: 'Discovery' },
  { key: 'PREMIUM_BADGE', label: 'Premium Crown Badge', group: 'Badges' },
  { key: 'VERIFIED_BADGE', label: 'Verified Trust Badge', group: 'Badges' },
];

const PLACEMENT_TYPE_OPTIONS: Array<{ value: string; label: string; group: string }> = [
  { value: 'HOME_TOP', label: 'Home Page — Top Featured', group: 'Home Page' },
  { value: 'HOME_MIDDLE', label: 'Home Page — Middle Section', group: 'Home Page' },
  { value: 'HOME_BOTTOM', label: 'Home Page — Bottom Section', group: 'Home Page' },
  { value: 'LISTING_TOP', label: 'Directory — Top Listing', group: 'Directory' },
  { value: 'LISTING_FEATURED', label: 'Directory — Featured Banner', group: 'Directory' },
  { value: 'STATE_LEVEL', label: 'State-Level Listing', group: 'Location' },
  { value: 'DISTRICT_LEVEL', label: 'District-Level Listing', group: 'Location' },
  { value: 'CITY_LEVEL', label: 'City-Level Listing', group: 'Location' },
  { value: 'CATEGORY_LEVEL', label: 'Specialization / Category Level', group: 'Category' },
];

const VALIDITY_UNITS = ['HOURS', 'DAYS', 'WEEKS', 'MONTHS', 'CUSTOM'] as const;
const SPECIALIZATION_OPTIONS = [
  'ஜாதகம்',
  'திருமண பொருத்தம்',
  'பிரசன்னம்',
  'வாஸ்து',
  'எண் கணிதம்',
  'முகூர்த்தம்',
  'நாடி ஜோதிடம்',
  'பரிகாரம்',
];

interface LocationBundle {
  states: Array<{ id: number; code: string; name_en: string; name_ta: string }>;
  districts: Array<{ id: number; state_id: number; name_en: string; name_ta: string }>;
  cities: Array<{ id: number; state_id: number; district_id: number; name_en: string; name_ta: string }>;
}

function getBilingualText(val: unknown, fallback = ''): string {
  if (!val) return fallback;
  if (typeof val === 'string') return val;
  const obj = val as { en?: string; ta?: string };
  return obj.en || obj.ta || fallback;
}

function getTamilText(val: unknown, fallback = ''): string {
  if (!val) return fallback;
  if (typeof val === 'string') return val;
  const obj = val as { en?: string; ta?: string };
  return obj.ta || obj.en || fallback;
}

function formatDateTime(v: unknown): string {
  if (!v) return '—';
  const dt = new Date(String(v));
  if (Number.isNaN(dt.getTime())) return String(v);
  return dt.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

function formatDateOnly(v: unknown): string {
  if (!v) return '—';
  const dt = new Date(String(v));
  if (Number.isNaN(dt.getTime())) return String(v);
  return dt.toLocaleDateString('en-IN', { dateStyle: 'medium' });
}

function formatInr(v: unknown): string {
  const num = Number(v ?? 0);
  return `₹${num.toLocaleString('en-IN')}`;
}

function resolvePhotoSrc(url: unknown): string | null {
  if (!url || typeof url !== 'string') return null;
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) return url;
  return `${resolveApiBaseUrl()}${url.startsWith('/') ? '' : '/'}${url}`;
}

function StatusBadge({ status }: { status: string }) {
  const s = (status || '').toUpperCase();
  const cls =
    s === 'APPROVED' || s === 'ACTIVE' || s === 'VERIFIED' || s === 'SUCCESS'
      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
      : s === 'PENDING'
        ? 'bg-amber-100 text-amber-800 border-amber-300'
        : s === 'SUSPENDED' || s === 'PAUSED' || s === 'EXPIRED'
          ? 'bg-orange-100 text-orange-800 border-orange-300'
          : s === 'ADMIN_WAIVED'
            ? 'bg-sky-100 text-sky-800 border-sky-300'
            : 'bg-red-100 text-red-800 border-red-300';
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${cls}`}>
      {s || 'UNKNOWN'}
    </span>
  );
}

function KpiCard({
  label,
  value,
  sub,
  tone = 'emerald',
}: {
  label: string;
  value: string | number;
  sub?: string;
  tone?: 'emerald' | 'gold' | 'amber' | 'rose';
}) {
  const accent =
    tone === 'gold'
      ? 'border-[#C59B27]/60 bg-gradient-to-br from-[#FBF3DC] to-[#FDFBF4]'
      : tone === 'amber'
        ? 'border-amber-300 bg-amber-50/70'
        : tone === 'rose'
          ? 'border-rose-300 bg-rose-50/70'
          : 'border-[#0F3D2E]/20 bg-white';
  return (
    <div className={`rounded-2xl border p-4 shadow-xs ${accent}`}>
      <div className="text-[11px] font-bold uppercase tracking-wider text-[#5C665E]">{label}</div>
      <div className="mt-1 font-serif text-2xl font-extrabold text-[#0F3D2E]">{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-[#5C665E]">{sub}</div>}
    </div>
  );
}

function useDynamicLocations() {
  const [locations, setLocations] = useState<LocationBundle>({ states: [], districts: [], cities: [] });
  const [loadingLocations, setLoadingLocations] = useState(true);

  useEffect(() => {
    let active = true;
    MithraApi.getMarketplaceLocations()
      .then((res) => {
        if (active && res) setLocations(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingLocations(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { locations, loadingLocations };
}

function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-2xl border border-[#C59B27]/60 bg-[#FDFBF4] p-5 shadow-2xl space-y-4">
        <div className="flex items-start gap-3">
          <div className={`rounded-xl p-2 ${danger ? 'bg-red-100 text-red-700' : 'bg-[#FBF3DC] text-[#8F6E13]'}`}>
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-serif text-base font-bold text-[#0F3D2E]">{title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-[#5C665E]">{message}</p>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <MithraButton variant="outline" size="sm" onClick={onCancel}>
            Cancel
          </MithraButton>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-xl px-4 py-2 text-xs font-bold text-white shadow-xs transition ${
              danger ? 'bg-red-700 hover:bg-red-800' : 'bg-[#0F3D2E] hover:bg-[#08241B]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 1. ASTROLOGER VERIFICATION MANAGEMENT PAGE
// ============================================================================

export function AstrologerVerificationAdminPage() {
  const { currentStaffId, showToast } = useAdminStore();
  const { locations } = useDynamicLocations();
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'>('ALL');
  const [districtFilter, setDistrictFilter] = useState('');
  const [searchText, setSearchText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Action modals
  const [inspectData, setInspectData] = useState<Record<string, unknown> | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [actionModal, setActionModal] = useState<{
    astrologer: Record<string, unknown>;
    action: 'APPROVE' | 'REJECT' | 'SUSPEND' | 'REACTIVATE';
  } | null>(null);
  const [adminRemarks, setAdminRemarks] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [authorizedFreeListing, setAuthorizedFreeListing] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Record<string, unknown> | null>(null);

  // Direct Create Astrologer Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createPhotoPreview, setCreatePhotoPreview] = useState<string | null>(null);
  const [createPhotoUrl, setCreatePhotoUrl] = useState<string | null>(null);
  const [createPhotoMediaId, setCreatePhotoMediaId] = useState<string | null>(null);
  const [createForm, setCreateForm] = useState({
    nameTa: '',
    nameEn: '',
    mobile: '',
    whatsapp: '',
    stateId: '',
    districtId: '',
    cityId: '',
    qualification: '',
    experienceYears: '10',
    aboutTa: '',
    aboutEn: '',
    services: ['ஜாதகம்', 'திருமண பொருத்தம்'] as string[],
    languages: ['Tamil', 'English'] as string[],
    approveImmediately: true,
    authorizedFreeListing: false,
  });

  const loadList = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await MithraApi.adminMktGetAstrologers(currentStaffId, {
        status: statusFilter,
        district: districtFilter || undefined,
        q: searchText.trim() || undefined,
      });
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load astrologers');
    } finally {
      setLoading(false);
    }
  }, [currentStaffId, statusFilter, districtFilter, searchText]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    let suspended = 0;
    for (const r of rows) {
      const st = String(r.verification_status ?? '');
      if (st === 'PENDING') pending++;
      else if (st === 'APPROVED') approved++;
      else if (st === 'REJECTED') rejected++;
      else if (st === 'SUSPENDED') suspended++;
    }
    return { total: rows.length, pending, approved, rejected, suspended };
  }, [rows]);

  const handleOpenInspect = async (id: string) => {
    setInspectLoading(true);
    setInspectData(null);
    try {
      const detail = await MithraApi.adminMktGetAstrologerHistory(currentStaffId, id);
      setInspectData(detail);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load astrologer profile');
    } finally {
      setInspectLoading(false);
    }
  };

  const handleSubmitStatusAction = async () => {
    if (!actionModal) return;
    if (actionModal.action === 'REJECT' && !rejectionReason.trim()) {
      showToast('Please enter a rejection reason.');
      return;
    }
    try {
      await MithraApi.adminMktChangeAstrologerStatus(currentStaffId, String(actionModal.astrologer.id), {
        action: actionModal.action,
        adminRemarks: adminRemarks.trim() || undefined,
        rejectionReason: actionModal.action === 'REJECT' ? rejectionReason.trim() : undefined,
        authorizedFreeListing: actionModal.action === 'APPROVE' || actionModal.action === 'REACTIVATE' ? authorizedFreeListing : undefined,
      });
      showToast(`Astrologer ${actionModal.action.toLowerCase()} completed.`);
      setActionModal(null);
      setAdminRemarks('');
      setRejectionReason('');
      await loadList();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Status update failed');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await MithraApi.adminMktSoftDeleteAstrologer(currentStaffId, String(deleteTarget.id));
      showToast('Astrologer soft-deleted safely (financial & subscription records preserved).');
      setDeleteTarget(null);
      await loadList();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handlePhotoUpload = async (file: File) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast('Please select a JPG, PNG, or WEBP portrait image.');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      showToast('Photo size must be under 3 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      setCreatePhotoPreview(dataUrl);
      try {
        const up = await MithraApi.adminUploadAstrologerPhoto(currentStaffId, {
          mimeType: file.type as 'image/jpeg' | 'image/png' | 'image/webp',
          base64Data,
        });
        setCreatePhotoUrl(up.photoUrl);
        setCreatePhotoMediaId(up.mediaId);
        showToast('Astrologer photo uploaded.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Photo upload failed');
      }
    };
    reader.readAsDataURL(file);
  };

  const filteredCreateDistricts = useMemo(() => {
    if (!createForm.stateId) return locations.districts;
    return locations.districts.filter((d) => String(d.state_id) === createForm.stateId);
  }, [locations.districts, createForm.stateId]);

  const filteredCreateCities = useMemo(() => {
    if (!createForm.districtId) return [];
    return locations.cities.filter((c) => String(c.district_id) === createForm.districtId);
  }, [locations.cities, createForm.districtId]);

  const handleCreateAstrologer = async (e: React.FormEvent) => {
    e.preventDefault();
    const stObj = locations.states.find((s) => String(s.id) === createForm.stateId);
    const distObj = locations.districts.find((d) => String(d.id) === createForm.districtId);
    const cityObj = locations.cities.find((c) => String(c.id) === createForm.cityId);
    if (!createForm.nameEn.trim() || !createForm.mobile.trim() || !distObj) {
      showToast('Name, mobile number, and district are required.');
      return;
    }
    setCreating(true);
    try {
      const created = await MithraApi.adminCreateAstrologer(currentStaffId, {
        name: { ta: createForm.nameTa.trim() || createForm.nameEn.trim(), en: createForm.nameEn.trim() },
        mobile: createForm.mobile.trim(),
        whatsapp: createForm.whatsapp.trim() || createForm.mobile.trim(),
        state: stObj?.name_en ?? 'Tamil Nadu',
        district: distObj.name_en,
        city: cityObj?.name_en ?? distObj.name_en,
        qualification: createForm.qualification.trim() || 'Vedic Astrologer',
        experienceYears: Number(createForm.experienceYears) || 5,
        services: createForm.services,
        languages: createForm.languages,
        about: {
          ta: createForm.aboutTa.trim() || 'பாரம்பரிய ஜோதிட ஆலோசனை.',
          en: createForm.aboutEn.trim() || 'Traditional Vedic astrology consultation.',
        },
        photoUrl: createPhotoUrl || undefined,
        photoMediaId: createPhotoMediaId || undefined,
        verificationStatus: createForm.approveImmediately ? 'APPROVED' : 'PENDING',
      });
      if (createForm.approveImmediately && createForm.authorizedFreeListing && created?.id) {
        await MithraApi.adminMktChangeAstrologerStatus(currentStaffId, String(created.id), {
          action: 'APPROVE',
          adminRemarks: 'Direct Admin Onboarding (Authorized Free Listing)',
          authorizedFreeListing: true,
        });
      }
      showToast('Astrologer profile created successfully.');
      setCreateOpen(false);
      setCreatePhotoPreview(null);
      setCreatePhotoUrl(null);
      setCreatePhotoMediaId(null);
      await loadList();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create astrologer');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-extrabold text-[#0F3D2E]">
            Astrologer Verification Management
          </h1>
          <p className="text-xs text-[#5C665E]">
            Approve, reject, suspend, reactivate, inspect verification history & documents, and safely manage astrologers.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <MithraButton variant="outline" size="sm" onClick={() => void loadList()}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </MithraButton>
          <MithraButton variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
            <UserPlus className="h-3.5 w-3.5" /> Add Astrologer Directly
          </MithraButton>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <KpiCard label="Showing" value={counts.total} tone="gold" />
        <KpiCard label="Pending Review" value={counts.pending} tone="amber" />
        <KpiCard label="Approved" value={counts.approved} tone="emerald" />
        <KpiCard label="Suspended" value={counts.suspended} tone="rose" />
        <KpiCard label="Rejected" value={counts.rejected} tone="rose" />
      </div>

      {/* Filters */}
      <SectionCard className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'PENDING', 'APPROVED', 'SUSPENDED', 'REJECTED'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  statusFilter === st
                    ? 'bg-[#0F3D2E] text-[#FBF3DC] shadow-xs'
                    : 'border border-[#DED6C1] bg-[#FDFBF4] text-[#0F3D2E] hover:bg-[#FBF3DC]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#5C665E]" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search name, mobile, city..."
              className="w-full rounded-xl border border-[#DED6C1] bg-white pl-9 pr-3 py-2 text-xs text-[#0F3D2E]"
            />
          </div>

          <select
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="rounded-xl border border-[#DED6C1] bg-white px-3 py-2 text-xs font-semibold text-[#0F3D2E]"
          >
            <option value="">All Districts (DB)</option>
            {locations.districts.map((d) => (
              <option key={d.id} value={d.name_en}>
                {d.name_en} ({d.name_ta})
              </option>
            ))}
          </select>
        </div>
      </SectionCard>

      {errorMsg && (
        <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
          {errorMsg}
        </div>
      )}

      {/* Table */}
      <SectionCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E6DEC8] bg-[#0F3D2E] text-[#FBF3DC]">
              <tr>
                <th className="px-4 py-3 font-bold">Astrologer</th>
                <th className="px-4 py-3 font-bold">Location</th>
                <th className="px-4 py-3 font-bold">Verification</th>
                <th className="px-4 py-3 font-bold">Active Plan & Slots</th>
                <th className="px-4 py-3 font-bold">Remarks / Verified By</th>
                <th className="px-4 py-3 text-right font-bold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE9D8] bg-white">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[#5C665E]">
                    Loading live astrologer records from PostgreSQL...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[#5C665E]">
                    No astrologer applications match your current filters.
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const status = String(r.verification_status ?? 'PENDING');
                  const photoSrc = resolvePhotoSrc(r.resolved_photo_url || r.photo_url);
                  return (
                    <tr key={String(r.id)} className="hover:bg-[#FDFBF4]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          {photoSrc ? (
                            <img
                              src={photoSrc}
                              alt={getBilingualText(r.name)}
                              className="h-10 w-10 rounded-full border border-[#C59B27] object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#C59B27] bg-[#0F3D2E] font-bold text-[#FBF3DC]">
                              {String(r.initials || 'AS')}
                            </div>
                          )}
                          <div>
                            <div className="font-bold text-[#0F3D2E]">{getBilingualText(r.name)}</div>
                            <div className="text-[11px] text-[#5C665E]">{getTamilText(r.name)}</div>
                            <div className="text-[10px] text-[#5C665E]">
                              {String(r.mobile || '—')} · {Number(r.experience_years ?? 0)} yrs
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#0F3D2E]">{String(r.city || '—')}</div>
                        <div className="text-[11px] text-[#5C665E]">
                          {String(r.district || '—')}, {String(r.state || 'Tamil Nadu')}
                        </div>
                      </td>
                      <td className="px-4 py-3 space-y-1">
                        <StatusBadge status={status} />
                        {Boolean(r.authorized_free_listing) && (
                          <div className="text-[10px] font-bold text-emerald-700">Free Listing Authorized</div>
                        )}
                        <div className="text-[10px] text-[#5C665E]">
                          Docs: {Number(r.certificates_count ?? 0)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#0F3D2E]">
                          {r.plan_name ? getBilingualText(r.plan_name) : 'No Plan Assigned'}
                        </div>
                        <div className="text-[11px] text-[#5C665E]">
                          Subs: <b>{Number(r.active_subscriptions_count ?? 0)}</b> · Placements:{' '}
                          <b>{Number(r.active_placements_count ?? 0)}</b>
                        </div>
                      </td>
                      <td className="px-4 py-3 max-w-[220px]">
                        <div className="text-[11px] text-[#0F3D2E] truncate" title={String(r.admin_remarks || r.rejection_reason || '')}>
                          {String(r.rejection_reason || r.admin_remarks || '—')}
                        </div>
                        <div className="text-[10px] text-[#5C665E]">
                          {r.verified_by_name ? `By ${String(r.verified_by_name)}` : 'Unverified'}
                          {r.verified_at ? ` · ${formatDateOnly(r.verified_at)}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleOpenInspect(String(r.id))}
                            className="rounded-lg border border-[#DED6C1] bg-[#FDFBF4] px-2 py-1 text-[11px] font-semibold text-[#0F3D2E] hover:bg-[#FBF3DC]"
                            title="View Profile, Documents & History"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>

                          {status !== 'APPROVED' && status !== 'SUSPENDED' && (
                            <button
                              type="button"
                              onClick={() => {
                                setActionModal({ astrologer: r, action: 'APPROVE' });
                                setAdminRemarks(String(r.admin_remarks || ''));
                                setAuthorizedFreeListing(Boolean(r.authorized_free_listing));
                              }}
                              className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800"
                            >
                              Approve
                            </button>
                          )}

                          {status === 'PENDING' && (
                            <button
                              type="button"
                              onClick={() => {
                                setActionModal({ astrologer: r, action: 'REJECT' });
                                setRejectionReason('');
                                setAdminRemarks('');
                              }}
                              className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700"
                            >
                              Reject
                            </button>
                          )}

                          {status === 'APPROVED' && (
                            <button
                              type="button"
                              onClick={() => {
                                setActionModal({ astrologer: r, action: 'SUSPEND' });
                                setAdminRemarks('');
                              }}
                              className="rounded-lg bg-orange-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-orange-700"
                            >
                              Suspend
                            </button>
                          )}

                          {status === 'SUSPENDED' && (
                            <button
                              type="button"
                              onClick={() => {
                                setActionModal({ astrologer: r, action: 'REACTIVATE' });
                                setAdminRemarks('');
                                setAuthorizedFreeListing(Boolean(r.authorized_free_listing));
                              }}
                              className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800"
                            >
                              Reactivate
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setDeleteTarget(r)}
                            className="rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                            title="Safe Soft Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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
      </SectionCard>

      {/* Action Modal (Approve / Reject / Suspend / Reactivate) */}
      {actionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#C59B27]/60 bg-[#FDFBF4] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-base font-bold text-[#0F3D2E]">
                {actionModal.action} Astrologer — {getBilingualText(actionModal.astrologer.name)}
              </h3>
              <button type="button" onClick={() => setActionModal(null)} className="text-[#5C665E]">
                <X className="h-4 w-4" />
              </button>
            </div>

            {actionModal.action === 'REJECT' && (
              <div>
                <label className="block text-xs font-bold text-[#0F3D2E]">Rejection Reason *</label>
                <textarea
                  rows={2}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Document mismatch / incomplete verification details..."
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white p-2.5 text-xs"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#0F3D2E]">Admin Remarks (Internal Audit Only)</label>
              <textarea
                rows={2}
                value={adminRemarks}
                onChange={(e) => setAdminRemarks(e.target.value)}
                placeholder="Verification notes (never shown publicly)..."
                className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white p-2.5 text-xs"
              />
            </div>

            {(actionModal.action === 'APPROVE' || actionModal.action === 'REACTIVATE') && (
              <label className="flex items-center gap-2 rounded-xl border border-[#DED6C1] bg-white p-3 text-xs font-semibold text-[#0F3D2E]">
                <input
                  type="checkbox"
                  checked={authorizedFreeListing}
                  onChange={(e) => setAuthorizedFreeListing(e.target.checked)}
                />
                Authorize Free Directory Listing (shows publicly even without a paid subscription)
              </label>
            )}

            {actionModal.action === 'SUSPEND' && (
              <div className="rounded-xl border border-orange-300 bg-orange-50 p-3 text-[11px] text-orange-900">
                Suspending will immediately hide this astrologer from all public listings and pause their active placements.
              </div>
            )}

            <div className="flex justify-end gap-2">
              <MithraButton variant="outline" size="sm" onClick={() => setActionModal(null)}>
                Cancel
              </MithraButton>
              <MithraButton variant="primary" size="sm" onClick={() => void handleSubmitStatusAction()}>
                Confirm {actionModal.action}
              </MithraButton>
            </div>
          </div>
        </div>
      )}

      {/* Profile, Documents & Verification History Drawer Modal */}
      {(inspectLoading || inspectData) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#C59B27]/60 bg-[#FDFBF4] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#E6DEC8] pb-3">
              <div className="flex items-center gap-2">
                <History className="h-5 w-5 text-[#C59B27]" />
                <h3 className="font-serif text-lg font-bold text-[#0F3D2E]">
                  Astrologer Verification Dossier
                </h3>
              </div>
              <button type="button" onClick={() => setInspectData(null)} className="text-[#5C665E]">
                <X className="h-5 w-5" />
              </button>
            </div>

            {inspectLoading || !inspectData ? (
              <div className="py-10 text-center text-xs text-[#5C665E]">Loading dossier...</div>
            ) : (
              (() => {
                const ast = (inspectData.astrologer ?? {}) as Record<string, unknown>;
                const history = (inspectData.verificationHistory ?? []) as Array<Record<string, unknown>>;
                const certs = (inspectData.certificates ?? []) as Array<Record<string, unknown>>;
                const subs = (inspectData.subscriptions ?? []) as Array<Record<string, unknown>>;
                return (
                  <div className="space-y-4 text-xs">
                    <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E6DEC8] bg-white p-4 sm:grid-cols-2">
                      <div>
                        <div className="text-[10px] font-bold uppercase text-[#5C665E]">Name</div>
                        <div className="font-bold text-[#0F3D2E]">{getBilingualText(ast.name)}</div>
                        <div className="text-[#5C665E]">{getTamilText(ast.name)}</div>
                      </div>
                      <div>
                        <div className="text-[10px] font-bold uppercase text-[#5C665E]">Status</div>
                        <StatusBadge status={String(ast.verification_status)} />
                      </div>
                      <div>
                        <div className="text-[10px] font-bold uppercase text-[#5C665E]">Contact</div>
                        <div>Mobile: {String(ast.mobile || '—')} · WhatsApp: {String(ast.whatsapp || '—')}</div>
                      </div>
                      <div>
                        <div className="text-[10px] font-bold uppercase text-[#5C665E]">Location</div>
                        <div>{String(ast.city)}, {String(ast.district)}, {String(ast.state)}</div>
                      </div>
                      <div className="sm:col-span-2">
                        <div className="text-[10px] font-bold uppercase text-[#5C665E]">Qualification & About</div>
                        <div>{String(ast.qualification || '—')} ({Number(ast.experience_years ?? 0)} yrs)</div>
                        <div className="mt-1 text-[#5C665E]">{getBilingualText(ast.about)}</div>
                      </div>
                      <div className="sm:col-span-2">
                        <div className="text-[10px] font-bold uppercase text-[#5C665E]">Internal Admin Remarks</div>
                        <div className="font-semibold text-[#0F3D2E]">{String(ast.admin_remarks || 'None')}</div>
                      </div>
                    </div>

                    {/* Documents */}
                    <div className="rounded-xl border border-[#E6DEC8] bg-white p-4">
                      <div className="mb-2 font-bold text-[#0F3D2E]">
                        Verification Documents ({certs.length})
                      </div>
                      {certs.length === 0 ? (
                        <div className="text-[#5C665E]">No private documents uploaded yet.</div>
                      ) : (
                        <ul className="space-y-1.5">
                          {certs.map((c) => (
                            <li key={String(c.id)} className="flex items-center justify-between rounded-lg bg-[#FDFBF4] px-3 py-2">
                              <span className="font-semibold text-[#0F3D2E]">
                                {String(c.document_type || 'Certificate')} — {String(c.file_name || c.gcs_object_path)}
                              </span>
                              <span className="text-[10px] text-[#5C665E]">{formatDateOnly(c.uploaded_at)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Subscription History Snapshot */}
                    <div className="rounded-xl border border-[#E6DEC8] bg-white p-4">
                      <div className="mb-2 font-bold text-[#0F3D2E]">
                        Subscription History ({subs.length})
                      </div>
                      {subs.length === 0 ? (
                        <div className="text-[#5C665E]">No subscriptions recorded yet.</div>
                      ) : (
                        <div className="space-y-1.5">
                          {subs.map((s) => (
                            <div key={String(s.id)} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FDFBF4] px-3 py-2">
                              <div>
                                <span className="font-bold text-[#0F3D2E]">{getBilingualText(s.plan_name_snapshot)}</span>{' '}
                                · {formatInr(s.purchased_amount_inr)} · Expires {formatDateOnly(s.expiry_date)}
                              </div>
                              <StatusBadge status={String(s.subscription_status)} />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Verification Audit Trail */}
                    <div className="rounded-xl border border-[#E6DEC8] bg-white p-4">
                      <div className="mb-2 font-bold text-[#0F3D2E]">
                        Verification History ({history.length})
                      </div>
                      {history.length === 0 ? (
                        <div className="text-[#5C665E]">No status changes recorded yet.</div>
                      ) : (
                        <div className="space-y-2">
                          {history.map((h) => (
                            <div key={String(h.id)} className="rounded-lg border border-[#EFE9D8] bg-[#FDFBF4] p-2.5">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-[#0F3D2E]">
                                  {String(h.action)} ({String(h.previous_status || '—')} → {String(h.new_status)})
                                </span>
                                <span className="text-[10px] text-[#5C665E]">{formatDateTime(h.created_at)}</span>
                              </div>
                              <div className="mt-0.5 text-[11px] text-[#5C665E]">
                                Actor: {String(h.actor_name || h.actor_staff_id || 'System')}
                                {h.remarks ? ` · Remarks: ${String(h.remarks)}` : ''}
                                {h.rejection_reason ? ` · Reason: ${String(h.rejection_reason)}` : ''}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        </div>
      )}

      {/* Direct Add Astrologer Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleCreateAstrologer}
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#C59B27]/60 bg-[#FDFBF4] p-5 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E6DEC8] pb-3">
              <h3 className="font-serif text-lg font-bold text-[#0F3D2E]">Add Astrologer Directly</h3>
              <button type="button" onClick={() => setCreateOpen(false)} className="text-[#5C665E]">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Portrait Photo Upload */}
            <div className="flex items-center gap-4 rounded-xl border border-[#E6DEC8] bg-white p-3">
              {createPhotoPreview ? (
                <img src={createPhotoPreview} alt="Preview" className="h-16 w-16 rounded-full border-2 border-[#C59B27] object-cover" />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed border-[#C59B27] bg-[#FDFBF4] text-[#8F6E13]">
                  <Upload className="h-5 w-5" />
                </div>
              )}
              <div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0F3D2E] px-3 py-1.5 font-bold text-[#FBF3DC]">
                  <Upload className="h-3.5 w-3.5" /> Upload Portrait Photo
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handlePhotoUpload(f);
                    }}
                  />
                </label>
                <div className="mt-1 text-[10px] text-[#5C665E]">JPG / PNG / WEBP · Max 3 MB</div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="font-bold text-[#0F3D2E]">Full Name (English) *</label>
                <input
                  required
                  value={createForm.nameEn}
                  onChange={(e) => setCreateForm((s) => ({ ...s, nameEn: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">பெயர் (தமிழ்)</label>
                <input
                  value={createForm.nameTa}
                  onChange={(e) => setCreateForm((s) => ({ ...s, nameTa: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">Mobile Number *</label>
                <input
                  required
                  value={createForm.mobile}
                  onChange={(e) => setCreateForm((s) => ({ ...s, mobile: e.target.value }))}
                  placeholder="+91 98765 43210"
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">WhatsApp Number</label>
                <input
                  value={createForm.whatsapp}
                  onChange={(e) => setCreateForm((s) => ({ ...s, whatsapp: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">State (Dynamic DB)</label>
                <select
                  value={createForm.stateId}
                  onChange={(e) => setCreateForm((s) => ({ ...s, stateId: e.target.value, districtId: '', cityId: '' }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  <option value="">Select State</option>
                  {locations.states.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name_en} ({st.name_ta})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">District (Dynamic DB) *</label>
                <select
                  required
                  value={createForm.districtId}
                  onChange={(e) => setCreateForm((s) => ({ ...s, districtId: e.target.value, cityId: '' }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  <option value="">Select District</option>
                  {filteredCreateDistricts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name_en} ({d.name_ta})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">City / Town</label>
                <select
                  value={createForm.cityId}
                  onChange={(e) => setCreateForm((s) => ({ ...s, cityId: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  <option value="">District HQ / Any</option>
                  {filteredCreateCities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name_en} ({c.name_ta})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">Experience (Years)</label>
                <input
                  type="number"
                  min={0}
                  max={70}
                  value={createForm.experienceYears}
                  onChange={(e) => setCreateForm((s) => ({ ...s, experienceYears: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold text-[#0F3D2E]">Qualification / Education</label>
                <input
                  value={createForm.qualification}
                  onChange={(e) => setCreateForm((s) => ({ ...s, qualification: e.target.value }))}
                  placeholder="M.A. Astrology, Vedic Jyotish Visharad"
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold text-[#0F3D2E]">Specializations</label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {SPECIALIZATION_OPTIONS.map((sp) => {
                    const active = createForm.services.includes(sp);
                    return (
                      <button
                        key={sp}
                        type="button"
                        onClick={() =>
                          setCreateForm((s) => ({
                            ...s,
                            services: active ? s.services.filter((x) => x !== sp) : [...s.services, sp],
                          }))
                        }
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
                          active ? 'bg-[#0F3D2E] text-[#FBF3DC] border-[#0F3D2E]' : 'bg-white text-[#0F3D2E] border-[#DED6C1]'
                        }`}
                      >
                        {sp}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="flex items-center gap-2 font-semibold text-[#0F3D2E]">
                <input
                  type="checkbox"
                  checked={createForm.approveImmediately}
                  onChange={(e) => setCreateForm((s) => ({ ...s, approveImmediately: e.target.checked }))}
                />
                Approve immediately
              </label>
              <label className="flex items-center gap-2 font-semibold text-[#0F3D2E]">
                <input
                  type="checkbox"
                  checked={createForm.authorizedFreeListing}
                  onChange={(e) => setCreateForm((s) => ({ ...s, authorizedFreeListing: e.target.checked }))}
                />
                Authorized Free Listing
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <MithraButton variant="outline" size="sm" type="button" onClick={() => setCreateOpen(false)}>
                Cancel
              </MithraButton>
              <MithraButton variant="primary" size="sm" type="submit" disabled={creating}>
                {creating ? 'Saving...' : 'Create Astrologer'}
              </MithraButton>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Safe Soft-Delete Astrologer?"
        message={`Soft deleting ${getBilingualText(deleteTarget?.name)} removes them from public listings and cancels active placements while preserving ALL financial, payment, and subscription history.`}
        confirmLabel="Confirm Safe Delete"
        danger
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

// ============================================================================
// 2. DYNAMIC PLAN MANAGEMENT PAGE (Zero Hardcoded Prices, 11 Feature Toggles)
// ============================================================================

export function AstrologerPlansAdminPage() {
  const { currentStaffId, showToast } = useAdminStore();
  const [plans, setPlans] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Record<string, unknown> | null>(null);

  const emptyFeatures = useMemo(() => {
    const m: Record<string, boolean> = {};
    for (const f of ALL_PLAN_FEATURES) m[f.key] = false;
    return m;
  }, []);

  const [form, setForm] = useState({
    nameEn: '',
    nameTa: '',
    descEn: '',
    descTa: '',
    tier: 'CUSTOM',
    priceInr: '0',
    validityValue: '30',
    validityUnit: 'DAYS',
    priority: '50',
    placement: 'Astrologer Directory',
    targetingScope: 'DISTRICT',
    showCrown: false,
    maxSlots: '100',
    isAvailable: true,
    features: { ...emptyFeatures } as Record<string, boolean>,
  });

  const loadPlans = useCallback(async () => {
    setLoading(true);
    try {
      const data = await MithraApi.adminMktGetPlans(currentStaffId);
      setPlans(Array.isArray(data) ? data : []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load plans');
    } finally {
      setLoading(false);
    }
  }, [currentStaffId, showToast]);

  useEffect(() => {
    void loadPlans();
  }, [loadPlans]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      nameEn: '',
      nameTa: '',
      descEn: '',
      descTa: '',
      tier: 'CUSTOM',
      priceInr: '499',
      validityValue: '30',
      validityUnit: 'DAYS',
      priority: '60',
      placement: 'District Featured Listing',
      targetingScope: 'DISTRICT',
      showCrown: false,
      maxSlots: '100',
      isAvailable: true,
      features: { ...emptyFeatures, DISTRICT_LEVEL_LISTING: true, VERIFIED_BADGE: true },
    });
    setEditorOpen(true);
  };

  const openEdit = (p: Record<string, unknown>) => {
    setEditingId(String(p.id));
    setForm({
      nameEn: getBilingualText(p.name),
      nameTa: getTamilText(p.name),
      descEn: getBilingualText(p.description),
      descTa: getTamilText(p.description),
      tier: String(p.tier || 'CUSTOM'),
      priceInr: String(p.price_inr ?? 0),
      validityValue: String(p.validity_value ?? p.duration_days ?? 30),
      validityUnit: String(p.validity_unit || 'DAYS'),
      priority: String(p.priority ?? 50),
      placement: String(p.placement || 'Astrologer Directory'),
      targetingScope: String(p.targeting_scope || 'DISTRICT'),
      showCrown: Boolean(p.show_crown),
      maxSlots: String(p.max_slots ?? 100),
      isAvailable: Boolean(p.is_available),
      features: { ...emptyFeatures, ...((p.features ?? {}) as Record<string, boolean>) },
    });
    setEditorOpen(true);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      tier: form.tier,
      name: { en: form.nameEn.trim(), ta: form.nameTa.trim() || form.nameEn.trim() },
      description: { en: form.descEn.trim(), ta: form.descTa.trim() || form.descEn.trim() },
      priceInr: Number(form.priceInr),
      validityValue: Number(form.validityValue),
      validityUnit: form.validityUnit,
      priority: Number(form.priority),
      placement: form.placement.trim(),
      targetingScope: form.targetingScope,
      showCrown: form.showCrown,
      maxSlots: Number(form.maxSlots),
      isAvailable: form.isAvailable,
      features: form.features,
    };
    try {
      if (editingId) {
        await MithraApi.adminMktUpdatePlan(currentStaffId, editingId, payload);
        showToast('Plan updated. Existing active subscription snapshots remain untouched.');
      } else {
        await MithraApi.adminMktCreatePlan(currentStaffId, payload);
        showToast('New dynamic plan created.');
      }
      setEditorOpen(false);
      await loadPlans();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save plan failed');
    }
  };

  const handleDuplicate = async (id: string) => {
    try {
      await MithraApi.adminMktDuplicatePlan(currentStaffId, id);
      showToast('Plan duplicated (inactive draft).');
      await loadPlans();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Duplicate failed');
    }
  };

  const handleToggleActive = async (p: Record<string, unknown>) => {
    try {
      await MithraApi.adminMktUpdatePlan(currentStaffId, String(p.id), {
        isAvailable: !p.is_available,
      });
      showToast(`Plan ${p.is_available ? 'deactivated' : 'activated'}.`);
      await loadPlans();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Toggle failed');
    }
  };

  const handleDeletePlan = async () => {
    if (!deleteTarget) return;
    try {
      await MithraApi.adminMktDeletePlan(currentStaffId, String(deleteTarget.id));
      showToast('Unused plan deleted.');
      setDeleteTarget(null);
      await loadPlans();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Plan cannot be deleted');
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-extrabold text-[#0F3D2E]">
            Dynamic Astrologer Plan Management
          </h1>
          <p className="text-xs text-[#5C665E]">
            Zero hardcoded pricing. Configure dynamic INR prices, Hours/Days/Weeks/Months validity, and 11 independent feature flags.
            Updating a plan NEVER alters existing active subscription snapshots.
          </p>
        </div>
        <MithraButton variant="primary" size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" /> Create New Plan
        </MithraButton>
      </div>

      {loading ? (
        <SectionCard className="p-8 text-center text-xs text-[#5C665E]">Loading plans from PostgreSQL...</SectionCard>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((p) => {
            const feats = (p.features ?? {}) as Record<string, boolean>;
            const enabledKeys = ALL_PLAN_FEATURES.filter((f) => feats[f.key]);
            return (
              <div
                key={String(p.id)}
                className={`flex flex-col justify-between rounded-2xl border p-5 shadow-xs transition ${
                  p.is_available
                    ? 'border-[#C59B27]/60 bg-white'
                    : 'border-[#DED6C1] bg-[#F7F4EA] opacity-80'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        {Boolean(p.show_crown) && <Crown className="h-4 w-4 text-[#C59B27]" />}
                        <h3 className="font-serif text-base font-extrabold text-[#0F3D2E]">
                          {getBilingualText(p.name)}
                        </h3>
                      </div>
                      <div className="text-xs text-[#5C665E]">{getTamilText(p.name)}</div>
                    </div>
                    <StatusBadge status={p.is_available ? 'ACTIVE' : 'PAUSED'} />
                  </div>

                  <div className="flex items-baseline gap-2 rounded-xl bg-[#0F3D2E] px-4 py-3 text-[#FBF3DC]">
                    <span className="font-serif text-2xl font-extrabold text-[#F5D882]">
                      {formatInr(p.price_inr)}
                    </span>
                    <span className="text-xs opacity-90">
                      / {Number(p.validity_value ?? p.duration_days)} {String(p.validity_unit || 'DAYS')}
                    </span>
                    <span className="ml-auto rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold">
                      Priority {Number(p.priority ?? 50)}
                    </span>
                  </div>

                  <div className="text-xs text-[#5C665E]">
                    {getBilingualText(p.description, String(p.placement || ''))}
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {enabledKeys.length === 0 ? (
                      <span className="text-[11px] italic text-[#5C665E]">No feature flags enabled</span>
                    ) : (
                      enabledKeys.map((fk) => (
                        <span
                          key={fk.key}
                          className="rounded-full border border-[#C59B27]/40 bg-[#FBF3DC] px-2 py-0.5 text-[10px] font-bold text-[#0F3D2E]"
                        >
                          ✓ {fk.label}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div className="mt-4 border-t border-[#EFE9D8] pt-3">
                  <div className="mb-2 flex items-center justify-between text-[11px] text-[#5C665E]">
                    <span>Scope: <b className="text-[#0F3D2E]">{String(p.targeting_scope)}</b></span>
                    <span>
                      Active Subs: <b className="text-[#0F3D2E]">{Number(p.active_subscriptions ?? 0)}</b> / Total{' '}
                      {Number(p.total_subscriptions ?? 0)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DED6C1] bg-[#FDFBF4] px-2.5 py-1.5 text-[11px] font-bold text-[#0F3D2E] hover:bg-[#FBF3DC]"
                    >
                      <Edit3 className="h-3 w-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDuplicate(String(p.id))}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DED6C1] bg-[#FDFBF4] px-2.5 py-1.5 text-[11px] font-bold text-[#0F3D2E] hover:bg-[#FBF3DC]"
                    >
                      <Copy className="h-3 w-3" /> Duplicate
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleActive(p)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DED6C1] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0F3D2E] hover:bg-[#FBF3DC]"
                    >
                      {p.is_available ? <PauseCircle className="h-3 w-3 text-orange-600" /> : <PlayCircle className="h-3 w-3 text-emerald-700" />}
                      {p.is_available ? 'Deactivate' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(p)}
                      disabled={Number(p.total_subscriptions ?? 0) > 0}
                      title={
                        Number(p.total_subscriptions ?? 0) > 0
                          ? 'In use by existing subscriptions — deactivate instead'
                          : 'Delete unused plan'
                      }
                      className="ml-auto inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1.5 text-[11px] font-bold text-red-700 disabled:opacity-40"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Plan Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSavePlan}
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#C59B27]/60 bg-[#FDFBF4] p-5 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E6DEC8] pb-3">
              <h3 className="font-serif text-lg font-bold text-[#0F3D2E]">
                {editingId ? `Edit Plan (${editingId})` : 'Create Dynamic Plan'}
              </h3>
              <button type="button" onClick={() => setEditorOpen(false)} className="text-[#5C665E]">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="font-bold text-[#0F3D2E]">Plan Name (English) *</label>
                <input
                  required
                  value={form.nameEn}
                  onChange={(e) => setForm((s) => ({ ...s, nameEn: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">திட்டத்தின் பெயர் (தமிழ்)</label>
                <input
                  value={form.nameTa}
                  onChange={(e) => setForm((s) => ({ ...s, nameTa: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">Price (INR ₹) — Fully Dynamic *</label>
                <input
                  required
                  type="number"
                  min={0}
                  max={500000}
                  value={form.priceInr}
                  onChange={(e) => setForm((s) => ({ ...s, priceInr: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2 font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-[#0F3D2E]">Validity Value *</label>
                  <input
                    required
                    type="number"
                    min={1}
                    max={3650}
                    value={form.validityValue}
                    onChange={(e) => setForm((s) => ({ ...s, validityValue: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#0F3D2E]">Validity Unit *</label>
                  <select
                    value={form.validityUnit}
                    onChange={(e) => setForm((s) => ({ ...s, validityUnit: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                  >
                    {VALIDITY_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">Display Priority (1–100)</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={form.priority}
                  onChange={(e) => setForm((s) => ({ ...s, priority: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">Targeting Scope</label>
                <select
                  value={form.targetingScope}
                  onChange={(e) => setForm((s) => ({ ...s, targetingScope: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  <option value="CITY">CITY</option>
                  <option value="DISTRICT">DISTRICT</option>
                  <option value="MULTI_DISTRICT">MULTI_DISTRICT</option>
                  <option value="STATE">STATE</option>
                  <option value="ALL_INDIA">ALL_INDIA</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">Description (English)</label>
                <input
                  value={form.descEn}
                  onChange={(e) => setForm((s) => ({ ...s, descEn: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">விளக்கம் (தமிழ்)</label>
                <input
                  value={form.descTa}
                  onChange={(e) => setForm((s) => ({ ...s, descTa: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
            </div>

            {/* 11 Independent Feature Toggles */}
            <div className="rounded-xl border border-[#E6DEC8] bg-white p-4">
              <div className="mb-2.5 font-bold text-[#0F3D2E]">
                Dynamic Plan Feature Matrix (11 Independent Entitlements)
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {ALL_PLAN_FEATURES.map((f) => (
                  <label
                    key={f.key}
                    className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 transition ${
                      form.features[f.key]
                        ? 'border-[#C59B27] bg-[#FBF3DC]/70 font-bold text-[#0F3D2E]'
                        : 'border-[#EFE9D8] bg-[#FDFBF4] text-[#5C665E]'
                    }`}
                  >
                    <span>
                      {f.label} <span className="text-[10px] opacity-70">({f.group})</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(form.features[f.key])}
                      onChange={(e) =>
                        setForm((s) => ({
                          ...s,
                          features: { ...s.features, [f.key]: e.target.checked },
                        }))
                      }
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 font-semibold text-[#0F3D2E]">
                <input
                  type="checkbox"
                  checked={form.showCrown}
                  onChange={(e) => setForm((s) => ({ ...s, showCrown: e.target.checked }))}
                />
                Show Royal Gold Crown
              </label>
              <label className="flex items-center gap-2 font-semibold text-[#0F3D2E]">
                <input
                  type="checkbox"
                  checked={form.isAvailable}
                  onChange={(e) => setForm((s) => ({ ...s, isAvailable: e.target.checked }))}
                />
                Plan Active & Visible for Purchase
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <MithraButton variant="outline" size="sm" type="button" onClick={() => setEditorOpen(false)}>
                Cancel
              </MithraButton>
              <MithraButton variant="primary" size="sm" type="submit">
                {editingId ? 'Save Plan Updates' : 'Create Plan'}
              </MithraButton>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Unused Plan?"
        message={`Delete plan "${getBilingualText(deleteTarget?.name)}"? Plans with existing subscriptions are protected and cannot be deleted.`}
        confirmLabel="Delete Plan"
        danger
        onConfirm={() => void handleDeletePlan()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

// ============================================================================
// 3. PLACEMENT MANAGEMENT & DYNAMIC LOCATION TARGETING PAGE
// ============================================================================

export function AstrologerPlacementsAdminPage() {
  const { currentStaffId, showToast } = useAdminStore();
  const { locations } = useDynamicLocations();
  const [placements, setPlacements] = useState<Array<Record<string, unknown>>>([]);
  const [astrologers, setAstrologers] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'PAUSED' | 'EXPIRED' | 'CANCELLED'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const defaultExpiry = useMemo(() => {
    const dt = new Date(Date.now() + 30 * 86_400_000);
    return dt.toISOString().slice(0, 16);
  }, []);

  const [form, setForm] = useState({
    astrologerId: '',
    placementType: 'HOME_TOP',
    specialization: '',
    startDate: new Date().toISOString().slice(0, 16),
    expiryDate: defaultExpiry,
    displayPriority: '80',
    isManualOverride: false,
    overrideReason: '',
    selectedStateId: '',
    selectedDistrictIds: [] as number[],
    selectedCityId: '',
    locationPriority: '75',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [plData, astData] = await Promise.all([
        MithraApi.adminMktGetPlacements(currentStaffId, {
          status: statusFilter,
          placementType: typeFilter || undefined,
        }),
        MithraApi.adminMktGetAstrologers(currentStaffId, { status: 'APPROVED' }),
      ]);
      setPlacements(Array.isArray(plData) ? plData : []);
      setAstrologers(Array.isArray(astData) ? astData : []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load placements');
    } finally {
      setLoading(false);
    }
  }, [currentStaffId, statusFilter, typeFilter, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const stateDistricts = useMemo(() => {
    if (!form.selectedStateId) return locations.districts;
    return locations.districts.filter((d) => String(d.state_id) === form.selectedStateId);
  }, [locations.districts, form.selectedStateId]);

  const districtCities = useMemo(() => {
    if (form.selectedDistrictIds.length !== 1) return [];
    return locations.cities.filter((c) => c.district_id === form.selectedDistrictIds[0]);
  }, [locations.cities, form.selectedDistrictIds]);

  const handleAssignPlacement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.astrologerId) {
      showToast('Select an approved astrologer.');
      return;
    }

    const locEntries: Array<{
      stateId?: number | null;
      districtId?: number | null;
      cityId?: number | null;
      locationPriority: number;
    }> = [];
    const locPrio = Number(form.locationPriority) || 50;
    const stateNum = form.selectedStateId ? Number(form.selectedStateId) : null;

    if (form.selectedDistrictIds.length > 0) {
      for (const did of form.selectedDistrictIds) {
        locEntries.push({
          stateId: stateNum,
          districtId: did,
          cityId: form.selectedDistrictIds.length === 1 && form.selectedCityId ? Number(form.selectedCityId) : null,
          locationPriority: locPrio,
        });
      }
    } else if (stateNum) {
      locEntries.push({ stateId: stateNum, districtId: null, cityId: null, locationPriority: locPrio });
    }

    try {
      await MithraApi.adminMktCreatePlacement(currentStaffId, {
        astrologerId: form.astrologerId,
        placementType: form.placementType,
        specialization: form.specialization || null,
        startDate: new Date(form.startDate).toISOString(),
        expiryDate: new Date(form.expiryDate).toISOString(),
        displayPriority: Number(form.displayPriority) || 50,
        status: 'ACTIVE',
        isManualOverride: form.isManualOverride,
        overrideReason: form.isManualOverride ? form.overrideReason.trim() || 'Admin Manual Override' : null,
        locations: locEntries,
      });
      showToast('Placement assigned with location targeting.');
      setModalOpen(false);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Placement creation failed');
    }
  };

  const handleTogglePlacement = async (p: Record<string, unknown>) => {
    const nextStatus = p.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
    try {
      await MithraApi.adminMktUpdatePlacement(currentStaffId, String(p.id), { status: nextStatus });
      showToast(`Placement set to ${nextStatus}.`);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleDeletePlacement = async (id: string) => {
    try {
      await MithraApi.adminMktDeletePlacement(currentStaffId, id);
      showToast('Placement removed.');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-extrabold text-[#0F3D2E]">
            Placement & Location Targeting Management
          </h1>
          <p className="text-xs text-[#5C665E]">
            Control Home Page slots (Top / Middle / Bottom), Directory Featured slots, priority (1–100), and dynamic DB State → Multi-District → City targeting.
          </p>
        </div>
        <MithraButton variant="primary" size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" /> Assign Placement
        </MithraButton>
      </div>

      {/* Filters */}
      <SectionCard className="p-4 flex flex-wrap items-center gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="rounded-xl border border-[#DED6C1] bg-white px-3 py-2 text-xs font-bold text-[#0F3D2E]"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="PAUSED">PAUSED</option>
          <option value="EXPIRED">EXPIRED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-xl border border-[#DED6C1] bg-white px-3 py-2 text-xs font-semibold text-[#0F3D2E]"
        >
          <option value="">All Placement Types</option>
          {PLACEMENT_TYPE_OPTIONS.map((pt) => (
            <option key={pt.value} value={pt.value}>
              {pt.label}
            </option>
          ))}
        </select>

        <MithraButton variant="outline" size="sm" onClick={() => void loadData()}>
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </MithraButton>
      </SectionCard>

      {/* Placements Table */}
      <SectionCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E6DEC8] bg-[#0F3D2E] text-[#FBF3DC]">
              <tr>
                <th className="px-4 py-3 font-bold">Astrologer</th>
                <th className="px-4 py-3 font-bold">Placement Slot</th>
                <th className="px-4 py-3 font-bold">Location Targets (DB)</th>
                <th className="px-4 py-3 font-bold">Priority & Perf</th>
                <th className="px-4 py-3 font-bold">Validity Window</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 text-right font-bold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE9D8] bg-white">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-[#5C665E]">
                    Loading placements...
                  </td>
                </tr>
              ) : placements.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-[#5C665E]">
                    No placements configured yet. Click "Assign Placement" to place an approved astrologer.
                  </td>
                </tr>
              ) : (
                placements.map((p) => {
                  const locs = (p.locations ?? []) as Array<Record<string, unknown>>;
                  return (
                    <tr key={String(p.id)} className="hover:bg-[#FDFBF4]">
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#0F3D2E]">{getBilingualText(p.astrologer_name)}</div>
                        <div className="text-[11px] text-[#5C665E]">
                          {String(p.astrologer_city || '—')}, {String(p.astrologer_district || '—')}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-lg border border-[#C59B27]/50 bg-[#FBF3DC] px-2 py-0.5 text-[10px] font-bold text-[#0F3D2E]">
                          {String(p.placement_type)}
                        </span>
                        {Boolean(p.specialization) && (
                          <div className="mt-0.5 text-[10px] text-[#5C665E]">Category: {String(p.specialization)}</div>
                        )}
                        {Boolean(p.is_manual_override) && (
                          <div className="mt-0.5 text-[10px] font-bold text-amber-700">
                            Admin Override{p.override_reason ? `: ${String(p.override_reason)}` : ''}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 max-w-[220px]">
                        {locs.length === 0 ? (
                          <span className="text-[11px] text-[#5C665E]">Global / All Regions</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {locs.map((l) => (
                              <span
                                key={String(l.id)}
                                className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-900"
                              >
                                {[l.cityName, l.districtName, l.stateName].filter(Boolean).join(', ')}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#0F3D2E]">Priority: {Number(p.display_priority)}</div>
                        <div className="text-[10px] text-[#5C665E]">
                          {Number(p.impressions ?? 0)} views · {Number(p.clicks ?? 0)} clicks
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[11px]">
                        <div>Start: {formatDateOnly(p.start_date)}</div>
                        <div className="font-semibold text-[#0F3D2E]">Expires: {formatDateTime(p.expiry_date)}</div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={String(p.status)} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          {(p.status === 'ACTIVE' || p.status === 'PAUSED') && (
                            <button
                              type="button"
                              onClick={() => void handleTogglePlacement(p)}
                              className="rounded-lg border border-[#DED6C1] bg-[#FDFBF4] px-2.5 py-1 text-[11px] font-bold text-[#0F3D2E]"
                            >
                              {p.status === 'ACTIVE' ? 'Pause' : 'Resume'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleDeletePlacement(String(p.id))}
                            className="rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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
      </SectionCard>

      {/* Assign Placement Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleAssignPlacement}
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#C59B27]/60 bg-[#FDFBF4] p-5 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E6DEC8] pb-3">
              <h3 className="font-serif text-lg font-bold text-[#0F3D2E]">Assign Marketplace Placement</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-[#5C665E]">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="font-bold text-[#0F3D2E]">Approved Astrologer *</label>
                <select
                  required
                  value={form.astrologerId}
                  onChange={(e) => setForm((s) => ({ ...s, astrologerId: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  <option value="">Select Approved Astrologer</option>
                  {astrologers.map((a) => (
                    <option key={String(a.id)} value={String(a.id)}>
                      {getBilingualText(a.name)} — {String(a.city)}, {String(a.district)} (Active Subs: {Number(a.active_subscriptions_count ?? 0)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-[#0F3D2E]">Placement Type *</label>
                <select
                  value={form.placementType}
                  onChange={(e) => setForm((s) => ({ ...s, placementType: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  {PLACEMENT_TYPE_OPTIONS.map((pt) => (
                    <option key={pt.value} value={pt.value}>
                      {pt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-[#0F3D2E]">Display Priority (1–100)</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={form.displayPriority}
                  onChange={(e) => setForm((s) => ({ ...s, displayPriority: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2 font-bold"
                />
              </div>

              <div>
                <label className="font-bold text-[#0F3D2E]">Start Date & Time *</label>
                <input
                  required
                  type="datetime-local"
                  value={form.startDate}
                  onChange={(e) => setForm((s) => ({ ...s, startDate: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>

              <div>
                <label className="font-bold text-[#0F3D2E]">Expiry Date & Time *</label>
                <input
                  required
                  type="datetime-local"
                  value={form.expiryDate}
                  onChange={(e) => setForm((s) => ({ ...s, expiryDate: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>

              <div>
                <label className="font-bold text-[#0F3D2E]">Specialization / Category (Optional)</label>
                <select
                  value={form.specialization}
                  onChange={(e) => setForm((s) => ({ ...s, specialization: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  <option value="">All Specializations</option>
                  {SPECIALIZATION_OPTIONS.map((sp) => (
                    <option key={sp} value={sp}>
                      {sp}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-[#0F3D2E]">Location-Specific Priority (1–100)</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={form.locationPriority}
                  onChange={(e) => setForm((s) => ({ ...s, locationPriority: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
            </div>

            {/* Dynamic DB Location Targeting */}
            <div className="rounded-xl border border-[#E6DEC8] bg-white p-4 space-y-3">
              <div className="font-bold text-[#0F3D2E]">
                Dynamic Location Targeting (Loaded from PostgreSQL Master Tables)
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-semibold text-[#5C665E]">State</label>
                  <select
                    value={form.selectedStateId}
                    onChange={(e) =>
                      setForm((s) => ({ ...s, selectedStateId: e.target.value, selectedDistrictIds: [], selectedCityId: '' }))
                    }
                    className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-[#FDFBF4] px-3 py-2"
                  >
                    <option value="">All States (Global)</option>
                    {locations.states.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name_en} ({st.name_ta})
                      </option>
                    ))}
                  </select>
                </div>

                {form.selectedDistrictIds.length === 1 && (
                  <div>
                    <label className="font-semibold text-[#5C665E]">Specific City (Optional)</label>
                    <select
                      value={form.selectedCityId}
                      onChange={(e) => setForm((s) => ({ ...s, selectedCityId: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-[#FDFBF4] px-3 py-2"
                    >
                      <option value="">Entire Selected District</option>
                      {districtCities.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name_en} ({c.name_ta})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="font-semibold text-[#5C665E]">
                  Target Districts (Click to select one or multiple; selected: {form.selectedDistrictIds.length})
                </label>
                <div className="mt-1.5 flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-[#EFE9D8] bg-[#FDFBF4] p-2">
                  {stateDistricts.map((d) => {
                    const selected = form.selectedDistrictIds.includes(d.id);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() =>
                          setForm((s) => ({
                            ...s,
                            selectedDistrictIds: selected
                              ? s.selectedDistrictIds.filter((id) => id !== d.id)
                              : [...s.selectedDistrictIds, d.id],
                            selectedCityId: '',
                          }))
                        }
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border transition ${
                          selected
                            ? 'bg-[#0F3D2E] text-[#FBF3DC] border-[#0F3D2E]'
                            : 'bg-white text-[#0F3D2E] border-[#DED6C1] hover:bg-[#FBF3DC]'
                        }`}
                      >
                        {d.name_en}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Manual Override with Audit */}
            <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-3 space-y-2">
              <label className="flex items-center gap-2 font-bold text-amber-950">
                <input
                  type="checkbox"
                  checked={form.isManualOverride}
                  onChange={(e) => setForm((s) => ({ ...s, isManualOverride: e.target.checked }))}
                />
                Manual Admin Override (Bypass plan multi-district restriction — logged to audit trail)
              </label>
              {form.isManualOverride && (
                <input
                  value={form.overrideReason}
                  onChange={(e) => setForm((s) => ({ ...s, overrideReason: e.target.value }))}
                  placeholder="Reason for manual admin override..."
                  className="w-full rounded-xl border border-amber-300 bg-white px-3 py-1.5"
                />
              )}
            </div>

            <div className="flex justify-end gap-2">
              <MithraButton variant="outline" size="sm" type="button" onClick={() => setModalOpen(false)}>
                Cancel
              </MithraButton>
              <MithraButton variant="primary" size="sm" type="submit">
                Assign Placement
              </MithraButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 4. SUBSCRIPTION MANAGEMENT PAGE (Snapshots, Payment Verification, Renew, Expiry Sweep)
// ============================================================================

export function AstrologerSubscriptionsAdminPage() {
  const { currentStaffId, showToast } = useAdminStore();
  const [subs, setSubs] = useState<Array<Record<string, unknown>>>([]);
  const [astrologers, setAstrologers] = useState<Array<Record<string, unknown>>>([]);
  const [plans, setPlans] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'PENDING' | 'EXPIRED' | 'CANCELLED'>('ALL');
  const [assignOpen, setAssignOpen] = useState(false);
  const [extendTarget, setExtendTarget] = useState<Record<string, unknown> | null>(null);
  const [extendValue, setExtendValue] = useState('30');
  const [extendUnit, setExtendUnit] = useState('DAYS');
  const [sweeping, setSweeping] = useState(false);

  const [assignForm, setAssignForm] = useState({
    astrologerId: '',
    planId: '',
    paymentStatus: 'PENDING' as 'PENDING' | 'VERIFIED' | 'ADMIN_WAIVED',
    paymentMethod: 'UPI',
    transactionRef: '',
    activateNow: false,
    isRenewal: false,
    notes: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sData, aData, pData] = await Promise.all([
        MithraApi.adminMktGetSubscriptions(currentStaffId, { status: statusFilter }),
        MithraApi.adminMktGetAstrologers(currentStaffId, { status: 'ALL' }),
        MithraApi.adminMktGetPlans(currentStaffId),
      ]);
      setSubs(Array.isArray(sData) ? sData : []);
      setAstrologers(Array.isArray(aData) ? aData : []);
      setPlans(Array.isArray(pData) ? pData : []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load subscriptions');
    } finally {
      setLoading(false);
    }
  }, [currentStaffId, statusFilter, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAssignSub = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await MithraApi.adminMktCreateSubscription(currentStaffId, {
        astrologerId: assignForm.astrologerId,
        planId: assignForm.planId,
        paymentStatus: assignForm.paymentStatus,
        paymentMethod: assignForm.paymentMethod,
        transactionRef: assignForm.transactionRef.trim() || undefined,
        activateNow: assignForm.activateNow,
        isRenewal: assignForm.isRenewal,
        notes: assignForm.notes.trim() || undefined,
      });
      showToast('Subscription recorded with immutable plan snapshot.');
      setAssignOpen(false);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Subscription creation failed');
    }
  };

  const handleActivate = async (subId: string) => {
    try {
      await MithraApi.adminMktActivateSubscription(currentStaffId, subId, {
        paymentStatus: 'VERIFIED',
        paymentMethod: 'UPI',
      });
      showToast('Payment verified & subscription activated.');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Activation failed');
    }
  };

  const handleExtend = async () => {
    if (!extendTarget) return;
    try {
      await MithraApi.adminMktExtendSubscription(currentStaffId, String(extendTarget.id), {
        extraValue: Number(extendValue) || 30,
        extraUnit: extendUnit,
        notes: 'Extended via Admin Panel',
      });
      showToast('Subscription extended and reactivated.');
      setExtendTarget(null);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Extend failed');
    }
  };

  const handleCancel = async (subId: string) => {
    try {
      await MithraApi.adminMktCancelSubscription(currentStaffId, subId, 'Cancelled by Admin');
      showToast('Subscription cancelled and linked placements disabled.');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Cancel failed');
    }
  };

  const handleRunExpirySweep = async () => {
    setSweeping(true);
    try {
      const res = await MithraApi.adminMktRunExpirySweep(currentStaffId);
      showToast(
        `Expiry Sweep done: ${Number(res.expiredSubscriptionsCount ?? res.expiredSubscriptions ?? 0)} subs expired, ${Number(res.expiredPlacementsCount ?? res.expiredPlacements ?? 0)} placements disabled.`
      );
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Expiry sweep failed');
    } finally {
      setSweeping(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-extrabold text-[#0F3D2E]">
            Astrologer Subscription Management
          </h1>
          <p className="text-xs text-[#5C665E]">
            Immutable historical price & feature snapshots, strict payment verification before activation, extend/renew, cancel, and automatic expiry sweep.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <MithraButton variant="outline" size="sm" onClick={() => void handleRunExpirySweep()} disabled={sweeping}>
            <Clock className="h-3.5 w-3.5" /> {sweeping ? 'Running Sweep...' : 'Run Expiry Sweep Now'}
          </MithraButton>
          <MithraButton variant="primary" size="sm" onClick={() => setAssignOpen(true)}>
            <Plus className="h-4 w-4" /> Assign Subscription
          </MithraButton>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(['ALL', 'ACTIVE', 'PENDING', 'EXPIRED', 'CANCELLED'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
              statusFilter === st
                ? 'bg-[#0F3D2E] text-[#FBF3DC]'
                : 'border border-[#DED6C1] bg-white text-[#0F3D2E]'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      <SectionCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E6DEC8] bg-[#0F3D2E] text-[#FBF3DC]">
              <tr>
                <th className="px-4 py-3 font-bold">Astrologer</th>
                <th className="px-4 py-3 font-bold">Historical Plan Snapshot</th>
                <th className="px-4 py-3 font-bold">Payment & Ref</th>
                <th className="px-4 py-3 font-bold">Start / Expiry</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 text-right font-bold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE9D8] bg-white">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[#5C665E]">
                    Loading subscriptions...
                  </td>
                </tr>
              ) : subs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[#5C665E]">
                    No subscriptions found for this filter.
                  </td>
                </tr>
              ) : (
                subs.map((s) => (
                  <tr key={String(s.id)} className="hover:bg-[#FDFBF4]">
                    <td className="px-4 py-3">
                      <div className="font-bold text-[#0F3D2E]">{getBilingualText(s.astrologer_name)}</div>
                      <div className="text-[11px] text-[#5C665E]">
                        {String(s.astrologer_city || '—')}, {String(s.astrologer_district || '—')}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-[#0F3D2E]">
                        {getBilingualText(s.plan_name_snapshot)}
                        {Boolean(s.is_renewal) && (
                          <span className="ml-1.5 rounded bg-sky-100 px-1.5 py-0.5 text-[9px] font-bold text-sky-800">
                            RENEWAL
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-bold text-[#8F6E13]">
                        {formatInr(s.purchased_amount_inr)} · {Number(s.validity_value)} {String(s.validity_unit)}
                      </div>
                    </td>
                    <td className="px-4 py-3 space-y-1">
                      <StatusBadge status={String(s.payment_status)} />
                      <div className="text-[10px] text-[#5C665E]">{String(s.transaction_ref || '—')}</div>
                    </td>
                    <td className="px-4 py-3 text-[11px]">
                      <div>Start: {formatDateOnly(s.start_date)}</div>
                      <div className="font-semibold text-[#0F3D2E]">End: {formatDateTime(s.expiry_date)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={String(s.subscription_status)} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {s.subscription_status === 'PENDING' && (
                          <button
                            type="button"
                            onClick={() => void handleActivate(String(s.id))}
                            className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800"
                          >
                            Verify & Activate
                          </button>
                        )}
                        {(s.subscription_status === 'ACTIVE' || s.subscription_status === 'EXPIRED') && (
                          <button
                            type="button"
                            onClick={() => setExtendTarget(s)}
                            className="rounded-lg border border-[#C59B27] bg-[#FBF3DC] px-2.5 py-1 text-[11px] font-bold text-[#0F3D2E]"
                          >
                            Extend / Renew
                          </button>
                        )}
                        {(s.subscription_status === 'ACTIVE' || s.subscription_status === 'PENDING') && (
                          <button
                            type="button"
                            onClick={() => void handleCancel(String(s.id))}
                            className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>

      {/* Assign Subscription Modal */}
      {assignOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleAssignSub}
            className="w-full max-w-lg rounded-2xl border border-[#C59B27]/60 bg-[#FDFBF4] p-5 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E6DEC8] pb-3">
              <h3 className="font-serif text-lg font-bold text-[#0F3D2E]">Assign Astrologer Subscription</h3>
              <button type="button" onClick={() => setAssignOpen(false)} className="text-[#5C665E]">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="font-bold text-[#0F3D2E]">Astrologer *</label>
                <select
                  required
                  value={assignForm.astrologerId}
                  onChange={(e) => setAssignForm((s) => ({ ...s, astrologerId: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  <option value="">Select Astrologer</option>
                  {astrologers.map((a) => (
                    <option key={String(a.id)} value={String(a.id)}>
                      {getBilingualText(a.name)} ({String(a.district)} · {String(a.verification_status)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-[#0F3D2E]">Plan *</label>
                <select
                  required
                  value={assignForm.planId}
                  onChange={(e) => setAssignForm((s) => ({ ...s, planId: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  <option value="">Select Plan</option>
                  {plans.map((p) => (
                    <option key={String(p.id)} value={String(p.id)}>
                      {getBilingualText(p.name)} — {formatInr(p.price_inr)} / {Number(p.validity_value ?? p.duration_days)} {String(p.validity_unit || 'DAYS')}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#0F3D2E]">Payment Status</label>
                  <select
                    value={assignForm.paymentStatus}
                    onChange={(e) =>
                      setAssignForm((s) => ({
                        ...s,
                        paymentStatus: e.target.value as 'PENDING' | 'VERIFIED' | 'ADMIN_WAIVED',
                        activateNow: e.target.value === 'PENDING' ? false : s.activateNow,
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                  >
                    <option value="PENDING">PENDING (Unpaid)</option>
                    <option value="VERIFIED">VERIFIED (Paid)</option>
                    <option value="ADMIN_WAIVED">ADMIN_WAIVED (Authorized)</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-[#0F3D2E]">Payment Method</label>
                  <select
                    value={assignForm.paymentMethod}
                    onChange={(e) => setAssignForm((s) => ({ ...s, paymentMethod: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                  >
                    <option value="UPI">UPI</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="RAZORPAY">Razorpay</option>
                    <option value="CASH_OFFICE">Office Receipt</option>
                    <option value="ADMIN_COMP">Admin Complimentary</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-[#0F3D2E]">Transaction Reference / UTR</label>
                <input
                  value={assignForm.transactionRef}
                  onChange={(e) => setAssignForm((s) => ({ ...s, transactionRef: e.target.value }))}
                  placeholder="UTR / Gateway Payment ID"
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>

              <label className="flex items-center gap-2 font-bold text-[#0F3D2E]">
                <input
                  type="checkbox"
                  disabled={assignForm.paymentStatus === 'PENDING'}
                  checked={assignForm.activateNow}
                  onChange={(e) => setAssignForm((s) => ({ ...s, activateNow: e.target.checked }))}
                />
                Activate immediately (only allowed when payment is VERIFIED or ADMIN_WAIVED)
              </label>

              <label className="flex items-center gap-2 font-semibold text-[#5C665E]">
                <input
                  type="checkbox"
                  checked={assignForm.isRenewal}
                  onChange={(e) => setAssignForm((s) => ({ ...s, isRenewal: e.target.checked }))}
                />
                Mark as Subscription Renewal
              </label>
            </div>

            <div className="flex justify-end gap-2">
              <MithraButton variant="outline" size="sm" type="button" onClick={() => setAssignOpen(false)}>
                Cancel
              </MithraButton>
              <MithraButton variant="primary" size="sm" type="submit">
                Save Subscription
              </MithraButton>
            </div>
          </form>
        </div>
      )}

      {/* Extend / Renew Modal */}
      {extendTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#C59B27]/60 bg-[#FDFBF4] p-5 shadow-2xl space-y-4 text-xs">
            <h3 className="font-serif text-base font-bold text-[#0F3D2E]">
              Extend Subscription — {getBilingualText(extendTarget.astrologer_name)}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-bold text-[#0F3D2E]">Add Duration</label>
                <input
                  type="number"
                  min={1}
                  value={extendValue}
                  onChange={(e) => setExtendValue(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">Unit</label>
                <select
                  value={extendUnit}
                  onChange={(e) => setExtendUnit(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  {VALIDITY_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <MithraButton variant="outline" size="sm" onClick={() => setExtendTarget(null)}>
                Cancel
              </MithraButton>
              <MithraButton variant="primary" size="sm" onClick={() => void handleExtend()}>
                Extend Now
              </MithraButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 5. ASTROLOGER PUBLIC PROFILE VISIBILITY SETTINGS PAGE (14 Toggles)
// ============================================================================

const PROFILE_FIELDS_META: Array<{ apiKey: string; dbKey: string; label: string; desc: string }> = [
  { apiKey: 'showPhoto', dbKey: 'show_photo', label: 'Astrologer Portrait Photo', desc: 'Display verified circular portrait photo on public cards' },
  { apiKey: 'showFullName', dbKey: 'show_full_name', label: 'Full Name (Tamil & English)', desc: 'Show full astrologer name publicly' },
  { apiKey: 'showExperience', dbKey: 'show_experience', label: 'Years of Experience', desc: 'Display experience badge (e.g. 15+ ஆண்டுகள்)' },
  { apiKey: 'showEducation', dbKey: 'show_education', label: 'Education / Qualification', desc: 'Display astrology degrees & qualifications' },
  { apiKey: 'showSpecialization', dbKey: 'show_specialization', label: 'Specializations / Services', desc: 'Display service chips (ஜாதகம், பொருத்தம், வாஸ்து...)' },
  { apiKey: 'showLanguages', dbKey: 'show_languages', label: 'Languages Known', desc: 'Show spoken consultation languages' },
  { apiKey: 'showState', dbKey: 'show_state', label: 'State', desc: 'Show state location label' },
  { apiKey: 'showDistrict', dbKey: 'show_district', label: 'District', desc: 'Show district name on profile card' },
  { apiKey: 'showCity', dbKey: 'show_city', label: 'City / Town', desc: 'Show city/town name on profile card' },
  { apiKey: 'showAbout', dbKey: 'show_about', label: 'About / Bio Description', desc: 'Show astrologer short biography' },
  { apiKey: 'showWhatsapp', dbKey: 'show_whatsapp', label: 'WhatsApp Consultation Button', desc: 'Allow direct WhatsApp chat launch' },
  { apiKey: 'showContactNumber', dbKey: 'show_contact_number', label: 'Direct Call Button / Phone', desc: 'Allow direct phone call consultation' },
  { apiKey: 'showVerificationBadge', dbKey: 'show_verification_badge', label: 'Verified Trust Badge', desc: 'Show "சரிபார்க்கப்பட்ட ஜோதிடர்" shield' },
  { apiKey: 'showPremiumBadge', dbKey: 'show_premium_badge', label: 'Premium / Crown Badge', desc: 'Show gold premium badge for eligible plans' },
];

export function AstrologerProfilesSettingsPage() {
  const { currentStaffId, showToast } = useAdminStore();
  const [state, setState] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    MithraApi.adminMktGetProfileSettings(currentStaffId)
      .then((res) => {
        const next: Record<string, boolean> = {};
        for (const f of PROFILE_FIELDS_META) {
          next[f.apiKey] = res[f.dbKey] !== false;
        }
        setState(next);
      })
      .catch((err) => showToast(err instanceof Error ? err.message : 'Failed to load profile visibility'))
      .finally(() => setLoading(false));
  }, [currentStaffId, showToast]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await MithraApi.adminMktUpdateProfileSettings(currentStaffId, state);
      showToast('Public astrologer profile visibility settings updated live.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-extrabold text-[#0F3D2E]">
            Astrologer Profiles — Public Field Visibility
          </h1>
          <p className="text-xs text-[#5C665E]">
            Control which profile fields appear on the public Website & Android App. Private verification documents, admin remarks, and rejection reasons are NEVER exposed publicly.
          </p>
        </div>
        <MithraButton variant="primary" size="sm" onClick={() => void handleSave()} disabled={saving || loading}>
          <ShieldCheck className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Visibility Rules'}
        </MithraButton>
      </div>

      <SectionCard className="p-5">
        {loading ? (
          <div className="py-8 text-center text-xs text-[#5C665E]">Loading visibility configuration...</div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {PROFILE_FIELDS_META.map((f) => (
              <label
                key={f.apiKey}
                className={`flex cursor-pointer items-center justify-between rounded-xl border p-3.5 transition ${
                  state[f.apiKey]
                    ? 'border-[#C59B27]/60 bg-[#FDFBF4]'
                    : 'border-[#E6DEC8] bg-gray-50 opacity-75'
                }`}
              >
                <div className="pr-3">
                  <div className="text-xs font-bold text-[#0F3D2E]">{f.label}</div>
                  <div className="text-[11px] text-[#5C665E]">{f.desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(state[f.apiKey])}
                  onChange={(e) => setState((s) => ({ ...s, [f.apiKey]: e.target.checked }))}
                  className="h-4 w-4 accent-[#0F3D2E]"
                />
              </label>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}

// ============================================================================
// 6. MARKETPLACE GLOBAL SETTINGS PAGE
// ============================================================================

export function AstrologerMarketplaceSettingsPage() {
  const { currentStaffId, showToast } = useAdminStore();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [cfg, setCfg] = useState({
    tieBreakMode: 'FAIR_ROTATION' as 'FAIR_ROTATION' | 'EXPERIENCE_DESC' | 'NEWEST_FIRST',
    allowAuthorizedFreeListing: true,
    autoExpireEnabled: true,
    requirePaymentVerification: true,
    homeTopLimit: 4,
    homeMiddleLimit: 4,
    homeBottomLimit: 4,
  });

  useEffect(() => {
    MithraApi.adminMktGetSettings(currentStaffId)
      .then((res) => {
        if (!res) return;
        setCfg({
          tieBreakMode: (res.tie_break_mode as typeof cfg.tieBreakMode) || 'FAIR_ROTATION',
          allowAuthorizedFreeListing: res.allow_authorized_free_listing !== false,
          autoExpireEnabled: res.auto_expire_enabled !== false,
          requirePaymentVerification: res.require_payment_verification !== false,
          homeTopLimit: Number(res.home_top_limit ?? 4),
          homeMiddleLimit: Number(res.home_middle_limit ?? 4),
          homeBottomLimit: Number(res.home_bottom_limit ?? 4),
        });
      })
      .catch((err) => showToast(err instanceof Error ? err.message : 'Failed to load settings'))
      .finally(() => setLoading(false));
  }, [currentStaffId, showToast]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await MithraApi.adminMktUpdateSettings(currentStaffId, cfg);
      showToast('Marketplace governance settings saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-extrabold text-[#0F3D2E]">
            Astrologer Marketplace Settings
          </h1>
          <p className="text-xs text-[#5C665E]">
            Configure fair rotation tie-breaking, Home Page slot caps, automatic expiry automation, and payment verification guardrails.
          </p>
        </div>
        <MithraButton variant="primary" size="sm" type="submit" disabled={saving || loading}>
          <Settings className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Settings'}
        </MithraButton>
      </div>

      <SectionCard className="p-5 space-y-4 text-xs">
        {loading ? (
          <div className="py-8 text-center text-[#5C665E]">Loading settings...</div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="font-bold text-[#0F3D2E]">Equal-Priority Tie-Break Rule</label>
                <select
                  value={cfg.tieBreakMode}
                  onChange={(e) => setCfg((s) => ({ ...s, tieBreakMode: e.target.value as typeof cfg.tieBreakMode }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2.5 font-semibold"
                >
                  <option value="FAIR_ROTATION">Fair Hourly Rotation (Recommended)</option>
                  <option value="EXPERIENCE_DESC">Highest Experience First</option>
                  <option value="NEWEST_FIRST">Newest Approved First</option>
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="font-bold text-[#0F3D2E]">Home Top Max</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={cfg.homeTopLimit}
                    onChange={(e) => setCfg((s) => ({ ...s, homeTopLimit: Number(e.target.value) }))}
                    className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#0F3D2E]">Home Mid Max</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={cfg.homeMiddleLimit}
                    onChange={(e) => setCfg((s) => ({ ...s, homeMiddleLimit: Number(e.target.value) }))}
                    className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#0F3D2E]">Home Bot Max</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={cfg.homeBottomLimit}
                    onChange={(e) => setCfg((s) => ({ ...s, homeBottomLimit: Number(e.target.value) }))}
                    className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="flex items-start gap-2.5 rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3.5">
                <input
                  type="checkbox"
                  checked={cfg.requirePaymentVerification}
                  onChange={(e) => setCfg((s) => ({ ...s, requirePaymentVerification: e.target.checked }))}
                  className="mt-0.5 accent-[#0F3D2E]"
                />
                <span>
                  <b className="block text-[#0F3D2E]">Strict Payment Verification</b>
                  <span className="text-[11px] text-[#5C665E]">Block paid plan activation until payment is verified or admin-waived.</span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3.5">
                <input
                  type="checkbox"
                  checked={cfg.autoExpireEnabled}
                  onChange={(e) => setCfg((s) => ({ ...s, autoExpireEnabled: e.target.checked }))}
                  className="mt-0.5 accent-[#0F3D2E]"
                />
                <span>
                  <b className="block text-[#0F3D2E]">Auto-Expiry Scheduler</b>
                  <span className="text-[11px] text-[#5C665E]">Automatically disable expired subscriptions & placements server-side.</span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3.5">
                <input
                  type="checkbox"
                  checked={cfg.allowAuthorizedFreeListing}
                  onChange={(e) => setCfg((s) => ({ ...s, allowAuthorizedFreeListing: e.target.checked }))}
                  className="mt-0.5 accent-[#0F3D2E]"
                />
                <span>
                  <b className="block text-[#0F3D2E]">Authorized Free Listings</b>
                  <span className="text-[11px] text-[#5C665E]">Allow approved astrologers flagged as free to appear in directory.</span>
                </span>
              </label>
            </div>
          </>
        )}
      </SectionCard>
    </form>
  );
}

// ============================================================================
// 7. REVENUE & REPORTS PAGE (Date Filters + 12 KPIs + CSV & Excel Export)
// ============================================================================

export function AstrologerRevenueReportsPage() {
  const { currentStaffId, showToast } = useAdminStore();
  const [range, setRange] = useState<'today' | 'yesterday' | 'last_7_days' | 'this_month' | 'this_year' | 'custom'>('this_year');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [report, setReport] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<'csv' | 'excel' | null>(null);

  const loadReport = useCallback(async () => {
    if (range === 'custom' && (!customFrom || !customTo)) return;
    setLoading(true);
    try {
      const data = await MithraApi.adminMktGetReports(currentStaffId, {
        range,
        from: range === 'custom' ? customFrom : undefined,
        to: range === 'custom' ? customTo : undefined,
      });
      setReport(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load revenue report');
    } finally {
      setLoading(false);
    }
  }, [currentStaffId, range, customFrom, customTo, showToast]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handleExport = async (format: 'csv' | 'excel') => {
    setExporting(format);
    try {
      const qs = new URLSearchParams({ range, format });
      if (range === 'custom' && customFrom && customTo) {
        qs.set('from', customFrom);
        qs.set('to', customTo);
      }
      const headers: Record<string, string> = { 'X-Mithra-Staff-Id': currentStaffId };
      const token = getStoredStaffToken();
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${resolveApiBaseUrl()}/api/v1/admin/marketplace/reports/export?${qs.toString()}`, {
        headers,
      });
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vaishyu_astrologer_revenue_${range}.${format === 'excel' ? 'xls' : 'csv'}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(`${format.toUpperCase()} revenue report downloaded.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setExporting(null);
    }
  };

  const summary = (report?.summary ?? {}) as Record<string, unknown>;
  const monthly = (report?.monthlyRevenue ?? []) as Array<Record<string, unknown>>;
  const byDistrict = (report?.districtRevenue ?? []) as Array<Record<string, unknown>>;
  const byPlan = (report?.planRevenue ?? []) as Array<Record<string, unknown>>;
  const placements = (report?.placementPerformance ?? []) as Array<Record<string, unknown>>;
  const subHist = (report?.subscriptionHistory ?? []) as Array<Record<string, unknown>>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-extrabold text-[#0F3D2E]">
            Astrologer Marketplace Revenue & Reports
          </h1>
          <p className="text-xs text-[#5C665E]">
            Live PostgreSQL financial analytics, plan & district revenue breakdown, placement performance, and CSV/Excel exports.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <MithraButton variant="outline" size="sm" onClick={() => void handleExport('csv')} disabled={exporting !== null}>
            <Download className="h-3.5 w-3.5" /> {exporting === 'csv' ? 'Exporting...' : 'Export CSV'}
          </MithraButton>
          <MithraButton variant="primary" size="sm" onClick={() => void handleExport('excel')} disabled={exporting !== null}>
            <FileSpreadsheet className="h-3.5 w-3.5" /> {exporting === 'excel' ? 'Exporting...' : 'Export Excel (.xls)'}
          </MithraButton>
        </div>
      </div>

      {/* Date Range Filter Bar */}
      <SectionCard className="p-4 flex flex-wrap items-center gap-2">
        {(
          [
            ['today', 'Today'],
            ['yesterday', 'Yesterday'],
            ['last_7_days', 'Last 7 Days'],
            ['this_month', 'This Month'],
            ['this_year', 'This Year'],
            ['custom', 'Custom Range'],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => setRange(val)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
              range === val ? 'bg-[#0F3D2E] text-[#FBF3DC]' : 'border border-[#DED6C1] bg-white text-[#0F3D2E]'
            }`}
          >
            {label}
          </button>
        ))}

        {range === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 ml-2 text-xs">
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="rounded-xl border border-[#DED6C1] bg-white px-2.5 py-1.5"
            />
            <span>to</span>
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="rounded-xl border border-[#DED6C1] bg-white px-2.5 py-1.5"
            />
            <MithraButton variant="primary" size="sm" onClick={() => void loadReport()}>
              Apply
            </MithraButton>
          </div>
        )}
      </SectionCard>

      {loading ? (
        <SectionCard className="p-10 text-center text-xs text-[#5C665E]">Loading marketplace analytics...</SectionCard>
      ) : (
        <>
          {/* KPI Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard label="Total Revenue (Range)" value={formatInr(summary.total_revenue_inr)} sub={`${Number(summary.total_plan_sales ?? 0)} verified sales`} tone="gold" />
            <KpiCard label="Active Subscriptions" value={Number(summary.active_subscriptions ?? 0)} sub={`Expired: ${Number(summary.expired_subscriptions ?? 0)}`} tone="emerald" />
            <KpiCard label="Approved Astrologers" value={Number(summary.approved_astrologers ?? 0)} sub={`Total: ${Number(summary.total_astrologers ?? 0)} · Pending: ${Number(summary.pending_verification ?? 0)}`} />
            <KpiCard label="Active Plans" value={Number(summary.active_plans ?? 0)} sub={`Suspended: ${Number(summary.suspended_astrologers ?? 0)}`} />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Plan-wise Revenue */}
            <SectionCard className="p-4">
              <h3 className="mb-3 font-serif text-sm font-bold text-[#0F3D2E]">Plan-wise Revenue</h3>
              {byPlan.length === 0 ? (
                <div className="py-4 text-xs text-[#5C665E]">No verified plan sales in this date range.</div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6DEC8] text-[#5C665E]">
                    <tr>
                      <th className="py-2">Plan</th>
                      <th className="py-2 text-right">Sales</th>
                      <th className="py-2 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE9D8]">
                    {byPlan.map((r) => (
                      <tr key={String(r.plan_id)}>
                        <td className="py-2 font-semibold text-[#0F3D2E]">{String(r.plan_name)}</td>
                        <td className="py-2 text-right">{Number(r.sales_count)}</td>
                        <td className="py-2 text-right font-bold text-[#0F3D2E]">{formatInr(r.revenue_inr)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </SectionCard>

            {/* District-wise Revenue */}
            <SectionCard className="p-4">
              <h3 className="mb-3 font-serif text-sm font-bold text-[#0F3D2E]">District-wise Revenue</h3>
              {byDistrict.length === 0 ? (
                <div className="py-4 text-xs text-[#5C665E]">No district sales in this date range.</div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6DEC8] text-[#5C665E]">
                    <tr>
                      <th className="py-2">District</th>
                      <th className="py-2 text-right">Sales</th>
                      <th className="py-2 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE9D8]">
                    {byDistrict.map((r) => (
                      <tr key={String(r.district)}>
                        <td className="py-2 font-semibold text-[#0F3D2E]">{String(r.district)}</td>
                        <td className="py-2 text-right">{Number(r.sales_count)}</td>
                        <td className="py-2 text-right font-bold text-[#0F3D2E]">{formatInr(r.revenue_inr)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </SectionCard>

            {/* Monthly Revenue */}
            <SectionCard className="p-4">
              <h3 className="mb-3 font-serif text-sm font-bold text-[#0F3D2E]">Monthly Revenue</h3>
              {monthly.length === 0 ? (
                <div className="py-4 text-xs text-[#5C665E]">No monthly sales recorded in this date range.</div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6DEC8] text-[#5C665E]">
                    <tr>
                      <th className="py-2">Month</th>
                      <th className="py-2 text-right">Sales</th>
                      <th className="py-2 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE9D8]">
                    {monthly.map((r) => (
                      <tr key={String(r.month_key)}>
                        <td className="py-2 font-semibold text-[#0F3D2E]">{String(r.month_key)}</td>
                        <td className="py-2 text-right">{Number(r.sales_count)}</td>
                        <td className="py-2 text-right font-bold text-[#0F3D2E]">{formatInr(r.revenue_inr)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </SectionCard>

            {/* Placement Performance */}
            <SectionCard className="p-4">
              <h3 className="mb-3 font-serif text-sm font-bold text-[#0F3D2E]">Placement-wise Performance</h3>
              {placements.length === 0 ? (
                <div className="py-4 text-xs text-[#5C665E]">No placement performance data yet.</div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6DEC8] text-[#5C665E]">
                    <tr>
                      <th className="py-2">Slot</th>
                      <th className="py-2 text-right">Active</th>
                      <th className="py-2 text-right">Views</th>
                      <th className="py-2 text-right">Clicks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE9D8]">
                    {placements.map((r) => (
                      <tr key={String(r.placement_type)}>
                        <td className="py-2 font-semibold text-[#0F3D2E]">{String(r.placement_type)}</td>
                        <td className="py-2 text-right">{Number(r.active_placements)} / {Number(r.total_placements)}</td>
                        <td className="py-2 text-right">{Number(r.total_impressions)}</td>
                        <td className="py-2 text-right font-bold text-[#0F3D2E]">{Number(r.total_clicks)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </SectionCard>
          </div>

          {/* Astrologer-wise Subscription History */}
          <SectionCard className="overflow-hidden">
            <div className="border-b border-[#E6DEC8] px-4 py-3 font-serif text-sm font-bold text-[#0F3D2E]">
              Astrologer-wise Subscription History ({subHist.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FDFBF4] text-[#5C665E]">
                  <tr>
                    <th className="px-4 py-2.5">Astrologer</th>
                    <th className="px-4 py-2.5">District</th>
                    <th className="px-4 py-2.5">Plan Snapshot</th>
                    <th className="px-4 py-2.5 text-right">Amount</th>
                    <th className="px-4 py-2.5">Payment</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Expires</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE9D8] bg-white">
                  {subHist.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-[#5C665E]">
                        No subscription history in the selected date range.
                      </td>
                    </tr>
                  ) : (
                    subHist.map((s) => (
                      <tr key={String(s.id)}>
                        <td className="px-4 py-2.5 font-bold text-[#0F3D2E]">{getBilingualText(s.astrologer_name)}</td>
                        <td className="px-4 py-2.5">{String(s.district)}</td>
                        <td className="px-4 py-2.5">{getBilingualText(s.plan_name_snapshot)}</td>
                        <td className="px-4 py-2.5 text-right font-bold">{formatInr(s.purchased_amount_inr)}</td>
                        <td className="px-4 py-2.5"><StatusBadge status={String(s.payment_status)} /></td>
                        <td className="px-4 py-2.5"><StatusBadge status={String(s.subscription_status)} /></td>
                        <td className="px-4 py-2.5">{formatDateOnly(s.expiry_date)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </>
      )}
    </div>
  );
}
