import type { BilingualText, Language, PanchangamDailyRecord } from '@mithra/types';
import { t } from '@mithra/shared-utils';

const MONTHS_SHORT_TA = ['ஜன', 'பிப்', 'மார்', 'ஏப்', 'மே', 'ஜூன்', 'ஜூலை', 'ஆக', 'செப்', 'அக்', 'நவ', 'டிச'];
const MONTHS_SHORT_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

interface IstParts {
  isoDate: string;
  day: number;
  month: number;
  hour24: number;
  hour12: string;
  minute: string;
  ampm: 'AM' | 'PM';
}

function parseIstParts(iso: string | undefined): IstParts | null {
  if (!iso) return null;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return null;

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(dt);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const y = get('year');
  const m = get('month');
  const d = get('day');
  const rawHour = Number(get('hour'));
  const hour24 = rawHour === 24 ? 0 : rawHour;
  const minute = get('minute').padStart(2, '0');
  const ampm: 'AM' | 'PM' = hour24 >= 12 ? 'PM' : 'AM';
  const h12Num = hour24 % 12 === 0 ? 12 : hour24 % 12;

  return {
    isoDate: `${y}-${m}-${d}`,
    day: Number(d),
    month: Number(m),
    hour24,
    hour12: String(h12Num).padStart(2, '0'),
    minute,
    ampm,
  };
}

function getTamilDayPeriod(hour24: number): string {
  if (hour24 < 6) return 'அதிகாலை';
  if (hour24 < 12) return 'காலை';
  if (hour24 < 16) return 'மதியம்';
  if (hour24 < 19) return 'மாலை';
  return 'இரவு';
}

/**
 * Formats an IST transition timestamp in natural Tamil/English almanac phrasing:
 * e.g. "இன்று மாலை 06:35 வரை" / "நாளை அதிகாலை 01:12 வரை" / "Today till 06:35 PM".
 */
export function formatAlmanacUntilPhrase(
  iso: string | undefined,
  activeDateIso: string,
  lang: Language,
  includeDayWord = true
): string {
  const parts = parseIstParts(iso);
  if (!parts) return '';

  const tomorrowIso = shiftIsoDate(activeDateIso, 1);
  const isToday = parts.isoDate === activeDateIso;
  const isTomorrow = parts.isoDate === tomorrowIso;

  if (lang === 'ta') {
    const period = getTamilDayPeriod(parts.hour24);
    const clock = `${parts.hour12}:${parts.minute}`;
    const dayPrefix = isToday
      ? includeDayWord
        ? 'இன்று '
        : ''
      : isTomorrow
        ? 'நாளை '
        : `${parts.day} ${MONTHS_SHORT_TA[Math.max(0, Math.min(11, parts.month - 1))]} `;
    return `${dayPrefix}${period} ${clock} வரை`;
  }

  const clock = `${parts.hour12}:${parts.minute} ${parts.ampm}`;
  const dayPrefix = isToday
    ? includeDayWord
      ? 'Today '
      : ''
    : isTomorrow
      ? 'Tomorrow '
      : `${parts.day} ${MONTHS_SHORT_EN[Math.max(0, Math.min(11, parts.month - 1))]} `;
  return `${dayPrefix}till ${clock}`;
}

/** Strips redundant Shukla/Krishna prefix inside compact narrative cells while preserving Pournami/Amavasai */
export function shortTithiText(text: BilingualText, lang: Language): string {
  const raw = t(text, lang).trim();
  if (lang === 'ta') {
    return raw.replace(/^(சுக்ல|கிருஷ்ண)\s+/u, '');
  }
  return raw.replace(/^(Shukla|Krishna)\s+/i, '');
}

/** Builds clean Nithra-style transition narrative: "இன்று மாலை 06:35 வரை அஷ்டமி பின்பு நவமி" */
export function buildTransitionNarrative(
  current: BilingualText,
  next: BilingualText | undefined,
  endIso: string | undefined,
  activeDateIso: string,
  lang: Language,
  options?: { shortTithi?: boolean }
): string {
  const curTxt = options?.shortTithi ? shortTithiText(current, lang) : t(current, lang);
  const nextTxt = next ? (options?.shortTithi ? shortTithiText(next, lang) : t(next, lang)) : '';
  const untilPhrase = formatAlmanacUntilPhrase(endIso, activeDateIso, lang, true);

  if (!untilPhrase) {
    return lang === 'ta' ? `இன்று முழுவதும் ${curTxt}` : `All day ${curTxt}`;
  }

  if (lang === 'ta') {
    return nextTxt ? `${untilPhrase} ${curTxt} பின்பு ${nextTxt}` : `${untilPhrase} ${curTxt}`;
  }
  return nextTxt ? `${curTxt} (${untilPhrase}), then ${nextTxt}` : `${curTxt} (${untilPhrase})`;
}

/** Builds full 1- or 2-transition Karana narrative matching Nithra's daily almanac */
export function buildKaranaNarrative(
  p: PanchangamDailyRecord,
  activeDateIso: string,
  lang: Language
): string {
  const k1 = t(p.karana, lang);
  const k2 = p.nextKarana ? t(p.nextKarana, lang) : '';
  const k3 = p.thirdKarana ? t(p.thirdKarana, lang) : '';
  const k1Until = formatAlmanacUntilPhrase(p.karana.endIso, activeDateIso, lang, true);
  const k2EndIso = p.nextKarana?.endIso;
  const k2Until = k2EndIso ? formatAlmanacUntilPhrase(k2EndIso, activeDateIso, lang, false) : '';

  if (!k1Until) {
    return lang === 'ta' ? `இன்று முழுவதும் ${k1}` : `All day ${k1}`;
  }

  if (k2 && k2Until && k3) {
    if (lang === 'ta') {
      return `${k1Until} ${k1} பின்பு ${k2Until} ${k2} பின்பு ${k3}`;
    }
    return `${k1} (${k1Until}), ${k2} (${k2Until}), then ${k3}`;
  }

  if (lang === 'ta') {
    return k2 ? `${k1Until} ${k1} பின்பு ${k2}` : `${k1Until} ${k1}`;
  }
  return k2 ? `${k1} (${k1Until}), then ${k2}` : `${k1} (${k1Until})`;
}

/** Builds constant-all-day or transition narrative for Amritadi Yoga, Nethiram & Jeevan */
export function buildConstantOrTransitionNarrative(
  current: BilingualText | undefined,
  next: BilingualText | undefined,
  endIso: string | undefined,
  activeDateIso: string,
  lang: Language
): string {
  if (!current) return lang === 'ta' ? '—' : '—';
  const curTxt = t(current, lang);
  const nextTxt = next ? t(next, lang) : '';

  if (!next || !endIso || current.ta === next.ta) {
    return lang === 'ta' ? `இன்று முழுவதும் ${curTxt}` : `All day ${curTxt}`;
  }

  const untilPhrase = formatAlmanacUntilPhrase(endIso, activeDateIso, lang, true);
  if (!untilPhrase) {
    return lang === 'ta' ? `இன்று முழுவதும் ${curTxt}` : `All day ${curTxt}`;
  }

  if (lang === 'ta') {
    return `${untilPhrase} ${curTxt} பின்பு ${nextTxt}`;
  }
  return `${curTxt} (${untilPhrase}), then ${nextTxt}`;
}

/** Builds exact Vakya Chandrashtamam narrative: "இன்று இரவு 10:01 வரை சதயம் பின்பு பூரட்டாதி" */
export function buildChandrashtamamNarrative(
  p: PanchangamDailyRecord,
  activeDateIso: string,
  lang: Language
): string {
  const ch = p.chandrashtamam;
  const star1 = ch.nakshatra ?? ch.nakshatras;
  const star2 = ch.nextNakshatra;
  const endIso = ch.endsAtIso ?? p.nakshatra.endIso;
  return buildTransitionNarrative(star1, star2, endIso, activeDateIso, lang);
}
