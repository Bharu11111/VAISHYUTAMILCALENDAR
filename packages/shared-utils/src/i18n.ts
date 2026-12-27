import type { BilingualText, Language } from '@mithra/types';

export function t(value: BilingualText, lang: Language): string {
  return lang === 'ta' ? value.ta : value.en;
}

export const UI_LABELS = {
  brandName: { ta: 'வைஷ்யூ தமிழ் காலண்டர்', en: 'Vaishyu Tamil Calendar' },
  brandShort: { ta: 'வைஷ்யூ காலண்டர்', en: 'Vaishyu Calendar' },
  demoBadge: { ta: 'மாதிரி தரவு (DEMO DATA)', en: 'DEMO DATA' },
  demoNotice: {
    ta: 'முன்னோட்ட வடிவமைப்பு — மாதிரி தரவுகள் மட்டுமே. உற்பத்தி தரவுத்தளம் மற்றும் கட்டண இணைப்பு அடுத்த கட்டத்தில் இணைக்கப்படும்.',
    en: 'Interactive Prototype — DEMO DATA only. Live backend, Firebase OTP, and payment gateways are disabled in Phase 1.',
  },
  nav: {
    home: { ta: 'முகப்பு', en: 'Home' },
    calendar: { ta: 'காலண்டர்', en: 'Calendar' },
    panchangam: { ta: 'பஞ்சாங்கம்', en: 'Panchangam' },
    horoscope: { ta: 'ராசிபலன்', en: 'Horoscope' },
    more: { ta: 'மேலும்', en: 'More' },
  },
  homeServices: {
    title: { ta: 'முக்கிய சேவைகள்', en: 'Main Services' },
    astrologers: { ta: 'ஜோதிடர்கள்', en: 'Astrologers' },
    muhurtham: { ta: 'முகூர்த்தம்', en: 'Muhurtham' },
    vratham: { ta: 'விரதம்', en: 'Vratham' },
    festivals: { ta: 'பண்டிகைகள்', en: 'Festivals' },
    astrologyServices: { ta: 'ஜோதிட சேவைகள்', en: 'Astrology Services' },
    premium: { ta: 'பிரீமியம்', en: 'Premium' },
  },
  common: {
    viewAll: { ta: 'அனைத்தையும் காண்க', en: 'View All' },
    share: { ta: 'பகிர்', en: 'Share' },
    save: { ta: 'சேமி', en: 'Save' },
    cancel: { ta: 'ரத்து செய்', en: 'Cancel' },
    close: { ta: 'மூடு', en: 'Close' },
    search: { ta: 'தேடு...', en: 'Search...' },
    login: { ta: 'உள்நுழைக', en: 'Sign In' },
    logout: { ta: 'வெளியேறு', en: 'Sign Out' },
    location: { ta: 'இடம்', en: 'Location' },
    whatsapp: { ta: 'வாட்ஸ்அப்', en: 'WhatsApp' },
    call: { ta: 'அழைக்க', en: 'Call' },
    verified: { ta: 'சரிபார்க்கப்பட்டது', en: 'Verified' },
    paidOnly: { ta: 'கட்டண சேவை', en: 'Paid Service' },
  },
} as const;
