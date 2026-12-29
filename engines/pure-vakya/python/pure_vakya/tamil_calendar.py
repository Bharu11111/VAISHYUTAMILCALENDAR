"""Component 11: Traditional Tamil Calendar Conversion Engine (Phase B4 — VERIFIED).

Implements authentic Tamil Solar Calendar conversion strictly from:
  - Phase B2 Verified First Arya-Siddhanta / Vakyakarana Ch. 1 Solar Engine (`find_sankranti`)
  - Phase B4 Verified Palabha / Carantara Local Vakya Sunset (`SunriseSunsetEngine`)
  - Verified Tamil Astamaya (Sunset Sankranti) Rule:
      * If Vakya Sankranti occurs AT OR BEFORE local Vakya Sunset on civil date D,
        civil date D is Tamil Month Day 1 (`tamil_day = 1`).
      * If Vakya Sankranti occurs STRICTLY AFTER local Vakya Sunset on civil date D,
        the NEXT civil date (D + 1) is Tamil Month Day 1.
  - Canonical 60-year Tamil Samvatsara Cycle (Prabhava = Chithirai 1, 1987).
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import date, datetime, timedelta, timezone
from typing import Tuple

from .ahargana import AharganaEngine, VakyakaranaAharganaEngine
from .solar import (
    MEAN_SOLAR_DAILY_MOTION_DEG,
    TAMIL_SOLAR_MONTH_NAMES,
    VakyakaranaSolarEngine,
)
from .sunrise_sunset import SunriseSunsetEngine, VakyakaranaSunriseSunsetEngine
from .types import (
    BilingualText,
    ObserverLocation,
    PendingVerificationError,
    SunriseSunsetResult,
    TamilCalendarDateResult,
)

TAMIL_SAMVATSARA_PRABHAVA_ANCHOR_YEAR = 1987

TAMIL_SAMVATSARAS_60: Tuple[Tuple[str, str], ...] = (
    ("பிரபவ", "Prabhava"), ("விபவ", "Vibhava"), ("சுக்ல", "Sukla"), ("பிரமோதூத", "Pramodoota"),
    ("பிரஜோற்பத்தி", "Prajothpatti"), ("ஆங்கீரச", "Angirasa"), ("ஸ்ரீமுக", "Srimukha"), ("பவ", "Bhava"),
    ("யுவ", "Yuva"), ("தாது", "Dhatu"), ("ஈஸ்வர", "Eswara"), ("வெகுதானிய", "Bahudhanya"),
    ("பிரமாதி", "Pramathi"), ("விக்ரம", "Vikrama"), ("விஷு", "Vishu"), ("சித்திரபானு", "Chitrabhanu"),
    ("சுபானு", "Subhanu"), ("தாரண", "Tharana"), ("பார்த்திப", "Parthiba"), ("விய", "Viya"),
    ("சர்வஜித்", "Sarvajith"), ("சர்வதாரி", "Sarvadhari"), ("விரோதி", "Virodhi"), ("விக்ருதி", "Vikruthi"),
    ("கர", "Kara"), ("நந்தன", "Nandana"), ("விஜய", "Vijaya"), ("ஜய", "Jaya"),
    ("மன்மத", "Manmatha"), ("துன்முகி", "Dhunmuki"), ("ஹேவிளம்பி", "Hevilambi"), ("விளம்பி", "Vilambi"),
    ("விகாரி", "Vikari"), ("சார்வரி", "Sarvari"), ("பிலவ", "Plava"), ("சுபகிருது", "Subhakrithu"),
    ("சோபகிருது", "Sobhakrithu"), ("குரோதி", "Krodhi"), ("விசுவாவசு", "Viswavasu"), ("பராபவ", "Parabhava"),
    ("பிலவங்க", "Plavanga"), ("கீலக", "Keelaka"), ("சௌமிய", "Saumya"), ("சாதாரண", "Sadharana"),
    ("விரோதிகிருது", "Virodhikrithu"), ("பரிதாபி", "Parithabi"), ("பிரமாதீச", "Pramadeecha"), ("ஆனந்த", "Ananda"),
    ("ராக்ஷஸ", "Rakshasa"), ("நள", "Nala"), ("பிங்கள", "Pingala"), ("காளயுக்தி", "Kalayukthi"),
    ("சித்தார்த்தி", "Siddharthi"), ("ரௌத்ரி", "Raudri"), ("துன்மதி", "Dunmathi"), ("துந்துபி", "Dundubhi"),
    ("ருத்ரோத்காரி", "Rudhrodhgari"), ("ரக்தாக்ஷி", "Raktakshi"), ("குரோதன", "Krodhana"), ("அக்ஷய", "Akshaya"),
)


def get_tamil_samvatsara(chithirai_start_year: int) -> Tuple[int, BilingualText]:
    """Returns (1-based index [1..60], BilingualText) for the Tamil Samvatsara starting in Chithirai."""
    idx = (chithirai_start_year - TAMIL_SAMVATSARA_PRABHAVA_ANCHOR_YEAR) % 60
    ta, en = TAMIL_SAMVATSARAS_60[idx]
    return idx + 1, BilingualText(ta=ta, en=en)


def get_tamil_month_bilingual(month_id: int) -> BilingualText:
    """Returns BilingualText for Tamil solar month ID (1=Chithirai .. 12=Panguni)."""
    if not (1 <= month_id <= 12):
        raise ValueError(f"Invalid Tamil month_id: {month_id}")
    en, ta = TAMIL_SOLAR_MONTH_NAMES[month_id - 1]
    return BilingualText(ta=ta, en=en)


class TamilCalendarEngine(ABC):
    """Computes Tamil Samvatsara (60-year cycle), Solar Month (Chithirai..Panguni),
    and Tamil Day (1..32) strictly from Vakya Sankranti and the Tamil Sunset rule.
    """

    @abstractmethod
    def convert_to_tamil_date(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
    ) -> TamilCalendarDateResult:
        """Converts Gregorian date into authoritative traditional Tamil solar date."""


class PendingTamilCalendarEngine(TamilCalendarEngine):
    """Phase A guard stub — preserved for Phase A structural compatibility."""

    def convert_to_tamil_date(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
    ) -> TamilCalendarDateResult:
        raise PendingVerificationError(
            component="TamilCalendarEngine",
            reason="Phase A guard stub active; use VakyakaranaTamilCalendarEngine for Phase B4.",
        )


class VakyakaranaTamilCalendarEngine(TamilCalendarEngine):
    """Phase B4 Verified Traditional Vakya Tamil Solar Calendar Engine (Sunset Sankranti Rule)."""

    def __init__(
        self,
        ahargana: AharganaEngine | None = None,
        solar: VakyakaranaSolarEngine | None = None,
        sunrise_sunset_engine: SunriseSunsetEngine | None = None,
        timezone_offset_minutes: int = 330,
    ) -> None:
        self.ahargana = ahargana or VakyakaranaAharganaEngine()
        self.solar = solar or VakyakaranaSolarEngine()
        self.sunrise_sunset_engine = sunrise_sunset_engine or VakyakaranaSunriseSunsetEngine(
            ahargana=self.ahargana,
            solar=self.solar,
            timezone_offset_minutes=timezone_offset_minutes,
        )
        self.timezone_offset_minutes = timezone_offset_minutes

    def _resolve_month_start(
        self,
        approx_dt_local: datetime,
        rasi_code: int,
        location: ObserverLocation,
    ) -> Tuple[date, datetime]:
        """Solves exact Vakya Sankranti for `rasi_code` near `approx_dt_local` and applies the
        verified Tamil Sunset Sankranti Rule at `location` to determine Tamil Month Day 1.
        """
        tz = timezone(timedelta(minutes=self.timezone_offset_minutes))
        approx_snap = self.ahargana.compute_ahargana(approx_dt_local, location)
        sank = self.solar.find_sankranti(approx_snap, rasi_code)
        sank_local = datetime.fromisoformat(sank.sankranti_utc_iso).astimezone(tz)
        sank_civil_date = sank_local.date()

        sank_day_sr_ss = self.sunrise_sunset_engine.compute_sunrise_sunset(sank_civil_date, location)
        if sank_local <= sank_day_sr_ss.sunset_ist:
            month_start_date = sank_civil_date
        else:
            month_start_date = sank_civil_date + timedelta(days=1)
        return month_start_date, sank_local

    def convert_to_tamil_date(
        self,
        target_date: date,
        location: ObserverLocation,
        sunrise_sunset: SunriseSunsetResult,
    ) -> TamilCalendarDateResult:
        # Under the Tamil Sunset Rule, the active Tamil solar month on `target_date` is the
        # Vakya Rasi occupied by the True Sun at local Vakya Sunset on `target_date`.
        sunset_dt = sunrise_sunset.sunset_ist
        snap_ss = self.ahargana.compute_ahargana(sunset_dt, location)
        sol_ss = self.solar.compute_solar_state(snap_ss)

        month_id = sol_ss.rasi_code
        approx_sank_dt = sunset_dt - timedelta(days=sol_ss.rasi_progress_deg / MEAN_SOLAR_DAILY_MOTION_DEG)
        month_start_date, sank_local = self._resolve_month_start(approx_sank_dt, month_id, location)

        # Sub-second boundary safeguard if Sankranti rounds right onto sunset
        if target_date < month_start_date:
            month_id = ((month_id - 2) % 12) + 1
            prev_approx_dt = approx_sank_dt - timedelta(days=30.0)
            month_start_date, sank_local = self._resolve_month_start(prev_approx_dt, month_id, location)
        else:
            # Also verify next month hasn't already started on target_date
            next_month_id = (month_id % 12) + 1
            days_to_next = (30.0 - sol_ss.rasi_progress_deg) / MEAN_SOLAR_DAILY_MOTION_DEG
            if days_to_next < 1.5:
                next_start, next_sank = self._resolve_month_start(
                    sunset_dt + timedelta(days=days_to_next), next_month_id, location
                )
                if target_date >= next_start:
                    month_id = next_month_id
                    month_start_date = next_start
                    sank_local = next_sank

        tamil_day = (target_date - month_start_date).days + 1

        # Determine Chithirai start year of the Tamil year containing this month:
        # Months 1..9 (Chithirai..Margazhi) start in Apr..Dec of chithirai_year;
        # Months 10..12 (Thai..Panguni) start in Jan..Mar of chithirai_year + 1.
        chithirai_year = month_start_date.year if month_id <= 9 else month_start_date.year - 1
        tamil_year_index, tamil_year = get_tamil_samvatsara(chithirai_year)

        return TamilCalendarDateResult(
            gregorian_date=target_date,
            tamil_year_index=tamil_year_index,
            tamil_year=tamil_year,
            tamil_month_id=month_id,
            tamil_month=get_tamil_month_bilingual(month_id),
            tamil_day=tamil_day,
            sankranti_ist=sank_local,
            is_month_start=(tamil_day == 1),
        )
