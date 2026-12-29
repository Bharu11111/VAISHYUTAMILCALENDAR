import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  Globe,
  Image as ImageIcon,
  LayoutGrid,
  Megaphone,
  Monitor,
  PauseCircle,
  Plus,
  RefreshCw,
  Send,
  Smartphone,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { MithraApi, resolveApiBaseUrl } from '@mithra/api-client';
import { getTodayIst, shiftIstDate } from '@mithra/shared-utils';
import { MithraButton, MithraCard, PillBadge, SectionTitle } from '@mithra/ui';

export type VaishyuAdFormat =
  | 'SQUARE'
  | 'DESKTOP_BANNER'
  | 'MOBILE_BANNER'
  | 'MEDIUM_RECTANGLE'
  | 'AUTO_RESPONSIVE';

export type VaishyuAdStatus =
  | 'DRAFT'
  | 'PENDING'
  | 'PUBLISHED'
  | 'ACTIVE'
  | 'PAUSED'
  | 'EXPIRED'
  | 'REJECTED';

export const VAISHYU_AD_FORMAT_OPTIONS: Array<{
  value: VaishyuAdFormat;
  label: string;
  hint: string;
}> = [
  { value: 'SQUARE', label: 'Square (1080 × 1080 Default)', hint: '1:1 Universal Square — Website & Android App' },
  { value: 'DESKTOP_BANNER', label: 'Desktop Banner (1920×120 / 728×90)', hint: 'Wide horizontal desktop banner' },
  { value: 'MOBILE_BANNER', label: 'Mobile Banner (320×100 / 320×50)', hint: 'Compact mobile banner strip' },
  { value: 'MEDIUM_RECTANGLE', label: 'Medium Rectangle (300 × 250)', hint: 'Standard 6:5 rectangle card' },
  { value: 'AUTO_RESPONSIVE', label: 'Auto Responsive', hint: 'Adapts cleanly to natural aspect ratio' },
];

export const VAISHYU_AD_STATUS_OPTIONS: VaishyuAdStatus[] = [
  'DRAFT',
  'PENDING',
  'PUBLISHED',
  'ACTIVE',
  'PAUSED',
  'EXPIRED',
  'REJECTED',
];

export const VAISHYU_PLACEMENTS: Array<{
  key: string;
  label: string;
  platform: 'ALL' | 'WEBSITE' | 'ANDROID_APP';
  sizes: string;
}> = [
  { key: 'HOME_TOP', label: 'Home Page Top', platform: 'ALL', sizes: '1080×1080 / 728×90 / 320×100' },
  { key: 'HOME_MIDDLE', label: 'Home Page Middle', platform: 'ALL', sizes: '1080×1080 / 300×250' },
  { key: 'HOME_BOTTOM', label: 'Home Page Bottom', platform: 'ALL', sizes: '1080×1080 / 300×250 / 320×100' },
  { key: 'RASI_PALAN_PAGE', label: 'Rasi Palan Page', platform: 'ALL', sizes: '1080×1080 / 300×250' },
  { key: 'CALENDAR_PAGE', label: 'Calendar Page', platform: 'ALL', sizes: '1080×1080 / 300×250 / 728×90' },
  { key: 'PANCHANGAM_PAGE', label: 'Panchangam Page', platform: 'ALL', sizes: '1080×1080 / 300×250' },
  { key: 'WEBSITE_HEADER', label: 'Website Header', platform: 'WEBSITE', sizes: '1920×120 / 728×90' },
  { key: 'WEBSITE_SIDEBAR', label: 'Website Sidebar', platform: 'WEBSITE', sizes: '1080×1080 / 300×250' },
  { key: 'MOBILE_APP_HOME', label: 'Mobile App Home', platform: 'ANDROID_APP', sizes: '1080×1080 / 320×100' },
  { key: 'MOBILE_APP_CONTENT', label: 'Mobile App Content', platform: 'ANDROID_APP', sizes: '1080×1080 / 300×250' },
  { key: 'MOBILE_APP_BOTTOM', label: 'Mobile App Bottom', platform: 'ANDROID_APP', sizes: '1080×1080 / 320×100 / 320×50' },
];

export function detectAdFormatFromDimensions(w: number, h: number): VaishyuAdFormat {
  if (w <= 0 || h <= 0) return 'SQUARE';
  const ratio = w / h;
  if (ratio >= 0.85 && ratio <= 1.18) return 'SQUARE';
  if (ratio >= 1.1 && ratio <= 1.4 && w <= 600) return 'MEDIUM_RECTANGLE';
  if (w >= 700 && ratio >= 4.0) return 'DESKTOP_BANNER';
  if (w <= 640 && ratio >= 2.4) return 'MOBILE_BANNER';
  return 'AUTO_RESPONSIVE';
}

function resolveAdImageUrl(url?: string | null): string {
  if (!url) return '';
  if (/^https?:\/\//i.test(url) || url.startsWith('data:')) return url;
  return `${resolveApiBaseUrl()}${url.startsWith('/') ? url : `/${url}`}`;
}

function readNaturalImageSize(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || 1080, height: img.naturalHeight || 1080 });
    img.onerror = () => resolve({ width: 1080, height: 1080 });
    img.src = dataUrl;
  });
}

function statusTone(st: string): 'green' | 'gold' | 'red' | 'neutral' {
  if (st === 'ACTIVE' || st === 'PUBLISHED') return 'green';
  if (st === 'PENDING' || st === 'PENDING_APPROVAL' || st === 'PAUSED') return 'gold';
  if (st === 'REJECTED' || st === 'EXPIRED') return 'red';
  return 'neutral';
}

// ============================================================================
// 1. LIVE OVERVIEW — VAISHYU ADS MANAGER
// ============================================================================
export function VaishyuLiveAdsOverview() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<{
    dateIst: string;
    summary: Record<string, number>;
    todayPerformance: Record<string, number>;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await MithraApi.adminAdsGetOverview();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch VAISHYU ADS MANAGER overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const s = data?.summary ?? {};
  const p = data?.todayPerformance ?? {};
  const kpis = [
    { label: 'Total Advertisers', val: s.total_advertisers ?? 0 },
    { label: 'Total Ads', val: s.total_campaigns ?? 0 },
    { label: 'Active / Published', val: s.active_campaigns ?? 0 },
    { label: 'Pending Approval', val: s.pending_approval ?? 0 },
    { label: 'Paused Ads', val: s.paused_campaigns ?? 0 },
    { label: 'Expired Ads', val: s.expired_campaigns ?? 0 },
    { label: "Today's Impressions", val: p.today_impressions ?? 0 },
    { label: "Today's Clicks", val: p.today_clicks ?? 0 },
    { label: 'WhatsApp Clicks', val: p.today_whatsapp_clicks ?? 0 },
    { label: 'Call Clicks', val: p.today_call_clicks ?? 0 },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionTitle
          title="VAISHYU ADS MANAGER — Live Overview"
          subtitle={`Unified Website & Android App Ad Platform · PostgreSQL Live (${data?.dateIst ?? getTodayIst()} IST)`}
        />
        <MithraButton variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </MithraButton>
      </div>

      {error && (
        <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-900">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 text-xs">
        {kpis.map((k) => (
          <MithraCard key={k.label} ornate className="p-3.5">
            <div className="text-[11px] font-semibold text-[#5C665E]">{k.label}</div>
            <div className="mt-1.5 font-serif text-2xl font-extrabold text-[#0F3D2E] tabular-nums">
              {Number(k.val).toLocaleString('en-IN')}
            </div>
          </MithraCard>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 2. LIVE ADD / EDIT / PUBLISH & PREVIEW STUDIO — VAISHYU ADS MANAGER
// ============================================================================
export function VaishyuLiveAdsCampaigns() {
  const todayIst = getTodayIst();
  const [campaigns, setCampaigns] = useState<Array<Record<string, unknown>>>([]);
  const [creatives, setCreatives] = useState<Array<Record<string, unknown>>>([]);
  const [advertisers, setAdvertisers] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Add / Edit Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [campaignName, setCampaignName] = useState('');
  const [description, setDescription] = useState('');
  const [advertiserId, setAdvertiserId] = useState('');
  const [bannerCreativeId, setBannerCreativeId] = useState('');
  const [previewImageUrl, setPreviewImageUrl] = useState('');
  const [detectedDims, setDetectedDims] = useState<{ width: number; height: number } | null>(null);
  const [recommendedFormat, setRecommendedFormat] = useState<VaishyuAdFormat | null>(null);
  const [adFormat, setAdFormat] = useState<VaishyuAdFormat>('SQUARE');
  const [displayPlatform, setDisplayPlatform] = useState<'BOTH' | 'WEBSITE' | 'ANDROID_APP'>('BOTH');
  const [selectedPlacements, setSelectedPlacements] = useState<string[]>([
    'HOME_TOP',
    'HOME_MIDDLE',
    'RASI_PALAN_PAGE',
    'CALENDAR_PAGE',
    'PANCHANGAM_PAGE',
  ]);
  const [startDateIst, setStartDateIst] = useState(todayIst);
  const [endDateIst, setEndDateIst] = useState(shiftIstDate(todayIst, 30));
  const [ctaType, setCtaType] = useState<'VISIT_WEBSITE' | 'WHATSAPP_ENQUIRY' | 'CALL_NOW' | 'GET_DIRECTIONS' | 'CUSTOM_URL'>('VISIT_WEBSITE');
  const [ctaDestination, setCtaDestination] = useState('https://vaishyutamilcalendar.in');
  const [status, setStatus] = useState<VaishyuAdStatus>('ACTIVE');
  const [priority, setPriority] = useState(50);

  // 4-Mode Live Ad Preview Tab
  const [previewMode, setPreviewMode] = useState<'SQUARE' | 'DESKTOP' | 'MOBILE' | 'BANNER'>('SQUARE');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cList, crList, advList] = await Promise.all([
        MithraApi.adminAdsGetCampaigns(),
        MithraApi.adminAdsGetCreatives(),
        MithraApi.adminAdsGetAdvertisers(),
      ]);
      setCampaigns(cList ?? []);
      setCreatives(crList ?? []);
      setAdvertisers(advList ?? []);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to load advertisements from backend.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const togglePlacement = (key: string) => {
    setSelectedPlacements((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleImageFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFeedback({ kind: 'err', text: 'Only JPG, PNG, or WebP images are supported.' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFeedback({ kind: 'err', text: 'Image must be 5 MB or smaller.' });
      return;
    }
    setUploading(true);
    setFeedback(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file'));
        reader.readAsDataURL(file);
      });
      const dims = await readNaturalImageSize(dataUrl);
      const rec = detectAdFormatFromDimensions(dims.width, dims.height);
      setDetectedDims(dims);
      setRecommendedFormat(rec);
      setAdFormat(rec);
      setPreviewMode(rec === 'SQUARE' ? 'SQUARE' : rec === 'DESKTOP_BANNER' ? 'BANNER' : 'MOBILE');

      const uploaded = await MithraApi.adminAdsUploadCreative({
        title: campaignName.trim() || file.name.replace(/\.[^.]+$/, ''),
        fileName: file.name,
        mimeType: file.type as 'image/jpeg' | 'image/png' | 'image/webp',
        base64Data: dataUrl,
        widthPx: dims.width,
        heightPx: dims.height,
        adFormat: rec,
        variant: 'UNIVERSAL',
      });
      const uploadedId = String(uploaded.id ?? '');
      const uploadedUrl = resolveAdImageUrl(String(uploaded.public_url ?? ''));
      setBannerCreativeId(uploadedId);
      setPreviewImageUrl(uploadedUrl || dataUrl);
      setFeedback({
        kind: 'ok',
        text: `Image uploaded (${dims.width} × ${dims.height} px) — Auto-recommended format: ${rec}. Ready to Publish!`,
      });
      await loadAll();
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Image upload failed.',
      });
    } finally {
      setUploading(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setCampaignName('');
    setDescription('');
    setAdvertiserId('');
    setBannerCreativeId('');
    setPreviewImageUrl('');
    setDetectedDims(null);
    setRecommendedFormat(null);
    setAdFormat('SQUARE');
    setDisplayPlatform('BOTH');
    setSelectedPlacements(['HOME_TOP', 'HOME_MIDDLE', 'RASI_PALAN_PAGE', 'CALENDAR_PAGE', 'PANCHANGAM_PAGE']);
    setStartDateIst(todayIst);
    setEndDateIst(shiftIstDate(todayIst, 30));
    setCtaType('VISIT_WEBSITE');
    setCtaDestination('https://vaishyutamilcalendar.in');
    setStatus('ACTIVE');
    setPriority(50);
  };

  const handleSave = async (publishNow: boolean) => {
    if (!campaignName.trim()) {
      setFeedback({ kind: 'err', text: 'Please enter Advertisement Title.' });
      return;
    }
    if (!bannerCreativeId) {
      setFeedback({ kind: 'err', text: 'Please upload or select an Advertisement Image first.' });
      return;
    }
    if (selectedPlacements.length === 0) {
      setFeedback({ kind: 'err', text: 'Please select at least one Display Placement.' });
      return;
    }
    const targetStatus: VaishyuAdStatus = publishNow ? 'ACTIVE' : status;
    setSaving(true);
    setFeedback(null);
    try {
      if (editingId) {
        await MithraApi.adminAdsUpdateCampaign(editingId, {
          campaignName: campaignName.trim(),
          description: description.trim(),
          bannerCreativeId,
          adFormat,
          startDateIst,
          endDateIst,
          displayPlatform,
          selectedPlacements,
          ctaType,
          ctaDestination: ctaDestination.trim() || 'https://vaishyutamilcalendar.in',
          priority,
          status: targetStatus,
        });
        setFeedback({
          kind: 'ok',
          text: `Advertisement updated (${targetStatus}) — live immediately on ${displayPlatform === 'BOTH' ? 'Website & Android App' : displayPlatform}!`,
        });
      } else {
        await MithraApi.adminAdsCreateCampaign({
          campaignName: campaignName.trim(),
          advertiserId: advertiserId || undefined,
          description: description.trim(),
          bannerCreativeId,
          adFormat,
          startDateIst,
          endDateIst,
          displayPlatform,
          selectedPlacements,
          ctaType,
          ctaDestination: ctaDestination.trim() || 'https://vaishyutamilcalendar.in',
          priority,
          status: targetStatus,
        });
        setFeedback({
          kind: 'ok',
          text: publishNow
            ? `Advertisement "${campaignName.trim()}" PUBLISHED LIVE to Website & Android App!`
            : `Advertisement saved with status ${targetStatus}.`,
        });
      }
      resetForm();
      await loadAll();
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to save advertisement.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleEditRow = (c: Record<string, unknown>) => {
    setEditingId(String(c.id));
    setCampaignName(String(c.campaign_name ?? ''));
    setDescription(String(c.description ?? ''));
    setAdvertiserId(String(c.advertiser_id ?? ''));
    setBannerCreativeId(String(c.banner_creative_id ?? ''));
    setPreviewImageUrl(resolveAdImageUrl(String(c.banner_url ?? '')));
    setAdFormat((String(c.ad_format ?? 'SQUARE') as VaishyuAdFormat));
    setDisplayPlatform((String(c.display_platform ?? 'BOTH') as 'BOTH' | 'WEBSITE' | 'ANDROID_APP'));
    setSelectedPlacements(Array.isArray(c.selected_placements) ? c.selected_placements.map(String) : ['HOME_TOP']);
    setStartDateIst(String(c.start_date_ist ?? todayIst).slice(0, 10));
    setEndDateIst(String(c.end_date_ist ?? shiftIstDate(todayIst, 30)).slice(0, 10));
    setCtaType((String(c.cta_type ?? 'VISIT_WEBSITE') as typeof ctaType));
    setCtaDestination(String(c.cta_destination ?? 'https://vaishyutamilcalendar.in'));
    setStatus((String(c.status ?? 'ACTIVE') as VaishyuAdStatus));
    setPriority(Number(c.priority ?? 50));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAction = async (
    id: string,
    action: 'publish' | 'activate' | 'pause' | 'reject' | 'expire'
  ) => {
    setFeedback(null);
    try {
      await MithraApi.adminAdsCampaignAction(id, action);
      setFeedback({ kind: 'ok', text: `Advertisement status updated (${action.toUpperCase()}).` });
      await loadAll();
    } catch (err) {
      setFeedback({ kind: 'err', text: err instanceof Error ? err.message : 'Status update failed.' });
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this advertisement permanently?')) return;
    setFeedback(null);
    try {
      await MithraApi.adminAdsDeleteCampaign(id);
      setFeedback({ kind: 'ok', text: 'Advertisement deleted.' });
      await loadAll();
    } catch (err) {
      setFeedback({ kind: 'err', text: err instanceof Error ? err.message : 'Delete failed.' });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionTitle
          title="VAISHYU ADS MANAGER — Add, Edit & Publish Advertisements"
          subtitle="Single Database for Website & Android App · Universal 1080×1080 Square + Responsive Banners · Instant Live Publishing"
        />
        <MithraButton variant="outline" size="sm" onClick={() => void loadAll()} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </MithraButton>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold ${
            feedback.kind === 'ok'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-red-300 bg-red-50 text-red-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 text-xs">
        {/* LEFT: Add / Edit Advertisement Form */}
        <MithraCard ornate className="p-5 lg:col-span-7 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-sm font-bold text-[#0F3D2E] flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-[#C59B27]" />
              {editingId ? 'Edit Advertisement' : 'Add New Advertisement'}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-[11px] font-bold text-[#991B1B] underline"
              >
                Cancel Edit
              </button>
            )}
          </div>

          {/* 1. Image Upload + Auto Dimension & Format Detection */}
          <div className="rounded-xl border border-dashed border-[#C59B27] bg-[#FDFBF4] p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="font-bold text-[#0F3D2E] flex items-center gap-1.5">
                <Upload className="h-4 w-4 text-[#C59B27]" /> Upload Ad Image (Default: 1080 × 1080 Square · Max 5 MB)
              </label>
              {detectedDims && (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-900">
                  Detected: {detectedDims.width} × {detectedDims.height} px · Recommended: {recommendedFormat}
                </span>
              )}
            </div>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handleImageFileSelect(e)}
              disabled={uploading}
              className="block w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-[#0F3D2E] file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-[#F6DC84]"
            />
            {creatives.length > 0 && (
              <select
                value={bannerCreativeId}
                onChange={(e) => {
                  const id = e.target.value;
                  setBannerCreativeId(id);
                  const found = creatives.find((cr) => String(cr.id) === id);
                  if (found) {
                    setPreviewImageUrl(resolveAdImageUrl(String(found.public_url ?? '')));
                    const w = Number(found.width_px ?? 1080);
                    const h = Number(found.height_px ?? 1080);
                    setDetectedDims({ width: w, height: h });
                    const fmt = (String(found.ad_format ?? detectAdFormatFromDimensions(w, h)) as VaishyuAdFormat);
                    setAdFormat(fmt);
                  }
                }}
                className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
              >
                <option value="">— Or choose previously uploaded banner ({creatives.length}) —</option>
                {creatives.map((cr) => (
                  <option key={String(cr.id)} value={String(cr.id)}>
                    {String(cr.title)} ({String(cr.width_px)}×{String(cr.height_px)} · {String(cr.ad_format ?? 'SQUARE')})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* 2. Title, Description & Advertiser */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-[#0F3D2E]">Advertisement Title *</label>
              <input
                value={campaignName}
                onChange={(e) => setCampaignName(e.target.value)}
                placeholder="e.g. Pongal Silk Offer 2027"
                className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#0F3D2E]">Advertiser</label>
              <select
                value={advertiserId}
                onChange={(e) => setAdvertiserId(e.target.value)}
                className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
              >
                <option value="">Vaishyu Ads Direct (Default)</option>
                {advertisers.map((a) => (
                  <option key={String(a.id)} value={String(a.id)}>
                    {String(a.business_name)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short Tamil / English caption (optional)"
            className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
          />

          {/* 3. Ad Format, Platform & Status */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-semibold text-[#0F3D2E]">Ad Format</label>
              <select
                value={adFormat}
                onChange={(e) => setAdFormat(e.target.value as VaishyuAdFormat)}
                className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
              >
                {VAISHYU_AD_FORMAT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#0F3D2E]">Platform</label>
              <select
                value={displayPlatform}
                onChange={(e) => setDisplayPlatform(e.target.value as 'BOTH' | 'WEBSITE' | 'ANDROID_APP')}
                className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
              >
                <option value="BOTH">All Platforms (Website + Android App)</option>
                <option value="WEBSITE">Website Only</option>
                <option value="ANDROID_APP">Android App Only</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#0F3D2E]">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as VaishyuAdStatus)}
                className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
              >
                {VAISHYU_AD_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 4. Schedule Dates (IST) & CTA */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div>
              <label className="mb-1 block font-semibold text-[#0F3D2E]">Start Date (IST)</label>
              <input
                type="date"
                value={startDateIst}
                onChange={(e) => setStartDateIst(e.target.value)}
                className="w-full rounded-xl border border-[#DED6C1] bg-white px-2.5 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#0F3D2E]">End Date (IST)</label>
              <input
                type="date"
                value={endDateIst}
                onChange={(e) => setEndDateIst(e.target.value)}
                className="w-full rounded-xl border border-[#DED6C1] bg-white px-2.5 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#0F3D2E]">CTA Button</label>
              <select
                value={ctaType}
                onChange={(e) => setCtaType(e.target.value as typeof ctaType)}
                className="w-full rounded-xl border border-[#DED6C1] bg-white px-2.5 py-2"
              >
                <option value="VISIT_WEBSITE">Visit Website</option>
                <option value="WHATSAPP_ENQUIRY">WhatsApp Enquiry</option>
                <option value="CALL_NOW">Call Now</option>
                <option value="GET_DIRECTIONS">Get Directions</option>
                <option value="CUSTOM_URL">Custom URL</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#0F3D2E]">Priority (1–100)</label>
              <input
                type="number"
                min={1}
                max={100}
                value={priority}
                onChange={(e) => setPriority(Number(e.target.value) || 50)}
                className="w-full rounded-xl border border-[#DED6C1] bg-white px-2.5 py-2"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-[#0F3D2E]">Destination URL / Phone / WhatsApp Number</label>
            <input
              value={ctaDestination}
              onChange={(e) => setCtaDestination(e.target.value)}
              placeholder="https://example.com or +919876543210"
              className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
            />
          </div>

          {/* 5. Multi-Placement Selection */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="font-semibold text-[#0F3D2E]">
                Display Placements ({selectedPlacements.length} selected)
              </label>
              <button
                type="button"
                onClick={() => setSelectedPlacements(VAISHYU_PLACEMENTS.map((p) => p.key))}
                className="text-[11px] font-bold text-[#0F3D2E] underline"
              >
                Select All
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {VAISHYU_PLACEMENTS.map((pl) => {
                const checked = selectedPlacements.includes(pl.key);
                return (
                  <label
                    key={pl.key}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                      checked
                        ? 'border-[#0F3D2E] bg-[#E6F2ED] text-[#0F3D2E]'
                        : 'border-[#E6DEC8] bg-white text-[#5C665E]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePlacement(pl.key)}
                      className="accent-[#0F3D2E]"
                    />
                    <span className="truncate">{pl.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Submit Buttons */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <MithraButton
              variant="outline"
              disabled={saving || uploading}
              onClick={() => void handleSave(false)}
            >
              <Plus className="h-3.5 w-3.5" /> {saving ? 'Saving...' : editingId ? 'Update Ad' : 'Save Ad'}
            </MithraButton>
            <MithraButton
              variant="gold"
              disabled={saving || uploading}
              onClick={() => void handleSave(true)}
            >
              <Send className="h-3.5 w-3.5" /> {saving ? 'Publishing...' : 'Publish Live Now'}
            </MithraButton>
          </div>
        </MithraCard>

        {/* RIGHT: Live 4-Mode Preview Before Publish */}
        <MithraCard className="p-5 lg:col-span-5 space-y-3.5">
          <h3 className="font-serif text-sm font-bold text-[#0F3D2E] flex items-center gap-2">
            <Eye className="h-4 w-4 text-[#C59B27]" /> Live Ad Preview (Before Publish)
          </h3>

          <div className="grid grid-cols-4 gap-1.5 text-[11px]">
            {(
              [
                ['SQUARE', 'Square', Square],
                ['DESKTOP', 'Desktop', Monitor],
                ['MOBILE', 'Mobile', Smartphone],
                ['BANNER', 'Banner', LayoutGrid],
              ] as const
            ).map(([k, lbl, Icon]) => (
              <button
                key={k}
                type="button"
                onClick={() => setPreviewMode(k)}
                className={`flex items-center justify-center gap-1 rounded-xl border px-2 py-1.5 font-bold ${
                  previewMode === k
                    ? 'border-[#0F3D2E] bg-[#0F3D2E] text-[#F6DC84]'
                    : 'border-[#DED6C1] bg-white text-[#0F3D2E]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {lbl}
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-[#C59B27]/50 bg-[#FDFBF4] p-3">
            <div className="mb-2 flex items-center justify-between text-[10px]">
              <span className="rounded bg-[#FEF3C7] px-1.5 py-0.5 font-bold text-[#7A5B0B]">விளம்பரம்</span>
              <span className="font-semibold text-[#5C665E]">{adFormat} · {displayPlatform}</span>
            </div>

            {previewImageUrl ? (
              <div
                className={`mx-auto flex items-center justify-center overflow-hidden rounded-xl bg-white border border-[#E6DEC8] ${
                  previewMode === 'SQUARE'
                    ? 'aspect-square max-w-[280px] w-full'
                    : previewMode === 'MOBILE'
                      ? 'max-w-[300px] w-full max-h-[300px]'
                      : previewMode === 'BANNER'
                        ? 'w-full h-[100px]'
                        : 'w-full max-h-[220px]'
                }`}
              >
                <img
                  src={previewImageUrl}
                  alt="Ad Preview"
                  className="h-full w-full object-contain"
                />
              </div>
            ) : (
              <div className="flex aspect-square max-h-[220px] w-full flex-col items-center justify-center rounded-xl border border-dashed border-[#DED6C1] bg-white text-[#5C665E]">
                <ImageIcon className="h-8 w-8 text-[#C59B27]" />
                <span className="mt-2 text-xs font-semibold">Upload a 1080×1080 or Banner image to preview</span>
              </div>
            )}

            <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 border border-[#E6DEC8]">
              <div className="min-w-0">
                <div className="truncate font-bold text-[#0F3D2E]">
                  {campaignName || 'Advertisement Title'}
                </div>
                {description && <div className="truncate text-[10.5px] text-[#5C665E]">{description}</div>}
              </div>
              <span className="shrink-0 rounded-lg bg-[#0F3D2E] px-2.5 py-1 text-[10.5px] font-bold text-[#F6DC84]">
                {ctaType === 'WHATSAPP_ENQUIRY' ? 'WhatsApp' : ctaType === 'CALL_NOW' ? 'Call Now' : 'View'}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-[#E6DEC8] bg-white p-3 text-[11px] text-[#5C665E] space-y-1">
            <div className="font-bold text-[#0F3D2E]">Supported Responsive Formats:</div>
            <div>• Universal Default: <b>1080 × 1080 px (1:1 Square)</b></div>
            <div>• Desktop Website: <b>1920×120, 728×90, 300×250</b></div>
            <div>• Android Mobile App: <b>1080×1080, 300×250, 320×100, 320×50</b></div>
          </div>
        </MithraCard>
      </div>

      {/* Live Campaigns Table */}
      <MithraCard className="p-4 text-xs">
        <h3 className="mb-3 font-serif text-sm font-bold text-[#0F3D2E]">
          Published & Draft Advertisements ({campaigns.length})
        </h3>
        {campaigns.length === 0 ? (
          <p className="py-10 text-center text-[#5C665E]">
            No advertisements published yet. Upload a 1080×1080 image above and click <b>Publish Live Now</b>!
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4] text-[#0F3D2E]">
                <tr>
                  <th className="p-2.5">Preview & Title</th>
                  <th className="p-2.5">Format & Platform</th>
                  <th className="p-2.5">Placements</th>
                  <th className="p-2.5">Dates (IST)</th>
                  <th className="p-2.5">Stats</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E9D6]">
                {campaigns.map((c) => {
                  const id = String(c.id);
                  const st = String(c.status ?? 'DRAFT');
                  const isLive = st === 'ACTIVE' || st === 'PUBLISHED';
                  const placements = Array.isArray(c.selected_placements) ? c.selected_placements.map(String) : [];
                  return (
                    <tr key={id}>
                      <td className="p-2.5">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={resolveAdImageUrl(String(c.banner_url ?? ''))}
                            alt={String(c.campaign_name ?? '')}
                            className="h-12 w-12 shrink-0 rounded-lg border border-[#E6DEC8] bg-[#FDFBF4] object-contain"
                          />
                          <div>
                            <div className="font-bold text-[#0F3D2E]">{String(c.campaign_name ?? '')}</div>
                            <div className="text-[10px] text-[#5C665E]">
                              {String(c.business_name ?? '')} · {String(c.width_px ?? '')}×{String(c.height_px ?? '')}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-2.5">
                        <div className="font-semibold text-[#0F3D2E]">{String(c.ad_format ?? 'SQUARE')}</div>
                        <div className="text-[10px] text-[#5C665E] flex items-center gap-1">
                          <Globe className="h-3 w-3" /> {String(c.display_platform ?? 'BOTH')}
                        </div>
                      </td>
                      <td className="p-2.5 max-w-[180px]">
                        <div className="text-[10.5px] text-[#5C665E]">{placements.slice(0, 3).join(', ')}{placements.length > 3 ? ` +${placements.length - 3}` : ''}</div>
                      </td>
                      <td className="p-2.5 tabular-nums text-[11px]">
                        {String(c.start_date_ist ?? '').slice(0, 10)} → {String(c.end_date_ist ?? '').slice(0, 10)}
                      </td>
                      <td className="p-2.5 tabular-nums text-[11px]">
                        <div>Imp: <b>{Number(c.total_impressions ?? 0)}</b></div>
                        <div>Clk: <b>{Number(c.total_clicks ?? 0)}</b></div>
                      </td>
                      <td className="p-2.5">
                        <PillBadge tone={statusTone(st)}>{st}</PillBadge>
                      </td>
                      <td className="p-2.5 text-right whitespace-nowrap space-x-1">
                        {!isLive ? (
                          <button
                            type="button"
                            onClick={() => void handleAction(id, 'activate')}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0F3D2E] px-2 py-1 text-[10.5px] font-bold text-[#F6DC84]"
                          >
                            <CheckCircle2 className="h-3 w-3" /> Activate
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleAction(id, 'pause')}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[10.5px] font-bold text-amber-900"
                          >
                            <PauseCircle className="h-3 w-3" /> Pause
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleEditRow(c)}
                          className="inline-flex items-center rounded-lg border border-[#DED6C1] px-2 py-1 text-[#0F3D2E]"
                          title="Edit"
                        >
                          <Edit3 className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(id)}
                          className="inline-flex items-center rounded-lg border border-red-200 px-2 py-1 text-red-700"
                          title="Delete"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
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
// 3. LIVE ADVERTISERS DIRECTORY — VAISHYU ADS MANAGER
// ============================================================================
export function VaishyuLiveAdsAdvertisers() {
  const [advertisers, setAdvertisers] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [businessName, setBusinessName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [businessCategory, setBusinessCategory] = useState('Local Business');
  const [mobileNumber, setMobileNumber] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [district, setDistrict] = useState('Coimbatore');
  const [cityTown, setCityTown] = useState('Pollachi');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await MithraApi.adminAdsGetAdvertisers();
      setAdvertisers(list ?? []);
    } catch (err) {
      setFeedback({ kind: 'err', text: err instanceof Error ? err.message : 'Unable to load advertisers.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName.trim() || !contactPerson.trim() || !mobileNumber.trim()) {
      setFeedback({ kind: 'err', text: 'Business Name, Contact Person, and Mobile Number are required.' });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await MithraApi.adminAdsCreateAdvertiser({
        businessName: businessName.trim(),
        contactPerson: contactPerson.trim(),
        businessCategory: businessCategory.trim() || 'Local Business',
        mobileNumber: mobileNumber.trim(),
        whatsappNumber: whatsappNumber.trim() || mobileNumber.trim(),
        state: 'Tamil Nadu',
        district: district.trim() || 'Coimbatore',
        cityTown: cityTown.trim() || 'Pollachi',
      });
      setBusinessName('');
      setContactPerson('');
      setMobileNumber('');
      setWhatsappNumber('');
      setFeedback({ kind: 'ok', text: 'Advertiser added to PostgreSQL database.' });
      await load();
    } catch (err) {
      setFeedback({ kind: 'err', text: err instanceof Error ? err.message : 'Failed to create advertiser.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionTitle
          title="VAISHYU ADS MANAGER — Local Business Advertisers"
          subtitle="Live PostgreSQL Advertiser Directory for Website & Android App campaigns"
        />
        <MithraButton variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </MithraButton>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold ${
            feedback.kind === 'ok'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-red-300 bg-red-50 text-red-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <MithraCard ornate className="p-4 text-xs">
        <h3 className="mb-3 font-serif text-sm font-bold text-[#0F3D2E]">Add New Advertiser</h3>
        <form onSubmit={(e) => void handleAdd(e)} className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          <input
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            placeholder="Business Name *"
            className="rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
          />
          <input
            value={contactPerson}
            onChange={(e) => setContactPerson(e.target.value)}
            placeholder="Contact Person *"
            className="rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
          />
          <input
            value={businessCategory}
            onChange={(e) => setBusinessCategory(e.target.value)}
            placeholder="Category (e.g. Jewellery)"
            className="rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
          />
          <input
            value={mobileNumber}
            onChange={(e) => setMobileNumber(e.target.value)}
            placeholder="Mobile Number *"
            className="rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
          />
          <input
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            placeholder="District"
            className="rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
          />
          <MithraButton type="submit" variant="primary" size="sm" disabled={saving}>
            <Plus className="h-3.5 w-3.5" /> {saving ? 'Adding...' : 'Add Advertiser'}
          </MithraButton>
        </form>
      </MithraCard>

      <MithraCard className="p-4 text-xs">
        <h3 className="mb-3 font-serif text-sm font-bold text-[#0F3D2E]">
          Active Advertisers ({advertisers.length})
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4] text-[#0F3D2E]">
              <tr>
                <th className="p-2.5">Business Name</th>
                <th className="p-2.5">Category</th>
                <th className="p-2.5">Contact & Phone</th>
                <th className="p-2.5">Location</th>
                <th className="p-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E9D6]">
              {advertisers.map((a) => (
                <tr key={String(a.id)}>
                  <td className="p-2.5 font-bold text-[#0F3D2E]">{String(a.business_name ?? '')}</td>
                  <td className="p-2.5">{String(a.business_category ?? '')}</td>
                  <td className="p-2.5">{String(a.contact_person ?? '')} · {String(a.mobile_number ?? '')}</td>
                  <td className="p-2.5">{String(a.city_town ?? '')}, {String(a.district ?? '')}</td>
                  <td className="p-2.5">
                    <PillBadge tone={String(a.status) === 'ACTIVE' ? 'green' : 'neutral'}>
                      {String(a.status ?? 'ACTIVE')}
                    </PillBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </MithraCard>
    </div>
  );
}

// ============================================================================
// 4. LIVE PLACEMENTS OVERVIEW — VAISHYU ADS MANAGER
// ============================================================================
export function VaishyuLiveAdsPlacements() {
  const [placements, setPlacements] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await MithraApi.adminAdsGetPlacements();
      setPlacements(list ?? []);
    } catch {
      setPlacements([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const rows =
    placements.length > 0
      ? placements
      : VAISHYU_PLACEMENTS.map((p) => ({
          placement_key: p.key,
          placement_name: p.label,
          platform: p.platform,
          supported_dimensions: p.sizes,
          is_active: true,
        }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionTitle
          title="VAISHYU ADS MANAGER — Ad Placement Management"
          subtitle="Unified Responsive Placements for Website & Android App · Universal 1080×1080 Square + Multi-Size Banners"
        />
        <MithraButton variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </MithraButton>
      </div>

      <MithraCard className="p-4 text-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4] text-[#0F3D2E]">
              <tr>
                <th className="p-2.5">Placement Key</th>
                <th className="p-2.5">Display Zone</th>
                <th className="p-2.5">Platform</th>
                <th className="p-2.5">Supported Dimensions</th>
                <th className="p-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E9D6]">
              {rows.map((r) => (
                <tr key={String(r.placement_key)}>
                  <td className="p-2.5 font-mono text-[11px] font-bold text-[#0F3D2E]">
                    {String(r.placement_key)}
                  </td>
                  <td className="p-2.5 font-semibold">{String(r.placement_name)}</td>
                  <td className="p-2.5">{String(r.platform ?? 'ALL')}</td>
                  <td className="p-2.5 text-[#5C665E]">{String(r.supported_dimensions ?? '1080×1080')}</td>
                  <td className="p-2.5">
                    <PillBadge tone={r.is_active === false ? 'neutral' : 'green'}>
                      {r.is_active === false ? 'INACTIVE' : 'ACTIVE'}
                    </PillBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </MithraCard>
    </div>
  );
}

// ============================================================================
// 5. LIVE ADVERTISEMENT REPORTS — VAISHYU ADS MANAGER
// ============================================================================
export function VaishyuLiveAdsReports() {
  const [campaigns, setCampaigns] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await MithraApi.adminAdsGetCampaigns();
      setCampaigns(list ?? []);
    } catch {
      setCampaigns([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const totalImp = campaigns.reduce((acc, c) => acc + Number(c.total_impressions ?? 0), 0);
  const totalClk = campaigns.reduce((acc, c) => acc + Number(c.total_clicks ?? 0), 0);
  const overallCtr = totalImp > 0 ? ((totalClk / totalImp) * 100).toFixed(2) : '0.00';

  const handleExportCsv = () => {
    const headers = ['Campaign', 'Advertiser', 'Format', 'Platform', 'Status', 'Start IST', 'End IST', 'Impressions', 'Clicks', 'CTR %'];
    const lines = [
      headers.join(','),
      ...campaigns.map((c) => {
        const imp = Number(c.total_impressions ?? 0);
        const clk = Number(c.total_clicks ?? 0);
        const ctr = imp > 0 ? ((clk / imp) * 100).toFixed(2) : '0.00';
        return [
          c.campaign_name,
          c.business_name,
          c.ad_format ?? 'SQUARE',
          c.display_platform ?? 'BOTH',
          c.status,
          String(c.start_date_ist ?? '').slice(0, 10),
          String(c.end_date_ist ?? '').slice(0, 10),
          imp,
          clk,
          `${ctr}%`,
        ]
          .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
          .join(',');
      }),
    ];
    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vaishyu-ads-report-${getTodayIst()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionTitle
          title="VAISHYU ADS MANAGER — Advertisement Reports"
          subtitle={`Live PostgreSQL Performance Metrics · Impressions, Clicks & CTR (${getTodayIst()} IST)`}
        />
        <div className="flex gap-2">
          <MithraButton variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </MithraButton>
          <MithraButton variant="primary" size="sm" onClick={handleExportCsv}>
            Export CSV
          </MithraButton>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
        <MithraCard ornate className="p-4">
          <div className="text-[11px] font-semibold text-[#5C665E]">Total Impressions</div>
          <div className="mt-1 font-serif text-2xl font-extrabold text-[#0F3D2E] tabular-nums">
            {totalImp.toLocaleString('en-IN')}
          </div>
        </MithraCard>
        <MithraCard ornate className="p-4">
          <div className="text-[11px] font-semibold text-[#5C665E]">Total Clicks</div>
          <div className="mt-1 font-serif text-2xl font-extrabold text-[#0F3D2E] tabular-nums">
            {totalClk.toLocaleString('en-IN')}
          </div>
        </MithraCard>
        <MithraCard ornate className="p-4">
          <div className="text-[11px] font-semibold text-[#5C665E]">Overall CTR</div>
          <div className="mt-1 font-serif text-2xl font-extrabold text-[#0F3D2E] tabular-nums">
            {overallCtr}%
          </div>
        </MithraCard>
      </div>

      <MithraCard className="p-4 text-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4] text-[#0F3D2E]">
              <tr>
                <th className="p-2.5">Advertisement</th>
                <th className="p-2.5">Format & Platform</th>
                <th className="p-2.5">Schedule (IST)</th>
                <th className="p-2.5">Impressions</th>
                <th className="p-2.5">Clicks</th>
                <th className="p-2.5">CTR</th>
                <th className="p-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E9D6]">
              {campaigns.map((c) => {
                const imp = Number(c.total_impressions ?? 0);
                const clk = Number(c.total_clicks ?? 0);
                const ctr = imp > 0 ? ((clk / imp) * 100).toFixed(2) : '0.00';
                return (
                  <tr key={String(c.id)}>
                    <td className="p-2.5">
                      <div className="font-bold text-[#0F3D2E]">{String(c.campaign_name ?? '')}</div>
                      <div className="text-[10px] text-[#5C665E]">{String(c.business_name ?? '')}</div>
                    </td>
                    <td className="p-2.5">
                      {String(c.ad_format ?? 'SQUARE')} · {String(c.display_platform ?? 'BOTH')}
                    </td>
                    <td className="p-2.5 tabular-nums">
                      {String(c.start_date_ist ?? '').slice(0, 10)} → {String(c.end_date_ist ?? '').slice(0, 10)}
                    </td>
                    <td className="p-2.5 font-bold tabular-nums">{imp.toLocaleString('en-IN')}</td>
                    <td className="p-2.5 font-bold tabular-nums">{clk.toLocaleString('en-IN')}</td>
                    <td className="p-2.5 tabular-nums">{ctr}%</td>
                    <td className="p-2.5">
                      <PillBadge tone={statusTone(String(c.status ?? 'DRAFT'))}>
                        {String(c.status ?? 'DRAFT')}
                      </PillBadge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </MithraCard>
    </div>
  );
}
