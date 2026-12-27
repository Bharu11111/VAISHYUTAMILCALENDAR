import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BarChart3,
  CheckCircle2,
  ExternalLink,
  Eye,
  ImagePlus,
  LayoutGrid,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { MithraApi, resolveApiBaseUrl } from '@mithra/api-client';
import { MithraButton, MithraCard, PillBadge } from '@mithra/ui';
import { useAdminStore } from '../store/useAdminStore';

type ActionType = 'EXTERNAL_URL' | 'PLAY_STORE' | 'APP_LINK' | 'INTERNAL_ROUTE';

interface InternalRouteOption {
  path: string;
  labelTa: string;
  labelEn: string;
}

const DEFAULT_PUBLIC_INTERNAL_ROUTES: InternalRouteOption[] = [
  { path: '/premium/biodata', labelTa: 'திருமண பயோடேட்டா (Biodata PDF)', labelEn: 'Matrimonial Biodata Studio' },
  { path: '/calendar', labelTa: 'தமிழ் காலண்டர்', labelEn: 'Monthly Tamil Calendar' },
  { path: '/panchangam', labelTa: 'இன்றைய பஞ்சாங்கம்', labelEn: 'Daily Panchangam' },
  { path: '/horoscope', labelTa: 'ராசி பலன்கள்', labelEn: 'Rasi Palan (12 Signs)' },
  { path: '/nakshatra', labelTa: 'நட்சத்திர பலன்கள்', labelEn: 'Nakshatra Palan (27 Stars)' },
  { path: '/muhurtham', labelTa: 'சுப முகூர்த்தம்', labelEn: 'Subha Muhurtham Dates' },
  { path: '/festivals', labelTa: 'பண்டிகைகள்', labelEn: 'Tamil Festivals' },
  { path: '/vratham', labelTa: 'விரத நாட்கள்', labelEn: 'Vratham & Fasting Days' },
  { path: '/gochara', labelTa: 'கோச்சார பலன்', labelEn: 'Gochara Planetary Transits' },
  { path: '/astrologers', labelTa: 'ஜோதிடர்கள்', labelEn: 'Astrologers Directory' },
  { path: '/services', labelTa: 'ஜோதிட கணக்குகள்', labelEn: 'Astrology Tools & Jathagam' },
  { path: '/temples', labelTa: 'கோவில்கள்', labelEn: 'Tamil Temples Guide' },
  { path: '/premium', labelTa: 'பிரீமியம் சேவைகள்', labelEn: 'Premium Services Hub' },
  { path: '/premium/daily-horoscope', labelTa: 'தினசரி சிறப்பு ஜோதிடம்', labelEn: 'Personalized Daily Horoscope' },
  { path: '/holidays', labelTa: 'விடுமுறை நாட்கள்', labelEn: 'Government Holidays' },
];

interface AdminHomeServiceCard {
  id: string;
  slug: string;
  titleTa: string;
  titleEn: string;
  descriptionTa: string;
  descriptionEn: string;
  buttonTextTa: string;
  buttonTextEn: string;
  destinationUrl: string | null;
  actionType: ActionType;
  iconKey: string;
  imageMediaId: string | null;
  imageUrl: string | null;
  displayOrder: number;
  isEnabled: boolean;
  comingSoon: boolean;
  updatedAt?: string;
}

interface ClickMetricPair {
  totalClicks: number;
  uniqueAnonymousSessions: number;
}

interface AnalyticsPayload {
  timezone: string;
  referenceDateIst: string;
  platform: string;
  metricNote: string;
  summary: {
    today: ClickMetricPair;
    yesterday: ClickMetricPair;
    last7Days: ClickMetricPair;
    thisMonth: ClickMetricPair;
    total: ClickMetricPair;
    customRange?: ClickMetricPair & { fromDate: string; toDate: string };
  };
  perService: Array<{
    serviceId: string;
    slug: string;
    titleTa: string;
    titleEn: string;
    isEnabled: boolean;
    comingSoon: boolean;
    displayOrder: number;
    today: ClickMetricPair;
    yesterday: ClickMetricPair;
    last7Days: ClickMetricPair;
    thisMonth: ClickMetricPair;
    total: ClickMetricPair;
    customRange: ClickMetricPair;
  }>;
}

interface CardFormState {
  id: string | null;
  slug: string;
  titleTa: string;
  titleEn: string;
  descriptionTa: string;
  descriptionEn: string;
  buttonTextTa: string;
  buttonTextEn: string;
  destinationUrl: string;
  actionType: ActionType;
  iconKey: string;
  imageMediaId: string | null;
  imageUrl: string | null;
  displayOrder: number;
  isEnabled: boolean;
  comingSoon: boolean;
}

function emptyForm(nextOrder: number): CardFormState {
  return {
    id: null,
    slug: '',
    titleTa: '',
    titleEn: '',
    descriptionTa: '',
    descriptionEn: '',
    buttonTextTa: 'மேலும் அறிய',
    buttonTextEn: 'Learn More',
    destinationUrl: '',
    actionType: 'EXTERNAL_URL',
    iconKey: 'custom',
    imageMediaId: null,
    imageUrl: null,
    displayOrder: nextOrder,
    isEnabled: true,
    comingSoon: false,
  };
}

function resolveImgPreview(url: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('/api/')) return `${resolveApiBaseUrl()}${url}`;
  return url;
}

export function HomePageServicesAdminPage() {
  const { currentStaffId, hasPermission, showToast } = useAdminStore();
  const canEdit = hasPermission('settings', 'edit');

  const [cards, setCards] = useState<AdminHomeServiceCard[]>([]);
  const [internalRoutes, setInternalRoutes] = useState<InternalRouteOption[]>(DEFAULT_PUBLIC_INTERNAL_ROUTES);
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [platformFilter, setPlatformFilter] = useState<'ALL' | 'WEBSITE' | 'ANDROID_APP'>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [editing, setEditing] = useState<CardFormState | null>(null);
  const [previewLang, setPreviewLang] = useState<'ta' | 'en'>('ta');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [svcRes, anaRes] = await Promise.all([
        MithraApi.getAdminHomeServices(currentStaffId),
        MithraApi.getAdminHomeServiceAnalytics(currentStaffId, {
          platform: platformFilter,
          fromDate: fromDate && toDate ? fromDate : undefined,
          toDate: fromDate && toDate ? toDate : undefined,
        }),
      ]);
      setCards((svcRes.items ?? []) as unknown as AdminHomeServiceCard[]);
      if (Array.isArray(svcRes.internalRoutes) && svcRes.internalRoutes.length > 0) {
        setInternalRoutes(svcRes.internalRoutes);
      }
      setAnalytics(anaRes as unknown as AnalyticsPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Home Page Services');
    } finally {
      setLoading(false);
    }
  }, [currentStaffId, platformFilter, fromDate, toDate]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openEdit = (card: AdminHomeServiceCard) => {
    setEditing({
      id: card.id,
      slug: card.slug,
      titleTa: card.titleTa,
      titleEn: card.titleEn,
      descriptionTa: card.descriptionTa,
      descriptionEn: card.descriptionEn,
      buttonTextTa: card.buttonTextTa,
      buttonTextEn: card.buttonTextEn,
      destinationUrl: card.destinationUrl ?? '',
      actionType: card.actionType,
      iconKey: card.iconKey,
      imageMediaId: card.imageMediaId,
      imageUrl: card.imageUrl,
      displayOrder: card.displayOrder,
      isEnabled: card.isEnabled,
      comingSoon: card.comingSoon,
    });
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      showToast('Only PNG, JPEG, or WebP images are supported.');
      return;
    }
    if (file.size > 1_572_864) {
      showToast('Image must be 1.5 MB or smaller.');
      return;
    }
    setUploading(true);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });
      const res = await MithraApi.uploadAdminHomeServiceImage(currentStaffId, {
        fileName: file.name,
        mimeType: file.type as 'image/png' | 'image/jpeg' | 'image/webp',
        base64Data,
      });
      setEditing((prev) =>
        prev ? { ...prev, imageMediaId: res.mediaId, imageUrl: res.imageUrl } : prev
      );
      showToast('Card image uploaded cleanly.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !canEdit) return;
    setSaving(true);
    try {
      const payload = {
        slug: editing.slug.trim() || undefined,
        titleTa: editing.titleTa.trim(),
        titleEn: editing.titleEn.trim(),
        descriptionTa: editing.descriptionTa.trim(),
        descriptionEn: editing.descriptionEn.trim(),
        buttonTextTa: editing.buttonTextTa.trim(),
        buttonTextEn: editing.buttonTextEn.trim(),
        destinationUrl: editing.destinationUrl.trim() || null,
        actionType: editing.actionType,
        iconKey: editing.iconKey,
        imageMediaId: editing.imageMediaId,
        imageUrl: editing.imageUrl,
        displayOrder: Number(editing.displayOrder) || 1,
        isEnabled: editing.isEnabled,
        comingSoon: editing.comingSoon,
      };
      if (editing.id) {
        await MithraApi.updateAdminHomeService(currentStaffId, editing.id, payload);
        showToast(`Updated "${editing.titleEn}" — reflected on User Home Page.`);
      } else {
        await MithraApi.createAdminHomeService(currentStaffId, payload);
        showToast(`Created "${editing.titleEn}" — added to Home Page Services.`);
      }
      setEditing(null);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggle = async (card: AdminHomeServiceCard, field: 'isEnabled' | 'comingSoon') => {
    if (!canEdit) return;
    try {
      await MithraApi.updateAdminHomeService(currentStaffId, card.id, {
        [field]: !card[field],
      });
      showToast(`Updated ${card.titleEn}.`);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleMove = async (idx: number, dir: -1 | 1) => {
    if (!canEdit) return;
    const target = idx + dir;
    if (target < 0 || target >= cards.length) return;
    const next = [...cards];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    const orders = next.map((c, i) => ({ id: c.id, displayOrder: i + 1 }));
    try {
      await MithraApi.reorderAdminHomeServices(currentStaffId, orders);
      showToast('Display order updated.');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Reorder failed');
    }
  };

  const handleDelete = async (card: AdminHomeServiceCard) => {
    if (!canEdit) return;
    if (!window.confirm(`Delete service card "${card.titleEn}"?`)) return;
    try {
      await MithraApi.deleteAdminHomeService(currentStaffId, card.id);
      showToast(`Deleted "${card.titleEn}".`);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  return (
    <div className="space-y-5">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-xl font-extrabold text-[#0F3D2E] flex items-center gap-2">
            <LayoutGrid className="h-5 w-5 text-[#C59B27]" />
            Home Page Services (இதர சேவைகள்)
          </h1>
          <p className="text-xs text-[#5C665E]">
            Manage dynamic User Home Page service cards, upload images, configure safe HTTPS/App destinations &amp; view click analytics (IST)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <MithraButton variant="outline" size="sm" onClick={() => void loadAll()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </MithraButton>
          <MithraButton
            size="sm"
            disabled={!canEdit}
            onClick={() => setEditing(emptyForm(cards.length + 1))}
          >
            <Plus className="h-3.5 w-3.5" /> Add Service Card
          </MithraButton>
        </div>
      </div>

      {error && (
        <MithraCard className="border-[#B91C1C]/40 bg-[#FFF5F5] p-4 text-xs font-semibold text-[#991B1B]">
          <AlertTriangle className="mr-1.5 inline h-4 w-4" />
          {error}
        </MithraCard>
      )}

      {/* CLEAR ADMIN WARNING WHEN ENABLED SERVICE CARDS HAVE NO DESTINATION URL CONFIGURED */}
      {(() => {
        const missingLinks = cards.filter((c) => c.isEnabled && !c.comingSoon && !c.destinationUrl);
        if (missingLinks.length === 0) return null;
        return (
          <MithraCard className="border-2 border-[#D97706]/50 bg-[#FFFBEB] p-4 text-xs">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="font-bold text-[#92400E] flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706]" />
                  {missingLinks.length} active Home Page service card(s) do not have a Destination URL configured yet.
                </div>
                <p className="text-[#78350F]">
                  Clicking these cards on the User Website is safely blocked (and not counted in analytics) until you configure a valid HTTPS / Play Store / internal URL or enable Coming Soon mode.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {missingLinks.map((mc) => (
                  <button
                    key={mc.id}
                    type="button"
                    onClick={() => openEdit(mc)}
                    className="rounded-lg border border-[#D97706] bg-white px-2.5 py-1 text-[11px] font-bold text-[#92400E] hover:bg-[#FEF3C7]"
                  >
                    Configure: {mc.titleTa} →
                  </button>
                ))}
              </div>
            </div>
          </MithraCard>
        );
      })()}

      {/* ==================================================================
          CLICK ANALYTICS KPI SUMMARY (Total Clicks vs Unique Anon Sessions)
         ================================================================== */}
      {analytics && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2 rounded-2xl border border-[#E6DEC8] bg-[#FDFBF4] p-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-[#0F3D2E] flex items-center gap-1.5">
                <BarChart3 className="h-4 w-4 text-[#C59B27]" /> Click Analytics (IST)
              </span>
              <select
                value={platformFilter}
                onChange={(e) => setPlatformFilter(e.target.value as 'ALL' | 'WEBSITE' | 'ANDROID_APP')}
                className="rounded-lg border border-[#DED6C1] bg-white px-2.5 py-1 font-semibold text-[#0F3D2E]"
              >
                <option value="ALL">All Platforms</option>
                <option value="WEBSITE">Website</option>
                <option value="ANDROID_APP">Android App</option>
              </select>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                aria-label="From Date"
                className="rounded-lg border border-[#DED6C1] bg-white px-2 py-1"
              />
              <span className="text-[#5C665E]">to</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                aria-label="To Date"
                className="rounded-lg border border-[#DED6C1] bg-white px-2 py-1"
              />
              {(fromDate || toDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setFromDate('');
                    setToDate('');
                  }}
                  className="text-[11px] font-bold text-[#991B1B] hover:underline"
                >
                  Reset
                </button>
              )}
            </div>
            <span className="text-[10.5px] text-[#5C665E]">
              5s duplicate-click protection · Distinct metrics: Total Clicks vs. Unique Anonymous Sessions
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {(
              [
                ['Today', analytics.summary.today],
                ['Yesterday', analytics.summary.yesterday],
                ['Last 7 Days', analytics.summary.last7Days],
                ['This Month', analytics.summary.thisMonth],
                ['Total Clicks', analytics.summary.total],
              ] as const
            ).map(([label, metric]) => (
              <MithraCard key={label} className="p-3.5">
                <div className="text-[11px] font-bold text-[#5C665E]">{label}</div>
                <div className="mt-1 font-serif text-2xl font-extrabold text-[#0F3D2E] tabular-nums">
                  {metric.totalClicks.toLocaleString('en-IN')}
                </div>
                <div className="mt-0.5 text-[10.5px] font-semibold text-[#7A5B0B]">
                  {metric.uniqueAnonymousSessions.toLocaleString('en-IN')} unique anon sessions
                </div>
              </MithraCard>
            ))}
          </div>
        </div>
      )}

      {/* ==================================================================
          EDITOR + LIVE CARD PREVIEW DRAWER
         ================================================================== */}
      {editing && (
        <MithraCard className="border-2 border-[#C59B27] bg-[#FFFDF7] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E6DEC8] pb-3">
            <h2 className="font-serif text-lg font-extrabold text-[#0F3D2E]">
              {editing.id ? `Edit Service Card: ${editing.titleEn}` : 'Add New Home Page Service Card'}
            </h2>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-lg p-1 text-[#5C665E] hover:bg-[#F3EFE2]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={(e) => void handleSave(e)} className="grid grid-cols-1 gap-5 lg:grid-cols-12 text-xs">
            <div className="space-y-3 lg:col-span-8">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-[#0F3D2E]">Tamil Title *</label>
                  <input
                    required
                    value={editing.titleTa}
                    onChange={(e) => setEditing({ ...editing, titleTa: e.target.value })}
                    placeholder="எ.கா. திருமண பயோடேட்டா"
                    className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-[#0F3D2E]">English Title *</label>
                  <input
                    required
                    value={editing.titleEn}
                    onChange={(e) => setEditing({ ...editing, titleEn: e.target.value })}
                    placeholder="e.g. Matrimonial Biodata"
                    className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-[#0F3D2E]">Tamil Description *</label>
                  <textarea
                    required
                    rows={2}
                    value={editing.descriptionTa}
                    onChange={(e) => setEditing({ ...editing, descriptionTa: e.target.value })}
                    className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-[#0F3D2E]">English Description *</label>
                  <textarea
                    required
                    rows={2}
                    value={editing.descriptionEn}
                    onChange={(e) => setEditing({ ...editing, descriptionEn: e.target.value })}
                    className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-bold text-[#0F3D2E]">Button Text (Tamil) *</label>
                  <input
                    required
                    value={editing.buttonTextTa}
                    onChange={(e) => setEditing({ ...editing, buttonTextTa: e.target.value })}
                    className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-[#0F3D2E]">Button Text (English) *</label>
                  <input
                    required
                    value={editing.buttonTextEn}
                    onChange={(e) => setEditing({ ...editing, buttonTextEn: e.target.value })}
                    className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-[#0F3D2E]">Display Order</label>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={editing.displayOrder}
                    onChange={(e) => setEditing({ ...editing, displayOrder: Number(e.target.value) || 1 })}
                    className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-bold text-[#0F3D2E]">Destination Type</label>
                  <select
                    value={editing.actionType}
                    onChange={(e) => {
                      const nextType = e.target.value as ActionType;
                      let nextUrl = editing.destinationUrl;
                      if (nextType === 'INTERNAL_ROUTE') {
                        const validPaths = new Set(internalRoutes.map((r) => r.path));
                        if (!validPaths.has(nextUrl)) {
                          nextUrl =
                            editing.slug === 'matrimonial-biodata' || editing.iconKey === 'biodata'
                              ? '/premium/biodata'
                              : internalRoutes[0]?.path ?? '/premium/biodata';
                        }
                      } else if (nextUrl.startsWith('/')) {
                        nextUrl = '';
                      }
                      setEditing({ ...editing, actionType: nextType, destinationUrl: nextUrl });
                    }}
                    className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                  >
                    <option value="INTERNAL_ROUTE">Internal Page (App Route)</option>
                    <option value="EXTERNAL_URL">External URL (Public Website)</option>
                    <option value="PLAY_STORE">External URL (Android / Play Store)</option>
                    <option value="APP_LINK">External URL (App Deep Link)</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  {editing.actionType === 'INTERNAL_ROUTE' ? (
                    <>
                      <label className="mb-1 block font-bold text-[#0F3D2E]">
                        Internal Page (Verified Public Application Route)
                      </label>
                      <select
                        value={editing.destinationUrl || '/premium/biodata'}
                        onChange={(e) => setEditing({ ...editing, destinationUrl: e.target.value })}
                        className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2 font-semibold text-[#0F3D2E]"
                      >
                        {internalRoutes.map((r) => (
                          <option key={r.path} value={r.path}>
                            {r.labelTa} — {r.labelEn} ({r.path})
                          </option>
                        ))}
                      </select>
                      <p className="mt-1 text-[10.5px] font-medium text-[#15803D]">
                        Navigates directly inside the User Website &amp; Android App (no manual URL needed; Admin routes excluded).
                      </p>
                    </>
                  ) : (
                    <>
                      <label className="mb-1 block font-bold text-[#0F3D2E]">
                        External Destination URL (HTTPS only — Admin URLs blocked)
                      </label>
                      <input
                        value={editing.destinationUrl}
                        onChange={(e) => setEditing({ ...editing, destinationUrl: e.target.value })}
                        placeholder="https://example.com"
                        className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2 font-mono text-[11.5px]"
                      />
                    </>
                  )}
                </div>
              </div>

              {/* Image Upload & Built-in Emblem Selector */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3">
                <div>
                  <label className="mb-1 block font-bold text-[#0F3D2E]">Upload Card Image (PNG / JPEG / WebP, max 1.5MB)</label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#0F3D2E] bg-white px-3 py-1.5 font-bold text-[#0F3D2E] hover:bg-[#EAF3EE]">
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>{uploading ? 'Uploading…' : 'Choose Image'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => void handleImageFile(e)}
                        className="hidden"
                      />
                    </label>
                    {editing.imageUrl && (
                      <button
                        type="button"
                        onClick={() => setEditing({ ...editing, imageMediaId: null, imageUrl: null })}
                        className="text-[11px] font-bold text-[#991B1B] hover:underline"
                      >
                        Remove Image
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-[#0F3D2E]">Default Royal Emblem (when no image)</label>
                  <select
                    value={editing.iconKey}
                    onChange={(e) => setEditing({ ...editing, iconKey: e.target.value })}
                    className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-1.5"
                  >
                    <option value="biodata">Matrimonial Biodata Scroll</option>
                    <option value="matrimony">Tamil Matrimony Rings</option>
                    <option value="astro-eleven">Astro Eleven Star</option>
                    <option value="mithra-ads">Mithra Ads Megaphone</option>
                    <option value="custom">Royal Sparkle</option>
                  </select>
                </div>
              </div>

              {/* Toggles */}
              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-2 font-bold text-[#0F3D2E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editing.isEnabled}
                    onChange={(e) => setEditing({ ...editing, isEnabled: e.target.checked })}
                    className="h-4 w-4 accent-[#0F3D2E]"
                  />
                  Enabled (Visible on Public Home Page)
                </label>
                <label className="flex items-center gap-2 font-bold text-[#7A5B0B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editing.comingSoon}
                    onChange={(e) => setEditing({ ...editing, comingSoon: e.target.checked })}
                    className="h-4 w-4 accent-[#C59B27]"
                  />
                  Coming Soon Mode (Blocks External Redirect)
                </label>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <MithraButton type="submit" size="sm" disabled={saving || uploading}>
                  <Save className="h-3.5 w-3.5" /> {saving ? 'Saving…' : 'Save Service Card'}
                </MithraButton>
                <MithraButton type="button" variant="outline" size="sm" onClick={() => setEditing(null)}>
                  Cancel
                </MithraButton>
              </div>
            </div>

            {/* LIVE CARD PREVIEW */}
            <div className="space-y-2.5 lg:col-span-4">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0F3D2E] flex items-center gap-1.5">
                  <Eye className="h-4 w-4 text-[#C59B27]" /> Live Home Page Preview
                </span>
                <div className="flex gap-1">
                  {(['ta', 'en'] as const).map((l) => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => setPreviewLang(l)}
                      className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold ${
                        previewLang === l ? 'bg-[#0F3D2E] text-[#F6DC84]' : 'bg-[#F0E9D6] text-[#0F3D2E]'
                      }`}
                    >
                      {l === 'ta' ? 'தமிழ்' : 'EN'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border-2 border-[#D4AF37] bg-[#FDF7E7] p-3">
                <div
                  style={{
                    background:
                      'linear-gradient(155deg, #105B3D 0%, #09412A 52%, #05281A 100%)',
                  }}
                  className="relative flex min-h-[196px] flex-col items-center justify-between overflow-hidden rounded-2xl border-2 border-[#D4AF37] px-3.5 pb-3 pt-4 text-center text-[#FFF8E7] shadow-md"
                >
                  {editing.comingSoon && (
                    <span className="absolute right-2 top-2 rounded-full border border-[#FFF0A8] bg-[#D4A536] px-2 py-0.5 text-[9.5px] font-extrabold text-[#05281A]">
                      {previewLang === 'ta' ? 'விரைவில்' : 'Soon'}
                    </span>
                  )}
                  <div className="flex flex-col items-center">
                    <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-2 border-[#F4DA84] bg-[#062B1C] shadow-[0_0_16px_-2px_rgba(244,218,132,0.4)]">
                      {resolveImgPreview(editing.imageUrl) ? (
                        <img
                          src={resolveImgPreview(editing.imageUrl)!}
                          alt="Preview"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Sparkles className="h-7 w-7 text-[#F6DC84]" />
                      )}
                    </div>
                    <div className="mt-2.5 font-serif text-sm font-extrabold text-[#FFF8E7]">
                      {(previewLang === 'ta' ? editing.titleTa : editing.titleEn) || 'Service Title'}
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-[#DDEEE6]">
                      {(previewLang === 'ta' ? editing.descriptionTa : editing.descriptionEn) || 'Service description…'}
                    </p>
                  </div>
                  <div className="mt-3 flex w-full items-center justify-between border-t border-[#D4AF37]/30 pt-2">
                    <span className="text-[11px] font-extrabold text-[#F6DC84]">
                      {editing.comingSoon
                        ? previewLang === 'ta'
                          ? 'விரைவில்'
                          : 'Coming Soon'
                        : (previewLang === 'ta' ? editing.buttonTextTa : editing.buttonTextEn) || 'Open'}
                    </span>
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#F7DF84] to-[#C69322] text-[#05281A]">
                      <ExternalLink className="h-3 w-3" />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </form>
        </MithraCard>
      )}

      {/* ==================================================================
          CONFIGURED SERVICE CARDS LIST (WITH REORDER & QUICK TOGGLES)
         ================================================================== */}
      <MithraCard className="p-4 space-y-3 text-xs">
        <h2 className="font-serif text-base font-bold text-[#0F3D2E]">
          Configured Home Page Service Cards ({cards.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4]">
              <tr>
                <th className="p-2.5">Order</th>
                <th className="p-2.5">Card</th>
                <th className="p-2.5">Button</th>
                <th className="p-2.5">Destination</th>
                <th className="p-2.5">Status</th>
                <th className="p-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E9D6]">
              {cards.map((c, idx) => (
                <tr key={c.id}>
                  <td className="p-2.5">
                    <div className="flex items-center gap-1">
                      <span className="font-bold tabular-nums text-[#0F3D2E]">{c.displayOrder}</span>
                      <button
                        type="button"
                        disabled={!canEdit || idx === 0}
                        onClick={() => void handleMove(idx, -1)}
                        className="rounded p-1 hover:bg-[#F3EFE2] disabled:opacity-30"
                        title="Move Up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={!canEdit || idx === cards.length - 1}
                        onClick={() => void handleMove(idx, 1)}
                        className="rounded p-1 hover:bg-[#F3EFE2] disabled:opacity-30"
                        title="Move Down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                  <td className="p-2.5">
                    <div className="flex items-center gap-2.5">
                      {resolveImgPreview(c.imageUrl) ? (
                        <img
                          src={resolveImgPreview(c.imageUrl)!}
                          alt={c.titleEn}
                          className="h-9 w-9 shrink-0 rounded-lg border border-[#D4AF37] object-cover"
                        />
                      ) : (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#073623] text-[#F4DA84]">
                          <Sparkles className="h-4 w-4" />
                        </div>
                      )}
                      <div>
                        <div className="font-bold text-[#0F3D2E]">{c.titleTa}</div>
                        <div className="text-[11px] text-[#5C665E]">{c.titleEn}</div>
                      </div>
                    </div>
                  </td>
                  <td className="p-2.5 font-semibold text-[#0F3D2E]">{c.buttonTextTa}</td>
                  <td className="p-2.5 max-w-[260px] text-[11px]">
                    {c.destinationUrl ? (
                      c.actionType === 'INTERNAL_ROUTE' ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <PillBadge tone="green">Internal Page</PillBadge>
                          <span className="font-mono font-bold text-[#0F3D2E]">{c.destinationUrl}</span>
                        </div>
                      ) : (
                        <span className="block truncate font-mono text-[#15803D]" title={c.destinationUrl}>
                          {c.destinationUrl}
                        </span>
                      )
                    ) : (
                      <span className="italic text-[#B45309]">Not configured yet</span>
                    )}
                  </td>
                  <td className="p-2.5">
                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => void handleQuickToggle(c, 'isEnabled')}
                        title="Click to toggle visibility"
                      >
                        <PillBadge tone={c.isEnabled ? 'green' : 'red'}>
                          {c.isEnabled ? 'ENABLED' : 'DISABLED'}
                        </PillBadge>
                      </button>
                      {c.comingSoon && (
                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() => void handleQuickToggle(c, 'comingSoon')}
                        >
                          <PillBadge tone="gold">COMING SOON</PillBadge>
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="p-2.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <MithraButton size="sm" variant="outline" onClick={() => openEdit(c)}>
                        Edit
                      </MithraButton>
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => void handleDelete(c)}
                        className="rounded-lg p-1.5 text-[#991B1B] hover:bg-[#FFF5F5] disabled:opacity-40"
                        title="Delete card"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </MithraCard>

      {/* ==================================================================
          PER-SERVICE CLICK ANALYTICS TABLE
         ================================================================== */}
      {analytics && (
        <MithraCard className="p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-base font-bold text-[#0F3D2E] flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-[#15803D]" /> Per-Service Click Breakdown
            </h2>
            <span className="text-[11px] text-[#5C665E]">
              Format: <b>Total Clicks</b> (Unique Anon Sessions)
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4]">
                <tr>
                  <th className="p-2.5">Service</th>
                  <th className="p-2.5 text-right">Today</th>
                  <th className="p-2.5 text-right">Yesterday</th>
                  <th className="p-2.5 text-right">Last 7 Days</th>
                  <th className="p-2.5 text-right">This Month</th>
                  <th className="p-2.5 text-right">Total Clicks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E9D6] tabular-nums">
                {analytics.perService.map((row) => (
                  <tr key={row.serviceId}>
                    <td className="p-2.5">
                      <div className="font-bold text-[#0F3D2E]">{row.titleTa}</div>
                      <div className="text-[10.5px] text-[#5C665E]">{row.titleEn}</div>
                    </td>
                    {(
                      [row.today, row.yesterday, row.last7Days, row.thisMonth, row.total] as const
                    ).map((m, i) => (
                      <td key={i} className="p-2.5 text-right">
                        <span className="font-bold text-[#0F3D2E]">{m.totalClicks}</span>{' '}
                        <span className="text-[10.5px] text-[#7A5B0B]">({m.uniqueAnonymousSessions})</span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </MithraCard>
      )}
    </div>
  );
}
