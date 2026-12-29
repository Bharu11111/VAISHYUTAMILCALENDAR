"""Component 3: Traditional Solar Calculation Engine (Phase A Interface)."""

from __future__ import annotations

from abc import ABC, abstractmethod

from .types import AharganaSnapshot, PendingVerificationError, SolarState


class SolarEngine(ABC):
    """Computes traditional Vakya sidereal Sun longitude, daily motion, and Bhujantara
    exclusively from verified Vakyakarana Chapter 1 Suryavakya tables.
    """

    @abstractmethod
    def compute_solar_state(self, ahargana: AharganaSnapshot) -> SolarState:
        """Computes Vakya Sun state at the given Ahargana."""


class PendingSolarEngine(SolarEngine):
    """Phase A guard stub — blocks execution until Suryavakya tables are independently confirmed."""

    def compute_solar_state(self, ahargana: AharganaSnapshot) -> SolarState:
        raise PendingVerificationError(
            component="SolarEngine",
            reason="Vakyakarana Chapter 1 Suryavakya 12-Rasi, Manda, and Bhujantara tables are PENDING_VERIFICATION.",
        )
