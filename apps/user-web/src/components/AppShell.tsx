import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  Compass,
  Globe,
  Home,
  LayoutGrid,
  MapPin,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import {
  isAndroidNativeRuntime,
  LOCATIONS,
  NAKSHATRAS,
  RASIS,
  t,
  UI_LABELS,
} from '@mithra/shared-utils';
import {
  BottomSheet,
  DemoBadge,
  MithraBrandEmblem,
  MithraButton,
} from '@mithra/ui';
import type { RasiCode } from '@mithra/types';
import { useUserStore } from '../store/useUserStore';
import { AdSenseLoader, AdSensePlacement, MithraLocalAdSlot } from './ads';
import { AnalyticsTracker } from './analytics/AnalyticsTracker';
import { LocationPickerSheet } from './LocationPickerSheet';

// STRICTLY 5 PRIMARY BOTTOM NAVIGATION ITEMS:
// 1. முகப்பு  2. காலண்டர்  3. பஞ்சாங்கம்  4. ராசிபலன்  5. மேலும்
const PRIMARY_NAV = [
  { to: '/', key: 'home' as const, icon: Home },
  { to: '/calendar', key: 'calendar' as const, icon: CalendarDays },
  { to: '/panchangam', key: 'panchangam' as const, icon: Compass },
  { to: '/horoscope', key: 'horoscope' as const, icon: Sparkles },
  { to: '/more', key: 'more' as const, icon: LayoutGrid },
];

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const isAndroid = isAndroidNativeRuntime();

  const {
    lang,
    fontScale,
    setLang,
    locationId,
    selectedLocation,
    setSelectedLocation,
    isAuthenticated,
    user,
    authModalOpen,
    setAuthModalOpen,
    locationModalOpen,
    setLocationModalOpen,
    notificationsOpen,
    setNotificationsOpen,
    notifications,
    markNotificationRead,
    mockLogin,
    syncFromBackend,
    showToast,
    toast,
    clearToast,
  } = useUserStore();
  const unreadNotifCount = notifications.filter((n) => !n.read).length;

  // Live Shared Backend Sync: pulls Admin updates (Astrologers, Panchangam, Rasi Palan, Calendar)
  useEffect(() => {
    void syncFromBackend();
    const onFocus = () => void syncFromBackend();
    window.addEventListener('focus', onFocus);
    const interval = setInterval(() => void syncFromBackend(), 15_000);
    return () => {
      window.removeEventListener('focus', onFocus);
      clearInterval(interval);
    };
  }, [syncFromBackend]);

  // Apply user-selected font scale globally for Tamil readability
  useEffect(() => {
    document.documentElement.style.fontSize = fontScale === 'large' ? '17.5px' : '16px';
  }, [fontScale]);

  const currentLoc = selectedLocation ?? LOCATIONS.find((l) => l.id === locationId) ?? LOCATIONS[0];
  const [langSheetOpen, setLangSheetOpen] = useState(false);

  // Smooth branded cold-launch Splash Screen (shows exact Mithra logo once per launch)
  const [splashVisible, setSplashVisible] = useState(() => {
    try {
      return sessionStorage.getItem('mithra_splash_shown') !== '1';
    } catch {
      return false;
    }
  });
  const [splashFading, setSplashFading] = useState(false);

  useEffect(() => {
    if (!splashVisible) return;
    try {
      sessionStorage.setItem('mithra_splash_shown', '1');
    } catch {
      // Safe no-op
    }
    const fadeTimer = setTimeout(() => setSplashFading(true), 1050);
    const hideTimer = setTimeout(() => setSplashVisible(false), 1450);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, [splashVisible]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(clearToast, 3200);
    return () => clearTimeout(timer);
  }, [toast, clearToast]);

  // Scroll to top smoothly on route transition
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname]);

  // Capacitor Android Hardware Back Button Handling (progressive enhancement; no-op on web)
  useEffect(() => {
    let handle: { remove?: () => Promise<void> | void } | null = null;
    try {
      const cap = (
        window as unknown as {
          Capacitor?: {
            isNativePlatform?: () => boolean;
            Plugins?: {
              App?: {
                addListener?: (
                  event: 'backButton',
                  cb: (ev: { canGoBack: boolean }) => void
                ) => Promise<{ remove: () => Promise<void> }> | { remove: () => void };
                exitApp?: () => void;
              };
            };
          };
        }
      ).Capacitor;
      if (cap?.isNativePlatform?.() && cap.Plugins?.App?.addListener) {
        const res = cap.Plugins.App.addListener('backButton', ({ canGoBack }) => {
          if (location.pathname !== '/' && canGoBack) {
            navigate(-1);
          } else if (location.pathname !== '/') {
            navigate('/');
          } else {
            cap.Plugins?.App?.exitApp?.();
          }
        });
        if (res && typeof (res as Promise<{ remove: () => Promise<void> }>).then === 'function') {
          void (res as Promise<{ remove: () => Promise<void> }>).then((h) => {
            handle = h;
          });
        } else if (res) {
          handle = res as { remove: () => void };
        }
      }
    } catch {
      // Safe no-op on desktop browsers
    }
    return () => {
      if (handle?.remove) void handle.remove();
    };
  }, [location.pathname, navigate]);

  // Mock OTP login state (Name + Mobile + OTP required; Rasi/Nakshatra/DOB/Location optional)
  const [otpStep, setOtpStep] = useState<'phone' | 'verify'>('phone');
  const [loginName, setLoginName] = useState(user.name || '');
  const [loginMobile, setLoginMobile] = useState(user.mobile || '9842211001');
  const [loginOtp, setLoginOtp] = useState('123456');
  const [optRasi, setOptRasi] = useState<string>(user.rasiCode ? String(user.rasiCode) : '');
  const [optNak, setOptNak] = useState<string>(user.nakshatraCode ? String(user.nakshatraCode) : '');
  const [optDob, setOptDob] = useState<string>(user.dob || '');
  const [optLoc, setOptLoc] = useState<string>(locationId);

  const handleMockAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (otpStep === 'phone') {
      if (!loginName.trim() || !/^[6-9]\d{9}$/.test(loginMobile)) return;
      setOtpStep('verify');
      return;
    }
    if (loginOtp !== '123456') return;
    mockLogin({
      name: loginName.trim(),
      mobile: loginMobile,
      rasiCode: optRasi ? (Number(optRasi) as RasiCode) : undefined,
      nakshatraCode: optNak ? Number(optNak) : undefined,
      dob: optDob || undefined,
      locationId: optLoc,
    });
    setOtpStep('phone');
  };

  const isNavActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  // Show clean distraction-free auth chrome (hide app nav/bottom bar) while signed out on auth pages
  const isAuthScreen =
    !isAuthenticated &&
    (location.pathname === '/login' ||
      location.pathname === '/register' ||
      location.pathname === '/verify-otp' ||
      location.pathname === '/recovery');

  return (
    <div
      className={`min-h-screen overflow-x-clip bg-[#FAF7F0] text-[#15241E] ${
        isAuthScreen ? 'pb-6' : 'pb-[calc(76px+env(safe-area-inset-bottom))] lg:pb-0'
      }`}
    >
      {/* Cold-Start Branded Splash Screen Overlay (Full-bleed match with Android Native Splash) */}
      {splashVisible && (
        <div
          aria-hidden="true"
          style={{
            backgroundColor: '#063C1A',
          }}
          className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden transition-opacity duration-400 ${
            splashFading ? 'pointer-events-none opacity-0' : 'opacity-100'
          }`}
        >
          <img
            src="/assets/splash-screen.jpg"
            alt="Vaishyu Tamil Calendar"
            className="h-full w-full max-w-[540px] object-cover object-center"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-8 flex flex-col items-center justify-center gap-2 pb-[env(safe-area-inset-bottom)]">
            <div className="flex items-center gap-2.5 rounded-full bg-[#06281C]/70 px-4 py-1.5 backdrop-blur-xs border border-[#E5C76B]/50">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#E5C76B]/30 border-t-[#F6DC84]" />
              <span className="text-xs font-bold tracking-wide text-[#F6DC84]">Loading...</span>
            </div>
          </div>
        </div>
      )}

      <AnalyticsTracker />
      <AdSenseLoader />

      {/* ====================================================================
          ROYAL EMERALD & ANTIQUE GOLD TOP APP BAR (Matches Reference Screens)
         ==================================================================== */}
      <header className="sticky top-0 z-30 border-b-2 border-[#D7AE47] bg-gradient-to-r from-[#06281C] via-[#0B3D2B] to-[#06281C] text-[#FAF7F0] shadow-[0_6px_22px_-6px_rgba(6,40,28,0.55)] pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:px-5 sm:py-2.5">
          {/* Brand Emblem + Full ALL-CAPS English Title (100% Visible, Zero Truncation) */}
          <Link to="/" className="flex min-w-0 items-center gap-2.5 active:opacity-90">
            <MithraBrandEmblem size={40} />
            <div className="min-w-0 leading-none">
              <span className="hidden sm:inline whitespace-nowrap font-serif text-[17px] font-extrabold tracking-wider text-[#F6DC84]">
                VAISHYU TAMIL CALENDAR
              </span>
              <span className="flex flex-col sm:hidden">
                <span className="font-serif text-[14.5px] font-extrabold tracking-wider text-[#F6DC84] leading-[1.12]">
                  VAISHYU
                </span>
                <span className="font-serif text-[10.5px] font-bold tracking-[0.08em] text-[#F3E2AE] leading-[1.2]">
                  TAMIL CALENDAR
                </span>
              </span>
            </div>
          </Link>

          {/* Desktop Center Primary Navigation (Hidden on pre-login auth screens) */}
          {!isAuthScreen && (
            <nav className="hidden lg:flex items-center gap-1 rounded-2xl bg-white/10 p-1">
              {PRIMARY_NAV.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(item.to);
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                      active
                        ? 'bg-[#C59B27] text-[#08241B] shadow-xs'
                        : 'text-[#FAF7F0]/90 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {t(UI_LABELS.nav[item.key], lang)}
                  </NavLink>
                );
              })}
            </nav>
          )}

          {/* Right Compact Circular Native Action Cluster */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            {!isAuthScreen && (
              <button
                type="button"
                onClick={() => setLocationModalOpen(true)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#C59B27]/55 bg-white/10 text-[11px] font-semibold text-[#FBF5E4] transition active:scale-95 sm:h-9 sm:w-9 md:w-auto md:gap-1.5 md:px-3"
                aria-label={`${lang === 'ta' ? 'இடத்தைத் தேர்ந்தெடு' : 'Select Location'}: ${t(currentLoc.name, lang)}`}
                title={t(currentLoc.name, lang)}
              >
                <MapPin className="h-4 w-4 shrink-0 text-[#E5C76B]" />
                <span className="hidden md:inline max-w-[110px] truncate">
                  {t(currentLoc.name, lang)}
                </span>
              </button>
            )}

            {/* Language Switcher -> Opens Native Bottom Sheet */}
            <button
              type="button"
              onClick={() => setLangSheetOpen(true)}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#C59B27]/55 bg-white/10 text-[11px] font-bold text-[#FBF5E4] transition active:scale-95 sm:h-9 sm:w-9"
              aria-label={lang === 'ta' ? 'மொழி மாற்று' : 'Switch Language'}
              title={lang === 'ta' ? 'தமிழ் / English' : 'English / தமிழ்'}
            >
              <Globe className="h-4 w-4 text-[#E5C76B]" />
            </button>

            {!isAuthScreen && (
              <>
                {/* Notifications Bell */}
                <button
                  type="button"
                  onClick={() => setNotificationsOpen(true)}
                  className="relative flex h-8 w-8 items-center justify-center rounded-full border border-[#C59B27]/55 bg-white/10 text-[#FBF5E4] transition active:scale-95 sm:h-9 sm:w-9"
                  aria-label={lang === 'ta' ? 'அறிவிப்புகள்' : 'Notifications'}
                >
                  <Bell className="h-4 w-4" />
                  {unreadNotifCount > 0 && (
                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#C59B27] ring-2 ring-[#0F3D2E]" />
                  )}
                </button>

                {/* Profile / Account Avatar (Accessible on Mobile & Desktop) */}
                {isAuthenticated ? (
                  <Link
                    to="/account"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5C76B] bg-[#C59B27] text-xs font-extrabold text-[#08241B] transition active:scale-95 sm:h-9 sm:w-9"
                    aria-label={lang === 'ta' ? 'எனது கணக்கு' : 'My Account'}
                    title={user.name}
                  >
                    {user.name.slice(0, 1).toUpperCase()}
                  </Link>
                ) : (
                  <Link
                    to="/login"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5C76B] bg-[#C59B27] text-[#08241B] transition active:scale-95 sm:h-9 sm:w-9"
                    aria-label={t(UI_LABELS.common.login, lang)}
                    title={t(UI_LABELS.common.login, lang)}
                  >
                    <User className="h-4 w-4" />
                  </Link>
                )}
              </>
            )}
          </div>
        </div>
      </header>

      {/* ====================================================================
          MAIN CONTENT VIEWPORT (Smooth lightweight page-enter animation)
         ==================================================================== */}
      <main
        key={location.pathname}
        className="mx-auto max-w-7xl px-4 py-4 sm:px-5 sm:py-6 animate-mithra-page"
      >
        <Outlet />

        {/* Non-intrusive Website Footer Ads (Hidden when disabled) */}
        <MithraLocalAdSlot webPlacementKey="mithra_web_footer_banner" className="mt-6" />
        <AdSensePlacement slotKey="web_footer" className="mt-6" />
      </main>

      {/* Clean Website Footer (Hidden inside Android App & Auth Screens) */}
      {!isAndroid && !isAuthScreen && (
        <footer className="hidden lg:block mt-10 border-t border-[#EAE3D2] bg-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5 text-xs text-[#55645C]">
            <div className="flex items-center gap-2.5">
              <MithraBrandEmblem size={28} />
              <div>
                <span className="font-serif font-bold text-[#0F3D2E]">Vaishyu Tamil Calendar</span>
                <span className="mx-2 text-[#D6CCB4]">|</span>
                <span>vaishyutamilcalendar.in · Tamil Nadu</span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 font-medium">
              <Link to="/calendar" className="hover:text-[#0F3D2E]">Tamil Calendar</Link>
              <Link to="/panchangam" className="hover:text-[#0F3D2E]">Panchangam</Link>
              <Link to="/astrologers" className="hover:text-[#0F3D2E]">Astrologers</Link>
              <Link to="/premium" className="hover:text-[#0F3D2E]">Premium</Link>
              <Link to="/account" className="hover:text-[#0F3D2E]">My Account</Link>
              <Link to="/settings" className="hover:text-[#0F3D2E]">Settings</Link>
              <Link to="/reference/privacy" className="hover:text-[#0F3D2E]">Privacy Policy</Link>
              <Link to="/reference/terms" className="hover:text-[#0F3D2E]">Terms</Link>
              <Link to="/reference/refund" className="hover:text-[#0F3D2E]">Refund Policy</Link>
              <Link to="/delete-account" className="text-[#991B1B] hover:underline">Delete Account</Link>
            </div>
          </div>
        </footer>
      )}

      {/* ====================================================================
          ROYAL DARK EMERALD & GOLD 5-TAB ANDROID BOTTOM NAVIGATION BAR
          1. முகப்பு · 2. காலண்டர் · 3. பஞ்சாங்கம் · 4. ராசிபலன் · 5. மேலும்
         ==================================================================== */}
      {!isAuthScreen && (
      <nav
        aria-label="Primary Bottom Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t-2 border-[#D7AE47]/85 bg-gradient-to-r from-[#062419] via-[#093525] to-[#062419] pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_24px_-8px_rgba(6,36,25,0.65)] lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-xl grid-cols-5">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className="flex flex-col items-center justify-center gap-1 px-1 transition active:scale-95"
              >
                <div
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-150 ${
                    active
                      ? 'border border-[#F4DA84]/60 bg-gradient-to-br from-[#F4DA84] to-[#C99A2E] text-[#062419] shadow-[0_2px_10px_rgba(244,218,132,0.35)]'
                      : 'bg-transparent text-[#D6E6DE]'
                  }`}
                >
                  <Icon className="h-[17px] w-[17px]" strokeWidth={active ? 2.4 : 1.9} />
                </div>
                <span
                  className={`truncate max-w-full text-[10.5px] leading-none ${
                    active ? 'font-extrabold text-[#F4DA84]' : 'font-semibold text-[#C9DCD3]'
                  }`}
                >
                  {t(UI_LABELS.nav[item.key], lang)}
                </span>
              </NavLink>
            );
          })}
        </div>
      </nav>
      )}

      {/* ====================================================================
          NATIVE BOTTOM SHEET: ALL-INDIA LOCATION PICKER (36 States/UTs + GPS)
         ==================================================================== */}
      <BottomSheet
        open={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
        title={lang === 'ta' ? 'இடத்தைத் தேர்ந்தெடு (இந்தியா முழுவதும்)' : 'Select Panchangam Location (All-India)'}
        subtitle={
          lang === 'ta'
            ? 'சூரிய உதயம், ராகு காலம் & நல்ல நேரம் உங்கள் ஊருக்கு ஏற்ப துல்லியமாக கணக்கிடப்படும்'
            : 'Sunrise, Sunset, Rahu Kalam & Nalla Neram recalculate for your exact city'
        }
      >
        <LocationPickerSheet
          lang={lang}
          selectedLocation={currentLoc}
          onSelectLocation={(loc) => {
            setSelectedLocation(loc);
            setLocationModalOpen(false);
          }}
          onError={(msg) => showToast(msg)}
        />
      </BottomSheet>

      {/* ====================================================================
          NATIVE BOTTOM SHEET: LANGUAGE PICKER
         ==================================================================== */}
      <BottomSheet
        open={langSheetOpen}
        onClose={() => setLangSheetOpen(false)}
        title={lang === 'ta' ? 'மொழி அமைப்பு' : 'Select Language'}
        subtitle={lang === 'ta' ? 'தமிழ் (முதன்மை) அல்லது ஆங்கிலம்' : 'Choose Tamil (Primary) or English'}
      >
        <div className="space-y-2.5">
          {(
            [
              ['ta', 'தமிழ் (Tamil)', 'பாரம்பரிய தமிழ் பஞ்சாங்கம் & ராசி பலன்'],
              ['en', 'English', 'English labels with Tamil calendar mapping'],
            ] as const
          ).map(([code, titleTxt, subTxt]) => {
            const active = lang === code;
            return (
              <button
                key={code}
                type="button"
                onClick={() => {
                  setLang(code);
                  setLangSheetOpen(false);
                }}
                className={`flex min-h-[56px] w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition active:scale-[0.99] ${
                  active
                    ? 'border-[#0F3D2E] bg-[#0F3D2E] text-white'
                    : 'border-[#EAE3D2] bg-white text-[#15241E]'
                }`}
              >
                <div>
                  <div className="text-sm font-bold">{titleTxt}</div>
                  <div className={`text-xs ${active ? 'text-[#E5C76B]' : 'text-[#55645C]'}`}>
                    {subTxt}
                  </div>
                </div>
                {active && <Check className="h-4 w-4 text-[#E5C76B]" />}
              </button>
            );
          })}
        </div>
      </BottomSheet>

      {/* ====================================================================
          NATIVE BOTTOM SHEET: NOTIFICATIONS
         ==================================================================== */}
      <BottomSheet
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        title={lang === 'ta' ? 'அறிவிப்புகள்' : 'Notifications & Alerts'}
        subtitle={
          lang === 'ta'
            ? 'பண்டிகை, சந்திராஷ்டமம் & 12:00 AM ராசி பலன்'
            : 'Festivals, Chandrashtamam & Midnight Horoscope alerts'
        }
      >
        <div className="space-y-2.5">
          {notifications.map((n) => (
            <Link
              key={n.id}
              to={n.link}
              onClick={() => {
                markNotificationRead(n.id);
                setNotificationsOpen(false);
              }}
              className={`block rounded-2xl border p-3.5 transition active:scale-[0.99] ${
                !n.read ? 'border-[#D4AF37]/70 bg-[#FFFDF5]' : 'border-[#EAE3D2] bg-white'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-sm font-bold text-[#0F3D2E]">{t(n.title, lang)}</span>
                <span className="shrink-0 text-[11px] font-medium text-[#7C8880]">{n.time}</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#55645C]">{t(n.body, lang)}</p>
            </Link>
          ))}
          <Link
            to="/notifications"
            onClick={() => setNotificationsOpen(false)}
            className="block rounded-xl border border-[#C59B27]/60 bg-[#FBF5E4] py-2.5 text-center text-xs font-extrabold text-[#0F3D2E] transition hover:bg-[#F5E8C2]"
          >
            {lang === 'ta' ? 'அனைத்து அறிவிப்புகள் & அமைப்புகளைக் காண்க →' : 'View All Notifications & Preferences →'}
          </Link>
        </div>
      </BottomSheet>

      {/* ====================================================================
          NATIVE BOTTOM SHEET: MOCK MOBILE OTP LOGIN / REGISTRATION
         ==================================================================== */}
      <BottomSheet
        open={authModalOpen}
        onClose={() => {
          setAuthModalOpen(false);
          setOtpStep('phone');
        }}
        title={lang === 'ta' ? 'கைபேசி OTP உள்நுழைவு' : 'Mobile OTP Sign In'}
        subtitle={
          lang === 'ta'
            ? 'பெயர் மற்றும் கைபேசி எண் மட்டுமே கட்டாயம் — பிறந்த நேரம் விருப்பம்'
            : 'Only Name & Mobile OTP required — Birth details are optional'
        }
      >
        <form onSubmit={handleMockAuthSubmit} className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl border border-[#C59B27]/40 bg-[#FBF5E4] p-3 text-xs text-[#6B500B]">
            <span>
              {lang === 'ta'
                ? 'மாதிரி OTP குறியீடு: 123456'
                : 'Prototype Demo OTP: 123456'}
            </span>
            <DemoBadge lang={lang} />
          </div>

          {otpStep === 'phone' ? (
            <>
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#0F3D2E]">
                    {lang === 'ta' ? 'பெயர் *' : 'Full Name *'}
                  </label>
                  <input
                    required
                    value={loginName}
                    onChange={(e) => setLoginName(e.target.value)}
                    placeholder={lang === 'ta' ? 'உங்கள் பெயர்' : 'Your name'}
                    className="h-12 w-full rounded-2xl border border-[#EAE3D2] bg-white px-4 text-sm outline-none focus:border-[#0F3D2E]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#0F3D2E]">
                    {lang === 'ta' ? 'கைபேசி எண் *' : 'Mobile Number *'}
                  </label>
                  <input
                    required
                    inputMode="numeric"
                    value={loginMobile}
                    onChange={(e) => setLoginMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="9842211001"
                    className="h-12 w-full rounded-2xl border border-[#EAE3D2] bg-white px-4 text-sm tabular-nums outline-none focus:border-[#0F3D2E]"
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-[#EAE3D2] bg-white p-3.5 space-y-3">
                <div className="text-xs font-bold text-[#0F3D2E]">
                  {lang === 'ta' ? 'விருப்ப விவரங்கள் (பின்னர் சேர்க்கலாம்)' : 'Optional Details (Skip anytime)'}
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <select
                    value={optRasi}
                    onChange={(e) => setOptRasi(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#EAE3D2] bg-[#FAF7F0] px-3 text-xs font-medium"
                  >
                    <option value="">{lang === 'ta' ? 'ராசி (விருப்பம்)' : 'Rasi (Optional)'}</option>
                    {RASIS.map((r) => (
                      <option key={r.code} value={r.code}>{t(r.name, lang)}</option>
                    ))}
                  </select>
                  <select
                    value={optNak}
                    onChange={(e) => setOptNak(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#EAE3D2] bg-[#FAF7F0] px-3 text-xs font-medium"
                  >
                    <option value="">{lang === 'ta' ? 'நட்சத்திரம் (விருப்பம்)' : 'Nakshatra (Optional)'}</option>
                    {NAKSHATRAS.map((n) => (
                      <option key={n.code} value={n.code}>{t(n.name, lang)}</option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={optDob}
                    onChange={(e) => setOptDob(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#EAE3D2] bg-[#FAF7F0] px-3 text-xs"
                  />
                  <select
                    value={optLoc}
                    onChange={(e) => setOptLoc(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#EAE3D2] bg-[#FAF7F0] px-3 text-xs font-medium"
                  >
                    {LOCATIONS.map((l) => (
                      <option key={l.id} value={l.id}>{t(l.name, lang)}</option>
                    ))}
                  </select>
                </div>
              </div>

              <MithraButton type="submit" variant="primary" size="lg" className="w-full">
                {lang === 'ta' ? 'OTP பெறுக (மாதிரி)' : 'Send Demo OTP'}
              </MithraButton>
            </>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#EAF3EE] p-3.5 text-xs font-medium text-[#0F3D2E]">
                {lang === 'ta'
                  ? `+91 ${loginMobile} எண்ணிற்கு மாதிரி OTP (123456) தயார்.`
                  : `Enter demo OTP (123456) for +91 ${loginMobile}.`}
              </div>
              <input
                required
                inputMode="numeric"
                value={loginOtp}
                onChange={(e) => setLoginOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="h-14 w-full rounded-2xl border-2 border-[#0F3D2E] bg-white px-4 text-center font-mono text-2xl font-bold tracking-[0.4em]"
              />
              <div className="flex gap-2.5">
                <MithraButton type="button" variant="outline" size="lg" onClick={() => setOtpStep('phone')} className="flex-1">
                  {lang === 'ta' ? 'பின்செல்' : 'Back'}
                </MithraButton>
                <MithraButton type="submit" variant="gold" size="lg" className="flex-1">
                  <ShieldCheck className="h-4 w-4" />
                  {lang === 'ta' ? 'சரிபார்' : 'Verify'}
                </MithraButton>
              </div>
            </div>
          )}
        </form>
      </BottomSheet>

      {/* Native Floating Snackbar Toast */}
      {toast && (
        <div className="fixed bottom-[calc(80px+env(safe-area-inset-bottom))] left-4 right-4 z-50 mx-auto flex max-w-md items-center justify-between gap-2 rounded-2xl border border-[#C59B27]/60 bg-[#08241B] px-4 py-3 text-xs font-semibold text-[#FAF7F0] shadow-2xl lg:bottom-6 lg:left-auto lg:right-6 animate-mithra-sheet">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#E5C76B]" />
            <span>{toast}</span>
          </div>
          <button type="button" onClick={clearToast} className="opacity-70 hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
