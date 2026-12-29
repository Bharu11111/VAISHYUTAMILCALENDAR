"""Component 6: Nakshatra Calculation Engine (Phase B3).

Implements universal classical 27-Nakshatra evaluation (`Moon / (360/27)`), Pada (1..4),
17th-star Chandrashtamam rule (`((nak_code + 10) % 27) + 1`), and full civil-day
(00:00:00 - 23:59:59 IST) transition scanning over verified Vakya LunarEngine.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import date, datetime
from typing import Tuple

from .ahargana import AharganaEngine
from .lunar import LunarEngine, NAKSHATRA_SPAN_DEG, PADA_SPAN_DEG
from .solar import SolarEngine, normalize_deg
from .tithi import scan_civil_day_limb_segments
from .types import (
    BilingualText,
    LimbSegment,
    NakshatraDayResult,
    ObserverLocation,
    PendingVerificationError,
    SunriseSunsetResult,
)

NAKSHATRA_NAMES: Tuple[Tuple[str, str], ...] = (
    ("Ashwini", "அஸ்வினி"),
    ("Bharani", "பரணி"),
    ("Krittika", "கார்த்திகை"),
    ("Rohini", "ரோகிணி"),
    ("Mrigashirsha", "மிருகசீரிஷம்"),
    ("Thiruvathirai", "திருவாதிரை"),
    ("Punarpoosam", "புனர்பூசம்"),
    ("Poosam", "பூசம்"),
    ("Ayilyam", "ஆயில்யம்"),
    ("Magam", "மகம்"),
    ("Pooram", "பூரம்"),
    ("Uthiram", "உத்திரம்"),
    ("Hastham", "அஸ்தம்"),
    ("Chithirai", "சித்திரை"),
    ("Swathi", "சுவாதி"),
    ("Visakam", "விசாகம்"),
    ("Anusham", "அனுஷம்"),
    ("Kettai", "கேட்டை"),
    ("Moolam", "மூலம்"),
    ("Pooradam", "பூராடம்"),
    ("Uthiradam", "உத்திராடம்"),
    ("Thiruvonam", "திருவோணம்"),
    ("Avittam", "அவிட்டம்"),
    ("Sathayam", "சதயம்"),
    ("Poorattathi", "பூரட்டாதி"),
    ("Uthirattathi", "உத்திரட்டாதி"),
    ("Revathi", "ரேவதி"),
)


def nakshatra_bilingual_name(nakshatra_code: int) -> BilingualText:
    if not (1 <= nakshatra_code <= 27):
        raise ValueError(f"Invalid nakshatra_code: {nakshatra_code}")
    en, ta = NAKSHATRA_NAMES[nakshatra_code - 1]
    return BilingualText(ta=ta, en=en)


def chandrashtamam_nakshatra_code(transit_nakshatra_code: int) -> int:
    """Traditional Tamil 17th-star Chandrashtamam rule:
    Returns the natal Nakshatra for which the Moon's transit star is the 17th star
    counting inclusively (+11 mod 27).
    Example: Hasta (13) -> Sathayam (24); Chithirai (14) -> Poorattathi (25);
             Swathi (15) -> Uthirattathi (26); Visakam (16) -> Revathi (27).
    """
    if not (1 <= transit_nakshatra_code <= 27):
        raise ValueError(f"Invalid transit_nakshatra_code: {transit_nakshatra_code}")
    return ((transit_nakshatra_code - 1 + 11) % 27) + 1


def evaluate_nakshatra_from_longitude(moon_lon_deg: float) -> Tuple[int, int, float, int]:
    """Returns (nakshatra_code [1..27], pada [1..4], progress_deg [0..13.333), chandrashtamam_code [1..27])."""
    lon = normalize_deg(moon_lon_deg)
    idx0 = int(lon // NAKSHATRA_SPAN_DEG)
    if idx0 >= 27:
        idx0 = 26
    code = idx0 + 1
    progress = lon - idx0 * NAKSHATRA_SPAN_DEG
    pada = int(progress // PADA_SPAN_DEG) + 1
    if pada > 4:
        pada = 4
    return code, pada, progress, chandrashtamam_nakshatra_code(code)


class NakshatraEngine(ABC):
    """Computes full civil-day (00:00-23:59 IST) Nakshatra segments, Sunrise Nakshatra,
    and 17th-star Chandrashtamam transitions from pure Vakya Moon longitude.
    """

    @abstractmethod
    def compute_day_nakshatra(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
    ) -> NakshatraDayResult:
        """Computes all Nakshatra & Chandrashtamam transitions across the full civil day."""


class PendingNakshatraEngine(NakshatraEngine):
    """Phase A guard stub — requires verified LunarEngine."""

    def compute_day_nakshatra(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
    ) -> NakshatraDayResult:
        raise PendingVerificationError(
            component="NakshatraEngine",
            reason="Depends on verified Phase B LunarEngine (248 Vararuci Chandravakyas).",
        )


class VakyakaranaNakshatraEngine(NakshatraEngine):
    """Phase B3 Pure Vakya Nakshatra & Chandrashtamam Engine."""

    def __init__(
        self,
        ahargana: AharganaEngine,
        solar: SolarEngine,
        lunar: LunarEngine,
    ) -> None:
        self.ahargana = ahargana
        self.solar = solar
        self.lunar = lunar

    def _moon_lon_at(self, dt_ist: datetime, location: ObserverLocation) -> float:
        snap = self.ahargana.compute_ahargana(dt_ist, location)
        sol = self.solar.compute_solar_state(snap)
        lun = self.lunar.compute_lunar_state(snap, sol)
        return lun.sidereal_longitude_deg

    def compute_day_nakshatra(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
    ) -> NakshatraDayResult:
        sr_moon = self._moon_lon_at(sunrise_sunset.sunrise_ist, location)
        sr_code, _, _, _ = evaluate_nakshatra_from_longitude(sr_moon)
        sr_moon_rasi = min(12, int(sr_moon // 30.0) + 1)
        chandrashtamam_rasi = ((sr_moon_rasi - 1 + 5) % 12) + 1  # 8th sign from Chandra Rasi -> sign whose 8th is Moon

        segments = scan_civil_day_limb_segments(
            target_date=target_date,
            code_at_dt=lambda dt: evaluate_nakshatra_from_longitude(self._moon_lon_at(dt, location))[0],
            name_for_code=nakshatra_bilingual_name,
        )
        chandra_segments = [
            LimbSegment(
                code=chandrashtamam_nakshatra_code(seg.code),
                name=nakshatra_bilingual_name(chandrashtamam_nakshatra_code(seg.code)),
                starts_at_ist=seg.starts_at_ist,
                ends_at_ist=seg.ends_at_ist,
            )
            for seg in segments
        ]
        return NakshatraDayResult(
            sunrise_nakshatra_code=sr_code,
            segments=segments,
            chandrashtamam_nakshatra_segments=chandra_segments,
            chandrashtamam_rasi_code=chandrashtamam_rasi,
        )
