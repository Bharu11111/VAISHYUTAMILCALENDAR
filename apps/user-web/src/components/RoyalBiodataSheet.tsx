import React from 'react';
import {
  Calendar,
  Clock,
  Globe,
  GraduationCap,
  Heart,
  MapPin,
  Orbit,
  Ruler,
  Shield,
  Star,
  User,
  UserCircle2,
  Users,
} from 'lucide-react';
import { DeityEmblem } from '@mithra/ui';
import type {
  BiodataDraft,
  BiodataHoroscopeConfig,
  BiodataTemplateConfig,
  BirthTimeAccuracy,
  JathagamCalculationResult,
  Language,
  PlanetCode,
  RasiCode,
  SouthIndianChartData,
} from '@mithra/types';

interface RoyalBiodataSheetProps {
  biodataTemplate: BiodataTemplateConfig;
  biodataDraft: BiodataDraft;
  jathagam: JathagamCalculationResult | null;
  horoscopeCfg: BiodataHoroscopeConfig;
  pdfLang: Language;
  chartLabelLang: Language;
  birthTimeAccuracy: BirthTimeAccuracy;
  normalizedBirthTime: string;
  retrogradePlanets: PlanetCode[];
  isPaid: boolean;
}

const SOUTH_INDIAN_ROWS: (RasiCode | 0)[][] = [
  [12, 1, 2, 3],
  [11, 0, 0, 4],
  [10, 0, 0, 5],
  [9, 8, 7, 6],
];

const RASI_LABELS: Record<RasiCode, { ta: string; en: string }> = {
  1: { ta: 'மேஷம்', en: 'Mesham' },
  2: { ta: 'ரிஷபம்', en: 'Rishabam' },
  3: { ta: 'மிதுனம்', en: 'Mithunam' },
  4: { ta: 'கடகம்', en: 'Kadagam' },
  5: { ta: 'சிம்மம்', en: 'Simmam' },
  6: { ta: 'கன்னி', en: 'Kanni' },
  7: { ta: 'துலாம்', en: 'Thulam' },
  8: { ta: 'விருச்சிகம்', en: 'Viruchigam' },
  9: { ta: 'தனுசு', en: 'Dhanusu' },
  10: { ta: 'மகரம்', en: 'Magaram' },
  11: { ta: 'கும்பம்', en: 'Kumbam' },
  12: { ta: 'மீனம்', en: 'Meenam' },
};

const PLANET_FULL_LABELS: Record<PlanetCode, { ta: string; en: string }> = {
  LG: { ta: 'லக்னம்', en: 'Lagna' },
  SU: { ta: 'சூரியன்', en: 'Sun' },
  MO: { ta: 'சந்திரன்', en: 'Moon' },
  MA: { ta: 'செவ்வாய்', en: 'Mars' },
  ME: { ta: 'புதன்', en: 'Mercury' },
  JU: { ta: 'குரு', en: 'Jupiter' },
  VE: { ta: 'சுக்கிரன்', en: 'Venus' },
  SA: { ta: 'சனி', en: 'Saturn' },
  RA: { ta: 'ராகு', en: 'Rahu' },
  KE: { ta: 'கேது', en: 'Ketu' },
  MN: { ta: 'மாந்தி', en: 'Mandi' },
};

function formatDashaDate(iso: string): string {
  if (!iso || iso.length < 10) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}-${m}-${y}`;
}

function GoldFlourish({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 92 20"
      fill="none"
      aria-hidden="true"
      className={`h-3.5 w-16 shrink-0 ${flip ? '-scale-x-100' : ''}`}
    >
      <path
        d="M4 10 C18 2, 30 18, 46 10 C58 4, 72 14, 88 10"
        stroke="#D4A637"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M18 10 C24 5, 30 5, 34 10 C30 15, 24 15, 18 10 Z"
        fill="#F4DA84"
        stroke="#B7861B"
        strokeWidth="1"
      />
      <circle cx="8" cy="10" r="2.2" fill="#F4DA84" />
      <circle cx="66" cy="10" r="2.4" fill="#E4BA4E" />
    </svg>
  );
}

function FooterLotusSvg({ className = 'h-10 w-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 88 56" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="lotusGold" x1="12" y1="6" x2="76" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF4BE" />
          <stop offset="52%" stopColor="#EAC150" />
          <stop offset="100%" stopColor="#B88218" />
        </linearGradient>
      </defs>
      <path d="M44 48 C20 47, 8 36, 4 24 C18 27, 32 34, 44 45 Z" fill="#C99624" />
      <path d="M44 48 C68 47, 80 36, 84 24 C70 27, 56 34, 44 45 Z" fill="#C99624" />
      <path d="M44 49 C26 43, 16 30, 15 15 C28 21, 37 32, 44 46 Z" fill="url(#lotusGold)" />
      <path d="M44 49 C62 43, 72 30, 73 15 C60 21, 51 32, 44 46 Z" fill="url(#lotusGold)" />
      <path d="M44 49 C33 38, 28 24, 30 10 C37 19, 41 31, 44 46 Z" fill="#F9E18B" />
      <path d="M44 49 C55 38, 60 24, 58 10 C51 19, 47 31, 44 46 Z" fill="#F9E18B" />
      <path d="M44 4 C51 19, 52 34, 44 50 C36 34, 37 19, 44 4 Z" fill="#FFF2B4" stroke="#B78318" strokeWidth="1.2" />
    </svg>
  );
}

/** Authentic 4x4 Traditional South Indian Chart Styled to Match the Reference Gold & Cream PDF */
function RoyalSouthIndianGrid({
  centerTitle,
  data,
  lang,
  chartStyle,
  retrogradePlanets,
}: {
  centerTitle: string;
  data: SouthIndianChartData;
  lang: Language;
  chartStyle: BiodataHoroscopeConfig['chartStyle'];
  retrogradePlanets: PlanetCode[];
}) {
  const borderColor =
    chartStyle === 'minimal'
      ? '#94A3B8'
      : chartStyle === 'royal_gold'
        ? '#B88618'
        : '#C59A31';
  const cellBg =
    chartStyle === 'minimal'
      ? '#FFFFFF'
      : chartStyle === 'royal_gold'
        ? '#FFFDF3'
        : '#FFFBF0';
  const centerBg =
    chartStyle === 'minimal'
      ? '#F8FAFC'
      : '#FDF3D2';

  return (
    <table
      style={{
        width: '100%',
        borderCollapse: 'collapse',
        tableLayout: 'fixed',
        border: `1.5px solid ${borderColor}`,
        backgroundColor: cellBg,
      }}
    >
      <tbody>
        {SOUTH_INDIAN_ROWS.map((row, rIdx) => (
          <tr key={rIdx}>
            {row.map((rasiCode, cIdx) => {
              if (rIdx === 1 && cIdx === 1) {
                return (
                  <td
                    key="center"
                    colSpan={2}
                    rowSpan={2}
                    style={{
                      border: `1px solid ${borderColor}`,
                      backgroundColor: centerBg,
                      textAlign: 'center',
                      verticalAlign: 'middle',
                      padding: '4px',
                    }}
                  >
                    <div className="font-serif text-[16px] font-extrabold text-[#0B3B22]">
                      {centerTitle}
                    </div>
                  </td>
                );
              }
              if (rasiCode === 0) return null;

              const planets = data[rasiCode] ?? [];
              const hasLagna = planets.includes('LG');

              return (
                <td
                  key={rasiCode}
                  style={{
                    border: `1px solid ${borderColor}`,
                    backgroundColor: cellBg,
                    height: '46px',
                    verticalAlign: 'top',
                    padding: '2.5px 3.5px',
                    position: 'relative',
                  }}
                >
                  {/* Traditional diagonal corner lines for Lagnam */}
                  {hasLagna && (
                    <svg
                      className="pointer-events-none absolute left-0 top-0 h-3.5 w-3.5 text-[#B91C1C]"
                      viewBox="0 0 16 16"
                      aria-hidden="true"
                    >
                      <line x1="0" y1="11" x2="11" y2="0" stroke="currentColor" strokeWidth="1.4" />
                      <line x1="0" y1="15" x2="15" y2="0" stroke="currentColor" strokeWidth="1.4" />
                    </svg>
                  )}

                  <div
                    className={`truncate text-[7.5px] font-semibold text-[#8A7542] leading-tight ${
                      hasLagna ? 'pl-2.5' : ''
                    }`}
                  >
                    {RASI_LABELS[rasiCode][lang]}
                  </div>

                  <div className="mt-0.5 flex flex-wrap gap-x-1 gap-y-0.5 leading-tight">
                    {planets.map((p) => {
                      const isRetro =
                        retrogradePlanets.includes(p) &&
                        !['LG', 'SU', 'MO', 'RA', 'KE'].includes(p);
                      return (
                        <span
                          key={p}
                          className={`text-[9px] font-extrabold leading-tight ${
                            p === 'LG' ? 'text-[#B91C1C]' : 'text-[#0B3B22]'
                          }`}
                        >
                          {PLANET_FULL_LABELS[p][lang]}
                          {isRetro ? (lang === 'ta' ? '(வ)' : '(R)') : ''}
                        </span>
                      );
                    })}
                  </div>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function RoyalBiodataSheet({
  biodataTemplate,
  biodataDraft,
  jathagam,
  horoscopeCfg,
  pdfLang,
  chartLabelLang,
  birthTimeAccuracy,
  normalizedBirthTime,
  retrogradePlanets,
  isPaid,
}: RoyalBiodataSheetProps) {
  const headerGradient = `linear-gradient(120deg, ${biodataTemplate.headerBgHex || '#06351E'} 0%, #0E5832 52%, #073820 100%)`;
  const sectionBarGradient = 'linear-gradient(90deg, #073D22 0%, #12693A 58%, #28854C 100%)';

  const displayBrandTitle =
    pdfLang === 'ta'
      ? biodataTemplate.headerTitleTa.split('–')[0]?.trim() || 'வைஷ்யூ தமிழ் காலண்டர்'
      : biodataTemplate.headerTitleEn.split('–')[0]?.trim() || 'Vaishyu Tamil Calendar';
  const displayRibbonTitle =
    pdfLang === 'ta' ? 'திருமண சுயவிவரம்' : 'Matrimonial Biodata';

  const birthTimeDisplay =
    birthTimeAccuracy === 'UNKNOWN'
      ? pdfLang === 'ta' ? 'தெரியாது' : 'Unknown'
      : `${normalizedBirthTime || biodataDraft.personal.birthTime || '—'}${
          birthTimeAccuracy === 'APPROXIMATE'
            ? pdfLang === 'ta' ? ' (தோராயம்)' : ' (Approx)'
            : ''
        }`;

  return (
    <div
      id="biodata-onepage-sheet"
      style={{
        width: '794px',
        minWidth: '794px',
        maxWidth: '794px',
        background: 'linear-gradient(180deg, #FFFDF5 0%, #FCF4DE 55%, #FFFBF0 100%)',
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}
      className="relative overflow-hidden rounded-2xl border-[2.5px] border-[#C59B27] text-[#17281F] shadow-2xl"
    >
      {/* Watermark Overlay BEFORE payment */}
      {!isPaid && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-hidden">
          <div className="-rotate-25 select-none text-center font-serif text-5xl font-extrabold uppercase tracking-widest text-[#B91C1C]/18">
            VAISHYU PREVIEW
            <div className="text-lg">PAY ₹{biodataTemplate.priceInr} TO UNLOCK</div>
          </div>
        </div>
      )}

      {/* ====================================================================
          1. ROYAL EMERALD HEADER BANNER + TEMPLE GOPURAM + GOLD ARCH RIBBON
         ==================================================================== */}
      <div className="relative">
        <div
          style={{ background: headerGradient }}
          className="relative overflow-hidden px-6 pb-9 pt-4"
        >
          {/* Subtle Right-Side South Indian Temple Gopuram Backdrop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 right-0 top-0 w-56 opacity-35"
            style={{
              backgroundImage: 'url(/assets/home-gopuram-sunlit.jpg)',
              backgroundSize: 'cover',
              backgroundPosition: 'center top',
              maskImage: 'linear-gradient(to left, rgba(0,0,0,0.95) 20%, rgba(0,0,0,0) 100%)',
              WebkitMaskImage: 'linear-gradient(to left, rgba(0,0,0,0.95) 20%, rgba(0,0,0,0) 100%)',
            }}
          />
          {/* Subtle Golden Glow Overlay */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 46% 35%, rgba(246,220,132,0.16) 0%, rgba(6,53,30,0) 64%)',
            }}
          />

          <div className="relative z-10 flex items-center gap-4">
            {/* Circular Glowing Deity / Brand Crest */}
            <div className="shrink-0 rounded-full border-2 border-[#F6DC84] bg-[#FFFDF2] p-1 shadow-[0_0_20px_rgba(246,220,132,0.45)]">
              {biodataTemplate.deityImagePreset === 'custom' && biodataTemplate.deityImageCustomUrl ? (
                <DeityEmblem
                  preset="custom"
                  customUrl={biodataTemplate.deityImageCustomUrl}
                  size={54}
                />
              ) : (
                <img
                  src="/assets/brand-logo.png"
                  alt="Vaishyu Tamil Calendar"
                  className="h-[54px] w-[54px] rounded-full object-cover"
                />
              )}
            </div>

            <div className="min-w-0 flex-1 pr-14 text-center">
              <h1
                style={{
                  color: '#F8DF88',
                  textShadow: '0 2px 8px rgba(0,0,0,0.45)',
                }}
                className="font-serif text-3xl font-extrabold tracking-wide"
              >
                {displayBrandTitle}
              </h1>
              <div className="mt-0.5 text-[10px] font-semibold tracking-wider text-[#E7F4EC]/90">
                {biodataTemplate.website} ·{' '}
                {biodataDraft.profileFor === 'bride'
                  ? pdfLang === 'ta' ? 'மணமகள் சுயவிவரம்' : 'BRIDE BIODATA'
                  : pdfLang === 'ta' ? 'மணமகன் சுயவிவரம்' : 'GROOM BIODATA'}
              </div>
            </div>
          </div>
        </div>

        {/* Curved Antique Gold Ribbon Arch Banner ("திருமண சுயவிவரம்") */}
        <div
          style={{
            background: 'linear-gradient(180deg, #FDF2C8 0%, #F7DF8D 100%)',
          }}
          className="relative -mt-5 rounded-t-[26px] border-t-2 border-[#E5BC4B] px-4 pb-2 pt-2.5"
        >
          <div className="flex items-center justify-center gap-2.5">
            <GoldFlourish />
            <div
              style={{
                background: 'linear-gradient(180deg, #FFF5C8 0%, #ECC356 100%)',
              }}
              className="-mt-7 rounded-full border-2 border-[#B9891B] px-6 py-1 shadow-md"
            >
              <span className="font-serif text-lg font-extrabold tracking-wide text-[#07361E]">
                {displayRibbonTitle}
              </span>
            </div>
            <GoldFlourish flip />
          </div>
        </div>
      </div>

      {/* ====================================================================
          MAIN 1-PAGE BODY CONTENT (FIXED A4 794px LAYOUT — NEVER COLLAPSES ON MOBILE)
         ==================================================================== */}
      <div className="space-y-2.5 px-5 pb-3.5 pt-2 text-[11px] leading-snug">
        {/* SECTION 1: PERSONAL DETAILS CARD + ROYAL GOLD PORTRAIT PHOTO */}
        <div className="flex flex-row items-stretch gap-3">
          {/* Left Personal Details Card */}
          <div className="flex-1 overflow-hidden rounded-xl border-[1.5px] border-[#C59B27] bg-[#FFFDF4] shadow-xs">
            <div
              style={{ background: sectionBarGradient }}
              className="flex items-center gap-2 px-3.5 py-1.5 text-white"
            >
              <User className="h-3.5 w-3.5 shrink-0 text-[#F6DC84]" />
              <span className="font-serif text-[13px] font-bold tracking-wide">
                {pdfLang === 'ta' ? 'தனிப்பட்ட விவரங்கள்' : 'Personal Details'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 p-3">
              <div className="flex items-start gap-1.5">
                <User className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F5C33]" />
                <div>
                  <b>{pdfLang === 'ta' ? 'பெயர்:' : 'Name:'}</b> {biodataDraft.personal.name}
                </div>
              </div>
              <div className="flex items-start gap-1.5">
                <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F5C33]" />
                <div>
                  <b>{pdfLang === 'ta' ? 'பிறந்த தேதி / வயது:' : 'DOB / Age:'}</b>{' '}
                  {biodataDraft.personal.dob} ({biodataDraft.personal.age})
                  {jathagam?.tamilBirthDate?.tamilDateLabel
                    ? ` · ${jathagam.tamilBirthDate.tamilDateLabel[pdfLang]}`
                    : ''}
                </div>
              </div>
              <div className="flex items-start gap-1.5">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F5C33]" />
                <div>
                  <b>{pdfLang === 'ta' ? 'பிறந்த நேரம்:' : 'Birth Time:'}</b> {birthTimeDisplay}
                </div>
              </div>
              <div className="flex items-start gap-1.5">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F5C33]" />
                <div>
                  <b>{pdfLang === 'ta' ? 'பிறந்த ஊர்:' : 'Birth Place:'}</b>{' '}
                  {biodataDraft.personal.birthPlace || '—'}
                </div>
              </div>
              <div className="flex items-start gap-1.5">
                <Ruler className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F5C33]" />
                <div>
                  <b>{pdfLang === 'ta' ? 'உயரம் / எடை:' : 'Height / Weight:'}</b>{' '}
                  {biodataDraft.personal.height} / {biodataDraft.personal.weight}
                </div>
              </div>
              <div className="flex items-start gap-1.5">
                <Heart className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F5C33]" />
                <div>
                  <b>{pdfLang === 'ta' ? 'திருமண நிலை:' : 'Marital Status:'}</b>{' '}
                  {biodataDraft.personal.maritalStatus}
                </div>
              </div>
              <div className="flex items-start gap-1.5">
                <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F5C33]" />
                <div>
                  <b>{pdfLang === 'ta' ? 'மதம் / சாதி:' : 'Religion / Caste:'}</b>{' '}
                  {biodataDraft.personal.religion} / {biodataDraft.personal.caste}
                  {biodataDraft.personal.subCaste ? ` (${biodataDraft.personal.subCaste})` : ''}
                </div>
              </div>
              <div className="flex items-start gap-1.5">
                <Globe className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F5C33]" />
                <div>
                  <b>{pdfLang === 'ta' ? 'தாய்மொழி / இடம்:' : 'Language / City:'}</b>{' '}
                  {biodataDraft.personal.motherTongue} · {biodataDraft.personal.currentLocation}
                </div>
              </div>
              {biodataDraft.personal.displayContactPhone && (
                <div className="col-span-2 flex items-start gap-1.5">
                  <Star className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B88618]" />
                  <div>
                    <b>{pdfLang === 'ta' ? 'தொடர்பு எண்:' : 'Contact Phone:'}</b>{' '}
                    {biodataDraft.personal.displayContactPhone}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Royal Gold Framed Portrait Photo */}
          <div className="flex w-36 shrink-0 items-center justify-center rounded-2xl border-[2.5px] border-[#C59B27] bg-gradient-to-b from-[#F9E7AD] to-[#D4A738] p-1 shadow-md">
            <div className="flex h-full min-h-[152px] w-full items-center justify-center overflow-hidden rounded-xl border border-[#FFF5CA] bg-[#FFFDF4]">
              {biodataDraft.photoDataUrl ? (
                <img
                  src={biodataDraft.photoDataUrl}
                  alt="Biodata Portrait"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="p-2 text-center text-[10px] font-semibold text-[#7A6A42]">
                  <UserCircle2 className="mx-auto h-11 w-11 text-[#C59B27]" />
                  {pdfLang === 'ta' ? 'புகைப்படம்' : 'Portrait Photo'}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* SECTION 2: TWIN CARDS — EDUCATION & PROFESSION | FAMILY BACKGROUND */}
        <div className="grid grid-cols-2 gap-2.5">
          {/* Education & Profession */}
          <div className="overflow-hidden rounded-xl border-[1.5px] border-[#C59B27] bg-[#FFFDF4] shadow-xs">
            <div
              style={{ background: sectionBarGradient }}
              className="flex items-center gap-2 px-3.5 py-1.5 text-white"
            >
              <GraduationCap className="h-3.5 w-3.5 shrink-0 text-[#F6DC84]" />
              <span className="font-serif text-[13px] font-bold tracking-wide">
                {pdfLang === 'ta' ? 'கல்வி & தொழில்' : 'Education & Profession'}
              </span>
            </div>
            <div className="space-y-1 p-2.5">
              <div>
                <b>{pdfLang === 'ta' ? 'கல்வி:' : 'Education:'}</b>{' '}
                {biodataDraft.education.education}
                {biodataDraft.education.degree ? ` (${biodataDraft.education.degree})` : ''}
              </div>
              <div>
                <b>{pdfLang === 'ta' ? 'தொழில்:' : 'Occupation:'}</b> {biodataDraft.education.occupation}
              </div>
              <div>
                <b>{pdfLang === 'ta' ? 'நிறுவனம்:' : 'Workplace:'}</b> {biodataDraft.education.company}
                {biodataDraft.education.workLocation ? `, ${biodataDraft.education.workLocation}` : ''}
              </div>
              <div>
                <b>{pdfLang === 'ta' ? 'வருமானம்:' : 'Income:'}</b> {biodataDraft.education.monthlyIncome}
              </div>
            </div>
          </div>

          {/* Family Background */}
          <div className="overflow-hidden rounded-xl border-[1.5px] border-[#C59B27] bg-[#FFFDF4] shadow-xs">
            <div
              style={{ background: sectionBarGradient }}
              className="flex items-center gap-2 px-3.5 py-1.5 text-white"
            >
              <Users className="h-3.5 w-3.5 shrink-0 text-[#F6DC84]" />
              <span className="font-serif text-[13px] font-bold tracking-wide">
                {pdfLang === 'ta' ? 'குடும்ப விவரம்' : 'Family Background'}
              </span>
            </div>
            <div className="space-y-1 p-2.5">
              <div>
                <b>{pdfLang === 'ta' ? 'தந்தை:' : 'Father:'}</b> {biodataDraft.family.fatherName}
                {biodataDraft.family.fatherOccupation ? ` (${biodataDraft.family.fatherOccupation})` : ''}
              </div>
              <div>
                <b>{pdfLang === 'ta' ? 'தாய்:' : 'Mother:'}</b> {biodataDraft.family.motherName}
                {biodataDraft.family.motherOccupation ? ` (${biodataDraft.family.motherOccupation})` : ''}
              </div>
              <div>
                <b>{pdfLang === 'ta' ? 'உடன்பிறப்புகள்:' : 'Siblings:'}</b> {biodataDraft.family.siblings}
              </div>
              <div>
                <b>{pdfLang === 'ta' ? 'குடும்பம் / ஊர்:' : 'Status / Location:'}</b>{' '}
                {biodataDraft.family.familyStatus} · {biodataDraft.family.familyLocation}
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 3: HOROSCOPE SUMMARY CARD + THIRUKANITHAM AYANAMSA SEAL */}
        <div className="flex flex-row items-stretch gap-2.5">
          <div className="flex-1 overflow-hidden rounded-xl border-[1.5px] border-[#C59B27] bg-[#FFFDF4] shadow-xs">
            <div
              style={{ background: sectionBarGradient }}
              className="flex items-center gap-2 px-3.5 py-1.5 text-white"
            >
              <Star className="h-3.5 w-3.5 shrink-0 fill-[#F6DC84] text-[#F6DC84]" />
              <span className="font-serif text-[13px] font-bold tracking-wide">
                {pdfLang === 'ta' ? 'ஜாதக விவரங்கள்' : 'Horoscope Details'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-x-3 gap-y-1 p-2.5">
              <div>
                <b>{pdfLang === 'ta' ? 'ராசி:' : 'Rasi:'}</b>{' '}
                {jathagam ? jathagam.moonRasi.rasi[pdfLang] : biodataDraft.horoscope.rasi}
              </div>
              <div>
                <b>{pdfLang === 'ta' ? 'நட்சத்திரம்:' : 'Star:'}</b>{' '}
                {jathagam
                  ? `${jathagam.moonRasi.nakshatra[pdfLang]} (${jathagam.moonRasi.pada})`
                  : `${biodataDraft.horoscope.nakshatra} (${biodataDraft.horoscope.pada})`}
              </div>
              <div>
                <b>{pdfLang === 'ta' ? 'லக்னம்:' : 'Lagna:'}</b>{' '}
                {jathagam
                  ? jathagam.lagna
                    ? jathagam.lagna.rasi[pdfLang]
                    : '—'
                  : biodataDraft.horoscope.lagnam}
              </div>
              <div className="col-span-2">
                <b>{pdfLang === 'ta' ? 'குலதெய்வம்:' : 'Kuladeivam:'}</b>{' '}
                {biodataDraft.horoscope.kuladeivam}
              </div>
              <div>
                <b>{pdfLang === 'ta' ? 'கோத்திரம்:' : 'Gothram:'}</b> {biodataDraft.horoscope.gothram}
              </div>
              <div>
                <b>{pdfLang === 'ta' ? 'ராகு/கேது:' : 'Rahu/Ketu:'}</b>{' '}
                {biodataDraft.horoscope.rahuKetuDosham}
              </div>
              <div className="col-span-2 sm:col-span-2">
                <b>{pdfLang === 'ta' ? 'சனி தோஷம்:' : 'Sani Dosham:'}</b>{' '}
                {biodataDraft.horoscope.saniDosham}
              </div>
            </div>
            {jathagam?.accuracyWarning && (
              <div className="mx-2.5 mb-2 rounded-lg border border-[#D97706]/40 bg-[#FFFBEB] px-2 py-1 text-[9.5px] font-semibold text-[#92400E]">
                ⚠ {jathagam.accuracyWarning[pdfLang]}
              </div>
            )}
          </div>

          {/* Right Golden Thirukanitham Ayanamsa Stamp Box */}
          <div
            style={{
              background: 'linear-gradient(180deg, #FFF5CC 0%, #F5DA82 100%)',
            }}
            className="flex w-44 shrink-0 flex-col items-center justify-center rounded-xl border-[1.5px] border-[#C59B27] px-3.5 py-2.5 text-center shadow-xs"
          >
            <div className="font-serif text-[13px] font-bold italic text-[#0B3D23]">
              {jathagam?.calculationMethod || 'Thirukanitham'}
            </div>
            <div className="mt-0.5 text-[9.5px] font-extrabold uppercase tracking-wider text-[#264635]">
              {(jathagam?.ayanamsaType || 'LAHIRI_CHITRAPAKSHA').replace(/_/g, ' ')}
            </div>
            <div className="mt-0.5 font-serif text-[13px] font-extrabold text-[#B91C1C] tabular-nums">
              ({jathagam?.ayanamsaDms || "23° 51' 11\""})
            </div>
            <div className="mt-1 h-[2px] w-14 rounded-full bg-gradient-to-r from-transparent via-[#0F5C33] to-transparent" />
          </div>
        </div>

        {/* SECTION 4: TWIN SIDE-BY-SIDE SOUTH INDIAN CHARTS (ராசி கட்டம் | நவாம்சம்) */}
        {(horoscopeCfg.showRasiChart || horoscopeCfg.showNavamsaChart) && (
          <div
            className={`grid gap-2.5 ${
              horoscopeCfg.showRasiChart &&
              horoscopeCfg.showNavamsaChart &&
              (!jathagam || jathagam.navamsaChartD9)
                ? 'grid-cols-2'
                : 'grid-cols-1'
            }`}
          >
            {horoscopeCfg.showRasiChart && (
              <div className="overflow-hidden rounded-xl border-[1.5px] border-[#C59B27] bg-[#FFFDF4] shadow-xs">
                <div
                  style={{ background: sectionBarGradient }}
                  className="flex items-center gap-2 px-3.5 py-1.5 text-white"
                >
                  <span className="font-serif text-sm font-extrabold text-[#F6DC84]">ॐ</span>
                  <span className="font-serif text-[13px] font-bold tracking-wide">
                    {chartLabelLang === 'ta' ? 'ராசி கட்டம்' : 'Rasi Chart (D1)'}
                  </span>
                </div>
                <div className="p-2">
                  <RoyalSouthIndianGrid
                    centerTitle={chartLabelLang === 'ta' ? 'ராசி' : 'Rasi'}
                    data={jathagam ? jathagam.rasiChartD1 : biodataDraft.rasiChart}
                    lang={chartLabelLang}
                    chartStyle={horoscopeCfg.chartStyle}
                    retrogradePlanets={retrogradePlanets}
                  />
                </div>
              </div>
            )}

            {horoscopeCfg.showNavamsaChart && (!jathagam || jathagam.navamsaChartD9) && (
              <div className="overflow-hidden rounded-xl border-[1.5px] border-[#C59B27] bg-[#FFFDF4] shadow-xs">
                <div
                  style={{ background: sectionBarGradient }}
                  className="flex items-center gap-2 px-3.5 py-1.5 text-white"
                >
                  <span className="font-serif text-sm font-extrabold text-[#F6DC84]">✦</span>
                  <span className="font-serif text-[13px] font-bold tracking-wide">
                    {chartLabelLang === 'ta' ? 'நவாம்சம்' : 'Navamsa Chart (D9)'}
                  </span>
                </div>
                <div className="p-2">
                  <RoyalSouthIndianGrid
                    centerTitle={chartLabelLang === 'ta' ? 'நவாம்சம்' : 'Navamsa'}
                    data={jathagam?.navamsaChartD9 ?? biodataDraft.navamsaChart}
                    lang={chartLabelLang}
                    chartStyle={horoscopeCfg.chartStyle}
                    retrogradePlanets={retrogradePlanets}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* SECTION 5: PLANETARY POSITIONS (3-COLUMN READABLE BLOCK) */}
        {horoscopeCfg.showPlanetaryDetails && jathagam && (
          <div className="overflow-hidden rounded-xl border-[1.5px] border-[#C59B27] bg-[#FFFDF4] shadow-xs">
            <div
              style={{ background: sectionBarGradient }}
              className="flex items-center gap-2 px-3.5 py-1.5 text-white"
            >
              <Orbit className="h-3.5 w-3.5 shrink-0 text-[#F6DC84]" />
              <span className="font-serif text-[13px] font-bold tracking-wide">
                {chartLabelLang === 'ta'
                  ? 'கிரக நிலை விவரங்கள் (Planetary Positions)'
                  : 'Planetary Positions (Sidereal Lahiri)'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-x-3 gap-y-1 p-2.5 text-[10px] tabular-nums">
              {jathagam.planetaryPositions.map((p) => {
                const isRetro =
                  p.isRetrograde && !['LG', 'SU', 'MO', 'RA', 'KE'].includes(p.planetCode);
                return (
                  <div key={p.planetCode} className="truncate">
                    <b className="text-[#0B3B22]">{p.planet[chartLabelLang]}:</b>{' '}
                    {p.rasi[chartLabelLang]} {p.degreeInRasiDms.slice(0, 7)} -{' '}
                    {p.nakshatra[chartLabelLang]}({p.pada})
                    {isRetro ? (
                      <span className="font-bold text-[#B91C1C]">
                        {chartLabelLang === 'ta' ? ' (வ)' : ' (R)'}
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* SECTION 6: TWIN WARM-GOLD VIMSHOTTARI DASHA & BHUKTI SUMMARY CARDS */}
        {horoscopeCfg.showDashaBhukti && jathagam && (
          <div className="grid grid-cols-2 gap-2.5">
            {/* Left Gold Card: Current Running Mahadasha */}
            <div
              style={{
                background: 'linear-gradient(135deg, #FFF8DD 0%, #F7E19C 100%)',
              }}
              className="flex items-center gap-3 rounded-xl border-[1.5px] border-[#C59B27] px-3.5 py-2.5 shadow-xs"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0D5B32] text-[#F6DC84] shadow-xs">
                <Calendar className="h-5 w-5" />
              </div>
              <div className="min-w-0 text-[10.5px]">
                <div className="font-serif text-[11.5px] font-extrabold text-[#0B3B22]">
                  {chartLabelLang === 'ta'
                    ? 'விம்ஷோத்தரி தசா புக்தி விவரம்'
                    : 'Vimshottari Dasha & Bhukti'}
                </div>
                <div className="mt-0.5 font-semibold text-[#1E3629] tabular-nums">
                  {chartLabelLang === 'ta' ? 'நடப்பு மகாதிசை:' : 'Running Mahadasha:'}{' '}
                  <b>{jathagam.vimshottariDasha.activeOnDate.mahadasha.lord[chartLabelLang]}</b> (
                  {formatDashaDate(jathagam.vimshottariDasha.activeOnDate.mahadasha.startDate)} –{' '}
                  {formatDashaDate(jathagam.vimshottariDasha.activeOnDate.mahadasha.endDate)})
                </div>
              </div>
            </div>

            {/* Right Gold Card: Birth Dasha Balance & Running Bhukti */}
            <div
              style={{
                background: 'linear-gradient(135deg, #FFF8DD 0%, #F7E19C 100%)',
              }}
              className="flex items-center gap-3 rounded-xl border-[1.5px] border-[#C59B27] px-3.5 py-2.5 shadow-xs"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#C59B27] bg-[#F4D067] text-[#0B3B22] shadow-xs">
                <Star className="h-5 w-5 fill-[#C59B27] text-[#7A5409]" />
              </div>
              <div className="min-w-0 text-[10.5px]">
                <div className="font-serif text-[11.5px] font-extrabold text-[#0B3B22]">
                  {chartLabelLang === 'ta'
                    ? jathagam.vimshottariDasha.birthDashaBalance.labelTa
                    : jathagam.vimshottariDasha.birthDashaBalance.labelEn}
                </div>
                <div className="mt-0.5 font-semibold text-[#1E3629] tabular-nums">
                  {chartLabelLang === 'ta' ? 'நடப்பு புக்தி:' : 'Running Bhukti:'}{' '}
                  <b>{jathagam.vimshottariDasha.activeOnDate.bhukti.lord[chartLabelLang]}</b> (
                  {formatDashaDate(jathagam.vimshottariDasha.activeOnDate.bhukti.startDate)} –{' '}
                  {formatDashaDate(jathagam.vimshottariDasha.activeOnDate.bhukti.endDate)})
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ====================================================================
          7. ROYAL EMERALD & SCULPTED GOLDEN LOTUS BLESSING FOOTER BANNER
         ==================================================================== */}
      <div
        style={{
          background: 'linear-gradient(90deg, #052816 0%, #0E5430 50%, #052816 100%)',
        }}
        className="relative overflow-hidden border-t-2 border-[#D4A738] px-4 py-2.5 text-center"
      >
        <div className="flex items-center justify-between gap-2">
          <FooterLotusSvg className="h-11 w-16 shrink-0" />
          <div className="flex items-center justify-center gap-2">
            <GoldFlourish />
            <span
              style={{ color: '#F8DF88' }}
              className="font-serif text-xl font-extrabold tracking-wide"
            >
              {pdfLang === 'ta' ? 'இனிய வாழ்த்துக்கள்...' : 'With Auspicious Blessings...'}
            </span>
            <GoldFlourish flip />
          </div>
          <FooterLotusSvg className="h-11 w-16 shrink-0" />
        </div>
      </div>
    </div>
  );
}
