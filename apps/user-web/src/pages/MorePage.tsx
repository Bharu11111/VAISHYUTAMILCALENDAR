import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Star } from 'lucide-react';
import { useUserStore } from '../store/useUserStore';

type MoreIconKind =
  | 'nakshatra'
  | 'muhurtham'
  | 'festivals'
  | 'vratham'
  | 'calculator'
  | 'jathagam'
  | 'marriage'
  | 'numerology'
  | 'temples'
  | 'spiritual'
  | 'reminders'
  | 'favorites'
  | 'premium'
  | 'language'
  | 'settings'
  | 'support';

function MoreCardIcon({ kind }: { kind: MoreIconKind }) {
  const g = `mcG-${kind}`;
  return (
    <svg
      width="42"
      height="42"
      viewBox="0 0 56 56"
      fill="none"
      aria-hidden="true"
      className="h-10 w-10 shrink-0 drop-shadow-[0_2px_5px_rgba(0,0,0,0.45)] sm:h-11 sm:w-11"
    >
      <defs>
        <linearGradient id={g} x1="8" y1="6" x2="48" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF5B8" />
          <stop offset="50%" stopColor="#F2C94C" />
          <stop offset="100%" stopColor="#B88214" />
        </linearGradient>
      </defs>

      {kind === 'nakshatra' && (
        <g>
          <circle cx="28" cy="28" r="23" stroke={`url(#${g})`} strokeWidth="2.4" />
          <circle cx="28" cy="28" r="18" stroke="#DFB852" strokeWidth="1" strokeDasharray="3 3" />
          <path d="M28 10L32.4 22.5L45.5 23.2L35.2 31.4L38.8 44L28 36.8L17.2 44L20.8 31.4L10.5 23.2L23.6 22.5L28 10Z" fill={`url(#${g})`} stroke="#7A4F06" strokeWidth="1" />
        </g>
      )}

      {kind === 'muhurtham' && (
        <g>
          <path d="M28 7C31.5 10.5 31.5 15 28 18C24.5 15 24.5 10.5 28 7Z" fill="#D97706" stroke="#F4DA84" strokeWidth="1" />
          <path d="M16 19C19 13 24 12 28 17M40 19C37 13 32 12 28 17" stroke="#22C55E" strokeWidth="3.2" strokeLinecap="round" />
          <rect x="19" y="18" width="18" height="5" rx="2.5" fill={`url(#${g})`} />
          <path d="M18 23C12 28 12 39 18 45C22 48 34 48 38 45C44 39 44 28 38 23H18Z" fill={`url(#${g})`} stroke="#7A4F06" strokeWidth="1.3" />
          <path d="M16 33Q28 38 40 33" stroke="#9A3412" strokeWidth="1.8" fill="none" />
        </g>
      )}

      {kind === 'festivals' && (
        <g>
          {/* Temple Chariot (Ther) */}
          <path d="M28 6L33 14H23L28 6Z" fill={`url(#${g})`} />
          <path d="M17 20C19 14 37 14 39 20H17Z" fill="#EA580C" stroke="#F4DA84" strokeWidth="1.2" />
          <rect x="15" y="20" width="26" height="17" rx="2" fill={`url(#${g})`} stroke="#7A4F06" strokeWidth="1.2" />
          <rect x="21" y="23" width="14" height="11" rx="1.5" fill="#073623" />
          <rect x="12" y="37" width="32" height="5" rx="2" fill="#D97706" />
          <circle cx="19" cy="45" r="5" fill={`url(#${g})`} stroke="#7A4F06" strokeWidth="1.5" />
          <circle cx="37" cy="45" r="5" fill={`url(#${g})`} stroke="#7A4F06" strokeWidth="1.5" />
        </g>
      )}

      {kind === 'vratham' && (
        <g>
          <path d="M28 7C33.5 15.5 35.5 20.5 35.5 25C35.5 29 32.2 32 28 32C23.8 32 20.5 29 20.5 25C20.5 20.5 22.5 15.5 28 7Z" fill="#FDE047" />
          <path d="M28 16C30.2 19.6 31.2 22.2 31.2 25C31.2 27 29.8 28.4 28 28.4C26.2 28.4 24.8 27 24.8 25C24.8 22.2 25.8 19.6 28 16Z" fill="#FFFDF4" />
          <path d="M9 33C13.5 41 20 44.5 28 44.5C36 44.5 42.5 41 47 33C41.5 34.8 35 35.8 28 35.8C21 35.8 14.5 34.8 9 33Z" fill={`url(#${g})`} stroke="#7A4F06" strokeWidth="1.2" />
          <rect x="19" y="45" width="18" height="3.5" rx="1.75" fill="#B88214" />
        </g>
      )}

      {kind === 'calculator' && (
        <g>
          <rect x="12" y="7" width="32" height="42" rx="5" fill={`url(#${g})`} stroke="#7A4F06" strokeWidth="1.5" />
          <rect x="17" y="12" width="22" height="9" rx="2" fill="#073623" />
          {[0, 1, 2].map((r) =>
            [0, 1, 2].map((c) => (
              <rect
                key={`${r}-${c}`}
                x={17 + c * 8}
                y={25 + r * 7}
                width="5.5"
                height="4.8"
                rx="1.2"
                fill="#073623"
              />
            ))
          )}
        </g>
      )}

      {kind === 'jathagam' && (
        <g>
          <rect x="8" y="8" width="40" height="40" rx="4" fill={`url(#${g})`} stroke="#7A4F06" strokeWidth="1.5" />
          <path d="M18 8V48M28 8V48M38 8V48M8 18H48M8 28H48M8 38H48" stroke="#7A4F06" strokeWidth="1.4" />
          <rect x="18" y="18" width="20" height="20" fill="#FFF5C0" stroke="#7A4F06" strokeWidth="1.4" />
          <circle cx="28" cy="28" r="4" fill="#B88214" />
        </g>
      )}

      {kind === 'marriage' && (
        <g>
          <circle cx="22" cy="30" r="12" stroke={`url(#${g})`} strokeWidth="4.8" fill="none" />
          <circle cx="35" cy="27" r="12" stroke={`url(#${g})`} strokeWidth="4.8" fill="none" />
          <circle cx="35" cy="15" r="3" fill="#FFFDF4" />
        </g>
      )}

      {kind === 'numerology' && (
        <g>
          <rect x="20" y="7" width="18" height="18" rx="4" fill="#EF4444" stroke="#F4DA84" strokeWidth="1.4" />
          <text x="29" y="21" textAnchor="middle" fill="#FFFFFF" fontWeight="800" fontSize="13">3</text>
          <rect x="8" y="21" width="18" height="18" rx="4" fill="#3B82F6" stroke="#F4DA84" strokeWidth="1.4" />
          <text x="17" y="35" textAnchor="middle" fill="#FFFFFF" fontWeight="800" fontSize="13">2</text>
          <rect x="30" y="20" width="18" height="18" rx="4" fill="#EAB308" stroke="#FFF5B8" strokeWidth="1.4" />
          <text x="39" y="34" textAnchor="middle" fill="#073623" fontWeight="800" fontSize="13">9</text>
          <rect x="19" y="32" width="18" height="18" rx="4" fill="#22C55E" stroke="#F4DA84" strokeWidth="1.4" />
          <text x="28" y="46" textAnchor="middle" fill="#FFFFFF" fontWeight="800" fontSize="13">6</text>
        </g>
      )}

      {kind === 'temples' && (
        <g>
          <rect x="9" y="41" width="38" height="9" rx="1.5" fill={`url(#${g})`} stroke="#7A4F06" strokeWidth="1" />
          <rect x="24" y="43" width="8" height="7" fill="#073623" />
          <polygon points="12,41 44,41 41,32 15,32" fill={`url(#${g})`} stroke="#7A4F06" strokeWidth="1" />
          <polygon points="15,32 41,32 38,24 18,24" fill={`url(#${g})`} stroke="#7A4F06" strokeWidth="1" />
          <polygon points="18,24 38,24 35,17 21,17" fill={`url(#${g})`} stroke="#7A4F06" strokeWidth="1" />
          <path d="M20 17C22 10 34 10 36 17H20Z" fill={`url(#${g})`} />
          <circle cx="24" cy="9" r="1.7" fill="#FFF5B8" />
          <circle cx="28" cy="7.5" r="2" fill="#FFF5B8" />
          <circle cx="32" cy="9" r="1.7" fill="#FFF5B8" />
        </g>
      )}

      {kind === 'spiritual' && (
        <text
          x="28"
          y="41"
          textAnchor="middle"
          fill={`url(#${g})`}
          fontFamily="serif"
          fontWeight="800"
          fontSize="38"
        >
          ॐ
        </text>
      )}

      {kind === 'reminders' && (
        <g>
          <circle cx="28" cy="10" r="3.2" fill={`url(#${g})`} />
          <path d="M28 13C19 13 15 20 14 31L10 38H46L42 31C41 20 37 13 28 13Z" fill={`url(#${g})`} stroke="#7A4F06" strokeWidth="1.4" />
          <circle cx="28" cy="43" r="4.8" fill="#D97706" stroke="#F4DA84" strokeWidth="1.4" />
        </g>
      )}

      {kind === 'favorites' && (
        <path
          d="M28 47C28 47 9 35.5 9 21.5C9 14.5 14.2 10 20.2 10C24 10 26.8 12 28 14.5C29.2 12 32 10 35.8 10C41.8 10 47 14.5 47 21.5C47 35.5 28 47 28 47Z"
          fill="#EF4444"
          stroke="#FCA5A5"
          strokeWidth="1.6"
        />
      )}

      {kind === 'premium' && (
        <g>
          <path d="M8 38L12 18L22 27L28 13L34 27L44 18L48 38H8Z" fill={`url(#${g})`} stroke="#7A4F06" strokeWidth="1.3" strokeLinejoin="round" />
          <rect x="10" y="40.5" width="36" height="4.8" rx="2.4" fill="#D97706" />
          <circle cx="28" cy="10" r="2.6" fill="#FFF7D6" />
          <circle cx="12" cy="15" r="2.2" fill="#F4DA84" />
          <circle cx="44" cy="15" r="2.2" fill="#F4DA84" />
        </g>
      )}

      {kind === 'language' && (
        <g>
          <rect x="8" y="11" width="24" height="22" rx="5" fill={`url(#${g})`} stroke="#7A4F06" strokeWidth="1.2" />
          <text x="20" y="27" textAnchor="middle" fill="#073623" fontWeight="800" fontSize="14">A</text>
          <rect x="24" y="23" width="24" height="22" rx="5" fill="#3B82F6" stroke="#F4DA84" strokeWidth="1.4" />
          <text x="36" y="39" textAnchor="middle" fill="#FFFFFF" fontWeight="800" fontSize="13">த</text>
        </g>
      )}

      {kind === 'settings' && (
        <g>
          <path
            d="M24 7H32L33.8 13.2L39.2 15.5L44.8 12.2L50.4 17.8L47.1 23.4L49.4 28.8L55 30.6V38.6L49.4 40.4L47.1 45.8L50.4 51.4"
            fill="none"
          />
          <circle cx="28" cy="28" r="15" stroke={`url(#${g})`} strokeWidth="7" strokeDasharray="7 4.7" />
          <circle cx="28" cy="28" r="10.5" fill={`url(#${g})`} />
          <circle cx="28" cy="28" r="5.5" fill="#073623" />
        </g>
      )}

      {kind === 'support' && (
        <g>
          <path d="M13 30V27C13 18.7 19.7 12 28 12C36.3 12 43 18.7 43 27V30" stroke={`url(#${g})`} strokeWidth="4.2" strokeLinecap="round" fill="none" />
          <rect x="9" y="27" width="8" height="14" rx="4" fill={`url(#${g})`} />
          <rect x="39" y="27" width="8" height="14" rx="4" fill={`url(#${g})`} />
          <path d="M42 40C42 45 36 47 30 47" stroke={`url(#${g})`} strokeWidth="3" strokeLinecap="round" fill="none" />
          <circle cx="29" cy="47" r="2.8" fill="#FFF5B8" />
        </g>
      )}
    </svg>
  );
}

function GoldLotusAccent() {
  return (
    <svg width="34" height="22" viewBox="0 0 42 26" fill="none" aria-hidden="true" className="shrink-0">
      <path d="M21 2C24 8 24.5 13 21 20C17.5 13 18 8 21 2Z" fill="#FDE047" />
      <path d="M21 20C14 17 10.5 12 10.5 7.5C16.5 9.5 19.5 14 21 20Z" fill="#F2C94C" />
      <path d="M21 20C28 17 31.5 12 31.5 7.5C25.5 9.5 22.5 14 21 20Z" fill="#F2C94C" />
      <path d="M21 22C12 21 5.5 17.5 3.5 13.5C10.5 14 16.5 16.5 21 22Z" fill="#D49A1A" />
      <path d="M21 22C30 21 36.5 17.5 38.5 13.5C31.5 14 25.5 16.5 21 22Z" fill="#D49A1A" />
    </svg>
  );
}

export function MorePage() {
  const { lang, setLang, showToast } = useUserStore();

  const cards: {
    kind: MoreIconKind;
    to?: string;
    onClick?: () => void;
    title: { ta: string; en: string };
    desc: { ta: string; en: string };
  }[] = [
    {
      kind: 'nakshatra',
      to: '/nakshatra',
      title: { ta: 'நட்சத்திர பலன்கள்', en: 'Nakshatra Palan' },
      desc: { ta: '27 நட்சத்திரங்களின் பலன்கள்', en: '27 Star Predictions' },
    },
    {
      kind: 'muhurtham',
      to: '/good-times',
      title: { ta: 'நல்ல நேரம் & கௌரி', en: 'Good Times & Gowri' },
      desc: { ta: 'நல்ல நேரம், ராகு, 16 கௌரி பஞ்சாங்கம்', en: 'Nalla Neram, Rahu & 16 Gowri Slots' },
    },
    {
      kind: 'muhurtham',
      to: '/muhurtham',
      title: { ta: 'முகூர்த்தம்', en: 'Muhurtham' },
      desc: { ta: 'திருமணம் மற்றும் முகூர்த்த நேரங்கள்', en: 'Marriage & Auspicious Times' },
    },
    {
      kind: 'festivals',
      to: '/festivals',
      title: { ta: 'பண்டிகைகள்', en: 'Festivals' },
      desc: { ta: 'அனைத்து பண்டிகைகள் விவரங்கள்', en: 'All Tamil Festivals' },
    },
    {
      kind: 'vratham',
      to: '/vratham',
      title: { ta: 'விரதங்கள்', en: 'Vratham Days' },
      desc: { ta: 'முக்கிய விரதங்களின் விவரங்கள்', en: 'Sacred Fasting Days' },
    },
    {
      kind: 'calculator',
      to: '/services',
      title: { ta: 'ஜோதிடக் கணக்குகள்', en: 'Astrology Tools' },
      desc: { ta: 'பஞ்சாங்க கணக்குகள் மற்றும் தகவல்கள்', en: '12 Vedic Calculators' },
    },
    {
      kind: 'jathagam',
      to: '/profile?tab=jathagam',
      title: { ta: 'ஜாதகம்', en: 'My Horoscope' },
      desc: { ta: 'உங்கள் ஜாதகம் மற்றும் பலன்கள்', en: 'Your Birth Chart' },
    },
    {
      kind: 'marriage',
      to: '/premium/biodata',
      title: { ta: 'திருமணப் பொருத்தம்', en: 'Marriage & Biodata' },
      desc: { ta: 'ஜாதக பொருத்தம் & பயோடேட்டா PDF', en: 'Porutham & 1-Page PDF' },
    },
    {
      kind: 'numerology',
      to: '/services',
      title: { ta: 'எண் கணிதம்', en: 'Numerology' },
      desc: { ta: 'எண்களின் ரகசியமும் பலன்களும்', en: 'Name & Lucky Numbers' },
    },
    {
      kind: 'temples',
      to: '/temples',
      title: { ta: 'கோவில் தகவல்கள்', en: 'Temples Guide' },
      desc: { ta: 'பிரசித்தி பெற்ற கோவில்களின் விவரங்கள்', en: 'Tamil Nadu Temples' },
    },
    {
      kind: 'spiritual',
      to: '/gochara',
      title: { ta: 'ஆன்மீகத் தகவல்கள்', en: 'Gochara & Spiritual' },
      desc: { ta: 'கோச்சாரம் & ஆன்மீக அறிவுரைகள்', en: 'Transits & Remedies' },
    },
    {
      kind: 'reminders',
      to: '/reminders',
      title: { ta: 'நினைவூட்டல்கள்', en: 'Reminders' },
      desc: { ta: 'முக்கிய தினங்களுக்கு அலாரம் அமைக்கவும்', en: 'Event & Vratham Alerts' },
    },
    {
      kind: 'favorites',
      to: '/favorites',
      title: { ta: 'எனது சேமிப்புகள்', en: 'My Favorites' },
      desc: { ta: 'பிடித்த தினங்கள் மற்றும் தகவல்கள்', en: 'Saved Dates & Items' },
    },
    {
      kind: 'premium',
      to: '/premium',
      title: { ta: 'பிரீமியம் சேவைகள்', en: 'Premium Services' },
      desc: { ta: 'மேம்பட்ட சேவைகள் மற்றும் சிறப்பம்சங்கள்', en: '₹30 Daily & ₹10 PDF' },
    },
    {
      kind: 'language',
      onClick: () => {
        const next = lang === 'ta' ? 'en' : 'ta';
        setLang(next);
        showToast(next === 'ta' ? 'தமிழ் மொழி தேர்ந்தெடுக்கப்பட்டது' : 'Switched to English');
      },
      title: { ta: 'மொழி அமைப்புகள்', en: 'Language Settings' },
      desc: {
        ta: lang === 'ta' ? 'மொழியைத் தேர்வு செய்யவும் (தமிழ்)' : 'Switch Language (English)',
        en: 'Toggle Tamil / English',
      },
    },
    {
      kind: 'settings',
      to: '/settings',
      title: { ta: 'செயலி அமைப்புகள்', en: 'App Settings' },
      desc: { ta: 'அமைப்புகளை மாற்றவும்', en: 'Font, Location & Alerts' },
    },
    {
      kind: 'support',
      to: '/reference/support',
      title: { ta: 'எங்களைத் தொடர்பு கொள்ள', en: 'Contact & Support' },
      desc: { ta: 'உதவி மற்றும் ஆதரவு', en: 'Help & Customer Care' },
    },
  ];

  const cardInner = (item: (typeof cards)[number]) => (
    <>
      <MoreCardIcon kind={item.kind} />
      <div className="min-w-0 flex-1 text-left">
        <div className="font-serif text-[12.5px] font-extrabold leading-snug text-[#F6DC84] sm:text-[14px]">
          {lang === 'ta' ? item.title.ta : item.title.en}
        </div>
        <div className="mt-0.5 line-clamp-2 text-[10px] font-medium leading-tight text-[#E3EFE8] sm:text-[11px]">
          {lang === 'ta' ? item.desc.ta : item.desc.en}
        </div>
      </div>
      <span
        aria-hidden="true"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#F4DA84] text-[#F4DA84] transition-transform duration-150 group-hover:translate-x-0.5"
      >
        <ChevronRight className="h-3.5 w-3.5 stroke-[2.6]" />
      </span>
    </>
  );

  const cardClasses =
    'group flex min-h-[78px] w-full items-center gap-2 rounded-2xl border-2 border-[#D4AF37] px-2.5 py-2.5 shadow-[0_6px_16px_-6px_rgba(6,44,29,0.45)] transition duration-150 hover:-translate-y-0.5 hover:border-[#F6DC84] active:scale-[0.97] sm:min-h-[86px] sm:gap-3 sm:px-3.5';

  const cardBgStyle = {
    background: 'linear-gradient(180deg, #0E5639 0%, #093F29 58%, #05291B 100%)',
  };

  return (
    <div className="mx-auto max-w-2xl space-y-3.5 pb-4">
      {/* ====================================================================
          TOP ORNATE TITLE PILL + MOTTO RIBBON
         ==================================================================== */}
      <div className="flex flex-col items-center gap-2 pt-1 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border-2 border-[#D4AF37] bg-[#073623] px-7 py-1.5 shadow-md">
          <Star className="h-5 w-5 fill-[#F6DC84] text-[#F6DC84]" />
          <h1 className="font-serif text-lg font-extrabold text-[#F6DC84] sm:text-xl">
            {lang === 'ta' ? 'மேலும் சேவைகள்' : 'More Services'}
          </h1>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#DFC06B] bg-gradient-to-r from-[#F4E3B0] via-[#FCF3D4] to-[#F4E3B0] px-4 py-1 text-[11.5px] font-extrabold text-[#073623] shadow-2xs sm:text-xs">
          <span>❖</span>
          <span>
            {lang === 'ta'
              ? 'ஆன்மீகமும் - அறிவும் - உங்கள் வசம்'
              : 'Spirituality & Wisdom — At Your Fingertips'}
          </span>
          <span>❖</span>
        </div>
      </div>

      {/* ====================================================================
          2-COLUMN GRID OF 16 ROYAL EMERALD & GOLD SERVICE CARDS
         ==================================================================== */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {cards.map((item, idx) =>
          item.to ? (
            <Link
              key={idx}
              to={item.to}
              style={cardBgStyle}
              className={cardClasses}
            >
              {cardInner(item)}
            </Link>
          ) : (
            <button
              key={idx}
              type="button"
              onClick={item.onClick}
              style={cardBgStyle}
              className={cardClasses}
            >
              {cardInner(item)}
            </button>
          )
        )}
      </div>

      {/* ====================================================================
          BOTTOM ROYAL BLESSING BANNER
         ==================================================================== */}
      <div className="flex items-center justify-center gap-3 rounded-2xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#062C1D] via-[#0B4730] to-[#062C1D] px-4 py-3 text-center shadow-md">
        <GoldLotusAccent />
        <div>
          <div className="font-serif text-[15px] font-extrabold text-[#F6DC84] sm:text-base">
            {lang === 'ta' ? 'வைஷ்யூ தமிழ் காலண்டர்' : 'Vaishyu Tamil Calendar'}
          </div>
          <div className="text-[11px] font-semibold text-[#E3EFE8] sm:text-xs">
            {lang === 'ta'
              ? 'உங்கள் வாழ்வில் நல்லது நடக்கட்டும்...'
              : 'May auspicious blessings fill your life...'}
          </div>
        </div>
        <GoldLotusAccent />
      </div>
    </div>
  );
}
