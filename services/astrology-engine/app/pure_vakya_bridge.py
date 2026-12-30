"""Phase E — Pure Traditional Tamil Vakya Panchangam Bridge for FastAPI Astrology Service.

Imports `calculate_daily_panchangam` directly from `engines/pure-vakya/python/pure_vakya`
without copying calculation code or using Drik Ganita / Swiss Ephemeris substitutes.
"""

from __future__ import annotations

import calendar as py_calendar
import sys
from datetime import date
from pathlib import Path
from typing import Any, Dict, List

_REPO_ROOT = Path(__file__).resolve().parents[3]
_PURE_VAKYA_PY = _REPO_ROOT / "engines" / "pure-vakya" / "python"
_ASTRO_SUPP_PY = _REPO_ROOT / "engines" / "astronomical-supplement" / "python"
if str(_PURE_VAKYA_PY) not in sys.path:
    sys.path.insert(0, str(_PURE_VAKYA_PY))
if str(_ASTRO_SUPP_PY) not in sys.path:
    sys.path.insert(0, str(_ASTRO_SUPP_PY))

from pure_vakya import (  # noqa: E402
    PHASE_C_API_VERSION,
    PureVakyaEngine,
    calculate_daily_panchangam,
    resolve_timezone_offset_minutes,
)
from astronomical_supplement import calculate_astronomical_moonrise_moonset  # noqa: E402

_ENGINE_CACHE: Dict[int, PureVakyaEngine] = {}


def _get_engine(tz_offset_min: int) -> PureVakyaEngine:
    eng = _ENGINE_CACHE.get(tz_offset_min)
    if eng is None:
        eng = PureVakyaEngine.create_phase_b5_default(timezone_offset_minutes=tz_offset_min)
        _ENGINE_CACHE[tz_offset_min] = eng
    return eng


def calculate_pure_vakya_day(
    date_ist: date,
    latitude: float = 13.0827,
    longitude: float = 80.2707,
    timezone_name: str = "Asia/Kolkata",
    location_id: str = "chennai",
    location_name_en: str = "Chennai, Tamil Nadu",
    location_name_ta: str = "சென்னை, தமிழ்நாடு",
    elevation_m: float = 6.0,
) -> Dict[str, Any]:
    """Single-call Pure Traditional Tamil Vakya Daily Panchangam calculation."""
    tz_offset_min = resolve_timezone_offset_minutes(timezone_name)
    eng = _get_engine(tz_offset_min)
    res = calculate_daily_panchangam(
        gregorian_date=date_ist,
        latitude=latitude,
        longitude=longitude,
        timezone=timezone_name,
        location_id=location_id,
        location_name_en=location_name_en,
        location_name_ta=location_name_ta,
        elevation_m=elevation_m,
        timezone_offset_minutes=tz_offset_min,
        engine=eng,
    )
    # Attach strictly separate astronomical supplement for Moonrise/Moonset (outside Pure Vakya sunriseSunset)
    out = dict(res)
    out["astronomicalSupplement"] = calculate_astronomical_moonrise_moonset(
        gregorian_date=date_ist,
        latitude=latitude,
        longitude=longitude,
        timezone_name=timezone_name,
        timezone_offset_minutes=tz_offset_min,
    )
    return out


def calculate_pure_vakya_month(
    year: int,
    month: int,
    latitude: float = 13.0827,
    longitude: float = 80.2707,
    timezone_name: str = "Asia/Kolkata",
    location_id: str = "chennai",
) -> Dict[str, Any]:
    """Computes a complete Gregorian month grid directly from `calculate_pure_vakya_day`,
    guaranteeing 100% consistency between monthly calendar and daily Panchangam endpoints.
    """
    _, num_days = py_calendar.monthrange(year, month)
    days: List[Dict[str, Any]] = []
    for day_num in range(1, num_days + 1):
        d = date(year, month, day_num)
        res = calculate_pure_vakya_day(
            date_ist=d,
            latitude=latitude,
            longitude=longitude,
            timezone_name=timezone_name,
            location_id=location_id,
        )
        tc = res["tamilCalendar"]
        t_res = res["limbs"]["tithi"]["result"]
        n_res = res["limbs"]["nakshatra"]["result"]
        y_res = res["limbs"]["yoga"]["result"]
        k_res = res["limbs"]["karana"]["result"]
        days.append(
            {
                "dateIst": d.isoformat(),
                "year": year,
                "month": month,
                "day": day_num,
                "tamilYear": tc["tamilYear"],
                "tamilMonthId": tc["tamilMonthId"],
                "tamilMonth": tc["tamilMonth"],
                "tamilDay": tc["tamilDay"],
                "isMonthStart": tc["isMonthStart"],
                "sunriseIst": res["sunriseSunset"]["sunriseIst"],
                "sunsetIst": res["sunriseSunset"]["sunsetIst"],
                "paksha": t_res["paksha"],
                "tithi": t_res["segments"][0]["name"],
                "nakshatra": n_res["segments"][0]["name"],
                "yoga": y_res["segments"][0]["name"],
                "karana": k_res["segments"][0]["name"],
            }
        )
    return {
        "engineVersion": PHASE_C_API_VERSION,
        "calculationMethod": "PURE_TRADITIONAL_VAKYA",
        "year": year,
        "month": month,
        "locationId": location_id,
        "days": days,
    }
