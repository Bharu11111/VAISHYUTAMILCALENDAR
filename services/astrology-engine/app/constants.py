"""Canonical Tamil Thirukanitham Bilingual Constants & Classical Rules."""

from typing import Dict, List, Tuple

ENGINE_VERSION = "1.2.0-thirukanitham-de440s"

RASIS: List[Dict] = [
    {"code": 1, "slug": "mesham", "ta": "மேஷம்", "en": "Mesham (Aries)", "lord_ta": "செவ்வாய்", "lord_en": "Mars", "element": "fire"},
    {"code": 2, "slug": "rishabam", "ta": "ரிஷபம்", "en": "Rishabam (Taurus)", "lord_ta": "சுக்கிரன்", "lord_en": "Venus", "element": "earth"},
    {"code": 3, "slug": "mithunam", "ta": "மிதுனம்", "en": "Mithunam (Gemini)", "lord_ta": "புதன்", "lord_en": "Mercury", "element": "air"},
    {"code": 4, "slug": "kadagam", "ta": "கடகம்", "en": "Kadagam (Cancer)", "lord_ta": "சந்திரன்", "lord_en": "Moon", "element": "water"},
    {"code": 5, "slug": "simmam", "ta": "சிம்மம்", "en": "Simmam (Leo)", "lord_ta": "சூரியன்", "lord_en": "Sun", "element": "fire"},
    {"code": 6, "slug": "kanni", "ta": "கன்னி", "en": "Kanni (Virgo)", "lord_ta": "புதன்", "lord_en": "Mercury", "element": "earth"},
    {"code": 7, "slug": "thulam", "ta": "துலாம்", "en": "Thulam (Libra)", "lord_ta": "சுக்கிரன்", "lord_en": "Venus", "element": "air"},
    {"code": 8, "slug": "viruchigam", "ta": "விருச்சிகம்", "en": "Viruchigam (Scorpio)", "lord_ta": "செவ்வாய்", "lord_en": "Mars", "element": "water"},
    {"code": 9, "slug": "dhanusu", "ta": "தனுசு", "en": "Dhanusu (Sagittarius)", "lord_ta": "குரு", "lord_en": "Jupiter", "element": "fire"},
    {"code": 10, "slug": "magaram", "ta": "மகரம்", "en": "Magaram (Capricorn)", "lord_ta": "சனி", "lord_en": "Saturn", "element": "earth"},
    {"code": 11, "slug": "kumbam", "ta": "கும்பம்", "en": "Kumbam (Aquarius)", "lord_ta": "சனி", "lord_en": "Saturn", "element": "air"},
    {"code": 12, "slug": "meenam", "ta": "மீனம்", "en": "Meenam (Pisces)", "lord_ta": "குரு", "lord_en": "Jupiter", "element": "water"},
]

TAMIL_MONTHS: List[Dict] = [
    {"id": 1, "code": "chithirai", "ta": "சித்திரை", "en": "Chithirai", "solar_rasi": 1},
    {"id": 2, "code": "vaikasi", "ta": "வைகாசி", "en": "Vaikasi", "solar_rasi": 2},
    {"id": 3, "code": "aani", "ta": "ஆனி", "en": "Aani", "solar_rasi": 3},
    {"id": 4, "code": "aadi", "ta": "ஆடி", "en": "Aadi", "solar_rasi": 4},
    {"id": 5, "code": "avani", "ta": "ஆவணி", "en": "Avani", "solar_rasi": 5},
    {"id": 6, "code": "purattasi", "ta": "புரட்டாசி", "en": "Purattasi", "solar_rasi": 6},
    {"id": 7, "code": "aippasi", "ta": "ஐப்பசி", "en": "Aippasi", "solar_rasi": 7},
    {"id": 8, "code": "karthigai", "ta": "கார்த்திகை", "en": "Karthigai", "solar_rasi": 8},
    {"id": 9, "code": "margazhi", "ta": "மார்கழி", "en": "Margazhi", "solar_rasi": 9},
    {"id": 10, "code": "thai", "ta": "தை", "en": "Thai", "solar_rasi": 10},
    {"id": 11, "code": "maasi", "ta": "மாசி", "en": "Maasi", "solar_rasi": 11},
    {"id": 12, "code": "panguni", "ta": "பங்குனி", "en": "Panguni", "solar_rasi": 12},
]

NAKSHATRAS: List[Dict] = [
    {"code": 1, "ta": "அஸ்வினி", "en": "Aswini", "lord": "KE"},
    {"code": 2, "ta": "பரணி", "en": "Bharani", "lord": "VE"},
    {"code": 3, "ta": "கார்த்திகை", "en": "Krittikai", "lord": "SU"},
    {"code": 4, "ta": "ரோகிணி", "en": "Rohini", "lord": "MO"},
    {"code": 5, "ta": "மிருகசீரிஷம்", "en": "Mrigashirsha", "lord": "MA"},
    {"code": 6, "ta": "திருவாதிரை", "en": "Thiruvathirai", "lord": "RA"},
    {"code": 7, "ta": "புனர்பூசம்", "en": "Punarpoosam", "lord": "JU"},
    {"code": 8, "ta": "பூசம்", "en": "Poosam", "lord": "SA"},
    {"code": 9, "ta": "ஆயில்யம்", "en": "Ayilyam", "lord": "ME"},
    {"code": 10, "ta": "மகம்", "en": "Magam", "lord": "KE"},
    {"code": 11, "ta": "பூரம்", "en": "Pooram", "lord": "VE"},
    {"code": 12, "ta": "உத்திரம்", "en": "Uthiram", "lord": "SU"},
    {"code": 13, "ta": "அஸ்தம்", "en": "Hastham", "lord": "MO"},
    {"code": 14, "ta": "சித்திரை", "en": "Chithirai", "lord": "MA"},
    {"code": 15, "ta": "சுவாதி", "en": "Swathi", "lord": "RA"},
    {"code": 16, "ta": "விசாகம்", "en": "Visakam", "lord": "JU"},
    {"code": 17, "ta": "அனுஷம்", "en": "Anusham", "lord": "SA"},
    {"code": 18, "ta": "கேட்டை", "en": "Kettai", "lord": "ME"},
    {"code": 19, "ta": "மூலம்", "en": "Moolam", "lord": "KE"},
    {"code": 20, "ta": "பூராடம்", "en": "Pooradam", "lord": "VE"},
    {"code": 21, "ta": "உத்திராடம்", "en": "Uthiradam", "lord": "SU"},
    {"code": 22, "ta": "திருவோணம்", "en": "Thiruvonam", "lord": "MO"},
    {"code": 23, "ta": "அவிட்டம்", "en": "Avittam", "lord": "MA"},
    {"code": 24, "ta": "சதயம்", "en": "Sathayam", "lord": "RA"},
    {"code": 25, "ta": "பூரட்டாதி", "en": "Poorattathi", "lord": "JU"},
    {"code": 26, "ta": "உத்திரட்டாதி", "en": "Uthirattathi", "lord": "SA"},
    {"code": 27, "ta": "ரேவதி", "en": "Revathi", "lord": "ME"},
]

_TITHI_BASE = [
    ("பிரதமை", "Prathamai"), ("துவிதியை", "Dwitiyai"), ("திருதியை", "Tritiyai"),
    ("சதுர்த்தி", "Chaturthi"), ("பஞ்சமி", "Panchami"), ("சஷ்டி", "Sashti"),
    ("சப்தமி", "Saptami"), ("அஷ்டமி", "Ashtami"), ("நவமி", "Navami"),
    ("தசமி", "Dashami"), ("ஏகாதசி", "Ekadashi"), ("துவாதசி", "Dwadashi"),
    ("திரயோதசி", "Trayodashi"), ("சதுர்தசி", "Chaturdashi"),
]

TITHIS: List[Dict] = (
    [{"code": i + 1, "paksha": "SHUKLA", "ta": f"சுக்ல {ta}", "en": f"Shukla {en}"} for i, (ta, en) in enumerate(_TITHI_BASE)]
    + [{"code": 15, "paksha": "SHUKLA", "ta": "பௌர்ணமி", "en": "Pournami"}]
    + [{"code": i + 16, "paksha": "KRISHNA", "ta": f"கிருஷ்ண {ta}", "en": f"Krishna {en}"} for i, (ta, en) in enumerate(_TITHI_BASE)]
    + [{"code": 30, "paksha": "KRISHNA", "ta": "அமாவாசை", "en": "Amavasai"}]
)

YOGAS: List[Dict] = [
    {"code": 1, "ta": "விஷ்கம்பம்", "en": "Vishkambam"}, {"code": 2, "ta": "பிரீதி", "en": "Preethi"},
    {"code": 3, "ta": "ஆயுஷ்மான்", "en": "Ayushman"}, {"code": 4, "ta": "சௌபாக்கியம்", "en": "Saubhagyam"},
    {"code": 5, "ta": "சோபனம்", "en": "Sobhanam"}, {"code": 6, "ta": "அதிகண்டம்", "en": "Atigandam"},
    {"code": 7, "ta": "சுகர்மம்", "en": "Sukarmam"}, {"code": 8, "ta": "திருதி", "en": "Dhriti"},
    {"code": 9, "ta": "சூலம்", "en": "Soolam"}, {"code": 10, "ta": "கண்டம்", "en": "Gandam"},
    {"code": 11, "ta": "விருத்தி", "en": "Vriddhi"}, {"code": 12, "ta": "துருவம்", "en": "Dhruvam"},
    {"code": 13, "ta": "வியாகாதம்", "en": "Vyaghatham"}, {"code": 14, "ta": "ஹர்ஷணம்", "en": "Harshanam"},
    {"code": 15, "ta": "வஜ்ரம்", "en": "Vajram"}, {"code": 16, "ta": "சித்தி", "en": "Siddhi"},
    {"code": 17, "ta": "வியதீபாதம்", "en": "Vyatipatam"}, {"code": 18, "ta": "வரீயான்", "en": "Variyan"},
    {"code": 19, "ta": "பரிகம்", "en": "Parigam"}, {"code": 20, "ta": "சிவம்", "en": "Sivam"},
    {"code": 21, "ta": "சித்தம்", "en": "Siddham"}, {"code": 22, "ta": "சாத்தியம்", "en": "Sadhyam"},
    {"code": 23, "ta": "சுபம்", "en": "Subham"}, {"code": 24, "ta": "சுப்ரம்", "en": "Subram"},
    {"code": 25, "ta": "பிரம்மம்", "en": "Brahmam"}, {"code": 26, "ta": "ஐந்திரம்", "en": "Aindram"},
    {"code": 27, "ta": "வைதிருதி", "en": "Vaidhriti"},
]

KARANAS: List[Dict] = [
    {"code": 1, "ta": "பவம்", "en": "Bava"}, {"code": 2, "ta": "பாலவம்", "en": "Balava"},
    {"code": 3, "ta": "கௌலவம்", "en": "Kaulava"}, {"code": 4, "ta": "தைதுலம்", "en": "Taitila"},
    {"code": 5, "ta": "கரசை", "en": "Garaja"}, {"code": 6, "ta": "வணிசை", "en": "Vanija"},
    {"code": 7, "ta": "பத்திரை", "en": "Vishti (Bhadra)"}, {"code": 8, "ta": "சகுனி", "en": "Shakuni"},
    {"code": 9, "ta": "சதுஷ்பாதம்", "en": "Chatushpada"}, {"code": 10, "ta": "நாகவம்", "en": "Naga"},
    {"code": 11, "ta": "கிம்ஸ்துக்னம்", "en": "Kimstughna"},
]

# Python weekday(): Monday=0 .. Sunday=6
WEEKDAYS: List[Dict] = [
    {"ta": "திங்கள்", "en": "Monday"},
    {"ta": "செவ்வாய்", "en": "Tuesday"},
    {"ta": "புதன்", "en": "Wednesday"},
    {"ta": "வியாழன்", "en": "Thursday"},
    {"ta": "வெள்ளி", "en": "Friday"},
    {"ta": "சனி", "en": "Saturday"},
    {"ta": "ஞாயிறு", "en": "Sunday"},
]

# 1/8th daytime slot indices (0-based out of 8 equal slices from Sunrise to Sunset)
# Python weekday(): 0=Mon, 1=Tue, 2=Wed, 3=Thu, 4=Fri, 5=Sat, 6=Sun
RAHU_KALAM_SLOT: Dict[int, int] = {6: 7, 0: 1, 1: 6, 2: 4, 3: 5, 4: 3, 5: 2}
YAMAGANDAM_SLOT: Dict[int, int] = {6: 4, 0: 3, 1: 2, 2: 1, 3: 0, 4: 6, 5: 5}
KULIGAI_SLOT: Dict[int, int] = {6: 6, 0: 5, 1: 4, 2: 3, 3: 2, 4: 1, 5: 0}

# Classical Tamil Dur Muhurtham daytime slots (0-indexed out of 15 equal Muhurthas from Sunrise to Sunset)
# Python weekday(): 0=Mon, 1=Tue, 2=Wed, 3=Thu, 4=Fri, 5=Sat, 6=Sun
DURMUHURTHAM_SLOTS: Dict[int, List[int]] = {
    6: [13],       # Sun: 14th muhurtha (~4:30 PM)
    0: [8, 11],    # Mon: 9th & 12th muhurthas
    1: [3],        # Tue: 4th muhurtha
    2: [7],        # Wed: 8th muhurtha (around noon)
    3: [5, 11],    # Thu: 6th & 12th muhurthas
    4: [3, 8],     # Fri: 4th & 9th muhurthas
    5: [0, 1],     # Sat: 1st & 2nd muhurthas
}

# Classical Vedic Amirtha Kalam (Amrit Kalam) start offset in Ghatis (out of 60 Ghatis of Nakshatra duration)
# Duration is 4 Ghatis (4/60 = 1/15th of Nakshatra duration, ~96 minutes).
# Indexed by Nakshatra code 1..27 (Aswini..Revathi).
AMIRTHA_KALAM_START_GHATIS: Dict[int, float] = {
    1: 42.0,  2: 48.0,  3: 54.0,  4: 52.0,  5: 38.0,  6: 35.0,
    7: 54.0,  8: 44.0,  9: 56.0, 10: 54.0, 11: 44.0, 12: 42.0,
    13: 45.0, 14: 44.0, 15: 38.0, 16: 38.0, 17: 34.0, 18: 38.0,
    19: 44.0, 20: 48.0, 21: 44.0, 22: 34.0, 23: 34.0, 24: 42.0,
    25: 40.0, 26: 48.0, 27: 54.0,
}

# Standard Tamil Daily Calendar (தினசரி தமிழ் காலண்டர் — Sivakasi / Nithra standard)
# Weekday fixed 1.5-hour Rahu Kalam, Yamagandam, Kuligai & 1-hour Nalla Neram / Gowri Nalla Neram
# Python weekday(): 0=Mon, 1=Tue, 2=Wed, 3=Thu, 4=Fri, 5=Sat, 6=Sun
TAMIL_DAILY_RAHU_KALAM: Dict[int, str] = {
    6: "04:30 PM – 06:00 PM",  # Sun
    0: "07:30 AM – 09:00 AM",  # Mon
    1: "03:00 PM – 04:30 PM",  # Tue
    2: "12:00 PM – 01:30 PM",  # Wed
    3: "01:30 PM – 03:00 PM",  # Thu
    4: "10:30 AM – 12:00 PM",  # Fri
    5: "09:00 AM – 10:30 AM",  # Sat
}

TAMIL_DAILY_YAMAGANDAM: Dict[int, str] = {
    6: "12:00 PM – 01:30 PM",  # Sun
    0: "10:30 AM – 12:00 PM",  # Mon
    1: "09:00 AM – 10:30 AM",  # Tue
    2: "07:30 AM – 09:00 AM",  # Wed
    3: "06:00 AM – 07:30 AM",  # Thu
    4: "03:00 PM – 04:30 PM",  # Fri
    5: "01:30 PM – 03:00 PM",  # Sat
}

TAMIL_DAILY_KULIGAI: Dict[int, str] = {
    6: "03:00 PM – 04:30 PM",  # Sun
    0: "01:30 PM – 03:00 PM",  # Mon
    1: "12:00 PM – 01:30 PM",  # Tue
    2: "10:30 AM – 12:00 PM",  # Wed
    3: "09:00 AM – 10:30 AM",  # Thu
    4: "07:30 AM – 09:00 AM",  # Fri
    5: "06:00 AM – 07:30 AM",  # Sat
}

TAMIL_DAILY_NALLA_NERAM: Dict[int, Tuple[str, str]] = {
    6: ("07:45 AM – 08:45 AM", "03:15 PM – 04:15 PM"),  # Sun
    0: ("06:15 AM – 07:15 AM", "04:45 PM – 05:45 PM"),  # Mon
    1: ("10:45 AM – 11:45 AM", "04:45 PM – 05:45 PM"),  # Tue
    2: ("09:15 AM – 10:15 AM", "04:45 PM – 05:45 PM"),  # Wed
    3: ("10:45 AM – 11:45 AM", "12:15 PM – 01:15 PM"),  # Thu
    4: ("09:15 AM – 10:15 AM", "04:45 PM – 05:45 PM"),  # Fri
    5: ("07:45 AM – 08:45 AM", "04:45 PM – 05:45 PM"),  # Sat
}

TAMIL_DAILY_GOWRI_NALLA_NERAM: Dict[int, Tuple[str, str]] = {
    6: ("10:45 AM – 11:45 AM", "01:45 PM – 02:45 PM"),  # Sun
    0: ("09:15 AM – 10:15 AM", "07:30 PM – 08:30 PM"),  # Mon
    1: ("01:45 PM – 02:45 PM", "07:30 PM – 08:30 PM"),  # Tue
    2: ("10:45 AM – 11:45 AM", "06:30 PM – 07:30 PM"),  # Wed
    3: ("12:15 PM – 01:15 PM", "06:30 PM – 07:30 PM"),  # Thu
    4: ("12:15 PM – 01:15 PM", "06:30 PM – 07:30 PM"),  # Fri
    5: ("10:45 AM – 11:45 AM", "09:30 PM – 10:30 PM"),  # Sat
}

# Nighttime Yamagandam (எமகண்டம் - இரவு) by Python weekday (0=Mon..6=Sun)
TAMIL_DAILY_NIGHT_YAMAGANDAM: Dict[int, str] = {
    6: "06:00 PM – 07:30 PM",  # Sun
    0: "03:00 AM – 04:30 AM",  # Mon
    1: "01:30 AM – 03:00 AM",  # Tue
    2: "12:00 AM – 01:30 AM",  # Wed
    3: "10:30 PM – 12:00 AM",  # Thu
    4: "09:00 PM – 10:30 PM",  # Fri
    5: "07:30 PM – 09:00 PM",  # Sat
}

# Traditional Tamil Soolam & Parigaram (சூலம் & பரிகாரம்) by Python weekday (0=Mon..6=Sun)
TAMIL_SOOLAM_PARIGARAM: Dict[int, Dict[str, Dict[str, str]]] = {
    6: {"soolam": {"ta": "மேற்கு", "en": "West"}, "parigaram": {"ta": "வெல்லம்", "en": "Jaggery"}},
    0: {"soolam": {"ta": "கிழக்கு", "en": "East"}, "parigaram": {"ta": "தயிர்", "en": "Curd"}},
    1: {"soolam": {"ta": "வடக்கு", "en": "North"}, "parigaram": {"ta": "பால்", "en": "Milk"}},
    2: {"soolam": {"ta": "வடக்கு", "en": "North"}, "parigaram": {"ta": "பால்", "en": "Milk"}},
    3: {"soolam": {"ta": "தெற்கு", "en": "South"}, "parigaram": {"ta": "தைலம்", "en": "Oil"}},
    4: {"soolam": {"ta": "மேற்கு", "en": "West"}, "parigaram": {"ta": "வெல்லம்", "en": "Jaggery"}},
    5: {"soolam": {"ta": "கிழக்கு", "en": "East"}, "parigaram": {"ta": "தயிர்", "en": "Curd"}},
}

# Nokku Naal (மேல் / கீழ் / சம நோக்கு நாள்) by Nakshatra code 1..27
MEL_NOKKU_NAKSHATRAS = {4, 6, 8, 12, 21, 22, 23, 24, 26}
KEEL_NOKKU_NAKSHATRAS = {2, 3, 9, 10, 11, 16, 19, 20, 25}


def get_nokku_naal(nakshatra_code: int) -> Dict[str, str]:
    if nakshatra_code in MEL_NOKKU_NAKSHATRAS:
        return {"ta": "மேல் நோக்கு நாள்", "en": "Mel Nokku Naal (Upward)"}
    if nakshatra_code in KEEL_NOKKU_NAKSHATRAS:
        return {"ta": "கீழ் நோக்கு நாள்", "en": "Keel Nokku Naal (Downward)"}
    return {"ta": "சம நோக்கு நாள்", "en": "Sama Nokku Naal (Neutral)"}


def get_nethiram(nakshatra_code: int) -> Dict[str, str]:
    """Classical Tamil Panchangam Nethiram (2 Eyes / 1 Eye / No Eye) from Nakshatra (1..27)."""
    rem = ((nakshatra_code - 1) % 9) + 1
    if rem <= 3:
        return {"ta": "இரண்டு கண்", "en": "2 Eyes (Full Vision)"}
    if rem <= 6:
        return {"ta": "ஒரு கண்", "en": "1 Eye (Half Vision)"}
    return {"ta": "கண் இல்லை", "en": "0 Eyes (Blind Day)"}


def get_jeevan(tithi_code: int) -> Dict[str, str]:
    """Classical Tamil Panchangam Jeevan (Full Life / Half Life / No Life) from Lunar Tithi (1..30)."""
    # Shukla Paksha (1..15): 2..7, 10..15 Full Life; 1, 8, 9 Half Life
    # Krishna Paksha (16..30): 16..22 Full Life; 23..26 (Ashtami..Ekadashi) Half Life; 27..30 No Life
    if tithi_code in (27, 28, 29, 30):
        return {"ta": "உயிரற்றவை", "en": "No Life (0 Jeevan)"}
    if tithi_code in (1, 8, 9, 23, 24, 25, 26):
        return {"ta": "அரை வாழ்க்கை", "en": "Half Life (1/2 Jeevan)"}
    return {"ta": "முழு வாழ்க்கை", "en": "Full Life (1 Jeevan)"}


def get_ayanam_rithu_paruvam(tamil_month_id: int) -> Dict[str, Dict[str, str]]:
    """Returns Ayanam, Rithu, and Tamil Paruvam (Season) from Tamil Solar Month ID (1=Chithirai..12=Panguni)."""
    # Uttarayanam: Thai (10), Maasi (11), Panguni (12), Chithirai (1), Vaikasi (2), Aani (3)
    ayanam = (
        {"ta": "உத்தராயணம்", "en": "Uttarayanam"}
        if tamil_month_id in (10, 11, 12, 1, 2, 3)
        else {"ta": "தட்சிணாயனம்", "en": "Dakshinayanam"}
    )
    if tamil_month_id in (1, 2):
        return {"ayanam": ayanam, "rithu": {"ta": "வசந்த ருது", "en": "Vasantha Rithu"}, "paruvam": {"ta": "இளவேனிற்காலம்", "en": "Spring"}}
    if tamil_month_id in (3, 4):
        return {"ayanam": ayanam, "rithu": {"ta": "கிரீஷ்ம ருது", "en": "Greeshma Rithu"}, "paruvam": {"ta": "முதுவேனிற்காலம்", "en": "Summer"}}
    if tamil_month_id in (5, 6):
        return {"ayanam": ayanam, "rithu": {"ta": "வர்ஷ ருது", "en": "Varsha Rithu"}, "paruvam": {"ta": "கார்காலம்", "en": "Monsoon"}}
    if tamil_month_id in (7, 8):
        return {"ayanam": ayanam, "rithu": {"ta": "சரத் ருது", "en": "Sharad Rithu"}, "paruvam": {"ta": "கூதிர்காலம்", "en": "Autumn"}}
    if tamil_month_id in (9, 10):
        return {"ayanam": ayanam, "rithu": {"ta": "ஹேமந்த ருது", "en": "Hemantha Rithu"}, "paruvam": {"ta": "முன்பனிக்காலம்", "en": "Pre-Winter (Dew Season)"}}
    return {"ayanam": ayanam, "rithu": {"ta": "சிசிர ருது", "en": "Shishira Rithu"}, "paruvam": {"ta": "பின்பனிக்காலம்", "en": "Late Winter"}}

# Traditional Tamil Nalla Neram morning/evening windows (slot offsets in hours from sunrise — legacy reference)
NALLA_NERAM_SLOTS: Dict[int, Tuple[Tuple[float, float], Tuple[float, float]]] = {
    6: ((1.5, 2.5), (9.5, 10.5)),    # Sun
    0: ((0.25, 1.25), (10.75, 11.75)),  # Mon
    1: ((1.75, 2.75), (10.75, 11.75)),  # Tue
    2: ((3.25, 4.25), (10.75, 11.75)),  # Wed
    3: ((4.75, 5.75), (6.25, 7.25)),    # Thu
    4: ((3.25, 4.25), (10.75, 11.75)),  # Fri
    5: ((1.75, 2.75), (10.75, 11.75)),  # Sat
}

# Classical Tamil Gowri Panchangam (8 equal daytime slices 0..7 from Sunrise->Sunset,
# and 8 equal night slices 0..7 from Sunset->next Sunrise).
# Primary auspicious Gowri Nalla Neram windows (Amirtham / Labam / Dhanam / Uthi) by Python weekday:
GOWRI_NALLA_NERAM_SLOTS: Dict[int, Tuple[int, int]] = {
    # weekday: (day_slice_0_to_7, night_slice_0_to_7)
    6: (3, 1),  # Sun: Labam (day slice 3 ~10:30-12:00), Amirtham (night slice 1 ~19:30-21:00)
    0: (2, 1),  # Mon: Dhanam (day slice 2 ~09:00-10:30), Labam (night slice 1 ~19:30-21:00)
    1: (3, 1),  # Tue: Amirtham (day slice 3 ~10:30-12:00), Dhanam (night slice 1 ~19:30-21:00)
    2: (3, 0),  # Wed: Labam (day slice 3 ~10:30-12:00), Amirtham (night slice 0 ~18:00-19:30)
    3: (4, 0),  # Thu: Dhanam (day slice 4 ~12:00-13:30), Labam (night slice 0 ~18:00-19:30)
    4: (4, 0),  # Fri: Amirtham (day slice 4 ~12:00-13:30), Dhanam (night slice 0 ~18:00-19:30)
    5: (3, 0),  # Sat: Labam (day slice 3 ~10:30-12:00), Amirtham (night slice 0 ~18:00-19:30)
}

# Classical Tamil Amritadi Yoga (Weekday x Nakshatra -> Amrita / Marana / Siddha Yoga)
# Python weekday(): 0=Mon, 1=Tue, 2=Wed, 3=Thu, 4=Fri, 5=Sat, 6=Sun; Nakshatra codes 1..27
AMRITA_YOGA_NAKSHATRAS: Dict[int, set[int]] = {
    6: {1, 4, 8, 12, 13, 14, 21, 22, 26, 27},
    0: {4, 5, 7, 13, 22, 23, 24},
    1: {1, 5, 7, 12, 13, 15, 21},
    2: {4, 5, 6, 12, 13, 15, 17, 21, 22},
    3: {1, 7, 8, 13, 15, 16, 17, 22, 27},
    4: {1, 3, 7, 11, 13, 16, 17, 27},
    5: {4, 5, 8, 12, 13, 15, 17, 22, 23},
}

MARANA_YOGA_NAKSHATRAS: Dict[int, set[int]] = {
    6: {2, 3, 5, 10, 16, 17, 19, 25},
    0: {3, 10, 16, 18, 20, 21, 27},
    1: {4, 6, 8, 14, 17, 23, 24, 26},
    2: {1, 2, 7, 9, 10, 14, 20, 27},
    3: {2, 5, 6, 11, 14, 18, 24},
    4: {4, 8, 9, 10, 14, 18, 19, 21, 25},
    5: {1, 3, 6, 7, 9, 11, 14, 16, 19, 27},
}


def get_amritadi_yoga(weekday_idx: int, nakshatra_code: int) -> Dict[str, str]:
    """Returns Tamil Amritadi Yoga (Amrita / Marana / Siddha) from Weekday x Nakshatra."""
    if nakshatra_code in AMRITA_YOGA_NAKSHATRAS.get(weekday_idx, set()):
        return {"ta": "அமிர்த யோகம்", "en": "Amrita Yoga"}
    if nakshatra_code in MARANA_YOGA_NAKSHATRAS.get(weekday_idx, set()):
        return {"ta": "மரண யோகம்", "en": "Marana Yoga"}
    return {"ta": "சித்த யோகம்", "en": "Siddha Yoga"}

PLANET_NAMES: Dict[str, Dict[str, str]] = {
    "LG": {"ta": "லக்னம்", "en": "Lagna"},
    "SU": {"ta": "சூரியன்", "en": "Sun"},
    "MO": {"ta": "சந்திரன்", "en": "Moon"},
    "MA": {"ta": "செவ்வாய்", "en": "Mars"},
    "ME": {"ta": "புதன்", "en": "Mercury"},
    "JU": {"ta": "குரு", "en": "Jupiter"},
    "VE": {"ta": "சுக்கிரன்", "en": "Venus"},
    "SA": {"ta": "சனி", "en": "Saturn"},
    "RA": {"ta": "ராகு", "en": "Rahu"},
    "KE": {"ta": "கேது", "en": "Ketu"},
}

# Exact 120-Year Vimshottari Dasha Sequence
VIMSHOTTARI_ORDER: List[Tuple[str, int]] = [
    ("KE", 7),
    ("VE", 20),
    ("SU", 6),
    ("MO", 10),
    ("MA", 7),
    ("RA", 18),
    ("JU", 16),
    ("SA", 19),
    ("ME", 17),
]

# 60-Year Tamil Samvatsara Cycle (Anchor: Chithirai 1, 1987 = Index 0 Prabhava)
TAMIL_SAMVATSARAS_60: List[Tuple[str, str]] = [
    ("பிரபவ", "Prabhava"), ("விபவ", "Vibhava"), ("சுக்ல", "Sukla"), ("பிரமோதூத", "Pramodoota"),
    ("பிரஜோற்பத்தி", "Prajothpatti"), ("ஆங்கீரச", "Angirasa"), ("ஸ்ரீமுக", "Srimukha"), ("பவ", "Bhava"),
    ("யுவ", "Yuva"), ("தாது", "Dhatu"), ("ஈஸ்வர", "Eswara"), ("வெகுதானிய", "Bahudhanya"),
    ("பிரமாதி", "Pramathi"), ("விக்ரம", "Vikrama"), ("விஷு", "Vishu"), ("சித்திரபானு", "Chitrabhanu"),
    ("சுபானு", "Subhanu"), ("தாரண", "Tharana"), ("பார்த்திப", "Parthiba"), ("விய", "Viya"),
    ("சர்வஜித்", "Sarvajith"), ("சர்வதாரி", "Sarvadhari"), ("விரோதி", "Virodhi"), ("விக்ருதி", "Vikruthi"),
    ("கர", "Kara"), ("நந்தன", "Nandana"), ("விஜய", "Vijaya"), ("ஜய", "Jaya"),
    ("மன்மத", "Manmatha"), ("துன்முகி", "Dhunmuki"), ("ஹேவிளம்பி", "Hevilambi"), ("விளம்பி", "Vilambi"),
    ("விகாரி", "Vikari"), ("சார்வரி", "Sarvari"), ("பிலவ", "Plava"), ("சுபகிருது", "Subhakrithu"),
    ("சோபகிருது", "Sobhakrithu"), ("குரோதி", "Krodhi"), ("விசுவாவசு", "Viswavasu"), ("பராபவ", "Parabhava"),
    ("பிலவங்க", "Plavanga"), ("கீலக", "Keelaka"), ("சௌமிய", "Saumya"), ("சாதாரண", "Sadharana"),
    ("விரோதிகிருது", "Virodhikrithu"), ("பரிதாபி", "Parithabi"), ("பிரமாதீச", "Pramadeecha"), ("ஆனந்த", "Ananda"),
    ("ராக்ஷஸ", "Rakshasa"), ("நள", "Nala"), ("பிங்கள", "Pingala"), ("காளயுக்தி", "Kalayukthi"),
    ("சித்தார்த்தி", "Siddharthi"), ("ரௌத்ரி", "Raudri"), ("துன்மதி", "Dunmathi"), ("துந்துபி", "Dundubhi"),
    ("ருத்ரோத்காரி", "Rudhrodhgari"), ("ரக்தாக்ஷி", "Raktakshi"), ("குரோதன", "Krodhana"), ("அக்ஷய", "Akshaya"),
]


def get_tamil_samvatsara(chithirai_start_year: int) -> Tuple[int, str, str]:
    idx = (chithirai_start_year - 1987) % 60
    ta, en = TAMIL_SAMVATSARAS_60[idx]
    return idx + 1, ta, en
