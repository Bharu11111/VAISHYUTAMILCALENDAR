"""Component 5: Tithi Calculation Engine (Phase A Interface)."""

from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import date

from .types import ObserverLocation, PendingVerificationError, SunriseSunsetResult, TithiDayResult


class TithiEngine(ABC):
    """Computes full civil-day (00:00-23:59 IST) Tithi segments and Sunrise Tithi
    from pure Vakya (Moon - Sun) / 12 deg elongation.
    """

    @abstractmethod
    def compute_day_tithi(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
    ) -> TithiDayResult:
        """Computes all Tithi transitions across the full civil day."""


class PendingTithiEngine(TithiEngine):
    """Phase A guard stub — requires verified SolarEngine and LunarEngine."""

    def compute_day_tithi(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
    ) -> TithiDayResult:
        raise PendingVerificationError(
            component="TithiEngine",
            reason="Depends on verified Phase B SolarEngine and LunarEngine.",
        )
