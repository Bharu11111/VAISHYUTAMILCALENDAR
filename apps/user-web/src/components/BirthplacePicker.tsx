import React, { useMemo, useState } from 'react';
import { Globe2, MapPin, Search, SlidersHorizontal } from 'lucide-react';
import {
  COMMON_TIMEZONES,
  GLOBAL_BIRTH_CITIES,
  INDIA_STATES_AND_UTS,
  getCitiesByStateAndDistrict,
  getDistrictsByState,
  searchAllBirthplaces,
} from '@mithra/shared-utils';
import type { BirthPlaceDetails, Language } from '@mithra/types';

interface BirthplacePickerProps {
  lang: Language;
  value: BirthPlaceDetails | null | undefined;
  onChange: (next: BirthPlaceDetails) => void;
}

export function BirthplacePicker({ lang, value, onChange }: BirthplacePickerProps) {
  const [mode, setMode] = useState<'search' | 'browse' | 'custom'>('search');
  const [query, setQuery] = useState('');
  const [selectedCountry, setSelectedCountry] = useState<string>(value?.countryCode || 'IN');
  const [selectedStateCode, setSelectedStateCode] = useState<string>('TN');
  const [selectedDistrictEn, setSelectedDistrictEn] = useState<string>('');

  const [customCity, setCustomCity] = useState(value?.city || '');
  const [customDistrict, setCustomDistrict] = useState(value?.district || '');
  const [customState, setCustomState] = useState(value?.state || '');
  const [customCountry, setCustomCountry] = useState(value?.country || 'India');
  const [customLat, setCustomLat] = useState(value ? String(value.latitude) : '');
  const [customLon, setCustomLon] = useState(value ? String(value.longitude) : '');
  const [customTz, setCustomTz] = useState(value?.timezone || 'Asia/Kolkata');

  const searchResults = useMemo(() => searchAllBirthplaces(query, 18), [query]);
  const districts = useMemo(() => getDistrictsByState(selectedStateCode), [selectedStateCode]);
  const citiesInState = useMemo(
    () => getCitiesByStateAndDistrict(selectedStateCode, selectedDistrictEn || undefined),
    [selectedStateCode, selectedDistrictEn]
  );

  const selectCatalogEntry = (entry: {
    id: string;
    countryCode: string;
    country: { ta: string; en: string };
    state: { ta: string; en: string };
    district: { ta: string; en: string };
    city: { ta: string; en: string };
    lat: number;
    lon: number;
    timezone: string;
  }) => {
    const labelTa = `${entry.city.ta}, ${entry.state.ta}, ${entry.country.ta}`;
    const labelEn = `${entry.city.en}, ${entry.state.en}, ${entry.country.en}`;
    const next: BirthPlaceDetails = {
      countryCode: entry.countryCode,
      country: entry.country.en,
      state: entry.state.en,
      district: entry.district.en,
      city: entry.city.en,
      displayLabel: lang === 'ta' ? labelTa : labelEn,
      latitude: entry.lat,
      longitude: entry.lon,
      timezone: entry.timezone,
      locationId: entry.id,
    };
    onChange(next);
    setCustomCity(entry.city.en);
    setCustomDistrict(entry.district.en);
    setCustomState(entry.state.en);
    setCustomCountry(entry.country.en);
    setCustomLat(String(entry.lat));
    setCustomLon(String(entry.lon));
    setCustomTz(entry.timezone);
  };

  const applyCustomCoords = () => {
    const lat = Number(customLat);
    const lon = Number(customLon);
    if (!customCity.trim() || !Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      return;
    }
    const parts = [customCity.trim(), customState.trim(), customCountry.trim()].filter(Boolean);
    onChange({
      countryCode: customCountry.trim().toLowerCase() === 'india' ? 'IN' : 'CUSTOM',
      country: customCountry.trim() || 'Custom',
      state: customState.trim(),
      district: customDistrict.trim() || customCity.trim(),
      city: customCity.trim(),
      displayLabel: parts.join(', '),
      latitude: Number(lat.toFixed(4)),
      longitude: Number(lon.toFixed(4)),
      timezone: customTz || 'Asia/Kolkata',
    });
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[#DED6C1] bg-[#FDFBF4] p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F3D2E]">
          <MapPin className="h-4 w-4 text-[#C59B27]" />
          {lang === 'ta' ? 'பிறந்த ஊர் / இடம் தேர்வு *' : 'Place of Birth Resolver *'}
        </div>
        <div className="inline-flex rounded-xl border border-[#DED6C1] bg-white p-0.5 text-[11px] font-bold">
          {(
            [
              ['search', lang === 'ta' ? 'தேடல்' : 'Search'],
              ['browse', lang === 'ta' ? 'மாநிலம் / மாவட்டம்' : 'State / District'],
              ['custom', lang === 'ta' ? 'அட்ச / தீர்க்க ரேகை' : 'Custom Lat/Lon'],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded-lg px-2.5 py-1 transition ${
                mode === m ? 'bg-[#0F3D2E] text-[#FBF3DC]' : 'text-[#4A564E] hover:bg-[#F3EFE2]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Currently Resolved Birthplace Summary Pill */}
      {value ? (
        <div className="rounded-xl border border-[#15803D]/35 bg-[#ECFDF5] px-3 py-2 text-xs">
          <div className="font-bold text-[#0F3D2E]">{value.displayLabel}</div>
          <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[#166534] tabular-nums">
            <span>Lat: {value.latitude.toFixed(4)}°</span>
            <span>Lon: {value.longitude.toFixed(4)}°</span>
            <span>TZ: {value.timezone}</span>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-[#D97706]/40 bg-[#FFFBEB] px-3 py-2 text-[11.5px] font-medium text-[#92400E]">
          {lang === 'ta'
            ? 'துல்லியமான லக்னம் & ஜாதக கணிப்பிற்கு கீழே பிறந்த ஊரைத் தேர்ந்தெடுக்கவும் (வேறு ஊருக்கு பொள்ளாச்சி ஆயத்தொலைவு தானாக பயன்படுத்தப்படாது).'
            : 'Select your exact birthplace below for accurate Lagna & chart calculation (Pollachi coordinates are never substituted silently).'}
        </div>
      )}

      {/* MODE 1: QUICK SEARCH ACROSS ALL INDIA + GLOBAL CITIES */}
      {mode === 'search' && (
        <div className="space-y-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B726C]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                lang === 'ta'
                  ? 'ஊர், மாவட்டம் அல்லது நாடு தேடவும் (எ.கா. சென்னை, மதுரை, கரூர், சிங்கப்பூர், லண்டன்)...'
                  : 'Search city, district, or country (e.g. Chennai, Madurai, Karur, Singapore, London)...'
              }
              className="h-10 w-full rounded-xl border border-[#DED6C1] bg-white pl-9 pr-3 text-xs text-[#15241E] outline-none focus:border-[#0F3D2E]"
            />
          </div>

          <div className="max-h-44 overflow-y-auto divide-y divide-[#F0E9D6] rounded-xl border border-[#E6DEC8] bg-white">
            {searchResults.length === 0 ? (
              <div className="p-3 text-center text-xs text-[#6B726C]">
                {lang === 'ta'
                  ? 'பட்டியலில் கிடைக்கவில்லை — "அட்ச / தீர்க்க ரேகை" பிரிவில் துல்லியமான இடத்தை உள்ளிடலாம்.'
                  : 'City not in catalog — use "Custom Lat/Lon" tab to enter exact coordinates and timezone.'}
              </div>
            ) : (
              searchResults.map((entry) => {
                const isSelected = value?.locationId === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => selectCatalogEntry(entry)}
                    className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition hover:bg-[#FBF3DC]/70 ${
                      isSelected ? 'bg-[#EAF3EE] font-bold text-[#0F3D2E]' : 'text-[#15241E]'
                    }`}
                  >
                    <div>
                      <div className="font-semibold">
                        {lang === 'ta' ? entry.city.ta : entry.city.en}{' '}
                        <span className="font-normal text-[#5C665E]">
                          ({lang === 'ta' ? `${entry.district.ta}, ${entry.state.ta}` : `${entry.district.en}, ${entry.state.en}`})
                        </span>
                      </div>
                      <div className="text-[10.5px] text-[#6B726C] tabular-nums">
                        {lang === 'ta' ? entry.country.ta : entry.country.en} · {entry.lat.toFixed(4)}°, {entry.lon.toFixed(4)}° · {entry.timezone}
                      </div>
                    </div>
                    {isSelected && (
                      <span className="shrink-0 rounded-full bg-[#0F3D2E] px-2 py-0.5 text-[10px] font-bold text-[#FBF3DC]">
                        {lang === 'ta' ? 'தேர்வு' : 'Selected'}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* MODE 2: STRUCTURED COUNTRY -> STATE -> DISTRICT -> CITY/TOWN */}
      {mode === 'browse' && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div>
            <label className="mb-1 block font-bold text-[#0F3D2E]">
              <Globe2 className="mr-1 inline h-3.5 w-3.5" />
              {lang === 'ta' ? 'நாடு' : 'Country'}
            </label>
            <select
              value={selectedCountry}
              onChange={(e) => setSelectedCountry(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#DED6C1] bg-white px-2.5"
            >
              <option value="IN">{lang === 'ta' ? 'இந்தியா (India)' : 'India'}</option>
              <option value="GLOBAL">{lang === 'ta' ? 'வெளிநாடு (International)' : 'International Cities'}</option>
            </select>
          </div>

          {selectedCountry === 'IN' ? (
            <>
              <div>
                <label className="mb-1 block font-bold text-[#0F3D2E]">{lang === 'ta' ? 'மாநிலம்' : 'State / UT'}</label>
                <select
                  value={selectedStateCode}
                  onChange={(e) => {
                    setSelectedStateCode(e.target.value);
                    setSelectedDistrictEn('');
                  }}
                  className="h-10 w-full rounded-xl border border-[#DED6C1] bg-white px-2.5"
                >
                  {INDIA_STATES_AND_UTS.map((s) => (
                    <option key={s.code} value={s.code}>
                      {lang === 'ta' ? `${s.name.ta} (${s.name.en})` : s.name.en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold text-[#0F3D2E]">{lang === 'ta' ? 'மாவட்டம்' : 'District'}</label>
                <select
                  value={selectedDistrictEn}
                  onChange={(e) => setSelectedDistrictEn(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#DED6C1] bg-white px-2.5"
                >
                  <option value="">{lang === 'ta' ? 'அனைத்து மாவட்டங்கள்' : 'All Districts'}</option>
                  {districts.map((d) => (
                    <option key={d.en} value={d.en}>
                      {lang === 'ta' ? `${d.ta} (${d.en})` : d.en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold text-[#0F3D2E]">{lang === 'ta' ? 'நகரம் / ஊர்' : 'City / Town'}</label>
                <select
                  value={value?.locationId || ''}
                  onChange={(e) => {
                    const hit = citiesInState.find((c) => c.id === e.target.value);
                    if (hit) {
                      selectCatalogEntry({
                        id: hit.id,
                        countryCode: 'IN',
                        country: hit.country,
                        state: hit.state,
                        district: hit.district,
                        city: hit.name,
                        lat: hit.lat,
                        lon: hit.lon,
                        timezone: hit.timezone || 'Asia/Kolkata',
                      });
                    }
                  }}
                  className="h-10 w-full rounded-xl border border-[#DED6C1] bg-white px-2.5"
                >
                  <option value="">{lang === 'ta' ? '-- ஊரைத் தேர்ந்தெடுக்கவும் --' : '-- Select City --'}</option>
                  {citiesInState.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'ta' ? `${c.name.ta} (${c.name.en})` : c.name.en}
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <div className="sm:col-span-3">
              <label className="mb-1 block font-bold text-[#0F3D2E]">
                {lang === 'ta' ? 'வெளிநாட்டு நகரம்' : 'International City'}
              </label>
              <select
                value={value?.locationId || ''}
                onChange={(e) => {
                  const hit = GLOBAL_BIRTH_CITIES.find((c) => c.id === e.target.value);
                  if (hit) selectCatalogEntry(hit);
                }}
                className="h-10 w-full rounded-xl border border-[#DED6C1] bg-white px-2.5"
              >
                <option value="">{lang === 'ta' ? '-- நகரத்தைத் தேர்ந்தெடுக்கவும் --' : '-- Select City --'}</option>
                {GLOBAL_BIRTH_CITIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'ta'
                      ? `${c.city.ta}, ${c.country.ta} (${c.timezone})`
                      : `${c.city.en}, ${c.country.en} (${c.timezone})`}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* MODE 3: CUSTOM COORDINATES & TIMEZONE */}
      {mode === 'custom' && (
        <div className="space-y-2.5 text-xs">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              value={customCity}
              onChange={(e) => setCustomCity(e.target.value)}
              placeholder={lang === 'ta' ? 'ஊர் / நகரம் *' : 'City / Town *'}
              className="h-9 rounded-xl border border-[#DED6C1] bg-white px-2.5"
            />
            <input
              value={customState}
              onChange={(e) => setCustomState(e.target.value)}
              placeholder={lang === 'ta' ? 'மாநிலம்' : 'State / Province'}
              className="h-9 rounded-xl border border-[#DED6C1] bg-white px-2.5"
            />
            <input
              value={customCountry}
              onChange={(e) => setCustomCountry(e.target.value)}
              placeholder={lang === 'ta' ? 'நாடு' : 'Country'}
              className="h-9 rounded-xl border border-[#DED6C1] bg-white px-2.5"
            />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              type="number"
              step="0.0001"
              min={-90}
              max={90}
              value={customLat}
              onChange={(e) => setCustomLat(e.target.value)}
              placeholder="Latitude (e.g. 13.0827)"
              className="h-9 rounded-xl border border-[#DED6C1] bg-white px-2.5 tabular-nums"
            />
            <input
              type="number"
              step="0.0001"
              min={-180}
              max={180}
              value={customLon}
              onChange={(e) => setCustomLon(e.target.value)}
              placeholder="Longitude (e.g. 80.2707)"
              className="h-9 rounded-xl border border-[#DED6C1] bg-white px-2.5 tabular-nums"
            />
            <select
              value={customTz}
              onChange={(e) => setCustomTz(e.target.value)}
              className="h-9 rounded-xl border border-[#DED6C1] bg-white px-2.5"
            >
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={applyCustomCoords}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-3 py-1.5 text-xs font-bold text-[#FBF3DC] hover:bg-[#16533F]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {lang === 'ta' ? 'ஆயத்தொலைவுகளைப் பயன்படுத்து' : 'Apply Custom Birthplace Coordinates'}
          </button>
        </div>
      )}
    </div>
  );
}
