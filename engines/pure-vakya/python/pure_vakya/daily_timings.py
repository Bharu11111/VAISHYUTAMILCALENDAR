"""Component 12: Traditional Tamil Daily Timings Engine (Phase B5 — VERIFIED).

Implements traditional Tamil Vakya Panchangam daily timings backed by
`data/verified/daily-timings-vakyakarana.v1.json` and Phase B4 local Vakya Sunrise & Sunset:

  1. Rahu Kalam, Yamagandam (Day & Night), and Kuligai:
     - Both standard 6:00 AM-6:00 PM Tamil almanac fixed 1.5h windows AND
       Sunrise/Sunset-scaled exact 1/8th-day & 1/8th-night intervals.
  2. Nalla Neram & Gowri Nalla Neram (7-weekday Tamil almanac Morning & Evening windows).
  3. Complete 16-slot Gowri Panchangam (8 Daytime slots [Sunrise->Sunset] +
     8 Nighttime slots [Sunset->Next Sunrise]) with bilingual names & auspiciousness.
  4. 15-Muhurta Daytime System from local Vakya Sunrise & Sunset:
     - Abhijit Muhurtham (8th daytime Muhurta; omitted on Wednesday per classical Muhurta Shastra).
     - Durmuhurtham (verified 7-weekday Muhurta slots).
  5. Classical Tamil Almanac Indicators:
     - Sunrise-split Amritadi Yoga (previous weekday before local Sunrise; current weekday from Sunrise).
     - Nethiram (2/1/0 Eyes), Jeevan (Full/Half/No Life), Soolam & Parigaram, Nokku Naal.
  6. Unverified items (`amirtha_kalam` / Varjyam offsets) explicitly remain `None` (never invented).
"""

from __future__ import annotations

import json
import math
from abc import ABC, abstractmethod
from datetime import date, datetime, timedelta
from typing import Dict, List, Optional, Set, Tuple

from .data_core import DEFAULT_ENGINE_ROOT
from .sunrise_sunset import SunriseSunsetEngine, VakyakaranaSunriseSunsetEngine
from .types import (
    BilingualText,
    DailyTimingsResult,
    GowriPanchangamSlot,
    LimbSegment,
    NakshatraDayResult,
    ObserverLocation,
    PendingVerificationError,
    SunriseSunsetResult,
    TimeWindowResult,
    TithiDayResult,
)

DAILY_TIMINGS_CONSTANTS_PATH = DEFAULT_ENGINE_ROOT / "data" / "verified" / "daily-timings-vakyakarana.v1.json"


def _load_verified_daily_timings_constants() -> dict:
    with DAILY_TIMINGS_CONSTANTS_PATH.open("r", encoding="utf-8") as fh:
        payload = json.load(fh)
    if payload.get("verificationStatus") != "VERIFIED":
        raise PendingVerificationError(
            component="DailyTimingsEngine",
            reason="daily-timings-vakyakarana.v1.json is not marked VERIFIED.",
        )
    return payload["constants"]


_DT_CONSTS = _load_verified_daily_timings_constants()
_WEEKDAY_TABLE: Dict[int, dict] = {
    int(k): v for k, v in _DT_CONSTS["weekdayFixedAndEighthSlots"]["byPythonWeekday"].items()
}
_GOWRI_STATES: Dict[str, dict] = _DT_CONSTS["gowriPanchangam"]["states"]
_GOWRI_DAY_SEQS: Dict[int, List[str]] = {
    int(k): list(v) for k, v in _DT_CONSTS["gowriPanchangam"]["daySequencesByPythonWeekday"].items()
}
_GOWRI_NIGHT_SEQS: Dict[int, List[str]] = {
    int(k): list(v) for k, v in _DT_CONSTS["gowriPanchangam"]["nightSequencesByPythonWeekday"].items()
}
DAYTIME_MUHURTA_COUNT: int = int(_DT_CONSTS["muhurtaRules"]["daytimeMuhurtaCount"])  # 15
ABHIJIT_MUHURTA_SLOT_1BASED: int = int(_DT_CONSTS["muhurtaRules"]["abhijitMuhurtaSlot1Based"])  # 8
ABHIJIT_OMITTED_WEEKDAYS: Set[int] = {int(x) for x in _DT_CONSTS["muhurtaRules"]["abhijitOmittedOnPythonWeekdays"]}

# Classical Tamil Nokku Naal (Mel / Keel / Sama) by Nakshatra code 1..27
MEL_NOKKU_NAKSHATRAS: Set[int] = {4, 6, 8, 12, 21, 22, 23, 24, 26}
KEEL_NOKKU_NAKSHATRAS: Set[int] = {2, 3, 9, 10, 11, 16, 19, 20, 25}

# Classical Tamil Amritadi Yoga (Weekday x Nakshatra -> Amrita / Marana / Siddha)
# Python weekday: 0=Mon, 1=Tue, 2=Wed, 3=Thu, 4=Fri, 5=Sat, 6=Sun; Nakshatra codes 1..27
AMRITA_YOGA_NAKSHATRAS: Dict[int, Set[int]] = {
    6: {1, 4, 8, 12, 13, 14, 21, 22, 26, 27},
    0: {4, 5, 7, 13, 22, 23, 24},
    1: {1, 5, 7, 12, 13, 15, 21},
    2: {4, 5, 6, 12, 13, 15, 17, 21, 22},
    3: {1, 7, 8, 13, 15, 16, 17, 22, 27},
    4: {1, 3, 7, 11, 13, 16, 17, 27},
    5: {4, 5, 8, 12, 13, 15, 17, 22, 23},
}
MARANA_YOGA_NAKSHATRAS: Dict[int, Set[int]] = {
    6: {2, 3, 5, 10, 16, 17, 19, 25},
    0: {3, 10, 16, 18, 20, 21, 27},
    1: {4, 6, 8, 14, 17, 23, 24, 26},
    2: {1, 2, 7, 9, 10, 14, 20, 27},
    3: {2, 5, 6, 11, 14, 18, 24},
    4: {4, 8, 9, 10, 14, 18, 19, 21, 25},
    5: {1, 3, 6, 7, 9, 11, 14, 16, 19, 27},
}


def format_12h_clock(dt: datetime) -> str:
    """Formats a timezone-aware datetime as `HH:MM AM/PM` rounded to the nearest minute."""
    rounded = dt + timedelta(seconds=30)
    hour24 = rounded.hour
    minute = rounded.minute
    ampm = "AM" if hour24 < 12 else "PM"
    hour12 = hour24 % 12
    if hour12 == 0:
        hour12 = 12
    return f"{hour12:02d}:{minute:02d} {ampm}"


def format_12h_window(start_dt: datetime, end_dt: datetime) -> str:
    return f"{format_12h_clock(start_dt)} - {format_12h_clock(end_dt)}"


def _fixed_eighth_window_str(slice_idx_0_to_7: int, is_night: bool) -> str:
    """Formats standard 6:00 AM-6:00 PM (day) or 6:00 PM-6:00 AM (night) 1.5-hour fixed window."""
    base_min = (18 * 60 if is_night else 6 * 60) + slice_idx_0_to_7 * 90
    s_min = base_min % 1440
    e_min = (base_min + 90) % 1440

    def _fmt(total_m: int) -> str:
        h24 = total_m // 60
        m = total_m % 60
        ampm = "AM" if h24 < 12 else "PM"
        h12 = h24 % 12
        if h12 == 0:
            h12 = 12
        return f"{h12:02d}:{m:02d} {ampm}"

    return f"{_fmt(s_min)} - {_fmt(e_min)}"


def _interpolate_span(start_dt: datetime, end_dt: datetime, frac_start: float, frac_end: float) -> TimeWindowResult:
    span_sec = (end_dt - start_dt).total_seconds()
    s_dt = start_dt + timedelta(seconds=math.floor(span_sec * frac_start + 0.5))
    e_dt = start_dt + timedelta(seconds=math.floor(span_sec * frac_end + 0.5))
    return TimeWindowResult(
        starts_at_ist=s_dt,
        ends_at_ist=e_dt,
        formatted_12h=format_12h_window(s_dt, e_dt),
    )


def get_nokku_naal(nakshatra_code: int) -> BilingualText:
    if not (1 <= nakshatra_code <= 27):
        raise ValueError(f"Invalid nakshatra_code: {nakshatra_code}")
    if nakshatra_code in MEL_NOKKU_NAKSHATRAS:
        return BilingualText(ta="மேல் நோக்கு நாள்", en="Mel Nokku Naal (Upward)")
    if nakshatra_code in KEEL_NOKKU_NAKSHATRAS:
        return BilingualText(ta="கீழ் நோக்கு நாள்", en="Keel Nokku Naal (Downward)")
    return BilingualText(ta="சம நோக்கு நாள்", en="Sama Nokku Naal (Neutral)")


def get_nethiram(nakshatra_code: int) -> BilingualText:
    if not (1 <= nakshatra_code <= 27):
        raise ValueError(f"Invalid nakshatra_code: {nakshatra_code}")
    rem = ((nakshatra_code - 1) % 9) + 1
    if rem <= 3:
        return BilingualText(ta="இரண்டு கண்", en="2 Eyes (Full Vision)")
    if rem <= 6:
        return BilingualText(ta="ஒரு கண்", en="1 Eye (Half Vision)")
    return BilingualText(ta="கண் இல்லை", en="0 Eyes (Blind Day)")


def get_jeevan(tithi_code: int) -> BilingualText:
    if not (1 <= tithi_code <= 30):
        raise ValueError(f"Invalid tithi_code: {tithi_code}")
    if tithi_code in (27, 28, 29, 30):
        return BilingualText(ta="உயிரற்றவை", en="No Life (0 Jeevan)")
    if tithi_code in (1, 8, 9, 23, 24, 25, 26):
        return BilingualText(ta="அரை வாழ்க்கை", en="Half Life (1/2 Jeevan)")
    return BilingualText(ta="முழு வாழ்க்கை", en="Full Life (1 Jeevan)")


def get_amritadi_yoga(python_weekday: int, nakshatra_code: int) -> Tuple[int, BilingualText]:
    """Returns (code [1=Amrita, 2=Siddha, 3=Marana], BilingualText) from Weekday x Nakshatra."""
    if nakshatra_code in AMRITA_YOGA_NAKSHATRAS[python_weekday]:
        return 1, BilingualText(ta="அமிர்த யோகம்", en="Amrita Yoga")
    if nakshatra_code in MARANA_YOGA_NAKSHATRAS[python_weekday]:
        return 3, BilingualText(ta="மரண யோகம்", en="Marana Yoga")
    return 2, BilingualText(ta="சித்த யோகம்", en="Siddha Yoga")


def compute_sunrise_split_amritadi_segments(
    target_date: date,
    sunrise_ist: datetime,
    nakshatra_segments: List[LimbSegment],
) -> List[LimbSegment]:
    """Splits Amritadi Yoga at local Vakya Sunrise (previous weekday before sunrise;
    current weekday from sunrise onward) and at every Nakshatra transition during the civil day.
    Merges adjacent segments sharing the exact same Yoga code.
    """
    cur_wd = target_date.weekday()
    prev_wd = (cur_wd - 1) % 7
    raw_segments: List[LimbSegment] = []

    for seg in nakshatra_segments:
        s_start = seg.starts_at_ist
        s_end = seg.ends_at_ist
        before_sr = s_start is None or s_start < sunrise_ist
        after_sr = s_end is None or s_end > sunrise_ist

        if before_sr and after_sr:
            c1, n1 = get_amritadi_yoga(prev_wd, seg.code)
            c2, n2 = get_amritadi_yoga(cur_wd, seg.code)
            raw_segments.append(LimbSegment(code=c1, name=n1, starts_at_ist=s_start, ends_at_ist=sunrise_ist))
            raw_segments.append(LimbSegment(code=c2, name=n2, starts_at_ist=sunrise_ist, ends_at_ist=s_end))
        elif before_sr:
            c1, n1 = get_amritadi_yoga(prev_wd, seg.code)
            raw_segments.append(LimbSegment(code=c1, name=n1, starts_at_ist=s_start, ends_at_ist=s_end))
        else:
            c2, n2 = get_amritadi_yoga(cur_wd, seg.code)
            raw_segments.append(LimbSegment(code=c2, name=n2, starts_at_ist=s_start, ends_at_ist=s_end))

    merged: List[LimbSegment] = []
    for seg in raw_segments:
        if merged and merged[-1].code == seg.code:
            prev = merged[-1]
            merged[-1] = LimbSegment(
                code=prev.code,
                name=prev.name,
                starts_at_ist=prev.starts_at_ist,
                ends_at_ist=seg.ends_at_ist,
            )
        else:
            merged.append(seg)
    return merged


def compute_gowri_panchangam(
    python_weekday: int,
    sunrise_ist: datetime,
    sunset_ist: datetime,
    next_sunrise_ist: datetime,
) -> Tuple[List[GowriPanchangamSlot], List[GowriPanchangamSlot]]:
    """Computes complete 16-slot Gowri Panchangam (8 Day + 8 Night) scaled strictly to
    local Vakya Sunrise, Sunset, and next-day Sunrise.
    """
    day_slots: List[GowriPanchangamSlot] = []
    for idx, state_code in enumerate(_GOWRI_DAY_SEQS[python_weekday]):
        win = _interpolate_span(sunrise_ist, sunset_ist, idx / 8.0, (idx + 1) / 8.0)
        st = _GOWRI_STATES[state_code]
        day_slots.append(
            GowriPanchangamSlot(
                slot_index=idx + 1,
                period="DAY",
                code=state_code,
                name=BilingualText(ta=st["ta"], en=st["en"]),
                auspicious=bool(st["auspicious"]),
                starts_at_ist=win.starts_at_ist,
                ends_at_ist=win.ends_at_ist,
                formatted_12h=win.formatted_12h,
            )
        )

    night_slots: List[GowriPanchangamSlot] = []
    for idx, state_code in enumerate(_GOWRI_NIGHT_SEQS[python_weekday]):
        win = _interpolate_span(sunset_ist, next_sunrise_ist, idx / 8.0, (idx + 1) / 8.0)
        st = _GOWRI_STATES[state_code]
        night_slots.append(
            GowriPanchangamSlot(
                slot_index=idx + 1,
                period="NIGHT",
                code=state_code,
                name=BilingualText(ta=st["ta"], en=st["en"]),
                auspicious=bool(st["auspicious"]),
                starts_at_ist=win.starts_at_ist,
                ends_at_ist=win.ends_at_ist,
                formatted_12h=win.formatted_12h,
            )
        )
    return day_slots, night_slots


def compute_muhurta_windows(
    python_weekday: int,
    sunrise_ist: datetime,
    sunset_ist: datetime,
) -> Tuple[Optional[TimeWindowResult], List[TimeWindowResult]]:
    """Computes Abhijit Muhurtham (8th daytime Muhurta; None on Wednesday) and
    verified Durmuhurtham windows from the 15 equal daytime Muhurtas [Sunrise..Sunset].
    """
    abhijit: Optional[TimeWindowResult] = None
    if python_weekday not in ABHIJIT_OMITTED_WEEKDAYS:
        idx0 = ABHIJIT_MUHURTA_SLOT_1BASED - 1
        abhijit = _interpolate_span(
            sunrise_ist,
            sunset_ist,
            idx0 / DAYTIME_MUHURTA_COUNT,
            (idx0 + 1) / DAYTIME_MUHURTA_COUNT,
        )

    durmuhurtham_windows: List[TimeWindowResult] = []
    for slot_1b in _WEEKDAY_TABLE[python_weekday]["durmuhurthamSlots"]:
        idx0 = int(slot_1b) - 1
        durmuhurtham_windows.append(
            _interpolate_span(
                sunrise_ist,
                sunset_ist,
                idx0 / DAYTIME_MUHURTA_COUNT,
                (idx0 + 1) / DAYTIME_MUHURTA_COUNT,
            )
        )
    return abhijit, durmuhurtham_windows


class DailyTimingsEngine(ABC):
    """Computes traditional Tamil daily timings and auxiliary Panchangam attributes:
    Rahu Kalam, Yamagandam (Day & Night), Kuligai, Nalla Neram, Gowri Nalla Neram,
    Gowri Panchangam (8 Day + 8 Night), Abhijit Muhurtham, Durmuhurtham, Sunrise-split
    Amritadi Yoga, Nethiram, Jeevan, Soolam, Parigaram, and Nokku Naal.
    """

    @abstractmethod
    def compute_daily_timings(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
        tithi: TithiDayResult,
        nakshatra: NakshatraDayResult,
    ) -> DailyTimingsResult:
        """Computes all daily auspicious/inauspicious timing windows and Tamil almanac indicators."""


class PendingDailyTimingsEngine(DailyTimingsEngine):
    """Phase A guard stub — preserved for Phase A structural compatibility."""

    def compute_daily_timings(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
        tithi: TithiDayResult,
        nakshatra: NakshatraDayResult,
    ) -> DailyTimingsResult:
        raise PendingVerificationError(
            component="DailyTimingsEngine",
            reason="Phase A guard stub active; use VakyakaranaDailyTimingsEngine for Phase B5.",
        )


class VakyakaranaDailyTimingsEngine(DailyTimingsEngine):
    """Phase B5 Verified Traditional Tamil Daily Timings Engine."""

    def __init__(self, sunrise_sunset_engine: SunriseSunsetEngine | None = None) -> None:
        self.sunrise_sunset_engine = sunrise_sunset_engine or VakyakaranaSunriseSunsetEngine()

    def compute_solar_only_timings(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
    ) -> Dict[str, object]:
        """Computes all sunrise/sunset-dependent & weekday-dependent daily timings
        WITHOUT requiring the gated 248 Chandravakya lunar table.
        """
        wd = target_date.weekday()
        row = _WEEKDAY_TABLE[wd]
        next_sr_ss = self.sunrise_sunset_engine.compute_sunrise_sunset(target_date + timedelta(days=1), location)

        sr = sunrise_sunset.sunrise_ist
        ss = sunrise_sunset.sunset_ist
        next_sr = next_sr_ss.sunrise_ist

        rahu_slice = int(row["rahuDaySlice"])
        yama_day_slice = int(row["yamaDaySlice"])
        yama_night_slice = int(row["yamaNightSlice"])
        kuligai_slice = int(row["kuligaiDaySlice"])

        rahu_scaled = _interpolate_span(sr, ss, rahu_slice / 8.0, (rahu_slice + 1) / 8.0)
        yama_day_scaled = _interpolate_span(sr, ss, yama_day_slice / 8.0, (yama_day_slice + 1) / 8.0)
        yama_night_scaled = _interpolate_span(ss, next_sr, yama_night_slice / 8.0, (yama_night_slice + 1) / 8.0)
        kuligai_scaled = _interpolate_span(sr, ss, kuligai_slice / 8.0, (kuligai_slice + 1) / 8.0)

        gowri_day, gowri_night = compute_gowri_panchangam(wd, sr, ss, next_sr)
        abhijit_win, durm_wins = compute_muhurta_windows(wd, sr, ss)

        return {
            "rahu_kalam": _fixed_eighth_window_str(rahu_slice, is_night=False),
            "yamagandam_day": _fixed_eighth_window_str(yama_day_slice, is_night=False),
            "yamagandam_night": _fixed_eighth_window_str(yama_night_slice, is_night=True),
            "kuligai": _fixed_eighth_window_str(kuligai_slice, is_night=False),
            "nalla_neram_morning": str(row["nallaMorning"]),
            "nalla_neram_evening": str(row["nallaEvening"]),
            "gowri_nalla_neram_morning": str(row["gowriMorning"]),
            "gowri_nalla_neram_evening": str(row["gowriEvening"]),
            "abhijit_muhurtham": abhijit_win.formatted_12h if abhijit_win is not None else None,
            "durmuhurtham": ", ".join(w.formatted_12h for w in durm_wins) if durm_wins else None,
            "amirtha_kalam": None,  # Explicitly PENDING_VERIFICATION (Varjyam table unverified)
            "soolam": BilingualText(ta=row["soolam"]["ta"], en=row["soolam"]["en"]),
            "parigaram": BilingualText(ta=row["parigaram"]["ta"], en=row["parigaram"]["en"]),
            "rahu_kalam_sunrise_scaled": rahu_scaled,
            "yamagandam_day_sunrise_scaled": yama_day_scaled,
            "yamagandam_night_sunrise_scaled": yama_night_scaled,
            "kuligai_sunrise_scaled": kuligai_scaled,
            "abhijit_window": abhijit_win,
            "durmuhurtham_windows": durm_wins,
            "gowri_panchangam_day": gowri_day,
            "gowri_panchangam_night": gowri_night,
        }

    def compute_daily_timings(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
        tithi: TithiDayResult,
        nakshatra: NakshatraDayResult,
    ) -> DailyTimingsResult:
        base = self.compute_solar_only_timings(target_date, location, sunrise_sunset)
        amritadi_segs = compute_sunrise_split_amritadi_segments(
            target_date=target_date,
            sunrise_ist=sunrise_sunset.sunrise_ist,
            nakshatra_segments=nakshatra.segments,
        )
        return DailyTimingsResult(
            rahu_kalam=base["rahu_kalam"],  # type: ignore[arg-type]
            yamagandam_day=base["yamagandam_day"],  # type: ignore[arg-type]
            yamagandam_night=base["yamagandam_night"],  # type: ignore[arg-type]
            kuligai=base["kuligai"],  # type: ignore[arg-type]
            nalla_neram_morning=base["nalla_neram_morning"],  # type: ignore[arg-type]
            nalla_neram_evening=base["nalla_neram_evening"],  # type: ignore[arg-type]
            gowri_nalla_neram_morning=base["gowri_nalla_neram_morning"],  # type: ignore[arg-type]
            gowri_nalla_neram_evening=base["gowri_nalla_neram_evening"],  # type: ignore[arg-type]
            amirtha_kalam=None,
            durmuhurtham=base["durmuhurtham"],  # type: ignore[arg-type]
            amritadi_yoga_segments=amritadi_segs,
            nethiram=get_nethiram(nakshatra.sunrise_nakshatra_code),
            jeevan=get_jeevan(tithi.sunrise_tithi_code),
            soolam=base["soolam"],  # type: ignore[arg-type]
            parigaram=base["parigaram"],  # type: ignore[arg-type]
            nokku_naal=get_nokku_naal(nakshatra.sunrise_nakshatra_code),
            abhijit_muhurtham=base["abhijit_muhurtham"],  # type: ignore[arg-type]
            rahu_kalam_sunrise_scaled=base["rahu_kalam_sunrise_scaled"],  # type: ignore[arg-type]
            yamagandam_day_sunrise_scaled=base["yamagandam_day_sunrise_scaled"],  # type: ignore[arg-type]
            yamagandam_night_sunrise_scaled=base["yamagandam_night_sunrise_scaled"],  # type: ignore[arg-type]
            kuligai_sunrise_scaled=base["kuligai_sunrise_scaled"],  # type: ignore[arg-type]
            abhijit_window=base["abhijit_window"],  # type: ignore[arg-type]
            durmuhurtham_windows=base["durmuhurtham_windows"],  # type: ignore[arg-type]
            gowri_panchangam_day=base["gowri_panchangam_day"],  # type: ignore[arg-type]
            gowri_panchangam_night=base["gowri_panchangam_night"],  # type: ignore[arg-type]
        )
