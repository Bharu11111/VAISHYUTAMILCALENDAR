"""Component 11: Tamil Calendar Conversion Engine (Phase A Interface)."""

from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import date

from .types import ObserverLocation, PendingVerificationError, SunriseSunsetResult, TamilCalendarDateResult


class TamilCalendarEngine(ABC):
    """Computes Tamil Samvatsara (60-year cycle), Solar Month (Chithirai..Panguni),
    and Tamil Day (1..32) strictly from Vakya Sankranti and the Tamil Sunset rule.
    """

    @abstractmethod
    def convert_to_tamil_date(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
    ) -> TamilCalendarDateResult:
        """Converts Gregorian date into authoritative traditional Tamil solar date."""


class PendingTamilCalendarEngine(TamilCalendarEngine):
    """Phase A guard stub — requires verified SolarEngine & SunriseSunsetEngine."""

    def convert_to_tamil_date(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
    ) -> TamilCalendarDateResult:
        raise PendingVerificationError(
            component="TamilCalendarEngine",
            reason="Depends on verified Phase B SolarEngine (Suryavakya Sankranti) and SunriseSunsetEngine.",
        )
