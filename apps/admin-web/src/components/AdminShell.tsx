import React, { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  Calendar,
  CalendarCheck2,
  CalendarHeart,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Compass,
  Cpu,
  CreditCard,
  Crown,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Flag,
  Flame,
  Globe,
  History,
  Image as ImageIcon,
  Landmark,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  MonitorSmartphone,
  MousePointerClick,
  Orbit,
  Radio,
  Settings,
  Shield,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sparkles,
  Store,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { DemoBadge, DemoDataRibbon, MithraButton } from '@mithra/ui';
import type { AdminModuleKey } from '@mithra/types';
import { getStoredStaffToken, setStoredStaffToken } from '@mithra/api-client';
import {
  isAdminFirebaseConfigured,
  signInStaffWithFirebase,
  signOutAdminFirebase,
} from '../lib/firebase';
import { useAdminStore } from '../store/useAdminStore';

const ADMIN_NAV: {
  group: string;
  items: { to: string; key: AdminModuleKey; label: string; icon: React.ComponentType<{ className?: string }> }[];
}[] = [
  {
    group: 'Overview & Users',
    items: [
      { to: '/dashboard', key: 'dashboard', label: '1. Dashboard', icon: LayoutDashboard },
      { to: '/users', key: 'users', label: '2. User Management', icon: Users },
    ],
  },
  {
    group: 'Calendar & Astrology Engine',
    items: [
      { to: '/calendar', key: 'calendar', label: '3. Calendar Management', icon: Calendar },
      { to: '/rolling-system', key: 'calendar', label: '3B. Rolling 10-Yr Monitor', icon: Activity },
      { to: '/panchangam', key: 'panchangam', label: '4. Panchangam Management', icon: Compass },
      { to: '/astrology-engine', key: 'astrology_engine', label: '5. Astrology Engine', icon: Cpu },
      { to: '/horoscope', key: 'horoscope', label: '6. Horoscope Management', icon: Sparkles },
    ],
  },
  {
    group: 'Premium & Marketplace',
    items: [
      { to: '/home-page-services', key: 'settings', label: '6B. Home Page Services', icon: LayoutGrid },
      { to: '/subscriptions', key: 'subscriptions', label: '7. Daily Horoscope Sub', icon: Crown },
      { to: '/biodata-pdf', key: 'biodata_pdf', label: '8. Biodata PDF Studio', icon: FileText },
      { to: '/astrologers', key: 'astrologers', label: '9. Astrologer Management', icon: UserCheck },
      { to: '/ad-plans', key: 'ad_plans', label: '10. Advertisement Plans', icon: Megaphone },
    ],
  },
  {
    group: 'Cultural Content',
    items: [
      { to: '/muhurtham', key: 'muhurtham', label: '11. Muhurtham', icon: CalendarHeart },
      { to: '/vratham-festivals', key: 'vratham_festivals', label: '12. Vratham & Festivals', icon: Flame },
      { to: '/gochara', key: 'gochara', label: '13. Gochara Transits', icon: Orbit },
    ],
  },
  {
    group: 'Operations & Governance',
    items: [
      { to: '/notifications', key: 'notifications', label: '14. Push Notification', icon: Bell },
      { to: '/payments', key: 'payments', label: '15. Payment Management', icon: CreditCard },
      { to: '/reports', key: 'reports', label: '16. Reports & Export', icon: BarChart3 },
      { to: '/staff-permissions', key: 'staff_permissions', label: '17. Staff & RBAC', icon: Shield },
      { to: '/settings', key: 'settings', label: '18. System Settings', icon: Settings },
    ],
  },
];

const CALENDAR_FESTIVALS_CMS_SUBMENU = [
  { to: '/calendar-cms/dashboard', label: 'Festival Dashboard', icon: LayoutDashboard },
  { to: '/calendar-cms/masters', label: 'Festival Master', icon: BookOpen },
  { to: '/calendar-cms/yearly', label: 'Yearly Festival Calendar', icon: Calendar },
  { to: '/calendar-cms/tn-holidays', label: 'Tamil Nadu Govt Holidays', icon: Landmark },
  { to: '/calendar-cms/national', label: 'National Days', icon: Flag },
  { to: '/calendar-cms/religious', label: 'Religious Festivals', icon: Sparkles },
  { to: '/calendar-cms/fasting', label: 'Fasting & Observances', icon: Flame },
  { to: '/calendar-cms/regional', label: 'Regional Festivals', icon: MapPin },
  { to: '/calendar-cms/assets', label: 'Festival Images & Content', icon: ImageIcon },
  { to: '/calendar-cms/sources', label: 'Verification Sources', icon: ShieldCheck },
  { to: '/calendar-cms/years', label: 'Calendar Year Generator', icon: CalendarCheck2 },
  { to: '/calendar-cms/import-export', label: 'Import / Export', icon: FileSpreadsheet },
  { to: '/calendar-cms/settings', label: 'Calendar Settings', icon: Settings },
  { to: '/calendar-cms/audit', label: 'Audit & Change History', icon: History },
];

const ASTROLOGER_MANAGEMENT_SUBMENU = [
  { to: '/astrologer-marketplace/verification', label: 'Verification Management', icon: UserCheck },
  { to: '/astrologer-marketplace/plans', label: 'Plan Management', icon: Crown },
  { to: '/astrologer-marketplace/placements', label: 'Placement Management', icon: Layers },
  { to: '/astrologer-marketplace/subscriptions', label: 'Subscription Management', icon: CreditCard },
  { to: '/astrologer-marketplace/profiles', label: 'Astrologer Profiles', icon: Sliders },
  { to: '/astrologer-marketplace/settings', label: 'Marketplace Settings', icon: Settings },
  { to: '/astrologer-marketplace/reports', label: 'Revenue & Reports', icon: BarChart3 },
];

const AD_MANAGEMENT_SUBMENU = [
  { to: '/advertisement/overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/advertisement/adsense', label: 'Google AdSense', icon: Globe },
  { to: '/advertisement/admob', label: 'Google AdMob', icon: Smartphone },
  { to: '/advertisement/placements', label: 'Ad Placement Management', icon: LayoutGrid },
  { to: '/advertisement/privacy', label: 'Privacy & Consent', icon: ShieldCheck },
  { to: '/advertisement/ads-txt', label: 'Ads.txt Management', icon: FileCode2 },
  { to: '/advertisement/reports', label: 'Advertisement Reports', icon: BarChart3 },
];

const ANALYTICS_REPORTS_SUBMENU = [
  { to: '/analytics/live-overview', label: 'Live Overview', icon: Activity },
  { to: '/analytics/live-visitors', label: 'Live Visitors', icon: Radio },
  { to: '/analytics/traffic-pages', label: 'Traffic & Page Reports', icon: TrendingUp },
  { to: '/analytics/website-vs-app', label: 'Website vs Android App', icon: Smartphone },
  { to: '/analytics/devices', label: 'Device Reports', icon: MonitorSmartphone },
  { to: '/analytics/locations', label: 'Location Reports', icon: MapPin },
  { to: '/analytics/hourly-daily', label: 'Hourly & Daily Reports', icon: Clock },
  { to: '/analytics/settings', label: 'Analytics Settings', icon: Settings },
];

const MITHRA_ADS_MANAGER_SUBMENU = [
  { to: '/mithra-ads/overview', label: 'Ads Overview', icon: LayoutDashboard },
  { to: '/mithra-ads/advertisers', label: 'Advertisers', icon: Building2 },
  { to: '/mithra-ads/campaigns', label: 'Advertisements / Campaigns', icon: Megaphone },
  { to: '/mithra-ads/banners', label: 'Banner Library', icon: ImageIcon },
  { to: '/mithra-ads/placements', label: 'Ad Placement Management', icon: LayoutGrid },
  { to: '/mithra-ads/targeting', label: 'Location & Audience Targeting', icon: MapPin },
  { to: '/mithra-ads/clicks-leads', label: 'Clicks & Leads', icon: MousePointerClick },
  { to: '/mithra-ads/reports', label: 'Ad Reports', icon: BarChart3 },
  { to: '/mithra-ads/permissions', label: 'Staff Permissions', icon: Shield },
  { to: '/mithra-ads/settings', label: 'Ad Settings', icon: Settings },
];

export function AdminShell() {
  const {
    isAdminLoggedIn,
    adminLogin,
    adminLogout,
    staffUsers,
    roles,
    currentStaffId,
    setCurrentStaffId,
    hasPermission,
    hydrateFromBackend,
    toast,
    clearToast,
  } = useAdminStore();

  useEffect(() => {
    void hydrateFromBackend();
    const interval = setInterval(() => void hydrateFromBackend(), 20_000);
    return () => clearInterval(interval);
  }, [hydrateFromBackend]);

  const [mobileMenu, setMobileMenu] = useState(false);
  const [calendarCmsMenuOpen, setCalendarCmsMenuOpen] = useState(true);
  const [astrologerMenuOpen, setAstrologerMenuOpen] = useState(true);
  const [adMenuOpen, setAdMenuOpen] = useState(true);
  const [mithraAdsMenuOpen, setMithraAdsMenuOpen] = useState(true);
  const [analyticsMenuOpen, setAnalyticsMenuOpen] = useState(true);
  const [loginEmail, setLoginEmail] = useState('founder@mithradigital.demo');
  const [fbEmail, setFbEmail] = useState('');
  const [fbPassword, setFbPassword] = useState('');
  const [fbLoading, setFbLoading] = useState(false);
  const [fbError, setFbError] = useState<string | null>(null);
  const [liveStaffProfile, setLiveStaffProfile] = useState<{
    name: string;
    email: string;
    roleName: string;
  } | null>(() => {
    try {
      const raw = sessionStorage.getItem('vaishyu_admin_profile_v1');
      return raw ? (JSON.parse(raw) as { name: string; email: string; roleName: string }) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(clearToast, 3500);
    return () => clearTimeout(t);
  }, [toast, clearToast]);

  const currentStaff = staffUsers.find((u) => u.id === currentStaffId) ?? staffUsers[0];
  const currentRole = roles.find((r) => r.id === currentStaff.roleId);

  const isProdHost =
    typeof window !== 'undefined' && Boolean(window.location?.hostname?.endsWith('vaishyutamilcalendar.in'));
  const fbReady = isAdminFirebaseConfigured();
  const hasProdToken = !isProdHost || Boolean(getStoredStaffToken());

  const handleProdFirebaseLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbEmail.trim() || !fbPassword) {
      setFbError('Please enter your Admin email and password.');
      return;
    }
    setFbLoading(true);
    setFbError(null);
    try {
      const { idToken, staffProfile } = await signInStaffWithFirebase(fbEmail.trim(), fbPassword);
      setStoredStaffToken(idToken);
      const profile = {
        name: String(staffProfile.name ?? fbEmail.trim()),
        email: String(staffProfile.email ?? fbEmail.trim()),
        roleName: String(staffProfile.roleName ?? 'Super Admin'),
      };
      setLiveStaffProfile(profile);
      try {
        sessionStorage.setItem('vaishyu_admin_profile_v1', JSON.stringify(profile));
      } catch {
        // Ignore storage restrictions
      }
      adminLogin(profile.email);
    } catch (err) {
      setFbError(err instanceof Error ? err.message : 'Firebase Admin sign-in failed.');
    } finally {
      setFbLoading(false);
    }
  };

  const handleLogout = () => {
    setStoredStaffToken(null);
    setLiveStaffProfile(null);
    try {
      sessionStorage.removeItem('vaishyu_admin_profile_v1');
    } catch {
      // Ignore
    }
    void signOutAdminFirebase();
    adminLogout();
  };

  if (!isAdminLoggedIn || !hasProdToken) {
    return (
      <div className="min-h-screen bg-[#08241B] flex flex-col">
        {!isProdHost && <DemoDataRibbon lang="en" />}
        <div className="flex flex-1 items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#C59B27]/50 bg-[#FDFBF4] p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <img
                src="/assets/brand-logo.png"
                alt="Vaishyu Tamil Calendar"
                className="h-11 w-11 rounded-xl border border-[#C59B27]/80 bg-[#0A311F] object-cover shadow-xs"
              />
              <div>
                <h1 className="font-serif text-lg font-bold text-[#0F3D2E]">Vaishyu Admin Panel</h1>
                <p className="text-xs text-[#5C665E]">Vaishyu Tamil Calendar · Role-Based Access Control</p>
              </div>
            </div>

            {isProdHost ? (
              <form onSubmit={(e) => void handleProdFirebaseLogin(e)} className="space-y-3 text-xs">
                {!fbReady && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-900">
                    <b>Firebase Admin Auth Setup Needed:</b> Rebuild Admin Panel with{' '}
                    <code>VITE_FIREBASE_API_KEY</code> and <code>VITE_FIREBASE_APP_ID</code> so real
                    Staff ID tokens are issued.
                  </div>
                )}
                {fbError && (
                  <div className="rounded-xl border border-red-300 bg-red-50 p-3 font-semibold text-red-900">
                    {fbError}
                  </div>
                )}
                <div>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">Admin Email</label>
                  <input
                    type="email"
                    required
                    value={fbEmail}
                    onChange={(e) => setFbEmail(e.target.value)}
                    placeholder="admin@vaishyutamilcalendar.in"
                    className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">Password</label>
                  <input
                    type="password"
                    required
                    value={fbPassword}
                    onChange={(e) => setFbPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2.5 text-sm"
                  />
                </div>
                <MithraButton
                  type="submit"
                  variant="primary"
                  size="lg"
                  className="w-full"
                  disabled={fbLoading || !fbReady}
                >
                  <Lock className="h-4 w-4" />
                  {fbLoading ? 'Signing in...' : 'Sign In with Firebase Auth'}
                </MithraButton>
              </form>
            ) : (
              <>
                <div className="space-y-2 text-xs">
                  <label className="block font-semibold text-[#0F3D2E]">Select Demo Staff Account</label>
                  <select
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2.5 text-sm"
                  >
                    {staffUsers.map((st) => (
                      <option key={st.id} value={st.email}>
                        {st.name} ({st.email})
                      </option>
                    ))}
                  </select>
                </div>
                <MithraButton variant="primary" size="lg" className="w-full" onClick={() => adminLogin(loginEmail)}>
                  <Lock className="h-4 w-4" /> Sign In to Admin Panel
                </MithraButton>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#08241B] text-[#FDFBF4]">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
        <div className="flex items-center gap-2.5">
          <img
            src="/assets/brand-logo.png"
            alt="Vaishyu Tamil Calendar"
            className="h-9 w-9 shrink-0 rounded-xl border border-[#E5C76B]/80 bg-[#0A311F] object-cover shadow-xs"
          />
          <div>
            <div className="font-serif text-sm font-bold text-white">Vaishyu Admin</div>
            <div className="text-[10px] text-[#E5C76B]">admin.vaishyutamilcalendar.in</div>
          </div>
        </div>
        <button type="button" onClick={() => setMobileMenu(false)} className="lg:hidden text-white/70">
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {ADMIN_NAV.map((group) => (
          <div key={group.group}>
            <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#E5C76B]/80">
              {group.group}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const allowed = hasPermission(item.key, 'view');
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenu(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium transition ${
                        isActive
                          ? 'bg-[#C59B27] font-bold text-[#08241B]'
                          : allowed
                            ? 'text-[#E6F2ED]/90 hover:bg-white/10'
                            : 'text-white/35 hover:bg-white/5'
                      }`
                    }
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {!allowed && <Lock className="h-3 w-3 shrink-0 opacity-70" />}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}

        {/* Dedicated Enterprise Calendar & TN Holiday CMS Menu (14 Submenus) */}
        <div>
          <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#E5C76B]/80">
            Festivals & TN Govt Holidays
          </div>
          <button
            type="button"
            onClick={() => setCalendarCmsMenuOpen((v) => !v)}
            className="flex w-full items-center justify-between rounded-xl bg-white/5 px-2.5 py-2 text-xs font-bold text-[#FBF3DC] transition hover:bg-white/10"
          >
            <span className="flex items-center gap-2 truncate">
              <Landmark className="h-3.5 w-3.5 shrink-0 text-[#E5C76B]" />
              <span className="truncate">Calendar Management</span>
            </span>
            {calendarCmsMenuOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>

          {calendarCmsMenuOpen && (
            <div className="mt-1 space-y-0.5 pl-3 border-l border-[#C59B27]/30 ml-3">
              {CALENDAR_FESTIVALS_CMS_SUBMENU.map((sub) => {
                const SubIcon = sub.icon;
                const allowed =
                  hasPermission('calendar', 'view') || hasPermission('vratham_festivals', 'view');
                return (
                  <NavLink
                    key={sub.to}
                    to={sub.to}
                    onClick={() => setMobileMenu(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition ${
                        isActive
                          ? 'bg-[#C59B27] font-bold text-[#08241B]'
                          : allowed
                            ? 'text-[#E6F2ED]/90 hover:bg-white/10'
                            : 'text-white/35 hover:bg-white/5'
                      }`
                    }
                  >
                    <span className="flex items-center gap-2 truncate">
                      <SubIcon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{sub.label}</span>
                    </span>
                    {!allowed && <Lock className="h-3 w-3 shrink-0 opacity-70" />}
                  </NavLink>
                );
              })}
            </div>
          )}
        </div>

        {/* Dedicated Enterprise Astrologer Management Main Menu (7 Submenus) */}
        <div>
          <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#E5C76B]/80">
            Astrologer Marketplace
          </div>
          <button
            type="button"
            onClick={() => setAstrologerMenuOpen((v) => !v)}
            className="flex w-full items-center justify-between rounded-xl bg-white/5 px-2.5 py-2 text-xs font-bold text-[#FBF3DC] transition hover:bg-white/10"
          >
            <span className="flex items-center gap-2 truncate">
              <UserCheck className="h-3.5 w-3.5 shrink-0 text-[#E5C76B]" />
              <span className="truncate">Astrologer Management</span>
            </span>
            {astrologerMenuOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>

          {astrologerMenuOpen && (
            <div className="mt-1 space-y-0.5 pl-3 border-l border-[#C59B27]/30 ml-3">
              {ASTROLOGER_MANAGEMENT_SUBMENU.map((sub) => {
                const SubIcon = sub.icon;
                const allowed = hasPermission('astrologers', 'view');
                return (
                  <NavLink
                    key={sub.to}
                    to={sub.to}
                    onClick={() => setMobileMenu(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition ${
                        isActive
                          ? 'bg-[#C59B27] font-bold text-[#08241B]'
                          : allowed
                            ? 'text-[#E6F2ED]/90 hover:bg-white/10'
                            : 'text-white/35 hover:bg-white/5'
                      }`
                    }
                  >
                    <span className="flex items-center gap-2 truncate">
                      <SubIcon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{sub.label}</span>
                    </span>
                    {!allowed && <Lock className="h-3 w-3 shrink-0 opacity-70" />}
                  </NavLink>
                );
              })}
            </div>
          )}
        </div>

        {/* Dedicated VAISHYU ADS MANAGER Main Menu (Own Local Business Platform — 10 Submenus) */}
        <div>
          <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#E5C76B]/80">
            First-Party Local Business Ads
          </div>
          <button
            type="button"
            onClick={() => setMithraAdsMenuOpen((v) => !v)}
            className="flex w-full items-center justify-between rounded-xl bg-white/5 px-2.5 py-2 text-xs font-bold text-[#FBF3DC] transition hover:bg-white/10"
          >
            <span className="flex items-center gap-2 truncate">
              <Store className="h-3.5 w-3.5 shrink-0 text-[#E5C76B]" />
              <span className="truncate">VAISHYU ADS MANAGER</span>
            </span>
            {mithraAdsMenuOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>

          {mithraAdsMenuOpen && (
            <div className="mt-1 space-y-0.5 pl-3 border-l border-[#C59B27]/30 ml-3">
              {MITHRA_ADS_MANAGER_SUBMENU.map((sub) => {
                const SubIcon = sub.icon;
                const allowed = useAdminStore.getState().hasMithraAdsPerm('view_dashboard');
                return (
                  <NavLink
                    key={sub.to}
                    to={sub.to}
                    onClick={() => setMobileMenu(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition ${
                        isActive
                          ? 'bg-[#C59B27] font-bold text-[#08241B]'
                          : allowed
                            ? 'text-[#E6F2ED]/90 hover:bg-white/10'
                            : 'text-white/35 hover:bg-white/5'
                      }`
                    }
                  >
                    <span className="flex items-center gap-2 truncate">
                      <SubIcon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{sub.label}</span>
                    </span>
                    {!allowed && <Lock className="h-3 w-3 shrink-0 opacity-70" />}
                  </NavLink>
                );
              })}
            </div>
          )}
        </div>

        {/* Dedicated Advertisement Management Main Menu (7 Submenu Pages) */}
        <div>
          <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#E5C76B]/80">
            Monetization & Ad Networks
          </div>
          <button
            type="button"
            onClick={() => setAdMenuOpen((v) => !v)}
            className="flex w-full items-center justify-between rounded-xl bg-white/5 px-2.5 py-2 text-xs font-bold text-[#FBF3DC] transition hover:bg-white/10"
          >
            <span className="flex items-center gap-2 truncate">
              <Megaphone className="h-3.5 w-3.5 shrink-0 text-[#E5C76B]" />
              <span className="truncate">Advertisement Management</span>
            </span>
            {adMenuOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>

          {adMenuOpen && (
            <div className="mt-1 space-y-0.5 pl-3 border-l border-[#C59B27]/30 ml-3">
              {AD_MANAGEMENT_SUBMENU.map((sub) => {
                const SubIcon = sub.icon;
                const allowed = hasPermission('ad_management', 'view');
                return (
                  <NavLink
                    key={sub.to}
                    to={sub.to}
                    onClick={() => setMobileMenu(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition ${
                        isActive
                          ? 'bg-[#C59B27] font-bold text-[#08241B]'
                          : allowed
                            ? 'text-[#E6F2ED]/90 hover:bg-white/10'
                            : 'text-white/35 hover:bg-white/5'
                      }`
                    }
                  >
                    <span className="flex items-center gap-2 truncate">
                      <SubIcon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{sub.label}</span>
                    </span>
                    {!allowed && <Lock className="h-3 w-3 shrink-0 opacity-70" />}
                  </NavLink>
                );
              })}
            </div>
          )}
        </div>

        {/* Dedicated Analytics & Reports Main Menu (7 Submenu Pages) */}
        <div>
          <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#E5C76B]/80">
            Live Traffic & Telemetry
          </div>
          <button
            type="button"
            onClick={() => setAnalyticsMenuOpen((v) => !v)}
            className="flex w-full items-center justify-between rounded-xl bg-white/5 px-2.5 py-2 text-xs font-bold text-[#FBF3DC] transition hover:bg-white/10"
          >
            <span className="flex items-center gap-2 truncate">
              <Activity className="h-3.5 w-3.5 shrink-0 text-[#4ADE80]" />
              <span className="truncate">Analytics & Reports</span>
            </span>
            {analyticsMenuOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>

          {analyticsMenuOpen && (
            <div className="mt-1 space-y-0.5 pl-3 border-l border-[#C59B27]/30 ml-3">
              {ANALYTICS_REPORTS_SUBMENU.map((sub) => {
                const SubIcon = sub.icon;
                const allowed = hasPermission('analytics_reports', 'view');
                return (
                  <NavLink
                    key={sub.to}
                    to={sub.to}
                    onClick={() => setMobileMenu(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition ${
                        isActive
                          ? 'bg-[#C59B27] font-bold text-[#08241B]'
                          : allowed
                            ? 'text-[#E6F2ED]/90 hover:bg-white/10'
                            : 'text-white/35 hover:bg-white/5'
                      }`
                    }
                  >
                    <span className="flex items-center gap-2 truncate">
                      <SubIcon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{sub.label}</span>
                    </span>
                    {!allowed && <Lock className="h-3 w-3 shrink-0 opacity-70" />}
                  </NavLink>
                );
              })}
            </div>
          )}
        </div>
      </nav>

      <div className="border-t border-white/10 p-3 text-xs">
        <a
          href={isProdHost ? 'https://vaishyutamilcalendar.in' : 'http://localhost:5173'}
          target="_blank"
          rel="noreferrer"
          className="mb-2 block rounded-lg border border-[#C59B27]/40 bg-white/5 px-3 py-1.5 text-center text-[11px] font-semibold text-[#E5C76B] hover:bg-white/10"
        >
          {isProdHost ? 'Open Public Website ↗' : 'Open Public User App (5173) ↗'}
        </a>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-white/10 py-1.5 text-[11px] font-semibold text-white/90 hover:bg-white/20"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FDFBF4] flex flex-col">
      {!isProdHost && <DemoDataRibbon lang="en" compact />}

      <div className="flex flex-1 min-h-0">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-64 shrink-0 border-r border-[#C59B27]/30">
          <div className="sticky top-0 h-screen overflow-hidden">{sidebarContent}</div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenu && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="w-64 shadow-2xl">{sidebarContent}</div>
            <div className="flex-1 bg-black/50" onClick={() => setMobileMenu(false)} />
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Top Bar */}
          <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DEC8] bg-white/95 px-4 py-2.5 backdrop-blur-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileMenu(true)}
                className="rounded-lg border border-[#E6DEC8] p-1.5 text-[#0F3D2E] lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              {isProdHost ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0F3D2E]/20 bg-[#0F3D2E] px-2.5 py-0.5 text-[10.5px] font-bold tracking-wide text-[#F6DC84]">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  LIVE
                </span>
              ) : (
                <DemoBadge lang="en" />
              )}
              <span className="hidden sm:inline text-xs font-semibold text-[#5C665E]">
                Active Role:{' '}
                <b className="text-[#0F3D2E]">
                  {isProdHost ? (liveStaffProfile?.roleName ?? 'Super Admin') : currentRole?.name}
                </b>
              </span>
            </div>

            {!isProdHost ? (
              <div className="flex items-center gap-2 text-xs">
                <span className="hidden md:inline text-[#5C665E]">Test RBAC Role:</span>
                <select
                  value={currentStaffId}
                  onChange={(e) => setCurrentStaffId(e.target.value)}
                  className="rounded-xl border border-[#C59B27]/60 bg-[#FDFBF4] px-2.5 py-1.5 text-xs font-bold text-[#0F3D2E]"
                  aria-label="Switch Staff RBAC Persona"
                >
                  {staffUsers.map((st) => {
                    const r = roles.find((rl) => rl.id === st.roleId);
                    return (
                      <option key={st.id} value={st.id}>
                        {st.name} — {r?.name}
                      </option>
                    );
                  })}
                </select>
              </div>
            ) : (
              <div className="text-[11px] font-semibold text-[#5C665E]">
                {liveStaffProfile?.name ?? 'Admin'} ({liveStaffProfile?.email ?? ''}) ·{' '}
                <span className="text-[#0F3D2E]">api.vaishyutamilcalendar.in</span>
              </div>
            )}
          </header>

          <main className="flex-1 p-4 sm:p-6">
            <Outlet />
          </main>
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-[#C59B27] bg-[#0F3D2E] px-4 py-3 text-xs font-semibold text-[#FDFBF4] shadow-xl">
          <CheckCircle2 className="h-4 w-4 text-[#E5C76B]" />
          <span>{toast}</span>
          <button type="button" onClick={clearToast} className="ml-1 opacity-70 hover:opacity-100">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
