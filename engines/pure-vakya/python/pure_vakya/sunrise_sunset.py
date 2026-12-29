"""Component 10: Traditional Vakya Sunrise and Sunset Engine (Phase B4 — VERIFIED).

Implements authentic traditional Vakyakarana (Ch. 1 & Ch. 3) and First Arya-Siddhanta
geometric Sunrise & Sunset calculations using verified constants from
`data/verified/sunrise-tamil-vakyakarana.v1.json` (zero Drik / modern refraction hacks):

  1. Palabha (equinoctial midday shadow of 12-angula Sanku):
       Palabha = 12 * tan(latitude)
  2. Traditional Carakhandas (vinazhigai):
       (10 * Palabha, 8 * Palabha, (10/3) * Palabha)
  3. Vakyakarana Ch. 3 (vv. 3.1-2a) Ayanamsa (Nirayana -> Sayana for Kranti & Cara):
       AY = kali_years - 3600
       Ayanamsa_deg = (AY - AY / 121) / 60
  4. Solar Declination (Kranti) with classical Siddhantic Parama-kranti = 24 deg:
       sin(decl) = sin(24 deg) * sin(sayana_sun)
  5. Carantara (Ascensional Difference):
       sin(Cara) = (Palabha / 12) * tan(decl)
       carantara_minutes = Cara_deg * 4.0,  carantara_nazhigai = Cara_deg / 6.0
  6. Udayantara (Reduction to Equator) + Phase B2 Bhujantara (Equation of Centre) +
     Phase B1 Desantara / Local Meridian Offset:
       local_meridian_offset_min = (tz_meridian_deg - location.longitude) * 4.0
                                 = (tz_meridian_deg - ref_meridian_deg) * 4.0 - desantara_minutes
       sunrise_local_min = 360 + local_meridian_offset_min - cara_min + bhuj_min + uday_min
       sunset_local_min  = 1080 + local_meridian_offset_min + cara_min + bhuj_min + uday_min
"""

from __future__ import annotations

import json
import math
from abc import ABC, abstractmethod
from datetime import date, datetime, timedelta, timezone
from typing import Tuple

from .ahargana import AharganaEngine, VakyakaranaAharganaEngine
from .data_core import DEFAULT_ENGINE_ROOT
from .solar import (
    SIDEREAL_SOLAR_YEAR_DAYS,
    SolarEngine,
    VakyakaranaSolarEngine,
    normalize_deg,
    signed_angle_diff_deg,
)
from .types import ObserverLocation, PendingVerificationError, SunriseSunsetResult

SUNRISE_CONSTANTS_PATH = DEFAULT_ENGINE_ROOT / "data" / "verified" / "sunrise-tamil-vakyakarana.v1.json"


def _load_verified_sunrise_constants() -> dict:
    with SUNRISE_CONSTANTS_PATH.open("r", encoding="utf-8") as fh:
        payload = json.load(fh)
    if payload.get("verificationStatus") != "VERIFIED":
        raise PendingVerificationError(
            component="SunriseSunsetEngine",
            reason="sunrise-tamil-vakyakarana.v1.json is not marked VERIFIED.",
        )
    return payload["constants"]


_SR_CONSTS = _load_verified_sunrise_constants()

GNOMON_HEIGHT_ANGULAS: float = float(_SR_CONSTS["gnomonHeightAngulas"]["value"])  # 12.0
PARAMA_KRANTI_OBLIQUITY_DEG: float = float(_SR_CONSTS["obliquityParamaKrantiDeg"]["value"])  # 24.0
AYANAMSA_BASE_KALI_YEAR: float = float(_SR_CONSTS["vakyakaranaAyanamsaRule"]["baseKaliYear"])  # 3600.0
AYANAMSA_CORRECTION_DIVISOR: float = float(_SR_CONSTS["vakyakaranaAyanamsaRule"]["correctionDivisor"])  # 121.0
EQUINOCTIAL_HALF_DAY_NAZHIGAI: float = float(_SR_CONSTS["equinoctialHalfDayNazhigai"]["value"])  # 15.0
IST_STANDARD_MERIDIAN_DEG: float = float(_SR_CONSTS["tamilCalendarRules"]["istStandardMeridianDeg"])  # 82.5


def compute_palabha(latitude_deg: float) -> float:
    """Computes traditional equinoctial midday shadow (Palabha) in angulas for a 12-angula gnomon."""
    if not (-65.0 < latitude_deg < 65.0):
        raise ValueError(f"Observer latitude {latitude_deg} deg outside traditional Vakya domain (-65, +65)")
    return GNOMON_HEIGHT_ANGULAS * math.tan(math.radians(latitude_deg))


def compute_carakhandas_vinazhigai(palabha_angulas: float) -> Tuple[float, float, float]:
    """Computes the three classical quadrant Carakhanda multipliers (10, 8, 10/3) * Palabha in vinazhigai."""
    return (
        10.0 * palabha_angulas,
        8.0 * palabha_angulas,
        (10.0 / 3.0) * palabha_angulas,
    )


def compute_vakyakarana_ayanamsa_deg(kali_ahargana_days: float) -> float:
    """Computes Vakyakarana Chapter 3 (vv. 3.1-2a) Ayanamsa in degrees:
        AY = kali_years - 3600
        ayanamsa_deg = (AY - AY / 121) / 60
    """
    kali_years = kali_ahargana_days / SIDEREAL_SOLAR_YEAR_DAYS
    ay = kali_years - AYANAMSA_BASE_KALI_YEAR
    return (ay - (ay / AYANAMSA_CORRECTION_DIVISOR)) / 60.0


def compute_solar_declination_deg(sayana_sun_deg: float) -> float:
    """Computes solar declination (Kranti) in degrees using Siddhantic Parama-kranti = 24 deg."""
    sin_decl = math.sin(math.radians(PARAMA_KRANTI_OBLIQUITY_DEG)) * math.sin(math.radians(sayana_sun_deg))
    sin_decl = max(-1.0, min(1.0, sin_decl))
    return math.degrees(math.asin(sin_decl))


def compute_carantara(palabha_angulas: float, declination_deg: float) -> Tuple[float, float, float, float]:
    """Computes ascensional difference (Carantara) from Palabha and Solar Declination.
    Returns (carantara_deg, carantara_minutes, carantara_nazhigai, carantara_vinazhigai).
    Positive when Sun is North of equator (longer day, earlier sunrise); negative when South.
    """
    sin_cara = (palabha_angulas / GNOMON_HEIGHT_ANGULAS) * math.tan(math.radians(declination_deg))
    sin_cara = max(-1.0, min(1.0, sin_cara))
    cara_deg = math.degrees(math.asin(sin_cara))
    cara_min = cara_deg * 4.0
    cara_naz = cara_deg / 6.0
    cara_vin = cara_deg * 10.0
    return cara_deg, cara_min, cara_naz, cara_vin


def compute_udayantara_minutes(sayana_sun_deg: float) -> float:
    """Computes classical Udayantara (reduction from ecliptic to equator: RA - Sayana) in minutes."""
    eps_rad = math.radians(PARAMA_KRANTI_OBLIQUITY_DEG)
    say_rad = math.radians(sayana_sun_deg)
    ra_deg = normalize_deg(math.degrees(math.atan2(math.cos(eps_rad) * math.sin(say_rad), math.cos(say_rad))))
    return signed_angle_diff_deg(ra_deg, sayana_sun_deg) * 4.0


class SunriseSunsetEngine(ABC):
    """Computes local Sunrise and Sunset using traditional Vakyakarana rules
    (Palabha, Carantara, Bhujantara, Udayantara, and Desantara) for the observer's coordinates.
    """

    @abstractmethod
    def compute_sunrise_sunset(
        self,
        target_date: date,
        location: ObserverLocation,
    ) -> SunriseSunsetResult:
        """Computes traditional local Sunrise & Sunset timestamps."""


class PendingSunriseSunsetEngine(SunriseSunsetEngine):
    """Phase A guard stub — preserved for Phase A structural compatibility."""

    def compute_sunrise_sunset(
        self,
        target_date: date,
        location: ObserverLocation,
    ) -> SunriseSunsetResult:
        raise PendingVerificationError(
            component="SunriseSunsetEngine",
            reason="Phase A guard stub active; use VakyakaranaSunriseSunsetEngine for Phase B4.",
        )


class VakyakaranaSunriseSunsetEngine(SunriseSunsetEngine):
    """Phase B4 Verified Traditional Vakya Palabha & Carantara Sunrise/Sunset Engine."""

    def __init__(
        self,
        ahargana: AharganaEngine | None = None,
        solar: SolarEngine | None = None,
        timezone_offset_minutes: int = 330,
    ) -> None:
        self.ahargana = ahargana or VakyakaranaAharganaEngine()
        self.solar = solar or VakyakaranaSolarEngine()
        self.timezone_offset_minutes = timezone_offset_minutes

    def compute_sunrise_sunset(
        self,
        target_date: date,
        location: ObserverLocation,
    ) -> SunriseSunsetResult:
        tz = timezone(timedelta(minutes=self.timezone_offset_minutes))
        tz_meridian_deg = self.timezone_offset_minutes / 4.0  # 82.5 deg E for IST (+05:30)
        local_meridian_offset_min = (tz_meridian_deg - location.longitude) * 4.0

        palabha = compute_palabha(location.latitude)
        carakhandas = compute_carakhandas_vinazhigai(palabha)
        day_midnight = datetime(target_date.year, target_date.month, target_date.day, 0, 0, 0, tzinfo=tz)

        # Iteratively evaluate sunrise (2 steps converges to < 0.01 sec)
        sr_min = 360.0 + local_meridian_offset_min
        sr_diag = None
        for _ in range(2):
            dt_sr = day_midnight + timedelta(milliseconds=round(sr_min * 60_000.0))
            snap_sr = self.ahargana.compute_ahargana(dt_sr, location)
            sol_sr = self.solar.compute_solar_state(snap_sr)
            ayan_sr = compute_vakyakarana_ayanamsa_deg(snap_sr.kali_ahargana_days)
            sayana_sr = normalize_deg(sol_sr.sidereal_longitude_deg + ayan_sr)
            decl_sr = compute_solar_declination_deg(sayana_sr)
            _, cara_min_sr, cara_naz_sr, _ = compute_carantara(palabha, decl_sr)
            uday_min_sr = compute_udayantara_minutes(sayana_sr)
            sr_min = 360.0 + local_meridian_offset_min - cara_min_sr + sol_sr.bhujantara_minutes + uday_min_sr
            sr_diag = (snap_sr, sol_sr, ayan_sr, sayana_sr, decl_sr, cara_min_sr, cara_naz_sr, uday_min_sr)

        # Iteratively evaluate sunset (2 steps converges to < 0.01 sec)
        ss_min = 1080.0 + local_meridian_offset_min
        for _ in range(2):
            dt_ss = day_midnight + timedelta(milliseconds=round(ss_min * 60_000.0))
            snap_ss = self.ahargana.compute_ahargana(dt_ss, location)
            sol_ss = self.solar.compute_solar_state(snap_ss)
            ayan_ss = compute_vakyakarana_ayanamsa_deg(snap_ss.kali_ahargana_days)
            sayana_ss = normalize_deg(sol_ss.sidereal_longitude_deg + ayan_ss)
            decl_ss = compute_solar_declination_deg(sayana_ss)
            _, cara_min_ss, _, _ = compute_carantara(palabha, decl_ss)
            uday_min_ss = compute_udayantara_minutes(sayana_ss)
            ss_min = 1080.0 + local_meridian_offset_min + cara_min_ss + sol_ss.bhujantara_minutes + uday_min_ss

        assert sr_diag is not None
        snap_sr, sol_sr, ayan_sr, sayana_sr, decl_sr, cara_min_sr, cara_naz_sr, uday_min_sr = sr_diag

        sunrise_dt = day_midnight + timedelta(seconds=round(sr_min * 60.0))
        sunset_dt = day_midnight + timedelta(seconds=round(ss_min * 60.0))

        day_duration_min = ss_min - sr_min
        day_duration_nazhigai = day_duration_min / 24.0
        dinardha_nazhigai = day_duration_nazhigai / 2.0

        return SunriseSunsetResult(
            sunrise_ist=sunrise_dt,
            sunset_ist=sunset_dt,
            dinardha_nazhigai=dinardha_nazhigai,
            carantara_minutes=cara_min_sr,
            bhujantara_minutes=sol_sr.bhujantara_minutes,
            desantara_minutes=snap_sr.desantara_minutes,
            palabha_angulas=palabha,
            ayanamsa_deg=ayan_sr,
            sayana_sun_deg=sayana_sr,
            solar_declination_deg=decl_sr,
            carantara_nazhigai=cara_naz_sr,
            carakhandas_vinazhigai=carakhandas,
            udayantara_minutes=uday_min_sr,
            local_meridian_offset_minutes=local_meridian_offset_min,
            day_duration_nazhigai=day_duration_nazhigai,
        )
