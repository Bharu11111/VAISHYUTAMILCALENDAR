"""Phase B2 Automated Tests — Verified Pure Vakya Solar Calculation Engine.

Covers:
  1. Verified First Arya-Siddhanta / Vakyakarana Ch. 1 solar constants & provenance JSON.
  2. Solar Mandaphala symmetry (apogee 78 deg, perigee 258 deg, epicycle 13.5 deg) & Bhujantara identities.
  3. Analytical daily solar motion (Gati) vs centered finite difference across full sidereal year.
  4. All 12 Rasi (Saura-masa) solar durations summing to 365d 15n 31v 15p & Vakyakarana Ch. 1 Bhujantara shifts.
  5. Verified 2026-2027 Tamil Vakya Sankrantis (Makara, Kumbha, Meena, Mesha).
  6. Independent zero-fitted cross-check against verified Nithra Dec 31, 2026 & Jan 2, 2027 captures.
  7. Phase B2 orchestrator safety (Ahargana + Solar operational; Components 4-12 still gated).
"""

from __future__ import annotations

import json
import math
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import pytest

ENGINE_ROOT = Path(__file__).resolve().parents[1]
PYTHON_SRC = ENGINE_ROOT / "python"
if str(PYTHON_SRC) not in sys.path:
    sys.path.insert(0, str(PYTHON_SRC))

from pure_vakya import (  # noqa: E402
    BHUJANTARA_MIN_PER_DEG,
    MAHAYUGA_CIVIL_DAYS,
    MAHAYUGA_SOLAR_REVOLUTIONS,
    MEAN_SOLAR_DAILY_MOTION_DEG,
    PHASE_B2_ENGINE_VERSION,
    SIDEREAL_SOLAR_YEAR_DAYS,
    SOLAR_APOGEE_DEG,
    SOLAR_EPICYCLE_RATIO,
    SOLAR_MANDA_EPICYCLE_DEG,
    ObserverLocation,
    PendingSolarEngine,
    PendingVerificationError,
    PureVakyaEngine,
    VakyakaranaAharganaEngine,
    VakyakaranaSolarEngine,
    compute_mean_solar_longitude_deg,
    compute_solar_bhujantara,
    compute_solar_mandaphala_deg,
    compute_true_solar_state_from_ahargana_days,
    compute_twelve_rasi_solar_durations,
    signed_angle_diff_deg,
)

IST = timezone(timedelta(hours=5, minutes=30))
CHENNAI = ObserverLocation("chennai", "Chennai", "சென்னை", 13.0827, 80.2707, 6.0, "Asia/Kolkata")
POLLACHI = ObserverLocation("pollachi", "Pollachi", "பொள்ளாச்சி", 10.6580, 77.0080, 293.0, "Asia/Kolkata")


def test_1_verified_solar_constants_and_provenance():
    path = ENGINE_ROOT / "data" / "verified" / "solar-arya-vakyakarana.v1.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    assert data["verificationStatus"] == "VERIFIED"
    assert MAHAYUGA_CIVIL_DAYS == 1_577_917_500
    assert MAHAYUGA_SOLAR_REVOLUTIONS == 4_320_000

    # Exact identity: 1,577,917,500 / 4,320,000 == 365d 15n 31v 15p == 365d 6h 12m 30s
    sexagesimal_year = 365.0 + 15.0 / 60.0 + 31.0 / 3600.0 + 15.0 / 216000.0
    hms_year = 365.0 + (6 * 3600 + 12 * 60 + 30) / 86400.0
    assert abs(SIDEREAL_SOLAR_YEAR_DAYS - sexagesimal_year) < 1e-14
    assert abs(SIDEREAL_SOLAR_YEAR_DAYS - hms_year) < 1e-14
    assert SOLAR_APOGEE_DEG == 78.0
    assert SOLAR_MANDA_EPICYCLE_DEG == 13.5
    assert abs(SOLAR_EPICYCLE_RATIO - 0.0375) < 1e-15
    assert BHUJANTARA_MIN_PER_DEG == -4.0

    # Verbatim KSRI 1962 Sanskrit Katapayadi verse table must remain PENDING_VERIFICATION
    pending = data["pendingTranscriptions"]["ksri1962VerbatimSuryavakyaKatapayadiPhrases"]
    assert pending["status"] == "PENDING_VERIFICATION"


def test_2_mandaphala_symmetry_and_bhujantara_identities():
    max_mandaphala = math.degrees(math.asin(SOLAR_EPICYCLE_RATIO))
    assert abs(max_mandaphala - 2.1490956268640184) < 1e-12

    # Apogee (78 deg) and Perigee (258 deg): Mandaphala == 0, Bhujantara == 0
    anom_apo, mp_apo = compute_solar_mandaphala_deg(78.0)
    anom_per, mp_per = compute_solar_mandaphala_deg(258.0)
    assert abs(anom_apo) < 1e-12 and abs(mp_apo) < 1e-12
    assert abs(anom_per - 180.0) < 1e-12 and abs(mp_per) < 1e-12

    # Quarter points: 78 + 90 = 168 deg (+max), 78 + 270 = 348 deg (-max)
    _, mp_q1 = compute_solar_mandaphala_deg(168.0)
    _, mp_q3 = compute_solar_mandaphala_deg(348.0)
    assert abs(mp_q1 - max_mandaphala) < 1e-12
    assert abs(mp_q3 + max_mandaphala) < 1e-12

    # Exact Bhujantara conversion: -4 min/deg == -10 vinazhigai/deg
    b_min, b_vin, b_days = compute_solar_bhujantara(mp_q1)
    assert abs(b_min - (-4.0 * mp_q1)) < 1e-12
    assert abs(b_vin - (-10.0 * mp_q1)) < 1e-12
    assert abs(b_days - (b_min / 1440.0)) < 1e-15

    # Anti-symmetry around apogee: mp(78 + d) == -mp(78 - d)
    for delta in (15.0, 42.5, 78.0, 123.4):
        _, mp_pos = compute_solar_mandaphala_deg((78.0 + delta) % 360.0)
        _, mp_neg = compute_solar_mandaphala_deg((78.0 - delta) % 360.0)
        assert abs(mp_pos + mp_neg) < 1e-12


def test_3_analytical_daily_solar_motion_matches_finite_difference():
    base_ah = 1_872_942.0
    h = 1e-4  # days
    speeds = []
    for step in range(12):
        ah = base_ah + step * (SIDEREAL_SOLAR_YEAR_DAYS / 12.0)
        st = compute_true_solar_state_from_ahargana_days(ah)
        lon_plus = compute_true_solar_state_from_ahargana_days(ah + h).sidereal_longitude_deg
        lon_minus = compute_true_solar_state_from_ahargana_days(ah - h).sidereal_longitude_deg
        fd_speed = signed_angle_diff_deg(lon_plus, lon_minus) / (2.0 * h)
        assert abs(st.daily_motion_deg - fd_speed) < 1e-6
        speeds.append(st.daily_motion_deg)

    # Slowest near apogee (~0.9486 deg/day), fastest near perigee (~1.0226 deg/day)
    assert min(speeds) < 0.955
    assert max(speeds) > 1.018
    assert abs(compute_mean_solar_longitude_deg(0.0) - 0.0) < 1e-12


def test_4_twelve_rasi_solar_durations_sum_and_classical_values():
    durations = compute_twelve_rasi_solar_durations()
    assert len(durations) == 12

    # Exact sidereal solar year sum
    total_days = sum(r.duration_days for r in durations)
    assert abs(total_days - SIDEREAL_SOLAR_YEAR_DAYS) < 1e-11

    # Verified First Arya-Siddhanta / Vakyakarana Ch. 1 Rasi durations (d, n, v)
    expected_dnv = [
        (1, "Chithirai", 30, 55, 30),
        (2, "Vaikasi", 31, 24, 4),
        (3, "Aani", 31, 36, 26),
        (4, "Aadi", 31, 28, 4),
        (5, "Avani", 31, 2, 5),
        (6, "Purattasi", 30, 27, 23),
        (7, "Aippasi", 29, 54, 12),
        (8, "Karthigai", 29, 30, 31),
        (9, "Margazhi", 29, 21, 2),
        (10, "Thai", 29, 27, 24),
        (11, "Maasi", 29, 48, 30),
        (12, "Panguni", 30, 20, 20),
    ]
    for row, (rasi_code, month_en, d, n, v) in zip(durations, expected_dnv):
        assert row.rasi_code == rasi_code
        assert row.tamil_month_en == month_en
        assert (row.days, row.nazhigai, row.vinazhigai) == (d, n, v)

    # Longest solar month is Mithuna (Aani, rasi 3); shortest is Dhanus (Margazhi, rasi 9)
    longest = max(durations, key=lambda r: r.duration_days)
    shortest = min(durations, key=lambda r: r.duration_days)
    assert longest.rasi_code == 3
    assert shortest.rasi_code == 9

    # Independent confirmation of Vakyakarana Ch. 1 Rasi-entry Bhujantara vinazhigai values
    # Vrishabha ~ +16, Mithuna ~ +7, Simha ~ -15, Kanya ~ -21
    assert round(durations[1].entry_bhujantara_vinazhigai) == 16
    assert round(durations[2].entry_bhujantara_vinazhigai) == 7
    assert round(durations[4].entry_bhujantara_vinazhigai) == -15
    assert round(durations[5].entry_bhujantara_vinazhigai) == -21


def test_5_2026_2027_tamil_vakya_sankrantis():
    ah_eng = VakyakaranaAharganaEngine()
    sol_eng = VakyakaranaSolarEngine()

    expected_sankrantis = [
        # (approx_dt_ist, rasi_code, expected_ist_date, min_hour_ist, max_hour_ist)
        (datetime(2026, 1, 14, 12, 0, tzinfo=IST), 10, date(2026, 1, 14), 18, 19),  # Makara 2026 (~18:31 IST -> Thai 1 = Jan 15)
        (datetime(2026, 4, 14, 12, 0, tzinfo=IST), 1, date(2026, 4, 14), 8, 10),    # Mesha 2026 (~09:01 IST -> Chithirai 1 = Apr 14)
        (datetime(2027, 1, 15, 12, 0, tzinfo=IST), 10, date(2027, 1, 15), 0, 2),    # Makara 2027 (~00:44 IST -> Thai 1 = Jan 15)
        (datetime(2027, 2, 13, 12, 0, tzinfo=IST), 11, date(2027, 2, 13), 11, 12),  # Kumbha 2027 (~11:41 IST -> Maasi 1 = Feb 13)
        (datetime(2027, 3, 15, 12, 0, tzinfo=IST), 12, date(2027, 3, 15), 6, 8),    # Meena 2027 (~07:05 IST -> Panguni 1 = Mar 15)
        (datetime(2027, 4, 14, 12, 0, tzinfo=IST), 1, date(2027, 4, 14), 14, 16),   # Mesha 2027 (~15:13 IST -> Chithirai 1 = Apr 14)
    ]

    for approx_dt, rasi_code, exp_date, min_h, max_h in expected_sankrantis:
        snap = ah_eng.compute_ahargana(approx_dt, CHENNAI)
        res = sol_eng.find_sankranti(snap, rasi_code)
        sank_ist = datetime.fromisoformat(res.sankranti_utc_iso).astimezone(IST)
        assert sank_ist.date() == exp_date
        assert min_h <= sank_ist.hour <= max_h

        # Verify True Sun at solved Sankranti Ahargana equals exact boundary longitude
        st = compute_true_solar_state_from_ahargana_days(res.sankranti_kali_ahargana_days)
        err = abs(signed_angle_diff_deg(st.sidereal_longitude_deg, res.target_longitude_deg))
        assert err < 1e-9

    # Reject invalid Rasi codes
    snap_any = ah_eng.compute_ahargana(datetime(2027, 1, 15, 6, 30, tzinfo=IST), POLLACHI)
    with pytest.raises(ValueError):
        sol_eng.find_sankranti(snap_any, 0)
    with pytest.raises(ValueError):
        sol_eng.find_sankranti(snap_any, 13)


def test_6_independent_empirical_crosscheck_against_nithra_captures():
    """Zero-fitted First Arya-Siddhanta / Vakyakarana True Sun vs Nithra's algebraically
    implied Sun longitudes from verified user captures (Dec 31, 2026 & Jan 2, 2027).
    """
    ah_eng = VakyakaranaAharganaEngine()
    sol_eng = VakyakaranaSolarEngine()

    checks = [
        # (timestamp_ist, nithra_implied_sun_deg)
        (datetime(2026, 12, 31, 18, 21, 0, tzinfo=IST), 255.3966),
        (datetime(2027, 1, 2, 18, 34, 0, tzinfo=IST), 257.4501),
    ]
    for dt_ist, implied_sun_deg in checks:
        snap = ah_eng.compute_ahargana(dt_ist, CHENNAI)
        state = sol_eng.compute_solar_state(snap)
        assert state.rasi_code == 9  # Dhanus / Margazhi
        delta_arcmin = abs(signed_angle_diff_deg(state.sidereal_longitude_deg, implied_sun_deg)) * 60.0
        # Pure uncalibrated Arya-Siddhanta matches Nithra implied Sun to ~1.1 arcmin (< 2.0 arcmin)
        assert delta_arcmin < 2.0


def test_7_phase_b2_orchestrator_and_unverified_module_guards():
    assert PHASE_B2_ENGINE_VERSION == "0.3.0-phase-b2-solar"
    engine = PureVakyaEngine.create_phase_b2_default()
    dt = datetime(2027, 1, 2, 6, 30, 0, tzinfo=IST)
    snap = engine.ahargana.compute_ahargana(dt, CHENNAI)
    solar = engine.solar.compute_solar_state(snap)

    assert solar.rasi_code == 9  # Dhanus (Margazhi)
    assert 256.0 < solar.sidereal_longitude_deg < 258.0
    assert 0.94 < solar.daily_motion_deg < 1.03

    # Phase A PendingSolarEngine guard stub remains functional
    with pytest.raises(PendingVerificationError):
        PendingSolarEngine().compute_solar_state(snap)

    # Downstream unverified components (4-12) must still raise PendingVerificationError
    with pytest.raises(PendingVerificationError):
        engine.lunar.compute_lunar_state(snap, solar)
    with pytest.raises(PendingVerificationError):
        engine.planets.compute_nine_planets(dt, CHENNAI)
    with pytest.raises(PendingVerificationError):
        engine.sunrise_sunset.compute_sunrise_sunset(date(2027, 1, 2), CHENNAI)
    with pytest.raises(PendingVerificationError):
        engine.calculate_daily_bundle(date(2027, 1, 2), CHENNAI)
