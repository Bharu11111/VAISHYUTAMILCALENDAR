"""Phase B1 Automated Tests — Verified Traditional Vakyakarana Ahargana Foundation.

Covers:
  1. Verified historical epochs (Kali Yuga 18 Feb 3102 BCE Julian & Vakyakarana 22 May 1282 CE Julian).
  2. Proleptic Gregorian & Julian calendar conversions, leap-year edge cases, and 1582 Gregorian reform boundary.
  3. Exact Euclidean Vakyakarana Khanda reduction (1600984 / 12372 / 3031 / 248) including negative pre-1282 dates & exact cycle boundaries.
  4. Fractional Ahargana (Audayika sunrise vs Ardharatrika midnight) and Desantara longitude corrections.
  5. All 7 Chennai 2026-2027 benchmark dates & timezone-safety checks.
  6. Phase B1 orchestrator safety (Ahargana operational; unverified Phase B2+ engines still raise PendingVerificationError).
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
    CYCLE_248_DAYS,
    CYCLE_3031_DAYS,
    CYCLE_12372_DAYS,
    DESANTARA_MIN_PER_DEG,
    KALI_EPOCH_JD_LMT_MIDNIGHT,
    KALI_EPOCH_JD_LMT_SUNRISE,
    KALI_EPOCH_JDN,
    UJJAIN_PRIME_MERIDIAN_DEG,
    VAKYAKARANA_SHODHYADINA,
    ObserverLocation,
    PendingVerificationError,
    PureVakyaEngine,
    VakyakaranaAharganaEngine,
    compute_desantara,
    decompose_vakyakarana_khanda,
    gregorian_to_jdn,
    historical_to_jdn,
    jdn_from_kali_ahargana_int,
    jdn_to_gregorian,
    jdn_to_julian,
    julian_to_jdn,
    kali_ahargana_int_from_jdn,
    kali_epoch_jd_utc,
    weekday_index_from_jdn,
)

IST = timezone(timedelta(hours=5, minutes=30))
CHENNAI = ObserverLocation("chennai", "Chennai", "சென்னை", 13.0827, 80.2707, 6.0, "Asia/Kolkata")
POLLACHI = ObserverLocation("pollachi", "Pollachi", "பொள்ளாச்சி", 10.6580, 77.0080, 293.0, "Asia/Kolkata")
UJJAIN = ObserverLocation("ujjain", "Ujjain", "உஜ்ஜயினி", 23.1765, UJJAIN_PRIME_MERIDIAN_DEG, 494.0, "Asia/Kolkata")


def test_1_verified_constants_artifact_and_provenance():
    path = ENGINE_ROOT / "data" / "verified" / "ahargana-constants.v1.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    assert data["verificationStatus"] == "VERIFIED"
    assert KALI_EPOCH_JDN == 588466
    assert KALI_EPOCH_JD_LMT_MIDNIGHT == 588465.5
    assert KALI_EPOCH_JD_LMT_SUNRISE == 588465.75
    assert VAKYAKARANA_SHODHYADINA == 1600984
    assert CYCLE_12372_DAYS == 12372
    assert CYCLE_3031_DAYS == 3031
    assert CYCLE_248_DAYS == 248
    assert DESANTARA_MIN_PER_DEG == 4.0
    # Nithra proprietary meridian remains explicitly unverified (null)
    assert data["constants"]["referenceMeridians"]["nithraProprietaryMeridianLonDeg"] is None
    assert data["constants"]["referenceMeridians"]["nithraMeridianStatus"] == "PENDING_VERIFICATION"


def test_2_kali_yuga_and_vakyakarana_1282_epochs():
    # Kali Yuga Epoch: Friday, 18 Feb 3102 BCE (astronomical Julian year -3101)
    j_kali = julian_to_jdn(-3101, 2, 18)
    assert j_kali == 588466
    assert weekday_index_from_jdn(j_kali) == 4  # Friday
    assert kali_ahargana_int_from_jdn(j_kali) == 0
    assert jdn_to_julian(j_kali) == (-3101, 2, 18)

    # Vakyakarana Moon-Apogee Epoch: Friday, 22 May 1282 CE (Julian)
    j_vk = julian_to_jdn(1282, 5, 22)
    assert j_vk == 2189450
    assert weekday_index_from_jdn(j_vk) == 4  # Friday (1,600,984 % 7 == 0)
    assert kali_ahargana_int_from_jdn(j_vk) == 1600984
    assert jdn_to_julian(j_vk) == (1282, 5, 22)

    k_epoch = decompose_vakyakarana_khanda(1600984)
    assert (k_epoch.khanda_int, k_epoch.q1_12372, k_epoch.q2_3031, k_epoch.q3_248, k_epoch.chandravakya_index) == (
        0,
        0,
        0,
        0,
        0,
    )


def test_3_gregorian_reform_and_leap_year_boundaries():
    # Last Julian day (Thu 1582-10-04) -> First Gregorian day (Fri 1582-10-15)
    j_last_jul, cal1 = historical_to_jdn(1582, 10, 4)
    j_first_greg, cal2 = historical_to_jdn(1582, 10, 15)
    assert cal1 == "JULIAN" and cal2 == "GREGORIAN"
    assert j_last_jul == 2299160 and weekday_index_from_jdn(j_last_jul) == 3  # Thu
    assert j_first_greg == 2299161 and weekday_index_from_jdn(j_first_greg) == 4  # Fri
    assert j_first_greg - j_last_jul == 1

    # Non-existent gap dates must raise ValueError
    with pytest.raises(ValueError):
        historical_to_jdn(1582, 10, 10)

    # Gregorian century leap-year rules
    assert gregorian_to_jdn(1900, 3, 1) - gregorian_to_jdn(1900, 2, 28) == 1
    with pytest.raises(ValueError):
        gregorian_to_jdn(1900, 2, 29)
    with pytest.raises(ValueError):
        gregorian_to_jdn(2100, 2, 29)
    assert gregorian_to_jdn(2000, 3, 1) - gregorian_to_jdn(2000, 2, 28) == 2  # 2000 is leap
    assert gregorian_to_jdn(2028, 2, 29) - gregorian_to_jdn(2028, 2, 28) == 1
    assert julian_to_jdn(1900, 2, 29) - julian_to_jdn(1900, 2, 28) == 1  # Julian 1900 is leap

    # J2000.0 civil date: Saturday 2000-01-01 -> JDN 2451545
    assert gregorian_to_jdn(2000, 1, 1) == 2451545
    assert weekday_index_from_jdn(2451545) == 5  # Saturday


def test_4_jdn_and_kali_round_trip_across_five_millennia():
    sample_jdns = [588466, 1721424, 2189450, 2299160, 2299161, 2415021, 2451545, 2461406, 2500000]
    for jdn in sample_jdns:
        gy, gm, gd = jdn_to_gregorian(jdn)
        assert gregorian_to_jdn(gy, gm, gd) == jdn
        jy, jm, jd = jdn_to_julian(jdn)
        assert julian_to_jdn(jy, jm, jd) == jdn
        ah = kali_ahargana_int_from_jdn(jdn)
        assert jdn_from_kali_ahargana_int(ah) == jdn


def test_5_khanda_euclidean_invariants_and_cycle_boundaries():
    test_khanda_values = [-1600984, -1000, -1, 0, 1, 247, 248, 249, 3030, 3031, 3032, 12371, 12372, 12373, 271956, 271971]
    for k in test_khanda_values:
        dec = decompose_vakyakarana_khanda(VAKYAKARANA_SHODHYADINA + k)
        assert dec.khanda_int == k
        assert 0 <= dec.chandravakya_index <= 247
        assert 0 <= dec.q2_3031 <= 4
        assert 0 <= dec.q3_248 <= 12
        reconstructed = (
            dec.q1_12372 * CYCLE_12372_DAYS
            + dec.q2_3031 * CYCLE_3031_DAYS
            + dec.q3_248 * CYCLE_248_DAYS
            + dec.chandravakya_index
        )
        assert reconstructed == k


def test_6_fractional_ahargana_audayika_vs_ardharatrika_and_desantara():
    eng_sr = VakyakaranaAharganaEngine(reference_meridian_deg=UJJAIN_PRIME_MERIDIAN_DEG, epoch_convention="AUDAYIKA")
    eng_mid = VakyakaranaAharganaEngine(reference_meridian_deg=UJJAIN_PRIME_MERIDIAN_DEG, epoch_convention="ARDHARATRIKA")

    # Mean sunrise (06:00 LMT) at Ujjain (75d46m E -> LMT = UTC + 5h 03m 04s)
    ujjain_lmt_offset = timezone(timedelta(seconds=round(UJJAIN_PRIME_MERIDIAN_DEG * 240)))
    dt_ujjain_sr = datetime(2027, 1, 2, 6, 0, 0, tzinfo=ujjain_lmt_offset)
    dt_ujjain_mid = datetime(2027, 1, 2, 0, 0, 0, tzinfo=ujjain_lmt_offset)

    snap_sr = eng_sr.compute_ahargana(dt_ujjain_sr, UJJAIN)
    snap_mid = eng_mid.compute_ahargana(dt_ujjain_mid, UJJAIN)
    snap_sr_at_mid = eng_sr.compute_ahargana(dt_ujjain_mid, UJJAIN)

    # At Ujjain mean sunrise, Audayika fractional Ahargana equals exact integer Ahargana (1,872,942.0)
    assert snap_sr.kali_ahargana_int == 1872942
    assert abs(snap_sr.kali_ahargana_days - 1872942.0) < 1e-6
    assert abs(snap_mid.kali_ahargana_days - 1872942.0) < 1e-6
    # Audayika is 0.25 day (6h) later than Ardharatrika
    assert abs((snap_mid.kali_ahargana_days - snap_sr_at_mid.kali_ahargana_days) - 0.25) < 1e-12
    assert abs(kali_epoch_jd_utc(UJJAIN_PRIME_MERIDIAN_DEG, "AUDAYIKA") - kali_epoch_jd_utc(UJJAIN_PRIME_MERIDIAN_DEG, "ARDHARATRIKA") - 0.25) < 1e-12

    # Desantara checks
    des_uj, naz_uj = compute_desantara(UJJAIN_PRIME_MERIDIAN_DEG, UJJAIN_PRIME_MERIDIAN_DEG)
    assert des_uj == 0.0 and naz_uj == 0.0
    des_ch, naz_ch = compute_desantara(CHENNAI.longitude, UJJAIN_PRIME_MERIDIAN_DEG)
    assert abs(des_ch - (80.2707 - UJJAIN_PRIME_MERIDIAN_DEG) * 4.0) < 1e-9
    assert abs(naz_ch - des_ch / 24.0) < 1e-12
    des_po, _ = compute_desantara(POLLACHI.longitude, UJJAIN_PRIME_MERIDIAN_DEG)
    assert des_ch > des_po > 0.0  # Chennai is east of Pollachi; both east of Ujjain

    # Timezone-naive datetime must raise ValueError
    with pytest.raises(ValueError):
        eng_sr.compute_ahargana(datetime(2027, 1, 2, 6, 30, 0), CHENNAI)


def test_7_chennai_seven_benchmark_dates_and_phase_b1_orchestrator_guards():
    engine = PureVakyaEngine.create_phase_b1_default()
    expected_rows = [
        (date(2026, 12, 31), 2461406, 1872940, 271956, 21, 4, 0, 20, 3),  # Thu
        (date(2027, 1, 2), 2461408, 1872942, 271958, 21, 4, 0, 22, 5),    # Sat
        (date(2027, 1, 15), 2461421, 1872955, 271971, 21, 4, 0, 35, 4),   # Fri
        (date(2027, 2, 1), 2461438, 1872972, 271988, 21, 4, 0, 52, 0),    # Mon
        (date(2027, 2, 15), 2461452, 1872986, 272002, 21, 4, 0, 66, 0),   # Mon
        (date(2027, 3, 1), 2461466, 1873000, 272016, 21, 4, 0, 80, 0),    # Mon
        (date(2027, 3, 15), 2461480, 1873014, 272030, 21, 4, 0, 94, 0),   # Mon
    ]
    for d, jdn, ah_int, kh, q1, q2, q3, r3, wd in expected_rows:
        snap = engine.ahargana.compute_ahargana(datetime(d.year, d.month, d.day, 6, 30, 0, tzinfo=IST), CHENNAI)
        assert snap.jdn == jdn
        assert snap.kali_ahargana_int == ah_int
        assert snap.khanda_int == kh
        assert (snap.q1_12372, snap.q2_3031, snap.q3_248, snap.chandravakya_index) == (q1, q2, q3, r3)
        assert snap.weekday_index == wd

    # Unverified downstream engines must remain safely blocked
    with pytest.raises(PendingVerificationError):
        engine.calculate_daily_bundle(date(2027, 1, 2), CHENNAI)
