import React, { useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Ban,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  formatIsoDate,
  getLocalTodayInfo,
  resolveIndiaLocationById,
  t,
} from '@mithra/shared-utils';
import { MithraCard, MobilePageHeader, PillBadge } from '@mithra/ui';
import { useUserStore } from '../store/useUserStore';
import { useCalendarDayBundle } from '../lib/calendarQueries';
import { buildConstantOrTransitionNarrative } from '../lib/panchangamNarrative';

function isValidIsoDate(val: string | null): val is string {
  if (!val || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function shiftDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return formatIsoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/**
 * Dedicated Good Times & Gowri Panchangam Screen (/good-times).
 * Driven 100% locally & offline by `@mithra/pure-vakya` via `useCalendarDayBundle`.
 */
export function GoodTimesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    lang,
    locationId,
    selectedLocation,
    selectedDate,
    setSelectedDate,
    setLocationModalOpen,
  } = useUserStore();

  const localToday = useMemo(() => getLocalTodayInfo(), []);
  const paramDate = searchParams.get('date');
  const activeDate = isValidIsoDate(paramDate) ? paramDate : selectedDate;

  useEffect(() => {
    if (isValidIsoDate(paramDate) && paramDate !== selectedDate) {
      setSelectedDate(paramDate);
    }
  }, [paramDate, selectedDate, setSelectedDate]);

  const handleSelectDate = (nextDate: string) => {
    setSelectedDate(nextDate);
    setSearchParams({ date: nextDate }, { replace: true });
  };

  const dayBundle = useCalendarDayBundle(activeDate, locationId);
  const p = dayBundle.data?.panchangam ?? null;
  const locationInfo = useMemo(
    () => selectedLocation || resolveIndiaLocationById(locationId),
    [selectedLocation, locationId]
  );

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-4">
      <MobilePageHeader
        title={lang === 'ta' ? 'நல்ல நேரம் & கௌரி பஞ்சாங்கம்' : 'Good Times & Gowri Panchangam'}
        subtitle={
          p
            ? `${activeDate} · ${t(p.tamilDateLabel, lang)} (${t(p.weekday, lang)})`
            : activeDate
        }
        rightAction={
          <button
            type="button"
            onClick={() => setLocationModalOpen(true)}
            className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/70 bg-[#073623] px-3 py-1 text-[11px] font-bold text-[#F4DA84]"
          >
            <MapPin className="h-3 w-3 shrink-0" />
            <span>{t(p?.location.name ?? locationInfo.name, lang)}</span>
          </button>
        }
      />

      {/* Date Stepper */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#DFC06B] bg-[#FFFDF5] p-2 shadow-2xs">
        <button
          type="button"
          onClick={() => handleSelectDate(shiftDate(activeDate, -1))}
          aria-label="Previous Day"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4AF37] bg-[#073623] text-[#F4DA84]"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={activeDate}
            onChange={(e) => e.target.value && handleSelectDate(e.target.value)}
            className="h-10 rounded-xl border border-[#DFC06B] bg-white px-3 text-xs font-extrabold text-[#073623]"
          />
          <button
            type="button"
            onClick={() => handleSelectDate(localToday.isoDate)}
            className="inline-flex h-10 items-center gap-1 rounded-xl border border-[#D4AF37] bg-[#FBF5E4] px-3 text-xs font-extrabold text-[#073623]"
          >
            <CalendarDays className="h-3.5 w-3.5" />
            <span>{lang === 'ta' ? 'இன்று' : 'Today'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => handleSelectDate(shiftDate(activeDate, 1))}
          aria-label="Next Day"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4AF37] bg-[#073623] text-[#F4DA84]"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {!p ? (
        <MithraCard className="p-6 text-center text-xs font-bold text-[#5C665E]">
          {lang === 'ta' ? 'நேர விவரங்கள் கணக்கிடப்படுகிறது…' : 'Calculating daily timings…'}
        </MithraCard>
      ) : (
        <>
          {/* Auspicious Timings */}
          <section className="overflow-hidden rounded-2xl border-[1.5px] border-[#D4AF37] bg-[#FFFDF5] shadow-xs">
            <div className="flex items-center justify-between bg-[#073623] px-4 py-2 text-[#F6DC84]">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4" />
                <h2 className="font-serif text-[14.5px] font-extrabold">
                  {lang === 'ta' ? 'சுப நேரங்கள் (Auspicious Windows)' : 'Auspicious Timings'}
                </h2>
              </div>
              <PillBadge tone="gold">{p.sunrise} – {p.sunset}</PillBadge>
            </div>

            <div className="divide-y divide-[#F0E3BC] px-4 py-1.5 text-xs sm:text-[13px]">
              {[
                { lbl: { ta: 'நல்ல நேரம் – காலை', en: 'Nalla Neram – Morning' }, val: p.nallaNeramMorning },
                { lbl: { ta: 'நல்ல நேரம் – மாலை', en: 'Nalla Neram – Evening' }, val: p.nallaNeramEvening },
                { lbl: { ta: 'கௌரி நல்ல நேரம் – காலை', en: 'Gowri Nalla Neram – Morning' }, val: p.gowriNallaNeramMorning },
                { lbl: { ta: 'கௌரி நல்ல நேரம் – மாலை', en: 'Gowri Nalla Neram – Evening' }, val: p.gowriNallaNeramEvening },
                {
                  lbl: { ta: 'அபிஜித் முகூர்த்தம்', en: 'Abhijit Muhurtham' },
                  val:
                    p.abhijitMuhurtham === '—'
                      ? lang === 'ta'
                        ? 'புதன்கிழமை தவிர்க்கப்படும்'
                        : 'Omitted on Wednesday'
                      : p.abhijitMuhurtham,
                },
              ].map((row, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2 py-2.5">
                  <span className="flex items-center gap-2 font-bold text-[#15241E]">
                    <CheckCircle2 className="h-4 w-4 shrink-0 fill-[#15803D] text-white" />
                    <span>{t(row.lbl, lang)}</span>
                  </span>
                  <span className="font-extrabold tabular-nums text-[#073623]">{row.val}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Inauspicious / Caution Windows + Sunrise-Scaled Local Timings */}
          <section className="overflow-hidden rounded-2xl border-[1.5px] border-[#DC886E] bg-[#FFF2EB] shadow-xs">
            <div className="flex items-center justify-center gap-2 bg-gradient-to-r from-[#991B1B] via-[#B91C1C] to-[#991B1B] px-4 py-2 text-white">
              <Ban className="h-4 w-4" />
              <h2 className="font-serif text-[14.5px] font-extrabold">
                {lang === 'ta' ? 'ராகு, எமகண்டம், குளிகை & துர்முகூர்த்தம்' : 'Rahu Kalam, Yamagandam, Kuligai & Durmuhurtham'}
              </h2>
            </div>

            <div className="divide-y divide-[#F3CFC0] px-4 py-1.5 text-xs sm:text-[13px]">
              {[
                { lbl: { ta: 'ராகு காலம்', en: 'Rahu Kalam' }, val: p.rahuKalam, scaled: p.rahuKalamScaled },
                { lbl: { ta: 'எமகண்டம் (பகல்)', en: 'Yamagandam (Day)' }, val: p.yamagandam, scaled: p.yamagandamScaled },
                ...(p.yamagandamNight
                  ? [{ lbl: { ta: 'எமகண்டம் (இரவு)', en: 'Yamagandam (Night)' }, val: p.yamagandamNight, scaled: undefined }]
                  : []),
                { lbl: { ta: 'குளிகை', en: 'Kuligai' }, val: p.kuligai, scaled: p.kuligaiScaled },
                { lbl: { ta: 'துர்முகூர்த்தம்', en: 'Durmuhurtham' }, val: p.durmuhurtham, scaled: undefined },
              ].map((row, idx) => (
                <div key={idx} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span className="flex items-center gap-2 font-bold text-[#7F1D1D]">
                    <AlertCircle className="h-4 w-4 shrink-0 fill-[#DC2626] text-white" />
                    <span>{t(row.lbl, lang)}</span>
                  </span>
                  <div className="text-right">
                    <div className="font-extrabold tabular-nums text-[#7F1D1D]">{row.val}</div>
                    {row.scaled && (
                      <div className="text-[10.5px] font-semibold tabular-nums text-[#9A3412]">
                        {lang === 'ta' ? 'சூரிய உதய கணக்கு:' : 'Sunrise-scaled:'} {row.scaled}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Complete 16-Slot Gowri Panchangam (8 Day + 8 Night) */}
          {p.gowriPanchangamDay && p.gowriPanchangamNight && (
            <section className="overflow-hidden rounded-2xl border-[1.5px] border-[#D4AF37] bg-[#FFFDF5] shadow-xs">
              <div className="flex items-center justify-center gap-2 bg-[#073623] px-4 py-2 text-[#F6DC84]">
                <Clock className="h-4 w-4" />
                <h2 className="font-serif text-[14.5px] font-extrabold">
                  {lang === 'ta' ? 'கௌரி பஞ்சாங்கம் (பகல் & இரவு 16 பிரிவுகள்)' : 'Gowri Panchangam (16 Day & Night Slots)'}
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2">
                {[
                  {
                    icon: Sun,
                    title: { ta: 'பகல் கௌரி (சூரிய உதயம் → அஸ்தமனம்)', en: 'Day Gowri (Sunrise → Sunset)' },
                    slots: p.gowriPanchangamDay,
                  },
                  {
                    icon: Moon,
                    title: { ta: 'இரவு கௌரி (அஸ்தமனம் → மறுநாள் உதயம்)', en: 'Night Gowri (Sunset → Next Sunrise)' },
                    slots: p.gowriPanchangamNight,
                  },
                ].map((group, gi) => {
                  const Icon = group.icon;
                  return (
                    <div key={gi} className="rounded-xl border border-[#EAD499] bg-white overflow-hidden">
                      <div className="flex items-center gap-1.5 border-b border-[#EAD499] bg-[#FBF4DF] px-3 py-2 text-xs font-extrabold text-[#073623]">
                        <Icon className="h-3.5 w-3.5 text-[#B45309]" />
                        <span>{t(group.title, lang)}</span>
                      </div>
                      <div className="divide-y divide-[#F3E9CB] text-xs">
                        {group.slots.map((slot) => (
                          <div
                            key={`${slot.period}-${slot.slotIndex}`}
                            className={`flex items-center justify-between gap-2 px-3 py-2 ${
                              slot.auspicious ? 'bg-[#F4FBF7]' : 'bg-[#FFF7F5]'
                            }`}
                          >
                            <span className="font-bold tabular-nums text-[#35443C]">
                              {slot.formatted12h.replace(/\s*-\s*/g, ' – ')}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                                slot.auspicious
                                  ? 'bg-[#DCFCE7] text-[#166534]'
                                  : 'bg-[#FEE2E2] text-[#991B1B]'
                              }`}
                            >
                              {t(slot.name, lang)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Daily Auspicious Indicators */}
          <MithraCard className="p-4 space-y-2 text-xs">
            <div className="font-serif text-sm font-extrabold text-[#073623]">
              {lang === 'ta' ? 'இன்றைய யோகம் & குறிப்புகள்' : 'Daily Auspicious Indicators'}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-[#EAE3D2] bg-[#FAF7F0] p-2.5">
                <div className="font-bold text-[#7A5B0B]">{lang === 'ta' ? 'அமிர்தாதி யோகம்' : 'Amritadi Yoga'}</div>
                <div className="mt-0.5 font-extrabold text-[#073623]">
                  {buildConstantOrTransitionNarrative(
                    p.amritadiYoga,
                    p.nextAmritadiYoga,
                    p.amritadiYogaEndIso ?? p.nakshatra.endIso,
                    activeDate,
                    lang
                  )}
                </div>
              </div>
              <div className="rounded-xl border border-[#EAE3D2] bg-[#FAF7F0] p-2.5">
                <div className="font-bold text-[#7A5B0B]">{lang === 'ta' ? 'நேத்திரம் · ஜீவன் · நோக்கு நாள்' : 'Nethiram · Jeevan · Nokku Naal'}</div>
                <div className="mt-0.5 font-extrabold text-[#073623]">
                  {[p.nethiram, p.jeevan, p.nokkuNaal].filter(Boolean).map((x) => t(x!, lang)).join(' · ')}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-[#5C665E]">
                {lang === 'ta'
                  ? 'அமிர்த காலம் முதன்மை அட்டவணை சரிபார்ப்பில் உள்ளது.'
                  : 'Amirtha Kalam awaits primary Nakshatra ghati verification (not fabricated).'}
              </span>
              <Link
                to={`/panchangam?date=${activeDate}`}
                className="font-extrabold text-[#073623] underline"
              >
                {lang === 'ta' ? 'முழு பஞ்சாங்கம் →' : 'Full Panchangam →'}
              </Link>
            </div>
          </MithraCard>
        </>
      )}
    </div>
  );
}
