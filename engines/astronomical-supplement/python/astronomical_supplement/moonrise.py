"""ASTRONOMICAL_TOPOCENTRIC_SUPPLEMENT — Topocentric Moonrise & Moonset Engine (Python).

Strictly isolated from `engines/pure-vakya/` (canonical KSRI 1962 Vakyakarana).
Never modifies, replaces, or imports Pure Vakya formulas or tables.

Scientific Reference:
  Jean Meeus, *Astronomical Algorithms* (2nd ed., Willmann-Bell, 1998):
    - Ch. 7  (p. 61): Julian Day (JD)
    - Ch. 10 (p. 78): Dynamical Time ΔT (Espenak–Meeus polynomial)
    - Ch. 12 (p. 88, eq. 12.4): Greenwich Mean Sidereal Time (GMST)
    - Ch. 15 (p. 102): Apparent upper-limb lunar horizon altitude h0 = 0.7275 * π - 0.5667°
    - Ch. 22 (p. 147): Mean obliquity of the ecliptic ε0
    - Ch. 47 (pp. 337–342): Truncated ELP-2000/82 lunar longitude, latitude & distance series
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple, Union

MODULE_NAME = "ASTRONOMICAL_TOPOCENTRIC_SUPPLEMENT"
SOURCE_REFERENCE = "Jean Meeus, Astronomical Algorithms (2nd ed., 1998), Ch. 15 & 47"
EARTH_RADIUS_KM = 6378.14
UNIX_EPOCH_JD = 2440587.5

# Meeus Ch. 47 Table 47.A — Primary periodic terms for lunar longitude (Σl) & distance (Σr)
# Tuple: (D, M, Mp, F, coeff_l_1e6_deg, coeff_r_1e3_km)
_LR_TERMS: Tuple[Tuple[int, int, int, int, float, float], ...] = (
    (0, 0, 1, 0, 6288774.0, -20905355.0),
    (2, 0, -1, 0, 1274027.0, -3699111.0),
    (2, 0, 0, 0, 658314.0, -2955968.0),
    (0, 0, 2, 0, 213618.0, -569925.0),
    (0, 1, 0, 0, -185116.0, 48888.0),
    (0, 0, 0, 2, -114332.0, -3149.0),
    (2, 0, -2, 0, 58793.0, 246158.0),
    (2, -1, -1, 0, 57066.0, -152138.0),
    (2, 0, 1, 0, 53322.0, -170733.0),
    (2, -1, 0, 0, 45758.0, -204586.0),
    (0, 1, -1, 0, -40923.0, -129620.0),
    (1, 0, 0, 0, -34720.0, 108743.0),
    (0, 1, 1, 0, -30383.0, 104755.0),
    (2, 0, 0, -2, 15327.0, 10321.0),
    (0, 0, 1, 2, -12528.0, 0.0),
    (0, 0, 1, -2, 10980.0, 79661.0),
    (4, 0, -1, 0, 10675.0, -34782.0),
    (0, 0, 3, 0, 10034.0, -23210.0),
    (4, 0, -2, 0, 8548.0, -21636.0),
    (2, 1, -1, 0, -7888.0, 24208.0),
    (2, 1, 0, 0, -6766.0, 30824.0),
    (1, 0, -1, 0, -5163.0, -8379.0),
    (1, 1, 0, 0, 4987.0, -16675.0),
    (2, -1, 1, 0, 4036.0, -12831.0),
    (2, 0, 2, 0, 3994.0, -10445.0),
    (4, 0, 0, 0, 3861.0, -11650.0),
    (2, 0, -3, 0, 3665.0, 14403.0),
    (0, 1, -2, 0, -2689.0, -7003.0),
    (2, 0, -1, 2, -2602.0, 0.0),
    (2, -1, -2, 0, 2390.0, 10056.0),
)

# Meeus Ch. 47 Table 47.B — Primary periodic terms for lunar latitude (Σb)
# Tuple: (D, M, Mp, F, coeff_b_1e6_deg)
_B_TERMS: Tuple[Tuple[int, int, int, int, float], ...] = (
    (0, 0, 0, 1, 5128122.0),
    (0, 0, 1, 1, 280602.0),
    (0, 0, 1, -1, 277693.0),
    (2, 0, 0, -1, 173237.0),
    (2, 0, -1, 1, 55413.0),
    (2, 0, -1, -1, 46271.0),
    (2, 0, 0, 1, 32573.0),
    (0, 0, 2, 1, 17198.0),
    (2, 0, 1, -1, 9266.0),
    (0, 0, 2, -1, 8822.0),
    (2, -1, 0, -1, 8216.0),
    (2, 0, -2, -1, 4324.0),
    (2, 0, 1, 1, 4200.0),
    (2, 1, 0, -1, -3359.0),
    (2, -1, -1, 1, 2463.0),
    (2, -1, 0, 1, 2211.0),
    (2, -1, -1, -1, 2065.0),
    (0, 1, -1, -1, -1870.0),
)


def _norm_deg(deg: float) -> float:
    return deg % 360.0


def _delta_t_seconds(year_decimal: float) -> float:
    """Espenak–Meeus ΔT approximation (TT − UT) in seconds for 2005–2050."""
    t = year_decimal - 2000.0
    return 62.92 + 0.32217 * t + 0.005589 * t * t


def _lunar_ecliptic_and_parallax(jd_tt: float) -> Tuple[float, float, float]:
    """Computes geocentric lunar (lambda_deg, beta_deg, parallax_deg) via Meeus Ch. 47."""
    T = (jd_tt - 2451545.0) / 36525.0
    T2 = T * T
    T3 = T2 * T
    T4 = T3 * T

    Lp = _norm_deg(218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841.0 - T4 / 65194000.0)
    D = _norm_deg(297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868.0 - T4 / 113065000.0)
    M = _norm_deg(357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000.0)
    Mp = _norm_deg(134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699.0 - T4 / 14712000.0)
    F = _norm_deg(93.2720950 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000.0 + T4 / 863310000.0)

    A1 = _norm_deg(119.75 + 131.849 * T)
    A2 = _norm_deg(53.09 + 479264.290 * T)
    A3 = _norm_deg(313.45 + 481266.484 * T)

    E = 1.0 - 0.002516 * T - 0.0000074 * T2
    E2 = E * E

    sum_l = 0.0
    sum_r = 0.0
    for d, m, mp, f, cl, cr in _LR_TERMS:
        arg_rad = math.radians(d * D + m * M + mp * Mp + f * F)
        ef = 1.0 if m == 0 else (E if abs(m) == 1 else E2)
        sum_l += cl * ef * math.sin(arg_rad)
        if cr != 0.0:
            sum_r += cr * ef * math.cos(arg_rad)

    sum_l += (
        3958.0 * math.sin(math.radians(A1))
        + 1962.0 * math.sin(math.radians(Lp - F))
        + 318.0 * math.sin(math.radians(A2))
    )

    sum_b = 0.0
    for d, m, mp, f, cb in _B_TERMS:
        arg_rad = math.radians(d * D + m * M + mp * Mp + f * F)
        ef = 1.0 if m == 0 else (E if abs(m) == 1 else E2)
        sum_b += cb * ef * math.sin(arg_rad)

    sum_b += (
        -2235.0 * math.sin(math.radians(Lp))
        + 382.0 * math.sin(math.radians(A3))
        + 175.0 * math.sin(math.radians(A1 - F))
        + 175.0 * math.sin(math.radians(A1 + F))
        + 127.0 * math.sin(math.radians(Lp - Mp))
        - 115.0 * math.sin(math.radians(Lp + Mp))
    )

    lon_deg = _norm_deg(Lp + sum_l / 1_000_000.0)
    lat_deg = sum_b / 1_000_000.0
    dist_km = 385000.56 + sum_r / 1_000.0
    parallax_deg = math.degrees(math.asin(EARTH_RADIUS_KM / dist_km))
    return lon_deg, lat_deg, parallax_deg


def _mean_obliquity_deg(jd_tt: float) -> float:
    """Meeus Ch. 22 Eq. 22.2 mean obliquity of the ecliptic in degrees."""
    T = (jd_tt - 2451545.0) / 36525.0
    arcsec = 84381.448 - 46.8150 * T - 0.00059 * T * T + 0.001813 * T * T * T
    return arcsec / 3600.0


def _gmst_deg(jd_ut: float) -> float:
    """Meeus Ch. 12 Eq. 12.4 Greenwich Mean Sidereal Time in degrees."""
    T = (jd_ut - 2451545.0) / 36525.0
    gmst = (
        280.46061837
        + 360.98564736629 * (jd_ut - 2451545.0)
        + 0.000387933 * T * T
        - (T * T * T) / 38710000.0
    )
    return _norm_deg(gmst)


def _lunar_altitude_minus_horizon_deg(jd_ut: float, lat_deg: float, lon_deg: float, year_dec: float) -> float:
    """Returns (geocentric altitude − upper-limb target altitude h0) in degrees.
    Positive when upper lunar limb is above the apparent sea-level horizon.
    """
    jd_tt = jd_ut + _delta_t_seconds(year_dec) / 86400.0
    lam_deg, beta_deg, parallax_deg = _lunar_ecliptic_and_parallax(jd_tt)
    eps_rad = math.radians(_mean_obliquity_deg(jd_tt))
    lam_rad = math.radians(lam_deg)
    beta_rad = math.radians(beta_deg)

    sin_delta = math.sin(beta_rad) * math.cos(eps_rad) + math.cos(beta_rad) * math.sin(eps_rad) * math.sin(lam_rad)
    sin_delta = max(-1.0, min(1.0, sin_delta))
    delta_rad = math.asin(sin_delta)

    y = math.sin(lam_rad) * math.cos(eps_rad) - math.tan(beta_rad) * math.sin(eps_rad)
    x = math.cos(lam_rad)
    ra_deg = _norm_deg(math.degrees(math.atan2(y, x)))

    lst_deg = _norm_deg(_gmst_deg(jd_ut) + lon_deg)
    ha_rad = math.radians(lst_deg - ra_deg)
    phi_rad = math.radians(lat_deg)

    sin_h = math.sin(phi_rad) * math.sin(delta_rad) + math.cos(phi_rad) * math.cos(delta_rad) * math.cos(ha_rad)
    sin_h = max(-1.0, min(1.0, sin_h))
    h_geo_deg = math.degrees(math.asin(sin_h))

    # Meeus Ch. 15 p. 102 upper-limb apparent horizon altitude including parallax, refraction & semi-diameter
    h0_deg = 0.7275 * parallax_deg - 0.5667
    return h_geo_deg - h0_deg


def _format_12h(dt: datetime) -> str:
    rounded = dt + timedelta(seconds=30)
    h24 = rounded.hour
    m = rounded.minute
    ampm = "AM" if h24 < 12 else "PM"
    h12 = h24 % 12
    if h12 == 0:
        h12 = 12
    return f"{h12:02d}:{m:02d} {ampm}"


@dataclass(frozen=True)
class AstronomicalMoonResult:
    """Strictly separate astronomical supplement output for Moonrise & Moonset."""

    date_iso: str
    latitude: float
    longitude: float
    timezone_name: str
    moonrise_ist: Optional[datetime]
    moonset_ist: Optional[datetime]
    has_moonrise: bool
    has_moonset: bool
    module_name: str = MODULE_NAME
    source_reference: str = SOURCE_REFERENCE

    def to_dict(self) -> Dict[str, Any]:
        return {
            "moduleName": self.module_name,
            "calculationMethod": self.module_name,
            "methodLabel": {"ta": "வானியல் கணிதம்", "en": "Astronomical Calculation"},
            "sourceReference": self.source_reference,
            "dateIso": self.date_iso,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "timezone": self.timezone_name,
            "hasMoonrise": self.has_moonrise,
            "hasMoonset": self.has_moonset,
            "moonriseIst": self.moonrise_ist.isoformat() if self.moonrise_ist else None,
            "moonsetIst": self.moonset_ist.isoformat() if self.moonset_ist else None,
            "moonriseFormatted": _format_12h(self.moonrise_ist) if self.moonrise_ist else None,
            "moonsetFormatted": _format_12h(self.moonset_ist) if self.moonset_ist else None,
        }


def calculate_astronomical_moonrise_moonset(
    gregorian_date: Union[date, str],
    latitude: float,
    longitude: float,
    timezone_name: str = "Asia/Kolkata",
    timezone_offset_minutes: int = 330,
) -> Dict[str, Any]:
    """Calculates topocentric Moonrise and Moonset within local [00:00:00, 24:00:00).

    Never fabricates or reuses a previous day's timestamp on no-moonrise / no-moonset days.
    """
    if isinstance(gregorian_date, str):
        d = date.fromisoformat(gregorian_date.strip()[:10])
    else:
        d = gregorian_date
    if not (-65.0 < latitude < 65.0):
        raise ValueError(f"Latitude out of supported domain: {latitude}")
    if not (-180.0 <= longitude <= 180.0):
        raise ValueError(f"Longitude out of range: {longitude}")

    tz = timezone(timedelta(minutes=timezone_offset_minutes))
    day_start = datetime(d.year, d.month, d.day, 0, 0, 0, tzinfo=tz)
    jd_start_ut = UNIX_EPOCH_JD + day_start.timestamp() / 86400.0
    year_dec = d.year + (d.timetuple().tm_yday - 0.5) / 365.25

    steps = 96  # 15-minute scan intervals across 24 hours
    dt_days = 1.0 / steps

    moonrise_dt: Optional[datetime] = None
    moonset_dt: Optional[datetime] = None

    prev_jd = jd_start_ut
    prev_val = _lunar_altitude_minus_horizon_deg(prev_jd, latitude, longitude, year_dec)

    for i in range(1, steps + 1):
        cur_jd = jd_start_ut + i * dt_days
        cur_val = _lunar_altitude_minus_horizon_deg(cur_jd, latitude, longitude, year_dec)

        if moonrise_dt is None and prev_val < 0.0 and cur_val >= 0.0:
            lo, hi = prev_jd, cur_jd
            for _ in range(30):
                mid = 0.5 * (lo + hi)
                if _lunar_altitude_minus_horizon_deg(mid, latitude, longitude, year_dec) < 0.0:
                    lo = mid
                else:
                    hi = mid
            sec = round(((0.5 * (lo + hi)) - jd_start_ut) * 86400.0)
            if 0 <= sec < 86400:
                moonrise_dt = day_start + timedelta(seconds=sec)

        if moonset_dt is None and prev_val >= 0.0 and cur_val < 0.0:
            lo, hi = prev_jd, cur_jd
            for _ in range(30):
                mid = 0.5 * (lo + hi)
                if _lunar_altitude_minus_horizon_deg(mid, latitude, longitude, year_dec) >= 0.0:
                    lo = mid
                else:
                    hi = mid
            sec = round(((0.5 * (lo + hi)) - jd_start_ut) * 86400.0)
            if 0 <= sec < 86400:
                moonset_dt = day_start + timedelta(seconds=sec)

        prev_jd, prev_val = cur_jd, cur_val
        if moonrise_dt is not None and moonset_dt is not None:
            break

    return AstronomicalMoonResult(
        date_iso=d.isoformat(),
        latitude=float(latitude),
        longitude=float(longitude),
        timezone_name=timezone_name,
        moonrise_ist=moonrise_dt,
        moonset_ist=moonset_dt,
        has_moonrise=moonrise_dt is not None,
        has_moonset=moonset_dt is not None,
    ).to_dict()
