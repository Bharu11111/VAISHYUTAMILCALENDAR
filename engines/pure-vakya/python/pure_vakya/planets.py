"""Component 9: Pure Vakya Nine-Planet Calculation Engine (Phase B5).

Implements verified Vakyakarana Chapter 1 planetary computations while strictly gating
all unverified primary lookup tables (zero fabrication, zero Drik / Swiss Ephemeris):

  VERIFIED & OPERATIONAL (3 of 9):
    - Sun (`SU`): Phase B2 First Arya-Siddhanta / Vakyakarana Ch. 1 Solar Engine.
    - Rahu (`RA`): Verified Vakyakarana Ch. 1 formula (`data/verified/planets-vakyakarana-nodes.v1.json`):
        K = kali_ahargana_days - 1,600,066
        K_corr = K - (9 * K) / 169,809
        Rahu_deg = (360 - ((K_corr % 6,792) / 6,792) * 360) % 360
      (Exact effective nodal period = 6,792.36 days = 12 * 566.03 days; matches Tamil Nadu
       Vakya Rahu Peyarchi on 2025-04-26 [Kumbha] and 2026-11-13 [Makara] with zero tuning!)
    - Ketu (`KE`): Exact opposite node `(Rahu + 180) % 360`.

  STRICTLY GATED PENDING PRIMARY TABLES (6 of 9):
    - Moon (`MO`): Requires `vararuci_chandravakya_248` (248 Vararuci Chandravakyas).
    - Mars (`MA`, 570), Mercury (`ME`, 528), Jupiter (`JU`, 231), Venus (`VE`, 195),
      Saturn (`SA`, 551): Require `vakyakarana_grahavakya_nine_planets` (KSRI 1962 Appendix III,
      2,075 Grahavakya entries). Includes verified `GrahavakyaTable` validator & piecewise-linear
      synodic interpolator ready to accept verified Appendix III tables without changing code.
"""

from __future__ import annotations

import json
from abc import ABC, abstractmethod
from datetime import datetime, timezone
from typing import Dict, List, Optional, Sequence, Tuple

from .ahargana import AharganaEngine, VakyakaranaAharganaEngine, kali_epoch_jd_utc
from .data_core import DEFAULT_ENGINE_ROOT, FileSystemVakyaDataCore, VakyaDataCore
from .lunar import LunarEngine, NAKSHATRA_SPAN_DEG, PADA_SPAN_DEG, VakyakaranaLunarEngine
from .solar import (
    SolarEngine,
    UNIX_EPOCH_JD_UTC,
    VakyakaranaSolarEngine,
    normalize_deg,
    signed_angle_diff_deg,
)
from .types import (
    AharganaSnapshot,
    GrahavakyaEntry,
    NinePlanetDayResult,
    ObserverLocation,
    PendingVerificationError,
    PlanetCode,
    PlanetPosition,
    PlanetaryTransitResult,
)

PLANETS_NODES_CONSTANTS_PATH = DEFAULT_ENGINE_ROOT / "data" / "verified" / "planets-vakyakarana-nodes.v1.json"


def _load_verified_node_constants() -> dict:
    with PLANETS_NODES_CONSTANTS_PATH.open("r", encoding="utf-8") as fh:
        payload = json.load(fh)
    if payload.get("verificationStatus") != "VERIFIED":
        raise PendingVerificationError(
            component="NinePlanetEngine",
            reason="planets-vakyakarana-nodes.v1.json is not marked VERIFIED.",
        )
    return payload["constants"]


_NODE_CONSTS = _load_verified_node_constants()

RAHU_SHODHYADINA: int = int(_NODE_CONSTS["rahuShodhyadina"]["value"])  # 1,600,066
RAHU_BASE_CYCLE_DAYS: int = int(_NODE_CONSTS["rahuBaseCycleDays"]["value"])  # 6,792
RAHU_DAYS_PER_RASI: int = int(_NODE_CONSTS["rahuBaseCycleDays"]["daysPerRasi"])  # 566
RAHU_CORR_NUMERATOR: int = int(_NODE_CONSTS["rahuCorrectionRatio"]["numerator"])  # 9
RAHU_CORR_DENOMINATOR: int = int(_NODE_CONSTS["rahuCorrectionRatio"]["denominator"])  # 169,809
RAHU_EFFECTIVE_PERIOD_DAYS: float = (
    RAHU_BASE_CYCLE_DAYS * RAHU_CORR_DENOMINATOR / (RAHU_CORR_DENOMINATOR - RAHU_CORR_NUMERATOR)
)  # 6,792.36 exact
RAHU_DAILY_MOTION_DEG: float = -360.0 / RAHU_EFFECTIVE_PERIOD_DAYS  # -0.05300072434323269 deg/day
KETU_OFFSET_DEG: float = float(_NODE_CONSTS["ketuOffsetDeg"]["value"])  # 180.0

STAR_PLANET_EXPECTED_COUNTS: Dict[PlanetCode, int] = {
    "MA": 570,
    "ME": 528,
    "JU": 231,
    "VE": 195,
    "SA": 551,
}


def longitude_to_rasi_nakshatra_pada(lon_deg: float) -> Tuple[int, int, int]:
    """Converts sidereal longitude [0, 360) to (rasi_code 1..12, nakshatra_code 1..27, pada 1..4)."""
    lon = normalize_deg(lon_deg)
    rasi = min(12, int(lon // 30.0) + 1)
    nak_idx0 = min(26, int(lon // NAKSHATRA_SPAN_DEG))
    nak_progress = lon - nak_idx0 * NAKSHATRA_SPAN_DEG
    pada = min(4, int(nak_progress // PADA_SPAN_DEG) + 1)
    return rasi, nak_idx0 + 1, pada


def compute_vakyakarana_rahu_longitude_deg(kali_ahargana_days: float) -> float:
    """Computes exact Vakyakarana Chapter 1 Mean Rahu sidereal longitude in [0, 360) degrees."""
    k = kali_ahargana_days - float(RAHU_SHODHYADINA)
    k_corr = k - (float(RAHU_CORR_NUMERATOR) * k) / float(RAHU_CORR_DENOMINATOR)
    rem = k_corr % float(RAHU_BASE_CYCLE_DAYS)
    return normalize_deg(360.0 - (rem / float(RAHU_BASE_CYCLE_DAYS)) * 360.0)


def compute_vakyakarana_ketu_longitude_deg(kali_ahargana_days: float) -> float:
    """Computes exact Vakyakarana Chapter 1 Mean Ketu sidereal longitude = (Rahu + 180) mod 360."""
    return normalize_deg(compute_vakyakarana_rahu_longitude_deg(kali_ahargana_days) + KETU_OFFSET_DEG)


def build_planet_position(
    planet_code: PlanetCode,
    sidereal_longitude_deg: float,
    daily_motion_deg: float,
    is_retrograde: bool,
    source_table_id: str,
) -> PlanetPosition:
    lon = normalize_deg(sidereal_longitude_deg)
    rasi, nak, pada = longitude_to_rasi_nakshatra_pada(lon)
    return PlanetPosition(
        planet_code=planet_code,
        sidereal_longitude_deg=lon,
        rasi_code=rasi,
        nakshatra_code=nak,
        nakshatra_pada=pada,
        is_retrograde=is_retrograde,
        source_table_id=source_table_id,
        daily_motion_deg=daily_motion_deg,
    )


class GrahavakyaTable:
    """Validated synodic Grahavakya lookup table for a single star planet (Kuja/Budha/Guru/Sukra/Sani)."""

    def __init__(
        self,
        planet_code: PlanetCode,
        epoch_kali_ahargana: float,
        synodic_cycle_days: float,
        cycle_longitude_advance_deg: float,
        entries: Sequence[GrahavakyaEntry],
        source_label: str = "VERIFIED_GRAHAVAKYA",
        strict_expected_count: bool = True,
    ) -> None:
        if planet_code not in STAR_PLANET_EXPECTED_COUNTS:
            raise ValueError(f"GrahavakyaTable is only for star planets (MA/ME/JU/VE/SA), got {planet_code}")
        expected = STAR_PLANET_EXPECTED_COUNTS[planet_code]
        if strict_expected_count and len(entries) != expected:
            raise ValueError(
                f"{planet_code} Grahavakya table requires exactly {expected} entries, got {len(entries)}"
            )
        if len(entries) < 2:
            raise ValueError("Grahavakya table requires at least 2 entries")
        if synodic_cycle_days <= 0.0:
            raise ValueError("synodic_cycle_days must be positive")

        ordered = sorted(entries, key=lambda e: e.elapsed_days)
        for a, b in zip(ordered, ordered[1:]):
            if b.elapsed_days <= a.elapsed_days:
                raise ValueError(f"Non-increasing elapsed_days in {planet_code} Grahavakya table")

        self.planet_code = planet_code
        self.epoch_kali_ahargana = epoch_kali_ahargana
        self.synodic_cycle_days = synodic_cycle_days
        self.cycle_longitude_advance_deg = cycle_longitude_advance_deg
        self.entries: Tuple[GrahavakyaEntry, ...] = tuple(ordered)
        self.source_label = source_label

    def evaluate(self, kali_ahargana_days: float) -> Tuple[float, float, bool]:
        """Returns (sidereal_longitude_deg, daily_motion_deg, is_retrograde) via piecewise-linear
        interpolation across consecutive synodic Grahavakya checkpoints.
        """
        dt = kali_ahargana_days - self.epoch_kali_ahargana
        cycles = int(dt // self.synodic_cycle_days)
        rem_days = dt - cycles * self.synodic_cycle_days

        # Find bracketing checkpoint pair
        e0 = self.entries[-1]
        e1 = self.entries[0]
        span_days = (e1.elapsed_days + self.synodic_cycle_days) - e0.elapsed_days
        rel_days = rem_days - e0.elapsed_days if rem_days >= e0.elapsed_days else rem_days + self.synodic_cycle_days - e0.elapsed_days

        for idx in range(len(self.entries) - 1):
            a = self.entries[idx]
            b = self.entries[idx + 1]
            if a.elapsed_days <= rem_days <= b.elapsed_days:
                e0, e1 = a, b
                span_days = b.elapsed_days - a.elapsed_days
                rel_days = rem_days - a.elapsed_days
                break

        d_lon = signed_angle_diff_deg(e1.sidereal_longitude_deg, e0.sidereal_longitude_deg)
        daily_speed = d_lon / span_days
        frac = rel_days / span_days
        lon = normalize_deg(cycles * self.cycle_longitude_advance_deg + e0.sidereal_longitude_deg + frac * d_lon)
        is_retro = daily_speed < 0.0 or e0.is_retrograde
        return lon, daily_speed, is_retro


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
    """Phase A guard stub — preserved for Phase A structural compatibility."""

    def compute_nine_planets(
        self,
        reference_time_ist: datetime,
        location: ObserverLocation,
    ) -> NinePlanetDayResult:
        raise PendingVerificationError(
            component="NinePlanetEngine",
            reason="Phase A guard stub active; use VakyakaranaNinePlanetEngine for Phase B5.",
        )


class VakyakaranaNinePlanetEngine(NinePlanetEngine):
    """Phase B5 Pure Vakya Nine-Planet Engine.

    - `compute_verified_planets()` returns all currently verified Vakya planets (`SU`, `RA`, `KE`,
      plus `MO` or star planets ONLY if verified tables are loaded) and lists `pending_planets`.
    - `compute_nine_planets()` strictly requires all 9 planets to be backed by verified tables;
      otherwise it raises `PendingVerificationError` naming the exact missing primary tables.
    """

    def __init__(
        self,
        ahargana: AharganaEngine | None = None,
        solar: SolarEngine | None = None,
        lunar: LunarEngine | None = None,
        data_core: VakyaDataCore | None = None,
        star_planet_tables: Optional[Dict[PlanetCode, GrahavakyaTable]] = None,
    ) -> None:
        self._data_core = data_core or FileSystemVakyaDataCore()
        self.ahargana = ahargana or VakyakaranaAharganaEngine()
        self.solar = solar or VakyakaranaSolarEngine()
        self.lunar = lunar or VakyakaranaLunarEngine(data_core=self._data_core)
        self._star_tables: Dict[PlanetCode, GrahavakyaTable] = dict(star_planet_tables or {})

    def compute_rahu_ketu(self, ahargana: AharganaSnapshot) -> Tuple[PlanetPosition, PlanetPosition]:
        rahu_lon = compute_vakyakarana_rahu_longitude_deg(ahargana.kali_ahargana_days)
        ketu_lon = normalize_deg(rahu_lon + KETU_OFFSET_DEG)
        rahu = build_planet_position(
            planet_code="RA",
            sidereal_longitude_deg=rahu_lon,
            daily_motion_deg=RAHU_DAILY_MOTION_DEG,
            is_retrograde=True,
            source_table_id="vakyakarana_planets_rahu_ketu_ch1",
        )
        ketu = build_planet_position(
            planet_code="KE",
            sidereal_longitude_deg=ketu_lon,
            daily_motion_deg=RAHU_DAILY_MOTION_DEG,
            is_retrograde=True,
            source_table_id="vakyakarana_planets_rahu_ketu_ch1",
        )
        return rahu, ketu

    def find_rahu_transit(
        self,
        approx_ahargana: AharganaSnapshot,
        target_rasi_code: int,
    ) -> PlanetaryTransitResult:
        """Finds exact Vakya Rahu Peyarchi when retrograde Rahu enters `target_rasi_code` (1..12).
        Because Rahu moves retrograde, it enters Rasi `r` by crossing its upper boundary `r * 30 deg`
        (e.g., entering Makara [10] from Kumbha [11] crosses 300.0 deg; entering Kumbha [11] crosses 330.0 deg).
        """
        if not (1 <= target_rasi_code <= 12):
            raise ValueError(f"Invalid target_rasi_code: {target_rasi_code}")
        target_deg = normalize_deg(target_rasi_code * 30.0)
        cur_lon = compute_vakyakarana_rahu_longitude_deg(approx_ahargana.kali_ahargana_days)
        # Retrograde motion: positive (cur_lon - target_deg) means crossing is in the future
        delta_deg = signed_angle_diff_deg(cur_lon, target_deg)
        transit_ah = approx_ahargana.kali_ahargana_days + delta_deg / (-RAHU_DAILY_MOTION_DEG)
        epoch_jd_utc = kali_epoch_jd_utc(
            approx_ahargana.reference_meridian_deg, approx_ahargana.epoch_convention
        )
        transit_jd_utc = epoch_jd_utc + transit_ah
        unix_sec = (transit_jd_utc - UNIX_EPOCH_JD_UTC) * 86400.0
        utc_dt = datetime.fromtimestamp(unix_sec, tz=timezone.utc)
        return PlanetaryTransitResult(
            planet_code="RA",
            target_rasi_code=target_rasi_code,
            target_longitude_deg=target_deg,
            transit_kali_ahargana_days=transit_ah,
            transit_jd_utc=transit_jd_utc,
            transit_utc_iso=utc_dt.isoformat(),
            is_retrograde=True,
        )

    def compute_verified_planets(
        self,
        reference_time_ist: datetime,
        location: ObserverLocation,
    ) -> NinePlanetDayResult:
        """Computes all currently verified Vakya planets (`SU`, `RA`, `KE`, plus `MO` / star planets
        only if verified tables are available) without fabricating pending planets.
        """
        snap = self.ahargana.compute_ahargana(reference_time_ist, location)
        sol = self.solar.compute_solar_state(snap)
        positions: Dict[PlanetCode, PlanetPosition] = {}
        pending: List[PlanetCode] = []

        positions["SU"] = build_planet_position(
            planet_code="SU",
            sidereal_longitude_deg=sol.sidereal_longitude_deg,
            daily_motion_deg=sol.daily_motion_deg,
            is_retrograde=False,
            source_table_id="vakyakarana_solar_arya_ch1",
        )

        try:
            lun = self.lunar.compute_lunar_state(snap, sol)
            positions["MO"] = build_planet_position(
                planet_code="MO",
                sidereal_longitude_deg=lun.sidereal_longitude_deg,
                daily_motion_deg=lun.daily_motion_deg,
                is_retrograde=False,
                source_table_id="vararuci_chandravakya_248",
            )
        except PendingVerificationError:
            pending.append("MO")

        for code in ("MA", "ME", "JU", "VE", "SA"):
            pcode: PlanetCode = code  # type: ignore[assignment]
            tbl = self._star_tables.get(pcode)
            if tbl is not None:
                lon, spd, retro = tbl.evaluate(snap.kali_ahargana_days)
                positions[pcode] = build_planet_position(
                    planet_code=pcode,
                    sidereal_longitude_deg=lon,
                    daily_motion_deg=spd,
                    is_retrograde=retro,
                    source_table_id=tbl.source_label,
                )
            else:
                pending.append(pcode)

        rahu, ketu = self.compute_rahu_ketu(snap)
        positions["RA"] = rahu
        positions["KE"] = ketu

        return NinePlanetDayResult(
            reference_time_ist=reference_time_ist,
            positions=positions,
            pending_planets=tuple(pending),
        )

    def compute_nine_planets(
        self,
        reference_time_ist: datetime,
        location: ObserverLocation,
    ) -> NinePlanetDayResult:
        """Requires all 9 planets to be verified; raises PendingVerificationError if Moon or any
        Appendix III Grahavakya star planet table is still PENDING_VERIFICATION.
        """
        result = self.compute_verified_planets(reference_time_ist, location)
        if result.pending_planets:
            missing = ", ".join(result.pending_planets)
            raise PendingVerificationError(
                component="NinePlanetEngine",
                reason=(
                    f"Complete 9-planet calculation blocked; unverified primary tables for [{missing}]. "
                    "Verified planets SU, RA, KE are available via compute_verified_planets()."
                ),
            )
        return result
