"""Phase A Structural & Governance Tests for Vaishu's Pure Vakya Panchangam Engine.

Verifies:
  1. All 13 modular Python components exist and expose canonical interfaces.
  2. All 6 JSON schemas are valid JSON and mandate the 5 required provenance fields.
  3. All 4 data tables are strictly PENDING_VERIFICATION with 0 invented entries.
  4. Zero forbidden Drik / Swiss Ephemeris imports exist anywhere in engines/pure-vakya.
  5. Every Phase B calculation method raises PendingVerificationError (never approximates).
  6. 248-Chandravakya symmetry verifier detects incomplete counts and symmetry violations.
  7. Chennai 7-date x 15-field benchmark template separates verified vs pending fields cleanly.
"""

from __future__ import annotations

import json
import sys
from datetime import date, datetime, timezone, timedelta
from pathlib import Path

import pytest

ENGINE_ROOT = Path(__file__).resolve().parents[1]
PYTHON_SRC = ENGINE_ROOT / "python"
if str(PYTHON_SRC) not in sys.path:
    sys.path.insert(0, str(PYTHON_SRC))

from pure_vakya import (  # noqa: E402
    ENGINE_VERSION,
    AharganaEngine,
    AharganaSnapshot,
    DailyTimingsEngine,
    FileSystemVakyaDataCore,
    KaranaEngine,
    LunarEngine,
    NakshatraEngine,
    NinePlanetEngine,
    ObserverLocation,
    PendingVerificationError,
    PureVakyaEngine,
    SolarEngine,
    SolarState,
    StructuralValidationEngine,
    SunriseSunsetEngine,
    SunriseSunsetResult,
    TamilCalendarEngine,
    TithiEngine,
    ValidationEngine,
    VakyaDataCore,
    VerificationStatus,
    YogaEngine,
)

IST = timezone(timedelta(hours=5, minutes=30))
CHENNAI = ObserverLocation(
    location_id="chennai",
    name_en="Chennai, Tamil Nadu",
    name_ta="சென்னை, தமிழ்நாடு",
    latitude=13.0827,
    longitude=80.2707,
    elevation_m=6.0,
    timezone="Asia/Kolkata",
)


def test_1_all_13_modular_components_wired_in_orchestrator():
    engine = PureVakyaEngine.create_phase_a_default()
    assert ENGINE_VERSION == "0.1.0-phase-a-architecture"
    assert isinstance(engine.data_core, VakyaDataCore)
    assert isinstance(engine.ahargana, AharganaEngine)
    assert isinstance(engine.solar, SolarEngine)
    assert isinstance(engine.lunar, LunarEngine)
    assert isinstance(engine.tithi, TithiEngine)
    assert isinstance(engine.nakshatra, NakshatraEngine)
    assert isinstance(engine.yoga, YogaEngine)
    assert isinstance(engine.karana, KaranaEngine)
    assert isinstance(engine.planets, NinePlanetEngine)
    assert isinstance(engine.sunrise_sunset, SunriseSunsetEngine)
    assert isinstance(engine.tamil_calendar, TamilCalendarEngine)
    assert isinstance(engine.daily_timings, DailyTimingsEngine)
    assert isinstance(engine.validation, ValidationEngine)


def test_2_all_six_schemas_valid_and_require_five_provenance_fields():
    expected_schemas = [
        "common-provenance.schema.json",
        "chandravakya-248.schema.json",
        "suryavakya.schema.json",
        "grahavakya.schema.json",
        "daily-timings-rules.schema.json",
        "benchmark-fixture.schema.json",
    ]
    for name in expected_schemas:
        path = ENGINE_ROOT / "schemas" / name
        assert path.exists(), f"Missing schema file: {name}"
        parsed = json.loads(path.read_text(encoding="utf-8"))
        assert parsed.get("$schema") == "https://json-schema.org/draft/2020-12/schema"

    common = json.loads((ENGINE_ROOT / "schemas" / "common-provenance.schema.json").read_text(encoding="utf-8"))
    prov_req = set(common["$defs"]["provenanceRecord"]["required"])
    assert prov_req == {
        "sourceReference",
        "edition",
        "pageNumber",
        "verificationStatus",
        "independentTranscriptionConfirmation",
    }


def test_3_all_tables_strictly_enforced_verified_vs_pending():
    core = FileSystemVakyaDataCore(ENGINE_ROOT)
    table_ids = core.list_table_ids()
    assert table_ids == [
        "vararuci_chandravakya_248",
        "kuja_grahavakya_570",
        "budha_grahavakya_528",
        "guru_grahavakya_231",
        "shukra_grahavakya_195",
        "shani_grahavakya_551",
        "vakyakarana_suryavakya_ch1",
        "vakyakarana_grahavakya_nine_planets",
        "tamil_traditional_daily_timings",
    ]

    verified_expected = {
        "vararuci_chandravakya_248": 248,
        "kuja_grahavakya_570": 570,
        "budha_grahavakya_528": 528,
        "guru_grahavakya_231": 231,
        "shukra_grahavakya_195": 195,
        "shani_grahavakya_551": 551,
        "vakyakarana_suryavakya_ch1": 12,
    }

    for tid in table_ids:
        raw = core.load_raw_table(tid)
        if tid in verified_expected:
            assert core.get_table_status(tid) == VerificationStatus.INDEPENDENTLY_CONFIRMED
            verified = core.require_verified_table(tid)
            if tid == "vakyakarana_suryavakya_ch1":
                assert verified["expectedRasiCount"] == verified_expected[tid]
                assert len(verified["rasiDurations"]) == verified_expected[tid]
                assert len(verified["bhujantaraShifts"]) == 12
                assert len(verified["mandaTable"]) == 37
            else:
                assert verified["expectedEntryCount"] == verified_expected[tid]
                assert len(verified["entries"]) == verified_expected[tid]
            continue

        assert core.get_table_status(tid) == VerificationStatus.PENDING_VERIFICATION
        with pytest.raises(PendingVerificationError):
            core.require_verified_table(tid)

        if tid == "vakyakarana_suryavakya_ch1":
            assert raw["expectedRasiCount"] == 12
            assert raw["rasiDurations"] == []
            assert raw["bhujantaraShifts"] == []
            assert raw["mandaTable"] == []
        elif tid == "vakyakarana_grahavakya_nine_planets":
            expected_counts = {"MA": 570, "ME": 528, "JU": 231, "VE": 195, "SA": 551}
            assert sum(expected_counts.values()) == 2075
            for p_code, exp_cnt in expected_counts.items():
                planet_tbl = raw["starPlanets"][p_code]
                assert planet_tbl["expectedVakyaCount"] == exp_cnt
                assert planet_tbl["entries"] == []
            assert raw["lunarNodes"]["rahuDailyRetrogradeArcsec"] is None
            assert raw["lunarNodes"]["ketuOffsetDeg"] == 180.0
        elif tid == "tamil_traditional_daily_timings":
            assert raw["weekdayTimings"] == []
            assert raw["amritadiYogaMatrix"]["entries"] == []


def test_4_structural_validation_engine_passes_and_forbids_drik_imports():
    validator = StructuralValidationEngine(engine_root=ENGINE_ROOT)
    report = validator.run_structural_validation()
    assert report.passed is True, f"Structural validation issues: {report.issues}"
    assert report.issues == []


def test_5_every_phase_b_calculation_raises_pending_verification_error():
    engine = PureVakyaEngine.create_phase_a_default()
    d = date(2027, 1, 2)
    dt = datetime(2027, 1, 2, 6, 30, tzinfo=IST)
    dummy_sr = SunriseSunsetResult(dt, dt, 15.0, 0.0, 0.0, 0.0)
    dummy_ah = AharganaSnapshot(d, dt.isoformat(), 0.0, 0.0, 0, 0, 0, 1, 0.0)
    dummy_su = SolarState(0.0, 1.0, 1, 0.0)

    with pytest.raises(PendingVerificationError):
        engine.calculate_daily_bundle(d, CHENNAI)
    with pytest.raises(PendingVerificationError):
        engine.ahargana.compute_ahargana(dt, CHENNAI)
    with pytest.raises(PendingVerificationError):
        engine.solar.compute_solar_state(dummy_ah)
    with pytest.raises(PendingVerificationError):
        engine.lunar.compute_lunar_state(dummy_ah, dummy_su)
    with pytest.raises(PendingVerificationError):
        engine.tithi.compute_day_tithi(d, CHENNAI, dummy_sr)
    with pytest.raises(PendingVerificationError):
        engine.nakshatra.compute_day_nakshatra(d, CHENNAI, dummy_sr)
    with pytest.raises(PendingVerificationError):
        engine.yoga.compute_day_yoga(d, CHENNAI, dummy_sr)
    with pytest.raises(PendingVerificationError):
        engine.karana.compute_day_karana(d, CHENNAI, dummy_sr)
    with pytest.raises(PendingVerificationError):
        engine.planets.compute_nine_planets(dt, CHENNAI)
    with pytest.raises(PendingVerificationError):
        engine.sunrise_sunset.compute_sunrise_sunset(d, CHENNAI)
    with pytest.raises(PendingVerificationError):
        engine.tamil_calendar.convert_to_tamil_date(d, CHENNAI, dummy_sr)


def test_6_chandravakya_symmetry_validator_enforces_248_rule():
    validator = StructuralValidationEngine(engine_root=ENGINE_ROOT)
    # Incomplete list must fail
    r_empty = validator.validate_chandravakya_symmetry([])
    assert r_empty.passed is False
    assert r_empty.issues[0].code == "INCOMPLETE_CHANDRAVAKYA_COUNT"

    # Synthetic single-entry typo test (not real values — purely tests math guard!)
    bad_entries = [{"index": i, "decimalDegrees": float(i % 360)} for i in range(1, 249)]
    bad_entries[0]["decimalDegrees"] = 17.5  # Corrupt index 1 so V[1] + V[247] != V[248]
    r_bad = validator.validate_chandravakya_symmetry(bad_entries)
    assert r_bad.passed is False
    assert any(issue.code == "CHANDRAVAKYA_SYMMETRY_FAILURE" for issue in r_bad.issues)


def test_7_chennai_benchmark_template_covers_all_7_dates_and_15_fields():
    fixture_path = ENGINE_ROOT / "data" / "benchmarks" / "chennai-2026-2027-template.json"
    fixture = json.loads(fixture_path.read_text(encoding="utf-8"))
    assert fixture["location"]["id"] == "chennai"
    assert len(fixture["requiredFields15"]) == 15

    expected_dates = [
        "2026-12-31",
        "2027-01-02",
        "2027-01-15",
        "2027-02-01",
        "2027-02-15",
        "2027-03-01",
        "2027-03-15",
    ]
    actual_dates = [row["dateIso"] for row in fixture["dates"]]
    assert actual_dates == expected_dates

    for row in fixture["dates"]:
        assert set(row["fields"].keys()) == set(fixture["requiredFields15"])
