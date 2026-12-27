"""Core Astronomical & Sidereal Ephemeris Engine (Skyfield + Local NASA JPL DE440s).

100% offline/local execution. Zero third-party astrology API calls.
Computes geocentric sidereal longitudes for all 9 Vedic Navagrahas,
configurable Ayanamsa (Thirukanitham / Lahiri Chitrapaksha default),
True & Mean Lunar Nodes (Rahu/Ketu), retrograde flags, and Ascendant (Lagna).
"""

from __future__ import annotations

import math
import os
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, Literal, Optional, Tuple

import numpy as np
from skyfield.api import Loader, wgs84
from skyfield.framelib import ecliptic_J2000_frame, true_equator_and_equinox_of_date
from skyfield.timelib import Time

from .constants import NAKSHATRAS, PLANET_NAMES, RASIS

AyanamsaType = Literal["LAHIRI_CHITRAPAKSHA", "TRUE_CHITRA", "KP", "RAMAN"]
LunarNodeMode = Literal["TRUE_NODE", "MEAN_NODE"]

# Official J2000.0 (JD 2451545.0 TT) mean ayanamsa anchors in degrees
AYANAMSA_J2000_DEG: Dict[str, float] = {
    "LAHIRI_CHITRAPAKSHA": 23.85305556,  # 23° 51' 11" (IAE / Rashtriya Panchang / Thirukanitham)
    "TRUE_CHITRA": 23.84819444,          # Spica exact J2000 (203° 50' 53.5" - 180°)
    "KP": 23.75833333,                   # Krishnamurti Paddhati
    "RAMAN": 22.41666667,                # B.V. Raman
}

PLANET_EPHEMERIS_KEYS: Dict[str, str] = {
    "SU": "sun",
    "MO": "moon",
    "MA": "mars barycenter",
    "ME": "mercury",
    "JU": "jupiter barycenter",
    "VE": "venus",
    "SA": "saturn barycenter",
}


def normalize_deg(deg: float) -> float:
    return deg % 360.0


def format_dms(deg: float) -> str:
    d_abs = abs(deg)
    d = int(d_abs)
    m_float = (d_abs - d) * 60.0
    m = int(m_float)
    s = int(round((m_float - m) * 60.0))
    if s == 60:
        s = 0
        m += 1
    if m == 60:
        m = 0
        d += 1
    sign = "-" if deg < 0 else ""
    return f"{sign}{d}° {m:02d}' {s:02d}\""


def sidereal_to_rasi_nakshatra(sidereal_lon: float) -> Dict:
    lon = normalize_deg(sidereal_lon)
    rasi_code = min(12, max(1, int(lon // 30.0) + 1))
    deg_in_rasi = lon % 30.0
    # Integer-scaled division avoids IEEE-754 boundary rounding drift (e.g., 120.0 // (30/9) == 35)
    nak_code = min(27, max(1, int((lon * 27.0) // 360.0) + 1))
    pada = (int((lon * 108.0) // 360.0) % 4) + 1
    navamsa_rasi = (int((lon * 9.0) // 30.0) % 12) + 1
    rasi = RASIS[rasi_code - 1]
    nak = NAKSHATRAS[nak_code - 1]
    return {
        "siderealLongitude": round(lon, 4),
        "rasiCode": rasi_code,
        "rasi": {"ta": rasi["ta"], "en": rasi["en"]},
        "degreeInRasi": round(deg_in_rasi, 4),
        "degreeInRasiDms": format_dms(deg_in_rasi),
        "nakshatraCode": nak_code,
        "nakshatra": {"ta": nak["ta"], "en": nak["en"]},
        "pada": pada,
        "navamsaRasiCode": navamsa_rasi,
        "navamsaRasi": {"ta": RASIS[navamsa_rasi - 1]["ta"], "en": RASIS[navamsa_rasi - 1]["en"]},
    }


@dataclass
class EphemerisContext:
    data_dir: Path
    bsp_path: Path

    def __post_init__(self) -> None:
        if not self.bsp_path.exists():
            raise FileNotFoundError(
                f"Local NASA JPL ephemeris not found at {self.bsp_path}. "
                "Download de440s.bsp locally before starting the astrology engine."
            )
        # expire=False prevents Skyfield from ever attempting outbound network checks
        self.loader = Loader(str(self.data_dir), expire=False)
        self.ts = self.loader.timescale(builtin=True)
        self.eph = self.loader(self.bsp_path.name)
        self.earth = self.eph["earth"]
        self.bodies = {code: self.eph[key] for code, key in PLANET_EPHEMERIS_KEYS.items()}

    def from_datetime_utc(self, dt_utc: datetime) -> Time:
        if dt_utc.tzinfo is None:
            dt_utc = dt_utc.replace(tzinfo=timezone.utc)
        else:
            dt_utc = dt_utc.astimezone(timezone.utc)
        return self.ts.from_datetime(dt_utc)

    def true_obliquity_deg(self, t: Time) -> float:
        """Mean + nutation true obliquity of the ecliptic (IAU 2006 / Meeus)."""
        T = (t.tt - 2451545.0) / 36525.0
        eps0_arcsec = 84381.406 - 46.836769 * T - 0.0001831 * (T ** 2) + 0.00200340 * (T ** 3)
        # Main lunar node nutation term in obliquity (~9.20 arcsec)
        omega = math.radians(125.04452 - 1934.136261 * T)
        delta_eps_arcsec = 9.2025 * math.cos(omega) + 0.5736 * math.cos(2.0 * math.radians(280.4665 + 36000.7698 * T))
        return (eps0_arcsec + delta_eps_arcsec) / 3600.0

    def ayanamsa_deg(self, t: Time, ayanamsa_type: AyanamsaType = "LAHIRI_CHITRAPAKSHA") -> float:
        """True-of-date Ayanamsa combining J2000 anchor, IAU 2006 precession & nutation in longitude."""
        T = (t.tt - 2451545.0) / 36525.0
        base = AYANAMSA_J2000_DEG.get(ayanamsa_type, AYANAMSA_J2000_DEG["LAHIRI_CHITRAPAKSHA"])
        precession_arcsec = 5028.796195 * T + 1.1054348 * (T ** 2) + 0.00007964 * (T ** 3)
        omega = math.radians(125.04452 - 1934.136261 * T)
        L_sun = math.radians(280.4665 + 36000.7698 * T)
        # Nutation in longitude (delta psi) for true equinox of date
        delta_psi_arcsec = -17.1996 * math.sin(omega) - 1.3187 * math.sin(2.0 * L_sun)
        return base + (precession_arcsec + delta_psi_arcsec) / 3600.0

    def tropical_ecliptic_lon(self, body_code: str, t: Time) -> float:
        """Geocentric apparent ecliptic longitude (true equinox of date) in degrees [0, 360)."""
        astrometric = self.earth.at(t).observe(self.bodies[body_code]).apparent()
        _, lon, _ = astrometric.ecliptic_latlon(epoch=t)
        return normalize_deg(lon.degrees)

    def sidereal_lon(
        self,
        body_code: str,
        t: Time,
        ayanamsa_type: AyanamsaType = "LAHIRI_CHITRAPAKSHA",
    ) -> float:
        """Exact geocentric sidereal longitude referenced to J2000 inertial ecliptic frame.

        NOTE: Skyfield's `ecliptic_frame` is Ecliptic of Date (already precessed), whereas
        `ecliptic_J2000_frame` is fixed J2000.0. Subtracting the J2000 Lahiri anchor from
        `ecliptic_J2000_frame` is equivalent to `true_of_date_ecliptic - ayanamsa_of_date`
        without double-counting or omitting precession.
        """
        astrometric = self.earth.at(t).observe(self.bodies[body_code]).apparent()
        _, lon_j2000, _ = astrometric.frame_latlon(ecliptic_J2000_frame)
        base = AYANAMSA_J2000_DEG.get(ayanamsa_type, AYANAMSA_J2000_DEG["LAHIRI_CHITRAPAKSHA"])
        return normalize_deg(lon_j2000.degrees - base)

    def rahu_sidereal_lon(
        self,
        t: Time,
        ayanamsa_type: AyanamsaType = "LAHIRI_CHITRAPAKSHA",
        node_mode: LunarNodeMode = "TRUE_NODE",
    ) -> float:
        """Computes Rahu (Ascending Lunar Node) sidereal longitude.

        - TRUE_NODE: Osculating ascending node derived directly from DE440s Moon
          geocentric position & velocity vectors (h = r x v in J2000 ecliptic frame).
        - MEAN_NODE: Analytical IAU/Meeus mean ascending node.
        """
        base = AYANAMSA_J2000_DEG.get(ayanamsa_type, AYANAMSA_J2000_DEG["LAHIRI_CHITRAPAKSHA"])
        if node_mode == "MEAN_NODE":
            T = (t.tt - 2451545.0) / 36525.0
            omega_trop = normalize_deg(
                125.0445479 - 1934.1362891 * T + 0.0020754 * (T ** 2) + (T ** 3) / 467441.0
            )
            return normalize_deg(omega_trop - self.ayanamsa_deg(t, ayanamsa_type))

        # True osculating lunar node directly from NASA JPL DE440s state vectors in J2000 ecliptic
        moon_geo = (self.bodies["MO"] - self.earth).at(t)
        r_vec, v_vec = moon_geo.frame_xyz_and_velocity(ecliptic_J2000_frame)
        r = r_vec.au
        v = v_vec.au_per_d
        h = np.cross(r, v)
        # Ascending node vector n = k_hat x h = (-h_y, h_x, 0)
        lon_j2000_deg = normalize_deg(math.degrees(math.atan2(h[0], -h[1])))
        return normalize_deg(lon_j2000_deg - base)

    def planet_sidereal_and_speed(
        self,
        planet_code: str,
        t: Time,
        ayanamsa_type: AyanamsaType = "LAHIRI_CHITRAPAKSHA",
        node_mode: LunarNodeMode = "TRUE_NODE",
    ) -> Tuple[float, float]:
        """Returns (sidereal_lon_deg, speed_deg_per_day) using symmetric 1-hour finite difference."""
        dt_days = 1.0 / 24.0
        t_prev = self.ts.tt_jd(t.tt - dt_days)
        t_next = self.ts.tt_jd(t.tt + dt_days)

        def get_lon(ti: Time) -> float:
            if planet_code == "RA":
                return self.rahu_sidereal_lon(ti, ayanamsa_type, node_mode)
            if planet_code == "KE":
                return normalize_deg(self.rahu_sidereal_lon(ti, ayanamsa_type, node_mode) + 180.0)
            return self.sidereal_lon(planet_code, ti, ayanamsa_type)

        lon_now = get_lon(t)
        lon_prev = get_lon(t_prev)
        lon_next = get_lon(t_next)
        diff = ((lon_next - lon_prev + 540.0) % 360.0) - 180.0
        speed = diff / (2.0 * dt_days)
        return lon_now, speed

    def all_navagraha_positions(
        self,
        t: Time,
        ayanamsa_type: AyanamsaType = "LAHIRI_CHITRAPAKSHA",
        node_mode: LunarNodeMode = "TRUE_NODE",
    ) -> list[Dict]:
        order = ["SU", "MO", "MA", "ME", "JU", "VE", "SA", "RA", "KE"]
        results = []
        for code in order:
            lon, speed = self.planet_sidereal_and_speed(code, t, ayanamsa_type, node_mode)
            info = sidereal_to_rasi_nakshatra(lon)
            results.append(
                {
                    "planetCode": code,
                    "planet": PLANET_NAMES[code],
                    "speedDegPerDay": round(speed, 5),
                    "isRetrograde": bool(speed < 0),
                    **info,
                }
            )
        return results

    def lagna_sidereal_lon(
        self,
        t: Time,
        latitude: float,
        longitude: float,
        ayanamsa_type: AyanamsaType = "LAHIRI_CHITRAPAKSHA",
    ) -> float:
        """Calculates Sidereal Lagna (Ascendant) in degrees [0, 360) for observer coordinates."""
        lst_deg = normalize_deg(t.gast * 15.0 + longitude)
        theta = math.radians(lst_deg)
        eps = math.radians(self.true_obliquity_deg(t))
        phi = math.radians(latitude)

        num = math.cos(theta)
        den = -(math.sin(theta) * math.cos(eps) + math.tan(phi) * math.sin(eps))
        tropical_asc = normalize_deg(math.degrees(math.atan2(num, den)))
        ayan = self.ayanamsa_deg(t, ayanamsa_type)
        return normalize_deg(tropical_asc - ayan)

    def observer_topos(self, latitude: float, longitude: float, elevation_m: float = 0.0):
        return wgs84.latlon(
            latitude_degrees=latitude,
            longitude_degrees=longitude,
            elevation_m=elevation_m,
        )


_SINGLETON_CTX: Optional[EphemerisContext] = None


def get_ephemeris() -> EphemerisContext:
    global _SINGLETON_CTX
    if _SINGLETON_CTX is None:
        default_dir = Path(__file__).resolve().parent.parent / "data"
        data_dir = Path(os.environ.get("EPHEMERIS_DIR", str(default_dir)))
        bsp_name = os.environ.get("EPHEMERIS_FILE", "de440s.bsp")
        _SINGLETON_CTX = EphemerisContext(data_dir=data_dir, bsp_path=data_dir / bsp_name)
    return _SINGLETON_CTX
