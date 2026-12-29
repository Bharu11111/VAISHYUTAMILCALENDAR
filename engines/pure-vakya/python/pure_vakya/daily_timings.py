"""Component 12: Daily Timings Engine (Phase A Interface)."""

from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import date

from .types import (
    DailyTimingsResult,
    NakshatraDayResult,
    ObserverLocation,
    PendingVerificationError,
    SunriseSunsetResult,
    TithiDayResult,
)


class DailyTimingsEngine(ABC):
    """Computes traditional Tamil daily timings and auxiliary Panchangam attributes:
    Rahu Kalam, Yamagandam (Day & Night), Kuligai, Nalla Neram, Gowri Nalla Neram,
    Amirtha Kalam, Durmuhurtham, Sunrise-split Amritadi Yoga, Nethiram, Jeevan,
    Soolam, Parigaram, and Nokku Naal.
    """

    @abstractmethod
    def compute_daily_timings(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
        tithi: TithiDayResult,
        nakshatra: NakshatraDayResult,
    ) -> DailyTimingsResult:
        """Computes all daily auspicious/inauspicious timing windows and Tamil almanac indicators."""


class PendingDailyTimingsEngine(DailyTimingsEngine):
    """Phase A guard stub — awaits complete 7-weekday verified rules table."""

    def compute_daily_timings(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
        tithi: TithiDayResult,
        nakshatra: NakshatraDayResult,
    ) -> DailyTimingsResult:
        raise PendingVerificationError(
            component="DailyTimingsEngine",
            reason="Complete 7-weekday Tamil daily timings, Amritadi 7x27 matrix, and Amirtha/Durmuhurtham rules are PENDING_VERIFICATION.",
        )
