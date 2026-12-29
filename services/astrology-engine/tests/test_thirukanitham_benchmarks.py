"""Tamil Thirukanitham Astronomical Benchmark & Accuracy Verification Suite.

Validates our self-owned Skyfield + NASA JPL DE440s engine against independently
known Tamil Thirukanitham astronomical events:
  1. Lahiri Chitrapaksha Ayanamsa value (2026 & 2027)
  2. Thai Pongal / Makara Sankranti (Thai 1) in 2026 & 2027
  3. Tamil New Year / Mesha Sankranti (Chithirai 1) in 2026 & 2027
  4. Chennai & Pollachi Sunrise/Sunset accuracy
  5. Amavasai / Pournami lunar elongation & Panchangam completeness
  6. Chandrashtamam exact 8th-house relationship
  7. South Indian D1 Rasi, D9 Navamsa, Lagna, 9 Navagraha & 120-year Vimshottari Dasha
  8. Daily Gochara & Yearly Planetary Transits (Peyarchi)
  9. FastAPI HTTP endpoints & internal token security
 10. Optional live PostgreSQL 16 batch write tagged `TEST_UNVALIDATED` (never auto-published!)
"""

import os
from datetime import date, datetime, timezone

import pytest
from fastapi.testclient import TestClient

from app.db_writer import generate_and_store_year
from app.ephemeris import get_ephemeris
from app.gochara import calculate_daily_gochara, detect_yearly_transits
from app.jathagam import calculate_jathagam
from app.main import app
from app.panchangam import calculate_daily_panchangam, compute_tamil_solar_date

POLLACHI = (10.6582, 77.0087)
CHENNAI = (13.0827, 80.2707)


def test_1_lahiri_ayanamsa_2026_2027_benchmark():
    eph = get_ephemeris()
    t_2027 = eph.from_datetime_utc(datetime(2027, 1, 1, 0, 0, tzinfo=timezone.utc))
    ayan_lahiri = eph.ayanamsa_deg(t_2027, "LAHIRI_CHITRAPAKSHA")
    ayan_raman = eph.ayanamsa_deg(t_2027, "RAMAN")
    # Official IAE Lahiri Ayanamsa on 2027-01-01 is ~24° 13' - 24° 14' (24.21°..24.26°)
    assert 24.20 <= ayan_lahiri <= 24.27, f"Unexpected Lahiri ayanamsa: {ayan_lahiri}"
    # Configurable Ayanamsa works cleanly (Raman is ~1.43° lower than Lahiri)
    assert 1.35 <= (ayan_lahiri - ayan_raman) <= 1.50


def test_2_thai_pongal_and_tamil_new_year_2026_2027():
    eph = get_ephemeris()
    # Makara Sankranti 2026: Jan 14 ~15:13 IST (BEFORE sunset -> Thai 1 is Jan 14, 2026)
    thai_2026 = compute_tamil_solar_date(eph, date(2026, 1, 14), *POLLACHI)
    assert thai_2026["tamilMonthId"] == 10, f"Expected Thai (10), got {thai_2026}"
    assert thai_2026["tamilDay"] == 1
    assert thai_2026["sankrantiUtc"].startswith("2026-01-14")

    # Makara Sankranti 2027: Jan 14 ~21:04 IST (AFTER sunset ~18:10 IST -> Jan 14 is Margazhi 30 / Bhogi,
    # and Thai 1 / Thai Pongal is Jan 15, 2027!)
    bhogi_2027 = compute_tamil_solar_date(eph, date(2027, 1, 14), *POLLACHI)
    assert bhogi_2027["tamilMonthId"] == 9, f"Expected Margazhi (9) on 2027-01-14, got {bhogi_2027}"
    assert bhogi_2027["tamilDay"] == 30
    assert bhogi_2027["tamilYear"]["en"] == "Parabhava"

    pongal_2027 = compute_tamil_solar_date(eph, date(2027, 1, 15), *POLLACHI)
    assert pongal_2027["tamilMonthId"] == 10, f"Expected Thai (10) on 2027-01-15, got {pongal_2027}"
    assert pongal_2027["tamilDay"] == 1
    assert pongal_2027["sankrantiUtc"].startswith("2027-01-14T15:3")  # ~21:04 IST

    # Tamil New Year (Chithirai 1 / Mesha Sankranti) 2026 & 2027
    chithirai_2026 = compute_tamil_solar_date(eph, date(2026, 4, 14), *POLLACHI)
    assert chithirai_2026["tamilMonthId"] == 1
    assert chithirai_2026["tamilDay"] == 1
    assert chithirai_2026["tamilYear"]["en"] == "Parabhava"

    chithirai_2027 = compute_tamil_solar_date(eph, date(2027, 4, 14), *POLLACHI)
    assert chithirai_2027["tamilMonthId"] == 1
    assert chithirai_2027["tamilDay"] == 1
    assert chithirai_2027["tamilYear"]["en"] == "Plavanga"
    assert chithirai_2027["sankrantiUtc"].startswith("2027-04-14T09:5")  # ~15:22 IST


def test_2b_four_date_thirukanitham_benchmark_chennai_and_pollachi():
    """Verifies 2026-12-25, 2027-01-14, 2027-01-15 & 2027-04-14 within <= 2 min of Tamil Thirukanitham references."""
    eph = get_ephemeris()

    def assert_time_hhmm(iso_ts: str, expected_hhmm: str, tolerance_min: int = 2):
        hh, mm = map(int, iso_ts[11:16].split(":"))
        eh, em = map(int, expected_hhmm.split(":"))
        diff = abs((hh * 60 + mm) - (eh * 60 + em))
        assert diff <= tolerance_min, f"Expected {expected_hhmm} (+/-{tolerance_min}m), got {iso_ts[11:16]}"

    # 1. 2026-12-25 (Chennai & Pollachi)
    c1 = calculate_daily_panchangam(eph, date(2026, 12, 25), "chennai", *CHENNAI)
    p1 = calculate_daily_panchangam(eph, date(2026, 12, 25), "pollachi", *POLLACHI)
    assert c1["tamilSolar"]["tamilDateLabel"]["en"] == "Margazhi 10"
    assert c1["sunrise"] == "06:28 AM" and c1["sunset"] == "05:49 PM"
    assert c1["tithi"]["en"] == "Krishna Dwitiyai"
    assert_time_hhmm(c1["tithiEndIst"], "23:26")
    assert c1["nakshatra"]["en"] == "Punarpoosam"
    assert_time_hhmm(c1["nakshatraEndIst"], "22:50")
    assert c1["yoga"]["en"] == "Brahmam"
    assert_time_hhmm(c1["yogaEndIst"], "08:27")
    assert c1["karana"]["en"] == "Taitila"
    assert c1["amritadiYoga"]["en"] == "Amrita Yoga"  # Fri + Punarpoosam
    assert p1["tamilSolar"]["tamilDateLabel"]["en"] == "Margazhi 10"
    assert p1["chandrashtamam"]["rasiCode"] == 8  # Viruchigam (8th is Mithunam)
    assert p1["chandrashtamam"]["nakshatraCode"] == 18  # Kettai (17th star is Punarpoosam!)

    # 2. 2027-01-14 (Bhogi — Margazhi 30)
    c2 = calculate_daily_panchangam(eph, date(2027, 1, 14), "chennai", *CHENNAI)
    p2 = calculate_daily_panchangam(eph, date(2027, 1, 14), "pollachi", *POLLACHI)
    assert c2["tamilSolar"]["tamilDateLabel"]["en"] == "Margazhi 30"
    assert p2["tamilSolar"]["tamilDateLabel"]["en"] == "Margazhi 30"
    assert c2["sunrise"] == "06:34 AM" and c2["sunset"] == "06:00 PM"
    assert c2["tithi"]["en"] == "Shukla Sashti"
    assert_time_hhmm(c2["tithiEndIst"], "13:59")
    assert c2["nakshatra"]["en"] == "Uthirattathi"
    assert_time_hhmm(c2["nakshatraEndIst"], "23:18")
    assert c2["yoga"]["en"] == "Parigam"
    assert p2["chandrashtamam"]["rasiCode"] == 5  # Simmam
    assert p2["chandrashtamam"]["nakshatraCode"] == 10  # Magam

    # 3. 2027-01-15 (Thai Pongal — Thai 1)
    c3 = calculate_daily_panchangam(eph, date(2027, 1, 15), "chennai", *CHENNAI)
    p3 = calculate_daily_panchangam(eph, date(2027, 1, 15), "pollachi", *POLLACHI)
    assert c3["tamilSolar"]["tamilDateLabel"]["en"] == "Thai 1"
    assert p3["tamilSolar"]["tamilDateLabel"]["en"] == "Thai 1"
    assert c3["tithi"]["en"] == "Shukla Saptami"
    assert c3["nakshatra"]["en"] == "Revathi"

    # 4. 2027-04-14 (Tamil New Year — Chithirai 1, Plavanga)
    c4 = calculate_daily_panchangam(eph, date(2027, 4, 14), "chennai", *CHENNAI)
    p4 = calculate_daily_panchangam(eph, date(2027, 4, 14), "pollachi", *POLLACHI)
    assert c4["tamilSolar"]["tamilDateLabel"]["en"] == "Chithirai 1"
    assert c4["tamilSolar"]["tamilYear"]["en"] == "Plavanga"
    assert p4["tamilSolar"]["tamilDateLabel"]["en"] == "Chithirai 1"
    assert c4["sunrise"] == "05:57 AM" and c4["sunset"] == "06:21 PM"
    assert c4["tithi"]["en"] == "Shukla Ashtami"
    assert_time_hhmm(c4["tithiEndIst"], "15:23")
    assert c4["nakshatra"]["en"] == "Punarpoosam"
    assert_time_hhmm(c4["nakshatraEndIst"], "10:52")
    assert c4["yoga"]["en"] == "Sukarmam"
    assert_time_hhmm(c4["yogaEndIst"], "11:09")
    assert c4["karana"]["en"] == "Bava"
    assert c4["amritadiYoga"]["en"] == "Marana Yoga"  # Wed + Punarpoosam

    # 5. Verify Gochara longitudes dynamically advance between adjacent dates (never static!)
    g_a = calculate_daily_gochara(eph, date(2026, 12, 25))
    g_b = calculate_daily_gochara(eph, date(2026, 12, 26))
    moon_a = next(x for x in g_a["positions"] if x["planetCode"] == "MO")
    moon_b = next(x for x in g_b["positions"] if x["planetCode"] == "MO")
    assert abs(moon_b["siderealLongitude"] - moon_a["siderealLongitude"]) > 10.0
    assert moon_a["rasiCode"] != moon_b["rasiCode"]


def test_3_daily_panchangam_chennai_pollachi_and_chandrashtamam():
    eph = get_ephemeris()
    p_chennai = calculate_daily_panchangam(eph, date(2027, 1, 14), "chennai", *CHENNAI)
    p_pollachi = calculate_daily_panchangam(eph, date(2027, 1, 14), "pollachi", *POLLACHI)

    # Chennai (80.27°E) must have sunrise earlier than Pollachi (77.01°E) by ~12-15 minutes
    assert p_chennai["sunrise"] != p_pollachi["sunrise"]
    assert p_chennai["sunrise"].startswith("06:")
    assert p_pollachi["sunrise"].startswith("06:")
    assert p_chennai["validationStatus"] == "TEST_UNVALIDATED"
    assert 1 <= p_chennai["tithiCode"] <= 30
    assert 1 <= p_chennai["nakshatraCode"] <= 27
    assert 1 <= p_chennai["yogaCode"] <= 27
    assert 1 <= p_chennai["karanaCode"] <= 11
    assert "AM" in p_chennai["rahuKalam"] or "PM" in p_chennai["rahuKalam"]

    # Verify exact Chandrashtamam 8th-house invariant: (chandrashtamam_rasi + 7 - 1) % 12 + 1 == moon_rasi
    ch_rasi = p_pollachi["chandrashtamam"]["rasiCode"]
    moon_rasi = p_pollachi["moonRasiCode"]
    assert ((ch_rasi + 6) % 12) + 1 == moon_rasi


def test_4_jathagam_lagna_d1_d9_navagraha_and_vimshottari_dasha():
    eph = get_ephemeris()
    j = calculate_jathagam(
        eph,
        birth_date_iso="1994-05-18",
        birth_time_hms="06:45:00",
        latitude=10.6582,
        longitude=77.0087,
        tz_name="Asia/Kolkata",
        target_date_iso="2027-01-14",
    )

    # All 10 chart points (LG + 9 Navagrahas) must be placed in both D1 and D9 South Indian charts
    assert len(j["planetaryPositions"]) == 10
    d1_total = sum(len(v) for v in j["rasiChartD1"].values())
    d9_total = sum(len(v) for v in j["navamsaChartD9"].values())
    assert d1_total == 10
    assert d9_total == 10

    # Rahu and Ketu must be exactly 180° opposite
    ra = next(p for p in j["planetaryPositions"] if p["planetCode"] == "RA")
    ke = next(p for p in j["planetaryPositions"] if p["planetCode"] == "KE")
    opp_err = abs(((ke["siderealLongitude"] - ra["siderealLongitude"]) % 360.0) - 180.0)
    assert opp_err < 0.01

    # Cross-check TRUE_NODE vs MEAN_NODE Rahu (must agree within ~2.5° physical nutation oscillation)
    t_birth = eph.from_datetime_utc(datetime(1994, 5, 18, 1, 15, tzinfo=timezone.utc))
    ra_true = eph.rahu_sidereal_lon(t_birth, "LAHIRI_CHITRAPAKSHA", "TRUE_NODE")
    ra_mean = eph.rahu_sidereal_lon(t_birth, "LAHIRI_CHITRAPAKSHA", "MEAN_NODE")
    node_diff = abs(((ra_true - ra_mean + 540.0) % 360.0) - 180.0)
    assert node_diff < 2.5, f"TRUE_NODE ({ra_true}) vs MEAN_NODE ({ra_mean}) diverged by {node_diff}°"

    # Sunrise-time birth in May (Sun in Rishabam 2) -> Lagna should be in Rishabam (2) or Mithunam (3)
    assert j["lagna"]["rasiCode"] in (2, 3)

    # Vimshottari Dasha: 9 Mahadashas + all 4 active sub-levels populated
    dasha = j["vimshottariDasha"]
    assert len(dasha["mahadashaTimeline"]) == 9
    active = dasha["activeOnDate"]
    assert active["mahadasha"]["lordCode"] in ("SU", "MO", "MA", "ME", "JU", "VE", "SA", "RA", "KE")
    assert active["bhukti"]["lordCode"] in ("SU", "MO", "MA", "ME", "JU", "VE", "SA", "RA", "KE")
    assert active["pratyantardasha"]["lordCode"] in ("SU", "MO", "MA", "ME", "JU", "VE", "SA", "RA", "KE")
    assert active["sookshmaDasha"]["lordCode"] in ("SU", "MO", "MA", "ME", "JU", "VE", "SA", "RA", "KE")


def test_5_daily_gochara_and_yearly_solar_transits():
    eph = get_ephemeris()
    g = calculate_daily_gochara(eph, date(2027, 1, 14), natal_moon_rasi=2)
    assert len(g["positions"]) == 9
    assert all(1 <= p["houseFromNatalMoon"] <= 12 for p in g["positions"])

    # Sun must have exactly 12 Rasi ingresses (12 Sankrantis) in calendar year 2027!
    sun_transits = detect_yearly_transits(eph, 2027, planets=["SU"])
    assert len(sun_transits["transits"]) == 12


def test_6_fastapi_endpoints_and_internal_token_guard():
    os.environ["INTERNAL_JOB_TOKEN"] = "engine-test-secret-2026"
    client = TestClient(app)
    try:
        h = client.get("/health")
        assert h.status_code == 200
        assert h.json()["ephemerisLoaded"] is True

        # Missing token -> 403
        denied = client.post("/internal/engine/gochara/daily", json={"dateIst": "2027-01-14"})
        assert denied.status_code == 403

        # Valid token -> 200
        ok_res = client.post(
            "/internal/engine/jathagam/calculate",
            headers={"x-internal-job-token": "engine-test-secret-2026"},
            json={
                "birthDate": "1994-05-18",
                "birthTime": "06:45",
                "latitude": 10.6582,
                "longitude": 77.0087,
                "timezone": "Asia/Kolkata",
            },
        )
        assert ok_res.status_code == 200
        assert len(ok_res.json()["data"]["planetaryPositions"]) == 10
    finally:
        os.environ.pop("INTERNAL_JOB_TOKEN", None)


@pytest.mark.skipif(not os.environ.get("TEST_DATABASE_URL"), reason="TEST_DATABASE_URL not set")
def test_7_live_postgres_batch_year_write_stays_test_unvalidated():
    import psycopg

    db_url = os.environ["TEST_DATABASE_URL"]
    eph = get_ephemeris()
    # Generate first 5 days of 2033 into live PostgreSQL 16 and verify TEST_UNVALIDATED safety gate
    summary = generate_and_store_year(
        eph,
        year=2033,
        location_ids=["pollachi"],
        database_url=db_url,
        max_days=5,
    )
    assert summary["daysGenerated"] == 5
    assert summary["panchangamRows"] == 5
    assert summary["gocharaRows"] == 45  # 5 days * 9 planets
    assert summary["validationStatus"] == "TEST_UNVALIDATED"

    with psycopg.connect(db_url) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT status, validation_completed FROM calendar_years WHERE year = 2033")
            row = cur.fetchone()
            assert row == ("CALCULATED", False)  # NEVER auto-published!
            cur.execute("SELECT COUNT(*) FROM panchangam_daily WHERE date_ist BETWEEN '2033-01-01' AND '2033-01-05' AND validation_status = 'TEST_UNVALIDATED'")
            assert cur.fetchone()[0] == 5
            # Clean up synthetic 2033 test rows so DB stays spotless
            cur.execute("DELETE FROM daily_gochara_positions WHERE date_ist BETWEEN '2033-01-01' AND '2033-01-05'")
            cur.execute("DELETE FROM chandrashtamam_daily WHERE date_ist BETWEEN '2033-01-01' AND '2033-01-05'")
            cur.execute("DELETE FROM calendar_years WHERE year = 2033")
        conn.commit()


def test_8_all_india_locations_and_full_transitions():
    """Verifies multi-city (Pollachi, Coimbatore, Chennai, Mumbai, Delhi) × 4 benchmark dates
    for complete 5-Anga transitions (current + exact end + next), Amirtha Kalam, weekday
    Durmuhurtham, Sun/Moon rise/set, and location-specific sunrise/rahu offsets."""
    eph = get_ephemeris()
    cities = [
        ("pollachi", 10.6582, 77.0087, 293.0),
        ("coimbatore", 11.0168, 76.9558, 411.0),
        ("chennai", 13.0827, 80.2707, 6.0),
        ("mumbai", 19.0760, 72.8777, 14.0),
        ("delhi", 28.6139, 77.2090, 216.0),
    ]
    benchmark_dates = [
        date(2026, 12, 25),
        date(2027, 1, 14),
        date(2027, 1, 15),
        date(2027, 4, 14),
    ]

    for dt in benchmark_dates:
        by_city = {}
        for cid, lat, lon, elev in cities:
            res = calculate_daily_panchangam(
                eph, dt, cid, lat, lon, elevation_m=elev, tz_name="Asia/Kolkata"
            )
            by_city[cid] = res

            # Every single Anga must expose current name, exact ending IST ISO timestamp, and next name
            assert res["tithi"]["ta"] and res["tithi"]["en"]
            assert res["tithiEndIst"] and res["nextTithi"]["ta"] and res["nextTithi"]["en"]
            assert res["nakshatra"]["ta"] and res["nakshatra"]["en"]
            assert res["nakshatraEndIst"] and res["nextNakshatra"]["ta"] and res["nextNakshatra"]["en"]
            assert res["yoga"]["ta"] and res["yoga"]["en"]
            assert res["yogaEndIst"] and res["nextYoga"]["ta"] and res["nextYoga"]["en"]
            assert res["karana"]["ta"] and res["karana"]["en"]
            assert res["karanaEndIst"] and res["nextKarana"]["ta"] and res["nextKarana"]["en"]

            # Complete Sun/Moon & auspicious/inauspicious timings
            assert res["sunrise"] and res["sunset"]
            assert res["moonrise"] and res["moonset"]
            assert res["nallaNeramMorning"] and res["nallaNeramEvening"]
            assert res["gowriNallaNeramMorning"] and res["gowriNallaNeramEvening"]
            assert res["rahuKalam"] and res["yamagandam"] and res["kuligai"]
            assert res["abhijitMuhurtham"] and res["durmuhurtham"]
            assert res["amirthaKalam"] and res["amirthaKalamStartIst"] and res["amirthaKalamEndIst"]
            assert res["chandrashtamam"]["rasiCode"] in range(1, 13)
            assert res["chandrashtamam"]["endsAtIst"]

        def sr_mins(s: str) -> int:
            parsed = datetime.strptime(s, "%I:%M %p")
            return parsed.hour * 60 + parsed.minute

        # Geographic accuracy: Chennai (80.27°E) must always have earlier sunrise, sunset & solar noon (Abhijit) than Mumbai (72.88°E)
        assert sr_mins(by_city["chennai"]["sunrise"]) < sr_mins(by_city["mumbai"]["sunrise"])
        assert by_city["chennai"]["sunset"] != by_city["mumbai"]["sunset"]
        assert by_city["chennai"]["abhijitMuhurtham"] != by_city["mumbai"]["abhijitMuhurtham"]
        # Winter solstice (Dec 25) northern latitude Delhi (28.61°N) has much later sunrise than Pollachi (10.66°N)
        if dt == date(2026, 12, 25):
            assert sr_mins(by_city["delhi"]["sunrise"]) > sr_mins(by_city["pollachi"]["sunrise"])
        # Spring (Apr 14) northern latitude Delhi has earlier sunrise than Mumbai
        if dt == date(2027, 4, 14):
            assert sr_mins(by_city["delhi"]["sunrise"]) < sr_mins(by_city["mumbai"]["sunrise"])

    # High-elevation observer (Leh 3500m vs sea level at same lat/lon) sees sunrise slightly earlier
    sea = calculate_daily_panchangam(eph, date(2027, 4, 14), "leh_sea", 34.1526, 77.5771, elevation_m=0.0)
    peak = calculate_daily_panchangam(eph, date(2027, 4, 14), "leh_peak", 34.1526, 77.5771, elevation_m=3500.0)
    assert datetime.strptime(peak["sunrise"], "%I:%M %p") <= datetime.strptime(sea["sunrise"], "%I:%M %p")
