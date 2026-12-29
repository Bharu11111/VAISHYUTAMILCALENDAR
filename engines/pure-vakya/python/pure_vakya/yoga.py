"""Component 7: Yoga (Namayogam) Calculation Engine (Phase A Interface)."""

from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import date

from .types import ObserverLocation, PendingVerificationError, SunriseSunsetResult, YogaDayResult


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
