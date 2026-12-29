"""Component 8: Karana Calculation Engine (Phase B3).

Implements universal classical 60-half-tithi Karana mapping (7 Chara/movable + 4 Sthira/fixed)
and full civil-day (00:00:00 - 23:59:59 IST) boundary scanning so pre-sunrise Karana transitions
are never dropped.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import date, datetime
from typing import Tuple

from .ahargana import AharganaEngine
from .lunar import LunarEngine
from .solar import SolarEngine, normalize_deg
from .tithi import scan_civil_day_limb_segments
from .types import (
    BilingualText,
    KaranaDayResult,
    ObserverLocation,
    PendingVerificationError,
    SunriseSunsetResult,
)

KARANA_SPAN_DEG = 6.0

# 1..7 Movable (Chara), 8..11 Fixed (Sthira)
KARANA_NAMES: Tuple[Tuple[str, str], ...] = (
    ("Bava", "பவம்"),          # 1
    ("Balava", "பாலவம்"),      # 2
    ("Kaulava", "கௌலவம்"),     # 3
    ("Taitula", "தைதுலம்"),    # 4
    ("Garija", "கரசை"),        # 5
    ("Vanija", "வணிசை"),       # 6
    ("Vishti", "பத்திரை"),     # 7
    ("Shakuni", "சகுனி"),      # 8 (slot 57: Krishna Chaturdashi 2nd half)
    ("Chatushpada", "சதுஷ்பாதம்"),  # 9 (slot 58: Amavasai 1st half)
    ("Naga", "நாகவம்"),        # 10 (slot 59: Amavasai 2nd half)
    ("Kimstughna", "கிம்ஸ்துக்னம்"),  # 11 (slot 0: Shukla Prathama 1st half)
)


def karana_bilingual_name(karana_code: int) -> BilingualText:
    if not (1 <= karana_code <= 11):
        raise ValueError(f"Invalid karana_code: {karana_code}")
    en, ta = KARANA_NAMES[karana_code - 1]
    return BilingualText(ta=ta, en=en)


def karana_code_from_slot(slot_index: int) -> int:
    """Maps half-tithi slot index [0..59] to canonical Karana code [1..11]."""
    if not (0 <= slot_index <= 59):
        raise ValueError(f"Invalid Karana slot_index: {slot_index}")
    if slot_index == 0:
        return 11  # Kimstughna
    if slot_index == 57:
        return 8   # Shakuni
    if slot_index == 58:
        return 9   # Chatushpada
    if slot_index == 59:
        return 10  # Naga
    return ((slot_index - 1) % 7) + 1


def evaluate_karana_from_longitudes(sun_lon_deg: float, moon_lon_deg: float) -> Tuple[int, int, float]:
    """Returns (slot_index [0..59], karana_code [1..11], progress_deg [0..6))."""
    elong = normalize_deg(moon_lon_deg - sun_lon_deg)
    slot = int(elong // KARANA_SPAN_DEG)
    if slot >= 60:
        slot = 59
    return slot, karana_code_from_slot(slot), elong - slot * KARANA_SPAN_DEG


class KaranaEngine(ABC):
    """Computes ALL civil-day (00:00-23:59 IST) Karana half-tithi (6 deg) transitions,
    including pre-sunrise Karanas so no transition is dropped.
    """

    @abstractmethod
    def compute_day_karana(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
    ) -> KaranaDayResult:
        """Computes all 2-3 Karana transitions across the full civil day."""


class PendingKaranaEngine(KaranaEngine):
    """Phase A guard stub — requires verified SolarEngine & LunarEngine."""

    def compute_day_karana(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
    ) -> KaranaDayResult:
        raise PendingVerificationError(
            component="KaranaEngine",
            reason="Depends on verified Phase B SolarEngine and LunarEngine.",
        )


class VakyakaranaKaranaEngine(KaranaEngine):
    """Phase B3 Pure Vakya Karana Engine (full civil-day 00:00-23:59 IST scanning)."""

    def __init__(
        self,
        ahargana: AharganaEngine,
        solar: SolarEngine,
        lunar: LunarEngine,
    ) -> None:
        self.ahargana = ahargana
        self.solar = solar
        self.lunar = lunar

    def _karana_at(self, dt_ist: datetime, location: ObserverLocation) -> int:
        snap = self.ahargana.compute_ahargana(dt_ist, location)
        sol = self.solar.compute_solar_state(snap)
        lun = self.lunar.compute_lunar_state(snap, sol)
        return evaluate_karana_from_longitudes(sol.sidereal_longitude_deg, lun.sidereal_longitude_deg)[1]

    def compute_day_karana(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
    ) -> KaranaDayResult:
        sr_code = self._karana_at(sunrise_sunset.sunrise_ist, location)
        segments = scan_civil_day_limb_segments(
            target_date=target_date,
            code_at_dt=lambda dt: self._karana_at(dt, location),
            name_for_code=karana_bilingual_name,
        )
        return KaranaDayResult(
            sunrise_karana_code=sr_code,
            segments=segments,
        )
