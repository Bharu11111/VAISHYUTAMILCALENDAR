import React, { useMemo, useState } from 'react';
import { Check, Crosshair, Globe, Loader2, MapPin, Search } from 'lucide-react';
import {
  findNearestIndiaLocation,
  getCitiesByStateAndDistrict,
  getDistrictsByState,
  INDIA_COUNTRY,
  INDIA_STATES_AND_UTS,
  searchIndiaLocations,
  t,
} from '@mithra/shared-utils';
import type { Language, LocationInfo } from '@mithra/types';

export function LocationPickerSheet({
  lang,
  selectedLocation,
  onSelectLocation,
  onError,
}: {
  lang: Language;
  selectedLocation: LocationInfo;
  onSelectLocation: (loc: LocationInfo) => void;
  onError?: (msg: string) => void;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStateCode, setSelectedStateCode] = useState<string>(
    selectedLocation.stateCode || 'TN'
  );
  const [selectedDistrictEn, setSelectedDistrictEn] = useState<string>(
    selectedLocation.district?.en || ''
  );
  const [gpsLoading, setGpsLoading] = useState(false);

  const districts = useMemo(
    () => getDistrictsByState(selectedStateCode),
    [selectedStateCode]
  );

  const visibleCities = useMemo(() => {
    if (searchQuery.trim().length > 0) {
      return searchIndiaLocations(searchQuery, 40);
    }
    return getCitiesByStateAndDistrict(
      selectedStateCode,
      selectedDistrictEn || undefined
    );
  }, [searchQuery, selectedStateCode, selectedDistrictEn]);

  const handleStateChange = (code: string) => {
    setSelectedStateCode(code);
    setSelectedDistrictEn('');
  };

  const handleUseGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      onError?.(
        lang === 'ta'
          ? 'இந்த சாதனத்தில் GPS வசதி ஆதரிக்கப்படவில்லை.'
          : 'GPS geolocation is not supported on this device.'
      );
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const rawLat = pos.coords.latitude;
        const rawLon = pos.coords.longitude;
        if (
          !Number.isFinite(rawLat) ||
          !Number.isFinite(rawLon) ||
          rawLat < -90 ||
          rawLat > 90 ||
          rawLon < -180 ||
          rawLon > 180
        ) {
          setGpsLoading(false);
          onError?.(
            lang === 'ta'
              ? 'சாதனத்தின் GPS ஆயத்தொலைவுகள் தவறானவை. உங்கள் நகரத்தைத் தேடி தேர்ந்தெடுக்கவும்.'
              : 'Device returned invalid GPS coordinates. Please search and select your city manually.'
          );
          return;
        }
        const lat = Number(rawLat.toFixed(4));
        const lon = Number(rawLon.toFixed(4));
        const elev =
          typeof pos.coords.altitude === 'number' && Number.isFinite(pos.coords.altitude)
            ? Math.round(pos.coords.altitude)
            : 0;
        const { location: nearest, distanceKm } = findNearestIndiaLocation(lat, lon);
        const gpsLoc: LocationInfo = {
          id: `gps_${lat.toFixed(4)}_${lon.toFixed(4)}`,
          countryCode: 'IN',
          stateCode: nearest.stateCode,
          name: {
            ta: distanceKm <= 15 ? `${nearest.name.ta} (GPS)` : `${nearest.name.ta} அருகில் (GPS)`,
            en: distanceKm <= 15 ? `${nearest.name.en} (GPS)` : `Near ${nearest.name.en} (GPS)`,
          },
          district: nearest.district,
          state: nearest.state,
          lat,
          lon,
          elevationM: elev > 0 ? elev : nearest.elevationM,
          timezone: 'Asia/Kolkata',
          utcOffset: '+05:30',
          locationSource: 'GPS',
          sunriseOffsetMinutes: Math.round((77.0080 - lon) * 4),
          isGps: true,
        };
        setSelectedStateCode(nearest.stateCode);
        setSelectedDistrictEn(nearest.district.en);
        setGpsLoading(false);
        onSelectLocation(gpsLoc);
      },
      () => {
        setGpsLoading(false);
        onError?.(
          lang === 'ta'
            ? 'GPS அனுமதி மறுக்கப்பட்டது அல்லது இடம் கண்டறியப்படவில்லை. நகரத்தைத் தேடி தேர்ந்தெடுக்கவும்.'
            : 'Location permission denied or unavailable. Please search and select your city.'
        );
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 }
    );
  };

  return (
    <div className="space-y-3.5">
      {/* Currently Selected City Summary */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#D4AF37]/70 bg-[#FFFDF5] px-3.5 py-2.5 text-xs">
        <div className="min-w-0">
          <div className="text-[10.5px] font-bold uppercase tracking-wide text-[#7A5B0B]">
            {lang === 'ta' ? 'தற்போது தேர்ந்தெடுக்கப்பட்ட இடம்' : 'Current Location'}
          </div>
          <div className="truncate font-serif text-sm font-extrabold text-[#073623]">
            {t(selectedLocation.name, lang)}
          </div>
          <div className="truncate text-[11px] text-[#55645C]">
            {t(selectedLocation.district, lang)} · {t(selectedLocation.state, lang)} · {t(INDIA_COUNTRY, lang)}
          </div>
        </div>
        <div className="shrink-0 text-right font-mono text-[10px] font-semibold text-[#55645C]">
          <div>{selectedLocation.lat.toFixed(2)}°N</div>
          <div>{selectedLocation.lon.toFixed(2)}°E</div>
          <div className="text-[#073623]">IST</div>
        </div>
      </div>

      {/* Device GPS Detection Button */}
      <button
        type="button"
        disabled={gpsLoading}
        onClick={handleUseGps}
        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#D4AF37] bg-[#073623] px-4 py-2.5 text-xs font-extrabold text-[#F6DC84] shadow-xs transition hover:bg-[#0B4A31] active:scale-[0.99] disabled:opacity-60"
      >
        {gpsLoading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Crosshair className="h-4 w-4" />
        )}
        <span>
          {gpsLoading
            ? lang === 'ta'
              ? 'GPS இடம் கண்டறியப்படுகிறது…'
              : 'Detecting GPS location…'
            : lang === 'ta'
              ? 'எனது தற்போதைய GPS இடத்தைப் பயன்படுத்து'
              : 'Use My Current GPS Location'}
        </span>
      </button>

      {/* Direct Global Search Across All Indian Cities, Towns & Districts */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#7C8880]" />
        <input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            lang === 'ta'
              ? 'ஊர், நகரம், மாவட்டம் அல்லது மாநிலம் தேடு… (எ.கா. பொள்ளாச்சி, Mumbai)'
              : 'Search any Indian city, town, district or state… (e.g. Pollachi, Mumbai, Delhi)'
          }
          className="h-11 w-full rounded-2xl border border-[#DFC06B] bg-white pl-10 pr-4 text-sm outline-none focus:border-[#073623]"
        />
      </div>

      {/* Hierarchical Selector: Country -> State/UT (36) -> District */}
      {searchQuery.trim().length === 0 && (
        <div className="grid grid-cols-1 gap-2 rounded-2xl border border-[#EAE3D2] bg-[#FAF7F0] p-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 flex items-center gap-1 text-[10.5px] font-bold text-[#55645C]">
              <Globe className="h-3 w-3 text-[#C59B27]" />
              {lang === 'ta' ? 'நாடு' : 'Country'}
            </label>
            <div className="flex h-9 items-center rounded-xl border border-[#DED6C1] bg-white px-2.5 text-xs font-bold text-[#073623]">
              🇮🇳 {t(INDIA_COUNTRY, lang)}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[10.5px] font-bold text-[#55645C]">
              {lang === 'ta' ? 'மாநிலம் / யூனியன் பிரதேசம் (36)' : 'State / UT (All 36)'}
            </label>
            <select
              value={selectedStateCode}
              onChange={(e) => handleStateChange(e.target.value)}
              className="h-9 w-full rounded-xl border border-[#DED6C1] bg-white px-2 text-xs font-bold text-[#073623]"
            >
              {INDIA_STATES_AND_UTS.map((st) => (
                <option key={st.code} value={st.code}>
                  {t(st.name, lang)} {st.isUT ? '(UT)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[10.5px] font-bold text-[#55645C]">
              {lang === 'ta' ? 'மாவட்டம்' : 'District'}
            </label>
            <select
              value={selectedDistrictEn}
              onChange={(e) => setSelectedDistrictEn(e.target.value)}
              className="h-9 w-full rounded-xl border border-[#DED6C1] bg-white px-2 text-xs font-bold text-[#073623]"
            >
              <option value="">
                {lang === 'ta' ? `அனைத்து மாவட்டங்கள் (${districts.length})` : `All Districts (${districts.length})`}
              </option>
              {districts.map((d) => (
                <option key={d.en} value={d.en}>
                  {lang === 'ta' ? d.ta : d.en}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* District -> Town/City helper banner when filtering by district */}
      {searchQuery.trim().length === 0 && selectedDistrictEn && visibleCities.length > 0 && (
        <div className="flex items-center justify-between rounded-xl border border-[#DFC06B]/60 bg-[#FFFDF5] px-3 py-1.5 text-[11px] font-bold text-[#073623]">
          <span>
            {lang === 'ta'
              ? `${districts.find((d) => d.en === selectedDistrictEn)?.ta ?? selectedDistrictEn} மாவட்டம் — நகரம் / ஊரைத் தேர்ந்தெடுக்கவும் (${visibleCities.length})`
              : `${selectedDistrictEn} District — Select City / Town (${visibleCities.length})`}
          </span>
        </div>
      )}

      {/* Matching Cities / Towns List */}
      <div className="max-h-[300px] space-y-1.5 overflow-y-auto pr-0.5">
        {visibleCities.length === 0 ? (
          <div className="rounded-2xl border border-[#EAE3D2] bg-white p-5 text-center text-xs font-semibold text-[#55645C]">
            {lang === 'ta'
              ? 'பொருத்தமான ஊர் எதுவும் கிடைக்கவில்லை. வேறு பெயரைத் தேடவும் அல்லது GPS பயன்படுத்தவும்.'
              : 'No matching city or town found. Try another spelling or use GPS.'}
          </div>
        ) : (
          visibleCities.map((loc) => {
            const active = loc.id === selectedLocation.id;
            return (
              <button
                key={loc.id}
                type="button"
                onClick={() =>
                  onSelectLocation({
                    ...loc,
                    utcOffset: loc.utcOffset || '+05:30',
                    locationSource: 'MANUAL',
                    isGps: false,
                  })
                }
                className={`flex min-h-[52px] w-full items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 text-left transition active:scale-[0.99] ${
                  active
                    ? 'border-[#073623] bg-[#073623] text-white shadow-xs'
                    : 'border-[#EAE3D2] bg-white text-[#15241E] hover:border-[#D4AF37]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-bold">
                    <MapPin className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-[#F6DC84]' : 'text-[#C59B27]'}`} />
                    <span className="truncate">{t(loc.name, lang)}</span>
                  </div>
                  <div className={`mt-0.5 truncate text-[11px] ${active ? 'text-[#E5C76B]' : 'text-[#55645C]'}`}>
                    {t(loc.district, lang)} · {t(loc.state, lang)} · {loc.lat.toFixed(2)}°N, {loc.lon.toFixed(2)}°E
                  </div>
                </div>
                {active && <Check className="h-4 w-4 shrink-0 text-[#F6DC84]" />}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
