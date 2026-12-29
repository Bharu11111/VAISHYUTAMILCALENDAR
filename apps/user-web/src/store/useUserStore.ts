import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AstrologerProfile,
  BiodataDraft,
  BiodataTemplateConfig,
  CalendarYearRecord,
  HolidayItem,
  HoroscopeEntry,
  Language,
  LocationInfo,
  MuhurthamRecord,
  PanchangamDailyRecord,
  PaymentTransaction,
  RasiCode,
  SavedRecord,
  UserBirthDetails,
  UserProfile,
} from '@mithra/types';
import { MithraApi, setStoredUserToken } from '@mithra/api-client';
import { registerAndroidFcmDeviceIfNative, signOutFirebaseUser } from '../lib/firebase';
import { getOfflineManifest } from '../lib/offlineStore';
import {
  DEMO_ASTROLOGERS,
  DEMO_BIODATA_DRAFT,
  DEMO_BIODATA_TEMPLATE,
  DEMO_CALENDAR_YEARS,
  DEMO_SUBSCRIPTION_PLAN,
  DEMO_SYSTEM_SETTINGS,
  DEMO_USERS,
  findIndiaLocationById,
  getDefaultIndiaLocation,
  getLocalTodayInfo,
  resolveIndiaLocationById,
} from '@mithra/shared-utils';

const LOCAL_TODAY = getLocalTodayInfo();

export interface FavoriteItem {
  id: string;
  kind: 'festival' | 'nakshatra' | 'rasi' | 'muhurtham' | 'temple' | 'date';
  titleTa: string;
  titleEn: string;
  subtitleTa: string;
  subtitleEn: string;
  to: string;
}

export interface DeletionRequestRecord {
  ticketId: string;
  reason: string;
  notes?: string;
  submittedAt: string;
  scheduledPurgeDate: string;
  status: 'SUBMITTED_DEMO' | 'CANCELLED_DEMO';
}

export interface AppNotificationItem {
  id: string;
  category: 'festival' | 'horoscope' | 'muhurtham' | 'account';
  title: { ta: string; en: string };
  body: { ta: string; en: string };
  time: string;
  link: string;
  read: boolean;
}

export interface PendingOtpContext {
  mode: 'login' | 'register' | 'recovery';
  name: string;
  mobile: string;
  returnTo: string;
  rasiCode?: RasiCode;
  nakshatraCode?: number;
  dob?: string;
  locationId?: string;
}

interface UserPrototypeState {
  lang: Language;
  fontScale: 'normal' | 'large';
  locationId: string;
  selectedLocation: LocationInfo;
  selectedDate: string; // Automatically detected from user's local date & timezone
  detectedTimezone: string;
  availableYears: CalendarYearRecord[]; // Only PUBLISHED & ARCHIVED years visible to public users
  isAuthenticated: boolean;
  user: UserProfile;
  savedRecords: SavedRecord[];
  reminderEnabledMap: Record<string, boolean>;
  favorites: FavoriteItem[];
  premiumSubscribed: boolean;
  premiumExpiresAt: string;
  subscriptionPlanPrice: number;
  subscriptionDurationDays: number;
  biodataTemplate: BiodataTemplateConfig;
  biodataDraft: BiodataDraft;
  biodataHistory: { id: string; name: string; generatedAt: string; amountInr: number; language: Language }[];
  astrologers: AstrologerProfile[];
  payments: PaymentTransaction[];
  ecosystemShortcuts: typeof DEMO_SYSTEM_SETTINGS.ecosystemShortcuts;
  // Shared Backend Live Sync State (Admin -> Central API -> Website & Android App)
  backendConnected: boolean;
  contentVersion: number;
  panchangamOverrides: Record<string, Partial<PanchangamDailyRecord>>;
  horoscopeOverrides: Record<string, Partial<HoroscopeEntry>>;
  customHolidays: HolidayItem[];
  customMuhurthams: MuhurthamRecord[];
  unpublishedIds: { muhurtham: string[]; festival: string[]; vratham: string[]; gochara: string[] };
  syncFromBackend: () => Promise<void>;
  // UI Modals & Preview Auth/Account Flow State
  authModalOpen: boolean;
  locationModalOpen: boolean;
  notificationsOpen: boolean;
  toast: string | null;
  pendingOtpContext: PendingOtpContext | null;
  deletionRequest: DeletionRequestRecord | null;
  notifications: AppNotificationItem[];

  // Actions
  setLang: (lang: Language) => void;
  setFontScale: (scale: 'normal' | 'large') => void;
  setLocationId: (locationId: string) => void;
  setSelectedLocation: (loc: LocationInfo) => void;
  setSelectedDate: (date: string) => void;
  setAuthModalOpen: (open: boolean) => void;
  setLocationModalOpen: (open: boolean) => void;
  setNotificationsOpen: (open: boolean) => void;
  showToast: (msg: string) => void;
  clearToast: () => void;
  toggleReminderEnabled: (id: string) => void;
  toggleFavorite: (item: FavoriteItem) => void;
  setPendingOtpContext: (ctx: PendingOtpContext | null) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  mockLogin: (payload: {
    name: string;
    mobile: string;
    rasiCode?: RasiCode;
    nakshatraCode?: number;
    dob?: string;
    locationId?: string;
  }) => void;
  mockLogout: () => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  updateMobileNumber: (newMobile: string) => void;
  updateBirthDetails: (details: UserBirthDetails) => void;
  requestAccountDeletion: () => void;
  submitAccountDeletionRequest: (reason: string, notes?: string) => DeletionRequestRecord;
  cancelAccountDeletionRequest: () => void;
  addSavedRecord: (rec: Omit<SavedRecord, 'id' | 'createdAt'>) => void;
  removeSavedRecord: (id: string) => void;

  activatePremiumSubscription: () => void;
  updateBiodataDraft: (updater: (prev: BiodataDraft) => BiodataDraft) => void;
  completeBiodataPayment: () => void;
  trackAstrologerClick: (id: string, kind: 'whatsapp' | 'call') => void;
  submitAstrologerRegistration: (profile: Omit<AstrologerProfile, 'id' | 'createdAt' | 'impressions' | 'whatsappClicks' | 'callClicks' | 'verificationStatus' | 'adStatus' | 'isDemoData'>) => void;
}

export const useUserStore = create<UserPrototypeState>()(
  persist(
    (set, get) => ({
      lang: 'ta',
      fontScale: 'normal',
      locationId: 'chennai',
      selectedLocation: getDefaultIndiaLocation(),
      selectedDate: LOCAL_TODAY.isoDate,
      detectedTimezone: LOCAL_TODAY.timezone,
      availableYears: DEMO_CALENDAR_YEARS.filter(
        (y) => y.status === 'PUBLISHED' || y.status === 'ARCHIVED'
      ),
      isAuthenticated: false,
      user: DEMO_USERS[0],
      savedRecords: [
        { id: 'sr-1', type: 'saved_date', title: 'ஏகாதசி விரதம்', date: '2027-01-04', notes: 'மகாவிஷ்ணு வழிபாடு', createdAt: '2027-01-01' },
        { id: 'sr-2', type: 'saved_date', title: 'பிரதோஷம்', date: '2027-01-06', notes: 'மாலை 4:30 சிவ தரிசனம்', createdAt: '2027-01-02' },
        { id: 'sr-3', type: 'saved_date', title: 'தைப் பொங்கல் 2027', date: '2027-01-14', notes: 'காலை 7:30 பொங்கல் சுப நேரம்', createdAt: '2027-01-10' },
        { id: 'sr-4', type: 'birthday', title: 'அம்மா பிறந்தநாள் (Mom Birthday)', date: '2027-03-19', notes: 'கோவில் அர்ச்சனை', createdAt: '2027-01-02' },
        { id: 'sr-5', type: 'anniversary', title: 'திருமண நாள் (Wedding Anniversary)', date: '2027-05-24', notes: 'பழனி தரிசனம் திட்டம்', createdAt: '2027-01-05' },
      ],
      reminderEnabledMap: {
        'sr-1': true,
        'sr-2': true,
        'sr-3': true,
        'sr-4': true,
        'sr-5': false,
      },
      favorites: [
        { id: 'fav-pongal', kind: 'festival', titleTa: 'தைப் பொங்கல்', titleEn: 'Thai Pongal', subtitleTa: '14 ஜனவரி 2027 · தை 1', subtitleEn: '14 Jan 2027 · Thai 1', to: '/festivals' },
        { id: 'fav-thiruvonam', kind: 'nakshatra', titleTa: 'திருவோணம் நட்சத்திரம்', titleEn: 'Thiruvonam Nakshatra', subtitleTa: '22வது நட்சத்திரம் · சந்திரன் ஆட்சி', subtitleEn: '22nd Star · Moon Lord', to: '/nakshatra' },
        { id: 'fav-rasi', kind: 'rasi', titleTa: 'ராசி பலன் (ரிஷபம்)', titleEn: 'Rasi Palan (Rishabam)', subtitleTa: 'தினசரி & வார ராசி பலன்கள்', subtitleEn: 'Daily & Weekly Predictions', to: '/horoscope' },
        { id: 'fav-muhurtham', kind: 'muhurtham', titleTa: 'சுப முகூர்த்த நாட்கள்', titleEn: 'Subha Muhurtham Dates', subtitleTa: 'திருமணம் & கிரகப்பிரவேசம்', subtitleEn: 'Marriage & Grihapravesam', to: '/muhurtham' },
        { id: 'fav-meenakshi', kind: 'temple', titleTa: 'மீனாட்சி அம்மன் கோவில்', titleEn: 'Meenakshi Amman Temple', subtitleTa: 'மதுரை · சித்திரை திருவிழா', subtitleEn: 'Madurai · Chithirai Festival', to: '/temples' },
      ],
      premiumSubscribed: false,
      premiumExpiresAt: '2027-02-13',
      subscriptionPlanPrice: DEMO_SUBSCRIPTION_PLAN.priceInr,
      subscriptionDurationDays: DEMO_SUBSCRIPTION_PLAN.durationDays,
      biodataTemplate: DEMO_BIODATA_TEMPLATE,
      biodataDraft: DEMO_BIODATA_DRAFT,
      biodataHistory: [
        { id: 'bio-hist-1', name: 'திவ்யா சுப்பிரமணியம் (Demo Sample)', generatedAt: '2027-01-12 10:15 IST', amountInr: 10, language: 'ta' },
      ],
      astrologers: DEMO_ASTROLOGERS,
      payments: [
        {
          id: 'upay-1',
          transactionRef: 'DEMO_RZP_8101',
          userId: 'usr-01',
          userName: DEMO_USERS[0].name,
          serviceType: 'BIODATA_PDF',
          amountInr: 10,
          status: 'SUCCESS',
          method: 'UPI (Mock)',
          createdAt: '2027-01-12 10:15 IST',
          isDemoData: true,
        },
      ],
      ecosystemShortcuts: DEMO_SYSTEM_SETTINGS.ecosystemShortcuts,
      backendConnected: false,
      contentVersion: 0,
      panchangamOverrides: {},
      horoscopeOverrides: {},
      customHolidays: [],
      customMuhurthams: [],
      unpublishedIds: { muhurtham: [], festival: [], vratham: [], gochara: [] },

      syncFromBackend: async () => {
        try {
          const data = await MithraApi.getPublicBootstrap();
          const normalizedYears = Array.isArray(data.calendarYears)
            ? data.calendarYears.map((y) => {
                const raw = y as unknown as Record<string, unknown>;
                const span = (raw.tamilYearSpan ?? raw.tamil_year_span ?? { ta: '', en: '' }) as { ta: string; en: string };
                return {
                  year: Number(raw.year),
                  status: String(raw.status ?? 'PUBLISHED') as CalendarYearRecord['status'],
                  tamilYearSpan: span,
                  daysCount: Number(raw.daysCount ?? raw.days_count ?? 365),
                  calculationCompleted: Boolean(raw.calculationCompleted ?? raw.calculation_completed ?? true),
                  validationCompleted: Boolean(raw.validationCompleted ?? raw.validation_completed ?? true),
                  engineVersion: String(raw.engineVersion ?? raw.engine_version ?? 'thirukanitham-de440s'),
                  publishedAt: (raw.publishedAt ?? raw.published_at) as string | undefined,
                  isDemoData: false,
                };
              })
            : [];
          set((state) => ({
            backendConnected: true,
            contentVersion: data.contentVersion,
            availableYears: normalizedYears.length ? normalizedYears : state.availableYears,
            astrologers: data.astrologers?.length ? data.astrologers : state.astrologers,
            panchangamOverrides: data.panchangamOverrides || {},
            horoscopeOverrides: data.horoscopeOverrides || {},
            customHolidays: data.customHolidays || [],
            customMuhurthams: data.customMuhurthams || [],
            unpublishedIds: data.unpublishedIds || state.unpublishedIds,
            subscriptionPlanPrice:
              data.subscriptionPlan?.priceInr ??
              data.subscriptionPlan?.price_inr ??
              state.subscriptionPlanPrice,
            subscriptionDurationDays:
              data.subscriptionPlan?.durationDays ??
              data.subscriptionPlan?.duration_days ??
              state.subscriptionDurationDays,
          }));
        } catch {
          // Graceful offline fallback — load verified 10-year calendar catalog from bundled offline pack
          try {
            const manifest = await getOfflineManifest();
            const rawYears = Array.isArray(manifest?.calendarYears)
              ? (manifest.calendarYears as Record<string, unknown>[])
              : [];
            if (rawYears.length > 0) {
              const offlineYears: CalendarYearRecord[] = rawYears.map((raw) => ({
                year: Number(raw.year),
                status: String(raw.status ?? 'PUBLISHED') as CalendarYearRecord['status'],
                tamilYearSpan: (raw.tamil_year_span ?? { ta: '', en: '' }) as { ta: string; en: string },
                daysCount: Number(raw.days_count ?? 365),
                calculationCompleted: true,
                validationCompleted: true,
                engineVersion: String(raw.engine_version ?? 'thirukanitham-de440s'),
                publishedAt: raw.published_at as string | undefined,
                isDemoData: false,
              }));
              set({ backendConnected: false, availableYears: offlineYears });
              return;
            }
          } catch {
            // Keep existing persisted availableYears
          }
          set({ backendConnected: false });
        }
      },
      authModalOpen: false,
      locationModalOpen: false,
      notificationsOpen: false,
      toast: null,
      pendingOtpContext: null,
      deletionRequest: null,
      notifications: [
        {
          id: 'notif-1',
          category: 'festival',
          title: { ta: 'தைப் பொங்கல் நல்வாழ்த்துக்கள்!', en: 'Happy Thai Pongal!' },
          body: {
            ta: 'பொங்கல் வைக்கும் சுப நேரம்: காலை 07:30 – 08:30 (பொள்ளாச்சி).',
            en: 'Auspicious Pongal cooking time: 07:30 AM – 08:30 AM (Pollachi).',
          },
          time: '05:30 AM IST',
          link: '/festivals',
          read: false,
        },
        {
          id: 'notif-2',
          category: 'horoscope',
          title: { ta: 'பிரீமியம் தினசரி ராசி பலன் தயார்', en: 'Daily Premium Horoscope Ready' },
          body: {
            ta: 'இன்றைய 10 அம்ச சிறப்பு பலன், அதிர்ஷ்ட நிறம் மற்றும் பரிகாரம் காண்க.',
            en: 'Read today’s 10-point guidance, lucky colour & worship remedy.',
          },
          time: '12:00 AM IST',
          link: '/premium/daily-horoscope',
          read: false,
        },
        {
          id: 'notif-3',
          category: 'muhurtham',
          title: { ta: 'சுப முகூர்த்த நினைவூட்டல்', en: 'Upcoming Subha Muhurtham' },
          body: {
            ta: 'தை 8 திருமண சுப முகூர்த்தம் — ரோகிணி நட்சத்திரம்.',
            en: 'Thai 8 Marriage Muhurtham — Rohini Nakshatra.',
          },
          time: 'Yesterday',
          link: '/muhurtham',
          read: false,
        },
        {
          id: 'notif-4',
          category: 'account',
          title: { ta: 'மாதிரி முன்னோட்டக் கணக்கு செயலில்', en: 'Functional Preview Account Active' },
          body: {
            ta: 'உங்கள் சுயவிவரம், நினைவூட்டல்கள் & கணக்கு அமைப்புகளை இங்கே நிர்வகிக்கலாம்.',
            en: 'Manage your profile, saved reminders, and privacy controls from My Account.',
          },
          time: '2 days ago',
          link: '/account',
          read: true,
        },
      ],

      setLang: (lang) => set({ lang }),
      setFontScale: (fontScale) =>
        set((state) => ({
          fontScale,
          toast:
            state.lang === 'ta'
              ? fontScale === 'large'
                ? 'பெரிய எழுத்து அளவு இயக்கப்பட்டது'
                : 'சாதாரண எழுத்து அளவு அமைக்கப்பட்டது'
              : `Font size set to ${fontScale}`,
        })),
      setLocationId: (locationId) => {
        const resolved = resolveIndiaLocationById(locationId);
        const isManual = locationId !== 'chennai' || !resolved.isDefault;
        set({
          locationId,
          selectedLocation: {
            ...resolved,
            utcOffset: resolved.utcOffset || '+05:30',
            locationSource: resolved.isGps ? 'GPS' : isManual ? 'MANUAL' : 'DEFAULT',
            lastSelectedAt: new Date().toISOString(),
          },
        });
      },
      setSelectedLocation: (loc) => {
        if (
          !loc ||
          typeof loc.lat !== 'number' ||
          typeof loc.lon !== 'number' ||
          !Number.isFinite(loc.lat) ||
          !Number.isFinite(loc.lon)
        ) {
          set((state) => ({
            toast:
              state.lang === 'ta'
                ? 'தவறான இடத்தின் ஆயத்தொலைவுகள். வேறு நகரத்தைத் தேர்ந்தெடுக்கவும்.'
                : 'Invalid location coordinates. Please choose a valid city or town.',
          }));
          return;
        }
        const normalized: LocationInfo = {
          ...loc,
          countryCode: loc.countryCode || 'IN',
          timezone: loc.timezone || 'Asia/Kolkata',
          utcOffset: loc.utcOffset || '+05:30',
          locationSource: loc.locationSource || (loc.isGps ? 'GPS' : 'MANUAL'),
          lastSelectedAt: new Date().toISOString(),
          elevationM: typeof loc.elevationM === 'number' && Number.isFinite(loc.elevationM) ? loc.elevationM : 0,
        };
        set((state) => ({
          locationId: normalized.id,
          selectedLocation: normalized,
          toast:
            state.lang === 'ta'
              ? `இடம் மாற்றப்பட்டது: ${normalized.name.ta}, ${normalized.state.ta}`
              : `Location changed to ${normalized.name.en}, ${normalized.state.en}`,
        }));
      },
      setSelectedDate: (selectedDate) => set({ selectedDate }),
      setAuthModalOpen: (authModalOpen) => set({ authModalOpen }),
      setLocationModalOpen: (locationModalOpen) => set({ locationModalOpen }),
      setNotificationsOpen: (notificationsOpen) => set({ notificationsOpen }),
      showToast: (toast) => set({ toast }),
      clearToast: () => set({ toast: null }),
      setPendingOtpContext: (pendingOtpContext) => set({ pendingOtpContext }),
      markNotificationRead: (id) =>
        set((state) => ({
          notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
        })),
      markAllNotificationsRead: () =>
        set((state) => ({
          notifications: state.notifications.map((n) => ({ ...n, read: true })),
          toast:
            state.lang === 'ta'
              ? 'அனைத்து அறிவிப்புகளும் படித்ததாக குறிக்கப்பட்டன'
              : 'All notifications marked as read',
        })),
      toggleReminderEnabled: (id) =>
        set((state) => {
          const nextVal = !(state.reminderEnabledMap[id] ?? true);
          return {
            reminderEnabledMap: { ...state.reminderEnabledMap, [id]: nextVal },
            toast:
              state.lang === 'ta'
                ? nextVal
                  ? 'நினைவூட்டல் இயக்கப்பட்டது (Demo)'
                  : 'நினைவூட்டல் நிறுத்தப்பட்டது'
                : nextVal
                  ? 'Reminder turned ON (Demo)'
                  : 'Reminder paused',
          };
        }),
      toggleFavorite: (item) => {
        const exists = get().favorites.some((f) => f.id === item.id);
        set((state) => ({
          favorites: exists
            ? state.favorites.filter((f) => f.id !== item.id)
            : [item, ...state.favorites],
          toast:
            state.lang === 'ta'
              ? exists
                ? 'சேமிப்பிலிருந்து நீக்கப்பட்டது'
                : 'எனது சேமிப்புகளில் சேர்க்கப்பட்டது'
              : exists
                ? 'Removed from Favorites'
                : 'Saved to My Favorites',
        }));
        if (exists) {
          void MithraApi.deleteFavorite(item.id).catch(() => {});
        } else {
          void MithraApi.upsertFavorite({
            itemKey: item.id,
            kind: item.kind,
            titleTa: item.titleTa,
            titleEn: item.titleEn,
            subtitleTa: item.subtitleTa,
            subtitleEn: item.subtitleEn,
            routePath: item.to,
          }).catch(() => {});
        }
      },

      mockLogin: (payload) => {
        set((state) => ({
          isAuthenticated: true,
          authModalOpen: false,
          locationId: payload.locationId ?? state.locationId,
          user: {
            ...state.user,
            name: payload.name,
            mobile: payload.mobile,
            rasiCode: payload.rasiCode ?? state.user.rasiCode,
            nakshatraCode: payload.nakshatraCode ?? state.user.nakshatraCode,
            dob: payload.dob ?? state.user.dob,
            locationId: payload.locationId ?? state.locationId,
          },
          toast: state.lang === 'ta' ? 'மாதிரி OTP வெற்றிகரமாக சரிபார்க்கப்பட்டது!' : 'OTP verified! Signed in successfully.',
        }));
        void MithraApi.verifyUserOtp({
          mobile: payload.mobile,
          otp: '123456',
          name: payload.name,
          rasiCode: payload.rasiCode,
          nakshatraCode: payload.nakshatraCode,
          dob: payload.dob,
          locationId: payload.locationId,
          language: get().lang,
        }).catch(() => {});
        void registerAndroidFcmDeviceIfNative();
      },

      mockLogout: () => {
        void MithraApi.logoutUser().catch(() => {});
        void signOutFirebaseUser();
        setStoredUserToken(null);
        set((state) => ({
          isAuthenticated: false,
          toast: state.lang === 'ta' ? 'வெளியேறினீர்கள்' : 'Signed out successfully',
        }));
      },

      updateProfile: (patch) => {
        set((state) => ({
          user: { ...state.user, ...patch },
          toast: state.lang === 'ta' ? 'சுயவிவரம் சேமிக்கப்பட்டது' : 'Profile updated',
        }));
        void MithraApi.updateMyProfile(patch).catch(() => {});
      },

      updateMobileNumber: (newMobile) =>
        set((state) => ({
          user: { ...state.user, mobile: newMobile },
          toast:
            state.lang === 'ta'
              ? `கைபேசி எண் +91 ${newMobile} ஆக புதுப்பிக்கப்பட்டது (Demo)`
              : `Mobile number updated to +91 ${newMobile} (Demo)`,
        })),

      updateBirthDetails: (details) =>
        set((state) => ({
          user: {
            ...state.user,
            dob: details.dob ?? state.user.dob,
            birthDetails: { ...state.user.birthDetails, ...details },
          },
          toast: state.lang === 'ta' ? 'பிறப்பு விவரங்கள் பாதுகாப்பாக சேமிக்கப்பட்டது' : 'Birth details saved privately',
        })),

      requestAccountDeletion: () =>
        set((state) => ({
          user: { ...state.user, deletionRequested: true },
          toast: state.lang === 'ta' ? 'கணக்கு நீக்கக் கோரிக்கை பதிவு செய்யப்பட்டது (Demo)' : 'Account deletion request logged (Demo)',
        })),

      submitAccountDeletionRequest: (reason, notes) => {
        const now = new Date();
        const purge = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
        const rec: DeletionRequestRecord = {
          ticketId: `DEL-DEMO-${Math.floor(100000 + Math.random() * 899999)}`,
          reason,
          notes: notes?.trim() || undefined,
          submittedAt: `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)} IST`,
          scheduledPurgeDate: purge.toISOString().slice(0, 10),
          status: 'SUBMITTED_DEMO',
        };
        set((state) => ({
          deletionRequest: rec,
          user: { ...state.user, deletionRequested: true },
          toast:
            state.lang === 'ta'
              ? `கணக்கு நீக்கக் கோரிக்கை (${rec.ticketId}) பதிவு செய்யப்பட்டது`
              : `Account deletion request ${rec.ticketId} submitted`,
        }));
        void MithraApi.submitAccountDeletion(reason, notes).catch(() => {});
        return rec;
      },

      cancelAccountDeletionRequest: () => {
        set((state) => ({
          deletionRequest: null,
          user: { ...state.user, deletionRequested: false },
          toast:
            state.lang === 'ta'
              ? 'கணக்கு நீக்கக் கோரிக்கை ரத்து செய்யப்பட்டது'
              : 'Account deletion request cancelled',
        }));
        void MithraApi.cancelAccountDeletion().catch(() => {});
      },

      addSavedRecord: (rec) => {
        set((state) => ({
          savedRecords: [
            { ...rec, id: `sr-${Date.now()}`, createdAt: new Date().toISOString().slice(0, 10) },
            ...state.savedRecords,
          ],
          toast: state.lang === 'ta' ? 'குறிப்பு சேமிக்கப்பட்டது' : 'Record saved',
        }));
        void MithraApi.createSavedRecord({
          recordType: rec.type,
          title: rec.title,
          targetDate: rec.date || null,
          notes: rec.notes || null,
          reminderEnabled: true,
        }).catch(() => {});
      },

      removeSavedRecord: (id) => {
        set((state) => ({
          savedRecords: state.savedRecords.filter((r) => r.id !== id),
        }));
        if (/^[0-9a-f-]{36}$/i.test(id)) {
          void MithraApi.deleteSavedRecord(id).catch(() => {});
        }
      },

      activatePremiumSubscription: () =>
        set((state) => {
          const tx: PaymentTransaction = {
            id: `upay-${Date.now()}`,
            transactionRef: `DEMO_SUB_${Math.floor(10000 + Math.random() * 89999)}`,
            userId: state.user.id,
            userName: state.user.name,
            serviceType: 'HOROSCOPE_SUBSCRIPTION',
            amountInr: state.subscriptionPlanPrice,
            status: 'SUCCESS',
            method: 'UPI Mock Payment',
            createdAt: '2027-01-14 (Demo)',
            isDemoData: true,
          };
          return {
            premiumSubscribed: true,
            premiumExpiresAt: '2027-02-13',
            payments: [tx, ...state.payments],
            toast:
              state.lang === 'ta'
                ? `₹${state.subscriptionPlanPrice} பிரீமியம் தினசரி ராசி பலன் செயல்படுத்தப்பட்டது! (Demo)`
                : `₹${state.subscriptionPlanPrice} Daily Horoscope Subscription activated! (Demo)`,
          };
        }),

      updateBiodataDraft: (updater) =>
        set((state) => ({
          biodataDraft: updater(state.biodataDraft),
        })),

      completeBiodataPayment: () =>
        set((state) => {
          const price = state.biodataTemplate.priceInr;
          const generatedAt = '2027-01-14 11:30 IST (Demo)';
          const tx: PaymentTransaction = {
            id: `upay-${Date.now()}`,
            transactionRef: `DEMO_BIO_${Math.floor(10000 + Math.random() * 89999)}`,
            userId: state.user.id,
            userName: state.user.name,
            serviceType: 'BIODATA_PDF',
            amountInr: price,
            status: 'SUCCESS',
            method: 'UPI Mock Payment',
            createdAt: generatedAt,
            isDemoData: true,
          };
          return {
            biodataDraft: {
              ...state.biodataDraft,
              paymentStatus: 'PAID_DEMO',
              paidAmountInr: price,
              generatedAt,
            },
            biodataHistory: [
              {
                id: `bio-${Date.now()}`,
                name: state.biodataDraft.personal.name || 'Matrimonial Biodata',
                generatedAt,
                amountInr: price,
                language: state.biodataDraft.language,
              },
              ...state.biodataHistory,
            ],
            payments: [tx, ...state.payments],
            toast:
              state.lang === 'ta'
                ? `₹${price} மாதிரி கட்டணம் வெற்றி! 1-பக்க PDF திறக்கப்பட்டது.`
                : `Mock ₹${price} payment verified! Final 1-page Biodata PDF unlocked.`,
          };
        }),

      trackAstrologerClick: (id, kind) => {
        set((state) => ({
          astrologers: state.astrologers.map((a) =>
            a.id === id
              ? {
                  ...a,
                  whatsappClicks: kind === 'whatsapp' ? a.whatsappClicks + 1 : a.whatsappClicks,
                  callClicks: kind === 'call' ? a.callClicks + 1 : a.callClicks,
                }
              : a
          ),
          toast:
            kind === 'whatsapp'
              ? state.lang === 'ta'
                ? 'வாட்ஸ்அப் தொடர்பு கிளிக் பதிவு செய்யப்பட்டது'
                : 'WhatsApp inquiry click tracked'
              : state.lang === 'ta'
                ? 'அழைப்பு கிளிக் பதிவு செய்யப்பட்டது'
                : 'Call click tracked',
        }));
        void MithraApi.trackAstrologerClick(id, kind).catch(() => {});
      },

      submitAstrologerRegistration: (profile) => {
        const newProfile: AstrologerProfile = {
          ...profile,
          id: `ast-${Date.now()}`,
          verificationStatus: 'PENDING',
          adStatus: 'PENDING_PAYMENT',
          impressions: 0,
          whatsappClicks: 0,
          callClicks: 0,
          createdAt: new Date().toISOString().slice(0, 10),
          isDemoData: true,
        };
        set((state) => ({
          astrologers: [newProfile, ...state.astrologers],
          toast:
            state.lang === 'ta'
              ? 'ஜோதிடர் விண்ணப்பம் சமர்ப்பிக்கப்பட்டது! நிர்வாகி ஒப்புதலுக்குப் பிறகு விளம்பர திட்டம் செயல்படும்.'
              : 'Astrologer application submitted! Admin verification is required before paid listing goes live.',
        }));
        void MithraApi.registerAstrologerPublic(profile as unknown as Record<string, unknown>).catch(() => {});
      },
    }),
    {
      name: 'mithra-user-web-prototype-v3',
      merge: (persistedState, currentState) => {
        const persisted = (persistedState as Partial<UserPrototypeState>) ?? {};
        const merged = { ...currentState, ...persisted };
        const hasValidLoc =
          merged.selectedLocation &&
          typeof merged.selectedLocation.lat === 'number' &&
          typeof merged.selectedLocation.lon === 'number' &&
          Number.isFinite(merged.selectedLocation.lat) &&
          Number.isFinite(merged.selectedLocation.lon);
        if (!hasValidLoc) {
          const recovered = findIndiaLocationById(merged.locationId) ?? getDefaultIndiaLocation();
          merged.selectedLocation = {
            ...recovered,
            utcOffset: recovered.utcOffset || '+05:30',
            locationSource: recovered.locationSource || (recovered.id === 'pollachi' ? 'DEFAULT' : 'MANUAL'),
          };
          merged.locationId = recovered.id;
        } else {
          // Upgrade legacy un-customized Pollachi default to Tamil Nadu Standard (Chennai 13.0827, 80.2707);
          // preserve any manually selected city (including manual Pollachi/Madurai) or GPS coordinates!
          if (
            merged.selectedLocation.id === 'pollachi' &&
            !merged.selectedLocation.isGps &&
            (!merged.selectedLocation.locationSource || merged.selectedLocation.locationSource === 'DEFAULT')
          ) {
            const tnDefault = getDefaultIndiaLocation();
            merged.selectedLocation = {
              ...tnDefault,
              locationSource: 'DEFAULT',
              lastSelectedAt: merged.selectedLocation.lastSelectedAt,
            };
            merged.locationId = tnDefault.id;
          } else if (merged.selectedLocation.id !== merged.locationId) {
            const recovered = findIndiaLocationById(merged.locationId);
            if (recovered) merged.selectedLocation = recovered;
            else merged.locationId = merged.selectedLocation.id;
          }
          if (!merged.selectedLocation.utcOffset) merged.selectedLocation.utcOffset = '+05:30';
          if (!merged.selectedLocation.locationSource) {
            merged.selectedLocation.locationSource = merged.selectedLocation.isGps
              ? 'GPS'
              : merged.selectedLocation.id === 'pollachi'
                ? 'DEFAULT'
                : 'MANUAL';
          }
        }
        return merged;
      },
      partialize: (state) => ({
        lang: state.lang,
        fontScale: state.fontScale,
        locationId: state.locationId,
        selectedLocation: state.selectedLocation,
        isAuthenticated: state.isAuthenticated,
        user: state.user,
        savedRecords: state.savedRecords,
        reminderEnabledMap: state.reminderEnabledMap,
        favorites: state.favorites,
        premiumSubscribed: state.premiumSubscribed,
        biodataDraft: state.biodataDraft,
        biodataHistory: state.biodataHistory,
        payments: state.payments,
        deletionRequest: state.deletionRequest,
        notifications: state.notifications,
      }),
    }
  )
);
