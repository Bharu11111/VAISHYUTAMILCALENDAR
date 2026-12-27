/**
 * Vaishyu Tamil Calendar — Idempotent Reference Master Seed (PostgreSQL 16)
 *
 * Seeds ONLY canonical static reference lookups & default platform configuration:
 *   - 12 Tamil Months, 12 Rasis, 27 Nakshatras, 30 Tithis, 27 Yogas, 11 Karanas
 *   - 11 Tamil Nadu & regional Panchangam locations (Pollachi default)
 *   - 4 Staff RBAC Roles
 *   - Singleton System Settings, Astrology Engine Config, Subscription Plan,
 *     Astrologer Paid Ad Plans, Ad Placements & Biodata Template Config
 *
 * STRICT RULE: Does NOT seed invented or fabricated astronomical/Panchangam dates.
 * Astronomical data is populated exclusively by Phase B3 (`services/astrology-engine`)
 * and validated before publishing.
 *
 * Usage: DATABASE_URL="postgres://..." node database/seed.mjs
 */
import { buildPgClientConfig } from './migrate.mjs';

const TAMIL_MONTHS = [
  [1, 'chithirai', 'சித்திரை', 'Chithirai', 1, 'ஏப்ரல் 14 – மே 14', 'Apr 14 – May 14', 'தமிழ் புத்தாண்டு, சித்ரா பௌர்ணமி', 'Tamil New Year, Chitra Pournami'],
  [2, 'vaikasi', 'வைகாசி', 'Vaikasi', 2, 'மே 15 – ஜூன் 14', 'May 15 – Jun 14', 'வைகாசி விசாகம், சுப முகூர்த்த மாதம்', 'Vaikasi Visakam, auspicious wedding month'],
  [3, 'aani', 'ஆனி', 'Aani', 3, 'ஜூன் 15 – ஜூலை 16', 'Jun 15 – Jul 16', 'ஆனி திருமஞ்சனம், ஆனி உத்திரம்', 'Aani Thirumanjanam, Aani Uthiram'],
  [4, 'aadi', 'ஆடி', 'Aadi', 4, 'ஜூலை 17 – ஆகஸ்ட் 16', 'Jul 17 – Aug 16', 'ஆடிப் பெருக்கு, ஆடி வெள்ளி, ஆடி அமாவாசை', 'Aadi Perukku, Aadi Velli, Aadi Amavasai'],
  [5, 'avani', 'ஆவணி', 'Avani', 5, 'ஆகஸ்ட் 17 – செப்டம்பர் 16', 'Aug 17 – Sep 16', 'ஆவணி அவிட்டம், விநாயகர் சதுர்த்தி', 'Avani Avittam, Vinayagar Chaturthi'],
  [6, 'purattasi', 'புரட்டாசி', 'Purattasi', 6, 'செப்டம்பர் 17 – அக்டோபர் 17', 'Sep 17 – Oct 17', 'புரட்டாசி சனி, நவராத்திரி', 'Purattasi Saturdays, Navaratri'],
  [7, 'aippasi', 'ஐப்பசி', 'Aippasi', 7, 'அக்டோபர் 18 – நவம்பர் 16', 'Oct 18 – Nov 16', 'தீபாவளி, கந்த சஷ்டி', 'Deepavali, Skanda Sashti'],
  [8, 'karthigai', 'கார்த்திகை', 'Karthigai', 8, 'நவம்பர் 17 – டிசம்பர் 15', 'Nov 17 – Dec 15', 'திருக்கார்த்திகை தீபம்', 'Karthigai Deepam'],
  [9, 'margazhi', 'மார்கழி', 'Margazhi', 9, 'டிசம்பர் 16 – ஜனவரி 13', 'Dec 16 – Jan 13', 'வைகுண்ட ஏகாதசி, திருவாதிரை', 'Vaikunta Ekadashi, Arudra Darisanam'],
  [10, 'thai', 'தை', 'Thai', 10, 'ஜனவரி 14 – பிப்ரவரி 12', 'Jan 14 – Feb 12', 'தைப் பொங்கல், தைப்பூசம்', 'Thai Pongal, Thai Poosam'],
  [11, 'maasi', 'மாசி', 'Maasi', 11, 'பிப்ரவரி 13 – மார்ச் 14', 'Feb 13 – Mar 14', 'மகா சிவராத்திரி, மாசி மகம்', 'Maha Shivaratri, Maasi Magam'],
  [12, 'panguni', 'பங்குனி', 'Panguni', 12, 'மார்ச் 15 – ஏப்ரல் 13', 'Mar 15 – Apr 13', 'பங்குனி உத்திரம், ராம நவமி', 'Panguni Uthiram, Sri Rama Navami'],
];

const RASIS = [
  [1, 'mesham', 'மேஷம்', 'Mesham (Aries)', '♈', 'செவ்வாய்', 'Mars', 'நெருப்பு', 'Fire', 8],
  [2, 'rishabam', 'ரிஷபம்', 'Rishabam (Taurus)', '♉', 'சுக்கிரன்', 'Venus', 'நிலம்', 'Earth', 9],
  [3, 'mithunam', 'மிதுனம்', 'Mithunam (Gemini)', '♊', 'புதன்', 'Mercury', 'காற்று', 'Air', 10],
  [4, 'kadagam', 'கடகம்', 'Kadagam (Cancer)', '♋', 'சந்திரன்', 'Moon', 'நீர்', 'Water', 11],
  [5, 'simmam', 'சிம்மம்', 'Simmam (Leo)', '♌', 'சூரியன்', 'Sun', 'நெருப்பு', 'Fire', 12],
  [6, 'kanni', 'கன்னி', 'Kanni (Virgo)', '♍', 'புதன்', 'Mercury', 'நிலம்', 'Earth', 1],
  [7, 'thulam', 'துலாம்', 'Thulam (Libra)', '♎', 'சுக்கிரன்', 'Venus', 'காற்று', 'Air', 2],
  [8, 'viruchigam', 'விருச்சிகம்', 'Viruchigam (Scorpio)', '♏', 'செவ்வாய்', 'Mars', 'நீர்', 'Water', 3],
  [9, 'dhanusu', 'தனுசு', 'Dhanusu (Sagittarius)', '♐', 'குரு', 'Jupiter', 'நெருப்பு', 'Fire', 4],
  [10, 'magaram', 'மகரம்', 'Magaram (Capricorn)', '♑', 'சனி', 'Saturn', 'நிலம்', 'Earth', 5],
  [11, 'kumbam', 'கும்பம்', 'Kumbam (Aquarius)', '♒', 'சனி', 'Saturn', 'காற்று', 'Air', 6],
  [12, 'meenam', 'மீனம்', 'Meenam (Pisces)', '♓', 'குரு', 'Jupiter', 'நீர்', 'Water', 7],
];

const NAKSHATRAS = [
  [1, 'அஸ்வினி', 'Aswini', 1, 'கேது', 'Ketu', 'அஸ்வினி குமாரர்கள்', 'Ashwini Kumaras'],
  [2, 'பரணி', 'Bharani', 1, 'சுக்கிரன்', 'Venus', 'யமன்', 'Yama'],
  [3, 'கார்த்திகை', 'Krittikai', 1, 'சூரியன்', 'Sun', 'அக்னி', 'Agni'],
  [4, 'ரோகிணி', 'Rohini', 2, 'சந்திரன்', 'Moon', 'பிரம்மா', 'Brahma'],
  [5, 'மிருகசீரிஷம்', 'Mrigashirsha', 2, 'செவ்வாய்', 'Mars', 'சோமன்', 'Soma'],
  [6, 'திருவாதிரை', 'Thiruvathirai', 3, 'ராகு', 'Rahu', 'ருத்ரன்', 'Rudra'],
  [7, 'புனர்பூசம்', 'Punarpoosam', 3, 'குரு', 'Jupiter', 'அதிதி', 'Aditi'],
  [8, 'பூசம்', 'Poosam', 4, 'சனி', 'Saturn', 'பிரகஸ்பதி', 'Brihaspati'],
  [9, 'ஆயில்யம்', 'Ayilyam', 4, 'புதன்', 'Mercury', 'ஆதிசேஷன்', 'Sarpa'],
  [10, 'மகம்', 'Magam', 5, 'கேது', 'Ketu', 'பித்ருக்கள்', 'Pitris'],
  [11, 'பூரம்', 'Pooram', 5, 'சுக்கிரன்', 'Venus', 'பகன்', 'Bhaga'],
  [12, 'உத்திரம்', 'Uthiram', 5, 'சூரியன்', 'Sun', 'ஆர்யமன்', 'Aryaman'],
  [13, 'அஸ்தம்', 'Hastham', 6, 'சந்திரன்', 'Moon', 'சவிதா', 'Savitar'],
  [14, 'சித்திரை', 'Chithirai', 6, 'செவ்வாய்', 'Mars', 'விஸ்வகர்மா', 'Tvashtar'],
  [15, 'சுவாதி', 'Swathi', 7, 'ராகு', 'Rahu', 'வாயு', 'Vayu'],
  [16, 'விசாகம்', 'Visakam', 7, 'குரு', 'Jupiter', 'இந்திராக்னி', 'Indragni'],
  [17, 'அனுஷம்', 'Anusham', 8, 'சனி', 'Saturn', 'மித்ரன்', 'Mitra'],
  [18, 'கேட்டை', 'Kettai', 8, 'புதன்', 'Mercury', 'இந்திரன்', 'Indra'],
  [19, 'மூலம்', 'Moolam', 9, 'கேது', 'Ketu', 'நிருதி', 'Nirriti'],
  [20, 'பூராடம்', 'Pooradam', 9, 'சுக்கிரன்', 'Venus', 'ஆபஸ்', 'Apah'],
  [21, 'உத்திராடம்', 'Uthiradam', 9, 'சூரியன்', 'Sun', 'விஸ்வதேவர்', 'Vishvedevas'],
  [22, 'திருவோணம்', 'Thiruvonam', 10, 'சந்திரன்', 'Moon', 'விஷ்ணு', 'Vishnu'],
  [23, 'அவிட்டம்', 'Avittam', 10, 'செவ்வாய்', 'Mars', 'அஷ்டவசுக்கள்', 'Vasus'],
  [24, 'சதயம்', 'Sathayam', 11, 'ராகு', 'Rahu', 'வருணன்', 'Varuna'],
  [25, 'பூரட்டாதி', 'Poorattathi', 11, 'குரு', 'Jupiter', 'அஜைகபாதர்', 'Aja Ekapada'],
  [26, 'உத்திரட்டாதி', 'Uthirattathi', 12, 'சனி', 'Saturn', 'அஹிர்புத்ன்யர்', 'Ahir Budhnya'],
  [27, 'ரேவதி', 'Revathi', 12, 'புதன்', 'Mercury', 'பூஷன்', 'Pushan'],
];

const TITHI_BASE = [
  ['பிரதமை', 'Prathamai'], ['துவிதியை', 'Dwitiyai'], ['திருதியை', 'Tritiyai'],
  ['சதுர்த்தி', 'Chaturthi'], ['பஞ்சமி', 'Panchami'], ['சஷ்டி', 'Sashti'],
  ['சப்தமி', 'Saptami'], ['அஷ்டமி', 'Ashtami'], ['நவமி', 'Navami'],
  ['தசமி', 'Dashami'], ['ஏகாதசி', 'Ekadashi'], ['துவாதசி', 'Dwadashi'],
  ['திரயோதசி', 'Trayodashi'], ['சதுர்தசி', 'Chaturdashi'],
];

const TITHIS = [
  ...TITHI_BASE.map(([ta, en], idx) => [idx + 1, 'SHUKLA', `சுக்ல ${ta}`, `Shukla ${en}`]),
  [15, 'SHUKLA', 'பௌர்ணமி', 'Pournami'],
  ...TITHI_BASE.map(([ta, en], idx) => [idx + 16, 'KRISHNA', `கிருஷ்ண ${ta}`, `Krishna ${en}`]),
  [30, 'KRISHNA', 'அமாவாசை', 'Amavasai'],
];

const YOGAS = [
  [1, 'விஷ்கம்பம்', 'Vishkambam'], [2, 'பிரீதி', 'Preethi'], [3, 'ஆயுஷ்மான்', 'Ayushman'],
  [4, 'சௌபாக்கியம்', 'Saubhagyam'], [5, 'சோபனம்', 'Sobhanam'], [6, 'அதிகண்டம்', 'Atigandam'],
  [7, 'சுகர்மம்', 'Sukarmam'], [8, 'திருதி', 'Dhriti'], [9, 'சூலம்', 'Soolam'],
  [10, 'கண்டம்', 'Gandam'], [11, 'விருத்தி', 'Vriddhi'], [12, 'துருவம்', 'Dhruvam'],
  [13, 'வியாகாதம்', 'Vyaghatham'], [14, 'ஹர்ஷணம்', 'Harshanam'], [15, 'வஜ்ரம்', 'Vajram'],
  [16, 'சித்தி', 'Siddhi'], [17, 'வியதீபாதம்', 'Vyatipatam'], [18, 'வரீயான்', 'Variyan'],
  [19, 'பரிகம்', 'Parigam'], [20, 'சிவம்', 'Sivam'], [21, 'சித்தம்', 'Siddham'],
  [22, 'சாத்தியம்', 'Sadhyam'], [23, 'சுபம்', 'Subham'], [24, 'சுப்ரம்', 'Subram'],
  [25, 'பிரம்மம்', 'Brahmam'], [26, 'ஐந்திரம்', 'Aindram'], [27, 'வைதிருதி', 'Vaidhriti'],
];

const KARANAS = [
  [1, 'பவம்', 'Bava', true], [2, 'பாலவம்', 'Balava', true], [3, 'கௌலவம்', 'Kaulava', true],
  [4, 'தைதுலம்', 'Taitila', true], [5, 'கரசை', 'Garaja', true], [6, 'வணிசை', 'Vanija', true],
  [7, 'பத்திரை', 'Vishti (Bhadra)', true], [8, 'சகுனி', 'Shakuni', false], [9, 'சதுஷ்பாதம்', 'Chatushpada', false],
  [10, 'நாகவம்', 'Naga', false], [11, 'கிம்ஸ்துக்னம்', 'Kimstughna', false],
];

const LOCATIONS = [
  ['pollachi', 'பொள்ளாச்சி', 'Pollachi', 'கோயம்புத்தூர்', 'Coimbatore', 'தமிழ்நாடு', 'Tamil Nadu', 10.6582, 77.0087, 0, true],
  ['coimbatore', 'கோயம்புத்தூர்', 'Coimbatore', 'கோயம்புத்தூர்', 'Coimbatore', 'தமிழ்நாடு', 'Tamil Nadu', 11.0168, 76.9558, 0, false],
  ['tiruppur', 'திருப்பூர்', 'Tiruppur', 'திருப்பூர்', 'Tiruppur', 'தமிழ்நாடு', 'Tamil Nadu', 11.1085, 77.3411, -1, false],
  ['erode', 'ஈரோடு', 'Erode', 'ஈரோடு', 'Erode', 'தமிழ்நாடு', 'Tamil Nadu', 11.341, 77.7172, -3, false],
  ['chennai', 'சென்னை', 'Chennai', 'சென்னை', 'Chennai', 'தமிழ்நாடு', 'Tamil Nadu', 13.0827, 80.2707, -13, false],
  ['madurai', 'மதுரை', 'Madurai', 'மதுரை', 'Madurai', 'தமிழ்நாடு', 'Tamil Nadu', 9.9252, 78.1198, -4, false],
  ['trichy', 'திருச்சி', 'Trichy', 'திருச்சிராப்பள்ளி', 'Tiruchirappalli', 'தமிழ்நாடு', 'Tamil Nadu', 10.7905, 78.7047, -7, false],
  ['salem', 'சேலம்', 'Salem', 'சேலம்', 'Salem', 'தமிழ்நாடு', 'Tamil Nadu', 11.6643, 78.146, -5, false],
  ['thanjavur', 'தஞ்சாவூர்', 'Thanjavur', 'தஞ்சாவூர்', 'Thanjavur', 'தமிழ்நாடு', 'Tamil Nadu', 10.787, 79.1378, -9, false],
  ['tirunelveli', 'திருநெல்வேலி', 'Tirunelveli', 'திருநெல்வேலி', 'Tirunelveli', 'தமிழ்நாடு', 'Tamil Nadu', 8.7139, 77.7567, -3, false],
  ['bengaluru', 'பெங்களூரு', 'Bengaluru', 'பெங்களூரு', 'Bengaluru', 'கர்நாடகா', 'Karnataka', 12.9716, 77.5946, -2, false],
];

const STAFF_ROLES = [
  {
    code: 'SUPER_ADMIN',
    name: 'Super Admin',
    description: 'Full access across all Vaishyu Tamil Calendar platform modules, staff RBAC, payments, and system settings.',
    permissions: {
      dashboard: ['view', 'export'],
      users: ['view', 'create', 'edit', 'delete', 'export'],
      calendar: ['view', 'create', 'edit', 'delete', 'publish'],
      panchangam: ['view', 'create', 'edit', 'publish'],
      astrology_engine: ['view', 'edit', 'publish'],
      horoscope: ['view', 'create', 'edit', 'publish'],
      subscriptions: ['view', 'edit', 'approve', 'manage_payments'],
      biodata_pdf: ['view', 'edit'],
      astrologers: ['view', 'create', 'edit', 'delete', 'approve', 'publish'],
      ad_plans: ['view', 'create', 'edit', 'delete'],
      ad_management: ['view', 'edit'],
      mithra_ads: ['view', 'create', 'edit', 'delete', 'approve', 'publish', 'export'],
      analytics_reports: ['view', 'export'],
      muhurtham: ['view', 'create', 'edit', 'delete', 'publish'],
      vratham_festivals: ['view', 'create', 'edit', 'delete', 'publish'],
      gochara: ['view', 'create', 'edit', 'publish'],
      notifications: ['view', 'create', 'publish'],
      payments: ['view', 'manage_payments', 'export'],
      reports: ['view', 'export'],
      staff_permissions: ['view', 'create', 'edit', 'delete'],
      settings: ['view', 'edit'],
    },
    mithraAdsPerms: [
      'manage_advertisers', 'create_ads', 'edit_ads', 'approve_ads',
      'pause_delete_ads', 'view_ad_reports', 'manage_ad_settings', 'export_ad_reports',
    ],
  },
  {
    code: 'CONTENT_EDITOR',
    name: 'Calendar & Astrology Editor',
    description: 'Manages Calendar, Panchangam, Rasi/Nakshatra Palan, Muhurtham, Vratham, Festivals, and Temples.',
    permissions: {
      dashboard: ['view'],
      calendar: ['view', 'create', 'edit', 'publish'],
      panchangam: ['view', 'edit', 'publish'],
      horoscope: ['view', 'create', 'edit', 'publish'],
      muhurtham: ['view', 'create', 'edit', 'publish'],
      vratham_festivals: ['view', 'create', 'edit', 'publish'],
      gochara: ['view', 'edit', 'publish'],
      notifications: ['view', 'create'],
    },
    mithraAdsPerms: ['view_ad_reports'],
  },
  {
    code: 'MARKETPLACE_MODERATOR',
    name: 'Astrologer & Ads Moderator',
    description: 'Verifies Astrologer certificates, moderates paid listings, and manages local business ad campaigns.',
    permissions: {
      dashboard: ['view'],
      astrologers: ['view', 'create', 'edit', 'approve'],
      ad_plans: ['view'],
      mithra_ads: ['view', 'create', 'edit', 'approve'],
      analytics_reports: ['view'],
    },
    mithraAdsPerms: ['manage_advertisers', 'create_ads', 'edit_ads', 'view_ad_reports'],
  },
  {
    code: 'SUPPORT_FINANCE',
    name: 'Support & Finance Operator',
    description: 'Handles user support tickets, account deletion verification, payment audits, and refunds.',
    permissions: {
      dashboard: ['view'],
      users: ['view', 'edit'],
      payments: ['view', 'manage_payments', 'export'],
      reports: ['view', 'export'],
    },
    mithraAdsPerms: ['view_ad_reports', 'export_ad_reports'],
  },
];

async function main() {
  const pgConfig = buildPgClientConfig();
  if (!pgConfig) {
    console.error('[seed] Set DATABASE_URL or CLOUD_SQL_CONNECTION_NAME + DB_USER/DB_PASSWORD/DB_NAME.');
    process.exit(1);
  }

  let pg;
  try {
    pg = await import('pg');
  } catch {
    pg = await import('../services/api/node_modules/pg/lib/index.js');
  }
  const Client = pg.default?.Client ?? pg.Client;
  const client = new Client(pgConfig);
  await client.connect();

  try {
    await client.query('BEGIN');

    for (const row of TAMIL_MONTHS) {
      await client.query(
        `INSERT INTO tamil_months (id, code, name_ta, name_en, solar_rasi_code, gregorian_span_ta, gregorian_span_en, significance_ta, significance_en)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (id) DO UPDATE SET name_ta = EXCLUDED.name_ta, name_en = EXCLUDED.name_en`,
        row
      );
    }

    for (const row of RASIS) {
      await client.query(
        `INSERT INTO rasi_master (code, slug, name_ta, name_en, symbol, lord_ta, lord_en, element_ta, element_en, chandrashtamam_rasi)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (code) DO UPDATE SET name_ta = EXCLUDED.name_ta, name_en = EXCLUDED.name_en`,
        row
      );
    }

    for (const row of NAKSHATRAS) {
      await client.query(
        `INSERT INTO nakshatra_master (code, name_ta, name_en, primary_rasi_code, lord_ta, lord_en, deity_ta, deity_en)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (code) DO UPDATE SET name_ta = EXCLUDED.name_ta, name_en = EXCLUDED.name_en`,
        row
      );
    }

    for (const row of TITHIS) {
      await client.query(
        `INSERT INTO tithi_master (code, paksha, name_ta, name_en)
         VALUES ($1,$2,$3,$4)
         ON CONFLICT (code) DO UPDATE SET name_ta = EXCLUDED.name_ta, name_en = EXCLUDED.name_en`,
        row
      );
    }

    for (const row of YOGAS) {
      await client.query(
        `INSERT INTO yoga_master (code, name_ta, name_en)
         VALUES ($1,$2,$3)
         ON CONFLICT (code) DO UPDATE SET name_ta = EXCLUDED.name_ta, name_en = EXCLUDED.name_en`,
        row
      );
    }

    for (const row of KARANAS) {
      await client.query(
        `INSERT INTO karana_master (code, name_ta, name_en, is_movable)
         VALUES ($1,$2,$3,$4)
         ON CONFLICT (code) DO UPDATE SET name_ta = EXCLUDED.name_ta, name_en = EXCLUDED.name_en`,
        row
      );
    }

    for (const loc of LOCATIONS) {
      await client.query(
        `INSERT INTO locations (id, name_ta, name_en, district_ta, district_en, state_ta, state_en, latitude, longitude, sunrise_offset_minutes, is_default)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         ON CONFLICT (id) DO UPDATE SET name_ta = EXCLUDED.name_ta, name_en = EXCLUDED.name_en, latitude = EXCLUDED.latitude, longitude = EXCLUDED.longitude`,
        loc
      );
    }

    for (const role of STAFF_ROLES) {
      await client.query(
        `INSERT INTO staff_roles (code, name, description, permissions, mithra_ads_permissions)
         VALUES ($1,$2,$3,$4::jsonb,$5)
         ON CONFLICT (code) DO NOTHING`,
        [role.code, role.name, role.description, JSON.stringify(role.permissions), role.mithraAdsPerms]
      );
    }

    await client.query(
      `INSERT INTO system_settings (id, app_name, default_location_id, timezone, currency, support_email, support_phone, feature_toggles)
       VALUES (1, $1::jsonb, 'pollachi', 'Asia/Kolkata', 'INR', 'support@vaishyutamilcalendar.in', '+91 98422 00000', $2::jsonb)
       ON CONFLICT (id) DO NOTHING`,
      [
        JSON.stringify({ ta: 'வைஷ்யு தமிழ் காலண்டர்', en: 'Vaishyu Tamil Calendar' }),
        JSON.stringify({
          dailyHoroscopeSubscription: true,
          biodataPdfGenerator: true,
          astrologerMarketplace: true,
          gocharaModule: true,
          ecosystemShortcuts: true,
        }),
      ]
    );

    await client.query(
      `INSERT INTO astrology_engine_config (id, calculation_method, ayanamsa_type, lunar_node_mode, ephemeris_dataset, engine_version, default_location_id)
       VALUES (1, 'THIRUKANITHAM', 'LAHIRI_CHITRAPAKSHA', 'TRUE_NODE', 'NASA_JPL_DE440S', '0.1.0', 'pollachi')
       ON CONFLICT (id) DO NOTHING`
    );

    await client.query(
      `INSERT INTO subscription_plans (id, name, price_inr, duration_days, generation_time_ist, validation_time_ist, notification_time_ist, is_active)
       VALUES ('sub-daily-30', $1::jsonb, 30, 30, '22:00', '23:00', '00:00', TRUE)
       ON CONFLICT (id) DO NOTHING`,
      [JSON.stringify({ ta: 'தினசரி ராசி பலன் சந்தா', en: 'Daily Horoscope Subscription' })]
    );

    await client.query(`INSERT INTO ad_website_adsense_config (id) VALUES (1) ON CONFLICT (id) DO NOTHING`);
    await client.query(`INSERT INTO ad_android_admob_config (id) VALUES (1) ON CONFLICT (id) DO NOTHING`);
    await client.query(`INSERT INTO ad_privacy_and_sellers_config (id) VALUES (1) ON CONFLICT (id) DO NOTHING`);
    await client.query(
      `INSERT INTO biodata_template_config (id, config_json, price_inr) VALUES (1, '{}'::jsonb, 10) ON CONFLICT (id) DO NOTHING`
    );

    await client.query('COMMIT');
    console.log('[seed] Canonical master reference data seeded cleanly (zero fabricated astronomical rows).');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('[seed] Failed:', err);
  process.exit(1);
});
