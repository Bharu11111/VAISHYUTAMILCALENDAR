"""Component 8: Karana Calculation Engine (Phase A Interface)."""

from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import date

from .types import KaranaDayResult, ObserverLocation, PendingVerificationError, SunriseSunsetResult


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
