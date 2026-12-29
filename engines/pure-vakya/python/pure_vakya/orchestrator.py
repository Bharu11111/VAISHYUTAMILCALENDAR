"""Unified PureVakyaEngine Orchestrator wiring all 13 modular components."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from typing import Optional

from .ahargana import (
    AharganaEngine,
    PendingAharganaEngine,
    UJJAIN_PRIME_MERIDIAN_DEG,
    VakyakaranaAharganaEngine,
)
from .daily_timings import DailyTimingsEngine, PendingDailyTimingsEngine
from .data_core import FileSystemVakyaDataCore, VakyaDataCore
from .karana import KaranaEngine, PendingKaranaEngine
from .lunar import LunarEngine, PendingLunarEngine
from .nakshatra import NakshatraEngine, PendingNakshatraEngine
from .planets import NinePlanetEngine, PendingNinePlanetEngine
from .solar import PendingSolarEngine, SolarEngine, VakyakaranaSolarEngine
from .sunrise_sunset import PendingSunriseSunsetEngine, SunriseSunsetEngine
from .tamil_calendar import PendingTamilCalendarEngine, TamilCalendarEngine
from .tithi import PendingTithiEngine, TithiEngine
from .types import DailyVakyaPanchangamBundle, ObserverLocation
from .validation import StructuralValidationEngine, ValidationEngine
from .yoga import PendingYogaEngine, YogaEngine

ENGINE_VERSION = "0.1.0-phase-a-architecture"
PHASE_B1_ENGINE_VERSION = "0.2.0-phase-b1-ahargana"
PHASE_B2_ENGINE_VERSION = "0.3.0-phase-b2-solar"


@dataclass
class PureVakyaEngine:
    """Facade combining all 13 independent Pure Vakya Panchangam modules."""

    data_core: VakyaDataCore
    ahargana: AharganaEngine
    solar: SolarEngine
    lunar: LunarEngine
    tithi: TithiEngine
    nakshatra: NakshatraEngine
    yoga: YogaEngine
    karana: KaranaEngine
    planets: NinePlanetEngine
    sunrise_sunset: SunriseSunsetEngine
    tamil_calendar: TamilCalendarEngine
    daily_timings: DailyTimingsEngine
    validation: ValidationEngine

    @classmethod
    def create_phase_a_default(cls, data_core: Optional[VakyaDataCore] = None) -> "PureVakyaEngine":
        """Phase A all-pending orchestrator (preserved for Phase A structural verification)."""
        core = data_core or FileSystemVakyaDataCore()
        return cls(
            data_core=core,
            ahargana=PendingAharganaEngine(),
            solar=PendingSolarEngine(),
            lunar=PendingLunarEngine(),
            tithi=PendingTithiEngine(),
            nakshatra=PendingNakshatraEngine(),
            yoga=PendingYogaEngine(),
            karana=PendingKaranaEngine(),
            planets=PendingNinePlanetEngine(),
            sunrise_sunset=PendingSunriseSunsetEngine(),
            tamil_calendar=PendingTamilCalendarEngine(),
            daily_timings=PendingDailyTimingsEngine(),
            validation=StructuralValidationEngine(core),
        )

    @classmethod
    def create_phase_b1_default(
        cls,
        data_core: Optional[VakyaDataCore] = None,
        reference_meridian_deg: float = UJJAIN_PRIME_MERIDIAN_DEG,
    ) -> "PureVakyaEngine":
        """Phase B1 orchestrator: wires verified VakyakaranaAharganaEngine while keeping
        all unverified table-dependent engines safely gated behind PendingVerificationError.
        """
        core = data_core or FileSystemVakyaDataCore()
        return cls(
            data_core=core,
            ahargana=VakyakaranaAharganaEngine(reference_meridian_deg=reference_meridian_deg),
            solar=PendingSolarEngine(),
            lunar=PendingLunarEngine(),
            tithi=PendingTithiEngine(),
            nakshatra=PendingNakshatraEngine(),
            yoga=PendingYogaEngine(),
            karana=PendingKaranaEngine(),
            planets=PendingNinePlanetEngine(),
            sunrise_sunset=PendingSunriseSunsetEngine(),
            tamil_calendar=PendingTamilCalendarEngine(),
            daily_timings=PendingDailyTimingsEngine(),
            validation=StructuralValidationEngine(core),
        )

    @classmethod
    def create_phase_b2_default(
        cls,
        data_core: Optional[VakyaDataCore] = None,
        reference_meridian_deg: float = UJJAIN_PRIME_MERIDIAN_DEG,
    ) -> "PureVakyaEngine":
        """Phase B2 orchestrator: wires verified Ahargana + Solar engines while keeping
        Components 4-12 safely gated behind PendingVerificationError.
        """
        core = data_core or FileSystemVakyaDataCore()
        return cls(
            data_core=core,
            ahargana=VakyakaranaAharganaEngine(reference_meridian_deg=reference_meridian_deg),
            solar=VakyakaranaSolarEngine(reference_meridian_deg=reference_meridian_deg),
            lunar=PendingLunarEngine(),
            tithi=PendingTithiEngine(),
            nakshatra=PendingNakshatraEngine(),
            yoga=PendingYogaEngine(),
            karana=PendingKaranaEngine(),
            planets=PendingNinePlanetEngine(),
            sunrise_sunset=PendingSunriseSunsetEngine(),
            tamil_calendar=PendingTamilCalendarEngine(),
            daily_timings=PendingDailyTimingsEngine(),
            validation=StructuralValidationEngine(core),
        )

    def calculate_daily_bundle(
        self,
        target_date: date,
        location: ObserverLocation,
    ) -> DailyVakyaPanchangamBundle:
        """Executes the full 13-component Pure Vakya pipeline.
        Remains gated by PendingVerificationError until all required Vakya tables are verified.
        """
        for table_id in self.data_core.list_table_ids():
            self.data_core.require_verified_table(table_id)

        sr_ss = self.sunrise_sunset.compute_sunrise_sunset(target_date, location)
        tamil_date = self.tamil_calendar.convert_to_tamil_date(target_date, location, sr_ss)
        tithi = self.tithi.compute_day_tithi(target_date, location, sr_ss)
        nakshatra = self.nakshatra.compute_day_nakshatra(target_date, location, sr_ss)
        yoga = self.yoga.compute_day_yoga(target_date, location, sr_ss)
        karana = self.karana.compute_day_karana(target_date, location, sr_ss)
        planets = self.planets.compute_nine_planets(sr_ss.sunrise_ist, location)
        timings = self.daily_timings.compute_daily_timings(
            target_date, location, sr_ss, tithi, nakshatra
        )

        return DailyVakyaPanchangamBundle(
            date_ist=target_date,
            location=location,
            engine_version=PHASE_B2_ENGINE_VERSION,
            tamil_calendar=tamil_date,
            sunrise_sunset=sr_ss,
            tithi=tithi,
            nakshatra=nakshatra,
            yoga=yoga,
            karana=karana,
            nine_planets=planets,
            daily_timings=timings,
        )
