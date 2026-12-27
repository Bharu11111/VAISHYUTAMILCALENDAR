"""Layer 2: Classical Parashari Jyotisha Analysis Engine.

Reuses our self-owned Skyfield + local NASA JPL DE440s EphemerisContext to compute:
  1. Planetary Dignities (Exaltation, Debilitation + Neecha Bhanga, Moolatrikona,
     Own Sign, and 5-Fold Panchadha Maitri = Natural + Temporal Friendship)
  2. Combustion (Astangata) with direct/retrograde classical Surya Siddhanta orbs
  3. Motion States (Direct, Retrograde, Stationary, Fast)
  4. Vedic Planetary Aspects (Graha Drishti — full 7th + Mars 4/8, Jupiter 5/9,
     Saturn 3/10, Rahu/Ketu 5/9)
  5. Planetary Conjunctions (Graha Yuti) & Classical Transit Yogas
  6. 12-Rasi Functional House Lordship Matrix (Rasi Lord, Yogakaraka, Trikona,
     Kendra, Dhana/Labha, Upachaya, Dusthana, Maraka, Badhaka)
  7. Daily & Multi-Day Period Sweeps (Weekly Mon-Sun, Monthly, English & Tamil Yearly)

Strictly sidereal throughout (default Lahiri Chitrapaksha, configurable). Zero invented positions.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Dict, List, Optional, Set, Tuple

from .constants import ENGINE_VERSION, NAKSHATRAS, PLANET_NAMES, RASIS, TAMIL_MONTHS
from .ephemeris import AyanamsaType, EphemerisContext, LunarNodeMode
from .panchangam import compute_tamil_solar_date, find_sun_rise_set, preload_year_rise_set

# Bounded in-memory astronomical snapshot cache (up to 4,500 daily snapshots ~ 12 years)
_SNAPSHOT_CACHE: Dict[Tuple, Dict] = {}
_SNAPSHOT_CACHE_MAX = 4500

IST = timezone(timedelta(hours=5, minutes=30))
DEFAULT_LAT = 10.6582
DEFAULT_LON = 77.0087

PHYSICAL_PLANETS = ["SU", "MO", "MA", "ME", "JU", "VE", "SA"]
ALL_NAVAGRAHAS = ["SU", "MO", "MA", "ME", "JU", "VE", "SA", "RA", "KE"]

# Rasi Lord map: Rasi code 1..12 -> Planet code
RASI_LORD: Dict[int, str] = {
    1: "MA", 2: "VE", 3: "ME", 4: "MO", 5: "SU", 6: "ME",
    7: "VE", 8: "MA", 9: "JU", 10: "SA", 11: "SA", 12: "JU",
}

# Rasi Modality: Chara (Movable), Sthira (Fixed), Dwiswabhava (Dual)
RASI_MODALITY: Dict[int, str] = {
    1: "CHARA", 2: "STHIRA", 3: "DWISWABHAVA",
    4: "CHARA", 5: "STHIRA", 6: "DWISWABHAVA",
    7: "CHARA", 8: "STHIRA", 9: "DWISWABHAVA",
    10: "CHARA", 11: "STHIRA", 12: "DWISWABHAVA",
}

# Classical Exaltation (rasi_code, exact_degree) & Debilitation (rasi_code, exact_degree)
EXALTATION: Dict[str, Tuple[int, float]] = {
    "SU": (1, 10.0),   # Mesham 10°
    "MO": (2, 3.0),    # Rishabam 3°
    "MA": (10, 28.0),  # Magaram 28°
    "ME": (6, 15.0),   # Kanni 15°
    "JU": (4, 5.0),    # Kadagam 5°
    "VE": (12, 27.0),  # Meenam 27°
    "SA": (7, 20.0),   # Thulam 20°
    "RA": (2, 20.0),   # Rishabam (Parashari tradition)
    "KE": (8, 20.0),   # Viruchigam
}

DEBILITATION: Dict[str, Tuple[int, float]] = {
    "SU": (7, 10.0),   # Thulam 10°
    "MO": (8, 3.0),    # Viruchigam 3°
    "MA": (4, 28.0),   # Kadagam 28°
    "ME": (12, 15.0),  # Meenam 15°
    "JU": (10, 5.0),   # Magaram 5°
    "VE": (6, 27.0),   # Kanni 27°
    "SA": (1, 20.0),   # Mesham 20°
    "RA": (8, 20.0),   # Viruchigam
    "KE": (2, 20.0),   # Rishabam
}

# Moolatrikona (rasi_code, start_deg, end_deg)
MOOLATRIKONA: Dict[str, Tuple[int, float, float]] = {
    "SU": (5, 0.0, 20.0),
    "MO": (2, 3.0, 30.0),
    "MA": (1, 0.0, 12.0),
    "ME": (6, 15.0, 20.0),
    "JU": (9, 0.0, 10.0),
    "VE": (7, 0.0, 15.0),
    "SA": (11, 0.0, 20.0),
}

OWN_SIGNS: Dict[str, Set[int]] = {
    "SU": {5},
    "MO": {4},
    "MA": {1, 8},
    "ME": {3, 6},
    "JU": {9, 12},
    "VE": {2, 7},
    "SA": {10, 11},
    "RA": {11},  # Co-lordship in classical Jyotisha
    "KE": {8},
}

# Classical BPHS Naisargika Maitri (Natural Friendship)
NATURAL_FRIENDS: Dict[str, Set[str]] = {
    "SU": {"MO", "MA", "JU"},
    "MO": {"SU", "ME"},
    "MA": {"SU", "MO", "JU"},
    "ME": {"SU", "VE"},
    "JU": {"SU", "MO", "MA"},
    "VE": {"ME", "SA"},
    "SA": {"ME", "VE"},
    "RA": {"VE", "SA", "ME"},
    "KE": {"MA", "JU", "VE"},
}

NATURAL_ENEMIES: Dict[str, Set[str]] = {
    "SU": {"VE", "SA"},
    "MO": set(),
    "MA": {"ME"},
    "ME": {"MO"},
    "JU": {"ME", "VE"},
    "VE": {"SU", "MO"},
    "SA": {"SU", "MO", "MA"},
    "RA": {"SU", "MO", "MA"},
    "KE": {"SU", "MO"},
}

# Classical Surya Siddhanta Combustion (Astangata) orbs in degrees from Sun: (direct, retrograde, deep)
COMBUSTION_ORBS: Dict[str, Tuple[float, float, float]] = {
    "MO": (12.0, 12.0, 6.0),
    "MA": (17.0, 17.0, 8.0),
    "ME": (14.0, 12.0, 6.0),
    "JU": (11.0, 11.0, 5.0),
    "VE": (10.0, 8.0, 4.0),
    "SA": (15.0, 15.0, 7.0),
}

# Stationary speed thresholds (deg/day)
STATIONARY_SPEED: Dict[str, float] = {
    "MA": 0.05,
    "ME": 0.15,
    "JU": 0.015,
    "VE": 0.10,
    "SA": 0.008,
}

# Classical Vedic Graha Drishti (Aspects): house offsets (1-based) cast by each planet
GRAHA_DRISHTI_OFFSETS: Dict[str, List[int]] = {
    "SU": [7],
    "MO": [7],
    "MA": [4, 7, 8],
    "ME": [7],
    "JU": [5, 7, 9],
    "VE": [7],
    "SA": [3, 7, 10],
    "RA": [5, 7, 9],
    "KE": [5, 7, 9],
}

DIGNITY_LABELS: Dict[str, Dict[str, str]] = {
    "UCHCHA": {"ta": "உச்சம்", "en": "Exalted"},
    "MOOLATRIKONA": {"ta": "மூலத்திரிகோணம்", "en": "Moolatrikona"},
    "SWAKSHETRA": {"ta": "ஆட்சி", "en": "Own Sign"},
    "ADHI_MITRA": {"ta": "அதி நட்பு", "en": "Great Friend"},
    "MITRA": {"ta": "நட்பு", "en": "Friend"},
    "SAMA": {"ta": "சமம்", "en": "Neutral"},
    "SHATRU": {"ta": "பகை", "en": "Enemy"},
    "ADHI_SHATRU": {"ta": "அதி பகை", "en": "Great Enemy"},
    "NEECHA": {"ta": "நீசம்", "en": "Debilitated"},
    "NEECHA_BHANGA": {"ta": "நீசபங்கம்", "en": "Debilitation Cancelled"},
}

DIGNITY_SCORES: Dict[str, float] = {
    "UCHCHA": 1.00,
    "MOOLATRIKONA": 0.85,
    "SWAKSHETRA": 0.75,
    "ADHI_MITRA": 0.50,
    "MITRA": 0.25,
    "SAMA": 0.00,
    "SHATRU": -0.35,
    "ADHI_SHATRU": -0.60,
    "NEECHA_BHANGA": -0.15,
    "NEECHA": -0.85,
}


def angular_distance_deg(lon_a: float, lon_b: float) -> float:
    diff = abs((lon_a - lon_b) % 360.0)
    return 360.0 - diff if diff > 180.0 else diff


def house_offset(from_rasi: int, to_rasi: int) -> int:
    """1-indexed Vedic house count from `from_rasi` (1..12) to `to_rasi` (1..12)."""
    return ((to_rasi - from_rasi) % 12) + 1


def compute_natural_relation(planet: str, other: str) -> int:
    """+1 Friend, 0 Neutral, -1 Enemy."""
    if other in NATURAL_FRIENDS.get(planet, set()):
        return 1
    if other in NATURAL_ENEMIES.get(planet, set()):
        return -1
    return 0


def compute_temporal_relation(planet_rasi: int, other_rasi: int) -> int:
    """BPHS Tatkalika Maitri: houses 2, 3, 4, 10, 11, 12 from planet are temporal friends (+1), else (-1)."""
    h = house_offset(planet_rasi, other_rasi)
    return 1 if h in (2, 3, 4, 10, 11, 12) else -1


def compute_panchadha_dignity(
    planet_code: str,
    rasi_code: int,
    deg_in_rasi: float,
    all_positions_by_code: Dict[str, Dict],
) -> Dict:
    """Computes complete Parashari planetary dignity including Neecha Bhanga and 5-fold friendship."""
    exalt = EXALTATION.get(planet_code)
    debil = DEBILITATION.get(planet_code)
    moola = MOOLATRIKONA.get(planet_code)
    own = OWN_SIGNS.get(planet_code, set())

    sign_lord = RASI_LORD[rasi_code]
    dignity_code = "SAMA"
    is_deep_exalted = False
    neecha_bhanga = False

    if exalt and rasi_code == exalt[0]:
        dignity_code = "UCHCHA"
        is_deep_exalted = abs(deg_in_rasi - exalt[1]) <= 5.0
    elif debil and rasi_code == debil[0]:
        # Classical Neecha Bhanga check: sign lord or exaltation lord of the sign is in Kendra (1,4,7,10) from Moon or exalted
        moon_rasi = all_positions_by_code["MO"]["rasiCode"]
        dispositor_pos = all_positions_by_code.get(sign_lord)
        exalt_lord_of_sign = next((p for p, (er, _) in EXALTATION.items() if er == rasi_code and p in PHYSICAL_PLANETS), None)
        exalt_lord_pos = all_positions_by_code.get(exalt_lord_of_sign) if exalt_lord_of_sign else None

        disp_in_kendra = dispositor_pos is not None and house_offset(moon_rasi, dispositor_pos["rasiCode"]) in (1, 4, 7, 10)
        ex_in_kendra = exalt_lord_pos is not None and house_offset(moon_rasi, exalt_lord_pos["rasiCode"]) in (1, 4, 7, 10)
        if disp_in_kendra or ex_in_kendra:
            dignity_code = "NEECHA_BHANGA"
            neecha_bhanga = True
        else:
            dignity_code = "NEECHA"
    elif moola and rasi_code == moola[0] and moola[1] <= deg_in_rasi <= moola[2]:
        dignity_code = "MOOLATRIKONA"
    elif rasi_code in own:
        dignity_code = "SWAKSHETRA"
    else:
        nat = compute_natural_relation(planet_code, sign_lord)
        lord_pos = all_positions_by_code.get(sign_lord)
        temp = compute_temporal_relation(rasi_code, lord_pos["rasiCode"]) if lord_pos else 0
        total = nat + temp
        if total >= 2:
            dignity_code = "ADHI_MITRA"
        elif total == 1:
            dignity_code = "MITRA"
        elif total == 0:
            dignity_code = "SAMA"
        elif total == -1:
            dignity_code = "SHATRU"
        else:
            dignity_code = "ADHI_SHATRU"

    score = DIGNITY_SCORES[dignity_code]
    if is_deep_exalted:
        score = min(1.10, score + 0.10)

    return {
        "code": dignity_code,
        "label": DIGNITY_LABELS[dignity_code],
        "score": float(round(score, 2)),
        "signLord": sign_lord,
        "isDeepExalted": bool(is_deep_exalted),
        "neechaBhanga": bool(neecha_bhanga),
    }


def compute_combustion(planet_code: str, planet_lon: float, sun_lon: float, is_retrograde: bool) -> Dict:
    """Classical Surya Siddhanta Combustion (Astangata) evaluation."""
    if planet_code in ("SU", "RA", "KE"):
        return {"isCombust": False, "isDeepCombust": False, "distanceFromSunDeg": 0.0 if planet_code == "SU" else float(round(angular_distance_deg(planet_lon, sun_lon), 2))}

    dist = float(angular_distance_deg(planet_lon, sun_lon))
    orb_direct, orb_retro, orb_deep = COMBUSTION_ORBS[planet_code]
    orb = orb_retro if is_retrograde else orb_direct
    is_combust = bool(dist <= orb)
    is_deep = bool(dist <= orb_deep)
    return {
        "isCombust": is_combust,
        "isDeepCombust": is_deep,
        "distanceFromSunDeg": float(round(dist, 2)),
        "combustOrbDeg": float(orb),
    }


def compute_motion_state(planet_code: str, speed_deg_per_day: float) -> str:
    if planet_code in ("SU", "MO"):
        return "DIRECT"
    if planet_code in ("RA", "KE"):
        return "RETROGRADE" if speed_deg_per_day <= 0 else "DIRECT"
    thresh = STATIONARY_SPEED.get(planet_code, 0.02)
    if abs(speed_deg_per_day) <= thresh:
        return "STATIONARY"
    if speed_deg_per_day < 0:
        return "RETROGRADE"
    return "DIRECT"


def compute_planetary_aspects(positions_by_code: Dict[str, Dict]) -> Dict:
    """Computes all Vedic Graha Drishti aspects both by target Rasi (1..12) and between planets."""
    aspects_on_rasi: Dict[int, List[Dict]] = {r: [] for r in range(1, 13)}
    planetary_pairs: List[Dict] = []

    for code, pos in positions_by_code.items():
        from_rasi = pos["rasiCode"]
        for offset in GRAHA_DRISHTI_OFFSETS[code]:
            target_rasi = ((from_rasi + offset - 2) % 12) + 1
            strength = 0.75 if code in ("RA", "KE") else 1.0
            aspects_on_rasi[target_rasi].append(
                {
                    "fromPlanet": code,
                    "fromRasi": from_rasi,
                    "aspectHouse": offset,
                    "strength": strength,
                }
            )
            for other_code, other_pos in positions_by_code.items():
                if other_code != code and other_pos["rasiCode"] == target_rasi:
                    planetary_pairs.append(
                        {
                            "fromPlanet": code,
                            "toPlanet": other_code,
                            "aspectHouse": offset,
                            "targetRasi": target_rasi,
                            "strength": strength,
                        }
                    )

    return {"onRasi": aspects_on_rasi, "betweenPlanets": planetary_pairs}


def compute_conjunctions_and_yogas(positions_by_code: Dict[str, Dict]) -> Tuple[List[Dict], List[Dict]]:
    """Detects same-Rasi conjunctions (Graha Yuti) and classical transit Yogas."""
    by_rasi: Dict[int, List[Dict]] = {r: [] for r in range(1, 13)}
    for pos in positions_by_code.values():
        by_rasi[pos["rasiCode"]].append(pos)

    conjunctions: List[Dict] = []
    for rasi_code, plist in by_rasi.items():
        if len(plist) < 2:
            continue
        for i in range(len(plist)):
            for j in range(i + 1, len(plist)):
                p1, p2 = plist[i], plist[j]
                orb = float(round(angular_distance_deg(p1["siderealLongitude"], p2["siderealLongitude"]), 2))
                conjunctions.append(
                    {
                        "planets": sorted([p1["planetCode"], p2["planetCode"]]),
                        "rasiCode": rasi_code,
                        "orbDeg": orb,
                        "isTight": bool(orb <= 8.0),
                    }
                )

    yogas: List[Dict] = []

    def add_yoga(code: str, polarity: str, rasi_code: int, planets: List[str], ta: str, en: str):
        yogas.append(
            {
                "code": code,
                "polarity": polarity,
                "rasiCode": rasi_code,
                "planets": planets,
                "name": {"ta": ta, "en": en},
            }
        )

    # 1. Gajakesari Yoga: Moon in Kendra (1,4,7,10) from Jupiter
    mo = positions_by_code["MO"]
    ju = positions_by_code["JU"]
    if house_offset(ju["rasiCode"], mo["rasiCode"]) in (1, 4, 7, 10):
        add_yoga("GAJAKESARI", "BENEFIC", mo["rasiCode"], ["MO", "JU"], "கஜகேசரி யோகம்", "Gajakesari Yoga")

    # 2. Same-Rasi Named Yogas
    for conj in conjunctions:
        pair = set(conj["planets"])
        r = conj["rasiCode"]
        if pair == {"SU", "ME"} and not positions_by_code["ME"]["combustion"]["isDeepCombust"]:
            add_yoga("BUDHA_ADITYA", "BENEFIC", r, ["SU", "ME"], "புதாதித்ய யோகம்", "Budha-Aditya Yoga")
        elif pair == {"ME", "VE"}:
            add_yoga("LAKSHMI_NARAYANA", "BENEFIC", r, ["ME", "VE"], "லட்சுமி நாராயண யோகம்", "Lakshmi-Narayana Yoga")
        elif pair == {"MO", "MA"}:
            add_yoga("CHANDRA_MANGAL", "MIXED_STRONG", r, ["MO", "MA"], "சந்திர மங்கள யோகம்", "Chandra-Mangal Yoga")
        elif pair == {"JU", "MA"}:
            add_yoga("GURU_MANGAL", "BENEFIC", r, ["JU", "MA"], "குரு மங்கள யோகம்", "Guru-Mangal Yoga")
        elif pair == {"MA", "SA"}:
            add_yoga("SHANI_MANGAL", "CHALLENGING", r, ["MA", "SA"], "சனி–செவ்வாய் சேர்க்கை", "Shani-Mangal Friction")
        elif pair == {"JU", "RA"}:
            add_yoga("GURU_CHANDAL", "CAUTIOUS", r, ["JU", "RA"], "குரு–ராகு சேர்க்கை", "Guru-Rahu Conjunction")
        elif pair in ({"SU", "RA"}, {"SU", "KE"}, {"MO", "RA"}, {"MO", "KE"}) and conj["orbDeg"] <= 12.0:
            add_yoga("GRAHAN_PRESSURE", "CAUTIOUS", r, sorted(list(pair)), "கிரகண அழுத்தம்", "Nodal Eclipse Pressure")

    # 3. Kemadruma check (no physical planet in 2nd or 12th from Moon, nor Kendra from Moon)
    r_prev = ((mo["rasiCode"] - 2) % 12) + 1
    r_next = (mo["rasiCode"] % 12) + 1
    adjacent_occupied = any(
        positions_by_code[p]["rasiCode"] in (r_prev, r_next) for p in PHYSICAL_PLANETS if p != "MO"
    )
    kendra_occupied = any(
        house_offset(mo["rasiCode"], positions_by_code[p]["rasiCode"]) in (1, 4, 7, 10)
        for p in PHYSICAL_PLANETS
        if p != "MO"
    )
    if not adjacent_occupied and not kendra_occupied:
        add_yoga("KEMADRUMA", "CAUTIOUS", mo["rasiCode"], ["MO"], "கேமத்ரும நிலை", "Kemadruma Lunar Solitude")

    return conjunctions, yogas


def get_functional_lordship_for_rasi(janma_rasi: int) -> Dict[str, Dict]:
    """Computes the exact Parashari functional role of every physical planet for a given Janma Rasi (1..12)."""
    modality = RASI_MODALITY[janma_rasi]
    badhaka_house = 11 if modality == "CHARA" else (9 if modality == "STHIRA" else 7)

    houses_by_planet: Dict[str, List[int]] = {p: [] for p in PHYSICAL_PLANETS}
    for h in range(1, 13):
        sign_in_house = ((janma_rasi + h - 2) % 12) + 1
        lord = RASI_LORD[sign_in_house]
        houses_by_planet[lord].append(h)

    roles: Dict[str, Dict] = {}
    for p, owned in houses_by_planet.items():
        owned_set = set(owned)
        has_kendra = bool(owned_set & {4, 7, 10})
        has_trikona = bool(owned_set & {5, 9})
        is_rasi_lord = 1 in owned_set
        is_yogakaraka = has_kendra and has_trikona
        is_trikona = bool(owned_set & {1, 5, 9})
        is_dhana_labha = bool(owned_set & {2, 11})
        is_dusthana_only = owned_set.issubset({6, 8, 12}) or (bool(owned_set & {6, 8, 12}) and not is_trikona and not has_kendra)
        is_badhaka = badhaka_house in owned_set

        if is_rasi_lord:
            role_code = "RASI_LORD"
            weight = 1.35
            label = {"ta": "ராசி அதிபதி", "en": "Rasi Lord"}
        elif is_yogakaraka:
            role_code = "YOGAKARAKA"
            weight = 1.45
            label = {"ta": "யோககாரகர்", "en": "Yogakaraka"}
        elif is_trikona:
            role_code = "TRIKONA_LORD"
            weight = 1.25
            label = {"ta": "திரிகோண அதிபதி", "en": "Trikona Lord"}
        elif has_kendra:
            role_code = "KENDRA_LORD"
            weight = 1.15
            label = {"ta": "கேந்திர அதிபதி", "en": "Kendra Lord"}
        elif is_dhana_labha:
            role_code = "DHANA_LABHA_LORD"
            weight = 1.15
            label = {"ta": "தன–லாப அதிபதி", "en": "Wealth & Gains Lord"}
        elif is_dusthana_only:
            role_code = "DUSTHANA_LORD"
            weight = 0.85
            label = {"ta": "துஸ்தான அதிபதி", "en": "Dusthana Lord"}
        else:
            role_code = "UPACHAYA_LORD"
            weight = 1.00
            label = {"ta": "உபசய அதிபதி", "en": "Upachaya Lord"}

        roles[p] = {
            "ownedHouses": owned,
            "roleCode": role_code,
            "label": label,
            "functionalWeight": weight,
            "isYogakaraka": is_yogakaraka,
            "isBadhaka": is_badhaka,
            "isRasiLord": is_rasi_lord,
        }

    # Nodes inherit functional nuance from their dispositor at runtime; store base descriptor
    roles["RA"] = {
        "ownedHouses": [],
        "roleCode": "NODE_RAHU",
        "label": {"ta": "சாயா கிரகம் (ராகு)", "en": "North Node (Rahu)"},
        "functionalWeight": 1.05,
        "isYogakaraka": False,
        "isBadhaka": False,
        "isRasiLord": False,
    }
    roles["KE"] = {
        "ownedHouses": [],
        "roleCode": "NODE_KETU",
        "label": {"ta": "சாயா கிரகம் (கேது)", "en": "South Node (Ketu)"},
        "functionalWeight": 1.00,
        "isYogakaraka": False,
        "isBadhaka": False,
        "isRasiLord": False,
    }
    return roles


def build_daily_astronomical_snapshot(
    eph: EphemerisContext,
    target_date: date,
    ayanamsa_type: AyanamsaType = "LAHIRI_CHITRAPAKSHA",
    node_mode: LunarNodeMode = "TRUE_NODE",
    latitude: float = DEFAULT_LAT,
    longitude: float = DEFAULT_LON,
) -> Dict:
    """Builds a rich, immutable DE440s daily snapshot including dignity, combustion, aspects, yogas & Moon arc."""
    cache_key = (target_date, ayanamsa_type, node_mode, round(latitude, 4), round(longitude, 4))
    cached = _SNAPSHOT_CACHE.get(cache_key)
    if cached is not None:
        return cached

    preload_year_rise_set(eph, target_date.year, latitude, longitude, include_moon=False)
    sunrise_ist, sunset_ist = find_sun_rise_set(eph, target_date, latitude, longitude)
    t_sr = eph.from_datetime_utc(sunrise_ist)
    t_eod = eph.from_datetime_utc(sunrise_ist + timedelta(hours=23, minutes=55))

    raw_positions = eph.all_navagraha_positions(t_sr, ayanamsa_type, node_mode)
    by_code: Dict[str, Dict] = {p["planetCode"]: p for p in raw_positions}
    sun_lon = by_code["SU"]["siderealLongitude"]

    enriched_positions: List[Dict] = []
    for p in raw_positions:
        code = p["planetCode"]
        dignity = compute_panchadha_dignity(code, p["rasiCode"], p["degreeInRasi"], by_code)
        combustion = compute_combustion(code, p["siderealLongitude"], sun_lon, p["isRetrograde"])
        motion_state = compute_motion_state(code, p["speedDegPerDay"])
        item = {
            **p,
            "dignity": dignity,
            "combustion": combustion,
            "motionState": motion_state,
        }
        enriched_positions.append(item)
        by_code[code] = item

    # Moon intra-day movement check (does Moon change Rasi or Nakshatra during the day?)
    moon_eod_lon = eph.sidereal_lon("MO", t_eod, ayanamsa_type)
    moon_eod_rasi = int(moon_eod_lon // 30.0) + 1
    moon_eod_nak = int(moon_eod_lon // (360.0 / 27.0)) + 1
    moon_sr = by_code["MO"]

    aspects = compute_planetary_aspects(by_code)
    conjunctions, yogas = compute_conjunctions_and_yogas(by_code)
    tamil_solar = compute_tamil_solar_date(eph, target_date, latitude, longitude, ayanamsa_type)

    result = {
        "dateIst": target_date.isoformat(),
        "weekdayIndex": target_date.weekday(),  # 0=Mon..6=Sun
        "referenceTimeIst": sunrise_ist.isoformat(),
        "sunsetTimeIst": sunset_ist.isoformat(),
        "engineVersion": ENGINE_VERSION,
        "ayanamsaType": ayanamsa_type,
        "ayanamsaDeg": round(eph.ayanamsa_deg(t_sr, ayanamsa_type), 5),
        "lunarNodeMode": node_mode,
        "tamilSolar": tamil_solar,
        "positions": enriched_positions,
        "positionsByCode": by_code,
        "moonMovement": {
            "startRasiCode": int(moon_sr["rasiCode"]),
            "endRasiCode": int(moon_eod_rasi),
            "changesRasiToday": bool(moon_sr["rasiCode"] != moon_eod_rasi),
            "startNakshatraCode": int(moon_sr["nakshatraCode"]),
            "endNakshatraCode": int(moon_eod_nak),
            "changesNakshatraToday": bool(moon_sr["nakshatraCode"] != moon_eod_nak),
            "speedDegPerDay": float(moon_sr["speedDegPerDay"]),
        },
        "aspects": aspects,
        "conjunctions": conjunctions,
        "yogas": yogas,
    }
    if len(_SNAPSHOT_CACHE) >= _SNAPSHOT_CACHE_MAX:
        _SNAPSHOT_CACHE.pop(next(iter(_SNAPSHOT_CACHE)))
    _SNAPSHOT_CACHE[cache_key] = result
    return result


def detect_period_sign_changes(
    eph: EphemerisContext,
    start_date: date,
    end_date: date,
    planets: Optional[List[str]] = None,
    ayanamsa_type: AyanamsaType = "LAHIRI_CHITRAPAKSHA",
    node_mode: LunarNodeMode = "TRUE_NODE",
    step_days: int = 1,
) -> List[Dict]:
    """Detects actual Rasi sign changes (Peyarchi / ingresses) across [start_date, end_date]."""
    tracked = planets or ["SU", "MA", "ME", "JU", "VE", "SA", "RA", "KE"]
    t0 = eph.from_datetime_utc(datetime(start_date.year, start_date.month, start_date.day, 6, 0, tzinfo=IST))
    prev_rasi: Dict[str, int] = {}
    prev_retro: Dict[str, bool] = {}
    for code in tracked:
        lon, spd = eph.planet_sidereal_and_speed(code, t0, ayanamsa_type, node_mode)
        prev_rasi[code] = int(lon // 30.0) + 1
        prev_retro[code] = spd < 0

    events: List[Dict] = []
    cur = start_date + timedelta(days=step_days)
    while cur <= end_date:
        t_cur = eph.from_datetime_utc(datetime(cur.year, cur.month, cur.day, 6, 0, tzinfo=IST))
        for code in tracked:
            lon, spd = eph.planet_sidereal_and_speed(code, t_cur, ayanamsa_type, node_mode)
            rasi = int(lon // 30.0) + 1
            if rasi != prev_rasi[code]:
                # Refine exact day if step_days > 1
                exact_day = cur
                if step_days > 1:
                    scan = cur - timedelta(days=step_days - 1)
                    while scan <= cur:
                        ts = eph.from_datetime_utc(datetime(scan.year, scan.month, scan.day, 6, 0, tzinfo=IST))
                        slon, _ = eph.planet_sidereal_and_speed(code, ts, ayanamsa_type, node_mode)
                        if int(slon // 30.0) + 1 == rasi:
                            exact_day = scan
                            break
                        scan += timedelta(days=1)
                events.append(
                    {
                        "eventType": "RASI_INGRESS",
                        "planetCode": code,
                        "planet": PLANET_NAMES[code],
                        "dateIst": exact_day.isoformat(),
                        "fromRasiCode": prev_rasi[code],
                        "fromRasi": {"ta": RASIS[prev_rasi[code] - 1]["ta"], "en": RASIS[prev_rasi[code] - 1]["en"]},
                        "toRasiCode": rasi,
                        "toRasi": {"ta": RASIS[rasi - 1]["ta"], "en": RASIS[rasi - 1]["en"]},
                        "isRetrograde": bool(spd < 0),
                    }
                )
                prev_rasi[code] = rasi

            # Detect retrograde/direct direction changes for non-luminary/non-node planets
            if code in ("MA", "ME", "JU", "VE", "SA"):
                is_ret = bool(spd < 0)
                if is_ret != prev_retro[code]:
                    events.append(
                        {
                            "eventType": "RETROGRADE_START" if is_ret else "DIRECT_RESUME",
                            "planetCode": code,
                            "planet": PLANET_NAMES[code],
                            "dateIst": cur.isoformat(),
                            "rasiCode": int(rasi),
                            "rasi": {"ta": RASIS[rasi - 1]["ta"], "en": RASIS[rasi - 1]["en"]},
                            "isRetrograde": bool(is_ret),
                        }
                    )
                    prev_retro[code] = is_ret

        cur += timedelta(days=step_days)

    events.sort(key=lambda e: (e["dateIst"], e["planetCode"]))
    return events


def find_tamil_year_bounds(
    eph: EphemerisContext,
    gregorian_start_year: int,
    ayanamsa_type: AyanamsaType = "LAHIRI_CHITRAPAKSHA",
) -> Tuple[date, date, Dict[str, str]]:
    """Finds exact Chithirai 1 start date and Panguni end date for a Tamil Solar Year starting in April of `gregorian_start_year`."""
    chithirai_1 = date(gregorian_start_year, 4, 14)
    tamil_year_label = {"ta": "", "en": ""}
    for day_off in range(12, 17):
        cand = date(gregorian_start_year, 4, day_off)
        ts = compute_tamil_solar_date(eph, cand, DEFAULT_LAT, DEFAULT_LON, ayanamsa_type)
        if ts["tamilMonthId"] == 1 and ts["tamilDay"] == 1:
            chithirai_1 = cand
            tamil_year_label = ts["tamilYear"]
            break

    next_chithirai_1 = date(gregorian_start_year + 1, 4, 14)
    for day_off in range(12, 17):
        cand = date(gregorian_start_year + 1, 4, day_off)
        ts = compute_tamil_solar_date(eph, cand, DEFAULT_LAT, DEFAULT_LON, ayanamsa_type)
        if ts["tamilMonthId"] == 1 and ts["tamilDay"] == 1:
            next_chithirai_1 = cand
            break

    panguni_end = next_chithirai_1 - timedelta(days=1)
    return chithirai_1, panguni_end, tamil_year_label
