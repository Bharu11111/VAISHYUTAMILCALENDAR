import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Calculator,
  Compass,
  FileDown,
  Hash,
  HeartHandshake,
  Layers,
  Orbit,
  ShieldAlert,
  Sparkles,
  Star,
  Sun,
  Timer,
} from 'lucide-react';
import { MithraApi } from '@mithra/api-client';
import {
  LOCATIONS,
  NAKSHATRAS,
  RASIS,
  t,
} from '@mithra/shared-utils';
import {
  GoldenLotusDivider,
  HeritageCornerFlourish,
  MithraButton,
  MithraCard,
  MobilePageHeader,
  PillBadge,
  SouthIndianChart,
} from '@mithra/ui';
import type { PlanetCode, RasiCode, SouthIndianChartData } from '@mithra/types';
import { useUserStore } from '../store/useUserStore';

type ServiceId =
  | 'jathagam'
  | 'marriage_compatibility'
  | 'numerology'
  | 'prasannam'
  | 'planetary_positions'
  | 'gochara'
  | 'dasha_bhukti'
  | 'navamsa'
  | 'nakshatra_predictions'
  | 'dosha_analysis'
  | 'pariharam'
  | 'pdf_horoscope';

const ALL_12_SERVICES: {
  id: ServiceId;
  title: { ta: string; en: string };
  needsBirthTime: boolean;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'jathagam', title: { ta: '1. முழு ஜாதகம்', en: '1. Full Jathagam' }, needsBirthTime: true, icon: Compass },
  { id: 'marriage_compatibility', title: { ta: '2. திருமணப் பொருத்தம்', en: '2. Marriage Compatibility' }, needsBirthTime: false, icon: HeartHandshake },
  { id: 'numerology', title: { ta: '3. எண் கணிதம்', en: '3. Numerology' }, needsBirthTime: false, icon: Hash },
  { id: 'prasannam', title: { ta: '4. பிரசன்னம்', en: '4. Prasannam' }, needsBirthTime: false, icon: Sparkles },
  { id: 'planetary_positions', title: { ta: '5. கிரக நிலைகள்', en: '5. Planetary Positions' }, needsBirthTime: true, icon: Sun },
  { id: 'gochara', title: { ta: '6. கோச்சார பலன்', en: '6. Gochara' }, needsBirthTime: false, icon: Orbit },
  { id: 'dasha_bhukti', title: { ta: '7. தசா & புக்தி', en: '7. Dasha & Bhukti' }, needsBirthTime: true, icon: Timer },
  { id: 'navamsa', title: { ta: '8. நவாம்சம் (D9)', en: '8. Navamsa Chart' }, needsBirthTime: true, icon: Layers },
  { id: 'nakshatra_predictions', title: { ta: '9. நட்சத்திர பலன்கள்', en: '9. Nakshatra Predictions' }, needsBirthTime: false, icon: Star },
  { id: 'dosha_analysis', title: { ta: '10. தோஷ ஆய்வு', en: '10. Dosha Analysis' }, needsBirthTime: true, icon: ShieldAlert },
  { id: 'pariharam', title: { ta: '11. பரிகார தகவல்', en: '11. Pariharam Info' }, needsBirthTime: false, icon: Calculator },
  { id: 'pdf_horoscope', title: { ta: '12. PDF ஜாதக அறிக்கை', en: '12. PDF Horoscope Report' }, needsBirthTime: true, icon: FileDown },
];

interface JathagamApiPlanet {
  planetCode: PlanetCode;
  planet: { ta: string; en: string };
  rasiCode: RasiCode;
  rasi: { ta: string; en: string };
  siderealLongitude: number;
  degreeInRasiDms: string;
  nakshatra: { ta: string; en: string };
  pada: number;
  isRetrograde: boolean;
}

interface JathagamApiResponse {
  engineVersion: string;
  ayanamsaDms: string;
  lagna: JathagamApiPlanet;
  moonRasi: {
    rasiCode: RasiCode;
    rasi: { ta: string; en: string };
    nakshatra: { ta: string; en: string };
    pada: number;
  };
  planetaryPositions: JathagamApiPlanet[];
  rasiChartD1: Record<string, PlanetCode[]>;
  navamsaChartD9: Record<string, PlanetCode[]>;
  vimshottariDasha: {
    birthDashaBalance: { lord: { ta: string; en: string }; remainingYears: number };
    mahadashaTimeline: Array<{
      lordCode: string;
      lord: { ta: string; en: string };
      startUtc: string;
      endUtc: string;
    }>;
    activeOnDate: {
      mahadasha: { lordCode: string; lord: { ta: string; en: string }; startUtc: string; endUtc: string };
      bhukti: { lordCode: string; lord: { ta: string; en: string }; startUtc: string; endUtc: string };
      pratyantardasha: { lordCode: string; lord: { ta: string; en: string }; startUtc: string; endUtc: string };
      sookshmaDasha: { lordCode: string; lord: { ta: string; en: string }; startUtc: string; endUtc: string };
    };
  };
}

function normalizeChartGrid(raw?: Record<string, PlanetCode[]>): SouthIndianChartData {
  const grid: SouthIndianChartData = {
    1: [], 2: [], 3: [], 4: [], 5: [], 6: [],
    7: [], 8: [], 9: [], 10: [], 11: [], 12: [],
  };
  if (!raw) return grid;
  for (let r = 1 as RasiCode; r <= 12; r = (r + 1) as RasiCode) {
    grid[r] = Array.isArray(raw[String(r)]) ? raw[String(r)] : [];
  }
  return grid;
}

export function AstrologyServicesPage() {
  const { lang, user, locationId, selectedDate, updateBirthDetails, showToast } = useUserStore();
  const [active, setActive] = useState<ServiceId>('jathagam');

  const defaultLoc = LOCATIONS.find((l) => l.id === locationId) ?? LOCATIONS[0];

  // Progressive Birth Form (defaults to Pollachi, Tamil Nadu + Asia/Kolkata)
  const [dob, setDob] = useState(user.birthDetails?.dob || user.dob || '1994-05-18');
  const [birthTime, setBirthTime] = useState(user.birthDetails?.birthTime || '06:45');
  const [birthLocId, setBirthLocId] = useState<string>(defaultLoc.id);
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [submittedParams, setSubmittedParams] = useState({
    birthDate: user.birthDetails?.dob || user.dob || '1994-05-18',
    birthTime: user.birthDetails?.birthTime || '06:45',
    locationId: defaultLoc.id,
  });

  // Marriage compatibility inputs
  const [brideStar, setBrideStar] = useState(4); // Rohini
  const [groomStar, setGroomStar] = useState(13); // Hastham

  // Numerology input
  const [numName, setNumName] = useState('Vaishyu');
  // Prasannam input
  const [prasannaNumber, setPrasannaNumber] = useState(108);

  const activeService = ALL_12_SERVICES.find((s) => s.id === active)!;
  const submittedLoc = LOCATIONS.find((l) => l.id === submittedParams.locationId) ?? LOCATIONS[0];

  const jathagamQuery = useQuery<JathagamApiResponse>({
    queryKey: [
      'vaishyu-jathagam',
      submittedParams.birthDate,
      submittedParams.birthTime,
      submittedLoc.lat,
      submittedLoc.lon,
      selectedDate,
    ],
    queryFn: async () => {
      const res = await MithraApi.calculateJathagam({
        birthDate: submittedParams.birthDate,
        birthTime: submittedParams.birthTime,
        latitude: submittedLoc.lat,
        longitude: submittedLoc.lon,
        timezone: 'Asia/Kolkata',
        targetDate: selectedDate,
      });
      return res as unknown as JathagamApiResponse;
    },
    staleTime: 60_000,
    retry: 1,
  });

  const handleCalculate = (e: React.FormEvent) => {
    e.preventDefault();
    const chosenLoc = LOCATIONS.find((l) => l.id === birthLocId) ?? LOCATIONS[0];
    if (activeService.needsBirthTime) {
      updateBirthDetails({
        dob,
        birthTime,
        birthPlace: `${chosenLoc.name.en}, ${chosenLoc.state.en}`,
        gender,
        birthTimeAccurate: true,
      });
      setSubmittedParams({ birthDate: dob, birthTime, locationId: birthLocId });
    }
    showToast(
      lang === 'ta'
        ? `${activeService.title.ta} — திருக்கணிதம் DE440s கணிப்பு புதுப்பிக்கப்பட்டது`
        : `${activeService.title.en} — Thirukanitham DE440s calculation updated`
    );
  };

  // Numerology compound number
  const compoundNo = numName
    .toUpperCase()
    .split('')
    .reduce((acc, ch) => acc + ((ch.charCodeAt(0) % 8) + 1), 0);
  const destinyNo = ((compoundNo - 1) % 9) + 1;

  const jathagam = jathagamQuery.data ?? null;
  const d1Grid = normalizeChartGrid(jathagam?.rasiChartD1);
  const d9Grid = normalizeChartGrid(jathagam?.navamsaChartD9);

  return (
    <div className="space-y-4">
      <MobilePageHeader
        title={lang === 'ta' ? '12 ஜோதிட சேவைகள்' : '12 Astrology Services'}
        subtitle={
          lang === 'ta'
            ? 'திருக்கணிதம் + லஹிரி அயனாம்சம் (NASA JPL DE440s)'
            : 'Thirukanitham + Lahiri Engine (NASA JPL DE440s)'
        }
        rightAction={<PillBadge tone="gold">{lang === 'ta' ? 'திருக்கணிதம் · DE440s' : 'Thirukanitham · DE440s'}</PillBadge>}
      />

      {/* 12 Service Selector Cards — Royal Emerald & Gold Circular Badge Theme */}
      <div className="rounded-3xl border border-[#E5D4A6] bg-gradient-to-b from-[#FFFDF7] via-[#FBF5E4] to-[#F6ECD4] p-3.5 sm:p-5">
        <GoldenLotusDivider className="mb-3.5" />
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {ALL_12_SERVICES.map((svc) => {
            const Icon = svc.icon;
            const isCurrent = svc.id === active;
            return (
              <button
                key={svc.id}
                type="button"
                onClick={() => setActive(svc.id)}
                style={
                  isCurrent
                    ? { background: 'radial-gradient(circle at 50% 15%, #166246 0%, #0A3C2A 60%, #06281C 100%)' }
                    : { background: 'radial-gradient(circle at 50% 20%, #104935 0%, #083223 70%, #062319 100%)' }
                }
                className={`group relative flex items-center gap-2.5 overflow-hidden rounded-2xl border-2 px-3 py-3 text-left text-xs font-bold text-white transition-all duration-200 active:scale-[0.97] ${
                  isCurrent
                    ? 'border-[#F4DA84] shadow-[0_10px_22px_-8px_rgba(6,40,28,0.6)] ring-2 ring-[#F4DA84]/35'
                    : 'border-[#D9B14C]/70 opacity-90 hover:border-[#F4DA84] hover:opacity-100'
                }`}
              >
                <HeritageCornerFlourish className="absolute bottom-0 left-0 h-7 w-9 opacity-40" />
                <span className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#E5C158] bg-[#072A1D] text-[#F4DA84] shadow-sm">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="relative z-10 line-clamp-2 font-serif leading-snug">{t(svc.title, lang)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Dedicated Service Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Service-Specific Input Form */}
        <MithraCard className="p-5 lg:col-span-4">
          <h3 className="font-serif text-base font-bold text-[#0F3D2E]">{t(activeService.title, lang)}</h3>
          <p className="mt-1 text-xs text-[#5C665E]">
            {activeService.needsBirthTime
              ? lang === 'ta'
                ? 'முழு ஜாதக கணிப்பிற்கு பிறந்த தேதி, துல்லியமான பிறந்த நேரம் & ஊர் அவசியம்.'
                : 'Full chart calculations require DOB, exact birth time, birth place & gender.'
              : lang === 'ta'
                ? 'கீழே உள்ள விவரங்களைத் தேர்ந்தெடுத்து பலனை உடனே காண்க.'
                : 'Configure inputs below to preview the service workflow.'}
          </p>

          <form onSubmit={handleCalculate} className="mt-4 space-y-3 text-xs">
            {active === 'marriage_compatibility' ? (
              <>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">{lang === 'ta' ? 'மணமகள் நட்சத்திரம்' : 'Bride Nakshatra'}</label>
                  <select value={brideStar} onChange={(e) => setBrideStar(Number(e.target.value))} className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2">
                    {NAKSHATRAS.map((n) => (
                      <option key={n.code} value={n.code}>{t(n.name, lang)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">{lang === 'ta' ? 'மணமகன் நட்சத்திரம்' : 'Groom Nakshatra'}</label>
                  <select value={groomStar} onChange={(e) => setGroomStar(Number(e.target.value))} className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2">
                    {NAKSHATRAS.map((n) => (
                      <option key={n.code} value={n.code}>{t(n.name, lang)}</option>
                    ))}
                  </select>
                </div>
              </>
            ) : active === 'numerology' ? (
              <>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">{lang === 'ta' ? 'பெயர் (English Letters)' : 'Full Name'}</label>
                  <input value={numName} onChange={(e) => setNumName(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">{lang === 'ta' ? 'பிறந்த தேதி' : 'Date of Birth'}</label>
                  <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2" />
                </div>
              </>
            ) : active === 'prasannam' ? (
              <div>
                <label className="mb-1 block font-semibold text-[#0F3D2E]">{lang === 'ta' ? 'பிரசன்ன எண் (1 – 249)' : 'Prasannam Seed Number (1 – 249)'}</label>
                <input
                  type="number"
                  min={1}
                  max={249}
                  value={prasannaNumber}
                  onChange={(e) => setPrasannaNumber(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
            ) : (
              <>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">{lang === 'ta' ? 'பிறந்த தேதி *' : 'Date of Birth *'}</label>
                  <input type="date" required value={dob} onChange={(e) => setDob(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">{lang === 'ta' ? 'துல்லியமான பிறந்த நேரம் *' : 'Exact Birth Time *'}</label>
                  <input type="time" required value={birthTime} onChange={(e) => setBirthTime(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">{lang === 'ta' ? 'பிறந்த ஊர் *' : 'Birth Location *'}</label>
                  <select value={birthLocId} onChange={(e) => setBirthLocId(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2">
                    {LOCATIONS.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {t(loc.name, lang)} ({loc.lat.toFixed(2)}°N, {loc.lon.toFixed(2)}°E)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">{lang === 'ta' ? 'பாலினம்' : 'Gender'}</label>
                  <select value={gender} onChange={(e) => setGender(e.target.value as 'male' | 'female')} className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2">
                    <option value="male">{lang === 'ta' ? 'ஆண் (Male)' : 'Male'}</option>
                    <option value="female">{lang === 'ta' ? 'பெண் (Female)' : 'Female'}</option>
                  </select>
                </div>
              </>
            )}

            <MithraButton type="submit" variant="gold" className="w-full">
              {lang === 'ta' ? 'திருக்கணித கணிப்பைக் காண்க' : 'Calculate with Engine'}
            </MithraButton>
          </form>
        </MithraCard>

        {/* Right: Real Engine Results Area (Zero Fake Demo Charts) */}
        <MithraCard ornate className="p-5 lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DEC8] pb-3">
            <div>
              <h2 className="font-serif text-lg font-bold text-[#0F3D2E]">{t(activeService.title, lang)}</h2>
              <div className="text-[11px] text-[#5C665E]">
                Thirukanitham · Lahiri {jathagam?.ayanamsaDms ?? ''} · {t(submittedLoc.name, lang)} ({submittedParams.birthDate} {submittedParams.birthTime} IST)
              </div>
            </div>
            <PillBadge tone="green">DE440s LIVE ENGINE</PillBadge>
          </div>

          {active === 'jathagam' && (
            jathagamQuery.isLoading ? (
              <div className="animate-pulse space-y-3 py-6 text-center text-xs text-[#5C665E]">
                {lang === 'ta' ? 'ஜாதகம் கணிக்கப்படுகிறது…' : 'Calculating Jathagam via DE440s engine…'}
              </div>
            ) : !jathagam ? (
              <div className="rounded-2xl border border-[#C59B27]/40 bg-[#FFFDF7] p-6 text-center text-xs font-bold text-[#7A5B0B]">
                <AlertCircle className="mx-auto mb-2 h-6 w-6" />
                {lang === 'ta'
                  ? 'ஜாதக கணிப்பு சேவை தற்போது கிடைக்கவில்லை. பின்னர் முயற்சிக்கவும்.'
                  : 'Jathagam calculation engine is currently unavailable.'}
              </div>
            ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                <div className="rounded-xl bg-[#FDFBF4] border border-[#E6DEC8] p-2.5">
                  <div className="text-[10px] text-[#6A746D]">லக்னம் / Lagnam</div>
                  <div className="font-bold text-[#0F3D2E]">{t(jathagam.lagna.rasi, lang)}</div>
                  <div className="text-[10px] text-[#7A5B0B] tabular-nums">{jathagam.lagna.degreeInRasiDms}</div>
                </div>
                <div className="rounded-xl bg-[#FDFBF4] border border-[#E6DEC8] p-2.5">
                  <div className="text-[10px] text-[#6A746D]">ராசி / Rasi</div>
                  <div className="font-bold text-[#0F3D2E]">{t(jathagam.moonRasi.rasi, lang)}</div>
                </div>
                <div className="rounded-xl bg-[#FDFBF4] border border-[#E6DEC8] p-2.5">
                  <div className="text-[10px] text-[#6A746D]">நட்சத்திரம்</div>
                  <div className="font-bold text-[#0F3D2E]">
                    {t(jathagam.moonRasi.nakshatra, lang)} ({lang === 'ta' ? `பாதம் ${jathagam.moonRasi.pada}` : `Pada ${jathagam.moonRasi.pada}`})
                  </div>
                </div>
                <div className="rounded-xl bg-[#FDFBF4] border border-[#E6DEC8] p-2.5">
                  <div className="text-[10px] text-[#6A746D]">நடப்பு தசா / புக்தி</div>
                  <div className="font-bold text-[#0F3D2E]">
                    {t(jathagam.vimshottariDasha.activeOnDate.mahadasha.lord, lang)} / {t(jathagam.vimshottariDasha.activeOnDate.bhukti.lord, lang)}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <SouthIndianChart title={lang === 'ta' ? 'ராசி கட்டம் (D1)' : 'Rasi Chart (D1)'} data={d1Grid} lang={lang} />
                <SouthIndianChart title={lang === 'ta' ? 'நவாம்சம் (D9)' : 'Navamsa (D9)'} data={d9Grid} lang={lang} />
              </div>
            </div>
            )
          )}

          {active === 'marriage_compatibility' && (
            <div className="rounded-2xl border border-[#C59B27]/40 bg-[#FFFDF7] p-6 text-center space-y-2 text-xs">
              <AlertCircle className="mx-auto h-7 w-7 text-[#B45309]" />
              <div className="font-serif text-sm font-bold text-[#0F3D2E]">
                {lang === 'ta'
                  ? 'திருமண 10 பொருத்த சரிபார்க்கப்பட்ட கணிப்பு சேவை விரைவில் இணைக்கப்படும்'
                  : 'Validated 10-Porutham compatibility module is currently unavailable'}
              </div>
              <p className="text-[#5C665E]">
                {lang === 'ta'
                  ? 'மாதிரி/தோராய மதிப்பெண்கள் நீக்கப்பட்டுள்ளன. பாரம்பரிய திருக்கணித 10-பொருத்த விதிகள் சரிபார்க்கப்பட்ட பின் வெளியிடப்படும்.'
                  : 'Placeholder compatibility scores have been removed. Verified Thirukanitham 10-Porutham rules will appear once validated.'}
              </p>
            </div>
          )}

          {active === 'numerology' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-center">
              <div className="rounded-2xl border border-[#C59B27]/50 bg-[#FBF3DC]/70 p-4">
                <div className="text-xs text-[#7A5B0B]">{lang === 'ta' ? 'பெயர் கூட்டு எண்' : 'Name Compound'}</div>
                <div className="mt-1 font-serif text-3xl font-extrabold text-[#0F3D2E]">{compoundNo}</div>
              </div>
              <div className="rounded-2xl border border-[#0F3D2E]/30 bg-[#E6F2ED] p-4">
                <div className="text-xs text-[#0F3D2E]">{lang === 'ta' ? 'விதி எண் (Destiny)' : 'Destiny Number'}</div>
                <div className="mt-1 font-serif text-3xl font-extrabold text-[#0F3D2E]">{destinyNo}</div>
              </div>
              <div className="rounded-2xl border border-[#E6DEC8] bg-[#FDFBF4] p-4">
                <div className="text-xs text-[#5C665E]">{lang === 'ta' ? 'அதிர்ஷ்ட நாட்கள்' : 'Lucky Days'}</div>
                <div className="mt-2 text-sm font-bold text-[#0F3D2E]">
                  {lang === 'ta' ? 'வியாழன், வெள்ளி' : 'Thursday, Friday'}
                </div>
              </div>
            </div>
          )}

          {active === 'prasannam' && (
            <div className="rounded-2xl border border-[#C59B27]/50 bg-[#FFFDF6] p-4 space-y-2 text-xs">
              <div className="font-serif text-base font-bold text-[#0F3D2E]">
                {lang === 'ta' ? `பிரசன்ன எண் #${prasannaNumber} — ஆரூட லக்னம்: ${RASIS[prasannaNumber % 12].name.ta}` : `Prasannam #${prasannaNumber} — Arudha Lagnam: ${RASIS[prasannaNumber % 12].name.en}`}
              </div>
              <p className="text-[#35443C]">
                {lang === 'ta'
                  ? 'கேட்ட காரியம் சுப கிரக பார்வையில் உள்ளதால், குறுகிய காலத்தில் நேர்மறையான முன்னேற்றம் எதிர்பார்க்கலாம் (மாதிரி பலன்).'
                  : 'Benefic planetary aspect indicates constructive progress on your query within the near cycle (Demo result).'}
              </p>
            </div>
          )}

          {active === 'planetary_positions' && (
            !jathagam ? (
              <div className="p-6 text-center text-xs font-bold text-[#7A5B0B]">
                {jathagamQuery.isLoading ? (lang === 'ta' ? 'கிரக நிலைகள் கணிக்கப்படுகிறது…' : 'Calculating planetary positions…') : (lang === 'ta' ? 'கிரக நிலைகள் தற்போது கிடைக்கவில்லை.' : 'Planetary positions unavailable.')}
              </div>
            ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4] text-[#0F3D2E]">
                  <tr>
                    <th className="p-2">{lang === 'ta' ? 'கிரகம்' : 'Planet'}</th>
                    <th className="p-2">{lang === 'ta' ? 'ராசி' : 'Rasi'}</th>
                    <th className="p-2">{lang === 'ta' ? 'நிரயண பாகை' : 'Longitude (Nirayana)'}</th>
                    <th className="p-2">{lang === 'ta' ? 'நட்சத்திரம் / பாதம்' : 'Nakshatra / Pada'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E9D6] tabular-nums">
                  {jathagam.planetaryPositions.map((row) => (
                    <tr key={row.planetCode}>
                      <td className="p-2 font-bold text-[#0F3D2E]">
                        {t(row.planet, lang)} {row.isRetrograde ? (lang === 'ta' ? '(வக்ரம்)' : '(R)') : ''}
                      </td>
                      <td className="p-2">{t(row.rasi, lang)}</td>
                      <td className="p-2">{row.siderealLongitude.toFixed(2)}° ({row.degreeInRasiDms})</td>
                      <td className="p-2">{t(row.nakshatra, lang)} · {row.pada}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )
          )}

          {active === 'dasha_bhukti' && (
            !jathagam ? (
              <div className="p-6 text-center text-xs font-bold text-[#7A5B0B]">
                {jathagamQuery.isLoading ? (lang === 'ta' ? 'தசா-புக்தி கணிக்கப்படுகிறது…' : 'Calculating Vimshottari Dasha…') : (lang === 'ta' ? 'தசா-புக்தி விவரம் தற்போது கிடைக்கவில்லை.' : 'Dasha timeline unavailable.')}
              </div>
            ) : (
            <div className="space-y-2 text-xs">
              <div className="rounded-xl border border-[#0F3D2E] bg-[#E6F2ED] p-3">
                <div className="font-bold text-[#0F3D2E]">
                  {lang === 'ta' ? `நடப்பு தசா நிலை (${selectedDate})` : `Active Dasha on ${selectedDate}`}
                </div>
                <div className="mt-1 text-[#15241E]">
                  <b>{lang === 'ta' ? 'மகா தசா:' : 'Mahadasha:'}</b> {t(jathagam.vimshottariDasha.activeOnDate.mahadasha.lord, lang)} ·{' '}
                  <b>{lang === 'ta' ? 'புக்தி:' : 'Bhukti:'}</b> {t(jathagam.vimshottariDasha.activeOnDate.bhukti.lord, lang)} ·{' '}
                  <b>{lang === 'ta' ? 'அந்தரம்:' : 'Pratyantardasha:'}</b> {t(jathagam.vimshottariDasha.activeOnDate.pratyantardasha.lord, lang)} ·{' '}
                  <b>{lang === 'ta' ? 'சூட்சுமம்:' : 'Sookshma:'}</b> {t(jathagam.vimshottariDasha.activeOnDate.sookshmaDasha.lord, lang)}
                </div>
              </div>
              {jathagam.vimshottariDasha.mahadashaTimeline.map((d, i) => {
                const isActive = d.lordCode === jathagam.vimshottariDasha.activeOnDate.mahadasha.lordCode;
                return (
                  <div key={i} className={`flex flex-wrap items-center justify-between rounded-xl border p-3 ${isActive ? 'border-[#0F3D2E] bg-[#E6F2ED]' : 'border-[#E6DEC8] bg-[#FDFBF4]'}`}>
                    <div className="font-bold text-[#0F3D2E]">{t(d.lord, lang)} {lang === 'ta' ? 'மகா தசா' : 'Mahadasha'}</div>
                    <PillBadge tone={isActive ? 'green' : 'neutral'}>
                      {d.startUtc.slice(0, 10)} → {d.endUtc.slice(0, 10)}
                    </PillBadge>
                  </div>
                );
              })}
            </div>
            )
          )}

          {active === 'navamsa' && (
            !jathagam ? (
              <div className="p-6 text-center text-xs font-bold text-[#7A5B0B]">
                {jathagamQuery.isLoading ? (lang === 'ta' ? 'நவாம்சம் கணிக்கப்படுகிறது…' : 'Calculating Navamsa…') : (lang === 'ta' ? 'நவாம்ச கட்டம் தற்போது கிடைக்கவில்லை.' : 'Navamsa chart unavailable.')}
              </div>
            ) : (
            <div className="max-w-md mx-auto">
              <SouthIndianChart title={lang === 'ta' ? 'நவாம்ச கட்டம் (D9)' : 'Navamsa Chart (D9)'} data={d9Grid} lang={lang} />
            </div>
            )
          )}

          {active === 'gochara' && (
            <div className="rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-4 space-y-3 text-xs">
              <p>{lang === 'ta' ? 'முழு 8 கிரக கோச்சார பெயர்ச்சி தொகுப்பைத் திறந்து 12 ராசி பலன்களைப் பார்க்கவும்.' : 'Open the complete 8-planet Gochara Transit Explorer for detailed 12-Rasi effects.'}</p>
              <Link to="/gochara">
                <MithraButton variant="primary" size="sm">{lang === 'ta' ? 'கோச்சார தொகுப்பைத் திற →' : 'Open Gochara Explorer →'}</MithraButton>
              </Link>
            </div>
          )}

          {['nakshatra_predictions', 'dosha_analysis', 'pariharam', 'pdf_horoscope'].includes(active) && (
            <div className="space-y-3 text-xs">
              <div className="rounded-xl border border-[#C59B27]/40 bg-[#FFFDF6] p-4 space-y-1.5">
                <div className="font-bold text-[#0F3D2E]">
                  {active === 'nakshatra_predictions' && (lang === 'ta' ? 'ரோகிணி நட்சத்திர குணநலன்கள் & பலன் (மாதிரி)' : 'Rohini Nakshatra Traits & Predictions (Demo)')}
                  {active === 'dosha_analysis' && (lang === 'ta' ? 'செவ்வாய், ராகு-கேது & கால சர்ப்ப தோஷ ஆய்வு (மாதிரி)' : 'Chevvai, Rahu-Ketu & Kala Sarpa Dosha Check (Demo)')}
                  {active === 'pariharam' && (lang === 'ta' ? 'வழிபாட்டு & ஆலய பரிகார வழிகாட்டி (மாதிரி)' : 'Temple & Worship Pariharam Guidance (Demo)')}
                  {active === 'pdf_horoscope' && (lang === 'ta' ? 'முழு ஜாதக PDF அறிக்கை (Phase 7 Engine)' : 'Comprehensive PDF Horoscope Report')}
                </div>
                <p className="leading-relaxed text-[#35443C]">
                  {active === 'dosha_analysis'
                    ? lang === 'ta'
                      ? 'செவ்வாய் தோஷம்: இல்லை | ராகு-கேது தோஷம்: சமநிலை | புத்திர & களத்திர பாவம் வலுவாக உள்ளது.'
                      : 'Chevvai Dosham: Absent | Rahu-Ketu Dosham: Balanced | 7th house benefic aspect present.'
                    : lang === 'ta'
                      ? 'உங்கள் ஜாதக நிலைக்கு ஏற்ப சுப பலன்கள் மற்றும் ஆலய வழிபாட்டு பரிந்துரைகள் இங்கு விரிவாக வழங்கப்படும்.'
                      : 'Detailed Thirukanitham calculation outputs and structured bilingual guidance render here upon Phase 5 engine connection.'}
                </p>
              </div>
              {active === 'pdf_horoscope' && (
                <MithraButton
                  variant="gold"
                  size="sm"
                  onClick={() => showToast(lang === 'ta' ? 'மாதிரி ஜாதக PDF முன்னோட்டம் தயார்!' : 'Demo Jathagam PDF generation simulated!')}
                >
                  <FileDown className="h-4 w-4" />
                  {lang === 'ta' ? 'மாதிரி PDF அறிக்கை உருவாக்கு' : 'Generate Sample PDF Report (Demo)'}
                </MithraButton>
              )}
            </div>
          )}
        </MithraCard>
      </div>
    </div>
  );
}
