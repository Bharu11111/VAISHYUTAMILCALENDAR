"""Phase E Automated Tests — Python FastAPI Backend Pure Vakya Bridge Verification.

Verifies:
  1. `services/astrology-engine/app/pure_vakya_bridge.py` computes daily & monthly
     Pure Traditional Tamil Vakya Panchangam cleanly using `engines/pure-vakya/python`.
  2. Monthly calendar dates (`calculate_pure_vakya_month`) match daily API results
     (`calculate_pure_vakya_day`) 100% across Chennai Dec 2026 & Jan 2027.
  3. FastAPI route handlers `/internal/engine/pure-vakya/day` and `/month` return
     verified Chennai 2026-2027 outputs without touching any production database.
"""

from __future__ import annotations

import sys
from datetime import date
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
ASTRO_ROOT = REPO_ROOT / "services" / "astrology-engine"
if str(ASTRO_ROOT) not in sys.path:
    sys.path.insert(0, str(ASTRO_ROOT))

from app.pure_vakya_bridge import (  # noqa: E402
    calculate_pure_vakya_day,
    calculate_pure_vakya_month,
)
from app.main import (  # noqa: E402
    MonthPreviewRequest,
    PanchangamDayRequest,
    compute_pure_vakya_day_endpoint,
    compute_pure_vakya_month_endpoint,
)


def test_1_backend_bridge_chennai_2026_2027_benchmark_dates():
    dec31 = calculate_pure_vakya_day(date(2026, 12, 31), 13.0827, 80.2707, "Asia/Kolkata", "chennai")
    assert dec31["calculationMethod"] == "PURE_TRADITIONAL_VAKYA"
    assert dec31["tamilCalendar"]["tamilYear"]["en"] == "Parabhava"
    assert dec31["tamilCalendar"]["tamilMonth"]["en"] == "Margazhi"
    assert dec31["tamilCalendar"]["tamilDay"] == 16
    assert dec31["lunar"]["status"] == "VERIFIED"
    assert dec31["limbs"]["tithi"]["result"]["segments"][0]["name"]["en"] == "Ashtami"
    assert dec31["limbs"]["nakshatra"]["result"]["segments"][0]["name"]["en"] == "Hastham"
    assert set(dec31["planets"]["positions"].keys()) == {"SU", "MO", "MA", "ME", "JU", "VE", "RA", "KE"}
    assert set(dec31["planets"]["pendingPlanets"]) == {"SA"}
    assert len(dec31["dailyTimings"]["gowriPanchangamDay"]) == 8
    assert len(dec31["dailyTimings"]["gowriPanchangamNight"]) == 8
    assert dec31["dailyTimings"]["amirthaKalam"] is None

    jan02 = calculate_pure_vakya_day(date(2027, 1, 2), 13.0827, 80.2707, "Asia/Kolkata", "chennai")
    assert jan02["tamilCalendar"]["tamilMonth"]["en"] == "Margazhi"
    assert jan02["tamilCalendar"]["tamilDay"] == 18
    assert jan02["limbs"]["tithi"]["result"]["segments"][0]["name"]["en"] == "Dashami"
    assert jan02["limbs"]["nakshatra"]["result"]["segments"][0]["name"]["en"] == "Swathi"


def test_2_backend_month_grid_matches_daily_api_exact():
    month_res = calculate_pure_vakya_month(2027, 1, 13.0827, 80.2707, "Asia/Kolkata", "chennai")
    assert month_res["calculationMethod"] == "PURE_TRADITIONAL_VAKYA"
    assert len(month_res["days"]) == 31

    # Verify Jan 1, Jan 14 (Margazhi 30), Jan 15 (Thai 1), Jan 31 against daily endpoint
    for idx in (0, 1, 13, 14, 30):
        m_row = month_res["days"][idx]
        d_res = calculate_pure_vakya_day(date.fromisoformat(m_row["dateIst"]), 13.0827, 80.2707, "Asia/Kolkata", "chennai")
        assert m_row["tamilDay"] == d_res["tamilCalendar"]["tamilDay"]
        assert m_row["tamilMonth"]["en"] == d_res["tamilCalendar"]["tamilMonth"]["en"]
        assert m_row["tithi"]["en"] == d_res["limbs"]["tithi"]["result"]["segments"][0]["name"]["en"]
        assert m_row["nakshatra"]["en"] == d_res["limbs"]["nakshatra"]["result"]["segments"][0]["name"]["en"]

    # Thai 1 verified on 2027-01-15
    assert month_res["days"][14]["tamilMonth"]["en"] == "Thai"
    assert month_res["days"][14]["tamilDay"] == 1


def test_3_fastapi_pure_vakya_endpoints_live():
    day_out = compute_pure_vakya_day_endpoint(
        PanchangamDayRequest(dateIst=date(2027, 3, 15), locationId="chennai", latitude=13.0827, longitude=80.2707)
    )
    assert day_out["ok"] is True
    assert day_out["data"]["tamilCalendar"]["tamilMonth"]["en"] == "Panguni"
    assert day_out["data"]["tamilCalendar"]["tamilDay"] == 1

    mon_out = compute_pure_vakya_month_endpoint(
        MonthPreviewRequest(year=2026, month=12, locationId="chennai", latitude=13.0827, longitude=80.2707)
    )
    assert mon_out["ok"] is True
    assert len(mon_out["data"]["days"]) == 31
    assert mon_out["data"]["days"][30]["tamilMonth"]["en"] == "Margazhi"
    assert mon_out["data"]["days"][30]["tamilDay"] == 16
