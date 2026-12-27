"""Daily Gochara (9-Planet Transits) & Yearly Planetary Peyarchi Ingress Detector."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Dict, List, Optional

from .constants import ENGINE_VERSION, PLANET_NAMES, RASIS
from .ephemeris import AyanamsaType, EphemerisContext, LunarNodeMode
from .panchangam import find_sun_rise_set

IST = timezone(timedelta(hours=5, minutes=30))
DEFAULT_POLLACHI_LAT = 10.6582
DEFAULT_POLLACHI_LON = 77.0087


def calculate_daily_gochara(
    eph: EphemerisContext,
    target_date: date,
    ayanamsa_type: AyanamsaType = "LAHIRI_CHITRAPAKSHA",
    node_mode: LunarNodeMode = "TRUE_NODE",
    natal_moon_rasi: Optional[int] = None,
    latitude: float = DEFAULT_POLLACHI_LAT,
    longitude: float = DEFAULT_POLLACHI_LON,
) -> Dict:
    """Computes exact 9-planet Gochara positions at local sunrise (IST) for South Indian Gochara chart."""
    sunrise_ist, _ = find_sun_rise_set(eph, target_date, latitude, longitude)
    t = eph.from_datetime_utc(sunrise_ist)
    positions = eph.all_navagraha_positions(t, ayanamsa_type, node_mode)

    chart_houses: Dict[int, List[str]] = {r: [] for r in range(1, 13)}
    for pos in positions:
        chart_houses[pos["rasiCode"]].append(pos["planetCode"])
        if natal_moon_rasi is not None:
            # 1-indexed house from Natal Moon Rasi (Gocharaphala house 1..12)
            pos["houseFromNatalMoon"] = ((pos["rasiCode"] - natal_moon_rasi) % 12) + 1

    return {
        "dateIst": target_date.isoformat(),
        "referenceTimeIst": sunrise_ist.isoformat(),
        "validationStatus": "TEST_UNVALIDATED",
        "engineVersion": ENGINE_VERSION,
        "ayanamsaType": ayanamsa_type,
        "lunarNodeMode": node_mode,
        "positions": positions,
        "southIndianChart": chart_houses,
    }


def detect_yearly_transits(
    eph: EphemerisContext,
    year: int,
    planets: Optional[List[str]] = None,
    ayanamsa_type: AyanamsaType = "LAHIRI_CHITRAPAKSHA",
    node_mode: LunarNodeMode = "TRUE_NODE",
) -> Dict:
    """Detects exact Rasi ingress dates (Peyarchi) across a full calendar year."""
    tracked = planets or ["SU", "MA", "ME", "JU", "VE", "SA", "RA", "KE"]
    cur = date(year, 1, 1)
    end = date(year, 12, 31)

    prev_rasi: Dict[str, int] = {}
    t_init = eph.from_datetime_utc(datetime(year, 1, 1, 0, 0, tzinfo=IST))
    for code in tracked:
        lon, _ = eph.planet_sidereal_and_speed(code, t_init, ayanamsa_type, node_mode)
        prev_rasi[code] = int(lon // 30.0) + 1

    transits: List[Dict] = []
    d = cur + timedelta(days=1)
    while d <= end:
        t_day = eph.from_datetime_utc(datetime(d.year, d.month, d.day, 12, 0, tzinfo=IST))
        for code in tracked:
            lon, speed = eph.planet_sidereal_and_speed(code, t_day, ayanamsa_type, node_mode)
            rasi = int(lon // 30.0) + 1
            if rasi != prev_rasi[code]:
                transits.append(
                    {
                        "planetCode": code,
                        "planet": PLANET_NAMES[code],
                        "transitDateIst": d.isoformat(),
                        "fromRasiCode": prev_rasi[code],
                        "fromRasi": {"ta": RASIS[prev_rasi[code] - 1]["ta"], "en": RASIS[prev_rasi[code] - 1]["en"]},
                        "toRasiCode": rasi,
                        "toRasi": {"ta": RASIS[rasi - 1]["ta"], "en": RASIS[rasi - 1]["en"]},
                        "isRetrogradeIngress": bool(speed < 0),
                    }
                )
                prev_rasi[code] = rasi
        d += timedelta(days=1)

    return {
        "year": year,
        "engineVersion": ENGINE_VERSION,
        "ayanamsaType": ayanamsa_type,
        "validationStatus": "TEST_UNVALIDATED",
        "transits": transits,
    }
