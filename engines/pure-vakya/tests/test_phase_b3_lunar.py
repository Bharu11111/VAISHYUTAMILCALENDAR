"""Phase B3 Automated Tests — Pure Traditional Vakya Lunar Engine & Limb Evaluators.

Covers:
  1. Verified Vakyakarana Ch. 1 Moon Dhruva (212d 00' 07") & Q1/Q2/Q3 cyclic arcs + 0.00" exact identity.
  2. Canonical Sanskrit Katapayadi decoder verified on all 5 landmark Vararuci Chandravakyas.
  3. Exact Dhruva + Q1/Q2/Q3 base longitude computations across epochs & 2026-2027 benchmark dates.
  4. Strict PendingVerificationError gate: production engine refuses to calculate Moon/Limbs while
     `data/pending/chandravakya-248.pending.json` remains PENDING_VERIFICATION (zero fabrication).
  5. 248-entry ChandravakyaTable validator (enforces count=248, daily speed bounds, Bhavet-Sukham symmetry).
  6. 3-point Newton-Stirling quadratic interpolation continuity & analytical Candra-gati accuracy.
  7. Classical Tithi, Nakshatra, Chandrashtamam (17th-star), Namayogam, and 60-slot Karana rules +
     full civil-day (00:00-23:59 IST) transition scanning (never dropping pre-sunrise transitions).
"""

from __future__ import annotations

import json
import math
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import List

import pytest

ENGINE_ROOT = Path(__file__).resolve().parents[1]
PYTHON_SRC = ENGINE_ROOT / "python"
if str(PYTHON_SRC) not in sys.path:
    sys.path.insert(0, str(PYTHON_SRC))

from pure_vakya import (  # noqa: E402
    CIRCLE_ARCSEC,
    MOON_DHRUVA_ARCSEC,
    MOON_DHRUVA_DEG,
    PHASE_B3_ENGINE_VERSION,
    Q1_ARC_12372_ARCSEC,
    Q2_ARC_3031_ARCSEC,
    Q3_ARC_248_ARCSEC,
    VAKYAKARANA_SHODHYADINA,
    ChandravakyaEntry,
    ChandravakyaTable,
    ObserverLocation,
    PendingVerificationError,
    PureVakyaEngine,
    SunriseSunsetResult,
    VakyakaranaAharganaEngine,
    VakyakaranaLunarEngine,
    VakyakaranaSolarEngine,
    VakyaDataCore,
    VerificationStatus,
    chandrashtamam_nakshatra_code,
    compute_lunar_dhruva_base_arcsec,
    compute_lunar_dhruva_base_deg,
    decode_katapayadi_rdm,
    decompose_vakyakarana_khanda,
    evaluate_instant_limbs,
    evaluate_karana_from_longitudes,
    evaluate_nakshatra_from_longitude,
    evaluate_tithi_from_longitudes,
    evaluate_yoga_from_longitudes,
    karana_code_from_slot,
    signed_angle_diff_deg,
)

IST = timezone(timedelta(hours=5, minutes=30))
CHENNAI = ObserverLocation("chennai", "Chennai", "சென்னை", 13.0827, 80.2707, 6.0, "Asia/Kolkata")


def _build_test_only_symmetric_248_fixture() -> ChandravakyaTable:
    """TEST-ONLY in-memory symmetric 248-entry mathematical harness fixture.
    Strictly NEVER persisted to production data; exists solely to test the 3-point
    quadratic interpolator, symmetry validator, and civil-day limb scanners without
    fabricating Vararuci's real primary table.
    """
    # Construct exact Bhavet-Sukham symmetric sequence with V[248] = 27d 44' = 27.733333 deg
    # Mean step = (9 * 360 + 27.733333333333334) / 248 = 13.176344086 deg/day
    mean_step = (9.0 * 360.0 + (27.0 + 44.0 / 60.0)) / 248.0
    entries: List[ChandravakyaEntry] = []
    for n in range(1, 249):
        # Pure odd-symmetric anomaly term vanishes at n=0, n=124, n=248 -> exact V[n] + V[248-n] == V[248]
        anom_rad = 2.0 * math.pi * (9.0 * n / 248.0)
        deg_raw = (n * mean_step - 5.0 * math.sin(anom_rad)) % 360.0
        total_min = int(round(deg_raw * 60.0)) % (360 * 60)
        rasi = total_min // 1800
        rem = total_min % 1800
        deg = rem // 60
        mins = rem % 60
        entries.append(
            ChandravakyaEntry(
                index=n,
                rasi=rasi,
                degrees=deg,
                minutes=mins,
                decimal_degrees=rasi * 30.0 + deg + mins / 60.0,
            )
        )
    return ChandravakyaTable(entries, source_label="TEST_ONLY_SYMMETRIC_FIXTURE", symmetry_tolerance_arcmin=2.0)


def test_1_verified_vakyakarana_dhruva_and_q1_q2_q3_exact_identities():
    path = ENGINE_ROOT / "data" / "verified" / "lunar-vakyakarana-dhruva.v1.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    assert data["verificationStatus"] == "VERIFIED"

    # Exact published arcseconds from Vakyakarana Ch. 1 / INSA IJHS 2001
    assert MOON_DHRUVA_ARCSEC == 7 * 108000 + 2 * 3600 + 0 * 60 + 7  # 763,207"
    assert Q1_ARC_12372_ARCSEC == 9 * 108000 + 27 * 3600 + 48 * 60 + 10  # 1,072,090"
    assert Q2_ARC_3031_ARCSEC == 11 * 108000 + 7 * 3600 + 31 * 60 + 1  # 1,215,061"
    assert Q3_ARC_248_ARCSEC == 0 * 108000 + 27 * 3600 + 44 * 60 + 6  # 99,846"

    # Exact algebraic consistency proof: 12372 = 4*3031 + 248 => (4*Q2 + Q3) mod 360 == Q1 (0.00" error)
    assert (4 * Q2_ARC_3031_ARCSEC + Q3_ARC_248_ARCSEC) % CIRCLE_ARCSEC == Q1_ARC_12372_ARCSEC

    # Phase D verified promotion of 248 Vararuci table & I.12-14a anomaly-drift rule
    assert data["pendingTranscriptions"]["vararuci248ChandravakyaFullTable"]["status"] == "INDEPENDENTLY_CONFIRMED"
    assert data["pendingTranscriptions"]["khandasesaAnomalyDriftCorrection"]["status"] == "INDEPENDENTLY_CONFIRMED"


def test_2_katapayadi_decoder_matches_all_five_verified_vararuci_landmarks():
    landmarks = [
        ("gīr naḥ śreyaḥ", (0, 12, 3)),      # #1
        ("dhenavaḥ śrīḥ", (0, 24, 9)),       # #2
        ("rudrastu namyaḥ", (1, 6, 22)),     # #3
        ("kaveḥ śākyam", (0, 15, 41)),       # #247
        ("bhavet sukham", (0, 27, 44)),      # #248
    ]
    decoded = {}
    for phrase, expected_rdm in landmarks:
        r, d, m, dec = decode_katapayadi_rdm(phrase)
        assert (r, d, m) == expected_rdm
        assert abs(dec - (r * 30.0 + d + m / 60.0)) < 1e-12
        decoded[phrase] = dec

    # Exact Bhavet-Sukham landmark symmetry: V[1] + V[247] == V[248]
    assert abs((decoded["gīr naḥ śreyaḥ"] + decoded["kaveḥ śākyam"]) - decoded["bhavet sukham"]) < 1e-12


def test_3_exact_dhruva_base_longitude_across_epochs_and_2026_2027():
    # At Vakyakarana epoch (1282-05-22 Julian, k = 0): Dhruva = 212d 00' 07" exact
    kh0 = decompose_vakyakarana_khanda(VAKYAKARANA_SHODHYADINA)
    assert compute_lunar_dhruva_base_arcsec(kh0) == MOON_DHRUVA_ARCSEC
    assert abs(compute_lunar_dhruva_base_deg(kh0) - MOON_DHRUVA_DEG) < 1e-15

    # Exact cycle advances for k = 248, 3031, 12372
    assert (compute_lunar_dhruva_base_arcsec(decompose_vakyakarana_khanda(VAKYAKARANA_SHODHYADINA + 248)) - MOON_DHRUVA_ARCSEC) % CIRCLE_ARCSEC == Q3_ARC_248_ARCSEC
    assert (compute_lunar_dhruva_base_arcsec(decompose_vakyakarana_khanda(VAKYAKARANA_SHODHYADINA + 3031)) - MOON_DHRUVA_ARCSEC) % CIRCLE_ARCSEC == Q2_ARC_3031_ARCSEC
    assert (compute_lunar_dhruva_base_arcsec(decompose_vakyakarana_khanda(VAKYAKARANA_SHODHYADINA + 12372)) - MOON_DHRUVA_ARCSEC) % CIRCLE_ARCSEC == Q1_ARC_12372_ARCSEC

    # 2026-12-31 (ah=1,872,940, k=271,956, Q1=21, Q2=4, Q3=0): 255d 55' 41" = 921,341"
    kh_dec31 = decompose_vakyakarana_khanda(1_872_940)
    assert compute_lunar_dhruva_base_arcsec(kh_dec31) == 255 * 3600 + 55 * 60 + 41


def test_4_strict_production_gate_blocks_unverified_and_unlocks_verified_248():
    assert PHASE_B3_ENGINE_VERSION == "0.4.0-phase-b3-lunar-and-limbs"
    # 1. With default Phase D DataCore (KSRI 1962 248 table INDEPENDENTLY_CONFIRMED), Moon & all 4 limbs are LIVE
    engine = PureVakyaEngine.create_phase_b3_default()
    dt = datetime(2027, 1, 2, 6, 30, 0, tzinfo=IST)
    snap = engine.ahargana.compute_ahargana(dt, CHENNAI)
    sol = engine.solar.compute_solar_state(snap)
    assert snap.kali_ahargana_int == 1_872_942
    assert sol.rasi_code == 9

    lun = engine.lunar.compute_lunar_state(snap, sol)
    assert 0.0 <= lun.sidereal_longitude_deg < 360.0
    assert lun.nakshatra_code == 15  # Swathi on 2027-01-02 sunrise

    sr_stub = SunriseSunsetResult(
        sunrise_ist=datetime(2027, 1, 2, 6, 30, 0, tzinfo=IST),
        sunset_ist=datetime(2027, 1, 2, 17, 54, 0, tzinfo=IST),
        dinardha_nazhigai=14.25,
        carantara_minutes=-15.0,
        bhujantara_minutes=sol.bhujantara_minutes,
        desantara_minutes=snap.desantara_minutes,
    )
    assert engine.tithi.compute_day_tithi(date(2027, 1, 2), CHENNAI, sr_stub).sunrise_tithi_code == 25
    # Full daily bundle still blocked while Appendix III Grahavakyas remain PENDING_VERIFICATION
    with pytest.raises(PendingVerificationError):
        engine.calculate_daily_bundle(date(2027, 1, 2), CHENNAI)

    # 2. Strict gate check: an explicitly pending DataCore MUST still raise PendingVerificationError
    class _PendingOnlyCore(VakyaDataCore):
        def load_manifest(self): return {}
        def list_table_ids(self): return ["vararuci_chandravakya_248"]
        def get_table_status(self, table_id): return VerificationStatus.PENDING_VERIFICATION
        def load_raw_table(self, table_id): return {}
        def require_verified_table(self, table_id):
            raise PendingVerificationError("VakyaDataCore", f"Table '{table_id}' is PENDING_VERIFICATION")

    gated_engine = PureVakyaEngine.create_phase_b3_default(data_core=_PendingOnlyCore())
    for fn in (
        lambda: gated_engine.lunar.compute_lunar_state(snap, sol),
        lambda: gated_engine.tithi.compute_day_tithi(date(2027, 1, 2), CHENNAI, sr_stub),
        lambda: gated_engine.nakshatra.compute_day_nakshatra(date(2027, 1, 2), CHENNAI, sr_stub),
        lambda: gated_engine.yoga.compute_day_yoga(date(2027, 1, 2), CHENNAI, sr_stub),
        lambda: gated_engine.karana.compute_day_karana(date(2027, 1, 2), CHENNAI, sr_stub),
    ):
        with pytest.raises(PendingVerificationError):
            fn()


def test_5_chandravakya_table_validator_rejects_broken_symmetry_and_speed():
    fixture = _build_test_only_symmetric_248_fixture()
    assert fixture.get_longitude_deg(0) == 0.0
    assert abs(fixture.get_longitude_deg(248) - (27.0 + 44.0 / 60.0)) < 1e-9

    # Corrupt entry #1 by +10 minutes -> symmetry check MUST reject
    bad_entries = [fixture.get_entry(i) for i in range(1, 249)]
    e0 = bad_entries[0]
    bad_entries[0] = ChandravakyaEntry(
        index=1,
        rasi=e0.rasi,
        degrees=e0.degrees,
        minutes=e0.minutes + 10,
        decimal_degrees=e0.decimal_degrees + 10.0 / 60.0,
    )
    with pytest.raises(ValueError, match="Vararuci symmetry failed"):
        ChandravakyaTable(bad_entries, symmetry_tolerance_arcmin=2.0)

    # Wrong count MUST reject
    with pytest.raises(ValueError, match="exactly 248"):
        ChandravakyaTable(bad_entries[:247])


def test_6_quadratic_lunar_interpolation_continuity_and_gati_accuracy():
    fixture = _build_test_only_symmetric_248_fixture()
    sol_eng = VakyakaranaSolarEngine()
    lun_eng = VakyakaranaLunarEngine(chandravakya_table=fixture)

    # Test continuity across an exact 248-day cycle boundary (r3=247 -> r3=0 -> r3=1)
    ah_boundary = VAKYAKARANA_SHODHYADINA + 248
    sol_b = sol_eng.compute_solar_state(
        VakyakaranaAharganaEngine().compute_ahargana(datetime(2027, 1, 2, 6, 30, tzinfo=IST), CHENNAI)
    )
    st_before = lun_eng.compute_lunar_state_from_ahargana_days(ah_boundary - 1e-7, sol_b)
    st_at = lun_eng.compute_lunar_state_from_ahargana_days(float(ah_boundary), sol_b)
    st_after = lun_eng.compute_lunar_state_from_ahargana_days(ah_boundary + 1e-7, sol_b)

    assert abs(signed_angle_diff_deg(st_before.sidereal_longitude_deg, st_at.sidereal_longitude_deg)) < 1e-4
    assert abs(signed_angle_diff_deg(st_after.sidereal_longitude_deg, st_at.sidereal_longitude_deg)) < 1e-4
    assert st_at.chandravakya_index == 0
    assert st_at.vakya_value_deg == 0.0

    # Verify analytical daily_motion_deg matches finite difference across mid-day fraction f=0.45
    ah_mid = 1_872_940.45
    h = 1e-4
    st_mid = lun_eng.compute_lunar_state_from_ahargana_days(ah_mid, sol_b)
    lon_p = lun_eng.compute_lunar_state_from_ahargana_days(ah_mid + h, sol_b).sidereal_longitude_deg
    lon_m = lun_eng.compute_lunar_state_from_ahargana_days(ah_mid - h, sol_b).sidereal_longitude_deg
    fd_gati = signed_angle_diff_deg(lon_p, lon_m) / (2.0 * h)
    assert abs(st_mid.daily_motion_deg - fd_gati) < 1e-5
    assert 11.5 < st_mid.daily_motion_deg < 15.3


def test_7_classical_limbs_nithra_boundaries_and_full_civil_day_scanning():
    # Direct boundary verification against verified Nithra Dec 31, 2026 & Jan 2, 2027 values:
    # 1. Krishna Ashtami (23) -> Navami (24) at elongation 276 deg; Kaulava (3) -> Taitula (4)
    t_before = evaluate_tithi_from_longitudes(255.3966, (255.3966 + 275.95) % 360.0)
    t_after = evaluate_tithi_from_longitudes(255.3966, (255.3966 + 276.05) % 360.0)
    assert t_before[0] == 23 and t_before[1] == "KRISHNA"
    assert t_after[0] == 24 and t_after[1] == "KRISHNA"
    assert evaluate_karana_from_longitudes(255.3966, (255.3966 + 275.95) % 360.0)[1] == 3  # Kaulava
    assert evaluate_karana_from_longitudes(255.3966, (255.3966 + 276.05) % 360.0)[1] == 4  # Taitula

    # 2. Hastham (13) -> Chithirai (14) at 173.3333 deg; Chandrashtamam Sathayam (24) -> Poorattathi (25)
    assert evaluate_nakshatra_from_longitude(173.30)[0] == 13
    assert evaluate_nakshatra_from_longitude(173.30)[3] == 24
    assert evaluate_nakshatra_from_longitude(173.36)[0] == 14
    assert evaluate_nakshatra_from_longitude(173.36)[3] == 25

    # 3. Swathi (15) -> Visakam (16) at 200.0 deg; Chandrashtamam Uthirattathi (26) -> Revathi (27)
    assert chandrashtamam_nakshatra_code(15) == 26
    assert chandrashtamam_nakshatra_code(16) == 27

    # 4. All 60 Karana slots (fixed + repeating movable)
    assert karana_code_from_slot(0) == 11   # Kimstughna
    assert karana_code_from_slot(1) == 1    # Bava
    assert karana_code_from_slot(56) == 7   # Vishti
    assert karana_code_from_slot(57) == 8   # Shakuni
    assert karana_code_from_slot(58) == 9   # Chatushpada
    assert karana_code_from_slot(59) == 10  # Naga

    # 5. Full civil-day scanner with injected test-only fixture returns valid contiguous segments
    fixture = _build_test_only_symmetric_248_fixture()
    eng = PureVakyaEngine.create_phase_b3_default(chandravakya_table=fixture)
    sr_stub = SunriseSunsetResult(
        sunrise_ist=datetime(2027, 1, 2, 6, 30, 0, tzinfo=IST),
        sunset_ist=datetime(2027, 1, 2, 17, 54, 0, tzinfo=IST),
        dinardha_nazhigai=14.25,
        carantara_minutes=-15.0,
        bhujantara_minutes=-2.7,
        desantara_minutes=18.0,
    )
    t_day = eng.tithi.compute_day_tithi(date(2027, 1, 2), CHENNAI, sr_stub)
    n_day = eng.nakshatra.compute_day_nakshatra(date(2027, 1, 2), CHENNAI, sr_stub)
    y_day = eng.yoga.compute_day_yoga(date(2027, 1, 2), CHENNAI, sr_stub)
    k_day = eng.karana.compute_day_karana(date(2027, 1, 2), CHENNAI, sr_stub)

    assert len(t_day.segments) >= 1 and t_day.segments[0].starts_at_ist is None and t_day.segments[-1].ends_at_ist is None
    assert len(n_day.segments) == len(n_day.chandrashtamam_nakshatra_segments)
    assert len(y_day.segments) >= 1
    assert len(k_day.segments) >= 2  # Every 24h day spans at least 2 half-tithi Karanas

    # Instant snapshot helper agrees with sunrise values
    snap = eng.ahargana.compute_ahargana(sr_stub.sunrise_ist, CHENNAI)
    sol = eng.solar.compute_solar_state(snap)
    lun = eng.lunar.compute_lunar_state(snap, sol)
    inst = evaluate_instant_limbs(sol, lun)
    assert inst.tithi_code == t_day.sunrise_tithi_code
    assert inst.nakshatra_code == n_day.sunrise_nakshatra_code
    assert inst.yoga_code == y_day.sunrise_yoga_code
    assert inst.karana_code == k_day.sunrise_karana_code
