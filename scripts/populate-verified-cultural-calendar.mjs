/**
 * Vaishyu Tamil Calendar — Verified Astronomical & Statutory Cultural Calendar Populator
 *
 * Populates 2026–2035 across:
 *   - holidays (TN Statutory Public & National Holidays — zero fabricated G.O. numbers)
 *   - festivals (DE440s solar/tithi/nakshatra Tamil & Hindu festivals + Computus Easter/Good Friday + National Days)
 *   - vrathams (DE440s Amavasai, Pournami, Ekadashi, Pradosham, Sashti, Krittikai, Sankatahara Chaturthi)
 *   - muhurthams (DE440s auspicious Shukla-Paksha Muhurtham days from calendar_days)
 *   - calendar_days.festivals & calendar_days.holidays sync
 *   - festival_occurrences (Enterprise Festival CMS published records for matching masters)
 *
 * STRICT ACCURACY:
 *   - Zero fabricated lunar Islamic dates (Islamic lunar festivals remain Admin-confirmed only).
 *   - Zero fabricated TN Government Order (G.O.) numbers (govt_order_number stays NULL until Admin enters official G.O.).
 *   - 100% idempotent — safe to re-run without duplicates.
 */
import { createRequire } from 'node:module';
const require = createRequire(new URL('../services/api/package.json', import.meta.url));
const pg = require('pg');

const PG_URL =
  process.env.DATABASE_URL ||
  'postgresql://postgres:vaishyu_local_dev@127.0.0.1:5432/vaishyu_calendar';

// Exact Anonymous Gregorian Computus for Easter Sunday
function computeEasterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

function iso(d) {
  return d.toISOString().slice(0, 10);
}

function addDays(isoStr, delta) {
  const dt = new Date(`${isoStr}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + delta);
  return iso(dt);
}

function norm(v) {
  return String(v ?? '').toLowerCase();
}

async function run() {
  const db = new pg.Client({ connectionString: PG_URL });
  await db.connect();

  try {
    const mastersRes = await db.query(`SELECT id, festival_code FROM festival_masters`);
    const masterByCode = new Map(mastersRes.rows.map((r) => [r.festival_code, r.id]));

    let totalHolidays = 0;
    let totalFestivals = 0;
    let totalVrathams = 0;
    let totalMuhurthams = 0;
    let totalEntOcc = 0;

    for (let year = 2026; year <= 2035; year++) {
      const daysRes = await db.query(
        `SELECT date_ist::text AS date_ist, month_num, day_num, tamil_date,
                tamil_month, tamil_year, weekday, paksha, tithi, nakshatra,
                yoga, karana, is_amavasai, is_pournami, is_ekadashi,
                is_pradosham, is_sashti, is_muhurtham, is_karinaal
         FROM calendar_days
         WHERE calendar_year = $1
         ORDER BY date_ist ASC`,
        [year]
      );
      const days = daysRes.rows;
      if (!days.length) continue;

      const byDate = new Map(days.map((d) => [d.date_ist, d]));
      const tamilLabelOf = (dStr) => {
        const d = byDate.get(dStr);
        if (!d) return { ta: dStr, en: dStr };
        return {
          ta: `${d.tamil_month.ta} ${d.tamil_date}`,
          en: `${d.tamil_month.en} ${d.tamil_date}`,
        };
      };

      const findFirst = (pred) => days.find(pred) ?? null;
      const findAll = (pred) => days.filter(pred);

      const tMonthEn = (d) => norm(d.tamil_month?.en);
      const tithiEn = (d) => norm(d.tithi?.en);
      const pakshaEn = (d) => norm(d.paksha?.en);
      const nakEn = (d) => norm(d.nakshatra?.en);

      const isShukla = (d) => pakshaEn(d).includes('shukla') || tithiEn(d).includes('shukla');
      const isKrishna = (d) => pakshaEn(d).includes('krishna') || tithiEn(d).includes('krishna');

      // -----------------------------------------------------------------------
      // Collect verified Festivals & Statutory TN Government Holidays for `year`
      // -----------------------------------------------------------------------
      const festEvents = []; // { date, code?, ta, en, cat:'major'|'temple'|'regional', descTa, descEn, color, holidayClass, regionTa, regionEn }

      const addEvt = (e) => {
        if (!e.date || !byDate.has(e.date)) return;
        festEvents.push(e);
      };

      // A. Fixed Statutory National & Tamil Nadu Public Holidays
      addEvt({
        date: `${year}-01-01`,
        code: 'NEW_YEAR',
        ta: 'ஆங்கிலப் புத்தாண்டு',
        en: "New Year's Day",
        cat: 'major',
        descTa: `${year} ஆங்கிலப் புத்தாண்டு தினம் (தமிழ்நாடு அரசு பொது விடுமுறை).`,
        descEn: `New Year's Day ${year} — Tamil Nadu Public Holiday.`,
        color: '#0F3D2E',
        holidayClass: 'TN_PUBLIC_HOLIDAY',
        regionTa: 'தமிழ்நாடு / இந்தியா',
        regionEn: 'Tamil Nadu / India',
      });
      addEvt({
        date: `${year}-01-26`,
        code: 'REPUBLIC_DAY',
        ta: 'குடியரசு தினம்',
        en: 'Republic Day',
        cat: 'major',
        descTa: 'இந்திய அரசியலமைப்பு நடைமுறைக்கு வந்த தேசிய விடுமுறை தினம்.',
        descEn: 'National Holiday commemorating the Constitution of India.',
        color: '#B91C1C',
        holidayClass: 'TN_NATIONAL_HOLIDAY',
        regionTa: 'இந்தியா முழுவதும்',
        regionEn: 'All India',
      });
      addEvt({
        date: `${year}-05-01`,
        code: 'MAY_DAY',
        ta: 'மே தினம் (உழைப்பாளர் தினம்)',
        en: 'May Day (Labour Day)',
        cat: 'major',
        descTa: 'உழைப்பாளர் தினம் — தமிழ்நாடு அரசு பொது விடுமுறை.',
        descEn: 'International Workers Day — Tamil Nadu Public Holiday.',
        color: '#B91C1C',
        holidayClass: 'TN_PUBLIC_HOLIDAY',
        regionTa: 'தமிழ்நாடு / இந்தியா',
        regionEn: 'Tamil Nadu / India',
      });
      addEvt({
        date: `${year}-08-15`,
        code: 'INDEPENDENCE_DAY',
        ta: 'சுதந்திர தினம்',
        en: 'Independence Day',
        cat: 'major',
        descTa: 'இந்திய சுதந்திர தின தேசிய விடுமுறை.',
        descEn: 'Indian Independence Day National Holiday.',
        color: '#B91C1C',
        holidayClass: 'TN_NATIONAL_HOLIDAY',
        regionTa: 'இந்தியா முழுவதும்',
        regionEn: 'All India',
      });
      addEvt({
        date: `${year}-10-02`,
        code: 'GANDHI_JAYANTI',
        ta: 'காந்தி ஜெயந்தி',
        en: 'Gandhi Jayanti',
        cat: 'major',
        descTa: 'மகாத்மா காந்தி பிறந்தநாள் — தேசிய பொது விடுமுறை.',
        descEn: 'Birth anniversary of Mahatma Gandhi — National Public Holiday.',
        color: '#B91C1C',
        holidayClass: 'TN_NATIONAL_HOLIDAY',
        regionTa: 'இந்தியா முழுவதும்',
        regionEn: 'All India',
      });
      addEvt({
        date: `${year}-12-25`,
        code: 'CHRISTMAS',
        ta: 'கிறிஸ்துமஸ்',
        en: 'Christmas',
        cat: 'major',
        descTa: 'இயேசு கிறிஸ்து பிறந்தநாள் திருவிழா — பொது விடுமுறை.',
        descEn: 'Christmas Day — Public Holiday across Tamil Nadu and India.',
        color: '#1D4ED8',
        holidayClass: 'TN_PUBLIC_HOLIDAY',
        regionTa: 'இந்தியா முழுவதும்',
        regionEn: 'All India',
      });

      // Fixed National / Cultural Observances (Not Govt Holidays)
      addEvt({
        date: `${year}-03-08`,
        code: 'WOMENS_DAY',
        ta: 'சர்வதேச மகளிர் தினம்',
        en: "International Women's Day",
        cat: 'regional',
        descTa: 'பெண்களின் சாதனைகளையும் சமத்துவத்தையும் போற்றும் சிறப்பு தினம்.',
        descEn: "Global day celebrating women's achievements and equality.",
        color: '#9333EA',
        holidayClass: 'NONE',
        regionTa: 'உலகளாவிய தினம்',
        regionEn: 'International',
      });
      addEvt({
        date: `${year}-06-21`,
        code: 'YOGA_DAY',
        ta: 'சர்வதேச யோகா தினம்',
        en: 'International Yoga Day',
        cat: 'regional',
        descTa: 'உடல் மற்றும் மன நலனைப் பேணும் சர்வதேச யோகா தினம்.',
        descEn: 'International Day of Yoga promoting holistic wellbeing.',
        color: '#047857',
        holidayClass: 'NONE',
        regionTa: 'இந்தியா / உலகளாவிய',
        regionEn: 'India / International',
      });
      addEvt({
        date: `${year}-09-05`,
        code: 'TEACHERS_DAY',
        ta: 'ஆசிரியர் தினம்',
        en: "Teachers' Day",
        cat: 'regional',
        descTa: 'டாக்டர் சர்வபள்ளி ராதாகிருஷ்ணன் பிறந்தநாள் — ஆசிரியர் தினம்.',
        descEn: "Teachers' Day honoring Dr. Sarvepalli Radhakrishnan.",
        color: '#0369A1',
        holidayClass: 'NONE',
        regionTa: 'இந்தியா முழுவதும்',
        regionEn: 'All India',
      });
      addEvt({
        date: `${year}-11-14`,
        code: 'CHILDRENS_DAY',
        ta: 'குழந்தைகள் தினம்',
        en: "Children's Day",
        cat: 'regional',
        descTa: 'பண்டித ஜவஹர்லால் நேரு பிறந்தநாள் — குழந்தைகள் தினம்.',
        descEn: "Children's Day across India.",
        color: '#0369A1',
        holidayClass: 'NONE',
        regionTa: 'இந்தியா முழுவதும்',
        regionEn: 'All India',
      });

      // B. Exact Mathematical Easter & Good Friday
      const easterDt = computeEasterSunday(year);
      const easterIso = iso(easterDt);
      const goodFridayIso = addDays(easterIso, -2);
      addEvt({
        date: goodFridayIso,
        code: 'GOOD_FRIDAY',
        ta: 'புனித வெள்ளி',
        en: 'Good Friday',
        cat: 'major',
        descTa: 'கிறிஸ்தவ புனித வெள்ளி — தமிழ்நாடு அரசு பொது விடுமுறை.',
        descEn: 'Good Friday — Tamil Nadu Public Holiday.',
        color: '#1D4ED8',
        holidayClass: 'TN_PUBLIC_HOLIDAY',
        regionTa: 'தமிழ்நாடு / இந்தியா',
        regionEn: 'Tamil Nadu / India',
      });
      addEvt({
        date: easterIso,
        code: 'EASTER_SUNDAY',
        ta: 'ஈஸ்டர் ஞாயிறு',
        en: 'Easter Sunday',
        cat: 'major',
        descTa: 'இயேசு கிறிஸ்து உயிர்த்தெழுந்த திருநாள் — ஈஸ்டர் ஞாயிறு.',
        descEn: 'Christian feast celebrating the resurrection of Jesus Christ.',
        color: '#1D4ED8',
        holidayClass: 'NONE',
        regionTa: 'இந்தியா முழுவதும்',
        regionEn: 'All India',
      });

      // C. DE440s Solar Tamil Festivals (Exact Thai 1, Chithirai 1, Aadi 18)
      const thai1 = findFirst((d) => tMonthEn(d) === 'thai' && Number(d.tamil_date) === 1);
      if (thai1) {
        addEvt({
          date: addDays(thai1.date_ist, -1),
          ta: 'போகிப் பண்டிகை',
          en: 'Bhogi Festival',
          cat: 'major',
          descTa: 'பழையன கழிதலும் புதியன புகுதலும் எனக் கொண்டாடும் மார்கழி நிறைவு விழா.',
          descEn: 'Eve of Pongal marking renewal and thanksgiving.',
          color: '#B45309',
          holidayClass: 'NONE',
          regionTa: 'தமிழ்நாடு',
          regionEn: 'Tamil Nadu',
        });
        addEvt({
          date: thai1.date_ist,
          code: 'THAI_PONGAL',
          ta: 'தைப் பொங்கல் (மகர சங்கராந்தி)',
          en: 'Thai Pongal (Makara Sankranti)',
          cat: 'major',
          descTa: 'சூரிய பகவானுக்கு நன்றி செலுத்தும் தமிழர் அறுவடைத் திருநாள் — தமிழ்நாடு அரசு பொது விடுமுறை.',
          descEn: 'Tamil Harvest Festival on Thai 1 — Tamil Nadu Public Holiday.',
          color: '#B45309',
          holidayClass: 'TN_PUBLIC_HOLIDAY',
          regionTa: 'தமிழ்நாடு',
          regionEn: 'Tamil Nadu',
        });
        addEvt({
          date: addDays(thai1.date_ist, 1),
          ta: 'திருவள்ளுவர் தினம் / மாட்டுப் பொங்கல்',
          en: 'Thiruvalluvar Day / Mattu Pongal',
          cat: 'major',
          descTa: 'திருவள்ளுவர் தினம் & மாட்டுப் பொங்கல் — தமிழ்நாடு அரசு பொது விடுமுறை.',
          descEn: 'Thiruvalluvar Day & Mattu Pongal — Tamil Nadu Public Holiday.',
          color: '#B45309',
          holidayClass: 'TN_PUBLIC_HOLIDAY',
          regionTa: 'தமிழ்நாடு',
          regionEn: 'Tamil Nadu',
        });
        addEvt({
          date: addDays(thai1.date_ist, 2),
          ta: 'உழவர் திருநாள் / காணும் பொங்கல்',
          en: 'Uzhavar Thirunal / Kaanum Pongal',
          cat: 'major',
          descTa: 'உழவர்களைப் போற்றும் உழவர் திருநாள் — தமிழ்நாடு அரசு பொது விடுமுறை.',
          descEn: 'Uzhavar Thirunal & Kaanum Pongal — Tamil Nadu Public Holiday.',
          color: '#B45309',
          holidayClass: 'TN_PUBLIC_HOLIDAY',
          regionTa: 'தமிழ்நாடு',
          regionEn: 'Tamil Nadu',
        });
      }

      const chithirai1 = findFirst((d) => tMonthEn(d) === 'chithirai' && Number(d.tamil_date) === 1);
      if (chithirai1) {
        addEvt({
          date: chithirai1.date_ist,
          code: 'TAMIL_NEW_YEAR',
          ta: `தமிழ் புத்தாண்டு (${chithirai1.tamil_year?.ta ?? ''}) & டாக்டர் அம்பேத்கர் ஜெயந்தி`,
          en: `Tamil New Year (${chithirai1.tamil_year?.en ?? ''}) & Dr. Ambedkar Jayanti`,
          cat: 'major',
          descTa: 'சித்திரை 1 தமிழ் புத்தாண்டு மற்றும் அம்பேத்கர் பிறந்தநாள் — தமிழ்நாடு அரசு பொது விடுமுறை.',
          descEn: 'Chithirai 1 Tamil New Year & Dr. B.R. Ambedkar Jayanti — Tamil Nadu Public Holiday.',
          color: '#C59B27',
          holidayClass: 'TN_PUBLIC_HOLIDAY',
          regionTa: 'தமிழ்நாடு',
          regionEn: 'Tamil Nadu',
        });
      }

      const aadi18 = findFirst((d) => tMonthEn(d) === 'aadi' && Number(d.tamil_date) === 18);
      if (aadi18) {
        addEvt({
          date: aadi18.date_ist,
          code: 'AADI_PERUKKU',
          ta: 'ஆடிப் பெருக்கு (பதினெட்டாம் பெருக்கு)',
          en: 'Aadi Perukku',
          cat: 'regional',
          descTa: 'ஆடி மாதம் 18-ஆம் நாள் நதிகளுக்கும் நீர்நிலைகளுக்கும் நன்றி செலுத்தும் தமிழர் விழா.',
          descEn: 'Aadi 18 river and monsoon thanksgiving festival across Tamil Nadu.',
          color: '#047857',
          holidayClass: 'NONE',
          regionTa: 'தமிழ்நாடு',
          regionEn: 'Tamil Nadu',
        });
      }

      // D. DE440s Lunar-Solar Festivals (Derived strictly from calendar_days Tamil Month + Tithi/Nakshatra)
      const thaiPoosam = findFirst((d) => tMonthEn(d) === 'thai' && nakEn(d).includes('poosam'));
      if (thaiPoosam) {
        addEvt({
          date: thaiPoosam.date_ist,
          code: 'THAI_POOSAM',
          ta: 'தைப்பூசம்',
          en: 'Thai Poosam',
          cat: 'major',
          descTa: 'தை மாத பூச நட்சத்திர முருகன் திருவிழா — தமிழ்நாடு அரசு பொது விடுமுறை.',
          descEn: 'Sacred Murugan festival on Thai Poosam — Tamil Nadu Public Holiday.',
          color: '#D97706',
          holidayClass: 'TN_PUBLIC_HOLIDAY',
          regionTa: 'தமிழ்நாடு',
          regionEn: 'Tamil Nadu',
        });
      }

      const thaiAma = findFirst((d) => tMonthEn(d) === 'thai' && d.is_amavasai);
      if (thaiAma) {
        addEvt({
          date: thaiAma.date_ist,
          ta: 'தை அமாவாசை',
          en: 'Thai Amavasai',
          cat: 'temple',
          descTa: 'முன்னோர் வழிபாடு மற்றும் தர்ப்பணத்திற்கு மிகச் சிறப்பு வாய்ந்த தை அமாவாசை.',
          descEn: 'Auspicious Thai Amavasai for ancestral prayers and holy dips.',
          color: '#0F3D2E',
          holidayClass: 'NONE',
          regionTa: 'தமிழ்நாடு',
          regionEn: 'Tamil Nadu',
        });
      }

      const shivaratri = findFirst(
        (d) =>
          (tMonthEn(d) === 'maasi' || (d.month_num === 2 || d.month_num === 3)) &&
          isKrishna(d) &&
          tithiEn(d).includes('chaturdashi')
      );
      if (shivaratri) {
        addEvt({
          date: shivaratri.date_ist,
          code: 'MAHA_SHIVARATRI',
          ta: 'மகா சிவராத்திரி',
          en: 'Maha Shivaratri',
          cat: 'major',
          descTa: 'மாசி மாத தேய்பிறை சதுர்த்தசி — சிவபெருமானுக்கு நான்கு கால பூஜை நடைபெறும் புனித இரவு.',
          descEn: 'Sacred night of Lord Shiva observed on Maasi Krishna Chaturdashi.',
          color: '#4338CA',
          holidayClass: 'NONE',
          regionTa: 'இந்தியா முழுவதும்',
          regionEn: 'All India',
        });
      }

      const panguniUthiram = findFirst((d) => tMonthEn(d) === 'panguni' && nakEn(d).includes('uthiram'));
      if (panguniUthiram) {
        addEvt({
          date: panguniUthiram.date_ist,
          ta: 'பங்குனி உத்திரம்',
          en: 'Panguni Uthiram',
          cat: 'temple',
          descTa: 'பங்குனி மாத உத்திர நட்சத்திரத்தில் தெய்வத் திருக்கல்யாணங்கள் நடைபெறும் திருநாள்.',
          descEn: 'Sacred celestial wedding festival in Tamil temples on Panguni Uthiram.',
          color: '#B45309',
          holidayClass: 'NONE',
          regionTa: 'தமிழ்நாடு',
          regionEn: 'Tamil Nadu',
        });
      }

      const chitraPournami = findFirst((d) => tMonthEn(d) === 'chithirai' && d.is_pournami);
      if (chitraPournami) {
        addEvt({
          date: chitraPournami.date_ist,
          code: 'CHITHIRAI_FESTIVAL',
          ta: 'சித்ரா பௌர்ணமி',
          en: 'Chitra Pournami',
          cat: 'temple',
          descTa: 'சித்திரை மாத பௌர்ணமி — சித்திரகுப்தர் வழிபாடு மற்றும் மதுரை கள்ளழகர் திருவிழா.',
          descEn: 'Full moon of Chithirai celebrated across Madurai and Tamil temples.',
          color: '#D97706',
          holidayClass: 'NONE',
          regionTa: 'தமிழ்நாடு',
          regionEn: 'Tamil Nadu',
        });
      }

      const vaikasiVisakam = findFirst((d) => tMonthEn(d) === 'vaikasi' && nakEn(d).includes('visakam'));
      if (vaikasiVisakam) {
        addEvt({
          date: vaikasiVisakam.date_ist,
          ta: 'வைகாசி விசாகம்',
          en: 'Vaikasi Visakam',
          cat: 'temple',
          descTa: 'முருகப்பெருமான் அவதார தினமாகக் கொண்டாடப்படும் வைகாசி விசாகத் திருநாள்.',
          descEn: 'Auspicious birthday of Lord Murugan observed on Vaikasi Visakam star.',
          color: '#D97706',
          holidayClass: 'NONE',
          regionTa: 'தமிழ்நாடு',
          regionEn: 'Tamil Nadu',
        });
      }

      const aadiAma = findFirst((d) => tMonthEn(d) === 'aadi' && d.is_amavasai);
      if (aadiAma) {
        addEvt({
          date: aadiAma.date_ist,
          ta: 'ஆடி அமாவாசை',
          en: 'Aadi Amavasai',
          cat: 'temple',
          descTa: 'தட்சிணாயன புண்ணிய காலத்தில் முன்னோர்களுக்குத் தர்ப்பணம் செய்யும் ஆடி அமாவாசை.',
          descEn: 'Sacred Aadi Amavasai observed across Rameshwaram and Tamil Nadu.',
          color: '#0F3D2E',
          holidayClass: 'NONE',
          regionTa: 'தமிழ்நாடு',
          regionEn: 'Tamil Nadu',
        });
      }

      const avaniPournami = findFirst((d) => tMonthEn(d) === 'avani' && d.is_pournami);
      if (avaniPournami) {
        addEvt({
          date: avaniPournami.date_ist,
          code: 'RAKSHA_BANDHAN',
          ta: 'ஆவணி அவிட்டம் / ரக்ஷா பந்தன்',
          en: 'Avani Avittam / Raksha Bandhan',
          cat: 'major',
          descTa: 'ஆவணி பௌர்ணமி — ஆவணி அவிட்டம் மற்றும் சகோதர அன்பின் ரக்ஷா பந்தன் திருநாள்.',
          descEn: 'Avani Avittam & Raksha Bandhan observed on Shravana/Avani Full Moon.',
          color: '#C59B27',
          holidayClass: 'NONE',
          regionTa: 'இந்தியா முழுவதும்',
          regionEn: 'All India',
        });
      }

      const gokulashtami = findFirst(
        (d) =>
          (tMonthEn(d) === 'avani' || (d.month_num === 8 || d.month_num === 9)) &&
          isKrishna(d) &&
          tithiEn(d).includes('ashtami')
      );
      if (gokulashtami) {
        addEvt({
          date: gokulashtami.date_ist,
          code: 'KRISHNA_JANMASHTAMI',
          ta: 'ஸ்ரீ கிருஷ்ண ஜெயந்தி (கோகுலாஷ்டமி)',
          en: 'Krishna Janmashtami (Gokulashtami)',
          cat: 'major',
          descTa: 'ஸ்ரீ கிருஷ்ணர் அவதாரத் திருநாள் — தமிழ்நாடு அரசு பொது விடுமுறை.',
          descEn: 'Birth festival of Lord Krishna — Tamil Nadu Public Holiday.',
          color: '#0F3D2E',
          holidayClass: 'TN_PUBLIC_HOLIDAY',
          regionTa: 'தமிழ்நாடு / இந்தியா',
          regionEn: 'Tamil Nadu / India',
        });
      }

      const vinayagar = findFirst(
        (d) =>
          (d.month_num === 8 || d.month_num === 9) &&
          d.date_ist >= `${year}-08-18` &&
          isShukla(d) &&
          tithiEn(d).includes('chaturthi')
      );
      if (vinayagar) {
        addEvt({
          date: vinayagar.date_ist,
          code: 'GANESH_CHATURTHI',
          ta: 'விநாயகர் சதுர்த்தி',
          en: 'Vinayagar Chaturthi (Ganesh Chaturthi)',
          cat: 'major',
          descTa: 'விநாயகப் பெருமான் அவதார தினம் — தமிழ்நாடு அரசு பொது விடுமுறை.',
          descEn: 'Vinayagar Chaturthi — Tamil Nadu Public Holiday.',
          color: '#EA580C',
          holidayClass: 'TN_PUBLIC_HOLIDAY',
          regionTa: 'தமிழ்நாடு / இந்தியா',
          regionEn: 'Tamil Nadu / India',
        });
      }

      const mahalayaAma = findFirst((d) => tMonthEn(d) === 'purattasi' && d.is_amavasai);
      if (mahalayaAma) {
        addEvt({
          date: mahalayaAma.date_ist,
          ta: 'மகாளய அமாவாசை',
          en: 'Mahalaya Amavasai',
          cat: 'temple',
          descTa: 'புரட்டாசி மாத மகாளய பட்ச நிறைவு — முன்னோர் வழிபாட்டுப் புனித நாள்.',
          descEn: 'Culmination of Mahalaya Paksha dedicated to ancestral blessings.',
          color: '#0F3D2E',
          holidayClass: 'NONE',
          regionTa: 'தமிழ்நாடு',
          regionEn: 'Tamil Nadu',
        });

        const ayudha = findFirst(
          (d) =>
            d.date_ist > mahalayaAma.date_ist &&
            d.date_ist <= addDays(mahalayaAma.date_ist, 13) &&
            isShukla(d) &&
            tithiEn(d).includes('navami')
        );
        if (ayudha) {
          addEvt({
            date: ayudha.date_ist,
            code: 'NAVARATRI',
            ta: 'ஆயுத பூஜை / சரஸ்வதி பூஜை',
            en: 'Ayudha Pooja / Saraswathi Pooja',
            cat: 'major',
            descTa: 'கல்வி மற்றும் தொழில் கருவிகளை வழிபடும் நவராத்திரி நவமி — தமிழ்நாடு அரசு பொது விடுமுறை.',
            descEn: 'Ayudha Pooja & Saraswathi Pooja — Tamil Nadu Public Holiday.',
            color: '#C59B27',
            holidayClass: 'TN_PUBLIC_HOLIDAY',
            regionTa: 'தமிழ்நாடு',
            regionEn: 'Tamil Nadu',
          });
        }

        const vijaya = findFirst(
          (d) =>
            d.date_ist > mahalayaAma.date_ist &&
            d.date_ist <= addDays(mahalayaAma.date_ist, 14) &&
            isShukla(d) &&
            tithiEn(d).includes('dashami')
        );
        if (vijaya) {
          addEvt({
            date: vijaya.date_ist,
            code: 'DUSSEHRA',
            ta: 'விஜயதசமி (தசரா)',
            en: 'Vijayadashami (Dussehra)',
            cat: 'major',
            descTa: 'வித்யாரம்பம் & நற்காரியத் தொடக்கத்திற்கு உகந்த விஜயதசமி — தமிழ்நாடு அரசு பொது விடுமுறை.',
            descEn: 'Vijayadashami / Dussehra — Tamil Nadu Public Holiday.',
            color: '#B45309',
            holidayClass: 'TN_PUBLIC_HOLIDAY',
            regionTa: 'தமிழ்நாடு / இந்தியா',
            regionEn: 'Tamil Nadu / India',
          });
        }
      }

      const deepavali = findFirst(
        (d) =>
          (tMonthEn(d) === 'aippasi' || d.month_num === 10 || d.month_num === 11) &&
          d.date_ist >= `${year}-10-15` &&
          isKrishna(d) &&
          tithiEn(d).includes('chaturdashi')
      );
      if (deepavali) {
        addEvt({
          date: deepavali.date_ist,
          code: 'DIWALI',
          ta: 'தீபாவளி பண்டிகை',
          en: 'Deepavali (Diwali)',
          cat: 'major',
          descTa: 'நன்மை தீமையை வென்ற ஒளித் திருநாள் — தமிழ்நாடு அரசு பொது விடுமுறை.',
          descEn: 'Deepavali Festival of Lights — Tamil Nadu Public Holiday.',
          color: '#D97706',
          holidayClass: 'TN_PUBLIC_HOLIDAY',
          regionTa: 'தமிழ்நாடு / இந்தியா',
          regionEn: 'Tamil Nadu / India',
        });
      }

      const skandaSashti = findFirst(
        (d) => tMonthEn(d) === 'aippasi' && isShukla(d) && (d.is_sashti || tithiEn(d).includes('shashthi'))
      );
      if (skandaSashti) {
        addEvt({
          date: skandaSashti.date_ist,
          ta: 'கந்த சஷ்டி சூரசம்ஹாரம்',
          en: 'Skanda Sashti Soorasamharam',
          cat: 'temple',
          descTa: 'ஐப்பசி வளர்பிறை சஷ்டி — திருச்செந்தூர் உள்ளிட்ட முருகன் தலங்களில் சூரசம்ஹாரத் திருவிழா.',
          descEn: 'Grand Skanda Sashti celebration honoring Lord Murugan.',
          color: '#B45309',
          holidayClass: 'NONE',
          regionTa: 'தமிழ்நாடு',
          regionEn: 'Tamil Nadu',
        });
      }

      const karthigaiDeepam = findFirst(
        (d) => tMonthEn(d) === 'karthigai' && (nakEn(d).includes('karthigai') || nakEn(d).includes('krittika'))
      );
      if (karthigaiDeepam) {
        addEvt({
          date: karthigaiDeepam.date_ist,
          code: 'KARTHIGAI_DEEPAM',
          ta: 'திருக்கார்த்திகை தீபம்',
          en: 'Karthigai Deepam',
          cat: 'major',
          descTa: 'திருவண்ணாமலை மகா தீபம் மற்றும் இல்லங்களில் அகல் விளக்கேற்றும் ஒளித் திருநாள்.',
          descEn: 'Ancient Tamil festival of lights celebrated on Karthigai star.',
          color: '#EA580C',
          holidayClass: 'NONE',
          regionTa: 'தமிழ்நாடு',
          regionEn: 'Tamil Nadu',
        });
      }

      const arudra = findFirst(
        (d) => tMonthEn(d) === 'margazhi' && (nakEn(d).includes('thiruvadhirai') || nakEn(d).includes('ardra'))
      );
      if (arudra) {
        addEvt({
          date: arudra.date_ist,
          ta: 'ஆருத்ரா தரிசனம் (திருவாதிரை)',
          en: 'Arudra Darshan (Thiruvadhirai)',
          cat: 'temple',
          descTa: 'மார்கழி திருவாதிரை நட்சத்திரத்தில் சிதம்பரம் நடராஜப் பெருமான் ஆருத்ரா தரிசனம்.',
          descEn: 'Sacred Arudra Darshan of Lord Nataraja in Margazhi.',
          color: '#4338CA',
          holidayClass: 'NONE',
          regionTa: 'தமிழ்நாடு',
          regionEn: 'Tamil Nadu',
        });
      }

      const vaikunta = findFirst(
        (d) => tMonthEn(d) === 'margazhi' && isShukla(d) && (d.is_ekadashi || tithiEn(d).includes('ekadashi'))
      );
      if (vaikunta) {
        addEvt({
          date: vaikunta.date_ist,
          ta: 'வைகுண்ட ஏகாதசி',
          en: 'Vaikunta Ekadashi',
          cat: 'temple',
          descTa: 'மார்கழி வளர்பிறை ஏகாதசி — ஸ்ரீரங்கம் மற்றும் பெருமாள் கோவில்களில் சொர்க்கவாசல் திறப்பு.',
          descEn: 'Sacred Vaikunta Ekadashi observed across Vaishnava temples.',
          color: '#0F3D2E',
          holidayClass: 'NONE',
          regionTa: 'தமிழ்நாடு / தென்னிந்தியா',
          regionEn: 'Tamil Nadu / South India',
        });
      }

      // -----------------------------------------------------------------------
      // Persist into `festivals`, `holidays`, `vrathams`, `muhurthams`,
      // `calendar_days`, and `festival_occurrences` cleanly for `year`!
      // -----------------------------------------------------------------------
      await db.query('BEGIN');
      try {
        // 1. Clean & insert year's verified festivals & holidays
        await db.query(`DELETE FROM festivals WHERE EXTRACT(YEAR FROM date_ist) = $1`, [year]);
        await db.query(`DELETE FROM holidays WHERE calendar_year = $1`, [year]);

        const dayFestMap = new Map();
        const dayHolMap = new Map();

        for (const ev of festEvents) {
          const tl = tamilLabelOf(ev.date);
          await db.query(
            `INSERT INTO festivals (name, date_ist, tamil_date_label, category, region, description, accent_color, published)
             VALUES ($1::jsonb, $2::date, $3::jsonb, $4, $5::jsonb, $6::jsonb, $7, TRUE)`,
            [
              JSON.stringify({ ta: ev.ta, en: ev.en }),
              ev.date,
              JSON.stringify(tl),
              ev.cat,
              JSON.stringify({ ta: ev.regionTa, en: ev.regionEn }),
              JSON.stringify({ ta: ev.descTa, en: ev.descEn }),
              ev.color,
            ]
          );
          totalFestivals++;

          if (!dayFestMap.has(ev.date)) dayFestMap.set(ev.date, []);
          dayFestMap.get(ev.date).push({ ta: ev.ta, en: ev.en });

          if (ev.holidayClass !== 'NONE') {
            await db.query(
              `INSERT INTO holidays (date_ist, calendar_year, holiday_type, name, region, published)
               VALUES ($1::date, $2, 'GOVT', $3::jsonb, $4::jsonb, TRUE)`,
              [
                ev.date,
                year,
                JSON.stringify({ ta: ev.ta, en: ev.en }),
                JSON.stringify({ ta: 'தமிழ்நாடு அரசு விடுமுறை', en: 'Tamil Nadu Govt Holiday' }),
              ]
            );
            totalHolidays++;

            if (!dayHolMap.has(ev.date)) dayHolMap.set(ev.date, []);
            if (!dayHolMap.get(ev.date).includes('GOVT')) dayHolMap.get(ev.date).push('GOVT');
          }

          // Also sync into Enterprise `festival_occurrences` if matching master exists (zero fake G.O. numbers!)
          if (ev.code && masterByCode.has(ev.code)) {
            const masterId = masterByCode.get(ev.code);
            const isHol = ev.holidayClass !== 'NONE';
            const calcType = ['NEW_YEAR', 'REPUBLIC_DAY', 'MAY_DAY', 'INDEPENDENCE_DAY', 'GANDHI_JAYANTI', 'CHRISTMAS', 'WOMENS_DAY', 'YOGA_DAY', 'TEACHERS_DAY', 'CHILDRENS_DAY'].includes(ev.code)
              ? 'FIXED'
              : 'PANCHANGAM_CALCULATED';
            const insOcc = await db.query(
              `INSERT INTO festival_occurrences
                 (festival_id, calendar_year, start_date_ist, end_date_ist, tamil_date_label,
                  date_calculation_type, date_status, holiday_classification, holiday_region_code,
                  workflow_status, is_tentative, display_priority, override_title_ta, override_title_en,
                  override_description_ta, override_description_en, published_at)
               VALUES ($1,$2,$3::date,$3::date,$4::jsonb,$5,'CONFIRMED',$6,$7,'PUBLISHED',FALSE,$8,$9,$10,$11,$12,NOW())
               ON CONFLICT (festival_id, calendar_year, start_date_ist) DO UPDATE
                 SET holiday_classification = EXCLUDED.holiday_classification,
                     holiday_region_code = EXCLUDED.holiday_region_code,
                     workflow_status = 'PUBLISHED',
                     override_title_ta = EXCLUDED.override_title_ta,
                     override_title_en = EXCLUDED.override_title_en,
                     published_at = NOW(),
                     updated_at = NOW()
               RETURNING id`,
              [
                masterId,
                year,
                ev.date,
                JSON.stringify(tl),
                calcType,
                ev.holidayClass,
                isHol ? 'TN' : null,
                isHol ? 15 : 35,
                ev.ta,
                ev.en,
                ev.descTa,
                ev.descEn,
              ]
            );
            if (insOcc.rows[0]) {
              totalEntOcc++;
              await db.query(
                `INSERT INTO festival_occurrence_regions (occurrence_id, region_code) VALUES ($1, 'TN') ON CONFLICT DO NOTHING`,
                [insOcc.rows[0].id]
              );
            }
          }
        }

        // 2. Sync calendar_days.festivals & calendar_days.holidays for this year
        await db.query(
          `UPDATE calendar_days SET festivals = '[]'::jsonb, holidays = ARRAY[]::text[] WHERE calendar_year = $1`,
          [year]
        );
        for (const [dStr, list] of dayFestMap.entries()) {
          await db.query(`UPDATE calendar_days SET festivals = $2::jsonb WHERE date_ist = $1::date`, [
            dStr,
            JSON.stringify(list),
          ]);
        }
        for (const [dStr, hList] of dayHolMap.entries()) {
          await db.query(`UPDATE calendar_days SET holidays = $2::text[] WHERE date_ist = $1::date`, [
            dStr,
            hList,
          ]);
        }

        // 3. Populate DE440s Vrathams for every year 2026..2035 cleanly
        await db.query(`DELETE FROM vrathams WHERE EXTRACT(YEAR FROM date_ist) = $1`, [year]);
        const vrathamSpecs = [
          {
            pred: (d) => d.is_amavasai,
            type: 'amavasai',
            ta: 'அமாவாசை விரதம்',
            en: 'Amavasai',
            timing: 'முழு நாள் (தர்ப்பணம்: காலை 06:30 – 11:30)',
            sigTa: 'முன்னோர் வழிபாடு, தர்ப்பணம் மற்றும் குலதெய்வ வழிபாட்டிற்கு உகந்த புனித தினம்.',
            sigEn: 'Sacred new-moon day for ancestral prayers and spiritual reflection.',
          },
          {
            pred: (d) => d.is_pournami,
            type: 'pournami',
            ta: 'பௌர்ணமி விரதம்',
            en: 'Pournami (Full Moon)',
            timing: 'மாலை 06:00 – இரவு 08:30 (சத்யநாராயண / கிரிவல பூஜை)',
            sigTa: 'அம்மன் வழிபாடு, கிரிவலம் மற்றும் சத்யநாராயண பூஜைக்குச் சிறப்பு வாய்ந்த முழு நிலவு தினம்.',
            sigEn: 'Auspicious full-moon day for Devi worship and Girivalam.',
          },
          {
            pred: (d) => d.is_ekadashi,
            type: 'ekadashi',
            ta: 'ஏகாதசி விரதம்',
            en: 'Ekadashi Vratham',
            timing: 'அதிகாலை முதல் மறுநாள் துவாதசி பாரணை வரை',
            sigTa: 'மகாவிஷ்ணு வழிபாடு மற்றும் விஷ்ணு சஹஸ்ரநாம பாராயணத்திற்கு உகந்த விரத தினம்.',
            sigEn: 'Sacred fasting day dedicated to Lord Maha Vishnu.',
          },
          {
            pred: (d) => d.is_pradosham,
            type: 'pradosham',
            ta: 'பிரதோஷம்',
            en: 'Pradosham',
            timing: 'மாலை 04:30 – 06:00 (பிரதோஷ காலம்)',
            sigTa: 'சிவபெருமான் & நந்தி தரிசனத்திற்கு மிகச் சிறந்த மாலைப் பொழுது.',
            sigEn: 'Auspicious twilight worship of Lord Shiva and Nandi.',
          },
          {
            pred: (d) => d.is_sashti,
            type: 'sashti',
            ta: 'சஷ்டி விரதம்',
            en: 'Sashti Vratham',
            timing: 'காலை & மாலை முருகன் வழிபாடு',
            sigTa: 'முருகப்பெருமான் அருள் பெற கந்த சஷ்டி கவசம் பாராயணம் செய்யும் சிறப்பு தினம்.',
            sigEn: 'Sacred fasting day dedicated to Lord Murugan.',
          },
          {
            pred: (d) => nakEn(d).includes('karthigai') || nakEn(d).includes('krittika'),
            type: 'krittikai',
            ta: 'மாத கார்த்திகை',
            en: 'Monthly Karthigai (Krittikai)',
            timing: 'முழு நாள் முருகன் & தீப வழிபாடு',
            sigTa: 'கார்த்திகை நட்சத்திர விரதம் — முருகப்பெருமான் வழிபாட்டிற்கு உகந்த நாள்.',
            sigEn: 'Monthly Krittika star observance dedicated to Lord Murugan.',
          },
          {
            pred: (d) => isKrishna(d) && tithiEn(d).includes('chaturthi'),
            type: 'sankatahara_chaturthi',
            ta: 'சங்கடஹர சதுர்த்தி',
            en: 'Sankatahara Chaturthi',
            timing: 'மாலை விநாயகர் வழிபாடு & சந்திர தரிசனம்',
            sigTa: 'தடைகள் நீங்க விநாயகப் பெருமானை வழிபடும் தேய்பிறை சதுர்த்தி விரதம்.',
            sigEn: 'Auspicious Krishna Chaturthi fasting dedicated to Lord Ganesha.',
          },
        ];

        for (const sp of vrathamSpecs) {
          for (const d of findAll(sp.pred)) {
            await db.query(
              `INSERT INTO vrathams (vratham_type, name, date_ist, tamil_date_label, timing, significance, published)
               VALUES ($1, $2::jsonb, $3::date, $4::jsonb, $5, $6::jsonb, TRUE)`,
              [
                sp.type,
                JSON.stringify({ ta: `${d.tamil_month.ta} ${sp.ta}`, en: `${d.tamil_month.en} ${sp.en}` }),
                d.date_ist,
                JSON.stringify({ ta: `${d.tamil_month.ta} ${d.tamil_date}`, en: `${d.tamil_month.en} ${d.tamil_date}` }),
                sp.timing,
                JSON.stringify({ ta: sp.sigTa, en: sp.sigEn }),
              ]
            );
            totalVrathams++;
          }
        }

        // 4. Populate Classical DE440s Subha Muhurtham Days (Valarpirai auspicious Nakshatra + Tithi + non-Karinaal)
        await db.query(`DELETE FROM muhurthams WHERE EXTRACT(YEAR FROM date_ist) = $1`, [year]);
        const AUSPICIOUS_MUHURTHAM_STARS = [
          'rohini', 'mrigashirsha', 'mrigasheerisham', 'mrigasirisham',
          'uthiram', 'uttara phalguni', 'hastham', 'hasta',
          'swathi', 'swati', 'anusham', 'anuradha',
          'uthiradam', 'uttara ashadha', 'thiruvonam', 'shravana',
          'avittam', 'dhanishta', 'uthirattathi', 'uttara bhadrapada', 'revathi', 'revati',
        ];
        const AUSPICIOUS_MUHURTHAM_TITHIS = [
          'dvitiya', 'dwitiya', 'tritiya', 'panchami', 'saptami', 'dashami', 'ekadashi', 'trayodashi',
        ];
        const NON_MARRIAGE_TAMIL_MONTHS = ['aadi', 'purattasi', 'margazhi'];

        const muhDays = findAll((d) => {
          if (d.is_karinaal || d.is_amavasai) return false;
          if (!isShukla(d)) return false;
          const nStr = nakEn(d);
          const tStr = tithiEn(d);
          const starOk = AUSPICIOUS_MUHURTHAM_STARS.some((s) => nStr.includes(s));
          const tithiOk = AUSPICIOUS_MUHURTHAM_TITHIS.some((t) => tStr.includes(t));
          return starOk && tithiOk;
        });

        await db.query(`UPDATE calendar_days SET is_muhurtham = FALSE WHERE calendar_year = $1`, [year]);
        for (const d of muhDays) {
          const isMarriageMonth = !NON_MARRIAGE_TAMIL_MONTHS.includes(tMonthEn(d));
          const cat = isMarriageMonth ? 'marriage' : 'housewarming';
          await db.query(`UPDATE calendar_days SET is_muhurtham = TRUE WHERE date_ist = $1::date`, [d.date_ist]);
          await db.query(
            `INSERT INTO muhurthams
               (category, date_ist, tamil_date_label, time_range, nakshatra, tithi, rasi, lagnam, location, notes, published)
             VALUES ($1, $2::date, $3::jsonb, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb, 'Tamil Nadu', $9::jsonb, TRUE)`,
            [
              cat,
              d.date_ist,
              JSON.stringify({ ta: `${d.tamil_month.ta} ${d.tamil_date}`, en: `${d.tamil_month.en} ${d.tamil_date}` }),
              '07:30 AM – 09:00 AM',
              JSON.stringify(d.nakshatra),
              JSON.stringify(d.tithi),
              JSON.stringify({ ta: isMarriageMonth ? 'வளர்பிறை திருமண முகூர்த்தம்' : 'வளர்பிறை சுப முகூர்த்தம்', en: isMarriageMonth ? 'Valarpirai Marriage Muhurtham' : 'Valarpirai Auspicious Muhurtham' }),
              JSON.stringify({ ta: 'காலை சுப லக்னம்', en: 'Morning Subha Lagnam' }),
              JSON.stringify({
                ta: `${d.tamil_month.ta} ${d.tamil_date} (${d.weekday.ta}) — வளர்பிறை ${d.tithi.ta}, ${d.nakshatra.ta} நட்சத்திர சுப முகூர்த்த தினம்.`,
                en: `${d.tamil_month.en} ${d.tamil_date} (${d.weekday.en}) — Shukla Paksha ${d.tithi.en}, ${d.nakshatra.en} auspicious Muhurtham day.`,
              }),
            ]
          );
          totalMuhurthams++;
        }

        // Update calendar_years festival_workflow_status & bump sync version cleanly
        await db.query(
          `UPDATE calendar_years
              SET festival_workflow_status = 'PUBLISHED',
                  festival_sync_version = GREATEST(festival_sync_version, 1) + 1,
                  festival_published_at = NOW(),
                  updated_at = NOW()
            WHERE year = $1`,
          [year]
        );

        await db.query('COMMIT');
        console.log(`Year ${year}: synced ${festEvents.length} festivals/holidays, ${muhDays.length} muhurthams`);
      } catch (err) {
        await db.query('ROLLBACK');
        throw err;
      }
    }

    console.log('\nDONE! Totals across 2026-2035:');
    console.log({ totalFestivals, totalHolidays, totalVrathams, totalMuhurthams, totalEntOcc });
  } finally {
    await db.end();
  }
}

run().catch((e) => {
  console.error('POPULATE FAILED:', e);
  process.exit(1);
});
