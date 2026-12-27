import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Award,
  BadgeCheck,
  Crown,
  Globe,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { MithraApi, resolveApiBaseUrl } from '@mithra/api-client';
import { ASTROLOGER_SERVICES, t } from '@mithra/shared-utils';
import {
  MithraButton,
  MithraCard,
  MobilePageHeader,
  PillBadge,
} from '@mithra/ui';
import type { BilingualText } from '@mithra/types';
import { useUserStore } from '../store/useUserStore';
import { fetchWithOfflineFallback, getOfflineAstrologersRaw } from '../lib/offlineStore';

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

function resolvePhoto(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  if (raw.startsWith('/api/')) return `${resolveApiBaseUrl()}${raw}`;
  return raw;
}

function sanitizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function AstrologerProfilePage() {
  const { id } = useParams();
  const { lang } = useUserStore();

  const query = useQuery<Record<string, unknown> | null>({
    queryKey: ['vaishyu-astrologer-detail', id],
    enabled: Boolean(id),
    queryFn: async () => {
      if (!id) return null;
      return fetchWithOfflineFallback<Record<string, unknown> | null>({
        cacheKey: `astrologer-detail::${id}`,
        onlineFn: () => MithraApi.getAstrologerById(id),
        offlineFn: async () => {
          const all = await getOfflineAstrologersRaw();
          return all.find((a) => String(a.id) === id) ?? null;
        },
      });
    },
    staleTime: 30_000,
    retry: 0,
  });

  if (query.isLoading) {
    return (
      <div className="mx-auto max-w-2xl p-6">
        <div className="h-64 animate-pulse rounded-2xl border border-[#DFC06B] bg-[#FFFDF5]" />
      </div>
    );
  }

  const row = query.data;
  if (!row) {
    return (
      <div className="mx-auto max-w-lg space-y-4">
        <MithraCard ornate className="space-y-4 p-6 text-center">
          <h2 className="font-serif text-lg font-extrabold text-[#073623]">
            {lang === 'ta' ? 'ஜோதிடர் விவரம் கிடைக்கவில்லை' : 'Astrologer Profile Not Found'}
          </h2>
          <p className="text-xs text-[#5C6B63]">
            {lang === 'ta'
              ? 'இந்த ஜோதிடர் சுயவிவரம் செயலில் இல்லை அல்லது கிடைக்கவில்லை.'
              : 'This verified astrologer profile is unavailable or inactive.'}
          </p>
          <Link to="/astrologers">
            <MithraButton variant="gold">
              <ArrowLeft className="h-4 w-4" />
              {lang === 'ta' ? 'ஜோதிடர்கள் பட்டியலுக்குத் திரும்பு' : 'Back to Astrologers'}
            </MithraButton>
          </Link>
        </MithraCard>
      </div>
    );
  }

  const name = asBilingual(row.name, 'Astrologer');
  const qual = asBilingual(row.qualification, '');
  const about = asBilingual(row.about, '');
  const photoUrl = resolvePhoto(row.photo_url);
  const initials = String(row.initials ?? 'AS');
  const mobile = String(row.mobile ?? '');
  const whatsapp = String(row.whatsapp ?? mobile);
  const city = String(row.city ?? '');
  const district = String(row.district ?? '');
  const exp = Number(row.experience_years ?? 5);
  const services = Array.isArray(row.services) ? row.services.map(String) : [];
  const languages = Array.isArray(row.languages) ? row.languages.map(String) : ['தமிழ்'];
  const planLabel = row.plan_label ? asBilingual(row.plan_label) : null;
  const showCrown = Boolean(row.show_crown);

  const waPhone = sanitizePhone(whatsapp);
  const callPhone = sanitizePhone(mobile);
  const waMsg =
    lang === 'ta'
      ? `வணக்கம் ${t(name, lang)}, வைஷ்யூ தமிழ் காலண்டர் வழியாக ஜோதிட ஆலோசனைக்காக தொடர்பு கொள்கிறேன்.`
      : `Vanakkam ${t(name, lang)}, I found your verified profile on Vaishyu Tamil Calendar.`;
  const waHref = waPhone ? `https://wa.me/${waPhone}?text=${encodeURIComponent(waMsg)}` : null;
  const callHref = callPhone ? `tel:+${callPhone}` : null;

  const handleAction = (mode: 'whatsapp' | 'call') => {
    void MithraApi.trackAstrologerClick(String(row.id), mode).catch(() => {});
    if (mode === 'whatsapp' && waHref) {
      window.open(waHref, '_blank', 'noopener,noreferrer');
    } else if (mode === 'call' && callHref) {
      window.location.href = callHref;
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <MobilePageHeader
        title={t(name, lang)}
        subtitle={`${city}, ${district}`}
        backTo="/astrologers"
      />

      <MithraCard ornate className="overflow-hidden p-5 space-y-4">
        <div className="flex flex-wrap items-start gap-4">
          <div className="relative h-28 w-24 shrink-0 overflow-hidden rounded-2xl border-2 border-[#C59B27] bg-[#0F3D2E] flex items-center justify-center font-serif text-2xl font-extrabold text-[#F6DC84]">
            {photoUrl ? (
              <img src={photoUrl} alt={t(name, lang)} className="h-full w-full object-cover object-top" />
            ) : (
              initials
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-serif text-xl font-extrabold text-[#0F3D2E]">{t(name, lang)}</h1>
              <PillBadge tone="green">
                <BadgeCheck className="h-3.5 w-3.5" />
                {lang === 'ta' ? 'சரிபார்க்கப்பட்டது' : 'Verified'}
              </PillBadge>
              {planLabel && (
                <PillBadge tone="gold">
                  {showCrown && <Crown className="h-3 w-3" />}
                  {t(planLabel, lang)}
                </PillBadge>
              )}
            </div>
            {qual.en && <p className="text-xs font-semibold text-[#4E5E56]">{t(qual, lang)}</p>}
            <div className="flex flex-wrap gap-3 pt-1 text-xs text-[#263830]">
              <span className="inline-flex items-center gap-1 font-bold text-[#0F3D2E]">
                <Award className="h-4 w-4 text-[#B38616]" />
                {lang === 'ta' ? `${exp} வருட அனுபவம்` : `${exp} Years Experience`}
              </span>
              <span className="inline-flex items-center gap-1 font-semibold">
                <MapPin className="h-4 w-4 text-[#B38616]" />
                {city}, {district}
              </span>
              <span className="inline-flex items-center gap-1">
                <Globe className="h-4 w-4 text-[#B38616]" />
                {languages.join(', ')}
              </span>
            </div>
          </div>
        </div>

        {about.ta && (
          <div className="rounded-xl border border-[#EFE6CE] bg-[#FDFBF4] p-3.5 text-xs leading-relaxed text-[#263830]">
            {t(about, lang)}
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center gap-1.5 font-serif text-sm font-bold text-[#0F3D2E]">
            <Sparkles className="h-4 w-4 text-[#B38616]" />
            {lang === 'ta' ? 'வழங்கும் ஜோதிட சேவைகள்' : 'Consultation Services'}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {services.map((sk) => {
              const found = ASTROLOGER_SERVICES.find((s) => s.key === sk);
              return (
                <PillBadge key={sk} tone="green">
                  {found ? t(found.label, lang) : sk}
                </PillBadge>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            disabled={!waHref}
            onClick={() => handleAction('whatsapp')}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-[#15803D] active:scale-95 disabled:opacity-50"
          >
            <MessageCircle className="h-4 w-4" />
            <span>WhatsApp</span>
          </button>
          <button
            type="button"
            disabled={!callHref}
            onClick={() => handleAction('call')}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#C59B27] bg-[#0F3D2E] px-4 py-2.5 text-sm font-bold text-[#FAF7F0] shadow-md transition hover:bg-[#15523E] active:scale-95 disabled:opacity-50"
          >
            <Phone className="h-4 w-4 text-[#E5C76B]" />
            <span>{lang === 'ta' ? 'அழைக்க' : 'Call'}</span>
          </button>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#5C665E]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#15803D]" />
          <span>
            {lang === 'ta'
              ? 'வைஷ்யூ தமிழ் காலண்டர் நிர்வாகத்தால் சரிபார்க்கப்பட்ட ஜோதிடர்'
              : 'Verified by Vaishyu Tamil Calendar Administration'}
          </span>
        </div>
      </MithraCard>
    </div>
  );
}
