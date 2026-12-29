"""Component 6: Nakshatra Calculation Engine (Phase A Interface)."""

from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import date

from .types import NakshatraDayResult, ObserverLocation, PendingVerificationError, SunriseSunsetResult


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
