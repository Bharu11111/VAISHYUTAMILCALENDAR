import type { BilingualText, LocationInfo } from '@mithra/types';

export interface IndiaStateInfo {
  code: string;
  isUT: boolean;
  name: BilingualText;
}

export interface IndiaLocationEntry extends LocationInfo {
  countryCode: 'IN';
  country: BilingualText;
  stateCode: string;
  elevationM: number;
  isGps?: boolean;
}

export const INDIA_COUNTRY: BilingualText = { ta: 'இந்தியா', en: 'India' };

/**
 * Complete list of all 28 Indian States and 8 Union Territories (36 total).
 * Tamil Nadu is placed first for Tamil Calendar convenience; remaining entries are sorted alphabetically.
 */
export const INDIA_STATES_AND_UTS: IndiaStateInfo[] = [
  { code: 'TN', isUT: false, name: { ta: 'தமிழ்நாடு', en: 'Tamil Nadu' } },
  { code: 'AN', isUT: true, name: { ta: 'அந்தமான் நிக்கோபார் தீவுகள்', en: 'Andaman and Nicobar Islands' } },
  { code: 'AP', isUT: false, name: { ta: 'ஆந்திரப் பிரதேசம்', en: 'Andhra Pradesh' } },
  { code: 'AR', isUT: false, name: { ta: 'அருணாச்சலப் பிரதேசம்', en: 'Arunachal Pradesh' } },
  { code: 'AS', isUT: false, name: { ta: 'அசாம்', en: 'Assam' } },
  { code: 'BR', isUT: false, name: { ta: 'பீகார்', en: 'Bihar' } },
  { code: 'CH', isUT: true, name: { ta: 'சண்டிகர்', en: 'Chandigarh' } },
  { code: 'CG', isUT: false, name: { ta: 'சத்தீஸ்கர்', en: 'Chhattisgarh' } },
  { code: 'DN', isUT: true, name: { ta: 'தாத்ரா & நகர் ஹவேலி மற்றும் தாமன் & தியூ', en: 'Dadra and Nagar Haveli and Daman and Diu' } },
  { code: 'DL', isUT: true, name: { ta: 'டெல்லி (NCT)', en: 'Delhi' } },
  { code: 'GA', isUT: false, name: { ta: 'கோவா', en: 'Goa' } },
  { code: 'GJ', isUT: false, name: { ta: 'குஜராத்', en: 'Gujarat' } },
  { code: 'HR', isUT: false, name: { ta: 'ஹரியானா', en: 'Haryana' } },
  { code: 'HP', isUT: false, name: { ta: 'இமாச்சலப் பிரதேசம்', en: 'Himachal Pradesh' } },
  { code: 'JK', isUT: true, name: { ta: 'ஜம்மு & காஷ்மீர்', en: 'Jammu and Kashmir' } },
  { code: 'JH', isUT: false, name: { ta: 'ஜார்க்கண்ட்', en: 'Jharkhand' } },
  { code: 'KA', isUT: false, name: { ta: 'கர்நாடகா', en: 'Karnataka' } },
  { code: 'KL', isUT: false, name: { ta: 'கேரளா', en: 'Kerala' } },
  { code: 'LA', isUT: true, name: { ta: 'லடாக்', en: 'Ladakh' } },
  { code: 'LD', isUT: true, name: { ta: 'லட்சத்தீவு', en: 'Lakshadweep' } },
  { code: 'MP', isUT: false, name: { ta: 'மத்தியப் பிரதேசம்', en: 'Madhya Pradesh' } },
  { code: 'MH', isUT: false, name: { ta: 'மகாராஷ்டிரா', en: 'Maharashtra' } },
  { code: 'MN', isUT: false, name: { ta: 'மணிப்பூர்', en: 'Manipur' } },
  { code: 'ML', isUT: false, name: { ta: 'மேகாலயா', en: 'Meghalaya' } },
  { code: 'MZ', isUT: false, name: { ta: 'மிசோரம்', en: 'Mizoram' } },
  { code: 'NL', isUT: false, name: { ta: 'நாகாலாந்து', en: 'Nagaland' } },
  { code: 'OD', isUT: false, name: { ta: 'ஒடிசா', en: 'Odisha' } },
  { code: 'PY', isUT: true, name: { ta: 'புதுச்சேரி', en: 'Puducherry' } },
  { code: 'PB', isUT: false, name: { ta: 'பஞ்சாப்', en: 'Punjab' } },
  { code: 'RJ', isUT: false, name: { ta: 'ராஜஸ்தான்', en: 'Rajasthan' } },
  { code: 'SK', isUT: false, name: { ta: 'சிக்கிம்', en: 'Sikkim' } },
  { code: 'TS', isUT: false, name: { ta: 'தெலங்கானா', en: 'Telangana' } },
  { code: 'TR', isUT: false, name: { ta: 'திரிபுரா', en: 'Tripura' } },
  { code: 'UP', isUT: false, name: { ta: 'உத்தரப் பிரதேசம்', en: 'Uttar Pradesh' } },
  { code: 'UK', isUT: false, name: { ta: 'உத்தரகாண்ட்', en: 'Uttarakhand' } },
  { code: 'WB', isUT: false, name: { ta: 'மேற்கு வங்காளம்', en: 'West Bengal' } },
];

const STATE_MAP = new Map(INDIA_STATES_AND_UTS.map((s) => [s.code, s]));

// Compact tuple format: [id, stateCode, districtEn, districtTa, nameEn, nameTa, lat, lon, elevationM, isDefault?]
type RawCityTuple = [string, string, string, string, string, string, number, number, number, boolean?];

/**
 * Verified WGS84 geographic dataset covering all 36 Indian States & Union Territories,
 * all 38 Tamil Nadu districts with major towns (Pollachi default), and major districts/cities across India.
 * Timezone: Asia/Kolkata (IST, UTC+05:30).
 */
export const DEFAULT_TAMIL_NADU_COORDS = {
  id: 'chennai',
  cityName: 'Chennai, Tamil Nadu',
  latitude: 13.0827,
  longitude: 80.2707,
  elevationM: 6,
  timezone: 'Asia/Kolkata',
  utcOffset: '+05:30',
} as const;

export const DEFAULT_POLLACHI_COORDS = {
  id: 'pollachi',
  cityName: 'Pollachi, Tamil Nadu',
  latitude: 10.6580,
  longitude: 77.0080,
  elevationM: 293,
  timezone: 'Asia/Kolkata',
  utcOffset: '+05:30',
} as const;

const RAW_INDIA_CITIES: RawCityTuple[] = [
  // ==========================================================================
  // TAMIL NADU — ALL 38 DISTRICTS + MAJOR TOWNS (Chennai TN Standard Default)
  // ==========================================================================
  ['pollachi', 'TN', 'Coimbatore', 'கோயம்புத்தூர்', 'Pollachi', 'பொள்ளாச்சி', 10.6580, 77.0080, 293],
  ['coimbatore', 'TN', 'Coimbatore', 'கோயம்புத்தூர்', 'Coimbatore', 'கோயம்புத்தூர்', 11.0168, 76.9558, 411],
  ['mettupalayam', 'TN', 'Coimbatore', 'கோயம்புத்தூர்', 'Mettupalayam', 'மேட்டுப்பாளையம்', 11.2997, 76.9356, 314],
  ['valparai', 'TN', 'Coimbatore', 'கோயம்புத்தூர்', 'Valparai', 'வால்பாறை', 10.3270, 76.9554, 1193],
  ['sulur', 'TN', 'Coimbatore', 'கோயம்புத்தூர்', 'Sulur', 'சூலூர்', 11.0258, 77.1257, 340],
  ['kinathukadavu', 'TN', 'Coimbatore', 'கோயம்புத்தூர்', 'Kinathukadavu', 'கிணத்துக்கடவு', 10.8226, 77.0188, 308],
  ['tiruppur', 'TN', 'Tiruppur', 'திருப்பூர்', 'Tiruppur', 'திருப்பூர்', 11.1085, 77.3411, 295],
  ['udumalpet', 'TN', 'Tiruppur', 'திருப்பூர்', 'Udumalpet', 'உடுமலைப்பேட்டை', 10.5881, 77.2478, 368],
  ['avinashi', 'TN', 'Tiruppur', 'திருப்பூர்', 'Avinashi', 'அவிநாசி', 11.1926, 77.2686, 314],
  ['dharapuram', 'TN', 'Tiruppur', 'திருப்பூர்', 'Dharapuram', 'தாராபுரம்', 10.7383, 77.5322, 245],
  ['kangeyam', 'TN', 'Tiruppur', 'திருப்பூர்', 'Kangeyam', 'காங்கேயம்', 11.0056, 77.5624, 290],
  ['palladam', 'TN', 'Tiruppur', 'திருப்பூர்', 'Palladam', 'பல்லடம்', 10.9912, 77.2865, 325],
  ['chennai', 'TN', 'Chennai', 'சென்னை', 'Chennai', 'சென்னை', 13.0827, 80.2707, 6, true],
  ['tambaram', 'TN', 'Chengalpattu', 'செங்கல்பட்டு', 'Tambaram', 'தாம்பரம்', 12.9249, 80.1000, 32],
  ['chengalpattu', 'TN', 'Chengalpattu', 'செங்கல்பட்டு', 'Chengalpattu', 'செங்கல்பட்டு', 12.6921, 79.9764, 36],
  ['mahabalipuram', 'TN', 'Chengalpattu', 'செங்கல்பட்டு', 'Mamallapuram', 'மாமல்லபுரம்', 12.6269, 80.1927, 12],
  ['kanchipuram', 'TN', 'Kanchipuram', 'காஞ்சிபுரம்', 'Kanchipuram', 'காஞ்சிபுரம்', 12.8342, 79.7036, 83],
  ['sriperumbudur', 'TN', 'Kanchipuram', 'காஞ்சிபுரம்', 'Sriperumbudur', 'ஸ்ரீபெரும்புதூர்', 12.9675, 79.9419, 37],
  ['tiruvallur', 'TN', 'Tiruvallur', 'திருவள்ளூர்', 'Tiruvallur', 'திருவள்ளூர்', 13.1439, 79.9089, 47],
  ['avadi', 'TN', 'Tiruvallur', 'திருவள்ளூர்', 'Avadi', 'ஆவடி', 13.1067, 80.0970, 26],
  ['tiruttani', 'TN', 'Tiruvallur', 'திருவள்ளூர்', 'Tiruttani', 'திருத்தணி', 13.1746, 79.6117, 76],
  ['madurai', 'TN', 'Madurai', 'மதுரை', 'Madurai', 'மதுரை', 9.9252, 78.1198, 134],
  ['melur', 'TN', 'Madurai', 'மதுரை', 'Melur', 'மேலூர்', 10.0315, 78.3388, 149],
  ['usilampatti', 'TN', 'Madurai', 'மதுரை', 'Usilampatti', 'உசிலம்பட்டி', 9.9652, 77.7885, 201],
  ['trichy', 'TN', 'Tiruchirappalli', 'திருச்சிராப்பள்ளி', 'Tiruchirappalli (Trichy)', 'திருச்சிராப்பள்ளி (திருச்சி)', 10.7905, 78.7047, 88],
  ['srirangam', 'TN', 'Tiruchirappalli', 'திருச்சிராப்பள்ளி', 'Srirangam', 'ஸ்ரீரங்கம்', 10.8626, 78.6932, 79],
  ['salem', 'TN', 'Salem', 'சேலம்', 'Salem', 'சேலம்', 11.6643, 78.1460, 278],
  ['mettur', 'TN', 'Salem', 'சேலம்', 'Mettur', 'மேட்டூர்', 11.7863, 77.8008, 228],
  ['attur', 'TN', 'Salem', 'சேலம்', 'Attur', 'ஆத்தூர்', 11.5966, 78.6006, 214],
  ['erode', 'TN', 'Erode', 'ஈரோடு', 'Erode', 'ஈரோடு', 11.3410, 77.7172, 183],
  ['gobichettipalayam', 'TN', 'Erode', 'ஈரோடு', 'Gobichettipalayam', 'கோபிசெட்டிபாளையம்', 11.4549, 77.4422, 213],
  ['sathyamangalam', 'TN', 'Erode', 'ஈரோடு', 'Sathyamangalam', 'சத்தியமங்கலம்', 11.5052, 77.2384, 238],
  ['bhavani', 'TN', 'Erode', 'ஈரோடு', 'Bhavani', 'பவானி', 11.4455, 77.6820, 193],
  ['thanjavur', 'TN', 'Thanjavur', 'தஞ்சாவூர்', 'Thanjavur', 'தஞ்சாவூர்', 10.7870, 79.1378, 59],
  ['kumbakonam', 'TN', 'Thanjavur', 'தஞ்சாவூர்', 'Kumbakonam', 'கும்பகோணம்', 10.9602, 79.3845, 26],
  ['pattukkottai', 'TN', 'Thanjavur', 'தஞ்சாவூர்', 'Pattukkottai', 'பட்டுக்கோட்டை', 10.4239, 79.3189, 25],
  ['tirunelveli', 'TN', 'Tirunelveli', 'திருநெல்வேலி', 'Tirunelveli', 'திருநெல்வேலி', 8.7139, 77.7567, 47],
  ['ambasamudram', 'TN', 'Tirunelveli', 'திருநெல்வேலி', 'Ambasamudram', 'அம்பாசமுத்திரம்', 8.7107, 77.4526, 74],
  ['tenkasi', 'TN', 'Tenkasi', 'தென்காசி', 'Tenkasi', 'தென்காசி', 8.9594, 77.3161, 143],
  ['courtallam', 'TN', 'Tenkasi', 'தென்காசி', 'Courtallam', 'குற்றாலம்', 8.9341, 77.2778, 167],
  ['sankarankovil', 'TN', 'Tenkasi', 'தென்காசி', 'Sankarankovil', 'சங்கரன்கோவில்', 9.1726, 77.5453, 144],
  ['thoothukudi', 'TN', 'Thoothukudi', 'தூத்துக்குடி', 'Thoothukudi', 'தூத்துக்குடி', 8.7642, 78.1348, 4],
  ['tiruchendur', 'TN', 'Thoothukudi', 'தூத்துக்குடி', 'Tiruchendur', 'திருச்செந்தூர்', 8.4946, 78.1219, 8],
  ['kovilpatti', 'TN', 'Thoothukudi', 'தூத்துக்குடி', 'Kovilpatti', 'கோவில்பட்டி', 9.1715, 77.8696, 106],
  ['nagercoil', 'TN', 'Kanniyakumari', 'கன்னியாகுமரி', 'Nagercoil', 'நாகர்கோவில்', 8.1833, 77.4119, 40],
  ['kanyakumari', 'TN', 'Kanniyakumari', 'கன்னியாகுமரி', 'Kanniyakumari', 'கன்னியாகுமரி', 8.0883, 77.5385, 30],
  ['dindigul', 'TN', 'Dindigul', 'திண்டுக்கல்', 'Dindigul', 'திண்டுக்கல்', 10.3624, 77.9695, 268],
  ['palani', 'TN', 'Dindigul', 'திண்டுக்கல்', 'Palani', 'பழனி', 10.4500, 77.5161, 322],
  ['kodaikanal', 'TN', 'Dindigul', 'திண்டுக்கல்', 'Kodaikanal', 'கொடைக்கானல்', 10.2381, 77.4892, 2133],
  ['theni', 'TN', 'Theni', 'தேனி', 'Theni', 'தேனி', 10.0104, 77.4768, 292],
  ['karur', 'TN', 'Karur', 'கரூர்', 'Karur', 'கரூர்', 10.9601, 78.0766, 122],
  ['kulithalai', 'TN', 'Karur', 'கரூர்', 'Kulithalai', 'குளித்தலை', 10.9355, 78.4148, 102],
  ['aravakurichi', 'TN', 'Karur', 'கரூர்', 'Aravakurichi', 'அரவக்குறிச்சி', 10.7745, 77.9123, 185],
  ['krishnarayapuram', 'TN', 'Karur', 'கரூர்', 'Krishnarayapuram', 'கிருஷ்ணராயபுரம்', 10.9557, 78.2683, 112],
  ['pugalur', 'TN', 'Karur', 'கரூர்', 'Pugalur', 'புகளூர்', 11.0643, 78.0061, 132],
  ['namakkal', 'TN', 'Namakkal', 'நாமக்கல்', 'Namakkal', 'நாமக்கல்', 11.2189, 78.1677, 218],
  ['tiruchengode', 'TN', 'Namakkal', 'நாமக்கல்', 'Tiruchengode', 'திருச்செங்கோடு', 11.3790, 77.8944, 241],
  ['ooty', 'TN', 'The Nilgiris', 'நீலகிரி', 'Udhagamandalam (Ooty)', 'உதகமண்டலம் (ஊட்டி)', 11.4102, 76.6950, 2240],
  ['coonoor', 'TN', 'The Nilgiris', 'நீலகிரி', 'Coonoor', 'குன்னூர்', 11.3530, 76.7959, 1850],
  ['vellore', 'TN', 'Vellore', 'வேலூர்', 'Vellore', 'வேலூர்', 12.9165, 79.1325, 216],
  ['ranipet', 'TN', 'Ranipet', 'ராணிப்பேட்டை', 'Ranipet', 'ராணிப்பேட்டை', 12.9222, 79.3333, 160],
  ['tirupattur_tn', 'TN', 'Tirupattur', 'திருப்பத்தூர்', 'Tirupattur', 'திருப்பத்தூர்', 12.4950, 78.5678, 387],
  ['ambur', 'TN', 'Tirupattur', 'திருப்பத்தூர்', 'Ambur', 'ஆம்பூர்', 12.7916, 78.7167, 316],
  ['tiruvannamalai', 'TN', 'Tiruvannamalai', 'திருவண்ணாமலை', 'Tiruvannamalai', 'திருவண்ணாமலை', 12.2253, 79.0747, 171],
  ['krishnagiri', 'TN', 'Krishnagiri', 'கிருஷ்ணகிரி', 'Krishnagiri', 'கிருஷ்ணகிரி', 12.5186, 78.2137, 631],
  ['hosur', 'TN', 'Krishnagiri', 'கிருஷ்ணகிரி', 'Hosur', 'ஓசூர்', 12.7409, 77.8253, 879],
  ['dharmapuri', 'TN', 'Dharmapuri', 'தர்மபுரி', 'Dharmapuri', 'தர்மபுரி', 12.1211, 78.1582, 468],
  ['cuddalore', 'TN', 'Cuddalore', 'கடலூர்', 'Cuddalore', 'கடலூர்', 11.7480, 79.7714, 6],
  ['chidambaram', 'TN', 'Cuddalore', 'கடலூர்', 'Chidambaram', 'சிதம்பரம்', 11.3992, 79.6935, 11],
  ['villupuram', 'TN', 'Viluppuram', 'விழுப்புரம்', 'Viluppuram', 'விழுப்புரம்', 11.9401, 79.4861, 43],
  ['kallakurichi', 'TN', 'Kallakurichi', 'கள்ளக்குறிச்சி', 'Kallakurichi', 'கள்ளக்குறிச்சி', 11.7384, 78.9639, 134],
  ['tiruvarur', 'TN', 'Tiruvarur', 'திருவாரூர்', 'Tiruvarur', 'திருவாரூர்', 10.7727, 79.6368, 12],
  ['nagapattinam', 'TN', 'Nagapattinam', 'நாகப்பட்டினம்', 'Nagapattinam', 'நாகப்பட்டினம்', 10.7672, 79.8449, 9],
  ['mayiladuthurai', 'TN', 'Mayiladuthurai', 'மயிலாடுதுறை', 'Mayiladuthurai', 'மயிலாடுதுறை', 11.1018, 79.6520, 11],
  ['ariyalur', 'TN', 'Ariyalur', 'அரியலூர்', 'Ariyalur', 'அரியலூர்', 11.1401, 79.0786, 76],
  ['perambalur', 'TN', 'Perambalur', 'பெரம்பலூர்', 'Perambalur', 'பெரம்பலூர்', 11.2342, 78.8807, 143],
  ['pudukkottai', 'TN', 'Pudukkottai', 'புதுக்கோட்டை', 'Pudukkottai', 'புதுக்கோட்டை', 10.3833, 78.8001, 100],
  ['sivaganga', 'TN', 'Sivaganga', 'சிவகங்கை', 'Sivaganga', 'சிவகங்கை', 9.8433, 78.4809, 102],
  ['karaikudi', 'TN', 'Sivaganga', 'சிவகங்கை', 'Karaikudi', 'காரைக்குடி', 10.0735, 78.7732, 82],
  ['ramanathapuram', 'TN', 'Ramanathapuram', 'ராமநாதபுரம்', 'Ramanathapuram', 'ராமநாதபுரம்', 9.3639, 78.8395, 7],
  ['rameswaram', 'TN', 'Ramanathapuram', 'ராமநாதபுரம்', 'Rameswaram', 'ராமேஸ்வரம்', 9.2876, 79.3129, 10],
  ['virudhunagar', 'TN', 'Virudhunagar', 'விருதுநகர்', 'Virudhunagar', 'விருதுநகர்', 9.5680, 77.9624, 102],
  ['sivakasi', 'TN', 'Virudhunagar', 'விருதுநகர்', 'Sivakasi', 'சிவகாசி', 9.4533, 77.8024, 101],
  ['rajapalayam', 'TN', 'Virudhunagar', 'விருதுநகர்', 'Rajapalayam', 'ராஜபாளையம்', 9.4515, 77.5543, 146],

  // ==========================================================================
  // KARNATAKA
  // ==========================================================================
  ['bengaluru', 'KA', 'Bengaluru Urban', 'பெங்களூரு நகர்ப்புறம்', 'Bengaluru', 'பெங்களூரு', 12.9716, 77.5946, 920],
  ['mysuru', 'KA', 'Mysuru', 'மைசூரு', 'Mysuru', 'மைசூரு', 12.2958, 76.6394, 763],
  ['mangaluru', 'KA', 'Dakshina Kannada', 'தட்சிண கன்னடா', 'Mangaluru', 'மங்களூரு', 12.9141, 74.8560, 22],
  ['hubballi', 'KA', 'Dharwad', 'தார்வாட்', 'Hubballi', 'ஹுப்பள்ளி', 15.3647, 75.1240, 671],
  ['belagavi', 'KA', 'Belagavi', 'பெலகாவி', 'Belagavi', 'பெலகாவி', 15.8497, 74.4977, 784],
  ['udupi', 'KA', 'Udupi', 'உடுப்பி', 'Udupi', 'உடுப்பி', 13.3409, 74.7421, 27],

  // ==========================================================================
  // KERALA
  // ==========================================================================
  ['thiruvananthapuram', 'KL', 'Thiruvananthapuram', 'திருவனந்தபுரம்', 'Thiruvananthapuram', 'திருவனந்தபுரம்', 8.5241, 76.9366, 10],
  ['kochi', 'KL', 'Ernakulam', 'எர்ணாகுளம்', 'Kochi', 'கொச்சி', 9.9312, 76.2673, 5],
  ['kozhikode', 'KL', 'Kozhikode', 'கோழிக்கோடு', 'Kozhikode', 'கோழிக்கோடு', 11.2588, 75.7804, 5],
  ['thrissur', 'KL', 'Thrissur', 'திருச்சூர்', 'Thrissur', 'திருச்சூர்', 10.5276, 76.2144, 28],
  ['guruvayur', 'KL', 'Thrissur', 'திருச்சூர்', 'Guruvayur', 'குருவாயூர்', 10.5940, 76.0411, 14],
  ['palakkad', 'KL', 'Palakkad', 'பாலக்காடு', 'Palakkad', 'பாலக்காடு', 10.7867, 76.6548, 84],
  ['kollam', 'KL', 'Kollam', 'கொல்லம்', 'Kollam', 'கொல்லம்', 8.8932, 76.6141, 6],
  ['kannur', 'KL', 'Kannur', 'கண்ணூர்', 'Kannur', 'கண்ணூர்', 11.8745, 75.3704, 12],

  // ==========================================================================
  // ANDHRA PRADESH & TELANGANA
  // ==========================================================================
  ['visakhapatnam', 'AP', 'Visakhapatnam', 'விசாகப்பட்டினம்', 'Visakhapatnam', 'விசாகப்பட்டினம்', 17.6868, 83.2185, 45],
  ['vijayawada', 'AP', 'NTR', 'என்.டி.ஆர்', 'Vijayawada', 'விஜயவாடா', 16.5062, 80.6480, 23],
  ['tirupati', 'AP', 'Tirupati', 'திருப்பதி', 'Tirupati', 'திருப்பதி', 13.6288, 79.4192, 161],
  ['guntur', 'AP', 'Guntur', 'குண்டூர்', 'Guntur', 'குண்டூர்', 16.3067, 80.4365, 33],
  ['nellore', 'AP', 'SPSR Nellore', 'நெல்லூர்', 'Nellore', 'நெல்லூர்', 14.4426, 79.9865, 19],
  ['kurnool', 'AP', 'Kurnool', 'கர்னூல்', 'Kurnool', 'கர்னூல்', 15.8281, 78.0373, 273],
  ['hyderabad', 'TS', 'Hyderabad', 'ஹைதராபாத்', 'Hyderabad', 'ஹைதராபாத்', 17.3850, 78.4867, 505],
  ['warangal', 'TS', 'Warangal', 'வாரங்கல்', 'Warangal', 'வாரங்கல்', 17.9689, 79.5941, 302],
  ['nizamabad', 'TS', 'Nizamabad', 'நிஜாமாபாத்', 'Nizamabad', 'நிஜாமாபாத்', 18.6725, 78.0941, 395],

  // ==========================================================================
  // MAHARASHTRA & GOA
  // ==========================================================================
  ['mumbai', 'MH', 'Mumbai', 'மும்பை', 'Mumbai', 'மும்பை', 19.0760, 72.8777, 14],
  ['thane', 'MH', 'Thane', 'தானே', 'Thane', 'தானே', 19.2183, 72.9781, 11],
  ['navi_mumbai', 'MH', 'Thane', 'தானே', 'Navi Mumbai', 'நவி மும்பை', 19.0330, 73.0297, 14],
  ['pune', 'MH', 'Pune', 'புனே', 'Pune', 'புனே', 18.5204, 73.8567, 560],
  ['nagpur', 'MH', 'Nagpur', 'நாக்பூர்', 'Nagpur', 'நாக்பூர்', 21.1458, 79.0882, 310],
  ['nashik', 'MH', 'Nashik', 'நாசிக்', 'Nashik', 'நாசிக்', 19.9975, 73.7898, 584],
  ['chhatrapati_sambhajinagar', 'MH', 'Chhatrapati Sambhajinagar', 'சத்ரபதி சம்பாஜிநகர்', 'Chhatrapati Sambhajinagar', 'சத்ரபதி சம்பாஜிநகர்', 19.8762, 75.3433, 568],
  ['kolhapur', 'MH', 'Kolhapur', 'கோலாப்பூர்', 'Kolhapur', 'கோலாப்பூர்', 16.7050, 74.2433, 569],
  ['panaji', 'GA', 'North Goa', 'வடக்கு கோவா', 'Panaji', 'பனாஜி', 15.4909, 73.8278, 7],
  ['margao', 'GA', 'South Goa', 'தெற்கு கோவா', 'Margao', 'மட்காவ்', 15.2832, 73.9862, 10],

  // ==========================================================================
  // DELHI, UTTAR PRADESH, HARYANA, PUNJAB, CHANDIGARH, RAJASTHAN, UTTARAKHAND, HIMACHAL
  // ==========================================================================
  ['delhi', 'DL', 'New Delhi', 'புது டெல்லி', 'New Delhi', 'புது டெல்லி', 28.6139, 77.2090, 216],
  ['central_delhi', 'DL', 'Central Delhi', 'மத்திய டெல்லி', 'Delhi', 'டெல்லி', 28.7041, 77.1025, 216],
  ['lucknow', 'UP', 'Lucknow', 'லக்னோ', 'Lucknow', 'லக்னோ', 26.8467, 80.9462, 123],
  ['varanasi', 'UP', 'Varanasi', 'வாரணாசி', 'Varanasi (Kashi)', 'வாரணாசி (காசி)', 25.3176, 82.9739, 81],
  ['prayagraj', 'UP', 'Prayagraj', 'பிரயாக்ராஜ்', 'Prayagraj', 'பிரயாக்ராஜ்', 25.4358, 81.8463, 98],
  ['ayodhya', 'UP', 'Ayodhya', 'அயோத்தி', 'Ayodhya', 'அயோத்தி', 26.7922, 82.1998, 93],
  ['kanpur', 'UP', 'Kanpur Nagar', 'கான்பூர்', 'Kanpur', 'கான்பூர்', 26.4499, 80.3319, 126],
  ['agra', 'UP', 'Agra', 'ஆக்ரா', 'Agra', 'ஆக்ரா', 27.1767, 78.0081, 171],
  ['noida', 'UP', 'Gautam Buddha Nagar', 'கௌதம் புத்த நகர்', 'Noida', 'நொய்டா', 28.5355, 77.3910, 200],
  ['mathura', 'UP', 'Mathura', 'மதுரா', 'Mathura', 'மதுரா', 27.4924, 77.6737, 174],
  ['gurugram', 'HR', 'Gurugram', 'குருகிராம்', 'Gurugram', 'குருகிராம்', 28.4595, 77.0266, 217],
  ['faridabad', 'HR', 'Faridabad', 'பரிதாபாத்', 'Faridabad', 'பரிதாபாத்', 28.4089, 77.3178, 198],
  ['kurukshetra', 'HR', 'Kurukshetra', 'குருக்ஷேத்திரம்', 'Kurukshetra', 'குருக்ஷேத்திரம்', 29.9695, 76.8783, 257],
  ['chandigarh', 'CH', 'Chandigarh', 'சண்டிகர்', 'Chandigarh', 'சண்டிகர்', 30.7333, 76.7794, 321],
  ['amritsar', 'PB', 'Amritsar', 'அமிர்தசரஸ்', 'Amritsar', 'அமிர்தசரஸ்', 31.6340, 74.8723, 234],
  ['ludhiana', 'PB', 'Ludhiana', 'லூதியானா', 'Ludhiana', 'லூதியானா', 30.9010, 75.8573, 252],
  ['jalandhar', 'PB', 'Jalandhar', 'ஜலந்தர்', 'Jalandhar', 'ஜலந்தர்', 31.3260, 75.5762, 228],
  ['jaipur', 'RJ', 'Jaipur', 'ஜெய்ப்பூர்', 'Jaipur', 'ஜெய்ப்பூர்', 26.9124, 75.7873, 431],
  ['jodhpur', 'RJ', 'Jodhpur', 'ஜோத்பூர்', 'Jodhpur', 'ஜோத்பூர்', 26.2389, 73.0243, 231],
  ['udaipur', 'RJ', 'Udaipur', 'உதய்ப்பூர்', 'Udaipur', 'உதய்ப்பூர்', 24.5854, 73.7125, 598],
  ['kota', 'RJ', 'Kota', 'கோட்டா', 'Kota', 'கோட்டா', 25.2138, 75.8648, 271],
  ['dehradun', 'UK', 'Dehradun', 'டேராடூன்', 'Dehradun', 'டேராடூன்', 30.3165, 78.0322, 640],
  ['haridwar', 'UK', 'Haridwar', 'ஹரித்துவார்', 'Haridwar', 'ஹரித்துவார்', 29.9457, 78.1642, 314],
  ['rishikesh', 'UK', 'Dehradun', 'டேராடூன்', 'Rishikesh', 'ரிஷிகேஷ்', 30.0869, 78.2676, 372],
  ['shimla', 'HP', 'Shimla', 'சிம்லா', 'Shimla', 'சிம்லா', 31.1048, 77.1734, 2276],
  ['dharamshala', 'HP', 'Kangra', 'காங்க்ரா', 'Dharamshala', 'தர்மசாலா', 32.2190, 76.3234, 1457],

  // ==========================================================================
  // GUJARAT, MADHYA PRADESH, CHHATTISGARH
  // ==========================================================================
  ['ahmedabad', 'GJ', 'Ahmedabad', 'அகமதாபாத்', 'Ahmedabad', 'அகமதாபாத்', 23.0225, 72.5714, 53],
  ['surat', 'GJ', 'Surat', 'சூரத்', 'Surat', 'சூரத்', 21.1702, 72.8311, 13],
  ['vadodara', 'GJ', 'Vadodara', 'வதோதரா', 'Vadodara', 'வதோதரா', 22.3072, 73.1812, 39],
  ['rajkot', 'GJ', 'Rajkot', 'ராஜ்கோட்', 'Rajkot', 'ராஜ்கோட்', 22.3039, 70.8022, 128],
  ['dwarka_gj', 'GJ', 'Devbhumi Dwarka', 'தேவபூமி துவாரகா', 'Dwarka', 'துவாரகா', 22.2442, 68.9685, 8],
  ['bhopal', 'MP', 'Bhopal', 'போபால்', 'Bhopal', 'போபால்', 23.2599, 77.4126, 527],
  ['indore', 'MP', 'Indore', 'இந்தூர்', 'Indore', 'இந்தூர்', 22.7196, 75.8577, 553],
  ['ujjain', 'MP', 'Ujjain', 'உஜ்ஜயினி', 'Ujjain', 'உஜ்ஜயினி', 23.1765, 75.7885, 494],
  ['jabalpur', 'MP', 'Jabalpur', 'ஜபல்பூர்', 'Jabalpur', 'ஜபல்பூர்', 23.1815, 79.9864, 412],
  ['gwalior', 'MP', 'Gwalior', 'குவாலியர்', 'Gwalior', 'குவாலியர்', 26.2183, 78.1828, 197],
  ['raipur', 'CG', 'Raipur', 'ராய்ப்பூர்', 'Raipur', 'ராய்ப்பூர்', 21.2514, 81.6296, 298],
  ['bilaspur_cg', 'CG', 'Bilaspur', 'பிலாஸ்பூர்', 'Bilaspur', 'பிலாஸ்பூர்', 22.0797, 82.1409, 264],

  // ==========================================================================
  // WEST BENGAL, ODISHA, BIHAR, JHARKHAND
  // ==========================================================================
  ['kolkata', 'WB', 'Kolkata', 'கொல்கத்தா', 'Kolkata', 'கொல்கத்தா', 22.5726, 88.3639, 9],
  ['howrah', 'WB', 'Howrah', 'ஹவுரா', 'Howrah', 'ஹவுரா', 22.5958, 88.2636, 12],
  ['siliguri', 'WB', 'Darjeeling', 'டார்ஜிலிங்', 'Siliguri', 'சிலிகுரி', 26.7271, 88.3953, 122],
  ['durgapur', 'WB', 'Paschim Bardhaman', 'மேற்கு வர்த்தமான்', 'Durgapur', 'துர்காபூர்', 23.5204, 87.3119, 65],
  ['bhubaneswar', 'OD', 'Khordha', 'கோர்தா', 'Bhubaneswar', 'புவனேஸ்வர்', 20.2961, 85.8245, 45],
  ['puri', 'OD', 'Puri', 'பூரி', 'Puri', 'பூரி', 19.8135, 85.8312, 6],
  ['cuttack', 'OD', 'Cuttack', 'கட்டாக்', 'Cuttack', 'கட்டாக்', 20.4625, 85.8830, 36],
  ['patna', 'BR', 'Patna', 'பாட்னா', 'Patna', 'பாட்னா', 25.5941, 85.1376, 53],
  ['gaya', 'BR', 'Gaya', 'கயா', 'Gaya', 'கயா', 24.7914, 85.0002, 111],
  ['ranchi', 'JH', 'Ranchi', 'ராஞ்சி', 'Ranchi', 'ராஞ்சி', 23.3441, 85.3096, 651],
  ['jamshedpur', 'JH', 'East Singhbhum', 'கிழக்கு சிங்பூம்', 'Jamshedpur', 'ஜாம்ஷெட்பூர்', 22.8046, 86.2029, 135],

  // ==========================================================================
  // NORTHEAST STATES (ALL 8)
  // ==========================================================================
  ['guwahati', 'AS', 'Kamrup Metropolitan', 'காம்ரூப்', 'Guwahati', 'கவுகாத்தி', 26.1445, 91.7362, 55],
  ['dibrugarh', 'AS', 'Dibrugarh', 'திப்ருகர்', 'Dibrugarh', 'திப்ருகர்', 27.4728, 94.9120, 108],
  ['itanagar', 'AR', 'Papum Pare', 'பாபும் பாரே', 'Itanagar', 'இட்டாநகர்', 27.0844, 93.6053, 320],
  ['imphal', 'MN', 'Imphal West', 'இம்பால் மேற்கு', 'Imphal', 'இம்பால்', 24.8170, 93.9368, 786],
  ['shillong', 'ML', 'East Khasi Hills', 'கிழக்கு காசி மலைகள்', 'Shillong', 'ஷில்லாங்', 25.5788, 91.8933, 1496],
  ['aizawl', 'MZ', 'Aizawl', 'ஐஸ்வால்', 'Aizawl', 'ஐஸ்வால்', 23.7271, 92.7176, 1132],
  ['kohima', 'NL', 'Kohima', 'கோஹிமா', 'Kohima', 'கோஹிமா', 25.6751, 94.1086, 1444],
  ['gangtok', 'SK', 'Gangtok', 'காங்டாக்', 'Gangtok', 'காங்டாக்', 27.3389, 88.6065, 1650],
  ['agartala', 'TR', 'West Tripura', 'மேற்கு திரிபுரா', 'Agartala', 'அகர்தலா', 23.8315, 91.2868, 13],

  // ==========================================================================
  // ALL REMAINING UNION TERRITORIES (Puducherry, J&K, Ladakh, A&N, DNHDD, Lakshadweep)
  // ==========================================================================
  ['puducherry', 'PY', 'Puducherry', 'புதுச்சேரி', 'Puducherry', 'புதுச்சேரி', 11.9416, 79.8083, 3],
  ['karaikal', 'PY', 'Karaikal', 'காரைக்கால்', 'Karaikal', 'காரைக்கால்', 10.9254, 79.8380, 4],
  ['srinagar', 'JK', 'Srinagar', 'ஸ்ரீநகர்', 'Srinagar', 'ஸ்ரீநகர்', 34.0837, 74.7973, 1585],
  ['jammu', 'JK', 'Jammu', 'ஜம்மு', 'Jammu', 'ஜம்மு', 32.7266, 74.8570, 327],
  ['leh', 'LA', 'Leh', 'லே', 'Leh', 'லே', 34.1526, 77.5771, 3524],
  ['port_blair', 'AN', 'South Andaman', 'தெற்கு அந்தமான்', 'Sri Vijaya Puram (Port Blair)', 'போர்ட் பிளேர்', 11.6234, 92.7265, 16],
  ['silvassa', 'DN', 'Dadra and Nagar Haveli', 'தாத்ரா & நகர் ஹவேலி', 'Silvassa', 'சில்வாசா', 20.2739, 73.0196, 32],
  ['daman', 'DN', 'Daman', 'தாமன்', 'Daman', 'தாமன்', 20.3974, 72.8328, 5],
  ['kavaratti', 'LD', 'Lakshadweep', 'லட்சத்தீவு', 'Kavaratti', 'கவரத்தி', 10.5669, 72.6420, 2],
];

export const INDIA_LOCATIONS: IndiaLocationEntry[] = RAW_INDIA_CITIES.map(
  ([id, stateCode, districtEn, districtTa, nameEn, nameTa, lat, lon, elevationM, isDefault]) => {
    const st = STATE_MAP.get(stateCode)!;
    // Approximate sunrise offset relative to Pollachi (77.0080°E): 4 min per degree longitude (informational only; actual engine calculates exact lat/lon)
    const sunriseOffsetMinutes = Math.round((77.0080 - lon) * 4);
    return {
      id,
      countryCode: 'IN',
      country: INDIA_COUNTRY,
      stateCode,
      state: st.name,
      district: { ta: districtTa, en: districtEn },
      name: { ta: nameTa, en: nameEn },
      lat,
      lon,
      elevationM,
      timezone: 'Asia/Kolkata',
      utcOffset: '+05:30',
      locationSource: isDefault ? 'DEFAULT' : 'MANUAL',
      sunriseOffsetMinutes,
      isDefault: Boolean(isDefault),
    };
  }
);

const INDIA_LOCATION_BY_ID = new Map(INDIA_LOCATIONS.map((loc) => [loc.id, loc]));

export function getDefaultIndiaLocation(): IndiaLocationEntry {
  return INDIA_LOCATION_BY_ID.get('chennai') ?? INDIA_LOCATIONS[0];
}

/**
 * Parses a GPS-generated location ID (`gps_<lat>_<lon>`) back into a full IndiaLocationEntry
 * matching the exact same structure as manual search selections.
 */
export function parseGpsLocationId(id?: string | null): IndiaLocationEntry | null {
  if (!id || !id.startsWith('gps_')) return null;
  const match = /^gps_(-?\d+(?:\.\d+)?)_(-?\d+(?:\.\d+)?)$/.exec(id.trim());
  if (!match) return null;
  const lat = Number(match[1]);
  const lon = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return null;
  }
  const { location: nearest, distanceKm } = findNearestIndiaLocation(lat, lon);
  return {
    id: `gps_${lat.toFixed(4)}_${lon.toFixed(4)}`,
    countryCode: 'IN',
    country: INDIA_COUNTRY,
    stateCode: nearest.stateCode,
    state: nearest.state,
    district: nearest.district,
    name: {
      ta: distanceKm <= 15 ? `${nearest.name.ta} (GPS)` : `${nearest.name.ta} அருகில் (GPS)`,
      en: distanceKm <= 15 ? `${nearest.name.en} (GPS)` : `Near ${nearest.name.en} (GPS)`,
    },
    lat,
    lon,
    elevationM: nearest.elevationM,
    timezone: 'Asia/Kolkata',
    utcOffset: '+05:30',
    locationSource: 'GPS',
    sunriseOffsetMinutes: Math.round((77.0080 - lon) * 4),
    isGps: true,
  };
}

/**
 * Strict location lookup by ID or `gps_<lat>_<lon>` — NEVER silently falls back to Pollachi.
 */
export function findIndiaLocationById(id?: string | null): IndiaLocationEntry | null {
  if (!id) return null;
  const normalized = id.trim();
  const exact = INDIA_LOCATION_BY_ID.get(normalized.toLowerCase());
  if (exact) return exact;
  return parseGpsLocationId(normalized);
}

export function resolveIndiaLocationById(id?: string | null): IndiaLocationEntry {
  if (!id) return getDefaultIndiaLocation();
  return findIndiaLocationById(id) ?? getDefaultIndiaLocation();
}

export function getDistrictsByState(stateCode: string): { en: string; ta: string }[] {
  const seen = new Map<string, { en: string; ta: string }>();
  for (const loc of INDIA_LOCATIONS) {
    if (loc.stateCode === stateCode && !seen.has(loc.district.en)) {
      seen.set(loc.district.en, { en: loc.district.en, ta: loc.district.ta });
    }
  }
  return Array.from(seen.values()).sort((a, b) => a.en.localeCompare(b.en));
}

export function getCitiesByStateAndDistrict(stateCode: string, districtEn?: string): IndiaLocationEntry[] {
  return INDIA_LOCATIONS.filter(
    (loc) => loc.stateCode === stateCode && (!districtEn || loc.district.en === districtEn)
  );
}

export function searchIndiaLocations(query: string, limit = 30): IndiaLocationEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return INDIA_LOCATIONS.slice(0, limit);
  const scored: { loc: IndiaLocationEntry; score: number }[] = [];
  for (const loc of INDIA_LOCATIONS) {
    const nEn = loc.name.en.toLowerCase();
    const nTa = loc.name.ta;
    const dEn = loc.district.en.toLowerCase();
    const dTa = loc.district.ta;
    const sEn = loc.state.en.toLowerCase();
    const sTa = loc.state.ta;
    let score = 0;
    if (nEn === q || nTa === query.trim()) score = 100;
    else if (nEn.startsWith(q) || nTa.startsWith(query.trim())) score = 80;
    else if (nEn.includes(q) || nTa.includes(query.trim())) score = 60;
    else if (dEn.startsWith(q) || dTa.startsWith(query.trim())) score = 45;
    else if (dEn.includes(q) || dTa.includes(query.trim())) score = 35;
    else if (sEn.includes(q) || sTa.includes(query.trim())) score = 20;
    if (score > 0) scored.push({ loc, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.loc.name.en.localeCompare(b.loc.name.en))
    .slice(0, limit)
    .map((s) => s.loc);
}

export function findNearestIndiaLocation(lat: number, lon: number): { location: IndiaLocationEntry; distanceKm: number } {
  const toRad = (d: number) => (d * Math.PI) / 180;
  let best = INDIA_LOCATIONS[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const loc of INDIA_LOCATIONS) {
    const dLat = toRad(loc.lat - lat);
    const dLon = toRad(loc.lon - lon);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat)) * Math.cos(toRad(loc.lat)) * Math.sin(dLon / 2) ** 2;
    const dist = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    if (dist < bestDist) {
      bestDist = dist;
      best = loc;
    }
  }
  return { location: best, distanceKm: Math.round(bestDist * 10) / 10 };
}

export interface BirthplaceCatalogEntry {
  id: string;
  countryCode: string;
  country: BilingualText;
  state: BilingualText;
  district: BilingualText;
  city: BilingualText;
  lat: number;
  lon: number;
  timezone: string;
}

/**
 * Verified global birthplace coordinates & IANA timezones (Tamil diaspora + international cities)
 * complementing INDIA_LOCATIONS so birthplaces outside India never fall back to Pollachi/IST.
 */
export const GLOBAL_BIRTH_CITIES: BirthplaceCatalogEntry[] = [
  { id: 'sg-singapore', countryCode: 'SG', country: { ta: 'சிங்கப்பூர்', en: 'Singapore' }, state: { ta: 'சிங்கப்பூர்', en: 'Singapore' }, district: { ta: 'மத்திய சிங்கப்பூர்', en: 'Central Singapore' }, city: { ta: 'சிங்கப்பூர்', en: 'Singapore' }, lat: 1.3521, lon: 103.8198, timezone: 'Asia/Singapore' },
  { id: 'my-kuala-lumpur', countryCode: 'MY', country: { ta: 'மலேசியா', en: 'Malaysia' }, state: { ta: 'கோலாலம்பூர்', en: 'Kuala Lumpur' }, district: { ta: 'கோலாலம்பூர்', en: 'Kuala Lumpur' }, city: { ta: 'கோலாலம்பூர்', en: 'Kuala Lumpur' }, lat: 3.1390, lon: 101.6869, timezone: 'Asia/Kuala_Lumpur' },
  { id: 'my-penang', countryCode: 'MY', country: { ta: 'மலேசியா', en: 'Malaysia' }, state: { ta: 'பினாங்கு', en: 'Penang' }, district: { ta: 'ஜார்ஜ் டவுன்', en: 'George Town' }, city: { ta: 'பினாங்கு', en: 'Penang' }, lat: 5.4141, lon: 100.3288, timezone: 'Asia/Kuala_Lumpur' },
  { id: 'lk-colombo', countryCode: 'LK', country: { ta: 'இலங்கை', en: 'Sri Lanka' }, state: { ta: 'மேல் மாகாணம்', en: 'Western Province' }, district: { ta: 'கொழும்பு', en: 'Colombo' }, city: { ta: 'கொழும்பு', en: 'Colombo' }, lat: 6.9271, lon: 79.8612, timezone: 'Asia/Colombo' },
  { id: 'lk-jaffna', countryCode: 'LK', country: { ta: 'இலங்கை', en: 'Sri Lanka' }, state: { ta: 'வடக்கு மாகாணம்', en: 'Northern Province' }, district: { ta: 'யாழ்ப்பாணம்', en: 'Jaffna' }, city: { ta: 'யாழ்ப்பாணம்', en: 'Jaffna' }, lat: 9.6615, lon: 80.0255, timezone: 'Asia/Colombo' },
  { id: 'ae-dubai', countryCode: 'AE', country: { ta: 'ஐக்கிய அரபு அமீரகம்', en: 'UAE' }, state: { ta: 'துபாய்', en: 'Dubai' }, district: { ta: 'துபாய்', en: 'Dubai' }, city: { ta: 'துபாய்', en: 'Dubai' }, lat: 25.2048, lon: 55.2708, timezone: 'Asia/Dubai' },
  { id: 'ae-abu-dhabi', countryCode: 'AE', country: { ta: 'ஐக்கிய அரபு அமீரகம்', en: 'UAE' }, state: { ta: 'அபுதாபி', en: 'Abu Dhabi' }, district: { ta: 'அபுதாபி', en: 'Abu Dhabi' }, city: { ta: 'அபுதாபி', en: 'Abu Dhabi' }, lat: 24.4539, lon: 54.3773, timezone: 'Asia/Dubai' },
  { id: 'qa-doha', countryCode: 'QA', country: { ta: 'கத்தார்', en: 'Qatar' }, state: { ta: 'தோஹா', en: 'Doha' }, district: { ta: 'தோஹா', en: 'Doha' }, city: { ta: 'தோஹா', en: 'Doha' }, lat: 25.2854, lon: 51.5310, timezone: 'Asia/Qatar' },
  { id: 'sa-riyadh', countryCode: 'SA', country: { ta: 'சவுதி அரேபியா', en: 'Saudi Arabia' }, state: { ta: 'ரியாத்', en: 'Riyadh' }, district: { ta: 'ரியாத்', en: 'Riyadh' }, city: { ta: 'ரியாத்', en: 'Riyadh' }, lat: 24.7136, lon: 46.6753, timezone: 'Asia/Riyadh' },
  { id: 'gb-london', countryCode: 'GB', country: { ta: 'இங்கிலாந்து', en: 'United Kingdom' }, state: { ta: 'இங்கிலாந்து', en: 'England' }, district: { ta: 'லண்டன்', en: 'Greater London' }, city: { ta: 'லண்டன்', en: 'London' }, lat: 51.5072, lon: -0.1276, timezone: 'Europe/London' },
  { id: 'us-new-york', countryCode: 'US', country: { ta: 'அமெரிக்கா', en: 'United States' }, state: { ta: 'நியூயார்க்', en: 'New York' }, district: { ta: 'நியூயார்க்', en: 'New York' }, city: { ta: 'நியூயார்க்', en: 'New York' }, lat: 40.7128, lon: -74.0060, timezone: 'America/New_York' },
  { id: 'us-san-jose', countryCode: 'US', country: { ta: 'அமெரிக்கா', en: 'United States' }, state: { ta: 'கலிபோர்னியா', en: 'California' }, district: { ta: 'சான்டா கிளாரா', en: 'Santa Clara' }, city: { ta: 'சான் ஜோஸ்', en: 'San Jose' }, lat: 37.3382, lon: -121.8863, timezone: 'America/Los_Angeles' },
  { id: 'us-dallas', countryCode: 'US', country: { ta: 'அமெரிக்கா', en: 'United States' }, state: { ta: 'டெக்சாஸ்', en: 'Texas' }, district: { ta: 'டல்லாஸ்', en: 'Dallas' }, city: { ta: 'டல்லாஸ்', en: 'Dallas' }, lat: 32.7767, lon: -96.7970, timezone: 'America/Chicago' },
  { id: 'ca-toronto', countryCode: 'CA', country: { ta: 'கனடா', en: 'Canada' }, state: { ta: 'ஒன்டாரியோ', en: 'Ontario' }, district: { ta: 'டொராண்டோ', en: 'Toronto' }, city: { ta: 'டொராண்டோ', en: 'Toronto' }, lat: 43.6532, lon: -79.3832, timezone: 'America/Toronto' },
  { id: 'au-sydney', countryCode: 'AU', country: { ta: 'ஆஸ்திரேலியா', en: 'Australia' }, state: { ta: 'நியூ சவுத் வேல்ஸ்', en: 'New South Wales' }, district: { ta: 'சிட்னி', en: 'Sydney' }, city: { ta: 'சிட்னி', en: 'Sydney' }, lat: -33.8688, lon: 151.2093, timezone: 'Australia/Sydney' },
  { id: 'au-melbourne', countryCode: 'AU', country: { ta: 'ஆஸ்திரேலியா', en: 'Australia' }, state: { ta: 'விக்டோரியா', en: 'Victoria' }, district: { ta: 'மெல்போர்ன்', en: 'Melbourne' }, city: { ta: 'மெல்போர்ன்', en: 'Melbourne' }, lat: -37.8136, lon: 144.9631, timezone: 'Australia/Melbourne' },
  { id: 'de-frankfurt', countryCode: 'DE', country: { ta: 'ஜெர்மனி', en: 'Germany' }, state: { ta: 'ஹெஸ்ஸெ', en: 'Hesse' }, district: { ta: 'பிராங்க்பர்ட்', en: 'Frankfurt' }, city: { ta: 'பிராங்க்பர்ட்', en: 'Frankfurt' }, lat: 50.1109, lon: 8.6821, timezone: 'Europe/Berlin' },
  { id: 'fr-paris', countryCode: 'FR', country: { ta: 'பிரான்ஸ்', en: 'France' }, state: { ta: 'இல்-டி-பிரான்ஸ்', en: 'Île-de-France' }, district: { ta: 'பாரிஸ்', en: 'Paris' }, city: { ta: 'பாரிஸ்', en: 'Paris' }, lat: 48.8566, lon: 2.3522, timezone: 'Europe/Paris' },
];

export const COMMON_TIMEZONES: string[] = [
  'Asia/Kolkata',
  'Asia/Colombo',
  'Asia/Singapore',
  'Asia/Kuala_Lumpur',
  'Asia/Dubai',
  'Asia/Qatar',
  'Asia/Riyadh',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Paris',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'America/Toronto',
  'Australia/Sydney',
  'Australia/Melbourne',
];

export function searchAllBirthplaces(query: string, limit = 25): BirthplaceCatalogEntry[] {
  const indiaAsCatalog: BirthplaceCatalogEntry[] = searchIndiaLocations(query, limit).map((loc) => ({
    id: loc.id,
    countryCode: 'IN',
    country: loc.country,
    state: loc.state,
    district: loc.district,
    city: loc.name,
    lat: loc.lat,
    lon: loc.lon,
    timezone: loc.timezone || 'Asia/Kolkata',
  }));

  const q = query.trim().toLowerCase();
  const globalMatches = GLOBAL_BIRTH_CITIES.filter((c) => {
    if (!q) return true;
    return (
      c.city.en.toLowerCase().includes(q) ||
      c.city.ta.includes(query.trim()) ||
      c.country.en.toLowerCase().includes(q) ||
      c.country.ta.includes(query.trim()) ||
      c.state.en.toLowerCase().includes(q)
    );
  });

  if (!q) {
    return [...indiaAsCatalog.slice(0, Math.max(10, limit - 8)), ...GLOBAL_BIRTH_CITIES.slice(0, 8)];
  }
  return [...globalMatches, ...indiaAsCatalog].slice(0, limit);
}
