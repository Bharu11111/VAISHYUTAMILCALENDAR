"""Birth Chart (Jathagam) Engine: Lagna, South Indian D1 Rasi, D9 Navamsa & Vimshottari Dasha/Bhukti.

100% self-owned computation using Skyfield + local NASA JPL DE440s.
Zero external astrology API calls, zero hardcoded planetary values.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Dict, List, Literal, Optional
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from .constants import ENGINE_VERSION, NAKSHATRAS, PLANET_NAMES, VIMSHOTTARI_ORDER, WEEKDAYS
from .ephemeris import (
    AyanamsaType,
    EphemerisContext,
    LunarNodeMode,
    format_dms,
    sidereal_to_rasi_nakshatra,
)
from .panchangam import compute_tamil_solar_date

SOLAR_YEAR_DAYS = 365.2425
BirthTimeAccuracy = Literal["EXACT", "APPROXIMATE", "UNKNOWN"]


def _build_south_indian_grid(entries: List[Dict], field_key: str) -> Dict[int, List[str]]:
    """Builds fixed-sign South Indian 12-house map {1: [...], ..., 12: [...]}."""
    grid: Dict[int, List[str]] = {r: [] for r in range(1, 13)}
    for entry in entries:
        rasi_code = int(entry[field_key])
        grid[rasi_code].append(entry["planetCode"])
    return grid


def _decompose_years_to_ymd(years_float: float) -> Dict[str, int]:
    """Decomposes decimal Vimshottari balance years into classical Years, Months (30d), Days."""
    total_days = max(0, int(round(years_float * SOLAR_YEAR_DAYS)))
    years = int(years_float)
    rem_days = max(0, int(round((years_float - years) * SOLAR_YEAR_DAYS)))
    months = rem_days // 30
    days = rem_days % 30
    if months >= 12:
        years += months // 12
        months = months % 12
    return {"years": years, "months": months, "days": days, "totalDays": total_days}


def _to_local_iso_date(dt_utc: datetime, tz: ZoneInfo) -> str:
    return dt_utc.astimezone(tz).date().isoformat()


def calculate_vimshottari_dasha(
    birth_dt_utc: datetime,
    moon_sidereal_lon: float,
    tz_name: str = "Asia/Kolkata",
    target_dt_utc: Optional[datetime] = None,
) -> Dict:
    """Computes exact 120-year Vimshottari Dasha hierarchy from Birth Moon Nakshatra balance:
    - Birth Dasha Balance (Years / Months / Days)
    - Complete 9-Mahadasha timeline with ALL 9 Bhuktis (Antardasha) per Mahadasha
    - Active running Mahadasha -> Bhukti -> Pratyantardasha -> Sookshma Dasha on target date
    """
    tz = ZoneInfo(tz_name)
    lon = moon_sidereal_lon % 360.0
    nak_pos = (lon * 27.0) / 360.0  # 0.0 .. <27.0
    nak_idx = min(26, max(0, int(nak_pos)))
    fraction_elapsed = nak_pos - nak_idx
    fraction_remaining = 1.0 - fraction_elapsed

    lord_code = NAKSHATRAS[nak_idx]["lord"]
    start_seq_idx = next(i for i, (code, _) in enumerate(VIMSHOTTARI_ORDER) if code == lord_code)
    first_lord, first_years = VIMSHOTTARI_ORDER[start_seq_idx]

    balance_years = first_years * fraction_remaining
    balance_days = balance_years * SOLAR_YEAR_DAYS
    bal_ymd = _decompose_years_to_ymd(balance_years)

    # Build full 9-Mahadasha timeline with complete chronological Bhuktis for each Mahadasha
    mahadashas: List[Dict] = []
    cursor = birth_dt_utc
    for step in range(9):
        code, full_years = VIMSHOTTARI_ORDER[(start_seq_idx + step) % 9]
        md_idx = (start_seq_idx + step) % 9
        full_md_days = full_years * SOLAR_YEAR_DAYS
        dur_days = balance_days if step == 0 else full_md_days
        end_dt = cursor + timedelta(days=dur_days)

        # Back-project theoretical Mahadasha start for step 0 so Bhuktis align with classical Nakshatra balance
        md_theoretical_start = end_dt - timedelta(days=full_md_days)
        bhuktis: List[Dict] = []
        b_cursor = md_theoretical_start
        for b_step in range(9):
            b_code, b_years = VIMSHOTTARI_ORDER[(md_idx + b_step) % 9]
            b_days = full_md_days * (b_years / 120.0)
            b_end = b_cursor + timedelta(days=b_days)
            # For birth Mahadasha, skip Bhuktis completely elapsed prior to birth and clamp the active birth Bhukti
            if b_end > birth_dt_utc:
                eff_start = birth_dt_utc if b_cursor < birth_dt_utc else b_cursor
                bhuktis.append(
                    {
                        "lordCode": b_code,
                        "lord": PLANET_NAMES[b_code],
                        "startDate": _to_local_iso_date(eff_start, tz),
                        "endDate": _to_local_iso_date(b_end, tz),
                        "startUtc": eff_start.isoformat(),
                        "endUtc": b_end.isoformat(),
                        "durationDays": round((b_end - eff_start).total_seconds() / 86400.0, 2),
                        "_start": eff_start,
                        "_end": b_end,
                        "_theoreticalStart": b_cursor,
                        "_fullDays": b_days,
                    }
                )
            b_cursor = b_end

        mahadashas.append(
            {
                "lordCode": code,
                "lord": PLANET_NAMES[code],
                "fullYears": full_years,
                "isBirthBalance": step == 0,
                "startDate": _to_local_iso_date(cursor, tz),
                "endDate": _to_local_iso_date(end_dt, tz),
                "startUtc": cursor.isoformat(),
                "endUtc": end_dt.isoformat(),
                "bhuktis": bhuktis,
                "_start": cursor,
                "_end": end_dt,
            }
        )
        cursor = end_dt

    def resolve_active_sublevels(ref_dt: datetime) -> Dict:
        active_md = next((m for m in mahadashas if m["_start"] <= ref_dt < m["_end"]), mahadashas[-1])
        active_bhukti = next(
            (b for b in active_md["bhuktis"] if b["_start"] <= ref_dt < b["_end"]),
            active_md["bhuktis"][-1],
        )

        # 3. Active Pratyantardasha (within full theoretical Bhukti span)
        b_idx = next(i for i, (c, _) in enumerate(VIMSHOTTARI_ORDER) if c == active_bhukti["lordCode"])
        pd_cursor = active_bhukti["_theoreticalStart"]
        active_pd = None
        for step in range(9):
            p_code, p_years = VIMSHOTTARI_ORDER[(b_idx + step) % 9]
            p_days = active_bhukti["_fullDays"] * (p_years / 120.0)
            p_end = pd_cursor + timedelta(days=p_days)
            if pd_cursor <= ref_dt < p_end or step == 8:
                eff_pd_start = birth_dt_utc if pd_cursor < birth_dt_utc else pd_cursor
                active_pd = {
                    "lordCode": p_code,
                    "lord": PLANET_NAMES[p_code],
                    "startDate": _to_local_iso_date(eff_pd_start, tz),
                    "endDate": _to_local_iso_date(p_end, tz),
                    "startUtc": eff_pd_start.isoformat(),
                    "endUtc": p_end.isoformat(),
                    "_start": pd_cursor,
                    "_end": p_end,
                    "_days": p_days,
                }
                break
            pd_cursor = p_end

        # 4. Active Sookshma Dasha
        p_idx = next(i for i, (c, _) in enumerate(VIMSHOTTARI_ORDER) if c == active_pd["lordCode"])
        sd_cursor = active_pd["_start"]
        active_sd = None
        for step in range(9):
            s_code, s_years = VIMSHOTTARI_ORDER[(p_idx + step) % 9]
            s_days = active_pd["_days"] * (s_years / 120.0)
            s_end = sd_cursor + timedelta(days=s_days)
            if sd_cursor <= ref_dt < s_end or step == 8:
                eff_sd_start = birth_dt_utc if sd_cursor < birth_dt_utc else sd_cursor
                active_sd = {
                    "lordCode": s_code,
                    "lord": PLANET_NAMES[s_code],
                    "startDate": _to_local_iso_date(eff_sd_start, tz),
                    "endDate": _to_local_iso_date(s_end, tz),
                    "startUtc": eff_sd_start.isoformat(),
                    "endUtc": s_end.isoformat(),
                }
                break
            sd_cursor = s_end

        return {
            "referenceDate": _to_local_iso_date(ref_dt, tz),
            "referenceUtc": ref_dt.isoformat(),
            "mahadasha": {
                k: v for k, v in active_md.items() if not k.startswith("_") and k != "bhuktis"
            },
            "bhukti": {k: v for k, v in active_bhukti.items() if not k.startswith("_")},
            "pratyantardasha": {k: v for k, v in active_pd.items() if not k.startswith("_")},
            "sookshmaDasha": active_sd,
        }

    ref_dt = target_dt_utc or datetime.now(timezone.utc)
    if ref_dt < birth_dt_utc:
        ref_dt = birth_dt_utc

    clean_timeline = [
        {
            **{k: v for k, v in m.items() if not k.startswith("_") and k != "bhuktis"},
            "bhuktis": [{k: v for k, v in b.items() if not k.startswith("_")} for b in m["bhuktis"]],
        }
        for m in mahadashas
    ]

    lord_info = PLANET_NAMES[first_lord]
    return {
        "birthDashaBalance": {
            "lordCode": first_lord,
            "lord": lord_info,
            "remainingYears": round(balance_years, 4),
            "remainingDays": round(balance_days, 2),
            "years": bal_ymd["years"],
            "months": bal_ymd["months"],
            "days": bal_ymd["days"],
            "labelTa": (
                f"{lord_info['ta']} திசை இருப்பு: "
                f"{bal_ymd['years']} வருடம் {bal_ymd['months']} மாதம் {bal_ymd['days']} நாள்"
            ),
            "labelEn": (
                f"{lord_info['en']} Dasha Balance: "
                f"{bal_ymd['years']}y {bal_ymd['months']}m {bal_ymd['days']}d"
            ),
        },
        "mahadashaTimeline": clean_timeline,
        "activeOnDate": resolve_active_sublevels(ref_dt),
    }


def calculate_jathagam(
    eph: EphemerisContext,
    birth_date_iso: str,
    birth_time_hms: Optional[str],
    latitude: float,
    longitude: float,
    tz_name: str = "Asia/Kolkata",
    ayanamsa_type: AyanamsaType = "LAHIRI_CHITRAPAKSHA",
    node_mode: LunarNodeMode = "TRUE_NODE",
    target_date_iso: Optional[str] = None,
    birth_time_accuracy: BirthTimeAccuracy = "EXACT",
    birth_place_name: Optional[str] = None,
) -> Dict:
    """Computes complete Natal Jathagam (Tamil Birth Date, Lagna, D1 Rasi, D9 Navamsa,
    Planetary Details & full Vimshottari Dasha/Bhukti schedule) with honest birth-time accuracy handling.
    """
    try:
        tz = ZoneInfo(tz_name)
    except ZoneInfoNotFoundError as exc:
        raise ValueError(f"Invalid IANA timezone: {tz_name}") from exc

    birth_date_obj = date.fromisoformat(birth_date_iso)
    if birth_date_obj.year < 1850 or birth_date_obj.year > 2149:
        raise ValueError("Birth year must be within NASA JPL DE440s ephemeris range (1850–2149).")

    is_unknown_time = birth_time_accuracy == "UNKNOWN"
    is_approx_time = birth_time_accuracy == "APPROXIMATE"

    if is_unknown_time:
        effective_time_hms = "12:00:00"
    else:
        if not birth_time_hms:
            raise ValueError("Birth time is required unless birthTimeAccuracy is UNKNOWN.")
        effective_time_hms = f"{birth_time_hms}:00" if len(birth_time_hms) == 5 else birth_time_hms

    local_dt = datetime.fromisoformat(f"{birth_date_iso}T{effective_time_hms}").replace(tzinfo=tz)
    birth_dt_utc = local_dt.astimezone(timezone.utc)
    t_birth = eph.from_datetime_utc(birth_dt_utc)

    # 1. Tamil Solar Birth Date (computed from actual birth date & coordinates via DE440s)
    tamil_birth_date = None
    try:
        tamil_solar = compute_tamil_solar_date(eph, birth_date_obj, latitude, longitude, ayanamsa_type)
        wd = WEEKDAYS[birth_date_obj.weekday()]
        tamil_birth_date = {
            **tamil_solar,
            "weekday": {"ta": wd["ta"], "en": wd["en"]},
        }
    except Exception:
        tamil_birth_date = None

    # 2. All 9 Navagraha positions (always computed from true DE440s ephemeris)
    planets = eph.all_navagraha_positions(t_birth, ayanamsa_type, node_mode)

    # 3. Lagna & Divisional D9 Navamsa — NEVER fabricated when birth time is UNKNOWN!
    lagna_info: Optional[Dict] = None
    if not is_unknown_time:
        lagna_lon = eph.lagna_sidereal_lon(t_birth, latitude, longitude, ayanamsa_type)
        lagna_info = {
            "planetCode": "LG",
            "planet": PLANET_NAMES["LG"],
            "speedDegPerDay": 0.0,
            "isRetrograde": False,
            **sidereal_to_rasi_nakshatra(lagna_lon),
        }

    all_points = [lagna_info, *planets] if lagna_info is not None else [*planets]
    rasi_chart = _build_south_indian_grid(all_points, "rasiCode")
    navamsa_chart = None if is_unknown_time else _build_south_indian_grid(all_points, "navamsaRasiCode")

    # 4. Vimshottari Dasha & Bhukti from actual birth Moon sidereal longitude
    moon_entry = next(p for p in planets if p["planetCode"] == "MO")
    target_dt_utc = None
    if target_date_iso:
        target_dt_utc = (
            datetime.fromisoformat(f"{target_date_iso}T06:00:00").replace(tzinfo=tz).astimezone(timezone.utc)
        )
    dasha = calculate_vimshottari_dasha(birth_dt_utc, moon_entry["siderealLongitude"], tz_name, target_dt_utc)

    # 5. Honest Birth Time Accuracy Warnings
    accuracy_warning: Optional[Dict[str, str]] = None
    if is_unknown_time:
        accuracy_warning = {
            "ta": (
                "துல்லியமான பிறந்த நேரம் வழங்கப்படாததால் லக்னம் மற்றும் நவாம்சம் (D9) கட்டங்கள் கணிக்கப்படவில்லை. "
                "மதியம் 12:00 மணியை அடிப்படையாகக் கொண்டு கிரக நிலைகள் காட்டப்பட்டுள்ளன; "
                "பிறந்த நாளில் சந்திரன் நட்சத்திரம் மாறியிருந்தால் ராசி/நட்சத்திரம்/திசை இருப்பு மாறுபடலாம்."
            ),
            "en": (
                "Birth time is marked as unknown, so Lagna and Navamsa (D9) divisional chart are intentionally withheld "
                "to avoid falsely precise results. Planetary longitudes are referenced to 12:00 local noon; "
                "Janma Rasi, Nakshatra, and Dasha balance may differ if the Moon changed Nakshatra during the birth day."
            ),
        }
    elif is_approx_time:
        accuracy_warning = {
            "ta": (
                "பிறந்த நேரம் தோராயமானது எனக் குறிப்பிடப்பட்டுள்ளது. லக்னம் (~2 மணி நேரத்திற்கு ஒருமுறை) "
                "மற்றும் நவாம்ச கட்டம் (~13 நிமிடத்திற்கு ஒருமுறை) மாறும் என்பதால் துல்லியமான பிறந்த நேரத்தை உறுதிப்படுத்தவும்."
            ),
            "en": (
                "Birth time is marked as approximate. Lagna changes roughly every 2 hours and Navamsa (D9) Lagna every ~13 minutes; "
                "please verify the exact birth time for full divisional accuracy."
            ),
        }

    ayan_deg = eph.ayanamsa_deg(t_birth, ayanamsa_type)
    return {
        "engineVersion": ENGINE_VERSION,
        "calculationMethod": "Thirukanitham",
        "ayanamsaType": ayanamsa_type,
        "ayanamsaDeg": round(ayan_deg, 5),
        "ayanamsaDms": format_dms(ayan_deg),
        "lunarNodeMode": node_mode,
        "birthTimeAccuracy": birth_time_accuracy,
        "lagnaReliable": not is_unknown_time and not is_approx_time,
        "navamsaReliable": not is_unknown_time and not is_approx_time,
        "accuracyWarning": accuracy_warning,
        "birthInput": {
            "birthDate": birth_date_iso,
            "birthTime": None if is_unknown_time else effective_time_hms,
            "birthTimeAccuracy": birth_time_accuracy,
            "birthPlaceName": birth_place_name,
            "timezone": tz_name,
            "birthUtc": birth_dt_utc.isoformat(),
            "latitude": latitude,
            "longitude": longitude,
        },
        "tamilBirthDate": tamil_birth_date,
        "lagna": lagna_info,
        "moonRasi": {
            "rasiCode": moon_entry["rasiCode"],
            "rasi": moon_entry["rasi"],
            "nakshatraCode": moon_entry["nakshatraCode"],
            "nakshatra": moon_entry["nakshatra"],
            "pada": moon_entry["pada"],
        },
        "planetaryPositions": all_points,
        "rasiChartD1": rasi_chart,
        "navamsaChartD9": navamsa_chart,
        "vimshottariDasha": dasha,
    }
