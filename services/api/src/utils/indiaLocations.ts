/**
 * Backend Canonical All-India & GPS Location Resolver.
 *
 * Ensures that ANY Indian city/town (all 36 States & Union Territories, all 38 Tamil Nadu
 * districts + major towns) AND any GPS coordinate (`gps_<lat>_<lon>` or explicit lat/lon)
 * resolves deterministically to exact WGS84 coordinates, elevation, and Asia/Kolkata timezone.
 *
 * STRICT RULE: Never silently fall back to Pollachi for an unknown or invalid location.
 */

export interface BackendResolvedLocation {
  id: string;
  nameTa: string;
  nameEn: string;
  districtTa: string;
  districtEn: string;
  stateTa: string;
  stateEn: string;
  latitude: number;
  longitude: number;
  elevationM: number;
  timezone: string;
  resolutionSource: 'EXPLICIT_COORDS' | 'GPS_ID' | 'POSTGRES_LOCATIONS' | 'ALL_INDIA_CATALOG';
}

interface CatalogCity {
  id: string;
  stateCode: string;
  districtEn: string;
  districtTa: string;
  nameEn: string;
  nameTa: string;
  lat: number;
  lon: number;
  elevationM: number;
}

const STATE_NAMES: Record<string, { ta: string; en: string }> = {
  TN: { ta: 'தமிழ்நாடு', en: 'Tamil Nadu' },
  AN: { ta: 'அந்தமான் நிக்கோபார் தீவுகள்', en: 'Andaman and Nicobar Islands' },
  AP: { ta: 'ஆந்திரப் பிரதேசம்', en: 'Andhra Pradesh' },
  AR: { ta: 'அருணாச்சலப் பிரதேசம்', en: 'Arunachal Pradesh' },
  AS: { ta: 'அசாம்', en: 'Assam' },
  BR: { ta: 'பீகார்', en: 'Bihar' },
  CH: { ta: 'சண்டிகர்', en: 'Chandigarh' },
  CG: { ta: 'சத்தீஸ்கர்', en: 'Chhattisgarh' },
  DN: { ta: 'தாத்ரா & நகர் ஹவேலி மற்றும் தாமன் & தியூ', en: 'Dadra and Nagar Haveli and Daman and Diu' },
  DL: { ta: 'டெல்லி (NCT)', en: 'Delhi' },
  GA: { ta: 'கோவா', en: 'Goa' },
  GJ: { ta: 'குஜராத்', en: 'Gujarat' },
  HR: { ta: 'ஹரியானா', en: 'Haryana' },
  HP: { ta: 'இமாச்சலப் பிரதேசம்', en: 'Himachal Pradesh' },
  JK: { ta: 'ஜம்மு & காஷ்மீர்', en: 'Jammu and Kashmir' },
  JH: { ta: 'ஜார்க்கண்ட்', en: 'Jharkhand' },
  KA: { ta: 'கர்நாடகா', en: 'Karnataka' },
  KL: { ta: 'கேரளா', en: 'Kerala' },
  LA: { ta: 'லடாக்', en: 'Ladakh' },
  LD: { ta: 'லட்சத்தீவு', en: 'Lakshadweep' },
  MP: { ta: 'மத்தியப் பிரதேசம்', en: 'Madhya Pradesh' },
  MH: { ta: 'மகாராஷ்டிரா', en: 'Maharashtra' },
  MN: { ta: 'மணிப்பூர்', en: 'Manipur' },
  ML: { ta: 'மேகாலயா', en: 'Meghalaya' },
  MZ: { ta: 'மிசோரம்', en: 'Mizoram' },
  NL: { ta: 'நாகாலாந்து', en: 'Nagaland' },
  OD: { ta: 'ஒடிசா', en: 'Odisha' },
  PY: { ta: 'புதுச்சேரி', en: 'Puducherry' },
  PB: { ta: 'பஞ்சாப்', en: 'Punjab' },
  RJ: { ta: 'ராஜஸ்தான்', en: 'Rajasthan' },
  SK: { ta: 'சிக்கிம்', en: 'Sikkim' },
  TS: { ta: 'தெலங்கானா', en: 'Telangana' },
  TR: { ta: 'திரிபுரா', en: 'Tripura' },
  UP: { ta: 'உத்தரப் பிரதேசம்', en: 'Uttar Pradesh' },
  UK: { ta: 'உத்தரகாண்ட்', en: 'Uttarakhand' },
  WB: { ta: 'மேற்கு வங்காளம்', en: 'West Bengal' },
};

type Tuple = [string, string, string, string, string, string, number, number, number];

const CATALOG_TUPLES: Tuple[] = [
  // Tamil Nadu — All 38 Districts + Major Towns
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
  ['chennai', 'TN', 'Chennai', 'சென்னை', 'Chennai', 'சென்னை', 13.0827, 80.2707, 6],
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
  // Rest of India (All remaining 35 States & UTs)
  ['bengaluru', 'KA', 'Bengaluru Urban', 'பெங்களூரு நகர்ப்புறம்', 'Bengaluru', 'பெங்களூரு', 12.9716, 77.5946, 920],
  ['mysuru', 'KA', 'Mysuru', 'மைசூரு', 'Mysuru', 'மைசூரு', 12.2958, 76.6394, 763],
  ['mangaluru', 'KA', 'Dakshina Kannada', 'தட்சிண கன்னடா', 'Mangaluru', 'மங்களூரு', 12.9141, 74.8560, 22],
  ['hubballi', 'KA', 'Dharwad', 'தார்வாட்', 'Hubballi', 'ஹுப்பள்ளி', 15.3647, 75.1240, 671],
  ['belagavi', 'KA', 'Belagavi', 'பெலகாவி', 'Belagavi', 'பெலகாவி', 15.8497, 74.4977, 784],
  ['udupi', 'KA', 'Udupi', 'உடுப்பி', 'Udupi', 'உடுப்பி', 13.3409, 74.7421, 27],
  ['thiruvananthapuram', 'KL', 'Thiruvananthapuram', 'திருவனந்தபுரம்', 'Thiruvananthapuram', 'திருவனந்தபுரம்', 8.5241, 76.9366, 10],
  ['kochi', 'KL', 'Ernakulam', 'எர்ணாகுளம்', 'Kochi', 'கொச்சி', 9.9312, 76.2673, 5],
  ['kozhikode', 'KL', 'Kozhikode', 'கோழிக்கோடு', 'Kozhikode', 'கோழிக்கோடு', 11.2588, 75.7804, 5],
  ['thrissur', 'KL', 'Thrissur', 'திருச்சூர்', 'Thrissur', 'திருச்சூர்', 10.5276, 76.2144, 28],
  ['guruvayur', 'KL', 'Thrissur', 'திருச்சூர்', 'Guruvayur', 'குருவாயூர்', 10.5940, 76.0411, 14],
  ['palakkad', 'KL', 'Palakkad', 'பாலக்காடு', 'Palakkad', 'பாலக்காடு', 10.7867, 76.6548, 84],
  ['kollam', 'KL', 'Kollam', 'கொல்லம்', 'Kollam', 'கொல்லம்', 8.8932, 76.6141, 6],
  ['kannur', 'KL', 'Kannur', 'கண்ணூர்', 'Kannur', 'கண்ணூர்', 11.8745, 75.3704, 12],
  ['visakhapatnam', 'AP', 'Visakhapatnam', 'விசாகப்பட்டினம்', 'Visakhapatnam', 'விசாகப்பட்டினம்', 17.6868, 83.2185, 45],
  ['vijayawada', 'AP', 'NTR', 'என்.டி.ஆர்', 'Vijayawada', 'விஜயவாடா', 16.5062, 80.6480, 23],
  ['tirupati', 'AP', 'Tirupati', 'திருப்பதி', 'Tirupati', 'திருப்பதி', 13.6288, 79.4192, 161],
  ['guntur', 'AP', 'Guntur', 'குண்டூர்', 'Guntur', 'குண்டூர்', 16.3067, 80.4365, 33],
  ['nellore', 'AP', 'SPSR Nellore', 'நெல்லூர்', 'Nellore', 'நெல்லூர்', 14.4426, 79.9865, 19],
  ['kurnool', 'AP', 'Kurnool', 'கர்னூல்', 'Kurnool', 'கர்னூல்', 15.8281, 78.0373, 273],
  ['hyderabad', 'TS', 'Hyderabad', 'ஹைதராபாத்', 'Hyderabad', 'ஹைதராபாத்', 17.3850, 78.4867, 505],
  ['warangal', 'TS', 'Warangal', 'வாரங்கல்', 'Warangal', 'வாரங்கல்', 17.9689, 79.5941, 302],
  ['nizamabad', 'TS', 'Nizamabad', 'நிஜாமாபாத்', 'Nizamabad', 'நிஜாமாபாத்', 18.6725, 78.0941, 395],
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
  ['guwahati', 'AS', 'Kamrup Metropolitan', 'காம்ரூப்', 'Guwahati', 'கவுகாத்தி', 26.1445, 91.7362, 55],
  ['dibrugarh', 'AS', 'Dibrugarh', 'திப்ருகர்', 'Dibrugarh', 'திப்ருகர்', 27.4728, 94.9120, 108],
  ['itanagar', 'AR', 'Papum Pare', 'பாபும் பாரே', 'Itanagar', 'இட்டாநகர்', 27.0844, 93.6053, 320],
  ['imphal', 'MN', 'Imphal West', 'இம்பால் மேற்கு', 'Imphal', 'இம்பால்', 24.8170, 93.9368, 786],
  ['shillong', 'ML', 'East Khasi Hills', 'கிழக்கு காசி மலைகள்', 'Shillong', 'ஷில்லாங்', 25.5788, 91.8933, 1496],
  ['aizawl', 'MZ', 'Aizawl', 'ஐஸ்வால்', 'Aizawl', 'ஐஸ்வால்', 23.7271, 92.7176, 1132],
  ['kohima', 'NL', 'Kohima', 'கோஹிமா', 'Kohima', 'கோஹிமா', 25.6751, 94.1086, 1444],
  ['gangtok', 'SK', 'Gangtok', 'காங்டாக்', 'Gangtok', 'காங்டாக்', 27.3389, 88.6065, 1650],
  ['agartala', 'TR', 'West Tripura', 'மேற்கு திரிபுரா', 'Agartala', 'அகர்தலா', 23.8315, 91.2868, 13],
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

const CATALOG_MAP = new Map<string, CatalogCity>(
  CATALOG_TUPLES.map(([id, stateCode, districtEn, districtTa, nameEn, nameTa, lat, lon, elevationM]) => [
    id.toLowerCase(),
    { id, stateCode, districtEn, districtTa, nameEn, nameTa, lat, lon, elevationM },
  ])
);

function findNearestCatalogCity(lat: number, lon: number): { city: CatalogCity; distanceKm: number } {
  const toRad = (d: number) => (d * Math.PI) / 180;
  let best: CatalogCity | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const city of CATALOG_MAP.values()) {
    const dLat = toRad(city.lat - lat);
    const dLon = toRad(city.lon - lon);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat)) * Math.cos(toRad(city.lat)) * Math.sin(dLon / 2) ** 2;
    const dist = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    if (dist < bestDist) {
      bestDist = dist;
      best = city;
    }
  }
  return { city: best!, distanceKm: Math.round(bestDist * 10) / 10 };
}

export function parseGpsId(locationId: string): { lat: number; lon: number } | null {
  const m = /^gps_(-?\d+(?:\.\d+)?)_(-?\d+(?:\.\d+)?)$/.exec(locationId.trim());
  if (!m) return null;
  const lat = Number(m[1]);
  const lon = Number(m[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return null;
  }
  return { lat, lon };
}

export function resolveBackendLocation(input: {
  locationId: string;
  lat?: number;
  lon?: number;
  elevationM?: number;
  timezone?: string;
  dbRow?: {
    id: string;
    name_ta?: string;
    name_en?: string;
    district_ta?: string;
    district_en?: string;
    state_ta?: string;
    state_en?: string;
    latitude: string | number;
    longitude: string | number;
    timezone?: string;
  } | null;
}): BackendResolvedLocation | null {
  const locId = input.locationId.trim();
  const catalogMatch = CATALOG_MAP.get(locId.toLowerCase()) ?? null;
  const tz = input.timezone?.trim() || input.dbRow?.timezone || 'Asia/Kolkata';

  // 1. Explicit finite coordinates passed by client (highest priority — supports GPS & all Indian towns)
  if (
    typeof input.lat === 'number' &&
    typeof input.lon === 'number' &&
    Number.isFinite(input.lat) &&
    Number.isFinite(input.lon) &&
    input.lat >= -90 &&
    input.lat <= 90 &&
    input.lon >= -180 &&
    input.lon <= 180
  ) {
    const metaCity = catalogMatch ?? findNearestCatalogCity(input.lat, input.lon).city;
    const st = STATE_NAMES[metaCity.stateCode] ?? { ta: 'இந்தியா', en: 'India' };
    return {
      id: locId,
      nameTa: input.dbRow?.name_ta ?? (catalogMatch ? catalogMatch.nameTa : `${metaCity.nameTa} (GPS)`),
      nameEn: input.dbRow?.name_en ?? (catalogMatch ? catalogMatch.nameEn : `${metaCity.nameEn} (GPS)`),
      districtTa: input.dbRow?.district_ta ?? metaCity.districtTa,
      districtEn: input.dbRow?.district_en ?? metaCity.districtEn,
      stateTa: input.dbRow?.state_ta ?? st.ta,
      stateEn: input.dbRow?.state_en ?? st.en,
      latitude: input.lat,
      longitude: input.lon,
      elevationM: typeof input.elevationM === 'number' && Number.isFinite(input.elevationM) ? input.elevationM : metaCity.elevationM,
      timezone: tz,
      resolutionSource: 'EXPLICIT_COORDS',
    };
  }

  // 2. GPS ID format (`gps_<lat>_<lon>`) even if query lat/lon were omitted
  const parsedGps = parseGpsId(locId);
  if (parsedGps) {
    const { city, distanceKm } = findNearestCatalogCity(parsedGps.lat, parsedGps.lon);
    const st = STATE_NAMES[city.stateCode] ?? { ta: 'இந்தியா', en: 'India' };
    return {
      id: locId,
      nameTa: distanceKm <= 15 ? `${city.nameTa} (GPS)` : `${city.nameTa} அருகில் (GPS)`,
      nameEn: distanceKm <= 15 ? `${city.nameEn} (GPS)` : `Near ${city.nameEn} (GPS)`,
      districtTa: city.districtTa,
      districtEn: city.districtEn,
      stateTa: st.ta,
      stateEn: st.en,
      latitude: parsedGps.lat,
      longitude: parsedGps.lon,
      elevationM: typeof input.elevationM === 'number' && Number.isFinite(input.elevationM) ? input.elevationM : city.elevationM,
      timezone: tz,
      resolutionSource: 'GPS_ID',
    };
  }

  // 3. Seeded PostgreSQL `locations` row
  if (input.dbRow) {
    const lat = Number(input.dbRow.latitude);
    const lon = Number(input.dbRow.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      return {
        id: input.dbRow.id,
        nameTa: input.dbRow.name_ta ?? catalogMatch?.nameTa ?? input.dbRow.id,
        nameEn: input.dbRow.name_en ?? catalogMatch?.nameEn ?? input.dbRow.id,
        districtTa: input.dbRow.district_ta ?? catalogMatch?.districtTa ?? '',
        districtEn: input.dbRow.district_en ?? catalogMatch?.districtEn ?? '',
        stateTa: input.dbRow.state_ta ?? 'தமிழ்நாடு',
        stateEn: input.dbRow.state_en ?? 'Tamil Nadu',
        latitude: lat,
        longitude: lon,
        elevationM: typeof input.elevationM === 'number' && Number.isFinite(input.elevationM) ? input.elevationM : catalogMatch?.elevationM ?? 0,
        timezone: tz,
        resolutionSource: 'POSTGRES_LOCATIONS',
      };
    }
  }

  // 4. Built-in All-India Catalog (Karur, Kulithalai, Mumbai, Delhi, etc.)
  if (catalogMatch) {
    const st = STATE_NAMES[catalogMatch.stateCode] ?? { ta: 'இந்தியா', en: 'India' };
    return {
      id: catalogMatch.id,
      nameTa: catalogMatch.nameTa,
      nameEn: catalogMatch.nameEn,
      districtTa: catalogMatch.districtTa,
      districtEn: catalogMatch.districtEn,
      stateTa: st.ta,
      stateEn: st.en,
      latitude: catalogMatch.lat,
      longitude: catalogMatch.lon,
      elevationM: typeof input.elevationM === 'number' && Number.isFinite(input.elevationM) ? input.elevationM : catalogMatch.elevationM,
      timezone: tz,
      resolutionSource: 'ALL_INDIA_CATALOG',
    };
  }

  // 5. Unresolvable location -> NEVER fall back to Pollachi!
  return null;
}
