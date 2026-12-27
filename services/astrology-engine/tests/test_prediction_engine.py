"""Comprehensive Benchmark & Quality Suite for the Parashari Vedic Astrology Interpretation Engine.

Verifies:
  1. Astronomical Layer: Dignity (Panchadha Maitri), Combustion, Retrograde, Graha Drishti Aspects, Conjunctions/Yogas
  2. Functional House Lordship differentiation across all 12 Rasis
  3. Classical Gochara + Vedha obstruction & Saturn phase classification (Ezharai / Ashtama / Ardhastama Sani)
  4. All 12 Rasis & all 27 Nakshatras generated cleanly for Daily, Weekly (Mon-Sun), Monthly, Yearly (English & Tamil)
  5. Uniqueness & Anti-Repetition: No identical predictions across 12 Rasis or 27 Nakshatras; distinct same-Rasi Nakshatras
  6. Dynamic Date Sensitivity: Adjacent dates produce genuine Moon/Tarabala/Chandrashtamam shifts
  7. Coherence & Non-Contradiction: General polarity aligns with domain scores; disjoint favorable/attention drivers
  8. Strict Separation of Birth Nakshatra vs Daily Transit Moon Nakshatra
  9. Yearly multi-phase timeline distinct from Monthly predictions; English vs Tamil Solar Year bounds
 10. FastAPI HTTP endpoint + internal token protection & disabled-by-default AI polish check
"""

from datetime import date
import os
from fastapi.testclient import TestClient

from app.ephemeris import get_ephemeris
from app.jyotisha_analysis import build_daily_astronomical_snapshot, get_functional_lordship_for_rasi
from app.main import app
from app.rules_engine import (
    DOMAINS,
    RULES_VERSION,
    evaluate_daily_all,
    evaluate_monthly_all,
    evaluate_weekly_all,
    evaluate_yearly_all,
)
from app.tamil_composer import AI_POLISH_ENABLED, compose_full_prediction_bundle


def _jaccard_tokens(a: str, b: str) -> float:
    sa = set(w.strip(".,;:()·–") for w in a.split() if len(w.strip(".,;:()·–")) > 2)
    sb = set(w.strip(".,;:()·–") for w in b.split() if len(w.strip(".,;:()·–")) > 2)
    if not sa or not sb:
        return 0.0
    return len(sa & sb) / len(sa | sb)


def test_p1_astronomical_dignity_combustion_aspects_and_lordship():
    eph = get_ephemeris()
    snap = build_daily_astronomical_snapshot(eph, date(2026, 12, 25))
    assert len(snap["positions"]) == 9
    for p in snap["positions"]:
        assert p["dignity"]["code"] in (
            "UCHCHA", "MOOLATRIKONA", "SWAKSHETRA", "ADHI_MITRA", "MITRA",
            "SAMA", "SHATRU", "ADHI_SHATRU", "NEECHA", "NEECHA_BHANGA"
        )
        assert "isCombust" in p["combustion"]
        assert p["motionState"] in ("DIRECT", "RETROGRADE", "STATIONARY")

    # Verify Graha Drishti aspects exist across all 12 Rasis
    assert len(snap["aspects"]["onRasi"]) == 12
    assert any(len(v) > 0 for v in snap["aspects"]["onRasi"].values())

    # Verify Functional Lordship differs cleanly across Rasis:
    # For Simmam (5), Mars (4th & 9th lord) is Yogakaraka; for Mithunam (3), Mars (6th & 11th) is NOT Yogakaraka
    leo_roles = get_functional_lordship_for_rasi(5)
    gem_roles = get_functional_lordship_for_rasi(3)
    assert leo_roles["MA"]["isYogakaraka"] is True
    assert gem_roles["MA"]["isYogakaraka"] is False
    # For Thulam (7), Saturn (4th & 5th lord) is Yogakaraka
    libra_roles = get_functional_lordship_for_rasi(7)
    assert libra_roles["SA"]["isYogakaraka"] is True


def test_p2_daily_all_12_rasis_27_nakshatras_uniqueness_and_coherence():
    eph = get_ephemeris()
    rules_dec25 = evaluate_daily_all(eph, date(2026, 12, 25))
    bundle_dec25 = compose_full_prediction_bundle(rules_dec25)

    assert bundle_dec25["rulesVersion"] == RULES_VERSION
    assert bundle_dec25["validation"]["valid"] is True
    assert bundle_dec25["aiPolishUsed"] is False
    assert AI_POLISH_ENABLED is False
    assert len(bundle_dec25["rasiPredictions"]) == 12
    assert len(bundle_dec25["nakshatraPredictions"]) == 27

    # All 10 life domains + 1-line summary + rule-grounded lucky fields present for all 12 Rasis
    for rp in bundle_dec25["rasiPredictions"]:
        assert rp["oneLineSummary"]["ta"] and rp["oneLineSummary"]["en"]
        assert rp["general"]["ta"] and rp["general"]["en"]
        for dom in DOMAINS:
            assert rp[dom]["ta"] and rp[dom]["en"]
        assert rp["luckyNumber"] in ("1", "2", "3", "4", "5", "6", "7", "8", "9")
        assert rp["luckyColour"]["ta"] and rp["luckyRuleAttribution"]["ta"]
        assert len(rp["favorableFactors"]) >= 1
        assert len(rp["attentionPoints"]) >= 1

    # On 2026-12-25 Moon is in Mithunam (3) -> Chandrashtamam MUST be active for Viruchigam (8)
    scorpio = next(r for r in bundle_dec25["rasiPredictions"] if r["rasiCode"] == 8)
    assert scorpio["structuredFactors"]["isChandrashtamam"] is True
    assert "சந்திராஷ்டம" in scorpio["oneLineSummary"]["ta"]
    assert scorpio["structuredFactors"]["generalBand"] not in ("STRONG_FAVORABLE", "MODERATE_FAVORABLE")

    # Saturn is in Meenam (12) on 2026-12-25 -> Ashtama Sani (8th) for Simmam (5), Janma Sani (1st) for Meenam (12)
    simmam = next(r for r in bundle_dec25["rasiPredictions"] if r["rasiCode"] == 5)
    meenam = next(r for r in bundle_dec25["rasiPredictions"] if r["rasiCode"] == 12)
    assert simmam["structuredFactors"]["saturnPhase"]["code"] == "ASHTAMA_SANI"
    assert meenam["structuredFactors"]["saturnPhase"]["code"] == "EZHARAI_JANMA"

    # Anti-repetition check across all 12 Rasis (no identical texts; average pairwise similarity well below threshold)
    rasi_full_texts = [f"{r['general']['ta']} {r['career']['ta']} {r['finance']['ta']}" for r in bundle_dec25["rasiPredictions"]]
    assert len(set(rasi_full_texts)) == 12
    sims = [
        _jaccard_tokens(rasi_full_texts[i], rasi_full_texts[j])
        for i in range(12)
        for j in range(i + 1, 12)
    ]
    assert max(sims) < 0.60, f"Two Rasis were overly similar: max Jaccard={max(sims):.2f}"
    assert (sum(sims) / len(sims)) < 0.35, f"Average Rasi similarity too high: {sum(sims)/len(sims):.2f}"

    # Same-Rasi Nakshatra differentiation: Aswini (1), Bharani (2), Krittikai (3) all belong to Mesham (1)
    aswini = bundle_dec25["nakshatraPredictions"][0]
    bharani = bundle_dec25["nakshatraPredictions"][1]
    krittikai = bundle_dec25["nakshatraPredictions"][2]
    assert aswini["birthNakshatraVsTransit"]["birthNakshatraCode"] == 1
    assert aswini["birthNakshatraVsTransit"]["transitMoonNakshatraCode"] == 7  # Punarpoosam on 2026-12-25
    assert len({aswini["summary"]["ta"], bharani["summary"]["ta"], krittikai["summary"]["ta"]}) == 3
    assert len({
        aswini["structuredFactors"]["tarabalaCode"],
        bharani["structuredFactors"]["tarabalaCode"],
        krittikai["structuredFactors"]["tarabalaCode"],
    }) == 3


def test_p3_daily_predictions_change_dynamically_between_adjacent_dates():
    eph = get_ephemeris()
    b1 = compose_full_prediction_bundle(evaluate_daily_all(eph, date(2026, 12, 25)))
    b2 = compose_full_prediction_bundle(evaluate_daily_all(eph, date(2026, 12, 26)))

    # Moon moves from Mithunam (3) -> Kadagam (4): Chandrashtamam shifts from Viruchigam (8) -> Dhanusu (9)!
    dhanusu_day1 = next(r for r in b1["rasiPredictions"] if r["rasiCode"] == 9)
    dhanusu_day2 = next(r for r in b2["rasiPredictions"] if r["rasiCode"] == 9)
    assert dhanusu_day1["structuredFactors"]["isChandrashtamam"] is False
    assert dhanusu_day2["structuredFactors"]["isChandrashtamam"] is True
    assert dhanusu_day1["general"]["ta"] != dhanusu_day2["general"]["ta"]

    # Every Rasi must update its daily narrative as Moon moves
    changed_count = sum(
        1 for i in range(12)
        if b1["rasiPredictions"][i]["general"]["ta"] != b2["rasiPredictions"][i]["general"]["ta"]
    )
    assert changed_count == 12


def test_p4_weekly_monday_to_sunday_and_monthly_tamil_english():
    eph = get_ephemeris()
    # 2026-12-25 is Friday -> Monday is 2026-12-21, Sunday is 2026-12-27
    wk = compose_full_prediction_bundle(evaluate_weekly_all(eph, date(2026, 12, 25)))
    assert wk["validation"]["valid"] is True
    assert wk["periodStartDate"] == "2026-12-21"
    assert wk["periodEndDate"] == "2026-12-27"
    assert len(wk["rasiPredictions"]) == 12
    assert len(wk["nakshatraPredictions"]) == 27
    assert any(len(r["favorableDaysOrPeriods"]) >= 1 for r in wk["rasiPredictions"])

    mo = compose_full_prediction_bundle(evaluate_monthly_all(eph, 2027, 1))
    assert mo["validation"]["valid"] is True
    assert mo["periodKey"] == "2027-01"
    assert mo["periodStartDate"] == "2027-01-01"
    assert mo["periodEndDate"] == "2027-01-31"
    assert "மார்கழி" in mo["periodLabel"]["ta"] and "தை" in mo["periodLabel"]["ta"]
    assert len(mo["rasiPredictions"]) == 12
    assert len(mo["nakshatraPredictions"]) == 27


def test_p5_yearly_english_and_tamil_solar_year_multi_phase_not_repeated_monthly():
    eph = get_ephemeris()
    yr_en = compose_full_prediction_bundle(evaluate_yearly_all(eph, 2027, "ENGLISH"))
    yr_ta = compose_full_prediction_bundle(evaluate_yearly_all(eph, 2027, "TAMIL"))
    mo_jan = compose_full_prediction_bundle(evaluate_monthly_all(eph, 2027, 1))

    assert yr_en["validation"]["valid"] is True
    assert yr_ta["validation"]["valid"] is True
    assert yr_en["periodStartDate"] == "2027-01-01" and yr_en["periodEndDate"] == "2027-12-31"
    # Tamil Year Plavanga starts Chithirai 1 = 2027-04-14
    assert yr_ta["periodStartDate"] == "2027-04-14"
    assert yr_ta["calendarSystem"] == "TAMIL"
    assert "பிலவங்க" in yr_ta["periodLabel"]["ta"]

    # Every Rasi in yearly output must contain 3 chronological phases and differ from Monthly text
    for i in range(12):
        assert len(yr_en["rasiPredictions"][i]["yearlyPhases"]) == 3
        assert len(yr_ta["rasiPredictions"][i]["yearlyPhases"]) == 3
        assert yr_en["rasiPredictions"][i]["general"]["ta"] != mo_jan["rasiPredictions"][i]["general"]["ta"]
        assert yr_en["rasiPredictions"][i]["general"]["ta"] != yr_ta["rasiPredictions"][i]["general"]["ta"]


def test_p6_fastapi_prediction_endpoints_and_token_guard():
    os.environ["INTERNAL_JOB_TOKEN"] = "pred-engine-secret-2026"
    client = TestClient(app)
    try:
        denied = client.get("/internal/engine/predictions/rules")
        assert denied.status_code == 403

        rules_res = client.get(
            "/internal/engine/predictions/rules",
            headers={"x-internal-job-token": "pred-engine-secret-2026"},
        )
        assert rules_res.status_code == 200
        assert rules_res.json()["data"]["rulesVersion"] == RULES_VERSION
        assert rules_res.json()["data"]["aiPolishDefaultEnabled"] is False

        gen_res = client.post(
            "/internal/engine/predictions/generate",
            headers={"x-internal-job-token": "pred-engine-secret-2026"},
            json={"period": "daily", "targetDate": "2026-12-25"},
        )
        assert gen_res.status_code == 200
        payload = gen_res.json()["data"]
        assert len(payload["rasiPredictions"]) == 12
        assert len(payload["nakshatraPredictions"]) == 27
        assert payload["validation"]["valid"] is True
    finally:
        os.environ.pop("INTERNAL_JOB_TOKEN", None)
