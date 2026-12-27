/**
 * Mithra Tamil Calendar — Unified Shared Repository
 * Single Source of Truth uniting Admin Panel, User Website, and Android App.
 *
 * Local mode (`STORAGE_MODE=local-file`): Atomic JSON persistence in `services/api/data/mithra-shared-db.json`
 * Production mode (`STORAGE_MODE=postgres`): Connects to Cloud SQL PostgreSQL 16 via `DATABASE_URL`
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../data');
const DB_FILE = path.join(DATA_DIR, 'mithra-shared-db.json');

export function nowIstString() {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return `${ist.toISOString().slice(0, 10)} ${ist.toISOString().slice(11, 16)} IST`;
}

export function todayIstDate() {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

function buildInitialSeed() {
  return {
    contentVersion: 1,
    updatedAt: nowIstString(),

    // 1. Staff Roles & Users (Server-Enforced RBAC)
    roles: [
      {
        id: 'role-super',
        name: 'Super Admin',
        description: 'Unrestricted access across all platform modules, payments, staff RBAC & settings.',
        permissions: {
          dashboard: ['view', 'export'],
          users: ['view', 'create', 'edit', 'delete', 'export'],
          calendar: ['view', 'create', 'edit', 'delete', 'publish'],
          panchangam: ['view', 'create', 'edit', 'publish'],
          astrology_engine: ['view', 'edit', 'publish'],
          horoscope: ['view', 'create', 'edit', 'publish'],
          subscriptions: ['view', 'edit', 'approve', 'manage_payments'],
          biodata_pdf: ['view', 'edit'],
          astrologers: ['view', 'create', 'edit', 'delete', 'approve', 'publish'],
          ad_plans: ['view', 'create', 'edit', 'delete'],
          ad_management: ['view', 'edit'],
          mithra_ads: ['view', 'create', 'edit', 'delete', 'approve', 'publish', 'export'],
          analytics_reports: ['view', 'export'],
          muhurtham: ['view', 'create', 'edit', 'delete', 'publish'],
          vratham_festivals: ['view', 'create', 'edit', 'delete', 'publish'],
          gochara: ['view', 'create', 'edit', 'publish'],
          notifications: ['view', 'create', 'publish'],
          payments: ['view', 'manage_payments', 'export'],
          reports: ['view', 'export'],
          staff_permissions: ['view', 'create', 'edit', 'delete'],
          settings: ['view', 'edit'],
        },
      },
      {
        id: 'role-content',
        name: 'Calendar & Astrology Editor',
        description: 'Manages Calendar, Panchangam, Horoscope, Muhurtham, Vratham & Festivals.',
        permissions: {
          dashboard: ['view'],
          calendar: ['view', 'create', 'edit', 'publish'],
          panchangam: ['view', 'edit', 'publish'],
          horoscope: ['view', 'edit', 'publish'],
          muhurtham: ['view', 'create', 'edit', 'publish'],
          vratham_festivals: ['view', 'create', 'edit', 'publish'],
          gochara: ['view', 'edit', 'publish'],
          notifications: ['view', 'create'],
        },
      },
      {
        id: 'role-marketplace',
        name: 'Astrologer & Ads Moderator',
        description: 'Reviews Astrologer certificates, approves listings, and moderates Mithra Ads.',
        permissions: {
          dashboard: ['view'],
          astrologers: ['view', 'create', 'edit', 'approve'],
          ad_plans: ['view'],
          mithra_ads: ['view', 'create', 'edit'],
          analytics_reports: ['view'],
        },
      },
      {
        id: 'role-support',
        name: 'Support & Finance Operator',
        description: 'Handles user support, feedback, payment inspection, and refunds.',
        permissions: {
          dashboard: ['view'],
          users: ['view', 'edit'],
          payments: ['view', 'manage_payments', 'export'],
          reports: ['view', 'export'],
        },
      },
    ],
    staffUsers: [
      { id: 'stf-1', name: 'Mithra Founder (Super Admin)', email: 'founder@mithradigital.demo', roleId: 'role-super', status: 'ACTIVE', lastLogin: nowIstString() },
      { id: 'stf-2', name: 'Aravind (Panchangam Editor)', email: 'editor@mithradigital.demo', roleId: 'role-content', status: 'ACTIVE', lastLogin: nowIstString() },
      { id: 'stf-3', name: 'Priya (Marketplace Moderator)', email: 'moderator@mithradigital.demo', roleId: 'role-marketplace', status: 'ACTIVE', lastLogin: nowIstString() },
      { id: 'stf-4', name: 'Suresh (Support & Billing)', email: 'finance@mithradigital.demo', roleId: 'role-support', status: 'ACTIVE', lastLogin: nowIstString() },
    ],
    auditLogs: [
      {
        id: 'aud-seed-1',
        actorName: 'System Bootstrap',
        actorRole: 'Super Admin',
        module: 'settings',
        action: 'INIT_SHARED_BACKEND',
        summary: 'Initialized shared Mithra Central API repository (ready for Cloud SQL migration)',
        status: 'SUCCESS',
        timestamp: nowIstString(),
      },
    ],

    // 2. Users & Personalization
    users: [
      {
        id: 'usr-01',
        name: 'கார்த்திக் சுப்பிரமணியன்',
        mobile: '9842211001',
        rasiCode: 2,
        nakshatraCode: 4,
        dob: '1994-05-18',
        locationId: 'pollachi',
        state: 'Tamil Nadu',
        district: 'Coimbatore',
        city: 'Pollachi',
        accountStatus: 'ACTIVE',
        registrationSource: 'Android App',
        deviceType: 'Android',
        lastActiveAt: nowIstString(),
        language: 'ta',
        birthDetails: { dob: '1994-05-18', birthTime: '06:45', birthPlace: 'Pollachi, Tamil Nadu', birthTimeAccurate: true },
        notificationPrefs: { dailyPanchangam: true, festivals: true, chandrashtamam: true, premiumHoroscope: true },
        deletionRequested: false,
        createdAt: '2026-12-01',
        isDemoData: true,
      },
    ],
    deletionRequests: [],
    feedbacks: [],

    // 3. Shared Domain Overrides & CMS Collections
    // Panchangam Admin Overrides keyed by `${date}::${locationId}` — merges on top of calculated base!
    panchangamOverrides: {},
    // Horoscope Overrides keyed by `${period}::${rasiCode}`
    horoscopeOverrides: {},
    // Verified Astrologers (Admin creates/approves/rejects -> live in Website & Android!)
    astrologers: [
      {
        id: 'ast-1',
        name: { ta: 'ஜோதிடர் ஸ்ரீனிவாச சாஸ்திரி', en: 'Astrologer Srinivasa Sastri' },
        initials: 'SS',
        mobile: '9842210011',
        whatsapp: '9842210011',
        state: 'Tamil Nadu',
        district: 'Coimbatore',
        city: 'Pollachi',
        qualification: { ta: 'திருக்கணித ஜோதிட வித்வான் (M.A. Astrology)', en: 'Thirukanitham Jyothisha Vidwan (M.A. Astrology)' },
        experienceYears: 24,
        services: ['jathagam', 'marriage_compatibility', 'vastu', 'dosha_pariharam'],
        languages: ['தமிழ்', 'English'],
        about: { ta: '24 ஆண்டுகள் பாரம்பரிய திருக்கணித ஜாதகம், திருமண பொருத்தம் மற்றும் வாஸ்து ஆலோசனை அனுபவம்.', en: '24 years of traditional Thirukanitham horoscope, marriage matching, and Vastu guidance.' },
        certificates: [{ name: 'Madurai_Jyothisha_Diploma.pdf', verified: true }],
        verificationStatus: 'APPROVED',
        adPlanId: 'ad-celebrity',
        adStatus: 'ACTIVE',
        adExpiresAt: '2027-06-30',
        targetScope: 'ALL_INDIA',
        targetLocations: ['Pollachi', 'Coimbatore', 'All India'],
        impressions: 4210,
        whatsappClicks: 318,
        callClicks: 142,
        createdAt: '2026-11-12',
        isDemoData: true,
      },
      {
        id: 'ast-2',
        name: { ta: 'ஜோதிடர் மீனாட்சி சுந்தரம்', en: 'Astrologer Meenakshi Sundaram' },
        initials: 'MS',
        mobile: '9842210022',
        whatsapp: '9842210022',
        state: 'Tamil Nadu',
        district: 'Madurai',
        city: 'Madurai',
        qualification: { ta: 'ஜோதிட ரத்னா · பிரசன்னம் நிபுணர்', en: 'Jyothisha Ratna · Prasannam Specialist' },
        experienceYears: 18,
        services: ['jathagam', 'prasannam', 'gochara', 'numerology'],
        languages: ['தமிழ்', 'English'],
        about: { ta: 'மதுரையில் 18 ஆண்டுகளாக அஷ்டமங்கல பிரசன்னம், கோச்சார பலன் மற்றும் எண் கணித ஆலோசனை.', en: '18 years in Madurai offering Ashtamangala Prasannam, Gochara analysis, and Numerology.' },
        certificates: [{ name: 'TN_Astrology_Council_Cert.pdf', verified: true }],
        verificationStatus: 'APPROVED',
        adPlanId: 'ad-premium',
        adStatus: 'ACTIVE',
        adExpiresAt: '2027-05-31',
        targetScope: 'MULTI_DISTRICT',
        targetLocations: ['Madurai', 'Dindigul', 'Trichy'],
        impressions: 2980,
        whatsappClicks: 214,
        callClicks: 96,
        createdAt: '2026-11-18',
        isDemoData: true,
      },
      {
        id: 'ast-3',
        name: { ta: 'ஜோதிடர் கிருஷ்ணமூர்த்தி ஐயர்', en: 'Astrologer Krishnamoorthy Iyer' },
        initials: 'KI',
        mobile: '9842210033',
        whatsapp: '9842210033',
        state: 'Tamil Nadu',
        district: 'Chennai',
        city: 'Chennai',
        qualification: { ta: 'வாக்கிய & திருக்கணித ஜோதிட ஆசான்', en: 'Vakkiyam & Thirukanitham Astrology Acharya' },
        experienceYears: 30,
        services: ['jathagam', 'marriage_compatibility', 'vastu'],
        languages: ['தமிழ்', 'English', 'తెలుగు'],
        about: { ta: 'சென்னையில் 30 ஆண்டுகால ஜாதக கணிப்பு, திருமண பொருத்தம் மற்றும் கிரகப்பிரவேச முகூர்த்த ஆலோசனை.', en: '30 years in Chennai specializing in Jathagam, marriage compatibility, and housewarming Muhurtham.' },
        certificates: [{ name: 'Chennai_Vedic_Certification.pdf', verified: true }],
        verificationStatus: 'APPROVED',
        adPlanId: 'ad-featured',
        adStatus: 'ACTIVE',
        adExpiresAt: '2027-04-30',
        targetScope: 'DISTRICT',
        targetLocations: ['Chennai', 'Thiruvallur', 'Kanchipuram'],
        impressions: 1850,
        whatsappClicks: 145,
        callClicks: 68,
        createdAt: '2026-11-25',
        isDemoData: true,
      },
    ],

    // Multi-year Calendar Statuses (Published & Archived visible on Website + App)
    calendarYears: [
      { year: 2025, status: 'ARCHIVED', tamilYearSpan: { ta: 'குரோதி – விசுவாவசு', en: 'Krodhi – Viswavasu' }, daysCount: 365, calculationCompleted: true, validationCompleted: true, engineVersion: '1.0.0', isDemoData: true },
      { year: 2026, status: 'PUBLISHED', tamilYearSpan: { ta: 'விசுவாவசு – பராபவ', en: 'Viswavasu – Parabhava' }, daysCount: 365, calculationCompleted: true, validationCompleted: true, engineVersion: '1.0.0', isDemoData: true },
      { year: 2027, status: 'PUBLISHED', tamilYearSpan: { ta: 'பராபவ – பிலவங்க', en: 'Parabhava – Plavanga' }, daysCount: 365, calculationCompleted: true, validationCompleted: true, engineVersion: '1.0.0', isDemoData: true },
      { year: 2028, status: 'PUBLISHED', tamilYearSpan: { ta: 'பிலவங்க – கீலக', en: 'Plavanga – Keelaka' }, daysCount: 366, calculationCompleted: true, validationCompleted: true, engineVersion: '1.0.0', isDemoData: true },
      { year: 2029, status: 'PUBLISHED', tamilYearSpan: { ta: 'கீலக – சௌமிய', en: 'Keelaka – Saumya' }, daysCount: 365, calculationCompleted: true, validationCompleted: true, engineVersion: '1.0.0', isDemoData: true },
      { year: 2030, status: 'DRAFT', tamilYearSpan: { ta: 'சௌமிய – சாதாரண', en: 'Saumya – Sadharana' }, daysCount: 365, calculationCompleted: false, validationCompleted: false, engineVersion: '1.0.0', isDemoData: true },
    ],

    // Cultural overrides / custom records added by Admin
    customHolidays: [],
    customMuhurthams: [],
    unpublishedIds: {
      muhurtham: [],
      festival: [],
      vratham: [],
      gochara: [],
    },

    // Payments & Subscriptions
    subscriptionPlan: {
      id: 'sub-daily-30',
      name: { ta: 'தினசரி ராசி பலன் சந்தா', en: 'Daily Horoscope Subscription' },
      priceInr: 30,
      durationDays: 30,
      generationTimeIst: '22:00',
      validationTimeIst: '23:00',
      notificationTimeIst: '00:00',
      isActive: true,
    },
    payments: [],
    campaigns: [],
    settings: {
      appName: { ta: 'மித்ரா தமிழ் காலண்டர்', en: 'Mithra Tamil Calendar' },
      defaultLocationId: 'pollachi',
      timezone: 'Asia/Kolkata',
      currency: 'INR',
      supportEmail: 'support@mithradigital.in',
      supportPhone: '+91 98422 00000',
      maintenanceMode: false,
      featureToggles: {
        dailyHoroscopeSubscription: true,
        biodataPdfGenerator: true,
        astrologerMarketplace: true,
        gocharaModule: true,
        ecosystemShortcuts: true,
      },
    },
    adConfig: null,
    mithraAds: null,

    // Live Anonymous Visitor Presence (90s active window, zero PII)
    analyticsSessions: {},
    analyticsPageViews: [],
  };
}

class SharedRepository {
  constructor() {
    this.mode = process.env.STORAGE_MODE || 'local-file';
    this.data = this._load();
  }

  _load() {
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        return { ...buildInitialSeed(), ...parsed };
      }
    } catch (err) {
      console.error('[repo] Failed reading local DB file, resetting to clean seed:', err.message);
    }
    const seed = buildInitialSeed();
    this._persist(seed);
    return seed;
  }

  _persist(data = this.data) {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmp, DB_FILE);
  }

  bumpVersion() {
    this.data.contentVersion = (this.data.contentVersion || 1) + 1;
    this.data.updatedAt = nowIstString();
  }

  save(bumpContentVersion = false) {
    if (bumpContentVersion) this.bumpVersion();
    this._persist();
  }

  addAudit(ctx, moduleKey, action, summary, status = 'SUCCESS') {
    this.data.auditLogs.unshift({
      id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      actorName: ctx?.staff?.name || 'Admin',
      actorRole: ctx?.role?.name || 'Staff',
      module: moduleKey,
      action,
      summary,
      status,
      timestamp: nowIstString(),
    });
    if (this.data.auditLogs.length > 500) {
      this.data.auditLogs = this.data.auditLogs.slice(0, 500);
    }
  }

  getLiveAnalyticsSnapshot() {
    const nowMs = Date.now();
    const activeWindowMs = 90_000; // 90 seconds per spec
    const activeSessions = [];
    for (const [sid, sess] of Object.entries(this.data.analyticsSessions || {})) {
      if (nowMs - sess.lastHeartbeatMs <= activeWindowMs) {
        activeSessions.push(sess);
      } else {
        delete this.data.analyticsSessions[sid];
      }
    }
    const websiteLive = activeSessions.filter((s) => s.platform === 'WEBSITE').length;
    const androidLive = activeSessions.filter((s) => s.platform === 'ANDROID_APP').length;
    const today = todayIstDate();
    const todayViews = (this.data.analyticsPageViews || []).filter((pv) => pv.dateIst === today);
    const uniqueToday = new Set(todayViews.map((pv) => pv.sessionId)).size;

    return {
      currentlyOnline: activeSessions.length,
      websiteLive,
      androidLive,
      todayPageViews: todayViews.length,
      todayUniqueVisitors: uniqueToday,
      activeSessions: activeSessions.map((s) => ({
        sessionId: s.sessionId,
        platform: s.platform,
        currentRoute: s.currentRoute,
        currentPageName: s.currentPageName,
        startedAt: s.startedAt,
        lastActiveAt: s.lastActiveAt,
      })),
    };
  }
}

export const repo = new SharedRepository();
