/**
 * @mithra/api-client — Unified Production REST Client for Vaishyu Tamil Calendar
 * Connects all three applications to the SAME Google Cloud Run Backend (`vaishyu-api`):
 *   1. User Website (apps/user-web -> https://vaishyutamilcalendar.in)
 *   2. Android App (apps/mobile Capacitor in.vaishyutamilcalendar.app)
 *   3. Admin Panel (apps/admin-web -> https://admin.vaishyutamilcalendar.in)
 */
import type {
  AdvertisementConfigState,
  AstrologerProfile,
  CalendarYearRecord,
  HolidayItem,
  HoroscopeEntry,
  MithraAdsStateBundle,
  MuhurthamRecord,
  PanchangamDailyRecord,
  RasiCode,
  SystemSettings,
  UserProfile,
} from '@mithra/types';

export interface ApiEnvelope<T> {
  ok: boolean;
  data: T;
  meta?: Record<string, unknown>;
  error?: { code: string; message: string; details?: unknown; requestId?: string };
}

export interface PublicBootstrapResponse {
  contentVersion: number;
  updatedAt: string;
  settings: Partial<SystemSettings>;
  calendarYears: CalendarYearRecord[];
  locations?: Array<Record<string, unknown>>;
  panchangamOverrides?: Record<string, Partial<PanchangamDailyRecord> & { updatedAt?: string }>;
  horoscopeOverrides?: Record<string, Partial<HoroscopeEntry> & { updatedAt?: string }>;
  astrologers?: AstrologerProfile[];
  customHolidays?: HolidayItem[];
  customMuhurthams?: MuhurthamRecord[];
  unpublishedIds?: {
    muhurtham: string[];
    festival: string[];
    vratham: string[];
    gochara: string[];
  };
  subscriptionPlan?: {
    priceInr?: number;
    price_inr?: number;
    durationDays?: number;
    duration_days?: number;
  };
  adConfig?: AdvertisementConfigState | null;
  mithraAds?: MithraAdsStateBundle | null;
}

const USER_TOKEN_KEY = 'vaishyu_user_api_token_v2';
const STAFF_TOKEN_KEY = 'vaishyu_staff_api_token_v2';

type AsyncTokenProvider = () => Promise<string | null> | string | null;

let userTokenProvider: AsyncTokenProvider | null = null;
let staffTokenProvider: AsyncTokenProvider | null = null;

/**
 * Registers Firebase Auth ID token providers (`auth.currentUser.getIdToken()`)
 * so every authenticated request automatically uses a live, verified Firebase ID token.
 */
export function registerTokenProviders(providers: {
  getUserToken?: AsyncTokenProvider | null;
  getStaffToken?: AsyncTokenProvider | null;
}): void {
  if (providers.getUserToken !== undefined) userTokenProvider = providers.getUserToken;
  if (providers.getStaffToken !== undefined) staffTokenProvider = providers.getStaffToken;
}

const LOCAL_API_OVERRIDE_KEY = 'vaishyu_local_api_override_v1';

export function getLocalApiOverride(): string | null {
  try {
    const val = localStorage.getItem(LOCAL_API_OVERRIDE_KEY);
    return val && val.trim() ? val.trim().replace(/\/+$/, '') : null;
  } catch {
    return null;
  }
}

export function setLocalApiOverride(url: string | null): void {
  try {
    if (url && url.trim()) {
      localStorage.setItem(LOCAL_API_OVERRIDE_KEY, url.trim().replace(/\/+$/, ''));
    } else {
      localStorage.removeItem(LOCAL_API_OVERRIDE_KEY);
    }
  } catch {
    // Ignore storage restrictions
  }
}

export function resolveApiBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location) {
    const { hostname } = window.location;
    if (hostname.endsWith('vaishyutamilcalendar.in')) {
      return 'https://api.vaishyutamilcalendar.in';
    }
    const override = getLocalApiOverride();
    if (override) {
      return override;
    }
  }
  const envUrl = (import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_API_BASE_URL;
  if (envUrl && envUrl.trim()) {
    return envUrl.trim().replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location) {
    const { protocol, hostname } = window.location;
    const isCapacitorNative = Boolean(
      (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
    );
    if (isCapacitorNative || protocol === 'capacitor:' || (protocol === 'https:' && hostname === 'localhost')) {
      return 'https://api.vaishyutamilcalendar.in';
    }
    return `http://${hostname || 'localhost'}:8085`;
  }
  return 'http://localhost:8085';
}

export function getStoredUserToken(): string | null {
  try {
    return localStorage.getItem(USER_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredUserToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(USER_TOKEN_KEY, token);
    else localStorage.removeItem(USER_TOKEN_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

export function getStoredStaffToken(): string | null {
  try {
    return localStorage.getItem(STAFF_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredStaffToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(STAFF_TOKEN_KEY, token);
    else localStorage.removeItem(STAFF_TOKEN_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

function detectPlatformHeader(): 'ANDROID_APP' | 'WEBSITE' {
  try {
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    if (cap?.isNativePlatform?.()) return 'ANDROID_APP';
  } catch {
    // Ignore
  }
  return 'WEBSITE';
}

function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  }
  const str = qs.toString();
  return str ? `?${str}` : '';
}

async function resolveBearerToken(authKind: 'none' | 'user' | 'staff', explicitToken?: string): Promise<string | null> {
  if (explicitToken) return explicitToken;
  if (authKind === 'user') {
    const live = userTokenProvider ? await userTokenProvider() : null;
    return live || getStoredUserToken();
  }
  if (authKind === 'staff') {
    const live = staffTokenProvider ? await staffTokenProvider() : null;
    return live || getStoredStaffToken();
  }
  return null;
}

async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    authKind?: 'none' | 'user' | 'staff';
    bearerToken?: string;
    staffIdHeader?: string;
    timeoutMs?: number;
  } = {}
): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('OFFLINE');
  }
  const { method = 'GET', body, authKind = 'none', bearerToken, staffIdHeader, timeoutMs = 10_000 } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const platform = detectPlatformHeader();
  const headers: Record<string, string> = {
    'X-Vaishyu-Platform': platform,
    'X-Mithra-Platform': platform,
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const token = await resolveBearerToken(authKind, bearerToken);
  if (token) headers.Authorization = `Bearer ${token}`;
  const isProdDomain =
    typeof window !== 'undefined' && Boolean(window.location?.hostname?.endsWith('vaishyutamilcalendar.in'));
  if (authKind === 'staff' && staffIdHeader && !token && !isProdDomain) {
    // Legacy local-only preview compatibility when Firebase Staff Auth is not configured
    headers['X-Mithra-Staff-Id'] = staffIdHeader;
  }

  try {
    const res = await fetch(`${resolveApiBaseUrl()}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const raw = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      const errObj = raw.error as { message?: string } | string | undefined;
      const msg = typeof errObj === 'string' ? errObj : errObj?.message || `HTTP ${res.status}`;
      throw new Error(msg);
    }
    // Unwrap Fastify v2 `{ ok: true, data }` envelope seamlessly while supporting flat legacy payloads
    if (raw && raw.ok === true && 'data' in raw) {
      return raw.data as T;
    }
    return raw as T;
  } finally {
    clearTimeout(timer);
  }
}

export const MithraApi = {
  // ==========================================================================
  // 1. HEALTH, PUBLIC BOOTSTRAP, CALENDAR & PANCHANGAM
  // ==========================================================================
  health: () => apiRequest<{ service: string; version?: string; database?: { ok: boolean; contentVersion: number | null } }>('/health'),

  getPublicBootstrap: () => apiRequest<PublicBootstrapResponse>('/api/v1/public/bootstrap'),
  getLocations: () => apiRequest<Array<Record<string, unknown>>>('/api/v1/public/locations'),
  getMasters: () => apiRequest<Record<string, unknown>>('/api/v1/public/masters'),

  getCalendarYears: () => apiRequest<CalendarYearRecord[]>('/api/v1/calendar/years'),
  getCalendarMonth: (year: number, month: number) =>
    apiRequest<Record<string, unknown>>(`/api/v1/calendar/month${buildQuery({ year, month })}`),
  getCalendarDay: (
    date: string,
    locationId = 'pollachi',
    coords?: { lat?: number; lon?: number; elevationM?: number; timezone?: string }
  ) =>
    apiRequest<Record<string, unknown>>(
      `/api/v1/calendar/day/${encodeURIComponent(date)}${buildQuery({
        locationId,
        lat: coords?.lat,
        lon: coords?.lon,
        elevationM: coords?.elevationM,
        timezone: coords?.timezone ?? 'Asia/Kolkata',
      })}`
    ),
  convertToTamilDate: (date: string) =>
    apiRequest<Record<string, unknown>>(`/api/v1/calendar/convert/to-tamil${buildQuery({ date })}`),
  convertToEnglishDate: (year: number, tamilMonthId: number, tamilDay: number) =>
    apiRequest<Record<string, unknown>>(
      `/api/v1/calendar/convert/to-english${buildQuery({ year, tamilMonthId, tamilDay })}`
    ),
  getDailyPanchangam: (
    date: string,
    locationId = 'pollachi',
    coords?: { lat?: number; lon?: number; elevationM?: number; timezone?: string }
  ) =>
    apiRequest<Record<string, unknown>>(
      `/api/v1/panchangam/daily${buildQuery({
        date,
        locationId,
        lat: coords?.lat,
        lon: coords?.lon,
        elevationM: coords?.elevationM,
        timezone: coords?.timezone ?? 'Asia/Kolkata',
      })}`
    ),
  getDailyChandrashtamam: (date: string, locationId = 'pollachi') =>
    apiRequest<Record<string, unknown>>(`/api/v1/panchangam/chandrashtamam${buildQuery({ date, locationId })}`),
  getMonthlyChandrashtamam: (year: number, month: number, rasiCode: number, locationId = 'pollachi') =>
    apiRequest<Record<string, unknown>>(
      `/api/v1/panchangam/chandrashtamam/monthly${buildQuery({ year, month, rasiCode, locationId })}`
    ),

  // ==========================================================================
  // 2. ASTROLOGY, RASI, NAKSHATRA, GOCHARA, JATHAGAM & CULTURAL DATA
  // ==========================================================================
  getRasiPalan: (
    period: 'daily' | 'weekly' | 'monthly' | 'yearly',
    periodKey?: string,
    rasiCode?: number,
    calendarSystem?: 'ENGLISH' | 'TAMIL'
  ) =>
    apiRequest<Record<string, unknown>>(
      `/api/v1/rasi-palan${buildQuery({ period, periodKey, rasiCode, calendarSystem })}`
    ),
  getNakshatraPalan: (
    period: 'daily' | 'weekly' | 'monthly' | 'yearly',
    periodKey?: string,
    nakshatraCode?: number,
    calendarSystem?: 'ENGLISH' | 'TAMIL'
  ) =>
    apiRequest<Record<string, unknown>>(
      `/api/v1/nakshatra-palan${buildQuery({ period, periodKey, nakshatraCode, calendarSystem })}`
    ),
  getDailyGochara: (date?: string) =>
    apiRequest<Record<string, unknown>>(`/api/v1/gochara/daily${buildQuery({ date })}`),
  getGocharaTransits: (year?: number, planet?: string) =>
    apiRequest<Array<Record<string, unknown>>>(`/api/v1/gochara/transits${buildQuery({ year, planet })}`),
  getFestivals: (year?: number, month?: number, category?: string) =>
    apiRequest<Array<Record<string, unknown>>>(`/api/v1/festivals${buildQuery({ year, month, category })}`),
  getMuhurthams: (year?: number, month?: number, category?: string) =>
    apiRequest<Array<Record<string, unknown>>>(`/api/v1/muhurthams${buildQuery({ year, month, category })}`),
  getVrathams: (year?: number, month?: number, type?: string) =>
    apiRequest<Array<Record<string, unknown>>>(`/api/v1/vrathams${buildQuery({ year, month, type })}`),
  getHolidays: (year?: number, type?: string) =>
    apiRequest<Array<Record<string, unknown>>>(`/api/v1/holidays${buildQuery({ year, type })}`),
  getTemples: (q?: string) =>
    apiRequest<Array<Record<string, unknown>>>(`/api/v1/temples${buildQuery({ q })}`),
  getTempleBySlug: (slug: string) =>
    apiRequest<Record<string, unknown>>(`/api/v1/temples/${encodeURIComponent(slug)}`),
  calculateJathagam: (payload: {
    birthDate: string;
    birthTime?: string | null;
    birthTimeAccuracy?: 'EXACT' | 'APPROXIMATE' | 'UNKNOWN';
    birthPlaceName?: string | null;
    latitude: number;
    longitude: number;
    timezone?: string;
    ayanamsaType?: 'LAHIRI_CHITRAPAKSHA' | 'TRUE_CHITRA' | 'KP' | 'RAMAN';
    lunarNodeMode?: 'TRUE_NODE' | 'MEAN_NODE';
    targetDate?: string;
  }) =>
    apiRequest<Record<string, unknown>>('/api/v1/jathagam/calculate', {
      method: 'POST',
      body: { timezone: 'Asia/Kolkata', ...payload },
      timeoutMs: 20_000,
    }),

  // ==========================================================================
  // 3. FIREBASE USER AUTH & ACCOUNT MANAGEMENT (/api/v1/auth/* & /api/v1/me/*)
  // ==========================================================================
  createFirebaseUserSession: (
    firebaseIdToken: string,
    payload: {
      displayName?: string;
      preferredLanguage?: 'ta' | 'en';
      locationId?: string;
      rasiCode?: RasiCode;
      nakshatraCode?: number;
    } = {}
  ) =>
    apiRequest<{ user: Record<string, unknown>; entitlements: Array<Record<string, unknown>>; archiveAccountRef: string }>(
      '/api/v1/auth/session',
      { method: 'POST', body: payload, authKind: 'user', bearerToken: firebaseIdToken }
    ),

  logoutUser: (fcmToken?: string) =>
    apiRequest<{ loggedOut: boolean }>('/api/v1/auth/logout', {
      method: 'POST',
      body: { fcmToken },
      authKind: 'user',
    }),

  getMe: () => apiRequest<Record<string, unknown>>('/api/v1/me', { authKind: 'user' }),

  updateMyProfile: (patch: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/api/v1/me/profile', {
      method: 'PATCH',
      body: patch,
      authKind: 'user',
    }),

  saveMyBirthDetails: (payload: {
    birthDate: string;
    birthTime: string;
    birthPlaceName: string;
    birthLatitude: number;
    birthLongitude: number;
    birthTimezone?: string;
    hasExactBirthTime?: boolean;
  }) =>
    apiRequest<Record<string, unknown>>('/api/v1/me/birth-details', {
      method: 'PUT',
      body: payload,
      authKind: 'user',
    }),

  updateNotificationPrefs: (patch: Record<string, boolean>) =>
    apiRequest<Record<string, unknown>>('/api/v1/me/notifications/preferences', {
      method: 'PATCH',
      body: patch,
      authKind: 'user',
    }),

  registerPushDevice: (payload: {
    platform: 'WEBSITE' | 'ANDROID_APP';
    fcmToken: string;
    deviceLabel?: string;
    appVersion?: string;
  }) =>
    apiRequest<Record<string, unknown>>('/api/v1/me/devices', {
      method: 'POST',
      body: payload,
      authKind: 'user',
    }),

  deactivatePushDevice: (deviceId: string) =>
    apiRequest<{ deactivated: boolean }>(`/api/v1/me/devices/${encodeURIComponent(deviceId)}`, {
      method: 'DELETE',
      authKind: 'user',
    }),

  getMyNotifications: (page = 1, limit = 20) =>
    apiRequest<{ items: Array<Record<string, unknown>>; unreadCount: number }>(
      `/api/v1/me/notifications${buildQuery({ page, limit })}`,
      { authKind: 'user' }
    ),
  markNotificationRead: (id: string) =>
    apiRequest<{ read: boolean }>(`/api/v1/me/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
      authKind: 'user',
    }),
  markAllNotificationsRead: () =>
    apiRequest<{ allRead: boolean }>('/api/v1/me/notifications/read-all', {
      method: 'POST',
      authKind: 'user',
    }),

  getSavedRecords: () => apiRequest<Array<Record<string, unknown>>>('/api/v1/me/saved-records', { authKind: 'user' }),
  createSavedRecord: (payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/api/v1/me/saved-records', { method: 'POST', body: payload, authKind: 'user' }),
  updateSavedRecord: (id: string, patch: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>(`/api/v1/me/saved-records/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: patch,
      authKind: 'user',
    }),
  deleteSavedRecord: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/v1/me/saved-records/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      authKind: 'user',
    }),

  getFavorites: () => apiRequest<Array<Record<string, unknown>>>('/api/v1/me/favorites', { authKind: 'user' }),
  upsertFavorite: (payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/api/v1/me/favorites', { method: 'PUT', body: payload, authKind: 'user' }),
  deleteFavorite: (itemKey: string) =>
    apiRequest<{ deleted: boolean }>(`/api/v1/me/favorites/${encodeURIComponent(itemKey)}`, {
      method: 'DELETE',
      authKind: 'user',
    }),

  getDailyReports: () => apiRequest<Record<string, unknown>>('/api/v1/me/daily-reports', { authKind: 'user' }),
  getMyPayments: () => apiRequest<Array<Record<string, unknown>>>('/api/v1/me/payments', { authKind: 'user' }),
  createPaymentOrder: (payload: { serviceType: 'BIODATA_PDF' | 'HOROSCOPE_SUBSCRIPTION' | 'ASTROLOGER_AD'; amountInr: number }) =>
    apiRequest<Record<string, unknown>>('/api/v1/payments/orders', { method: 'POST', body: payload, authKind: 'user' }),
  getBiodataOrders: () => apiRequest<Array<Record<string, unknown>>>('/api/v1/me/biodata/orders', { authKind: 'user' }),
  createBiodataOrder: (payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/api/v1/me/biodata/orders', { method: 'POST', body: payload, authKind: 'user' }),

  submitAccountDeletion: (reason: string, notes?: string) =>
    apiRequest<Record<string, unknown>>('/api/v1/me/account-deletion', {
      method: 'POST',
      body: { reason, notes },
      authKind: 'user',
    }),
  cancelAccountDeletion: () =>
    apiRequest<{ cancelled: boolean }>('/api/v1/me/account-deletion', {
      method: 'DELETE',
      authKind: 'user',
    }),
  submitFeedback: (payload: { category: string; subject: string; message: string }) =>
    apiRequest<Record<string, unknown>>('/api/v1/me/feedback', { method: 'POST', body: payload, authKind: 'user' }),

  // Legacy local dev OTP fallback (kept only for offline local preview when Firebase Web config is not set)
  verifyUserOtp: async (payload: {
    mobile: string;
    otp: string;
    name?: string;
    rasiCode?: RasiCode;
    nakshatraCode?: number;
    dob?: string;
    locationId?: string;
    language?: 'ta' | 'en';
  }) => {
    const res = await apiRequest<{ ok: boolean; token: string; user: UserProfile }>(
      '/api/v1/auth/otp/verify',
      { method: 'POST', body: payload }
    );
    if (res.token) setStoredUserToken(res.token);
    return res;
  },

  // ==========================================================================
  // 4. MARKETPLACE, MITHRA LOCAL ADS & ZERO-PII ANALYTICS
  // ==========================================================================
  getMarketplaceLocations: (params?: { stateId?: number; districtId?: number }) =>
    apiRequest<{
      states: Array<{ id: number; code: string; name_en: string; name_ta: string }>;
      districts: Array<{ id: number; state_id: number; name_en: string; name_ta: string }>;
      cities: Array<{ id: number; state_id: number; district_id: number; name_en: string; name_ta: string }>;
    }>(`/api/v1/marketplace/locations${buildQuery(params ?? {})}`),
  getMarketplacePlans: () =>
    apiRequest<Array<Record<string, unknown>>>('/api/v1/marketplace/plans'),
  getMarketplaceProfileSettings: () =>
    apiRequest<Record<string, unknown>>('/api/v1/marketplace/profile-settings'),
  getMarketplaceListings: (params: {
    placementType?: string;
    mode?: 'all' | 'featured' | 'nearby' | 'district' | 'specialization' | 'premium';
    state?: string;
    district?: string;
    city?: string;
    specialization?: string;
    q?: string;
    limit?: number;
  } = {}) =>
    apiRequest<{
      tieBreakMode: string;
      profileSettings: Record<string, unknown>;
      items: Array<Record<string, unknown>>;
    }>(`/api/v1/marketplace/listings${buildQuery(params)}`),

  // Enterprise Admin Astrologer Marketplace APIs
  adminMktGetAstrologers: (staffId: string, params?: { status?: string; district?: string; q?: string }) =>
    apiRequest<Array<Record<string, unknown>>>(`/api/v1/admin/marketplace/astrologers${buildQuery(params ?? {})}`, {
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminMktGetAstrologerHistory: (staffId: string, id: string) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/marketplace/astrologers/${encodeURIComponent(id)}/history`, {
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminMktChangeAstrologerStatus: (
    staffId: string,
    id: string,
    payload: {
      action: 'APPROVE' | 'REJECT' | 'SUSPEND' | 'REACTIVATE';
      adminRemarks?: string;
      rejectionReason?: string;
      authorizedFreeListing?: boolean;
    }
  ) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/marketplace/astrologers/${encodeURIComponent(id)}/status`, {
      method: 'POST',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminMktSoftDeleteAstrologer: (staffId: string, id: string) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/marketplace/astrologers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminMktGetPlans: (staffId: string) =>
    apiRequest<Array<Record<string, unknown>>>('/api/v1/admin/marketplace/plans', {
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminMktCreatePlan: (staffId: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/marketplace/plans', {
      method: 'POST',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminMktUpdatePlan: (staffId: string, id: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/marketplace/plans/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminMktDuplicatePlan: (staffId: string, id: string) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/marketplace/plans/${encodeURIComponent(id)}/duplicate`, {
      method: 'POST',
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminMktDeletePlan: (staffId: string, id: string) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/marketplace/plans/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminMktGetSubscriptions: (staffId: string, params?: { status?: string; paymentStatus?: string; astrologerId?: string }) =>
    apiRequest<Array<Record<string, unknown>>>(`/api/v1/admin/marketplace/subscriptions${buildQuery(params ?? {})}`, {
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminMktCreateSubscription: (staffId: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/marketplace/subscriptions', {
      method: 'POST',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminMktActivateSubscription: (staffId: string, id: string, payload?: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/marketplace/subscriptions/${encodeURIComponent(id)}/activate`, {
      method: 'POST',
      body: payload ?? {},
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminMktExtendSubscription: (staffId: string, id: string, payload: { extraValue: number; extraUnit: string; notes?: string }) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/marketplace/subscriptions/${encodeURIComponent(id)}/extend`, {
      method: 'POST',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminMktCancelSubscription: (staffId: string, id: string, reason?: string) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/marketplace/subscriptions/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
      body: { reason: reason || 'Cancelled by Admin' },
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminMktRunExpirySweep: (staffId: string) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/marketplace/subscriptions/run-expiry', {
      method: 'POST',
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminMktGetPlacements: (staffId: string, params?: { status?: string; placementType?: string; astrologerId?: string }) =>
    apiRequest<Array<Record<string, unknown>>>(`/api/v1/admin/marketplace/placements${buildQuery(params ?? {})}`, {
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminMktCreatePlacement: (staffId: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/marketplace/placements', {
      method: 'POST',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminMktUpdatePlacement: (staffId: string, id: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/marketplace/placements/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminMktDeletePlacement: (staffId: string, id: string) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/marketplace/placements/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminMktGetProfileSettings: (staffId: string) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/marketplace/profile-settings', {
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminMktUpdateProfileSettings: (staffId: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/marketplace/profile-settings', {
      method: 'PUT',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminMktGetSettings: (staffId: string) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/marketplace/settings', {
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminMktUpdateSettings: (staffId: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/marketplace/settings', {
      method: 'PUT',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminMktGetReports: (staffId: string, params?: { range?: string; from?: string; to?: string }) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/marketplace/reports${buildQuery(params ?? {})}`, {
      authKind: 'staff',
      staffIdHeader: staffId,
    }),

  getAstrologerPlans: () =>
    apiRequest<Array<Record<string, unknown>>>('/api/v1/astrologers/plans'),
  uploadAstrologerPhotoPublic: (payload: { mimeType: 'image/jpeg' | 'image/png' | 'image/webp'; base64Data: string }) =>
    apiRequest<{ mediaId: string; photoUrl: string }>('/api/v1/astrologers/upload-photo', {
      method: 'POST',
      body: payload,
      timeoutMs: 15_000,
    }),
  getAstrologers: (params: { district?: string; city?: string; service?: string; page?: number; limit?: number } = {}) =>
    apiRequest<Array<Record<string, unknown>>>(`/api/v1/astrologers${buildQuery(params)}`),
  getAstrologerById: (id: string) =>
    apiRequest<Record<string, unknown>>(`/api/v1/astrologers/${encodeURIComponent(id)}`),
  trackAstrologerClick: (id: string, kind: 'whatsapp' | 'call') =>
    apiRequest<Record<string, unknown>>(`/api/v1/astrologers/${encodeURIComponent(id)}/click`, {
      method: 'POST',
      body: { kind, platform: detectPlatformHeader() },
    }),
  registerAstrologerPublic: (payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/api/v1/astrologers/register', { method: 'POST', body: payload }),

  serveMithraAds: (placement: string, district?: string) =>
    apiRequest<{ placement: string; campaigns: Array<Record<string, unknown>> }>(
      `/api/v1/ads/mithra/serve${buildQuery({ platform: detectPlatformHeader(), placement, district })}`
    ),
  trackMithraAdEvent: (payload: {
    campaignId: string;
    placementKey: string;
    eventType: 'IMPRESSION' | 'CLICK' | 'WHATSAPP_CLICK' | 'CALL_CLICK';
    platform: 'WEBSITE' | 'ANDROID_APP';
    anonymousSessionId: string;
  }) => apiRequest<{ recorded: boolean }>('/api/v1/ads/mithra/event', { method: 'POST', body: payload }),

  sendAnalyticsHeartbeat: (payload: {
    sessionId: string;
    visitorTokenHash?: string;
    platform: 'WEBSITE' | 'ANDROID_APP';
    route: string;
    pageName: string;
    deviceCategory?: 'MOBILE' | 'TABLET' | 'DESKTOP';
    trafficSource?: string;
    referrerDomain?: string;
    isReturning?: boolean;
  }) => apiRequest<{ alive: boolean }>('/api/v1/analytics/heartbeat', { method: 'POST', body: payload }),

  sendAnalyticsPageView: (payload: {
    sessionId: string;
    platform: 'WEBSITE' | 'ANDROID_APP';
    route: string;
    pageName: string;
    deviceCategory?: 'MOBILE' | 'TABLET' | 'DESKTOP';
    trafficSource?: string;
  }) => apiRequest<{ recorded: boolean }>('/api/v1/analytics/pageview', { method: 'POST', body: payload }),

  // ==========================================================================
  // 5. ADMIN PANEL REST APIS (Firebase Staff ID Token + Server RBAC)
  // ==========================================================================
  getAdminMe: (bearerToken?: string) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/me', { authKind: 'staff', bearerToken }),

  getAdminDashboard: (range = 'this_month', from?: string, to?: string) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/dashboard${buildQuery({ range, from, to })}`, {
      authKind: 'staff',
    }),

  getAdminUsers: (params: Record<string, string | number | undefined> = {}) =>
    apiRequest<Array<Record<string, unknown>>>(`/api/v1/admin/users${buildQuery(params)}`, { authKind: 'staff' }),

  getAdminAuditLogs: (page = 1, limit = 50) =>
    apiRequest<Array<Record<string, unknown>>>(`/api/v1/admin/audit-logs${buildQuery({ page, limit })}`, {
      authKind: 'staff',
    }),

  getAdminCalendarYears: () =>
    apiRequest<CalendarYearRecord[]>('/api/v1/admin/calendar/years', { authKind: 'staff' }),

  adminGenerateYearWithEngine: (year: number, locationIds?: string[]) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/astrology-engine/generate-year/${year}`, {
      method: 'POST',
      body: { locationIds },
      authKind: 'staff',
      timeoutMs: 180_000,
    }),

  adminPreviewEnginePanchangam: (dateIst: string, locationId = 'pollachi') =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/astrology-engine/preview-panchangam', {
      method: 'POST',
      body: { dateIst, locationId },
      authKind: 'staff',
      timeoutMs: 15_000,
    }),

  getAdminAnalyticsLiveOverview: () =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/analytics/live-overview', { authKind: 'staff' }),
  getAdminAnalyticsLiveVisitors: () =>
    apiRequest<Array<Record<string, unknown>>>('/api/v1/admin/analytics/live-visitors', { authKind: 'staff' }),

  createAdminSignedUploadUrl: (payload: {
    bucketKind: 'public_media' | 'private_docs';
    folder: 'astrologers' | 'banners' | 'temples' | 'certificates';
    fileName: string;
    contentType: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
  }) =>
    apiRequest<{ bucket: string; objectPath: string; uploadUrl: string; publicUrl: string | null }>(
      '/api/v1/admin/media/signed-upload-url',
      { method: 'POST', body: payload, authKind: 'staff' }
    ),

  // Backward-compatible Admin methods (seamlessly forward to v2 routes)
  adminLogin: async (email: string) => {
    const res = await apiRequest<{ ok: boolean; token: string }>('/api/v1/admin/auth/login', {
      method: 'POST',
      body: { email },
    });
    if (res.token) setStoredStaffToken(res.token);
    return res;
  },
  getAdminState: (staffId: string) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/state', { authKind: 'staff', staffIdHeader: staffId }),
  adminGetAstrologers: (staffId: string) =>
    apiRequest<Array<Record<string, unknown>>>('/api/v1/admin/astrologers', {
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminUploadAstrologerPhoto: (
    staffId: string,
    payload: { mimeType: 'image/jpeg' | 'image/png' | 'image/webp'; base64Data: string }
  ) =>
    apiRequest<{ mediaId: string; photoUrl: string }>('/api/v1/admin/astrologers/upload-photo', {
      method: 'POST',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
      timeoutMs: 15_000,
    }),
  adminApproveAstrologer: (
    staffId: string,
    id: string,
    options?: { adPlanId?: string | null; targetScope?: string; targetLocations?: string[]; durationDays?: number }
  ) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/astrologers/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
      body: options ?? {},
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminRejectAstrologer: (staffId: string, id: string, reason: string) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/astrologers/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      body: { reason },
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCreateAstrologer: (staffId: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/astrologers', {
      method: 'POST',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminUpdateAstrologer: (staffId: string, id: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/astrologers/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminDeleteAstrologer: (staffId: string, id: string) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/astrologers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminGetAdPlans: (staffId: string) =>
    apiRequest<Array<Record<string, unknown>>>('/api/v1/admin/ad-plans', {
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminUpdateAdPlan: (staffId: string, id: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/ad-plans/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCreateAdPlan: (staffId: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/ad-plans', {
      method: 'POST',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminOverridePanchangam: (staffId: string, date: string, locationId: string, patch: Partial<PanchangamDailyRecord>) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/panchangam/overrides', {
      method: 'PUT',
      body: { dateIst: date, locationId, overridePayload: patch },
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminOverrideHoroscope: (staffId: string, period: string, rasiCode: RasiCode, patch: Partial<HoroscopeEntry>) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/horoscopes', {
      method: 'PUT',
      body: { period, rasiCode, ...patch },
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCreateCalendarYear: (staffId: string, year: number, tamilYearSpan?: { ta: string; en: string }) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/calendar/years', {
      method: 'POST',
      body: { year, tamilYearSpan },
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalendarYearAction: (staffId: string, year: number, action: 'calculate' | 'validate' | 'publish' | 'archive') =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/calendar/years/${year}/${action}`, {
      method: 'POST',
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminAddHoliday: (staffId: string, item: HolidayItem) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/holidays', {
      method: 'POST',
      body: item,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminAddMuhurtham: (staffId: string, item: MuhurthamRecord) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/muhurthams', {
      method: 'POST',
      body: item,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminToggleCultural: (staffId: string, kind: 'muhurtham' | 'festival' | 'vratham' | 'gochara', id: string) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/${kind}/${encodeURIComponent(id)}/toggle`, {
      method: 'POST',
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminProcessUserDeletion: (staffId: string, userId: string) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/users/${encodeURIComponent(userId)}/process-deletion`, {
      method: 'POST',
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminUpdateSettings: (staffId: string, patch: Partial<SystemSettings> & Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/settings', {
      method: 'PUT',
      body: patch,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),

  // Rolling 10-Year Lifetime System Monitoring & Control APIs
  getAdminRollingStatus: (staffId: string, referenceDateIst?: string) =>
    apiRequest<Record<string, unknown>>(
      `/api/v1/admin/rolling/status${buildQuery({ referenceDateIst })}`,
      { authKind: 'staff', staffIdHeader: staffId, timeoutMs: 20_000 }
    ),
  runAdminRollingJob: (
    staffId: string,
    jobType:
      | 'DAILY_PREDICTION'
      | 'WEEKLY_PREDICTION'
      | 'MONTHLY_PREDICTION'
      | 'YEARLY_PREDICTION'
      | 'CALENDAR_MAINTENANCE'
      | 'VALIDATION_AUDIT',
    payload: Record<string, unknown> = {}
  ) =>
    apiRequest<Record<string, unknown>>(
      `/api/v1/admin/rolling/run/${encodeURIComponent(jobType)}`,
      {
        method: 'POST',
        body: payload,
        authKind: 'staff',
        staffIdHeader: staffId,
        timeoutMs: 240_000,
      }
    ),
  retryAdminRollingRun: (staffId: string, runId: string) =>
    apiRequest<Record<string, unknown>>(
      `/api/v1/admin/rolling/runs/${encodeURIComponent(runId)}/retry`,
      {
        method: 'POST',
        body: {},
        authKind: 'staff',
        staffIdHeader: staffId,
        timeoutMs: 240_000,
      }
    ),
  retryAdminPredictionJob: (staffId: string, jobId: string) =>
    apiRequest<Record<string, unknown>>(
      `/api/v1/admin/predictions/jobs/${encodeURIComponent(jobId)}/retry`,
      {
        method: 'POST',
        body: {},
        authKind: 'staff',
        staffIdHeader: staffId,
        timeoutMs: 90_000,
      }
    ),

  // ==========================================================================
  // MATRIMONIAL BIODATA TEMPLATE CONFIG (Admin -> Public Live Sync)
  // ==========================================================================
  getPublicBiodataTemplate: () =>
    apiRequest<{ priceInr: number; configJson: Record<string, unknown>; updatedAt: string | null }>(
      '/api/v1/public/biodata/template'
    ),
  getAdminBiodataTemplate: (staffId: string) =>
    apiRequest<{ id: number; config_json: Record<string, unknown>; price_inr: number; updated_at: string | null }>(
      '/api/v1/admin/biodata/template',
      {
        authKind: 'staff',
        staffIdHeader: staffId,
      }
    ),
  updateAdminBiodataTemplate: (
    staffId: string,
    payload: { configJson: Record<string, unknown>; priceInr: number }
  ) =>
    apiRequest<{ id: number; config_json: Record<string, unknown>; price_inr: number; updated_at: string | null }>(
      '/api/v1/admin/biodata/template',
      {
        method: 'PUT',
        body: payload,
        authKind: 'staff',
        staffIdHeader: staffId,
      }
    ),

  // ==========================================================================
  // HOME PAGE OTHER SERVICES (இதர சேவைகள்) & CLICK ANALYTICS
  // ==========================================================================
  getPublicHomeServices: () =>
    apiRequest<{ items: Array<Record<string, unknown>> }>('/api/v1/public/home-services'),
  trackHomeServiceClick: (
    serviceId: string,
    payload: { anonymousSessionId?: string; platform?: 'WEBSITE' | 'ANDROID_APP' } = {}
  ) =>
    apiRequest<Record<string, unknown>>(
      `/api/v1/public/home-services/${encodeURIComponent(serviceId)}/click`,
      {
        method: 'POST',
        body: payload,
        timeoutMs: 5_000,
      }
    ),
  getAdminHomeServices: (staffId: string) =>
    apiRequest<{
      items: Array<Record<string, unknown>>;
      internalRoutes?: Array<{ path: string; labelTa: string; labelEn: string }>;
    }>('/api/v1/admin/home-services', {
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  createAdminHomeService: (staffId: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/home-services', {
      method: 'POST',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  updateAdminHomeService: (staffId: string, id: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/home-services/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  reorderAdminHomeServices: (
    staffId: string,
    orders: Array<{ id: string; displayOrder: number }>
  ) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/home-services/reorder', {
      method: 'POST',
      body: { orders },
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  deleteAdminHomeService: (staffId: string, id: string) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/home-services/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  uploadAdminHomeServiceImage: (
    staffId: string,
    payload: { fileName: string; mimeType: 'image/png' | 'image/jpeg' | 'image/webp'; base64Data: string }
  ) =>
    apiRequest<{ mediaId: string; imageUrl: string; mimeType: string; byteSize: number }>(
      '/api/v1/admin/home-services/upload-image',
      {
        method: 'POST',
        body: payload,
        authKind: 'staff',
        staffIdHeader: staffId,
        timeoutMs: 20_000,
      }
    ),
  getAdminHomeServiceAnalytics: (
    staffId: string,
    params: { fromDate?: string; toDate?: string; platform?: 'ALL' | 'WEBSITE' | 'ANDROID_APP' } = {}
  ) =>
    apiRequest<Record<string, unknown>>(
      `/api/v1/admin/home-services/analytics${buildQuery(params)}`,
      {
        authKind: 'staff',
        staffIdHeader: staffId,
      }
    ),
  adminSaveAdConfig: (staffId: string, config: AdvertisementConfigState) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/advertisement/adsense', {
      method: 'PUT',
      body: config.adsense,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminSaveMithraAds: (staffId: string, state: MithraAdsStateBundle) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/mithra-ads', {
      method: 'PUT',
      body: state,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),

  // ==========================================================================
  // 6. ENTERPRISE INDIA-WIDE FESTIVALS & TAMIL NADU GOVERNMENT HOLIDAYS
  // ==========================================================================
  getCalendarFestivalCategories: () =>
    apiRequest<Array<Record<string, unknown>>>('/api/v1/calendar/categories'),
  getCalendarFestivalRegions: () =>
    apiRequest<Array<Record<string, unknown>>>('/api/v1/calendar/regions'),
  getCalendarFestivalsV2: (params: { year: number; month?: number; category?: string; region?: string; holidayOnly?: boolean }) =>
    apiRequest<Array<Record<string, unknown>>>(`/api/v1/calendar/festivals${buildQuery(params)}`),
  getCalendarFestivalsByDate: (dateIst: string) =>
    apiRequest<{ dateIst: string; count: number; hasTnGovtHoliday: boolean; items: Array<Record<string, unknown>> }>(
      `/api/v1/calendar/festivals/date/${encodeURIComponent(dateIst)}`
    ),
  getCalendarTnHolidays: (year: number, region = 'TN') =>
    apiRequest<{ year: number; region: string; supported: boolean; message?: string; items: Array<Record<string, unknown>> }>(
      `/api/v1/calendar/holidays${buildQuery({ year, region })}`
    ),
  syncCalendarFestivalsOffline: (year: number, sinceVersion = 0, full = false) =>
    apiRequest<{
      year: number;
      upToDate: boolean;
      syncVersion: number;
      festivalWorkflowStatus: string;
      publishedAt?: string | null;
      categories: Array<Record<string, unknown>>;
      occurrences: Array<Record<string, unknown>>;
    }>(`/api/v1/calendar/festivals/sync${buildQuery({ year, sinceVersion, full })}`),

  adminCalGetFestivalDashboard: (staffId: string, year: number) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/calendar/festival-dashboard${buildQuery({ year })}`, {
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalGetCategories: (staffId: string) =>
    apiRequest<Array<Record<string, unknown>>>('/api/v1/admin/calendar/categories', {
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalCreateCategory: (staffId: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/calendar/categories', {
      method: 'POST',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalUpdateCategory: (staffId: string, id: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/calendar/categories/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalGetFestivals: (staffId: string, params?: Record<string, string | undefined>) =>
    apiRequest<Array<Record<string, unknown>>>(`/api/v1/admin/calendar/festivals${buildQuery(params ?? {})}`, {
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalCreateFestival: (staffId: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/calendar/festivals', {
      method: 'POST',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalUpdateFestival: (staffId: string, id: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/calendar/festivals/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalDeleteFestival: (staffId: string, id: string) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/calendar/festivals/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalGetOccurrences: (staffId: string, params?: Record<string, string | number | boolean | undefined>) =>
    apiRequest<Array<Record<string, unknown>>>(`/api/v1/admin/calendar/occurrences${buildQuery(params ?? {})}`, {
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalCreateOccurrence: (staffId: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/calendar/occurrences', {
      method: 'POST',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalUpdateOccurrence: (staffId: string, id: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/calendar/occurrences/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalDeleteOccurrence: (staffId: string, id: string) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/calendar/occurrences/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalVerifyOccurrence: (staffId: string, id: string, payload?: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/calendar/occurrences/${encodeURIComponent(id)}/verify`, {
      method: 'POST',
      body: payload ?? {},
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalApproveOccurrence: (staffId: string, id: string, notes?: string) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/calendar/occurrences/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
      body: { notes },
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalGetMissingReport: (staffId: string, year: number) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/calendar/years/${year}/missing-report`, {
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalGenerateYear: (staffId: string, year: number, payload?: { includeFixedDates?: boolean; includePanchangamObservances?: boolean }) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/calendar/years/${year}/generate`, {
      method: 'POST',
      body: payload ?? { includeFixedDates: true, includePanchangamObservances: true },
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalApproveYear: (staffId: string, year: number) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/calendar/years/${year}/approve`, {
      method: 'POST',
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalPublishYear: (staffId: string, year: number, payload?: { overrideValidation?: boolean; overrideReason?: string }) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/calendar/years/${year}/publish`, {
      method: 'POST',
      body: payload ?? {},
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalGetSources: (staffId: string) =>
    apiRequest<Array<Record<string, unknown>>>('/api/v1/admin/calendar/sources', {
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalCreateSource: (staffId: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/calendar/sources', {
      method: 'POST',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalGetAssets: (staffId: string) =>
    apiRequest<Array<Record<string, unknown>>>('/api/v1/admin/calendar/assets', {
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalUploadAsset: (staffId: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/calendar/assets', {
      method: 'POST',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
      timeoutMs: 20_000,
    }),
  adminCalValidateImport: (staffId: string, csvText: string) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/calendar/import/validate', {
      method: 'POST',
      body: { csvText },
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalCommitImport: (staffId: string, rows: Array<Record<string, unknown>>) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/calendar/import/commit', {
      method: 'POST',
      body: { rows },
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalGetFestivalSettings: (staffId: string) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/calendar/festival-settings', {
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalUpdateFestivalSettings: (staffId: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/calendar/festival-settings', {
      method: 'PUT',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminCalGetFestivalAuditLogs: (staffId: string, limit = 100) =>
    apiRequest<Array<Record<string, unknown>>>(`/api/v1/admin/calendar/festival-audit-logs${buildQuery({ limit })}`, {
      authKind: 'staff',
      staffIdHeader: staffId,
    }),

  // ==========================================================================
  // 8. ADMIN PUSH NOTIFICATION CONSOLE (Real PostgreSQL + Firebase FCM)
  // ==========================================================================
  adminPushGetDeviceSummary: (staffId: string) =>
    apiRequest<{
      totalActive: number;
      androidActive: number;
      webActive: number;
      firebaseCredentialsConfigured: boolean;
    }>('/api/v1/admin/notifications/devices/summary', {
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminPushGetCampaigns: (staffId: string) =>
    apiRequest<Array<Record<string, unknown>>>('/api/v1/admin/notifications/campaigns', {
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminPushCreateCampaign: (
    staffId: string,
    payload: {
      title: { ta: string; en: string };
      body: { ta: string; en: string };
      campaignType: 'FESTIVAL' | 'CHANDRASHTAMAM' | 'PREMIUM_HOROSCOPE' | 'CUSTOM';
      targetAudience: 'ALL' | 'ANDROID_APP' | 'WEBSITE';
      scheduledFor?: string;
    }
  ) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/notifications/campaigns', {
      method: 'POST',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
    }),
  adminPushSendCampaign: (
    staffId: string,
    id: string,
    payload?: { route?: string; language?: 'ta' | 'en' }
  ) =>
    apiRequest<{
      campaignId: string;
      status: string;
      targeted: number;
      successCount: number;
      failureCount: number;
      invalidTokens: string[];
      route: string;
    }>(`/api/v1/admin/notifications/campaigns/${encodeURIComponent(id)}/send`, {
      method: 'POST',
      body: payload ?? {},
      authKind: 'staff',
      staffIdHeader: staffId,
      timeoutMs: 30_000,
    }),
  adminPushSendTest: (
    staffId: string,
    payload: { fcmToken: string; title: string; body: string; route?: string }
  ) =>
    apiRequest<{
      targeted: number;
      successCount: number;
      failureCount: number;
      invalidTokens: string[];
      route: string;
    }>('/api/v1/admin/notifications/send-test', {
      method: 'POST',
      body: payload,
      authKind: 'staff',
      staffIdHeader: staffId,
      timeoutMs: 20_000,
    }),
  adminPushDeleteCampaign: (staffId: string, id: string) =>
    apiRequest<{ deleted: boolean; id: string }>(
      `/api/v1/admin/notifications/campaigns/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        authKind: 'staff',
        staffIdHeader: staffId,
      }
    ),

  // ==========================================================================
  // 9. ADMIN PAYMENTS & REVENUE (Real PostgreSQL legal archive)
  // ==========================================================================
  getAdminPayments: (
    params: { page?: number; limit?: number; status?: string; serviceType?: string } = {}
  ) =>
    apiRequest<Array<Record<string, unknown>>>(`/api/v1/admin/payments${buildQuery(params)}`, {
      authKind: 'staff',
    }),
  refundAdminPayment: (id: string) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/payments/${encodeURIComponent(id)}/refund`, {
      method: 'POST',
      authKind: 'staff',
    }),

  // ==========================================================================
  // 10. ADMIN STAFF ACCOUNTS & FIREBASE AUTH PASSWORD MANAGEMENT
  // ==========================================================================
  getAdminStaff: () =>
    apiRequest<{
      staffUsers: Array<Record<string, unknown>>;
      roles: Array<Record<string, unknown>>;
    }>('/api/v1/admin/staff', { authKind: 'staff' }),
  createAdminStaff: (payload: { name: string; email: string; password: string; roleId: string }) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/staff', {
      method: 'POST',
      body: payload,
      authKind: 'staff',
    }),
  resetAdminStaffPassword: (staffId: string, newPassword: string) =>
    apiRequest<{ updated: boolean; staffId: string }>(
      `/api/v1/admin/staff/${encodeURIComponent(staffId)}/password`,
      {
        method: 'PATCH',
        body: { newPassword },
        authKind: 'staff',
      }
    ),

  // ==========================================================================
  // 11. VAISHYU ADS MANAGER (Real PostgreSQL + Binary Media + Responsive Formats)
  // ==========================================================================
  adminAdsGetOverview: () =>
    apiRequest<{
      dateIst: string;
      summary: Record<string, number>;
      todayPerformance: Record<string, number>;
    }>('/api/v1/admin/mithra-ads/overview', { authKind: 'staff' }),
  adminAdsGetPlacements: () =>
    apiRequest<Array<Record<string, unknown>>>('/api/v1/admin/mithra-ads/placements', { authKind: 'staff' }),
  adminAdsGetCreatives: () =>
    apiRequest<Array<Record<string, unknown>>>('/api/v1/admin/mithra-ads/creatives', { authKind: 'staff' }),
  adminAdsUploadCreative: (payload: {
    title: string;
    fileName: string;
    mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
    base64Data: string;
    widthPx: number;
    heightPx: number;
    adFormat?: 'SQUARE' | 'DESKTOP_BANNER' | 'MOBILE_BANNER' | 'MEDIUM_RECTANGLE' | 'AUTO_RESPONSIVE';
    variant?: 'DESKTOP' | 'MOBILE' | 'UNIVERSAL';
  }) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/mithra-ads/creatives/upload', {
      method: 'POST',
      body: payload,
      authKind: 'staff',
      timeoutMs: 30_000,
    }),
  adminAdsGetAdvertisers: () =>
    apiRequest<Array<Record<string, unknown>>>('/api/v1/admin/mithra-ads/advertisers', { authKind: 'staff' }),
  adminAdsCreateAdvertiser: (payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/mithra-ads/advertisers', {
      method: 'POST',
      body: payload,
      authKind: 'staff',
    }),
  adminAdsGetCampaigns: () =>
    apiRequest<Array<Record<string, unknown>>>('/api/v1/admin/mithra-ads/campaigns', { authKind: 'staff' }),
  adminAdsCreateCampaign: (payload: {
    campaignName: string;
    advertiserId?: string;
    description?: string;
    bannerCreativeId: string;
    adFormat: 'SQUARE' | 'DESKTOP_BANNER' | 'MOBILE_BANNER' | 'MEDIUM_RECTANGLE' | 'AUTO_RESPONSIVE';
    startDateIst: string;
    endDateIst: string;
    displayPlatform: 'WEBSITE' | 'ANDROID_APP' | 'BOTH';
    selectedPlacements: string[];
    ctaType: 'WHATSAPP_ENQUIRY' | 'CALL_NOW' | 'VISIT_WEBSITE' | 'GET_DIRECTIONS' | 'CUSTOM_URL';
    ctaDestination: string;
    priority?: number;
    status?: 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'ACTIVE' | 'PAUSED' | 'EXPIRED' | 'REJECTED';
  }) =>
    apiRequest<Record<string, unknown>>('/api/v1/admin/mithra-ads/campaigns', {
      method: 'POST',
      body: payload,
      authKind: 'staff',
    }),
  adminAdsUpdateCampaign: (id: string, payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/mithra-ads/campaigns/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
      authKind: 'staff',
    }),
  adminAdsCampaignAction: (
    id: string,
    action: 'publish' | 'approve' | 'activate' | 'reject' | 'pause' | 'expire' | 'draft',
    reason?: string
  ) =>
    apiRequest<Record<string, unknown>>(
      `/api/v1/admin/mithra-ads/campaigns/${encodeURIComponent(id)}/${action}`,
      {
        method: 'POST',
        body: reason ? { reason } : {},
        authKind: 'staff',
      }
    ),
  adminAdsDeleteCampaign: (id: string) =>
    apiRequest<{ deleted: boolean; id: string }>(
      `/api/v1/admin/mithra-ads/campaigns/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        authKind: 'staff',
      }
    ),
};
