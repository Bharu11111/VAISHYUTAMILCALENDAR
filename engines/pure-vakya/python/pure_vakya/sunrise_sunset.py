"""Component 10: Traditional Sunrise and Sunset Engine (Phase A Interface)."""

from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import date

from .types import ObserverLocation, PendingVerificationError, SunriseSunsetResult


class SunriseSunsetEngine(ABC):
    """Computes local Sunrise and Sunset using traditional Vakyakarana rules
    (Palabha, Carantara, Bhujantara, and Desantara) for the observer's coordinates.
    """

    @abstractmethod
    def compute_sunrise_sunset(
        self,
        target_date: date,
        location: ObserverLocation,
    ) -> SunriseSunsetResult:
        """Computes traditional local Sunrise & Sunset timestamps."""


class PendingSunriseSunsetEngine(SunriseSunsetEngine):
    """Phase A guard stub — requires verified Vakyakarana Ch. 1/4 solar & horizon rules."""

    def compute_sunrise_sunset(
        self,
        target_date: date,
        location: ObserverLocation,
    ) -> SunriseSunsetResult:
        raise PendingVerificationError(
            component="SunriseSunsetEngine",
            reason="Traditional Palabha/Carantara sunrise convention & Nithra horizon verification are PENDING_VERIFICATION.",
        )
