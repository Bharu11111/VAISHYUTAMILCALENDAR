"""Component 7: Yoga (Namayogam) Calculation Engine (Phase B3).

Implements classical 27-Namayogam evaluation (`(Sun + Moon) mod 360 / (360/27)`)
and full civil-day (00:00:00 - 23:59:59 IST) boundary scanning over verified
Vakya Solar and Lunar engines.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import date, datetime
from typing import Tuple

from .ahargana import AharganaEngine
from .lunar import LunarEngine, NAKSHATRA_SPAN_DEG
from .solar import SolarEngine, normalize_deg
from .tithi import scan_civil_day_limb_segments
from .types import (
    BilingualText,
    ObserverLocation,
    PendingVerificationError,
    SunriseSunsetResult,
    YogaDayResult,
)

YOGA_SPAN_DEG = NAKSHATRA_SPAN_DEG  # 13d 20m

YOGA_NAMES: Tuple[Tuple[str, str], ...] = (
    ("Vishkambham", "விஷ்கம்பம்"),
    ("Preethi", "பிரீதி"),
    ("Ayushman", "ஆயுஷ்மான்"),
    ("Sowbhagyam", "சௌபாக்கியம்"),
    ("Sobhanam", "சோபனம்"),
    ("Athigandam", "அதிகண்டம்"),
    ("Sukarmam", "சுகர்மம்"),
    ("Dhrithi", "திருதி"),
    ("Soolam", "சூலம்"),
    ("Gandam", "கண்டம்"),
    ("Viruthi", "விருத்தி"),
    ("Dhruvam", "துருவம்"),
    ("Vyagatham", "வியாகாதம்"),
    ("Harshanam", "ஹர்ஷணம்"),
    ("Vajram", "வஜ்ரம்"),
    ("Siddhi", "சித்தி"),
    ("Vyathipatham", "வியதீபாதம்"),
    ("Variyan", "வரியான்"),
    ("Parigam", "பரிகம்"),
    ("Sivam", "சிவம்"),
    ("Siddham", "சித்தம்"),
    ("Sadhyam", "சாத்தியம்"),
    ("Subham", "சுபம்"),
    ("Subram", "சுப்ரம்"),
    ("Brahmam", "பிரம்மம்"),
    ("Indram", "இந்திரம்"),
    ("Vaidhrithi", "வைதிருதி"),
)


def yoga_bilingual_name(yoga_code: int) -> BilingualText:
    if not (1 <= yoga_code <= 27):
        raise ValueError(f"Invalid yoga_code: {yoga_code}")
    en, ta = YOGA_NAMES[yoga_code - 1]
    return BilingualText(ta=ta, en=en)


def evaluate_yoga_from_longitudes(sun_lon_deg: float, moon_lon_deg: float) -> Tuple[int, float]:
    """Returns (yoga_code [1..27], progress_deg [0..13.333))."""
    combined = normalize_deg(sun_lon_deg + moon_lon_deg)
    idx0 = int(combined // YOGA_SPAN_DEG)
    if idx0 >= 27:
        idx0 = 26
    return idx0 + 1, combined - idx0 * YOGA_SPAN_DEG


class YogaEngine(ABC):
    """Computes full civil-day (00:00-23:59 IST) Namayogam segments from pure Vakya
    (Sun + Moon) / 13d 20m following verified traditional Tamil Vakya rules.
    """

    @abstractmethod
    def compute_day_yoga(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
    ) -> YogaDayResult:
        """Computes all Namayogam transitions across the full civil day."""


class PendingYogaEngine(YogaEngine):
    """Phase A guard stub — requires verified SolarEngine, LunarEngine & Ch. 1 Yoga rule."""

    def compute_day_yoga(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
    ) -> YogaDayResult:
        raise PendingVerificationError(
            component="YogaEngine",
            reason="Depends on verified Phase B SolarEngine, LunarEngine, and empirical confirmation of Tamil Vakya Yoga convention.",
        )


class VakyakaranaYogaEngine(YogaEngine):
    """Phase B3 Pure Vakya Namayogam Engine."""

    def __init__(
        self,
        ahargana: AharganaEngine,
        solar: SolarEngine,
        lunar: LunarEngine,
    ) -> None:
        self.ahargana = ahargana
        self.solar = solar
        self.lunar = lunar

    def _yoga_at(self, dt_ist: datetime, location: ObserverLocation) -> int:
        snap = self.ahargana.compute_ahargana(dt_ist, location)
        sol = self.solar.compute_solar_state(snap)
        lun = self.lunar.compute_lunar_state(snap, sol)
        return evaluate_yoga_from_longitudes(sol.sidereal_longitude_deg, lun.sidereal_longitude_deg)[0]

    def compute_day_yoga(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
    ) -> YogaDayResult:
        sr_code = self._yoga_at(sunrise_sunset.sunrise_ist, location)
        segments = scan_civil_day_limb_segments(
            target_date=target_date,
            code_at_dt=lambda dt: self._yoga_at(dt, location),
            name_for_code=yoga_bilingual_name,
        )
        return YogaDayResult(
            sunrise_yoga_code=sr_code,
            segments=segments,
        )
