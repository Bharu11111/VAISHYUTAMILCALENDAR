"""Phase B5 Automated Tests — Traditional Tamil Daily Timings & Pure Vakya Nine-Planet Engine.

Covers:
  1. Verified `daily-timings-vakyakarana.v1.json` & `planets-vakyakarana-nodes.v1.json` provenance.
  2. Verified 7-weekday Rahu Kalam, Yamagandam (Day & Night), Kuligai, Nalla Neram, Gowri Nalla Neram,
     Soolam/Parigaram against Nithra Thu 2026-12-31 & Sat 2027-01-02 captures + all 7 weekdays.
  3. Complete 16-slot Gowri Panchangam (8 Day + 8 Night) & Sunrise/Sunset-scaled 1/8th timings
     across multiple years (2025-2028) and Tamil Nadu locations (Chennai, Pollachi, Madurai, Kanyakumari).
  4. 15-Muhurta Abhijit Muhurtham (omitted on Wednesday) & Durmuhurtham (Saturday 1st+2nd Muhurtas).
  5. Sunrise-split Amritadi Yoga, Nethiram, Jeevan, and Nokku Naal verified against Dec 31 & Jan 2.
  6. Verified Vakyakarana Ch. 1 Rahu & Ketu (1,600,066 / 6,792 / 9K/169,809 => 6,792.36d exact):
     zero-fitted verification against Tamil Vakya Rahu Peyarchi on 2025-04-26 (Kumbha) & 2026-11-13 (Makara).
  7. `GrahavakyaTable` strict count enforcement (570/528/231/195/551) & synodic interpolation harness.
  8. Phase B5 orchestrator & strict PendingVerificationError gates on MO & Appendix III star planets.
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
    ABHIJIT_MUHURTA_SLOT_1BASED,
    ABHIJIT_OMITTED_WEEKDAYS,
    DAYTIME_MUHURTA_COUNT,
    KETU_OFFSET_DEG,
    PHASE_B5_ENGINE_VERSION,
    RAHU_BASE_CYCLE_DAYS,
    RAHU_CORR_DENOMINATOR,
    RAHU_CORR_NUMERATOR,
    RAHU_DAILY_MOTION_DEG,
    RAHU_DAYS_PER_RASI,
    RAHU_EFFECTIVE_PERIOD_DAYS,
    RAHU_SHODHYADINA,
    STAR_PLANET_EXPECTED_COUNTS,
    BilingualText,
    GrahavakyaEntry,
    GrahavakyaTable,
    LimbSegment,
    NakshatraDayResult,
    ObserverLocation,
    PendingDailyTimingsEngine,
    PendingNinePlanetEngine,
    PendingVerificationError,
    PureVakyaEngine,
    TithiDayResult,
    VakyakaranaDailyTimingsEngine,
    VakyakaranaNinePlanetEngine,
    VakyakaranaSunriseSunsetEngine,
    compute_vakyakarana_ketu_longitude_deg,
    compute_vakyakarana_rahu_longitude_deg,
    get_amritadi_yoga,
    get_jeevan,
    get_nethiram,
    get_nokku_naal,
    signed_angle_diff_deg,
)

IST = timezone(timedelta(hours=5, minutes=30))
CHENNAI = ObserverLocation("chennai", "Chennai", "சென்னை", 13.0827, 80.2707, 6.0, "Asia/Kolkata")
POLLACHI = ObserverLocation("pollachi", "Pollachi", "பொள்ளாச்சி", 10.6580, 77.0080, 293.0, "Asia/Kolkata")
MADURAI = ObserverLocation("madurai", "Madurai", "மதுரை", 9.9252, 78.1198, 134.0, "Asia/Kolkata")
KANYAKUMARI = ObserverLocation("kanyakumari", "Kanyakumari", "கன்னியாகுமரி", 8.0883, 77.5385, 30.0, "Asia/Kolkata")


def test_1_verified_phase_b5_constants_and_provenance():
    dt_json = json.loads((ENGINE_ROOT / "data" / "verified" / "daily-timings-vakyakarana.v1.json").read_text(encoding="utf-8"))
    pl_json = json.loads((ENGINE_ROOT / "data" / "verified" / "planets-vakyakarana-nodes.v1.json").read_text(encoding="utf-8"))

    assert dt_json["verificationStatus"] == "VERIFIED"
    assert pl_json["verificationStatus"] == "VERIFIED"
    assert DAYTIME_MUHURTA_COUNT == 15
    assert ABHIJIT_MUHURTA_SLOT_1BASED == 8
    assert ABHIJIT_OMITTED_WEEKDAYS == {2}

    # Exact Vakyakarana Ch. 1 Rahu algebraic identity: 6792 * 169809 / 169800 == 6792.36 exact
    assert RAHU_SHODHYADINA == 1_600_066
    assert RAHU_BASE_CYCLE_DAYS == 6_792
    assert RAHU_DAYS_PER_RASI == 566
    assert 12 * RAHU_DAYS_PER_RASI == RAHU_BASE_CYCLE_DAYS
    assert RAHU_CORR_NUMERATOR == 9 and RAHU_CORR_DENOMINATOR == 169_809
    assert abs(RAHU_EFFECTIVE_PERIOD_DAYS - 6792.36) < 1e-12
    assert KETU_OFFSET_DEG == 180.0
    assert sum(STAR_PLANET_EXPECTED_COUNTS.values()) == 2075

    # Pending items stay explicitly documented
    assert dt_json["pendingVerifications"]["amirthaKalamVarjyamTable"]["status"] == "PENDING_VERIFICATION"
    assert pl_json["pendingTranscriptions"]["vararuci248ChandravakyaFullTable"]["status"] == "PENDING_VERIFICATION"
    assert pl_json["pendingTranscriptions"]["vakyakaranaAppendixIIIGrahavakyas"]["status"] == "PENDING_VERIFICATION"


def test_2_nithra_verified_thursday_and_saturday_daily_timings():
    sr_eng = VakyakaranaSunriseSunsetEngine()
    dt_eng = VakyakaranaDailyTimingsEngine(sunrise_sunset_engine=sr_eng)

    # Thursday 2026-12-31 (Verified against user's Nithra capture)
    thu = date(2026, 12, 31)
    sr_thu = sr_eng.compute_sunrise_sunset(thu, CHENNAI)
    base_thu = dt_eng.compute_solar_only_timings(thu, CHENNAI, sr_thu)
    assert base_thu["rahu_kalam"] == "01:30 PM - 03:00 PM"
    assert base_thu["yamagandam_day"] == "06:00 AM - 07:30 AM"
    assert base_thu["yamagandam_night"] == "10:30 PM - 12:00 AM"
    assert base_thu["kuligai"] == "09:00 AM - 10:30 AM"
    assert base_thu["gowri_nalla_neram_evening"] == "06:30 PM - 07:30 PM"
    assert base_thu["soolam"].en == "South" and base_thu["parigaram"].en == "Oil"

    # Saturday 2027-01-02 (Verified against user's Nithra capture)
    sat = date(2027, 1, 2)
    sr_sat = sr_eng.compute_sunrise_sunset(sat, CHENNAI)
    base_sat = dt_eng.compute_solar_only_timings(sat, CHENNAI, sr_sat)
    assert base_sat["rahu_kalam"] == "09:00 AM - 10:30 AM"
    assert base_sat["yamagandam_day"] == "01:30 PM - 03:00 PM"
    assert base_sat["yamagandam_night"] == "07:30 PM - 09:00 PM"
    assert base_sat["kuligai"] == "06:00 AM - 07:30 AM"
    assert base_sat["nalla_neram_morning"] == "07:45 AM - 08:45 AM"
    assert base_sat["nalla_neram_evening"] == "04:45 PM - 05:45 PM"
    assert base_sat["gowri_nalla_neram_morning"] == "10:45 AM - 11:45 AM"
    assert base_sat["gowri_nalla_neram_evening"] == "09:30 PM - 10:30 PM"
    assert base_sat["soolam"].en == "East" and base_sat["parigaram"].en == "Curd"
    assert base_sat["amirtha_kalam"] is None  # Strictly uninvented


def test_3_sixteen_slot_gowri_panchangam_and_sunrise_scaling_multi_year_cities():
    sr_eng = VakyakaranaSunriseSunsetEngine()
    dt_eng = VakyakaranaDailyTimingsEngine(sunrise_sunset_engine=sr_eng)

    # Check all 7 weekdays across multiple years (2025-2028) & TN cities
    test_cases = [
        (date(2025, 4, 27), CHENNAI),      # Sun
        (date(2026, 6, 22), POLLACHI),     # Mon (Summer Solstice)
        (date(2026, 12, 22), MADURAI),     # Tue (Winter Solstice)
        (date(2027, 3, 24), KANYAKUMARI),  # Wed
        (date(2027, 1, 7), CHENNAI),       # Thu
        (date(2027, 1, 15), POLLACHI),     # Fri (Thai 1)
        (date(2028, 2, 26), MADURAI),      # Sat (Leap year)
    ]

    for d, loc in test_cases:
        sr_ss = sr_eng.compute_sunrise_sunset(d, loc)
        next_sr_ss = sr_eng.compute_sunrise_sunset(d + timedelta(days=1), loc)
        res = dt_eng.compute_solar_only_timings(d, loc, sr_ss)

        day_slots = res["gowri_panchangam_day"]
        night_slots = res["gowri_panchangam_night"]
        assert len(day_slots) == 8 and len(night_slots) == 8

        # Every weekday's Day & Night sequence must contain all 8 unique Gowri states (5 auspicious, 3 inauspicious)
        assert len({s.code for s in day_slots}) == 8
        assert len({s.code for s in night_slots}) == 8
        assert sum(1 for s in day_slots if s.auspicious) == 5
        assert sum(1 for s in night_slots if s.auspicious) == 5

        # Contiguity: Day spans exact [sunrise, sunset]; Night spans exact [sunset, next_sunrise]
        assert day_slots[0].starts_at_ist == sr_ss.sunrise_ist
        assert day_slots[-1].ends_at_ist == sr_ss.sunset_ist
        assert night_slots[0].starts_at_ist == sr_ss.sunset_ist
        assert night_slots[-1].ends_at_ist == next_sr_ss.sunrise_ist
        for a, b in zip(day_slots, day_slots[1:]):
            assert a.ends_at_ist == b.starts_at_ist
        for a, b in zip(night_slots, night_slots[1:]):
            assert a.ends_at_ist == b.starts_at_ist

        # Sunrise-scaled Rahu Kalam shifts west with longitude (Chennai vs Pollachi)
        rahu_win = res["rahu_kalam_sunrise_scaled"]
        assert sr_ss.sunrise_ist <= rahu_win.starts_at_ist < rahu_win.ends_at_ist <= sr_ss.sunset_ist

    # Location sensitivity check: on same date, Pollachi (77.01E) scaled Rahu starts ~13 min later than Chennai (80.27E)
    d_eq = date(2027, 3, 21)
    r_ch = dt_eng.compute_solar_only_timings(d_eq, CHENNAI, sr_eng.compute_sunrise_sunset(d_eq, CHENNAI))["rahu_kalam_sunrise_scaled"]
    r_po = dt_eng.compute_solar_only_timings(d_eq, POLLACHI, sr_eng.compute_sunrise_sunset(d_eq, POLLACHI))["rahu_kalam_sunrise_scaled"]
    shift_min = (r_po.starts_at_ist - r_ch.starts_at_ist).total_seconds() / 60.0
    assert 12.0 < shift_min < 14.0


def test_4_muhurta_system_abhijit_wednesday_omission_and_durmuhurtham():
    sr_eng = VakyakaranaSunriseSunsetEngine()
    dt_eng = VakyakaranaDailyTimingsEngine(sunrise_sunset_engine=sr_eng)

    # Wednesday 2027-01-06: Abhijit omitted (8th Muhurta is Durmuhurtham!)
    wed = date(2027, 1, 6)
    res_wed = dt_eng.compute_solar_only_timings(wed, CHENNAI, sr_eng.compute_sunrise_sunset(wed, CHENNAI))
    assert res_wed["abhijit_muhurtham"] is None
    assert res_wed["abhijit_window"] is None
    assert len(res_wed["durmuhurtham_windows"]) == 1

    # Saturday 2027-01-02: Abhijit present (8th Muhurta ~midday); Durmuhurtham = 1st & 2nd Muhurtas right at sunrise!
    sat = date(2027, 1, 2)
    sr_sat = sr_eng.compute_sunrise_sunset(sat, CHENNAI)
    res_sat = dt_eng.compute_solar_only_timings(sat, CHENNAI, sr_sat)
    assert res_sat["abhijit_muhurtham"] is not None
    durm = res_sat["durmuhurtham_windows"]
    assert len(durm) == 2
    assert durm[0].starts_at_ist == sr_sat.sunrise_ist
    assert durm[0].ends_at_ist == durm[1].starts_at_ist
    # Each daytime Muhurta in early January is ~45-46 minutes
    muh_min = (durm[0].ends_at_ist - durm[0].starts_at_ist).total_seconds() / 60.0
    assert 44.0 < muh_min < 47.0


def test_5_sunrise_split_amritadi_yoga_nethiram_jeevan_nokku_naal():
    sr_eng = VakyakaranaSunriseSunsetEngine()
    dt_eng = VakyakaranaDailyTimingsEngine(sunrise_sunset_engine=sr_eng)

    # Saturday 2027-01-02: Sunrise Swathi (#15) -> Visakam (#16) at 23:38 IST; Tithi Krishna Dashami (#25)
    # Before Sunrise (Fri + Swathi #15 -> Siddha); After Sunrise (Sat + Swathi #15 -> Amrita); After 23:38 (Sat + Visakam #16 -> Marana)
    sat = date(2027, 1, 2)
    sr_sat = sr_eng.compute_sunrise_sunset(sat, CHENNAI)
    nak_switch = datetime(2027, 1, 2, 23, 38, 0, tzinfo=IST)
    tithi_res = TithiDayResult(sunrise_tithi_code=25, paksha="KRISHNA", segments=[])
    nak_res = NakshatraDayResult(
        sunrise_nakshatra_code=15,
        segments=[
            LimbSegment(15, BilingualText("சுவாதி", "Swathi"), None, nak_switch),
            LimbSegment(16, BilingualText("விசாகம்", "Visakam"), nak_switch, None),
        ],
        chandrashtamam_nakshatra_segments=[],
        chandrashtamam_rasi_code=12,
    )
    full = dt_eng.compute_daily_timings(sat, CHENNAI, sr_sat, tithi_res, nak_res)
    assert len(full.amritadi_yoga_segments) == 3
    assert full.amritadi_yoga_segments[0].name.en == "Siddha Yoga"
    assert full.amritadi_yoga_segments[0].ends_at_ist == sr_sat.sunrise_ist
    assert full.amritadi_yoga_segments[1].name.en == "Amrita Yoga"
    assert full.amritadi_yoga_segments[1].starts_at_ist == sr_sat.sunrise_ist
    assert full.amritadi_yoga_segments[1].ends_at_ist == nak_switch
    assert full.amritadi_yoga_segments[2].name.en == "Marana Yoga"

    # Verified Nithra 2027-01-02 auxiliary indicators: Swathi -> 1 Eye, Sama Nokku; Dashami (#25) -> Half Life
    assert full.nethiram.en == "1 Eye (Half Vision)"
    assert full.jeevan.en == "Half Life (1/2 Jeevan)"
    assert full.nokku_naal.en == "Sama Nokku Naal (Neutral)"
    assert get_amritadi_yoga(5, 15)[1].en == "Amrita Yoga"
    assert get_nethiram(13).en == "1 Eye (Half Vision)"  # Dec 31 Hastham
    assert get_jeevan(23).en == "Half Life (1/2 Jeevan)"  # Dec 31 Krishna Ashtami
    assert get_nokku_naal(4).en == "Mel Nokku Naal (Upward)"


def test_6_verified_vakyakarana_ch1_rahu_ketu_and_2025_2026_transits():
    # At exact Rahu epoch (Kali day 1,600,066): Rahu == 0 deg, Ketu == 180 deg
    assert abs(compute_vakyakarana_rahu_longitude_deg(float(RAHU_SHODHYADINA)) - 0.0) < 1e-12
    assert abs(compute_vakyakarana_ketu_longitude_deg(float(RAHU_SHODHYADINA)) - 180.0) < 1e-12

    # Exact retrograde period check: +6792.36 days returns to exact 0.0 deg (mod 360)
    assert abs(signed_angle_diff_deg(compute_vakyakarana_rahu_longitude_deg(float(RAHU_SHODHYADINA) + RAHU_EFFECTIVE_PERIOD_DAYS), 0.0)) < 1e-10
    assert RAHU_DAILY_MOTION_DEG < 0.0

    # Zero-fitted independent empirical check against Tamil Vakya Rahu Peyarchi dates:
    # 1. April 26, 2025: Rahu enters Kumbha (330.0 deg)
    # 2. November 13, 2026: Rahu enters Makara (300.0 deg — Thirunageswaram/Keezhaperumpallam Vakya date!)
    eng = PureVakyaEngine.create_phase_b5_default()
    pl_eng: VakyakaranaNinePlanetEngine = eng.planets  # type: ignore[assignment]

    tr_2025 = pl_eng.find_rahu_transit(
        eng.ahargana.compute_ahargana(datetime(2025, 4, 26, 12, 0, tzinfo=IST), CHENNAI), 11
    )
    tr_2026 = pl_eng.find_rahu_transit(
        eng.ahargana.compute_ahargana(datetime(2026, 11, 13, 12, 0, tzinfo=IST), CHENNAI), 10
    )
    assert datetime.fromisoformat(tr_2025.transit_utc_iso).astimezone(IST).date() == date(2025, 4, 26)
    assert datetime.fromisoformat(tr_2026.transit_utc_iso).astimezone(IST).date() == date(2026, 11, 13)
    assert abs(compute_vakyakarana_rahu_longitude_deg(tr_2025.transit_kali_ahargana_days) - 330.0) < 1e-9
    assert abs(compute_vakyakarana_rahu_longitude_deg(tr_2026.transit_kali_ahargana_days) - 300.0) < 1e-9

    # Multi-year Rahu/Ketu exact 180-deg opposition invariant across 2025-2028
    for yr in (2025, 2026, 2027, 2028):
        dt = datetime(yr, 1, 15, 6, 30, tzinfo=IST)
        res = pl_eng.compute_verified_planets(dt, CHENNAI)
        ra = res.positions["RA"]
        ke = res.positions["KE"]
        assert abs(((ke.sidereal_longitude_deg - ra.sidereal_longitude_deg) % 360.0) - 180.0) < 1e-12
        assert ra.is_retrograde and ke.is_retrograde


def test_7_grahavakya_table_validator_and_synodic_interpolator():
    # Strict expected count enforcement (Guru requires 231 entries when strict_expected_count=True)
    short_entries = [GrahavakyaEntry(1, 0.0, 10.0), GrahavakyaEntry(2, 100.0, 20.0)]
    with pytest.raises(ValueError, match="exactly 231"):
        GrahavakyaTable("JU", 1_600_984.0, 398.88, 33.15, short_entries, strict_expected_count=True)

    # Non-strict test harness verifies piecewise-linear interpolation & retrograde detection
    test_tbl = GrahavakyaTable(
        "JU",
        epoch_kali_ahargana=1_872_900.0,
        synodic_cycle_days=400.0,
        cycle_longitude_advance_deg=33.0,
        entries=[
            GrahavakyaEntry(1, 0.0, 100.0, False),
            GrahavakyaEntry(2, 100.0, 110.0, False),
            GrahavakyaEntry(3, 200.0, 105.0, True),  # Retrograde segment (-0.05 deg/day)
            GrahavakyaEntry(4, 300.0, 120.0, False),
        ],
        source_label="TEST_ONLY_HARNESS",
        strict_expected_count=False,
    )
    lon_pro, spd_pro, retro_pro = test_tbl.evaluate(1_872_950.0)
    assert abs(lon_pro - 105.0) < 1e-9 and abs(spd_pro - 0.1) < 1e-9 and not retro_pro
    lon_ret, spd_ret, retro_ret = test_tbl.evaluate(1_873_050.0)
    assert abs(lon_ret - 107.5) < 1e-9 and abs(spd_ret + 0.05) < 1e-9 and retro_ret


def test_8_phase_b5_orchestrator_and_strict_unverified_table_gates():
    assert PHASE_B5_ENGINE_VERSION == "0.6.0-phase-b5-daily-timings-planets"
    engine = PureVakyaEngine.create_phase_b5_default()
    pl_eng: VakyakaranaNinePlanetEngine = engine.planets  # type: ignore[assignment]
    dt = datetime(2027, 1, 2, 6, 30, 0, tzinfo=IST)

    # All 9 Navagrahas are now verified and live (Phase F1-F5 complete: 2,075/2,075 Grahavakyas)!
    partial = pl_eng.compute_verified_planets(dt, CHENNAI)
    assert set(partial.positions.keys()) == {"SU", "MO", "MA", "ME", "JU", "VE", "SA", "RA", "KE"}
    assert set(partial.pending_planets) == set()
    assert partial.positions["SU"].rasi_code == 9   # Dhanus
    assert partial.positions["MO"].rasi_code == 7   # Tula (Swathi on 2027-01-02 sunrise)
    assert partial.positions["MA"].rasi_code == 5   # Simha (direct pre-retrograde on 2027-01-02)
    assert partial.positions["ME"].rasi_code == 9   # Dhanus (direct on 2027-01-02)
    assert partial.positions["JU"].rasi_code == 5   # Simha (retrograde on 2027-01-02)
    assert partial.positions["SA"].rasi_code == 12  # Meena (post Mar 6, 2026 Vakya Sani Peyarchi!)
    assert partial.positions["RA"].rasi_code == 10  # Makara (post Nov 13, 2026 Vakya transit!)
    assert partial.positions["KE"].rasi_code == 4   # Karkata

    # Full 9-planet call succeeds; full daily bundle remains gated on Suryavakya / Daily Timings tables
    full_nine = engine.planets.compute_nine_planets(dt, CHENNAI)
    assert full_nine.pending_planets == ()
    assert len(full_nine.positions) == 9
    with pytest.raises(PendingVerificationError):
        engine.calculate_daily_bundle(date(2027, 1, 2), CHENNAI)

    # Phase A Pending guard stubs preserved
    with pytest.raises(PendingVerificationError):
        PendingNinePlanetEngine().compute_nine_planets(dt, CHENNAI)
    sr_sat = engine.sunrise_sunset.compute_sunrise_sunset(date(2027, 1, 2), CHENNAI)
    with pytest.raises(PendingVerificationError):
        PendingDailyTimingsEngine().compute_daily_timings(
            date(2027, 1, 2), CHENNAI, sr_sat, TithiDayResult(25, "KRISHNA", []), NakshatraDayResult(15, [], [], 12)
        )
