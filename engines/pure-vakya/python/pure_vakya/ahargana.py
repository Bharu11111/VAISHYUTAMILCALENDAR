"""Component 2: Ahargana and Epoch Conversion Engine (Phase A Interface)."""

from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import datetime

from .types import AharganaSnapshot, ObserverLocation, PendingVerificationError


class AharganaEngine(ABC):
    """Converts civil dates/times in local timezone into Kali Yuga Ahargana,
    Vakyakarana Khanda quotients (12372 / 3031 / 248), and Desantara correction.
    """

    @abstractmethod
    def compute_ahargana(self, local_dt: datetime, location: ObserverLocation) -> AharganaSnapshot:
        """Computes Ahargana and Khanda reduction for the given local timestamp and observer."""


class PendingAharganaEngine(AharganaEngine):
    """Phase A guard stub — blocks execution until Phase B epoch constants are verified."""

    def compute_ahargana(self, local_dt: datetime, location: ObserverLocation) -> AharganaSnapshot:
        raise PendingVerificationError(
            component="AharganaEngine",
            reason="Kali epoch, Shodhyadina (1600984), and Desantara meridian constants await Phase B verification.",
        )
