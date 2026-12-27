import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Award, BadgeCheck, Crown, MapPin, Phone, Sparkles } from 'lucide-react';
import { MithraApi, resolveApiBaseUrl } from '@mithra/api-client';
import { t } from '@mithra/shared-utils';
import type { BilingualText } from '@mithra/types';
import { useUserStore } from '../store/useUserStore';

function asBilingual(val: unknown, fallback = ''): BilingualText {
  if (val && typeof val === 'object') {
    const o = val as Record<string, unknown>;
    return {
      ta: typeof o.ta === 'string' && o.ta ? o.ta : fallback,
      en: typeof o.en === 'string' && o.en ? o.en : fallback,
    };
  }
  const s = typeof val === 'string' ? val : fallback;
  return { ta: s, en: s };
}

function resolvePhotoUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  if (raw.startsWith('/api/')) return `${resolveApiBaseUrl()}${raw}`;
  return raw;
}

function sanitizePhone(raw: string): string {
  const d = raw.replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) return d;
  if (d.length === 10) return `91${d}`;
  return d;
}

export function HomeAstrologerPlacementSlot({
  slot,
  district,
}: {
  slot: 'HOME_TOP' | 'HOME_MIDDLE' | 'HOME_BOTTOM';
  district?: string;
}) {
  const { lang } = useUserStore();

  const query = useQuery({
    queryKey: ['vaishyu-home-astrologer-slot', slot, district ?? ''],
    queryFn: async () => {
      const res = await MithraApi.getMarketplaceListings({
        placementType: slot,
        district: district || undefined,
        limit: 6,
      });
      return res?.items ?? [];
    },
    staleTime: 30_000,
    retry: 0,
  });

  const items = query.data ?? [];
  if (items.length === 0) return null;

  const headingTa =
    slot === 'HOME_TOP'
      ? 'சிறப்பு ஜோதிடர்கள்'
      : slot === 'HOME_MIDDLE'
        ? 'பரிந்துரைக்கப்பட்ட ஜோதிடர்கள்'
        : 'பிரபல ஜோதிட ஆலோசகர்கள்';
  const headingEn =
    slot === 'HOME_TOP'
      ? 'Featured Astrologers'
      : slot === 'HOME_MIDDLE'
        ? 'Recommended Astrologers'
        : 'Trusted Astrologers';

  return (
    <section className="relative pt-3" aria-label={lang === 'ta' ? headingTa : headingEn}>
      <div className="relative z-20 -mb-4 flex items-center justify-center">
        <div className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#E5C158] bg-[#063120] px-5 py-1.5 shadow-md">
          <Sparkles className="h-3.5 w-3.5 text-[#F6DC84]" />
          <h2 className="font-serif text-[14.5px] font-extrabold tracking-wide text-[#F6DC84] sm:text-base">
            {lang === 'ta' ? headingTa : headingEn}
          </h2>
          <Sparkles className="h-3.5 w-3.5 text-[#F6DC84]" />
        </div>
      </div>

      <div className="rounded-2xl border-2 border-[#D4AF37] bg-[#FFFDF5] px-3 pb-3.5 pt-7 shadow-[0_10px_24px_-10px_rgba(7,54,35,0.2)] sm:px-4">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {items.map((raw) => {
            const id = String(raw.id);
            const name = t(asBilingual(raw.name, 'Astrologer'), lang);
            const photoUrl = resolvePhotoUrl(raw.photoUrl);
            const initials = String(raw.initials || 'AS');
            const city = raw.city ? String(raw.city) : null;
            const dist = raw.district ? String(raw.district) : null;
            const loc = [city, dist].filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i).join(', ');
            const exp = raw.experienceYears !== null && raw.experienceYears !== undefined ? Number(raw.experienceYears) : null;
            const mobile = raw.mobile ? String(raw.mobile) : null;
            const whatsapp = raw.whatsapp ? String(raw.whatsapp) : null;
            const showVerified = Boolean(raw.showVerificationBadge);
            const showPremium = Boolean(raw.showPremiumBadge);

            return (
              <div
                key={id}
                className="flex items-center gap-3 rounded-xl border border-[#DFC78A] bg-gradient-to-br from-white to-[#FDF9EC] p-3 shadow-xs transition hover:border-[#C59B27]"
              >
                <Link to={`/astrologers/${id}`} className="relative shrink-0">
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt={name}
                      loading="lazy"
                      className="h-14 w-14 rounded-xl border-2 border-[#C59B27] object-cover object-top"
                    />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-xl border-2 border-[#C59B27] bg-[#0F3D2E] font-serif text-sm font-bold text-[#F6DC84]">
                      {initials}
                    </div>
                  )}
                  {showVerified && (
                    <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 inline-flex items-center gap-0.5 rounded-full border border-white bg-[#15803D] px-1.5 py-0.5 text-[8px] font-bold text-white">
                      <BadgeCheck className="h-2.5 w-2.5" />
                    </span>
                  )}
                </Link>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <Link
                      to={`/astrologers/${id}`}
                      className="truncate font-serif text-[13.5px] font-extrabold text-[#0F3D2E] hover:underline"
                    >
                      {name}
                    </Link>
                    {showPremium && <Crown className="h-3.5 w-3.5 shrink-0 text-[#C59B27]" />}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[#4E5E56]">
                    {exp !== null && (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#0F3D2E]">
                        <Award className="h-3 w-3 text-[#B38616]" />
                        {exp} {lang === 'ta' ? 'ஆண்டுகள்' : 'yrs'}
                      </span>
                    )}
                    {loc && (
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="h-3 w-3 shrink-0 text-[#B38616]" />
                        <span className="truncate">{loc}</span>
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex items-center gap-1.5">
                    {whatsapp && (
                      <a
                        href={`https://wa.me/${sanitizePhone(whatsapp)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => void MithraApi.trackAstrologerClick(id, 'whatsapp').catch(() => {})}
                        className="rounded-lg bg-[#16A34A] px-2.5 py-1 text-[10.5px] font-bold text-white hover:bg-[#15803D]"
                      >
                        WhatsApp
                      </a>
                    )}
                    {mobile && (
                      <a
                        href={`tel:+${sanitizePhone(mobile)}`}
                        onClick={() => void MithraApi.trackAstrologerClick(id, 'call').catch(() => {})}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0F3D2E] px-2.5 py-1 text-[10.5px] font-bold text-[#F6DC84] hover:bg-[#15523E]"
                      >
                        <Phone className="h-2.5 w-2.5" />
                        {lang === 'ta' ? 'அழைக்க' : 'Call'}
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-2.5 text-right">
          <Link
            to="/astrologers"
            className="inline-flex items-center gap-1 text-xs font-extrabold text-[#0F3D2E] hover:text-[#8C680E]"
          >
            {lang === 'ta' ? 'அனைத்து ஜோதிடர்களையும் பார்க்க' : 'View All Astrologers'}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
