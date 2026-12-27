import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BellRing,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Crown,
  FileText,
  History,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { NAKSHATRAS, RASIS, t } from '@mithra/shared-utils';
import {
  DemoBadge,
  GoldenLotusDivider,
  HeritageCornerFlourish,
  HeritageCornerMandala,
  KolamPattern,
  MithraButton,
  MithraCard,
  MithraModal,
  MobilePageHeader,
  PillBadge,
  SectionTitle,
  ServiceEmblem,
} from '@mithra/ui';
import { useUserStore } from '../store/useUserStore';
import { useRasiPalanQuery } from '../lib/calendarQueries';

export function PremiumHubPage() {
  const { lang, subscriptionPlanPrice, subscriptionDurationDays, biodataTemplate, premiumSubscribed } = useUserStore();

  return (
    <div className="space-y-5">
      <MobilePageHeader
        title={lang === 'ta' ? 'மித்ரா பிரீமியம் சேவைகள்' : 'Mithra Premium Services'}
        subtitle={
          lang === 'ta'
            ? 'தனிப்பயன் தினசரி அறிக்கை, 1-பக்க பயோடேட்டா PDF & ஜோதிடர்கள்'
            : 'Personalized Daily Reports, 1-Page Biodata PDF & Astrologers'
        }
        rightAction={<DemoBadge lang={lang} />}
      />

      <section className="relative overflow-hidden rounded-3xl border border-[#E5D4A6] bg-gradient-to-b from-[#FFFDF7] via-[#FBF5E4] to-[#F6ECD4] p-4 shadow-[0_10px_28px_-14px_rgba(15,61,46,0.18)] sm:p-6">
        <HeritageCornerMandala side="left" className="absolute -left-4 -top-4 h-28 w-28 opacity-25" />
        <HeritageCornerMandala side="right" className="absolute -right-4 -top-4 h-28 w-28 opacity-25" />

        <div className="relative z-10 mb-5 text-center">
          <h2 className="font-serif text-lg font-extrabold text-[#093726] sm:text-2xl">
            {lang === 'ta' ? 'சிறப்பு பிரீமியம் திட்டங்கள்' : 'Exclusive Premium Offerings'}
          </h2>
          <GoldenLotusDivider className="my-2" />
        </div>

        <div className="relative z-10 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Service 1: Daily Horoscope Subscription */}
          <div
            style={{ background: 'radial-gradient(circle at 50% 15%, #13573E 0%, #0A3C2A 55%, #06281C 100%)' }}
            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-[#D9B14C] p-5 text-white shadow-[0_12px_26px_-10px_rgba(6,40,28,0.5)] transition duration-200 hover:-translate-y-1 hover:border-[#F4DA84]"
          >
            <HeritageCornerFlourish className="absolute bottom-0 left-0 h-14 w-16 opacity-55" />
            <div className="relative z-10">
              <div className="flex items-center justify-between gap-2">
                <PillBadge tone="gold">
                  <Crown className="h-3 w-3" /> {lang === 'ta' ? 'பிரீமியம் 1' : 'Premium 1'}
                </PillBadge>
                {premiumSubscribed && <PillBadge tone="green">ACTIVE (Demo)</PillBadge>}
              </div>
              <div className="mt-4 flex justify-center">
                <ServiceEmblem kind="premium" size={64} />
              </div>
              <h3 className="mt-3 text-center font-serif text-lg font-extrabold text-white">
                {lang === 'ta' ? 'தினசரி ராசி பலன் சந்தா' : 'Daily Horoscope Subscription'}
              </h3>
              <div className="mt-1.5 flex items-baseline justify-center gap-1.5">
                <span className="font-serif text-3xl font-extrabold text-[#F4DA84]">₹{subscriptionPlanPrice}</span>
                <span className="text-xs text-[#DCE9E2]">/ {subscriptionDurationDays} {lang === 'ta' ? 'நாட்கள் (தினம் ₹1)' : 'days (₹1/day)'}</span>
              </div>
              <ul className="mt-4 space-y-2 border-t border-[#E5C158]/25 pt-3.5 text-xs text-[#E3EFE8]">
                <li>• {lang === 'ta' ? 'தினமும் 12:00 AM IST நேரத்திற்கு சிறப்பு அறிவிப்பு' : 'Delivered every midnight at 12:00 AM IST'}</li>
                <li>• {lang === 'ta' ? '10 விரிவான பிரிவுகள் (தொழில், நிதி, குடும்பம், ஆரோக்கியம், பரிகாரம்)' : '10 detailed categories + Lucky Number, Colour & Remedy'}</li>
                <li>• {lang === 'ta' ? '7-நாள் பாதுகாப்பான அறிக்கை வரலாறு' : 'Rolling 7-day personalized report history'}</li>
              </ul>
            </div>
            <div className="relative z-10 mt-5">
              <Link to="/premium/daily-horoscope">
                <MithraButton variant="gold" className="w-full">
                  {premiumSubscribed
                    ? lang === 'ta' ? 'இன்றைய பலனைத் திற' : 'Open Subscriber Feed'
                    : lang === 'ta' ? `₹${subscriptionPlanPrice} சந்தா காண்க` : `Explore ₹${subscriptionPlanPrice} Plan`}
                  <ArrowRight className="h-4 w-4" />
                </MithraButton>
              </Link>
            </div>
          </div>

          {/* Service 2: Matrimonial Biodata PDF */}
          <div
            style={{ background: 'radial-gradient(circle at 50% 15%, #13573E 0%, #0A3C2A 55%, #06281C 100%)' }}
            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-[#D9B14C] p-5 text-white shadow-[0_12px_26px_-10px_rgba(6,40,28,0.5)] transition duration-200 hover:-translate-y-1 hover:border-[#F4DA84]"
          >
            <HeritageCornerFlourish className="absolute bottom-0 left-0 h-14 w-16 opacity-55" />
            <div className="relative z-10">
              <div className="flex items-center justify-between gap-2">
                <PillBadge tone="gold">
                  <FileText className="h-3 w-3" /> {lang === 'ta' ? 'பிரீமியம் 2' : 'Premium 2'}
                </PillBadge>
              </div>
              <div className="mt-4 flex justify-center">
                <ServiceEmblem kind="services" size={64} />
              </div>
              <h3 className="mt-3 text-center font-serif text-lg font-extrabold text-white">
                {lang === 'ta' ? 'திருமண சுயவிவரம் PDF' : 'Matrimonial Biodata PDF'}
              </h3>
              <div className="mt-1.5 flex items-baseline justify-center gap-1.5">
                <span className="font-serif text-3xl font-extrabold text-[#F4DA84]">₹{biodataTemplate.priceInr}</span>
                <span className="text-xs text-[#DCE9E2]">/ {lang === 'ta' ? '1-பக்க PDF உருவாக்கம்' : 'per 1-page PDF'}</span>
              </div>
              <ul className="mt-4 space-y-2 border-t border-[#E5C158]/25 pt-3.5 text-xs text-[#E3EFE8]">
                <li>• {lang === 'ta' ? 'தமிழ் & ஆங்கிலம் — 1 பக்க உயர் தர வடிவமைப்பு' : 'Strict 1-page print-ready Tamil & English layouts'}</li>
                <li>• {lang === 'ta' ? 'கைமுறை தென்னிந்திய ராசி & நவாம்ச கட்டம் அமைப்பி' : 'Manual South Indian 12-house Rasi & Navamsa chart editor'}</li>
                <li>• {lang === 'ta' ? 'கட்டணத்திற்கு முன் இலவச Watermark முன்னோட்டம்' : 'Free watermarked preview before mock ₹10 unlock'}</li>
              </ul>
            </div>
            <div className="relative z-10 mt-5">
              <Link to="/premium/biodata">
                <MithraButton variant="gold" className="w-full">
                  {lang === 'ta' ? 'பயோடேட்டா உருவாக்குக' : 'Open Biodata Studio'}
                  <ArrowRight className="h-4 w-4" />
                </MithraButton>
              </Link>
            </div>
          </div>

          {/* Service 3: Astrologer Marketplace Listing */}
          <div
            style={{ background: 'radial-gradient(circle at 50% 15%, #13573E 0%, #0A3C2A 55%, #06281C 100%)' }}
            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-[#D9B14C] p-5 text-white shadow-[0_12px_26px_-10px_rgba(6,40,28,0.5)] transition duration-200 hover:-translate-y-1 hover:border-[#F4DA84]"
          >
            <HeritageCornerFlourish className="absolute bottom-0 left-0 h-14 w-16 opacity-55" />
            <div className="relative z-10">
              <div className="flex items-center justify-between gap-2">
                <PillBadge tone="gold">
                  <Users className="h-3 w-3" /> {lang === 'ta' ? 'பிரீமியம் 3' : 'Premium 3'}
                </PillBadge>
              </div>
              <div className="mt-4 flex justify-center">
                <ServiceEmblem kind="astrologers" size={64} />
              </div>
              <h3 className="mt-3 text-center font-serif text-lg font-extrabold text-white">
                {lang === 'ta' ? 'ஜோதிடர் விளம்பர சந்தை' : 'Astrologer Marketplace'}
              </h3>
              <div className="mt-1.5 flex items-baseline justify-center gap-1.5">
                <span className="font-serif text-3xl font-extrabold text-[#F4DA84]">₹500+</span>
                <span className="text-xs text-[#DCE9E2]">/ {lang === 'ta' ? 'தொடக்க கட்டணம்' : 'starting Basic plan'}</span>
              </div>
              <ul className="mt-4 space-y-2 border-t border-[#E5C158]/25 pt-3.5 text-xs text-[#E3EFE8]">
                <li>• {lang === 'ta' ? 'சான்றிதழ் சரிபார்ப்பு + நிர்வாகி ஒப்புதல் கட்டாயம்' : 'Admin certificate verification & approval workflow'}</li>
                <li>• {lang === 'ta' ? 'நகரம், மாவட்டம், பல மாவட்ட & அகில இந்திய இலக்கு' : 'City, District, Multi-District, State & All India targeting'}</li>
                <li>• {lang === 'ta' ? 'நேரடி WhatsApp & Call பொத்தான்கள் + கிளிக் பகுப்பாய்வு' : 'Direct WhatsApp & Call buttons with click analytics'}</li>
              </ul>
            </div>
            <div className="relative z-10 mt-5">
              <Link to="/astrologers?tab=partner">
                <MithraButton variant="gold" className="w-full">
                  {lang === 'ta' ? 'ஜோதிடர் பதிவு & திட்டங்கள்' : 'Register as Astrologer'}
                  <ArrowRight className="h-4 w-4" />
                </MithraButton>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export function DailyHoroscopeSubPage() {
  const navigate = useNavigate();
  const {
    lang,
    isAuthenticated,
    user,
    premiumSubscribed,
    premiumExpiresAt,
    subscriptionPlanPrice,
    subscriptionDurationDays,
    activatePremiumSubscription,
  } = useUserStore();

  const [payModal, setPayModal] = useState(false);
  const [selectedDayOffset, setSelectedDayOffset] = useState(0);

  const handleOpenSubscribe = () => {
    if (!isAuthenticated) {
      navigate('/login?returnTo=%2Fpremium%2Fdaily-horoscope');
      return;
    }
    setPayModal(true);
  };

  const userRasi = RASIS.find((r) => r.code === (user.rasiCode ?? 2)) ?? RASIS[1];
  const userNak = NAKSHATRAS.find((n) => n.code === (user.nakshatraCode ?? 4)) ?? NAKSHATRAS[3];

  // Generate 7-day rolling retention window relative to selectedDate
  const historyDays = Array.from({ length: 7 }).map((_, idx) => {
    const [sy, sm, sd] = (useUserStore.getState().selectedDate || '2026-12-25').split('-').map(Number);
    const dt = new Date(Date.UTC(sy, sm - 1, sd - idx));
    const iso = dt.toISOString().slice(0, 10);
    return {
      offset: idx,
      date: iso,
      deliveredAt: `${iso} 12:00 AM IST`,
    };
  });
  const selectedReportDate = historyDays[selectedDayOffset]?.date ?? historyDays[0].date;
  const rasiQuery = useRasiPalanQuery('daily', userRasi.code);
  const baseHoro = rasiQuery.data?.items.find((h) => h.rasiCode === userRasi.code) ?? null;

  return (
    <div className="space-y-4">
      <MobilePageHeader
        title={lang === 'ta' ? 'தனிப்பயன் தினசரி ஜோதிட அறிக்கை' : 'Personalized Daily Astrology Reports'}
        subtitle={
          lang === 'ta'
            ? `₹${subscriptionPlanPrice} / ${subscriptionDurationDays} நாட்கள் · 7-நாள் பாதுகாப்பான அணுகல்`
            : `₹${subscriptionPlanPrice} / ${subscriptionDurationDays} Days · 7-Day Rolling Retention`
        }
        rightAction={<DemoBadge lang={lang} />}
      />

      {/* 7-Day Retention Rolling Strip Preview */}
      <MithraCard className="p-3.5 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-[#0F3D2E]">
            {lang === 'ta' ? '7-நாள் தனிப்பயன் அறிக்கை பட்டியல்' : '7-Day Rolling Personalized Reports'}
          </span>
          <PillBadge tone="gold">
            {lang === 'ta' ? '7 நாட்கள் சேமிப்பு' : 'Auto-expires in 7d'}
          </PillBadge>
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
          {historyDays.slice(0, 7).map((hd, i) => {
            const daysLeft = 7 - i;
            const active = selectedDayOffset === hd.offset;
            return (
              <button
                key={hd.date}
                type="button"
                onClick={() => setSelectedDayOffset(hd.offset)}
                className={`min-w-[84px] shrink-0 rounded-2xl border px-3 py-2 text-center transition active:scale-95 ${
                  active
                    ? 'border-[#0F3D2E] bg-[#0F3D2E] text-white'
                    : 'border-[#EAE3D2] bg-[#FAF7F0] text-[#15241E]'
                }`}
              >
                <div className="text-[11px] font-bold tabular-nums">{hd.date.slice(5)}</div>
                <div className={`mt-0.5 text-[10px] ${active ? 'text-[#E5C76B]' : 'text-[#55645C]'}`}>
                  {lang === 'ta' ? `${daysLeft} நாள் மீதம்` : `${daysLeft}d left`}
                </div>
              </button>
            );
          })}
        </div>
      </MithraCard>

      {/* Status & Pipeline Banner */}
      <MithraCard ornate className="relative overflow-hidden bg-gradient-to-br from-[#08241B] via-[#0F3D2E] to-[#16533F] p-5 text-[#FAF7F0]">
        <KolamPattern className="absolute -right-12 -top-12 h-44 w-44" />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <PillBadge tone={premiumSubscribed ? 'green' : 'gold'}>
                {premiumSubscribed
                  ? lang === 'ta' ? 'செயலில் உள்ளது (ACTIVE DEMO)' : 'ACTIVE SUBSCRIPTION (DEMO)'
                  : lang === 'ta' ? `₹${subscriptionPlanPrice} / ${subscriptionDurationDays} நாட்கள் (₹1/நாள்)` : `₹${subscriptionPlanPrice} / ${subscriptionDurationDays} Days (₹1/day)`}
              </PillBadge>
              <span className="text-xs text-[#E5C76B]">
                {t(userRasi.name, lang)} · {t(userNak.name, lang)}
              </span>
            </div>
            <h1 className="font-serif text-xl font-extrabold sm:text-2xl">
              {premiumSubscribed
                ? lang === 'ta'
                  ? 'உங்கள் இன்றைய சிறப்பு 10-அம்ச ராசி பலன் தயார்!'
                  : "Your Personalized Daily 10-Point Guidance is Unlocked!"
                : lang === 'ta'
                  ? 'ஒவ்வொரு நாளும் நள்ளிரவு 12:00 AM IST-க்கு சிறப்பு ராசி பலன் பெறுங்கள்'
                  : 'Receive Pre-Validated Daily Predictions Every Night at 12:00 AM IST'}
            </h1>
            <p className="text-xs text-[#E6F2ED]">
              {premiumSubscribed
                ? lang === 'ta'
                  ? `சந்தா முடிவு தேதி: ${premiumExpiresAt} · 7-நாள் பாதுகாப்பான அறிக்கை வரலாறு`
                  : `Valid until: ${premiumExpiresAt} · 7-day rolling report retention enabled`
                : lang === 'ta'
                  ? 'இரவு 10 PM தயாரிப்பு → இரவு 11 PM சரிபார்ப்பு → நள்ளிரவு 12:00 AM IST அறிவிப்பு.'
                  : 'Backend workflow: 10 PM pre-generation → 11 PM validation → 12:00 AM IST push delivery.'}
            </p>
          </div>

          {!premiumSubscribed ? (
            <MithraButton variant="gold" size="lg" onClick={handleOpenSubscribe}>
              <Crown className="h-4 w-4" />
              {lang === 'ta' ? `₹${subscriptionPlanPrice} சந்தா சேர் (Demo)` : `Subscribe ₹${subscriptionPlanPrice} (Mock Pay)`}
            </MithraButton>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-[#E5C76B]/40 bg-white/10 px-3.5 py-2 text-xs">
              <BellRing className="h-4 w-4 text-[#E5C76B]" />
              <span>12:00 AM IST Push: ON</span>
            </div>
          )}
        </div>
      </MithraCard>

      {/* Active Daily Content OR Locked Preview */}
      {premiumSubscribed ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Today's / Selected Archive Day Prediction */}
          <MithraCard className="p-5 lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DEC8] pb-3">
              <div>
                <div className="text-xs font-bold text-[#7A5B0B]">
                  <CalendarCheck className="mr-1 inline h-3.5 w-3.5" />
                  {historyDays[selectedDayOffset].date} · {t(userRasi.name, lang)} ({t(userNak.name, lang)})
                </div>
                <h2 className="font-serif text-lg font-bold text-[#0F3D2E]">
                  {lang === 'ta' ? 'நட்சத்திர அடிப்படையிலான தினசரி பலன் (10 அம்சங்கள்)' : 'Nakshatra-Keyed Daily Prediction (10 Sections)'}
                </h2>
              </div>
              <PillBadge tone="green">Delivered 12:00 AM IST</PillBadge>
            </div>

            {!baseHoro ? (
              <div className="rounded-xl border border-[#C59B27]/40 bg-[#FFFDF7] p-5 text-center text-xs font-bold text-[#7A5B0B]">
                {rasiQuery.isLoading
                  ? lang === 'ta' ? 'அறிக்கை ஏற்றுகிறது…' : 'Loading report…'
                  : lang === 'ta'
                    ? `${selectedReportDate} தேதிக்கான தனிப்பயன் தினசரி அறிக்கை தற்போது கிடைக்கவில்லை.`
                    : `Personalized daily astrology report is currently unavailable for ${selectedReportDate}.`}
              </div>
            ) : (
            <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              {[
                { k: { ta: '1. பொதுப் பலன்', en: '1. General' }, v: baseHoro.general },
                { k: { ta: '2. தொழில் & வணிகம்', en: '2. Work & Business' }, v: baseHoro.workBusiness },
                { k: { ta: '3. நிதி', en: '3. Finance' }, v: baseHoro.finance },
                { k: { ta: '4. குடும்பம்', en: '4. Family' }, v: baseHoro.family },
                { k: { ta: '5. திருமணம்', en: '5. Marriage' }, v: baseHoro.marriage },
                { k: { ta: '6. கல்வி', en: '6. Education' }, v: baseHoro.education },
                { k: { ta: '7. ஆரோக்கியம்', en: '7. Health' }, v: baseHoro.health },
              ].map((item, i) => (
                <div key={i} className="rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3">
                  <div className="font-bold text-[#0F3D2E]">{t(item.k, lang)}</div>
                  <p className="mt-1 leading-relaxed text-[#35443C]">{t(item.v, lang)}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-xl bg-[#FBF3DC] p-3 border border-[#C59B27]/40">
                <div className="font-bold text-[#7A5B0B]">8. {lang === 'ta' ? 'அதிர்ஷ்ட எண்' : 'Lucky Number'}</div>
                <div className="mt-1 font-serif text-xl font-extrabold text-[#0F3D2E]">
                  {baseHoro.luckyNumber}
                </div>
              </div>
              <div className="rounded-xl bg-[#FBF3DC] p-3 border border-[#C59B27]/40">
                <div className="font-bold text-[#7A5B0B]">9. {lang === 'ta' ? 'அதிர்ஷ்ட நிறம்' : 'Lucky Colour'}</div>
                <div className="mt-1 font-serif text-base font-extrabold text-[#0F3D2E]">{t(baseHoro.luckyColour, lang)}</div>
              </div>
              <div className="rounded-xl bg-[#E6F2ED] p-3 border border-[#0F3D2E]/25">
                <div className="font-bold text-[#0F3D2E]">10. {lang === 'ta' ? 'இன்றைய பரிகாரம்' : 'Remedy'}</div>
                <p className="mt-1 text-[#1C2A24]">{t(baseHoro.remedy, lang)}</p>
              </div>
            </div>
            </>
            )}
          </MithraCard>

          {/* 7-Day Retention Sidebar */}
          <MithraCard className="p-4 lg:col-span-4">
            <div className="mb-3 flex items-center gap-2 font-serif text-sm font-bold text-[#0F3D2E]">
              <History className="h-4 w-4 text-[#C59B27]" />
              {lang === 'ta' ? '7-நாள் அறிக்கை வரலாறு' : '7-Day Retention History'}
            </div>
            <div className="max-h-[440px] space-y-1.5 overflow-y-auto pr-1">
              {historyDays.map((d) => (
                <button
                  key={d.date}
                  type="button"
                  onClick={() => setSelectedDayOffset(d.offset)}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                    selectedDayOffset === d.offset
                      ? 'border-[#0F3D2E] bg-[#0F3D2E] text-[#FBF3DC]'
                      : 'border-[#E6DEC8] bg-[#FDFBF4] text-[#1C2A24] hover:border-[#C59B27]'
                  }`}
                >
                  <span className="font-bold tabular-nums">{d.date}</span>
                  <span className="text-[10px] opacity-80">
                    {d.offset === 0 ? (lang === 'ta' ? 'இன்று' : 'Today') : d.deliveredAt.slice(0, 10)}
                  </span>
                </button>
              ))}
            </div>
          </MithraCard>
        </div>
      ) : (
        <MithraCard className="p-6 text-center">
          <Lock className="mx-auto h-10 w-10 text-[#C59B27]" />
          <h3 className="mt-3 font-serif text-lg font-bold text-[#0F3D2E]">
            {lang === 'ta' ? 'தினசரி பிரீமியம் ராசி பலன் பூட்டப்பட்டுள்ளது' : 'Unlock Your Personalized Daily Astrology Reports'}
          </h3>
          <p className="mx-auto mt-1.5 max-w-xl text-xs text-[#5C665E]">
            {lang === 'ta'
              ? '₹30 மாதிரி கட்டணத்தை இயக்கி இன்றைய 10-அம்ச சிறப்பு பலனையும் 7-நாள் வரலாற்றையும் உடனே சோதிக்கவும்.'
              : 'Click below to simulate the ₹30 subscription checkout and explore today’s 10-section report with 7-day rolling retention.'}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3 text-xs text-[#4A564E]">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FDFBF4] border border-[#E6DEC8] px-3 py-1">
              <Clock className="h-3.5 w-3.5 text-[#0F3D2E]" /> 10:00 PM Pre-Gen
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FDFBF4] border border-[#E6DEC8] px-3 py-1">
              <ShieldCheck className="h-3.5 w-3.5 text-[#0F3D2E]" /> 11:00 PM Validation
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FDFBF4] border border-[#E6DEC8] px-3 py-1">
              <Sparkles className="h-3.5 w-3.5 text-[#C59B27]" /> 12:00 AM IST Push
            </span>
          </div>
          <MithraButton variant="gold" className="mt-5" onClick={handleOpenSubscribe}>
            {lang === 'ta' ? `₹${subscriptionPlanPrice} மாதிரி கட்டணம் செலுத்துக` : `Proceed to Mock ₹${subscriptionPlanPrice} Checkout`}
          </MithraButton>
        </MithraCard>
      )}

      {/* Mock Payment Confirmation Modal */}
      <MithraModal
        open={payModal}
        onClose={() => setPayModal(false)}
        title={lang === 'ta' ? 'மாதிரி கட்டண உறுதிப்படுத்தல் (Mock Payment)' : 'Mock Payment Checkout (Prototype Only)'}
        subtitle={lang === 'ta' ? 'உண்மையான பணம் எதுவும் பிடித்தம் செய்யப்படாது' : 'Simulated checkout — no live payment gateway connected'}
      >
        <div className="space-y-4 text-sm">
          <div className="rounded-xl border border-[#C59B27]/50 bg-[#FBF3DC]/70 p-4 space-y-1.5">
            <div className="flex justify-between">
              <span className="text-[#5C4408]">{lang === 'ta' ? 'திட்டம்:' : 'Plan:'}</span>
              <span className="font-bold text-[#0F3D2E]">{lang === 'ta' ? 'தினசரி ராசி பலன் (30 நாட்கள்)' : 'Daily Horoscope (30 Days)'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5C4408]">{lang === 'ta' ? 'கட்டணம்:' : 'Amount:'}</span>
              <span className="font-serif text-lg font-extrabold text-[#0F3D2E]">₹{subscriptionPlanPrice}.00</span>
            </div>
          </div>
          <MithraButton
            variant="gold"
            size="lg"
            className="w-full"
            onClick={() => {
              activatePremiumSubscription();
              setPayModal(false);
            }}
          >
            <CheckCircle2 className="h-4 w-4" />
            {lang === 'ta' ? 'மாதிரி UPI கட்டணத்தை முடி (Success)' : 'Simulate Verified UPI Payment'}
          </MithraButton>
        </div>
      </MithraModal>
    </div>
  );
}
