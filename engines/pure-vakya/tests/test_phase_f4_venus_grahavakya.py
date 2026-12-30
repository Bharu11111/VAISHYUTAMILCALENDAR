"""Phase F4 Automated Tests — Verified 195 Shukra (Venus) Grahavakya Dataset & Ch. II Mandala Engine."""

from __future__ import annotations

import re
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ENGINE_ROOT = Path(__file__).resolve().parents[1]
PYTHON_SRC = ENGINE_ROOT / "python"
if str(PYTHON_SRC) not in sys.path:
    sys.path.insert(0, str(PYTHON_SRC))

from pure_vakya import (  # noqa: E402
    FileSystemVakyaDataCore,
    ObserverLocation,
    VakyakaranaAharganaEngine,
    VakyakaranaPlanetMandalaTable,
    VakyakaranaSolarEngine,
    VerificationStatus,
    calculate_daily_panchangam,
    load_verified_planet_mandala_table,
    normalize_deg,
    parse_provenance,
    signed_angle_diff_deg,
)

EXPECTED_SHUKRA_DAYS = [
    40, 80, 110, 140, 160, 180, 195, 210, 220, 230, 238, 246, 252, 258, 264, 270,
    276, 282, 288, 296, 302, 308, 314, 320, 326, 332, 338, 346, 354, 364, 374, 389,
    404, 424, 444, 474, 504, 544, 584,
]
IST = timezone(timedelta(hours=5, minutes=30))
CHENNAI = ObserverLocation("chennai", "Chennai", "சென்னை", 13.0827, 80.2707, 6.0, "Asia/Kolkata")


def _fmt_rdms(deg: float) -> tuple[int, int, int, int]:
    total_sec = int(round(normalize_deg(deg) * 3600.0)) % 1_296_000
    r, rem = divmod(total_sec, 108_000)
    d, rem = divmod(rem, 3_600)
    m, s = divmod(rem, 60)
    return r, d, m, s


def test_1_shukra_195_schema_count_sequence_duplicates_and_provenance():
    core = FileSystemVakyaDataCore(ENGINE_ROOT)
    assert core.get_table_status("shukra_grahavakya_195") == VerificationStatus.INDEPENDENTLY_CONFIRMED
    payload = core.require_verified_table("shukra_grahavakya_195")

    assert payload["tableId"] == "shukra_grahavakya_195"
    assert payload["datasetSlug"] == "shukra-grahavakya"
    assert payload["planetCode"] == "VE"
    assert payload["expectedEntryCount"] == 195
    assert len(payload["entries"]) == 195
    parse_provenance(payload["provenance"], "shukra_grahavakya_195")
    parse_provenance(payload["mandalaParameters"]["provenance"], "shukra_mandalaParameters")

    seen_seq = set()
    seen_rev_day = set()
    page_re = re.compile(r"^Appendix III, p\. (20[7-9]|21[0-7]) \(PDF p\. (24[4-9]|25[0-4])\)$")

    for idx, e in enumerate(payload["entries"], start=1):
        assert e["sequenceNumber"] == idx
        assert idx not in seen_seq
        seen_seq.add(idx)

        exp_rev = (idx - 1) // 39 + 1
        exp_rev_idx = (idx - 1) % 39 + 1
        exp_days = EXPECTED_SHUKRA_DAYS[exp_rev_idx - 1]
        assert e["planetCode"] == "VE"
        assert e["revolution"] == exp_rev
        assert e["revolutionEntryIndex"] == exp_rev_idx
        assert e["elapsedDays"] == exp_days
        assert (exp_rev, exp_days) not in seen_rev_day
        seen_rev_day.add((exp_rev, exp_days))

        assert 207 <= e["printedPage"] <= 217
        assert e["pdfPage"] == e["printedPage"] + 37
        assert e["samskaraVarnaNeg"] is not None
        val = e["value"]
        assert 0 <= val["rasi"] <= 11 and 0 <= val["degrees"] <= 29 and 0 <= val["minutes"] <= 59
        exp_dec = val["rasi"] * 30.0 + val["degrees"] + val["minutes"] / 60.0
        assert abs(e["decimalDegrees"] - exp_dec) < 1e-8

        prov = parse_provenance(e["provenance"], f"shukra[{idx}]")
        assert prov.verification_status == VerificationStatus.INDEPENDENTLY_CONFIRMED
        assert prov.independent_transcription_confirmation.confirmed is True
        assert page_re.match(prov.page_number), f"Invalid page provenance at #{idx}: {prov.page_number}"


def test_2_ksri_example_8_and_venus_sun_elongation_invariant():
    tbl = load_verified_planet_mandala_table("VE")
    assert isinstance(tbl, VakyakaranaPlanetMandalaTable)

    # KSRI 1962 Chapter II Example 8 (p. 260, PDF p. 297): Venus on Kali 1,844,004-00
    rev8, rem8, dh8 = tbl.decompose_mandalas(1_844_004.0)
    assert rev8 == 3
    assert abs(rem8 - 29.45) < 1e-9
    assert abs(dh8 - (-876.0)) < 1e-9
    lon8, spd8, retro8 = tbl.evaluate(1_844_004.0)
    assert _fmt_rdms(lon8) == (6, 2, 26, 27)
    assert spd8 > 1.0 and retro8 is False

    # 3-year Venus-Sun elongation invariant (2026-2028): Venus stays <= 49 deg from Sun
    ah_eng = VakyakaranaAharganaEngine()
    sol_eng = VakyakaranaSolarEngine()
    d0 = date(2026, 1, 1)
    max_elong = 0.0
    for offset in range(0, 1096, 5):
        cur = d0 + timedelta(days=offset)
        snap = ah_eng.compute_ahargana(datetime(cur.year, cur.month, cur.day, 6, 0, tzinfo=IST), CHENNAI)
        sol = sol_eng.compute_solar_state(snap)
        vlon, vspd, _ = tbl.evaluate(snap.kali_ahargana_days)
        elong = abs(signed_angle_diff_deg(vlon, sol.sidereal_longitude_deg))
        max_elong = max(max_elong, elong)
        assert -0.75 <= vspd <= 1.35
    assert max_elong <= 49.0

    # Live unified API check: 8 planets verified, only SA pending
    dec31 = calculate_daily_panchangam("2026-12-31", 13.0827, 80.2707, "Asia/Kolkata", location_id="chennai")
    assert {"SU", "MO", "MA", "ME", "JU", "VE", "RA", "KE"}.issubset(set(dec31["planets"]["positions"].keys()))
    assert "VE" not in dec31["planets"]["pendingPlanets"]
    assert dec31["planets"]["positions"]["VE"]["sourceTableId"] == "shukra_grahavakya_195"
