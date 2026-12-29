"""Component 4: Traditional Lunar Calculation Engine (Phase A Interface)."""

from __future__ import annotations

from abc import ABC, abstractmethod

from .types import AharganaSnapshot, LunarState, PendingVerificationError, SolarState


class LunarEngine(ABC):
    """Computes traditional Vakya sidereal Moon longitude and daily velocity
    exclusively from Vararuci's verified 248 Chandravakya table and Bhujantara.
    """

    @abstractmethod
    def compute_lunar_state(self, ahargana: AharganaSnapshot, solar: SolarState) -> LunarState:
        """Computes Vakya Moon state at the given Ahargana and solar Bhujantara."""


class PendingLunarEngine(LunarEngine):
    """Phase A guard stub — blocks execution until all 248 Vararuci Chandravakyas are verified."""

    def compute_lunar_state(self, ahargana: AharganaSnapshot, solar: SolarState) -> LunarState:
        raise PendingVerificationError(
            component="LunarEngine",
            reason="All 248 Vararuci Chandravakyas (V[n] + V[248-n] = V[248]) are PENDING_VERIFICATION.",
        )
