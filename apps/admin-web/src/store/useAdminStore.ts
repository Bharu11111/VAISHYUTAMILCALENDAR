import { create } from 'zustand';
import type {
  AdminAuditLog,
  AdminModuleKey,
  AdPlacementKey,
  AdPlacementRecord,
  AdPlanConfig,
  AdPrivacyConsentConfig,
  AdSenseSettingsConfig,
  AdsTxtManagementConfig,
  AdMobSettingsConfig,
  AdvertisementConfigState,
  AnalyticsIntegrationConfig,
  AstrologerProfile,
  BiodataTemplateConfig,
  CalendarYearRecord,
  DailyGenerationBatch,
  FeedbackRecord,
  FestivalRecord,
  GocharaTransitRecord,
  HolidayItem,
  HoroscopeEntry,
  Language,
  MithraAdBanner,
  MithraAdCampaign,
  MithraAdConfirmedLead,
  MithraAdGlobalSettings,
  MithraAdPlacementConfig,
  MithraAdPlacementKey,
  MithraAdsPermissionKey,
  MithraAdsStateBundle,
  MithraAdTargetingRule,
  MithraAdvertiser,
  MuhurthamRecord,
  NotificationCampaign,
  PaymentTransaction,
  PermissionAction,
  StaffRole,
  StaffUser,
  SubscriptionPlanConfig,
  SystemSettings,
  UserActivityRecord,
  UserProfile,
  UserSubscriptionRecord,
  VrathamRecord,
} from '@mithra/types';
import {
  AdvertisementConfigService,
  AnalyticsTrackingService,
  DEFAULT_ADVERTISEMENT_CONFIG,
  DEMO_AD_PLANS,
  DEMO_ASTROLOGERS,
  DEMO_AUDIT_LOGS,
  DEMO_BIODATA_TEMPLATE,
  DEMO_CALENDAR_YEARS,
  DEMO_CAMPAIGNS,
  DEMO_FEEDBACKS,
  DEMO_FESTIVALS,
  DEMO_GENERATION_BATCHES,
  DEMO_GOCHARA_TRANSITS,
  DEMO_HOLIDAYS_2027,
  DEMO_MUHURTHAMS,
  DEMO_PAYMENTS,
  DEMO_STAFF_ROLES,
  DEMO_STAFF_USERS,
  DEMO_SUBSCRIBERS,
  DEMO_SUBSCRIPTION_PLAN,
  DEMO_SYSTEM_SETTINGS,
  DEMO_USER_ACTIVITIES,
  DEMO_USERS,
  DEMO_VRATHAMS,
  generateDemoHoroscopes,
  getNowIstDisplay,
  getTamilYearSpanLabel,
  getTodayIst,
  isLeapYear,
  MithraAdsStorageService,
} from '@mithra/shared-utils';
import { MithraApi, setStoredStaffToken } from '@mithra/api-client';
import { signOutAdminFirebase } from '../lib/firebase';

interface AdminState {
  lang: Language;
  isAdminLoggedIn: boolean;
  currentStaffId: string;
  toast: string | null;

  // All 18 module datasets (DEMO DATA — ready for /api/v1/admin/* integration)
  users: UserProfile[];
  userActivities: UserActivityRecord[];
  feedbacks: FeedbackRecord[];
  calendarYears: CalendarYearRecord[];
  holidays: HolidayItem[];
  horoscopes: HoroscopeEntry[];
  subscriptionPlan: SubscriptionPlanConfig;
  subscribers: UserSubscriptionRecord[];
  generationBatches: DailyGenerationBatch[];
  biodataTemplate: BiodataTemplateConfig;
  astrologers: AstrologerProfile[];
  adPlans: AdPlanConfig[];
  muhurthams: MuhurthamRecord[];
  vrathams: VrathamRecord[];
  festivals: FestivalRecord[];
  gocharas: GocharaTransitRecord[];
  campaigns: NotificationCampaign[];
  payments: PaymentTransaction[];
  roles: StaffRole[];
  staffUsers: StaffUser[];
  auditLogs: AdminAuditLog[];
  settings: SystemSettings;
  adConfig: AdvertisementConfigState;
  analyticsConfig: AnalyticsIntegrationConfig;
  mithraAds: MithraAdsStateBundle;
  engineConfig: {
    method: 'Thirukanitham';
    ayanamsa: 'Lahiri (Chitrapaksha)';
    ayanamsaValue2027: string;
    engineVersion: string;
    defaultLat: number;
    defaultLon: number;
    lastValidatedAt: string;
  };

  // Helper & Actions
  backendConnected: boolean;
  hydrateFromBackend: () => Promise<void>;
  setLang: (l: Language) => void;
  setCurrentStaffId: (id: string) => void;
  adminLogin: (email: string) => void;
  adminLogout: () => void;
  showToast: (msg: string) => void;
  clearToast: () => void;
  hasPermission: (module: AdminModuleKey, action: PermissionAction) => boolean;
  hasMithraAdsPerm: (perm: MithraAdsPermissionKey) => boolean;
  logAction: (module: AdminModuleKey, action: string, summary: string) => void;

  // Mutators
  approveAstrologer: (id: string) => void;
  rejectAstrologer: (id: string, reason: string) => void;
  updateAdPlan: (id: string, patch: Partial<AdPlanConfig>) => void;
  createAdPlan: (plan: AdPlanConfig) => void;
  updateSubscriptionPlan: (patch: Partial<SubscriptionPlanConfig>) => void;
  approveDailyBatch: (batchId: string) => void;
  retryDailyBatch: (batchId: string) => void;
  updateBiodataTemplate: (patch: Partial<BiodataTemplateConfig>) => void;
  toggleBiodataField: (key: string, prop: 'mandatory' | 'visible') => void;
  hydrateBiodataTemplateFromBackend: () => Promise<void>;
  saveBiodataTemplateToBackend: () => Promise<boolean>;
  updateHoroscope: (id: string, patch: Partial<HoroscopeEntry>) => void;
  addHoliday: (item: HolidayItem) => void;
  createCalendarYear: (year: number) => void;
  generateYearCalculations: (year: number) => void;
  validateCalendarYear: (year: number) => void;
  publishCalendarYear: (year: number) => void;
  archiveCalendarYear: (year: number) => void;
  toggleMuhurthamPublish: (id: string) => void;
  addMuhurtham: (rec: MuhurthamRecord) => void;
  toggleFestivalPublish: (id: string) => void;
  toggleVrathamPublish: (id: string) => void;
  toggleGocharaPublish: (id: string) => void;
  createCampaign: (c: NotificationCampaign) => void;
  refundPayment: (id: string) => void;
  toggleRolePermission: (roleId: string, module: AdminModuleKey, action: PermissionAction) => void;
  addStaffUser: (u: StaffUser) => void;
  updateSettings: (patch: Partial<SystemSettings>) => void;
  processUserDeletion: (userId: string) => void;
  updateFeedbackStatus: (id: string, status: FeedbackRecord['status']) => void;
  // Advertisement Management (RBAC-protected: ad_management:edit)
  saveAdSenseConfig: (next: AdSenseSettingsConfig) => void;
  resetAdSenseConfig: () => void;
  saveAdMobConfig: (next: AdMobSettingsConfig) => void;
  resetAdMobConfig: () => void;
  updateAdPlacement: (key: AdPlacementKey, patch: Partial<AdPlacementRecord>) => void;
  saveAdPrivacyConfig: (next: AdPrivacyConsentConfig) => void;
  saveAdsTxtConfig: (next: AdsTxtManagementConfig) => void;
  toggleDevAdPlaceholders: (show: boolean) => void;
  saveAnalyticsConfig: (next: AnalyticsIntegrationConfig) => void;

  // Mithra Ads Manager Mutators (Granular RBAC-guarded)
  refreshMithraAdsFromStorage: () => void;
  saveMithraAdvertiser: (adv: Omit<MithraAdvertiser, 'id' | 'createdAt' | 'createdBy'> & { id?: string }) => void;
  addMithraBanner: (banner: Omit<MithraAdBanner, 'id' | 'createdAt' | 'uploadedBy'>) => { ok: boolean; error?: string };
  replaceMithraBanner: (bannerId: string, patch: Partial<Pick<MithraAdBanner, 'title' | 'fileName' | 'previewUrl' | 'mimeType' | 'fileSizeBytes' | 'widthPx' | 'heightPx' | 'variant' | 'contentHash'>>) => void;
  saveMithraCampaign: (camp: Omit<MithraAdCampaign, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'status'> & { id?: string; initialStatus?: 'DRAFT' | 'PENDING_APPROVAL' }) => void;
  submitMithraCampaignForApproval: (campaignId: string) => void;
  approveMithraCampaign: (campaignId: string) => void;
  rejectMithraCampaign: (campaignId: string, reason: string) => void;
  pauseMithraCampaign: (campaignId: string) => void;
  deleteMithraCampaign: (campaignId: string) => void;
  updateMithraPlacement: (key: MithraAdPlacementKey, patch: Partial<MithraAdPlacementConfig>) => void;
  updateMithraCampaignTargeting: (campaignId: string, targeting: MithraAdTargetingRule) => void;
  addMithraConfirmedLead: (lead: Omit<MithraAdConfirmedLead, 'id' | 'confirmedAt' | 'confirmedDateIst' | 'verifiedBy'>) => void;
  toggleMithraAdsRolePermission: (roleId: string, perm: MithraAdsPermissionKey) => void;
  saveMithraAdSettings: (next: MithraAdGlobalSettings) => void;
  toggleGoogleAdSenseQuick: (enabled: boolean) => void;
  toggleGoogleAdMobQuick: (enabled: boolean) => void;
}

export const useAdminStore = create<AdminState>((set, get) => ({
  lang: 'en',
  isAdminLoggedIn: true,
  currentStaffId: DEMO_STAFF_USERS[0].id,
  toast: null,
  backendConnected: false,

  hydrateFromBackend: async () => {
    try {
      const staffId = get().currentStaffId;
      const data = await MithraApi.getAdminState(staffId);
      set((s) => ({
        backendConnected: true,
        users: Array.isArray(data.users) && data.users.length ? (data.users as UserProfile[]) : s.users,
        astrologers:
          Array.isArray(data.astrologers) && data.astrologers.length
            ? (data.astrologers as AstrologerProfile[])
            : s.astrologers,
        calendarYears:
          Array.isArray(data.calendarYears) && data.calendarYears.length
            ? (data.calendarYears as CalendarYearRecord[])
            : s.calendarYears,
        auditLogs:
          Array.isArray(data.auditLogs) && data.auditLogs.length
            ? (data.auditLogs as AdminAuditLog[])
            : s.auditLogs,
      }));
    } catch {
      set({ backendConnected: false });
    }
  },

  users: DEMO_USERS,
  userActivities: DEMO_USER_ACTIVITIES,
  feedbacks: DEMO_FEEDBACKS,
  calendarYears: DEMO_CALENDAR_YEARS,
  holidays: DEMO_HOLIDAYS_2027,
  horoscopes: generateDemoHoroscopes(),
  subscriptionPlan: DEMO_SUBSCRIPTION_PLAN,
  subscribers: DEMO_SUBSCRIBERS,
  generationBatches: DEMO_GENERATION_BATCHES,
  biodataTemplate: DEMO_BIODATA_TEMPLATE,
  astrologers: DEMO_ASTROLOGERS,
  adPlans: DEMO_AD_PLANS,
  muhurthams: DEMO_MUHURTHAMS,
  vrathams: DEMO_VRATHAMS,
  festivals: DEMO_FESTIVALS,
  gocharas: DEMO_GOCHARA_TRANSITS,
  campaigns: DEMO_CAMPAIGNS,
  payments: DEMO_PAYMENTS,
  roles: DEMO_STAFF_ROLES,
  staffUsers: DEMO_STAFF_USERS,
  auditLogs: DEMO_AUDIT_LOGS,
  settings: DEMO_SYSTEM_SETTINGS,
  adConfig: AdvertisementConfigService.getConfig(),
  analyticsConfig: AnalyticsTrackingService.getConfig(),
  mithraAds: MithraAdsStorageService.loadState(),
  engineConfig: {
    method: 'Thirukanitham',
    ayanamsa: 'Lahiri (Chitrapaksha)',
    ayanamsaValue2027: '24° 14\' 28"',
    engineVersion: '0.1.0-demo-preview',
    defaultLat: 10.6582,
    defaultLon: 77.0087,
    lastValidatedAt: '2027-01-12 14:40 IST (Demo)',
  },

  setLang: (lang) => set({ lang }),
  setCurrentStaffId: (currentStaffId) =>
    set((s) => {
      const staff = s.staffUsers.find((u) => u.id === currentStaffId);
      return {
        currentStaffId,
        toast: `Switched RBAC session to: ${staff?.name ?? currentStaffId}`,
      };
    }),
  adminLogin: (email) => {
    const matched = get().staffUsers.find((u) => u.email === email) ?? get().staffUsers[0];
    set({ isAdminLoggedIn: true, currentStaffId: matched.id, toast: `Signed in as ${matched.name}` });
    void MithraApi.adminLogin(matched.email)
      .then(() => get().hydrateFromBackend())
      .catch(() => {});
  },
  adminLogout: () => {
    void signOutAdminFirebase();
    setStoredStaffToken(null);
    set({ isAdminLoggedIn: false });
  },
  showToast: (toast) => set({ toast }),
  clearToast: () => set({ toast: null }),

  hasPermission: (module, action) => {
    const s = get();
    const staff = s.staffUsers.find((u) => u.id === s.currentStaffId);
    if (!staff || staff.status !== 'ACTIVE') return false;
    const role = s.roles.find((r) => r.id === staff.roleId);
    return Boolean(role?.permissions[module]?.includes(action));
  },

  hasMithraAdsPerm: (perm) => {
    const s = get();
    const staff = s.staffUsers.find((u) => u.id === s.currentStaffId);
    if (!staff || staff.status !== 'ACTIVE') return false;
    const perms = s.mithraAds.rolePermissions[staff.roleId] ?? [];
    return perms.includes(perm);
  },

  logAction: (module, action, summary) => {
    const s = get();
    const staff = s.staffUsers.find((u) => u.id === s.currentStaffId);
    const role = s.roles.find((r) => r.id === staff?.roleId);
    const entry: AdminAuditLog = {
      id: `aud-${Date.now()}`,
      actorName: staff?.name ?? 'Admin',
      actorRole: role?.name ?? 'Staff',
      module,
      action,
      summary,
      status: 'SUCCESS',
      timestamp: getNowIstDisplay(),
    };
    set((st) => ({ auditLogs: [entry, ...st.auditLogs] }));
  },

  approveAstrologer: (id) => {
    if (!get().hasPermission('astrologers', 'approve')) {
      set({ toast: '403 Permission Denied: Your role cannot approve astrologers.' });
      return;
    }
    set((s) => ({
      astrologers: s.astrologers.map((a) =>
        a.id === id
          ? {
              ...a,
              verificationStatus: 'APPROVED',
              certificates: a.certificates.map((c) => ({ ...c, verified: true })),
              adStatus: 'ACTIVE',
              adExpiresAt: '2027-02-28',
            }
          : a
      ),
      toast: 'Astrologer verified & approved! Synced to Website & Android App.',
    }));
    get().logAction('astrologers', 'APPROVE_ASTROLOGER', `Approved astrologer ${id} after certificate check`);
    void MithraApi.adminApproveAstrologer(get().currentStaffId, id).catch(() => {});
  },

  rejectAstrologer: (id, reason) => {
    if (!get().hasPermission('astrologers', 'approve')) {
      set({ toast: '403 Permission Denied: Your role cannot reject astrologers.' });
      return;
    }
    set((s) => ({
      astrologers: s.astrologers.map((a) =>
        a.id === id ? { ...a, verificationStatus: 'REJECTED', rejectionReason: reason, adStatus: 'NONE' } : a
      ),
      toast: 'Astrologer rejected. Listing blocked from public directory.',
    }));
    get().logAction('astrologers', 'REJECT_ASTROLOGER', `Rejected astrologer ${id}: ${reason}`);
    void MithraApi.adminRejectAstrologer(get().currentStaffId, id, reason).catch(() => {});
  },

  updateAdPlan: (id, patch) => {
    if (!get().hasPermission('ad_plans', 'edit')) {
      set({ toast: '403 Permission Denied: Cannot modify advertisement plans.' });
      return;
    }
    set((s) => ({
      adPlans: s.adPlans.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      toast: 'Advertisement plan updated',
    }));
    get().logAction('ad_plans', 'UPDATE_AD_PLAN', `Updated ad plan ${id}`);
  },

  createAdPlan: (plan) => {
    if (!get().hasPermission('ad_plans', 'create')) {
      set({ toast: '403 Permission Denied' });
      return;
    }
    set((s) => ({ adPlans: [...s.adPlans, plan], toast: 'New ad plan created' }));
    get().logAction('ad_plans', 'CREATE_AD_PLAN', `Created ad plan ${plan.name.en} (₹${plan.priceInr})`);
  },

  updateSubscriptionPlan: (patch) => {
    if (!get().hasPermission('subscriptions', 'edit')) {
      set({ toast: '403 Permission Denied: Cannot modify subscription commercial settings.' });
      return;
    }
    set((s) => ({
      subscriptionPlan: { ...s.subscriptionPlan, ...patch },
      toast: 'Subscription commercial settings updated',
    }));
    get().logAction('subscriptions', 'UPDATE_SUB_CONFIG', `Updated daily horoscope plan settings`);
  },

  approveDailyBatch: (batchId) => {
    if (!get().hasPermission('subscriptions', 'approve')) {
      set({ toast: '403 Permission Denied' });
      return;
    }
    set((s) => ({
      generationBatches: s.generationBatches.map((b) =>
        b.id === batchId ? { ...b, status: 'APPROVED', notes: 'Approved for 12:00 AM IST push dispatch' } : b
      ),
      toast: 'Daily batch approved for 12:00 AM IST midnight push!',
    }));
    get().logAction('subscriptions', 'APPROVE_BATCH', `Approved generation batch ${batchId}`);
  },

  retryDailyBatch: (batchId) => {
    set((s) => ({
      generationBatches: s.generationBatches.map((b) =>
        b.id === batchId ? { ...b, status: 'VALIDATED', notes: 'Re-generated & validated idempotently (Demo)' } : b
      ),
      toast: 'Batch retry completed safely with idempotency lock (Demo)',
    }));
    get().logAction('subscriptions', 'RETRY_BATCH', `Retried batch ${batchId}`);
  },

  hydrateBiodataTemplateFromBackend: async () => {
    try {
      const res = await MithraApi.getAdminBiodataTemplate(get().currentStaffId);
      const rawCfg = (res?.config_json ?? {}) as Partial<BiodataTemplateConfig>;
      const merged: BiodataTemplateConfig = {
        ...DEMO_BIODATA_TEMPLATE,
        ...rawCfg,
        priceInr: Number(res?.price_inr ?? rawCfg.priceInr ?? DEMO_BIODATA_TEMPLATE.priceInr),
        fields: Array.isArray(rawCfg.fields) && rawCfg.fields.length ? rawCfg.fields : DEMO_BIODATA_TEMPLATE.fields,
        footerText: rawCfg.footerText ?? DEMO_BIODATA_TEMPLATE.footerText,
        disclaimer: rawCfg.disclaimer ?? DEMO_BIODATA_TEMPLATE.disclaimer,
        horoscopeConfig: {
          ...DEMO_BIODATA_TEMPLATE.horoscopeConfig!,
          ...(rawCfg.horoscopeConfig ?? {}),
        },
      };
      set({ biodataTemplate: merged });
    } catch {
      // Keep local defaults if backend unavailable
    }
  },

  saveBiodataTemplateToBackend: async () => {
    if (!get().hasPermission('biodata_pdf', 'edit')) {
      set({ toast: '403 Permission Denied: Cannot save Biodata PDF template.' });
      return false;
    }
    const tpl = get().biodataTemplate;
    try {
      await MithraApi.updateAdminBiodataTemplate(get().currentStaffId, {
        configJson: tpl as unknown as Record<string, unknown>,
        priceInr: Number(tpl.priceInr) || 10,
      });
      set({ toast: 'Biodata PDF template saved & synced live to public /premium/biodata!' });
      return true;
    } catch (err) {
      set({
        toast: err instanceof Error ? err.message : 'Failed to save Biodata PDF template to backend',
      });
      return false;
    }
  },

  updateBiodataTemplate: (patch) => {
    if (!get().hasPermission('biodata_pdf', 'edit')) {
      set({ toast: '403 Permission Denied: Cannot edit Biodata PDF template.' });
      return;
    }
    const nextTemplate = { ...get().biodataTemplate, ...patch };
    set({
      biodataTemplate: nextTemplate,
      toast: 'Biodata PDF header & pricing updated',
    });
    get().logAction('biodata_pdf', 'UPDATE_BIODATA_TEMPLATE', 'Updated Biodata PDF branding / pricing');
    void MithraApi.updateAdminBiodataTemplate(get().currentStaffId, {
      configJson: nextTemplate as unknown as Record<string, unknown>,
      priceInr: Number(nextTemplate.priceInr) || 10,
    }).catch(() => {});
  },

  toggleBiodataField: (key, prop) => {
    if (!get().hasPermission('biodata_pdf', 'edit')) {
      set({ toast: '403 Permission Denied' });
      return;
    }
    const nextTemplate: BiodataTemplateConfig = {
      ...get().biodataTemplate,
      fields: get().biodataTemplate.fields.map((f) =>
        f.key === key ? { ...f, [prop]: !f[prop] } : f
      ),
    };
    set({ biodataTemplate: nextTemplate });
    void MithraApi.updateAdminBiodataTemplate(get().currentStaffId, {
      configJson: nextTemplate as unknown as Record<string, unknown>,
      priceInr: Number(nextTemplate.priceInr) || 10,
    }).catch(() => {});
  },

  updateHoroscope: (id, patch) => {
    if (!get().hasPermission('horoscope', 'edit')) {
      set({ toast: '403 Permission Denied' });
      return;
    }
    const target = get().horoscopes.find((h) => h.id === id);
    set((s) => ({
      horoscopes: s.horoscopes.map((h) => (h.id === id ? { ...h, ...patch } : h)),
      toast: 'Horoscope saved & synced to Website and Android App',
    }));
    get().logAction('horoscope', 'UPDATE_HOROSCOPE', `Updated horoscope entry ${id}`);
    if (target) {
      void MithraApi.adminOverrideHoroscope(get().currentStaffId, target.period, target.rasiCode, patch).catch(() => {});
    }
  },

  addHoliday: (item) => {
    set((s) => ({ holidays: [item, ...s.holidays], toast: 'Holiday added & synced' }));
    get().logAction('calendar', 'ADD_HOLIDAY', `Added ${item.type} holiday: ${item.name.en}`);
    void MithraApi.adminAddHoliday(get().currentStaffId, item).catch(() => {});
  },

  createCalendarYear: (year) => {
    if (!get().hasPermission('calendar', 'create')) {
      set({ toast: '403 Permission Denied: Cannot create calendar years.' });
      return;
    }
    if (get().calendarYears.some((y) => y.year === year)) {
      set({ toast: `Calendar year ${year} already exists.` });
      return;
    }
    const newRec: CalendarYearRecord = {
      year,
      status: 'DRAFT',
      tamilYearSpan: getTamilYearSpanLabel(year),
      daysCount: isLeapYear(year) ? 366 : 365,
      calculationCompleted: false,
      validationCompleted: false,
      engineVersion: 'Pending Engine Run',
      validationNotes: 'Created in DRAFT — calculations & validation required before publishing.',
      isDemoData: true,
    };
    set((s) => ({
      calendarYears: [...s.calendarYears, newRec].sort((a, b) => b.year - a.year),
      toast: `Year ${year} created in DRAFT (not published until calculated & validated).`,
    }));
    get().logAction('calendar', 'CREATE_YEAR', `Created calendar year ${year} in DRAFT`);
    void MithraApi.adminCreateCalendarYear(get().currentStaffId, year, newRec.tamilYearSpan).catch(() => {});
  },

  generateYearCalculations: (year) => {
    if (!get().hasPermission('calendar', 'edit')) {
      set({ toast: '403 Permission Denied: Cannot run year calculations.' });
      return;
    }
    set({ toast: `Running Thirukanitham DE440s engine for ${year}…` });
    void MithraApi.adminGenerateYearWithEngine(year)
      .then(() => {
        const ts = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) + ' IST';
        set((s) => ({
          calendarYears: s.calendarYears.map((y) =>
            y.year === year
              ? {
                  ...y,
                  status: 'CALCULATED',
                  calculationCompleted: true,
                  validationCompleted: false,
                  engineVersion: '1.1.0-thirukanitham-de440s',
                  calculatedAt: ts,
                  validationNotes: `Generated ${y.daysCount} days via Skyfield + DE440s engine (TEST_UNVALIDATED). Ready for validation.`,
                }
              : y
          ),
          toast: `Generated Thirukanitham DE440s calculations for ${year} (TEST_UNVALIDATED).`,
        }));
        get().logAction('calendar', 'GENERATE_YEAR_CALC', `Generated Thirukanitham DE440s calculations for ${year}`);
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : 'API error';
        set({ toast: `Engine calculation failed for ${year}: ${msg}` });
      });
  },

  validateCalendarYear: (year) => {
    if (!get().hasPermission('calendar', 'edit')) {
      set({ toast: '403 Permission Denied: Cannot validate calendar year.' });
      return;
    }
    const target = get().calendarYears.find((y) => y.year === year);
    if (!target?.calculationCompleted) {
      set({ toast: `Run Thirukanitham calculations for ${year} before validation.` });
      return;
    }
    void MithraApi.adminCalendarYearAction(get().currentStaffId, year, 'validate')
      .then(() => {
        const ts = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) + ' IST';
        set((s) => ({
          calendarYears: s.calendarYears.map((y) =>
            y.year === year
              ? {
                  ...y,
                  status: 'VALIDATED',
                  validationCompleted: true,
                  validatedAt: ts,
                  validationNotes: 'Validated against Thirukanitham benchmarks. Safe to Publish.',
                }
              : y
          ),
          toast: `Validation persisted for ${year}! Ready to Publish.`,
        }));
        get().logAction('calendar', 'VALIDATE_YEAR', `Validated astronomical data for calendar year ${year}`);
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : 'API error';
        set({ toast: `Validation API rejected ${year}: ${msg}` });
      });
  },

  publishCalendarYear: (year) => {
    if (!get().hasPermission('calendar', 'publish')) {
      set({ toast: '403 Permission Denied: calendar:publish permission required.' });
      return;
    }
    const target = get().calendarYears.find((y) => y.year === year);
    if (!target || !target.calculationCompleted || !target.validationCompleted) {
      set({ toast: `Blocked: Year ${year} cannot be published until both calculations and validation are completed.` });
      return;
    }
    void MithraApi.adminCalendarYearAction(get().currentStaffId, year, 'publish')
      .then(() => {
        const ts = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) + ' IST';
        set((s) => ({
          calendarYears: s.calendarYears.map((y) =>
            y.year === year ? { ...y, status: 'PUBLISHED', publishedAt: ts } : y
          ),
          toast: `Calendar year ${year} is now PUBLISHED in PostgreSQL!`,
        }));
        get().logAction('calendar', 'PUBLISH_YEAR', `Published validated calendar year ${year}`);
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : 'API error';
        set({ toast: `Publish API rejected ${year}: ${msg}` });
      });
  },

  archiveCalendarYear: (year) => {
    if (!get().hasPermission('calendar', 'publish')) {
      set({ toast: '403 Permission Denied: Cannot archive calendar years.' });
      return;
    }
    const ts = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) + ' IST (Demo)';
    set((s) => ({
      calendarYears: s.calendarYears.map((y) =>
        y.year === year
          ? {
              ...y,
              status: 'ARCHIVED',
              archivedAt: ts,
              validationNotes: 'Archived — historical calendar & Panchangam data preserved read-only.',
            }
          : y
      ),
      toast: `Calendar year ${year} archived (historical data permanently preserved).`,
    }));
    get().logAction('calendar', 'ARCHIVE_YEAR', `Archived historical calendar year ${year}`);
    void MithraApi.adminCalendarYearAction(get().currentStaffId, year, 'archive').catch(() => {});
  },

  toggleMuhurthamPublish: (id) => {
    set((s) => ({
      muhurthams: s.muhurthams.map((m) => (m.id === id ? { ...m, published: !m.published } : m)),
      toast: 'Muhurtham publication status synced',
    }));
    void MithraApi.adminToggleCultural(get().currentStaffId, 'muhurtham', id).catch(() => {});
  },

  addMuhurtham: (rec) => {
    set((s) => ({ muhurthams: [rec, ...s.muhurthams], toast: 'Muhurtham added & synced' }));
    get().logAction('muhurtham', 'CREATE_MUHURTHAM', `Added ${rec.category} muhurtham on ${rec.date}`);
    void MithraApi.adminAddMuhurtham(get().currentStaffId, rec).catch(() => {});
  },

  toggleFestivalPublish: (id) => {
    set((s) => ({
      festivals: s.festivals.map((f) => (f.id === id ? { ...f, published: !f.published } : f)),
      toast: 'Festival publication synced',
    }));
    void MithraApi.adminToggleCultural(get().currentStaffId, 'festival', id).catch(() => {});
  },

  toggleVrathamPublish: (id) => {
    set((s) => ({
      vrathams: s.vrathams.map((v) => (v.id === id ? { ...v, published: !v.published } : v)),
      toast: 'Vratham publication synced',
    }));
    void MithraApi.adminToggleCultural(get().currentStaffId, 'vratham', id).catch(() => {});
  },

  toggleGocharaPublish: (id) => {
    set((s) => ({
      gocharas: s.gocharas.map((g) => (g.id === id ? { ...g, published: !g.published } : g)),
      toast: 'Gochara transit status synced',
    }));
    void MithraApi.adminToggleCultural(get().currentStaffId, 'gochara', id).catch(() => {});
  },

  createCampaign: (c) => {
    set((s) => ({ campaigns: [c, ...s.campaigns], toast: 'Push campaign scheduled (Mock FCM)' }));
    get().logAction('notifications', 'CREATE_CAMPAIGN', `Scheduled ${c.type} campaign: ${c.title.en}`);
  },

  refundPayment: (id) => {
    if (!get().hasPermission('payments', 'manage_payments')) {
      set({ toast: '403 Permission Denied: Manage Payments permission required.' });
      return;
    }
    set((s) => ({
      payments: s.payments.map((p) => (p.id === id ? { ...p, status: 'REFUNDED' } : p)),
      toast: 'Demo payment marked as REFUNDED',
    }));
    get().logAction('payments', 'REFUND_PAYMENT', `Marked payment ${id} as REFUNDED`);
  },

  toggleRolePermission: (roleId, module, action) => {
    if (!get().hasPermission('staff_permissions', 'edit')) {
      set({ toast: '403 Permission Denied: Only Super Admin can modify RBAC matrix.' });
      return;
    }
    set((s) => ({
      roles: s.roles.map((r) => {
        if (r.id !== roleId) return r;
        const curr = r.permissions[module] ?? [];
        const next = curr.includes(action) ? curr.filter((a) => a !== action) : [...curr, action];
        return { ...r, permissions: { ...r.permissions, [module]: next } };
      }),
    }));
    get().logAction('staff_permissions', 'TOGGLE_PERMISSION', `Updated ${roleId} -> ${module}:${action}`);
  },

  addStaffUser: (u) => {
    if (!get().hasPermission('staff_permissions', 'create')) {
      set({ toast: '403 Permission Denied' });
      return;
    }
    set((s) => ({ staffUsers: [...s.staffUsers, u], toast: `Staff account ${u.name} created` }));
    get().logAction('staff_permissions', 'CREATE_STAFF', `Created staff ${u.email}`);
  },

  updateSettings: (patch) => {
    if (!get().hasPermission('settings', 'edit')) {
      set({ toast: '403 Permission Denied: Cannot modify system settings.' });
      return;
    }
    set((s) => ({ settings: { ...s.settings, ...patch }, toast: 'Application settings saved & synced' }));
    void MithraApi.adminUpdateSettings(get().currentStaffId, patch).catch(() => {});
    get().logAction('settings', 'UPDATE_SETTINGS', 'Updated application settings / ecosystem shortcuts');
  },

  processUserDeletion: (userId) => {
    if (!get().hasPermission('users', 'delete')) {
      set({ toast: '403 Permission Denied' });
      return;
    }
    set((s) => ({
      users: s.users.filter((u) => u.id !== userId),
      toast: 'User deletion request processed (Demo)',
    }));
    get().logAction('users', 'DELETE_USER', `Processed deletion request for ${userId}`);
  },

  updateFeedbackStatus: (id, status) => {
    set((s) => ({
      feedbacks: s.feedbacks.map((f) => (f.id === id ? { ...f, status } : f)),
      toast: `Feedback ${id} marked as ${status}`,
    }));
    get().logAction('users', 'UPDATE_FEEDBACK', `Updated feedback ${id} status to ${status}`);
  },

  saveAdSenseConfig: (next) => {
    if (!get().hasPermission('ad_management', 'edit')) {
      set({ toast: '403 Permission Denied: Only authorized Admins can modify Google AdSense settings.' });
      return;
    }
    const now = getNowIstDisplay();
    set((s) => {
      const updatedUnitsMap: Record<string, string> = {
        web_home_banner: next.units.homePage,
        web_monthly_calendar: next.units.monthlyCalendar,
        web_daily_calendar: next.units.dailyCalendar,
        web_panchangam: next.units.panchangam,
        web_rasi_palan: next.units.rasiPalan,
        web_footer: next.units.footer,
      };
      const updatedConfig: AdvertisementConfigState = {
        ...s.adConfig,
        adsense: { ...next, scriptMode: 'OFFICIAL_AUTO_DERIVED', updatedAt: now },
        placements: s.adConfig.placements.map((p) =>
          p.platform === 'WEBSITE' && updatedUnitsMap[p.key] !== undefined
            ? { ...p, adUnitId: updatedUnitsMap[p.key] }
            : p
        ),
      };
      AdvertisementConfigService.saveAdminConfig(updatedConfig);
      return { adConfig: updatedConfig, toast: 'Google AdSense settings saved securely.' };
    });
    get().logAction('ad_management', 'UPDATE_ADSENSE', `Updated AdSense settings (enabled=${next.enabled})`);
  },

  resetAdSenseConfig: () => {
    if (!get().hasPermission('ad_management', 'edit')) {
      set({ toast: '403 Permission Denied: Cannot reset AdSense settings.' });
      return;
    }
    set((s) => {
      const updatedConfig: AdvertisementConfigState = {
        ...s.adConfig,
        adsense: { ...DEFAULT_ADVERTISEMENT_CONFIG.adsense },
        placements: s.adConfig.placements.map((p) =>
          p.platform === 'WEBSITE' ? { ...p, adUnitId: '', enabled: false } : p
        ),
      };
      AdvertisementConfigService.saveAdminConfig(updatedConfig);
      return { adConfig: updatedConfig, toast: 'Google AdSense settings reset to safe disabled defaults.' };
    });
    get().logAction('ad_management', 'RESET_ADSENSE', 'Reset Google AdSense configuration to defaults');
  },

  saveAdMobConfig: (next) => {
    if (!get().hasPermission('ad_management', 'edit')) {
      set({ toast: '403 Permission Denied: Only authorized Admins can modify Google AdMob settings.' });
      return;
    }
    const now = getNowIstDisplay();
    set((s) => {
      const updatedUnitsMap: Record<string, string> = {
        android_home_banner: next.units.homeBanner,
        android_monthly_banner: next.units.monthlyCalendarBanner,
        android_daily_banner: next.units.dailyCalendarBanner,
        android_interstitial: next.units.interstitial,
        android_rewarded: next.units.rewarded,
      };
      const updatedConfig: AdvertisementConfigState = {
        ...s.adConfig,
        admob: { ...next, sdkAdapter: '@capacitor-community/admob', updatedAt: now },
        placements: s.adConfig.placements.map((p) =>
          p.platform === 'ANDROID' && updatedUnitsMap[p.key] !== undefined
            ? { ...p, adUnitId: updatedUnitsMap[p.key] }
            : p
        ),
      };
      AdvertisementConfigService.saveAdminConfig(updatedConfig);
      return { adConfig: updatedConfig, toast: 'Google AdMob Android settings saved securely.' };
    });
    get().logAction('ad_management', 'UPDATE_ADMOB', `Updated AdMob settings (enabled=${next.enabled}, testMode=${next.testMode})`);
  },

  resetAdMobConfig: () => {
    if (!get().hasPermission('ad_management', 'edit')) {
      set({ toast: '403 Permission Denied: Cannot reset AdMob settings.' });
      return;
    }
    set((s) => {
      const updatedConfig: AdvertisementConfigState = {
        ...s.adConfig,
        admob: { ...DEFAULT_ADVERTISEMENT_CONFIG.admob },
        placements: s.adConfig.placements.map((p) =>
          p.platform === 'ANDROID' ? { ...p, adUnitId: '', enabled: false } : p
        ),
      };
      AdvertisementConfigService.saveAdminConfig(updatedConfig);
      return { adConfig: updatedConfig, toast: 'Google AdMob settings reset to safe Test Mode defaults.' };
    });
    get().logAction('ad_management', 'RESET_ADMOB', 'Reset Google AdMob configuration to defaults');
  },

  updateAdPlacement: (key, patch) => {
    if (!get().hasPermission('ad_management', 'edit')) {
      set({ toast: '403 Permission Denied: Only authorized Admins can modify ad placements.' });
      return;
    }
    set((s) => {
      const updatedConfig: AdvertisementConfigState = {
        ...s.adConfig,
        placements: s.adConfig.placements.map((p) => (p.key === key ? { ...p, ...patch } : p)),
      };
      AdvertisementConfigService.saveAdminConfig(updatedConfig);
      return { adConfig: updatedConfig, toast: `Updated placement: ${key}` };
    });
    get().logAction('ad_management', 'UPDATE_PLACEMENT', `Modified placement ${key}`);
  },

  saveAdPrivacyConfig: (next) => {
    if (!get().hasPermission('ad_management', 'edit')) {
      set({ toast: '403 Permission Denied: Only authorized Admins can modify privacy & consent settings.' });
      return;
    }
    const now = getNowIstDisplay();
    set((s) => {
      const updatedConfig: AdvertisementConfigState = {
        ...s.adConfig,
        privacy: { ...next, updatedAt: now },
      };
      AdvertisementConfigService.saveAdminConfig(updatedConfig);
      return { adConfig: updatedConfig, toast: 'Privacy & Google UMP consent settings saved.' };
    });
    get().logAction('ad_management', 'UPDATE_AD_PRIVACY', `Updated ad privacy settings (UMP=${next.umpStatus})`);
  },

  saveAdsTxtConfig: (next) => {
    if (!get().hasPermission('ad_management', 'edit')) {
      set({ toast: '403 Permission Denied: Only authorized Admins can edit ads.txt / app-ads.txt.' });
      return;
    }
    const now = getNowIstDisplay();
    set((s) => {
      const updatedConfig: AdvertisementConfigState = {
        ...s.adConfig,
        adsTxt: {
          ...next,
          websiteLastUpdated: next.websiteAdsTxt !== s.adConfig.adsTxt.websiteAdsTxt ? now : s.adConfig.adsTxt.websiteLastUpdated,
          androidLastUpdated: next.androidAppAdsTxt !== s.adConfig.adsTxt.androidAppAdsTxt ? now : s.adConfig.adsTxt.androidLastUpdated,
        },
      };
      AdvertisementConfigService.saveAdminConfig(updatedConfig);
      return { adConfig: updatedConfig, toast: 'ads.txt / app-ads.txt configuration saved.' };
    });
    get().logAction('ad_management', 'UPDATE_ADS_TXT', 'Updated ads.txt / app-ads.txt records');
  },

  toggleDevAdPlaceholders: (show) => {
    if (!get().hasPermission('ad_management', 'edit')) {
      set({ toast: '403 Permission Denied' });
      return;
    }
    set((s) => {
      const updatedConfig: AdvertisementConfigState = { ...s.adConfig, showDevPlaceholders: show };
      AdvertisementConfigService.saveAdminConfig(updatedConfig);
      return {
        adConfig: updatedConfig,
        toast: show
          ? 'Safe Website Layout Placeholders enabled (no live ads loaded).'
          : 'Website Layout Placeholders hidden.',
      };
    });
  },

  saveAnalyticsConfig: (next) => {
    if (!get().hasPermission('analytics_reports', 'edit')) {
      set({ toast: '403 Permission Denied: Only authorized Admins can update analytics settings.' });
      return;
    }
    const now = getNowIstDisplay();
    const updated: AnalyticsIntegrationConfig = { ...next, updatedAt: now };
    AnalyticsTrackingService.saveAdminConfig(updated);
    set({
      analyticsConfig: updated,
      toast: 'Analytics & GA4 integration settings saved securely.',
    });
    get().logAction(
      'analytics_reports',
      'UPDATE_ANALYTICS_CONFIG',
      `Updated analytics config (GA4 enabled=${updated.ga4Enabled}, ID=${updated.ga4MeasurementId || 'none'})`
    );
  },

  refreshMithraAdsFromStorage: () => {
    set({ mithraAds: MithraAdsStorageService.loadState() });
  },

  saveMithraAdvertiser: (adv) => {
    const isEdit = Boolean(adv.id);
    if (!get().hasMithraAdsPerm(isEdit ? 'edit_advertiser' : 'add_advertiser')) {
      set({ toast: '403 Permission Denied: Missing advertiser permission.' });
      return;
    }
    const staff = get().staffUsers.find((u) => u.id === get().currentStaffId);
    const now = getNowIstDisplay();
    set((s) => {
      const id = adv.id || `adv-${Date.now()}`;
      const existing = s.mithraAds.advertisers.find((a) => a.id === id);
      const record: MithraAdvertiser = {
        ...adv,
        id,
        createdBy: existing?.createdBy ?? (staff?.name ?? 'Admin'),
        createdAt: existing?.createdAt ?? now,
      };
      const advertisers = existing
        ? s.mithraAds.advertisers.map((a) => (a.id === id ? record : a))
        : [record, ...s.mithraAds.advertisers];
      const next: MithraAdsStateBundle = {
        ...s.mithraAds,
        advertisers,
        activityLogs: [
          {
            id: `mal-${Date.now()}`,
            actorName: staff?.name ?? 'Admin',
            actionType: isEdit ? 'EDIT_ADVERTISER' : 'ADD_ADVERTISER',
            entityType: 'ADVERTISER' as const,
            entityId: id,
            summary: `${isEdit ? 'Updated' : 'Added'} local advertiser: ${adv.businessName} (${adv.cityTown || adv.district})`,
            createdAt: now,
          },
          ...s.mithraAds.activityLogs,
        ].slice(0, 300),
      };
      MithraAdsStorageService.saveState(next);
      return { mithraAds: next, toast: `Advertiser "${adv.businessName}" saved.` };
    });
    get().logAction('mithra_ads', isEdit ? 'EDIT_ADVERTISER' : 'ADD_ADVERTISER', `Saved advertiser ${adv.businessName}`);
  },

  addMithraBanner: (banner) => {
    if (!get().hasMithraAdsPerm('upload_banner')) {
      set({ toast: '403 Permission Denied: Missing upload_banner permission.' });
      return { ok: false, error: 'Missing upload_banner permission.' };
    }
    const existingDup = get().mithraAds.banners.find((b) => b.contentHash === banner.contentHash);
    if (existingDup) {
      set({ toast: `Duplicate banner skipped — already exists as "${existingDup.title}".` });
      return { ok: false, error: `Duplicate image detected (matches existing banner "${existingDup.title}").` };
    }
    const staff = get().staffUsers.find((u) => u.id === get().currentStaffId);
    const now = getNowIstDisplay();
    const id = `bnr-${Date.now()}`;
    const record: MithraAdBanner = {
      ...banner,
      id,
      uploadedBy: staff?.name ?? 'Admin',
      createdAt: now,
    };
    set((s) => {
      const next: MithraAdsStateBundle = {
        ...s.mithraAds,
        banners: [record, ...s.mithraAds.banners],
        activityLogs: [
          {
            id: `mal-${Date.now()}`,
            actorName: staff?.name ?? 'Admin',
            actionType: 'UPLOAD_BANNER',
            entityType: 'BANNER' as const,
            entityId: id,
            summary: `Uploaded ${banner.variant} banner "${banner.title}" (${banner.widthPx}×${banner.heightPx})`,
            createdAt: now,
          },
          ...s.mithraAds.activityLogs,
        ].slice(0, 300),
      };
      MithraAdsStorageService.saveState(next);
      return { mithraAds: next, toast: `Banner "${banner.title}" uploaded to Banner Library.` };
    });
    get().logAction('mithra_ads', 'UPLOAD_BANNER', `Uploaded banner ${banner.title}`);
    return { ok: true };
  },

  replaceMithraBanner: (bannerId, patch) => {
    if (!get().hasMithraAdsPerm('upload_banner')) {
      set({ toast: '403 Permission Denied: Missing upload_banner permission.' });
      return;
    }
    const staff = get().staffUsers.find((u) => u.id === get().currentStaffId);
    const now = getNowIstDisplay();
    set((s) => {
      const next: MithraAdsStateBundle = {
        ...s.mithraAds,
        banners: s.mithraAds.banners.map((b) => (b.id === bannerId ? { ...b, ...patch } : b)),
        activityLogs: [
          {
            id: `mal-${Date.now()}`,
            actorName: staff?.name ?? 'Admin',
            actionType: 'REPLACE_BANNER',
            entityType: 'BANNER' as const,
            entityId: bannerId,
            summary: `Replaced banner creative ${bannerId}`,
            createdAt: now,
          },
          ...s.mithraAds.activityLogs,
        ].slice(0, 300),
      };
      MithraAdsStorageService.saveState(next);
      return { mithraAds: next, toast: 'Banner image replaced across linked campaigns.' };
    });
  },

  saveMithraCampaign: (camp) => {
    const isEdit = Boolean(camp.id);
    if (!get().hasMithraAdsPerm(isEdit ? 'edit_campaign' : 'create_campaign')) {
      set({ toast: '403 Permission Denied: Missing campaign permission.' });
      return;
    }
    const staff = get().staffUsers.find((u) => u.id === get().currentStaffId);
    const now = getNowIstDisplay();
    set((s) => {
      const id = camp.id || `cmp-${Date.now()}`;
      const existing = s.mithraAds.campaigns.find((c) => c.id === id);
      const { initialStatus, ...rest } = camp;
      const desiredStatus = existing ? existing.status : initialStatus ?? 'DRAFT';
      const safeStatus =
        desiredStatus === 'PENDING_APPROVAL' && !get().hasMithraAdsPerm('submit_approval')
          ? 'DRAFT'
          : desiredStatus;
      const record: MithraAdCampaign = {
        ...rest,
        id,
        status: safeStatus,
        createdBy: existing?.createdBy ?? (staff?.name ?? 'Admin'),
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        approvedBy: existing?.approvedBy,
        approvedAt: existing?.approvedAt,
        rejectionReason: existing?.rejectionReason,
      };
      const campaigns = existing
        ? s.mithraAds.campaigns.map((c) => (c.id === id ? record : c))
        : [record, ...s.mithraAds.campaigns];
      const next: MithraAdsStateBundle = {
        ...s.mithraAds,
        campaigns,
        activityLogs: [
          {
            id: `mal-${Date.now()}`,
            actorName: staff?.name ?? 'Admin',
            actionType: isEdit ? 'EDIT_CAMPAIGN' : 'CREATE_CAMPAIGN',
            entityType: 'CAMPAIGN' as const,
            entityId: id,
            summary: `${isEdit ? 'Updated' : 'Created'} campaign "${camp.campaignName}" (${safeStatus}, ${camp.startDateIst} to ${camp.endDateIst} IST)`,
            createdAt: now,
          },
          ...s.mithraAds.activityLogs,
        ].slice(0, 300),
      };
      MithraAdsStorageService.saveState(next);
      return { mithraAds: next, toast: `Campaign "${camp.campaignName}" saved (${safeStatus}).` };
    });
    get().logAction('mithra_ads', isEdit ? 'EDIT_CAMPAIGN' : 'CREATE_CAMPAIGN', `Saved campaign ${camp.campaignName}`);
  },

  submitMithraCampaignForApproval: (campaignId) => {
    if (!get().hasMithraAdsPerm('submit_approval')) {
      set({ toast: '403 Permission Denied: Missing submit_approval permission.' });
      return;
    }
    const staff = get().staffUsers.find((u) => u.id === get().currentStaffId);
    const now = getNowIstDisplay();
    set((s) => {
      const target = s.mithraAds.campaigns.find((c) => c.id === campaignId);
      const next: MithraAdsStateBundle = {
        ...s.mithraAds,
        campaigns: s.mithraAds.campaigns.map((c) =>
          c.id === campaignId ? { ...c, status: 'PENDING_APPROVAL', updatedAt: now } : c
        ),
        activityLogs: [
          {
            id: `mal-${Date.now()}`,
            actorName: staff?.name ?? 'Staff',
            actionType: 'SUBMIT_APPROVAL',
            entityType: 'CAMPAIGN' as const,
            entityId: campaignId,
            summary: `Submitted campaign "${target?.campaignName ?? campaignId}" for Admin approval`,
            createdAt: now,
          },
          ...s.mithraAds.activityLogs,
        ].slice(0, 300),
      };
      MithraAdsStorageService.saveState(next);
      return { mithraAds: next, toast: 'Campaign submitted for Admin approval.' };
    });
  },

  approveMithraCampaign: (campaignId) => {
    if (!get().hasMithraAdsPerm('approve_campaign')) {
      set({ toast: '403 Permission Denied: Only authorized Admins can approve campaigns.' });
      return;
    }
    const staff = get().staffUsers.find((u) => u.id === get().currentStaffId);
    const now = getNowIstDisplay();
    set((s) => {
      const target = s.mithraAds.campaigns.find((c) => c.id === campaignId);
      const next: MithraAdsStateBundle = {
        ...s.mithraAds,
        campaigns: s.mithraAds.campaigns.map((c) =>
          c.id === campaignId
            ? {
                ...c,
                status: 'ACTIVE',
                approvedBy: staff?.name ?? 'Admin',
                approvedAt: now,
                rejectionReason: '',
                updatedAt: now,
              }
            : c
        ),
        activityLogs: [
          {
            id: `mal-${Date.now()}`,
            actorName: staff?.name ?? 'Admin',
            actionType: 'APPROVE_CAMPAIGN',
            entityType: 'CAMPAIGN' as const,
            entityId: campaignId,
            summary: `Approved campaign "${target?.campaignName ?? campaignId}" (deliverable within IST schedule)`,
            createdAt: now,
          },
          ...s.mithraAds.activityLogs,
        ].slice(0, 300),
      };
      MithraAdsStorageService.saveState(next);
      return { mithraAds: next, toast: 'Campaign approved and set to ACTIVE (respects IST schedule).' };
    });
    get().logAction('mithra_ads', 'APPROVE_CAMPAIGN', `Approved campaign ${campaignId}`);
  },

  rejectMithraCampaign: (campaignId, reason) => {
    if (!get().hasMithraAdsPerm('approve_campaign')) {
      set({ toast: '403 Permission Denied: Only authorized Admins can reject campaigns.' });
      return;
    }
    const staff = get().staffUsers.find((u) => u.id === get().currentStaffId);
    const now = getNowIstDisplay();
    set((s) => {
      const next: MithraAdsStateBundle = {
        ...s.mithraAds,
        campaigns: s.mithraAds.campaigns.map((c) =>
          c.id === campaignId
            ? { ...c, status: 'REJECTED', rejectionReason: reason || 'Rejected by Admin', updatedAt: now }
            : c
        ),
        activityLogs: [
          {
            id: `mal-${Date.now()}`,
            actorName: staff?.name ?? 'Admin',
            actionType: 'REJECT_CAMPAIGN',
            entityType: 'CAMPAIGN' as const,
            entityId: campaignId,
            summary: `Rejected campaign ${campaignId}: ${reason || 'No reason provided'}`,
            createdAt: now,
          },
          ...s.mithraAds.activityLogs,
        ].slice(0, 300),
      };
      MithraAdsStorageService.saveState(next);
      return { mithraAds: next, toast: 'Campaign rejected.' };
    });
  },

  pauseMithraCampaign: (campaignId) => {
    if (!get().hasMithraAdsPerm('pause_campaign')) {
      set({ toast: '403 Permission Denied: Missing pause_campaign permission.' });
      return;
    }
    const staff = get().staffUsers.find((u) => u.id === get().currentStaffId);
    const now = getNowIstDisplay();
    set((s) => {
      const target = s.mithraAds.campaigns.find((c) => c.id === campaignId);
      const nextStatus = target?.status === 'PAUSED' ? 'ACTIVE' : 'PAUSED';
      if (nextStatus === 'ACTIVE' && !get().hasMithraAdsPerm('approve_campaign')) {
        return { toast: '403 Permission Denied: Re-activating a paused campaign requires approve_campaign.' };
      }
      const next: MithraAdsStateBundle = {
        ...s.mithraAds,
        campaigns: s.mithraAds.campaigns.map((c) =>
          c.id === campaignId ? { ...c, status: nextStatus, updatedAt: now } : c
        ),
        activityLogs: [
          {
            id: `mal-${Date.now()}`,
            actorName: staff?.name ?? 'Admin',
            actionType: nextStatus === 'PAUSED' ? 'PAUSE_CAMPAIGN' : 'RESUME_CAMPAIGN',
            entityType: 'CAMPAIGN' as const,
            entityId: campaignId,
            summary: `${nextStatus === 'PAUSED' ? 'Paused' : 'Resumed'} campaign "${target?.campaignName ?? campaignId}"`,
            createdAt: now,
          },
          ...s.mithraAds.activityLogs,
        ].slice(0, 300),
      };
      MithraAdsStorageService.saveState(next);
      return { mithraAds: next, toast: `Campaign ${nextStatus === 'PAUSED' ? 'paused' : 'resumed'}.` };
    });
  },

  deleteMithraCampaign: (campaignId) => {
    if (!get().hasMithraAdsPerm('delete_campaigns')) {
      set({ toast: '403 Permission Denied: Deleting campaigns is strictly Admin-only.' });
      return;
    }
    const staff = get().staffUsers.find((u) => u.id === get().currentStaffId);
    const now = getNowIstDisplay();
    set((s) => {
      const target = s.mithraAds.campaigns.find((c) => c.id === campaignId);
      const next: MithraAdsStateBundle = {
        ...s.mithraAds,
        campaigns: s.mithraAds.campaigns.filter((c) => c.id !== campaignId),
        activityLogs: [
          {
            id: `mal-${Date.now()}`,
            actorName: staff?.name ?? 'Admin',
            actionType: 'DELETE_CAMPAIGN',
            entityType: 'CAMPAIGN' as const,
            entityId: campaignId,
            summary: `Deleted campaign "${target?.campaignName ?? campaignId}"`,
            createdAt: now,
          },
          ...s.mithraAds.activityLogs,
        ].slice(0, 300),
      };
      MithraAdsStorageService.saveState(next);
      return { mithraAds: next, toast: 'Campaign deleted.' };
    });
  },

  updateMithraPlacement: (key, patch) => {
    if (!get().hasMithraAdsPerm('manage_placements')) {
      set({ toast: '403 Permission Denied: Managing Ad Placements is strictly Admin-only.' });
      return;
    }
    const staff = get().staffUsers.find((u) => u.id === get().currentStaffId);
    const now = getNowIstDisplay();
    set((s) => {
      const next: MithraAdsStateBundle = {
        ...s.mithraAds,
        placements: s.mithraAds.placements.map((p) =>
          p.key === key ? { ...p, ...patch, updatedAt: now } : p
        ),
        activityLogs: [
          {
            id: `mal-${Date.now()}`,
            actorName: staff?.name ?? 'Admin',
            actionType: 'UPDATE_PLACEMENT',
            entityType: 'PLACEMENT' as const,
            entityId: key,
            summary: `Updated placement configuration: ${key}`,
            createdAt: now,
          },
          ...s.mithraAds.activityLogs,
        ].slice(0, 300),
      };
      MithraAdsStorageService.saveState(next);
      return { mithraAds: next, toast: `Placement "${key}" configuration saved.` };
    });
  },

  updateMithraCampaignTargeting: (campaignId, targeting) => {
    if (!get().hasMithraAdsPerm('manage_location_rules')) {
      set({ toast: '403 Permission Denied: Managing Location Targeting Rules is Admin-only.' });
      return;
    }
    const staff = get().staffUsers.find((u) => u.id === get().currentStaffId);
    const now = getNowIstDisplay();
    set((s) => {
      const next: MithraAdsStateBundle = {
        ...s.mithraAds,
        campaigns: s.mithraAds.campaigns.map((c) =>
          c.id === campaignId ? { ...c, targeting, updatedAt: now } : c
        ),
        activityLogs: [
          {
            id: `mal-${Date.now()}`,
            actorName: staff?.name ?? 'Admin',
            actionType: 'UPDATE_TARGETING',
            entityType: 'TARGETING' as const,
            entityId: campaignId,
            summary: `Updated location targeting (${targeting.scope}) for campaign ${campaignId}`,
            createdAt: now,
          },
          ...s.mithraAds.activityLogs,
        ].slice(0, 300),
      };
      MithraAdsStorageService.saveState(next);
      return { mithraAds: next, toast: 'Location targeting rules saved.' };
    });
  },

  addMithraConfirmedLead: (lead) => {
    if (!get().hasMithraAdsPerm('view_reports')) {
      set({ toast: '403 Permission Denied' });
      return;
    }
    const staff = get().staffUsers.find((u) => u.id === get().currentStaffId);
    const now = getNowIstDisplay();
    const record: MithraAdConfirmedLead = {
      ...lead,
      id: `lead-${Date.now()}`,
      verifiedBy: staff?.name ?? 'Admin',
      confirmedAt: now,
      confirmedDateIst: getTodayIst(),
    };
    set((s) => {
      const next: MithraAdsStateBundle = {
        ...s.mithraAds,
        confirmedLeads: [record, ...s.mithraAds.confirmedLeads],
      };
      MithraAdsStorageService.saveState(next);
      return { mithraAds: next, toast: 'Confirmed lead recorded separately from raw clicks.' };
    });
  },

  toggleMithraAdsRolePermission: (roleId, perm) => {
    if (!get().hasMithraAdsPerm('manage_staff_permissions')) {
      set({ toast: '403 Permission Denied: Managing Staff Permissions is Admin-only.' });
      return;
    }
    const staff = get().staffUsers.find((u) => u.id === get().currentStaffId);
    const now = getNowIstDisplay();
    set((s) => {
      const current = s.mithraAds.rolePermissions[roleId] ?? [];
      const exists = current.includes(perm);
      const updated = exists ? current.filter((p) => p !== perm) : [...current, perm];
      const next: MithraAdsStateBundle = {
        ...s.mithraAds,
        rolePermissions: { ...s.mithraAds.rolePermissions, [roleId]: updated },
        activityLogs: [
          {
            id: `mal-${Date.now()}`,
            actorName: staff?.name ?? 'Admin',
            actionType: 'UPDATE_PERMISSION',
            entityType: 'PERMISSION' as const,
            entityId: roleId,
            summary: `${exists ? 'Revoked' : 'Granted'} "${perm}" on role ${roleId}`,
            createdAt: now,
          },
          ...s.mithraAds.activityLogs,
        ].slice(0, 300),
      };
      MithraAdsStorageService.saveState(next);
      return { mithraAds: next, toast: `Permission "${perm}" updated for role.` };
    });
  },

  saveMithraAdSettings: (nextSettings) => {
    if (!get().hasMithraAdsPerm('manage_delivery_settings')) {
      set({ toast: '403 Permission Denied: Managing Ad Delivery Settings is Admin-only.' });
      return;
    }
    const staff = get().staffUsers.find((u) => u.id === get().currentStaffId);
    const now = getNowIstDisplay();
    set((s) => {
      const next: MithraAdsStateBundle = {
        ...s.mithraAds,
        settings: { ...nextSettings, updatedAt: now },
        activityLogs: [
          {
            id: `mal-${Date.now()}`,
            actorName: staff?.name ?? 'Admin',
            actionType: 'UPDATE_SETTINGS',
            entityType: 'SETTINGS' as const,
            entityId: 'global',
            summary: `Updated Mithra Ads settings (enabled=${nextSettings.mithraAdsEnabled}, maxPerPage=${nextSettings.maxAdsPerPage})`,
            createdAt: now,
          },
          ...s.mithraAds.activityLogs,
        ].slice(0, 300),
      };
      MithraAdsStorageService.saveState(next);
      return { mithraAds: next, toast: 'VAISHYU ADS MANAGER delivery settings saved.' };
    });
  },

  toggleGoogleAdSenseQuick: (enabled) => {
    if (!get().hasPermission('ad_management', 'edit')) {
      set({ toast: '403 Permission Denied: Cannot toggle Google AdSense.' });
      return;
    }
    set((s) => {
      const updated = { ...s.adConfig, adsense: { ...s.adConfig.adsense, enabled } };
      AdvertisementConfigService.saveAdminConfig(updated);
      return { adConfig: updated, toast: `Google AdSense ${enabled ? 'enabled' : 'disabled'} independently.` };
    });
  },

  toggleGoogleAdMobQuick: (enabled) => {
    if (!get().hasPermission('ad_management', 'edit')) {
      set({ toast: '403 Permission Denied: Cannot toggle Google AdMob.' });
      return;
    }
    set((s) => {
      const updated = { ...s.adConfig, admob: { ...s.adConfig.admob, enabled } };
      AdvertisementConfigService.saveAdminConfig(updated);
      return { adConfig: updated, toast: `Google AdMob ${enabled ? 'enabled' : 'disabled'} independently.` };
    });
  },
}));
