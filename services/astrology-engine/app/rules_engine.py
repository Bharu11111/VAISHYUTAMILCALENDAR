"""Layer 3 & 4: Parashari Vedic Astrology Rules Engine (v2.0.0-parashari-gochara).

Evaluates all 12 Janma Rasis and all 27 Birth Nakshatras independently across
Daily, Weekly (Mon-Sun IST), Monthly (English + Tamil months), and Yearly
(both English Calendar Year and Tamil Solar Year) horizons.

Key Classical Rules Implemented & Versioned:
  - 9-Planet Gochara Benefic/Malefic House Evaluation
  - Exact Classical Vedha (Obstruction) Pair Cancellation + Sun-Saturn & Moon-Mercury Exemptions
  - Functional House Lordship per Janma Rasi (Rasi Lord, Yogakaraka, Trikona, Kendra, Dusthana, Badhaka)
  - 5-Fold Panchadha Maitri Dignity, Combustion (Astangata) & Retrograde/Stationary Modifiers
  - Vedic Graha Drishti (Special Aspects: Mars 4/7/8, Jupiter 5/7/9, Saturn 3/7/10, Nodes 5/7/9)
  - Saturn Transit Phases (Ezharai Sani 12/1/2, Ardhastama 4, Kandaka 7, Ashtama 8)
  - 27-Nakshatra Independent Tarabala (9-Fold) + Birth Star Lord Live Transit Strength + Gana/Nadi
  - Coherence & Non-Contradiction Guard across all 10 Life Domains
  - Explicitly Rule-Grounded Lucky Number & Lucky Colour (zero random values)
"""

from __future__ import annotations

import calendar
from datetime import date, timedelta
from typing import Dict, List, Optional, Tuple

from .constants import NAKSHATRAS, PLANET_NAMES, RASIS, TAMIL_MONTHS, WEEKDAYS
from .ephemeris import AyanamsaType, EphemerisContext, LunarNodeMode
from .jyotisha_analysis import (
    ALL_NAVAGRAHAS,
    DEFAULT_LAT,
    DEFAULT_LON,
    RASI_LORD,
    build_daily_astronomical_snapshot,
    detect_period_sign_changes,
    find_tamil_year_bounds,
    get_functional_lordship_for_rasi,
    house_offset,
)

RULES_VERSION = "2.0.0-parashari-gochara"

DOMAINS = [
    "career",
    "business",
    "finance",
    "family",
    "marriage",
    "relationships",
    "education",
    "health",
    "travel",
]

# Classical Gochara Benefic Houses from Janma Rasi (1..12)
GOCHARA_BENEFIC_HOUSES: Dict[str, set] = {
    "SU": {3, 6, 10, 11},
    "MO": {1, 3, 6, 7, 10, 11},
    "MA": {3, 6, 11},
    "ME": {2, 4, 6, 8, 10, 11},
    "JU": {2, 5, 7, 9, 11},
    "VE": {1, 2, 3, 4, 5, 8, 9, 11, 12},
    "SA": {3, 6, 11},
    "RA": {3, 6, 11},
    "KE": {3, 6, 11},
}

# Classical Gochara Vedha (Obstruction) Map: planet -> {benefic_house: vedha_house}
GOCHARA_VEDHA_MAP: Dict[str, Dict[int, int]] = {
    "SU": {3: 9, 6: 12, 10: 4, 11: 5},
    "MO": {1: 5, 3: 9, 6: 12, 7: 2, 10: 4, 11: 8},
    "MA": {3: 12, 6: 9, 11: 5},
    "ME": {2: 5, 4: 3, 6: 9, 8: 1, 10: 8, 11: 12},
    "JU": {2: 12, 5: 4, 7: 3, 9: 10, 11: 8},
    "VE": {1: 8, 2: 7, 3: 1, 4: 10, 5: 9, 8: 5, 9: 11, 11: 3, 12: 6},
    "SA": {3: 12, 6: 9, 11: 5},
    "RA": {3: 12, 6: 9, 11: 5},
    "KE": {3: 12, 6: 9, 11: 5},
}

# Father-Son Vedha exemptions in Phaladeepika / Brihat Samhita
VEDHA_EXEMPT_PAIRS = {frozenset({"SU", "SA"}), frozenset({"MO", "ME"})}

# Natural benefic/malefic baseline for aspects & conjunctions
NATURAL_BENEFICS = {"JU", "VE", "ME", "MO"}
NATURAL_MALEFICS = {"SA", "MA", "RA", "KE", "SU"}

# Horizon planet weights (sum ~ 1.0 across all 9 planets)
HORIZON_PLANET_WEIGHTS: Dict[str, Dict[str, float]] = {
    "daily": {"MO": 0.30, "ME": 0.11, "VE": 0.10, "SU": 0.09, "MA": 0.09, "JU": 0.12, "SA": 0.11, "RA": 0.04, "KE": 0.04},
    "weekly": {"MO": 0.22, "ME": 0.14, "VE": 0.12, "SU": 0.10, "MA": 0.11, "JU": 0.13, "SA": 0.10, "RA": 0.04, "KE": 0.04},
    "monthly": {"MO": 0.10, "ME": 0.13, "VE": 0.13, "SU": 0.14, "MA": 0.13, "JU": 0.15, "SA": 0.12, "RA": 0.05, "KE": 0.05},
    "yearly": {"MO": 0.02, "ME": 0.05, "VE": 0.06, "SU": 0.07, "MA": 0.10, "JU": 0.28, "SA": 0.24, "RA": 0.09, "KE": 0.09},
}

# Domain -> (primary houses from Janma Rasi, primary karaka planets)
DOMAIN_CONFIG: Dict[str, Dict] = {
    "career": {"houses": {10, 6, 11, 1}, "karakas": {"SU", "SA", "ME", "JU"}},
    "business": {"houses": {7, 10, 11, 2}, "karakas": {"ME", "JU", "VE"}},
    "finance": {"houses": {2, 11, 5, 9, 12}, "karakas": {"JU", "VE", "MO", "ME"}},
    "family": {"houses": {2, 4, 1, 7}, "karakas": {"MO", "JU", "VE"}},
    "marriage": {"houses": {7, 2, 8, 11}, "karakas": {"VE", "JU", "MO"}},
    "relationships": {"houses": {7, 5, 3, 11}, "karakas": {"VE", "MO", "ME"}},
    "education": {"houses": {4, 5, 9, 2}, "karakas": {"ME", "JU", "MO"}},
    "health": {"houses": {1, 6, 8, 12}, "karakas": {"SU", "MO", "SA", "MA"}},
    "travel": {"houses": {3, 9, 12, 4}, "karakas": {"MO", "ME", "RA", "MA"}},
}

# Explicit Classical Vedic Planetary Numerology & Colour Correspondences (Rule-Grounded — Never Random)
PLANET_LUCKY_RULE: Dict[str, Dict] = {
    "SU": {"number": "1", "colour": {"ta": "ஆரஞ்சு / செப்பு நிறம்", "en": "Saffron Orange / Copper"}},
    "MO": {"number": "2", "colour": {"ta": "முத்து வெள்ளை", "en": "Pearl White"}},
    "JU": {"number": "3", "colour": {"ta": "மஞ்சள் / பொன்னிறம்", "en": "Auspicious Yellow / Gold"}},
    "RA": {"number": "4", "colour": {"ta": "புகை நீலம்", "en": "Smoke Blue"}},
    "ME": {"number": "5", "colour": {"ta": "மரகதப் பச்சை", "en": "Emerald Green"}},
    "VE": {"number": "6", "colour": {"ta": "வெண்மை / இளஞ்சிவப்பு", "en": "Ivory White / Soft Pink"}},
    "KE": {"number": "7", "colour": {"ta": "சந்தன நிறம்", "en": "Sandalwood Cream"}},
    "SA": {"number": "8", "colour": {"ta": "கருநீலம்", "en": "Royal Navy Blue"}},
    "MA": {"number": "9", "colour": {"ta": "பவள சிவப்பு", "en": "Coral Red"}},
}

# Python weekday 0=Mon..6=Sun -> Vara Planet
WEEKDAY_LORD: Dict[int, str] = {0: "MO", 1: "MA", 2: "ME", 3: "JU", 4: "VE", 5: "SA", 6: "SU"}

# 27 Nakshatra Metadata: primary Rasi, Gana (Deva/Manushya/Rakshasa), Nadi (Adi/Madhya/Antya)
NAKSHATRA_METADATA: Dict[int, Dict] = {
    1: {"rasi": 1, "gana": "DEVA", "nadi": "ADI", "ta_gana": "தேவ கணம்"},
    2: {"rasi": 1, "gana": "MANUSHYA", "nadi": "MADHYA", "ta_gana": "மனுஷ்ய கணம்"},
    3: {"rasi": 1, "gana": "RAKSHASA", "nadi": "ANTYA", "ta_gana": "ராட்சச கணம்"},
    4: {"rasi": 2, "gana": "MANUSHYA", "nadi": "ANTYA", "ta_gana": "மனுஷ்ய கணம்"},
    5: {"rasi": 2, "gana": "DEVA", "nadi": "MADHYA", "ta_gana": "தேவ கணம்"},
    6: {"rasi": 3, "gana": "MANUSHYA", "nadi": "ADI", "ta_gana": "மனுஷ்ய கணம்"},
    7: {"rasi": 3, "gana": "DEVA", "nadi": "ADI", "ta_gana": "தேவ கணம்"},
    8: {"rasi": 4, "gana": "DEVA", "nadi": "MADHYA", "ta_gana": "தேவ கணம்"},
    9: {"rasi": 4, "gana": "RAKSHASA", "nadi": "ANTYA", "ta_gana": "ராட்சச கணம்"},
    10: {"rasi": 5, "gana": "RAKSHASA", "nadi": "ANTYA", "ta_gana": "ராட்சச கணம்"},
    11: {"rasi": 5, "gana": "MANUSHYA", "nadi": "MADHYA", "ta_gana": "மனுஷ்ய கணம்"},
    12: {"rasi": 5, "gana": "MANUSHYA", "nadi": "ADI", "ta_gana": "மனுஷ்ய கணம்"},
    13: {"rasi": 6, "gana": "DEVA", "nadi": "ADI", "ta_gana": "தேவ கணம்"},
    14: {"rasi": 6, "gana": "RAKSHASA", "nadi": "MADHYA", "ta_gana": "ராட்சச கணம்"},
    15: {"rasi": 7, "gana": "DEVA", "nadi": "ANTYA", "ta_gana": "தேவ கணம்"},
    16: {"rasi": 7, "gana": "RAKSHASA", "nadi": "ANTYA", "ta_gana": "ராட்சச கணம்"},
    17: {"rasi": 8, "gana": "DEVA", "nadi": "MADHYA", "ta_gana": "தேவ கணம்"},
    18: {"rasi": 8, "gana": "RAKSHASA", "nadi": "ADI", "ta_gana": "ராட்சச கணம்"},
    19: {"rasi": 9, "gana": "RAKSHASA", "nadi": "ADI", "ta_gana": "ராட்சச கணம்"},
    20: {"rasi": 9, "gana": "MANUSHYA", "nadi": "MADHYA", "ta_gana": "மனுஷ்ய கணம்"},
    21: {"rasi": 9, "gana": "MANUSHYA", "nadi": "ANTYA", "ta_gana": "மனுஷ்ய கணம்"},
    22: {"rasi": 10, "gana": "DEVA", "nadi": "ANTYA", "ta_gana": "தேவ கணம்"},
    23: {"rasi": 10, "gana": "RAKSHASA", "nadi": "MADHYA", "ta_gana": "ராட்சச கணம்"},
    24: {"rasi": 11, "gana": "RAKSHASA", "nadi": "ADI", "ta_gana": "ராட்சச கணம்"},
    25: {"rasi": 11, "gana": "MANUSHYA", "nadi": "ADI", "ta_gana": "மனுஷ்ய கணம்"},
    26: {"rasi": 12, "gana": "MANUSHYA", "nadi": "MADHYA", "ta_gana": "மனுஷ்ய கணம்"},
    27: {"rasi": 12, "gana": "DEVA", "nadi": "ANTYA", "ta_gana": "தேவ கணம்"},
}

# Classical 9-Fold Tarabala Table (1-indexed 1..9)
TARABALA_TABLE: Dict[int, Dict] = {
    1: {"code": "JANMA", "score": -8, "polarity": "MIXED", "ta": "ஜென்ம தாரை", "en": "Janma Tara (Self Focus & Alertness)"},
    2: {"code": "SAMPAT", "score": 32, "polarity": "FAVORABLE", "ta": "சம்பத் தாரை", "en": "Sampat Tara (Prosperity & Gains)"},
    3: {"code": "VIPAT", "score": -28, "polarity": "CAUTIOUS", "ta": "விபத் தாரை", "en": "Vipat Tara (Caution Against Hurdles)"},
    4: {"code": "KSHEMA", "score": 26, "polarity": "FAVORABLE", "ta": "ஷேம தாரை", "en": "Kshema Tara (Comfort & Stability)"},
    5: {"code": "PRATYAK", "score": -20, "polarity": "CAUTIOUS", "ta": "பிரத்யக் தாரை", "en": "Pratyak Tara (Patience Through Delays)"},
    6: {"code": "SADHANA", "score": 34, "polarity": "FAVORABLE", "ta": "சாதக தாரை", "en": "Sadhana Tara (Achievement & Success)"},
    7: {"code": "NAIDHANA", "score": -34, "polarity": "CHALLENGING", "ta": "வத / நைதன தாரை", "en": "Naidhana Tara (High Caution — Avoid Risks)"},
    8: {"code": "MITRA", "score": 24, "polarity": "FAVORABLE", "ta": "மித்ர தாரை", "en": "Mitra Tara (Supportive Alliances)"},
    9: {"code": "PARAMA_MITRA", "score": 36, "polarity": "STRONG_FAVORABLE", "ta": "பரம மித்ர தாரை", "en": "Parama Mitra Tara (Highly Auspicious)"},
}


def get_rules_metadata() -> Dict:
    """Returns full documented rule tables & active version for auditability and Admin inspection."""
    return {
        "rulesVersion": RULES_VERSION,
        "ayanamsaDefault": "LAHIRI_CHITRAPAKSHA",
        "configurableAyanamsas": ["LAHIRI_CHITRAPAKSHA", "TRUE_CHITRA", "KP", "RAMAN"],
        "methodology": "Classical Parashari Gochara + Vedha + 5-Fold Panchadha Maitri + Functional House Lordship + Graha Drishti + 9-Fold Nakshatra Tarabala",
        "domainsCovered": DOMAINS + ["general"],
        "gocharaBeneficHouses": {k: sorted(list(v)) for k, v in GOCHARA_BENEFIC_HOUSES.items()},
        "vedhaPairs": GOCHARA_VEDHA_MAP,
        "vedhaExemptions": ["Sun-Saturn", "Moon-Mercury"],
        "tarabalaClasses": TARABALA_TABLE,
        "luckyRuleAttribution": "Derived deterministically from the strongest non-combust benefic transit planet (Rasi Lord / Yogakaraka / active unobstructed benefic / Vara Lord).",
        "aiPolishDefaultEnabled": False,
    }


def _ordinal_en(n: int) -> str:
    if 11 <= (n % 100) <= 13:
        return f"{n}th"
    return f"{n}{ {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th') }"


def score_to_band(score: float) -> str:
    if score >= 28:
        return "STRONG_FAVORABLE"
    if score >= 10:
        return "MODERATE_FAVORABLE"
    if score > -10:
        return "MIXED_BALANCED"
    if score > -28:
        return "CAUTIOUS"
    return "CHALLENGING"


def check_vedha(planet_code: str, transit_house: int, houses_by_planet: Dict[str, int]) -> Optional[str]:
    """Checks if a benefic Gochara transit is obstructed by Vedha from another planet."""
    vedha_house = GOCHARA_VEDHA_MAP.get(planet_code, {}).get(transit_house)
    if vedha_house is None:
        return None
    for other, other_house in houses_by_planet.items():
        if other == planet_code or other_house != vedha_house:
            continue
        if frozenset({planet_code, other}) in VEDHA_EXEMPT_PAIRS:
            continue
        return other
    return None


def classify_saturn_phase(saturn_house: int) -> Optional[Dict]:
    if saturn_house == 12:
        return {"code": "EZHARAI_VIRAYA", "ta": "விரய சனி (ஏழரைச் சனி முதல் கட்டம்)", "en": "Ezharai Sani (12th House — Expenditure & Discipline Phase)"}
    if saturn_house == 1:
        return {"code": "EZHARAI_JANMA", "ta": "ஜென்ம சனி (ஏழரைச் சனி நடுக்கட்டம்)", "en": "Janma Sani (1st House — Responsibility & Resilience Phase)"}
    if saturn_house == 2:
        return {"code": "EZHARAI_PATHA", "ta": "பாத சனி (ஏழரைச் சனி இறுதிக்கட்டம்)", "en": "Patha Sani (2nd House — Gradual Relief & Financial Care)"}
    if saturn_house == 4:
        return {"code": "ARDHASTAMA_SANI", "ta": "அர்த்தாஷ்டம சனி (4-ஆம் இடம்)", "en": "Ardhastama Sani (4th House — Home & Workload Balance)"}
    if saturn_house == 7:
        return {"code": "KANDAKA_SANI", "ta": "கண்டக சனி (7-ஆம் இடம்)", "en": "Kandaka Sani (7th House — Partnership Patience)"}
    if saturn_house == 8:
        return {"code": "ASHTAMA_SANI", "ta": "அஷ்டம சனி (8-ஆம் இடம்)", "en": "Ashtama Sani (8th House — Cautious Progress & Steady Effort)"}
    return None


def evaluate_rasi_on_snapshot(
    janma_rasi: int,
    snapshot: Dict,
    horizon: str = "daily",
) -> Dict:
    """Core Parashari evaluation of one Janma Rasi (1..12) on an astronomical snapshot."""
    by_code: Dict[str, Dict] = snapshot["positionsByCode"]
    roles = get_functional_lordship_for_rasi(janma_rasi)
    weights = HORIZON_PLANET_WEIGHTS.get(horizon, HORIZON_PLANET_WEIGHTS["daily"])

    houses_by_planet: Dict[str, int] = {
        code: house_offset(janma_rasi, by_code[code]["rasiCode"]) for code in ALL_NAVAGRAHAS
    }

    planet_factors: List[Dict] = []
    for code in ALL_NAVAGRAHAS:
        pos = by_code[code]
        h = houses_by_planet[code]
        role = roles[code]
        dignity = pos["dignity"]
        combust = pos["combustion"]
        motion = pos["motionState"]

        is_benefic_house = h in GOCHARA_BENEFIC_HOUSES[code]
        vedha_by = check_vedha(code, h, houses_by_planet) if is_benefic_house else None

        # Base Gochara polarity score [-40 .. +40]
        if is_benefic_house:
            base = 34.0 if code in ("JU", "MO", "VE", "ME") else 28.0
            if vedha_by:
                base *= 0.35  # Vedha obstructs full benefic flow
        else:
            if code == "MO" and h == 8:
                base = -42.0  # Chandrashtamam!
            elif code == "SA" and h in (1, 8, 12):
                base = -28.0
            elif code == "SA" and h in (4, 7):
                base = -20.0
            elif code == "JU" and h in (1, 3, 6, 8, 12):
                # Jupiter's 5/7/9 aspects still soften malefic house placement
                base = -12.0 if h in (6, 8, 12) else -6.0
            elif h in (6, 8, 12):
                base = -24.0
            else:
                base = -10.0

        # Dignity modifier (Panchadha Maitri + Exaltation/Debilitation)
        dignity_adj = dignity["score"] * 18.0
        # Combustion modifier
        if combust["isDeepCombust"]:
            combust_adj = -14.0 if code in NATURAL_BENEFICS else -8.0
        elif combust["isCombust"]:
            combust_adj = -8.0 if code in NATURAL_BENEFICS else -4.0
        else:
            combust_adj = 0.0

        # Retrograde / Stationary modifier
        if motion == "STATIONARY":
            motion_adj = -6.0
        elif motion == "RETROGRADE" and code not in ("RA", "KE"):
            motion_adj = 4.0 if (is_benefic_house and code in NATURAL_BENEFICS) else -7.0
        else:
            motion_adj = 0.0

        raw_score = (base + dignity_adj + combust_adj + motion_adj) * role["functionalWeight"]
        # Badhaka lord in Dusthana/afflicted reduces smooth flow slightly
        if role["isBadhaka"] and not is_benefic_house:
            raw_score -= 6.0

        net_score = max(-55.0, min(55.0, raw_score))
        planet_factors.append(
            {
                "planetCode": code,
                "planet": PLANET_NAMES[code],
                "transitRasiCode": pos["rasiCode"],
                "transitRasi": pos["rasi"],
                "house": h,
                "ownedHouses": role["ownedHouses"],
                "functionalRole": role["roleCode"],
                "functionalRoleLabel": role["label"],
                "isBeneficHouse": is_benefic_house,
                "vedhaBy": vedha_by,
                "dignityCode": dignity["code"],
                "dignityLabel": dignity["label"],
                "dignityScore": dignity["score"],
                "isRetrograde": pos["isRetrograde"],
                "motionState": motion,
                "isCombust": combust["isCombust"],
                "isDeepCombust": combust["isDeepCombust"],
                "netScore": round(net_score, 2),
                "weightedContribution": round(net_score * weights[code], 2),
            }
        )

    # Aspects falling on Janma Rasi (1st house) and key houses (2,4,5,7,9,10,11)
    aspects_on_rasi = snapshot["aspects"]["onRasi"]
    aspects_on_janma = aspects_on_rasi.get(janma_rasi, [])

    # Active Yogas relevant to this Janma Rasi
    relevant_yogas = []
    for yg in snapshot["yogas"]:
        yh = house_offset(janma_rasi, yg["rasiCode"])
        relevant_yogas.append({**yg, "houseFromJanma": yh})

    # Compute 9 Life-Domain Scores independently using house placement + house lord + aspects + karakas!
    domain_details: Dict[str, Dict] = {}
    pf_by_code = {pf["planetCode"]: pf for pf in planet_factors}

    for dom in DOMAINS:
        cfg = DOMAIN_CONFIG[dom]
        target_houses = cfg["houses"]
        karakas = cfg["karakas"]

        score = 0.0
        drivers: List[Dict] = []

        for pf in planet_factors:
            code = pf["planetCode"]
            h = pf["house"]
            owns_domain_house = bool(set(pf["ownedHouses"]) & target_houses)
            in_domain_house = h in target_houses
            is_karaka = code in karakas

            relevance = 0.0
            if in_domain_house:
                relevance += 1.0
            if owns_domain_house:
                relevance += 0.85
            if is_karaka:
                relevance += 0.65

            if relevance > 0:
                # Special domain-specific Parashari adjustments
                dom_score = pf["netScore"]
                # 12th house malefics increase finance expenditure / health fatigue but aid foreign travel
                if dom == "finance" and h == 12 and code in NATURAL_MALEFICS:
                    dom_score = min(dom_score, -18.0)
                elif dom == "travel" and h in (3, 9, 12) and code in ("RA", "MO", "ME", "JU"):
                    dom_score = max(dom_score, 12.0)
                elif dom == "business" and code == "ME" and (pf["isRetrograde"] or pf["isCombust"]):
                    dom_score -= 10.0
                elif dom == "marriage" and code == "VE" and (pf["isRetrograde"] or pf["isCombust"]):
                    dom_score -= 12.0
                elif dom == "health" and code == "MO" and h == 8:
                    dom_score = -36.0

                contrib = dom_score * relevance * (0.55 + weights[code] * 2.2)
                score += contrib
                drivers.append(
                    {
                        "planetCode": code,
                        "house": h,
                        "inDomainHouse": in_domain_house,
                        "ownsDomainHouse": owns_domain_house,
                        "isKaraka": is_karaka,
                        "contribution": round(contrib, 2),
                        "dignityCode": pf["dignityCode"],
                        "vedhaBy": pf["vedhaBy"],
                        "isRetrograde": pf["isRetrograde"],
                        "isCombust": pf["isCombust"],
                    }
                )

        # Add Vedic Graha Drishti aspects falling on the domain's primary houses
        aspect_delta = 0.0
        aspect_notes = []
        for th in target_houses:
            target_rasi = ((janma_rasi + th - 2) % 12) + 1
            for asp in aspects_on_rasi.get(target_rasi, []):
                fp = asp["fromPlanet"]
                if fp == "JU":
                    aspect_delta += 6.0
                    aspect_notes.append({"fromPlanet": fp, "aspectHouse": asp["aspectHouse"], "targetHouse": th, "tone": "PROTECTIVE"})
                elif fp == "VE":
                    aspect_delta += 3.5
                elif fp == "SA":
                    aspect_delta -= 4.5 if th in (1, 4, 7, 10) else 2.5
                    aspect_notes.append({"fromPlanet": fp, "aspectHouse": asp["aspectHouse"], "targetHouse": th, "tone": "DISCIPLINING"})
                elif fp == "MA":
                    aspect_delta -= 4.0 if th in (1, 4, 7, 8) else 2.0
                    aspect_notes.append({"fromPlanet": fp, "aspectHouse": asp["aspectHouse"], "targetHouse": th, "tone": "ENERGIZING_OR_SHARP"})

        # Active Yoga bonus/penalty for domain
        for yg in relevant_yogas:
            if yg["houseFromJanma"] in target_houses:
                if yg["polarity"] == "BENEFIC":
                    score += 9.0
                elif yg["polarity"] == "CHALLENGING":
                    score -= 10.0
                elif yg["polarity"] == "CAUTIOUS":
                    score -= 6.0

        # Normalize domain score cleanly into [-100, +100]
        final_dom_score = round(max(-85.0, min(85.0, (score * 0.42) + aspect_delta)), 1)
        drivers.sort(key=lambda d: abs(d["contribution"]), reverse=True)

        # Detect nuanced mixed state (strong positive + strong negative both present in same domain)
        pos_drivers = [d for d in drivers if d["contribution"] >= 8.0]
        neg_drivers = [d for d in drivers if d["contribution"] <= -8.0]
        has_mixed_tension = bool(pos_drivers and neg_drivers)

        domain_details[dom] = {
            "score": final_dom_score,
            "band": score_to_band(final_dom_score),
            "hasMixedTension": has_mixed_tension,
            "primaryDriver": drivers[0] if drivers else None,
            "secondaryDriver": drivers[1] if len(drivers) > 1 else None,
            "positiveDriver": pos_drivers[0] if pos_drivers else None,
            "cautionDriver": neg_drivers[0] if neg_drivers else None,
            "keyAspects": aspect_notes[:2],
        }

    # Layer 4: Coherence & Non-Contradiction Guard for General Wellbeing
    # General score MUST align mathematically with the median & weighted average of the 9 domains
    dom_scores = sorted(d["score"] for d in domain_details.values())
    median_dom = dom_scores[len(dom_scores) // 2]
    mean_dom = sum(dom_scores) / len(dom_scores)
    general_score = round(0.55 * mean_dom + 0.45 * median_dom, 1)

    # Chandrashtamam strictly prevents daily general from claiming "STRONG_FAVORABLE"
    is_chandrashtamam = houses_by_planet["MO"] == 8
    if horizon == "daily" and is_chandrashtamam and general_score > 5.0:
        general_score = -12.0

    general_band = score_to_band(general_score)

    # Disjoint Favorable Factors vs Attention Points (Zero Contradiction!)
    favorable_planets = sorted(
        [pf for pf in planet_factors if pf["netScore"] >= 10.0],
        key=lambda x: x["netScore"],
        reverse=True,
    )
    caution_planets = sorted(
        [pf for pf in planet_factors if pf["netScore"] <= -10.0],
        key=lambda x: x["netScore"],
    )

    saturn_phase = classify_saturn_phase(houses_by_planet["SA"])

    # Explicitly Rule-Grounded Lucky Number & Lucky Colour (Zero Randomness!)
    rasi_lord_code = RASI_LORD[janma_rasi]
    weekday_lord_code = WEEKDAY_LORD[snapshot["weekdayIndex"]]
    lucky_planet = None
    lucky_rule_reason_ta = ""
    lucky_rule_reason_en = ""

    # Priority 1: Strong unobstructed Rasi Lord or Yogakaraka (non-combust)
    for cand in sorted(
        [pf for pf in planet_factors if pf["planetCode"] in ("SU", "MO", "MA", "ME", "JU", "VE", "SA") and not pf["isCombust"] and pf["vedhaBy"] is None and pf["netScore"] > 5],
        key=lambda x: (1 if x["functionalRole"] in ("YOGAKARAKA", "RASI_LORD") else 0, x["netScore"]),
        reverse=True,
    ):
        lucky_planet = cand["planetCode"]
        lucky_rule_reason_ta = f"{cand['planet']['ta']} {cand['house']}-ஆம் இட சுப சஞ்சாரம் ({cand['functionalRoleLabel']['ta']})"
        lucky_rule_reason_en = f"{cand['planet']['en']} favorable {_ordinal_en(cand['house'])}-house transit ({cand['functionalRoleLabel']['en']})"
        break

    # Priority 2: Fallback strictly to Rasi Lord if unobstructed, else Weekday Vara Lord
    if lucky_planet is None:
        rl = pf_by_code[rasi_lord_code]
        if not rl["isCombust"]:
            lucky_planet = rasi_lord_code
            lucky_rule_reason_ta = f"ராசி அதிபதி {rl['planet']['ta']} அடிப்படை விதி"
            lucky_rule_reason_en = f"Rasi Lord {rl['planet']['en']} traditional rulership rule"
        else:
            lucky_planet = weekday_lord_code
            lucky_rule_reason_ta = f"வார அதிபதி {PLANET_NAMES[weekday_lord_code]['ta']} அடிப்படை விதி"
            lucky_rule_reason_en = f"Weekday Lord {PLANET_NAMES[weekday_lord_code]['en']} traditional rule"

    lucky_info = PLANET_LUCKY_RULE[lucky_planet]

    return {
        "rasiCode": janma_rasi,
        "rasi": RASIS[janma_rasi - 1],
        "rulesVersion": RULES_VERSION,
        "horizon": horizon,
        "generalScore": general_score,
        "generalBand": general_band,
        "isChandrashtamam": is_chandrashtamam,
        "saturnPhase": saturn_phase,
        "rasiLordState": pf_by_code[rasi_lord_code],
        "moonState": pf_by_code["MO"],
        "jupiterState": pf_by_code["JU"],
        "saturnState": pf_by_code["SA"],
        "rahuState": pf_by_code["RA"],
        "ketuState": pf_by_code["KE"],
        "planetFactors": planet_factors,
        "aspectsOnJanma": aspects_on_janma,
        "activeYogas": relevant_yogas,
        "domains": domain_details,
        "favorableDrivers": favorable_planets[:3],
        "attentionDrivers": caution_planets[:3],
        "lucky": {
            "planetCode": lucky_planet,
            "number": lucky_info["number"],
            "colour": lucky_info["colour"],
            "ruleAttribution": {"ta": lucky_rule_reason_ta, "en": lucky_rule_reason_en},
        },
    }


def evaluate_nakshatra_on_snapshot(
    birth_nakshatra: int,
    snapshot: Dict,
    rasi_evaluations: Dict[int, Dict],
    horizon: str = "daily",
) -> Dict:
    """Independent 27-Nakshatra Evaluation strictly separating Birth Star from Daily Transit Moon Star."""
    star_info = NAKSHATRAS[birth_nakshatra - 1]
    meta = NAKSHATRA_METADATA[birth_nakshatra]
    parent_rasi_code = meta["rasi"]
    parent_eval = rasi_evaluations[parent_rasi_code]

    transit_moon_nak = snapshot["positionsByCode"]["MO"]["nakshatraCode"]
    transit_moon_nak_info = NAKSHATRAS[transit_moon_nak - 1]

    # Exact 1..27 star distance from Birth Nakshatra to Transit Moon Nakshatra
    star_distance = ((transit_moon_nak - birth_nakshatra) % 27) + 1
    tara_index = ((star_distance - 1) % 9) + 1
    tara = TARABALA_TABLE[tara_index]

    # Special Classical Nakshatra Sensitivity Flags
    is_chandrashtama_star = star_distance == 17
    is_adhana_star = star_distance == 19
    is_vainashika_star = star_distance == 22

    # Birth Nakshatra Lord's live transit strength (differentiates stars sharing the same Rasi!)
    star_lord_code = star_info["lord"]
    star_lord_factor = next(
        pf for pf in parent_eval["planetFactors"] if pf["planetCode"] == star_lord_code
    )

    # Combine: 40% Parent Rasi Gochara + 35% Tarabala + 25% Birth Star Lord Live Transit Strength
    tara_score = float(tara["score"])
    if is_chandrashtama_star or is_vainashika_star:
        tara_score = min(tara_score, -32.0)

    lord_score = star_lord_factor["netScore"] * 1.15
    if horizon == "daily":
        composite_delta = (0.35 * tara_score) + (0.25 * lord_score) - (0.40 * 0.0)
        nak_general_score = round(
            max(-85.0, min(85.0, 0.40 * parent_eval["generalScore"] + 0.35 * tara_score + 0.25 * lord_score)),
            1,
        )
    else:
        # For Weekly/Monthly/Yearly, Birth Star Lord's transit dominates alongside parent Rasi
        nak_general_score = round(
            max(-85.0, min(85.0, 0.55 * parent_eval["generalScore"] + 0.30 * lord_score + 0.15 * tara_score)),
            1,
        )

    # Compute independent domain scores per Nakshatra (shifting each domain by Birth Star Lord + Tarabala + Gana nuance)
    nak_domains: Dict[str, Dict] = {}
    for dom, p_dom in parent_eval["domains"].items():
        dom_shift = 0.0
        # Star Lord directly colors its karaka domains
        if star_lord_code in DOMAIN_CONFIG[dom]["karakas"]:
            dom_shift += lord_score * 0.38
        else:
            dom_shift += lord_score * 0.14

        if horizon == "daily":
            dom_shift += tara_score * (0.32 if dom in ("health", "travel", "career", "finance") else 0.22)

        # Gana temperament adjustment for interpersonal/work balance
        if meta["gana"] == "DEVA" and dom in ("education", "family"):
            dom_shift += 3.0
        elif meta["gana"] == "MANUSHYA" and dom in ("business", "career"):
            dom_shift += 3.0
        elif meta["gana"] == "RAKSHASA" and dom in ("relationships", "family") and tara_score < 0:
            dom_shift -= 4.0

        sc = round(max(-85.0, min(85.0, p_dom["score"] * 0.62 + dom_shift)), 1)
        nak_domains[dom] = {
            **p_dom,
            "score": sc,
            "band": score_to_band(sc),
            "starLordCode": star_lord_code,
            "starLordHouse": star_lord_factor["house"],
            "starLordDignity": star_lord_factor["dignityCode"],
        }

    # Coherence check for Nakshatra general score
    n_scores = sorted(d["score"] for d in nak_domains.values())
    nak_general_score = round(0.5 * nak_general_score + 0.5 * n_scores[len(n_scores) // 2], 1)
    if horizon == "daily" and (is_chandrashtama_star or tara["code"] == "NAIDHANA") and nak_general_score > 0:
        nak_general_score = -14.0

    # Lucky rule for Nakshatra: Birth Star Lord if unobstructed & non-combust, else parent Rasi lucky planet
    if not star_lord_factor["isCombust"] and star_lord_factor["netScore"] >= 0:
        nak_lucky_planet = star_lord_code
        nak_lucky_reason = {
            "ta": f"ஜென்ம நட்சத்திர அதிபதி {PLANET_NAMES[star_lord_code]['ta']} ({star_lord_factor['house']}-ஆம் இடம்) அடிப்படையில்",
            "en": f"Based on Birth Nakshatra Lord {PLANET_NAMES[star_lord_code]['en']} ({_ordinal_en(star_lord_factor['house'])} house transit)",
        }
    else:
        nak_lucky_planet = parent_eval["lucky"]["planetCode"]
        nak_lucky_reason = parent_eval["lucky"]["ruleAttribution"]

    l_info = PLANET_LUCKY_RULE[nak_lucky_planet]

    return {
        "nakshatraCode": birth_nakshatra,
        "nakshatra": star_info,
        "parentRasiCode": parent_rasi_code,
        "parentRasi": RASIS[parent_rasi_code - 1],
        "gana": meta["gana"],
        "ganaTa": meta["ta_gana"],
        "nadi": meta["nadi"],
        "starLord": PLANET_NAMES[star_lord_code],
        "starLordCode": star_lord_code,
        "starLordState": star_lord_factor,
        "transitMoonNakshatraCode": transit_moon_nak,
        "transitMoonNakshatra": transit_moon_nak_info,
        "starDistanceFromBirth": star_distance,
        "tarabala": {
            "index": tara_index,
            "code": tara["code"],
            "ta": tara["ta"],
            "en": tara["en"],
            "score": tara["score"],
            "polarity": tara["polarity"],
            "isChandrashtamaStar": is_chandrashtama_star,
            "isAdhanaStar": is_adhana_star,
            "isVainashikaStar": is_vainashika_star,
        },
        "rulesVersion": RULES_VERSION,
        "horizon": horizon,
        "generalScore": nak_general_score,
        "generalBand": score_to_band(nak_general_score),
        "isChandrashtamam": parent_eval["isChandrashtamam"] or is_chandrashtama_star,
        "saturnPhase": parent_eval["saturnPhase"],
        "domains": nak_domains,
        "favorableDrivers": parent_eval["favorableDrivers"],
        "attentionDrivers": parent_eval["attentionDrivers"],
        "lucky": {
            "planetCode": nak_lucky_planet,
            "number": l_info["number"],
            "colour": l_info["colour"],
            "ruleAttribution": nak_lucky_reason,
        },
    }


def evaluate_daily_all(
    eph: EphemerisContext,
    target_date: date,
    ayanamsa_type: AyanamsaType = "LAHIRI_CHITRAPAKSHA",
    node_mode: LunarNodeMode = "TRUE_NODE",
) -> Dict:
    """Evaluates Daily structured prediction factors for all 12 Rasis & all 27 Nakshatras."""
    snap = build_daily_astronomical_snapshot(eph, target_date, ayanamsa_type, node_mode)
    rasi_evals = {r: evaluate_rasi_on_snapshot(r, snap, "daily") for r in range(1, 13)}
    nak_evals = {n: evaluate_nakshatra_on_snapshot(n, snap, rasi_evals, "daily") for n in range(1, 28)}
    return {
        "period": "daily",
        "periodKey": target_date.isoformat(),
        "calendarSystem": "ENGLISH",
        "periodStartDate": target_date.isoformat(),
        "periodEndDate": target_date.isoformat(),
        "periodLabel": {
            "ta": f"{target_date.strftime('%d-%m-%Y')} ({snap['tamilSolar']['tamilDateLabel']['ta']}, {WEEKDAYS[target_date.weekday()]['ta']})",
            "en": f"{target_date.strftime('%d %b %Y')} ({snap['tamilSolar']['tamilDateLabel']['en']}, {WEEKDAYS[target_date.weekday()]['en']})",
        },
        "rulesVersion": RULES_VERSION,
        "snapshot": snap,
        "rasiEvaluations": rasi_evals,
        "nakshatraEvaluations": nak_evals,
    }


def evaluate_weekly_all(
    eph: EphemerisContext,
    reference_date: date,
    ayanamsa_type: AyanamsaType = "LAHIRI_CHITRAPAKSHA",
    node_mode: LunarNodeMode = "TRUE_NODE",
) -> Dict:
    """Evaluates Weekly (Monday to Sunday IST) predictions across all 7 days for 12 Rasis & 27 Nakshatras."""
    monday = reference_date - timedelta(days=reference_date.weekday())
    sunday = monday + timedelta(days=6)
    iso_year, iso_week, _ = monday.isocalendar()
    period_key = f"{iso_year}-W{iso_week:02d}"

    daily_snaps = [
        build_daily_astronomical_snapshot(eph, monday + timedelta(days=i), ayanamsa_type, node_mode)
        for i in range(7)
    ]
    mid_snap = daily_snaps[3]  # Thursday midpoint snapshot
    week_transits = detect_period_sign_changes(
        eph, monday, sunday, planets=["SU", "MO", "MA", "ME", "JU", "VE", "SA", "RA", "KE"],
        ayanamsa_type=ayanamsa_type, node_mode=node_mode, step_days=1
    )

    # Evaluate every day of the week to identify exact Favorable Days and Attention Days!
    rasi_week_evals: Dict[int, Dict] = {}
    day_rasi_matrix: List[Dict[int, Dict]] = [
        {r: evaluate_rasi_on_snapshot(r, s, "weekly") for r in range(1, 13)} for s in daily_snaps
    ]

    for r in range(1, 13):
        per_day = [(daily_snaps[i]["dateIst"], day_rasi_matrix[i][r]) for i in range(7)]
        ranked = sorted(per_day, key=lambda x: x[1]["generalScore"], reverse=True)
        fav_days = [
            {
                "date": dt,
                "weekday": WEEKDAYS[date.fromisoformat(dt).weekday()],
                "score": ev["generalScore"],
                "reason": {
                    "ta": f"சந்திரன் {ev['moonState']['house']}-ஆம் இட சஞ்சாரம்",
                    "en": f"Moon in {_ordinal_en(ev['moonState']['house'])} house",
                },
            }
            for dt, ev in ranked[:2]
            if ev["generalScore"] >= 0
        ]
        att_days = [
            {
                "date": dt,
                "weekday": WEEKDAYS[date.fromisoformat(dt).weekday()],
                "score": ev["generalScore"],
                "reason": {
                    "ta": "சந்திராஷ்டம கவனம்" if ev["isChandrashtamam"] else f"சந்திரன் {ev['moonState']['house']}-ஆம் இட சஞ்சாரம்",
                    "en": "Chandrashtamam caution" if ev["isChandrashtamam"] else f"Moon in {_ordinal_en(ev['moonState']['house'])} house",
                },
            }
            for dt, ev in reversed(ranked[-2:])
            if ev["isChandrashtamam"] or ev["generalScore"] < 8
        ]
        # Aggregate weekly domain averages from all 7 days
        base = dict(day_rasi_matrix[3][r])
        agg_domains = {}
        for dom in DOMAINS:
            avg_s = round(sum(ev["domains"][dom]["score"] for _, ev in per_day) / 7.0, 1)
            agg_domains[dom] = {**base["domains"][dom], "score": avg_s, "band": score_to_band(avg_s)}
        avg_gen = round(sum(ev["generalScore"] for _, ev in per_day) / 7.0, 1)
        base["generalScore"] = avg_gen
        base["generalBand"] = score_to_band(avg_gen)
        base["domains"] = agg_domains
        base["favorableDays"] = fav_days
        base["attentionDays"] = att_days
        base["periodTransits"] = [t for t in week_transits if t["planetCode"] != "MO"]
        base["moonRasisVisited"] = list(dict.fromkeys(s["positionsByCode"]["MO"]["rasi"]["en"] for s in daily_snaps))
        rasi_week_evals[r] = base

    nak_week_evals: Dict[int, Dict] = {}
    day_nak_matrix: List[Dict[int, Dict]] = [
        {n: evaluate_nakshatra_on_snapshot(n, daily_snaps[i], day_rasi_matrix[i], "weekly") for n in range(1, 28)}
        for i in range(7)
    ]
    for n in range(1, 28):
        per_day = [(daily_snaps[i]["dateIst"], day_nak_matrix[i][n]) for i in range(7)]
        ranked = sorted(per_day, key=lambda x: x[1]["generalScore"], reverse=True)
        base = dict(day_nak_matrix[3][n])
        agg_domains = {}
        for dom in DOMAINS:
            avg_s = round(sum(ev["domains"][dom]["score"] for _, ev in per_day) / 7.0, 1)
            agg_domains[dom] = {**base["domains"][dom], "score": avg_s, "band": score_to_band(avg_s)}
        avg_gen = round(sum(ev["generalScore"] for _, ev in per_day) / 7.0, 1)
        base["generalScore"] = avg_gen
        base["generalBand"] = score_to_band(avg_gen)
        base["domains"] = agg_domains
        base["favorableDays"] = [
            {
                "date": dt,
                "weekday": WEEKDAYS[date.fromisoformat(dt).weekday()],
                "score": ev["generalScore"],
                "reason": {"ta": ev["tarabala"]["ta"], "en": ev["tarabala"]["en"]},
            }
            for dt, ev in ranked[:2]
        ]
        base["attentionDays"] = [
            {
                "date": dt,
                "weekday": WEEKDAYS[date.fromisoformat(dt).weekday()],
                "score": ev["generalScore"],
                "reason": {"ta": ev["tarabala"]["ta"], "en": ev["tarabala"]["en"]},
            }
            for dt, ev in reversed(ranked[-2:])
            if ev["generalScore"] < 8 or ev["isChandrashtamam"]
        ]
        base["periodTransits"] = [t for t in week_transits if t["planetCode"] != "MO"]
        nak_week_evals[n] = base

    return {
        "period": "weekly",
        "periodKey": period_key,
        "calendarSystem": "ENGLISH",
        "periodStartDate": monday.isoformat(),
        "periodEndDate": sunday.isoformat(),
        "periodLabel": {
            "ta": f"{monday.strftime('%d-%m-%Y')} முதல் {sunday.strftime('%d-%m-%Y')} வரை (திங்கள் – ஞாயிறு)",
            "en": f"{monday.strftime('%d %b')} – {sunday.strftime('%d %b %Y')} (Mon – Sun)",
        },
        "rulesVersion": RULES_VERSION,
        "snapshot": {**mid_snap, "periodTransits": week_transits},
        "rasiEvaluations": rasi_week_evals,
        "nakshatraEvaluations": nak_week_evals,
    }


def evaluate_monthly_all(
    eph: EphemerisContext,
    year: int,
    month: int,
    ayanamsa_type: AyanamsaType = "LAHIRI_CHITRAPAKSHA",
    node_mode: LunarNodeMode = "TRUE_NODE",
) -> Dict:
    """Evaluates Monthly predictions (English month + overlapping Tamil solar months) via full-month sweep."""
    last_day = calendar.monthrange(year, month)[1]
    start_dt = date(year, month, 1)
    end_dt = date(year, month, last_day)
    period_key = f"{year}-{month:02d}"

    # Sample 6 evenly spaced dates across the month (~every 5 days) + exact full-month planetary ingresses
    sample_days = [date(year, month, d) for d in (1, 6, 12, 18, 24, last_day)]
    snaps = [build_daily_astronomical_snapshot(eph, d, ayanamsa_type, node_mode) for d in sample_days]
    mid_snap = snaps[2]

    # Collect overlapping Tamil solar months accurately from start and end dates
    tm_start = snaps[0]["tamilSolar"]["tamilMonth"]
    tm_end = snaps[-1]["tamilSolar"]["tamilMonth"]
    tamil_months_ta = tm_start["ta"] if tm_start["ta"] == tm_end["ta"] else f"{tm_start['ta']} – {tm_end['ta']}"
    tamil_months_en = tm_start["en"] if tm_start["en"] == tm_end["en"] else f"{tm_start['en']} – {tm_end['en']}"

    month_transits = detect_period_sign_changes(
        eph, start_dt, end_dt, planets=["SU", "MA", "ME", "JU", "VE", "SA", "RA", "KE"],
        ayanamsa_type=ayanamsa_type, node_mode=node_mode, step_days=1
    )

    rasi_snaps = [{r: evaluate_rasi_on_snapshot(r, s, "monthly") for r in range(1, 13)} for s in snaps]
    nak_snaps = [
        {n: evaluate_nakshatra_on_snapshot(n, snaps[i], rasi_snaps[i], "monthly") for n in range(1, 28)}
        for i in range(len(snaps))
    ]

    rasi_month_evals: Dict[int, Dict] = {}
    for r in range(1, 13):
        per_pt = [(snaps[i]["dateIst"], rasi_snaps[i][r]) for i in range(len(snaps))]
        base = dict(rasi_snaps[2][r])
        agg_domains = {}
        for dom in DOMAINS:
            avg_s = round(sum(ev["domains"][dom]["score"] for _, ev in per_pt) / len(per_pt), 1)
            agg_domains[dom] = {**base["domains"][dom], "score": avg_s, "band": score_to_band(avg_s)}
        avg_gen = round(sum(ev["generalScore"] for _, ev in per_pt) / len(per_pt), 1)
        ranked = sorted(per_pt, key=lambda x: x[1]["generalScore"], reverse=True)
        base["generalScore"] = avg_gen
        base["generalBand"] = score_to_band(avg_gen)
        base["domains"] = agg_domains
        base["favorablePeriods"] = [
            {
                "date": dt,
                "label": {
                    "ta": f"{dt} ஒட்டிய நாட்கள் ({ev['rasiLordState']['planet']['ta']} வலு)",
                    "en": f"Around {dt} (Supportive {ev['rasiLordState']['planet']['en']} phase)",
                },
            }
            for dt, ev in ranked[:2]
        ]
        base["importantDates"] = [
            {
                "date": tr["dateIst"],
                "label": {
                    "ta": f"{tr['planet']['ta']} பெயர்ச்சி ({tr.get('toRasi', tr.get('rasi', {})).get('ta', '')})",
                    "en": f"{tr['planet']['en']} transit ({tr.get('toRasi', tr.get('rasi', {})).get('en', '')})",
                },
            }
            for tr in month_transits[:4]
        ]
        base["periodTransits"] = month_transits
        base["tamilMonthSpan"] = {"ta": tamil_months_ta, "en": tamil_months_en}
        rasi_month_evals[r] = base

    nak_month_evals: Dict[int, Dict] = {}
    for n in range(1, 28):
        per_pt = [(snaps[i]["dateIst"], nak_snaps[i][n]) for i in range(len(snaps))]
        base = dict(nak_snaps[2][n])
        agg_domains = {}
        for dom in DOMAINS:
            avg_s = round(sum(ev["domains"][dom]["score"] for _, ev in per_pt) / len(per_pt), 1)
            agg_domains[dom] = {**base["domains"][dom], "score": avg_s, "band": score_to_band(avg_s)}
        avg_gen = round(sum(ev["generalScore"] for _, ev in per_pt) / len(per_pt), 1)
        ranked = sorted(per_pt, key=lambda x: x[1]["generalScore"], reverse=True)
        base["generalScore"] = avg_gen
        base["generalBand"] = score_to_band(avg_gen)
        base["domains"] = agg_domains
        base["favorablePeriods"] = [
            {"date": dt, "label": {"ta": f"{dt} ஒட்டிய நாட்கள் ({ev['tarabala']['ta']})", "en": f"Around {dt} ({ev['tarabala']['en']})"}}
            for dt, ev in ranked[:2]
        ]
        base["importantDates"] = rasi_month_evals[base["parentRasiCode"]]["importantDates"]
        base["periodTransits"] = month_transits
        base["tamilMonthSpan"] = {"ta": tamil_months_ta, "en": tamil_months_en}
        nak_month_evals[n] = base

    eng_month_name = start_dt.strftime("%B %Y")
    return {
        "period": "monthly",
        "periodKey": period_key,
        "calendarSystem": "ENGLISH",
        "periodStartDate": start_dt.isoformat(),
        "periodEndDate": end_dt.isoformat(),
        "periodLabel": {
            "ta": f"{tamil_months_ta} ({eng_month_name})",
            "en": f"{eng_month_name} ({tamil_months_en})",
        },
        "rulesVersion": RULES_VERSION,
        "snapshot": {**mid_snap, "periodTransits": month_transits, "tamilMonthSpan": {"ta": tamil_months_ta, "en": tamil_months_en}},
        "rasiEvaluations": rasi_month_evals,
        "nakshatraEvaluations": nak_month_evals,
    }


def evaluate_yearly_all(
    eph: EphemerisContext,
    year: int,
    calendar_system: str = "ENGLISH",
    ayanamsa_type: AyanamsaType = "LAHIRI_CHITRAPAKSHA",
    node_mode: LunarNodeMode = "TRUE_NODE",
) -> Dict:
    """Evaluates True Year-Long Predictions for both English Year (Jan-Dec) and Tamil Solar Year (Chithirai 1 - Panguni End).

    Sweeps 12 monthly anchor points across the entire year + detects every major Jupiter, Saturn,
    Rahu, Ketu, and Mars ingress and retrograde station to build a multi-phase annual analysis.
    """
    cal_sys = calendar_system.upper()
    if cal_sys == "TAMIL":
        start_dt, end_dt, tamil_yr = find_tamil_year_bounds(eph, year, ayanamsa_type)
        period_key = f"TAMIL-{year}"
        period_label = {
            "ta": f"{tamil_yr['ta']} தமிழ் புத்தாண்டு ({start_dt.strftime('%d-%m-%Y')} – {end_dt.strftime('%d-%m-%Y')})",
            "en": f"{tamil_yr['en']} Tamil Year ({start_dt.strftime('%d %b %Y')} – {end_dt.strftime('%d %b %Y')})",
        }
    else:
        cal_sys = "ENGLISH"
        start_dt = date(year, 1, 1)
        end_dt = date(year, 12, 31)
        period_key = str(year)
        period_label = {
            "ta": f"{year} ஆங்கில வருட ராசி பலன் (ஜனவரி – டிசம்பர் {year})",
            "en": f"{year} Annual Horoscope (Jan – Dec {year})",
        }

    # 12 chronological anchor snapshots across the entire 365/366-day year
    total_days = (end_dt - start_dt).days
    anchor_dates = [start_dt + timedelta(days=int(round(i * total_days / 11.0))) for i in range(12)]
    snaps = [build_daily_astronomical_snapshot(eph, d, ayanamsa_type, node_mode) for d in anchor_dates]

    # Exact slow & mid-planet transit timeline (Guru, Sani, Rahu, Ketu, Mars + Retrogrades)
    major_transits = detect_period_sign_changes(
        eph, start_dt, end_dt, planets=["JU", "SA", "RA", "KE", "MA"],
        ayanamsa_type=ayanamsa_type, node_mode=node_mode, step_days=5
    )

    rasi_matrix = [{r: evaluate_rasi_on_snapshot(r, s, "yearly") for r in range(1, 13)} for s in snaps]
    nak_matrix = [
        {n: evaluate_nakshatra_on_snapshot(n, snaps[i], rasi_matrix[i], "yearly") for n in range(1, 28)}
        for i in range(len(snaps))
    ]

    rasi_year_evals: Dict[int, Dict] = {}
    for r in range(1, 13):
        per_m = [(anchor_dates[i], rasi_matrix[i][r]) for i in range(12)]
        # Split year into 3 chronological 4-month phases (Trimesters) to reflect real transit progression
        phase_scores = [
            round(sum(ev["generalScore"] for _, ev in per_m[0:4]) / 4.0, 1),
            round(sum(ev["generalScore"] for _, ev in per_m[4:8]) / 4.0, 1),
            round(sum(ev["generalScore"] for _, ev in per_m[8:12]) / 4.0, 1),
        ]
        phases = [
            {
                "phase": 1,
                "range": f"{anchor_dates[0].strftime('%b %Y')} – {anchor_dates[3].strftime('%b %Y')}",
                "score": phase_scores[0],
                "band": score_to_band(phase_scores[0]),
                "jupiterHouse": per_m[1][1]["jupiterState"]["house"],
                "saturnHouse": per_m[1][1]["saturnState"]["house"],
            },
            {
                "phase": 2,
                "range": f"{anchor_dates[4].strftime('%b %Y')} – {anchor_dates[7].strftime('%b %Y')}",
                "score": phase_scores[1],
                "band": score_to_band(phase_scores[1]),
                "jupiterHouse": per_m[5][1]["jupiterState"]["house"],
                "saturnHouse": per_m[5][1]["saturnState"]["house"],
            },
            {
                "phase": 3,
                "range": f"{anchor_dates[8].strftime('%b %Y')} – {anchor_dates[11].strftime('%b %Y')}",
                "score": phase_scores[2],
                "band": score_to_band(phase_scores[2]),
                "jupiterHouse": per_m[10][1]["jupiterState"]["house"],
                "saturnHouse": per_m[10][1]["saturnState"]["house"],
            },
        ]

        base = dict(rasi_matrix[5][r])
        agg_domains = {}
        for dom in DOMAINS:
            avg_s = round(sum(ev["domains"][dom]["score"] for _, ev in per_m) / 12.0, 1)
            agg_domains[dom] = {**base["domains"][dom], "score": avg_s, "band": score_to_band(avg_s)}
        avg_gen = round(sum(ev["generalScore"] for _, ev in per_m) / 12.0, 1)

        ranked_phases = sorted(phases, key=lambda ph: ph["score"], reverse=True)
        base["generalScore"] = avg_gen
        base["generalBand"] = score_to_band(avg_gen)
        base["domains"] = agg_domains
        base["yearlyPhases"] = phases
        base["favorablePeriods"] = [
            {
                "range": ranked_phases[0]["range"],
                "label": {
                    "ta": f"{ranked_phases[0]['range']} (குரு {ranked_phases[0]['jupiterHouse']}-ஆம் இடம், சனி {ranked_phases[0]['saturnHouse']}-ஆம் இடம்)",
                    "en": f"{ranked_phases[0]['range']} (Jupiter {_ordinal_en(ranked_phases[0]['jupiterHouse'])}, Saturn {_ordinal_en(ranked_phases[0]['saturnHouse'])})",
                },
            }
        ]
        base["attentionPeriods"] = [
            {
                "range": ranked_phases[-1]["range"],
                "label": {
                    "ta": f"{ranked_phases[-1]['range']} (நிதானம் மற்றும் திட்டமிடல் அவசியம்)",
                    "en": f"{ranked_phases[-1]['range']} (Patience and measured planning advised)",
                },
            }
        ]
        base["majorTransits"] = [
            {
                **tr,
                "toHouseFromJanma": house_offset(r, tr["toRasiCode"]) if "toRasiCode" in tr else house_offset(r, tr["rasiCode"]),
            }
            for tr in major_transits
        ]
        rasi_year_evals[r] = base

    nak_year_evals: Dict[int, Dict] = {}
    for n in range(1, 28):
        per_m = [(anchor_dates[i], nak_matrix[i][n]) for i in range(12)]
        base = dict(nak_matrix[5][n])
        agg_domains = {}
        for dom in DOMAINS:
            avg_s = round(sum(ev["domains"][dom]["score"] for _, ev in per_m) / 12.0, 1)
            agg_domains[dom] = {**base["domains"][dom], "score": avg_s, "band": score_to_band(avg_s)}
        avg_gen = round(sum(ev["generalScore"] for _, ev in per_m) / 12.0, 1)
        parent_yr = rasi_year_evals[base["parentRasiCode"]]
        base["generalScore"] = avg_gen
        base["generalBand"] = score_to_band(avg_gen)
        base["domains"] = agg_domains
        base["yearlyPhases"] = parent_yr["yearlyPhases"]
        base["favorablePeriods"] = parent_yr["favorablePeriods"]
        base["attentionPeriods"] = parent_yr["attentionPeriods"]
        base["majorTransits"] = parent_yr["majorTransits"]
        nak_year_evals[n] = base

    return {
        "period": "yearly",
        "periodKey": period_key,
        "calendarSystem": cal_sys,
        "periodStartDate": start_dt.isoformat(),
        "periodEndDate": end_dt.isoformat(),
        "periodLabel": period_label,
        "rulesVersion": RULES_VERSION,
        "snapshot": {
            **snaps[5],
            "yearlyAnchorDates": [d.isoformat() for d in anchor_dates],
            "majorTransits": major_transits,
        },
        "rasiEvaluations": rasi_year_evals,
        "nakshatraEvaluations": nak_year_evals,
    }
