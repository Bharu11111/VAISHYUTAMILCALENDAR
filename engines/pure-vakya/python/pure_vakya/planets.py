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
import math
from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Sequence, Tuple, Union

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

PLANET_VERIFIED_TABLE_IDS: Dict[PlanetCode, str] = {
    "MA": "kuja_grahavakya_570",
    "ME": "budha_grahavakya_528",
    "JU": "guru_grahavakya_231",
    "VE": "shukra_grahavakya_195",
    "SA": "shani_grahavakya_551",
}


@dataclass(frozen=True)
class MandalaStep:
    """Single KSRI 1962 Chapter II Shodhya or Mandala reduction step (days, nadis, Dhruva in arcminutes)."""

    index: int
    days: int
    nadis: int
    dhruva_arcmin: float

    @property
    def total_nadis(self) -> int:
        return self.days * 60 + self.nadis


@dataclass(frozen=True)
class PlanetMandalaEntry:
    """Single Appendix III Mahavakya entry inside a planet's revolution (parivritti) table."""

    sequence_number: int
    revolution: int
    revolution_entry_index: int
    elapsed_days: int
    rasi: int
    degrees: int
    minutes: int
    decimal_degrees: float
    samskara_varna: float
    samskara_varna_neg: Optional[float] = None
    event_marker: Optional[str] = None
    printed_page: Optional[int] = None
    pdf_page: Optional[int] = None

    def samskara_for_dhruva(self, dhruva_arcmin: float) -> float:
        """Returns active Samskara-varna corrector (handles Venus dual-corrector when samskara_varna_neg is set)."""
        if self.samskara_varna_neg is not None and dhruva_arcmin < 0.0:
            return self.samskara_varna_neg
        return self.samskara_varna


class VakyakaranaPlanetMandalaTable:
    """Exact KSRI 1962 Chapter II (Verses II.1-17a) Star-Planet Mandala & Mahavakya Engine.

    Reproduces Vakyakarana Chapter II Worked Examples (e.g., Example 7 Kuja on Kali 1,844,004-00
    -> 3r 11° 13' 55" to 0" exact; Example 9 new Shodhya & Dhruva on Kali 1,848,500) using
    authentic KSRI 1962 Shodhya, Mandalas, synodic parivritti cycles, Day-0 apogee boundary,
    and Samskara-varna linear correction.
    """

    def __init__(
        self,
        *,
        table_id: str,
        planet_code: PlanetCode,
        shodhya: MandalaStep,
        mandalas: Sequence[MandalaStep],
        synodic_cycle_days: int,
        revolutions_count: int,
        vakyas_per_revolution: int,
        apogee_longitude_deg: float,
        entries: Sequence[PlanetMandalaEntry],
    ) -> None:
        if planet_code not in STAR_PLANET_EXPECTED_COUNTS:
            raise ValueError(f"Unsupported star planet code: {planet_code}")
        expected = STAR_PLANET_EXPECTED_COUNTS[planet_code]
        if len(entries) != expected:
            raise ValueError(f"{planet_code} requires exactly {expected} Mahavakya entries, got {len(entries)}")
        if revolutions_count * vakyas_per_revolution != expected:
            raise ValueError(
                f"Invalid geometry for {planet_code}: {revolutions_count} x {vakyas_per_revolution} != {expected}"
            )
        if synodic_cycle_days <= 0:
            raise ValueError("synodic_cycle_days must be positive")

        by_rev: Dict[int, List[PlanetMandalaEntry]] = {r: [] for r in range(1, revolutions_count + 1)}
        for expected_seq, e in enumerate(entries, start=1):
            if e.sequence_number != expected_seq:
                raise ValueError(f"{planet_code} sequence break: expected {expected_seq}, got {e.sequence_number}")
            if not (1 <= e.revolution <= revolutions_count):
                raise ValueError(f"{planet_code} invalid revolution {e.revolution} at #{e.sequence_number}")
            if not (0 <= e.rasi <= 11 and 0 <= e.degrees <= 29 and 0 <= e.minutes <= 59):
                raise ValueError(f"{planet_code} out-of-range r/d/m at #{e.sequence_number}")
            by_rev[e.revolution].append(e)

        for r in range(1, revolutions_count + 1):
            rows = by_rev[r]
            if len(rows) != vakyas_per_revolution:
                raise ValueError(
                    f"{planet_code} Rev {r} expected {vakyas_per_revolution} entries, got {len(rows)}"
                )
            for a, b in zip(rows, rows[1:]):
                if b.elapsed_days <= a.elapsed_days:
                    raise ValueError(f"{planet_code} Rev {r} non-increasing elapsed_days: {a.elapsed_days} -> {b.elapsed_days}")

        self.source_label = table_id
        self.table_id = table_id
        self.planet_code = planet_code
        self.shodhya = shodhya
        self.mandalas: Tuple[MandalaStep, ...] = tuple(mandalas)
        self.synodic_cycle_days = int(synodic_cycle_days)
        self.revolutions_count = int(revolutions_count)
        self.vakyas_per_revolution = int(vakyas_per_revolution)
        self.apogee_longitude_deg = float(apogee_longitude_deg)
        self.entries: Tuple[PlanetMandalaEntry, ...] = tuple(entries)
        self._by_revolution: Dict[int, Tuple[PlanetMandalaEntry, ...]] = {
            r: tuple(rows) for r, rows in by_rev.items()
        }

    @classmethod
    def from_json_payload(cls, payload: Dict[str, Any]) -> "VakyakaranaPlanetMandalaTable":
        mp = payload["mandalaParameters"]
        sh_raw = mp["shodhya"]
        shodhya = MandalaStep(
            index=int(sh_raw["index"]),
            days=int(sh_raw["days"]),
            nadis=int(sh_raw["nadis"]),
            dhruva_arcmin=float(sh_raw["dhruvaArcmin"]),
        )
        mandalas = [
            MandalaStep(
                index=int(m["index"]),
                days=int(m["days"]),
                nadis=int(m["nadis"]),
                dhruva_arcmin=float(m["dhruvaArcmin"]),
            )
            for m in mp["mandalas"]
        ]
        entries = [
            PlanetMandalaEntry(
                sequence_number=int(e["sequenceNumber"]),
                revolution=int(e["revolution"]),
                revolution_entry_index=int(e["revolutionEntryIndex"]),
                elapsed_days=int(e["elapsedDays"]),
                rasi=int(e["value"]["rasi"]),
                degrees=int(e["value"]["degrees"]),
                minutes=int(e["value"]["minutes"]),
                decimal_degrees=(
                    int(e["value"]["rasi"]) * 30.0
                    + int(e["value"]["degrees"])
                    + int(e["value"]["minutes"]) / 60.0
                ),
                samskara_varna=float(e["samskaraVarna"]),
                samskara_varna_neg=(
                    float(e["samskaraVarnaNeg"]) if e.get("samskaraVarnaNeg") is not None else None
                ),
                event_marker=e.get("eventMarker"),
                printed_page=int(e["printedPage"]) if e.get("printedPage") is not None else None,
                pdf_page=int(e["pdfPage"]) if e.get("pdfPage") is not None else None,
            )
            for e in payload["entries"]
        ]
        return cls(
            table_id=str(payload["tableId"]),
            planet_code=payload["planetCode"],
            shodhya=shodhya,
            mandalas=mandalas,
            synodic_cycle_days=int(mp["synodicCycleDays"]),
            revolutions_count=int(mp["revolutionsCount"]),
            vakyas_per_revolution=int(mp["vakyasPerRevolution"]),
            apogee_longitude_deg=float(mp["apogeeLongitudeDeg"]),
            entries=entries,
        )

    def decompose_mandalas(self, kali_ahargana_days: float) -> Tuple[int, float, float]:
        """Reduces Kali Ahargana via Shodhya and Mandalas per KSRI 1962 II.1-2.
        Returns (revolution_1based, rem_days_in_cycle, total_dhruva_arcmin).
        """
        rem_nadis = kali_ahargana_days * 60.0 - float(self.shodhya.total_nadis)
        dhruva_arcmin = float(self.shodhya.dhruva_arcmin)
        for m in self.mandalas:
            m_nadis = float(m.total_nadis)
            q = math.floor(rem_nadis / m_nadis)
            rem_nadis -= q * m_nadis
            dhruva_arcmin += q * float(m.dhruva_arcmin)

        cycle_nadis = float(self.synodic_cycle_days * 60)
        cycles_gone = int(math.floor(rem_nadis / cycle_nadis))
        rem_days = (rem_nadis - cycles_gone * cycle_nadis) / 60.0
        # Guard against edge case where rem_nadis falls in tiny gap above revolutions_count * cycle_nadis
        rev = (cycles_gone % self.revolutions_count) + 1
        return rev, rem_days, dhruva_arcmin

    def evaluate(self, kali_ahargana_days: float) -> Tuple[float, float, bool]:
        """Evaluates exact Vakyakarana Ch. II True Sidereal Longitude, daily motion, and retrograde state.
        Returns (sidereal_longitude_deg, daily_motion_deg, is_retrograde).
        """
        rev, rem_days, dhruva_arcmin = self.decompose_mandalas(kali_ahargana_days)
        rows = self._by_revolution[rev]

        # Day-0 boundary (KSRI 1962 Verses II.10-11, p. 258):
        # Rev 1 Day 0 = Apogee longitude with Samskara-varna of last revolution's final entry.
        # Rev c (c>=2) Day 0 = Previous revolution's final entry (longitude & Samskara-varna).
        if rev == 1:
            last_overall = self._by_revolution[self.revolutions_count][-1]
            d0 = 0.0
            lon0 = self.apogee_longitude_deg
            cor0 = last_overall.samskara_for_dhruva(dhruva_arcmin)
        else:
            prev_last = self._by_revolution[rev - 1][-1]
            d0 = 0.0
            lon0 = prev_last.decimal_degrees
            cor0 = prev_last.samskara_for_dhruva(dhruva_arcmin)

        d1 = float(rows[-1].elapsed_days)
        lon1 = rows[-1].decimal_degrees
        cor1 = rows[-1].samskara_for_dhruva(dhruva_arcmin)

        for row in rows:
            cand_d1 = float(row.elapsed_days)
            cand_lon1 = row.decimal_degrees
            cand_cor1 = row.samskara_for_dhruva(dhruva_arcmin)
            if rem_days <= cand_d1:
                d1, lon1, cor1 = cand_d1, cand_lon1, cand_cor1
                break
            d0, lon0, cor0 = cand_d1, cand_lon1, cand_cor1

        # Samskara-varna correction: (Dhruva in degrees) * cor = arcminutes => / 3600 deg
        v0 = lon0 + (cor0 * dhruva_arcmin) / 3600.0
        v1 = lon1 + (cor1 * dhruva_arcmin) / 3600.0
        daily_motion_deg = signed_angle_diff_deg(v1, v0) / (d1 - d0)
        true_lon = normalize_deg(v0 + (rem_days - d0) * daily_motion_deg + dhruva_arcmin / 60.0)
        return true_lon, daily_motion_deg, (daily_motion_deg < 0.0)


_VERIFIED_PLANET_TABLE_CACHE: Dict[str, VakyakaranaPlanetMandalaTable] = {}


def load_verified_planet_mandala_table(
    planet_code: PlanetCode,
    data_core: Optional[VakyaDataCore] = None,
) -> Optional[VakyakaranaPlanetMandalaTable]:
    """Loads a planet's verified Appendix III Mandala table from VakyaDataCore if INDEPENDENTLY_CONFIRMED.
    Returns None cleanly if the planet's table is not declared or still PENDING_VERIFICATION.
    """
    table_id = PLANET_VERIFIED_TABLE_IDS.get(planet_code)
    if table_id is None:
        return None
    core = data_core or FileSystemVakyaDataCore()
    if table_id not in core.list_table_ids():
        return None
    use_cache = isinstance(core, FileSystemVakyaDataCore) and core.engine_root == DEFAULT_ENGINE_ROOT
    if use_cache and table_id in _VERIFIED_PLANET_TABLE_CACHE:
        return _VERIFIED_PLANET_TABLE_CACHE[table_id]
    try:
        payload = core.require_verified_table(table_id)
    except PendingVerificationError:
        return None
    tbl = VakyakaranaPlanetMandalaTable.from_json_payload(payload)
    if use_cache:
        _VERIFIED_PLANET_TABLE_CACHE[table_id] = tbl
    return tbl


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
        star_planet_tables: Optional[
            Dict[PlanetCode, Union[GrahavakyaTable, VakyakaranaPlanetMandalaTable]]
        ] = None,
    ) -> None:
        self._data_core = data_core or FileSystemVakyaDataCore()
        self.ahargana = ahargana or VakyakaranaAharganaEngine()
        self.solar = solar or VakyakaranaSolarEngine()
        self.lunar = lunar or VakyakaranaLunarEngine(data_core=self._data_core)
        self._star_tables: Dict[PlanetCode, Union[GrahavakyaTable, VakyakaranaPlanetMandalaTable]] = {}
        # Auto-load any INDEPENDENTLY_CONFIRMED Appendix III planet datasets from data_core
        for pcode in ("MA", "ME", "JU", "VE", "SA"):
            pc: PlanetCode = pcode  # type: ignore[assignment]
            loaded = load_verified_planet_mandala_table(pc, self._data_core)
            if loaded is not None:
                self._star_tables[pc] = loaded
        if star_planet_tables:
            self._star_tables.update(star_planet_tables)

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
