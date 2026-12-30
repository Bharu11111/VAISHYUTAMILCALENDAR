"""Automated Tests — ASTRONOMICAL_TOPOCENTRIC_SUPPLEMENT (Moonrise & Moonset, 2027 x 3 TN cities)."""

from __future__ import annotations

import pathlib
import sys
from datetime import date, datetime, timedelta

SUPP_ROOT = pathlib.Path(__file__).resolve().parents[1]
PY_SRC = SUPP_ROOT / "python"
if str(PY_SRC) not in sys.path:
    sys.path.insert(0, str(PY_SRC))

from astronomical_supplement import (  # noqa: E402
    MODULE_NAME,
    calculate_astronomical_moonrise_moonset,
)

CITIES = [
    ("chennai", 13.0827, 80.2707),
    ("pollachi", 10.6580, 77.0080),
    ("coimbatore", 11.0168, 76.9558),
]


def test_1_strict_isolation_from_pure_vakya():
    import ast
    tree = ast.parse((PY_SRC / "astronomical_supplement" / "moonrise.py").read_text(encoding="utf-8"))
    imported = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                imported.add(alias.name)
        elif isinstance(node, ast.ImportFrom) and node.module:
            imported.add(node.module)
    assert not any("pure_vakya" in name for name in imported), f"Forbidden Pure Vakya import: {imported}"
    res = calculate_astronomical_moonrise_moonset("2027-01-12", 13.0827, 80.2707)
    assert res["moduleName"] == MODULE_NAME
    assert res["calculationMethod"] == "ASTRONOMICAL_TOPOCENTRIC_SUPPLEMENT"
    assert res["methodLabel"]["en"] == "Astronomical Calculation"


def test_2_full_year_2027_three_cities_and_no_event_days():
    start = date(2027, 1, 1)
    by_city = {}
    for cid, lat, lon in CITIES:
        no_rise = []
        no_set = []
        rows = []
        for offset in range(365):
            d = start + timedelta(days=offset)
            r = calculate_astronomical_moonrise_moonset(d, lat, lon, "Asia/Kolkata", 330)
            assert r["dateIso"] == d.isoformat()
            if r["hasMoonrise"]:
                assert r["moonriseIst"] is not None and r["moonriseIst"].startswith(d.isoformat())
                assert r["moonriseFormatted"] is not None
            else:
                assert r["moonriseIst"] is None and r["moonriseFormatted"] is None
                no_rise.append(d.isoformat())
            if r["hasMoonset"]:
                assert r["moonsetIst"] is not None and r["moonsetIst"].startswith(d.isoformat())
                assert r["moonsetFormatted"] is not None
            else:
                assert r["moonsetIst"] is None and r["moonsetFormatted"] is None
                no_set.append(d.isoformat())
            rows.append(r)

        # In a 365-day year (~12.36 synodic months), expect ~11-13 no-moonrise and ~11-13 no-moonset days
        assert 11 <= len(no_rise) <= 13, f"{cid}: unexpected no_rise count {len(no_rise)}"
        assert 11 <= len(no_set) <= 13, f"{cid}: unexpected no_set count {len(no_set)}"
        by_city[cid] = rows
        print(f"  {cid:10s}: no_moonrise={len(no_rise)}, no_moonset={len(no_set)}")

    # East-to-west shift check on 2027-01-12 (idx 11): Pollachi/Coimbatore rise later than Chennai (~13 min)
    ch12 = by_city["chennai"][11]
    po12 = by_city["pollachi"][11]
    cb12 = by_city["coimbatore"][11]
    assert ch12["hasMoonrise"] and po12["hasMoonrise"] and cb12["hasMoonrise"]
    t_ch = datetime.fromisoformat(ch12["moonriseIst"])
    t_po = datetime.fromisoformat(po12["moonriseIst"])
    t_cb = datetime.fromisoformat(cb12["moonriseIst"])
    shift_po = (t_po - t_ch).total_seconds() / 60.0
    shift_cb = (t_cb - t_ch).total_seconds() / 60.0
    assert 8.0 <= shift_po <= 18.0
    assert 8.0 <= shift_cb <= 18.0
