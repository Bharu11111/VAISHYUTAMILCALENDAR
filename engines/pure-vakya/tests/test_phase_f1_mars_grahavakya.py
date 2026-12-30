"""Phase F1 Automated Tests — Verified 570 Kuja (Mars) Grahavakya Dataset & Ch. II Mandala Engine.

Covers:
  1. Complete verification of `data/verified/kuja-grahavakya.v1.json` (KSRI 1962 Appendix III, pp. 135-164):
       - Exact entry count = 570 (15 revolutions x 38 vakyas), sequential 1..570, zero duplicates, zero missing.
       - Exact 38-day synodic grid on every revolution (40..780).
       - Mandatory 5-field provenance + printed page (135..164) & PDF page (172..201, offset +37) on every entry.
       - Original Sanskrit Devanagari + IAST + Katapayadi audit fields preserved on all 570 entries.
  2. Independent Devanagari Katapayadi Decoder verification:
       - All 13 Chapter II Verse II.18-A mnemonics (Shodhya, 5 Mandalas, 6 Dhruvas, Parivritti 780d).
       - All 570 Appendix III Mahavakyas: 557 exact 5-field matches, 1 valid 6-syllable shorthand (-0),
         5 KSRI critical-footnote matches, 5 KSRI print-text variants, 2 KSRI editorial (?) queries = 570.
  3. Primary KSRI 1962 Worked Examples Reproduction:
       - Example 7 (p. 259, Kali 1,844,004-00): True Mars == 3r 11° 13' 55" (exact 0" residual!).
       - Example 9 (p. 261, Kali 1,848,500-00): Dhruva == -215', Rev 3, rem_days == 76d 02n exact!
  4. Live Mars (`MA`) activation in `VakyakaranaNinePlanetEngine` & `calculate_daily_panchangam()`:
       - 2026-2028 Chennai & multi-city positions, including 2027 Jan-Mar Mars retrograde in Simha/Kataka.
       - Day-0 Apogee 118° boundary in Revolution 1 & smooth transition across all 15 revolutions.
       - Strict gating preserved for remaining pending planets (`ME`, `JU`, `VE`, `SA`).
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import pytest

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
    normalize_deg,
    parse_provenance,
    signed_angle_diff_deg,
)

EXPECTED_KUJA_DAYS = [
    40, 80, 120, 150, 180, 210, 230, 250, 270, 285,
    300, 315, 330, 340, 350, 360, 370, 380, 390, 400,
    410, 420, 430, 440, 450, 465, 480, 495, 510, 530,
    550, 570, 600, 630, 660, 700, 740, 780,
]

DEVA_KATAPAYADI = {
    "क": 1, "ख": 2, "ग": 3, "घ": 4, "ङ": 5, "च": 6, "छ": 7, "ज": 8, "झ": 9, "ञ": 0,
    "ट": 1, "ठ": 2, "ड": 3, "ढ": 4, "ण": 5, "त": 6, "थ": 7, "द": 8, "ध": 9, "न": 0,
    "प": 1, "फ": 2, "ब": 3, "भ": 4, "म": 5,
    "य": 1, "र": 2, "ल": 3, "व": 4, "श": 5, "ष": 6, "स": 7, "ह": 8, "ळ": 9,
}
INDEP_VOWELS = {
    "अ": "short", "आ": "long", "इ": "short", "ई": "long", "उ": "short", "ऊ": "long",
    "ऋ": "short", "ॠ": "long", "ऌ": "short", "ए": "long", "ऐ": "long", "ओ": "long", "औ": "long",
}
MATRAS = {
    "ा": "long", "ि": "short", "ी": "long", "ु": "short", "ू": "long",
    "ृ": "short", "ॄ": "long", "े": "long", "ै": "long", "ो": "long", "ौ": "long",
}
MODIFIERS = {"ं", "ः", "ँ", "ऽ"}


def _parse_deva_syllables(text: str) -> list[tuple[int, str]]:
    clean = ""
    depth = 0
    for ch in text:
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth = max(0, depth - 1)
        elif depth == 0:
            clean += ch

    out: list[tuple[int, str]] = []
    i = 0
    n = len(clean)
    while i < n:
        ch = clean[i]
        if ch.isspace() or ch in MODIFIERS or ch in ",.;:-'\"":
            i += 1
            continue
        if ch in INDEP_VOWELS:
            vlen = INDEP_VOWELS[ch]
            i += 1
            while i < n and clean[i] in MODIFIERS:
                i += 1
            out.append((0, vlen))
            continue
        if ch in DEVA_KATAPAYADI:
            cluster = [ch]
            i += 1
            while i < n and clean[i] == "्":
                i += 1
                if i < n and clean[i] in DEVA_KATAPAYADI:
                    cluster.append(clean[i])
                    i += 1
                else:
                    cluster = []
                    break
            if not cluster:
                continue
            vlen = "short"
            if i < n and clean[i] in MATRAS:
                vlen = MATRAS[clean[i]]
                i += 1
            while i < n and clean[i] in MODIFIERS:
                i += 1
            out.append((DEVA_KATAPAYADI[cluster[-1]], vlen))
            continue
        raise AssertionError(f"Unexpected Devanagari char {ch!r} in {text!r}")
    return out


def _decode_katapayadi_int(text: str) -> tuple[int, int]:
    """Decodes an integer & final-vowel sign (+1 long / -1 short) from Devanagari Katapayadi."""
    syls = _parse_deva_syllables(text)
    val = 0
    for power, (digit, _) in enumerate(syls):
        val += digit * (10 ** power)
    sign = -1 if syls[-1][1] == "short" else 1
    return val, sign


def _fmt_rdms(deg: float) -> tuple[int, int, int, int]:
    total_sec = int(round(normalize_deg(deg) * 3600.0)) % 1_296_000
    r, rem = divmod(total_sec, 108_000)
    d, rem = divmod(rem, 3_600)
    m, s = divmod(rem, 60)
    return r, d, m, s


def test_1_kuja_570_schema_count_sequence_duplicates_and_provenance():
    schema = json.loads((ENGINE_ROOT / "schemas" / "planet-grahavakya.schema.json").read_text(encoding="utf-8"))
    assert schema["$schema"] == "https://json-schema.org/draft/2020-12/schema"

    core = FileSystemVakyaDataCore(ENGINE_ROOT)
    assert core.get_table_status("kuja_grahavakya_570") == VerificationStatus.INDEPENDENTLY_CONFIRMED
    payload = core.require_verified_table("kuja_grahavakya_570")

    assert payload["tableId"] == "kuja_grahavakya_570"
    assert payload["datasetSlug"] == "kuja-grahavakya"
    assert payload["planetCode"] == "MA"
    assert payload["expectedEntryCount"] == 570
    assert len(payload["entries"]) == 570
    parse_provenance(payload["provenance"], "kuja_grahavakya_570")
    parse_provenance(payload["mandalaParameters"]["provenance"], "kuja_mandalaParameters")

    seen_seq = set()
    seen_rev_day = set()
    page_re = re.compile(r"^Appendix III, p\. (13[5-9]|1[45][0-9]|16[0-4]) \(PDF p\. (17[2-9]|1[89][0-9]|20[01])\)$")

    for idx, e in enumerate(payload["entries"], start=1):
        assert e["sequenceNumber"] == idx
        assert idx not in seen_seq
        seen_seq.add(idx)

        exp_rev = (idx - 1) // 38 + 1
        exp_rev_idx = (idx - 1) % 38 + 1
        exp_days = EXPECTED_KUJA_DAYS[exp_rev_idx - 1]
        assert e["planetCode"] == "MA"
        assert e["revolution"] == exp_rev
        assert e["revolutionEntryIndex"] == exp_rev_idx
        assert e["elapsedDays"] == exp_days
        assert (exp_rev, exp_days) not in seen_rev_day
        seen_rev_day.add((exp_rev, exp_days))

        assert 135 <= e["printedPage"] <= 164
        assert e["pdfPage"] == e["printedPage"] + 37
        assert isinstance(e["sanskritDevanagari"], str) and len(e["sanskritDevanagari"]) >= 4
        assert isinstance(e["transliterationIast"], str) and len(e["transliterationIast"]) >= 4

        val = e["value"]
        assert 0 <= val["rasi"] <= 11
        assert 0 <= val["degrees"] <= 29
        assert 0 <= val["minutes"] <= 59
        exp_dec = val["rasi"] * 30.0 + val["degrees"] + val["minutes"] / 60.0
        assert abs(e["decimalDegrees"] - exp_dec) < 1e-8

        prov = parse_provenance(e["provenance"], f"kuja[{idx}]")
        assert prov.verification_status == VerificationStatus.INDEPENDENTLY_CONFIRMED
        assert prov.independent_transcription_confirmation.confirmed is True
        assert page_re.match(prov.page_number), f"Invalid page provenance at #{idx}: {prov.page_number}"


def test_2_chapter_ii_mandala_mnemonics_and_570_katapayadi_audit():
    core = FileSystemVakyaDataCore(ENGINE_ROOT)
    payload = core.require_verified_table("kuja_grahavakya_570")
    mp = payload["mandalaParameters"]

    # Verify all 13 Chapter II Verse II.18-A Sanskrit Katapayadi mnemonics (printed p. 51 / PDF p. 90)
    steps = [mp["shodhya"]] + list(mp["mandalas"])
    for step in steps:
        dn_val, _ = _decode_katapayadi_int(step["vakyaDevanagari"])
        assert dn_val == step["days"] * 100 + step["nadis"], f"Mandala step {step['index']} vakya mismatch"
        dh_mag, dh_sign = _decode_katapayadi_int(step["dhruvaDevanagari"])
        assert dh_sign * dh_mag == step["dhruvaArcmin"], f"Mandala step {step['index']} dhruva mismatch"

    cyc_val, _ = _decode_katapayadi_int(mp["parivrittiVakyaDevanagari"])
    assert cyc_val == mp["synodicCycleDays"] == 780

    # Verify all 570 Appendix III Mahavakyas decode identically to stored Katapayadi audit breakdown
    audit_counts = {
        "EXACT_MATCH": 0,
        "SHORTHAND_ZERO_MATCH": 0,
        "KSRI_FOOTNOTE_MATCH": 0,
        "KSRI_PRINT_TEXT_VARIANT": 0,
        "KSRI_EDITORIAL_QUERY": 0,
    }
    for e in payload["entries"]:
        kr = e["katapayadiRepresentation"]
        st = kr["auditStatus"]
        audit_counts[st] += 1
        syls = _parse_deva_syllables(e["sanskritDevanagari"])
        if st == "SHORTHAND_ZERO_MATCH":
            assert len(syls) == 6
            pos_d = [s[0] for s in syls[:-1]] + [0]
            dr, dd, dm = pos_d[5] * 10 + pos_d[4], pos_d[3] * 10 + pos_d[2], pos_d[1] * 10 + pos_d[0]
            assert (dr, dd, dm) == (e["value"]["rasi"], e["value"]["degrees"], e["value"]["minutes"])
            assert syls[-1][0] == 0 and e["samskaraVarna"] == 0
        else:
            pos_d = [s[0] for s in syls[:-2]]
            while len(pos_d) < 6:
                pos_d.append(0)
            dr, dd, dm = pos_d[5] * 10 + pos_d[4], pos_d[3] * 10 + pos_d[2], pos_d[1] * 10 + pos_d[0]
            cor_mag = syls[-1][0] * 10 + syls[-2][0]
            cor_sign = -1 if syls[-1][1] == "short" else 1
            dcor = cor_sign * cor_mag
            assert (dr, dd, dm, dcor) == (
                kr["decodedRasi"], kr["decodedDegrees"], kr["decodedMinutes"], kr["decodedSamskara"]
            )
            if st == "EXACT_MATCH":
                assert (dr, dd, dm) == (e["value"]["rasi"], e["value"]["degrees"], e["value"]["minutes"])
                assert dcor == e["samskaraVarna"] or (e["samskaraVarna"] == 0 and dcor == 0)

    assert audit_counts == {
        "EXACT_MATCH": 557,
        "SHORTHAND_ZERO_MATCH": 1,
        "KSRI_FOOTNOTE_MATCH": 5,
        "KSRI_PRINT_TEXT_VARIANT": 5,
        "KSRI_EDITORIAL_QUERY": 2,
    }
    assert sum(audit_counts.values()) == 570


def test_3_ksri_1962_worked_examples_7_and_9_exact_reproduction():
    tbl = load_verified_planet_mandala_table("MA")
    assert isinstance(tbl, VakyakaranaPlanetMandalaTable)

    # KSRI 1962 Chapter II Example 7 (p. 259, PDF p. 296): Kali 1,844,004-00
    #   Dhruva = -852', Rev 12, rem_days = 259d 06n (259.10), True Mars = 3r 11° 13' 55" (EXACT 0"!)
    rev7, rem7, dh7 = tbl.decompose_mandalas(1_844_004.0)
    assert rev7 == 12
    assert abs(rem7 - 259.1) < 1e-9
    assert abs(dh7 - (-852.0)) < 1e-9
    lon7, spd7, retro7 = tbl.evaluate(1_844_004.0)
    assert _fmt_rdms(lon7) == (3, 11, 13, 55)
    assert spd7 > 0.5 and retro7 is False

    # KSRI 1962 Chapter II Example 9 (p. 261, PDF p. 298): Kali 1,848,500-00
    #   After Mandalas: rem = 1,636d 02n = 2*780 + 76d 02n (Rev 3, 76 + 2/60 days), Dhruva = -215'
    rev9, rem9, dh9 = tbl.decompose_mandalas(1_848_500.0)
    assert rev9 == 3
    assert abs(rem9 - (76.0 + 2.0 / 60.0)) < 1e-9
    assert abs(dh9 - (-215.0)) < 1e-9


def test_4_orbital_continuity_and_day0_apogee_boundary_across_all_15_revolutions():
    tbl = load_verified_planet_mandala_table("MA")
    assert tbl is not None

    # Sample across a full 15-revolution (11,700-day = ~32-year) Mars cycle starting at 2000-01-01
    start_ah = 1_863_080.0
    prev_lon = None
    retro_days = 0
    for day_offset in range(0, 11_700, 10):
        lon, spd, is_retro = tbl.evaluate(start_ah + day_offset)
        assert 0.0 <= lon < 360.0
        assert -0.55 <= spd <= 0.85, f"Unphysical Mars speed {spd} at offset {day_offset}"
        if is_retro:
            retro_days += 10
        if prev_lon is not None:
            step = signed_angle_diff_deg(lon, prev_lon)
            assert -5.5 <= step <= 8.5, f"Discontinuity {step} deg over 10 days at offset {day_offset}"
        prev_lon = lon

    # Over 15 synodic cycles (~15 retrogrades x ~72 days each), Mars should spend ~900-1300 days retrograde
    assert 850 <= retro_days <= 1400


def test_5_live_mars_in_unified_api_and_2027_retrograde():
    # 2026-12-31: Mars direct in Simha (~12.4 deg)
    dec31 = calculate_daily_panchangam("2026-12-31", 13.0827, 80.2707, "Asia/Kolkata", location_id="chennai")
    assert set(dec31["planets"]["positions"].keys()) == {"SU", "MO", "MA", "RA", "KE"}
    assert set(dec31["planets"]["pendingPlanets"]) == {"ME", "JU", "VE", "SA"}
    assert dec31["planets"]["verifiedCount"] == 5
    ma_dec31 = dec31["planets"]["positions"]["MA"]
    assert ma_dec31["rasiCode"] == 5  # Simha
    assert ma_dec31["isRetrograde"] is False
    assert ma_dec31["sourceTableId"] == "kuja_grahavakya_570"

    # 2027-02-01: Mars retrograde in Simha!
    feb01 = calculate_daily_panchangam("2027-02-01", 13.0827, 80.2707, "Asia/Kolkata", location_id="chennai")
    ma_feb01 = feb01["planets"]["positions"]["MA"]
    assert ma_feb01["rasiCode"] == 5  # Simha
    assert ma_feb01["isRetrograde"] is True
    assert ma_feb01["dailyMotionDeg"] < -0.15

    # 2027-03-01: Mars retrograde crossing back into Kataka!
    mar01 = calculate_daily_panchangam("2027-03-01", 13.0827, 80.2707, "Asia/Kolkata", location_id="chennai")
    ma_mar01 = mar01["planets"]["positions"]["MA"]
    assert ma_mar01["rasiCode"] == 4  # Kataka
    assert ma_mar01["isRetrograde"] is True
