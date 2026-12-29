"""Component 9: Nine Planet Calculation Engine (Phase A Interface)."""

from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import datetime

from .types import NinePlanetDayResult, ObserverLocation, PendingVerificationError


class NinePlanetEngine(ABC):
    """Computes pure Vakya sidereal positions for all nine Navagrahas:
    Sun (Suryavakya), Moon (248 Chandravakyas), Kuja/Budha/Guru/Sukra/Sani
    (Vakyakarana Appendix III Grahavakyas: 570/528/231/195/551), and Rahu/Ketu.
    """

    @abstractmethod
    def compute_nine_planets(
        self,
        reference_time_ist: datetime,
        location: ObserverLocation,
    ) -> NinePlanetDayResult:
        """Computes pure Vakya planetary longitudes, Rasis, and Nakshatra Padas for all 9 planets."""


class PendingNinePlanetEngine(NinePlanetEngine):
    """Phase A guard stub — blocks execution until all 2,075 Grahavakyas & Rahu constants are verified."""

    def compute_nine_planets(
        self,
        reference_time_ist: datetime,
        location: ObserverLocation,
    ) -> NinePlanetDayResult:
        raise PendingVerificationError(
            component="NinePlanetEngine",
            reason="Vakyakarana Appendix III Grahavakya tables (570/528/231/195/551) and Ch. 1 Rahu constants are PENDING_VERIFICATION.",
        )
