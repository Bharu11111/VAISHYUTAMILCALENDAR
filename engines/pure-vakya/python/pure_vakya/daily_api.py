"""Phase C — Unified Pure Traditional Vakya Daily Panchangam API (Python).

Single entry-point interface accepting `(gregorian_date, latitude, longitude, timezone)`
and returning all verified traditional Tamil Vakya Panchangam outputs in a canonical,
JSON-serializable structure matching TypeScript `dailyApi.ts` key-for-key.

STRICT HONESTY & ZERO-FABRICATION GUARANTEE:
  - Never fabricates the 248 Vararuci Chandravakyas, 2,075 Appendix III Grahavakyas,
    or unverified Varjyam/Amirtha Kalam offsets.
  - Every calculation backed by verified sources (Ahargana, Solar, Sunrise/Sunset,
    Tamil Calendar, Sun/Rahu/Ketu, and Sunrise/Sunset-based Daily Timings + 16-slot
    Gowri Panchangam) is computed live.
  - Every calculation requiring an unverified primary table is explicitly returned
    with `status: "PENDING_VERIFICATION"` and exact missing table provenance.
"""

from __future__ import annotations

import json
import re
from datetime import date, datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple, Union

from .data_core import DEFAULT_ENGINE_ROOT, FileSystemVakyaDataCore, VakyaDataCore
from .lunar import compute_lunar_dhruva_base_arcsec, compute_lunar_dhruva_base_deg
from .orchestrator import PureVakyaEngine
from .planets import VakyakaranaNinePlanetEngine
from .daily_timings import VakyakaranaDailyTimingsEngine
from .ahargana import decompose_vakyakarana_khanda
from .types import (
    BilingualText,
    GowriPanchangamSlot,
    LimbSegment,
    ObserverLocation,
    PendingVerificationError,
    PlanetPosition,
    TimeWindowResult,
)

PHASE_C_API_VERSION = "0.7.0-phase-c-unified-api"

KNOWN_TIMEZONE_OFFSETS_MIN: Dict[str, int] = {
    "Asia/Kolkata": 330,
    "Asia/Calcutta": 330,
    "Asia/Colombo": 330,
    "IST": 330,
    "UTC": 0,
    "Etc/UTC": 0,
    "GMT": 0,
    "Europe/London": 0,
    "Asia/Dubai": 240,
    "Asia/Muscat": 240,
    "Asia/Riyadh": 180,
    "Asia/Singapore": 480,
    "Asia/Kuala_Lumpur": 480,
    "Asia/Hong_Kong": 480,
    "Australia/Sydney": 600,
    "America/New_York": -300,
}

_FIXED_OFFSET_RE = re.compile(r"^([+-])(\d{2}):(\d{2})$")

VERIFIED_CONSTANT_FILES: Tuple[str, ...] = (
    "data/verified/ahargana-constants.v1.json",
    "data/verified/solar-arya-vakyakarana.v1.json",
    "data/verified/lunar-vakyakarana-dhruva.v1.json",
    "data/verified/sunrise-tamil-vakyakarana.v1.json",
    "data/verified/daily-timings-vakyakarana.v1.json",
    "data/verified/planets-vakyakarana-nodes.v1.json",
)


def resolve_timezone_offset_minutes(tz_name: str, explicit_offset_minutes: Optional[int] = None) -> int:
    """Resolves timezone name or `±HH:MM` fixed offset string into integer UTC offset minutes."""
    if explicit_offset_minutes is not None:
        if not (-720 <= explicit_offset_minutes <= 840):
            raise ValueError(f"timezone_offset_minutes out of range [-720, +840]: {explicit_offset_minutes}")
        return int(explicit_offset_minutes)
    if tz_name in KNOWN_TIMEZONE_OFFSETS_MIN:
        return KNOWN_TIMEZONE_OFFSETS_MIN[tz_name]
    m = _FIXED_OFFSET_RE.match(tz_name.strip())
    if m:
        sign = 1 if m.group(1) == "+" else -1
        return sign * (int(m.group(2)) * 60 + int(m.group(3)))
    raise ValueError(
        f"Unsupported timezone {tz_name!r}. Pass a supported IANA name (e.g. 'Asia/Kolkata'), "
        "'±HH:MM' offset string, or explicit timezone_offset_minutes."
    )


_CACHED_DEFAULT_AUDIT: Optional[Dict[str, Any]] = None


def audit_pending_data_files(
    engine_root: Path = DEFAULT_ENGINE_ROOT,
    use_cache: bool = False,
) -> Dict[str, Any]:
    """Inspects every pending and verified data file under `engines/pure-vakya/data/`
    and reports exact populated vs expected counts without inventing missing data.
    """
    global _CACHED_DEFAULT_AUDIT
    if use_cache and engine_root == DEFAULT_ENGINE_ROOT and _CACHED_DEFAULT_AUDIT is not None:
        return _CACHED_DEFAULT_AUDIT
    manifest_path = engine_root / "data" / "tables-manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

    verified_files: List[Dict[str, Any]] = []
    for rel in VERIFIED_CONSTANT_FILES:
        fpath = engine_root / rel
        if fpath.exists():
            payload = json.loads(fpath.read_text(encoding="utf-8"))
            verified_files.append(
                {
                    "path": rel,
                    "constantsId": payload.get("constantsId"),
                    "verificationStatus": payload.get("verificationStatus"),
                }
            )

    pending_tables: List[Dict[str, Any]] = []
    for tbl in manifest.get("tables", []):
        data_rel = str(tbl["dataPath"]).lstrip("./")
        data_path = engine_root / "data" / data_rel
        raw = json.loads(data_path.read_text(encoding="utf-8"))
        table_id = str(tbl["tableId"])
        expected = int(tbl["expectedEntries"])
        status = str(raw.get("provenance", {}).get("verificationStatus", "PENDING_VERIFICATION"))

        breakdown: Optional[Dict[str, Dict[str, int]]] = None
        if isinstance(raw.get("entries"), list):
            populated = len(raw["entries"])
        elif isinstance(raw.get("starPlanets"), dict):
            breakdown = {}
            populated = 0
            for pcode, pdata in raw["starPlanets"].items():
                p_exp = int(pdata.get("expectedVakyaCount", 0))
                p_pop = len(pdata.get("entries", []))
                populated += p_pop
                breakdown[str(pcode)] = {"populated": p_pop, "expected": p_exp, "missing": p_exp - p_pop}
        elif isinstance(raw.get("weekdayTimings"), list):
            populated = len(raw["weekdayTimings"])
        else:
            populated = int(tbl.get("populatedEntries", 0))

        entry: Dict[str, Any] = {
            "tableId": table_id,
            "dataPath": f"data/{data_rel}",
            "verificationStatus": status,
            "expectedEntries": expected,
            "populatedEntries": populated,
            "missingEntries": max(0, expected - populated),
            "sourceReference": tbl.get("sourceReference"),
            "edition": tbl.get("edition"),
        }
        if breakdown is not None:
            entry["planetBreakdown"] = breakdown
        pending_tables.append(entry)

    all_confirmed = all(
        t["verificationStatus"] == "INDEPENDENTLY_CONFIRMED" and t["missingEntries"] == 0
        for t in pending_tables
    )
    result = {
        "overallReady": all_confirmed,
        "verifiedConstantFiles": verified_files,
        "pendingTables": pending_tables,
    }
    if engine_root == DEFAULT_ENGINE_ROOT:
        _CACHED_DEFAULT_AUDIT = result
    return result


def _ser_bilingual(b: Optional[BilingualText]) -> Optional[Dict[str, str]]:
    if b is None:
        return None
    return {"ta": b.ta, "en": b.en}


def _ser_time_window(w: Optional[TimeWindowResult]) -> Optional[Dict[str, str]]:
    if w is None:
        return None
    return {
        "startsAtIst": w.starts_at_ist.isoformat(),
        "endsAtIst": w.ends_at_ist.isoformat(),
        "formatted12h": w.formatted_12h,
    }


def _ser_gowri_slot(s: GowriPanchangamSlot) -> Dict[str, Any]:
    return {
        "slotIndex": s.slot_index,
        "period": s.period,
        "code": s.code,
        "name": _ser_bilingual(s.name),
        "auspicious": s.auspicious,
        "startsAtIst": s.starts_at_ist.isoformat(),
        "endsAtIst": s.ends_at_ist.isoformat(),
        "formatted12h": s.formatted_12h,
    }


def _ser_limb_segment(seg: LimbSegment) -> Dict[str, Any]:
    return {
        "code": seg.code,
        "name": _ser_bilingual(seg.name),
        "startsAtIst": seg.starts_at_ist.isoformat() if seg.starts_at_ist else None,
        "endsAtIst": seg.ends_at_ist.isoformat() if seg.ends_at_ist else None,
    }


def _ser_planet(p: PlanetPosition) -> Dict[str, Any]:
    return {
        "planetCode": p.planet_code,
        "siderealLongitudeDeg": p.sidereal_longitude_deg,
        "dailyMotionDeg": p.daily_motion_deg,
        "rasiCode": p.rasi_code,
        "nakshatraCode": p.nakshatra_code,
        "nakshatraPada": p.nakshatra_pada,
        "isRetrograde": p.is_retrograde,
        "sourceTableId": p.source_table_id,
    }


def calculate_daily_panchangam(
    gregorian_date: Union[date, str],
    latitude: float,
    longitude: float,
    timezone: str = "Asia/Kolkata",
    *,
    location_id: str = "custom",
    location_name_en: str = "Custom Location",
    location_name_ta: str = "தேர்ந்தெடுக்கப்பட்ட இடம்",
    elevation_m: float = 0.0,
    timezone_offset_minutes: Optional[int] = None,
    engine: Optional[PureVakyaEngine] = None,
    data_core: Optional[VakyaDataCore] = None,
) -> Dict[str, Any]:
    """Unified single-call Pure Traditional Vakya Daily Panchangam API.

    Accepts `(gregorian_date, latitude, longitude, timezone)` and returns all verified
    traditional Tamil Vakya Panchangam data in one canonical structured dictionary,
    while transparently marking any calculation dependent on pending primary tables as
    `PENDING_VERIFICATION` (never fabricating missing values).
    """
    if isinstance(gregorian_date, str):
        target_date = date.fromisoformat(gregorian_date)
    elif isinstance(gregorian_date, datetime):
        target_date = gregorian_date.date()
    else:
        target_date = gregorian_date

    if not (-65.0 < latitude < 65.0):
        raise ValueError(f"latitude {latitude} outside traditional Vakya domain (-65, +65)")
    if not (-180.0 <= longitude <= 180.0):
        raise ValueError(f"longitude {longitude} outside [-180, +180]")

    tz_offset_min = resolve_timezone_offset_minutes(timezone, timezone_offset_minutes)
    location = ObserverLocation(
        location_id=location_id,
        name_en=location_name_en,
        name_ta=location_name_ta,
        latitude=float(latitude),
        longitude=float(longitude),
        elevation_m=float(elevation_m),
        timezone=timezone,
    )

    eng = engine or PureVakyaEngine.create_phase_b5_default(
        data_core=data_core or FileSystemVakyaDataCore(),
        timezone_offset_minutes=tz_offset_min,
    )

    # 1. Verified Phase B4 Sunrise & Sunset + Tamil Calendar
    sr_ss = eng.sunrise_sunset.compute_sunrise_sunset(target_date, location)
    tamil_cal = eng.tamil_calendar.convert_to_tamil_date(target_date, location, sr_ss)

    # 2. Verified Phase B1 Ahargana + Phase B2 Solar State at local Vakya Sunrise
    ah_sr = eng.ahargana.compute_ahargana(sr_ss.sunrise_ist, location)
    solar_sr = eng.solar.compute_solar_state(ah_sr)

    # 3. Phase B3 Lunar Dhruva Base (verified) + Full Lunar State (gated on 248 Chandravakyas)
    kh_sr = decompose_vakyakarana_khanda(ah_sr.kali_ahargana_int)
    dhruva_base_arcsec = compute_lunar_dhruva_base_arcsec(kh_sr)
    dhruva_base_deg = compute_lunar_dhruva_base_deg(kh_sr)

    pending_calcs: List[Dict[str, str]] = []
    lunar_state_dict: Optional[Dict[str, Any]] = None
    lunar_status = "VERIFIED"
    lunar_pending_reason: Optional[str] = None
    try:
        lun_sr = eng.lunar.compute_lunar_state(ah_sr, solar_sr)
        lunar_state_dict = {
            "siderealLongitudeDeg": lun_sr.sidereal_longitude_deg,
            "dailyMotionDeg": lun_sr.daily_motion_deg,
            "rasiCode": lun_sr.rasi_code,
            "nakshatraCode": lun_sr.nakshatra_code,
            "nakshatraPada": lun_sr.nakshatra_pada,
            "chandravakyaIndex": lun_sr.chandravakya_index,
            "vakyaValueDeg": lun_sr.vakya_value_deg,
            "bhujantaraSunriseShiftDeg": lun_sr.bhujantara_sunrise_shift_deg,
        }
    except PendingVerificationError as exc:
        lunar_status = "PENDING_VERIFICATION"
        lunar_pending_reason = exc.reason
        pending_calcs.append(
            {
                "section": "lunar",
                "status": "PENDING_VERIFICATION",
                "requiredTableId": "vararuci_chandravakya_248",
                "reason": exc.reason,
            }
        )

    # 4. Phase B3 Limbs (Tithi, Nakshatra, Yoga, Karana) — live ONLY when Lunar is verified
    tithi_res = None
    nak_res = None
    limbs_out: Dict[str, Any] = {}
    if lunar_status == "PENDING_VERIFICATION":
        reason_str = lunar_pending_reason or "Table 'vararuci_chandravakya_248' is PENDING_VERIFICATION."
        for limb_key in ("tithi", "nakshatra", "yoga", "karana"):
            limbs_out[limb_key] = {
                "status": "PENDING_VERIFICATION",
                "requiredTableId": "vararuci_chandravakya_248",
                "result": None,
                "reason": reason_str,
            }
            pending_calcs.append(
                {
                    "section": f"limbs.{limb_key}",
                    "status": "PENDING_VERIFICATION",
                    "requiredTableId": "vararuci_chandravakya_248",
                    "reason": reason_str,
                }
            )
    else:
        for limb_key, fn in (
            ("tithi", lambda: eng.tithi.compute_day_tithi(target_date, location, sr_ss)),
            ("nakshatra", lambda: eng.nakshatra.compute_day_nakshatra(target_date, location, sr_ss)),
            ("yoga", lambda: eng.yoga.compute_day_yoga(target_date, location, sr_ss)),
            ("karana", lambda: eng.karana.compute_day_karana(target_date, location, sr_ss)),
        ):
            try:
                val = fn()
                if limb_key == "tithi":
                    tithi_res = val
                    limbs_out[limb_key] = {
                        "status": "VERIFIED",
                        "requiredTableId": "vararuci_chandravakya_248",
                        "result": {
                            "sunriseTithiCode": val.sunrise_tithi_code,
                            "paksha": val.paksha,
                            "segments": [_ser_limb_segment(s) for s in val.segments],
                        },
                    }
                elif limb_key == "nakshatra":
                    nak_res = val
                    limbs_out[limb_key] = {
                        "status": "VERIFIED",
                        "requiredTableId": "vararuci_chandravakya_248",
                        "result": {
                            "sunriseNakshatraCode": val.sunrise_nakshatra_code,
                            "chandrashtamamRasiCode": val.chandrashtamam_rasi_code,
                            "segments": [_ser_limb_segment(s) for s in val.segments],
                            "chandrashtamamNakshatraSegments": [
                                _ser_limb_segment(s) for s in val.chandrashtamam_nakshatra_segments
                            ],
                        },
                    }
                elif limb_key == "yoga":
                    limbs_out[limb_key] = {
                        "status": "VERIFIED",
                        "requiredTableId": "vararuci_chandravakya_248",
                        "result": {
                            "sunriseYogaCode": val.sunrise_yoga_code,
                            "segments": [_ser_limb_segment(s) for s in val.segments],
                        },
                    }
                else:
                    limbs_out[limb_key] = {
                        "status": "VERIFIED",
                        "requiredTableId": "vararuci_chandravakya_248",
                        "result": {
                            "sunriseKaranaCode": val.sunrise_karana_code,
                            "segments": [_ser_limb_segment(s) for s in val.segments],
                        },
                    }
            except PendingVerificationError as exc:
                limbs_out[limb_key] = {
                    "status": "PENDING_VERIFICATION",
                    "requiredTableId": "vararuci_chandravakya_248",
                    "result": None,
                    "reason": exc.reason,
                }
                pending_calcs.append(
                    {
                        "section": f"limbs.{limb_key}",
                        "status": "PENDING_VERIFICATION",
                        "requiredTableId": "vararuci_chandravakya_248",
                        "reason": exc.reason,
                    }
                )

    # 5. Phase B5 Verified Planets (SU, RA, KE always live; MO & 5 star planets gated)
    pl_engine = eng.planets
    if isinstance(pl_engine, VakyakaranaNinePlanetEngine):
        planets_res = pl_engine.compute_verified_planets(sr_ss.sunrise_ist, location)
    else:
        planets_res = pl_engine.compute_nine_planets(sr_ss.sunrise_ist, location)
    pending_planet_list = list(planets_res.pending_planets)
    planets_status = "VERIFIED" if not pending_planet_list else "PARTIAL_PENDING_PRIMARY_TABLES"
    if pending_planet_list:
        pending_calcs.append(
            {
                "section": "planets",
                "status": "PENDING_VERIFICATION",
                "requiredTableId": "vakyakarana_grahavakya_nine_planets",
                "reason": f"Pending primary Vakya tables for planets: {', '.join(pending_planet_list)}",
            }
        )

    # 6. Phase B5 Verified Daily Timings (always computes Solar/Weekday/Gowri/Muhurta timings;
    #    attaches lunar-dependent Amritadi/Nethiram/Jeevan/NokkuNaal when limbs are verified)
    dt_engine = eng.daily_timings
    if tithi_res is not None and nak_res is not None:
        full_dt = dt_engine.compute_daily_timings(target_date, location, sr_ss, tithi_res, nak_res)
        daily_timings_out: Dict[str, Any] = {
            "status": "VERIFIED",
            "lunarIndicatorsStatus": "VERIFIED",
            "rahuKalam": full_dt.rahu_kalam,
            "yamagandamDay": full_dt.yamagandam_day,
            "yamagandamNight": full_dt.yamagandam_night,
            "kuligai": full_dt.kuligai,
            "nallaNeramMorning": full_dt.nalla_neram_morning,
            "nallaNeramEvening": full_dt.nalla_neram_evening,
            "gowriNallaNeramMorning": full_dt.gowri_nalla_neram_morning,
            "gowriNallaNeramEvening": full_dt.gowri_nalla_neram_evening,
            "abhijitMuhurtham": full_dt.abhijit_muhurtham,
            "durmuhurtham": full_dt.durmuhurtham,
            "amirthaKalam": full_dt.amirtha_kalam,
            "soolam": _ser_bilingual(full_dt.soolam),
            "parigaram": _ser_bilingual(full_dt.parigaram),
            "rahuKalamSunriseScaled": _ser_time_window(full_dt.rahu_kalam_sunrise_scaled),
            "yamagandamDaySunriseScaled": _ser_time_window(full_dt.yamagandam_day_sunrise_scaled),
            "yamagandamNightSunriseScaled": _ser_time_window(full_dt.yamagandam_night_sunrise_scaled),
            "kuligaiSunriseScaled": _ser_time_window(full_dt.kuligai_sunrise_scaled),
            "abhijitWindow": _ser_time_window(full_dt.abhijit_window),
            "durmuhurthamWindows": [_ser_time_window(w) for w in full_dt.durmuhurtham_windows],
            "gowriPanchangamDay": [_ser_gowri_slot(s) for s in full_dt.gowri_panchangam_day],
            "gowriPanchangamNight": [_ser_gowri_slot(s) for s in full_dt.gowri_panchangam_night],
            "amritadiYogaSegments": [_ser_limb_segment(s) for s in full_dt.amritadi_yoga_segments],
            "nethiram": _ser_bilingual(full_dt.nethiram),
            "jeevan": _ser_bilingual(full_dt.jeevan),
            "nokkuNaal": _ser_bilingual(full_dt.nokku_naal),
        }
    else:
        assert isinstance(dt_engine, VakyakaranaDailyTimingsEngine)
        base_dt = dt_engine.compute_solar_only_timings(target_date, location, sr_ss)
        daily_timings_out = {
            "status": "VERIFIED",
            "lunarIndicatorsStatus": "PENDING_VERIFICATION",
            "rahuKalam": base_dt["rahu_kalam"],
            "yamagandamDay": base_dt["yamagandam_day"],
            "yamagandamNight": base_dt["yamagandam_night"],
            "kuligai": base_dt["kuligai"],
            "nallaNeramMorning": base_dt["nalla_neram_morning"],
            "nallaNeramEvening": base_dt["nalla_neram_evening"],
            "gowriNallaNeramMorning": base_dt["gowri_nalla_neram_morning"],
            "gowriNallaNeramEvening": base_dt["gowri_nalla_neram_evening"],
            "abhijitMuhurtham": base_dt["abhijit_muhurtham"],
            "durmuhurtham": base_dt["durmuhurtham"],
            "amirthaKalam": None,
            "soolam": _ser_bilingual(base_dt["soolam"]),  # type: ignore[arg-type]
            "parigaram": _ser_bilingual(base_dt["parigaram"]),  # type: ignore[arg-type]
            "rahuKalamSunriseScaled": _ser_time_window(base_dt["rahu_kalam_sunrise_scaled"]),  # type: ignore[arg-type]
            "yamagandamDaySunriseScaled": _ser_time_window(base_dt["yamagandam_day_sunrise_scaled"]),  # type: ignore[arg-type]
            "yamagandamNightSunriseScaled": _ser_time_window(base_dt["yamagandam_night_sunrise_scaled"]),  # type: ignore[arg-type]
            "kuligaiSunriseScaled": _ser_time_window(base_dt["kuligai_sunrise_scaled"]),  # type: ignore[arg-type]
            "abhijitWindow": _ser_time_window(base_dt["abhijit_window"]),  # type: ignore[arg-type]
            "durmuhurthamWindows": [_ser_time_window(w) for w in base_dt["durmuhurtham_windows"]],  # type: ignore[union-attr]
            "gowriPanchangamDay": [_ser_gowri_slot(s) for s in base_dt["gowri_panchangam_day"]],  # type: ignore[union-attr]
            "gowriPanchangamNight": [_ser_gowri_slot(s) for s in base_dt["gowri_panchangam_night"]],  # type: ignore[union-attr]
            "amritadiYogaSegments": None,
            "nethiram": None,
            "jeevan": None,
            "nokkuNaal": None,
        }
        pending_calcs.append(
            {
                "section": "dailyTimings.lunarIndicators",
                "status": "PENDING_VERIFICATION",
                "requiredTableId": "vararuci_chandravakya_248",
                "reason": "Amritadi Yoga, Nethiram, Jeevan, and Nokku Naal depend on verified 248 Vararuci Chandravakya Moon.",
            }
        )

    pending_calcs.append(
        {
            "section": "dailyTimings.amirthaKalam",
            "status": "PENDING_VERIFICATION",
            "requiredTableId": "tamil_traditional_daily_timings",
            "reason": "Nakshatra-based Amirtha Kalam / Varjyam ghati table awaits primary verification.",
        }
    )

    data_validation = audit_pending_data_files(use_cache=True)
    overall_status = "COMPLETE_VERIFIED" if len(pending_calcs) == 0 else "PARTIAL_PENDING_PRIMARY_TABLES"

    return {
        "engineVersion": PHASE_C_API_VERSION,
        "calculationMethod": "PURE_TRADITIONAL_VAKYA",
        "overallStatus": overall_status,
        "request": {
            "gregorianDate": target_date.isoformat(),
            "latitude": location.latitude,
            "longitude": location.longitude,
            "timezone": timezone,
            "timezoneOffsetMinutes": tz_offset_min,
            "locationId": location.location_id,
            "locationNameEn": location.name_en,
            "locationNameTa": location.name_ta,
        },
        "dataValidation": data_validation,
        "ahargana": {
            "status": "VERIFIED",
            "jdn": ah_sr.jdn,
            "kaliAharganaInt": ah_sr.kali_ahargana_int,
            "kaliAharganaDays": ah_sr.kali_ahargana_days,
            "khandaInt": ah_sr.khanda_int,
            "q1_12372": ah_sr.q1_12372,
            "q2_3031": ah_sr.q2_3031,
            "q3_248": ah_sr.q3_248,
            "chandravakyaIndex": ah_sr.chandravakya_index,
            "weekdayIndex": ah_sr.weekday_index,
            "desantaraMinutes": ah_sr.desantara_minutes,
            "desantaraNazhigai": ah_sr.desantara_nazhigai,
            "referenceMeridianDeg": ah_sr.reference_meridian_deg,
            "epochConvention": ah_sr.epoch_convention,
        },
        "sunriseSunset": {
            "status": "VERIFIED",
            "sunriseIst": sr_ss.sunrise_ist.isoformat(),
            "sunsetIst": sr_ss.sunset_ist.isoformat(),
            "palabhaAngulas": sr_ss.palabha_angulas,
            "carantaraMinutes": sr_ss.carantara_minutes,
            "carantaraNazhigai": sr_ss.carantara_nazhigai,
            "dinardhaNazhigai": sr_ss.dinardha_nazhigai,
            "dayDurationNazhigai": sr_ss.day_duration_nazhigai,
            "ayanamsaDeg": sr_ss.ayanamsa_deg,
            "sayanaSunDeg": sr_ss.sayana_sun_deg,
            "solarDeclinationDeg": sr_ss.solar_declination_deg,
            "udayantaraMinutes": sr_ss.udayantara_minutes,
            "bhujantaraMinutes": sr_ss.bhujantara_minutes,
            "desantaraMinutes": sr_ss.desantara_minutes,
            "localMeridianOffsetMinutes": sr_ss.local_meridian_offset_minutes,
        },
        "tamilCalendar": {
            "status": "VERIFIED",
            "gregorianDateIso": tamil_cal.gregorian_date.isoformat(),
            "tamilYearIndex": tamil_cal.tamil_year_index,
            "tamilYear": _ser_bilingual(tamil_cal.tamil_year),
            "tamilMonthId": tamil_cal.tamil_month_id,
            "tamilMonth": _ser_bilingual(tamil_cal.tamil_month),
            "tamilDay": tamil_cal.tamil_day,
            "sankrantiIst": tamil_cal.sankranti_ist.isoformat(),
            "isMonthStart": tamil_cal.is_month_start,
        },
        "solar": {
            "status": "VERIFIED",
            "siderealLongitudeDeg": solar_sr.sidereal_longitude_deg,
            "meanLongitudeDeg": solar_sr.mean_longitude_deg,
            "mandaAnomalyDeg": solar_sr.manda_anomaly_deg,
            "mandaphalaDeg": solar_sr.mandaphala_deg,
            "dailyMotionDeg": solar_sr.daily_motion_deg,
            "rasiCode": solar_sr.rasi_code,
            "rasiProgressDeg": solar_sr.rasi_progress_deg,
            "bhujantaraMinutes": solar_sr.bhujantara_minutes,
            "bhujantaraVinazhigai": solar_sr.bhujantara_vinazhigai,
        },
        "lunar": {
            "status": lunar_status,
            "dhruvaBaseArcsec": dhruva_base_arcsec,
            "dhruvaBaseDeg": dhruva_base_deg,
            "chandravakyaIndex": ah_sr.chandravakya_index,
            "state": lunar_state_dict,
            "pendingReason": lunar_pending_reason,
        },
        "limbs": limbs_out,
        "planets": {
            "status": planets_status,
            "referenceTimeIst": planets_res.reference_time_ist.isoformat(),
            "verifiedCount": len(planets_res.positions),
            "totalCount": 9,
            "pendingPlanets": pending_planet_list,
            "positions": {k: _ser_planet(v) for k, v in planets_res.positions.items()},
        },
        "dailyTimings": daily_timings_out,
        "pendingCalculations": pending_calcs,
    }
