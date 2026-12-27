import type {
  AstrologerServiceKey,
  BilingualText,
  LocationInfo,
  MuhurthamCategory,
  NakshatraInfo,
  PlanetCode,
  RasiCode,
  RasiInfo,
  SouthIndianChartData,
  TransitPlanetKey,
  VrathamType,
} from '@mithra/types';

export const RASIS: RasiInfo[] = [
  { code: 1, slug: 'mesham', name: { ta: 'மேஷம்', en: 'Mesham (Aries)' }, symbol: '♈', lord: { ta: 'செவ்வாய்', en: 'Mars' }, element: { ta: 'நெருப்பு', en: 'Fire' }, chandrashtamamRasi: 8 },
  { code: 2, slug: 'rishabam', name: { ta: 'ரிஷபம்', en: 'Rishabam (Taurus)' }, symbol: '♉', lord: { ta: 'சுக்கிரன்', en: 'Venus' }, element: { ta: 'நிலம்', en: 'Earth' }, chandrashtamamRasi: 9 },
  { code: 3, slug: 'mithunam', name: { ta: 'மிதுனம்', en: 'Mithunam (Gemini)' }, symbol: '♊', lord: { ta: 'புதன்', en: 'Mercury' }, element: { ta: 'காற்று', en: 'Air' }, chandrashtamamRasi: 10 },
  { code: 4, slug: 'kadagam', name: { ta: 'கடகம்', en: 'Kadagam (Cancer)' }, symbol: '♋', lord: { ta: 'சந்திரன்', en: 'Moon' }, element: { ta: 'நீர்', en: 'Water' }, chandrashtamamRasi: 11 },
  { code: 5, slug: 'simmam', name: { ta: 'சிம்மம்', en: 'Simmam (Leo)' }, symbol: '♌', lord: { ta: 'சூரியன்', en: 'Sun' }, element: { ta: 'நெருப்பு', en: 'Fire' }, chandrashtamamRasi: 12 },
  { code: 6, slug: 'kanni', name: { ta: 'கன்னி', en: 'Kanni (Virgo)' }, symbol: '♍', lord: { ta: 'புதன்', en: 'Mercury' }, element: { ta: 'நிலம்', en: 'Earth' }, chandrashtamamRasi: 1 },
  { code: 7, slug: 'thulam', name: { ta: 'துலாம்', en: 'Thulam (Libra)' }, symbol: '♎', lord: { ta: 'சுக்கிரன்', en: 'Venus' }, element: { ta: 'காற்று', en: 'Air' }, chandrashtamamRasi: 2 },
  { code: 8, slug: 'viruchigam', name: { ta: 'விருச்சிகம்', en: 'Viruchigam (Scorpio)' }, symbol: '♏', lord: { ta: 'செவ்வாய்', en: 'Mars' }, element: { ta: 'நீர்', en: 'Water' }, chandrashtamamRasi: 3 },
  { code: 9, slug: 'dhanusu', name: { ta: 'தனுசு', en: 'Dhanusu (Sagittarius)' }, symbol: '♐', lord: { ta: 'குரு', en: 'Jupiter' }, element: { ta: 'நெருப்பு', en: 'Fire' }, chandrashtamamRasi: 4 },
  { code: 10, slug: 'magaram', name: { ta: 'மகரம்', en: 'Magaram (Capricorn)' }, symbol: '♑', lord: { ta: 'சனி', en: 'Saturn' }, element: { ta: 'நிலம்', en: 'Earth' }, chandrashtamamRasi: 5 },
  { code: 11, slug: 'kumbam', name: { ta: 'கும்பம்', en: 'Kumbam (Aquarius)' }, symbol: '♒', lord: { ta: 'சனி', en: 'Saturn' }, element: { ta: 'காற்று', en: 'Air' }, chandrashtamamRasi: 6 },
  { code: 12, slug: 'meenam', name: { ta: 'மீனம்', en: 'Meenam (Pisces)' }, symbol: '♓', lord: { ta: 'குரு', en: 'Jupiter' }, element: { ta: 'நீர்', en: 'Water' }, chandrashtamamRasi: 7 },
];

export const NAKSHATRAS: NakshatraInfo[] = [
  { code: 1, name: { ta: 'அஸ்வினி', en: 'Aswini' }, rasiCode: 1, lord: { ta: 'கேது', en: 'Ketu' }, deity: { ta: 'அஸ்வினி குமாரர்கள்', en: 'Ashwini Kumaras' } },
  { code: 2, name: { ta: 'பரணி', en: 'Bharani' }, rasiCode: 1, lord: { ta: 'சுக்கிரன்', en: 'Venus' }, deity: { ta: 'யமன்', en: 'Yama' } },
  { code: 3, name: { ta: 'கார்த்திகை', en: 'Krittikai' }, rasiCode: 1, lord: { ta: 'சூரியன்', en: 'Sun' }, deity: { ta: 'அக்னி', en: 'Agni' } },
  { code: 4, name: { ta: 'ரோகிணி', en: 'Rohini' }, rasiCode: 2, lord: { ta: 'சந்திரன்', en: 'Moon' }, deity: { ta: 'பிரம்மா', en: 'Brahma' } },
  { code: 5, name: { ta: 'மிருகசீரிஷம்', en: 'Mrigashirsha' }, rasiCode: 2, lord: { ta: 'செவ்வாய்', en: 'Mars' }, deity: { ta: 'சோமன்', en: 'Soma' } },
  { code: 6, name: { ta: 'திருவாதிரை', en: 'Thiruvathirai' }, rasiCode: 3, lord: { ta: 'ராகு', en: 'Rahu' }, deity: { ta: 'ருத்ரன்', en: 'Rudra' } },
  { code: 7, name: { ta: 'புனர்பூசம்', en: 'Punarpoosam' }, rasiCode: 3, lord: { ta: 'குரு', en: 'Jupiter' }, deity: { ta: 'அதிதி', en: 'Aditi' } },
  { code: 8, name: { ta: 'பூசம்', en: 'Poosam' }, rasiCode: 4, lord: { ta: 'சனி', en: 'Saturn' }, deity: { ta: 'பிரகஸ்பதி', en: 'Brihaspati' } },
  { code: 9, name: { ta: 'ஆயில்யம்', en: 'Ayilyam' }, rasiCode: 4, lord: { ta: 'புதன்', en: 'Mercury' }, deity: { ta: 'ஆதிசேஷன்', en: 'Sarpa' } },
  { code: 10, name: { ta: 'மகம்', en: 'Magam' }, rasiCode: 5, lord: { ta: 'கேது', en: 'Ketu' }, deity: { ta: 'பித்ருக்கள்', en: 'Pitris' } },
  { code: 11, name: { ta: 'பூரம்', en: 'Pooram' }, rasiCode: 5, lord: { ta: 'சுக்கிரன்', en: 'Venus' }, deity: { ta: 'பகன்', en: 'Bhaga' } },
  { code: 12, name: { ta: 'உத்திரம்', en: 'Uthiram' }, rasiCode: 5, lord: { ta: 'சூரியன்', en: 'Sun' }, deity: { ta: 'ஆர்யமன்', en: 'Aryaman' } },
  { code: 13, name: { ta: 'அஸ்தம்', en: 'Hastham' }, rasiCode: 6, lord: { ta: 'சந்திரன்', en: 'Moon' }, deity: { ta: 'சவிதா', en: 'Savitar' } },
  { code: 14, name: { ta: 'சித்திரை', en: 'Chithirai' }, rasiCode: 6, lord: { ta: 'செவ்வாய்', en: 'Mars' }, deity: { ta: 'விஸ்வகர்மா', en: 'Tvashtar' } },
  { code: 15, name: { ta: 'சுவாதி', en: 'Swathi' }, rasiCode: 7, lord: { ta: 'ராகு', en: 'Rahu' }, deity: { ta: 'வாயு', en: 'Vayu' } },
  { code: 16, name: { ta: 'விசாகம்', en: 'Visakam' }, rasiCode: 7, lord: { ta: 'குரு', en: 'Jupiter' }, deity: { ta: 'இந்திராக்னி', en: 'Indragni' } },
  { code: 17, name: { ta: 'அனுஷம்', en: 'Anusham' }, rasiCode: 8, lord: { ta: 'சனி', en: 'Saturn' }, deity: { ta: 'மித்ரன்', en: 'Mitra' } },
  { code: 18, name: { ta: 'கேட்டை', en: 'Kettai' }, rasiCode: 8, lord: { ta: 'புதன்', en: 'Mercury' }, deity: { ta: 'இந்திரன்', en: 'Indra' } },
  { code: 19, name: { ta: 'மூலம்', en: 'Moolam' }, rasiCode: 9, lord: { ta: 'கேது', en: 'Ketu' }, deity: { ta: 'நிருதி', en: 'Nirriti' } },
  { code: 20, name: { ta: 'பூராடம்', en: 'Pooradam' }, rasiCode: 9, lord: { ta: 'சுக்கிரன்', en: 'Venus' }, deity: { ta: 'ஆபஸ்', en: 'Apah' } },
  { code: 21, name: { ta: 'உத்திராடம்', en: 'Uthiradam' }, rasiCode: 9, lord: { ta: 'சூரியன்', en: 'Sun' }, deity: { ta: 'விஸ்வதேவர்', en: 'Vishvedevas' } },
  { code: 22, name: { ta: 'திருவோணம்', en: 'Thiruvonam' }, rasiCode: 10, lord: { ta: 'சந்திரன்', en: 'Moon' }, deity: { ta: 'விஷ்ணு', en: 'Vishnu' } },
  { code: 23, name: { ta: 'அவிட்டம்', en: 'Avittam' }, rasiCode: 10, lord: { ta: 'செவ்வாய்', en: 'Mars' }, deity: { ta: 'அஷ்டவசுக்கள்', en: 'Vasus' } },
  { code: 24, name: { ta: 'சதயம்', en: 'Sathayam' }, rasiCode: 11, lord: { ta: 'ராகு', en: 'Rahu' }, deity: { ta: 'வருணன்', en: 'Varuna' } },
  { code: 25, name: { ta: 'பூரட்டாதி', en: 'Poorattathi' }, rasiCode: 11, lord: { ta: 'குரு', en: 'Jupiter' }, deity: { ta: 'அஜைகபாதர்', en: 'Aja Ekapada' } },
  { code: 26, name: { ta: 'உத்திரட்டாதி', en: 'Uthirattathi' }, rasiCode: 12, lord: { ta: 'சனி', en: 'Saturn' }, deity: { ta: 'அஹிர்புத்ன்யர்', en: 'Ahir Budhnya' } },
  { code: 27, name: { ta: 'ரேவதி', en: 'Revathi' }, rasiCode: 12, lord: { ta: 'புதன்', en: 'Mercury' }, deity: { ta: 'பூஷன்', en: 'Pushan' } },
];

export const TAMIL_MONTHS: {
  index: number;
  name: BilingualText;
  gregorianSpan: BilingualText;
  sunRasi: BilingualText;
  significance: BilingualText;
}[] = [
  { index: 1, name: { ta: 'சித்திரை', en: 'Chithirai' }, gregorianSpan: { ta: 'ஏப்ரல் 14 – மே 14', en: 'Apr 14 – May 14' }, sunRasi: { ta: 'மேஷம்', en: 'Mesham' }, significance: { ta: 'தமிழ் புத்தாண்டு, சித்ரா பௌர்ணமி, மதுரை சித்திரை திருவிழா', en: 'Tamil New Year, Chitra Pournami, Madurai Chithirai Festival' } },
  { index: 2, name: { ta: 'வைகாசி', en: 'Vaikasi' }, gregorianSpan: { ta: 'மே 15 – ஜூன் 14', en: 'May 15 – Jun 14' }, sunRasi: { ta: 'ரிஷபம்', en: 'Rishabam' }, significance: { ta: 'வைகாசி விசாகம், சுப முகூர்த்தங்கள் அதிகம் உள்ள மாதம்', en: 'Vaikasi Visakam, peak auspicious wedding month' } },
  { index: 3, name: { ta: 'ஆனி', en: 'Aani' }, gregorianSpan: { ta: 'ஜூன் 15 – ஜூலை 16', en: 'Jun 15 – Jul 16' }, sunRasi: { ta: 'மிதுனம்', en: 'Mithunam' }, significance: { ta: 'ஆனி திருமஞ்சனம், ஆனி உத்திரம்', en: 'Aani Thirumanjanam, Aani Uthiram' } },
  { index: 4, name: { ta: 'ஆடி', en: 'Aadi' }, gregorianSpan: { ta: 'ஜூலை 17 – ஆகஸ்ட் 16', en: 'Jul 17 – Aug 16' }, sunRasi: { ta: 'கடகம்', en: 'Kadagam' }, significance: { ta: 'ஆடிப் பெருக்கு, ஆடி வெள்ளி, ஆடி கிருத்திகை, ஆடி அமாவாசை', en: 'Aadi Perukku, Aadi Velli, Aadi Krittikai, Aadi Amavasai' } },
  { index: 5, name: { ta: 'ஆவணி', en: 'Avani' }, gregorianSpan: { ta: 'ஆகஸ்ட் 17 – செப்டம்பர் 16', en: 'Aug 17 – Sep 16' }, sunRasi: { ta: 'சிம்மம்', en: 'Simmam' }, significance: { ta: 'ஆவணி அவிட்டம், விநாயகர் சதுர்த்தி, கோகுலாஷ்டமி', en: 'Avani Avittam, Vinayagar Chaturthi, Krishna Jayanthi' } },
  { index: 6, name: { ta: 'புரட்டாசி', en: 'Purattasi' }, gregorianSpan: { ta: 'செப்டம்பர் 17 – அக்டோபர் 17', en: 'Sep 17 – Oct 17' }, sunRasi: { ta: 'கன்னி', en: 'Kanni' }, significance: { ta: 'புரட்டாசி சனிக்கிழமை, மகாளய அமாவாசை, நவராத்திரி', en: 'Purattasi Saturdays, Mahalaya Amavasai, Navaratri' } },
  { index: 7, name: { ta: 'ஐப்பசி', en: 'Aippasi' }, gregorianSpan: { ta: 'அக்டோபர் 18 – நவம்பர் 16', en: 'Oct 18 – Nov 16' }, sunRasi: { ta: 'துலாம்', en: 'Thulam' }, significance: { ta: 'தீபாவளி, கந்த சஷ்டி, அன்னாபிஷேகம்', en: 'Deepavali, Skanda Sashti, Annabhishekam' } },
  { index: 8, name: { ta: 'கார்த்திகை', en: 'Karthigai' }, gregorianSpan: { ta: 'நவம்பர் 17 – டிசம்பர் 15', en: 'Nov 17 – Dec 15' }, sunRasi: { ta: 'விருச்சிகம்', en: 'Viruchigam' }, significance: { ta: 'திருக்கார்த்திகை தீபம், சோமவார விரதம்', en: 'Karthigai Deepam, Somavara Vratham' } },
  { index: 9, name: { ta: 'மார்கழி', en: 'Margazhi' }, gregorianSpan: { ta: 'டிசம்பர் 16 – ஜனவரி 13', en: 'Dec 16 – Jan 13' }, sunRasi: { ta: 'தனுசு', en: 'Dhanusu' }, significance: { ta: 'வைகுண்ட ஏகாதசி, திருவாதிரை ஆருத்ரா தரிசனம், திருப்பாவை', en: 'Vaikunta Ekadashi, Arudra Darisanam, Thiruppavai' } },
  { index: 10, name: { ta: 'தை', en: 'Thai' }, gregorianSpan: { ta: 'ஜனவரி 14 – பிப்ரவரி 12', en: 'Jan 14 – Feb 12' }, sunRasi: { ta: 'மகரம்', en: 'Magaram' }, significance: { ta: 'தைப் பொங்கல், உத்தராயண புண்ணிய காலம், தைப்பூசம்', en: 'Thai Pongal, Uttarayanam, Thai Poosam' } },
  { index: 11, name: { ta: 'மாசி', en: 'Maasi' }, gregorianSpan: { ta: 'பிப்ரவரி 13 – மார்ச் 14', en: 'Feb 13 – Mar 14' }, sunRasi: { ta: 'கும்பம்', en: 'Kumbam' }, significance: { ta: 'மகா சிவராத்திரி, மாசி மகம்', en: 'Maha Shivaratri, Maasi Magam' } },
  { index: 12, name: { ta: 'பங்குனி', en: 'Panguni' }, gregorianSpan: { ta: 'மார்ச் 15 – ஏப்ரல் 13', en: 'Mar 15 – Apr 13' }, sunRasi: { ta: 'மீனம்', en: 'Meenam' }, significance: { ta: 'பங்குனி உத்திரம், ராம நவமி', en: 'Panguni Uthiram, Sri Rama Navami' } },
];

export const PLANETS: { code: PlanetCode; short: BilingualText; full: BilingualText }[] = [
  { code: 'LG', short: { ta: 'லக்', en: 'Asc' }, full: { ta: 'லக்னம்', en: 'Lagnam (Ascendant)' } },
  { code: 'SU', short: { ta: 'சூ', en: 'Su' }, full: { ta: 'சூரியன்', en: 'Sun' } },
  { code: 'MO', short: { ta: 'சந்', en: 'Mo' }, full: { ta: 'சந்திரன்', en: 'Moon' } },
  { code: 'MA', short: { ta: 'செ', en: 'Ma' }, full: { ta: 'செவ்வாய்', en: 'Mars' } },
  { code: 'ME', short: { ta: 'பு', en: 'Me' }, full: { ta: 'புதன்', en: 'Mercury' } },
  { code: 'JU', short: { ta: 'கு', en: 'Ju' }, full: { ta: 'குரு', en: 'Jupiter' } },
  { code: 'VE', short: { ta: 'சு', en: 'Ve' }, full: { ta: 'சுக்கிரன்', en: 'Venus' } },
  { code: 'SA', short: { ta: 'ச', en: 'Sa' }, full: { ta: 'சனி', en: 'Saturn' } },
  { code: 'RA', short: { ta: 'ரா', en: 'Ra' }, full: { ta: 'ராகு', en: 'Rahu' } },
  { code: 'KE', short: { ta: 'கே', en: 'Ke' }, full: { ta: 'கேது', en: 'Ketu' } },
  { code: 'MN', short: { ta: 'மா', en: 'Mn' }, full: { ta: 'மாந்தி', en: 'Mandi' } },
];

import { INDIA_LOCATIONS } from './indiaLocations';

export const LOCATIONS: LocationInfo[] = INDIA_LOCATIONS;

export const MUHURTHAM_CATEGORIES: { key: MuhurthamCategory; label: BilingualText }[] = [
  { key: 'marriage', label: { ta: 'திருமணம்', en: 'Marriage' } },
  { key: 'engagement', label: { ta: 'நிச்சயதார்த்தம்', en: 'Engagement' } },
  { key: 'housewarming', label: { ta: 'கிரகப்பிரவேசம்', en: 'Housewarming' } },
  { key: 'vehicle_purchase', label: { ta: 'வாகனம் வாங்குதல்', en: 'Vehicle Purchase' } },
  { key: 'business_opening', label: { ta: 'தொழில் தொடக்கம்', en: 'Business Opening' } },
  { key: 'ear_piercing', label: { ta: 'காதணி விழா', en: 'Ear Piercing' } },
  { key: 'naming_ceremony', label: { ta: 'பெயர் சூட்டு விழா', en: 'Naming Ceremony' } },
  { key: 'upanayanam', label: { ta: 'உபநயனம்', en: 'Upanayanam' } },
  { key: 'bhoomi_pooja', label: { ta: 'பூமி பூஜை', en: 'Bhoomi Pooja' } },
  { key: 'vastu', label: { ta: 'வாஸ்து நாட்கள்', en: 'Vastu' } },
];

export const VRATHAM_TYPES: { key: VrathamType; label: BilingualText }[] = [
  { key: 'amavasai', label: { ta: 'அமாவாசை', en: 'Amavasai' } },
  { key: 'pournami', label: { ta: 'பௌர்ணமி', en: 'Pournami' } },
  { key: 'ekadashi', label: { ta: 'ஏகாதசி', en: 'Ekadashi' } },
  { key: 'pradosham', label: { ta: 'பிரதோஷம்', en: 'Pradosham' } },
  { key: 'sashti', label: { ta: 'சஷ்டி', en: 'Sashti' } },
  { key: 'sankatahara_chaturthi', label: { ta: 'சங்கடஹர சதுர்த்தி', en: 'Sankatahara Chaturthi' } },
  { key: 'krittikai', label: { ta: 'கிருத்திகை', en: 'Krittikai' } },
  { key: 'shivaratri', label: { ta: 'சிவராத்திரி', en: 'Shivaratri' } },
  { key: 'navaratri', label: { ta: 'நவராத்திரி', en: 'Navaratri' } },
];

export const ASTROLOGER_SERVICES: { key: AstrologerServiceKey; label: BilingualText }[] = [
  { key: 'jathagam', label: { ta: 'ஜாதகம்', en: 'Jathagam' } },
  { key: 'marriage_compatibility', label: { ta: 'திருமணப் பொருத்தம்', en: 'Marriage Compatibility' } },
  { key: 'numerology', label: { ta: 'எண் கணிதம்', en: 'Numerology' } },
  { key: 'prasannam', label: { ta: 'பிரசன்னம்', en: 'Prasannam' } },
  { key: 'vastu', label: { ta: 'வாஸ்து', en: 'Vastu' } },
  { key: 'dosha_pariharam', label: { ta: 'தோஷம் / பரிகாரம்', en: 'Dosha / Pariharam' } },
  { key: 'gochara', label: { ta: 'கோச்சார பலன்', en: 'Gochara' } },
];

export const TRANSIT_PLANETS: { key: TransitPlanetKey; label: BilingualText }[] = [
  { key: 'guru', label: { ta: 'குரு பெயர்ச்சி', en: 'Guru Peyarchi (Jupiter)' } },
  { key: 'sani', label: { ta: 'சனி பெயர்ச்சி', en: 'Sani Peyarchi (Saturn)' } },
  { key: 'rahu', label: { ta: 'ராகு பெயர்ச்சி', en: 'Rahu Peyarchi' } },
  { key: 'ketu', label: { ta: 'கேது பெயர்ச்சி', en: 'Ketu Peyarchi' } },
  { key: 'mars', label: { ta: 'செவ்வாய் பெயர்ச்சி', en: 'Mars Transit' } },
  { key: 'sun', label: { ta: 'சூரிய பெயர்ச்சி', en: 'Sun Transit' } },
  { key: 'mercury', label: { ta: 'புதன் பெயர்ச்சி', en: 'Mercury Transit' } },
  { key: 'venus', label: { ta: 'சுக்கிரன் பெயர்ச்சி', en: 'Venus Transit' } },
];

export const EMPTY_CHART: SouthIndianChartData = {
  1: [], 2: [], 3: [], 4: [], 5: [], 6: [],
  7: [], 8: [], 9: [], 10: [], 11: [], 12: [],
};

export const HORAI_PLANETS: BilingualText[] = [
  { ta: 'சூரியன் ஹோரை', en: 'Sun Horai' },
  { ta: 'சுக்கிரன் ஹோரை', en: 'Venus Horai' },
  { ta: 'புதன் ஹோரை', en: 'Mercury Horai' },
  { ta: 'சந்திரன் ஹோரை', en: 'Moon Horai' },
  { ta: 'சனி ஹோரை', en: 'Saturn Horai' },
  { ta: 'குரு ஹோரை', en: 'Jupiter Horai' },
  { ta: 'செவ்வாய் ஹோரை', en: 'Mars Horai' },
];
