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
from .daily_timings import DailyTimingsEngine, PendingDailyTimingsEngine, VakyakaranaDailyTimingsEngine
from .data_core import FileSystemVakyaDataCore, VakyaDataCore
from .karana import KaranaEngine, PendingKaranaEngine, VakyakaranaKaranaEngine, evaluate_karana_from_longitudes
from .lunar import ChandravakyaTable, LunarEngine, PendingLunarEngine, VakyakaranaLunarEngine
from .nakshatra import NakshatraEngine, PendingNakshatraEngine, VakyakaranaNakshatraEngine, evaluate_nakshatra_from_longitude
from .planets import GrahavakyaTable, NinePlanetEngine, PendingNinePlanetEngine, VakyakaranaNinePlanetEngine
from .solar import PendingSolarEngine, SolarEngine, VakyakaranaSolarEngine
from .sunrise_sunset import PendingSunriseSunsetEngine, SunriseSunsetEngine, VakyakaranaSunriseSunsetEngine
from .tamil_calendar import PendingTamilCalendarEngine, TamilCalendarEngine, VakyakaranaTamilCalendarEngine
from .tithi import PendingTithiEngine, TithiEngine, VakyakaranaTithiEngine, evaluate_tithi_from_longitudes
from .types import (
    DailyVakyaPanchangamBundle,
    InstantLimbSnapshot,
    LunarState,
    ObserverLocation,
    PlanetCode,
    SolarState,
)
from .validation import StructuralValidationEngine, ValidationEngine
from .yoga import PendingYogaEngine, VakyakaranaYogaEngine, YogaEngine, evaluate_yoga_from_longitudes

ENGINE_VERSION = "0.1.0-phase-a-architecture"
PHASE_B1_ENGINE_VERSION = "0.2.0-phase-b1-ahargana"
PHASE_B2_ENGINE_VERSION = "0.3.0-phase-b2-solar"
PHASE_B3_ENGINE_VERSION = "0.4.0-phase-b3-lunar-and-limbs"
PHASE_B4_ENGINE_VERSION = "0.5.0-phase-b4-sunrise-tamil-calendar"
PHASE_B5_ENGINE_VERSION = "0.6.0-phase-b5-daily-timings-planets"


def evaluate_instant_limbs(solar: SolarState, lunar: LunarState) -> InstantLimbSnapshot:
    """Computes instantaneous Tithi, Nakshatra, Chandrashtamam, Namayogam, and Karana
    directly from verified Vakya SolarState and LunarState.
    """
    t_code, t_paksha, t_prog = evaluate_tithi_from_longitudes(
        solar.sidereal_longitude_deg, lunar.sidereal_longitude_deg
    )
    n_code, n_pada, n_prog, chandra_nak = evaluate_nakshatra_from_longitude(
        lunar.sidereal_longitude_deg
    )
    y_code, y_prog = evaluate_yoga_from_longitudes(
        solar.sidereal_longitude_deg, lunar.sidereal_longitude_deg
    )
    k_slot, k_code, k_prog = evaluate_karana_from_longitudes(
        solar.sidereal_longitude_deg, lunar.sidereal_longitude_deg
    )
    return InstantLimbSnapshot(
        tithi_code=t_code,
        tithi_paksha=t_paksha,
        tithi_progress_deg=t_prog,
        nakshatra_code=n_code,
        nakshatra_pada=n_pada,
        nakshatra_progress_deg=n_prog,
        chandrashtamam_nakshatra_code=chandra_nak,
        yoga_code=y_code,
        yoga_progress_deg=y_prog,
        karana_slot_index=k_slot,
        karana_code=k_code,
        karana_progress_deg=k_prog,
    )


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

    @classmethod
    def create_phase_b3_default(
        cls,
        data_core: Optional[VakyaDataCore] = None,
        reference_meridian_deg: float = UJJAIN_PRIME_MERIDIAN_DEG,
        chandravakya_table: Optional[ChandravakyaTable] = None,
    ) -> "PureVakyaEngine":
        """Phase B3 orchestrator: wires Ahargana, Solar, Lunar (strictly gated on verified
        248 Chandravakya table in data_core unless a verified table is supplied), and
        Tithi/Nakshatra/Yoga/Karana engines, while keeping Components 9-12 strictly pending.
        """
        core = data_core or FileSystemVakyaDataCore()
        ah_eng = VakyakaranaAharganaEngine(reference_meridian_deg=reference_meridian_deg)
        sol_eng = VakyakaranaSolarEngine(reference_meridian_deg=reference_meridian_deg)
        lun_eng = VakyakaranaLunarEngine(data_core=core, chandravakya_table=chandravakya_table)
        return cls(
            data_core=core,
            ahargana=ah_eng,
            solar=sol_eng,
            lunar=lun_eng,
            tithi=VakyakaranaTithiEngine(ah_eng, sol_eng, lun_eng),
            nakshatra=VakyakaranaNakshatraEngine(ah_eng, sol_eng, lun_eng),
            yoga=VakyakaranaYogaEngine(ah_eng, sol_eng, lun_eng),
            karana=VakyakaranaKaranaEngine(ah_eng, sol_eng, lun_eng),
            planets=PendingNinePlanetEngine(),
            sunrise_sunset=PendingSunriseSunsetEngine(),
            tamil_calendar=PendingTamilCalendarEngine(),
            daily_timings=PendingDailyTimingsEngine(),
            validation=StructuralValidationEngine(core),
        )

    @classmethod
    def create_phase_b4_default(
        cls,
        data_core: Optional[VakyaDataCore] = None,
        reference_meridian_deg: float = UJJAIN_PRIME_MERIDIAN_DEG,
        chandravakya_table: Optional[ChandravakyaTable] = None,
        timezone_offset_minutes: int = 330,
    ) -> "PureVakyaEngine":
        """Phase B4 orchestrator: wires verified Ahargana, Solar, Sunrise/Sunset (Palabha/Carantara),
        Tamil Calendar (Sunset Sankranti Rule), plus Lunar & Limbs (still strictly gated on verified
        248 Vararuci Chandravakya table), while keeping Nine Planets & Daily Timings pending.
        """
        core = data_core or FileSystemVakyaDataCore()
        ah_eng = VakyakaranaAharganaEngine(reference_meridian_deg=reference_meridian_deg)
        sol_eng = VakyakaranaSolarEngine(reference_meridian_deg=reference_meridian_deg)
        lun_eng = VakyakaranaLunarEngine(data_core=core, chandravakya_table=chandravakya_table)
        sr_eng = VakyakaranaSunriseSunsetEngine(
            ahargana=ah_eng,
            solar=sol_eng,
            timezone_offset_minutes=timezone_offset_minutes,
        )
        tc_eng = VakyakaranaTamilCalendarEngine(
            ahargana=ah_eng,
            solar=sol_eng,
            sunrise_sunset_engine=sr_eng,
            timezone_offset_minutes=timezone_offset_minutes,
        )
        return cls(
            data_core=core,
            ahargana=ah_eng,
            solar=sol_eng,
            lunar=lun_eng,
            tithi=VakyakaranaTithiEngine(ah_eng, sol_eng, lun_eng),
            nakshatra=VakyakaranaNakshatraEngine(ah_eng, sol_eng, lun_eng),
            yoga=VakyakaranaYogaEngine(ah_eng, sol_eng, lun_eng),
            karana=VakyakaranaKaranaEngine(ah_eng, sol_eng, lun_eng),
            planets=PendingNinePlanetEngine(),
            sunrise_sunset=sr_eng,
            tamil_calendar=tc_eng,
            daily_timings=PendingDailyTimingsEngine(),
            validation=StructuralValidationEngine(core),
        )

    @classmethod
    def create_phase_b5_default(
        cls,
        data_core: Optional[VakyaDataCore] = None,
        reference_meridian_deg: float = UJJAIN_PRIME_MERIDIAN_DEG,
        chandravakya_table: Optional[ChandravakyaTable] = None,
        star_planet_tables: Optional[dict[PlanetCode, GrahavakyaTable]] = None,
        timezone_offset_minutes: int = 330,
    ) -> "PureVakyaEngine":
        """Phase B5 complete modular orchestrator: wires all 13 Pure Vakya components.
        Verified modules (Ahargana, Solar, Sunrise/Sunset, Tamil Calendar, Daily Timings,
        Sun/Rahu/Ketu) are live; unverified primary tables (248 Vararuci Chandravakyas and
        2,075 Appendix III Grahavakyas) remain strictly gated behind PendingVerificationError.
        """
        core = data_core or FileSystemVakyaDataCore()
        ah_eng = VakyakaranaAharganaEngine(reference_meridian_deg=reference_meridian_deg)
        sol_eng = VakyakaranaSolarEngine(reference_meridian_deg=reference_meridian_deg)
        lun_eng = VakyakaranaLunarEngine(data_core=core, chandravakya_table=chandravakya_table)
        sr_eng = VakyakaranaSunriseSunsetEngine(
            ahargana=ah_eng,
            solar=sol_eng,
            timezone_offset_minutes=timezone_offset_minutes,
        )
        tc_eng = VakyakaranaTamilCalendarEngine(
            ahargana=ah_eng,
            solar=sol_eng,
            sunrise_sunset_engine=sr_eng,
            timezone_offset_minutes=timezone_offset_minutes,
        )
        dt_eng = VakyakaranaDailyTimingsEngine(sunrise_sunset_engine=sr_eng)
        pl_eng = VakyakaranaNinePlanetEngine(
            ahargana=ah_eng,
            solar=sol_eng,
            lunar=lun_eng,
            data_core=core,
            star_planet_tables=star_planet_tables,
        )
        return cls(
            data_core=core,
            ahargana=ah_eng,
            solar=sol_eng,
            lunar=lun_eng,
            tithi=VakyakaranaTithiEngine(ah_eng, sol_eng, lun_eng),
            nakshatra=VakyakaranaNakshatraEngine(ah_eng, sol_eng, lun_eng),
            yoga=VakyakaranaYogaEngine(ah_eng, sol_eng, lun_eng),
            karana=VakyakaranaKaranaEngine(ah_eng, sol_eng, lun_eng),
            planets=pl_eng,
            sunrise_sunset=sr_eng,
            tamil_calendar=tc_eng,
            daily_timings=dt_eng,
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
            engine_version=PHASE_B5_ENGINE_VERSION,
            tamil_calendar=tamil_date,
            sunrise_sunset=sr_ss,
            tithi=tithi,
            nakshatra=nakshatra,
            yoga=yoga,
            karana=karana,
            nine_planets=planets,
            daily_timings=timings,
        )
