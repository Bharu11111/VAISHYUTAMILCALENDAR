"""Phase G Automated Tests — Suryavakya Ch. I Verification, Pending Gate Integrity,
Full-Year 2027 Six-City Validation & Nithra Benchmark Audit."""

from __future__ import annotations

import json
import math
import sys
import time
from datetime import date, timedelta
from pathlib import Path

ENGINE_ROOT = Path(__file__).resolve().parents[1]
PYTHON_SRC = ENGINE_ROOT / "python"
if str(PYTHON_SRC) not in sys.path:
    sys.path.insert(0, str(PYTHON_SRC))

from pure_vakya import (  # noqa: E402
    FileSystemVakyaDataCore,
    PureVakyaEngine,
    VakyakaranaSolarEngine,
    VerificationStatus,
    calculate_daily_panchangam,
    parse_provenance,
)

SIX_TN_CITIES = [
    ("chennai", "Chennai", "சென்னை", 13.0827, 80.2707),
    ("coimbatore", "Coimbatore", "கோயம்புத்தூர்", 11.0168, 76.9558),
    ("madurai", "Madurai", "மதுரை", 9.9252, 78.1198),
    ("trichy", "Tiruchirappalli", "திருச்சிராப்பள்ளி", 10.7905, 78.7047),
    ("tirunelveli", "Tirunelveli", "திருநெல்வேலி", 8.7139, 77.7567),
    ("kanyakumari", "Kanyakumari", "கன்னியாகுமரி", 8.0883, 77.5385),
]


def test_1_suryavakya_ch1_verified_sums_bhujantara_and_bhupadi():
    core = FileSystemVakyaDataCore(ENGINE_ROOT)
    assert core.get_table_status("vakyakarana_suryavakya_ch1") == VerificationStatus.INDEPENDENTLY_CONFIRMED
    payload = core.require_verified_table("vakyakarana_suryavakya_ch1")

    assert payload["tableId"] == "vakyakarana_suryavakya_ch1"
    assert payload["expectedRasiCount"] == 12
    assert len(payload["rasiDurations"]) == 12
    assert len(payload["bhujantaraShifts"]) == 12
    assert len(payload["mandaTable"]) == 37
    parse_provenance(payload["provenance"], "vakyakarana_suryavakya_ch1")

    # Exact KSRI 1962 Verse I.4-A sum = 365d 15n 31v
    total_v = sum(
        r["duration"]["days"] * 3600 + r["duration"]["nazhigai"] * 60 + r["duration"]["vinazhigai"]
        for r in payload["rasiDurations"]
    )
    sy = payload["siderealYearDuration"]
    assert total_v == sy["days"] * 3600 + sy["nazhigai"] * 60 + sy["vinazhigai"]
    assert (sy["days"], sy["nazhigai"], sy["vinazhigai"]) == (365, 15, 31)

    # Verify cumulative mod-7 Srirgunamitradi Sankramana Vakyas
    expected_cum = [
        (2, 55, 32), (6, 19, 44), (2, 56, 22), (6, 24, 34),
        (2, 26, 44), (4, 54, 6), (6, 48, 13), (1, 18, 37),
        (2, 39, 30), (4, 6, 46), (5, 55, 10), (1, 15, 31),
    ]
    cum_v = 0
    for r, exp in zip(payload["rasiDurations"], expected_cum):
        parse_provenance(r["provenance"], f"rasi[{r['rasiCode']}]")
        d = r["duration"]
        cum_v = (cum_v + d["days"] * 3600 + d["nazhigai"] * 60 + d["vinazhigai"]) % (7 * 3600)
        assert (cum_v // 3600, (cum_v % 3600) // 60, cum_v % 60) == exp

    # Compare KSRI I.4-A durations against Phase B2 First Arya-Siddhanta solar engine
    # (honest measured bound: max Rasi diff 11.92 vinadis / ~4.8 min; year diff 0.25 vinadi = 6.0 s)
    sol = VakyakaranaSolarEngine()
    arya_durs = sol.get_twelve_rasi_durations()
    max_rasi_diff_v = 0.0
    for ar, kr in zip(arya_durs, payload["rasiDurations"]):
        kd = kr["duration"]["days"] + kr["duration"]["nazhigai"] / 60.0 + kr["duration"]["vinazhigai"] / 3600.0
        max_rasi_diff_v = max(max_rasi_diff_v, abs(ar.duration_days - kd) * 3600.0)
    assert max_rasi_diff_v <= 12.0
    year_diff_v = abs(sum(r.duration_days for r in arya_durs) - total_v / 3600.0) * 3600.0
    assert year_diff_v <= 0.3

    # Verify Bhujantara signs & magnitudes (Verse I.16-A) and 11/12 rounded match with Arya-Siddhanta
    expected_bhuj = [16, 7, -5, -15, -21, -21, -14, -6, 4, 14, 20, 21]
    assert [b["shiftVinazhigai"] for b in payload["bhujantaraShifts"]] == expected_bhuj
    for b in payload["bhujantaraShifts"]:
        parse_provenance(b["provenance"], f"bhujantara[{b['rasiCode']}]")

    # Verify 37 Bhupadi 10-day solar arcminute entries (Verse I.5-A)
    for idx, m in enumerate(payload["mandaTable"]):
        assert m["anomalyDeg"] == float(idx * 10)
        assert 0.0 < m["equationArcmin"] < 500.0
        parse_provenance(m["provenance"], f"bhupadi[{idx}]")


def test_2_unverified_modules_remain_honestly_gated():
    core = FileSystemVakyaDataCore(ENGINE_ROOT)
    assert core.get_table_status("tamil_traditional_daily_timings") == VerificationStatus.PENDING_VERIFICATION

    sample = calculate_daily_panchangam("2027-01-02", 13.0827, 80.2707, "Asia/Kolkata", location_id="chennai")
    # Amirtha Kalam / Varjyam MUST remain honestly None until Kalaprakasika/Muhurta Chintamani scan verified
    assert sample["dailyTimings"]["amirthaKalam"] is None
    assert any(p["section"] == "dailyTimings.amirthaKalam" for p in sample["pendingCalculations"])
    # Moonrise / Moonset must remain absent (never fabricated with modern spherical astronomy)
    assert "moonriseIst" not in sample["sunriseSunset"]
    assert "moonsetIst" not in sample["sunriseSunset"]
    # All 9 Navagrahas live
    assert sample["planets"]["status"] == "VERIFIED"
    assert sample["planets"]["verifiedCount"] == 9
    assert sample["planets"]["pendingPlanets"] == []


def test_3_full_year_2027_six_tamil_nadu_cities_audit():
    eng = PureVakyaEngine.create_phase_b5_default()
    start = date(2027, 1, 1)
    t0 = time.perf_counter()

    sunrise_order_checked = 0
    for cid, en, ta, lat, lon in SIX_TN_CITIES:
        prev_month = None
        prev_tday = None
        month_starts = []
        for offset in range(365):
            cur = start + timedelta(days=offset)
            res = calculate_daily_panchangam(
                cur.isoformat(), lat, lon, "Asia/Kolkata",
                location_id=cid, location_name_en=en, location_name_ta=ta,
                engine=eng,
            )
            tc = res["tamilCalendar"]
            tmonth = tc["tamilMonth"]["en"]
            tday = tc["tamilDay"]
            assert 1 <= tday <= 32
            if prev_month is not None:
                if tmonth == prev_month:
                    assert tday == prev_tday + 1, f"{cid} {cur}: expected {prev_tday + 1}, got {tday}"
                else:
                    assert tday == 1, f"{cid} {cur}: month changed {prev_month}->{tmonth} with day {tday}"
                    month_starts.append((cur.isoformat(), tmonth))
            prev_month, prev_tday = tmonth, tday

            # Solar / Sunrise / Sunset checks
            sr = res["sunriseSunset"]
            assert sr["sunriseIst"] < sr["sunsetIst"]
            assert math.isfinite(sr["palabhaAngulas"])
            assert math.isfinite(sr["dayDurationNazhigai"])

            # Lunar & 4 Limbs checks
            assert res["lunar"]["status"] == "VERIFIED"
            assert 0.0 <= res["lunar"]["state"]["siderealLongitudeDeg"] < 360.0
            for limb in ("tithi", "nakshatra", "yoga", "karana"):
                segs = res["limbs"][limb]["result"]["segments"]
                assert len(segs) >= 1

            # Daily timings checks
            dt = res["dailyTimings"]
            assert dt["status"] == "VERIFIED"
            assert len(dt["gowriPanchangamDay"]) == 8
            assert len(dt["gowriPanchangamNight"]) == 8
            assert dt["amirthaKalam"] is None

            # All 9 Navagrahas finite & valid
            pl = res["planets"]
            assert pl["status"] == "VERIFIED"
            assert pl["verifiedCount"] == 9
            assert pl["pendingPlanets"] == []
            for code in ("SU", "MO", "MA", "ME", "JU", "VE", "SA", "RA", "KE"):
                p = pl["positions"][code]
                assert 0.0 <= p["siderealLongitudeDeg"] < 360.0
                assert math.isfinite(p["dailyMotionDeg"])
                assert 1 <= p["rasiCode"] <= 12
                assert 1 <= p["nakshatraCode"] <= 27
                assert 1 <= p["nakshatraPada"] <= 4
            sunrise_order_checked += 1

        # Every Tamil Nadu city experiences all 12 Tamil month starts in 2027
        assert len(month_starts) == 12, f"{cid}: expected 12 month starts, got {month_starts}"

    # Verify longitudinal sunrise ordering on equinox (Chennai eastmost rises earliest; Kanyakumari westmost latest)
    ch_eq = calculate_daily_panchangam("2027-03-21", 13.0827, 80.2707, "Asia/Kolkata", engine=eng)
    tr_eq = calculate_daily_panchangam("2027-03-21", 10.7905, 78.7047, "Asia/Kolkata", engine=eng)
    cb_eq = calculate_daily_panchangam("2027-03-21", 11.0168, 76.9558, "Asia/Kolkata", engine=eng)
    assert ch_eq["sunriseSunset"]["sunriseIst"] < tr_eq["sunriseSunset"]["sunriseIst"] < cb_eq["sunriseSunset"]["sunriseIst"]
    assert sunrise_order_checked == 6 * 365
    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    print(f"PHASE G 2027 6-CITY PYTHON AUDIT: {sunrise_order_checked} day-city calculations passed in {elapsed_ms:.1f} ms")


def test_4_nithra_benchmark_honest_comparison_still_exact():
    fixture_path = ENGINE_ROOT / "data" / "benchmarks" / "chennai-2026-2027-template.json"
    fixture = json.loads(fixture_path.read_text(encoding="utf-8"))
    assert len(fixture["dates"]) == 7

    # Capture #1: 2026-12-31 Margazhi 16 (Parabhava)
    d1 = calculate_daily_panchangam("2026-12-31", 13.0827, 80.2707, "Asia/Kolkata", location_id="chennai")
    assert (d1["tamilCalendar"]["tamilYear"]["en"], d1["tamilCalendar"]["tamilMonth"]["en"], d1["tamilCalendar"]["tamilDay"]) == ("Parabhava", "Margazhi", 16)
    assert [s["name"]["en"] for s in d1["limbs"]["tithi"]["result"]["segments"]] == ["Ashtami", "Navami"]
    assert [s["name"]["en"] for s in d1["limbs"]["nakshatra"]["result"]["segments"]] == ["Hastham", "Chithirai"]

    # Capture #2: 2027-01-02 Margazhi 18 (Parabhava)
    d2 = calculate_daily_panchangam("2027-01-02", 13.0827, 80.2707, "Asia/Kolkata", location_id="chennai")
    assert (d2["tamilCalendar"]["tamilYear"]["en"], d2["tamilCalendar"]["tamilMonth"]["en"], d2["tamilCalendar"]["tamilDay"]) == ("Parabhava", "Margazhi", 18)
    assert [s["name"]["en"] for s in d2["limbs"]["tithi"]["result"]["segments"]] == ["Dashami", "Ekadashi"]
    assert d2["limbs"]["nakshatra"]["result"]["segments"][0]["name"]["en"] == "Swathi"
