"""Canonical domain types, provenance records, and strict verification exceptions
for Vaishu's Pure Vakya Panchangam Engine.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime
from enum import Enum
from typing import Dict, List, Literal, Optional


class VerificationStatus(str, Enum):
    PENDING_VERIFICATION = "PENDING_VERIFICATION"
    TRANSCRIBED_UNVERIFIED = "TRANSCRIBED_UNVERIFIED"
    CHECKSUM_VERIFIED = "CHECKSUM_VERIFIED"
    INDEPENDENTLY_CONFIRMED = "INDEPENDENTLY_CONFIRMED"


class PendingVerificationError(RuntimeError):
    """Raised whenever a calculation requires traditional Vakya tables or formulas
    that have not yet been independently transcribed, checksummed, and approved.
    """

    def __init__(self, component: str, reason: str) -> None:
        self.component = component
        self.reason = reason
        super().__init__(f"[{component}] PENDING_VERIFICATION: {reason}")


@dataclass(frozen=True)
class IndependentTranscriptionConfirmation:
    confirmed: bool
    primary_transcriber: Optional[str]
    independent_verifier: Optional[str]
    verified_at_utc: Optional[str]
    checksum_passed: bool
    notes: str = ""


@dataclass(frozen=True)
class ProvenanceRecord:
    source_reference: str
    edition: str
    page_number: str
    verification_status: VerificationStatus
    independent_transcription_confirmation: IndependentTranscriptionConfirmation


@dataclass(frozen=True)
class ObserverLocation:
    location_id: str
    name_en: str
    name_ta: str
    latitude: float
    longitude: float
    elevation_m: float = 0.0
    timezone: str = "Asia/Kolkata"


@dataclass(frozen=True)
class BilingualText:
    ta: str
    en: str


CalendarSystem = Literal["GREGORIAN", "JULIAN"]
EpochConvention = Literal["AUDAYIKA", "ARDHARATRIKA"]


@dataclass(frozen=True)
class AharganaSnapshot:
    civil_date: date
    local_time_iso: str
    kali_ahargana_days: float
    khanda_remainder_days: float
    q1_12372: int
    q2_3031: int
    q3_248: int
    chandravakya_index: int
    desantara_minutes: float
    jdn: int = 0
    kali_ahargana_int: int = 0
    khanda_int: int = 0
    desantara_nazhigai: float = 0.0
    weekday_index: int = 0
    calendar_system: CalendarSystem = "GREGORIAN"
    epoch_convention: EpochConvention = "AUDAYIKA"
    reference_meridian_deg: float = 75.76666666666667


@dataclass(frozen=True)
class SolarState:
    sidereal_longitude_deg: float
    daily_motion_deg: float
    rasi_code: int
    bhujantara_minutes: float
    mean_longitude_deg: float = 0.0
    manda_anomaly_deg: float = 0.0
    mandaphala_deg: float = 0.0
    bhujantara_vinazhigai: float = 0.0
    bhujantara_days: float = 0.0
    rasi_progress_deg: float = 0.0


@dataclass(frozen=True)
class RasiSolarDuration:
    rasi_code: int
    tamil_month_en: str
    tamil_month_ta: str
    duration_days: float
    days: int
    nazhigai: int
    vinazhigai: int
    entry_bhujantara_vinazhigai: float


@dataclass(frozen=True)
class SolarSankrantiResult:
    rasi_code: int
    target_longitude_deg: float
    sankranti_kali_ahargana_days: float
    sankranti_jd_utc: float
    sankranti_utc_iso: str


@dataclass(frozen=True)
class ChandravakyaEntry:
    index: int
    rasi: int
    degrees: int
    minutes: int
    decimal_degrees: float
    katapayadi_phrase_iast: str = ""


@dataclass(frozen=True)
class LunarState:
    sidereal_longitude_deg: float
    daily_motion_deg: float
    rasi_code: int
    nakshatra_code: int
    chandravakya_index: int
    nakshatra_pada: int = 1
    dhruva_base_deg: float = 0.0
    vakya_value_deg: float = 0.0
    bhujantara_sunrise_shift_deg: float = 0.0
    interpolation_fraction_days: float = 0.0
    rasi_progress_deg: float = 0.0
    nakshatra_progress_deg: float = 0.0


@dataclass(frozen=True)
class InstantLimbSnapshot:
    tithi_code: int
    tithi_paksha: Literal["SHUKLA", "KRISHNA"]
    tithi_progress_deg: float
    nakshatra_code: int
    nakshatra_pada: int
    nakshatra_progress_deg: float
    chandrashtamam_nakshatra_code: int
    yoga_code: int
    yoga_progress_deg: float
    karana_slot_index: int
    karana_code: int
    karana_progress_deg: float


@dataclass(frozen=True)
class LimbSegment:
    code: int
    name: BilingualText
    starts_at_ist: Optional[datetime]
    ends_at_ist: Optional[datetime]


@dataclass(frozen=True)
class TithiDayResult:
    sunrise_tithi_code: int
    paksha: Literal["SHUKLA", "KRISHNA"]
    segments: List[LimbSegment]


@dataclass(frozen=True)
class NakshatraDayResult:
    sunrise_nakshatra_code: int
    segments: List[LimbSegment]
    chandrashtamam_nakshatra_segments: List[LimbSegment]
    chandrashtamam_rasi_code: int


@dataclass(frozen=True)
class YogaDayResult:
    sunrise_yoga_code: int
    segments: List[LimbSegment]


@dataclass(frozen=True)
class KaranaDayResult:
    sunrise_karana_code: int
    segments: List[LimbSegment]


PlanetCode = Literal["SU", "MO", "MA", "ME", "JU", "VE", "SA", "RA", "KE"]


@dataclass(frozen=True)
class PlanetPosition:
    planet_code: PlanetCode
    sidereal_longitude_deg: float
    rasi_code: int
    nakshatra_code: int
    nakshatra_pada: int
    is_retrograde: bool
    source_table_id: str
    daily_motion_deg: float = 0.0


@dataclass(frozen=True)
class PlanetaryTransitResult:
    planet_code: PlanetCode
    target_rasi_code: int
    target_longitude_deg: float
    transit_kali_ahargana_days: float
    transit_jd_utc: float
    transit_utc_iso: str
    is_retrograde: bool


@dataclass(frozen=True)
class GrahavakyaEntry:
    index: int
    elapsed_days: float
    sidereal_longitude_deg: float
    is_retrograde: bool = False


@dataclass(frozen=True)
class NinePlanetDayResult:
    reference_time_ist: datetime
    positions: Dict[PlanetCode, PlanetPosition]
    pending_planets: tuple[PlanetCode, ...] = ()


@dataclass(frozen=True)
class SunriseSunsetResult:
    sunrise_ist: datetime
    sunset_ist: datetime
    dinardha_nazhigai: float
    carantara_minutes: float
    bhujantara_minutes: float
    desantara_minutes: float
    palabha_angulas: float = 0.0
    ayanamsa_deg: float = 0.0
    sayana_sun_deg: float = 0.0
    solar_declination_deg: float = 0.0
    carantara_nazhigai: float = 0.0
    carakhandas_vinazhigai: tuple[float, float, float] = (0.0, 0.0, 0.0)
    udayantara_minutes: float = 0.0
    local_meridian_offset_minutes: float = 0.0
    day_duration_nazhigai: float = 30.0


@dataclass(frozen=True)
class TamilCalendarDateResult:
    gregorian_date: date
    tamil_year_index: int
    tamil_year: BilingualText
    tamil_month_id: int
    tamil_month: BilingualText
    tamil_day: int
    sankranti_ist: datetime
    is_month_start: bool


@dataclass(frozen=True)
class TimeWindowResult:
    starts_at_ist: datetime
    ends_at_ist: datetime
    formatted_12h: str


@dataclass(frozen=True)
class GowriPanchangamSlot:
    slot_index: int
    period: Literal["DAY", "NIGHT"]
    code: str
    name: BilingualText
    auspicious: bool
    starts_at_ist: datetime
    ends_at_ist: datetime
    formatted_12h: str


@dataclass(frozen=True)
class DailyTimingsResult:
    rahu_kalam: str
    yamagandam_day: str
    yamagandam_night: str
    kuligai: str
    nalla_neram_morning: str
    nalla_neram_evening: str
    gowri_nalla_neram_morning: str
    gowri_nalla_neram_evening: str
    amirtha_kalam: Optional[str]
    durmuhurtham: Optional[str]
    amritadi_yoga_segments: List[LimbSegment]
    nethiram: BilingualText
    jeevan: BilingualText
    soolam: BilingualText
    parigaram: BilingualText
    nokku_naal: BilingualText
    abhijit_muhurtham: Optional[str] = None
    rahu_kalam_sunrise_scaled: Optional[TimeWindowResult] = None
    yamagandam_day_sunrise_scaled: Optional[TimeWindowResult] = None
    yamagandam_night_sunrise_scaled: Optional[TimeWindowResult] = None
    kuligai_sunrise_scaled: Optional[TimeWindowResult] = None
    abhijit_window: Optional[TimeWindowResult] = None
    durmuhurtham_windows: List[TimeWindowResult] = field(default_factory=list)
    gowri_panchangam_day: List[GowriPanchangamSlot] = field(default_factory=list)
    gowri_panchangam_night: List[GowriPanchangamSlot] = field(default_factory=list)


@dataclass(frozen=True)
class ValidationIssue:
    severity: Literal["ERROR", "WARNING", "INFO"]
    component: str
    code: str
    message: str


@dataclass(frozen=True)
class ValidationReport:
    passed: bool
    checked_at_utc: str
    issues: List[ValidationIssue] = field(default_factory=list)


@dataclass(frozen=True)
class DailyVakyaPanchangamBundle:
    date_ist: date
    location: ObserverLocation
    engine_version: str
    tamil_calendar: TamilCalendarDateResult
    sunrise_sunset: SunriseSunsetResult
    tithi: TithiDayResult
    nakshatra: NakshatraDayResult
    yoga: YogaDayResult
    karana: KaranaDayResult
    nine_planets: NinePlanetDayResult
    daily_timings: DailyTimingsResult
