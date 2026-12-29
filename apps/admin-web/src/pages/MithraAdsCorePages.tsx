import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  Globe,
  Image as ImageIcon,
  LayoutGrid,
  Lock,
  Megaphone,
  MousePointerClick,
  PauseCircle,
  Phone,
  Plus,
  RefreshCw,
  Save,
  Send,
  ShieldAlert,
  Smartphone,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  computeAdvertiserPerformanceRows,
  computeCampaignPerformanceRows,
  computeMithraAdsOverview,
  computePlacementPerformanceRows,
  getTodayIst,
  MITHRA_AD_BUSINESS_CATEGORIES,
  TAMIL_NADU_LOCATIONS_PRESET,
} from '@mithra/shared-utils';
import type {
  MithraAdCtaType,
  MithraAdDisplayPlatform,
  MithraAdLocationScope,
  MithraAdPlacementKey,
  MithraAdRotationMode,
  MithraAdvertiser,
} from '@mithra/types';
import {
  validateBannerUpload,
  validateCampaignDateRangeIst,
  validateMithraAdDestination,
} from '@mithra/validation';
import { MithraButton, MithraCard, PillBadge, SectionTitle } from '@mithra/ui';
import { TableEmptyState } from '../components/AdminFilterBar';
import {
  VaishyuLiveAdsAdvertisers,
  VaishyuLiveAdsCampaigns,
  VaishyuLiveAdsOverview,
  VaishyuLiveAdsPlacements,
} from '../components/VaishyuLiveAdsPanel';
import { useAdminStore } from '../store/useAdminStore';

export function MithraAdsAccessDenied({ permLabel }: { permLabel: string }) {
  return (
    <MithraCard ornate className="p-6 text-center space-y-2">
      <Lock className="mx-auto h-8 w-8 text-[#991B1B]" />
      <h2 className="font-serif text-lg font-bold text-[#0F3D2E]">
        403 — Permission Required ({permLabel})
      </h2>
      <p className="mx-auto max-w-md text-xs text-[#5C665E]">
        Your active staff role does not have <code className="font-semibold">{permLabel}</code> in
        VAISHYU ADS MANAGER. Use the Staff Permissions submenu (Admin only) or switch RBAC persona in
        the top bar.
      </p>
    </MithraCard>
  );
}

async function computeFileHash(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `${file.name}-${file.size}-${file.lastModified}`;
}

function readImageDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || 728, height: img.naturalHeight || 90 });
    img.onerror = () => resolve({ width: 728, height: 90 });
    img.src = dataUrl;
  });
}

// ============================================================================
// SUBMENU 1: ADS OVERVIEW DASHBOARD
// ============================================================================
export function MithraAdsOverviewPage() {
  const { hasMithraAdsPerm } = useAdminStore();
  if (!hasMithraAdsPerm('view_dashboard')) {
    return <MithraAdsAccessDenied permLabel="view_dashboard" />;
  }
  return <VaishyuLiveAdsOverview />;
}

function LegacyMithraAdsOverviewPage() {
  const { mithraAds, adConfig, hasMithraAdsPerm, refreshMithraAdsFromStorage } = useAdminStore();
  if (!hasMithraAdsPerm('view_dashboard')) {
    return <MithraAdsAccessDenied permLabel="view_dashboard" />;
  }

  const todayIst = getTodayIst();
  const overview = computeMithraAdsOverview(mithraAds, todayIst);
  const topCampaigns = computeCampaignPerformanceRows(mithraAds, null, null).slice(0, 5);
  const topAdvertisers = computeAdvertiserPerformanceRows(mithraAds, null, null).slice(0, 5);
  const topPlacements = computePlacementPerformanceRows(mithraAds, null, null).slice(0, 5);

  const kpis = [
    { label: 'Total Advertisers', val: overview.totalAdvertisers, tone: 'text-[#0F3D2E]' },
    { label: 'Total Campaigns', val: overview.totalCampaigns, tone: 'text-[#0F3D2E]' },
    { label: 'Active Campaigns', val: overview.activeCampaignsCount, tone: 'text-[#166534]' },
    { label: 'Pending Approval', val: overview.pendingApprovalCount, tone: 'text-[#B45309]' },
    { label: 'Paused Campaigns', val: overview.pausedCampaignsCount, tone: 'text-[#5C665E]' },
    { label: 'Expired Campaigns', val: overview.expiredCampaignsCount, tone: 'text-[#991B1B]' },
    { label: "Today's Impressions", val: overview.todayImpressionsCount, tone: 'text-[#0F3D2E]' },
    { label: "Today's Clicks", val: overview.todayClicksCount, tone: 'text-[#0F3D2E]' },
    { label: "Today's WhatsApp Clicks", val: overview.todayWhatsappClicksCount, tone: 'text-[#166534]' },
    { label: "Today's Call Clicks", val: overview.todayCallClicksCount, tone: 'text-[#7A5B0B]' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionTitle
          title="VAISHYU ADS MANAGER — Ads Overview"
          subtitle={`Own First-Party Local Business Advertising Platform · Asia/Kolkata (${todayIst} IST) · Zero fabricated statistics`}
        />
        <MithraButton variant="outline" size="sm" onClick={refreshMithraAdsFromStorage}>
          <RefreshCw className="h-3.5 w-3.5" /> Refresh Actual Data
        </MithraButton>
      </div>

      {/* Independent Network Status Bar (Mithra Ads vs Google AdSense vs Google AdMob) */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-xs">
        <div className="flex items-center justify-between rounded-2xl border border-[#C59B27]/50 bg-[#FDFBF4] p-3">
          <span className="font-bold text-[#0F3D2E]">VAISHYU ADS MANAGER (First-Party)</span>
          <PillBadge tone={mithraAds.settings.mithraAdsEnabled ? 'green' : 'neutral'}>
            {mithraAds.settings.mithraAdsEnabled ? 'ENABLED' : 'DISABLED'}
          </PillBadge>
        </div>
        <div className="flex items-center justify-between rounded-2xl border border-[#E6DEC8] bg-white p-3">
          <span className="font-semibold text-[#5C665E]">Google AdSense (Separate)</span>
          <PillBadge tone={adConfig.adsense.enabled ? 'green' : 'neutral'}>
            {adConfig.adsense.enabled ? 'ENABLED' : 'DISABLED'}
          </PillBadge>
        </div>
        <div className="flex items-center justify-between rounded-2xl border border-[#E6DEC8] bg-white p-3">
          <span className="font-semibold text-[#5C665E]">Google AdMob (Separate)</span>
          <PillBadge tone={adConfig.admob.enabled ? 'green' : 'neutral'}>
            {adConfig.admob.enabled ? 'ENABLED' : 'DISABLED'}
          </PillBadge>
        </div>
      </div>

      {/* 10 Required KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 text-xs">
        {kpis.map((k) => (
          <MithraCard key={k.label} ornate className="p-3.5">
            <div className="text-[11px] font-semibold text-[#5C665E]">{k.label}</div>
            <div className={`mt-1.5 font-serif text-2xl font-extrabold tabular-nums ${k.tone}`}>
              {k.val.toLocaleString('en-IN')}
            </div>
          </MithraCard>
        ))}
      </div>

      {/* Top Performing Ads, Top Advertisers, Popular Placements */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 text-xs">
        <MithraCard className="p-4 space-y-2.5">
          <h3 className="font-serif text-sm font-bold text-[#0F3D2E]">Top Performing Advertisements</h3>
          {topCampaigns.length === 0 ? (
            <p className="text-[#5C665E] py-4 text-center">No campaigns created yet.</p>
          ) : (
            <div className="divide-y divide-[#F0E9D6]">
              {topCampaigns.map((c) => (
                <div key={c.campaignId} className="flex items-center justify-between py-2">
                  <div className="min-w-0 pr-2">
                    <div className="font-bold text-[#0F3D2E] truncate">{c.campaignName}</div>
                    <div className="text-[10px] text-[#5C665E] truncate">{c.advertiserName}</div>
                  </div>
                  <div className="text-right tabular-nums shrink-0">
                    <div className="font-bold text-[#0F3D2E]">{c.clicks} clicks</div>
                    <div className="text-[10px] text-[#5C665E]">{c.impressions} imp · {c.ctr}% CTR</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </MithraCard>

        <MithraCard className="p-4 space-y-2.5">
          <h3 className="font-serif text-sm font-bold text-[#0F3D2E]">Top Advertisers</h3>
          {topAdvertisers.length === 0 ? (
            <p className="text-[#5C665E] py-4 text-center">No advertisers onboarded yet.</p>
          ) : (
            <div className="divide-y divide-[#F0E9D6]">
              {topAdvertisers.map((a) => (
                <div key={a.advertiserId} className="flex items-center justify-between py-2">
                  <div className="min-w-0 pr-2">
                    <div className="font-bold text-[#0F3D2E] truncate">{a.businessName}</div>
                    <div className="text-[10px] text-[#5C665E]">{a.cityTown} · {a.campaignsCount} camp.</div>
                  </div>
                  <div className="text-right tabular-nums shrink-0">
                    <div className="font-bold text-[#0F3D2E]">{a.clicks} clicks</div>
                    <div className="text-[10px] text-[#5C665E]">{a.impressions} imp</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </MithraCard>

        <MithraCard className="p-4 space-y-2.5">
          <h3 className="font-serif text-sm font-bold text-[#0F3D2E]">Most Popular Placements</h3>
          <div className="divide-y divide-[#F0E9D6]">
            {topPlacements.map((p) => (
              <div key={p.placementKey} className="flex items-center justify-between py-2">
                <div className="min-w-0 pr-2">
                  <div className="font-bold text-[#0F3D2E] truncate">{p.placementName}</div>
                  <div className="text-[10px] text-[#5C665E]">{p.platform === 'WEBSITE' ? 'Website' : 'Android App'}</div>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  <div className="font-bold text-[#0F3D2E]">{p.impressions} imp</div>
                  <div className="text-[10px] text-[#5C665E]">{p.clicks} clicks</div>
                </div>
              </div>
            ))}
          </div>
        </MithraCard>
      </div>

      {/* Campaigns Ending Soon & Recent Activity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 text-xs">
        <MithraCard className="p-4 space-y-2.5">
          <h3 className="font-serif text-sm font-bold text-[#0F3D2E] flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-[#C59B27]" /> Campaigns Ending Soon (Next 7 Days IST)
          </h3>
          {overview.endingSoon.length === 0 ? (
            <p className="text-[#5C665E] py-4 text-center">No active campaigns expiring within 7 days.</p>
          ) : (
            <div className="divide-y divide-[#F0E9D6]">
              {overview.endingSoon.map((c) => (
                <div key={c.id} className="flex items-center justify-between py-2">
                  <span className="font-bold text-[#0F3D2E]">{c.campaignName}</span>
                  <PillBadge tone="gold">Ends {c.endDateIst}</PillBadge>
                </div>
              ))}
            </div>
          )}
        </MithraCard>

        <MithraCard className="p-4 space-y-2.5">
          <h3 className="font-serif text-sm font-bold text-[#0F3D2E]">Recent Campaign Activity</h3>
          {mithraAds.activityLogs.length === 0 ? (
            <p className="text-[#5C665E] py-4 text-center">No VAISHYU ADS MANAGER activity logged yet.</p>
          ) : (
            <div className="divide-y divide-[#F0E9D6]">
              {mithraAds.activityLogs.slice(0, 6).map((log) => (
                <div key={log.id} className="py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0F3D2E]">{log.actionType}</span>
                    <span className="text-[10px] text-[#5C665E] tabular-nums">{log.createdAt}</span>
                  </div>
                  <div className="text-[11px] text-[#4A564E]">{log.summary} · by {log.actorName}</div>
                </div>
              ))}
            </div>
          )}
        </MithraCard>
      </div>
    </div>
  );
}

// ============================================================================
// SUBMENU 2: ADVERTISER MANAGEMENT (15 Fields, No Self-Service Portal)
// ============================================================================
export function MithraAdvertisersPage() {
  const { hasMithraAdsPerm } = useAdminStore();
  if (!hasMithraAdsPerm('view_advertisers')) {
    return <MithraAdsAccessDenied permLabel="view_advertisers" />;
  }
  return <VaishyuLiveAdsAdvertisers />;
}

function LegacyMithraAdvertisersPage() {
  const { mithraAds, hasMithraAdsPerm, saveMithraAdvertiser } = useAdminStore();
  const canView = hasMithraAdsPerm('view_advertisers');
  const canAdd = hasMithraAdsPerm('add_advertiser');
  const canEdit = hasMithraAdsPerm('edit_advertiser');

  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    businessName: '',
    contactPerson: '',
    businessCategory: MITHRA_AD_BUSINESS_CATEGORIES[0],
    mobileNumber: '',
    whatsappNumber: '',
    email: '',
    businessAddress: '',
    state: 'Tamil Nadu',
    district: 'Coimbatore',
    cityTown: 'Pollachi',
    websiteUrl: '',
    internalNotes: '',
    status: 'ACTIVE' as MithraAdvertiser['status'],
  });
  const [err, setErr] = useState<string | null>(null);

  if (!canView) return <MithraAdsAccessDenied permLabel="view_advertisers" />;

  const filtered = mithraAds.advertisers.filter((a) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      a.businessName.toLowerCase().includes(q) ||
      a.contactPerson.toLowerCase().includes(q) ||
      a.cityTown.toLowerCase().includes(q) ||
      a.businessCategory.toLowerCase().includes(q)
    );
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.businessName.trim() || !form.contactPerson.trim()) {
      setErr('Business Name and Contact Person are required.');
      return;
    }
    if (!/^[0-9+\-\s]{10,15}$/.test(form.mobileNumber.trim())) {
      setErr('Enter a valid 10–15 digit Mobile Number.');
      return;
    }
    if (form.websiteUrl.trim() && !/^https?:\/\//i.test(form.websiteUrl.trim())) {
      setErr('Website URL must start with https:// or http://');
      return;
    }
    setErr(null);
    saveMithraAdvertiser({ ...form, id: editingId ?? undefined });
    setEditingId(null);
    setForm({
      businessName: '',
      contactPerson: '',
      businessCategory: MITHRA_AD_BUSINESS_CATEGORIES[0],
      mobileNumber: '',
      whatsappNumber: '',
      email: '',
      businessAddress: '',
      state: 'Tamil Nadu',
      district: 'Coimbatore',
      cityTown: 'Pollachi',
      websiteUrl: '',
      internalNotes: '',
      status: 'ACTIVE',
    });
  };

  const startEdit = (a: MithraAdvertiser) => {
    setEditingId(a.id);
    setForm({
      businessName: a.businessName,
      contactPerson: a.contactPerson,
      businessCategory: a.businessCategory,
      mobileNumber: a.mobileNumber,
      whatsappNumber: a.whatsappNumber,
      email: a.email,
      businessAddress: a.businessAddress,
      state: a.state,
      district: a.district,
      cityTown: a.cityTown,
      websiteUrl: a.websiteUrl,
      internalNotes: a.internalNotes,
      status: a.status,
    });
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="VAISHYU ADS MANAGER — Local Business Advertisers"
        subtitle="Internal sales CRM for local shops & businesses (managed exclusively by Admin & authorized Staff; no self-service portal)"
      />

      {(canAdd || (editingId && canEdit)) && (
        <MithraCard ornate className="p-4 text-xs">
          <h3 className="mb-3 font-serif text-base font-bold text-[#0F3D2E] flex items-center gap-1.5">
            <Building2 className="h-4 w-4 text-[#C59B27]" />
            {editingId ? 'Edit Advertiser' : 'Add New Local Business Advertiser'}
          </h3>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block font-semibold text-[#0F3D2E]">Business Name *</label>
                <input
                  required
                  value={form.businessName}
                  onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                  placeholder="e.g., Sri Lakshmi Jewellery"
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">Contact Person *</label>
                <input
                  required
                  value={form.contactPerson}
                  onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                  placeholder="Owner / Manager Name"
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">Business Category *</label>
                <select
                  value={form.businessCategory}
                  onChange={(e) => setForm({ ...form, businessCategory: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  {MITHRA_AD_BUSINESS_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as MithraAdvertiser['status'] })}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">Mobile Number *</label>
                <input
                  required
                  value={form.mobileNumber}
                  onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })}
                  placeholder="9842212345"
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">WhatsApp Number</label>
                <input
                  value={form.whatsappNumber}
                  onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                  placeholder="9842212345"
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="shop@example.com"
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">Website URL</label>
                <input
                  value={form.websiteUrl}
                  onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })}
                  placeholder="https://example.com"
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">State</label>
                <input
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">District</label>
                <input
                  value={form.district}
                  onChange={(e) => setForm({ ...form, district: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">City / Town</label>
                <input
                  value={form.cityTown}
                  onChange={(e) => setForm({ ...form, cityTown: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">Business Address</label>
                <input
                  value={form.businessAddress}
                  onChange={(e) => setForm({ ...form, businessAddress: e.target.value })}
                  placeholder="Street, Landmark"
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-[#0F3D2E]">Internal Sales Notes</label>
              <textarea
                rows={2}
                value={form.internalNotes}
                onChange={(e) => setForm({ ...form, internalNotes: e.target.value })}
                placeholder="Package agreed, renewal preferences, GST/billing remarks..."
                className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
              />
            </div>
            {err && <p className="font-semibold text-[#991B1B]">{err}</p>}
            <div className="flex gap-2">
              <MithraButton type="submit" variant="primary" size="sm">
                <Plus className="h-3.5 w-3.5" /> {editingId ? 'Update Advertiser' : 'Add Advertiser'}
              </MithraButton>
              {editingId && (
                <MithraButton type="button" variant="outline" size="sm" onClick={() => setEditingId(null)}>
                  Cancel Edit
                </MithraButton>
              )}
            </div>
          </form>
        </MithraCard>
      )}

      <MithraCard className="p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-serif text-base font-bold text-[#0F3D2E]">
            Registered Local Advertisers ({filtered.length})
          </h3>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search business, contact, category, city..."
            className="w-full sm:w-72 rounded-xl border border-[#DED6C1] bg-white px-3 py-1.5"
          />
        </div>
        {filtered.length === 0 ? (
          <TableEmptyState description="No local advertisers added yet. Use the form above to onboard your first local business." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4] text-[#0F3D2E]">
                <tr>
                  <th className="p-2.5">Business & Category</th>
                  <th className="p-2.5">Contact & Phone</th>
                  <th className="p-2.5">Location</th>
                  <th className="p-2.5">Campaigns</th>
                  <th className="p-2.5">Created By / Date</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E9D6]">
                {filtered.map((a) => {
                  const campCount = mithraAds.campaigns.filter((c) => c.advertiserId === a.id).length;
                  return (
                    <tr key={a.id}>
                      <td className="p-2.5">
                        <div className="font-bold text-[#0F3D2E]">{a.businessName}</div>
                        <div className="text-[10px] text-[#5C665E]">{a.businessCategory}</div>
                      </td>
                      <td className="p-2.5">
                        <div className="font-semibold">{a.contactPerson}</div>
                        <div className="text-[10px] text-[#5C665E]">{a.mobileNumber} {a.whatsappNumber ? `· WA: ${a.whatsappNumber}` : ''}</div>
                      </td>
                      <td className="p-2.5">{[a.cityTown, a.district, a.state].filter(Boolean).join(', ')}</td>
                      <td className="p-2.5 font-bold tabular-nums">{campCount}</td>
                      <td className="p-2.5 text-[11px] text-[#5C665E]">
                        <div>{a.createdBy}</div>
                        <div>{a.createdAt}</div>
                      </td>
                      <td className="p-2.5">
                        <PillBadge tone={a.status === 'ACTIVE' ? 'green' : a.status === 'SUSPENDED' ? 'red' : 'neutral'}>
                          {a.status}
                        </PillBadge>
                      </td>
                      <td className="p-2.5 text-right">
                        {canEdit && (
                          <MithraButton variant="outline" size="sm" onClick={() => startEdit(a)}>
                            Edit
                          </MithraButton>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </MithraCard>
    </div>
  );
}

// ============================================================================
// SUBMENU 3: CAMPAIGN MANAGEMENT (18 Fields + Staff -> Admin Approval Workflow)
// ============================================================================
export function MithraCampaignsPage() {
  const { hasMithraAdsPerm } = useAdminStore();
  if (!hasMithraAdsPerm('view_dashboard')) {
    return <MithraAdsAccessDenied permLabel="view_dashboard" />;
  }
  return <VaishyuLiveAdsCampaigns />;
}

function LegacyMithraCampaignsPage() {
  const {
    mithraAds,
    hasMithraAdsPerm,
    saveMithraCampaign,
    submitMithraCampaignForApproval,
    approveMithraCampaign,
    rejectMithraCampaign,
    pauseMithraCampaign,
    deleteMithraCampaign,
  } = useAdminStore();

  const canView = hasMithraAdsPerm('view_dashboard');
  const canCreate = hasMithraAdsPerm('create_campaign');
  const canSubmit = hasMithraAdsPerm('submit_approval');
  const canApprove = hasMithraAdsPerm('approve_campaign');
  const canPause = hasMithraAdsPerm('pause_campaign');
  const canDelete = hasMithraAdsPerm('delete_campaigns');

  const today = getTodayIst();
  const [form, setForm] = useState({
    campaignName: '',
    advertiserId: '',
    description: '',
    bannerId: '',
    desktopBannerId: '',
    mobileBannerId: '',
    startDateIst: today,
    endDateIst: today,
    displayPlatform: 'BOTH' as MithraAdDisplayPlatform,
    placementKeys: ['mithra_web_home_banner', 'mithra_app_home_banner'] as MithraAdPlacementKey[],
    targetAudience: 'Tamil Nadu Calendar Users',
    scope: 'ALL_USERS' as MithraAdLocationScope,
    targetCitiesCsv: 'Pollachi, Coimbatore',
    targetDistrictsCsv: 'Coimbatore',
    targetStatesCsv: 'Tamil Nadu',
    ctaType: 'WHATSAPP_ENQUIRY' as MithraAdCtaType,
    ctaDestination: '',
    whatsappPrefillMessage: mithraAds.settings.defaultWhatsappTemplate,
    priority: 50,
    frequencyCapPerSession: 3,
    internalNotes: '',
    initialStatus: 'PENDING_APPROVAL' as 'DRAFT' | 'PENDING_APPROVAL',
  });
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  if (!canView) return <MithraAdsAccessDenied permLabel="view_dashboard" />;

  const togglePlacement = (key: MithraAdPlacementKey) => {
    setForm((prev) => ({
      ...prev,
      placementKeys: prev.placementKeys.includes(key)
        ? prev.placementKeys.filter((k) => k !== key)
        : [...prev.placementKeys, key],
    }));
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.campaignName.trim()) return setError('Campaign Name is required.');
    if (!form.advertiserId) return setError('Select an Advertiser first.');
    if (!form.bannerId) return setError('Select a Primary Banner from Banner Library first.');
    if (form.placementKeys.length === 0) return setError('Select at least one Ad Placement.');

    const dateCheck = validateCampaignDateRangeIst(form.startDateIst, form.endDateIst);
    if (!dateCheck.valid) return setError(dateCheck.error || 'Invalid IST date range.');

    const destCheck = validateMithraAdDestination(form.ctaType, form.ctaDestination);
    if (!destCheck.valid) return setError(destCheck.error || 'Invalid CTA destination.');

    setError(null);
    saveMithraCampaign({
      campaignName: form.campaignName.trim(),
      advertiserId: form.advertiserId,
      description: form.description.trim(),
      bannerId: form.bannerId,
      desktopBannerId: form.desktopBannerId || undefined,
      mobileBannerId: form.mobileBannerId || undefined,
      startDateIst: form.startDateIst,
      endDateIst: form.endDateIst,
      displayPlatform: form.displayPlatform,
      placementKeys: form.placementKeys,
      targetAudience: form.targetAudience.trim(),
      targeting: {
        scope: form.scope,
        states: form.targetStatesCsv.split(',').map((s) => s.trim()).filter(Boolean),
        districts: form.targetDistrictsCsv.split(',').map((s) => s.trim()).filter(Boolean),
        cities: form.targetCitiesCsv.split(',').map((s) => s.trim()).filter(Boolean),
      },
      ctaType: form.ctaType,
      ctaDestination: destCheck.sanitized || form.ctaDestination.trim(),
      whatsappPrefillMessage: form.whatsappPrefillMessage,
      priority: Number(form.priority),
      frequencyCapPerSession: Number(form.frequencyCapPerSession),
      internalNotes: form.internalNotes.trim(),
      initialStatus: form.initialStatus,
    });
    setForm((prev) => ({ ...prev, campaignName: '', description: '', ctaDestination: '', internalNotes: '' }));
  };

  const advMap = new Map(mithraAds.advertisers.map((a) => [a.id, a.businessName]));
  const filteredCampaigns = mithraAds.campaigns.filter(
    (c) => statusFilter === 'ALL' || c.status === statusFilter
  );

  return (
    <div className="space-y-5">
      <SectionTitle
        title="VAISHYU ADS MANAGER — Advertisements & Campaigns"
        subtitle="Workflow: Staff creates campaign → Pending Approval → Admin reviews & approves → Active strictly within Asia/Kolkata (IST) schedule"
      />

      {canCreate && (
        <MithraCard ornate className="p-4 text-xs">
          <h3 className="mb-3 font-serif text-base font-bold text-[#0F3D2E] flex items-center gap-1.5">
            <Megaphone className="h-4 w-4 text-[#C59B27]" /> Create Advertising Campaign
          </h3>
          {(mithraAds.advertisers.length === 0 || mithraAds.banners.length === 0) && (
            <div className="mb-3 flex items-center gap-2 rounded-xl border border-[#C59B27]/50 bg-[#FEF9E7] p-2.5 text-[#6B500B]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Before creating a campaign, ensure you have added at least one <b>Advertiser</b> and
                uploaded at least one <b>Banner Image</b> in the Banner Library.
              </span>
            </div>
          )}
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block font-semibold text-[#0F3D2E]">Campaign Name *</label>
                <input
                  required
                  value={form.campaignName}
                  onChange={(e) => setForm({ ...form, campaignName: e.target.value })}
                  placeholder="e.g., Thai Pongal Gold Offer"
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">Advertiser *</label>
                <select
                  required
                  value={form.advertiserId}
                  onChange={(e) => setForm({ ...form, advertiserId: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  <option value="">-- Select Advertiser --</option>
                  {mithraAds.advertisers.map((a) => (
                    <option key={a.id} value={a.id}>{a.businessName} ({a.cityTown})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">Start Date (IST) *</label>
                <input
                  type="date"
                  required
                  value={form.startDateIst}
                  onChange={(e) => setForm({ ...form, startDateIst: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">End Date (IST) *</label>
                <input
                  type="date"
                  required
                  value={form.endDateIst}
                  onChange={(e) => setForm({ ...form, endDateIst: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#0F3D2E]">Primary Banner *</label>
                <select
                  required
                  value={form.bannerId}
                  onChange={(e) => setForm({ ...form, bannerId: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  <option value="">-- Select Banner --</option>
                  {mithraAds.banners.map((b) => (
                    <option key={b.id} value={b.id}>{b.title} ({b.variant} · {b.widthPx}×{b.heightPx})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">Desktop Banner (Optional)</label>
                <select
                  value={form.desktopBannerId}
                  onChange={(e) => setForm({ ...form, desktopBannerId: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  <option value="">Use Primary Banner</option>
                  {mithraAds.banners.map((b) => (
                    <option key={b.id} value={b.id}>{b.title} ({b.widthPx}×{b.heightPx})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">Mobile Banner (Optional)</label>
                <select
                  value={form.mobileBannerId}
                  onChange={(e) => setForm({ ...form, mobileBannerId: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  <option value="">Use Primary Banner</option>
                  {mithraAds.banners.map((b) => (
                    <option key={b.id} value={b.id}>{b.title} ({b.widthPx}×{b.heightPx})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">Display Platform *</label>
                <select
                  value={form.displayPlatform}
                  onChange={(e) => setForm({ ...form, displayPlatform: e.target.value as MithraAdDisplayPlatform })}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  <option value="BOTH">Both (Website + Android App)</option>
                  <option value="WEBSITE">Website Only</option>
                  <option value="ANDROID_APP">Android App Only</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#0F3D2E]">CTA Type *</label>
                <select
                  value={form.ctaType}
                  onChange={(e) => setForm({ ...form, ctaType: e.target.value as MithraAdCtaType })}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  <option value="WHATSAPP_ENQUIRY">WhatsApp Enquiry</option>
                  <option value="CALL_NOW">Call Now</option>
                  <option value="VISIT_WEBSITE">Visit Website</option>
                  <option value="GET_DIRECTIONS">Get Directions (Maps)</option>
                  <option value="CUSTOM_URL">Custom External URL</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">
                  {form.ctaType === 'WHATSAPP_ENQUIRY' || form.ctaType === 'CALL_NOW'
                    ? 'Phone / WhatsApp Number *'
                    : 'Destination URL (https://) *'}
                </label>
                <input
                  required
                  value={form.ctaDestination}
                  onChange={(e) => setForm({ ...form, ctaDestination: e.target.value })}
                  placeholder={
                    form.ctaType === 'WHATSAPP_ENQUIRY' || form.ctaType === 'CALL_NOW'
                      ? '9842212345'
                      : 'https://shop-website.com'
                  }
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">Priority (1–100)</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">Frequency Cap / Session</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={form.frequencyCapPerSession}
                  onChange={(e) => setForm({ ...form, frequencyCapPerSession: Number(e.target.value) })}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#0F3D2E]">Location Scope</label>
                <select
                  value={form.scope}
                  onChange={(e) => setForm({ ...form, scope: e.target.value as MithraAdLocationScope })}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  <option value="ALL_USERS">All Users (Default Fallback)</option>
                  <option value="ALL_INDIA">All India</option>
                  <option value="STATE">Selected State</option>
                  <option value="DISTRICT">Selected District</option>
                  <option value="CITY">Selected City / Town</option>
                  <option value="MULTI_LOCATION">Multiple Selected Locations</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">Target Cities / Towns</label>
                <input
                  value={form.targetCitiesCsv}
                  onChange={(e) => setForm({ ...form, targetCitiesCsv: e.target.value })}
                  placeholder="Pollachi, Udumalpet, Coimbatore"
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">Target Audience</label>
                <input
                  value={form.targetAudience}
                  onChange={(e) => setForm({ ...form, targetAudience: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">Initial Submission State</label>
                <select
                  value={form.initialStatus}
                  onChange={(e) => setForm({ ...form, initialStatus: e.target.value as 'DRAFT' | 'PENDING_APPROVAL' })}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  <option value="DRAFT">Save as Draft</option>
                  {canSubmit && <option value="PENDING_APPROVAL">Submit for Admin Approval</option>}
                </select>
              </div>
            </div>

            {form.ctaType === 'WHATSAPP_ENQUIRY' && (
              <div>
                <label className="block font-semibold text-[#0F3D2E]">
                  WhatsApp Pre-Filled Enquiry Message (`{'{campaign_name}'}` / `{'{campaign_ref}'}`)
                </label>
                <input
                  value={form.whatsappPrefillMessage}
                  onChange={(e) => setForm({ ...form, whatsappPrefillMessage: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
            )}

            {/* Placement Checkboxes */}
            <div className="space-y-1.5">
              <label className="block font-semibold text-[#0F3D2E]">Select Eligible Ad Placements *</label>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {mithraAds.placements.map((pl) => (
                  <label
                    key={pl.key}
                    className="flex items-center gap-2 rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] px-2.5 py-1.5"
                  >
                    <input
                      type="checkbox"
                      checked={form.placementKeys.includes(pl.key)}
                      onChange={() => togglePlacement(pl.key)}
                      className="h-3.5 w-3.5 accent-[#0F3D2E]"
                    />
                    <span className="truncate font-medium text-[#0F3D2E]">
                      [{pl.platform === 'WEBSITE' ? 'Web' : 'App'}] {pl.name}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block font-semibold text-[#0F3D2E]">Campaign Description</label>
                <input
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Short offer summary shown to Admin reviewers"
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F3D2E]">Internal Notes</label>
                <input
                  value={form.internalNotes}
                  onChange={(e) => setForm({ ...form, internalNotes: e.target.value })}
                  placeholder="Billing / invoice ref, sales rep notes..."
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
            </div>

            {error && <p className="font-semibold text-[#991B1B]">{error}</p>}
            <MithraButton type="submit" variant="primary" size="sm">
              <Plus className="h-3.5 w-3.5" /> Save Campaign
            </MithraButton>
          </form>
        </MithraCard>
      )}

      {/* Campaign List + Approval Controls */}
      <MithraCard className="p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-serif text-base font-bold text-[#0F3D2E]">
            All Campaigns ({filteredCampaigns.length})
          </h3>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-[#DED6C1] bg-white px-3 py-1.5 font-semibold text-[#0F3D2E]"
          >
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="PENDING_APPROVAL">Pending Approval</option>
            <option value="ACTIVE">Active</option>
            <option value="PAUSED">Paused</option>
            <option value="COMPLETED">Completed</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>

        {filteredCampaigns.length === 0 ? (
          <TableEmptyState description="No campaigns match this filter yet." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4] text-[#0F3D2E]">
                <tr>
                  <th className="p-2.5">Campaign & Advertiser</th>
                  <th className="p-2.5">IST Schedule</th>
                  <th className="p-2.5">Platform & Placements</th>
                  <th className="p-2.5">CTA & Targeting</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5 text-right">Workflow Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E9D6]">
                {filteredCampaigns.map((c) => (
                  <tr key={c.id}>
                    <td className="p-2.5">
                      <div className="font-bold text-[#0F3D2E]">{c.campaignName}</div>
                      <div className="text-[10px] text-[#5C665E]">
                        {advMap.get(c.advertiserId) ?? 'Advertiser'} · Priority {c.priority}
                      </div>
                    </td>
                    <td className="p-2.5 tabular-nums">
                      <div>{c.startDateIst} → {c.endDateIst}</div>
                      <div className="text-[10px] text-[#5C665E]">Asia/Kolkata (IST)</div>
                    </td>
                    <td className="p-2.5">
                      <div className="font-semibold">{c.displayPlatform}</div>
                      <div className="text-[10px] text-[#5C665E]">{c.placementKeys.length} placement(s)</div>
                    </td>
                    <td className="p-2.5">
                      <div className="font-semibold">{c.ctaType.replace(/_/g, ' ')}</div>
                      <div className="text-[10px] text-[#5C665E]">Scope: {c.targeting.scope}</div>
                    </td>
                    <td className="p-2.5">
                      <PillBadge
                        tone={
                          c.status === 'ACTIVE'
                            ? 'green'
                            : c.status === 'PENDING_APPROVAL'
                              ? 'gold'
                              : c.status === 'REJECTED'
                                ? 'red'
                                : 'neutral'
                        }
                      >
                        {c.status}
                      </PillBadge>
                    </td>
                    <td className="p-2.5 text-right">
                      <div className="flex flex-wrap justify-end gap-1">
                        {c.status === 'DRAFT' && canSubmit && (
                          <MithraButton variant="outline" size="sm" onClick={() => submitMithraCampaignForApproval(c.id)}>
                            <Send className="h-3 w-3" /> Submit
                          </MithraButton>
                        )}
                        {(c.status === 'PENDING_APPROVAL' || c.status === 'DRAFT') && canApprove && (
                          <>
                            <MithraButton variant="primary" size="sm" onClick={() => approveMithraCampaign(c.id)}>
                              <CheckCircle2 className="h-3 w-3" /> Approve
                            </MithraButton>
                            <MithraButton
                              variant="danger"
                              size="sm"
                              onClick={() => rejectMithraCampaign(c.id, 'Banner or policy revision required')}
                            >
                              <XCircle className="h-3 w-3" /> Reject
                            </MithraButton>
                          </>
                        )}
                        {(c.status === 'ACTIVE' || c.status === 'PAUSED') && canPause && (
                          <MithraButton variant="outline" size="sm" onClick={() => pauseMithraCampaign(c.id)}>
                            <PauseCircle className="h-3 w-3" /> {c.status === 'PAUSED' ? 'Resume' : 'Pause'}
                          </MithraButton>
                        )}
                        {canDelete && (
                          <MithraButton variant="danger" size="sm" onClick={() => deleteMithraCampaign(c.id)}>
                            <Trash2 className="h-3 w-3" />
                          </MithraButton>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </MithraCard>
    </div>
  );
}

// ============================================================================
// SUBMENU 4: BANNER LIBRARY (Strict JPEG/PNG/WebP, Hash Dedup, Replace, Usage)
// ============================================================================
export function MithraBannerLibraryPage() {
  const { hasMithraAdsPerm } = useAdminStore();
  if (!hasMithraAdsPerm('view_dashboard')) {
    return <MithraAdsAccessDenied permLabel="view_dashboard" />;
  }
  return <VaishyuLiveAdsCampaigns />;
}

function LegacyMithraBannerLibraryPage() {
  const { mithraAds, hasMithraAdsPerm, addMithraBanner, replaceMithraBanner } = useAdminStore();
  const canView = hasMithraAdsPerm('view_dashboard');
  const canUpload = hasMithraAdsPerm('upload_banner');

  const [title, setTitle] = useState('');
  const [variant, setVariant] = useState<'DESKTOP' | 'MOBILE' | 'UNIVERSAL'>('UNIVERSAL');
  const [error, setError] = useState<string | null>(null);

  if (!canView) return <MithraAdsAccessDenied permLabel="view_dashboard" />;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, replaceId?: string) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const check = validateBannerUpload({ name: file.name, type: file.type, size: file.size });
    if (!check.valid) {
      setError(check.error || 'Invalid banner file.');
      return;
    }

    const hash = await computeFileHash(file);
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.readAsDataURL(file);
    });
    const dims = await readImageDimensions(dataUrl);

    setError(null);
    if (replaceId) {
      replaceMithraBanner(replaceId, {
        fileName: file.name,
        previewUrl: dataUrl,
        mimeType: file.type as 'image/jpeg' | 'image/png' | 'image/webp',
        fileSizeBytes: file.size,
        widthPx: dims.width,
        heightPx: dims.height,
        contentHash: hash,
      });
      return;
    }

    const res = addMithraBanner({
      title: title.trim() || file.name.replace(/\.[^.]+$/, ''),
      fileName: file.name,
      storagePath: `mithra-ad-banners/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
      previewUrl: dataUrl,
      mimeType: file.type as 'image/jpeg' | 'image/png' | 'image/webp',
      fileSizeBytes: file.size,
      widthPx: dims.width,
      heightPx: dims.height,
      variant,
      contentHash: hash,
    });
    if (!res.ok) {
      setError(res.error || 'Upload blocked.');
    } else {
      setTitle('');
    }
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="VAISHYU ADS MANAGER — Central Banner Library"
        subtitle="Supabase Storage bucket `mithra-ad-banners` · Strictly JPEG, PNG, WebP (≤ 2 MB) · HTML/JS/SVG uploads strictly blocked"
      />

      {canUpload && (
        <MithraCard ornate className="p-4 text-xs space-y-3">
          <h3 className="font-serif text-base font-bold text-[#0F3D2E] flex items-center gap-1.5">
            <Upload className="h-4 w-4 text-[#C59B27]" /> Upload Verified Banner Image
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block font-semibold text-[#0F3D2E]">Banner Title</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Pollachi Silk Sarees Pongal 728x90"
                className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F3D2E]">Target Dimension Variant</label>
              <select
                value={variant}
                onChange={(e) => setVariant(e.target.value as 'DESKTOP' | 'MOBILE' | 'UNIVERSAL')}
                className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
              >
                <option value="UNIVERSAL">Universal (Responsive)</option>
                <option value="DESKTOP">Desktop (970×120 / 728×90)</option>
                <option value="MOBILE">Mobile / Android (320×100)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0F3D2E]">Select Image (JPEG / PNG / WebP)</label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handleFileUpload(e)}
                className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-2.5 py-1.5"
              />
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-[#E6F2ED]/60 p-2.5 text-[11px] text-[#0F3D2E]">
            <ShieldAlert className="h-4 w-4 shrink-0 text-[#166534]" />
            <span>
              SHA-256 content hashing prevents duplicate image uploads. HTML, JavaScript, and SVG
              files are blocked at both frontend validation and Supabase Storage bucket policy level.
            </span>
          </div>
          {error && <p className="font-semibold text-[#991B1B]">{error}</p>}
        </MithraCard>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 text-xs">
        {mithraAds.banners.length === 0 ? (
          <div className="md:col-span-2 lg:col-span-3">
            <TableEmptyState description="No banners uploaded yet. Upload your first verified JPEG, PNG, or WebP banner above." />
          </div>
        ) : (
          mithraAds.banners.map((b) => {
            const linked = mithraAds.campaigns.filter(
              (c) => c.bannerId === b.id || c.desktopBannerId === b.id || c.mobileBannerId === b.id
            );
            return (
              <MithraCard key={b.id} className="overflow-hidden flex flex-col">
                <div className="h-32 bg-[#FDFBF4] border-b border-[#E6DEC8] flex items-center justify-center p-2">
                  <img
                    src={b.previewUrl}
                    alt={b.title}
                    className="max-h-full max-w-full object-contain rounded"
                  />
                </div>
                <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#0F3D2E] truncate">{b.title}</span>
                      <PillBadge tone="gold">{b.variant}</PillBadge>
                    </div>
                    <div className="mt-1 text-[11px] text-[#5C665E]">
                      {b.widthPx}×{b.heightPx}px · {(b.fileSizeBytes / 1024).toFixed(1)} KB · {b.mimeType}
                    </div>
                    <div className="mt-1.5 text-[11px] text-[#0F3D2E]">
                      <b>Used in Campaigns ({linked.length}):</b>{' '}
                      {linked.length > 0 ? linked.map((c) => c.campaignName).join(', ') : 'Not assigned yet'}
                    </div>
                  </div>
                  {canUpload && (
                    <label className="mt-2 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#DED6C1] bg-[#FDFBF4] px-3 py-1.5 font-semibold text-[#0F3D2E] hover:border-[#C59B27]">
                      <ImageIcon className="h-3.5 w-3.5" /> Replace Banner Image
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => void handleFileUpload(e, b.id)}
                      />
                    </label>
                  )}
                </div>
              </MithraCard>
            );
          })
        )}
      </div>
    </div>
  );
}

// ============================================================================
// SUBMENU 5: AD PLACEMENT MANAGEMENT + MOCK WEBSITE & ANDROID SCREEN PREVIEW
// ============================================================================
export function MithraPlacementsPage() {
  const { hasMithraAdsPerm } = useAdminStore();
  if (!hasMithraAdsPerm('view_dashboard')) {
    return <MithraAdsAccessDenied permLabel="view_dashboard" />;
  }
  return <VaishyuLiveAdsPlacements />;
}

function LegacyMithraPlacementsPage() {
  const { mithraAds, hasMithraAdsPerm, updateMithraPlacement } = useAdminStore();
  const canView = hasMithraAdsPerm('view_dashboard');
  const canManage = hasMithraAdsPerm('manage_placements');

  const [tab, setTab] = useState<'WEBSITE' | 'ANDROID_APP'>('WEBSITE');
  const [previewKey, setPreviewKey] = useState<MithraAdPlacementKey>('mithra_web_home_banner');

  if (!canView) return <MithraAdsAccessDenied permLabel="view_dashboard" />;

  const list = mithraAds.placements.filter((p) => p.platform === tab);
  const selectedPlacement =
    mithraAds.placements.find((p) => p.key === previewKey) ?? list[0];

  return (
    <div className="space-y-5">
      <SectionTitle
        title="VAISHYU ADS MANAGER — Ad Placement Management"
        subtitle="7 Website Placements & 6 Android App Placements · Safe non-intrusive zones (never inside calendar date cells or over navigation)"
      />

      {!canManage && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#B91C1C]/35 bg-[#FEE2E2]/70 p-3 text-xs font-semibold text-[#991B1B]">
          <Lock className="h-4 w-4 shrink-0" />
          Admin-Only Controls: Your role can view placements, but modifying placement toggles,
          rotation, or frequency caps requires <code className="mx-1">manage_placements</code>.
        </div>
      )}

      <div className="flex gap-2">
        <MithraButton
          variant={tab === 'WEBSITE' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => {
            setTab('WEBSITE');
            setPreviewKey('mithra_web_home_banner');
          }}
        >
          <Globe className="h-3.5 w-3.5" /> Website Placements (7)
        </MithraButton>
        <MithraButton
          variant={tab === 'ANDROID_APP' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => {
            setTab('ANDROID_APP');
            setPreviewKey('mithra_app_home_banner');
          }}
        >
          <Smartphone className="h-3.5 w-3.5" /> Android App Placements (6)
        </MithraButton>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3 text-xs">
        <div className="xl:col-span-2 space-y-3">
          {list.map((pl) => (
            <MithraCard key={pl.key} className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-serif text-sm font-bold text-[#0F3D2E]">{pl.name}</div>
                  <div className="text-[11px] text-[#5C665E]">
                    {pl.positionLabel} · Recommended Size: <b>{pl.supportedBannerSize}</b>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <MithraButton variant="outline" size="sm" onClick={() => setPreviewKey(pl.key)}>
                    <Eye className="h-3.5 w-3.5" /> Preview
                  </MithraButton>
                  <button
                    type="button"
                    disabled={!canManage}
                    onClick={() => updateMithraPlacement(pl.key, { isActive: !pl.isActive })}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      pl.isActive
                        ? 'bg-[#DCFCE7] text-[#166534]'
                        : 'bg-[#E5E7EB] text-[#4B5563]'
                    }`}
                  >
                    {pl.isActive ? 'ACTIVE' : 'INACTIVE'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#5C665E]">Max Ads in Rotation</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    disabled={!canManage}
                    value={pl.maxAds}
                    onChange={(e) => updateMithraPlacement(pl.key, { maxAds: Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#5C665E]">Rotation Setting</label>
                  <select
                    disabled={!canManage}
                    value={pl.rotationMode}
                    onChange={(e) =>
                      updateMithraPlacement(pl.key, { rotationMode: e.target.value as MithraAdRotationMode })
                    }
                    className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-2.5 py-1.5"
                  >
                    <option value="FAIR_ROTATION">Fair Rotation (Anti-Monopoly)</option>
                    <option value="PRIORITY_WEIGHTED">Priority Weighted</option>
                    <option value="SEQUENTIAL">Sequential</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#5C665E]">Freq Cap / Session</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    disabled={!canManage}
                    value={pl.frequencyCapPerSession}
                    onChange={(e) =>
                      updateMithraPlacement(pl.key, { frequencyCapPerSession: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-2.5 py-1.5"
                  />
                </div>
              </div>
            </MithraCard>
          ))}
        </div>

        {/* Interactive Mock Website / Android Screen Placement Preview */}
        <MithraCard ornate className="p-4 space-y-3 h-fit sticky top-20">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-sm font-bold text-[#0F3D2E] flex items-center gap-1.5">
              <LayoutGrid className="h-4 w-4 text-[#C59B27]" />
              {tab === 'WEBSITE' ? 'Website Screen Preview' : 'Android App Screen Preview'}
            </h3>
            <PillBadge tone="gold">{selectedPlacement.platform === 'WEBSITE' ? 'Web' : 'Android'}</PillBadge>
          </div>

          <div
            className={`mx-auto rounded-2xl border-2 border-[#0F3D2E] bg-[#FDFBF4] overflow-hidden shadow-inner ${
              tab === 'ANDROID_APP' ? 'max-w-[260px]' : 'w-full'
            }`}
          >
            <div className="bg-[#0F3D2E] px-3 py-2 text-[10px] font-bold text-[#FBF3DC] flex justify-between">
              <span>Vaishyu Tamil Calendar</span>
              <span>{tab === 'ANDROID_APP' ? 'Android' : 'Web'}</span>
            </div>
            <div className="p-3 space-y-2.5">
              <div className="rounded-lg border border-[#E6DEC8] bg-white p-2 text-[10px] text-[#5C665E]">
                <div className="font-bold text-[#0F3D2E]">Calendar / Panchangam Content Area</div>
                <div className="mt-1 grid grid-cols-7 gap-1 opacity-60">
                  {Array.from({ length: 14 }, (_, i) => (
                    <div key={i} className="rounded bg-[#E6F2ED] py-1 text-center text-[8px] font-bold">
                      {i + 1}
                    </div>
                  ))}
                </div>
                <div className="mt-1 text-[9px] text-[#166534]">✓ Date cells & Panchangam untouched</div>
              </div>

              {/* Highlighted Safe Ad Slot */}
              <div className="rounded-xl border-2 border-dashed border-[#C59B27] bg-[#FEF9E7] p-2.5 text-center">
                <div className="flex items-center justify-between text-[9px] font-bold text-[#7A5B0B]">
                  <span>{mithraAds.settings.disclosureLabelTa} · {mithraAds.settings.disclosureLabelEn}</span>
                  <span>{selectedPlacement.isActive ? 'ACTIVE' : 'OFF'}</span>
                </div>
                <div className="mt-1 font-bold text-[11px] text-[#0F3D2E]">
                  {selectedPlacement.name}
                </div>
                <div className="text-[9px] text-[#5C665E]">{selectedPlacement.supportedBannerSize}</div>
              </div>

              <div className="rounded-lg bg-[#08241B] py-1.5 text-center text-[9px] text-[#E5C76B]">
                {tab === 'ANDROID_APP'
                  ? 'Home · Calendar · Panchangam · Horoscope · More'
                  : 'Global Footer · Clear of Navigation'}
              </div>
            </div>
          </div>

          <div className="text-[11px] text-[#5C665E] space-y-1">
            <div><b>Placement Key:</b> <code>{selectedPlacement.key}</code></div>
            <div><b>Position:</b> {selectedPlacement.positionLabel}</div>
          </div>
        </MithraCard>
      </div>
    </div>
  );
}
