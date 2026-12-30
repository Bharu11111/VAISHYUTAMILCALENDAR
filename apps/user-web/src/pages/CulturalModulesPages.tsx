import React, { useState } from 'react';
import {
  Bell,
  BellOff,
  CalendarHeart,
  Flame,
  Moon,
  Orbit,
  Share2,
} from 'lucide-react';
import {
  getLocalTodayInfo,
  MUHURTHAM_CATEGORIES,
  RASIS,
  t,
  VRATHAM_TYPES,
} from '@mithra/shared-utils';
import {
  DailyGocharaChart,
  KolamPattern,
  MithraButton,
  MithraCard,
  MobilePageHeader,
  PillBadge,
} from '@mithra/ui';
import type { MuhurthamCategory, RasiCode, VrathamType } from '@mithra/types';
import { useUserStore } from '../store/useUserStore';
import { MithraLocalAdSlot } from '../components/ads';
import {
  useCalendarDayBundle,
  useFestivalsQuery,
  useMuhurthamsQuery,
  useVrathamsQuery,
} from '../lib/calendarQueries';

// ============================================================================
// PART 13 — MUHURTHAM MODULE (All 10 Categories — Real PostgreSQL API Only)
// ============================================================================
export function MuhurthamPage() {
  const { lang, availableYears, showToast } = useUserStore();
  const [category, setCategory] = useState<MuhurthamCategory | 'all'>('all');
  const [year, setYear] = useState<number>(getLocalTodayInfo().year);

  const muhurthamQuery = useMuhurthamsQuery(year, category === 'all' ? undefined : category);
  const items = muhurthamQuery.data ?? [];

  return (
    <div className="space-y-4">
      <MobilePageHeader
        title={lang === 'ta' ? `சுப முகூர்த்த நாட்கள் ${year}` : `Subha Muhurtham ${year}`}
        subtitle={lang === 'ta' ? '10 வகை சுப காரிய முகூர்த்த நேரங்கள்' : 'All 10 auspicious ceremony categories'}
        rightAction={
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="h-9 rounded-xl border border-[#C59B27]/60 bg-white px-2.5 text-xs font-bold text-[#0F3D2E]"
          >
            {availableYears.map((y) => (
              <option key={y.year} value={y.year}>
                {y.year} {y.status === 'ARCHIVED' ? '(Archived)' : ''}
              </option>
            ))}
          </select>
        }
      />

      {/* Royal Cultural Muhurtham Hero Strip */}
      <div className="relative overflow-hidden rounded-2xl border-2 border-[#D9B14C] bg-[#08241B] p-4 text-white shadow-md">
        <img
          src="/assets/hero-temple-dawn.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-45"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#061E16]/95 via-[#0B3D2B]/85 to-[#0B3D2B]/55"
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-[#F4DA84]">
              {lang === 'ta' ? 'வளர்பிறை சுப வேளைகள் · பாரம்பரிய முறை' : 'Auspicious Ceremony Windows · Traditional'}
            </div>
            <div className="mt-0.5 font-serif text-base font-extrabold">
              {lang === 'ta'
                ? 'திருமணம், கிரகப்பிரவேசம், வாகனம் & தொழில் முகூர்த்தம்'
                : 'Marriage, Housewarming, Vehicle & Business Muhurthams'}
            </div>
          </div>
          <PillBadge tone="gold">{lang === 'ta' ? 'பாரம்பரிய முறை' : 'Traditional'}</PillBadge>
        </div>
      </div>

      {/* 10 Category Tabs */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setCategory('all')}
          className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
            category === 'all' ? 'bg-[#0F3D2E] text-[#FBF3DC]' : 'border border-[#E6DEC8] bg-white text-[#4A564E]'
          }`}
        >
          {lang === 'ta' ? 'அனைத்தும் (10)' : 'All Categories (10)'}
        </button>
        {MUHURTHAM_CATEGORIES.map((cat) => (
          <button
            key={cat.key}
            type="button"
            onClick={() => setCategory(cat.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              category === cat.key
                ? 'bg-[#0F3D2E] text-[#FBF3DC]'
                : 'border border-[#E6DEC8] bg-white text-[#4A564E] hover:border-[#C59B27]'
            }`}
          >
            {t(cat.label, lang)}
          </button>
        ))}
      </div>

      {muhurthamQuery.isLoading ? (
        <MithraCard className="p-8 text-center text-sm text-[#5C665E]">
          {lang === 'ta' ? 'முகூர்த்த தரவுகள் ஏற்றுகிறது…' : 'Loading Muhurtham dates…'}
        </MithraCard>
      ) : items.length === 0 ? (
        <MithraCard className="p-8 text-center text-sm text-[#5C665E]">
          {lang === 'ta'
            ? `${year} ஆண்டிற்கான சரிபார்க்கப்பட்ட முகூர்த்த தரவுகள் தற்போது கிடைக்கவில்லை.`
            : `Validated Muhurtham records are currently unavailable for ${year}.`}
        </MithraCard>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((m) => {
            const catLabel = MUHURTHAM_CATEGORIES.find((c) => c.key === m.category)?.label;
            return (
              <MithraCard key={m.id} ornate className="p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <PillBadge tone="gold">
                      <CalendarHeart className="h-3 w-3" />
                      {catLabel ? t(catLabel, lang) : m.category}
                    </PillBadge>
                    <span className="rounded-lg bg-[#0F3D2E] px-2.5 py-1 text-xs font-bold tabular-nums text-[#FBF3DC]">
                      {m.date} · {t(m.tamilDateLabel, lang)}
                    </span>
                  </div>
                  <div className="mt-3 font-serif text-lg font-extrabold text-[#0F3D2E] tabular-nums">
                    {m.timeRange}
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-[#35443C]">
                    <div><b>{lang === 'ta' ? 'நட்சத்திரம்:' : 'Nakshatra:'}</b> {t(m.nakshatra, lang)}</div>
                    <div><b>{lang === 'ta' ? 'திதி:' : 'Tithi:'}</b> {t(m.tithi, lang)}</div>
                    <div><b>{lang === 'ta' ? 'ராசி:' : 'Rasi:'}</b> {t(m.rasi, lang)}</div>
                    <div><b>{lang === 'ta' ? 'லக்னம்:' : 'Lagnam:'}</b> {t(m.lagnam, lang)}</div>
                  </div>
                  <p className="mt-2 text-xs text-[#5C665E]">{t(m.notes, lang)}</p>
                </div>
                <div className="flex items-center justify-between border-t border-[#E6DEC8] pt-3 text-xs">
                  <span className="text-[#7A6F58]">{m.location}</span>
                  <MithraButton
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      showToast(lang === 'ta' ? 'முகூர்த்த தகவல் பகிர்விற்கு நகலெடுக்கப்பட்டது!' : 'Muhurtham timing copied to share!')
                    }
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    {lang === 'ta' ? 'பகிர்' : 'Share'}
                  </MithraButton>
                </div>
              </MithraCard>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// PART 14A — VRATHAM MODULE (All 9 Vratham Types)
// ============================================================================
export function VrathamPage() {
  const { lang, availableYears, showToast } = useUserStore();
  const [selectedType, setSelectedType] = useState<VrathamType | 'all'>('all');
  const [year, setYear] = useState<number>(getLocalTodayInfo().year);
  const vrathamQuery = useVrathamsQuery(year, selectedType === 'all' ? undefined : selectedType);
  const [alerts, setAlerts] = useState<Record<string, boolean>>({});

  const items = vrathamQuery.data ?? [];

  return (
    <div className="space-y-4">
      <MobilePageHeader
        title={lang === 'ta' ? `விரத நாட்கள் ${year}` : `Vratham Calendar ${year}`}
        subtitle={lang === 'ta' ? 'அமாவாசை, பௌர்ணமி, ஏகாதசி, பிரதோஷம் & சஷ்டி' : 'All 9 sacred Tamil fasting observances'}
        rightAction={
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="h-9 rounded-xl border border-[#C59B27]/60 bg-white px-2.5 text-xs font-bold text-[#0F3D2E]"
          >
            {availableYears.map((y) => (
              <option key={y.year} value={y.year}>{y.year}</option>
            ))}
          </select>
        }
      />

      {/* Sacred Vratham Editorial Banner */}
      <div className="relative overflow-hidden rounded-2xl border-2 border-[#D9B14C] bg-gradient-to-r from-[#07261C] via-[#0F3D2E] to-[#163B56] p-4 text-white shadow-md">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-[#F4DA84]">
              {lang === 'ta' ? 'புனித விரதங்கள் & வழிபாட்டு நாட்கள்' : 'Sacred Tamil Fasting & Worship Days'}
            </div>
            <div className="mt-0.5 font-serif text-base font-extrabold">
              {lang === 'ta' ? `ஏகாதசி, பிரதோஷம், அமாவாசை & சஷ்டி (${year})` : `Ekadashi, Pradosham, Amavasai & Sashti (${year})`}
            </div>
          </div>
          <PillBadge tone="gold">{lang === 'ta' ? 'பாரம்பரிய தமிழ் காலண்டர்' : 'Traditional Tamil Calendar'}</PillBadge>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setSelectedType('all')}
          className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
            selectedType === 'all' ? 'bg-[#0F3D2E] text-[#FBF3DC]' : 'border border-[#E6DEC8] bg-white text-[#4A564E]'
          }`}
        >
          {lang === 'ta' ? 'அனைத்தும் (9)' : 'All (9)'}
        </button>
        {VRATHAM_TYPES.map((vt) => (
          <button
            key={vt.key}
            type="button"
            onClick={() => setSelectedType(vt.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              selectedType === vt.key ? 'bg-[#0F3D2E] text-[#FBF3DC]' : 'border border-[#E6DEC8] bg-white text-[#4A564E]'
            }`}
          >
            {t(vt.label, lang)}
          </button>
        ))}
      </div>

      {vrathamQuery.isLoading ? (
        <MithraCard className="p-8 text-center text-sm text-[#5C665E]">
          {lang === 'ta' ? 'விரத நாட்கள் ஏற்றுகிறது…' : 'Loading Vratham dates…'}
        </MithraCard>
      ) : items.length === 0 ? (
        <MithraCard className="p-8 text-center text-sm text-[#5C665E]">
          {lang === 'ta'
            ? `${year} ஆண்டிற்கு இந்த விரத வகைக்கான தரவுகள் தற்போது கிடைக்கவில்லை.`
            : `No validated Vratham records available for this filter in ${year}.`}
        </MithraCard>
      ) : (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((v) => {
          const isAlertOn = alerts[v.id];
          return (
            <MithraCard key={v.id} className="p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <PillBadge tone="blue">
                    <Moon className="h-3 w-3" /> {t(v.tamilDateLabel, lang)}
                  </PillBadge>
                  <span className="text-xs font-bold tabular-nums text-[#0F3D2E]">{v.date}</span>
                </div>
                <h3 className="mt-2.5 font-serif text-base font-bold text-[#0F3D2E]">{t(v.name, lang)}</h3>
                <div className="mt-1 text-xs font-semibold text-[#7A5B0B]">{v.timing}</div>
                <p className="mt-2 text-xs leading-relaxed text-[#4A564E]">{t(v.significance, lang)}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAlerts((prev) => ({ ...prev, [v.id]: !prev[v.id] }));
                  showToast(
                    !isAlertOn
                      ? lang === 'ta' ? 'விரத நினைவூட்டல் இயக்கப்பட்டது (Demo)' : 'Vratham reminder enabled (Demo)'
                      : lang === 'ta' ? 'விரத நினைவூட்டல் நிறுத்தப்பட்டது' : 'Vratham reminder paused'
                  );
                }}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition ${
                  isAlertOn
                    ? 'border-[#0F3D2E] bg-[#E6F2ED] text-[#0F3D2E]'
                    : 'border-[#E6DEC8] bg-[#FDFBF4] text-[#5C665E]'
                }`}
              >
                {isAlertOn ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
                {isAlertOn
                  ? lang === 'ta' ? 'நினைவூட்டல் இயக்கம்' : 'Reminder Active'
                  : lang === 'ta' ? 'நினைவூட்டல் அமை' : 'Set Reminder'}
              </button>
            </MithraCard>
          );
        })}
      </div>
      )}
    </div>
  );
}

// ============================================================================
// PART 14B — FESTIVALS MODULE (Real PostgreSQL API Only)
// ============================================================================
export function FestivalsPage() {
  const { lang, availableYears, showToast } = useUserStore();
  const [cat, setCat] = useState<'all' | 'major' | 'temple' | 'regional'>('all');
  const [year, setYear] = useState<number>(getLocalTodayInfo().year);

  const festQuery = useFestivalsQuery(year, cat === 'all' ? undefined : cat);
  const items = festQuery.data ?? [];

  return (
    <div className="space-y-4">
      <MobilePageHeader
        title={lang === 'ta' ? `தமிழ் பண்டிகைகள் ${year}` : `Tamil Festivals ${year}`}
        subtitle={lang === 'ta' ? 'தமிழ்நாடு & கோவில் திருவிழாக்கள்' : 'Major Tamil Nadu & temple festivals'}
        rightAction={
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="h-9 rounded-xl border border-[#C59B27]/60 bg-white px-2.5 text-xs font-bold text-[#0F3D2E]"
          >
            {availableYears.map((y) => (
              <option key={y.year} value={y.year}>{y.year}</option>
            ))}
          </select>
        }
      />

      {/* Royal Cultural Festivals Editorial Banner */}
      <div className="relative overflow-hidden rounded-2xl border-2 border-[#D9B14C] bg-[#08241B] p-4 text-white shadow-md">
        <img
          src="/assets/hero-temple-dawn.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-55"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#061E16]/95 via-[#0B3D2B]/82 to-[#0B3D2B]/45"
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-[#F4DA84]">
              {lang === 'ta' ? 'தமிழ் கலாச்சாரம் & ஆலயத் திருவிழாக்கள்' : 'Tamil Cultural & Temple Festivals'}
            </div>
            <div className="mt-0.5 font-serif text-base font-extrabold">
              {lang === 'ta' ? `முக்கிய பண்டிகைகள் & சிறப்பு தினங்கள் (${year})` : `Major Festivals & Auspicious Days (${year})`}
            </div>
          </div>
          <PillBadge tone="gold">{lang === 'ta' ? 'பாரம்பரிய தமிழ் காலண்டர்' : 'Traditional Tamil Calendar'}</PillBadge>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['all', { ta: 'அனைத்தும்', en: 'All Festivals' }],
            ['major', { ta: 'முக்கிய பண்டிகைகள்', en: 'Major Festivals' }],
            ['temple', { ta: 'கோவில் திருவிழாக்கள்', en: 'Temple Festivals' }],
            ['regional', { ta: 'பிராந்திய விழாக்கள்', en: 'Regional' }],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setCat(k)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              cat === k ? 'bg-[#0F3D2E] text-[#FBF3DC]' : 'border border-[#E6DEC8] bg-white text-[#4A564E]'
            }`}
          >
            {t(lbl, lang)}
          </button>
        ))}
      </div>

      {festQuery.isLoading ? (
        <MithraCard className="p-8 text-center text-sm text-[#5C665E]">
          {lang === 'ta' ? 'பண்டிகை விவரங்கள் ஏற்றுகிறது…' : 'Loading festival records…'}
        </MithraCard>
      ) : items.length === 0 ? (
        <MithraCard className="p-8 text-center text-sm text-[#5C665E]">
          {lang === 'ta'
            ? `${year} ஆண்டிற்கு இந்த பிரிவில் வெளியிடப்பட்ட பண்டிகை தரவுகள் தற்போது கிடைக்கவில்லை.`
            : `No published festival records available for this category in ${year}.`}
        </MithraCard>
      ) : (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {items.map((f) => (
          <MithraCard key={f.id} ornate className="overflow-hidden">
            <div className="h-1.5" style={{ backgroundColor: f.accentColor }} />
            <div className="p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <PillBadge tone="gold">
                    <Flame className="h-3 w-3" /> {t(f.tamilDateLabel, lang)} · {t(f.region, lang)}
                  </PillBadge>
                  <h3 className="mt-2 font-serif text-lg font-bold text-[#0F3D2E]">{t(f.name, lang)}</h3>
                </div>
                <span className="shrink-0 rounded-xl bg-[#0F3D2E] px-3 py-1.5 text-xs font-bold tabular-nums text-[#FBF3DC]">
                  {f.date}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#35443C]">{t(f.description, lang)}</p>
              <div className="flex justify-end pt-1">
                <MithraButton
                  variant="outline"
                  size="sm"
                  onClick={() => showToast(lang === 'ta' ? `${f.name.ta} வாழ்த்து நகலெடுக்கப்பட்டது!` : `${f.name.en} details copied!`)}
                >
                  <Share2 className="h-3.5 w-3.5" /> {lang === 'ta' ? 'பகிர்' : 'Share'}
                </MithraButton>
              </div>
            </div>
          </MithraCard>
        ))}
      </div>
      )}
    </div>
  );
}

// ============================================================================
// PART 15 — GOCHARA MODULE (Live DE440s Daily Planetary Positions — No Static Demo)
// ============================================================================
export function GocharaPage() {
  const { lang, user, selectedDate, setSelectedDate, locationId } = useUserStore();
  const [rasiCode, setRasiCode] = useState<RasiCode>(user.rasiCode ?? 2);

  const dayBundle = useCalendarDayBundle(selectedDate, locationId);
  const gochara = dayBundle.data?.gochara;
  const panchangam = dayBundle.data?.panchangam;
  const selectedRasi = RASIS.find((r) => r.code === rasiCode) ?? RASIS[0];

  return (
    <div className="space-y-4">
      <MobilePageHeader
        title={lang === 'ta' ? 'கோச்சார கிரக நிலைகள்' : 'Gochara Planetary Transits'}
        subtitle={lang === 'ta' ? 'பாரம்பரிய தமிழ் பஞ்சாங்கம் · சூரியன், சந்திரன், ராகு, கேது' : 'Traditional Tamil Panchangam · Verified Sun, Moon, Rahu & Ketu'}
        rightAction={
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            className="h-9 rounded-xl border border-[#C59B27]/60 bg-white px-2.5 text-xs font-bold text-[#0F3D2E]"
          />
        }
      />

      <MithraCard ornate className="relative overflow-hidden bg-gradient-to-br from-[#08241B] via-[#0F3D2E] to-[#16533F] p-5 text-[#FAF7F0]">
        <KolamPattern className="absolute -right-12 -top-12 h-44 w-44" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <PillBadge tone="gold">
              <Orbit className="h-3 w-3" /> {selectedDate}
              {panchangam ? ` · ${t(panchangam.tamilDateLabel, lang)}` : ''}
            </PillBadge>
            <h2 className="mt-2 font-serif text-xl font-extrabold text-white">
              {lang === 'ta' ? 'இன்றைய கிரக கோச்சார நிலைகள்' : 'Daily Planetary Gochara Positions'}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#D5E6DE]">
              {lang === 'ta'
                ? 'தேதியை மாற்றும்போது நவக்கிரகங்களின் துல்லியமான நிரயண பாகை & ராசி நிலைகள் உடனே புதுப்பிக்கப்படும்.'
                : 'Change the date above to inspect exact sidereal planetary longitudes and South Indian house placements.'}
            </p>
          </div>
          <div className="rounded-2xl border border-[#C59B27]/45 bg-white/10 px-4 py-2.5 text-xs">
            <div className="font-bold text-[#F2D784]">{lang === 'ta' ? 'உங்கள் ராசி' : 'Your Natal Rasi'}</div>
            <select
              value={rasiCode}
              onChange={(e) => setRasiCode(Number(e.target.value) as RasiCode)}
              className="mt-1 rounded-lg bg-[#07261C] px-2 py-1 text-xs font-bold text-white border border-[#C59B27]/50"
            >
              {RASIS.map((r) => (
                <option key={r.code} value={r.code}>{t(r.name, lang)}</option>
              ))}
            </select>
          </div>
        </div>
      </MithraCard>

      <MithraCard ornate className="p-4 sm:p-5">
        <DailyGocharaChart
          record={gochara}
          isLoading={dayBundle.isLoading}
          lang={lang}
          selectedDateLabel={selectedDate}
          tamilDateLabel={panchangam ? t(panchangam.tamilDateLabel, lang) : '—'}
          highlightRasi={rasiCode}
          highlightLabel={{ ta: t(selectedRasi.name, lang), en: selectedRasi.name.en }}
        />
      </MithraCard>

      <MithraLocalAdSlot
        webPlacementKey="mithra_web_gochara_bottom"
        androidPlacementKey="mithra_app_gochara_bottom"
      />
    </div>
  );
}
