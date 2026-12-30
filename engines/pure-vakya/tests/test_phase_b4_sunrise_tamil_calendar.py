"""Phase B4 Automated Tests — Traditional Vakya Sunrise, Sunset & Tamil Calendar Engine.

Covers:
  1. Verified Vakyakarana Ch. 1/3 Palabha, Carantara, Ayanamsa & Tamil Calendar constants JSON.
  2. Palabha, Carakhanda (10, 8, 10/3) & spherical Carantara across 6 Tamil Nadu cities.
  3. Seasonal & longitudinal (Desantara) Sunrise/Sunset invariants across Tamil Nadu.
  4. Verified Tamil Sunset Sankranti Rule: both BEFORE-sunset (same day = Day 1) and
     AFTER-sunset (next day = Day 1) transitions in 2026-2027 (Thai, Avani, Purattasi, Margazhi, Chithirai).
  5. Full 366-day contiguous Tamil calendar walk (2026-04-14 to 2027-04-14) for Chennai & Pollachi.
  6. Canonical 60-year Tamil Samvatsara cycle anchors (1987 Prabhava .. 2026 Parabhava .. 2027 Plavanga .. 2047 Prabhava).
  7. Phase B4 orchestrator operational scope & strict PendingVerificationError gates on unverified modules.
"""

from __future__ import annotations

import json
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import pytest

ENGINE_ROOT = Path(__file__).resolve().parents[1]
PYTHON_SRC = ENGINE_ROOT / "python"
if str(PYTHON_SRC) not in sys.path:
    sys.path.insert(0, str(PYTHON_SRC))

from pure_vakya import (  # noqa: E402
    AYANAMSA_BASE_KALI_YEAR,
    AYANAMSA_CORRECTION_DIVISOR,
    EQUINOCTIAL_HALF_DAY_NAZHIGAI,
    GNOMON_HEIGHT_ANGULAS,
    IST_STANDARD_MERIDIAN_DEG,
    PARAMA_KRANTI_OBLIQUITY_DEG,
    PHASE_B4_ENGINE_VERSION,
    TAMIL_SAMVATSARA_PRABHAVA_ANCHOR_YEAR,
    TAMIL_SAMVATSARAS_60,
    UJJAIN_PRIME_MERIDIAN_DEG,
    ObserverLocation,
    PendingSunriseSunsetEngine,
    PendingTamilCalendarEngine,
    PendingVerificationError,
    PureVakyaEngine,
    VakyakaranaSunriseSunsetEngine,
    VakyakaranaTamilCalendarEngine,
    compute_carakhandas_vinazhigai,
    compute_carantara,
    compute_palabha,
    compute_solar_declination_deg,
    compute_vakyakarana_ayanamsa_deg,
    get_tamil_samvatsara,
)

IST = timezone(timedelta(hours=5, minutes=30))

TN_CITIES = {
    "chennai": ObserverLocation("chennai", "Chennai", "சென்னை", 13.0827, 80.2707, 6.0, "Asia/Kolkata"),
    "coimbatore": ObserverLocation("coimbatore", "Coimbatore", "கோயம்புத்தூர்", 11.0168, 76.9558, 411.0, "Asia/Kolkata"),
    "pollachi": ObserverLocation("pollachi", "Pollachi", "பொள்ளாச்சி", 10.6580, 77.0080, 293.0, "Asia/Kolkata"),
    "madurai": ObserverLocation("madurai", "Madurai", "மதுரை", 9.9252, 78.1198, 134.0, "Asia/Kolkata"),
    "tirunelveli": ObserverLocation("tirunelveli", "Tirunelveli", "திருநெல்வேலி", 8.7139, 77.7567, 47.0, "Asia/Kolkata"),
    "kanyakumari": ObserverLocation("kanyakumari", "Kanyakumari", "கன்னியாகுமரி", 8.0883, 77.5385, 30.0, "Asia/Kolkata"),
}


def test_1_verified_sunrise_tamil_constants_and_provenance():
    path = ENGINE_ROOT / "data" / "verified" / "sunrise-tamil-vakyakarana.v1.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    assert data["verificationStatus"] == "VERIFIED"
    assert GNOMON_HEIGHT_ANGULAS == 12.0
    assert PARAMA_KRANTI_OBLIQUITY_DEG == 24.0
    assert AYANAMSA_BASE_KALI_YEAR == 3600.0
    assert AYANAMSA_CORRECTION_DIVISOR == 121.0
    assert EQUINOCTIAL_HALF_DAY_NAZHIGAI == 15.0
    assert IST_STANDARD_MERIDIAN_DEG == 82.5
    assert TAMIL_SAMVATSARA_PRABHAVA_ANCHOR_YEAR == 1987
    assert len(TAMIL_SAMVATSARAS_60) == 60
    assert data["pendingVerifications"]["nithraApparentHorizonConvention"]["status"] == "PENDING_VERIFICATION"


def test_2_palabha_carakhanda_and_carantara_multi_tn_cities():
    # Palabha strictly decreases southward from Chennai (13.08 N) to Kanyakumari (8.09 N)
    p_vals = [compute_palabha(TN_CITIES[k].latitude) for k in ("chennai", "coimbatore", "pollachi", "madurai", "tirunelveli", "kanyakumari")]
    for a, b in zip(p_vals, p_vals[1:]):
        assert a > b > 0.0

    # Chennai Palabha = 12 * tan(13.0827 deg) ~= 2.7885 angulas
    p_chennai = p_vals[0]
    assert abs(p_chennai - 2.7885) < 0.001

    # Classical Carakhanda sum (10 + 8 + 10/3) * Palabha in vinazhigai matches exact spherical solstice Carantara within 0.1 min
    c1, c2, c3 = compute_carakhandas_vinazhigai(p_chennai)
    carakhanda_solstice_min = (c1 + c2 + c3) * 0.4  # 1 vinazhigai = 0.4 minutes
    _, exact_solstice_min, _, _ = compute_carantara(p_chennai, PARAMA_KRANTI_OBLIQUITY_DEG)
    assert abs(carakhanda_solstice_min - exact_solstice_min) < 0.1

    # Declination bounds: 0 at 0/180 deg, +24 at 90 deg, -24 at 270 deg
    assert abs(compute_solar_declination_deg(0.0)) < 1e-12
    assert abs(compute_solar_declination_deg(90.0) - 24.0) < 1e-12
    assert abs(compute_solar_declination_deg(270.0) + 24.0) < 1e-12

    # Vakyakarana Ch. 3 Ayanamsa is ~25.24 deg in 2026-2027 (Kali year ~5127)
    ayan_2027 = compute_vakyakarana_ayanamsa_deg(1_872_942.0)
    assert 25.1 < ayan_2027 < 25.4

    # Polar latitudes outside traditional Vakya domain must raise ValueError
    with pytest.raises(ValueError):
        compute_palabha(70.0)


def test_3_sunrise_sunset_seasonal_and_longitude_invariants():
    sr_eng = VakyakaranaSunriseSunsetEngine()

    # Longitudinal (Desantara) ordering at Vernal Equinox (2027-03-21):
    # Chennai (80.27E) rises earlier than Madurai (78.12E), earlier than Pollachi (77.01E), earlier than Coimbatore (76.96E)
    sr_ch = sr_eng.compute_sunrise_sunset(date(2027, 3, 21), TN_CITIES["chennai"])
    sr_md = sr_eng.compute_sunrise_sunset(date(2027, 3, 21), TN_CITIES["madurai"])
    sr_po = sr_eng.compute_sunrise_sunset(date(2027, 3, 21), TN_CITIES["pollachi"])
    sr_cb = sr_eng.compute_sunrise_sunset(date(2027, 3, 21), TN_CITIES["coimbatore"])

    assert sr_ch.sunrise_ist < sr_md.sunrise_ist < sr_po.sunrise_ist < sr_cb.sunrise_ist
    # Exact local meridian offset relation with Phase B1 Desantara:
    # local_meridian_offset == (82.5 - UJJAIN_MERIDIAN)*4 - desantara_minutes
    expected_offset_ch = (IST_STANDARD_MERIDIAN_DEG - UJJAIN_PRIME_MERIDIAN_DEG) * 4.0 - sr_ch.desantara_minutes
    assert abs(sr_ch.local_meridian_offset_minutes - expected_offset_ch) < 1e-9

    # Pollachi is ~3.26 deg west of Chennai -> rises ~13.0 min later near equinox
    diff_min = (sr_po.sunrise_ist - sr_ch.sunrise_ist).total_seconds() / 60.0
    assert 12.5 < diff_min < 13.6

    # Seasonal invariants at Chennai:
    sr_jun = sr_eng.compute_sunrise_sunset(date(2027, 6, 21), TN_CITIES["chennai"])
    sr_dec = sr_eng.compute_sunrise_sunset(date(2026, 12, 22), TN_CITIES["chennai"])
    assert sr_jun.carantara_minutes > 20.0 and sr_jun.dinardha_nazhigai > 15.8 and sr_jun.day_duration_nazhigai > 31.6
    assert sr_dec.carantara_minutes < -20.0 and sr_dec.dinardha_nazhigai < 14.2 and sr_dec.day_duration_nazhigai < 28.4
    assert abs(sr_ch.dinardha_nazhigai - 15.0) < 0.25  # Near Vernal Equinox
    assert sr_jun.sunrise_ist.hour == 5 and sr_dec.sunrise_ist.hour == 6


def test_4_tamil_sunset_sankranti_before_and_after_sunset():
    sr_eng = VakyakaranaSunriseSunsetEngine()
    tc_eng = VakyakaranaTamilCalendarEngine(sunrise_sunset_engine=sr_eng)
    chennai = TN_CITIES["chennai"]

    def tamil_on(d: date):
        sr_ss = sr_eng.compute_sunrise_sunset(d, chennai)
        return tc_eng.convert_to_tamil_date(d, chennai, sr_ss)

    # --- AFTER-SUNSET SANKRANTI ROLLOVERS (Next civil day = Day 1) ---
    # 1. Makara 2026: Sankranti 2026-01-14 18:31 IST > Sunset -> Thai 1 = 2026-01-15
    d_jan14 = tamil_on(date(2026, 1, 14))
    d_jan15 = tamil_on(date(2026, 1, 15))
    assert (d_jan14.tamil_month.en, d_jan14.tamil_day, d_jan14.is_month_start) == ("Margazhi", 30, False)
    assert (d_jan15.tamil_month.en, d_jan15.tamil_day, d_jan15.is_month_start) == ("Thai", 1, True)
    assert d_jan15.tamil_year.en == "Viswavasu"

    # 2. Simha 2026: Sankranti 2026-08-17 18:38 IST > Sunset -> Avani 1 = 2026-08-18 (Aadi has 32 days!)
    d_aug17 = tamil_on(date(2026, 8, 17))
    d_aug18 = tamil_on(date(2026, 8, 18))
    assert (d_aug17.tamil_month.en, d_aug17.tamil_day, d_aug17.is_month_start) == ("Aadi", 32, False)
    assert (d_aug18.tamil_month.en, d_aug18.tamil_day, d_aug18.is_month_start) == ("Avani", 1, True)

    # 3. Kanya 2026: Sankranti 2026-09-17 19:28 IST > Sunset -> Purattasi 1 = 2026-09-18
    d_sep17 = tamil_on(date(2026, 9, 17))
    d_sep18 = tamil_on(date(2026, 9, 18))
    assert (d_sep17.tamil_month.en, d_sep17.tamil_day, d_sep17.is_month_start) == ("Avani", 31, False)
    assert (d_sep18.tamil_month.en, d_sep18.tamil_day, d_sep18.is_month_start) == ("Purattasi", 1, True)

    # --- BEFORE-SUNSET SANKRANTI TRANSITIONS (Same civil day = Day 1) ---
    # 4. Mesha 2026 (Tamil New Year): Sankranti 2026-04-14 09:01 IST <= Sunset -> Chithirai 1 = 2026-04-14
    d_apr14_26 = tamil_on(date(2026, 4, 14))
    assert (d_apr14_26.tamil_year.en, d_apr14_26.tamil_month.en, d_apr14_26.tamil_day, d_apr14_26.is_month_start) == (
        "Parabhava", "Chithirai", 1, True
    )

    # 5. Dhanus 2026: Sankranti 2026-12-16 16:19 IST <= Sunset -> Margazhi 1 = Dec 16, Dec 31 = 16, Jan 2 = 18
    d_dec16 = tamil_on(date(2026, 12, 16))
    d_dec31 = tamil_on(date(2026, 12, 31))
    d_jan02 = tamil_on(date(2027, 1, 2))
    assert (d_dec16.tamil_month.en, d_dec16.tamil_day, d_dec16.is_month_start) == ("Margazhi", 1, True)
    assert (d_dec31.tamil_year.en, d_dec31.tamil_month.en, d_dec31.tamil_day) == ("Parabhava", "Margazhi", 16)
    assert (d_jan02.tamil_year.en, d_jan02.tamil_month.en, d_jan02.tamil_day) == ("Parabhava", "Margazhi", 18)

    # 6. Makara 2027 (00:44 IST <= Sunset) & Mesha 2027 (15:13 IST <= Sunset -> Plavanga!)
    d_jan15_27 = tamil_on(date(2027, 1, 15))
    d_apr13_27 = tamil_on(date(2027, 4, 13))
    d_apr14_27 = tamil_on(date(2027, 4, 14))
    assert (d_jan15_27.tamil_year.en, d_jan15_27.tamil_month.en, d_jan15_27.tamil_day, d_jan15_27.is_month_start) == (
        "Parabhava", "Thai", 1, True
    )
    assert (d_apr13_27.tamil_year.en, d_apr13_27.tamil_month.en, d_apr13_27.tamil_day) == ("Parabhava", "Panguni", 30)
    assert (d_apr14_27.tamil_year.en, d_apr14_27.tamil_month.en, d_apr14_27.tamil_day, d_apr14_27.is_month_start) == (
        "Plavanga", "Chithirai", 1, True
    )


def test_5_full_year_contiguous_tamil_calendar_invariants():
    sr_eng = VakyakaranaSunriseSunsetEngine()
    tc_eng = VakyakaranaTamilCalendarEngine(sunrise_sunset_engine=sr_eng)

    for city_key in ("chennai", "pollachi"):
        loc = TN_CITIES[city_key]
        prev = None
        month_lengths = []
        d = date(2026, 4, 14)
        for _ in range(366):
            sr_ss = sr_eng.compute_sunrise_sunset(d, loc)
            cur = tc_eng.convert_to_tamil_date(d, loc, sr_ss)
            if prev is not None:
                if cur.tamil_month_id == prev.tamil_month_id:
                    assert cur.tamil_day == prev.tamil_day + 1
                    assert not cur.is_month_start
                else:
                    assert cur.tamil_month_id == (prev.tamil_month_id % 12) + 1
                    assert cur.tamil_day == 1 and cur.is_month_start
                    month_lengths.append(prev.tamil_day)
            if d < date(2027, 4, 14):
                assert cur.tamil_year_index == 40 and cur.tamil_year.en == "Parabhava"
            else:
                assert cur.tamil_year_index == 41 and cur.tamil_year.en == "Plavanga"
            prev = cur
            d += timedelta(days=1)

        assert len(month_lengths) == 12
        assert sum(month_lengths) == 365
        assert all(29 <= ml <= 32 for ml in month_lengths)


def test_6_sixty_year_tamil_samvatsara_cycle_anchors():
    assert get_tamil_samvatsara(1987) == (1, get_tamil_samvatsara(2047)[1])
    assert get_tamil_samvatsara(1987)[1].en == "Prabhava"
    assert get_tamil_samvatsara(2025)[0] == 39 and get_tamil_samvatsara(2025)[1].en == "Viswavasu"
    assert get_tamil_samvatsara(2026)[0] == 40 and get_tamil_samvatsara(2026)[1].en == "Parabhava"
    assert get_tamil_samvatsara(2027)[0] == 41 and get_tamil_samvatsara(2027)[1].en == "Plavanga"
    assert get_tamil_samvatsara(2046)[0] == 60 and get_tamil_samvatsara(2046)[1].en == "Akshaya"


def test_7_phase_b4_orchestrator_and_strict_gates():
    assert PHASE_B4_ENGINE_VERSION == "0.5.0-phase-b4-sunrise-tamil-calendar"
    engine = PureVakyaEngine.create_phase_b4_default()
    loc = TN_CITIES["chennai"]

    # Verified Phase B4 Sunrise/Sunset + Tamil Calendar work cleanly
    sr_ss = engine.sunrise_sunset.compute_sunrise_sunset(date(2027, 1, 2), loc)
    tamil = engine.tamil_calendar.convert_to_tamil_date(date(2027, 1, 2), loc, sr_ss)
    assert (tamil.tamil_year.en, tamil.tamil_month.en, tamil.tamil_day) == ("Parabhava", "Margazhi", 18)

    # Phase A Pending guard stubs preserved
    with pytest.raises(PendingVerificationError):
        PendingSunriseSunsetEngine().compute_sunrise_sunset(date(2027, 1, 2), loc)
    with pytest.raises(PendingVerificationError):
        PendingTamilCalendarEngine().convert_to_tamil_date(date(2027, 1, 2), loc, sr_ss)

    # Phase D verified 248 Chandravakyas unlock Lunar & Tithi; Nine Planets & Full Bundle remain strictly gated
    snap = engine.ahargana.compute_ahargana(sr_ss.sunrise_ist, loc)
    sol = engine.solar.compute_solar_state(snap)
    assert engine.lunar.compute_lunar_state(snap, sol).nakshatra_code == 15
    assert engine.tithi.compute_day_tithi(date(2027, 1, 2), loc, sr_ss).sunrise_tithi_code == 25
    for fn in (
        lambda: engine.planets.compute_nine_planets(sr_ss.sunrise_ist, loc),
        lambda: engine.calculate_daily_bundle(date(2027, 1, 2), loc),
    ):
        with pytest.raises(PendingVerificationError):
            fn()
