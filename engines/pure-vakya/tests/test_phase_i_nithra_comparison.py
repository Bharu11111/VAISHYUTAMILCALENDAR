"""Phase I Diagnostic & Comparison Tests — Nithra vs Vaishu Pure Vakya (KSRI 1962 Canonical).

Does NOT modify or force-fit KSRI 1962 canonical calculations to Nithra.
Verifies exact control matches, locks measured mathematical deltas on verified Nithra captures
(2026-12-31 & 2027-01-02), records the confirmed 7x27 Amritadi Yoga matrix bug, and validates
all 7 requested 2027 Chennai comparison dates (PENDING_NITHRA_SCREENSHOT).
"""

from __future__ import annotations

import math
import sys
from datetime import datetime
from pathlib import Path

ENGINE_ROOT = Path(__file__).resolve().parents[1]
PYTHON_SRC = ENGINE_ROOT / "python"
if str(PYTHON_SRC) not in sys.path:
    sys.path.insert(0, str(PYTHON_SRC))

from pure_vakya import PureVakyaEngine, calculate_daily_panchangam  # noqa: E402

CHENNAI_LAT = 13.0827
CHENNAI_LON = 80.2707
TZ = "Asia/Kolkata"


def _hhmm_to_min(iso_ist: str) -> float:
    dt = datetime.fromisoformat(iso_ist)
    return dt.hour * 60.0 + dt.minute + dt.second / 60.0


def test_1_verified_2026_12_31_control_matches_and_measured_deltas():
    eng = PureVakyaEngine.create_phase_b5_default()
    r = calculate_daily_panchangam("2026-12-31", CHENNAI_LAT, CHENNAI_LON, TZ, location_id="chennai", engine=eng)

    # Exact control matches (0 discrepancy)
    tc = r["tamilCalendar"]
    assert (tc["tamilYear"]["en"], tc["tamilMonth"]["en"], tc["tamilDay"]) == ("Parabhava", "Margazhi", 16)
    dt = r["dailyTimings"]
    assert dt["rahuKalam"] == "01:30 PM - 03:00 PM"
    assert dt["yamagandamDay"] == "06:00 AM - 07:30 AM"
    assert dt["yamagandamNight"] == "10:30 PM - 12:00 AM"
    assert dt["kuligai"] == "09:00 AM - 10:30 AM"
    assert dt["gowriNallaNeramEvening"] == "06:30 PM - 07:30 PM"
    assert dt["nethiram"]["en"] == "1 Eye (Half Vision)"
    assert dt["jeevan"]["en"] == "Half Life (1/2 Jeevan)"

    # Exact limb names & sequences match
    t_segs = r["limbs"]["tithi"]["result"]["segments"]
    n_segs = r["limbs"]["nakshatra"]["result"]["segments"]
    y_segs = r["limbs"]["yoga"]["result"]["segments"]
    k_segs = r["limbs"]["karana"]["result"]["segments"]
    c_segs = r["limbs"]["nakshatra"]["result"]["chandrashtamamNakshatraSegments"]
    assert [s["name"]["en"] for s in t_segs] == ["Ashtami", "Navami"]
    assert [s["name"]["en"] for s in n_segs] == ["Hastham", "Chithirai"]
    assert [s["name"]["en"] for s in y_segs] == ["Sobhanam", "Athigandam"]
    assert [s["name"]["en"] for s in k_segs] == ["Balava", "Kaulava", "Taitula"]
    assert [s["name"]["en"] for s in c_segs] == ["Sathayam", "Poorattathi"]

    # Measured canonical KSRI 1962 vs Nithra deltas (locked against silent drift; NOT force-fitted!)
    tithi_delta_min = _hhmm_to_min(t_segs[0]["endsAtIst"]) - (18 * 60 + 21)
    nak_delta_min = _hhmm_to_min(n_segs[0]["endsAtIst"]) - (21 * 60 + 50)
    yoga_delta_min = _hhmm_to_min(y_segs[0]["endsAtIst"]) - (17 * 60 + 27)
    kar1_delta_min = _hhmm_to_min(k_segs[0]["endsAtIst"]) - (6 * 60 + 40)
    sr_delta_min = _hhmm_to_min(r["sunriseSunset"]["sunriseIst"]) - (6 * 60 + 29)
    assert 48.0 <= tithi_delta_min <= 51.0
    assert 45.0 <= nak_delta_min <= 48.0
    assert 78.0 <= yoga_delta_min <= 81.0
    assert 44.0 <= kar1_delta_min <= 47.0
    assert 5.5 <= sr_delta_min <= 7.5

    # Documented confirmed bug: current hardcoded 7x27 Amritadi matrix outputs Amrita->Marana instead of Marana->Siddha
    am_segs = dt["amritadiYogaSegments"]
    assert [s["name"]["en"] for s in am_segs] == ["Amrita Yoga", "Marana Yoga"]


def test_2_verified_2027_01_02_control_matches_and_measured_deltas():
    eng = PureVakyaEngine.create_phase_b5_default()
    r = calculate_daily_panchangam("2027-01-02", CHENNAI_LAT, CHENNAI_LON, TZ, location_id="chennai", engine=eng)

    # Exact control matches (0 discrepancy)
    tc = r["tamilCalendar"]
    assert (tc["tamilYear"]["en"], tc["tamilMonth"]["en"], tc["tamilDay"]) == ("Parabhava", "Margazhi", 18)
    dt = r["dailyTimings"]
    assert dt["rahuKalam"] == "09:00 AM - 10:30 AM"
    assert dt["yamagandamDay"] == "01:30 PM - 03:00 PM"
    assert dt["yamagandamNight"] == "07:30 PM - 09:00 PM"
    assert dt["kuligai"] == "06:00 AM - 07:30 AM"
    assert dt["gowriNallaNeramEvening"] == "09:30 PM - 10:30 PM"
    assert dt["nethiram"]["en"] == "1 Eye (Half Vision)"
    assert dt["jeevan"]["en"] == "Half Life (1/2 Jeevan)"

    # Exact limb names match
    t_segs = r["limbs"]["tithi"]["result"]["segments"]
    n_segs = r["limbs"]["nakshatra"]["result"]["segments"]
    y_segs = r["limbs"]["yoga"]["result"]["segments"]
    k_segs = r["limbs"]["karana"]["result"]["segments"]
    assert [s["name"]["en"] for s in t_segs] == ["Dashami", "Ekadashi"]
    assert n_segs[0]["name"]["en"] == "Swathi"
    assert [s["name"]["en"] for s in y_segs] == ["Sukarmam", "Dhrithi"]
    assert [s["name"]["en"] for s in k_segs] == ["Vanija", "Vishti", "Bava"]

    # Measured canonical KSRI 1962 vs Nithra deltas
    tithi_delta_min = _hhmm_to_min(t_segs[0]["endsAtIst"]) - (18 * 60 + 34)
    yoga_delta_min = _hhmm_to_min(y_segs[0]["endsAtIst"]) - (15 * 60 + 4)
    kar1_delta_min = _hhmm_to_min(k_segs[0]["endsAtIst"]) - (6 * 60 + 23)
    sr_delta_min = _hhmm_to_min(r["sunriseSunset"]["sunriseIst"]) - (6 * 60 + 30)
    assert 50.0 <= tithi_delta_min <= 53.0
    assert 84.0 <= yoga_delta_min <= 87.0
    assert 46.0 <= kar1_delta_min <= 49.0
    assert 5.5 <= sr_delta_min <= 7.5

    # Traditional Pambu/Srirangam :45 vs Nithra :30 (+15 min)
    assert dt["nallaNeramMorning"] == "07:45 AM - 08:45 AM"
    assert dt["nallaNeramEvening"] == "04:45 PM - 05:45 PM"
    assert dt["gowriNallaNeramMorning"] == "10:45 AM - 11:45 AM"


def test_3_seven_2027_comparison_dates_canonical_clean_and_honest():
    eng = PureVakyaEngine.create_phase_b5_default()
    seven_dates = [
        "2027-01-01",
        "2027-01-14",
        "2027-02-01",
        "2027-04-14",
        "2027-08-15",
        "2027-11-01",
        "2027-12-31",
    ]
    for ds in seven_dates:
        r = calculate_daily_panchangam(ds, CHENNAI_LAT, CHENNAI_LON, TZ, location_id="chennai", engine=eng)
        assert r["sunriseSunset"]["sunriseIst"] < r["sunriseSunset"]["sunsetIst"]
        assert math.isfinite(r["sunriseSunset"]["ayanamsaDeg"])
        for limb in ("tithi", "nakshatra", "yoga", "karana"):
            assert len(r["limbs"][limb]["result"]["segments"]) >= 1
        assert r["dailyTimings"]["amirthaKalam"] is None
        assert r["planets"]["status"] == "VERIFIED"
        assert r["planets"]["verifiedCount"] == 9
        assert r["planets"]["pendingPlanets"] == []

    # Verify Wednesday 2027-04-14 omits Abhijit Muhurtham classically
    apr14 = calculate_daily_panchangam("2027-04-14", CHENNAI_LAT, CHENNAI_LON, TZ, location_id="chennai", engine=eng)
    assert apr14["dailyTimings"]["abhijitMuhurtham"] is None
    assert (apr14["tamilCalendar"]["tamilYear"]["en"], apr14["tamilCalendar"]["tamilMonth"]["en"], apr14["tamilCalendar"]["tamilDay"]) == ("Plavanga", "Chithirai", 1)


def test_4_2027_01_12_sunrise_reproduction_chennai_pollachi_coimbatore():
    """Locks exact canonical KSRI 1962 Ch. III geometric sunrise on 2027-01-12 (no constants modified).
    Documents the 16-minute gap: Coimbatore/Pollachi (~06:49/06:48) vs Chennai (06:39:25) vs Nithra (06:33).
    """
    eng = PureVakyaEngine.create_phase_b5_default()
    ch = calculate_daily_panchangam("2027-01-12", 13.0827, 80.2707, TZ, location_id="chennai", engine=eng)["sunriseSunset"]
    po = calculate_daily_panchangam("2027-01-12", 10.6580, 77.0080, TZ, location_id="pollachi", engine=eng)["sunriseSunset"]
    cb = calculate_daily_panchangam("2027-01-12", 11.0168, 76.9558, TZ, location_id="coimbatore", engine=eng)["sunriseSunset"]

    assert ch["sunriseIst"][11:19] == "06:39:25"
    assert ch["sunsetIst"][11:19] == "17:56:25"
    assert po["sunriseIst"][11:19] == "06:48:21"
    assert po["sunsetIst"][11:19] == "18:13:35"
    assert cb["sunriseIst"][11:19] == "06:49:10"
    assert cb["sunsetIst"][11:19] == "18:13:12"

    # East-to-west longitudinal shift between Chennai and Coimbatore is ~9.75 minutes
    shift_min = _hhmm_to_min(cb["sunriseIst"]) - _hhmm_to_min(ch["sunriseIst"])
    assert 9.5 <= shift_min <= 10.0
    # Remaining Chennai KSRI geometric vs Nithra (06:33 AM) gap is ~6.4 minutes
    gap_ch_nithra = _hhmm_to_min(ch["sunriseIst"]) - (6 * 60 + 33)
    assert 6.0 <= gap_ch_nithra <= 7.0

