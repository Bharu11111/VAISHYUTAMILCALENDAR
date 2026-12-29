"""Component 5: Tithi Calculation Engine (Phase B3).

Implements universal classical Tithi evaluation (`(Moon - Sun) mod 360 / 12 deg`)
and full civil-day (00:00:00 IST - 23:59:59 IST) 50-step bisection boundary scanning
over verified Vakya Solar and Lunar engines.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import date, datetime, timedelta, timezone
from typing import Callable, List, Literal, Tuple

from .ahargana import AharganaEngine
from .lunar import LunarEngine
from .solar import SolarEngine, normalize_deg
from .types import (
    BilingualText,
    LimbSegment,
    ObserverLocation,
    PendingVerificationError,
    SunriseSunsetResult,
    TithiDayResult,
)

IST = timezone(timedelta(hours=5, minutes=30))
TITHI_SPAN_DEG = 12.0

TITHI_NAMES: Tuple[Tuple[str, str], ...] = (
    ("Prathama", "பிரதமை"),
    ("Dwitiya", "துவிதியை"),
    ("Tritiya", "திருதியை"),
    ("Chaturthi", "சதுர்த்தி"),
    ("Panchami", "பஞ்சமி"),
    ("Shashthi", "சஷ்டி"),
    ("Saptami", "சப்தமி"),
    ("Ashtami", "அஷ்டமி"),
    ("Navami", "நவமி"),
    ("Dashami", "தசமி"),
    ("Ekadashi", "ஏகாதசி"),
    ("Dwadashi", "துவாதசி"),
    ("Trayodashi", "திரயோதசி"),
    ("Chaturdashi", "சதுர்தசி"),
    ("Pournami", "பௌர்ணமி"),
    ("Prathama", "பிரதமை"),
    ("Dwitiya", "துவிதியை"),
    ("Tritiya", "திருதியை"),
    ("Chaturthi", "சதுர்த்தி"),
    ("Panchami", "பஞ்சமி"),
    ("Shashthi", "சஷ்டி"),
    ("Saptami", "சப்தமி"),
    ("Ashtami", "அஷ்டமி"),
    ("Navami", "நவமி"),
    ("Dashami", "தசமி"),
    ("Ekadashi", "ஏகாதசி"),
    ("Dwadashi", "துவாதசி"),
    ("Trayodashi", "திரயோதசி"),
    ("Chaturdashi", "சதுர்தசி"),
    ("Amavasai", "அமாவாசை"),
)


def tithi_bilingual_name(tithi_code: int) -> BilingualText:
    if not (1 <= tithi_code <= 30):
        raise ValueError(f"Invalid tithi_code: {tithi_code}")
    en, ta = TITHI_NAMES[tithi_code - 1]
    return BilingualText(ta=ta, en=en)


def evaluate_tithi_from_longitudes(
    sun_lon_deg: float,
    moon_lon_deg: float,
) -> Tuple[int, Literal["SHUKLA", "KRISHNA"], float]:
    """Returns (tithi_code [1..30], paksha ['SHUKLA'|'KRISHNA'], progress_deg [0..12))."""
    elong = normalize_deg(moon_lon_deg - sun_lon_deg)
    idx0 = int(elong // TITHI_SPAN_DEG)
    if idx0 >= 30:
        idx0 = 29
    code = idx0 + 1
    paksha: Literal["SHUKLA", "KRISHNA"] = "SHUKLA" if code <= 15 else "KRISHNA"
    progress = elong - idx0 * TITHI_SPAN_DEG
    return code, paksha, progress


def scan_civil_day_limb_segments(
    target_date: date,
    code_at_dt: Callable[[datetime], int],
    name_for_code: Callable[[int], BilingualText],
    sample_minutes: int = 30,
) -> List[LimbSegment]:
    """Scans the full IST civil day [00:00:00 IST, 24:00:00 IST] and solves every transition
    via 40-step pure bisection (sub-millisecond precision), ensuring pre-sunrise transitions
    are never dropped.
    """
    day_start = datetime(target_date.year, target_date.month, target_date.day, 0, 0, 0, tzinfo=IST)
    day_end = day_start + timedelta(days=1)
    step = timedelta(minutes=sample_minutes)

    t_prev = day_start
    c_prev = code_at_dt(t_prev)
    transitions: List[Tuple[datetime, int]] = []

    t_cur = t_prev + step
    while t_cur <= day_end:
        c_cur = code_at_dt(t_cur)
        if c_cur != c_prev:
            lo = t_prev
            hi = t_cur
            c_lo = c_prev
            for _ in range(40):
                mid = lo + (hi - lo) / 2
                if code_at_dt(mid) == c_lo:
                    lo = mid
                else:
                    hi = mid
            transitions.append((hi, c_cur))
            c_prev = c_cur
        t_prev = t_cur
        t_cur = t_cur + step

    segments: List[LimbSegment] = []
    start_code = code_at_dt(day_start)
    seg_start: datetime | None = None
    cur_code = start_code
    for t_end, next_code in transitions:
        segments.append(
            LimbSegment(
                code=cur_code,
                name=name_for_code(cur_code),
                starts_at_ist=seg_start,
                ends_at_ist=t_end,
            )
        )
        seg_start = t_end
        cur_code = next_code

    segments.append(
        LimbSegment(
            code=cur_code,
            name=name_for_code(cur_code),
            starts_at_ist=seg_start,
            ends_at_ist=None,
        )
    )
    return segments


class TithiEngine(ABC):
    """Computes full civil-day (00:00-23:59 IST) Tithi segments and Sunrise Tithi
    from pure Vakya (Moon - Sun) / 12 deg elongation.
    """

    @abstractmethod
    def compute_day_tithi(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
    ) -> TithiDayResult:
        """Computes all Tithi transitions across the full civil day."""


class PendingTithiEngine(TithiEngine):
    """Phase A guard stub — requires verified SolarEngine and LunarEngine."""

    def compute_day_tithi(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
    ) -> TithiDayResult:
        raise PendingVerificationError(
            component="TithiEngine",
            reason="Depends on verified Phase B SolarEngine and LunarEngine.",
        )


class VakyakaranaTithiEngine(TithiEngine):
    """Phase B3 Pure Vakya Tithi Engine (strictly gated by underlying LunarEngine)."""

    def __init__(
        self,
        ahargana: AharganaEngine,
        solar: SolarEngine,
        lunar: LunarEngine,
    ) -> None:
        self.ahargana = ahargana
        self.solar = solar
        self.lunar = lunar

    def _eval_at(self, dt_ist: datetime, location: ObserverLocation) -> Tuple[int, Literal["SHUKLA", "KRISHNA"], float]:
        snap = self.ahargana.compute_ahargana(dt_ist, location)
        sol = self.solar.compute_solar_state(snap)
        lun = self.lunar.compute_lunar_state(snap, sol)
        return evaluate_tithi_from_longitudes(sol.sidereal_longitude_deg, lun.sidereal_longitude_deg)

    def compute_day_tithi(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
    ) -> TithiDayResult:
        sr_code, sr_paksha, _ = self._eval_at(sunrise_sunset.sunrise_ist, location)
        segments = scan_civil_day_limb_segments(
            target_date=target_date,
            code_at_dt=lambda dt: self._eval_at(dt, location)[0],
            name_for_code=tithi_bilingual_name,
        )
        return TithiDayResult(
            sunrise_tithi_code=sr_code,
            paksha=sr_paksha,
            segments=segments,
        )
