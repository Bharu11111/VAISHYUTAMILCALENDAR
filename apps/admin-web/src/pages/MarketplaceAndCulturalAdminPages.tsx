import React, { useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BadgeCheck,
  Camera,
  Check,
  Crown,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { MithraApi, resolveApiBaseUrl } from '@mithra/api-client';
import {
  ASTROLOGER_SERVICES,
  isTimestampInIstRange,
  MUHURTHAM_CATEGORIES,
  RASIS,
  resolveIstDateRange,
} from '@mithra/shared-utils';
import type { DateFilterValue } from '@mithra/shared-utils';
import { MithraButton, MithraCard, PillBadge, SectionTitle } from '@mithra/ui';
import type { AstrologerServiceKey, GeoTargetScope, MuhurthamCategory } from '@mithra/types';
import {
  AdminFilterBar,
  FilterSelect,
  TableEmptyState,
  TablePaginationBar,
} from '../components/AdminFilterBar';
import { useAdminStore } from '../store/useAdminStore';

const TN_DISTRICTS_ADMIN = [
  'Ariyalur', 'Chengalpattu', 'Chennai', 'Coimbatore', 'Cuddalore', 'Dharmapuri',
  'Dindigul', 'Erode', 'Kallakurichi', 'Kanchipuram', 'Kanyakumari', 'Karur',
  'Krishnagiri', 'Madurai', 'Mayiladuthurai', 'Nagapattinam', 'Namakkal', 'Nilgiris',
  'Perambalur', 'Pudukkottai', 'Ramanathapuram', 'Ranipet', 'Salem', 'Sivaganga',
  'Tenkasi', 'Thanjavur', 'Theni', 'Thoothukudi', 'Tiruchirappalli', 'Tirunelveli',
  'Tirupathur', 'Tiruppur', 'Tiruvallur', 'Tiruvannamalai', 'Tiruvarur', 'Vellore',
  'Viluppuram', 'Virudhunagar',
];

function resolveAdminMediaUrl(url: unknown): string | null {
  if (typeof url !== 'string' || !url.trim()) return null;
  if (url.startsWith('/api/')) return `${resolveApiBaseUrl()}${url}`;
  return url;
}

async function compressAdminPhotoToJpeg(file: File): Promise<{ mimeType: 'image/jpeg'; base64Data: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const maxDim = 640;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
          else { w = Math.round((w * maxDim) / h); h = maxDim; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas error'));
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve({ mimeType: 'image/jpeg', base64Data: canvas.toDataURL('image/jpeg', 0.85) });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

// ============================================================================
// MODULE 9: ASTROLOGER MANAGEMENT (Real PostgreSQL Approval + Direct Admin Create)
// ============================================================================
export function AstrologersAdminPage() {
  const queryClient = useQueryClient();
  const { currentStaffId, showToast } = useAdminStore();
  const staffId = currentStaffId || 'staff-super-1';
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('Certificate or profile details incomplete — please resubmit');
  const [approveOverrides, setApproveOverrides] = useState<Record<string, { planId: string; scope: GeoTargetScope }>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  // Direct Admin Create Form State
  const [cNameTa, setCNameTa] = useState('');
  const [cNameEn, setCNameEn] = useState('');
  const [cMobile, setCMobile] = useState('');
  const [cWhatsapp, setCWhatsapp] = useState('');
  const [cDistrict, setCDistrict] = useState('Coimbatore');
  const [cCity, setCCity] = useState('Pollachi');
  const [cScope, setCScope] = useState<GeoTargetScope>('DISTRICT');
  const [cTargetDistricts, setCTargetDistricts] = useState<string>('Coimbatore');
  const [cPlanId, setCPlanId] = useState('ad-basic');
  const [cQualTa, setCQualTa] = useState('திருக்கணித ஜோதிட வல்லுநர்');
  const [cQualEn, setCQualEn] = useState('Thirukanitham Vedic Astrologer');
  const [cExp, setCExp] = useState('12');
  const [cLangs, setCLangs] = useState('தமிழ், English');
  const [cServices, setCServices] = useState<AstrologerServiceKey[]>(['jathagam', 'marriage_compatibility']);
  const [cAbout, setCAbout] = useState('');
  const [cPublishNow, setCPublishNow] = useState(true);
  const [cPhotoPreview, setCPhotoPreview] = useState<string | null>(null);
  const [cPhotoMediaId, setCPhotoMediaId] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [creating, setCreating] = useState(false);

  const astrologersQuery = useQuery({
    queryKey: ['admin-astrologers-live'],
    queryFn: () => MithraApi.adminGetAstrologers(staffId),
    staleTime: 10_000,
  });

  const plansQuery = useQuery({
    queryKey: ['admin-ad-plans-live'],
    queryFn: () => MithraApi.adminGetAdPlans(staffId),
    staleTime: 15_000,
  });

  const rows = astrologersQuery.data ?? [];
  const plans = plansQuery.data ?? [];
  const list = rows.filter((a) => filter === 'ALL' || String(a.verification_status) === filter);

  const refreshAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-astrologers-live'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-ad-plans-live'] });
  };

  const handleAdminPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const compressed = await compressAdminPhotoToJpeg(file);
      setCPhotoPreview(compressed.base64Data);
      const uploaded = await MithraApi.adminUploadAstrologerPhoto(staffId, compressed);
      setCPhotoMediaId(uploaded.mediaId);
      showToast('Astrologer photo uploaded successfully.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Photo upload failed');
      setCPhotoMediaId(null);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDirectCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cNameEn.trim() || !/^[6-9]\d{9}$/.test(cMobile)) {
      showToast('Enter Astrologer English Name and valid 10-digit mobile number.');
      return;
    }
    setCreating(true);
    try {
      const targetLocs = cTargetDistricts
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await MithraApi.adminCreateAstrologer(staffId, {
        name: { ta: cNameTa.trim() || cNameEn.trim(), en: cNameEn.trim() },
        photoMediaId: cPhotoMediaId,
        mobile: cMobile,
        whatsapp: /^[6-9]\d{9}$/.test(cWhatsapp) ? cWhatsapp : cMobile,
        state: 'Tamil Nadu',
        district: cDistrict,
        city: cCity.trim() || cDistrict,
        qualification: { ta: cQualTa.trim() || cQualEn.trim(), en: cQualEn.trim() || cQualTa.trim() },
        experienceYears: Number(cExp) || 10,
        services: cServices.length ? cServices : ['jathagam'],
        languages: cLangs.split(',').map((s) => s.trim()).filter(Boolean),
        about: {
          ta: cAbout.trim() || 'பாரம்பரிய திருக்கணித ஜோதிட ஆலோசனை.',
          en: cAbout.trim() || 'Traditional Thirukanitham astrology consultation.',
        },
        adPlanId: cPlanId || null,
        targetScope: cScope,
        targetLocations: targetLocs.length ? targetLocs : [cDistrict],
        publishImmediately: cPublishNow,
      });
      showToast(cPublishNow ? 'Astrologer created and published live!' : 'Astrologer created as Pending.');
      setCNameTa('');
      setCNameEn('');
      setCMobile('');
      setCWhatsapp('');
      setCAbout('');
      setCPhotoPreview(null);
      setCPhotoMediaId(null);
      setShowCreateForm(false);
      refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create astrologer');
    } finally {
      setCreating(false);
    }
  };

  const handleApprove = async (ast: Record<string, unknown>) => {
    const id = String(ast.id);
    setBusyId(id);
    try {
      const ov = approveOverrides[id];
      const chosenPlanId = ov?.planId ?? (ast.ad_plan_id ? String(ast.ad_plan_id) : 'ad-basic');
      const chosenScope = ov?.scope ?? (String(ast.target_scope ?? 'DISTRICT') as GeoTargetScope);
      await MithraApi.adminApproveAstrologer(staffId, id, {
        adPlanId: chosenPlanId,
        targetScope: chosenScope,
        targetLocations:
          chosenScope === 'ALL_INDIA'
            ? ['All India']
            : chosenScope === 'STATE'
              ? ['Tamil Nadu']
              : [String(ast.district ?? 'Coimbatore')],
      });
      showToast('Astrologer approved and published to Website & Android App!');
      refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Approval failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (id: string) => {
    setBusyId(id);
    try {
      await MithraApi.adminRejectAstrologer(staffId, id, rejectReason);
      showToast('Astrologer application rejected.');
      setRejectId(null);
      refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Rejection failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this astrologer permanently?')) return;
    setBusyId(id);
    try {
      await MithraApi.adminDeleteAstrologer(staffId, id);
      showToast('Astrologer deleted.');
      refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <SectionTitle
          title="9. Astrologer Verification & Marketplace Management"
          subtitle="Approve user-submitted astrologer applications or directly create & publish verified astrologers with photo, district & plan"
        />
        <div className="flex flex-wrap gap-2">
          <MithraButton variant="outline" size="sm" onClick={refreshAll}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </MithraButton>
          <MithraButton variant="gold" size="sm" onClick={() => setShowCreateForm((v) => !v)}>
            {showCreateForm ? <X className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
            {showCreateForm ? 'Close Form' : 'Add New Astrologer'}
          </MithraButton>
        </div>
      </div>

      {/* Direct Admin Astrologer Creation Form */}
      {showCreateForm && (
        <MithraCard ornate className="p-5 text-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#E6DEC8] pb-2.5">
            <h3 className="font-serif text-base font-bold text-[#0F3D2E]">
              Create & Publish New Astrologer Directly
            </h3>
            <label className="flex items-center gap-2 font-bold text-[#0F3D2E] cursor-pointer">
              <input
                type="checkbox"
                checked={cPublishNow}
                onChange={(e) => setCPublishNow(e.target.checked)}
              />
              Approve & Publish Immediately
            </label>
          </div>

          <form onSubmit={handleDirectCreate} className="space-y-4">
            {/* Photo Upload */}
            <div className="flex flex-wrap items-center gap-4 rounded-xl border border-dashed border-[#C59B27] bg-[#FDFBF4] p-3">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-[#C59B27] bg-white">
                {cPhotoPreview ? (
                  <img src={cPhotoPreview} alt="Preview" className="h-full w-full object-cover object-top" />
                ) : (
                  <Camera className="h-6 w-6 text-[#A67C12]" />
                )}
              </div>
              <div className="space-y-1">
                <div className="font-bold text-[#0F3D2E]">Astrologer Portrait Photo</div>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAdminPhotoUpload}
                  className="hidden"
                />
                <MithraButton
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={uploadingPhoto}
                  onClick={() => photoInputRef.current?.click()}
                >
                  {uploadingPhoto ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                  {uploadingPhoto ? 'Uploading...' : cPhotoPreview ? 'Change Photo' : 'Upload Photo'}
                </MithraButton>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block font-semibold text-[#0F3D2E]">Name (Tamil)</label>
                <input value={cNameTa} onChange={(e) => setCNameTa(e.target.value)} placeholder="ஜோதிடர் பெயர்" className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#0F3D2E]">Name (English) *</label>
                <input required value={cNameEn} onChange={(e) => setCNameEn(e.target.value)} placeholder="Full Name" className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#0F3D2E]">Mobile *</label>
                <input required value={cMobile} onChange={(e) => setCMobile(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="9842212345" className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#0F3D2E]">WhatsApp</label>
                <input value={cWhatsapp} onChange={(e) => setCWhatsapp(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="Same as mobile" className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#0F3D2E]">District *</label>
                <select
                  value={cDistrict}
                  onChange={(e) => {
                    setCDistrict(e.target.value);
                    setCTargetDistricts(e.target.value);
                  }}
                  className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  {TN_DISTRICTS_ADMIN.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#0F3D2E]">City / Town *</label>
                <input required value={cCity} onChange={(e) => setCCity(e.target.value)} placeholder="Pollachi" className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#0F3D2E]">Listing Plan *</label>
                <select
                  value={cPlanId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setCPlanId(pid);
                    const found = plans.find((p) => String(p.id) === pid);
                    if (found?.targeting_scope) setCScope(String(found.targeting_scope) as GeoTargetScope);
                  }}
                  className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  {plans.map((p) => {
                    const pName = (p.name as { en?: string })?.en ?? String(p.id);
                    return (
                      <option key={String(p.id)} value={String(p.id)}>
                        {pName} — ₹{Number(p.price_inr)} ({Number(p.duration_days)}d)
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#0F3D2E]">Target Scope</label>
                <select value={cScope} onChange={(e) => setCScope(e.target.value as GeoTargetScope)} className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2">
                  <option value="CITY">City</option>
                  <option value="DISTRICT">District</option>
                  <option value="MULTI_DISTRICT">Multi-District</option>
                  <option value="STATE">Tamil Nadu (State)</option>
                  <option value="ALL_INDIA">All India</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#0F3D2E]">Target Districts (comma separated)</label>
                <input value={cTargetDistricts} onChange={(e) => setCTargetDistricts(e.target.value)} placeholder="Coimbatore, Tiruppur" className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#0F3D2E]">Qualification (Tamil)</label>
                <input value={cQualTa} onChange={(e) => setCQualTa(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#0F3D2E]">Qualification (English)</label>
                <input value={cQualEn} onChange={(e) => setCQualEn(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#0F3D2E]">Experience (Years)</label>
                <input type="number" min={1} max={80} value={cExp} onChange={(e) => setCExp(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block font-semibold text-[#0F3D2E]">Services</label>
              <div className="flex flex-wrap gap-1.5">
                {ASTROLOGER_SERVICES.map((svc) => {
                  const active = cServices.includes(svc.key);
                  return (
                    <button
                      key={svc.key}
                      type="button"
                      onClick={() =>
                        setCServices((prev) =>
                          prev.includes(svc.key) ? prev.filter((k) => k !== svc.key) : [...prev, svc.key]
                        )
                      }
                      className={`rounded-full px-3 py-1 font-semibold ${
                        active ? 'bg-[#0F3D2E] text-[#FBF3DC]' : 'border border-[#E6DEC8] bg-white text-[#4A564E]'
                      }`}
                    >
                      {svc.label.en}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-[#0F3D2E]">Languages</label>
                <input value={cLangs} onChange={(e) => setCLangs(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#0F3D2E]">About</label>
                <input value={cAbout} onChange={(e) => setCAbout(e.target.value)} placeholder="Specializations & consultation details" className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
              </div>
            </div>

            <MithraButton type="submit" variant="primary" disabled={creating || uploadingPhoto}>
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {cPublishNow ? 'Create & Publish Astrologer Live' : 'Save Astrologer'}
            </MithraButton>
          </form>
        </MithraCard>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
              filter === st ? 'bg-[#0F3D2E] text-[#FBF3DC]' : 'border border-[#E6DEC8] bg-white text-[#4A564E]'
            }`}
          >
            {st} ({rows.filter((a) => st === 'ALL' || String(a.verification_status) === st).length})
          </button>
        ))}
      </div>

      {/* Astrologers List */}
      {astrologersQuery.isLoading ? (
        <div className="p-8 text-center text-xs text-[#5C665E]">Loading astrologers from PostgreSQL…</div>
      ) : list.length === 0 ? (
        <MithraCard className="p-8 text-center text-xs text-[#5C665E]">
          No astrologers in this category yet. Click <b>Add New Astrologer</b> above or wait for user applications.
        </MithraCard>
      ) : (
        <div className="space-y-3">
          {list.map((ast) => {
            const id = String(ast.id);
            const nameObj = (ast.name ?? {}) as { ta?: string; en?: string };
            const status = String(ast.verification_status ?? 'PENDING');
            const adStatus = String(ast.ad_status ?? 'PENDING_PAYMENT');
            const photoUrl = resolveAdminMediaUrl(ast.resolved_photo_url ?? ast.photo_url);
            const planNameObj = (ast.plan_name ?? {}) as { en?: string };
            const targets = Array.isArray(ast.target_locations) ? ast.target_locations.map(String) : [];
            const ov = approveOverrides[id] ?? {
              planId: ast.ad_plan_id ? String(ast.ad_plan_id) : 'ad-basic',
              scope: (String(ast.target_scope ?? 'DISTRICT') as GeoTargetScope),
            };

            return (
              <MithraCard key={id} className="p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="h-16 w-14 shrink-0 overflow-hidden rounded-xl border-2 border-[#C59B27] bg-[#FDFBF4] flex items-center justify-center font-serif font-bold text-[#0F3D2E]">
                      {photoUrl ? (
                        <img src={photoUrl} alt={nameObj.en || 'Astrologer'} className="h-full w-full object-cover object-top" />
                      ) : (
                        String(ast.initials ?? 'AS')
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-serif text-base font-bold text-[#0F3D2E]">{nameObj.en || nameObj.ta}</span>
                        <PillBadge tone={status === 'APPROVED' ? 'green' : status === 'PENDING' ? 'gold' : 'red'}>
                          {status}
                        </PillBadge>
                        <PillBadge tone="blue">Ad: {adStatus}</PillBadge>
                        {planNameObj.en && (
                          <PillBadge tone="gold">
                            {planNameObj.en} (₹{Number(ast.plan_price_inr ?? 500)})
                          </PillBadge>
                        )}
                      </div>
                      <div className="mt-1 text-[#5C665E]">
                        {nameObj.ta} · {String(ast.city ?? '')}, {String(ast.district ?? '')} · +91 {String(ast.mobile ?? '')} ·{' '}
                        {Number(ast.experience_years ?? 0)} yrs exp
                      </div>
                      <div className="mt-1 text-[#35443C]">
                        <b>Target ({String(ast.target_scope ?? 'DISTRICT')}):</b> {targets.join(', ') || String(ast.district ?? '')}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {status !== 'APPROVED' && (
                      <>
                        <select
                          value={ov.planId}
                          onChange={(e) =>
                            setApproveOverrides((prev) => ({
                              ...prev,
                              [id]: { ...ov, planId: e.target.value },
                            }))
                          }
                          className="rounded-lg border border-[#DED6C1] bg-white px-2 py-1 text-[11px]"
                        >
                          {plans.map((p) => (
                            <option key={String(p.id)} value={String(p.id)}>
                              {((p.name as { en?: string })?.en ?? String(p.id))} (₹{Number(p.price_inr)})
                            </option>
                          ))}
                        </select>
                        <MithraButton variant="primary" size="sm" disabled={busyId === id} onClick={() => void handleApprove(ast)}>
                          <Check className="h-3.5 w-3.5" /> Approve & Publish
                        </MithraButton>
                      </>
                    )}
                    {status !== 'REJECTED' && (
                      <MithraButton variant="danger" size="sm" disabled={busyId === id} onClick={() => setRejectId(id)}>
                        <X className="h-3.5 w-3.5" /> Reject
                      </MithraButton>
                    )}
                    <MithraButton variant="outline" size="sm" disabled={busyId === id} onClick={() => void handleDelete(id)}>
                      <Trash2 className="h-3.5 w-3.5 text-[#B91C1C]" />
                    </MithraButton>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6DEC8] pt-2.5 text-[11px]">
                  <div className="text-[#5C665E]">
                    {ast.certificate_name ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#0F3D2E]">
                        <BadgeCheck className="h-3.5 w-3.5 text-[#15803D]" /> Ref: {String(ast.certificate_name)}
                      </span>
                    ) : (
                      <span>Submitted via {status === 'APPROVED' ? 'Verified Listing' : 'App Application'}</span>
                    )}
                  </div>
                  <div className="font-semibold tabular-nums text-[#0F3D2E]">
                    WhatsApp Clicks: {Number(ast.whatsapp_clicks ?? 0)} · Call Clicks: {Number(ast.call_clicks ?? 0)}
                  </div>
                </div>

                {rejectId === id && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[#FEE2E2]/50 p-3">
                    <input
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      className="flex-1 rounded-lg border border-[#B91C1C]/30 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <MithraButton variant="danger" size="sm" disabled={busyId === id} onClick={() => void handleReject(id)}>
                      Confirm Rejection
                    </MithraButton>
                  </div>
                )}
              </MithraCard>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// MODULE 10: ADVERTISEMENT PLAN MANAGEMENT (Live PostgreSQL Pricing & Packages)
// ============================================================================
export function AdPlansAdminPage() {
  const queryClient = useQueryClient();
  const { currentStaffId, showToast } = useAdminStore();
  const staffId = currentStaffId || 'staff-super-1';

  const plansQuery = useQuery({
    queryKey: ['admin-ad-plans-live'],
    queryFn: () => MithraApi.adminGetAdPlans(staffId),
    staleTime: 15_000,
  });

  const [drafts, setDrafts] = useState<Record<string, { priceInr: number; durationDays: number; maxSlots: number; isAvailable: boolean; targetingScope: GeoTargetScope }>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [newNameTa, setNewNameTa] = useState('');
  const [newNameEn, setNewNameEn] = useState('');
  const [newPrice, setNewPrice] = useState('2500');
  const [newDays, setNewDays] = useState('30');
  const [newScope, setNewScope] = useState<GeoTargetScope>('MULTI_DISTRICT');

  const plans = plansQuery.data ?? [];

  const getDraft = (plan: Record<string, unknown>) => {
    const id = String(plan.id);
    return (
      drafts[id] ?? {
        priceInr: Number(plan.price_inr ?? 500),
        durationDays: Number(plan.duration_days ?? 30),
        maxSlots: Number(plan.max_slots ?? 50),
        isAvailable: plan.is_available !== false,
        targetingScope: String(plan.targeting_scope ?? 'DISTRICT') as GeoTargetScope,
      }
    );
  };

  const handleSavePlan = async (plan: Record<string, unknown>) => {
    const id = String(plan.id);
    const d = getDraft(plan);
    setSavingId(id);
    try {
      await MithraApi.adminUpdateAdPlan(staffId, id, {
        priceInr: Math.max(500, d.priceInr),
        durationDays: Math.max(7, Math.min(365, d.durationDays)),
        maxSlots: Math.max(1, d.maxSlots),
        isAvailable: d.isAvailable,
        targetingScope: d.targetingScope,
      });
      showToast(`Saved plan "${(plan.name as { en?: string })?.en ?? id}" at ₹${d.priceInr}! Updated live on Website & App.`);
      void queryClient.invalidateQueries({ queryKey: ['admin-ad-plans-live'] });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save plan');
    } finally {
      setSavingId(null);
    }
  };

  const handleCreatePlan = async () => {
    if (!newNameEn.trim()) return;
    const slug = `ad-${newNameEn.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28)}-${Date.now().toString().slice(-4)}`;
    try {
      await MithraApi.adminCreateAdPlan(staffId, {
        id: slug,
        tier: 'FEATURED',
        name: { ta: newNameTa.trim() || newNameEn.trim(), en: newNameEn.trim() },
        priceInr: Math.max(500, Number(newPrice) || 500),
        durationDays: Math.max(7, Math.min(365, Number(newDays) || 30)),
        priority: 30,
        placement: 'Custom Geo Shelf',
        targetingScope: newScope,
        displayLabel: { ta: newNameTa.trim() || newNameEn.trim(), en: newNameEn.trim() },
        showCrown: true,
        maxSlots: 25,
      });
      setNewNameTa('');
      setNewNameEn('');
      showToast('New astrologer plan created and published!');
      void queryClient.invalidateQueries({ queryKey: ['admin-ad-plans-live'] });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create plan');
    }
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="10. Astrologer Registration Plan Management"
        subtitle="Fix live prices (min ₹500), duration, targeting scope & slots — changes sync immediately to User Website & Android App"
      />

      {plansQuery.isLoading ? (
        <div className="p-8 text-center text-xs text-[#5C665E]">Loading live plans…</div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {plans.map((plan) => {
            const id = String(plan.id);
            const nameObj = (plan.name ?? {}) as { ta?: string; en?: string };
            const d = getDraft(plan);
            return (
              <MithraCard key={id} ornate={Boolean(plan.show_crown)} className="p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <PillBadge tone={plan.show_crown ? 'gold' : 'green'}>
                      {Boolean(plan.show_crown) && <Crown className="h-3 w-3" />}
                      {String(plan.tier)}
                    </PillBadge>
                    <div>
                      <div className="font-serif text-base font-bold text-[#0F3D2E]">{nameObj.en}</div>
                      <div className="text-[11px] text-[#5C665E]">{nameObj.ta}</div>
                    </div>
                  </div>
                  <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={d.isAvailable}
                      onChange={(e) =>
                        setDrafts((prev) => ({ ...prev, [id]: { ...d, isAvailable: e.target.checked } }))
                      }
                    />
                    Active
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block text-[10px] text-[#5C665E]">Rate (₹ ≥ 500)</label>
                    <input
                      type="number"
                      min={500}
                      value={d.priceInr}
                      onChange={(e) =>
                        setDrafts((prev) => ({ ...prev, [id]: { ...d, priceInr: Number(e.target.value) || 500 } }))
                      }
                      className="w-full rounded-lg border border-[#DED6C1] px-2.5 py-1.5 font-bold"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] text-[#5C665E]">Duration (Days)</label>
                    <input
                      type="number"
                      min={7}
                      max={365}
                      value={d.durationDays}
                      onChange={(e) =>
                        setDrafts((prev) => ({ ...prev, [id]: { ...d, durationDays: Number(e.target.value) || 30 } }))
                      }
                      className="w-full rounded-lg border border-[#DED6C1] px-2.5 py-1.5 font-bold"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] text-[#5C665E]">Max Slots</label>
                    <input
                      type="number"
                      min={1}
                      value={d.maxSlots}
                      onChange={(e) =>
                        setDrafts((prev) => ({ ...prev, [id]: { ...d, maxSlots: Number(e.target.value) || 10 } }))
                      }
                      className="w-full rounded-lg border border-[#DED6C1] px-2.5 py-1.5 font-bold"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-[#5C665E]">
                    Scope: <b>{d.targetingScope}</b> · Slots Used: {Number(plan.active_slots ?? 0)}/{d.maxSlots}
                  </span>
                  <MithraButton
                    variant="primary"
                    size="sm"
                    disabled={savingId === id}
                    onClick={() => void handleSavePlan(plan)}
                  >
                    {savingId === id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                    Save Rate
                  </MithraButton>
                </div>
              </MithraCard>
            );
          })}
        </div>
      )}

      {/* Create Custom Paid Plan */}
      <MithraCard className="p-4 text-xs space-y-3">
        <h3 className="font-serif text-sm font-bold text-[#0F3D2E]">Add New Paid Astrologer Plan</h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-6">
          <input value={newNameTa} onChange={(e) => setNewNameTa(e.target.value)} placeholder="Plan Name (Tamil)" className="rounded-xl border border-[#DED6C1] px-3 py-2" />
          <input value={newNameEn} onChange={(e) => setNewNameEn(e.target.value)} placeholder="Plan Name (English)" className="rounded-xl border border-[#DED6C1] px-3 py-2" />
          <input type="number" min={500} value={newPrice} onChange={(e) => setNewPrice(e.target.value)} placeholder="Rate INR" className="rounded-xl border border-[#DED6C1] px-3 py-2" />
          <input type="number" min={7} max={365} value={newDays} onChange={(e) => setNewDays(e.target.value)} placeholder="Days" className="rounded-xl border border-[#DED6C1] px-3 py-2" />
          <select value={newScope} onChange={(e) => setNewScope(e.target.value as GeoTargetScope)} className="rounded-xl border border-[#DED6C1] bg-white px-3 py-2">
            <option value="CITY">City</option>
            <option value="DISTRICT">District</option>
            <option value="MULTI_DISTRICT">Multi-District</option>
            <option value="STATE">State</option>
            <option value="ALL_INDIA">All India</option>
          </select>
          <MithraButton variant="gold" onClick={() => void handleCreatePlan()}>
            <Plus className="h-4 w-4" /> Create Plan
          </MithraButton>
        </div>
      </MithraCard>
    </div>
  );
}

// ============================================================================
// MODULE 11: MUHURTHAM MANAGEMENT
// ============================================================================
export function MuhurthamAdminPage() {
  const { muhurthams, toggleMuhurthamPublish, addMuhurtham } = useAdminStore();
  const [cat, setCat] = useState<MuhurthamCategory>('marriage');
  const [date, setDate] = useState('2027-06-18');
  const [timeRange, setTimeRange] = useState('07:30 AM – 09:00 AM');

  return (
    <div className="space-y-5">
      <SectionTitle title="11. Muhurtham Management" subtitle="Manage dates, timings & publication across all 10 categories" />
      <MithraCard className="p-4 text-xs flex flex-wrap gap-2 items-center">
        <select value={cat} onChange={(e) => setCat(e.target.value as MuhurthamCategory)} className="rounded-xl border border-[#DED6C1] px-3 py-2">
          {MUHURTHAM_CATEGORIES.map((c) => (
            <option key={c.key} value={c.key}>{c.label.en}</option>
          ))}
        </select>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-xl border border-[#DED6C1] px-3 py-2" />
        <input value={timeRange} onChange={(e) => setTimeRange(e.target.value)} className="rounded-xl border border-[#DED6C1] px-3 py-2" />
        <MithraButton
          variant="primary"
          size="sm"
          onClick={() =>
            addMuhurtham({
              id: `muh-${Date.now()}`,
              category: cat,
              date,
              tamilDateLabel: { ta: 'ஆனி 4', en: 'Aani 4' },
              timeRange,
              nakshatra: { ta: 'ரோகிணி', en: 'Rohini' },
              tithi: { ta: 'பஞ்சமி', en: 'Panchami' },
              rasi: { ta: 'ரிஷபம்', en: 'Rishabam' },
              lagnam: { ta: 'மிதுன லக்னம்', en: 'Mithunam Lagnam' },
              location: 'Pollachi / Tamil Nadu',
              notes: { ta: 'நிர்வாகி சேர்த்த சுப முகூர்த்தம்', en: 'Admin-added Subha Muhurtham' },
              published: true,
              isDemoData: true,
            })
          }
        >
          <Plus className="h-3.5 w-3.5" /> Add Muhurtham
        </MithraButton>
      </MithraCard>

      <MithraCard className="p-4 text-xs overflow-x-auto">
        <table className="w-full text-left">
          <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4]">
            <tr>
              <th className="p-2">Category</th>
              <th className="p-2">Date</th>
              <th className="p-2">Time Range</th>
              <th className="p-2">Nakshatra</th>
              <th className="p-2 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0E9D6]">
            {muhurthams.map((m) => (
              <tr key={m.id}>
                <td className="p-2 font-bold capitalize text-[#0F3D2E]">{m.category.replace('_', ' ')}</td>
                <td className="p-2 tabular-nums">{m.date} ({m.tamilDateLabel.en})</td>
                <td className="p-2 tabular-nums">{m.timeRange}</td>
                <td className="p-2">{m.nakshatra.en}</td>
                <td className="p-2 text-right">
                  <button
                    type="button"
                    onClick={() => toggleMuhurthamPublish(m.id)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                      m.published ? 'bg-[#E6F2ED] text-[#0F3D2E]' : 'bg-[#F3EFE2] text-[#5C665E]'
                    }`}
                  >
                    {m.published ? 'Published' : 'Draft'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </MithraCard>
    </div>
  );
}

// ============================================================================
// MODULE 12: VRATHAM & FESTIVAL MANAGEMENT
// ============================================================================
export function VrathamFestivalsAdminPage() {
  const { festivals, vrathams, toggleFestivalPublish, toggleVrathamPublish } = useAdminStore();
  const [tab, setTab] = useState<'festivals' | 'vrathams'>('festivals');

  return (
    <div className="space-y-5">
      <SectionTitle title="12. Vratham & Festival Management" subtitle="Manage regional dates, descriptions, notification settings & publication status" />
      <div className="inline-flex rounded-xl border border-[#E6DEC8] bg-white p-1 text-xs font-bold">
        <button type="button" onClick={() => setTab('festivals')} className={`rounded-lg px-4 py-1.5 ${tab === 'festivals' ? 'bg-[#0F3D2E] text-[#FBF3DC]' : ''}`}>
          Festivals ({festivals.length})
        </button>
        <button type="button" onClick={() => setTab('vrathams')} className={`rounded-lg px-4 py-1.5 ${tab === 'vrathams' ? 'bg-[#0F3D2E] text-[#FBF3DC]' : ''}`}>
          Vrathams ({vrathams.length})
        </button>
      </div>

      <MithraCard className="p-4 text-xs divide-y divide-[#F0E9D6]">
        {tab === 'festivals'
          ? festivals.map((f) => (
              <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <div className="font-bold text-[#0F3D2E]">{f.name.en} · {f.name.ta}</div>
                  <div className="text-[11px] text-[#5C665E]">{f.date} ({f.tamilDateLabel.en}) · {f.region.en}</div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleFestivalPublish(f.id)}
                  className={`rounded-full px-3 py-1 font-bold ${f.published ? 'bg-[#E6F2ED] text-[#0F3D2E]' : 'bg-[#F3EFE2]'}`}
                >
                  {f.published ? 'Published' : 'Draft'}
                </button>
              </div>
            ))
          : vrathams.map((v) => (
              <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <div className="font-bold text-[#0F3D2E]">{v.name.en} · {v.name.ta}</div>
                  <div className="text-[11px] text-[#5C665E]">{v.date} ({v.tamilDateLabel.en}) · {v.timing}</div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleVrathamPublish(v.id)}
                  className={`rounded-full px-3 py-1 font-bold ${v.published ? 'bg-[#E6F2ED] text-[#0F3D2E]' : 'bg-[#F3EFE2]'}`}
                >
                  {v.published ? 'Published' : 'Draft'}
                </button>
              </div>
            ))}
      </MithraCard>
    </div>
  );
}

// ============================================================================
// MODULE 13: GOCHARA MANAGEMENT (Date, 9 Tamil Planets, 12 Tamil Rasis, Published Status)
// ============================================================================
const GOCHARA_PLANET_OPTIONS = [
  { value: 'ALL', label: 'அனைத்து 9 கிரகங்கள் (All Planets)' },
  { value: 'sun', label: 'சூரியன் (Sun)' },
  { value: 'moon', label: 'சந்திரன் (Moon)' },
  { value: 'mars', label: 'செவ்வாய் (Mars)' },
  { value: 'mercury', label: 'புதன் (Mercury)' },
  { value: 'guru', label: 'குரு (Jupiter)' },
  { value: 'venus', label: 'சுக்கிரன் (Venus)' },
  { value: 'sani', label: 'சனி (Saturn)' },
  { value: 'rahu', label: 'ராகு (Rahu)' },
  { value: 'ketu', label: 'கேது (Ketu)' },
];

export function GocharaAdminPage() {
  const { gocharas, toggleGocharaPublish } = useAdminStore();

  const [draftDate, setDraftDate] = useState<DateFilterValue>({ preset: 'all' });
  const [appliedDate, setAppliedDate] = useState<DateFilterValue>({ preset: 'all' });
  const [draftPlanet, setDraftPlanet] = useState('ALL');
  const [planetFilter, setPlanetFilter] = useState('ALL');
  const [draftRasi, setDraftRasi] = useState('ALL');
  const [rasiFilter, setRasiFilter] = useState('ALL');
  const [draftStatus, setDraftStatus] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [draftSearch, setDraftSearch] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);

  const range = useMemo(() => resolveIstDateRange(appliedDate), [appliedDate]);

  const filtered = useMemo(() => {
    return gocharas
      .filter((g) => isTimestampInIstRange(g.startDate, range) || isTimestampInIstRange(g.endDate, range))
      .filter((g) => planetFilter === 'ALL' || g.planet === planetFilter)
      .filter(
        (g) =>
          rasiFilter === 'ALL' ||
          String(g.fromRasi) === rasiFilter ||
          String(g.toRasi) === rasiFilter
      )
      .filter((g) => {
        if (statusFilter === 'ALL') return true;
        return statusFilter === 'PUBLISHED' ? g.published : !g.published;
      })
      .filter(
        (g) =>
          !search.trim() ||
          g.title.en.toLowerCase().includes(search.toLowerCase()) ||
          g.title.ta.includes(search)
      );
  }, [gocharas, range, planetFilter, rasiFilter, statusFilter, search]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const resetFilters = () => {
    setDraftDate({ preset: 'all' });
    setAppliedDate({ preset: 'all' });
    setDraftPlanet('ALL');
    setPlanetFilter('ALL');
    setDraftRasi('ALL');
    setRasiFilter('ALL');
    setDraftStatus('ALL');
    setStatusFilter('ALL');
    setDraftSearch('');
    setSearch('');
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="13. Gochara (Planetary Transit) Management"
        subtitle="Filter planetary transits by Date, 9 Vedic Planets (சூரியன் – கேது), 12 Tamil Rasis & Published Status"
      />

      <AdminFilterBar
        dateValue={draftDate}
        onDateChange={setDraftDate}
        searchValue={draftSearch}
        onSearchChange={setDraftSearch}
        searchPlaceholder="Search transit title..."
        onApply={() => {
          setAppliedDate(draftDate);
          setPlanetFilter(draftPlanet);
          setRasiFilter(draftRasi);
          setStatusFilter(draftStatus);
          setSearch(draftSearch);
          setPage(1);
        }}
        onReset={resetFilters}
        activeChips={[
          ...(appliedDate.preset !== 'all' ? [{ key: 'd', label: range.label }] : []),
          ...(planetFilter !== 'ALL' ? [{ key: 'p', label: `Planet: ${GOCHARA_PLANET_OPTIONS.find((x) => x.value === planetFilter)?.label}` }] : []),
          ...(rasiFilter !== 'ALL' ? [{ key: 'r', label: `Rasi: ${RASIS.find((x) => String(x.code) === rasiFilter)?.name.ta}` }] : []),
          ...(statusFilter !== 'ALL' ? [{ key: 's', label: `Status: ${statusFilter}` }] : []),
          ...(search ? [{ key: 'q', label: `Search: ${search}` }] : []),
        ]}
        totalCount={gocharas.length}
        filteredCount={filtered.length}
      >
        <FilterSelect label="Planet (கிரகம்)" value={draftPlanet} onChange={setDraftPlanet} options={GOCHARA_PLANET_OPTIONS} />
        <FilterSelect
          label="Rasi (ராசி)"
          value={draftRasi}
          onChange={setDraftRasi}
          options={[
            { value: 'ALL', label: 'அனைத்து ராசிகள் (All)' },
            ...RASIS.map((r) => ({ value: String(r.code), label: `${r.name.ta} (${r.name.en})` })),
          ]}
        />
        <FilterSelect
          label="Published Status"
          value={draftStatus}
          onChange={setDraftStatus}
          options={[
            { value: 'ALL', label: 'All Statuses' },
            { value: 'PUBLISHED', label: 'Published' },
            { value: 'DRAFT', label: 'Draft' },
          ]}
        />
      </AdminFilterBar>

      {paged.length === 0 ? (
        <TableEmptyState onReset={resetFilters} />
      ) : (
        <MithraCard className="p-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {paged.map((g) => (
              <div key={g.id} className="rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-4 flex items-start justify-between gap-3 text-xs">
                <div>
                  <div className="font-serif text-sm font-bold text-[#0F3D2E]">{g.title.en}</div>
                  <div className="text-[#5C665E]">{g.title.ta}</div>
                  <div className="mt-1 font-semibold tabular-nums text-[#7A5B0B]">
                    {g.startDate} → {g.endDate}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleGocharaPublish(g.id)}
                  className={`shrink-0 rounded-full px-3 py-1 font-bold ${g.published ? 'bg-[#E6F2ED] text-[#0F3D2E]' : 'bg-[#F3EFE2]'}`}
                >
                  {g.published ? 'Published' : 'Draft'}
                </button>
              </div>
            ))}
          </div>
          <TablePaginationBar
            page={page}
            pageSize={pageSize}
            totalItems={filtered.length}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </MithraCard>
      )}
    </div>
  );
}
