import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Bookmark,
  Compass,
  CreditCard,
  FileText,
  LogOut,
  Plus,
  Shield,
  Trash2,
  User,
} from 'lucide-react';
import {
  DEMO_SYSTEM_SETTINGS,
  getLocalTodayInfo,
  HORAI_PLANETS,
  LOCATIONS,
  NAKSHATRAS,
  RASIS,
  SAMPLE_RASI_CHART,
  t,
  TAMIL_MONTHS,
} from '@mithra/shared-utils';
import {
  DemoBadge,
  MithraButton,
  MithraCard,
  MobilePageHeader,
  PillBadge,
  SectionTitle,
  SouthIndianChart,
} from '@mithra/ui';
import type { HolidayType, RasiCode, SavedRecord } from '@mithra/types';
import { useUserStore } from '../store/useUserStore';
import { useCalendarDayBundle, useHolidaysQuery } from '../lib/calendarQueries';

// ============================================================================
// PART 16 — USER PERSONALIZATION (My Profile / My Astrology)
// ============================================================================
export function ProfilePage() {
  const [searchParams] = useSearchParams();
  const {
    lang,
    isAuthenticated,
    setAuthModalOpen,
    mockLogout,
    user,
    locationId,
    selectedDate,
    updateProfile,
    updateBirthDetails,
    savedRecords,
    addSavedRecord,
    removeSavedRecord,
    payments,
    biodataHistory,
    premiumSubscribed,
    premiumExpiresAt,
    deletionRequest,
  } = useUserStore();

  const initialTab = searchParams.get('tab') || 'profile';
  const [activeTab, setActiveTab] = useState(initialTab);

  // Sync activeTab whenever ?tab= query changes (fixes navigation between Profile sub-tabs)
  useEffect(() => {
    setActiveTab(searchParams.get('tab') || 'profile');
  }, [searchParams]);

  // Edit profile state
  const [name, setName] = useState(user.name);
  const [rasiCode, setRasiCode] = useState<string>(user.rasiCode ? String(user.rasiCode) : '');
  const [nakCode, setNakCode] = useState<string>(user.nakshatraCode ? String(user.nakshatraCode) : '');
  const [dob, setDob] = useState(user.birthDetails?.dob || user.dob || '');
  const [birthTime, setBirthTime] = useState(user.birthDetails?.birthTime || '');
  const [birthPlace, setBirthPlace] = useState(user.birthDetails?.birthPlace || '');

  // New reminder/note state
  const [newType, setNewType] = useState<SavedRecord['type']>('birthday');
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState('2027-06-15');
  const [newNotes, setNewNotes] = useState('');

  const myRasi = RASIS.find((r) => r.code === (user.rasiCode ?? 2)) ?? RASIS[1];
  const myNak = NAKSHATRAS.find((n) => n.code === (user.nakshatraCode ?? 4)) ?? NAKSHATRAS[3];
  const dayBundle = useCalendarDayBundle(selectedDate, locationId);
  const todayPanchangam = dayBundle.data?.panchangam ?? null;

  if (!isAuthenticated) {
    return (
      <MithraCard className="mx-auto max-w-md p-8 text-center space-y-4">
        <User className="mx-auto h-12 w-12 text-[#C59B27]" />
        <h2 className="font-serif text-xl font-bold text-[#0F3D2E]">
          {lang === 'ta' ? 'உங்கள் சுயவிவரத்தை அணுக உள்நுழையவும்' : 'Sign In to Access My Astrology'}
        </h2>
        <p className="text-xs text-[#5C665E]">
          {lang === 'ta' ? 'மாதிரி OTP (123456) மூலம் உடனே உள்நுழையலாம்.' : 'Use Demo OTP (123456) to sign in immediately.'}
        </p>
        <MithraButton variant="gold" onClick={() => setAuthModalOpen(true)}>
          {lang === 'ta' ? 'மாதிரி OTP உள்நுழைவு' : 'Sign In with Demo OTP'}
        </MithraButton>
      </MithraCard>
    );
  }

  return (
    <div className="space-y-4">
      <MobilePageHeader
        title={lang === 'ta' ? 'எனது சுயவிவரம் & ஜோதிடம்' : 'My Profile & Astrology'}
        subtitle={`${user.name} · ${t(myRasi.name, lang)} / ${t(myNak.name, lang)}`}
        rightAction={
          <MithraButton variant="outline" size="sm" onClick={mockLogout}>
            <LogOut className="h-3.5 w-3.5" />
            {lang === 'ta' ? 'வெளியேறு' : 'Sign Out'}
          </MithraButton>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { id: 'profile', label: { ta: 'சுயவிவரம் & பிறப்பு', en: 'Profile & Birth Details' }, icon: User },
          { id: 'jathagam', label: { ta: 'எனது ஜாதகம் & சந்திராஷ்டமம்', en: 'My Jathagam & Chandrashtamam' }, icon: Compass },
          { id: 'reminders', label: { ta: 'நினைவூட்டல்கள் & குறிப்புகள்', en: 'Reminders & Notes' }, icon: Bookmark },
          { id: 'history', label: { ta: 'சந்தா, கட்டணம் & PDF', en: 'Billing & PDF History' }, icon: CreditCard },
          { id: 'settings', label: { ta: 'அறிவிப்பு & கணக்கு நீக்கம்', en: 'Alerts & Privacy' }, icon: Bell },
        ].map((tb) => {
          const Icon = tb.icon;
          return (
            <button
              key={tb.id}
              type="button"
              onClick={() => setActiveTab(tb.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                activeTab === tb.id ? 'bg-[#0F3D2E] text-[#FBF3DC]' : 'border border-[#E6DEC8] bg-white text-[#4A564E]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t(tb.label, lang)}
            </button>
          );
        })}
      </div>

      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <MithraCard className="p-5 space-y-3 text-xs">
            <h3 className="font-serif text-base font-bold text-[#0F3D2E]">
              {lang === 'ta' ? 'அடிப்படை விவரங்கள்' : 'Personal Information'}
            </h3>
            <div>
              <label className="mb-1 block font-semibold text-[#0F3D2E]">Name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-[#0F3D2E]">My Rasi (Optional)</label>
                <select value={rasiCode} onChange={(e) => setRasiCode(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] px-3 py-2">
                  <option value="">Not Set</option>
                  {RASIS.map((r) => (
                    <option key={r.code} value={r.code}>{t(r.name, lang)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#0F3D2E]">My Nakshatra (Optional)</label>
                <select value={nakCode} onChange={(e) => setNakCode(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] px-3 py-2">
                  <option value="">Not Set</option>
                  {NAKSHATRAS.map((n) => (
                    <option key={n.code} value={n.code}>{t(n.name, lang)}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <MithraButton
                variant="primary"
                onClick={() =>
                  updateProfile({
                    name,
                    rasiCode: rasiCode ? (Number(rasiCode) as RasiCode) : undefined,
                    nakshatraCode: nakCode ? Number(nakCode) : undefined,
                  })
                }
              >
                {lang === 'ta' ? 'சுயவிவரத்தைச் சேமி' : 'Save Profile'}
              </MithraButton>
              <Link to="/change-mobile">
                <MithraButton variant="outline" size="sm">
                  {lang === 'ta' ? 'கைபேசி எண் மாற்று' : 'Change Mobile'}
                </MithraButton>
              </Link>
              <Link to="/account">
                <MithraButton variant="outline" size="sm">
                  {lang === 'ta' ? 'எனது கணக்கு' : 'My Account'}
                </MithraButton>
              </Link>
            </div>
          </MithraCard>

          <MithraCard className="p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-base font-bold text-[#0F3D2E]">
                {lang === 'ta' ? 'தனிப்பட்ட பிறப்பு விவரங்கள்' : 'Private Saved Birth Details'}
              </h3>
              <PillBadge tone="green"><Shield className="h-3 w-3" /> Private</PillBadge>
            </div>
            <p className="text-[11px] text-[#5C665E]">
              {lang === 'ta'
                ? 'முழு ஜாதக சேவைகளுக்கு மட்டுமே பயன்படுத்தப்படும்; மற்ற பயனர்களுக்கு ஒருபோதும் பகிரப்படாது.'
                : 'Used only for your personal Jathagam calculations; strictly isolated from other users.'}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-[#0F3D2E]">Date of Birth</label>
                <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#0F3D2E]">Exact Birth Time</label>
                <input type="time" value={birthTime} onChange={(e) => setBirthTime(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
              </div>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#0F3D2E]">Birth Place</label>
              <input value={birthPlace} onChange={(e) => setBirthPlace(e.target.value)} placeholder="Pollachi, Tamil Nadu" className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
            </div>
            <MithraButton variant="gold" onClick={() => updateBirthDetails({ dob, birthTime, birthPlace, birthTimeAccurate: Boolean(birthTime) })}>
              {lang === 'ta' ? 'பிறப்பு விவரங்களைச் சேமி' : 'Save Birth Details'}
            </MithraButton>
          </MithraCard>
        </div>
      )}

      {activeTab === 'jathagam' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <MithraCard className="p-5 lg:col-span-6">
            <h3 className="mb-3 font-serif text-base font-bold text-[#0F3D2E]">
              {lang === 'ta' ? 'எனது ராசி கட்டம் (My Jathagam Preview)' : 'My Rasi Chart Preview'}
            </h3>
            <SouthIndianChart title={lang === 'ta' ? 'எனது ராசி' : 'My Rasi'} data={SAMPLE_RASI_CHART} lang={lang} />
          </MithraCard>
          <MithraCard className="p-5 lg:col-span-6 space-y-4">
            <h3 className="font-serif text-base font-bold text-[#0F3D2E]">
              {lang === 'ta' ? 'எனது சந்திராஷ்டம நிலை' : 'My Chandrashtamam Tracker'}
            </h3>
            <div className="rounded-xl border border-[#C59B27]/50 bg-[#FFFDF6] p-4 text-xs space-y-1.5">
              <div><b>{lang === 'ta' ? 'எனது ராசி / நட்சத்திரம்:' : 'My Rasi / Star:'}</b> {t(myRasi.name, lang)} / {t(myNak.name, lang)}</div>
              <div>
                <b>{lang === 'ta' ? 'இன்றைய சந்திராஷ்டமம்:' : "Today's Chandrashtamam:"}</b>{' '}
                {todayPanchangam
                  ? `${t(todayPanchangam.chandrashtamam.rasi, lang)} (${t(todayPanchangam.chandrashtamam.nakshatras, lang)})`
                  : lang === 'ta' ? 'தகவல் கிடைக்கவில்லை' : 'Unavailable'}
              </div>
              {todayPanchangam && (
                <div className="pt-1 font-bold text-[#0F3D2E]">
                  {todayPanchangam.chandrashtamam.rasi.en === myRasi.name.en
                    ? lang === 'ta' ? '⚠ இன்று உங்கள் ராசிக்கு சந்திராஷ்டமம் உள்ளது — கவனமாக செயல்படவும்.' : '⚠ Chandrashtamam applies to your Rasi today — stay mindful.'
                    : lang === 'ta' ? '✓ இன்று உங்களுக்கு சந்திராஷ்டமம் இல்லை — சுப நாள்.' : '✓ No Chandrashtamam for your Rasi today.'}
                </div>
              )}
            </div>
          </MithraCard>
        </div>
      )}

      {(activeTab === 'reminders' || activeTab === 'saved') && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <MithraCard className="p-5 lg:col-span-5 space-y-3 text-xs">
            <h3 className="font-serif text-base font-bold text-[#0F3D2E]">
              {lang === 'ta' ? 'புதிய நினைவூட்டல் / குறிப்பு சேர்' : 'Add Reminder / Saved Note'}
            </h3>
            <select value={newType} onChange={(e) => setNewType(e.target.value as SavedRecord['type'])} className="w-full rounded-xl border border-[#DED6C1] px-3 py-2">
              <option value="birthday">Birthday Reminder (பிறந்தநாள்)</option>
              <option value="anniversary">Wedding Anniversary (திருமண நாள்)</option>
              <option value="saved_date">Saved Date (சேமித்த தேதி)</option>
              <option value="favorite">Favorite (பிடித்தவை)</option>
              <option value="note">Personal Note (குறிப்பு)</option>
            </select>
            <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Title..." className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
            <input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
            <textarea rows={2} value={newNotes} onChange={(e) => setNewNotes(e.target.value)} placeholder="Optional note..." className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
            <MithraButton
              variant="primary"
              className="w-full"
              onClick={() => {
                if (!newTitle.trim()) return;
                addSavedRecord({ type: newType, title: newTitle.trim(), date: newDate, notes: newNotes });
                setNewTitle('');
                setNewNotes('');
              }}
            >
              <Plus className="h-4 w-4" /> {lang === 'ta' ? 'சேமி' : 'Add Record'}
            </MithraButton>
          </MithraCard>

          <MithraCard className="p-5 lg:col-span-7 space-y-2.5">
            <h3 className="font-serif text-base font-bold text-[#0F3D2E]">
              {lang === 'ta' ? 'நினைவூட்டல்கள் & சேமித்த பதிவுகள்' : 'Saved Reminders, Dates & Notes'}
            </h3>
            {savedRecords.map((rec) => (
              <div key={rec.id} className="flex items-start justify-between gap-3 rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <PillBadge tone="gold">{rec.type.replace('_', ' ')}</PillBadge>
                    {rec.date && <span className="font-bold tabular-nums text-[#0F3D2E]">{rec.date}</span>}
                  </div>
                  <div className="mt-1 font-bold text-[#0F3D2E]">{rec.title}</div>
                  {rec.notes && <div className="text-[#5C665E]">{rec.notes}</div>}
                </div>
                <button type="button" onClick={() => removeSavedRecord(rec.id)} className="text-[#991B1B] hover:opacity-75" aria-label="Remove">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </MithraCard>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <MithraCard className="p-5 space-y-3 text-xs">
            <h3 className="font-serif text-base font-bold text-[#0F3D2E]">
              {lang === 'ta' ? 'சந்தா & கட்டண வரலாறு' : 'Subscription & Payment History'}
            </h3>
            <div className="rounded-xl bg-[#E6F2ED] p-3">
              <b>Daily Horoscope Subscription:</b>{' '}
              {premiumSubscribed ? `ACTIVE until ${premiumExpiresAt}` : 'Not Subscribed (₹30 / 30d available)'}
            </div>
            {payments.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3">
                <div>
                  <div className="font-bold text-[#0F3D2E]">{p.serviceType.replace('_', ' ')}</div>
                  <div className="text-[11px] text-[#5C665E]">{p.transactionRef} · {p.createdAt}</div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-[#0F3D2E]">₹{p.amountInr}</div>
                  <PillBadge tone={p.status === 'SUCCESS' ? 'green' : 'red'}>{p.status}</PillBadge>
                </div>
              </div>
            ))}
          </MithraCard>

          <MithraCard className="p-5 space-y-3 text-xs">
            <h3 className="font-serif text-base font-bold text-[#0F3D2E]">
              {lang === 'ta' ? 'உருவாக்கிய பயோடேட்டா PDF வரலாறு' : 'Biodata PDF Generation History'}
            </h3>
            {biodataHistory.map((b) => (
              <div key={b.id} className="flex items-center justify-between rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3">
                <div className="flex items-center gap-2.5">
                  <FileText className="h-4 w-4 text-[#C59B27]" />
                  <div>
                    <div className="font-bold text-[#0F3D2E]">{b.name}</div>
                    <div className="text-[11px] text-[#5C665E]">{b.generatedAt} · {b.language.toUpperCase()}</div>
                  </div>
                </div>
                <PillBadge tone="green">₹{b.amountInr}</PillBadge>
              </div>
            ))}
          </MithraCard>
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 text-xs">
          <MithraCard className="p-5 space-y-3">
            <h3 className="font-serif text-base font-bold text-[#0F3D2E]">
              {lang === 'ta' ? 'அறிவிப்பு விருப்பங்கள் (Consent Controls)' : 'Notification Preferences'}
            </h3>
            {(
              [
                ['dailyPanchangam', 'Daily Panchangam Morning Summary'],
                ['festivals', 'Tamil Festival & Vratham Alerts'],
                ['chandrashtamam', 'Personal Chandrashtamam Reminders'],
                ['premiumHoroscope', '12:00 AM IST Premium Daily Horoscope Push'],
              ] as const
            ).map(([k, lbl]) => (
              <label key={k} className="flex items-center justify-between rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3 cursor-pointer">
                <span className="font-semibold text-[#0F3D2E]">{lbl}</span>
                <input
                  type="checkbox"
                  checked={user.notificationPrefs[k]}
                  onChange={(e) =>
                    updateProfile({
                      notificationPrefs: { ...user.notificationPrefs, [k]: e.target.checked },
                    })
                  }
                  className="h-4 w-4 accent-[#0F3D2E]"
                />
              </label>
            ))}
          </MithraCard>

          <MithraCard className="border-[#B91C1C]/30 bg-[#FFF8F8] p-5 space-y-3">
            <div className="flex items-center gap-2 font-serif text-base font-bold text-[#991B1B]">
              <AlertTriangle className="h-4 w-4" />
              {lang === 'ta' ? 'கணக்கு நீக்கக் கோரிக்கை (Account Deletion)' : 'Account Deletion Flow'}
            </div>
            <p className="text-[#5C4444]">
              {lang === 'ta'
                ? '7-படி பாதுகாப்பான கணக்கு நீக்க வழிகாட்டியைத் திறந்து, நீக்கப்படும் தரவுகள் மற்றும் OTP சரிபார்ப்பை முடிக்கவும்.'
                : 'Open the dedicated 7-step privacy & Google Play account deletion flow to review deleted data and verify identity.'}
            </p>
            {deletionRequest ? (
              <div className="space-y-2">
                <PillBadge tone="red">
                  Pending Demo Request: {deletionRequest.ticketId}
                </PillBadge>
                <div>
                  <Link to="/delete-account">
                    <MithraButton variant="outline" size="sm">
                      {lang === 'ta' ? 'நிலையைக் காண்க / ரத்து செய்' : 'View Status / Cancel Request'}
                    </MithraButton>
                  </Link>
                </div>
              </div>
            ) : (
              <Link to="/delete-account">
                <MithraButton variant="danger" size="sm">
                  {lang === 'ta' ? 'கணக்கு நீக்க பக்கத்தைத் திற' : 'Open Delete Account Flow'}
                </MithraButton>
              </Link>
            )}
          </MithraCard>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// HOLIDAYS PAGE (Govt / Bank / School)
// ============================================================================
export function HolidaysPage() {
  const [searchParams] = useSearchParams();
  const { lang, availableYears } = useUserStore();
  const [typeFilter, setTypeFilter] = useState<HolidayType | 'ALL'>(
    (searchParams.get('type') as HolidayType) || 'ALL'
  );
  const [year, setYear] = useState<number>(getLocalTodayInfo().year);

  const holidaysQuery = useHolidaysQuery(year);
  const list = (holidaysQuery.data ?? []).filter((h) => typeFilter === 'ALL' || h.type === typeFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionTitle
          title={lang === 'ta' ? `விடுமுறை நாட்கள் ${year}` : `Holidays ${year}`}
          subtitle={lang === 'ta' ? 'தமிழ்நாடு அரசு, வங்கி & பள்ளி விடுமுறைகள் (பல்-ஆண்டு)' : 'Government, Bank & School Holidays across published years'}
        />
        <div className="flex items-center gap-2">
          <PillBadge tone="gold">{lang === 'ta' ? 'தமிழ்நாடு அரசு விடுமுறைகள்' : 'TN Govt Holidays'}</PillBadge>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-xl border border-[#C59B27]/60 bg-white px-3 py-1.5 text-xs font-bold text-[#0F3D2E]"
          >
            {availableYears.map((y) => (
              <option key={y.year} value={y.year}>{y.year}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['ALL', { ta: 'அனைத்தும்', en: 'All Holidays' }],
            ['GOVT', { ta: 'அரசு விடுமுறை', en: 'Government' }],
            ['BANK', { ta: 'வங்கி விடுமுறை', en: 'Bank' }],
            ['SCHOOL', { ta: 'பள்ளி விடுமுறை', en: 'School' }],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTypeFilter(k)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
              typeFilter === k ? 'bg-[#0F3D2E] text-[#FBF3DC]' : 'border border-[#E6DEC8] bg-white text-[#4A564E]'
            }`}
          >
            {t(lbl, lang)}
          </button>
        ))}
      </div>

      {holidaysQuery.isLoading ? (
        <MithraCard className="p-6 text-center text-xs text-[#5C665E]">
          {lang === 'ta' ? 'விடுமுறை நாட்கள் ஏற்றுகிறது…' : 'Loading holidays…'}
        </MithraCard>
      ) : list.length === 0 ? (
        <MithraCard className="p-6 text-center text-xs text-[#5C665E]">
          {lang === 'ta'
            ? `${year} ஆண்டிற்கான வெளியிடப்பட்ட விடுமுறை பட்டியல் தற்போது கிடைக்கவில்லை.`
            : `No published holiday records available for ${year}.`}
        </MithraCard>
      ) : (
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {list.map((h) => (
          <MithraCard key={h.id} className="flex items-center justify-between gap-3 p-4">
            <div>
              <PillBadge tone={h.type === 'GOVT' ? 'red' : h.type === 'BANK' ? 'gold' : 'blue'}>{h.type}</PillBadge>
              <div className="mt-1.5 font-serif text-sm font-bold text-[#0F3D2E]">{t(h.name, lang)}</div>
              <div className="text-[11px] text-[#5C665E]">{t(h.region, lang)}</div>
            </div>
            <span className="shrink-0 rounded-xl bg-[#0F3D2E] px-3 py-1.5 text-xs font-bold tabular-nums text-[#FBF3DC]">
              {h.date}
            </span>
          </MithraCard>
        ))}
      </div>
      )}
    </div>
  );
}

// ============================================================================
// REFERENCE & LEGAL PAGES (Tamil Months, Rasi, Nakshatra, Horai, Legal, Support)
// ============================================================================
export function ReferencePage() {
  const { topic } = useParams();
  const { lang, showToast } = useUserStore();
  const [supportMsg, setSupportMsg] = useState('');

  return (
    <div className="space-y-5">
      {topic === 'tamil-months' && (
        <>
          <SectionTitle title={lang === 'ta' ? '12 தமிழ் மாதங்கள் தகவல்' : '12 Tamil Months Guide'} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TAMIL_MONTHS.map((m) => (
              <MithraCard key={m.index} className="p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-base font-bold text-[#0F3D2E]">{m.index}. {t(m.name, lang)}</h3>
                  <PillBadge tone="gold">{t(m.sunRasi, lang)}</PillBadge>
                </div>
                <div className="text-xs font-semibold text-[#7A5B0B]">{t(m.gregorianSpan, lang)}</div>
                <p className="text-xs text-[#4A564E]">{t(m.significance, lang)}</p>
              </MithraCard>
            ))}
          </div>
        </>
      )}

      {topic === 'rasi' && (
        <>
          <SectionTitle title={lang === 'ta' ? '12 ராசிகள் தகவல்' : '12 Rasi Information'} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {RASIS.map((r) => (
              <MithraCard key={r.code} className="p-4 flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0F3D2E] text-xl text-[#E5C76B]">
                  {r.symbol}
                </div>
                <div className="text-xs">
                  <div className="font-serif text-sm font-bold text-[#0F3D2E]">{r.code}. {t(r.name, lang)}</div>
                  <div className="text-[#5C665E]">{lang === 'ta' ? 'அதிபதி:' : 'Lord:'} {t(r.lord, lang)} · {t(r.element, lang)}</div>
                </div>
              </MithraCard>
            ))}
          </div>
        </>
      )}

      {topic === 'nakshatra' && (
        <>
          <SectionTitle title={lang === 'ta' ? '27 நட்சத்திரங்கள் தகவல்' : '27 Nakshatra Information'} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {NAKSHATRAS.map((n) => (
              <MithraCard key={n.code} className="p-3.5 text-xs">
                <div className="font-serif text-sm font-bold text-[#0F3D2E]">{n.code}. {t(n.name, lang)}</div>
                <div className="mt-1 text-[#5C665E]">
                  {lang === 'ta' ? 'அதிபதி:' : 'Lord:'} <b>{t(n.lord, lang)}</b> · {lang === 'ta' ? 'தெய்வம்:' : 'Deity:'} {t(n.deity, lang)}
                </div>
              </MithraCard>
            ))}
          </div>
        </>
      )}

      {topic === 'horai' && (
        <>
          <SectionTitle
            title={lang === 'ta' ? 'தினசரி ஹோரை அட்டவணை (Horai Table)' : 'Daily Horai Table'}
            subtitle={lang === 'ta' ? 'சூரிய உதயம் முதல் 24 மணி நேர சுப / அசுப ஹோரை சுழற்சி' : '24-hour planetary hour cycle starting from Sunrise'}
          />
          <MithraCard className="p-4 overflow-x-auto">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 text-xs">
              {Array.from({ length: 12 }).map((_, idx) => {
                const planet = HORAI_PLANETS[idx % HORAI_PLANETS.length];
                const startH = 6 + idx;
                const formatH = (h: number) => `${h > 12 ? h - 12 : h}:00 ${h >= 12 ? 'PM' : 'AM'}`;
                return (
                  <div key={idx} className="rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3">
                    <div className="font-bold tabular-nums text-[#7A5B0B]">{formatH(startH)} – {formatH(startH + 1)}</div>
                    <div className="mt-0.5 font-serif text-sm font-bold text-[#0F3D2E]">{t(planet, lang)}</div>
                  </div>
                );
              })}
            </div>
          </MithraCard>
        </>
      )}

      {(topic === 'privacy' || topic === 'terms' || topic === 'about' || topic === 'refund') && (
        <MithraCard className="p-6 space-y-3 text-sm leading-relaxed">
          <h2 className="font-serif text-xl font-bold text-[#0F3D2E]">
            {topic === 'privacy' && (lang === 'ta' ? 'தனியுரிமைக் கொள்கை (Privacy Policy)' : 'Privacy Policy')}
            {topic === 'terms' && (lang === 'ta' ? 'விதிமுறைகள் & நிபந்தனைகள்' : 'Terms and Conditions')}
            {topic === 'refund' && (lang === 'ta' ? 'பணத்தைத் திரும்பப் பெறும் கொள்கை (Refund Policy)' : 'Refund & Cancellation Policy')}
            {topic === 'about' && (lang === 'ta' ? 'வைஷ்யூ தமிழ் காலண்டர் பற்றி' : 'About Vaishyu Tamil Calendar')}
          </h2>
          {topic === 'refund' ? (
            <div className="space-y-3 text-xs leading-relaxed text-[#35443C]">
              <p>
                {lang === 'ta'
                  ? 'வைஷ்யூ தமிழ் காலண்டர் வழங்கும் அனைத்து டிஜிட்டல் சேவைகளுக்கும் தெளிவான மற்றும் நியாயமான பணத்தைத் திரும்பப் பெறும் விதிமுறைகள் பின்பற்றப்படுகின்றன:'
                  : 'Vaishyu Tamil Calendar follows transparent refund and cancellation rules across all digital services:'}
              </p>
              <ul className="space-y-2 rounded-xl border border-[#E5D4A6] bg-[#FDFBF4] p-4">
                <li>
                  <b>1. {lang === 'ta' ? 'தினசரி ராசி பலன் சந்தா (₹30 / 30 நாட்கள்):' : 'Daily Horoscope Subscription (₹30 / 30 Days):'}</b>{' '}
                  {lang === 'ta'
                    ? 'இரட்டைக் கட்டணம் (Duplicate charge) அல்லது தொழில்நுட்பக் கோளாறால் சந்தா செயல்படாமல் போனால் 48 மணி நேரத்திற்குள் முழுப் பணமும் திரும்ப வழங்கப்படும்.'
                    : 'Full refund within 48 hours for verified duplicate payments or failed activation. Active digital periods are non-refundable once unlocked.'}
                </li>
                <li>
                  <b>2. {lang === 'ta' ? 'திருமண பயோடேட்டா PDF (₹10):' : 'Matrimonial Biodata PDF (₹10):'}</b>{' '}
                  {lang === 'ta'
                    ? 'கட்டணம் செலுத்தும் முன்பு இலவச முன்னோட்டம் வழங்கப்படுகிறது. கட்டணம் முடிந்து PDF பதிவிறக்கம் தோல்வியடைந்தால் மீண்டும் உருவாக்கப்படும் அல்லது பணம் திருப்பித் தரப்படும்.'
                    : 'A free watermarked preview is provided before payment. Refunds apply only if payment succeeded and PDF delivery failed.'}
                </li>
                <li>
                  <b>3. {lang === 'ta' ? 'ஜோதிடர் பட்டியல் கட்டணம் (₹500+):' : 'Astrologer Directory Listings (₹500+):'}</b>{' '}
                  {lang === 'ta'
                    ? 'நிர்வாகி சான்றிதழ் சரிபார்ப்பில் விண்ணப்பம் நிராகரிக்கப்பட்டால் 5–7 வேலை நாட்களில் கட்டணம் திரும்ப வழங்கப்படும்.'
                    : 'If an astrologer application is rejected during Admin credential verification, paid listing fees are refunded within 5–7 business days.'}
                </li>
              </ul>
            </div>
          ) : (
            <p className="text-[#35443C]">
              {topic === 'privacy' && t(DEMO_SYSTEM_SETTINGS.privacySummary, lang)}
              {topic === 'terms' && t(DEMO_SYSTEM_SETTINGS.termsSummary, lang)}
              {topic === 'about' &&
                (lang === 'ta'
                  ? 'வைஷ்யூ தமிழ் காலண்டர் — தமிழ்நாடு மற்றும் உலகத் தமிழர்களுக்கான நிரந்தர பல்-ஆண்டு திருக்கணித பஞ்சாங்கம், ராசி பலன், திருமண பயோடேட்டா மற்றும் ஜோதிடர் சேவைத் தளம்.'
                  : 'Vaishyu Tamil Calendar — built for Tamil Nadu and global Tamil families as a permanent multi-year Thirukanitham Tamil Calendar, Panchangam, Horoscope, Matrimonial Biodata PDF Studio, and Verified Astrologer Directory.')}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE5CA] pt-3 text-xs text-[#6A746D]">
            <span>Default Location: {LOCATIONS[0].name.en}, {LOCATIONS[0].state.en} · Support: {DEMO_SYSTEM_SETTINGS.supportEmail}</span>
            <Link to="/delete-account" className="font-bold text-[#991B1B] underline">
              {lang === 'ta' ? 'கணக்கு நீக்கக் கோரிக்கை' : 'Request Account Deletion'}
            </Link>
          </div>
        </MithraCard>
      )}

      {topic === 'support' && (
        <MithraCard className="max-w-xl p-6 space-y-4 text-xs">
          <h2 className="font-serif text-xl font-bold text-[#0F3D2E]">
            {lang === 'ta' ? 'தொடர்பு & வாடிக்கையாளர் உதவி' : 'Contact Mithra Support'}
          </h2>
          <div className="rounded-xl bg-[#FDFBF4] border border-[#E6DEC8] p-3">
            <div><b>Email:</b> {DEMO_SYSTEM_SETTINGS.supportEmail}</div>
            <div><b>Phone:</b> {DEMO_SYSTEM_SETTINGS.supportPhone}</div>
          </div>
          <textarea
            rows={3}
            value={supportMsg}
            onChange={(e) => setSupportMsg(e.target.value)}
            placeholder={lang === 'ta' ? 'உங்கள் கேள்வி அல்லது கருத்தை எழுதவும்...' : 'Describe your question or feedback...'}
            className="w-full rounded-xl border border-[#DED6C1] p-3 text-sm"
          />
          <MithraButton
            variant="primary"
            onClick={() => {
              if (!supportMsg.trim()) return;
              setSupportMsg('');
              showToast(lang === 'ta' ? 'உங்கள் உதவி கோரிக்கை பதிவு செய்யப்பட்டது (Demo)' : 'Support ticket logged (Demo)');
            }}
          >
            {lang === 'ta' ? 'செய்தி அனுப்பு' : 'Send Support Message'}
          </MithraButton>
        </MithraCard>
      )}
    </div>
  );
}
