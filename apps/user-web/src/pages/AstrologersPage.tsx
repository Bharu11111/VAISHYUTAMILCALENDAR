import React, { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Award,
  BadgeCheck,
  Camera,
  CheckCircle2,
  ChevronDown,
  Crown,
  Globe,
  Loader2,
  MapPin,
  Phone,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { MithraApi, resolveApiBaseUrl } from '@mithra/api-client';
import { ASTROLOGER_SERVICES, t } from '@mithra/shared-utils';
import {
  MithraBrandEmblem,
  MithraButton,
  MithraCard,
  PillBadge,
} from '@mithra/ui';
import type { AstrologerServiceKey, BilingualText, GeoTargetScope } from '@mithra/types';
import { useUserStore } from '../store/useUserStore';
import {
  fetchWithOfflineFallback,
  getOfflineAstrologerPlansRaw,
  getOfflineAstrologersRaw,
} from '../lib/offlineStore';

const PLAN_FEATURE_LABELS: Record<string, { ta: string; en: string }> = {
  HOME_FEATURED_LISTING: { ta: 'முகப்பு சிறப்பு இடம்', en: 'Home Featured' },
  TOP_LISTING: { ta: 'முதல் வரிசை இடம்', en: 'Top Listing' },
  MIDDLE_LISTING: { ta: 'நடு வரிசை இடம்', en: 'Middle Listing' },
  BOTTOM_LISTING: { ta: 'பட்டியல் இடம்', en: 'Directory Slot' },
  STATE_LEVEL_LISTING: { ta: 'மாநில அளவு', en: 'State Level' },
  DISTRICT_LEVEL_LISTING: { ta: 'மாவட்ட அளவு', en: 'District Level' },
  CITY_LEVEL_LISTING: { ta: 'நகர அளவு', en: 'City Level' },
  MULTI_DISTRICT_SELECTION: { ta: 'பல மாவட்ட தேர்வு', en: 'Multi-District' },
  PRIORITY_SEARCH_LISTING: { ta: 'முன்னுரிமை தேடல்', en: 'Priority Search' },
  PREMIUM_BADGE: { ta: 'பிரீமியம் முத்திரை', en: 'Premium Badge' },
  VERIFIED_BADGE: { ta: 'சரிபார்ப்பு முத்திரை', en: 'Verified Badge' },
};

const VALIDITY_UNIT_LABELS: Record<string, { ta: string; en: string }> = {
  HOURS: { ta: 'மணி நேரம்', en: 'Hours' },
  DAYS: { ta: 'நாட்கள்', en: 'Days' },
  WEEKS: { ta: 'வாரங்கள்', en: 'Weeks' },
  MONTHS: { ta: 'மாதங்கள்', en: 'Months' },
  CUSTOM: { ta: 'நாட்கள்', en: 'Days' },
};

type MarketplaceMode = 'all' | 'featured' | 'nearby' | 'district' | 'specialization' | 'premium';

function asBilingual(val: unknown, fallback = ''): BilingualText {
  if (val && typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    return {
      ta: typeof obj.ta === 'string' && obj.ta ? obj.ta : fallback,
      en: typeof obj.en === 'string' && obj.en ? obj.en : fallback,
    };
  }
  const s = typeof val === 'string' ? val : fallback;
  return { ta: s, en: s };
}

interface LiveAstrologerPlan {
  id: string;
  tier: string;
  name: BilingualText;
  description: BilingualText;
  priceInr: number;
  durationDays: number;
  validityValue: number;
  validityUnit: string;
  priority: number;
  placement: string;
  targetingScope: GeoTargetScope;
  displayLabel: BilingualText;
  showCrown: boolean;
  maxSlots: number;
  activeSlots: number;
  isAvailable: boolean;
  features: Record<string, boolean>;
}

interface LiveAstrologerRow {
  id: string;
  name: BilingualText;
  photoUrl?: string | null;
  initials: string;
  mobile: string | null;
  whatsapp: string | null;
  state: string | null;
  district: string | null;
  city: string | null;
  qualification: BilingualText | null;
  experienceYears: number | null;
  services: string[];
  languages: string[];
  about: BilingualText | null;
  showVerificationBadge: boolean;
  showPremiumBadge: boolean;
  planTier?: string | null;
  planLabel?: BilingualText | null;
  effectivePriority: number;
  targetLocations: string[];
}

function mapPlanRow(r: Record<string, unknown>): LiveAstrologerPlan {
  const durationDays = Number(r.duration_days ?? r.durationDays ?? 30);
  return {
    id: String(r.id),
    tier: String(r.tier ?? 'CUSTOM'),
    name: asBilingual(r.name, String(r.id)),
    description: asBilingual(r.description, String(r.placement ?? '')),
    priceInr: Number(r.price_inr ?? r.priceInr ?? 0),
    durationDays,
    validityValue: Number(r.validity_value ?? r.validityValue ?? durationDays),
    validityUnit: String(r.validity_unit ?? r.validityUnit ?? 'DAYS'),
    priority: Number(r.priority ?? 50),
    placement: String(r.placement ?? ''),
    targetingScope: String(r.targeting_scope ?? r.targetingScope ?? 'DISTRICT') as GeoTargetScope,
    displayLabel: asBilingual(r.display_label ?? r.displayLabel, String(r.tier ?? '')),
    showCrown: Boolean(r.show_crown ?? r.showCrown),
    maxSlots: Number(r.max_slots ?? r.maxSlots ?? 100),
    activeSlots: Number(r.active_slots ?? r.activeSlots ?? 0),
    isAvailable: r.is_available !== false,
    features: (r.features && typeof r.features === 'object' ? r.features : {}) as Record<string, boolean>,
  };
}

function resolvePhotoUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  if (raw.startsWith('/api/')) return `${resolveApiBaseUrl()}${raw}`;
  return raw;
}

function mapMarketplaceListingRow(r: Record<string, unknown>): LiveAstrologerRow {
  const isNewShape = 'effectivePriority' in r || 'showVerificationBadge' in r;
  return {
    id: String(r.id),
    name: asBilingual(r.name, 'Astrologer'),
    photoUrl: resolvePhotoUrl(r.photoUrl ?? r.photo_url),
    initials: String(r.initials ?? 'AS'),
    mobile: r.mobile === null ? null : r.mobile ? String(r.mobile) : null,
    whatsapp: r.whatsapp === null ? null : r.whatsapp ? String(r.whatsapp) : (r.mobile ? String(r.mobile) : null),
    state: r.state === null ? null : r.state ? String(r.state) : null,
    district: r.district === null ? null : r.district ? String(r.district) : null,
    city: r.city === null ? null : r.city ? String(r.city) : null,
    qualification: r.qualification ? asBilingual(r.qualification, '') : null,
    experienceYears:
      r.experienceYears === null || r.experience_years === null
        ? null
        : Number(r.experienceYears ?? r.experience_years ?? 0),
    services: Array.isArray(r.services) ? r.services.map(String) : [],
    languages: Array.isArray(r.languages) ? r.languages.map(String) : [],
    about: r.about ? asBilingual(r.about, '') : null,
    showVerificationBadge: isNewShape
      ? Boolean(r.showVerificationBadge)
      : String(r.verification_status ?? 'APPROVED') === 'APPROVED',
    showPremiumBadge: isNewShape ? Boolean(r.showPremiumBadge) : Boolean(r.show_crown),
    planTier: r.planTier ? String(r.planTier) : r.plan_tier ? String(r.plan_tier) : null,
    planLabel: r.planLabel ? asBilingual(r.planLabel) : r.plan_label ? asBilingual(r.plan_label) : null,
    effectivePriority: Number(r.effectivePriority ?? r.plan_priority ?? 10),
    targetLocations: Array.isArray(r.targetLocations)
      ? r.targetLocations.map(String)
      : Array.isArray(r.target_locations)
        ? r.target_locations.map(String)
        : [],
  };
}

function sanitizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

function buildWhatsAppHref(ast: LiveAstrologerRow, lang: 'ta' | 'en'): string | null {
  const raw = ast.whatsapp;
  if (!raw) return null;
  const phone = sanitizeIndianPhone(raw);
  if (!phone) return null;
  const astName = t(ast.name, lang);
  const msg =
    lang === 'ta'
      ? `வணக்கம் ${astName}, வைஷ்யூ தமிழ் காலண்டர் வழியாக ஜோதிட ஆலோசனைக்காக தொடர்பு கொள்கிறேன்.`
      : `Vanakkam ${astName}, I found your verified profile on Vaishyu Tamil Calendar and would like an astrology consultation.`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
}

function buildCallHref(ast: LiveAstrologerRow): string | null {
  if (!ast.mobile) return null;
  const phone = sanitizeIndianPhone(ast.mobile);
  if (!phone) return null;
  return `tel:+${phone}`;
}

async function compressPortraitToJpeg(file: File): Promise<{ mimeType: 'image/jpeg'; base64Data: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const maxDim = 640;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w >= h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        resolve({ mimeType: 'image/jpeg', base64Data: dataUrl });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function WhatsAppIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.6 5.95L0 24l6.33-1.66a11.88 11.88 0 0 0 5.73 1.46h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42ZM12.07 21.8h-.01a9.87 9.87 0 0 1-5.04-1.38l-.36-.21-3.76.99 1-3.66-.24-.38a9.88 9.88 0 0 1-1.51-5.26c0-5.46 4.45-9.9 9.92-9.9 2.65 0 5.14 1.03 7.01 2.91a9.85 9.85 0 0 1 2.9 7c0 5.46-4.45 9.89-9.91 9.89Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.72.23 1.37.2 1.88.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
    </svg>
  );
}

function TempleGopuramBackdrop() {
  return (
    <svg
      viewBox="0 0 420 140"
      fill="none"
      aria-hidden="true"
      preserveAspectRatio="xMaxYMax slice"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.14]"
    >
      <g fill="#E5C76B">
        <rect x="20" y="114" width="66" height="26" rx="1" />
        <polygon points="28,114 78,114 73,98 33,98" />
        <polygon points="36,98 70,98 66,85 40,85" />
        <polygon points="43,85 63,85 59,74 47,74" />
        <ellipse cx="53" cy="70" rx="7" ry="4" />
        <circle cx="53" cy="63" r="2" />
      </g>
      <g fill="#E5C76B">
        <rect x="268" y="116" width="128" height="24" rx="1" />
        <rect x="319" y="122" width="26" height="18" fill="#0F3D2E" />
        <polygon points="276,116 388,116 381,96 283,96" />
        <polygon points="287,96 377,96 371,78 293,78" />
        <polygon points="297,78 367,78 362,62 302,62" />
        <polygon points="306,62 358,62 353,48 311,48" />
        <polygon points="314,48 350,48 346,36 318,36" />
        <path d="M317 36 C322 25, 342 25, 347 36 Z" />
        <circle cx="324" cy="24" r="2.2" />
        <circle cx="332" cy="21" r="2.6" />
        <circle cx="340" cy="24" r="2.2" />
      </g>
      <path d="M0 132 Q 105 118, 210 132 T 420 132" stroke="#E5C76B" strokeWidth="1.2" strokeOpacity="0.45" />
    </svg>
  );
}

function AstrologerPhotoFrame({
  photoUrl,
  name,
  initials,
  verified,
  lang,
}: {
  photoUrl?: string | null;
  name: string;
  initials: string;
  verified: boolean;
  lang: 'ta' | 'en';
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const showRealPhoto = Boolean(photoUrl && !imgFailed);

  return (
    <div className="relative shrink-0">
      <div className="relative h-[82px] w-[70px] overflow-hidden rounded-xl border-2 border-[#C59B27] bg-gradient-to-b from-[#FAF3E0] via-[#F2E5C4] to-[#E6D3A3] shadow-[0_4px_12px_-4px_rgba(15,61,46,0.28)] min-[400px]:h-[92px] min-[400px]:w-[78px] sm:h-[112px] sm:w-[102px] md:h-[120px] md:w-[110px]">
        {showRealPhoto ? (
          <img
            src={photoUrl!}
            alt={name}
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover object-top"
          />
        ) : (
          <div className="relative flex h-full w-full flex-col items-center justify-end overflow-hidden bg-gradient-to-b from-[#134A38] via-[#0F3D2E] to-[#0A291F]">
            <svg viewBox="0 0 100 112" fill="none" aria-hidden="true" className="h-full w-full">
              <circle cx="50" cy="40" r="28" stroke="#C59B27" strokeOpacity="0.28" strokeWidth="1.2" strokeDasharray="3 3" />
              <circle cx="50" cy="40" r="20" fill="#C59B27" fillOpacity="0.14" />
              <circle cx="50" cy="40" r="14" fill="#E8D39B" fillOpacity="0.92" />
              <rect x="46.5" y="34" width="7" height="1.6" rx="0.8" fill="#0F3D2E" fillOpacity="0.55" />
              <circle cx="50" cy="37.2" r="1.1" fill="#A62B2B" fillOpacity="0.7" />
              <path d="M18 112 C20 82, 33 68, 50 68 C67 68, 80 82, 82 112 Z" fill="#E8D39B" fillOpacity="0.88" />
              <path d="M36 69 L50 88 L64 69" stroke="#C59B27" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-1.5 top-1.5 rounded bg-[#08241B]/75 px-1.5 py-0.5 font-serif text-[10px] font-bold tracking-wider text-[#F2D584]"
            >
              {initials}
            </span>
          </div>
        )}
      </div>

      {verified && (
        <div
          title={lang === 'ta' ? 'சரிபார்க்கப்பட்ட ஜோதிடர்' : 'Verified Astrologer'}
          className="absolute -bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-0.5 whitespace-nowrap rounded-full border border-white bg-[#15803D] px-1.5 py-0.5 text-[9px] font-bold text-white shadow-sm sm:px-2 sm:text-[10px]"
        >
          <BadgeCheck className="h-2.5 w-2.5 shrink-0 sm:h-3 sm:w-3" />
          <span>{lang === 'ta' ? 'சரிபார்ப்பு' : 'Verified'}</span>
        </div>
      )}
    </div>
  );
}

export function AstrologersPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { lang, showToast, selectedLocation } = useUserStore();
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<'directory' | 'partner'>(
    searchParams.get('tab') === 'partner' ? 'partner' : 'directory'
  );
  const [mode, setMode] = useState<MarketplaceMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [districtFilter, setDistrictFilter] = useState<string>('All');
  const [cityFilter, setCityFilter] = useState<string>('All');
  const [specializationFilter, setSpecializationFilter] = useState<string>('All');

  // Dynamic DB Locations (States -> Districts -> Cities; ZERO hardcoded districts)
  const locationsQuery = useQuery({
    queryKey: ['vaishyu-marketplace-locations'],
    queryFn: () => MithraApi.getMarketplaceLocations(),
    staleTime: 10 * 60_000,
    retry: 0,
  });

  const dbStates = locationsQuery.data?.states ?? [];
  const dbDistricts = locationsQuery.data?.districts ?? [];
  const dbCities = locationsQuery.data?.cities ?? [];

  const localizeDbPlace = (enName: string | null): string => {
    if (!enName) return '';
    if (lang === 'en') return enName;
    const dist = dbDistricts.find((d) => d.name_en.toLowerCase() === enName.toLowerCase());
    if (dist) return dist.name_ta;
    const city = dbCities.find((c) => c.name_en.toLowerCase() === enName.toLowerCase());
    if (city) return city.name_ta;
    const st = dbStates.find((s) => s.name_en.toLowerCase() === enName.toLowerCase());
    if (st) return st.name_ta;
    return enName;
  };

  // Effective district when Nearby mode is chosen (uses user's active selected city/district)
  const effectiveDistrict = useMemo<string | undefined>(() => {
    if (districtFilter !== 'All') return districtFilter;
    if (mode === 'nearby' && selectedLocation?.district) {
      const d = selectedLocation.district as string | BilingualText;
      return typeof d === 'string' ? d : d.en;
    }
    return undefined;
  }, [districtFilter, mode, selectedLocation?.district]);

  // Live Dynamic Marketplace Plans (Zero hardcoded prices, full 11-feature matrix)
  const plansQuery = useQuery<LiveAstrologerPlan[]>({
    queryKey: ['vaishyu-marketplace-plans'],
    queryFn: async () => {
      const rows = await fetchWithOfflineFallback({
        cacheKey: 'astrologer-plans',
        onlineFn: () => MithraApi.getMarketplacePlans(),
        offlineFn: () => getOfflineAstrologerPlansRaw(),
      });
      return (Array.isArray(rows) ? rows : []).map(mapPlanRow);
    },
    staleTime: 30_000,
    retry: 0,
  });

  // Live Enterprise Marketplace Listings (Honors placement targeting, active subscriptions, fair rotation, and all 14 profile visibility flags)
  const astrologersQuery = useQuery<LiveAstrologerRow[]>({
    queryKey: [
      'vaishyu-marketplace-listings',
      mode,
      effectiveDistrict ?? '',
      cityFilter,
      specializationFilter,
      searchQuery.trim(),
    ],
    queryFn: async () => {
      const rows = await fetchWithOfflineFallback({
        cacheKey: `astrologers-mkt-${mode}-${effectiveDistrict ?? 'all'}-${cityFilter}`,
        onlineFn: async () => {
          const res = await MithraApi.getMarketplaceListings({
            mode,
            district: effectiveDistrict,
            city: cityFilter !== 'All' ? cityFilter : undefined,
            specialization: specializationFilter !== 'All' ? specializationFilter : undefined,
            q: searchQuery.trim() || undefined,
            limit: 60,
          });
          return res?.items ?? [];
        },
        offlineFn: () => getOfflineAstrologersRaw(),
      });
      return (Array.isArray(rows) ? rows : []).map(mapMarketplaceListingRow);
    },
    staleTime: 20_000,
    retry: 0,
  });

  const livePlans = plansQuery.data ?? [];
  const visibleAstrologers = astrologersQuery.data ?? [];

  // Registration Form State (with dynamic DB State/District/City)
  const [regNameTa, setRegNameTa] = useState('');
  const [regNameEn, setRegNameEn] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regWhatsapp, setRegWhatsapp] = useState('');
  const [regState, setRegState] = useState('Tamil Nadu');
  const [regDistrict, setRegDistrict] = useState('Coimbatore');
  const [regCity, setRegCity] = useState('Pollachi');
  const [regQual, setRegQual] = useState('திருக்கணித ஜோதிட வல்லுநர்');
  const [regExp, setRegExp] = useState('8');
  const [regServices, setRegServices] = useState<AstrologerServiceKey[]>([
    'jathagam',
    'marriage_compatibility',
  ]);
  const [regLanguages, setRegLanguages] = useState('தமிழ், English');
  const [regAbout, setRegAbout] = useState('');
  const [regPlanId, setRegPlanId] = useState('');
  const [regCertName, setRegCertName] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [uploadedPhotoMediaId, setUploadedPhotoMediaId] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const selectedPlan = useMemo(
    () => livePlans.find((p) => p.id === regPlanId) ?? livePlans[0] ?? null,
    [livePlans, regPlanId]
  );

  // Cities matching the chosen district filter (from DB)
  const filteredCityOptions = useMemo(() => {
    if (districtFilter === 'All') return dbCities;
    const dist = dbDistricts.find((d) => d.name_en.toLowerCase() === districtFilter.toLowerCase());
    if (!dist) return [];
    return dbCities.filter((c) => c.district_id === dist.id);
  }, [dbCities, dbDistricts, districtFilter]);

  // Districts matching registration state (from DB)
  const regStateDistricts = useMemo(() => {
    const st = dbStates.find((s) => s.name_en.toLowerCase() === regState.toLowerCase());
    if (!st) return dbDistricts;
    return dbDistricts.filter((d) => d.state_id === st.id);
  }, [dbStates, dbDistricts, regState]);

  const hasActiveFilters =
    districtFilter !== 'All' ||
    cityFilter !== 'All' ||
    specializationFilter !== 'All' ||
    searchQuery.trim().length > 0 ||
    mode !== 'all';

  const handleBack = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate('/');
  };

  const toggleService = (key: AstrologerServiceKey) => {
    setRegServices((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast(
        lang === 'ta'
          ? 'JPG, PNG அல்லது WebP புகைப்படம் மட்டுமே பதிவேற்ற முடியும்.'
          : 'Please choose a JPG, PNG, or WebP portrait photo.'
      );
      return;
    }
    setUploadingPhoto(true);
    try {
      const compressed = await compressPortraitToJpeg(file);
      setPhotoPreview(compressed.base64Data);
      const uploaded = await MithraApi.uploadAstrologerPhotoPublic(compressed);
      setUploadedPhotoMediaId(uploaded.mediaId);
      showToast(
        lang === 'ta'
          ? 'புகைப்படம் வெற்றிகரமாகப் பதிவேற்றப்பட்டது!'
          : 'Profile photo uploaded successfully!'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const isOff = msg === 'OFFLINE' || /fetch|network|abort/i.test(msg);
      showToast(
        isOff
          ? lang === 'ta'
            ? 'புகைப்படம் பதிவேற்ற இணைய இணைப்பு தேவை.'
            : 'Internet connection is required to upload your photo.'
          : msg || 'Photo upload failed'
      );
      setUploadedPhotoMediaId(null);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDirectContact = (ast: LiveAstrologerRow, kind: 'whatsapp' | 'call') => {
    const href = kind === 'whatsapp' ? buildWhatsAppHref(ast, lang) : buildCallHref(ast);
    if (!href) return;
    void MithraApi.trackAstrologerClick(ast.id, kind).catch(() => {});
    if (kind === 'whatsapp') {
      window.open(href, '_blank', 'noopener,noreferrer');
    } else {
      window.location.href = href;
    }
  };

  const handlePartnerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regNameEn.trim() || !/^[6-9]\d{9}$/.test(regMobile)) {
      showToast(
        lang === 'ta'
          ? 'ஜோதிடர் பெயர் மற்றும் சரியான 10 இலக்க மொபைல் எண்ணை உள்ளிடவும்.'
          : 'Please enter astrologer full name and a valid 10-digit mobile number.'
      );
      return;
    }
    if (!regCity.trim() || !regDistrict.trim()) {
      showToast(
        lang === 'ta' ? 'மாவட்டம் மற்றும் நகரத்தை உள்ளிடவும்.' : 'Please select district and enter city.'
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await MithraApi.registerAstrologerPublic({
        name: { ta: regNameTa.trim() || regNameEn.trim(), en: regNameEn.trim() },
        photoMediaId: uploadedPhotoMediaId,
        mobile: regMobile,
        whatsapp: /^[6-9]\d{9}$/.test(regWhatsapp) ? regWhatsapp : regMobile,
        state: regState || 'Tamil Nadu',
        district: regDistrict,
        city: regCity.trim(),
        qualification: {
          ta: regQual.trim() || 'பாரம்பரிய ஜோதிடர்',
          en: regQual.trim() || 'Traditional Vedic Astrologer',
        },
        experienceYears: Math.max(1, Math.min(80, Number(regExp) || 5)),
        services: regServices.length ? regServices : ['jathagam'],
        languages: regLanguages
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        about: {
          ta: regAbout.trim() || 'பாரம்பரிய திருக்கணித ஜோதிட ஆலோசனை மற்றும் ஜாதகப் பொருத்தம்.',
          en: regAbout.trim() || 'Traditional Thirukanitham astrology & horoscope consultation.',
        },
        adPlanId: selectedPlan?.id ?? null,
        targetScope: selectedPlan?.targetingScope ?? 'DISTRICT',
        targetLocations: [regDistrict],
        certificateName: regCertName.trim() || null,
      });

      setSubmittedRef(String(res.id ?? 'SUBMITTED'));
      setRegNameTa('');
      setRegNameEn('');
      setRegMobile('');
      setRegWhatsapp('');
      setRegAbout('');
      setRegCertName('');
      setPhotoPreview(null);
      setUploadedPhotoMediaId(null);
      showToast(
        lang === 'ta'
          ? 'ஜோதிடர் விண்ணப்பம் வெற்றிகரமாக சமர்ப்பிக்கப்பட்டது! நிர்வாகி ஒப்புதலுக்குப் பிறகு வெளியாகும்.'
          : 'Application submitted! Your profile will go live after Admin verification & approval.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const isOff = msg === 'OFFLINE' || /fetch|network|abort/i.test(msg);
      showToast(
        isOff
          ? lang === 'ta'
            ? 'புதிய ஜோதிடர் விண்ணப்பம் சமர்ப்பிக்க இணைய இணைப்பு தேவை.'
            : 'Internet connection is required to submit a new astrologer application.'
          : msg || 'Registration failed. Please verify inputs and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 animate-mithra-page">
      {/* DEEP EMERALD HEADER WITH SOUTH INDIAN TEMPLE GOPURAM SILHOUETTE */}
      <section className="relative overflow-hidden rounded-2xl border border-[#C59B27]/60 bg-[#08241B] px-4 py-4 text-[#FAF7F0] shadow-[0_10px_28px_-10px_rgba(8,36,27,0.5)] sm:px-6 sm:py-5">
        <img
          src="/assets/hero-temple-dawn.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-45"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#061E16]/95 via-[#0F3D2E]/88 to-[#0F3D2E]/62"
        />
        <TempleGopuramBackdrop />

        <div className="relative z-10 flex flex-col gap-3">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
              <button
                type="button"
                onClick={handleBack}
                aria-label={lang === 'ta' ? 'பின்செல்' : 'Go back'}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E5C76B]/35 bg-white/10 text-[#FAF7F0] transition hover:bg-white/20 active:scale-95"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>

              <div className="hidden shrink-0 sm:block">
                <MithraBrandEmblem size={42} />
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#E5C76B]">
                  <Sparkles className="h-3 w-3 shrink-0" />
                  <span className="truncate">
                    {lang === 'ta'
                      ? 'வைஷ்யூ தமிழ் காலண்டர் • சரிபார்க்கப்பட்ட ஜோதிடர்கள்'
                      : 'Vaishyu Tamil Calendar • Verified Astrologers'}
                  </span>
                </div>
                <h1 className="mt-0.5 font-serif text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                  {lang === 'ta' ? 'ஜோதிடர் ஆலோசனை' : 'Astrologers Directory'}
                </h1>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5C76B]/20 pt-3">
            <p className="text-xs leading-snug text-[#E6EFEA]/90 sm:text-[13px]">
              {lang === 'ta'
                ? 'நிர்வாகியால் சரிபார்க்கப்பட்ட ஜோதிடர்களை நேரடியாக தொடர்பு கொள்ளுங்கள்'
                : 'Connect directly with Admin-verified Tamil astrologers via WhatsApp or Call'}
            </p>

            <div className="grid w-full grid-cols-2 rounded-xl border border-[#E5C76B]/30 bg-[#08241B]/55 p-1 text-xs font-bold sm:w-auto">
              <button
                type="button"
                onClick={() => setTab('directory')}
                className={`rounded-lg px-3 py-1.5 transition ${
                  tab === 'directory'
                    ? 'bg-[#C59B27] text-[#08241B] shadow-xs'
                    : 'text-[#FAF7F0]/85 hover:text-white'
                }`}
              >
                {lang === 'ta' ? 'ஜோதிடர்கள் பட்டியல்' : 'Directory'}
              </button>
              <button
                type="button"
                onClick={() => setTab('partner')}
                className={`flex items-center justify-center gap-1 rounded-lg px-3 py-1.5 transition ${
                  tab === 'partner'
                    ? 'bg-[#C59B27] text-[#08241B] shadow-xs'
                    : 'text-[#FAF7F0]/85 hover:text-white'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5 shrink-0" />
                <span>{lang === 'ta' ? 'ஜோதிடர் பதிவு' : 'Register Astrologer'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {tab === 'directory' ? (
        <>
          {/* Discovery Mode Pills + Search + Dynamic DB Location & Specialization Filters */}
          <section aria-label={lang === 'ta' ? 'ஜோதிடர் வடிகட்டிகள்' : 'Astrologer Filters'} className="space-y-3">
            {/* Marketplace View Modes */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  ['all', 'அனைத்தும்', 'All'],
                  ['featured', 'சிறப்பு', 'Featured'],
                  ['nearby', 'அருகில்', 'Nearby'],
                  ['district', 'மாவட்டம்', 'District-wise'],
                  ['specialization', 'சேவை', 'Specialization'],
                  ['premium', 'பிரீமியம்', 'Premium'],
                ] as const
              ).map(([val, taLbl, enLbl]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setMode(val)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                    mode === val
                      ? 'border-[#0F3D2E] bg-[#0F3D2E] text-[#F6DC84] shadow-xs'
                      : 'border-[#DFC78A] bg-[#FFFDF5] text-[#0F3D2E] hover:bg-[#FBF5E6]'
                  }`}
                >
                  {lang === 'ta' ? taLbl : enLbl}
                </button>
              ))}
            </div>

            {/* Search Box */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A67C12]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === 'ta'
                    ? 'ஜோதிடர் பெயர், நகரம் அல்லது மாவட்டம் தேடுங்கள்...'
                    : 'Search astrologer name, city or district...'
                }
                className="w-full rounded-xl border-[1.5px] border-[#C59B27]/70 bg-white py-2.5 pl-10 pr-4 text-xs font-semibold text-[#0F3D2E] outline-none transition focus:border-[#0F3D2E] sm:text-sm"
              />
            </div>

            {/* Dynamic DB District, City & Specialization Dropdowns */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
              <div className="space-y-1">
                <label htmlFor="astrologer-district-filter" className="block pl-1 text-xs font-bold text-[#0F3D2E]">
                  {lang === 'ta' ? 'மாவட்டம்' : 'District'}
                </label>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A67C12]" />
                  <select
                    id="astrologer-district-filter"
                    value={districtFilter}
                    onChange={(e) => {
                      setDistrictFilter(e.target.value);
                      setCityFilter('All');
                    }}
                    className="w-full appearance-none rounded-xl border-[1.5px] border-[#C59B27]/80 bg-[#FBF5E6] py-2.5 pl-9 pr-8 text-[13px] font-semibold text-[#0F3D2E] outline-none transition focus:border-[#0F3D2E] sm:text-sm"
                  >
                    <option value="All">{lang === 'ta' ? 'அனைத்து மாவட்டங்கள்' : 'All Districts'}</option>
                    {dbDistricts.map((dist) => (
                      <option key={dist.id} value={dist.name_en}>
                        {lang === 'ta' ? dist.name_ta : dist.name_en}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C680E]" />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="astrologer-city-filter" className="block pl-1 text-xs font-bold text-[#0F3D2E]">
                  {lang === 'ta' ? 'நகரம்' : 'City'}
                </label>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A67C12]" />
                  <select
                    id="astrologer-city-filter"
                    value={cityFilter}
                    onChange={(e) => setCityFilter(e.target.value)}
                    className="w-full appearance-none rounded-xl border-[1.5px] border-[#C59B27]/80 bg-[#FBF5E6] py-2.5 pl-9 pr-8 text-[13px] font-semibold text-[#0F3D2E] outline-none transition focus:border-[#0F3D2E] sm:text-sm"
                  >
                    <option value="All">{lang === 'ta' ? 'அனைத்து நகரங்கள்' : 'All Cities'}</option>
                    {filteredCityOptions.map((city) => (
                      <option key={city.id} value={city.name_en}>
                        {lang === 'ta' ? city.name_ta : city.name_en}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C680E]" />
                </div>
              </div>

              <div className="col-span-2 space-y-1 sm:col-span-1">
                <label htmlFor="astrologer-service-filter" className="block pl-1 text-xs font-bold text-[#0F3D2E]">
                  {lang === 'ta' ? 'ஜோதிட சேவை' : 'Specialization'}
                </label>
                <div className="relative">
                  <Sparkles className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A67C12]" />
                  <select
                    id="astrologer-service-filter"
                    value={specializationFilter}
                    onChange={(e) => setSpecializationFilter(e.target.value)}
                    className="w-full appearance-none rounded-xl border-[1.5px] border-[#C59B27]/80 bg-[#FBF5E6] py-2.5 pl-9 pr-8 text-[13px] font-semibold text-[#0F3D2E] outline-none transition focus:border-[#0F3D2E] sm:text-sm"
                  >
                    <option value="All">{lang === 'ta' ? 'அனைத்து சேவைகள்' : 'All Specializations'}</option>
                    {ASTROLOGER_SERVICES.map((svc) => (
                      <option key={svc.key} value={svc.key}>
                        {t(svc.label, lang)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C680E]" />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1.5 px-1 text-xs text-[#55645C]">
              <span className="font-semibold text-[#0F3D2E]">
                {astrologersQuery.isLoading
                  ? lang === 'ta' ? 'ஜோதிடர் விவரங்கள் ஏற்றுகிறது…' : 'Loading verified astrologers…'
                  : lang === 'ta'
                    ? `${visibleAstrologers.length} சரிபார்க்கப்பட்ட ஜோதிடர்கள்`
                    : `${visibleAstrologers.length} Verified Astrologer${visibleAstrologers.length === 1 ? '' : 's'}`}
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('all');
                    setSearchQuery('');
                    setDistrictFilter('All');
                    setCityFilter('All');
                    setSpecializationFilter('All');
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-[#C59B27]/60 bg-[#FBF5E6] px-2.5 py-0.5 text-[11px] font-bold text-[#7A5B0B] transition hover:bg-[#F4E6C3]"
                >
                  <RotateCcw className="h-3 w-3" />
                  {lang === 'ta' ? 'வடிகட்டி நீக்கு' : 'Reset'}
                </button>
              )}
            </div>
          </section>

          {/* Verified Astrologers List */}
          {astrologersQuery.isLoading ? (
            <div className="space-y-3">
              {[1, 2].map((n) => (
                <div key={n} className="h-36 animate-pulse rounded-2xl border border-[#E2CFA0] bg-[#FFFDF5]" />
              ))}
            </div>
          ) : visibleAstrologers.length === 0 ? (
            <div className="rounded-2xl border border-[#DFC78A] bg-white px-5 py-10 text-center shadow-sm">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FBF5E6] text-[#A67C12]">
                <UserPlus className="h-6 w-6" />
              </div>
              <h2 className="mt-3 font-serif text-base font-bold text-[#0F3D2E]">
                {hasActiveFilters
                  ? lang === 'ta'
                    ? 'தேர்ந்தெடுத்த வடிகட்டியில் ஜோதிடர்கள் கிடைக்கவில்லை'
                    : 'No verified astrologers found for the selected filter'
                  : lang === 'ta'
                    ? 'விரைவில் சரிபார்க்கப்பட்ட ஜோதிடர்கள் இணைக்கப்படுவார்கள்'
                    : 'Verified astrologers will appear here once approved'}
              </h2>
              <p className="mt-1 text-xs text-[#5C665E]">
                {lang === 'ta'
                  ? 'நீங்கள் ஜோதிடராக இருந்தால், இப்போதே உங்கள் விவரங்களைப் பதிவு செய்து நிர்வாகி ஒப்புதல் பெறலாம்.'
                  : 'Are you a practicing Tamil astrologer? Register your profile for Admin verification and listing.'}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('all');
                      setSearchQuery('');
                      setDistrictFilter('All');
                      setCityFilter('All');
                      setSpecializationFilter('All');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#C59B27] bg-[#FBF5E6] px-4 py-2 text-xs font-bold text-[#0F3D2E]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {lang === 'ta' ? 'அனைத்தையும் காட்டு' : 'Show All'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTab('partner')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-4 py-2 text-xs font-bold text-[#F6DC84] shadow-sm transition hover:bg-[#15523E]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {lang === 'ta' ? 'ஜோதிடராகப் பதிவு செய்யுங்கள்' : 'Register as Astrologer'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              {visibleAstrologers.map((ast, idx) => {
                const isPremium = ast.showPremiumBadge;
                const whatsappHref = buildWhatsAppHref(ast, lang);
                const callHref = buildCallHref(ast);

                const serviceNames = ast.services.map((sk) => {
                  const found = ASTROLOGER_SERVICES.find((s) => s.key === sk);
                  return found ? t(found.label, lang) : sk;
                });

                const locParts = [
                  ast.city ? localizeDbPlace(ast.city) : null,
                  ast.district ? localizeDbPlace(ast.district) : null,
                  ast.state && !ast.city && !ast.district ? localizeDbPlace(ast.state) : null,
                ].filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i);
                const locationLabel = locParts.join(', ');

                return (
                  <article
                    key={ast.id}
                    style={{ animationDelay: `${Math.min(idx * 45, 220)}ms` }}
                    className={`animate-mithra-page relative overflow-hidden rounded-2xl bg-white transition-shadow duration-200 hover:shadow-[0_10px_28px_-10px_rgba(15,61,46,0.22)] ${
                      isPremium
                        ? 'border-[1.5px] border-[#C59B27] shadow-[0_6px_22px_-8px_rgba(197,155,39,0.28)]'
                        : 'border border-[#E2CFA0] shadow-[0_6px_20px_-10px_rgba(15,61,46,0.16)]'
                    }`}
                  >
                    {isPremium && (
                      <div className="h-1 w-full bg-gradient-to-r from-[#0F3D2E] via-[#C59B27] to-[#0F3D2E]" />
                    )}

                    <div className="flex items-stretch gap-2 p-2.5 min-[400px]:gap-2.5 min-[400px]:p-3 sm:gap-4 sm:p-4 md:gap-5 md:p-5">
                      <Link
                        to={`/astrologers/${ast.id}`}
                        className="flex flex-col items-center justify-start pt-0.5 pb-2 transition hover:opacity-95"
                        aria-label={`${t(ast.name, lang)} profile`}
                      >
                        <AstrologerPhotoFrame
                          photoUrl={ast.photoUrl}
                          name={t(ast.name, lang)}
                          initials={ast.initials}
                          verified={ast.showVerificationBadge}
                          lang={lang}
                        />
                      </Link>

                      <div className="min-w-0 flex-1 space-y-1 sm:space-y-1.5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <Link
                            to={`/astrologers/${ast.id}`}
                            className="break-words font-serif text-[14px] font-extrabold leading-snug text-[#0F3D2E] hover:underline decoration-[#C59B27] underline-offset-2 min-[400px]:text-[15px] sm:text-lg"
                          >
                            {t(ast.name, lang)}
                          </Link>
                          {isPremium && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#C59B27]/60 bg-[#FBF3DC] px-2 py-0.5 text-[10px] font-bold text-[#7A5B0B]">
                              <Crown className="h-3 w-3 shrink-0" />
                              {ast.planLabel ? t(ast.planLabel, lang) : lang === 'ta' ? 'பிரீமியம்' : 'Premium'}
                            </span>
                          )}
                        </div>

                        {ast.qualification && t(ast.qualification, lang) && (
                          <p className="break-words text-[11.5px] font-medium leading-snug text-[#4E5E56] sm:text-[13px]">
                            {t(ast.qualification, lang)}
                          </p>
                        )}

                        <div className="space-y-1 pt-0.5 text-[11.5px] leading-snug text-[#263830] min-[400px]:text-[12px] sm:text-[13px]">
                          {ast.experienceYears !== null && (
                            <div className="flex items-start gap-1.5">
                              <Award className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B38616]" />
                              <span className="min-w-0 break-words">
                                <span className="font-semibold text-[#5C6B63]">
                                  {lang === 'ta' ? 'அனுபவம்:' : 'Experience:'}
                                </span>{' '}
                                <span className="font-bold text-[#0F3D2E]">
                                  {lang === 'ta' ? `${ast.experienceYears} வருடங்கள்` : `${ast.experienceYears} Years`}
                                </span>
                              </span>
                            </div>
                          )}

                          {locationLabel && (
                            <div className="flex items-start gap-1.5">
                              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B38616]" />
                              <span className="min-w-0 break-words">
                                <span className="font-semibold text-[#5C6B63]">
                                  {lang === 'ta' ? 'இடம்:' : 'Location:'}
                                </span>{' '}
                                <span className="font-semibold text-[#15241E]">{locationLabel}</span>
                              </span>
                            </div>
                          )}

                          {ast.languages.length > 0 && (
                            <div className="flex items-start gap-1.5">
                              <Globe className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B38616]" />
                              <span className="min-w-0 break-words text-[#263830]">
                                {ast.languages.join(', ')}
                              </span>
                            </div>
                          )}

                          {serviceNames.length > 0 && (
                            <div className="flex items-start gap-1.5 pt-0.5">
                              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B38616]" />
                              <div className="min-w-0 flex-1 break-words">
                                <span className="font-semibold text-[#5C6B63]">
                                  {lang === 'ta' ? 'சேவைகள்:' : 'Services:'}
                                </span>{' '}
                                <span className="font-medium text-[#0F3D2E]">{serviceNames.join(', ')}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {(whatsappHref || callHref) && (
                        <div className="flex w-[86px] shrink-0 flex-col justify-center gap-2 min-[400px]:w-[98px] sm:w-[134px] sm:gap-2.5 sm:border-l sm:border-[#EFE6CE] sm:pl-4 md:w-[148px]">
                          {whatsappHref && (
                            <button
                              type="button"
                              onClick={() => handleDirectContact(ast, 'whatsapp')}
                              aria-label={`WhatsApp ${t(ast.name, lang)}`}
                              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1 rounded-xl bg-[#16A34A] px-1.5 py-2 text-[11px] font-bold text-white shadow-[0_4px_12px_-4px_rgba(22,163,74,0.65)] transition hover:bg-[#15803D] active:scale-[0.98] min-[400px]:gap-1.5 min-[400px]:text-[12px] sm:min-h-[42px] sm:px-3 sm:text-[13px]"
                            >
                              <WhatsAppIcon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                              <span>WhatsApp</span>
                            </button>
                          )}

                          {callHref && (
                            <button
                              type="button"
                              onClick={() => handleDirectContact(ast, 'call')}
                              aria-label={`${lang === 'ta' ? 'அழைக்க' : 'Call'} ${t(ast.name, lang)}`}
                              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1 rounded-xl border border-[#C59B27]/50 bg-[#0F3D2E] px-1.5 py-2 text-[11.5px] font-bold text-[#FAF7F0] shadow-[0_4px_12px_-4px_rgba(15,61,46,0.55)] transition hover:bg-[#15523E] active:scale-[0.98] min-[400px]:gap-1.5 min-[400px]:text-[12px] sm:min-h-[42px] sm:px-3 sm:text-[13px]"
                            >
                              <Phone className="h-3.5 w-3.5 shrink-0 text-[#E5C76B]" />
                              <span>{lang === 'ta' ? 'அழைக்க' : 'Call'}</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <div className="rounded-xl border border-[#E6DEC8] bg-[#FBF6EA] px-4 py-2.5 text-center text-[11px] text-[#5C665E]">
            <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-[#15803D]" />
            {lang === 'ta'
              ? 'நிர்வாகி சரிபார்ப்பு மற்றும் ஒப்புதல் பெற்ற ஜோதிடர்கள் மட்டுமே இந்தப் பட்டியலில் இடம்பெறுவர்.'
              : 'Only astrologers verified and approved by Vaishyu Tamil Calendar Administration appear in this directory.'}
          </div>
        </>
      ) : (
        /* PARTNER REGISTRATION PLANS (DYNAMIC ADMIN PRICING & FEATURES) + PHOTO UPLOAD FORM */
        <div className="space-y-5">
          <div className="rounded-2xl border border-[#C59B27]/50 bg-[#FBF3DC]/70 p-4 text-xs text-[#5C4408]">
            <ShieldCheck className="mr-1.5 inline h-4 w-4 text-[#0F3D2E]" />
            <b>
              {lang === 'ta'
                ? 'ஜோதிடர் பதிவு திட்டங்கள் & சரிபார்ப்பு:'
                : 'Astrologer Registration Plans & Verification:'}
            </b>{' '}
            {lang === 'ta'
              ? 'கீழே உள்ள திட்டங்களில் உங்களுக்குப் பொருத்தமானதைத் தேர்வு செய்து உங்கள் புகைப்படத்துடன் விண்ணப்பிக்கவும். நிர்வாகி சரிபார்த்து ஒப்புதல் அளித்த பின்னரே உங்கள் விவரம் பொதுவில் வெளியாகும்.'
              : 'Choose a listing plan below and submit your profile with your portrait photo. Profiles are published only after Admin verification and approval.'}
          </div>

          {/* Live Admin-Configured Plans with Dynamic Features */}
          <div className="space-y-2">
            <h2 className="font-serif text-base font-extrabold text-[#0F3D2E]">
              {lang === 'ta' ? 'ஜோதிடர் பதிவு திட்டங்கள்' : 'Astrologer Registration Plans'}
            </h2>
            {plansQuery.isLoading ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-36 animate-pulse rounded-2xl border border-[#E6DEC8] bg-white" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {livePlans.map((plan) => {
                  const isSel = (selectedPlan?.id ?? regPlanId) === plan.id;
                  const unitLbl = VALIDITY_UNIT_LABELS[plan.validityUnit] ?? VALIDITY_UNIT_LABELS.DAYS;
                  const activeFeatKeys = Object.entries(plan.features)
                    .filter(([, enabled]) => Boolean(enabled))
                    .map(([k]) => k);
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setRegPlanId(plan.id)}
                      className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                        isSel
                          ? 'border-[#0F3D2E] bg-[#E6F2ED] ring-2 ring-[#0F3D2E]/20'
                          : 'border-[#E6DEC8] bg-white hover:border-[#C59B27]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <PillBadge tone={plan.showCrown ? 'gold' : 'green'}>
                            {plan.showCrown && <Crown className="h-3 w-3" />}
                            {t(plan.displayLabel, lang)}
                          </PillBadge>
                          <span className="text-[10.5px] font-bold text-[#5C665E]">
                            {plan.validityValue} {t(unitLbl, lang)}
                          </span>
                        </div>
                        <div className="mt-2 font-serif text-base font-bold text-[#0F3D2E]">
                          {t(plan.name, lang)}
                        </div>
                        <div className="mt-1 font-serif text-2xl font-extrabold text-[#0F3D2E] tabular-nums">
                          ₹{plan.priceInr.toLocaleString('en-IN')}
                        </div>
                        <div className="mt-1 text-[11px] text-[#5C665E]">
                          {t(plan.description, lang) || plan.placement}
                        </div>

                        {activeFeatKeys.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {activeFeatKeys.slice(0, 5).map((fk) => (
                              <span
                                key={fk}
                                className="rounded-full border border-[#C59B27]/40 bg-[#FBF3DC] px-2 py-0.5 text-[9.5px] font-bold text-[#0F3D2E]"
                              >
                                ✓ {PLAN_FEATURE_LABELS[fk] ? t(PLAN_FEATURE_LABELS[fk], lang) : fk}
                              </span>
                            ))}
                            {activeFeatKeys.length > 5 && (
                              <span className="text-[9.5px] font-bold text-[#7A5B0B]">
                                +{activeFeatKeys.length - 5}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="mt-2.5 border-t border-[#E6DEC8]/70 pt-1.5 text-[10px] font-semibold text-[#7A5B0B]">
                        {lang === 'ta' ? 'வரம்பு:' : 'Scope:'} {plan.targetingScope.replace('_', ' ')} ·{' '}
                        {lang === 'ta' ? 'இடங்கள்:' : 'Slots:'} {plan.activeSlots}/{plan.maxSlots}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {submittedRef && (
            <div className="rounded-2xl border-2 border-[#15803D] bg-[#ECFDF5] p-4 text-xs text-[#14532D] shadow-sm">
              <div className="flex items-center gap-2 font-serif text-sm font-extrabold">
                <CheckCircle2 className="h-5 w-5 text-[#15803D]" />
                <span>
                  {lang === 'ta'
                    ? 'உங்கள் ஜோதிடர் பதிவு விண்ணப்பம் சமர்ப்பிக்கப்பட்டது!'
                    : 'Your Astrologer Registration Application Has Been Submitted!'}
                </span>
              </div>
              <p className="mt-1">
                {lang === 'ta'
                  ? 'நிர்வாகி உங்கள் விவரங்கள் மற்றும் புகைப்படத்தைச் சரிபார்த்து ஒப்புதல் அளித்தவுடன் உங்கள் சுயவிவரம் ஆப் மற்றும் இணையதளத்தில் வெளியிடப்படும்.'
                  : 'Our Admin team will review your details and photo. Once approved, your profile will immediately appear in the verified directory.'}
              </p>
            </div>
          )}

          {/* New Astrologer Registration Form with Real Portrait Photo Upload */}
          <MithraCard className="p-5">
            <h3 className="font-serif text-base font-bold text-[#0F3D2E]">
              {lang === 'ta'
                ? 'புதிய ஜோதிடர் பதிவு விண்ணப்பம்'
                : 'New Astrologer Registration Application'}
            </h3>
            <form onSubmit={handlePartnerSubmit} className="mt-4 space-y-4 text-xs">
              <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-dashed border-[#C59B27] bg-[#FDFBF4] p-3.5">
                <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#C59B27] bg-[#0F3D2E]/10">
                  {photoPreview ? (
                    <>
                      <img src={photoPreview} alt="Preview" className="h-full w-full object-cover object-top" />
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoPreview(null);
                          setUploadedPhotoMediaId(null);
                          if (photoInputRef.current) photoInputRef.current.value = '';
                        }}
                        className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white"
                        aria-label="Remove photo"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </>
                  ) : (
                    <Camera className="h-7 w-7 text-[#8C680E]" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="font-bold text-[#0F3D2E]">
                    {lang === 'ta' ? 'ஜோதிடர் புகைப்படம் பதிவேற்றம் (Profile Photo)' : 'Astrologer Portrait Photo Upload'}
                  </div>
                  <p className="text-[11px] text-[#5C665E]">
                    {lang === 'ta'
                      ? 'தெளிவான முகப் புகைப்படம் (JPG / PNG / WebP) பதிவேற்றவும் — இது பயனர்களுக்கு பட்டியலில் காட்டப்படும்.'
                      : 'Upload a clear portrait photo (JPG / PNG / WebP) to display on your public directory card.'}
                  </p>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoSelect}
                    className="hidden"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => photoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-3.5 py-2 text-[11.5px] font-bold text-[#F6DC84] transition hover:bg-[#15523E] disabled:opacity-60"
                    >
                      {uploadingPhoto ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {uploadingPhoto
                          ? lang === 'ta' ? 'பதிவேற்றுகிறது...' : 'Uploading...'
                          : photoPreview
                            ? lang === 'ta' ? 'புகைப்படம் மாற்று' : 'Change Photo'
                            : lang === 'ta' ? 'புகைப்படம் தேர்வு செய்' : 'Upload Photo'}
                      </span>
                    </button>
                    {uploadedPhotoMediaId && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#15803D]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {lang === 'ta' ? 'பதிவேற்றப்பட்டது' : 'Uploaded'}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">
                    {lang === 'ta' ? 'பெயர் (தமிழில்)' : 'Name (Tamil)'}
                  </label>
                  <input
                    value={regNameTa}
                    onChange={(e) => setRegNameTa(e.target.value)}
                    placeholder="ஜோதிடர் பெயர்"
                    className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">
                    {lang === 'ta' ? 'பெயர் (ஆங்கிலத்தில்) *' : 'Name (English) *'}
                  </label>
                  <input
                    required
                    value={regNameEn}
                    onChange={(e) => setRegNameEn(e.target.value)}
                    placeholder="Astrologer Full Name"
                    className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">
                    {lang === 'ta' ? 'மொபைல் எண் *' : 'Mobile Number *'}
                  </label>
                  <input
                    required
                    value={regMobile}
                    onChange={(e) => setRegMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="9842212345"
                    className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">
                    {lang === 'ta' ? 'WhatsApp எண்' : 'WhatsApp Number'}
                  </label>
                  <input
                    value={regWhatsapp}
                    onChange={(e) => setRegWhatsapp(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder={lang === 'ta' ? 'காலியாக விட்டால் மொபைல் எண்' : 'Same as mobile if blank'}
                    className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">
                    {lang === 'ta' ? 'மாநிலம் *' : 'State *'}
                  </label>
                  <select
                    value={regState}
                    onChange={(e) => {
                      setRegState(e.target.value);
                      setRegDistrict('');
                    }}
                    className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                  >
                    {dbStates.map((st) => (
                      <option key={st.id} value={st.name_en}>
                        {lang === 'ta' ? `${st.name_ta} (${st.name_en})` : st.name_en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">
                    {lang === 'ta' ? 'மாவட்டம் *' : 'District *'}
                  </label>
                  <select
                    required
                    value={regDistrict}
                    onChange={(e) => setRegDistrict(e.target.value)}
                    className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                  >
                    <option value="">{lang === 'ta' ? 'மாவட்டம் தேர்வு செய்க' : 'Select District'}</option>
                    {regStateDistricts.map((d) => (
                      <option key={d.id} value={d.name_en}>
                        {lang === 'ta' ? `${d.name_ta} (${d.name_en})` : d.name_en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">
                    {lang === 'ta' ? 'நகரம் / ஊர் *' : 'City / Town *'}
                  </label>
                  <input
                    required
                    value={regCity}
                    onChange={(e) => setRegCity(e.target.value)}
                    placeholder={lang === 'ta' ? 'எ.கா: பொள்ளாச்சி' : 'e.g. Pollachi'}
                    className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">
                    {lang === 'ta' ? 'ஜோதிடத் தகுதி / பட்டம் *' : 'Astrology Qualification *'}
                  </label>
                  <input
                    required
                    value={regQual}
                    onChange={(e) => setRegQual(e.target.value)}
                    className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">
                    {lang === 'ta' ? 'அனுபவம் (வருடங்கள்)' : 'Experience (Years)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={70}
                    value={regExp}
                    onChange={(e) => setRegExp(e.target.value)}
                    className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">
                    {lang === 'ta' ? 'மொழிகள்' : 'Languages'}
                  </label>
                  <input
                    value={regLanguages}
                    onChange={(e) => setRegLanguages(e.target.value)}
                    placeholder="தமிழ், English"
                    className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block font-semibold text-[#0F3D2E]">
                  {lang === 'ta' ? 'வழங்கும் ஜோதிட சேவைகள்' : 'Astrology Services Offered'}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {ASTROLOGER_SERVICES.map((svc) => {
                    const active = regServices.includes(svc.key);
                    return (
                      <button
                        key={svc.key}
                        type="button"
                        onClick={() => toggleService(svc.key)}
                        className={`rounded-full px-3 py-1 font-semibold transition ${
                          active
                            ? 'bg-[#0F3D2E] text-[#FBF3DC]'
                            : 'border border-[#E6DEC8] bg-[#FDFBF4] text-[#4A564E]'
                        }`}
                      >
                        {t(svc.label, lang)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">
                    {lang === 'ta' ? 'ஜோதிடர் குறிப்பு / அனுபவ விவரம்' : 'About the Astrologer'}
                  </label>
                  <textarea
                    rows={2}
                    value={regAbout}
                    onChange={(e) => setRegAbout(e.target.value)}
                    placeholder={
                      lang === 'ta'
                        ? 'சிறப்புத் துறைகள், ஜோதிட பாரம்பரியம், ஆலோசனை நேரம்...'
                        : 'Specializations, lineage, consultation hours...'
                    }
                    className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">
                    {lang === 'ta' ? 'சான்றிதழ் / பதிவு எண் (விருப்பம்)' : 'Certificate / Reg. Reference (Optional)'}
                  </label>
                  <input
                    value={regCertName}
                    onChange={(e) => setRegCertName(e.target.value)}
                    placeholder={lang === 'ta' ? 'எ.கா: திருக்கணித ஜோதிட சான்றிதழ்' : 'e.g. Thirukanitham Diploma Cert'}
                    className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
                  />
                  {selectedPlan && (
                    <div className="mt-2 rounded-xl bg-[#FBF5E6] px-3 py-1.5 text-[11px] font-bold text-[#0F3D2E]">
                      {lang === 'ta' ? 'தேர்ந்தெடுத்த திட்டம்:' : 'Selected Plan:'}{' '}
                      {t(selectedPlan.name, lang)} — ₹{selectedPlan.priceInr.toLocaleString('en-IN')} ({selectedPlan.validityValue}{' '}
                      {t(VALIDITY_UNIT_LABELS[selectedPlan.validityUnit] ?? VALIDITY_UNIT_LABELS.DAYS, lang)})
                    </div>
                  )}
                </div>
              </div>

              <MithraButton type="submit" variant="gold" size="lg" disabled={submitting || uploadingPhoto}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                {submitting
                  ? lang === 'ta' ? 'சமர்ப்பிக்கிறது...' : 'Submitting...'
                  : lang === 'ta'
                    ? 'நிர்வாகி ஒப்புதலுக்கு சமர்ப்பிக்கவும்'
                    : 'Submit for Admin Approval'}
              </MithraButton>
            </form>
          </MithraCard>
        </div>
      )}
    </div>
  );
}
