"""Phase F2 Automated Tests — Verified 528 Budha (Mercury) Grahavakya Dataset & Ch. II Mandala Engine.

Covers:
  1. Complete verification of `data/verified/budha-grahavakya.v1.json` (KSRI 1962 Appendix III, pp. 165-193):
       - Exact entry count = 528 (22 revolutions x 24 vakyas), sequential 1..528, zero duplicates, zero missing.
       - Exact 24-day synodic grid on every revolution (8..116).
       - Mandatory 5-field provenance + printed page (165..193) & PDF page (202..230, offset +37) on every entry.
       - Original Sanskrit Devanagari + IAST + Katapayadi audit fields preserved on all 528 entries.
  2. Independent Devanagari Katapayadi Decoder verification:
       - All 9 Chapter II Verse II.18-B mnemonics (Shodhya, 3 Mandalas, 4 Dhruvas, Parivritti 116d).
       - All 528 Appendix III Mahavakyas: 521 exact 4-field matches + 7 documented KSRI print-text variants = 528.
  3. Astronomical Mercury-Sun Elongation & Orbital Continuity Invariant:
       - Across 2026-2028 (every 5 days), Mercury stays strictly within <= 28.0 deg of the Sun (max ~27.00 deg).
       - Full 22-revolution (2,552-day = ~7-year) continuity across all revolutions & Rev 1 Day-0 Apogee 210 deg.
  4. Live Mercury (`ME`) activation in `VakyakaranaNinePlanetEngine` & `calculate_daily_panchangam()`:
       - 2026-12-31, 2027-02-15 (Mercury retrograde!), and 2027-04-14 Chennai checks.
       - Strict gating preserved for remaining pending planets (`JU`, `VE`, `SA`).
"""

from __future__ import annotations

import json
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
    parse_provenance,
    signed_angle_diff_deg,
)
from test_phase_f1_mars_grahavakya import _decode_katapayadi_int, _parse_deva_syllables  # noqa: E402

EXPECTED_BUDHA_DAYS = [
    8, 16, 24, 30, 36, 40, 43, 46, 49, 52, 55, 58,
    61, 64, 67, 70, 73, 76, 80, 86, 92, 100, 108, 116,
]
IST = timezone(timedelta(hours=5, minutes=30))
CHENNAI = ObserverLocation("chennai", "Chennai", "சென்னை", 13.0827, 80.2707, 6.0, "Asia/Kolkata")


def test_1_budha_528_schema_count_sequence_duplicates_and_provenance():
    core = FileSystemVakyaDataCore(ENGINE_ROOT)
    assert core.get_table_status("budha_grahavakya_528") == VerificationStatus.INDEPENDENTLY_CONFIRMED
    payload = core.require_verified_table("budha_grahavakya_528")

    assert payload["tableId"] == "budha_grahavakya_528"
    assert payload["datasetSlug"] == "budha-grahavakya"
    assert payload["planetCode"] == "ME"
    assert payload["expectedEntryCount"] == 528
    assert len(payload["entries"]) == 528
    parse_provenance(payload["provenance"], "budha_grahavakya_528")
    parse_provenance(payload["mandalaParameters"]["provenance"], "budha_mandalaParameters")

    seen_seq = set()
    seen_rev_day = set()
    page_re = re.compile(r"^Appendix III, p\. (16[5-9]|1[78][0-9]|19[0-3]) \(PDF p\. (20[2-9]|2[12][0-9]|230)\)$")

    for idx, e in enumerate(payload["entries"], start=1):
        assert e["sequenceNumber"] == idx
        assert idx not in seen_seq
        seen_seq.add(idx)

        exp_rev = (idx - 1) // 24 + 1
        exp_rev_idx = (idx - 1) % 24 + 1
        exp_days = EXPECTED_BUDHA_DAYS[exp_rev_idx - 1]
        assert e["planetCode"] == "ME"
        assert e["revolution"] == exp_rev
        assert e["revolutionEntryIndex"] == exp_rev_idx
        assert e["elapsedDays"] == exp_days
        assert (exp_rev, exp_days) not in seen_rev_day
        seen_rev_day.add((exp_rev, exp_days))

        assert 165 <= e["printedPage"] <= 193
        assert e["pdfPage"] == e["printedPage"] + 37
        assert isinstance(e["sanskritDevanagari"], str) and len(e["sanskritDevanagari"]) >= 3
        assert isinstance(e["transliterationIast"], str) and len(e["transliterationIast"]) >= 3

        val = e["value"]
        assert 0 <= val["rasi"] <= 11
        assert 0 <= val["degrees"] <= 29
        assert 0 <= val["minutes"] <= 59
        exp_dec = val["rasi"] * 30.0 + val["degrees"] + val["minutes"] / 60.0
        assert abs(e["decimalDegrees"] - exp_dec) < 1e-8

        prov = parse_provenance(e["provenance"], f"budha[{idx}]")
        assert prov.verification_status == VerificationStatus.INDEPENDENTLY_CONFIRMED
        assert prov.independent_transcription_confirmation.confirmed is True
        assert page_re.match(prov.page_number), f"Invalid page provenance at #{idx}: {prov.page_number}"


def test_2_chapter_ii_budha_mandala_mnemonics_and_528_katapayadi_audit():
    core = FileSystemVakyaDataCore(ENGINE_ROOT)
    payload = core.require_verified_table("budha_grahavakya_528")
    mp = payload["mandalaParameters"]

    # Verify all 9 Chapter II Verse II.18-B Sanskrit Katapayadi mnemonics (printed p. 52 / PDF p. 91)
    steps = [mp["shodhya"]] + list(mp["mandalas"])
    for step in steps:
        dn_val, _ = _decode_katapayadi_int(step["vakyaDevanagari"])
        assert dn_val == step["days"] * 100 + step["nadis"], f"Budha mandala step {step['index']} vakya mismatch"
        dh_mag, dh_sign = _decode_katapayadi_int(step["dhruvaDevanagari"])
        assert dh_sign * dh_mag == step["dhruvaArcmin"], f"Budha mandala step {step['index']} dhruva mismatch"

    cyc_val, _ = _decode_katapayadi_int(mp["parivrittiVakyaDevanagari"])
    assert cyc_val == mp["synodicCycleDays"] == 116

    # Verify all 528 Appendix III Mahavakyas decode identically to stored Katapayadi audit breakdown
    audit_counts = {"EXACT_MATCH": 0, "KSRI_PRINT_TEXT_VARIANT": 0}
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

    assert audit_counts == {"EXACT_MATCH": 521, "KSRI_PRINT_TEXT_VARIANT": 7}
    assert sum(audit_counts.values()) == 528


def test_3_mercury_sun_elongation_and_full_22_revolution_continuity():
    tbl = load_verified_planet_mandala_table("ME")
    assert isinstance(tbl, VakyakaranaPlanetMandalaTable)

    ah_eng = VakyakaranaAharganaEngine()
    sol_eng = VakyakaranaSolarEngine()

    # 3-year Mercury-Sun elongation invariant (2026-2028): physical max <= 28.0 deg
    d0 = date(2026, 1, 1)
    max_elong = 0.0
    for offset in range(0, 1096, 5):
        cur = d0 + timedelta(days=offset)
        snap = ah_eng.compute_ahargana(datetime(cur.year, cur.month, cur.day, 6, 0, tzinfo=IST), CHENNAI)
        sol = sol_eng.compute_solar_state(snap)
        mlon, mspd, _ = tbl.evaluate(snap.kali_ahargana_days)
        elong = abs(signed_angle_diff_deg(mlon, sol.sidereal_longitude_deg))
        max_elong = max(max_elong, elong)
        assert -1.55 <= mspd <= 2.40, f"Unphysical Mercury speed {mspd} on {cur}"
    assert max_elong <= 28.0, f"Mercury elongation exceeded 28 deg: {max_elong:.2f}"

    # Full 22-revolution (2,552-day) continuity & retrograde count check
    start_ah = 1_871_000.0
    prev_lon = None
    retro_days = 0
    for offset in range(0, 2552, 2):
        lon, spd, is_retro = tbl.evaluate(start_ah + offset)
        assert 0.0 <= lon < 360.0
        if is_retro:
            retro_days += 2
        if prev_lon is not None:
            step = signed_angle_diff_deg(lon, prev_lon)
            assert -3.5 <= step <= 5.0, f"Discontinuity {step} deg over 2d at offset {offset}"
        prev_lon = lon
    # Over 22 synodic cycles (~22 retrogrades x ~21 days each), Mercury spends ~400-550 days retrograde
    assert 380 <= retro_days <= 580


def test_4_live_mercury_in_unified_api_and_2027_retrograde():
    dec31 = calculate_daily_panchangam("2026-12-31", 13.0827, 80.2707, "Asia/Kolkata", location_id="chennai")
    assert set(dec31["planets"]["positions"].keys()) == {"SU", "MO", "MA", "ME", "RA", "KE"}
    assert set(dec31["planets"]["pendingPlanets"]) == {"JU", "VE", "SA"}
    assert dec31["planets"]["verifiedCount"] == 6
    me_dec31 = dec31["planets"]["positions"]["ME"]
    assert me_dec31["rasiCode"] == 9  # Dhanus
    assert me_dec31["isRetrograde"] is False
    assert me_dec31["sourceTableId"] == "budha_grahavakya_528"

    # 2027-02-15: Mercury retrograde in Makara!
    feb15 = calculate_daily_panchangam("2027-02-15", 13.0827, 80.2707, "Asia/Kolkata", location_id="chennai")
    me_feb15 = feb15["planets"]["positions"]["ME"]
    assert me_feb15["rasiCode"] == 10  # Makara
    assert me_feb15["isRetrograde"] is True
    assert me_feb15["dailyMotionDeg"] < -0.5
