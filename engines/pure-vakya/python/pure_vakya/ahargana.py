"""Component 2: Ahargana and Epoch Conversion Engine (Phase B1 — VERIFIED).

Implements authentic traditional Tamil Vakyakarana Ahargana calculations using
pure integer & floating-point calendar arithmetic (zero external ephemeris libraries):

Verified Constants (loaded from data/verified/ahargana-constants.v1.json):
  - Kali Yuga Epoch: Friday, 18 February 3102 BCE (Proleptic Julian year -3101)
      -> JDN = 588,466 (588,466 % 7 == 4 -> Friday)
      -> Ardharatrika (00:00 LMT) = JD_LMT 588,465.50
      -> Audayika (06:00 LMT mean sunrise, Vakyakarana default) = JD_LMT 588,465.75
  - Vakyakarana Shodhya (Kalikhanda): 1,600,984 civil days
      -> Katapayadi mnemonic: vededdhajnanatustah
      -> JDN 588,466 + 1,600,984 = JDN 2,189,450 = Friday, 22 May 1282 CE (Julian)
  - Vakyakarana Modular Reduction Divisors (Chapter 1):
      -> 12,372 days (449 anomalistic months)
      ->  3,031 days (110 anomalistic months)
      ->    248 days (  9 anomalistic months)
  - Mean Solar Desantara: 4.0 minutes/degree (1/6 nazhigai/degree) relative to
    configurable prime meridian (default: Ujjain 75 deg 46 min E = 75.7666666667 deg E).
"""

from __future__ import annotations

import json
from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Optional, Tuple

from .data_core import DEFAULT_ENGINE_ROOT
from .types import (
    AharganaSnapshot,
    CalendarSystem,
    EpochConvention,
    ObserverLocation,
    PendingVerificationError,
)

AHARGANA_CONSTANTS_PATH = DEFAULT_ENGINE_ROOT / "data" / "verified" / "ahargana-constants.v1.json"


def _load_verified_ahargana_constants() -> dict:
    with AHARGANA_CONSTANTS_PATH.open("r", encoding="utf-8") as fh:
        payload = json.load(fh)
    if payload.get("verificationStatus") != "VERIFIED":
        raise PendingVerificationError(
            component="AharganaEngine",
            reason="ahargana-constants.v1.json is not marked VERIFIED.",
        )
    return payload["constants"]


_CONSTS = _load_verified_ahargana_constants()

KALI_EPOCH_JDN: int = int(_CONSTS["kaliEpochJdn"]["value"])  # 588,466
KALI_EPOCH_JD_LMT_MIDNIGHT: float = float(_CONSTS["kaliEpochJdLmtMidnight"]["value"])  # 588,465.5
KALI_EPOCH_JD_LMT_SUNRISE: float = float(_CONSTS["kaliEpochJdLmtSunrise"]["value"])  # 588,465.75
VAKYAKARANA_SHODHYADINA: int = int(_CONSTS["vakyakaranaShodhyadina"]["value"])  # 1,600,984
CYCLE_12372_DAYS: int = int(_CONSTS["vakyakaranaDivisors"]["cycle12372Days"])  # 12,372
CYCLE_3031_DAYS: int = int(_CONSTS["vakyakaranaDivisors"]["cycle3031Days"])  # 3,031
CYCLE_248_DAYS: int = int(_CONSTS["vakyakaranaDivisors"]["cycle248Days"])  # 248
DESANTARA_MIN_PER_DEG: float = float(_CONSTS["desantaraMinutesPerDegree"]["value"])  # 4.0
UJJAIN_PRIME_MERIDIAN_DEG: float = float(_CONSTS["referenceMeridians"]["ujjainStandardLonDeg"])  # 75.7666666667


def is_gregorian_leap_year(year: int) -> bool:
    return (year % 4 == 0 and year % 100 != 0) or (year % 400 == 0)


def is_julian_leap_year(year: int) -> bool:
    return year % 4 == 0


def validate_calendar_date(year: int, month: int, day: int, calendar_system: CalendarSystem = "GREGORIAN") -> None:
    if month < 1 or month > 12:
        raise ValueError(f"Invalid month: {month}")
    days_in_month = [31, 29 if (is_gregorian_leap_year(year) if calendar_system == "GREGORIAN" else is_julian_leap_year(year)) else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    if day < 1 or day > days_in_month[month - 1]:
        raise ValueError(f"Invalid {calendar_system} date: {year:04d}-{month:02d}-{day:02d}")


def gregorian_to_jdn(year: int, month: int, day: int) -> int:
    """Exact integer proleptic Gregorian (Y, M, D) -> Julian Day Number at 12:00 UT."""
    validate_calendar_date(year, month, day, "GREGORIAN")
    a = (14 - month) // 12
    yy = year + 4800 - a
    mm = month + 12 * a - 3
    return day + (153 * mm + 2) // 5 + 365 * yy + yy // 4 - yy // 100 + yy // 400 - 32045


def julian_to_jdn(year: int, month: int, day: int) -> int:
    """Exact integer proleptic Julian (Y, M, D) -> Julian Day Number at 12:00 UT.
    Uses astronomical year numbering (1 BCE = 0, 3102 BCE = -3101).
    """
    validate_calendar_date(year, month, day, "JULIAN")
    a = (14 - month) // 12
    yy = year + 4800 - a
    mm = month + 12 * a - 3
    return day + (153 * mm + 2) // 5 + 365 * yy + yy // 4 - 32083


def jdn_to_gregorian(jdn: int) -> Tuple[int, int, int]:
    """Exact inverse of gregorian_to_jdn: JDN -> (year, month, day)."""
    a = jdn + 32044
    b = (4 * a + 3) // 146097
    c = a - (146097 * b) // 4
    d = (4 * c + 3) // 1461
    e = c - (1461 * d) // 4
    m = (5 * e + 2) // 153
    day = e - (153 * m + 2) // 5 + 1
    month = m + 3 - 12 * (m // 10)
    year = 100 * b + d - 4800 + (m // 10)
    return year, month, day


def jdn_to_julian(jdn: int) -> Tuple[int, int, int]:
    """Exact inverse of julian_to_jdn: JDN -> (astronomical_year, month, day)."""
    c = jdn + 32082
    d = (4 * c + 3) // 1461
    e = c - (1461 * d) // 4
    m = (5 * e + 2) // 153
    day = e - (153 * m + 2) // 5 + 1
    month = m + 3 - 12 * (m // 10)
    year = d - 4800 + (m // 10)
    return year, month, day


def historical_to_jdn(year: int, month: int, day: int) -> Tuple[int, CalendarSystem]:
    """Converts a historical civil date using Julian <= 1582-10-04 and Gregorian >= 1582-10-15.
    Rejects the non-existent gap dates 1582-10-05 through 1582-10-14.
    """
    ymd = (year, month, day)
    if (1582, 10, 5) <= ymd <= (1582, 10, 14):
        raise ValueError(f"Non-existent Gregorian reform gap date: {year:04d}-{month:02d}-{day:02d}")
    if ymd <= (1582, 10, 4):
        return julian_to_jdn(year, month, day), "JULIAN"
    return gregorian_to_jdn(year, month, day), "GREGORIAN"


def weekday_index_from_jdn(jdn: int) -> int:
    """Returns Python weekday index (0=Monday, 1=Tuesday, ..., 4=Friday, 5=Saturday, 6=Sunday)."""
    return jdn % 7


def kali_ahargana_int_from_jdn(jdn: int) -> int:
    """Integer completed Kali Yuga civil days at mean sunrise of civil date with Julian Day Number jdn.
    Verifies: JDN 588,466 (18 Feb 3102 BCE Julian) -> 0; JDN 2,189,450 (22 May 1282 CE Julian) -> 1,600,984.
    """
    return jdn - KALI_EPOCH_JDN


def jdn_from_kali_ahargana_int(kali_ahargana_int: int) -> int:
    """Exact inverse of kali_ahargana_int_from_jdn."""
    return kali_ahargana_int + KALI_EPOCH_JDN


@dataclass(frozen=True)
class KhandaDecomposition:
    khanda_int: int
    q1_12372: int
    q2_3031: int
    q3_248: int
    chandravakya_index: int  # 0 on exact 248-day cycle boundary; 1..247 for Vararuci entries #1..#247


def decompose_vakyakarana_khanda(kali_ahargana_int: int) -> KhandaDecomposition:
    """Exact Vakyakarana Ch. 1 Euclidean reduction:
      khanda = kali_ahargana_int - 1,600,984
      khanda = q1 * 12,372 + q2 * 3,031 + q3 * 248 + r3
    where 0 <= r3 <= 247 (0 = exact 248-day cycle boundary; 1..247 = Vararuci 1-based index).
    """
    khanda_int = kali_ahargana_int - VAKYAKARANA_SHODHYADINA
    q1, r1 = divmod(khanda_int, CYCLE_12372_DAYS)
    q2, r2 = divmod(r1, CYCLE_3031_DAYS)
    q3, r3 = divmod(r2, CYCLE_248_DAYS)
    return KhandaDecomposition(
        khanda_int=khanda_int,
        q1_12372=q1,
        q2_3031=q2,
        q3_248=q3,
        chandravakya_index=r3,
    )


def compute_desantara(observer_lon_deg: float, reference_meridian_deg: float = UJJAIN_PRIME_MERIDIAN_DEG) -> Tuple[float, float]:
    """Computes traditional Desantara longitudinal time difference relative to reference meridian.
    Returns (desantara_minutes, desantara_nazhigai).
    Sign convention: positive when observer is EAST of reference meridian (sunrise occurs earlier in UTC/IST).
    """
    if not (-180.0 <= observer_lon_deg <= 180.0):
        raise ValueError(f"Invalid observer longitude: {observer_lon_deg}")
    if not (-180.0 <= reference_meridian_deg <= 180.0):
        raise ValueError(f"Invalid reference meridian longitude: {reference_meridian_deg}")
    delta_deg = observer_lon_deg - reference_meridian_deg
    desantara_minutes = delta_deg * DESANTARA_MIN_PER_DEG
    desantara_nazhigai = desantara_minutes / 24.0
    return desantara_minutes, desantara_nazhigai


def datetime_utc_to_jd_utc(dt_utc: datetime, calendar_system: CalendarSystem = "GREGORIAN") -> float:
    """Converts timezone-aware datetime to continuous Julian Day (UTC) using pure arithmetic."""
    if dt_utc.tzinfo is None:
        raise ValueError("local_dt must be timezone-aware (e.g. Asia/Kolkata UTC+05:30)")
    utc = dt_utc.astimezone(timezone.utc)
    jdn = (
        gregorian_to_jdn(utc.year, utc.month, utc.day)
        if calendar_system == "GREGORIAN"
        else julian_to_jdn(utc.year, utc.month, utc.day)
    )
    day_fraction = (
        utc.hour
        + utc.minute / 60.0
        + utc.second / 3600.0
        + utc.microsecond / 3_600_000_000.0
    ) / 24.0
    return (jdn - 0.5) + day_fraction


def kali_epoch_jd_utc(
    reference_meridian_deg: float = UJJAIN_PRIME_MERIDIAN_DEG,
    epoch_convention: EpochConvention = "AUDAYIKA",
) -> float:
    """Returns exact UTC Julian Day of Kali Yuga Epoch at the specified prime meridian."""
    base_lmt = KALI_EPOCH_JD_LMT_SUNRISE if epoch_convention == "AUDAYIKA" else KALI_EPOCH_JD_LMT_MIDNIGHT
    return base_lmt - (reference_meridian_deg / 360.0)


class AharganaEngine(ABC):
    """Converts civil dates/times in local timezone into Kali Yuga Ahargana,
    Vakyakarana Khanda quotients (12372 / 3031 / 248), and Desantara correction.
    """

    @abstractmethod
    def compute_ahargana(self, local_dt: datetime, location: ObserverLocation) -> AharganaSnapshot:
        """Computes Ahargana and Khanda reduction for the given local timestamp and observer."""


class PendingAharganaEngine(AharganaEngine):
    """Phase A guard stub — preserved for Phase A structural test backwards compatibility."""

    def compute_ahargana(self, local_dt: datetime, location: ObserverLocation) -> AharganaSnapshot:
        raise PendingVerificationError(
            component="AharganaEngine",
            reason="Phase A guard stub active; use VakyakaranaAharganaEngine for Phase B1.",
        )


class VakyakaranaAharganaEngine(AharganaEngine):
    """Phase B1 Verified Pure Traditional Vakyakarana Ahargana & Epoch Conversion Engine."""

    def __init__(
        self,
        reference_meridian_deg: float = UJJAIN_PRIME_MERIDIAN_DEG,
        epoch_convention: EpochConvention = "AUDAYIKA",
        calendar_system: CalendarSystem = "GREGORIAN",
    ) -> None:
        if not (-180.0 <= reference_meridian_deg <= 180.0):
            raise ValueError(f"Invalid reference_meridian_deg: {reference_meridian_deg}")
        self.reference_meridian_deg = reference_meridian_deg
        self.epoch_convention = epoch_convention
        self.calendar_system = calendar_system

    def compute_civil_day_ahargana(
        self,
        year: int,
        month: int,
        day: int,
        location: ObserverLocation,
        calendar_system: Optional[CalendarSystem] = None,
    ) -> Tuple[int, int, KhandaDecomposition, float, float, int]:
        """Computes exact integer JDN, Kali Ahargana, Khanda decomposition, Desantara, and weekday
        for any Gregorian or Julian civil date (including BCE dates using astronomical year numbering).
        """
        cal = calendar_system or self.calendar_system
        jdn = gregorian_to_jdn(year, month, day) if cal == "GREGORIAN" else julian_to_jdn(year, month, day)
        ah_int = kali_ahargana_int_from_jdn(jdn)
        khanda = decompose_vakyakarana_khanda(ah_int)
        des_min, des_naz = compute_desantara(location.longitude, self.reference_meridian_deg)
        wd = weekday_index_from_jdn(jdn)
        return jdn, ah_int, khanda, des_min, des_naz, wd

    def compute_ahargana(self, local_dt: datetime, location: ObserverLocation) -> AharganaSnapshot:
        """Computes both exact integer civil-day Ahargana and continuous fractional Kali Ahargana
        relative to the reference prime meridian epoch, plus Vakyakarana Khanda decomposition and Desantara.
        """
        if local_dt.tzinfo is None:
            raise ValueError("local_dt must include an explicit timezone offset (e.g., Asia/Kolkata +05:30)")

        d = local_dt.date()
        jdn, ah_int, khanda, des_min, des_naz, wd = self.compute_civil_day_ahargana(
            d.year, d.month, d.day, location, self.calendar_system
        )

        utc = local_dt.astimezone(timezone.utc)
        jdn_utc = (
            gregorian_to_jdn(utc.year, utc.month, utc.day)
            if self.calendar_system == "GREGORIAN"
            else julian_to_jdn(utc.year, utc.month, utc.day)
        )
        utc_day_frac = (
            utc.hour
            + utc.minute / 60.0
            + utc.second / 3600.0
            + utc.microsecond / 3_600_000_000.0
        ) / 24.0
        epoch_lmt_frac = 0.25 if self.epoch_convention == "AUDAYIKA" else 0.0
        frac_offset = (utc_day_frac - epoch_lmt_frac) + (self.reference_meridian_deg / 360.0)
        kali_ah_days = (jdn_utc - KALI_EPOCH_JDN) + frac_offset
        khanda_rem_days = (jdn_utc - KALI_EPOCH_JDN - VAKYAKARANA_SHODHYADINA) + frac_offset

        return AharganaSnapshot(
            civil_date=d,
            local_time_iso=local_dt.isoformat(),
            kali_ahargana_days=kali_ah_days,
            khanda_remainder_days=khanda_rem_days,
            q1_12372=khanda.q1_12372,
            q2_3031=khanda.q2_3031,
            q3_248=khanda.q3_248,
            chandravakya_index=khanda.chandravakya_index,
            desantara_minutes=des_min,
            jdn=jdn,
            kali_ahargana_int=ah_int,
            khanda_int=khanda.khanda_int,
            desantara_nazhigai=des_naz,
            weekday_index=wd,
            calendar_system=self.calendar_system,
            epoch_convention=self.epoch_convention,
            reference_meridian_deg=self.reference_meridian_deg,
        )
