import type {
  MithraAdBanner,
  MithraAdCampaign,
  MithraAdClickEvent,
  MithraAdClickType,
  MithraAdCtaType,
  MithraAdGlobalSettings,
  MithraAdImpressionEvent,
  MithraAdPlacementConfig,
  MithraAdPlacementKey,
  MithraAdPlatform,
  MithraAdsPermissionKey,
  MithraAdsStateBundle,
  MithraAdTargetingRule,
} from '@mithra/types';
import { getTodayIst } from './istDateFilter';

// ============================================================================
// MITHRA ADS MANAGER — FIRST-PARTY LOCAL BUSINESS AD DELIVERY & TRACKING ENGINE
// ============================================================================
// - Completely separate from Google AdSense and Google AdMob.
// - Zero fabricated advertisers, campaigns, impressions, or clicks.
// - Enforces Asia/Kolkata (IST) active date ranges, status, placement, platform,
//   location targeting (with All Users fallback), frequency capping, and fair rotation.
// - Validates all CTA destinations before redirecting; deduplicates impressions
//   and filters automated bot user agents.
// ============================================================================

const STORAGE_KEY = 'mithra-first-party-ads-manager-v1';
const SESSION_IMP_COUNTS_KEY = 'mithra-ad-session-imp-counts-v1';
const SESSION_LAST_SERVED_KEY = 'mithra-ad-session-last-served-v1';
const SESSION_DEDUP_SET_KEY = 'mithra-ad-session-dedup-v1';

export const MITHRA_ADS_STAFF_PERMISSIONS: {
  key: MithraAdsPermissionKey;
  label: string;
  adminOnly: boolean;
}[] = [
  { key: 'view_dashboard', label: 'View Ads Dashboard', adminOnly: false },
  { key: 'view_advertisers', label: 'View Advertisers', adminOnly: false },
  { key: 'add_advertiser', label: 'Add Advertiser', adminOnly: false },
  { key: 'edit_advertiser', label: 'Edit Advertiser', adminOnly: false },
  { key: 'create_campaign', label: 'Create Campaign', adminOnly: false },
  { key: 'edit_campaign', label: 'Edit Campaign', adminOnly: false },
  { key: 'upload_banner', label: 'Upload Banner', adminOnly: false },
  { key: 'submit_approval', label: 'Submit for Approval', adminOnly: false },
  { key: 'approve_campaign', label: 'Approve Campaign', adminOnly: false },
  { key: 'pause_campaign', label: 'Pause Campaign', adminOnly: false },
  { key: 'view_reports', label: 'View Reports', adminOnly: false },
  { key: 'export_reports', label: 'Export Reports', adminOnly: false },
  // Strictly Admin-Only Permissions (5)
  { key: 'manage_placements', label: 'Manage Ad Placements (Admin Only)', adminOnly: true },
  { key: 'manage_location_rules', label: 'Manage Location Rules (Admin Only)', adminOnly: true },
  { key: 'manage_delivery_settings', label: 'Manage Ad Delivery Settings (Admin Only)', adminOnly: true },
  { key: 'manage_staff_permissions', label: 'Manage Staff Permissions (Admin Only)', adminOnly: true },
  { key: 'delete_campaigns', label: 'Delete Campaigns (Admin Only)', adminOnly: true },
];

export const ALL_MITHRA_ADS_PERMISSIONS: MithraAdsPermissionKey[] =
  MITHRA_ADS_STAFF_PERMISSIONS.map((p) => p.key);

export const DEFAULT_MITHRA_ADS_ROLE_PERMISSIONS: Record<string, MithraAdsPermissionKey[]> = {
  'role-super-admin': [...ALL_MITHRA_ADS_PERMISSIONS],
  // Staff can onboard local advertisers, upload banners, create drafts & submit for approval — NEVER approve or manage placements by default
  'role-content-editor': [
    'view_dashboard',
    'view_advertisers',
    'add_advertiser',
    'edit_advertiser',
    'create_campaign',
    'edit_campaign',
    'upload_banner',
    'submit_approval',
    'view_reports',
  ],
  'role-verification-officer': ['view_dashboard', 'view_advertisers', 'view_reports'],
  'role-finance': ['view_dashboard', 'view_advertisers', 'view_reports', 'export_reports'],
};

// All 13 Required Placements: 7 Website + 6 Android App
export const DEFAULT_MITHRA_AD_PLACEMENTS: MithraAdPlacementConfig[] = [
  // Website Placements (7)
  {
    key: 'mithra_web_home_banner',
    name: 'Home Page Banner',
    platform: 'WEBSITE',
    isActive: true,
    supportedBannerSize: '970×120 Desktop / 320×100 Mobile',
    positionLabel: 'Below Home Services (non-intrusive)',
    maxAds: 3,
    rotationMode: 'FAIR_ROTATION',
    frequencyCapPerSession: 3,
  },
  {
    key: 'mithra_web_monthly_bottom',
    name: 'Monthly Calendar Bottom',
    platform: 'WEBSITE',
    isActive: true,
    supportedBannerSize: '728×90 Desktop / 320×100 Mobile',
    positionLabel: 'Below Monthly Calendar Grid & Legend (never inside date cells)',
    maxAds: 3,
    rotationMode: 'FAIR_ROTATION',
    frequencyCapPerSession: 3,
  },
  {
    key: 'mithra_web_daily_bottom',
    name: 'Daily Calendar Bottom',
    platform: 'WEBSITE',
    isActive: true,
    supportedBannerSize: '728×90 Desktop / 320×100 Mobile',
    positionLabel: 'Below Daily Panchangam, Gochara & 12 Rasi Palan',
    maxAds: 3,
    rotationMode: 'FAIR_ROTATION',
    frequencyCapPerSession: 3,
  },
  {
    key: 'mithra_web_panchangam_bottom',
    name: 'Panchangam Bottom',
    platform: 'WEBSITE',
    isActive: true,
    supportedBannerSize: '728×90 Desktop / 320×100 Mobile',
    positionLabel: 'Below 22-Element Panchangam Details',
    maxAds: 2,
    rotationMode: 'FAIR_ROTATION',
    frequencyCapPerSession: 3,
  },
  {
    key: 'mithra_web_rasi_palan_bottom',
    name: 'Rasi Palan Bottom',
    platform: 'WEBSITE',
    isActive: true,
    supportedBannerSize: '728×90 Desktop / 320×100 Mobile',
    positionLabel: 'Below 12 Rasi Predictions & Remedies',
    maxAds: 2,
    rotationMode: 'FAIR_ROTATION',
    frequencyCapPerSession: 3,
  },
  {
    key: 'mithra_web_gochara_bottom',
    name: 'Gochara Bottom',
    platform: 'WEBSITE',
    isActive: true,
    supportedBannerSize: '728×90 Desktop / 320×100 Mobile',
    positionLabel: 'Below Planetary Transit Details',
    maxAds: 2,
    rotationMode: 'FAIR_ROTATION',
    frequencyCapPerSession: 3,
  },
  {
    key: 'mithra_web_footer_banner',
    name: 'Footer Banner',
    platform: 'WEBSITE',
    isActive: true,
    supportedBannerSize: '728×90 Desktop / 320×80 Mobile',
    positionLabel: 'Above Global Footer (clear of bottom nav)',
    maxAds: 3,
    rotationMode: 'FAIR_ROTATION',
    frequencyCapPerSession: 4,
  },
  // Android App Placements (6)
  {
    key: 'mithra_app_home_banner',
    name: 'Home Page Banner',
    platform: 'ANDROID_APP',
    isActive: true,
    supportedBannerSize: '320×100 Mobile Banner',
    positionLabel: 'Below Home Services Card Grid',
    maxAds: 3,
    rotationMode: 'FAIR_ROTATION',
    frequencyCapPerSession: 3,
  },
  {
    key: 'mithra_app_monthly_bottom',
    name: 'Monthly Calendar Bottom',
    platform: 'ANDROID_APP',
    isActive: true,
    supportedBannerSize: '320×100 Mobile Banner',
    positionLabel: 'Below Monthly Calendar Grid & Legend',
    maxAds: 3,
    rotationMode: 'FAIR_ROTATION',
    frequencyCapPerSession: 3,
  },
  {
    key: 'mithra_app_daily_bottom',
    name: 'Daily Calendar Bottom',
    platform: 'ANDROID_APP',
    isActive: true,
    supportedBannerSize: '320×100 Mobile Banner',
    positionLabel: 'Below Daily Gochara & 12 Rasi Palan',
    maxAds: 3,
    rotationMode: 'FAIR_ROTATION',
    frequencyCapPerSession: 3,
  },
  {
    key: 'mithra_app_panchangam_bottom',
    name: 'Panchangam Bottom',
    platform: 'ANDROID_APP',
    isActive: true,
    supportedBannerSize: '320×100 Mobile Banner',
    positionLabel: 'Below Daily Panchangam Timings',
    maxAds: 2,
    rotationMode: 'FAIR_ROTATION',
    frequencyCapPerSession: 3,
  },
  {
    key: 'mithra_app_rasi_palan_bottom',
    name: 'Rasi Palan Bottom',
    platform: 'ANDROID_APP',
    isActive: true,
    supportedBannerSize: '320×100 Mobile Banner',
    positionLabel: 'Below Rasi Palan Results',
    maxAds: 2,
    rotationMode: 'FAIR_ROTATION',
    frequencyCapPerSession: 3,
  },
  {
    key: 'mithra_app_gochara_bottom',
    name: 'Gochara Bottom',
    platform: 'ANDROID_APP',
    isActive: true,
    supportedBannerSize: '320×100 Mobile Banner',
    positionLabel: 'Below Planetary Transit Effects',
    maxAds: 2,
    rotationMode: 'FAIR_ROTATION',
    frequencyCapPerSession: 3,
  },
];

export const DEFAULT_MITHRA_AD_SETTINGS: MithraAdGlobalSettings = {
  mithraAdsEnabled: false, // Safe default OFF until Admin activates
  disclosureLabelTa: 'விளம்பரம்',
  disclosureLabelEn: 'Sponsored',
  defaultWhatsappTemplate:
    'வணக்கம்! மித்ரா தமிழ் காலண்டர் விளம்பரம் ({campaign_name} | Ref: {campaign_ref}) மூலம் தொடர்பு கொள்கிறேன்.',
  impressionDedupWindowSeconds: 120,
  botFilteringEnabled: true,
  maxAdsPerPage: 2,
  requireExplicitGpsConsent: true,
};

// STRICT ZERO FAKE DATA DEFAULTS: Empty arrays until real advertisers/campaigns/events are added
export const DEFAULT_MITHRA_ADS_STATE: MithraAdsStateBundle = {
  settings: DEFAULT_MITHRA_AD_SETTINGS,
  advertisers: [],
  banners: [],
  placements: DEFAULT_MITHRA_AD_PLACEMENTS,
  campaigns: [],
  impressions: [],
  clicks: [],
  confirmedLeads: [],
  activityLogs: [],
  rolePermissions: DEFAULT_MITHRA_ADS_ROLE_PERMISSIONS,
};

export const MITHRA_AD_BUSINESS_CATEGORIES = [
  'Jewellery & Gold',
  'Textiles & Silk Sarees',
  'Marriage Hall / Mandapam',
  'Catering & Events',
  'Real Estate & Builders',
  'Education & Coaching',
  'Hospitals & Clinics',
  'Automobiles & Showroom',
  'Home Appliances & Furniture',
  'Pooja & Spiritual Store',
  'Local Retail & Supermarket',
  'Online Services (All India)',
  'Other Local Business',
];

export const TAMIL_NADU_LOCATIONS_PRESET: Record<string, string[]> = {
  Coimbatore: ['Pollachi', 'Coimbatore', 'Mettupalayam', 'Valparai', 'Sulur', 'Kinathukadavu'],
  Tiruppur: ['Tiruppur', 'Udumalpet', 'Palladam', 'Avinashi', 'Kangeyam', 'Dharapuram'],
  Erode: ['Erode', 'Gobichettipalayam', 'Bhavani', 'Sathyamangalam', 'Perundurai'],
  Chennai: ['Chennai', 'Mylapore', 'T. Nagar', 'Adyar', 'Anna Nagar', 'Velachery'],
  Madurai: ['Madurai', 'Thirumangalam', 'Melur', 'Usilampatti'],
  Salem: ['Salem', 'Attur', 'Mettur', 'Omalur'],
  Trichy: ['Tiruchirappalli', 'Srirangam', 'Lalgudi', 'Manapparai'],
  Thanjavur: ['Thanjavur', 'Kumbakonam', 'Pattukkottai'],
  Dindigul: ['Dindigul', 'Palani', 'Oddanchatram', 'Kodaikanal'],
};

// ============================================================================
// LOCATION TARGETING, ROTATION & AD DELIVERY ENGINE
// ============================================================================

export interface DeliveryVisitorContext {
  platform: MithraAdPlatform;
  placementKey: MithraAdPlacementKey;
  todayIst?: string; // Defaults to Asia/Kolkata today
  visitorLocation?: {
    countryCode?: string;
    state?: string;
    district?: string;
    city?: string;
  } | null;
  sessionImpressionCounts?: Record<string, number>; // campaignId -> impressions in current session
  recentCampaignIds?: string[]; // Recently shown campaign IDs to avoid repetition
  rotationSeed?: number;
}

export function isBotUserAgent(ua?: string): boolean {
  const agent = (ua ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '')).toLowerCase();
  return /bot|crawler|spider|headless|lighthouse|puppeteer|playwright|curl|wget/.test(agent);
}

/**
 * Evaluates whether a campaign's location targeting matches the visitor's available location.
 * If visitor location cannot be determined, ONLY `ALL_USERS` campaigns are eligible
 * (never silently collects precise GPS).
 */
export function matchesLocationTargeting(
  targeting: MithraAdTargetingRule,
  visitorLocation?: DeliveryVisitorContext['visitorLocation']
): boolean {
  if (targeting.scope === 'ALL_USERS') return true;

  const country = (visitorLocation?.countryCode ?? '').trim().toUpperCase();
  const state = (visitorLocation?.state ?? '').trim().toLowerCase();
  const district = (visitorLocation?.district ?? '').trim().toLowerCase();
  const city = (visitorLocation?.city ?? '').trim().toLowerCase();

  const hasAnyLocation = Boolean(country || state || district || city);
  if (!hasAnyLocation) {
    // Location undetermined -> fall back cleanly to ALL_USERS campaigns only
    return false;
  }

  if (targeting.scope === 'ALL_INDIA') {
    return country === 'IN' || country === '' ? Boolean(state || district || city || country === 'IN') : false;
  }

  const norm = (arr: string[]) => arr.map((v) => v.trim().toLowerCase()).filter(Boolean);
  const states = norm(targeting.states);
  const districts = norm(targeting.districts);
  const cities = norm(targeting.cities);

  if (targeting.scope === 'STATE') {
    return Boolean(state && states.includes(state));
  }
  if (targeting.scope === 'DISTRICT') {
    return Boolean(district && districts.includes(district));
  }
  if (targeting.scope === 'CITY') {
    return Boolean(city && cities.includes(city));
  }
  // MULTI_LOCATION: matches if visitor matches ANY configured city, district, or state
  return Boolean(
    (city && cities.includes(city)) ||
      (district && districts.includes(district)) ||
      (state && states.includes(state))
  );
}

export interface DeliveredMithraAd {
  campaign: MithraAdCampaign;
  advertiserName: string;
  desktopBanner: MithraAdBanner | null;
  mobileBanner: MithraAdBanner | null;
  primaryBanner: MithraAdBanner | null;
  placement: MithraAdPlacementConfig;
  trackingRef: string;
}

/**
 * Core 10-step First-Party Ad Delivery Engine:
 * 1. Global Mithra Ads enabled check
 * 2. Placement active & platform match check (Website vs Android App kept separate)
 * 3. Active advertiser check
 * 4. Campaign status === 'ACTIVE' check
 * 5. IST date schedule check (startDateIst <= todayIst <= endDateIst)
 * 6. Placement eligibility check
 * 7. Location targeting check (falls back to ALL_USERS if location unknown)
 * 8. Per-session frequency cap check (campaign & placement limits)
 * 9. Fair rotation + priority + anti-monopoly recent-campaign avoidance
 * 10. Returns selected eligible ad (or null)
 */
export function selectEligibleMithraAd(
  state: MithraAdsStateBundle,
  ctx: DeliveryVisitorContext
): DeliveredMithraAd | null {
  if (!state.settings.mithraAdsEnabled) return null;

  const placement = state.placements.find(
    (p) => p.key === ctx.placementKey && p.platform === ctx.platform
  );
  if (!placement || !placement.isActive) return null;

  const todayIst = ctx.todayIst ?? getTodayIst();
  const activeAdvertiserMap = new Map(
    state.advertisers.filter((a) => a.status === 'ACTIVE').map((a) => [a.id, a])
  );
  const bannerMap = new Map(state.banners.map((b) => [b.id, b]));
  const impCounts = ctx.sessionImpressionCounts ?? {};
  const recentIds = new Set(ctx.recentCampaignIds ?? []);

  // Filter eligible campaigns
  const eligible = state.campaigns.filter((c) => {
    if (c.status !== 'ACTIVE') return false;
    if (!activeAdvertiserMap.has(c.advertiserId)) return false;
    if (todayIst < c.startDateIst || todayIst > c.endDateIst) return false;
    if (c.displayPlatform !== 'BOTH' && c.displayPlatform !== ctx.platform) return false;
    if (!c.placementKeys.includes(ctx.placementKey)) return false;
    if (!matchesLocationTargeting(c.targeting, ctx.visitorLocation)) return false;

    const shownInSession = impCounts[c.id] ?? 0;
    const cap = Math.min(c.frequencyCapPerSession, placement.frequencyCapPerSession);
    if (shownInSession >= cap) return false;

    return true;
  });

  if (eligible.length === 0) return null;

  // Respect placement.maxAds pool cap (sorted by priority desc first)
  const pool = [...eligible]
    .sort((a, b) => b.priority - a.priority)
    .slice(0, Math.max(1, placement.maxAds));

  // Avoid repeatedly showing the same campaign to the same visitor when alternatives exist
  const freshPool = pool.filter((c) => !recentIds.has(c.id));
  const candidates = freshPool.length > 0 ? freshPool : pool;

  let chosen: MithraAdCampaign;
  const seed = ctx.rotationSeed ?? Date.now();

  if (placement.rotationMode === 'PRIORITY_WEIGHTED') {
    const totalWeight = candidates.reduce((acc, c) => acc + Math.max(1, c.priority), 0);
    let ticket = Math.abs(seed) % totalWeight;
    chosen = candidates[0];
    for (const c of candidates) {
      ticket -= Math.max(1, c.priority);
      if (ticket < 0) {
        chosen = c;
        break;
      }
    }
  } else if (placement.rotationMode === 'SEQUENTIAL') {
    chosen = candidates[Math.abs(seed) % candidates.length];
  } else {
    // FAIR_ROTATION: pick lowest session impression count first, tie-break cleanly
    const sortedFair = [...candidates].sort((a, b) => {
      const diff = (impCounts[a.id] ?? 0) - (impCounts[b.id] ?? 0);
      if (diff !== 0) return diff;
      // Only allow priority override if explicitly configured high (>= 80)
      const aHigh = a.priority >= 80 ? a.priority : 50;
      const bHigh = b.priority >= 80 ? b.priority : 50;
      if (bHigh !== aHigh) return bHigh - aHigh;
      return a.id.localeCompare(b.id);
    });
    const minCount = impCounts[sortedFair[0].id] ?? 0;
    const tied = sortedFair.filter((c) => (impCounts[c.id] ?? 0) === minCount);
    chosen = tied[Math.abs(seed) % tied.length];
  }

  const adv = activeAdvertiserMap.get(chosen.advertiserId)!;
  const primaryBanner = bannerMap.get(chosen.bannerId) ?? null;
  const desktopBanner = (chosen.desktopBannerId && bannerMap.get(chosen.desktopBannerId)) || primaryBanner;
  const mobileBanner = (chosen.mobileBannerId && bannerMap.get(chosen.mobileBannerId)) || primaryBanner;

  return {
    campaign: chosen,
    advertiserName: adv.businessName,
    desktopBanner,
    mobileBanner,
    primaryBanner,
    placement,
    trackingRef: `MAD-${chosen.id.slice(0, 8).toUpperCase()}`,
  };
}

// ============================================================================
// SECURE CLICK DESTINATION VALIDATION & WHATSAPP ENQUIRY BUILDER
// ============================================================================

export function mapCtaToClickType(ctaType: MithraAdCtaType): MithraAdClickType {
  switch (ctaType) {
    case 'WHATSAPP_ENQUIRY':
      return 'WHATSAPP_CLICK';
    case 'CALL_NOW':
      return 'CALL_CLICK';
    case 'VISIT_WEBSITE':
      return 'WEBSITE_CLICK';
    case 'GET_DIRECTIONS':
      return 'DIRECTIONS_CLICK';
    case 'CUSTOM_URL':
      return 'CUSTOM_URL_CLICK';
  }
}

export function buildValidatedCtaRedirectUrl(
  campaign: MithraAdCampaign,
  advertiserName: string,
  defaultTemplate: string
): { valid: boolean; url?: string; trackingRef: string; error?: string } {
  const trackingRef = `MAD-${campaign.id.slice(0, 8).toUpperCase()}`;
  const raw = campaign.ctaDestination.trim();
  if (!raw || /^(javascript|data|vbscript):/i.test(raw)) {
    return { valid: false, trackingRef, error: 'Blocked invalid or unsafe CTA destination.' };
  }

  if (campaign.ctaType === 'WHATSAPP_ENQUIRY') {
    const digits = raw.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 13) {
      return { valid: false, trackingRef, error: 'Invalid WhatsApp phone number.' };
    }
    const intl = digits.length === 10 ? `91${digits}` : digits;
    const msgTemplate = (campaign.whatsappPrefillMessage || defaultTemplate)
      .replace(/\{campaign_name\}/g, campaign.campaignName)
      .replace(/\{advertiser_name\}/g, advertiserName)
      .replace(/\{campaign_ref\}/g, trackingRef);
    return {
      valid: true,
      trackingRef,
      url: `https://wa.me/${intl}?text=${encodeURIComponent(msgTemplate)}`,
    };
  }

  if (campaign.ctaType === 'CALL_NOW') {
    const digits = raw.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 13) {
      return { valid: false, trackingRef, error: 'Invalid Call phone number.' };
    }
    const intl = digits.length === 10 ? `+91${digits}` : `+${digits}`;
    return { valid: true, trackingRef, url: `tel:${intl}` };
  }

  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, trackingRef, error: 'Only HTTPS/HTTP URLs are allowed.' };
    }
    parsed.searchParams.set('utm_source', 'mithra_tamil_calendar');
    parsed.searchParams.set('utm_medium', 'mithra_ads');
    parsed.searchParams.set('utm_campaign', trackingRef);
    return { valid: true, trackingRef, url: parsed.toString() };
  } catch {
    return { valid: false, trackingRef, error: 'Malformed destination URL.' };
  }
}

// ============================================================================
// PERSISTENCE & DEDUPLICATED TRACKING SERVICE
// ============================================================================

export const MithraAdsStorageService = {
  loadState(): MithraAdsStateBundle {
    if (typeof window === 'undefined') return DEFAULT_MITHRA_ADS_STATE;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return DEFAULT_MITHRA_ADS_STATE;
      const parsed = JSON.parse(raw) as Partial<MithraAdsStateBundle>;
      return {
        settings: { ...DEFAULT_MITHRA_AD_SETTINGS, ...(parsed.settings ?? {}) },
        advertisers: Array.isArray(parsed.advertisers) ? parsed.advertisers : [],
        banners: Array.isArray(parsed.banners) ? parsed.banners : [],
        placements:
          Array.isArray(parsed.placements) && parsed.placements.length === DEFAULT_MITHRA_AD_PLACEMENTS.length
            ? parsed.placements
            : DEFAULT_MITHRA_AD_PLACEMENTS,
        campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : [],
        impressions: Array.isArray(parsed.impressions) ? parsed.impressions : [],
        clicks: Array.isArray(parsed.clicks) ? parsed.clicks : [],
        confirmedLeads: Array.isArray(parsed.confirmedLeads) ? parsed.confirmedLeads : [],
        activityLogs: Array.isArray(parsed.activityLogs) ? parsed.activityLogs : [],
        rolePermissions: {
          ...DEFAULT_MITHRA_ADS_ROLE_PERMISSIONS,
          ...(parsed.rolePermissions ?? {}),
        },
      };
    } catch {
      return DEFAULT_MITHRA_ADS_STATE;
    }
  },

  saveState(state: MithraAdsStateBundle): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues gracefully
    }
  },

  getSessionImpressionCounts(): Record<string, number> {
    if (typeof window === 'undefined') return {};
    try {
      return JSON.parse(window.sessionStorage.getItem(SESSION_IMP_COUNTS_KEY) || '{}');
    } catch {
      return {};
    }
  },

  getRecentCampaignIds(): string[] {
    if (typeof window === 'undefined') return [];
    try {
      return JSON.parse(window.sessionStorage.getItem(SESSION_LAST_SERVED_KEY) || '[]');
    } catch {
      return [];
    }
  },

  recordImpression(event: MithraAdImpressionEvent, dedupWindowSeconds: number, botFiltering: boolean): boolean {
    if (botFiltering && isBotUserAgent()) return false;
    if (typeof window === 'undefined') return false;

    const bucket = Math.floor(Date.now() / (Math.max(30, dedupWindowSeconds) * 1000));
    const dedupKey = `${event.sessionId}|${event.campaignId}|${event.placementKey}|${bucket}`;

    try {
      const seen: string[] = JSON.parse(window.sessionStorage.getItem(SESSION_DEDUP_SET_KEY) || '[]');
      if (seen.includes(dedupKey)) return false;

      window.sessionStorage.setItem(SESSION_DEDUP_SET_KEY, JSON.stringify([dedupKey, ...seen].slice(0, 200)));

      const counts = MithraAdsStorageService.getSessionImpressionCounts();
      counts[event.campaignId] = (counts[event.campaignId] ?? 0) + 1;
      window.sessionStorage.setItem(SESSION_IMP_COUNTS_KEY, JSON.stringify(counts));

      const recent = MithraAdsStorageService.getRecentCampaignIds().filter((id) => id !== event.campaignId);
      window.sessionStorage.setItem(SESSION_LAST_SERVED_KEY, JSON.stringify([event.campaignId, ...recent].slice(0, 5)));

      const state = MithraAdsStorageService.loadState();
      const updated: MithraAdsStateBundle = {
        ...state,
        impressions: [{ ...event, dedupKey }, ...state.impressions].slice(0, 5000),
      };
      MithraAdsStorageService.saveState(updated);
      return true;
    } catch {
      return false;
    }
  },

  recordClick(event: MithraAdClickEvent, botFiltering: boolean): boolean {
    if (botFiltering && isBotUserAgent()) return false;
    if (!event.destinationValidated) return false;
    if (typeof window === 'undefined') return false;

    try {
      const state = MithraAdsStorageService.loadState();
      const updated: MithraAdsStateBundle = {
        ...state,
        clicks: [event, ...state.clicks].slice(0, 5000),
      };
      MithraAdsStorageService.saveState(updated);
      return true;
    } catch {
      return false;
    }
  },
};

// ============================================================================
// PURE IST REPORTING & OVERVIEW AGGREGATIONS (ACTUAL TRACKED DATA ONLY)
// ============================================================================

export function computeCtr(clicks: number, impressions: number): number {
  if (impressions <= 0) return 0;
  return Number(((clicks / impressions) * 100).toFixed(2));
}

export function isCampaignExpiredIst(campaign: MithraAdCampaign, todayIst: string = getTodayIst()): boolean {
  return campaign.status === 'COMPLETED' || campaign.endDateIst < todayIst;
}

export function computeMithraAdsOverview(
  state: MithraAdsStateBundle,
  todayIst: string = getTodayIst()
) {
  const activeCampaigns = state.campaigns.filter(
    (c) => c.status === 'ACTIVE' && todayIst >= c.startDateIst && todayIst <= c.endDateIst
  );
  const pendingApproval = state.campaigns.filter((c) => c.status === 'PENDING_APPROVAL');
  const pausedCampaigns = state.campaigns.filter((c) => c.status === 'PAUSED');
  const expiredCampaigns = state.campaigns.filter((c) => isCampaignExpiredIst(c, todayIst));

  const todayImpressions = state.impressions.filter((i) => i.viewedDateIst === todayIst);
  const todayClicks = state.clicks.filter((c) => c.clickedDateIst === todayIst);
  const todayWhatsappClicks = todayClicks.filter((c) => c.clickType === 'WHATSAPP_CLICK');
  const todayCallClicks = todayClicks.filter((c) => c.clickType === 'CALL_CLICK');

  // Campaigns ending within next 7 days (IST)
  const [y, m, d] = todayIst.split('-').map(Number);
  const plus7 = new Date(Date.UTC(y, m - 1, d + 7)).toISOString().slice(0, 10);
  const endingSoon = activeCampaigns
    .filter((c) => c.endDateIst >= todayIst && c.endDateIst <= plus7)
    .sort((a, b) => a.endDateIst.localeCompare(b.endDateIst));

  return {
    totalAdvertisers: state.advertisers.length,
    totalCampaigns: state.campaigns.length,
    activeCampaignsCount: activeCampaigns.length,
    pendingApprovalCount: pendingApproval.length,
    pausedCampaignsCount: pausedCampaigns.length,
    expiredCampaignsCount: expiredCampaigns.length,
    todayImpressionsCount: todayImpressions.length,
    todayClicksCount: todayClicks.length,
    todayWhatsappClicksCount: todayWhatsappClicks.length,
    todayCallClicksCount: todayCallClicks.length,
    endingSoon,
  };
}

export function computeCampaignPerformanceRows(
  state: MithraAdsStateBundle,
  fromIst: string | null,
  toIst: string | null
) {
  const imps = state.impressions.filter(
    (i) => (!fromIst || i.viewedDateIst >= fromIst) && (!toIst || i.viewedDateIst <= toIst)
  );
  const clicks = state.clicks.filter(
    (c) => (!fromIst || c.clickedDateIst >= fromIst) && (!toIst || c.clickedDateIst <= toIst)
  );
  const advMap = new Map(state.advertisers.map((a) => [a.id, a.businessName]));

  return state.campaigns
    .map((c) => {
      const cImps = imps.filter((i) => i.campaignId === c.id).length;
      const cClicksList = clicks.filter((cl) => cl.campaignId === c.id);
      const cClicks = cClicksList.length;
      return {
        campaignId: c.id,
        campaignName: c.campaignName,
        advertiserId: c.advertiserId,
        advertiserName: advMap.get(c.advertiserId) ?? 'Unknown Advertiser',
        status: c.status,
        platform: c.displayPlatform,
        impressions: cImps,
        clicks: cClicks,
        whatsappClicks: cClicksList.filter((cl) => cl.clickType === 'WHATSAPP_CLICK').length,
        callClicks: cClicksList.filter((cl) => cl.clickType === 'CALL_CLICK').length,
        websiteVisits: cClicksList.filter(
          (cl) => cl.clickType === 'WEBSITE_CLICK' || cl.clickType === 'CUSTOM_URL_CLICK'
        ).length,
        directionsClicks: cClicksList.filter((cl) => cl.clickType === 'DIRECTIONS_CLICK').length,
        ctr: computeCtr(cClicks, cImps),
      };
    })
    .sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions);
}

export function computeAdvertiserPerformanceRows(
  state: MithraAdsStateBundle,
  fromIst: string | null,
  toIst: string | null
) {
  const campRows = computeCampaignPerformanceRows(state, fromIst, toIst);
  return state.advertisers
    .map((adv) => {
      const mine = campRows.filter((r) => r.advertiserId === adv.id);
      const impressions = mine.reduce((s, r) => s + r.impressions, 0);
      const clicks = mine.reduce((s, r) => s + r.clicks, 0);
      return {
        advertiserId: adv.id,
        businessName: adv.businessName,
        category: adv.businessCategory,
        cityTown: adv.cityTown || adv.district || adv.state,
        campaignsCount: mine.length,
        impressions,
        clicks,
        whatsappClicks: mine.reduce((s, r) => s + r.whatsappClicks, 0),
        callClicks: mine.reduce((s, r) => s + r.callClicks, 0),
        websiteVisits: mine.reduce((s, r) => s + r.websiteVisits, 0),
        ctr: computeCtr(clicks, impressions),
      };
    })
    .sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions);
}

export function computePlacementPerformanceRows(
  state: MithraAdsStateBundle,
  fromIst: string | null,
  toIst: string | null
) {
  const imps = state.impressions.filter(
    (i) => (!fromIst || i.viewedDateIst >= fromIst) && (!toIst || i.viewedDateIst <= toIst)
  );
  const clicks = state.clicks.filter(
    (c) => (!fromIst || c.clickedDateIst >= fromIst) && (!toIst || c.clickedDateIst <= toIst)
  );

  return state.placements
    .map((pl) => {
      const pImps = imps.filter((i) => i.placementKey === pl.key).length;
      const pClicksList = clicks.filter((cl) => cl.placementKey === pl.key);
      const pClicks = pClicksList.length;
      return {
        placementKey: pl.key,
        placementName: pl.name,
        platform: pl.platform,
        isActive: pl.isActive,
        impressions: pImps,
        clicks: pClicks,
        whatsappClicks: pClicksList.filter((cl) => cl.clickType === 'WHATSAPP_CLICK').length,
        callClicks: pClicksList.filter((cl) => cl.clickType === 'CALL_CLICK').length,
        websiteVisits: pClicksList.filter(
          (cl) => cl.clickType === 'WEBSITE_CLICK' || cl.clickType === 'CUSTOM_URL_CLICK'
        ).length,
        ctr: computeCtr(pClicks, pImps),
      };
    })
    .sort((a, b) => b.impressions - a.impressions || b.clicks - a.clicks);
}

export function computePlatformPerformanceRows(
  state: MithraAdsStateBundle,
  fromIst: string | null,
  toIst: string | null
) {
  const imps = state.impressions.filter(
    (i) => (!fromIst || i.viewedDateIst >= fromIst) && (!toIst || i.viewedDateIst <= toIst)
  );
  const clicks = state.clicks.filter(
    (c) => (!fromIst || c.clickedDateIst >= fromIst) && (!toIst || c.clickedDateIst <= toIst)
  );

  return (['WEBSITE', 'ANDROID_APP'] as MithraAdPlatform[]).map((platform) => {
    const pImps = imps.filter((i) => i.platform === platform).length;
    const pClicksList = clicks.filter((cl) => cl.platform === platform);
    const pClicks = pClicksList.length;
    return {
      platform,
      label: platform === 'WEBSITE' ? 'Website' : 'Android App',
      impressions: pImps,
      clicks: pClicks,
      whatsappClicks: pClicksList.filter((cl) => cl.clickType === 'WHATSAPP_CLICK').length,
      callClicks: pClicksList.filter((cl) => cl.clickType === 'CALL_CLICK').length,
      websiteVisits: pClicksList.filter(
        (cl) => cl.clickType === 'WEBSITE_CLICK' || cl.clickType === 'CUSTOM_URL_CLICK'
      ).length,
      ctr: computeCtr(pClicks, pImps),
    };
  });
}

export function computeLocationPerformanceRows(
  state: MithraAdsStateBundle,
  fromIst: string | null,
  toIst: string | null
) {
  const imps = state.impressions.filter(
    (i) => (!fromIst || i.viewedDateIst >= fromIst) && (!toIst || i.viewedDateIst <= toIst)
  );
  const clicks = state.clicks.filter(
    (c) => (!fromIst || c.clickedDateIst >= fromIst) && (!toIst || c.clickedDateIst <= toIst)
  );

  const map = new Map<
    string,
    {
      region: string;
      city: string;
      impressions: number;
      clicks: number;
      whatsappClicks: number;
      callClicks: number;
      websiteVisits: number;
    }
  >();

  for (const i of imps) {
    const region = i.regionName || 'Unspecified';
    const city = i.cityName || 'All Users / Unknown';
    const key = `${region}|${city}`;
    const entry = map.get(key) ?? {
      region,
      city,
      impressions: 0,
      clicks: 0,
      whatsappClicks: 0,
      callClicks: 0,
      websiteVisits: 0,
    };
    entry.impressions += 1;
    map.set(key, entry);
  }

  for (const cl of clicks) {
    const region = cl.regionName || 'Unspecified';
    const city = cl.cityName || 'All Users / Unknown';
    const key = `${region}|${city}`;
    const entry = map.get(key) ?? {
      region,
      city,
      impressions: 0,
      clicks: 0,
      whatsappClicks: 0,
      callClicks: 0,
      websiteVisits: 0,
    };
    entry.clicks += 1;
    if (cl.clickType === 'WHATSAPP_CLICK') entry.whatsappClicks += 1;
    if (cl.clickType === 'CALL_CLICK') entry.callClicks += 1;
    if (cl.clickType === 'WEBSITE_CLICK' || cl.clickType === 'CUSTOM_URL_CLICK') {
      entry.websiteVisits += 1;
    }
    map.set(key, entry);
  }

  return Array.from(map.values())
    .map((e) => ({ ...e, ctr: computeCtr(e.clicks, e.impressions) }))
    .sort((a, b) => b.impressions - a.impressions || b.clicks - a.clicks);
}
