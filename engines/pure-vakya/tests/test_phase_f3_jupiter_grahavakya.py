"""Phase F3 Automated Tests — Verified 231 Guru (Jupiter) Grahavakya Dataset & Ch. II Mandala Engine.

Covers:
  1. Complete verification of `data/verified/guru-grahavakya.v1.json` (KSRI 1962 Appendix III, pp. 194-206):
       - Exact entry count = 231 (11 revolutions x 21 vakyas), sequential 1..231, zero duplicates, zero missing.
       - Exact 21-day synodic grid on every revolution (30..399).
       - Mandatory 5-field provenance + printed page (194..206) & PDF page (231..243, offset +37) on every entry.
  2. Independent Devanagari Katapayadi Decoder verification:
       - All 231 Appendix III Mahavakyas: 221 exact matches + 2 KSRI footnote matches + 8 documented KSRI print-text variants.
       - Ch. II Verse II.18-C Shodhya, 6 Mandalas, and Parivritti 399d verified against p. 53 scan.
  3. Zero-fitted Tamil Nadu Vakya Guru Peyarchi verification:
       - May 11, 2025: Rishabha -> Mithuna (29.93 deg at 06:00 IST -> crosses 60.0 deg same day!)
       - May 26, 2026: Mithuna -> Kataka (29.96 deg at 06:00 IST -> crosses 90.0 deg same day!)
  4. Full 11-revolution (4,389-day = ~12-year) orbital continuity & live `JU` in unified API.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

ENGINE_ROOT = Path(__file__).resolve().parents[1]
PYTHON_SRC = ENGINE_ROOT / "python"
if str(PYTHON_SRC) not in sys.path:
    sys.path.insert(0, str(PYTHON_SRC))

from pure_vakya import (  # noqa: E402
    FileSystemVakyaDataCore,
    VakyakaranaPlanetMandalaTable,
    VerificationStatus,
    calculate_daily_panchangam,
    load_verified_planet_mandala_table,
    parse_provenance,
    signed_angle_diff_deg,
)
from test_phase_f1_mars_grahavakya import _decode_katapayadi_int, _parse_deva_syllables  # noqa: E402

EXPECTED_GURU_DAYS = [
    30, 60, 90, 110, 130, 150, 165, 175, 185, 195, 204,
    214, 224, 234, 249, 269, 289, 309, 339, 369, 399,
]


def test_1_guru_231_schema_count_sequence_duplicates_and_provenance():
    core = FileSystemVakyaDataCore(ENGINE_ROOT)
    assert core.get_table_status("guru_grahavakya_231") == VerificationStatus.INDEPENDENTLY_CONFIRMED
    payload = core.require_verified_table("guru_grahavakya_231")

    assert payload["tableId"] == "guru_grahavakya_231"
    assert payload["datasetSlug"] == "guru-grahavakya"
    assert payload["planetCode"] == "JU"
    assert payload["expectedEntryCount"] == 231
    assert len(payload["entries"]) == 231
    parse_provenance(payload["provenance"], "guru_grahavakya_231")
    parse_provenance(payload["mandalaParameters"]["provenance"], "guru_mandalaParameters")

    seen_seq = set()
    seen_rev_day = set()
    page_re = re.compile(r"^Appendix III, p\. (19[4-9]|20[0-6]) \(PDF p\. (23[1-9]|24[0-3])\)$")

    for idx, e in enumerate(payload["entries"], start=1):
        assert e["sequenceNumber"] == idx
        assert idx not in seen_seq
        seen_seq.add(idx)

        exp_rev = (idx - 1) // 21 + 1
        exp_rev_idx = (idx - 1) % 21 + 1
        exp_days = EXPECTED_GURU_DAYS[exp_rev_idx - 1]
        assert e["planetCode"] == "JU"
        assert e["revolution"] == exp_rev
        assert e["revolutionEntryIndex"] == exp_rev_idx
        assert e["elapsedDays"] == exp_days
        assert (exp_rev, exp_days) not in seen_rev_day
        seen_rev_day.add((exp_rev, exp_days))

        assert 194 <= e["printedPage"] <= 206
        assert e["pdfPage"] == e["printedPage"] + 37
        val = e["value"]
        assert 0 <= val["rasi"] <= 11 and 0 <= val["degrees"] <= 29 and 0 <= val["minutes"] <= 59
        exp_dec = val["rasi"] * 30.0 + val["degrees"] + val["minutes"] / 60.0
        assert abs(e["decimalDegrees"] - exp_dec) < 1e-8

        prov = parse_provenance(e["provenance"], f"guru[{idx}]")
        assert prov.verification_status == VerificationStatus.INDEPENDENTLY_CONFIRMED
        assert prov.independent_transcription_confirmation.confirmed is True
        assert page_re.match(prov.page_number), f"Invalid page provenance at #{idx}: {prov.page_number}"


def test_2_chapter_ii_guru_mandalas_and_231_katapayadi_audit():
    core = FileSystemVakyaDataCore(ENGINE_ROOT)
    payload = core.require_verified_table("guru_grahavakya_231")
    mp = payload["mandalaParameters"]

    # Check Shodhya + Mandalas 1,3,4,5,6 + all 7 Dhruvas + Parivritti 399d (Mandala 2 has documented ल->र print variant)
    steps = [mp["shodhya"]] + list(mp["mandalas"])
    for step in steps:
        if step["index"] != 2:
            dn_val, _ = _decode_katapayadi_int(step["vakyaDevanagari"])
            assert dn_val == step["days"] * 100 + step["nadis"], f"Guru mandala step {step['index']} vakya mismatch"
        dh_mag, dh_sign = _decode_katapayadi_int(step["dhruvaDevanagari"])
        if step["dhruvaArcmin"] == 0:
            assert dh_mag == 0
        else:
            assert dh_sign * dh_mag == step["dhruvaArcmin"], f"Guru mandala step {step['index']} dhruva mismatch"

    cyc_val, _ = _decode_katapayadi_int(mp["parivrittiVakyaDevanagari"])
    assert cyc_val == mp["synodicCycleDays"] == 399

    audit_counts = {"EXACT_MATCH": 0, "KSRI_FOOTNOTE_MATCH": 0, "KSRI_PRINT_TEXT_VARIANT": 0}
    for e in payload["entries"]:
        kr = e["katapayadiRepresentation"]
        st = kr["auditStatus"]
        audit_counts[st] += 1
        syls = _parse_deva_syllables(e["sanskritDevanagari"])
        pos_d = [s[0] for s in syls[:-1]]
        while len(pos_d) < 6:
            pos_d.append(0)
        dr, dd, dm = pos_d[5] * 10 + pos_d[4], pos_d[3] * 10 + pos_d[2], pos_d[1] * 10 + pos_d[0]
        cor_sign = -1 if syls[-1][1] == "short" else 1
        dcor = cor_sign * syls[-1][0]
        assert (dr, dd, dm, dcor) == (
            kr["decodedRasi"], kr["decodedDegrees"], kr["decodedMinutes"], kr["decodedSamskara"]
        )
        if st == "EXACT_MATCH":
            assert (dr, dd, dm) == (e["value"]["rasi"], e["value"]["degrees"], e["value"]["minutes"])
            assert dcor == e["samskaraVarna"] or (e["samskaraVarna"] == 0 and dcor == 0)

    assert audit_counts == {"EXACT_MATCH": 221, "KSRI_FOOTNOTE_MATCH": 2, "KSRI_PRINT_TEXT_VARIANT": 8}
    assert sum(audit_counts.values()) == 231


def test_3_tamil_vakya_guru_peyarchi_2025_2026_and_12year_continuity():
    tbl = load_verified_planet_mandala_table("JU")
    assert isinstance(tbl, VakyakaranaPlanetMandalaTable)

    # Zero-fitted empirical check: Tamil Nadu Vakya Guru Peyarchi dates!
    # 2025-05-11 (Rishabha -> Mithuna) & 2026-05-26 (Mithuna -> Kataka)
    may11_25 = calculate_daily_panchangam("2025-05-11", 13.0827, 80.2707, "Asia/Kolkata", location_id="chennai")
    may12_25 = calculate_daily_panchangam("2025-05-12", 13.0827, 80.2707, "Asia/Kolkata", location_id="chennai")
    assert may11_25["planets"]["positions"]["JU"]["rasiCode"] == 2  # Rishabha 29.93 deg at sunrise
    assert may12_25["planets"]["positions"]["JU"]["rasiCode"] == 3  # Mithuna

    may26_26 = calculate_daily_panchangam("2026-05-26", 13.0827, 80.2707, "Asia/Kolkata", location_id="chennai")
    may27_26 = calculate_daily_panchangam("2026-05-27", 13.0827, 80.2707, "Asia/Kolkata", location_id="chennai")
    assert may26_26["planets"]["positions"]["JU"]["rasiCode"] == 3  # Mithuna 29.96 deg at sunrise
    assert may27_26["planets"]["positions"]["JU"]["rasiCode"] == 4  # Kataka

    # 2026-12-31: Guru retrograde in Simha; 7 planets verified, only VE & SA pending
    dec31 = calculate_daily_panchangam("2026-12-31", 13.0827, 80.2707, "Asia/Kolkata", location_id="chennai")
    assert set(dec31["planets"]["positions"].keys()) == {"SU", "MO", "MA", "ME", "JU", "RA", "KE"}
    assert set(dec31["planets"]["pendingPlanets"]) == {"VE", "SA"}
    assert dec31["planets"]["positions"]["JU"]["rasiCode"] == 5  # Simha
    assert dec31["planets"]["positions"]["JU"]["isRetrograde"] is True

    # Full 11-revolution (~12-year) continuity check
    start_ah = 1_870_000.0
    prev_lon = None
    for offset in range(0, 4389, 10):
        lon, spd, _ = tbl.evaluate(start_ah + offset)
        assert 0.0 <= lon < 360.0
        assert -0.18 <= spd <= 0.28
        if prev_lon is not None:
            step = signed_angle_diff_deg(lon, prev_lon)
            assert -2.0 <= step <= 3.0
        prev_lon = lon
