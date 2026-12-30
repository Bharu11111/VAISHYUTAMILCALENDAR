"""Phase F5 Automated Tests — Verified 551 Shani (Saturn) Grahavakya Dataset & Complete 9/9 Navagrahas."""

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
    PureVakyaEngine,
    VakyakaranaAharganaEngine,
    VakyakaranaPlanetMandalaTable,
    VerificationStatus,
    calculate_daily_panchangam,
    load_verified_planet_mandala_table,
    parse_provenance,
)

EXPECTED_SHANI_DAYS = [
    30, 60, 85, 110, 130, 150, 165, 175, 185, 193,
    203, 213, 228, 248, 268, 293, 318, 348, 378,
]
IST = timezone(timedelta(hours=5, minutes=30))
CHENNAI = ObserverLocation("chennai", "Chennai", "சென்னை", 13.0827, 80.2707, 6.0, "Asia/Kolkata")


def test_1_shani_551_schema_count_sequence_duplicates_and_provenance():
    core = FileSystemVakyaDataCore(ENGINE_ROOT)
    assert core.get_table_status("shani_grahavakya_551") == VerificationStatus.INDEPENDENTLY_CONFIRMED
    payload = core.require_verified_table("shani_grahavakya_551")

    assert payload["tableId"] == "shani_grahavakya_551"
    assert payload["datasetSlug"] == "shani-grahavakya"
    assert payload["planetCode"] == "SA"
    assert payload["expectedEntryCount"] == 551
    assert len(payload["entries"]) == 551
    assert payload["verificationSummary"]["unverifiedEntries"] == 0
    assert (
        payload["verificationSummary"]["katapayadiExactMatches"]
        + payload["verificationSummary"]["ksriFootnoteMatches"]
        + payload["verificationSummary"]["ksriPrintTextVariants"]
        + payload["verificationSummary"]["ksriEditorialQueries"]
        == 551
    )
    parse_provenance(payload["provenance"], "shani_grahavakya_551")
    parse_provenance(payload["mandalaParameters"]["provenance"], "shani_mandalaParameters")

    seen_seq = set()
    seen_rev_day = set()
    page_re = re.compile(r"^Appendix III, p\. (21[89]|2[2-4][0-9]) \(PDF p\. (25[5-9]|2[6-8][0-9])\)$")

    for idx, e in enumerate(payload["entries"], start=1):
        assert e["sequenceNumber"] == idx
        assert idx not in seen_seq
        seen_seq.add(idx)

        exp_rev = (idx - 1) // 19 + 1
        exp_rev_idx = (idx - 1) % 19 + 1
        exp_days = EXPECTED_SHANI_DAYS[exp_rev_idx - 1]
        assert e["planetCode"] == "SA"
        assert e["revolution"] == exp_rev
        assert e["revolutionEntryIndex"] == exp_rev_idx
        assert e["elapsedDays"] == exp_days
        assert (exp_rev, exp_days) not in seen_rev_day
        seen_rev_day.add((exp_rev, exp_days))

        assert 218 <= e["printedPage"] <= 249
        assert e["pdfPage"] == e["printedPage"] + 37
        val = e["value"]
        assert 0 <= val["rasi"] <= 11 and 0 <= val["degrees"] <= 29 and 0 <= val["minutes"] <= 59
        exp_dec = val["rasi"] * 30.0 + val["degrees"] + val["minutes"] / 60.0
        assert abs(e["decimalDegrees"] - exp_dec) < 1e-8

        prov = parse_provenance(e["provenance"], f"shani[{idx}]")
        assert prov.verification_status == VerificationStatus.INDEPENDENTLY_CONFIRMED
        assert prov.independent_transcription_confirmation.confirmed is True
        assert page_re.match(prov.page_number), f"Invalid page provenance at #{idx}: {prov.page_number}"


def test_2_shani_peyarchi_2023_2026_and_all_2075_grahavakyas_complete():
    tbl = load_verified_planet_mandala_table("SA")
    assert isinstance(tbl, VakyakaranaPlanetMandalaTable)
    ah_eng = VakyakaranaAharganaEngine()

    def saturn_pos(y: int, m: int, d: int):
        snap = ah_eng.compute_ahargana(datetime(y, m, d, 6, 0, tzinfo=IST), CHENNAI)
        return tbl.evaluate(snap.kali_ahargana_days)

    # Zero-fitted Thirunallar Tamil Nadu Vakya Sani Peyarchi 2023: Makara -> Kumbha (Dec 20/21, 2023)
    lon_2023_12_20, spd_2023, _ = saturn_pos(2023, 12, 20)
    lon_2023_12_21, _, _ = saturn_pos(2023, 12, 21)
    assert 299.90 <= lon_2023_12_20 < 300.0
    assert 300.0 <= lon_2023_12_21 <= 300.15
    assert spd_2023 > 0.0

    # Zero-fitted Thirunallar Tamil Nadu Vakya Sani Peyarchi 2026: Kumbha -> Meena (Mar 6/7, 2026)
    lon_2026_03_06, spd_2026, _ = saturn_pos(2026, 3, 6)
    lon_2026_03_07, _, _ = saturn_pos(2026, 3, 7)
    assert 329.90 <= lon_2026_03_06 < 330.0
    assert 330.0 <= lon_2026_03_07 <= 330.20
    assert spd_2026 > 0.0

    # 30-year Saturn orbital speed invariant (2000-2030, sampled every 15 days)
    d0 = date(2000, 1, 1)
    for offset in range(0, 10960, 15):
        cur = d0 + timedelta(days=offset)
        lon, spd, _ = saturn_pos(cur.year, cur.month, cur.day)
        assert 0.0 <= lon < 360.0
        assert -0.10 <= spd <= 0.15

    # Complete 9/9 Navagrahas live (all 2,075 Grahavakyas verified!)
    core = FileSystemVakyaDataCore(ENGINE_ROOT)
    total_star_vakyas = sum(
        len(core.require_verified_table(tid)["entries"])
        for tid in (
            "kuja_grahavakya_570",
            "budha_grahavakya_528",
            "guru_grahavakya_231",
            "shukra_grahavakya_195",
            "shani_grahavakya_551",
        )
    )
    assert total_star_vakyas == 2075

    eng = PureVakyaEngine.create_phase_b5_default()
    nine = eng.planets.compute_nine_planets(datetime(2026, 12, 31, 6, 0, tzinfo=IST), CHENNAI)
    assert nine.pending_planets == ()
    assert set(nine.positions.keys()) == {"SU", "MO", "MA", "ME", "JU", "VE", "SA", "RA", "KE"}

    dec31 = calculate_daily_panchangam("2026-12-31", 13.0827, 80.2707, "Asia/Kolkata", location_id="chennai")
    assert dec31["planets"]["status"] == "VERIFIED"
    assert dec31["planets"]["verifiedCount"] == 9
    assert dec31["planets"]["pendingPlanets"] == []
    assert dec31["planets"]["positions"]["SA"]["sourceTableId"] == "shani_grahavakya_551"
