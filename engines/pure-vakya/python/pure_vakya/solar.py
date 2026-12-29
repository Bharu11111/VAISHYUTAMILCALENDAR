"""Component 3: Traditional Solar Calculation Engine (Phase B2 — VERIFIED).

Implements traditional First Arya-Siddhanta (Aryabhatiya, 499 CE) & Vakyakarana
Chapter 1 (1282 CE) solar calculations using verified pure-arithmetic constants
from `data/verified/solar-arya-vakyakarana.v1.json` (zero Drik / Swiss Ephemeris):

  - Mahayuga civil days        : 1,577,917,500
  - Mahayuga solar revolutions : 4,320,000
  - Sidereal solar year        : 365d 15n 31v 15p = 365.25868055555555... days
  - Solar apogee (Mandocca)    : 78.0 deg (2s 18 deg 00 min)
  - Solar Manda epicycle       : 13.5 deg (13 deg 30 min out of 360 deg)
  - Mandaphala                 : arcsin((13.5 / 360.0) * sin(mean_lon - 78.0))
  - True sidereal Sun          : (mean_lon - mandaphala) mod 360
  - Bhujantara                 : -4.0 * mandaphala_deg (minutes) = -10.0 * mandaphala_deg (vinazhigai)

Note: The verbatim KSRI 1962 Sanskrit Katapayadi Suryavakya verse table remains
explicitly tracked as PENDING_VERIFICATION in `data/pending/suryavakya.pending.json`.
"""

from __future__ import annotations

import json
import math
from abc import ABC, abstractmethod
from datetime import datetime, timezone
from typing import List, Tuple

from .ahargana import (
    UJJAIN_PRIME_MERIDIAN_DEG,
    kali_epoch_jd_utc,
)
from .data_core import DEFAULT_ENGINE_ROOT
from .types import (
    AharganaSnapshot,
    EpochConvention,
    PendingVerificationError,
    RasiSolarDuration,
    SolarSankrantiResult,
    SolarState,
)

SOLAR_CONSTANTS_PATH = DEFAULT_ENGINE_ROOT / "data" / "verified" / "solar-arya-vakyakarana.v1.json"
UNIX_EPOCH_JD_UTC = 2440587.5

TAMIL_SOLAR_MONTH_NAMES: Tuple[Tuple[str, str], ...] = (
    ("Chithirai", "சித்திரை"),
    ("Vaikasi", "வைகாசி"),
    ("Aani", "ஆனி"),
    ("Aadi", "ஆடி"),
    ("Avani", "ஆவணி"),
    ("Purattasi", "புரட்டாசி"),
    ("Aippasi", "ஐப்பசி"),
    ("Karthigai", "கார்த்திகை"),
    ("Margazhi", "மார்கழி"),
    ("Thai", "தை"),
    ("Maasi", "மாசி"),
    ("Panguni", "பங்குனி"),
)


def _load_verified_solar_constants() -> dict:
    with SOLAR_CONSTANTS_PATH.open("r", encoding="utf-8") as fh:
        payload = json.load(fh)
    if payload.get("verificationStatus") != "VERIFIED":
        raise PendingVerificationError(
            component="SolarEngine",
            reason="solar-arya-vakyakarana.v1.json is not marked VERIFIED.",
        )
    return payload["constants"]


_SOLAR_CONSTS = _load_verified_solar_constants()

MAHAYUGA_CIVIL_DAYS: int = int(_SOLAR_CONSTS["mahayugaCivilDays"]["value"])  # 1,577,917,500
MAHAYUGA_SOLAR_REVOLUTIONS: int = int(_SOLAR_CONSTS["mahayugaSolarRevolutions"]["value"])  # 4,320,000
SIDEREAL_SOLAR_YEAR_DAYS: float = MAHAYUGA_CIVIL_DAYS / MAHAYUGA_SOLAR_REVOLUTIONS  # 365.25868055555555
MEAN_SOLAR_DAILY_MOTION_DEG: float = 360.0 / SIDEREAL_SOLAR_YEAR_DAYS  # 0.9856028593696665 deg/day
SOLAR_APOGEE_DEG: float = float(_SOLAR_CONSTS["solarApogeeDeg"]["value"])  # 78.0
SOLAR_MANDA_EPICYCLE_DEG: float = float(_SOLAR_CONSTS["solarMandaEpicycleDeg"]["value"])  # 13.5
SOLAR_EPICYCLE_RATIO: float = SOLAR_MANDA_EPICYCLE_DEG / 360.0  # 0.0375
BHUJANTARA_MIN_PER_DEG: float = float(_SOLAR_CONSTS["bhujantaraFactorMinutesPerDeg"]["value"])  # -4.0


def normalize_deg(angle_deg: float) -> float:
    return angle_deg % 360.0


def signed_angle_diff_deg(a_deg: float, b_deg: float) -> float:
    """Signed minimal difference (a - b) wrapped to [-180, +180)."""
    return ((a_deg - b_deg + 180.0) % 360.0) - 180.0


def compute_mean_solar_longitude_deg(kali_ahargana_days: float) -> float:
    """Computes traditional sidereal Mean Sun longitude in [0, 360) degrees."""
    return normalize_deg(kali_ahargana_days * MEAN_SOLAR_DAILY_MOTION_DEG)


def compute_solar_mandaphala_deg(mean_lon_deg: float) -> Tuple[float, float]:
    """Computes (manda_anomaly_deg, mandaphala_deg) using Arya-Siddhanta / Vakyakarana
    solar apogee (78 deg) and Manda epicycle (13.5 deg / 360 deg).
    """
    anomaly_deg = normalize_deg(mean_lon_deg - SOLAR_APOGEE_DEG)
    mandaphala_deg = math.degrees(math.asin(SOLAR_EPICYCLE_RATIO * math.sin(math.radians(anomaly_deg))))
    return anomaly_deg, mandaphala_deg


def compute_solar_bhujantara(mandaphala_deg: float) -> Tuple[float, float, float]:
    """Returns (bhujantara_minutes, bhujantara_vinazhigai, bhujantara_days).
    Positive when True Sun is ahead of Mean Sun (Mesha..Mithuna); negative in Karkata..Kanya.
    """
    bhuj_min = BHUJANTARA_MIN_PER_DEG * mandaphala_deg
    bhuj_vin = bhuj_min * 2.5  # 1 min = 2.5 vinazhigai (since 1 vinazhigai = 24 seconds)
    bhuj_days = bhuj_min / 1440.0
    return bhuj_min, bhuj_vin, bhuj_days


def compute_true_solar_state_from_ahargana_days(kali_ahargana_days: float) -> SolarState:
    """Computes complete Vakya SolarState (True Sun longitude, analytical Gati, Rasi & Bhujantara)."""
    mean_lon = compute_mean_solar_longitude_deg(kali_ahargana_days)
    anomaly_deg, mandaphala_deg = compute_solar_mandaphala_deg(mean_lon)
    true_lon = normalize_deg(mean_lon - mandaphala_deg)

    anom_rad = math.radians(anomaly_deg)
    sin_a = math.sin(anom_rad)
    cos_a = math.cos(anom_rad)
    denom = math.sqrt(max(1e-15, 1.0 - (SOLAR_EPICYCLE_RATIO * sin_a) ** 2))
    daily_motion_deg = MEAN_SOLAR_DAILY_MOTION_DEG * (1.0 - (SOLAR_EPICYCLE_RATIO * cos_a) / denom)

    rasi_code = int(true_lon // 30.0) + 1
    if rasi_code > 12:
        rasi_code = 12
    rasi_progress_deg = true_lon - (rasi_code - 1) * 30.0
    bhuj_min, bhuj_vin, bhuj_days = compute_solar_bhujantara(mandaphala_deg)

    return SolarState(
        sidereal_longitude_deg=true_lon,
        daily_motion_deg=daily_motion_deg,
        rasi_code=rasi_code,
        bhujantara_minutes=bhuj_min,
        mean_longitude_deg=mean_lon,
        manda_anomaly_deg=anomaly_deg,
        mandaphala_deg=mandaphala_deg,
        bhujantara_vinazhigai=bhuj_vin,
        bhujantara_days=bhuj_days,
        rasi_progress_deg=rasi_progress_deg,
    )


def _solve_true_sun_crossing_ahargana(approx_ahargana_days: float, target_lon_deg: float) -> float:
    """Finds exact Kali Ahargana day when True Vakya Sun crosses target_lon_deg via 60-step bisection."""
    lo = approx_ahargana_days - 5.0
    hi = approx_ahargana_days + 5.0
    target = normalize_deg(target_lon_deg)

    # Confirm bracket straddles crossing
    e_lo = signed_angle_diff_deg(compute_true_solar_state_from_ahargana_days(lo).sidereal_longitude_deg, target)
    e_hi = signed_angle_diff_deg(compute_true_solar_state_from_ahargana_days(hi).sidereal_longitude_deg, target)
    if not (e_lo <= 0.0 <= e_hi):
        # Shift center using linear speed estimate if approx is slightly off
        cur = compute_true_solar_state_from_ahargana_days(approx_ahargana_days).sidereal_longitude_deg
        shift_days = -signed_angle_diff_deg(cur, target) / MEAN_SOLAR_DAILY_MOTION_DEG
        center = approx_ahargana_days + shift_days
        lo, hi = center - 5.0, center + 5.0

    for _ in range(60):
        mid = 0.5 * (lo + hi)
        err = signed_angle_diff_deg(compute_true_solar_state_from_ahargana_days(mid).sidereal_longitude_deg, target)
        if err < 0.0:
            lo = mid
        else:
            hi = mid
    return 0.5 * (lo + hi)


def compute_twelve_rasi_solar_durations() -> List[RasiSolarDuration]:
    """Computes exact durations of all 12 sidereal solar months (Mesha/Chithirai .. Meena/Panguni)
    from the verified First Arya-Siddhanta / Vakyakarana Ch. 1 solar parameters.
    Exact sum equals SIDEREAL_SOLAR_YEAR_DAYS (365d 15n 31v 15p).
    """
    sankrantis: List[float] = [
        _solve_true_sun_crossing_ahargana((k * 30.0) / MEAN_SOLAR_DAILY_MOTION_DEG, k * 30.0)
        for k in range(12)
    ]
    sankrantis.append(sankrantis[0] + SIDEREAL_SOLAR_YEAR_DAYS)

    durations: List[RasiSolarDuration] = []
    for idx in range(12):
        dur = sankrantis[idx + 1] - sankrantis[idx]
        d = int(dur)
        rem_n = (dur - d) * 60.0
        n = int(rem_n)
        v = int(round((rem_n - n) * 60.0))
        if v == 60:
            v = 0
            n += 1
        if n == 60:
            n = 0
            d += 1

        entry_state = compute_true_solar_state_from_ahargana_days(sankrantis[idx])
        en_name, ta_name = TAMIL_SOLAR_MONTH_NAMES[idx]
        durations.append(
            RasiSolarDuration(
                rasi_code=idx + 1,
                tamil_month_en=en_name,
                tamil_month_ta=ta_name,
                duration_days=dur,
                days=d,
                nazhigai=n,
                vinazhigai=v,
                entry_bhujantara_vinazhigai=entry_state.bhujantara_vinazhigai,
            )
        )
    return durations


class SolarEngine(ABC):
    """Computes traditional Vakya sidereal Sun longitude, daily motion, Bhujantara,
    12 Rasi solar durations, and exact solar Sankranti moments.
    """

    @abstractmethod
    def compute_solar_state(self, ahargana: AharganaSnapshot) -> SolarState:
        """Computes Vakya Sun state at the given Ahargana."""


class PendingSolarEngine(SolarEngine):
    """Phase A guard stub — preserved for Phase A structural compatibility."""

    def compute_solar_state(self, ahargana: AharganaSnapshot) -> SolarState:
        raise PendingVerificationError(
            component="SolarEngine",
            reason="Phase A guard stub active; use VakyakaranaSolarEngine for Phase B2.",
        )


class VakyakaranaSolarEngine(SolarEngine):
    """Phase B2 Verified Traditional First Arya-Siddhanta / Vakyakarana Ch. 1 Solar Engine."""

    def __init__(
        self,
        reference_meridian_deg: float = UJJAIN_PRIME_MERIDIAN_DEG,
        epoch_convention: EpochConvention = "AUDAYIKA",
    ) -> None:
        self.reference_meridian_deg = reference_meridian_deg
        self.epoch_convention = epoch_convention

    def compute_solar_state(self, ahargana: AharganaSnapshot) -> SolarState:
        return compute_true_solar_state_from_ahargana_days(ahargana.kali_ahargana_days)

    def get_twelve_rasi_durations(self) -> List[RasiSolarDuration]:
        return compute_twelve_rasi_solar_durations()

    def find_sankranti(
        self,
        approx_ahargana: AharganaSnapshot,
        target_rasi_code: int,
    ) -> SolarSankrantiResult:
        """Finds exact Vakya Sankranti when True Sun enters target_rasi_code (1=Mesha .. 12=Meena)."""
        if not (1 <= target_rasi_code <= 12):
            raise ValueError(f"Invalid target_rasi_code: {target_rasi_code}")
        target_deg = (target_rasi_code - 1) * 30.0
        sank_ah = _solve_true_sun_crossing_ahargana(approx_ahargana.kali_ahargana_days, target_deg)
        epoch_jd_utc = kali_epoch_jd_utc(
            approx_ahargana.reference_meridian_deg, approx_ahargana.epoch_convention
        )
        sank_jd_utc = epoch_jd_utc + sank_ah
        unix_sec = (sank_jd_utc - UNIX_EPOCH_JD_UTC) * 86400.0
        utc_dt = datetime.fromtimestamp(unix_sec, tz=timezone.utc)
        return SolarSankrantiResult(
            rasi_code=target_rasi_code,
            target_longitude_deg=target_deg,
            sankranti_kali_ahargana_days=sank_ah,
            sankranti_jd_utc=sank_jd_utc,
            sankranti_utc_iso=utc_dt.isoformat(),
        )
