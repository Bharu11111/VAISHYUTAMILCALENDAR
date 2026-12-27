import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bell,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  CreditCard,
  Crown,
  FileText,
  Heart,
  HelpCircle,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Phone,
  RefreshCw,
  RotateCcw,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  User,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import {
  DEMO_SYSTEM_SETTINGS,
  LOCATIONS,
  NAKSHATRAS,
  RASIS,
  t,
} from '@mithra/shared-utils';
import {
  DemoBadge,
  MithraBrandEmblem,
  MithraButton,
  MithraCard,
  MithraModal,
  MobilePageHeader,
  PillBadge,
} from '@mithra/ui';
import type { PaymentTransaction, RasiCode } from '@mithra/types';
import { useUserStore } from '../store/useUserStore';

const DEMO_OTP_CODE = '123456';

function sanitizeReturnTo(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/';
  if (raw.startsWith('/login') || raw.startsWith('/register') || raw.startsWith('/verify-otp')) {
    return '/';
  }
  return raw;
}

// ============================================================================
// 1. DEDICATED MOBILE LOGIN PAGE (/login)
// ============================================================================
export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { lang, isAuthenticated, user, setPendingOtpContext, showToast } = useUserStore();

  const returnTo = sanitizeReturnTo(searchParams.get('returnTo'));
  const redirectedFromProtected = Boolean(searchParams.get('returnTo'));

  const [mobile, setMobile] = useState(user.mobile || '9842211001');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      setError(
        lang === 'ta'
          ? 'சரியான 10 இலக்க இந்திய கைபேசி எண்ணை உள்ளிடவும் (6-9 இல் தொடங்க வேண்டும்).'
          : 'Enter a valid 10-digit Indian mobile number starting with 6-9.'
      );
      return;
    }
    setError('');
    setPendingOtpContext({
      mode: 'login',
      name: user.name || 'Mithra User',
      mobile,
      returnTo,
      rasiCode: user.rasiCode,
      nakshatraCode: user.nakshatraCode,
      dob: user.dob,
      locationId: user.locationId,
    });
    showToast(
      lang === 'ta'
        ? `+91 ${mobile} எண்ணிற்கு மாதிரி OTP (123456) தயார்`
        : `Demo OTP (123456) ready for +91 ${mobile}`
    );
    navigate('/verify-otp');
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <MobilePageHeader
        title={lang === 'ta' ? 'கைபேசி OTP உள்நுழைவு' : 'Mobile OTP Sign In'}
        subtitle={
          lang === 'ta'
            ? 'உங்கள் வைஷ்யூ தமிழ் காலண்டர் கணக்கை பாதுகாப்பாக அணுகவும்'
            : 'Sign in securely to your Vaishyu Tamil Calendar account'
        }
        rightAction={<DemoBadge lang={lang} />}
      />

      {isAuthenticated && (
        <MithraCard className="border-[#15803D]/40 bg-[#ECFDF5] p-4 text-xs text-[#065F46]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-bold">
                {lang === 'ta' ? `ஏற்கனவே உள்நுழைந்துள்ளீர்கள்: ${user.name}` : `Already signed in as ${user.name}`}
              </div>
              <div className="mt-0.5">+91 {user.mobile}</div>
            </div>
            <Link to="/account">
              <MithraButton variant="primary" size="sm">
                {lang === 'ta' ? 'எனது கணக்கு' : 'My Account'}
              </MithraButton>
            </Link>
          </div>
        </MithraCard>
      )}

      {redirectedFromProtected && !isAuthenticated && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#C59B27]/60 bg-[#FBF5E4] p-3.5 text-xs text-[#5C4408]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#A67C12]" />
          <div>
            <div className="font-bold">
              {lang === 'ta' ? 'பாதுகாக்கப்பட்ட பக்கம்' : 'Sign In Required'}
            </div>
            <p className="mt-0.5">
              {lang === 'ta'
                ? 'நீங்கள் தேர்ந்தெடுத்த பக்கத்தை அணுக உள்நுழையவும். OTP சரிபார்ப்பிற்குப் பிறகு தானாகவே அந்தப் பக்கத்திற்கு அழைத்துச் செல்லப்படுவீர்கள்.'
                : 'Please sign in to continue. After Demo OTP verification, you will be redirected automatically to your original destination.'}
            </p>
          </div>
        </div>
      )}

      <MithraCard ornate className="space-y-4 p-5">
        <div className="flex flex-col items-center text-center">
          <MithraBrandEmblem size={50} />
          <h2 className="mt-2.5 font-serif text-lg font-extrabold text-[#073623]">
            {lang === 'ta' ? 'வைஷ்யூ தமிழ் காலண்டர்' : 'Vaishyu Tamil Calendar'}
          </h2>
          <p className="mt-0.5 text-xs text-[#5C6B63]">
            {lang === 'ta'
              ? 'மாதிரி முன்னோட்ட பயன்முறை — உண்மையான SMS அனுப்பப்படாது'
              : 'Functional Preview Mode — No live SMS is sent'}
          </p>
        </div>

        <div className="rounded-xl border border-[#D4AF37]/60 bg-[#FDF6E3] px-3.5 py-2.5 text-center text-xs font-bold text-[#6B500B]">
          {lang === 'ta' ? 'மாதிரி OTP குறியீடு: 123456' : 'Preview Demo OTP Code: 123456'}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-mobile-input" className="mb-1.5 block text-xs font-bold text-[#073623]">
              {lang === 'ta' ? 'கைபேசி எண் (10 இலக்கம்) *' : 'Mobile Number (10 digits) *'}
            </label>
            <div className="flex items-center overflow-hidden rounded-2xl border border-[#D9C79E] bg-white focus-within:border-[#073623] focus-within:ring-2 focus-within:ring-[#D4AF37]/30">
              <span className="border-r border-[#EAE3D2] bg-[#FAF7F0] px-3.5 py-3 text-sm font-bold text-[#073623]">
                +91
              </span>
              <input
                id="login-mobile-input"
                type="tel"
                inputMode="numeric"
                required
                value={mobile}
                onChange={(e) => {
                  setMobile(e.target.value.replace(/\D/g, '').slice(0, 10));
                  setError('');
                }}
                placeholder="9842211001"
                className="h-12 w-full bg-white px-3.5 text-sm font-semibold tabular-nums text-[#073623] outline-none"
              />
            </div>
            {error && <p className="mt-1.5 text-xs font-semibold text-[#B91C1C]">{error}</p>}
          </div>

          <MithraButton type="submit" variant="gold" size="lg" className="w-full">
            <LogIn className="h-4 w-4" />
            {lang === 'ta' ? 'மாதிரி OTP பெறுக' : 'Send Demo OTP'}
          </MithraButton>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE5CA] pt-3.5 text-xs">
          <Link
            to={`/register?returnTo=${encodeURIComponent(returnTo)}`}
            className="font-bold text-[#073623] underline decoration-[#D4AF37] underline-offset-4 hover:text-[#15523E]"
          >
            {lang === 'ta' ? 'புதிய கணக்கு உருவாக்குக' : 'Create New Account'}
          </Link>
          <Link
            to="/recovery"
            className="font-semibold text-[#6B500B] hover:text-[#073623]"
          >
            {lang === 'ta' ? 'கணக்கு மீட்பு?' : 'Account Recovery?'}
          </Link>
        </div>
      </MithraCard>
    </div>
  );
}

// ============================================================================
// 2. DEDICATED REGISTRATION PAGE (/register)
// ============================================================================
export function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { lang, locationId, setPendingOtpContext, showToast } = useUserStore();

  const returnTo = sanitizeReturnTo(searchParams.get('returnTo'));

  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [optRasi, setOptRasi] = useState('');
  const [optNak, setOptNak] = useState('');
  const [optDob, setOptDob] = useState('');
  const [optLoc, setOptLoc] = useState(locationId);
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [error, setError] = useState('');

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError(lang === 'ta' ? 'குறைந்தது 2 எழுத்துகள் கொண்ட பெயரை உள்ளிடவும்.' : 'Enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      setError(lang === 'ta' ? 'சரியான 10 இலக்க கைபேசி எண்ணை உள்ளிடவும்.' : 'Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!acceptedTerms) {
      setError(lang === 'ta' ? 'தொடர விதிமுறைகள் & தனியுரிமைக் கொள்கையை ஏற்கவும்.' : 'Please accept the Terms & Privacy Policy to continue.');
      return;
    }
    setError('');
    setPendingOtpContext({
      mode: 'register',
      name: name.trim(),
      mobile,
      returnTo,
      rasiCode: optRasi ? (Number(optRasi) as RasiCode) : undefined,
      nakshatraCode: optNak ? Number(optNak) : undefined,
      dob: optDob || undefined,
      locationId: optLoc,
    });
    showToast(
      lang === 'ta'
        ? `பதிவு சரிபார்ப்பு: மாதிரி OTP (123456)`
        : `Registration preview: enter Demo OTP (123456)`
    );
    navigate('/verify-otp');
  };

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <MobilePageHeader
        title={lang === 'ta' ? 'புதிய பயனர் பதிவு' : 'Create Mithra Account'}
        subtitle={
          lang === 'ta'
            ? 'பெயர் & கைபேசி எண் மட்டுமே கட்டாயம் · ராசி/நட்சத்திரம் விருப்பம்'
            : 'Only Name & Mobile OTP required · Birth details are optional'
        }
        rightAction={<DemoBadge lang={lang} />}
      />

      <MithraCard ornate className="space-y-4 p-5">
        <form onSubmit={handleRegister} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-bold text-[#073623]">
                {lang === 'ta' ? 'முழுப் பெயர் *' : 'Full Name *'}
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={lang === 'ta' ? 'உ.ம்: கார்த்திக் சுப்பிரமணியன்' : 'e.g. Karthik Subramanian'}
                className="h-11 w-full rounded-xl border border-[#D9C79E] bg-white px-3.5 text-sm outline-none focus:border-[#073623]"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#073623]">
                {lang === 'ta' ? 'கைபேசி எண் *' : 'Mobile Number *'}
              </label>
              <input
                required
                type="tel"
                inputMode="numeric"
                value={mobile}
                onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="9842211001"
                className="h-11 w-full rounded-xl border border-[#D9C79E] bg-white px-3.5 text-sm tabular-nums outline-none focus:border-[#073623]"
              />
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-[#E8DCBD] bg-[#FAF7F0] p-3.5">
            <div className="font-bold text-[#073623]">
              {lang === 'ta' ? 'தனிப்பயன் ஜோதிட விவரங்கள் (விருப்பம் — பின்னர் சேர்க்கலாம்)' : 'Optional Astrology Preferences (Skip anytime)'}
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <select
                value={optRasi}
                onChange={(e) => setOptRasi(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#D9C79E] bg-white px-3 text-xs font-medium"
              >
                <option value="">{lang === 'ta' ? 'ராசி (விருப்பம்)' : 'Rasi (Optional)'}</option>
                {RASIS.map((r) => (
                  <option key={r.code} value={r.code}>{t(r.name, lang)}</option>
                ))}
              </select>
              <select
                value={optNak}
                onChange={(e) => setOptNak(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#D9C79E] bg-white px-3 text-xs font-medium"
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
                className="h-10 w-full rounded-xl border border-[#D9C79E] bg-white px-3 text-xs"
              />
              <select
                value={optLoc}
                onChange={(e) => setOptLoc(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#D9C79E] bg-white px-3 text-xs font-medium"
              >
                {LOCATIONS.map((l) => (
                  <option key={l.id} value={l.id}>{t(l.name, lang)}</option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-[#E8DCBD] bg-white p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#073623]"
            />
            <span className="leading-relaxed text-[#35443C]">
              {lang === 'ta' ? 'நான் மித்ராவின் ' : 'I agree to Mithra’s '}
              <Link to="/reference/terms" className="font-bold text-[#073623] underline">
                {lang === 'ta' ? 'விதிமுறைகள்' : 'Terms'}
              </Link>
              {lang === 'ta' ? ' மற்றும் ' : ' and '}
              <Link to="/reference/privacy" className="font-bold text-[#073623] underline">
                {lang === 'ta' ? 'தனியுரிமைக் கொள்கையை' : 'Privacy Policy'}
              </Link>
              {lang === 'ta' ? ' ஏற்கிறேன்.' : '.'}
            </span>
          </label>

          {error && <p className="text-xs font-semibold text-[#B91C1C]">{error}</p>}

          <MithraButton type="submit" variant="gold" size="lg" className="w-full">
            <UserPlus className="h-4 w-4" />
            {lang === 'ta' ? 'தொடர்ந்து OTP சரிபார்' : 'Continue to Demo OTP'}
          </MithraButton>
        </form>

        <div className="border-t border-[#EFE5CA] pt-3 text-center text-xs text-[#5C6B63]">
          {lang === 'ta' ? 'ஏற்கனவே கணக்கு உள்ளதா? ' : 'Already have an account? '}
          <Link to={`/login?returnTo=${encodeURIComponent(returnTo)}`} className="font-bold text-[#073623] underline">
            {lang === 'ta' ? 'உள்நுழையவும்' : 'Sign In'}
          </Link>
        </div>
      </MithraCard>
    </div>
  );
}

// ============================================================================
// 3. DEDICATED OTP VERIFICATION PAGE (/verify-otp)
// ============================================================================
export function OtpVerifyPage() {
  const navigate = useNavigate();
  const { lang, pendingOtpContext, setPendingOtpContext, mockLogin, showToast } = useUserStore();

  const [otp, setOtp] = useState(DEMO_OTP_CODE);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(30);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  if (!pendingOtpContext) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <MithraCard ornate className="space-y-4 p-6 text-center">
          <KeyRound className="mx-auto h-10 w-10 text-[#C59B27]" />
          <h2 className="font-serif text-lg font-extrabold text-[#073623]">
            {lang === 'ta' ? 'OTP அமர்வு காலாவதியானது' : 'OTP Session Expired'}
          </h2>
          <p className="text-xs text-[#5C6B63]">
            {lang === 'ta'
              ? 'தயவுசெய்து உள்நுழைவுப் பக்கத்தில் உங்கள் கைபேசி எண்ணை மீண்டும் உள்ளிடவும்.'
              : 'Please enter your mobile number again on the Sign In screen to receive a fresh Demo OTP.'}
          </p>
          <Link to="/login">
            <MithraButton variant="gold" className="w-full">
              {lang === 'ta' ? 'உள்நுழைவுக்குச் செல்' : 'Go to Sign In'}
            </MithraButton>
          </Link>
        </MithraCard>
      </div>
    );
  }

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.trim() !== DEMO_OTP_CODE) {
      setError(
        lang === 'ta'
          ? 'தவறான OTP குறியீடு. முன்னோட்ட சோதனைக்கு 123456 என உள்ளிடவும்.'
          : 'Invalid OTP code. For this functional preview, please enter 123456.'
      );
      return;
    }
    const target = pendingOtpContext.returnTo || '/';
    mockLogin({
      name: pendingOtpContext.name,
      mobile: pendingOtpContext.mobile,
      rasiCode: pendingOtpContext.rasiCode,
      nakshatraCode: pendingOtpContext.nakshatraCode,
      dob: pendingOtpContext.dob,
      locationId: pendingOtpContext.locationId,
    });
    setPendingOtpContext(null);
    navigate(target, { replace: true });
  };

  const handleResend = () => {
    if (cooldown > 0) return;
    setCooldown(30);
    setOtp(DEMO_OTP_CODE);
    setError('');
    showToast(
      lang === 'ta'
        ? `+91 ${pendingOtpContext.mobile} எண்ணிற்கு புதிய மாதிரி OTP (123456) அனுப்பப்பட்டது`
        : `Fresh Demo OTP (123456) simulated for +91 ${pendingOtpContext.mobile}`
    );
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <MobilePageHeader
        title={lang === 'ta' ? 'OTP சரிபார்ப்பு' : 'Verify Mobile OTP'}
        subtitle={`+91 ${pendingOtpContext.mobile}`}
        rightAction={<DemoBadge lang={lang} />}
      />

      <MithraCard ornate className="space-y-4 p-5">
        <div className="rounded-2xl border border-[#15803D]/30 bg-[#EAF5EF] p-3.5 text-xs text-[#073623]">
          <div className="font-bold">
            {lang === 'ta'
              ? `+91 ${pendingOtpContext.mobile} எண்ணிற்கு மாதிரி OTP தயார்`
              : `Demo OTP Ready for +91 ${pendingOtpContext.mobile}`}
          </div>
          <p className="mt-1 text-[#35443C]">
            {lang === 'ta'
              ? 'இந்த முன்னோட்டத்தில் 123456 என்ற குறியீட்டைப் பயன்படுத்தவும். சரிபார்ப்பிற்குப் பிறகு உங்கள் இலக்குப் பக்கத்திற்கு அழைத்துச் செல்லப்படுவீர்கள்.'
              : 'Enter 123456 for this Functional Preview. Upon verification you will be redirected automatically.'}
          </p>
        </div>

        <form onSubmit={handleVerify} className="space-y-4">
          <div>
            <label htmlFor="otp-code-input" className="mb-1.5 block text-xs font-bold text-[#073623]">
              {lang === 'ta' ? '6 இலக்க OTP குறியீடு *' : '6-Digit Demo OTP *'}
            </label>
            <input
              id="otp-code-input"
              required
              inputMode="numeric"
              value={otp}
              onChange={(e) => {
                setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                setError('');
              }}
              placeholder="123456"
              className="h-14 w-full rounded-2xl border-2 border-[#073623] bg-white px-4 text-center font-mono text-2xl font-extrabold tracking-[0.45em] text-[#073623] outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
            />
            {error && <p className="mt-1.5 text-xs font-semibold text-[#B91C1C]">{error}</p>}
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-[#5C6B63]">
              {lang === 'ta' ? 'OTP கிடைக்கவில்லையா?' : 'Didn’t receive OTP?'}
            </span>
            <button
              type="button"
              disabled={cooldown > 0}
              onClick={handleResend}
              className={`inline-flex items-center gap-1 font-bold ${
                cooldown > 0 ? 'cursor-not-allowed text-[#8A948D]' : 'text-[#073623] underline'
              }`}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {cooldown > 0
                ? lang === 'ta'
                  ? `மீண்டும் அனுப்ப (${cooldown}வி)`
                  : `Resend in ${cooldown}s`
                : lang === 'ta'
                  ? 'மாதிரி OTP மீண்டும் அனுப்பு'
                  : 'Resend Demo OTP'}
            </button>
          </div>

          <div className="flex gap-2.5">
            <MithraButton type="button" variant="outline" size="lg" onClick={() => navigate('/login')} className="flex-1">
              <ArrowLeft className="h-4 w-4" />
              {lang === 'ta' ? 'பின்செல்' : 'Back'}
            </MithraButton>
            <MithraButton type="submit" variant="gold" size="lg" className="flex-1">
              <ShieldCheck className="h-4 w-4" />
              {lang === 'ta' ? 'சரிபார்' : 'Verify & Continue'}
            </MithraButton>
          </div>
        </form>
      </MithraCard>
    </div>
  );
}

// ============================================================================
// 4. FORGOT / ACCOUNT RECOVERY PAGE (/recovery)
// ============================================================================
export function AccountRecoveryPage() {
  const navigate = useNavigate();
  const { lang, user, setPendingOtpContext, showToast } = useUserStore();
  const [identifier, setIdentifier] = useState(user.mobile || '9842211001');
  const [error, setError] = useState('');

  const handleRecover = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = identifier.replace(/\D/g, '');
    if (digits.length !== 10) {
      setError(
        lang === 'ta'
          ? 'பதிவு செய்யப்பட்ட 10 இலக்க கைபேசி எண்ணை உள்ளிடவும்.'
          : 'Enter your registered 10-digit mobile number to start recovery.'
      );
      return;
    }
    setError('');
    setPendingOtpContext({
      mode: 'recovery',
      name: user.name || 'Mithra User',
      mobile: digits,
      returnTo: '/',
    });
    showToast(
      lang === 'ta'
        ? 'கணக்கு மீட்பு மாதிரி OTP (123456) தயார்'
        : 'Account recovery Demo OTP (123456) ready'
    );
    navigate('/verify-otp');
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <MobilePageHeader
        title={lang === 'ta' ? 'கணக்கு மீட்பு' : 'Account Recovery'}
        subtitle={
          lang === 'ta'
            ? 'கைபேசி எண்ணை மீட்டெடுக்க அல்லது அணுகலை சரிபார்க்க'
            : 'Recover access to your Vaishyu account via Demo OTP'
        }
        rightAction={<DemoBadge lang={lang} />}
      />

      <MithraCard ornate className="space-y-4 p-5 text-xs">
        <p className="leading-relaxed text-[#35443C]">
          {lang === 'ta'
            ? 'வைஷ்யூ தமிழ் காலண்டர் கடவுச்சொல் இல்லாத பாதுகாப்பான கைபேசி OTP முறையைப் பயன்படுத்துகிறது. உங்கள் பதிவு எண் அணுகலில் இல்லையென்றால் கீழே உள்ள வாடிக்கையாளர் உதவி மூலம் எண்ணை மாற்றலாம்.'
            : 'Vaishyu Tamil Calendar uses passwordless Mobile OTP sign-in. Enter your registered mobile number to verify ownership, or contact support if you lost SIM access.'}
        </p>

        <form onSubmit={handleRecover} className="space-y-3">
          <div>
            <label className="mb-1 block font-bold text-[#073623]">
              {lang === 'ta' ? 'பதிவு செய்யப்பட்ட கைபேசி எண் *' : 'Registered Mobile Number *'}
            </label>
            <input
              type="tel"
              inputMode="numeric"
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value.replace(/\D/g, '').slice(0, 10));
                setError('');
              }}
              placeholder="9842211001"
              className="h-11 w-full rounded-xl border border-[#D9C79E] bg-white px-3.5 text-sm tabular-nums outline-none focus:border-[#073623]"
            />
            {error && <p className="mt-1 text-xs font-semibold text-[#B91C1C]">{error}</p>}
          </div>
          <MithraButton type="submit" variant="gold" size="lg" className="w-full">
            {lang === 'ta' ? 'மீட்பு OTP பெறுக (Demo)' : 'Send Recovery Demo OTP'}
          </MithraButton>
        </form>

        <div className="rounded-xl border border-[#E8DCBD] bg-[#FAF7F0] p-3 text-[#4A564E]">
          <b>{lang === 'ta' ? 'பழைய எண் தொலைந்துவிட்டதா?' : 'Lost access to old SIM?'}</b>{' '}
          {lang === 'ta' ? 'எங்கள் உதவி மையத்தைத் தொடர்பு கொள்ளவும்: ' : 'Contact Mithra Support at '}
          <Link to="/reference/support" className="font-bold text-[#073623] underline">
            {DEMO_SYSTEM_SETTINGS.supportEmail}
          </Link>
        </div>
      </MithraCard>
    </div>
  );
}

// ============================================================================
// 5. UPDATE / CHANGE MOBILE NUMBER WITH 2-STEP DEMO OTP (/change-mobile)
// ============================================================================
export function ChangeMobilePage() {
  const navigate = useNavigate();
  const { lang, user, updateMobileNumber } = useUserStore();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [currentOtp, setCurrentOtp] = useState(DEMO_OTP_CODE);
  const [newMobile, setNewMobile] = useState('');
  const [newOtp, setNewOtp] = useState(DEMO_OTP_CODE);
  const [error, setError] = useState('');

  const handleVerifyCurrent = (e: React.FormEvent) => {
    e.preventDefault();
    if (currentOtp !== DEMO_OTP_CODE) {
      setError(lang === 'ta' ? 'தவறான OTP. 123456 என உள்ளிடவும்.' : 'Invalid OTP. Use 123456 in preview.');
      return;
    }
    setError('');
    setStep(2);
  };

  const handleVerifyNew = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[6-9]\d{9}$/.test(newMobile)) {
      setError(lang === 'ta' ? 'சரியான 10 இலக்க புதிய கைபேசி எண்ணை உள்ளிடவும்.' : 'Enter a valid 10-digit new mobile number.');
      return;
    }
    if (newMobile === user.mobile) {
      setError(lang === 'ta' ? 'புதிய எண் பழைய எண்ணிலிருந்து வேறுபட வேண்டும்.' : 'New mobile number must be different from your current number.');
      return;
    }
    if (newOtp !== DEMO_OTP_CODE) {
      setError(lang === 'ta' ? 'புதிய எண்ணின் OTP தவறு. 123456 என உள்ளிடவும்.' : 'Invalid OTP for new number. Enter 123456.');
      return;
    }
    setError('');
    updateMobileNumber(newMobile);
    setStep(3);
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <MobilePageHeader
        title={lang === 'ta' ? 'கைபேசி எண் மாற்றம்' : 'Update Mobile Number'}
        subtitle={
          lang === 'ta'
            ? 'இரு-நிலை OTP சரிபார்ப்பு (மாதிரி முன்னோட்டம்)'
            : '2-Step Verification Flow (Simulated Preview)'
        }
        rightAction={<DemoBadge lang={lang} />}
      />

      <MithraCard ornate className="space-y-4 p-5 text-xs">
        {/* Progress Steps */}
        <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] font-bold">
          {[
            { n: 1, label: lang === 'ta' ? '1. பழைய எண்' : '1. Current' },
            { n: 2, label: lang === 'ta' ? '2. புதிய எண்' : '2. New Number' },
            { n: 3, label: lang === 'ta' ? '3. முடிந்தது' : '3. Updated' },
          ].map((s) => (
            <div
              key={s.n}
              className={`rounded-xl px-2 py-1.5 ${
                step >= s.n ? 'bg-[#073623] text-[#F4DA84]' : 'bg-[#F5EFE0] text-[#6A746D]'
              }`}
            >
              {s.label}
            </div>
          ))}
        </div>

        {step === 1 && (
          <form onSubmit={handleVerifyCurrent} className="space-y-3">
            <div className="rounded-xl border border-[#E8DCBD] bg-[#FAF7F0] p-3">
              <div className="text-[#5C6B63]">{lang === 'ta' ? 'தற்போதைய கைபேசி எண்:' : 'Current Mobile Number:'}</div>
              <div className="mt-0.5 text-sm font-extrabold tabular-nums text-[#073623]">+91 {user.mobile}</div>
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#073623]">
                {lang === 'ta' ? 'தற்போதைய எண்ணின் மாதிரி OTP (123456)' : 'Current Number Demo OTP (123456)'}
              </label>
              <input
                inputMode="numeric"
                value={currentOtp}
                onChange={(e) => {
                  setCurrentOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setError('');
                }}
                className="h-12 w-full rounded-xl border border-[#073623] px-3 text-center font-mono text-lg font-bold tracking-[0.35em]"
              />
            </div>
            {error && <p className="font-semibold text-[#B91C1C]">{error}</p>}
            <MithraButton type="submit" variant="gold" size="lg" className="w-full">
              {lang === 'ta' ? 'தற்போதைய எண்ணை சரிபார்' : 'Verify Current Number'}
            </MithraButton>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleVerifyNew} className="space-y-3">
            <div>
              <label className="mb-1 block font-bold text-[#073623]">
                {lang === 'ta' ? 'புதிய 10 இலக்க கைபேசி எண் *' : 'New 10-Digit Mobile Number *'}
              </label>
              <input
                type="tel"
                inputMode="numeric"
                required
                value={newMobile}
                onChange={(e) => {
                  setNewMobile(e.target.value.replace(/\D/g, '').slice(0, 10));
                  setError('');
                }}
                placeholder="9842299887"
                className="h-11 w-full rounded-xl border border-[#D9C79E] px-3.5 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#073623]">
                {lang === 'ta' ? 'புதிய எண்ணின் மாதிரி OTP (123456)' : 'New Number Demo OTP (123456)'}
              </label>
              <input
                inputMode="numeric"
                value={newOtp}
                onChange={(e) => {
                  setNewOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setError('');
                }}
                className="h-12 w-full rounded-xl border border-[#073623] px-3 text-center font-mono text-lg font-bold tracking-[0.35em]"
              />
            </div>
            {error && <p className="font-semibold text-[#B91C1C]">{error}</p>}
            <div className="flex gap-2">
              <MithraButton type="button" variant="outline" onClick={() => setStep(1)} className="flex-1">
                {lang === 'ta' ? 'பின்செல்' : 'Back'}
              </MithraButton>
              <MithraButton type="submit" variant="gold" className="flex-1">
                {lang === 'ta' ? 'புதிய எண்ணை சேமி' : 'Confirm Update'}
              </MithraButton>
            </div>
          </form>
        )}

        {step === 3 && (
          <div className="space-y-4 py-2 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-[#15803D]" />
            <div>
              <h3 className="font-serif text-base font-extrabold text-[#073623]">
                {lang === 'ta' ? 'கைபேசி எண் வெற்றிகரமாக மாற்றப்பட்டது!' : 'Mobile Number Updated!'}
              </h3>
              <p className="mt-1 text-[#5C6B63]">
                {lang === 'ta'
                  ? `புதிய எண்: +91 ${user.mobile} (மாதிரி அமர்வு)`
                  : `Active number: +91 ${user.mobile} (Preview Session)`}
              </p>
            </div>
            <MithraButton variant="primary" className="w-full" onClick={() => navigate('/account')}>
              {lang === 'ta' ? 'எனது கணக்கிற்குத் திரும்பு' : 'Return to My Account'}
            </MithraButton>
          </div>
        )}
      </MithraCard>
    </div>
  );
}

// ============================================================================
// 6. COMPLETE 7-STEP DELETE ACCOUNT FLOW (/delete-account — SIMULATED PREVIEW)
// ============================================================================
const DELETION_REASONS = [
  { id: 'privacy', ta: 'தனிப்பட்ட தரவு தனியுரிமை காரணம்', en: 'Privacy & personal data concerns' },
  { id: 'not_using', ta: 'தற்போது செயலியை அதிகம் பயன்படுத்துவதில்லை', en: 'No longer using the app frequently' },
  { id: 'new_account', ta: 'வேறொரு கைபேசி எண்ணில் புதிய கணக்கு', en: 'Switching to a different mobile number' },
  { id: 'notifications', ta: 'அதிக அறிவிப்புகள் வருகின்றன', en: 'Receiving too many notifications' },
  { id: 'other', ta: 'மற்ற காரணம்', en: 'Other reason' },
];

export function DeleteAccountPage() {
  const navigate = useNavigate();
  const {
    lang,
    isAuthenticated,
    user,
    deletionRequest,
    submitAccountDeletionRequest,
    cancelAccountDeletionRequest,
    mockLogout,
  } = useUserStore();

  // If a simulated request already exists, start directly on Step 6 (Request Status)
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6 | 7>(deletionRequest ? 6 : 1);
  const [reason, setReason] = useState(DELETION_REASONS[0].id);
  const [notes, setNotes] = useState('');
  const [ackDelete, setAckDelete] = useState(false);
  const [ackRetain, setAckRetain] = useState(false);
  const [confirmWord, setConfirmWord] = useState('');
  const [otp, setOtp] = useState(DEMO_OTP_CODE);
  const [otpError, setOtpError] = useState('');
  const [step3Error, setStep3Error] = useState('');

  useEffect(() => {
    if (deletionRequest && step < 6) {
      setStep(6);
    }
  }, [deletionRequest]);

  // If user is logged out, show clear Google-Play-compliant entry prompting Sign In first
  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-lg space-y-4">
        <MobilePageHeader
          title={lang === 'ta' ? 'கணக்கு நீக்கம் (Delete Account)' : 'Delete Account'}
          subtitle={
            lang === 'ta'
              ? 'தரவு தனியுரிமை & Google Play விதிமுறைகளுக்கு ஏற்ப'
              : 'Mithra Privacy & Google Play Data Deletion Portal'
          }
          rightAction={<DemoBadge lang={lang} />}
        />
        <MithraCard ornate className="space-y-4 p-6 text-center">
          <ShieldAlert className="mx-auto h-11 w-11 text-[#B91C1C]" />
          <h2 className="font-serif text-lg font-extrabold text-[#073623]">
            {lang === 'ta' ? 'கணக்கு உரிமையை உறுதிப்படுத்த உள்நுழையவும்' : 'Sign In to Verify Account Ownership'}
          </h2>
          <p className="text-xs leading-relaxed text-[#5C6B63]">
            {lang === 'ta'
              ? 'உங்கள் கணக்கை நீக்கக் கோரிக்கை அனுப்ப முதலில் உங்கள் கைபேசி OTP மூலம் உள்நுழைய வேண்டும். உள்நுழைந்தவுடன் தானாகவே இந்தப் பக்கத்திற்குத் திரும்புவீர்கள்.'
              : 'To protect your data, please sign in with your registered mobile OTP first. You will return directly to this 7-step deletion flow after login.'}
          </p>
          <Link to="/login?returnTo=%2Fdelete-account">
            <MithraButton variant="gold" size="lg" className="w-full">
              <LogIn className="h-4 w-4" />
              {lang === 'ta' ? 'உள்நுழைந்து தொடரவும்' : 'Sign In to Continue'}
            </MithraButton>
          </Link>
        </MithraCard>
      </div>
    );
  }

  const handleStep3Next = () => {
    if (!ackDelete || !ackRetain) {
      setStep3Error(
        lang === 'ta'
          ? 'தொடர இரண்டு உறுதிப்படுத்தல் பெட்டிகளையும் தேர்வு செய்யவும்.'
          : 'Please check both confirmation boxes to proceed.'
      );
      return;
    }
    if (confirmWord.trim().toUpperCase() !== 'DELETE') {
      setStep3Error(
        lang === 'ta'
          ? 'உறுதிப்படுத்த DELETE என தட்டச்சு செய்யவும்.'
          : 'Please type DELETE in the confirmation box.'
      );
      return;
    }
    setStep3Error('');
    setStep(4);
  };

  const handleStep4Verify = (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.trim() !== DEMO_OTP_CODE) {
      setOtpError(
        lang === 'ta'
          ? 'தவறான OTP குறியீடு. முன்னோட்டத்தில் 123456 என உள்ளிடவும்.'
          : 'Invalid OTP code. Enter 123456 for this Functional Preview.'
      );
      return;
    }
    setOtpError('');
    setStep(5);
  };

  const handleSubmitDeletion = () => {
    const selectedLabel = DELETION_REASONS.find((r) => r.id === reason);
    submitAccountDeletionRequest(
      selectedLabel ? (lang === 'ta' ? selectedLabel.ta : selectedLabel.en) : reason,
      notes
    );
    setStep(6);
  };

  const handleCancelDemoDeletion = () => {
    cancelAccountDeletionRequest();
    setAckDelete(false);
    setAckRetain(false);
    setConfirmWord('');
    setNotes('');
    setStep(1);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <MobilePageHeader
        title={lang === 'ta' ? 'கணக்கு நீக்கம் (Delete Account)' : 'Delete Account'}
        subtitle={
          lang === 'ta'
            ? `படி ${step} / 7 · பாதுகாப்பு & Google Play விதிமுறை வழிகாட்டி`
            : `Step ${step} of 7 · Privacy & Google Play Account Deletion Flow`
        }
        rightAction={<DemoBadge lang={lang} />}
      />

      {/* Prominent Simulation Safety Notice */}
      <div className="flex items-start gap-2.5 rounded-2xl border-2 border-[#C59B27] bg-[#FBF5E4] p-3.5 text-xs text-[#5C4408]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#073623]" />
        <div>
          <span className="font-extrabold text-[#073623]">
            {lang === 'ta'
              ? 'மாதிரி முன்னோட்டம் மட்டும் (SIMULATED PREVIEW): '
              : 'SIMULATED PREVIEW ONLY: '}
          </span>
          {lang === 'ta'
            ? 'இந்த முன்னோட்டத்தில் எந்த உண்மையான கணக்கோ தரவோ நிரந்தரமாக அழிக்கப்படாது. எப்போது வேண்டுமானாலும் கோரிக்கையை ரத்து செய்து மீட்கலாம்.'
            : 'No real account or production data is permanently deleted in this preview. You can safely test every step and cancel the simulated request anytime.'}
        </div>
      </div>

      {/* 7-Step Visual Progress Bar */}
      <div className="rounded-2xl border border-[#E5D4A6] bg-white p-3">
        <div className="grid grid-cols-7 gap-1">
          {[1, 2, 3, 4, 5, 6, 7].map((n) => (
            <div key={n} className="space-y-1 text-center">
              <div
                className={`h-2 rounded-full transition-colors ${
                  step > n
                    ? 'bg-[#15803D]'
                    : step === n
                      ? 'bg-[#D4AF37]'
                      : 'bg-[#EDE6D4]'
                }`}
              />
              <span
                className={`block text-[10px] font-bold ${
                  step === n ? 'text-[#073623]' : 'text-[#7C8880]'
                }`}
              >
                {n}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* STEP 1: Entry Overview */}
      {step === 1 && (
        <MithraCard ornate className="space-y-4 p-5 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#B91C1C]">
              <Trash2 className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-serif text-base font-extrabold text-[#073623]">
                {lang === 'ta' ? 'படி 1: கணக்கு நீக்கக் கோரிக்கையைத் தொடங்குக' : 'Step 1: Account Deletion Overview'}
              </h2>
              <p className="text-[#5C6B63]">
                {user.name} · +91 {user.mobile}
              </p>
            </div>
          </div>

          <p className="leading-relaxed text-[#35443C]">
            {lang === 'ta'
              ? 'உங்கள் வைஷ்யூ தமிழ் காலண்டர் கணக்கை நிரந்தரமாக நீக்குவதற்கு முன், எந்தெந்த தரவுகள் அழிக்கப்படும் மற்றும் சட்டப்படி பாதுகாக்கப்படும் விவரங்களை தெளிவாகப் படித்து உறுதிப்படுத்தவும்.'
              : 'Before requesting deletion of your Vaishyu Tamil Calendar account, we will walk you through exactly what data is permanently erased, what statutory billing records are retained, and verify your identity via OTP.'}
          </p>

          <div className="rounded-xl border border-[#E8DCBD] bg-[#FAF7F0] p-3.5 space-y-1.5 text-[#35443C]">
            <div className="font-bold text-[#073623]">
              {lang === 'ta' ? '7-நாள் சலுகை காலம் (Grace Period):' : '7-Day Recovery Grace Period:'}
            </div>
            <p>
              {lang === 'ta'
                ? 'கோரிக்கை சமர்ப்பித்த பின் 7 நாட்களுக்குள் நீங்கள் மனதை மாற்றினால் அதை ரத்து செய்து உங்கள் கணக்கை முழுமையாக மீட்டெடுக்கலாம்.'
                : 'After submission, your deletion request enters a 7-day grace window during which you may cancel and keep your account intact.'}
            </p>
          </div>

          <div className="flex flex-wrap justify-between gap-2 pt-1">
            <Link to="/account">
              <MithraButton variant="outline">
                <ArrowLeft className="h-4 w-4" />
                {lang === 'ta' ? 'எனது கணக்கு' : 'Back to Account'}
              </MithraButton>
            </Link>
            <MithraButton variant="danger" onClick={() => setStep(2)}>
              {lang === 'ta' ? 'நீக்கப்படும் தரவுகளைக் காண்க' : 'Review What Will Be Deleted'}
              <ArrowRight className="h-4 w-4" />
            </MithraButton>
          </div>
        </MithraCard>
      )}

      {/* STEP 2: Clear Explanation of What Will Be Deleted vs Retained */}
      {step === 2 && (
        <MithraCard ornate className="space-y-4 p-5 text-xs">
          <h2 className="font-serif text-base font-extrabold text-[#073623]">
            {lang === 'ta' ? 'படி 2: எவை நீக்கப்படும் & எவை பாதுகாக்கப்படும்?' : 'Step 2: What Will Be Deleted vs. Retained'}
          </h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#FCA5A5] bg-[#FFF8F8] p-4 space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-[#991B1B]">
                <AlertTriangle className="h-4 w-4" />
                {lang === 'ta' ? 'நிரந்தரமாக நீக்கப்படும் தரவுகள்' : 'Permanently Deleted'}
              </div>
              <ul className="space-y-1.5 text-[#5C3A3A]">
                <li>• {lang === 'ta' ? 'பயனர் சுயவிவரம், பெயர் & கைபேசி எண்' : 'User profile, name & phone identity'}</li>
                <li>• {lang === 'ta' ? 'பிறப்பு தேதி, நேரம், இடம் & ஜாதக கட்டம்' : 'Birth details (DOB, time, place) & natal chart'}</li>
                <li>• {lang === 'ta' ? 'சேமித்த நினைவூட்டல்கள், குறிப்புகள் & பிடித்தவை' : 'Saved reminders, notes & favorites'}</li>
                <li>• {lang === 'ta' ? 'திருமண பயோடேட்டா வரைவுகள் & PDF கோப்புகள்' : 'Matrimonial Biodata drafts & generated PDFs'}</li>
                <li>• {lang === 'ta' ? '7-நாள் தனிப்பயன் தினசரி ஜோதிட அறிக்கைகள்' : 'All active 7-day personalized astrology reports'}</li>
              </ul>
            </div>

            <div className="rounded-2xl border border-[#C59B27]/50 bg-[#FDFBF4] p-4 space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-[#073623]">
                <Shield className="h-4 w-4 text-[#C59B27]" />
                {lang === 'ta' ? 'சட்டப்படி தனித்து பாதுகாக்கப்படுபவை' : 'Retained Separately (Statutory)'}
              </div>
              <ul className="space-y-1.5 text-[#35443C]">
                <li>• {lang === 'ta' ? 'வரி / GST கணக்கிற்கான கட்டண ரசீதுகள் (பெயர் நீக்கப்பட்டவை)' : 'Anonymized payment & GST invoice records required by Indian financial law'}</li>
                <li>• {lang === 'ta' ? 'கணக்கு நீக்கக் கோரிக்கை தணிக்கை எண் (Audit Ticket ID)' : 'Minimal deletion compliance audit ticket reference'}</li>
                <li>• {lang === 'ta' ? 'செயலில் உள்ள பிரீமியம் சந்தா தானாகவே நிறுத்தப்படும்' : 'Active subscriptions will not auto-renew after deletion'}</li>
              </ul>
            </div>
          </div>

          <div className="flex justify-between gap-2 pt-1">
            <MithraButton variant="outline" onClick={() => setStep(1)}>
              <ArrowLeft className="h-4 w-4" /> {lang === 'ta' ? 'பின்செல்' : 'Back'}
            </MithraButton>
            <MithraButton variant="danger" onClick={() => setStep(3)}>
              {lang === 'ta' ? 'புரிந்தது, தொடர்க' : 'I Understand, Continue'}
              <ArrowRight className="h-4 w-4" />
            </MithraButton>
          </div>
        </MithraCard>
      )}

      {/* STEP 3: Reason & Explicit Confirmation */}
      {step === 3 && (
        <MithraCard ornate className="space-y-4 p-5 text-xs">
          <h2 className="font-serif text-base font-extrabold text-[#073623]">
            {lang === 'ta' ? 'படி 3: காரணம் மற்றும் உறுதிப்படுத்தல்' : 'Step 3: Reason & Explicit Confirmation'}
          </h2>

          <div>
            <label className="mb-1.5 block font-bold text-[#073623]">
              {lang === 'ta' ? 'கணக்கை நீக்கக் காரணம்' : 'Reason for Leaving'}
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="h-11 w-full rounded-xl border border-[#D9C79E] bg-white px-3 text-xs font-medium"
            >
              {DELETION_REASONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {lang === 'ta' ? r.ta : r.en}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block font-bold text-[#073623]">
              {lang === 'ta' ? 'கூடுதல் கருத்து (விருப்பம்)' : 'Additional Feedback (Optional)'}
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={lang === 'ta' ? 'நாங்கள் மேம்படுத்த உதவும் கருத்து...' : 'Help us improve Mithra...'}
              className="w-full rounded-xl border border-[#D9C79E] bg-white p-3 text-xs"
            />
          </div>

          <div className="space-y-2">
            <label className="flex items-start gap-2.5 rounded-xl border border-[#E8DCBD] bg-[#FAF7F0] p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={ackDelete}
                onChange={(e) => setAckDelete(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#B91C1C]"
              />
              <span>
                {lang === 'ta'
                  ? 'எனது பிறப்பு விவரங்கள், ஜாதகம், நினைவூட்டல்கள் மற்றும் பயோடேட்டா பதிவுகள் நீக்கப்படும் என்பதை நான் புரிந்துகொள்கிறேன்.'
                  : 'I understand my birth details, saved reminders, favorites, and biodata drafts will be permanently deleted after the grace period.'}
              </span>
            </label>
            <label className="flex items-start gap-2.5 rounded-xl border border-[#E8DCBD] bg-[#FAF7F0] p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={ackRetain}
                onChange={(e) => setAckRetain(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#B91C1C]"
              />
              <span>
                {lang === 'ta'
                  ? 'சட்டப்படி தேவையான கட்டண ரசீதுகள் மட்டும் தனித்து பாதுகாக்கப்படும் என்பதை ஏற்கிறேன்.'
                  : 'I acknowledge anonymized payment records required by tax/accounting law are retained separately.'}
              </span>
            </label>
          </div>

          <div>
            <label className="mb-1 block font-bold text-[#991B1B]">
              {lang === 'ta' ? 'உறுதிப்படுத்த DELETE என உள்ளிடவும் *' : 'Type DELETE to confirm *'}
            </label>
            <input
              value={confirmWord}
              onChange={(e) => {
                setConfirmWord(e.target.value);
                setStep3Error('');
              }}
              placeholder="DELETE"
              className="h-11 w-full rounded-xl border border-[#FCA5A5] bg-white px-3.5 font-mono text-sm font-bold uppercase tracking-widest text-[#991B1B]"
            />
          </div>

          {step3Error && <p className="font-semibold text-[#B91C1C]">{step3Error}</p>}

          <div className="flex justify-between gap-2 pt-1">
            <MithraButton variant="outline" onClick={() => setStep(2)}>
              <ArrowLeft className="h-4 w-4" /> {lang === 'ta' ? 'பின்செல்' : 'Back'}
            </MithraButton>
            <MithraButton variant="danger" onClick={handleStep3Next}>
              {lang === 'ta' ? 'அடையாள சரிபார்ப்பிற்குச் செல்' : 'Verify Identity'}
              <ArrowRight className="h-4 w-4" />
            </MithraButton>
          </div>
        </MithraCard>
      )}

      {/* STEP 4: Identity Verification via Demo OTP */}
      {step === 4 && (
        <MithraCard ornate className="space-y-4 p-5 text-xs">
          <h2 className="font-serif text-base font-extrabold text-[#073623]">
            {lang === 'ta' ? 'படி 4: அடையாள சரிபார்ப்பு (Identity OTP)' : 'Step 4: Identity Verification'}
          </h2>
          <p className="text-[#35443C]">
            {lang === 'ta'
              ? `உங்கள் பதிவு எண்ணான +91 ${user.mobile}-க்கு மாதிரி பாதுகாப்பு OTP (123456) தயார் செய்யப்பட்டுள்ளது.`
              : `Confirm you own +91 ${user.mobile} by entering the simulated security OTP (123456).`}
          </p>
          <form onSubmit={handleStep4Verify} className="space-y-3">
            <input
              inputMode="numeric"
              value={otp}
              onChange={(e) => {
                setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                setOtpError('');
              }}
              placeholder="123456"
              className="h-14 w-full rounded-2xl border-2 border-[#073623] bg-white px-4 text-center font-mono text-2xl font-extrabold tracking-[0.45em]"
            />
            {otpError && <p className="font-semibold text-[#B91C1C]">{otpError}</p>}
            <div className="flex justify-between gap-2">
              <MithraButton type="button" variant="outline" onClick={() => setStep(3)}>
                <ArrowLeft className="h-4 w-4" /> {lang === 'ta' ? 'பின்செல்' : 'Back'}
              </MithraButton>
              <MithraButton type="submit" variant="gold">
                <ShieldCheck className="h-4 w-4" />
                {lang === 'ta' ? 'அடையாளத்தை உறுதிப்படுத்து' : 'Verify Identity'}
              </MithraButton>
            </div>
          </form>
        </MithraCard>
      )}

      {/* STEP 5: Final Review & Submit Simulated Request */}
      {step === 5 && (
        <MithraCard ornate className="space-y-4 p-5 text-xs">
          <h2 className="font-serif text-base font-extrabold text-[#991B1B]">
            {lang === 'ta' ? 'படி 5: கோரிக்கையை சமர்ப்பிக்கவும்' : 'Step 5: Submit Deletion Request'}
          </h2>

          <div className="rounded-2xl border border-[#FCA5A5] bg-[#FFF8F8] p-4 space-y-1.5 text-[#4A2525]">
            <div><b>{lang === 'ta' ? 'கணக்கு:' : 'Account:'}</b> {user.name} (+91 {user.mobile})</div>
            <div>
              <b>{lang === 'ta' ? 'காரணம்:' : 'Reason:'}</b>{' '}
              {t(
                {
                  ta: DELETION_REASONS.find((r) => r.id === reason)?.ta ?? reason,
                  en: DELETION_REASONS.find((r) => r.id === reason)?.en ?? reason,
                },
                lang
              )}
            </div>
            <div><b>{lang === 'ta' ? 'சரிபார்ப்பு:' : 'Identity:'}</b> ✓ Demo OTP Verified</div>
            <div><b>{lang === 'ta' ? 'முறை:' : 'Mode:'}</b> Simulated Functional Preview (No real data erased)</div>
          </div>

          <div className="flex justify-between gap-2">
            <MithraButton variant="outline" onClick={() => setStep(4)}>
              <ArrowLeft className="h-4 w-4" /> {lang === 'ta' ? 'பின்செல்' : 'Back'}
            </MithraButton>
            <MithraButton variant="danger" onClick={handleSubmitDeletion}>
              <Trash2 className="h-4 w-4" />
              {lang === 'ta' ? 'கணக்கு நீக்கக் கோரிக்கையை சமர்ப்பி (Demo)' : 'Submit Deletion Request (Demo)'}
            </MithraButton>
          </div>
        </MithraCard>
      )}

      {/* STEP 6: Request Status Tracker */}
      {step === 6 && deletionRequest && (
        <MithraCard ornate className="space-y-4 p-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-base font-extrabold text-[#073623]">
              {lang === 'ta' ? 'படி 6: கணக்கு நீக்கக் கோரிக்கை நிலை' : 'Step 6: Deletion Request Status'}
            </h2>
            <PillBadge tone="gold">PENDING GRACE PERIOD (DEMO)</PillBadge>
          </div>

          <div className="rounded-2xl border border-[#D4AF37]/60 bg-[#FDFBF4] p-4 space-y-2">
            <div className="flex justify-between">
              <span className="text-[#5C6B63]">{lang === 'ta' ? 'கோரிக்கை எண் (Ticket ID):' : 'Ticket ID:'}</span>
              <span className="font-mono font-extrabold text-[#073623]">{deletionRequest.ticketId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5C6B63]">{lang === 'ta' ? 'சமர்ப்பித்த நேரம்:' : 'Submitted At:'}</span>
              <span className="font-semibold tabular-nums">{deletionRequest.submittedAt}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5C6B63]">{lang === 'ta' ? 'திட்டமிட்ட நீக்கத் தேதி (7 நாள்):' : 'Scheduled Purge (7-Day Grace):'}</span>
              <span className="font-bold text-[#991B1B] tabular-nums">{deletionRequest.scheduledPurgeDate}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#5C6B63]">{lang === 'ta' ? 'காரணம்:' : 'Reason:'}</span>
              <span className="text-right font-semibold">{deletionRequest.reason}</span>
            </div>
          </div>

          <div className="flex flex-wrap justify-between gap-2 pt-1">
            <MithraButton variant="outline" onClick={handleCancelDemoDeletion}>
              <RotateCcw className="h-4 w-4" />
              {lang === 'ta' ? 'கோரிக்கையை ரத்து செய் (மீட்க)' : 'Cancel Request & Keep Account'}
            </MithraButton>
            <MithraButton variant="primary" onClick={() => setStep(7)}>
              {lang === 'ta' ? 'இறுதி உறுதிப்படுத்தலைக் காண்க' : 'View Final Confirmation'}
              <ArrowRight className="h-4 w-4" />
            </MithraButton>
          </div>
        </MithraCard>
      )}

      {/* STEP 7: Final Confirmation Screen */}
      {step === 7 && deletionRequest && (
        <MithraCard ornate className="space-y-4 p-6 text-center text-xs">
          <CheckCircle2 className="mx-auto h-12 w-12 text-[#15803D]" />
          <h2 className="font-serif text-lg font-extrabold text-[#073623]">
            {lang === 'ta'
              ? 'படி 7: உங்கள் கோரிக்கை வெற்றிகரமாக பதிவு செய்யப்பட்டது'
              : 'Step 7: Deletion Request Confirmed (Demo)'}
          </h2>
          <p className="mx-auto max-w-md leading-relaxed text-[#35443C]">
            {lang === 'ta'
              ? `கோரிக்கை எண் ${deletionRequest.ticketId} பதிவு செய்யப்பட்டுள்ளது. இது முன்னோட்டப் பதிப்பு என்பதால் உங்கள் உண்மையான கணக்கு எதுவும் அழிக்கப்படவில்லை. உதவிக்கு ${DEMO_SYSTEM_SETTINGS.supportEmail} என்ற மின்னஞ்சலில் தொடர்பு கொள்ளலாம்.`
              : `Reference ${deletionRequest.ticketId} is recorded in your preview session. Because this is a Functional Preview, no live user data has been deleted. Support: ${DEMO_SYSTEM_SETTINGS.supportEmail}.`}
          </p>

          <div className="flex flex-wrap justify-center gap-2.5 pt-2">
            <MithraButton variant="outline" onClick={handleCancelDemoDeletion}>
              <RotateCcw className="h-4 w-4" />
              {lang === 'ta' ? 'மாதிரி கோரிக்கையை ரத்து செய்' : 'Reset Demo Request'}
            </MithraButton>
            <MithraButton
              variant="gold"
              onClick={() => {
                mockLogout();
                navigate('/login', { replace: true });
              }}
            >
              <LogOut className="h-4 w-4" />
              {lang === 'ta' ? 'வெளியேறி முகப்பிற்குச் செல்' : 'Sign Out & Return Home'}
            </MithraButton>
          </div>
        </MithraCard>
      )}
    </div>
  );
}

// ============================================================================
// 7. MY ACCOUNT HUB (/account — Protected)
// ============================================================================
export function MyAccountPage() {
  const navigate = useNavigate();
  const {
    lang,
    user,
    premiumSubscribed,
    premiumExpiresAt,
    deletionRequest,
    notifications,
    savedRecords,
    favorites,
    mockLogout,
  } = useUserStore();

  const myRasi = RASIS.find((r) => r.code === (user.rasiCode ?? 2)) ?? RASIS[1];
  const myNak = NAKSHATRAS.find((n) => n.code === (user.nakshatraCode ?? 4)) ?? NAKSHATRAS[3];
  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleLogout = () => {
    mockLogout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <MobilePageHeader
        title={lang === 'ta' ? 'எனது கணக்கு' : 'My Account'}
        subtitle={
          lang === 'ta'
            ? 'சுயவிவரம், ஜாதகம், சந்தா, அறிவிப்புகள் & தனியுரிமை'
            : 'Profile, Horoscope, Billing, Alerts & Privacy Controls'
        }
        rightAction={<DemoBadge lang={lang} />}
      />

      {/* Royal Emerald Profile Identity Banner */}
      <div
        style={{ background: 'linear-gradient(135deg, #06281C 0%, #0C4630 58%, #073322 100%)' }}
        className="rounded-3xl border-2 border-[#D4AF37] p-5 text-white shadow-lg"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-[#F4DA84] bg-gradient-to-br from-[#F4DA84] to-[#C59B27] font-serif text-xl font-extrabold text-[#06281C]">
              {user.name.slice(0, 1).toUpperCase()}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-serif text-lg font-extrabold text-[#F4DA84]">{user.name}</h2>
                <PillBadge tone={premiumSubscribed ? 'green' : 'gold'}>
                  {premiumSubscribed ? 'PREMIUM DEMO' : 'FREE DEMO'}
                </PillBadge>
              </div>
              <div className="mt-0.5 text-xs text-[#DCE9E2] tabular-nums">
                +91 {user.mobile} · {t(myRasi.name, lang)} / {t(myNak.name, lang)}
              </div>
              {premiumSubscribed && (
                <div className="mt-0.5 text-[11px] text-[#F4DA84]">
                  {lang === 'ta' ? `பிரீமியம் முடிவு: ${premiumExpiresAt}` : `Premium active until ${premiumExpiresAt}`}
                </div>
              )}
            </div>
          </div>

          <MithraButton variant="gold" size="sm" onClick={handleLogout}>
            <LogOut className="h-3.5 w-3.5" />
            {lang === 'ta' ? 'வெளியேறு' : 'Logout'}
          </MithraButton>
        </div>

        {deletionRequest && (
          <Link
            to="/delete-account"
            className="mt-3.5 flex items-center justify-between gap-2 rounded-xl border border-[#FCA5A5]/60 bg-[#7F1D1D]/70 px-3.5 py-2 text-xs text-[#FEE2E2]"
          >
            <span className="font-bold">
              {lang === 'ta'
                ? `கணக்கு நீக்கக் கோரிக்கை நிலுவையில் உள்ளது (${deletionRequest.ticketId})`
                : `Account Deletion Pending (${deletionRequest.ticketId}) — Tap to View / Cancel`}
            </span>
            <ChevronRight className="h-4 w-4 shrink-0" />
          </Link>
        )}
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-3 gap-2.5">
        {[
          { to: '/reminders', labelTa: 'நினைவூட்டல்கள்', labelEn: 'Reminders', val: savedRecords.length },
          { to: '/favorites', labelTa: 'சேமிப்புகள்', labelEn: 'Favorites', val: favorites.length },
          { to: '/notifications', labelTa: 'புதிய அறிவிப்பு', labelEn: 'Unread Alerts', val: unreadCount },
        ].map((st) => (
          <Link
            key={st.to}
            to={st.to}
            className="rounded-2xl border border-[#E5D4A6] bg-white p-3 text-center shadow-2xs transition hover:border-[#C59B27]"
          >
            <div className="font-serif text-xl font-extrabold text-[#073623]">{st.val}</div>
            <div className="mt-0.5 text-[11px] font-semibold text-[#5C6B63]">
              {lang === 'ta' ? st.labelTa : st.labelEn}
            </div>
          </Link>
        ))}
      </div>

      {/* Account Management Sections */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <MithraCard ornate className="divide-y divide-[#EFE5CA] overflow-hidden">
          <div className="bg-[#FAF7F0] px-4 py-2.5 text-xs font-extrabold text-[#073623]">
            {lang === 'ta' ? 'தனிப்பயன் & ஜோதிடப் பகுதிகள்' : 'Personal & Astrology'}
          </div>
          {[
            { to: '/profile', icon: User, ta: 'எனது சுயவிவரம் & பிறப்பு விவரங்கள்', en: 'My Profile & Birth Details' },
            { to: '/profile?tab=jathagam', icon: Compass, ta: 'எனது ஜாதகம் & சந்திராஷ்டமம்', en: 'My Horoscope & Chandrashtamam' },
            { to: '/premium/daily-horoscope', icon: Crown, ta: 'தனிப்பயன் தினசரி ஜோதிட அறிக்கைகள்', en: 'My Daily Astrology Reports' },
            { to: '/payment-history', icon: CreditCard, ta: 'சந்தா & கட்டண வரலாறு', en: 'Subscription & Payment History' },
            { to: '/reminders', icon: Bookmark, ta: 'நினைவூட்டல்கள்', en: 'Reminders' },
            { to: '/favorites', icon: Heart, ta: 'எனது சேமிப்புகள்', en: 'My Favorites' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="flex min-h-[52px] items-center justify-between gap-3 px-4 py-2.5 transition hover:bg-[#FBF5E4]/70"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D4AF37] bg-[#073623] text-[#F4DA84]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="text-xs font-bold text-[#073623] sm:text-sm">
                    {lang === 'ta' ? item.ta : item.en}
                  </span>
                </div>
                <ChevronRight className="h-4 w-4 text-[#A67C12]" />
              </Link>
            );
          })}
        </MithraCard>

        <MithraCard ornate className="divide-y divide-[#EFE5CA] overflow-hidden">
          <div className="bg-[#FAF7F0] px-4 py-2.5 text-xs font-extrabold text-[#073623]">
            {lang === 'ta' ? 'பாதுகாப்பு, அமைப்புகள் & கொள்கைகள்' : 'Security, Settings & Policies'}
          </div>
          {[
            { to: '/change-mobile', icon: Smartphone, ta: 'கைபேசி எண்ணை மாற்று (OTP)', en: 'Update Mobile Number (OTP)' },
            { to: '/notifications', icon: Bell, ta: 'அறிவிப்புகள் & முன்னுரிமைகள்', en: 'Notifications & Preferences' },
            { to: '/settings', icon: Settings, ta: 'செயலி அமைப்புகள்', en: 'App Settings' },
            { to: '/reference/support', icon: HelpCircle, ta: 'உதவி & வாடிக்கையாளர் ஆதரவு', en: 'Help & Support' },
            { to: '/reference/privacy', icon: Shield, ta: 'தனியுரிமைக் கொள்கை', en: 'Privacy Policy' },
            { to: '/reference/terms', icon: FileText, ta: 'விதிமுறைகள் & நிபந்தனைகள்', en: 'Terms & Conditions' },
            { to: '/reference/refund', icon: RotateCcw, ta: 'பணத்தைத் திரும்பப் பெறும் கொள்கை', en: 'Refund Policy' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="flex min-h-[50px] items-center justify-between gap-3 px-4 py-2.5 transition hover:bg-[#FBF5E4]/70"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D4AF37] bg-[#073623] text-[#F4DA84]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="text-xs font-bold text-[#073623] sm:text-sm">
                    {lang === 'ta' ? item.ta : item.en}
                  </span>
                </div>
                <ChevronRight className="h-4 w-4 text-[#A67C12]" />
              </Link>
            );
          })}

          <Link
            to="/delete-account"
            className="flex min-h-[52px] items-center justify-between gap-3 bg-[#FFF8F8] px-4 py-2.5 transition hover:bg-[#FEE2E2]/60"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C]">
                <Trash2 className="h-4 w-4" />
              </span>
              <span className="text-xs font-extrabold text-[#991B1B] sm:text-sm">
                {lang === 'ta' ? 'கணக்கை நீக்கு (Delete Account)' : 'Delete Account'}
              </span>
            </div>
            <ChevronRight className="h-4 w-4 text-[#B91C1C]" />
          </Link>
        </MithraCard>
      </div>
    </div>
  );
}

// ============================================================================
// 8. SUBSCRIPTION & PAYMENT HISTORY PAGE (/payment-history — Protected)
// ============================================================================
export function PaymentHistoryPage() {
  const {
    lang,
    premiumSubscribed,
    premiumExpiresAt,
    subscriptionPlanPrice,
    payments,
    biodataHistory,
    user,
  } = useUserStore();

  const [selectedTx, setSelectedTx] = useState<PaymentTransaction | null>(null);

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <MobilePageHeader
        title={lang === 'ta' ? 'சந்தா & கட்டண வரலாறு' : 'Subscription & Payment History'}
        subtitle={
          lang === 'ta'
            ? 'பிரீமியம் திட்ட நிலை, மாதிரி ரசீதுகள் & பயோடேட்டா PDF'
            : 'Plan status, simulated invoices & Biodata PDF receipts'
        }
        rightAction={<DemoBadge lang={lang} />}
      />

      {/* Subscription Status Card */}
      <MithraCard ornate className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Crown className="h-5 w-5 text-[#C59B27]" />
            <h2 className="font-serif text-base font-extrabold text-[#073623]">
              {lang === 'ta' ? 'தினசரி ராசி பலன் பிரீமியம் சந்தா' : 'Daily Horoscope Subscription'}
            </h2>
            <PillBadge tone={premiumSubscribed ? 'green' : 'gold'}>
              {premiumSubscribed ? 'ACTIVE (DEMO)' : 'NOT ACTIVE'}
            </PillBadge>
          </div>
          <p className="text-xs text-[#5C6B63]">
            {premiumSubscribed
              ? lang === 'ta'
                ? `காலாவதி தேதி: ${premiumExpiresAt} · 7-நாள் தனிப்பயன் அறிக்கை அணுகல்`
                : `Active until ${premiumExpiresAt} · Rolling 7-day personalized reports unlocked`
              : lang === 'ta'
                ? `₹${subscriptionPlanPrice} / 30 நாட்கள் — மாதிரி கட்டண சோதனைக்கு தயார்`
                : `₹${subscriptionPlanPrice} / 30 days — try mock checkout anytime`}
          </p>
        </div>
        <Link to="/premium/daily-horoscope">
          <MithraButton variant="gold" size="sm">
            {premiumSubscribed
              ? lang === 'ta' ? 'அறிக்கைகளைத் திற' : 'Open Daily Reports'
              : lang === 'ta' ? 'திட்டத்தைக் காண்க' : 'View ₹30 Plan'}
          </MithraButton>
        </Link>
      </MithraCard>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Payment Transactions */}
        <MithraCard ornate className="space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base font-extrabold text-[#073623]">
              {lang === 'ta' ? 'கட்டணப் பரிவர்த்தனைகள் (Demo)' : 'Payment Transactions (Demo)'}
            </h3>
            <PillBadge tone="gold">{payments.length}</PillBadge>
          </div>
          {payments.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#5C6B63]">
              {lang === 'ta' ? 'கட்டணப் பதிவுகள் எதுவும் இல்லை.' : 'No payment records yet.'}
            </p>
          ) : (
            <div className="space-y-2.5">
              {payments.map((tx) => (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => setSelectedTx(tx)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#E5D4A6] bg-[#FDFBF4] p-3.5 text-left transition hover:border-[#C59B27]"
                >
                  <div>
                    <div className="text-xs font-extrabold text-[#073623]">
                      {tx.serviceType.replace(/_/g, ' ')}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#5C6B63]">
                      {tx.transactionRef} · {tx.createdAt}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-serif text-base font-extrabold text-[#073623]">₹{tx.amountInr}</div>
                    <PillBadge tone={tx.status === 'SUCCESS' ? 'green' : 'red'}>{tx.status}</PillBadge>
                  </div>
                </button>
              ))}
            </div>
          )}
        </MithraCard>

        {/* Biodata PDF History */}
        <MithraCard ornate className="space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base font-extrabold text-[#073623]">
              {lang === 'ta' ? 'பயோடேட்டா PDF வரலாறு' : 'Biodata PDF Receipts'}
            </h3>
            <Link to="/premium/biodata" className="text-xs font-bold text-[#073623] underline">
              {lang === 'ta' ? '+ புதியது உருவாக்கு' : '+ Create New'}
            </Link>
          </div>
          <div className="space-y-2.5">
            {biodataHistory.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#E5D4A6] bg-[#FDFBF4] p-3.5 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <FileText className="h-4 w-4 shrink-0 text-[#C59B27]" />
                  <div>
                    <div className="font-bold text-[#073623]">{item.name}</div>
                    <div className="text-[11px] text-[#5C6B63]">
                      {item.generatedAt} · {item.language.toUpperCase()}
                    </div>
                  </div>
                </div>
                <PillBadge tone="green">₹{item.amountInr}</PillBadge>
              </div>
            ))}
          </div>
        </MithraCard>
      </div>

      {/* Receipt Preview Modal */}
      <MithraModal
        open={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        title={lang === 'ta' ? 'மாதிரி கட்டண ரசீது (Demo Receipt)' : 'Simulated Payment Receipt'}
        subtitle={selectedTx?.transactionRef}
      >
        {selectedTx && (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-[#E5D4A6] bg-[#FDFBF4] p-4 space-y-2">
              <div className="flex justify-between"><span>Customer:</span><b>{user.name}</b></div>
              <div className="flex justify-between"><span>Service:</span><b>{selectedTx.serviceType.replace(/_/g, ' ')}</b></div>
              <div className="flex justify-between"><span>Method:</span><b>{selectedTx.method}</b></div>
              <div className="flex justify-between"><span>Date:</span><b>{selectedTx.createdAt}</b></div>
              <div className="flex justify-between border-t border-[#E5D4A6] pt-2 text-sm">
                <span className="font-bold">Total Paid (Demo):</span>
                <span className="font-serif font-extrabold text-[#073623]">₹{selectedTx.amountInr}.00</span>
              </div>
            </div>
            <p className="text-[11px] text-[#5C6B63]">
              {lang === 'ta'
                ? 'இது மாதிரி முன்னோட்ட ரசீது மட்டுமே; உண்மையான பணப்பரிவர்த்தனை அல்ல.'
                : 'Demo preview receipt only — not a live payment gateway invoice.'}
            </p>
            <Link to="/reference/refund" onClick={() => setSelectedTx(null)} className="block text-center font-bold text-[#073623] underline">
              {lang === 'ta' ? 'பணத்தைத் திரும்பப் பெறும் கொள்கையைக் காண்க' : 'View Refund Policy'}
            </Link>
          </div>
        )}
      </MithraModal>
    </div>
  );
}

// ============================================================================
// 9. DEDICATED NOTIFICATIONS CENTER PAGE (/notifications)
// ============================================================================
export function NotificationsPage() {
  const {
    lang,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    isAuthenticated,
    user,
    updateProfile,
  } = useUserStore();

  const [category, setCategory] = useState<'all' | 'festival' | 'horoscope' | 'muhurtham' | 'account'>('all');

  const filtered = useMemo(
    () => notifications.filter((n) => category === 'all' || n.category === category),
    [notifications, category]
  );

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <MobilePageHeader
        title={lang === 'ta' ? 'அறிவிப்புகள்' : 'Notifications'}
        subtitle={
          lang === 'ta'
            ? 'பண்டிகை, முகூர்த்தம், தினசரி ராசி பலன் & கணக்கு அறிவிப்புகள்'
            : 'Festivals, Muhurtham, Midnight Horoscope & Account Alerts'
        }
        rightAction={
          unreadCount > 0 ? (
            <MithraButton variant="gold" size="sm" onClick={markAllNotificationsRead}>
              {lang === 'ta' ? 'அனைத்தும் படித்தவை' : 'Mark All Read'}
            </MithraButton>
          ) : (
            <PillBadge tone="green">{lang === 'ta' ? 'அனைத்தும் படித்தவை' : 'All Read'}</PillBadge>
          )
        }
      />

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['all', { ta: 'அனைத்தும்', en: 'All' }],
            ['festival', { ta: 'பண்டிகை', en: 'Festivals' }],
            ['horoscope', { ta: 'ராசி பலன்', en: 'Horoscope' }],
            ['muhurtham', { ta: 'முகூர்த்தம்', en: 'Muhurtham' }],
            ['account', { ta: 'கணக்கு', en: 'Account' }],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setCategory(k)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              category === k
                ? 'bg-[#073623] text-[#F4DA84]'
                : 'border border-[#E5D4A6] bg-white text-[#4A564E]'
            }`}
          >
            {t(lbl, lang)}
          </button>
        ))}
      </div>

      {/* Feed */}
      <MithraCard ornate className="divide-y divide-[#EFE5CA] overflow-hidden">
        {filtered.map((n) => (
          <Link
            key={n.id}
            to={n.link}
            onClick={() => markNotificationRead(n.id)}
            className={`flex items-start justify-between gap-3 p-4 transition hover:bg-[#FBF5E4]/60 ${
              !n.read ? 'bg-[#FFFDF5]' : 'bg-white'
            }`}
          >
            <div className="flex items-start gap-3">
              <span
                className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${
                  !n.read
                    ? 'border-[#D4AF37] bg-[#073623] text-[#F4DA84]'
                    : 'border-[#E5D4A6] bg-[#FAF7F0] text-[#5C6B63]'
                }`}
              >
                <Bell className="h-4 w-4" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold text-[#073623]">{t(n.title, lang)}</span>
                  {!n.read && <span className="h-2 w-2 rounded-full bg-[#C59B27]" />}
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-[#4A564E]">{t(n.body, lang)}</p>
              </div>
            </div>
            <span className="shrink-0 text-[11px] font-semibold text-[#7C8880]">{n.time}</span>
          </Link>
        ))}
      </MithraCard>

      {/* Preference Toggles */}
      {isAuthenticated && (
        <MithraCard ornate className="space-y-3 p-5 text-xs">
          <h3 className="font-serif text-base font-extrabold text-[#073623]">
            {lang === 'ta' ? 'அறிவிப்பு முன்னுரிமைகள் (Demo)' : 'Alert Preferences (Demo)'}
          </h3>
          {(
            [
              ['dailyPanchangam', { ta: 'தினசரி பஞ்சாங்கம் காலை சுருக்கம்', en: 'Daily Panchangam Morning Summary' }],
              ['festivals', { ta: 'தமிழ் பண்டிகை & விரத அறிவிப்புகள்', en: 'Tamil Festival & Vratham Alerts' }],
              ['chandrashtamam', { ta: 'தனிப்பட்ட சந்திராஷ்டம எச்சரிக்கை', en: 'Personal Chandrashtamam Warnings' }],
              ['premiumHoroscope', { ta: '12:00 AM IST பிரீமியம் தினசரி ராசி பலன்', en: '12:00 AM IST Premium Horoscope Push' }],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex cursor-pointer items-center justify-between rounded-xl border border-[#E5D4A6] bg-[#FDFBF4] px-3.5 py-3"
            >
              <span className="font-bold text-[#073623]">{t(label, lang)}</span>
              <input
                type="checkbox"
                checked={user.notificationPrefs[key]}
                onChange={(e) =>
                  updateProfile({
                    notificationPrefs: { ...user.notificationPrefs, [key]: e.target.checked },
                  })
                }
                className="h-4 w-4 accent-[#073623]"
              />
            </label>
          ))}
        </MithraCard>
      )}
    </div>
  );
}
