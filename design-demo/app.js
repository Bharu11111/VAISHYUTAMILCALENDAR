/* ============================================================================
   Mithra Tamil Calendar — Isolated Visual Design Demo (Sample Data Only)
   Strictly separated from apps/user-web, apps/mobile, and apps/admin-web.
   ============================================================================ */

(function () {
  const params = new URLSearchParams(window.location.search);

  const state = {
    screen: ['home', 'calendar', 'panchangam', 'astrologers'].includes(params.get('screen'))
      ? params.get('screen')
      : 'home',
    mode: ['both', 'mobile', 'web'].includes(params.get('mode'))
      ? params.get('mode')
      : 'both',
    lang: params.get('lang') === 'en' ? 'en' : 'ta',
    selectedDayIdx: 0,
    calSelectedDate: 14,
    calFilter: 'all',
    expandedRasi: 0,
    astDistrict: 'all',
    astCity: 'all',
  };

  if (params.get('chrome') === 'off') {
    document.getElementById('demo-toolbar').classList.add('hidden');
  }
  if (params.get('full') === '1') {
    document.body.classList.add('capture-full');
  }

  // --------------------------------------------------------------------------
  // CLEARLY LABELLED SAMPLE DATA (No real user data or real astrologer records)
  // --------------------------------------------------------------------------
  const SAMPLE_DAYS = [
    {
      dayNum: 14,
      iso: '2027-01-14',
      engDate: { ta: '14 ஜனவரி 2027', en: '14 January 2027' },
      weekday: { ta: 'வியாழக்கிழமை', en: 'Thursday' },
      tamilDate: { ta: 'தை 1', en: 'Thai 1' },
      tamilYear: { ta: 'விசுவாவசு வருடம்', en: 'Visuvavasu Year' },
      paksha: { ta: 'வளர்பிறை', en: 'Shukla Paksha' },
      tithi: { ta: 'சப்தமி (மாலை 05:18 வரை)', en: 'Saptami (till 05:18 PM)' },
      nakshatra: { ta: 'ரேவதி (மதியம் 02:45 வரை)', en: 'Revathi (till 02:45 PM)' },
      yoga: { ta: 'சுப யோகம்', en: 'Subha Yogam' },
      karana: { ta: 'கரசை', en: 'Garaja' },
      chandrashtamam: { ta: 'பூரம், உத்திரம்', en: 'Pooram, Uthiram' },
      festival: { ta: 'தைப் பொங்கல் திருநாள் · உத்தராயண புண்ணிய காலம்', en: 'Thai Pongal Festival · Uttarayanam Begins' },
      sunrise: '06:42 AM',
      sunset: '06:16 PM',
      moonrise: '11:24 AM',
      moonset: '11:58 PM',
      nallaNeram: '07:30 – 08:30 AM · 04:30 – 05:30 PM',
      gowriNalla: '09:30 – 10:30 AM · 06:30 – 07:30 PM',
      rahuKalam: '01:30 – 03:00 PM',
      yamagandam: '06:00 – 07:30 AM',
      gulikai: '09:00 – 10:30 AM',
    },
    {
      dayNum: 15,
      iso: '2027-01-15',
      engDate: { ta: '15 ஜனவரி 2027', en: '15 January 2027' },
      weekday: { ta: 'வெள்ளிக்கிழமை', en: 'Friday' },
      tamilDate: { ta: 'தை 2', en: 'Thai 2' },
      tamilYear: { ta: 'விசுவாவசு வருடம்', en: 'Visuvavasu Year' },
      paksha: { ta: 'வளர்பிறை', en: 'Shukla Paksha' },
      tithi: { ta: 'அஷ்டமி (மாலை 06:05 வரை)', en: 'Ashtami (till 06:05 PM)' },
      nakshatra: { ta: 'அஸ்வினி (மாலை 04:10 வரை)', en: 'Ashwini (till 04:10 PM)' },
      yoga: { ta: 'சித்த யோகம்', en: 'Siddha Yogam' },
      karana: { ta: 'பத்திரை', en: 'Bhadra' },
      chandrashtamam: { ta: 'உத்திரம், அஸ்தம்', en: 'Uthiram, Hastham' },
      festival: { ta: 'மாட்டுப் பொங்கல் · திருவள்ளுவர் தினம்', en: 'Mattu Pongal · Thiruvalluvar Day' },
      sunrise: '06:42 AM',
      sunset: '06:17 PM',
      moonrise: '12:08 PM',
      moonset: '12:42 AM',
      nallaNeram: '09:15 – 10:15 AM · 04:45 – 05:45 PM',
      gowriNalla: '10:30 – 11:30 AM · 06:30 – 07:30 PM',
      rahuKalam: '10:30 AM – 12:00 PM',
      yamagandam: '03:00 – 04:30 PM',
      gulikai: '07:30 – 09:00 AM',
    },
    {
      dayNum: 18,
      iso: '2027-01-18',
      engDate: { ta: '18 ஜனவரி 2027', en: '18 January 2027' },
      weekday: { ta: 'திங்கட்கிழமை', en: 'Monday' },
      tamilDate: { ta: 'தை 5', en: 'Thai 5' },
      tamilYear: { ta: 'விசுவாவசு வருடம்', en: 'Visuvavasu Year' },
      paksha: { ta: 'வளர்பிறை', en: 'Shukla Paksha' },
      tithi: { ta: 'ஏகாதசி (இரவு 08:12 வரை)', en: 'Ekadashi (till 08:12 PM)' },
      nakshatra: { ta: 'ரோகிணி (இரவு 07:30 வரை)', en: 'Rohini (till 07:30 PM)' },
      yoga: { ta: 'அமிர்த யோகம்', en: 'Amirtha Yogam' },
      karana: { ta: 'வணிசை', en: 'Vanija' },
      chandrashtamam: { ta: 'சுவாதி, விசாகம்', en: 'Swathi, Visakam' },
      festival: { ta: 'சுப முகூர்த்தம் · புத்ரதா ஏகாதசி விரதம்', en: 'Subha Muhurtham · Ekadashi Vratham' },
      sunrise: '06:43 AM',
      sunset: '06:18 PM',
      moonrise: '02:20 PM',
      moonset: '03:05 AM',
      nallaNeram: '06:30 – 07:30 AM · 04:30 – 05:30 PM',
      gowriNalla: '09:30 – 10:30 AM · 07:30 – 08:30 PM',
      rahuKalam: '07:30 – 09:00 AM',
      yamagandam: '10:30 AM – 12:00 PM',
      gulikai: '01:30 – 03:00 PM',
    },
  ];

  // Sample January 2027 Calendar (starts on Friday = column 5; 31 days)
  const JAN_2027_EVENTS = {
    1: { ta: 'மார்கழி 17', icons: ['festival'], label: { ta: 'ஆங்கிலப் புத்தாண்டு', en: 'New Year Day' } },
    4: { ta: 'மார்கழி 20', icons: ['ekadashi'], label: { ta: 'சர்வ ஏகாதசி விரதம்', en: 'Sarva Ekadashi Vratham' } },
    6: { ta: 'மார்கழி 22', icons: ['pradosham'], label: { ta: 'பிரதோஷம் · சிவ வழிபாடு', en: 'Pradosham Observance' } },
    7: { ta: 'மார்கழி 23', icons: ['amavasai'], label: { ta: 'தை அமாவாசை முன்னோட்டம் (மாதிரி)', en: 'Amavasai Observance (Sample)' } },
    11: { ta: 'மார்கழி 27', icons: ['karinaal'], label: { ta: 'கரிநாள் — சுப காரியம் தவிர்க்கவும்', en: 'Karinaal Day' } },
    13: { ta: 'மார்கழி 29', icons: ['sashti', 'festival'], label: { ta: 'போகிப் பண்டிகை · வளர்பிறை சஷ்டி', en: 'Bhogi Festival · Sashti' } },
    14: { ta: 'தை 1', icons: ['festival', 'muhurtham'], label: { ta: 'தைப் பொங்கல் திருநாள் · சுப நாள்', en: 'Thai Pongal Festival' } },
    15: { ta: 'தை 2', icons: ['festival'], label: { ta: 'மாட்டுப் பொங்கல் · திருவள்ளுவர் தினம்', en: 'Mattu Pongal · Thiruvalluvar Day' } },
    16: { ta: 'தை 3', icons: ['festival'], label: { ta: 'காணும் பொங்கல்', en: 'Kaanum Pongal' } },
    18: { ta: 'தை 5', icons: ['muhurtham', 'ekadashi'], label: { ta: 'சுப முகூர்த்தம் · ஏகாதசி விரதம்', en: 'Subha Muhurtham · Ekadashi' } },
    20: { ta: 'தை 7', icons: ['pradosham'], label: { ta: 'பிரதோஷ விரதம்', en: 'Pradosham Vratham' } },
    22: { ta: 'தை 9', icons: ['pournami', 'festival'], label: { ta: 'தைப்பூசம் · பௌர்ணமி திருநாள்', en: 'Thai Poosam · Pournami' } },
    25: { ta: 'தை 12', icons: ['muhurtham'], label: { ta: 'சுப முகூர்த்தம் (வளர்பிறை மாதிரி)', en: 'Subha Muhurtham (Sample)' } },
    26: { ta: 'தை 13', icons: ['festival'], label: { ta: 'குடியரசு தினம் (அரசு விடுமுறை)', en: 'Republic Day (Govt Holiday)' } },
    29: { ta: 'தை 16', icons: ['karinaal'], label: { ta: 'கரிநாள் (மாதிரி)', en: 'Karinaal (Sample)' } },
  };

  // Sample South Indian 12-House Gochara Chart (Sample Data Only)
  const SAMPLE_GOCHARA = {
    12: [{ ta: 'சனி', en: 'Sani' }, { ta: 'ராகு', en: 'Rahu', cls: 'rahu' }],
    1: [{ ta: 'சந்திரன்', en: 'Chandra' }],
    2: [{ ta: 'குரு', en: 'Guru' }],
    3: [],
    4: [],
    5: [],
    6: [{ ta: 'கேது', en: 'Ketu', cls: 'rahu' }],
    7: [],
    8: [{ ta: 'செவ்வாய்', en: 'Sevvai' }],
    9: [{ ta: 'புதன்', en: 'Budhan' }],
    10: [{ ta: 'சூரியன்', en: 'Surya', cls: 'sun' }],
    11: [{ ta: 'சுக்கிரன்', en: 'Sukran' }],
  };

  const RASI_LIST = [
    { id: 1, sym: '♈', ta: 'மேஷம்', en: 'Mesham', word: { ta: 'நட்பு', en: 'Harmony' }, line: { ta: 'புதிய முயற்சிகளில் நண்பர்களின் ஆதரவு கிடைக்கும்.', en: 'Supportive collaborations bring steady progress.' }, detail: { ta: 'தொழில் மற்றும் குடும்ப விஷயங்களில் சுமுகமான சூழல் நிலவும். மதியத்திற்கு மேல் சுப செய்தி வர வாய்ப்பு உள்ளது. (மாதிரி பலன்)', en: 'Calm alignment across work and family decisions. Favourable afternoon window for important discussions. (Sample Preview)' } },
    { id: 2, sym: '♉', ta: 'ரிஷபம்', en: 'Rishabam', word: { ta: 'உயர்வு', en: 'Growth' }, line: { ta: 'பணி மற்றும் வியாபாரத்தில் சிறப்பான முன்னேற்றம்.', en: 'Constructive momentum in career and trade.' }, detail: { ta: 'நீண்ட நாள் திட்டங்கள் நிறைவேறும். பொருளாதார நிலையில் சீரான வளர்ச்சி காணப்படும். (மாதிரி பலன்)', en: 'Long-planned tasks advance smoothly with stable financial clarity. (Sample Preview)' } },
    { id: 3, sym: '♊', ta: 'மிதுனம்', en: 'Mithunam', word: { ta: 'கவனம்', en: 'Mindful' }, line: { ta: 'பயணம் மற்றும் பேச்சில் நிதானம் தேவை.', en: 'Stay composed in travel and conversations.' }, detail: { ta: 'முக்கிய ஆவணங்களில் கையொப்பமிடும் முன் சரிபார்க்கவும். அமைதியான முடிவுகள் நன்மை தரும். (மாதிரி பலன்)', en: 'Double-check paperwork before committing; patient decisions yield the best outcome. (Sample Preview)' } },
    { id: 4, sym: '♋', ta: 'கடகம்', en: 'Kadagam', word: { ta: 'மகிழ்ச்சி', en: 'Joy' }, line: { ta: 'குடும்பத்தில் சுப நிகழ்வுகளும் உற்சாகமும் பெருகும்.', en: 'Warm family moments and uplifting news.' }, detail: { ta: 'உறவினர்களின் வருகையால் இல்லத்தில் மகிழ்ச்சி நிலவும். மனநிம்மதி அதிகரிக்கும். (மாதிரி பலன்)', en: 'Family gatherings and meaningful conversations bring peace of mind. (Sample Preview)' } },
    { id: 5, sym: '♌', ta: 'சிம்மம்', en: 'Simmam', word: { ta: 'முன்னேற்றம்', en: 'Progress' }, line: { ta: 'அலுவலகப் பொறுப்புகளில் பாராட்டு கிடைக்கும்.', en: 'Leadership and diligence earn recognition.' }, detail: { ta: 'மேலதிகாரிகளின் நம்பிக்கையைப் பெறுவீர்கள். ஆரோக்கியத்தில் சுறுசுறுப்பு காணப்படும். (மாதிரி பலன்)', en: 'Consistent focus wins trust from elders and colleagues alike. (Sample Preview)' } },
    { id: 6, sym: '♍', ta: 'கன்னி', en: 'Kanni', word: { ta: 'லாபம்', en: 'Gain' }, line: { ta: 'பொருளாதார வரவும் சேமிப்பும் மேம்படும்.', en: 'Positive financial flow and wise savings.' }, detail: { ta: 'வணிக முதலீடுகள் பலன் தரும். திட்டமிட்ட செலவுகளால் மனநிறைவு கிடைக்கும். (மாதிரி பலன்)', en: 'Careful planning pays off with steady returns and clarity. (Sample Preview)' } },
    { id: 7, sym: '♎', ta: 'துலாம்', en: 'Thulam', word: { ta: 'சுபம்', en: 'Auspicious' }, line: { ta: 'சுப காரிய முயற்சிகள் நல்ல பலன் தரும்.', en: 'Favourable day for auspicious initiatives.' }, detail: { ta: 'குடும்ப பெரியவர்களின் ஆசிர்வாதத்துடன் புதிய பணிகளைத் தொடங்கலாம். (மாதிரி பலன்)', en: 'Seek blessings from elders before starting new commitments today. (Sample Preview)' } },
    { id: 8, sym: '♏', ta: 'விருச்சிகம்', en: 'Viruchigam', word: { ta: 'பொறுமை', en: 'Patience' }, line: { ta: 'அவசரமின்றி செயல்படுவது வெற்றி தரும்.', en: 'Measured steps bring lasting success.' }, detail: { ta: 'பணிகளில் சிறு தாமதம் இருந்தாலும் இறுதியில் நல்ல தீர்வு கிட்டும். (மாதிரி பலன்)', en: 'Minor early delays resolve cleanly when handled calmly. (Sample Preview)' } },
    { id: 9, sym: '♐', ta: 'தனுசு', en: 'Dhanusu', word: { ta: 'வெற்றி', en: 'Success' }, line: { ta: 'எடுத்த காரியங்களில் நிறைவான வெற்றி.', en: 'Strong completion on key responsibilities.' }, detail: { ta: 'கல்வி மற்றும் தொழில் சார்ந்த பயணங்கள் சாதகமாக அமையும். (மாதிரி பலன்)', en: 'Learning, mentoring, and short work journeys bring good outcomes. (Sample Preview)' } },
    { id: 10, sym: '♑', ta: 'மகரம்', en: 'Magaram', word: { ta: 'முயற்சி', en: 'Effort' }, line: { ta: 'விடாமுயற்சி புதிய வாய்ப்புகளைத் திறக்கும்.', en: 'Steady persistence opens new doors.' }, detail: { ta: 'தன்னம்பிக்கையுடன் செயல்பட்டால் எதிர்பார்த்த மாற்றம் கைகூடும். (மாதிரி பலன்)', en: 'Focused follow-through turns stalled efforts into visible wins. (Sample Preview)' } },
    { id: 11, sym: '♒', ta: 'கும்பம்', en: 'Kumbam', word: { ta: 'நற்பலன்', en: 'Blessing' }, line: { ta: 'ஆன்மீக நாட்டமும் மன அமைதியும் கூடும்.', en: 'Spiritual calm and supportive outcomes.' }, detail: { ta: 'கோவில் தரிசனம் மற்றும் நற்செயல்கள் மனத்திற்கு தெளிவு தரும். (மாதிரி பலன்)', en: 'A peaceful morning prayer or temple visit sets a harmonious tone. (Sample Preview)' } },
    { id: 12, sym: '♓', ta: 'மீனம்', en: 'Meenam', word: { ta: 'தனவரவு', en: 'Prosperity' }, line: { ta: 'நிலுவையில் இருந்த வரவுகள் கைக்கு வரும்.', en: 'Pending dues and goodwill arrive smoothly.' }, detail: { ta: 'இல்லத்தில் சுப விரயங்களும் மகிழ்ச்சியான நிகழ்வுகளும் ஏற்படும். (மாதிரி பலன்)', en: 'Balanced spending on family welfare brings joy and comfort. (Sample Preview)' } },
  ];

  // CLEARLY LABELLED SAMPLE ASTROLOGER CARDS (Placeholder profiles — NOT real people)
  const SAMPLE_ASTROLOGERS = [
    {
      id: 'sample-1',
      initials: 'S1',
      featured: true,
      verified: true,
      name: { ta: 'மாதிரி ஜோதிடர் 1 — திரு. ச. சுந்தரமூர்த்தி', en: 'Sample Astrologer 1 — S. Sundaramoorthy' },
      designation: { ta: 'திருக்கணித ஜாதக & பிரசன்ன ஆலோசகர் (மாதிரி)', en: 'Thirukanitham & Prasannam Consultant (Sample)' },
      experience: 26,
      district: 'Coimbatore',
      districtTa: 'கோயம்புத்தூர்',
      city: 'Pollachi',
      cityTa: 'பொள்ளாச்சி',
      languages: 'தமிழ், English',
      services: { ta: 'ஜாதகம், திருமணப் பொருத்தம், வாஸ்து, தோஷ பரிகாரம்', en: 'Jathagam, Marriage Matching, Vastu, Pariharam' },
      accent: '#C59B27',
    },
    {
      id: 'sample-2',
      initials: 'S2',
      featured: true,
      verified: true,
      name: { ta: 'மாதிரி ஜோதிடர் 2 — திரு. க. பாலசுப்பிரமணியன்', en: 'Sample Astrologer 2 — K. Balasubramanian' },
      designation: { ta: 'வாஸ்து & எண் கணித நிபுணர் (மாதிரி)', en: 'Vastu & Numerology Specialist (Sample)' },
      experience: 19,
      district: 'Coimbatore',
      districtTa: 'கோயம்புத்தூர்',
      city: 'Coimbatore',
      cityTa: 'கோயம்புத்தூர்',
      languages: 'தமிழ், English, മലയാളം',
      services: { ta: 'வாஸ்து, எண் கணிதம், ஜாதகம், கோச்சார பலன்', en: 'Vastu, Numerology, Jathagam, Gochara' },
      accent: '#DFC066',
    },
    {
      id: 'sample-3',
      initials: 'S3',
      featured: false,
      verified: true,
      name: { ta: 'மாதிரி ஜோதிடர் 3 — திரு. ரா. நாராயணன்', en: 'Sample Astrologer 3 — R. Narayanan' },
      designation: { ta: 'பாரம்பரிய வேத ஜோதிடர் (மாதிரி)', en: 'Traditional Vedic Astrologer (Sample)' },
      experience: 22,
      district: 'Chennai',
      districtTa: 'சென்னை',
      city: 'Mylapore',
      cityTa: 'மயிலாப்பூர்',
      languages: 'தமிழ், English, తెలుగు',
      services: { ta: 'முழு ஜாதகம், திருமணப் பொருத்தம், கோச்சார பரிகாரம்', en: 'Full Jathagam, Marriage Matching, Transit Remedies' },
      accent: '#C59B27',
    },
    {
      id: 'sample-4',
      initials: 'S4',
      featured: false,
      verified: true,
      name: { ta: 'மாதிரி ஜோதிடர் 4 — திருமதி. மீ. கலைவாணி', en: 'Sample Astrologer 4 — M. Kalaivani' },
      designation: { ta: 'திருமணப் பொருத்தம் & குழந்தை பெயர் எண் கணிதம் (மாதிரி)', en: 'Marriage Matching & Baby Naming Numerology (Sample)' },
      experience: 14,
      district: 'Madurai',
      districtTa: 'மதுரை',
      city: 'Madurai',
      cityTa: 'மதுரை',
      languages: 'தமிழ், English',
      services: { ta: 'திருமணப் பொருத்தம், எண் கணிதம், சோழி பிரசன்னம்', en: 'Marriage Compatibility, Numerology, Prasannam' },
      accent: '#DFC066',
    },
  ];

  const t = (obj) => (typeof obj === 'string' ? obj : obj[state.lang] || obj.ta);

  // --------------------------------------------------------------------------
  // CRISP CUSTOM SVG ICONS (Zero Emojis!)
  // --------------------------------------------------------------------------
  const SVG = {
    brandEmblem: (size = 34) => `
      <svg width="${size}" height="${size}" viewBox="0 0 44 44" fill="none" aria-hidden="true">
        <rect x="1.5" y="1.5" width="41" height="41" rx="12" fill="url(#mGrad)" stroke="#E5C76B" stroke-width="1.6"/>
        <circle cx="22" cy="22" r="11" stroke="#E5C76B" stroke-width="1.4" stroke-dasharray="2.5 2.5"/>
        <path d="M22 10L24.6 17.4L32 20L24.6 22.6L22 30L19.4 22.6L12 20L19.4 17.4L22 10Z" fill="#E5C76B"/>
        <circle cx="22" cy="20" r="3.4" fill="#0F3D2E"/>
        <defs><linearGradient id="mGrad" x1="0" y1="0" x2="44" y2="44" gradientUnits="userSpaceOnUse"><stop stop-color="#175440"/><stop offset="1" stop-color="#08241B"/></linearGradient></defs>
      </svg>`,
    home: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/></svg>`,
    calendar: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>`,
    panchangam: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`,
    horoscope: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3z"/></svg>`,
    more: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>`,
    users: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    chevronLeft: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>`,
    chevronRight: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>`,
    chevronDown: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`,
    pin: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`,
    award: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>`,
    globe: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
    sparkles: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3z"/></svg>`,
    phone: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`,
    whatsapp: `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.6 5.95L0 24l6.33-1.66a11.88 11.88 0 0 0 5.73 1.46h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42ZM12.07 21.8h-.01a9.87 9.87 0 0 1-5.04-1.38l-.36-.21-3.76.99 1-3.66-.24-.38a9.88 9.88 0 0 1-1.51-5.26c0-5.46 4.45-9.9 9.92-9.9 2.65 0 5.14 1.03 7.01 2.91a9.85 9.85 0 0 1 2.9 7c0 5.46-4.45 9.89-9.91 9.89Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.72.23 1.37.2 1.88.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z"/></svg>`,
    verified: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="m9 12 2 2 4-4"/></svg>`,
    bell: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>`,
    share: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`,
    back: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>`,
    // Traditional Tamil Brass Lamp (Kuthuvilakku) editorial SVG illustration
    brassDeepam: `
      <svg width="78" height="78" viewBox="0 0 90 90" fill="none" aria-hidden="true">
        <circle cx="45" cy="45" r="41" fill="rgba(197,155,39,0.12)" stroke="#E5C76B" stroke-opacity="0.4" stroke-dasharray="3 3"/>
        <path d="M45 13C49 21 52 25 52 30C52 34 49 37 45 37C41 37 38 34 38 30C38 25 41 21 45 13Z" fill="#FDE047"/>
        <path d="M45 20C47.2 24.5 48.5 27 48.5 29.8C48.5 32 47 33.8 45 33.8C43 33.8 41.5 32 41.5 29.8C41.5 27 42.8 24.5 45 20Z" fill="#FFFBEB"/>
        <path d="M24 38C29 45 36 48 45 48C54 48 61 45 66 38C60 39.5 52 40 45 40C38 40 30 39.5 24 38Z" fill="#E5C76B"/>
        <rect x="42" y="48" width="6" height="20" rx="2.5" fill="#C59B27"/>
        <path d="M29 73C32 68 38 66 45 66C52 66 58 68 61 73H29Z" fill="#E5C76B"/>
        <rect x="25" y="73" width="40" height="4" rx="2" fill="#C59B27"/>
      </svg>`,
    // Dignified traditional portrait placeholder SVG (no fake AI human photos)
    astrologerPlaceholder: (initials, accent) => `
      <svg viewBox="0 0 100 118" fill="none" width="100%" height="100%" aria-hidden="true">
        <circle cx="50" cy="41" r="28" stroke="${accent}" stroke-opacity="0.32" stroke-width="1.2" stroke-dasharray="3 3"/>
        <circle cx="50" cy="41" r="20" fill="${accent}" fill-opacity="0.14"/>
        <circle cx="50" cy="41" r="14.5" fill="#EDD8A3"/>
        <rect x="46" y="34.5" width="8" height="1.7" rx="0.85" fill="#0F3D2E" fill-opacity="0.6"/>
        <circle cx="50" cy="38" r="1.2" fill="#B91C1C" fill-opacity="0.75"/>
        <path d="M16 118C18 85 32 70 50 70C68 70 82 85 84 118H16Z" fill="#E9D39C"/>
        <path d="M35 71L50 92L65 71" stroke="#C59B27" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="65" y="6" width="28" height="16" rx="5" fill="#072118" fill-opacity="0.82"/>
        <text x="79" y="17.5" text-anchor="middle" fill="#F2D584" font-size="9.5" font-weight="800" font-family="serif">${initials}</text>
      </svg>`,
  };

  // Bespoke Calendar Event Vector Icons (ZERO English codes, ZERO emojis!)
  function renderEventIcon(kind, size = 14) {
    const map = {
      festival: `<svg width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" title="பண்டிகை"><path d="M10 2.5C11.8 5.2 13 6.8 13 8.5A3 3 0 1 1 7 8.5C7 6.8 8.2 5.2 10 2.5Z" fill="#D97706"/><path d="M4 12.5C5.8 15 7.8 16 10 16C12.2 16 14.2 15 16 12.5H4Z" fill="#B45309"/></svg>`,
      muhurtham: `<svg width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" title="சுப முகூர்த்தம்"><path d="M7 5h6l-1 2.5C14 8.5 15 10.5 15 12.5A5 5 0 0 1 5 12.5C5 10.5 6 8.5 8 7.5L7 5Z" fill="#C59B27"/><path d="M10 2.5c1 1 1 2 0 3c-1-1-1-2 0-3Z" fill="#15803D"/></svg>`,
      amavasai: `<svg width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" title="அமாவாசை"><circle cx="10" cy="10" r="6.5" fill="#1E293B" stroke="#94A3B8" stroke-width="1.3"/></svg>`,
      pournami: `<svg width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" title="பௌர்ணமி"><circle cx="10" cy="10" r="6.5" fill="#FDE68A" stroke="#C59B27" stroke-width="1.5"/></svg>`,
      ekadashi: `<svg width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" title="ஏகாதசி"><path d="M6 4v8a4 4 0 0 0 8 0V4" stroke="#1D4ED8" stroke-width="2" stroke-linecap="round"/><path d="M10 5v8" stroke="#D97706" stroke-width="1.8" stroke-linecap="round"/></svg>`,
      pradosham: `<svg width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" title="பிரதோஷம்"><path d="M13.5 13.5A5.5 5.5 0 0 1 7.5 4.5a6.5 6.5 0 1 0 8 9Z" fill="#7C3AED"/></svg>`,
      sashti: `<svg width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" title="சஷ்டி"><path d="M10 2.5L13 8.5L10 11L7 8.5L10 2.5Z" fill="#C59B27"/><path d="M10 10.5V17.5" stroke="#0F3D2E" stroke-width="1.8" stroke-linecap="round"/></svg>`,
      karinaal: `<svg width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" title="கரிநாள்"><polygon points="10,3 17,10 10,17 3,10" fill="#DC2626"/><rect x="9.2" y="6.8" width="1.6" height="4.2" rx="0.8" fill="#FFF"/><circle cx="10" cy="13.2" r="1" fill="#FFF"/></svg>`,
    };
    return map[kind] || '';
  }

  function renderSolarArc(day) {
    return `
      <div class="solar-arc-box">
        <svg viewBox="0 0 320 72" width="100%" height="64" aria-hidden="true">
          <defs>
            <linearGradient id="arcGold" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#C59B27"/>
              <stop offset="50%" stop-color="#F59E0B"/>
              <stop offset="100%" stop-color="#0F3D2E"/>
            </linearGradient>
          </defs>
          <line x1="18" y1="60" x2="302" y2="60" stroke="#DFC78A" stroke-width="1.4" stroke-dasharray="4 4"/>
          <path d="M 32 60 Q 160 -16 288 60" fill="none" stroke="url(#arcGold)" stroke-width="2.6" stroke-linecap="round"/>
          <circle cx="160" cy="22" r="13" fill="#F59E0B" fill-opacity="0.16"/>
          <circle cx="160" cy="22" r="8" fill="#F59E0B" stroke="#FFFBEB" stroke-width="2"/>
          <circle cx="32" cy="60" r="4" fill="#C59B27"/>
          <circle cx="288" cy="60" r="4" fill="#0F3D2E"/>
        </svg>
        <div class="solar-times-grid">
          <div class="solar-time-item">
            <div class="solar-time-lbl">${state.lang === 'ta' ? 'சூரிய உதயம்' : 'Sunrise'}</div>
            <div class="solar-time-val tabular-nums">${day.sunrise}</div>
          </div>
          <div class="solar-time-item">
            <div class="solar-time-lbl">${state.lang === 'ta' ? 'சூரிய அஸ்தமனம்' : 'Sunset'}</div>
            <div class="solar-time-val tabular-nums">${day.sunset}</div>
          </div>
          <div class="solar-time-item">
            <div class="solar-time-lbl">${state.lang === 'ta' ? 'சந்திர உதயம்' : 'Moonrise'}</div>
            <div class="solar-time-val tabular-nums">${day.moonrise}</div>
          </div>
          <div class="solar-time-item">
            <div class="solar-time-lbl">${state.lang === 'ta' ? 'சந்திர அஸ்தமனம்' : 'Moonset'}</div>
            <div class="solar-time-val tabular-nums">${day.moonset}</div>
          </div>
        </div>
      </div>`;
  }

  // --------------------------------------------------------------------------
  // SCREEN 1: PREMIUM HOME SCREEN
  // --------------------------------------------------------------------------
  function renderHomeScreen(isWeb) {
    const day = SAMPLE_DAYS[state.selectedDayIdx];
    const heroCard = `
      <div class="hero-temple-card">
        <img src="./assets/hero-temple-dawn.jpg" alt="South Indian Temple Gopuram Dawn" class="hero-temple-bg" />
        <div class="hero-temple-scrim"></div>
        <div class="hero-temple-content">
          <div class="hero-top-row">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span class="hero-year-chip">${t(day.tamilYear)}</span>
              <span class="sample-pill on-dark">${state.lang === 'ta' ? 'மாதிரி தரவு' : 'SAMPLE DATA'}</span>
            </div>
            <div class="day-stepper">
              <button type="button" class="stepper-btn" data-action="prev-day" aria-label="Previous Sample Day">${SVG.chevronLeft}</button>
              <button type="button" class="stepper-btn" data-action="next-day" aria-label="Next Sample Day">${SVG.chevronRight}</button>
            </div>
          </div>

          <div class="hero-date-main">
            <div>
              <div class="hero-tamil-date">${t(day.tamilDate)}</div>
              <div class="hero-english-date tabular-nums">${t(day.engDate)} · ${t(day.weekday)}</div>
            </div>
            <button type="button" class="btn-primary-gold" data-nav="panchangam" style="min-height:36px;padding:6px 11px;font-size:11.5px;">
              ${state.lang === 'ta' ? 'முழு பஞ்சாங்கம்' : 'Full Panchangam'}
            </button>
          </div>

          <div class="hero-meta-grid">
            <div class="hero-meta-box">
              <div class="hero-meta-label">${state.lang === 'ta' ? 'திதி' : 'Tithi'}</div>
              <div class="hero-meta-val">${t(day.tithi).split(' (')[0]}</div>
            </div>
            <div class="hero-meta-box">
              <div class="hero-meta-label">${state.lang === 'ta' ? 'நட்சத்திரம்' : 'Nakshatra'}</div>
              <div class="hero-meta-val">${t(day.nakshatra).split(' (')[0]}</div>
            </div>
            <div class="hero-meta-box">
              <div class="hero-meta-label">${state.lang === 'ta' ? 'பக்ஷம்' : 'Paksha'}</div>
              <div class="hero-meta-val">${t(day.paksha)}</div>
            </div>
            <div class="hero-meta-box">
              <div class="hero-meta-label">${state.lang === 'ta' ? 'யோகம்' : 'Yogam'}</div>
              <div class="hero-meta-val">${t(day.yoga)}</div>
            </div>
          </div>

          <div class="hero-festival-strip">
            ${renderEventIcon('festival', 17)}
            <span>${t(day.festival)}</span>
          </div>
        </div>
      </div>`;

    const panchangSummary = `
      <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;gap:12px;">
        <div>
          <div class="section-head" style="margin-bottom:8px;">
            <h2 class="section-title">${state.lang === 'ta' ? 'இன்றைய பஞ்சாங்க சுருக்கம்' : "Today's Panchangam Summary"}</h2>
            <span class="section-sub">${state.lang === 'ta' ? 'பொள்ளாச்சி' : 'Pollachi'}</span>
          </div>
          ${renderSolarArc(day)}
        </div>
        <div class="timing-tiles-2col">
          <div class="timing-tile subha">
            <div class="timing-tile-label">${state.lang === 'ta' ? 'நல்ல நேரம்' : 'Nalla Neram'}</div>
            <div class="timing-tile-val tabular-nums">${day.nallaNeram.split(' · ')[0]}</div>
          </div>
          <div class="timing-tile rahu">
            <div class="timing-tile-label">${state.lang === 'ta' ? 'ராகு காலம்' : 'Rahu Kalam'}</div>
            <div class="timing-tile-val tabular-nums">${day.rahuKalam}</div>
          </div>
          <div class="timing-tile rahu">
            <div class="timing-tile-label">${state.lang === 'ta' ? 'எமகண்டம்' : 'Yamagandam'}</div>
            <div class="timing-tile-val tabular-nums">${day.yamagandam}</div>
          </div>
          <div class="timing-tile caution">
            <div class="timing-tile-label">${state.lang === 'ta' ? 'சந்திராஷ்டமம்' : 'Chandrashtamam'}</div>
            <div class="timing-tile-val">${t(day.chandrashtamam)}</div>
          </div>
        </div>
      </div>`;

    const services = [
      { nav: 'astrologers', icon: SVG.users, ta: 'ஜோதிடர்கள்', en: 'Astrologers', sub: { ta: 'சரிபார்க்கப்பட்டவர்', en: 'Verified' } },
      { nav: 'calendar', icon: renderEventIcon('muhurtham', 22), ta: 'முகூர்த்தம்', en: 'Muhurtham', sub: { ta: 'சுப நாட்கள்', en: 'Auspicious' } },
      { nav: 'calendar', icon: renderEventIcon('pradosham', 22), ta: 'விரதம்', en: 'Vratham', sub: { ta: 'விரத நாட்கள்', en: 'Fasting' } },
      { nav: 'calendar', icon: renderEventIcon('festival', 22), ta: 'பண்டிகைகள்', en: 'Festivals', sub: { ta: 'தமிழ் விழா', en: 'Festivals' } },
      { nav: 'panchangam', icon: SVG.panchangam, ta: 'ஜோதிட சேவைகள்', en: 'Astro Tools', sub: { ta: '12 சேவைகள்', en: '12 Services' } },
      { nav: 'panchangam', icon: SVG.horoscope, ta: 'பிரீமியம்', en: 'Premium', sub: { ta: '₹30 · ₹10 PDF', en: '₹30 · ₹10 PDF' } },
    ];

    const servicesSection = `
      <div>
        <div class="section-head">
          <h2 class="section-title">${state.lang === 'ta' ? 'முக்கிய சேவைகள்' : 'Mithra Services'}</h2>
          <span class="section-sub">${state.lang === 'ta' ? '6 முக்கிய பிரிவுகள்' : '6 Core Modules'}</span>
        </div>
        <div class="services-grid-6">
          ${services
            .map(
              (s) => `
            <button type="button" class="service-tile-btn" data-nav="${s.nav}">
              <div class="service-emblem">${s.icon}</div>
              <div class="service-tile-name">${state.lang === 'ta' ? s.ta : s.en}</div>
              <div class="service-tile-sub">${t(s.sub)}</div>
            </button>`
            )
            .join('')}
        </div>
      </div>`;

    const bottomCards = `
      <div class="home-bottom-2col">
        <div class="festival-editorial-card">
          <div style="min-width:0;">
            <span class="sample-pill on-dark">${state.lang === 'ta' ? 'வரவிருக்கும் திருநாள்' : 'Upcoming Festival'}</span>
            <h3 class="font-serif" style="color:#FFFFFF;font-size:17px;margin-top:8px;">
              ${state.lang === 'ta' ? 'தைப்பூசம் · 22 ஜனவரி 2027' : 'Thai Poosam · 22 Jan 2027'}
            </h3>
            <p style="font-size:12.5px;color:#DCE8E2;margin-top:4px;">
              ${state.lang === 'ta' ? 'தை மாத பௌர்ணமி மற்றும் பூச நட்சத்திர சுப வழிபாட்டு நாள்.' : 'Sacred full moon observance of Thai month aligned with Poosam star.'}
            </p>
          </div>
          <div style="flex-shrink:0;">${SVG.brassDeepam}</div>
        </div>

        <div class="card card-ornate" style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div style="display:flex;align-items:center;gap:10px;">
              <div class="rasi-circle">♉</div>
              <div>
                <div style="font-size:11px;font-weight:800;color:var(--gold-700);">${state.lang === 'ta' ? 'இன்றைய ராசி பலன் (மாதிரி)' : "Today's Rasi Preview (Sample)"}</div>
                <h3 class="font-serif" style="font-size:16px;color:var(--emerald-800);">${state.lang === 'ta' ? 'ரிஷபம் — உயர்வு' : 'Rishabam — Growth'}</h3>
              </div>
            </div>
            <span class="rasi-word-pill">${state.lang === 'ta' ? 'சுபம்' : 'Favourable'}</span>
          </div>
          <p style="font-size:13px;color:var(--ink-secondary);line-height:1.55;">
            ${state.lang === 'ta' ? 'தொழில் மற்றும் குடும்ப விஷயங்களில் சிறப்பான முன்னேற்றம் காணப்படும். மாலை நேரத்தில் சுப செய்தி உண்டு.' : 'Constructive momentum in career and family plans, with an encouraging afternoon update.'}
          </p>
        </div>
      </div>`;

    return `
      <div class="stack-lg animate-screen ${isWeb ? 'web-layout' : ''}">
        ${isWeb ? `<div class="web-home-grid">${heroCard}${panchangSummary}</div>` : `${heroCard}${panchangSummary}`}
        ${servicesSection}
        ${bottomCards}
      </div>`;
  }

  // --------------------------------------------------------------------------
  // SCREEN 2: MONTHLY TAMIL CALENDAR
  // --------------------------------------------------------------------------
  function renderCalendarScreen(isWeb) {
    const weekdays = state.lang === 'ta'
      ? ['ஞா', 'தி', 'செ', 'பு', 'வி', 'வெ', 'ச']
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    const filters = [
      { key: 'all', ta: 'அனைத்தும்', en: 'All' },
      { key: 'festival', ta: 'பண்டிகைகள்', en: 'Festivals' },
      { key: 'muhurtham', ta: 'முகூர்த்தம்', en: 'Muhurtham' },
      { key: 'vratham', ta: 'விரதம்', en: 'Vratham' },
      { key: 'karinaal', ta: 'கரிநாள்', en: 'Karinaal' },
    ];

    // Jan 2027 starts on Friday (index 5)
    const cells = [];
    for (let i = 0; i < 5; i++) {
      cells.push(`<div class="cal-cell empty"></div>`);
    }

    for (let d = 1; d <= 31; d++) {
      const col = (5 + d - 1) % 7;
      const isSun = col === 0;
      const ev = JAN_2027_EVENTS[d];
      const taLabel =
        d <= 13
          ? (state.lang === 'ta' ? (isWeb ? `மார்கழி ${16 + d}` : `மா ${16 + d}`) : `Mar ${16 + d}`)
          : (state.lang === 'ta' ? `தை ${d - 13}` : `Thai ${d - 13}`);

      const icons = ev ? ev.icons : [];
      const matchesFilter =
        state.calFilter === 'all' ||
        (state.calFilter === 'vratham' && icons.some((k) => ['amavasai', 'pournami', 'ekadashi', 'pradosham', 'sashti'].includes(k))) ||
        icons.includes(state.calFilter);

      const classes = [
        'cal-cell',
        isSun ? 'sun' : '',
        d === 14 ? 'today' : '',
        d === state.calSelectedDate ? 'selected' : '',
        !matchesFilter ? 'dimmed' : '',
      ].filter(Boolean).join(' ');

      cells.push(`
        <button type="button" class="${classes}" data-cal-day="${d}">
          <span class="cal-eng-num tabular-nums">${d}</span>
          <span class="cal-ta-num">${taLabel}</span>
          <div class="cal-icons-row">
            ${icons.slice(0, 2).map((k) => renderEventIcon(k, isWeb ? 14 : 12)).join('')}
          </div>
        </button>`);
    }

    const selEv = JAN_2027_EVENTS[state.calSelectedDate];
    const selTa = selEv
      ? selEv.ta
      : state.calSelectedDate <= 13
        ? `மார்கழி ${16 + state.calSelectedDate}`
        : `தை ${state.calSelectedDate - 13}`;

    const legendItems = [
      ['festival', { ta: 'பண்டிகை', en: 'Festival' }],
      ['muhurtham', { ta: 'சுப முகூர்த்தம்', en: 'Muhurtham' }],
      ['amavasai', { ta: 'அமாவாசை', en: 'Amavasai' }],
      ['pournami', { ta: 'பௌர்ணமி', en: 'Pournami' }],
      ['ekadashi', { ta: 'ஏகாதசி', en: 'Ekadashi' }],
      ['pradosham', { ta: 'பிரதோஷம்', en: 'Pradosham' }],
      ['sashti', { ta: 'சஷ்டி', en: 'Sashti' }],
      ['karinaal', { ta: 'கரிநாள்', en: 'Karinaal' }],
    ];

    return `
      <div class="stack animate-screen ${isWeb ? 'web-layout' : ''}">
        <div class="cal-header-banner">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span class="cal-tamil-span">${state.lang === 'ta' ? 'மார்கழி – தை · விசுவாவசு வருடம்' : 'Margazhi – Thai · Visuvavasu Year'}</span>
            <span class="sample-pill on-dark">${state.lang === 'ta' ? 'மாதிரி காலண்டர்' : 'SAMPLE CALENDAR'}</span>
          </div>
          <div class="cal-month-nav">
            <button type="button" class="stepper-btn" data-toast="${state.lang === 'ta' ? 'டிசம்பர் 2026 முன்னோட்டம் (மாதிரி)' : 'Previous Month Preview (Sample)'}">${SVG.chevronLeft}</button>
            <div style="text-align:center;">
              <h1 class="cal-month-title">${state.lang === 'ta' ? 'ஜனவரி 2027' : 'January 2027'}</h1>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <button type="button" class="btn-primary-gold" data-cal-day="14" style="min-height:32px;padding:4px 10px;font-size:11px;">
                ${state.lang === 'ta' ? 'இன்று' : 'Today'}
              </button>
              <button type="button" class="stepper-btn" data-toast="${state.lang === 'ta' ? 'பிப்ரவரி 2027 முன்னோட்டம் (மாதிரி)' : 'Next Month Preview (Sample)'}">${SVG.chevronRight}</button>
            </div>
          </div>
        </div>

        <div class="filter-chip-row">
          ${filters
            .map(
              (f) => `
            <button type="button" class="filter-chip ${state.calFilter === f.key ? 'active' : ''}" data-cal-filter="${f.key}">
              ${state.lang === 'ta' ? f.ta : f.en}
            </button>`
            )
            .join('')}
        </div>

        <div class="calendar-grid-card">
          <div class="cal-weekdays">
            ${weekdays.map((w, idx) => `<div class="cal-wd ${idx === 0 ? 'sun' : ''}">${w}</div>`).join('')}
          </div>
          <div class="cal-days-grid">
            ${cells.join('')}
          </div>
          <div class="cal-legend-grid">
            ${legendItems
              .map(([k, lbl]) => `<span class="legend-item">${renderEventIcon(k, 14)} ${t(lbl)}</span>`)
              .join('')}
          </div>
        </div>

        <div class="cal-selected-detail">
          <div>
            <div style="font-size:11.5px;font-weight:800;color:var(--gold-700);">
              ${state.lang === 'ta' ? 'தேர்ந்தெடுத்த நாள் விவரம்' : 'Selected Date Details'}
            </div>
            <h3 class="font-serif" style="font-size:17px;color:var(--emerald-800);margin-top:2px;">
              ${state.calSelectedDate} ${state.lang === 'ta' ? 'ஜனவரி 2027' : 'Jan 2027'} · ${selTa}
            </h3>
            <p style="font-size:13px;color:var(--ink-secondary);margin-top:3px;">
              ${selEv ? t(selEv.label) : state.lang === 'ta' ? 'வழக்கமான தினசரி தமிழ் பஞ்சாங்கம் & நல்ல நேரம்.' : 'Regular Tamil daily Panchangam & auspicious timings.'}
            </p>
          </div>
          <button type="button" class="btn-primary-gold" data-nav="panchangam">
            ${state.lang === 'ta' ? 'முழு பஞ்சாங்கம் காண்க →' : 'Open Daily Panchangam →'}
          </button>
        </div>
      </div>`;
  }

  // --------------------------------------------------------------------------
  // SCREEN 3: DAILY PANCHANGAM + GOCHARA + 12 RASI PALAN
  // --------------------------------------------------------------------------
  function renderPanchangamScreen(isWeb) {
    const day = SAMPLE_DAYS[state.selectedDayIdx];
    const housesOrder = [12, 1, 2, 3, 11, 'CENTER', 4, 10, 5, 9, 8, 7, 6];
    const rasiNamesMap = {
      1: { ta: 'மேஷம்', en: 'Mesham' }, 2: { ta: 'ரிஷபம்', en: 'Rishabam' }, 3: { ta: 'மிதுனம்', en: 'Mithunam' },
      4: { ta: 'கடகம்', en: 'Kadagam' }, 5: { ta: 'சிம்மம்', en: 'Simmam' }, 6: { ta: 'கன்னி', en: 'Kanni' },
      7: { ta: 'துலாம்', en: 'Thulam' }, 8: { ta: 'விருச்சிகம்', en: 'Viruchigam' }, 9: { ta: 'தனுசு', en: 'Dhanusu' },
      10: { ta: 'மகரம்', en: 'Magaram' }, 11: { ta: 'கும்பம்', en: 'Kumbam' }, 12: { ta: 'மீனம்', en: 'Meenam' },
    };

    const renderHouse = (code) => {
      const planets = SAMPLE_GOCHARA[code] || [];
      return `
        <div class="chart-house">
          <div class="chart-house-name">${t(rasiNamesMap[code])}</div>
          <div class="chart-planets">
            ${planets.map((p) => `<span class="planet-pill ${p.cls || ''}">${t(p)}</span>`).join('')}
          </div>
        </div>`;
    };

    return `
      <div class="stack animate-screen ${isWeb ? 'web-layout' : ''}">
        <div class="panchang-hero">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:8px;">
              <button type="button" class="stepper-btn" data-nav="calendar" aria-label="Back to Calendar">${SVG.back}</button>
              <div>
                <div style="font-size:11px;font-weight:700;color:var(--gold-300);">${t(day.tamilYear)} · ${state.lang === 'ta' ? 'திருக்கணிதம் (மாதிரி)' : 'Thirukanitham (Sample)'}</div>
                <h1 class="font-serif" style="font-size:21px;color:#FFFFFF;">${t(day.tamilDate)} — ${t(day.engDate)}</h1>
              </div>
            </div>
            <div class="day-stepper">
              <button type="button" class="stepper-btn" data-action="prev-day">${SVG.chevronLeft}</button>
              <button type="button" class="stepper-btn" data-action="next-day">${SVG.chevronRight}</button>
            </div>
          </div>

          <div style="margin-top:10px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;font-size:12px;color:#E2EEE8;">
            <span style="display:inline-flex;align-items:center;gap:5px;">${SVG.pin} ${state.lang === 'ta' ? 'பொள்ளாச்சி, தமிழ்நாடு' : 'Pollachi, Tamil Nadu'} · ${t(day.weekday)}</span>
            <button type="button" class="header-icon-btn" style="width:auto;padding:0 10px;gap:5px;" data-toast="${state.lang === 'ta' ? 'பஞ்சாங்க விவரம் பகிர்விற்கு நகலெடுக்கப்பட்டது (மாதிரி)' : 'Panchangam summary copied (Sample Demo)'}">
              ${SVG.share} <span>${state.lang === 'ta' ? 'பகிர்' : 'Share'}</span>
            </button>
          </div>
        </div>

        <div class="card">
          <div class="section-head">
            <h2 class="section-title">${state.lang === 'ta' ? 'சூரிய & சந்திர உதய அஸ்தமனம்' : 'Sun & Moon Horizon'}</h2>
            <span class="sample-pill">${state.lang === 'ta' ? 'மாதிரி தரவு' : 'SAMPLE'}</span>
          </div>
          ${renderSolarArc(day)}
        </div>

        <div class="card">
          <div class="section-head">
            <h2 class="section-title">${state.lang === 'ta' ? 'பஞ்ச அங்கங்கள் (5 முக்கிய கூறுகள்)' : 'Core Pancha Angas'}</h2>
          </div>
          <div class="panchang-anga-grid">
            <div class="anga-item"><div class="anga-key">${state.lang === 'ta' ? 'திதி' : 'Tithi'}</div><div class="anga-val">${t(day.tithi)}</div></div>
            <div class="anga-item"><div class="anga-key">${state.lang === 'ta' ? 'நட்சத்திரம்' : 'Nakshatra'}</div><div class="anga-val">${t(day.nakshatra)}</div></div>
            <div class="anga-item"><div class="anga-key">${state.lang === 'ta' ? 'யோகம்' : 'Yogam'}</div><div class="anga-val">${t(day.yoga)}</div></div>
            <div class="anga-item"><div class="anga-key">${state.lang === 'ta' ? 'கரணம்' : 'Karanam'}</div><div class="anga-val">${t(day.karana)}</div></div>
            <div class="anga-item"><div class="anga-key">${state.lang === 'ta' ? 'பக்ஷம்' : 'Paksha'}</div><div class="anga-val">${t(day.paksha)}</div></div>
            <div class="anga-item"><div class="anga-key">${state.lang === 'ta' ? 'சந்திராஷ்டமம்' : 'Chandrashtamam'}</div><div class="anga-val">${t(day.chandrashtamam)}</div></div>
          </div>
        </div>

        <div class="card">
          <div class="section-head">
            <h2 class="section-title">${state.lang === 'ta' ? 'சுப & அசுப நேரங்கள்' : 'Auspicious & Inauspicious Timings'}</h2>
          </div>
          <div class="timing-tiles-2col">
            <div class="timing-tile subha"><div class="timing-tile-label">${state.lang === 'ta' ? 'நல்ல நேரம்' : 'Nalla Neram'}</div><div class="timing-tile-val tabular-nums">${day.nallaNeram}</div></div>
            <div class="timing-tile subha"><div class="timing-tile-label">${state.lang === 'ta' ? 'கௌரி நல்ல நேரம்' : 'Gowri Nalla Neram'}</div><div class="timing-tile-val tabular-nums">${day.gowriNalla}</div></div>
            <div class="timing-tile rahu"><div class="timing-tile-label">${state.lang === 'ta' ? 'ராகு காலம்' : 'Rahu Kalam'}</div><div class="timing-tile-val tabular-nums">${day.rahuKalam}</div></div>
            <div class="timing-tile rahu"><div class="timing-tile-label">${state.lang === 'ta' ? 'எமகண்டம் · குளிகை' : 'Yamagandam · Gulikai'}</div><div class="timing-tile-val tabular-nums">${day.yamagandam} · ${day.gulikai}</div></div>
          </div>
        </div>

        <!-- South Indian 12-House Daily Gochara Chart -->
        <div class="card card-ornate">
          <div class="section-head">
            <h2 class="section-title">${state.lang === 'ta' ? 'இன்றைய கிரக கோச்சாரம்' : "Today's Planetary Gochara"}</h2>
            <span class="sample-pill">${state.lang === 'ta' ? 'மாதிரி கட்டம்' : 'SAMPLE CHART'}</span>
          </div>
          <div class="south-chart-grid">
            ${housesOrder
              .map((h) =>
                h === 'CENTER'
                  ? `<div class="chart-center">
                      <div class="chart-center-title">${state.lang === 'ta' ? 'கோச்சார ராசி' : 'Gochara Chart'}</div>
                      <div class="chart-center-date tabular-nums">${t(day.tamilDate)}</div>
                      <div style="font-size:10.5px;color:#DCE8E2;margin-top:2px;">${t(day.engDate)}</div>
                    </div>`
                  : renderHouse(h)
              )
              .join('')}
          </div>
        </div>

        <!-- Expandable Daily 12 Rasi Palan -->
        <div class="card">
          <div class="section-head">
            <h2 class="section-title">${state.lang === 'ta' ? 'இன்றைய 12 ராசி பலன்கள்' : "Today's 12 Rasi Palan"}</h2>
            <span class="section-sub">${state.lang === 'ta' ? 'விரிவாக்கத் தட்டவும்' : 'Tap to expand'}</span>
          </div>
          <div class="rasi-grid">
            ${RASI_LIST.map((r, i) => {
              const exp = state.expandedRasi === i;
              return `
                <button type="button" class="rasi-item-btn ${exp ? 'expanded' : ''}" data-rasi-idx="${i}">
                  <div class="rasi-item-head">
                    <div class="rasi-item-left">
                      <span class="rasi-circle">${r.sym}</span>
                      <span class="rasi-name">${state.lang === 'ta' ? r.ta : r.en}</span>
                    </div>
                    <span class="rasi-word-pill">${t(r.word)}</span>
                  </div>
                  <div class="rasi-short-line">${t(r.line)}</div>
                  ${exp ? `<div class="rasi-expanded-body">${t(r.detail)}</div>` : ''}
                </button>`;
            }).join('')}
          </div>
        </div>
      </div>`;
  }

  // --------------------------------------------------------------------------
  // SCREEN 4: ASTROLOGER LISTING CARDS
  // --------------------------------------------------------------------------
  function renderAstrologersScreen(isWeb) {
    const districts = Array.from(new Set(SAMPLE_ASTROLOGERS.map((a) => a.district)));
    const scopedForCities = SAMPLE_ASTROLOGERS.filter(
      (a) => state.astDistrict === 'all' || a.district === state.astDistrict
    );
    const cities = Array.from(new Set(scopedForCities.map((a) => a.city)));

    const filtered = SAMPLE_ASTROLOGERS.filter(
      (a) =>
        (state.astDistrict === 'all' || a.district === state.astDistrict) &&
        (state.astCity === 'all' || a.city === state.astCity)
    );

    const placeTa = (val) => {
      const m = { Coimbatore: 'கோயம்புத்தூர்', Pollachi: 'பொள்ளாச்சி', Chennai: 'சென்னை', Mylapore: 'மயிலாப்பூர்', Madurai: 'மதுரை' };
      return state.lang === 'ta' ? m[val] || val : val;
    };

    return `
      <div class="stack animate-screen ${isWeb ? 'web-layout' : ''}" style="${isWeb ? 'max-width:920px;margin:0 auto;' : ''}">
        <!-- Deep Emerald Temple Header -->
        <div class="hero-temple-card">
          <img src="./assets/hero-temple-dawn.jpg" alt="South Indian Temple Architecture" class="hero-temple-bg" style="opacity:0.42;" />
          <div class="hero-temple-scrim" style="background:linear-gradient(96deg, rgba(6,30,22,0.95) 0%, rgba(15,61,46,0.88) 60%, rgba(15,61,46,0.62) 100%);"></div>
          <div class="hero-temple-content" style="padding:16px 18px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
              <div style="display:flex;align-items:center;gap:10px;">
                <button type="button" class="stepper-btn" data-nav="home" aria-label="Back to Home">${SVG.back}</button>
                ${isWeb ? SVG.brandEmblem(40) : ''}
                <div>
                  <div style="font-size:11px;font-weight:700;color:var(--gold-300);">
                    ${state.lang === 'ta' ? 'மித்ரா தமிழ் காலண்டர் · சரிபார்க்கப்பட்ட பட்டியல்' : 'Mithra Tamil Calendar · Verified Directory'}
                  </div>
                  <h1 class="font-serif" style="font-size:22px;color:#FFFFFF;margin-top:2px;">
                    ${state.lang === 'ta' ? 'ஜோதிடர்கள்' : 'Astrologers'}
                  </h1>
                </div>
              </div>
              <span class="sample-pill on-dark">${state.lang === 'ta' ? 'மாதிரி தரவு (Sample)' : 'SAMPLE PROFILES'}</span>
            </div>
          </div>
        </div>

        <!-- Two Cream & Antique Gold Dropdown Filters -->
        <div class="ast-filters-grid">
          <div>
            <label class="ast-filter-label">${state.lang === 'ta' ? 'மாவட்டம்' : 'District'}</label>
            <div class="ast-select-wrap">
              <span class="ast-select-icon-left">${SVG.pin}</span>
              <select class="ast-select" data-ast-filter="district">
                <option value="all">${state.lang === 'ta' ? 'அனைத்து மாவட்டங்கள்' : 'All Districts'}</option>
                ${districts
                  .map((d) => `<option value="${d}" ${state.astDistrict === d ? 'selected' : ''}>${placeTa(d)}</option>`)
                  .join('')}
              </select>
              <span class="ast-select-icon-right">${SVG.chevronDown}</span>
            </div>
          </div>

          <div>
            <label class="ast-filter-label">${state.lang === 'ta' ? 'நகரம்' : 'City'}</label>
            <div class="ast-select-wrap">
              <span class="ast-select-icon-left">${SVG.pin}</span>
              <select class="ast-select" data-ast-filter="city">
                <option value="all">${state.lang === 'ta' ? 'அனைத்து நகரங்கள்' : 'All Cities'}</option>
                ${cities
                  .map((c) => `<option value="${c}" ${state.astCity === c ? 'selected' : ''}>${placeTa(c)}</option>`)
                  .join('')}
              </select>
              <span class="ast-select-icon-right">${SVG.chevronDown}</span>
            </div>
          </div>
        </div>

        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;padding:0 2px;font-size:12px;">
          <strong style="color:var(--emerald-800);">
            ${state.lang === 'ta' ? `${filtered.length} சரிபார்க்கப்பட்ட மாதிரி ஜோதிடர்கள்` : `${filtered.length} Verified Sample Astrologers`}
          </strong>
          ${
            state.astDistrict !== 'all' || state.astCity !== 'all'
              ? `<button type="button" class="filter-chip" data-ast-reset="1" style="padding:4px 10px;font-size:11px;">${state.lang === 'ta' ? 'வடிகட்டி நீக்கு' : 'Reset'}</button>`
              : `<span style="color:var(--ink-muted);font-size:11px;">${state.lang === 'ta' ? 'வடிவமைப்பு மாதிரி · உண்மையான நபர்கள் அல்ல' : 'Design placeholders — not real individuals'}</span>`
          }
        </div>

        <!-- Horizontal 3-Section Astrologer Profile Cards -->
        <div class="stack">
          ${filtered
            .map(
              (ast) => `
            <article class="ast-card ${ast.featured ? 'featured' : ''}">
              ${ast.featured ? '<div class="ast-top-bar"></div>' : ''}
              <div class="ast-card-inner">
                <!-- Left: Profile Photo Placeholder + Green Verified Badge -->
                <div class="ast-photo-col">
                  <div class="ast-photo-wrap">
                    <div class="ast-photo-box">
                      ${SVG.astrologerPlaceholder(ast.initials, ast.accent)}
                    </div>
                    ${
                      ast.verified
                        ? `<span class="ast-verified-badge">${SVG.verified} ${state.lang === 'ta' ? 'சரிபார்ப்பு' : 'Verified'}</span>`
                        : ''
                    }
                  </div>
                </div>

                <!-- Middle: Profile Details -->
                <div class="ast-info-col">
                  <h2 class="ast-name">${t(ast.name)}</h2>
                  <div class="ast-designation">${t(ast.designation)}</div>
                  <div class="ast-meta-list">
                    <div class="ast-meta-row">
                      ${SVG.award}
                      <span><strong>${state.lang === 'ta' ? 'அனுபவம்:' : 'Experience:'}</strong> ${ast.experience} ${state.lang === 'ta' ? 'வருடங்கள்' : 'Years'}</span>
                    </div>
                    <div class="ast-meta-row">
                      ${SVG.pin}
                      <span><strong>${state.lang === 'ta' ? 'இடம்:' : 'Location:'}</strong> ${state.lang === 'ta' ? `${ast.cityTa}, ${ast.districtTa}` : `${ast.city}, ${ast.district}`}</span>
                    </div>
                    <div class="ast-meta-row">
                      ${SVG.globe}
                      <span>${ast.languages}</span>
                    </div>
                    <div class="ast-meta-row">
                      ${SVG.sparkles}
                      <span><strong>${state.lang === 'ta' ? 'சேவைகள்:' : 'Services:'}</strong> ${t(ast.services)}</span>
                    </div>
                  </div>
                </div>

                <!-- Right: Two Stacked Vertical Contact Buttons (WhatsApp & Call) -->
                <div class="ast-actions-col">
                  <button type="button" class="btn-whatsapp" data-toast="${state.lang === 'ta' ? `WhatsApp மாதிரி பொத்தான் — ${ast.name.ta}` : `WhatsApp Demo Action — ${ast.name.en}`}">
                    ${SVG.whatsapp}
                    <span>WhatsApp</span>
                  </button>
                  <button type="button" class="btn-call" data-toast="${state.lang === 'ta' ? `அழைக்க மாதிரி பொத்தான் — ${ast.name.ta}` : `Call Demo Action — ${ast.name.en}`}">
                    ${SVG.phone}
                    <span>${state.lang === 'ta' ? 'அழைக்க' : 'Call'}</span>
                  </button>
                </div>
              </div>
            </article>`
            )
            .join('')}
        </div>
      </div>`;
  }

  // --------------------------------------------------------------------------
  // CHROME & RENDER ORCHESTRATOR
  // --------------------------------------------------------------------------
  function renderScreenMarkup(isWeb) {
    if (state.screen === 'home') return renderHomeScreen(isWeb);
    if (state.screen === 'calendar') return renderCalendarScreen(isWeb);
    if (state.screen === 'panchangam') return renderPanchangamScreen(isWeb);
    return renderAstrologersScreen(isWeb);
  }

  function renderMobileChrome() {
    document.getElementById('mobile-app-bar').innerHTML = `
      <div class="brand-lockup">
        ${SVG.brandEmblem(34)}
        <div class="brand-text-wrap">
          <div class="brand-name-en">Mithra Tamil Calendar</div>
          <div class="brand-name-ta">மித்ரா தமிழ் காலண்டர்</div>
        </div>
      </div>
      <div class="icon-action-group">
        <button type="button" class="header-icon-btn" data-toast="${state.lang === 'ta' ? 'இடம்: பொள்ளாச்சி, தமிழ்நாடு' : 'Location: Pollachi, Tamil Nadu'}" aria-label="Location">${SVG.pin}</button>
        <button type="button" class="header-icon-btn" data-action="toggle-lang" aria-label="Language">${state.lang === 'ta' ? 'EN' : 'த'}</button>
        <button type="button" class="header-icon-btn" data-toast="${state.lang === 'ta' ? 'புதிய அறிவிப்புகள் இல்லை (மாதிரி)' : 'No new notifications (Sample)'}" aria-label="Notifications">${SVG.bell}</button>
      </div>`;

    const navItems = [
      { id: 'home', icon: SVG.home, ta: 'முகப்பு', en: 'Home' },
      { id: 'calendar', icon: SVG.calendar, ta: 'காலண்டர்', en: 'Calendar' },
      { id: 'panchangam', icon: SVG.panchangam, ta: 'பஞ்சாங்கம்', en: 'Panchangam' },
      { id: 'panchangam', match: 'rasi', icon: SVG.horoscope, ta: 'ராசிபலன்', en: 'Rasi Palan' },
      { id: 'astrologers', icon: SVG.more, ta: 'மேலும்', en: 'More' },
    ];

    document.getElementById('mobile-bottom-nav').innerHTML = navItems
      .map((item) => {
        const active = !item.match && state.screen === item.id;
        return `
          <button type="button" class="bottom-nav-item ${active ? 'active' : ''}" data-nav="${item.id}">
            ${item.icon}
            <span>${state.lang === 'ta' ? item.ta : item.en}</span>
          </button>`;
      })
      .join('');
  }

  function renderWebChrome() {
    const urlMap = {
      home: 'https://mithratamilcalendar.in/',
      calendar: 'https://mithratamilcalendar.in/calendar?year=2027&month=1',
      panchangam: 'https://mithratamilcalendar.in/calendar/day/2027-01-14',
      astrologers: 'https://mithratamilcalendar.in/astrologers',
    };
    document.getElementById('browser-url-bar').textContent = urlMap[state.screen];

    const webTabs = [
      { id: 'home', icon: SVG.home, ta: 'முகப்பு', en: 'Home' },
      { id: 'calendar', icon: SVG.calendar, ta: 'காலண்டர்', en: 'Calendar' },
      { id: 'panchangam', icon: SVG.panchangam, ta: 'பஞ்சாங்கம்', en: 'Panchangam' },
      { id: 'astrologers', icon: SVG.users, ta: 'ஜோதிடர்கள்', en: 'Astrologers' },
    ];

    document.getElementById('web-header-root').innerHTML = `
      <div class="brand-lockup">
        ${SVG.brandEmblem(38)}
        <div class="brand-text-wrap">
          <div class="brand-name-en" style="font-size:16px;">Mithra Tamil Calendar</div>
          <div class="brand-name-ta" style="font-size:12px;">மித்ரா தமிழ் காலண்டர்</div>
        </div>
      </div>
      <nav class="web-nav-links">
        ${webTabs
          .map(
            (tb) => `
          <button type="button" class="web-nav-btn ${state.screen === tb.id ? 'active' : ''}" data-nav="${tb.id}">
            ${tb.icon}
            <span>${state.lang === 'ta' ? tb.ta : tb.en}</span>
          </button>`
          )
          .join('')}
      </nav>
      <div class="icon-action-group">
        <button type="button" class="header-icon-btn" style="width:auto;padding:0 10px;gap:5px;" data-toast="${state.lang === 'ta' ? 'இடம்: பொள்ளாச்சி, தமிழ்நாடு' : 'Location: Pollachi, TN'}">
          ${SVG.pin} <span>${state.lang === 'ta' ? 'பொள்ளாச்சி' : 'Pollachi'}</span>
        </button>
        <button type="button" class="header-icon-btn" data-action="toggle-lang">${state.lang === 'ta' ? 'EN' : 'த'}</button>
      </div>`;

    document.getElementById('web-footer-root').innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;">
        ${SVG.brandEmblem(26)}
        <strong style="color:var(--emerald-800);font-family:var(--font-serif);">Mithra Tamil Calendar</strong>
        <span>· Mithra Digital Solutions (Visual Design Demo · Sample Data Only)</span>
      </div>
      <div style="display:flex;gap:14px;font-weight:700;">
        <span>${state.lang === 'ta' ? 'தமிழ் காலண்டர்' : 'Tamil Calendar'}</span>
        <span>${state.lang === 'ta' ? 'பஞ்சாங்கம்' : 'Panchangam'}</span>
        <span>${state.lang === 'ta' ? 'ஜோதிடர்கள்' : 'Astrologers'}</span>
        <span>${state.lang === 'ta' ? 'தனியுரிமைக் கொள்கை' : 'Privacy Policy'}</span>
      </div>`;
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('demo-toast');
    el.textContent = msg;
    el.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('visible'), 2600);
  }

  function renderAll() {
    // Sync stage mode & toolbar active states
    const stage = document.getElementById('demo-stage');
    stage.className = `demo-stage mode-${state.mode}`;

    document.querySelectorAll('.demo-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.screen === state.screen);
    });
    document.querySelectorAll('.demo-mode-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === state.mode);
    });
    document.getElementById('lang-toggle').textContent = state.lang === 'ta' ? 'தமிழ் → EN' : 'EN → தமிழ்';

    renderMobileChrome();
    renderWebChrome();

    document.getElementById('mobile-screen-root').innerHTML = renderScreenMarkup(false);
    document.getElementById('web-screen-root').innerHTML = renderScreenMarkup(true);
  }

  // Event Delegation
  document.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('.demo-tab');
    if (tabBtn) {
      state.screen = tabBtn.dataset.screen;
      renderAll();
      return;
    }
    const modeBtn = e.target.closest('.demo-mode-btn');
    if (modeBtn) {
      state.mode = modeBtn.dataset.mode;
      renderAll();
      return;
    }
    if (e.target.closest('#lang-toggle') || e.target.closest('[data-action="toggle-lang"]')) {
      state.lang = state.lang === 'ta' ? 'en' : 'ta';
      renderAll();
      return;
    }
    const navBtn = e.target.closest('[data-nav]');
    if (navBtn) {
      state.screen = navBtn.dataset.nav;
      renderAll();
      return;
    }
    const prevBtn = e.target.closest('[data-action="prev-day"]');
    if (prevBtn) {
      state.selectedDayIdx = (state.selectedDayIdx - 1 + SAMPLE_DAYS.length) % SAMPLE_DAYS.length;
      renderAll();
      return;
    }
    const nextBtn = e.target.closest('[data-action="next-day"]');
    if (nextBtn) {
      state.selectedDayIdx = (state.selectedDayIdx + 1) % SAMPLE_DAYS.length;
      renderAll();
      return;
    }
    const calDayBtn = e.target.closest('[data-cal-day]');
    if (calDayBtn) {
      state.calSelectedDate = Number(calDayBtn.dataset.calDay);
      renderAll();
      return;
    }
    const calFilterBtn = e.target.closest('[data-cal-filter]');
    if (calFilterBtn) {
      state.calFilter = calFilterBtn.dataset.calFilter;
      renderAll();
      return;
    }
    const rasiBtn = e.target.closest('[data-rasi-idx]');
    if (rasiBtn) {
      const idx = Number(rasiBtn.dataset.rasiIdx);
      state.expandedRasi = state.expandedRasi === idx ? -1 : idx;
      renderAll();
      return;
    }
    if (e.target.closest('[data-ast-reset]')) {
      state.astDistrict = 'all';
      state.astCity = 'all';
      renderAll();
      return;
    }
    const toastBtn = e.target.closest('[data-toast]');
    if (toastBtn) {
      showToast(toastBtn.dataset.toast);
    }
  });

  document.addEventListener('change', (e) => {
    const sel = e.target.closest('[data-ast-filter]');
    if (!sel) return;
    if (sel.dataset.astFilter === 'district') {
      state.astDistrict = sel.value;
      state.astCity = 'all';
    } else if (sel.dataset.astFilter === 'city') {
      state.astCity = sel.value;
    }
    renderAll();
  });

  renderAll();
})();
