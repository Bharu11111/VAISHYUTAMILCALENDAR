"""FastAPI Internal Astrology & Panchangam Calculation Service (Cloud Run Internal Only).

100% self-owned computation using Skyfield + local NASA JPL DE440s.
Zero external astrology API dependencies.
"""

from __future__ import annotations

import hmac
import os
from datetime import date, timedelta
import calendar as py_calendar
from typing import Any, Dict, List, Literal, Optional

import numpy as np
from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from .constants import ENGINE_VERSION
from .db_writer import (
    generate_and_store_year,
    generate_validate_and_publish_year,
    validate_stored_year,
)
from .ephemeris import AyanamsaType, LunarNodeMode, get_ephemeris
from .gochara import calculate_daily_gochara, detect_yearly_transits
from .jathagam import calculate_jathagam
from .panchangam import (
    calculate_daily_panchangam,
    calculate_month_calendar_grid,
    compute_tamil_solar_date,
)
from .pure_vakya_bridge import (
    PHASE_C_API_VERSION as PURE_VAKYA_API_VERSION,
    calculate_pure_vakya_day,
    calculate_pure_vakya_month,
)
from .rules_engine import (
    RULES_VERSION,
    evaluate_daily_all,
    evaluate_monthly_all,
    evaluate_weekly_all,
    evaluate_yearly_all,
    get_rules_metadata,
)
from .tamil_composer import compose_full_prediction_bundle

app = FastAPI(
    title="Vaishyu Tamil Calendar — Internal Thirukanitham Astrology Engine",
    version=ENGINE_VERSION,
    description="Self-owned astronomical engine (Skyfield + local NASA JPL DE440s). Zero third-party astrology APIs.",
)


def verify_internal_token(x_internal_job_token: Optional[str] = Header(default=None)) -> None:
    expected = os.environ.get("INTERNAL_JOB_TOKEN", "")
    if not expected:
        return  # Local test mode when token not configured
    if not x_internal_job_token or not hmac.compare_digest(x_internal_job_token, expected):
        raise HTTPException(status_code=403, detail="Forbidden: invalid internal engine token")


class PanchangamDayRequest(BaseModel):
    dateIst: date
    locationId: str = "chennai"
    latitude: float = Field(default=13.0827, ge=-90.0, le=90.0)
    longitude: float = Field(default=80.2707, ge=-180.0, le=180.0)
    elevationM: float = Field(default=6.0, ge=-500.0, le=9000.0)
    timezone: str = "Asia/Kolkata"
    ayanamsaType: AyanamsaType = "LAHIRI_CHITRAPAKSHA"
    lunarNodeMode: LunarNodeMode = "TRUE_NODE"
    calculationMethod: Literal["VAKYA", "THIRUKANITHAM"] = "VAKYA"


class JathagamRequest(BaseModel):
    birthDate: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    birthTime: Optional[str] = Field(default=None, pattern=r"^\d{2}:\d{2}(:\d{2})?$")
    birthTimeAccuracy: Literal["EXACT", "APPROXIMATE", "UNKNOWN"] = "EXACT"
    birthPlaceName: Optional[str] = Field(default=None, max_length=160)
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    timezone: str = "Asia/Kolkata"
    ayanamsaType: AyanamsaType = "LAHIRI_CHITRAPAKSHA"
    lunarNodeMode: LunarNodeMode = "TRUE_NODE"
    targetDate: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")


class GocharaDailyRequest(BaseModel):
    dateIst: date
    latitude: float = Field(default=10.6582, ge=-90.0, le=90.0)
    longitude: float = Field(default=77.0087, ge=-180.0, le=180.0)
    ayanamsaType: AyanamsaType = "LAHIRI_CHITRAPAKSHA"
    lunarNodeMode: LunarNodeMode = "TRUE_NODE"
    natalMoonRasi: Optional[int] = Field(default=None, ge=1, le=12)


class GocharaTransitsRequest(BaseModel):
    year: int = Field(..., ge=1850, le=2149)
    planets: Optional[List[str]] = None
    ayanamsaType: AyanamsaType = "LAHIRI_CHITRAPAKSHA"
    lunarNodeMode: LunarNodeMode = "TRUE_NODE"


class YearGenerateRequest(BaseModel):
    year: int = Field(..., ge=2020, le=2149)
    locationIds: Optional[List[str]] = None
    ayanamsaType: AyanamsaType = "LAHIRI_CHITRAPAKSHA"
    lunarNodeMode: LunarNodeMode = "TRUE_NODE"
    maxDays: Optional[int] = Field(default=None, ge=1, le=366)


class YearMaintainRequest(BaseModel):
    year: int = Field(..., ge=2020, le=2149)
    locationIds: Optional[List[str]] = None
    ayanamsaType: AyanamsaType = "LAHIRI_CHITRAPAKSHA"
    lunarNodeMode: LunarNodeMode = "TRUE_NODE"
    autoPublish: bool = True
    forceRegenerate: bool = False


class MonthPreviewRequest(BaseModel):
    year: int = Field(..., ge=1850, le=2149)
    month: int = Field(..., ge=1, le=12)
    locationId: str = "chennai"
    latitude: float = Field(default=13.0827, ge=-90.0, le=90.0)
    longitude: float = Field(default=80.2707, ge=-180.0, le=180.0)
    ayanamsaType: AyanamsaType = "LAHIRI_CHITRAPAKSHA"
    lunarNodeMode: LunarNodeMode = "TRUE_NODE"
    calculationMethod: Literal["VAKYA", "THIRUKANITHAM"] = "VAKYA"


class PredictionGenerateRequest(BaseModel):
    period: Literal["daily", "weekly", "monthly", "yearly"] = "daily"
    targetDate: Optional[date] = None
    year: Optional[int] = Field(default=None, ge=2020, le=2149)
    month: Optional[int] = Field(default=None, ge=1, le=12)
    calendarSystem: Literal["ENGLISH", "TAMIL"] = "ENGLISH"
    ayanamsaType: AyanamsaType = "LAHIRI_CHITRAPAKSHA"
    lunarNodeMode: LunarNodeMode = "TRUE_NODE"


class PredictionBatchRequest(BaseModel):
    items: List[PredictionGenerateRequest] = Field(..., min_length=1, max_length=60)


@app.get("/health")
def health():
    eph = get_ephemeris()
    return {
        "ok": True,
        "service": "vaishyu-astrology-engine",
        "engineVersion": ENGINE_VERSION,
        "pureVakyaAvailable": True,
        "pureVakyaApiVersion": PURE_VAKYA_API_VERSION,
        "rulesVersion": RULES_VERSION,
        "ephemerisFile": eph.bsp_path.name,
        "ephemerisLoaded": eph.bsp_path.exists(),
        "externalAstrologyApis": "NONE (100% self-owned local calculation)",
    }


@app.post("/internal/engine/pure-vakya/day", dependencies=[Depends(verify_internal_token)])
def compute_pure_vakya_day_endpoint(req: PanchangamDayRequest):
    """Phase E Pure Traditional Tamil Vakya Daily Panchangam (KSRI 1962 + 248 Vararuci)."""
    return {
        "ok": True,
        "data": calculate_pure_vakya_day(
            date_ist=req.dateIst,
            latitude=req.latitude,
            longitude=req.longitude,
            timezone_name=req.timezone,
            location_id=req.locationId,
            elevation_m=req.elevationM,
        ),
    }


@app.post("/internal/engine/pure-vakya/month", dependencies=[Depends(verify_internal_token)])
def compute_pure_vakya_month_endpoint(req: MonthPreviewRequest):
    """Phase E Pure Traditional Tamil Vakya Monthly Calendar Grid."""
    return {
        "ok": True,
        "data": calculate_pure_vakya_month(
            year=req.year,
            month=req.month,
            latitude=req.latitude,
            longitude=req.longitude,
            location_id=req.locationId,
        ),
    }


@app.post("/internal/engine/panchangam/day", dependencies=[Depends(verify_internal_token)])
def compute_panchangam_day(req: PanchangamDayRequest):
    eph = get_ephemeris()
    return {
        "ok": True,
        "data": calculate_daily_panchangam(
            eph,
            req.dateIst,
            req.locationId,
            req.latitude,
            req.longitude,
            req.ayanamsaType,
            req.lunarNodeMode,
            elevation_m=req.elevationM,
            tz_name=req.timezone,
            calculation_method=req.calculationMethod,
        ),
    }


@app.post("/internal/engine/tamil-date", dependencies=[Depends(verify_internal_token)])
def compute_tamil_date_endpoint(req: PanchangamDayRequest):
    eph = get_ephemeris()
    return {
        "ok": True,
        "data": compute_tamil_solar_date(
            eph, req.dateIst, req.latitude, req.longitude, req.ayanamsaType, req.calculationMethod
        ),
    }


@app.post("/internal/engine/jathagam/calculate", dependencies=[Depends(verify_internal_token)])
def compute_jathagam_endpoint(req: JathagamRequest):
    eph = get_ephemeris()
    try:
        return {
            "ok": True,
            "data": _to_native_json(
                calculate_jathagam(
                    eph,
                    req.birthDate,
                    req.birthTime,
                    req.latitude,
                    req.longitude,
                    req.timezone,
                    req.ayanamsaType,
                    req.lunarNodeMode,
                    req.targetDate,
                    birth_time_accuracy=req.birthTimeAccuracy,
                    birth_place_name=req.birthPlaceName,
                )
            ),
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/internal/engine/gochara/daily", dependencies=[Depends(verify_internal_token)])
def compute_gochara_daily_endpoint(req: GocharaDailyRequest):
    eph = get_ephemeris()
    return {
        "ok": True,
        "data": calculate_daily_gochara(
            eph,
            req.dateIst,
            req.ayanamsaType,
            req.lunarNodeMode,
            req.natalMoonRasi,
            req.latitude,
            req.longitude,
        ),
    }


@app.post("/internal/engine/gochara/transits", dependencies=[Depends(verify_internal_token)])
def compute_gochara_transits_endpoint(req: GocharaTransitsRequest):
    eph = get_ephemeris()
    return {
        "ok": True,
        "data": detect_yearly_transits(
            eph, req.year, req.planets, req.ayanamsaType, req.lunarNodeMode
        ),
    }


@app.post("/internal/engine/year/generate", dependencies=[Depends(verify_internal_token)])
def generate_year_endpoint(req: YearGenerateRequest):
    eph = get_ephemeris()
    return {
        "ok": True,
        "data": generate_and_store_year(
            eph,
            req.year,
            req.locationIds,
            req.ayanamsaType,
            req.lunarNodeMode,
            max_days=req.maxDays,
        ),
    }


@app.post("/internal/engine/year/validate", dependencies=[Depends(verify_internal_token)])
def validate_year_endpoint(req: YearGenerateRequest):
    return {"ok": True, "data": validate_stored_year(req.year)}


@app.post("/internal/engine/year/maintain", dependencies=[Depends(verify_internal_token)])
def maintain_year_endpoint(req: YearMaintainRequest):
    eph = get_ephemeris()
    return {
        "ok": True,
        "data": generate_validate_and_publish_year(
            eph=eph,
            year=req.year,
            location_ids=req.locationIds,
            ayanamsa_type=req.ayanamsaType,
            node_mode=req.lunarNodeMode,
            auto_publish=req.autoPublish,
            force_regenerate=req.forceRegenerate,
        ),
    }


@app.post("/internal/engine/calendar/preview-month", dependencies=[Depends(verify_internal_token)])
def preview_calendar_month_endpoint(req: MonthPreviewRequest):
    """Fast (<250ms) on-demand lifetime monthly calendar calculator for any year in NASA JPL DE440s (1850–2149)."""
    eph = get_ephemeris()
    days_out = calculate_month_calendar_grid(
        eph=eph,
        year=req.year,
        month=req.month,
        latitude=req.latitude,
        longitude=req.longitude,
        ayanamsa_type=req.ayanamsaType,
        calculation_method=req.calculationMethod,
    )
    return {
        "ok": True,
        "data": _to_native_json(
            {
                "year": req.year,
                "month": req.month,
                "days": days_out,
                "engineVersion": ENGINE_VERSION,
                "sourceType": "LIVE_ENGINE_ON_DEMAND",
            }
        ),
    }


@app.get("/internal/engine/predictions/rules", dependencies=[Depends(verify_internal_token)])
def get_prediction_rules_endpoint():
    return {"ok": True, "data": get_rules_metadata()}


def _to_native_json(obj: Any) -> Any:
    """Recursively converts NumPy scalars to native Python primitives for FastAPI JSON serialization."""
    if isinstance(obj, np.bool_):
        return bool(obj)
    if isinstance(obj, np.integer):
        return int(obj)
    if isinstance(obj, np.floating):
        return float(obj)
    if isinstance(obj, dict):
        return {k: _to_native_json(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_to_native_json(v) for v in obj]
    return obj


def _generate_single_prediction_bundle(eph, req: PredictionGenerateRequest) -> Dict[str, Any]:
    if req.period == "daily":
        dt = req.targetDate or date.today()
        rules_res = evaluate_daily_all(eph, dt, req.ayanamsaType, req.lunarNodeMode)
    elif req.period == "weekly":
        dt = req.targetDate or date.today()
        rules_res = evaluate_weekly_all(eph, dt, req.ayanamsaType, req.lunarNodeMode)
    elif req.period == "monthly":
        yr = req.year or (req.targetDate.year if req.targetDate else date.today().year)
        mo = req.month or (req.targetDate.month if req.targetDate else date.today().month)
        rules_res = evaluate_monthly_all(eph, yr, mo, req.ayanamsaType, req.lunarNodeMode)
    else:
        yr = req.year or (req.targetDate.year if req.targetDate else date.today().year)
        rules_res = evaluate_yearly_all(eph, yr, req.calendarSystem, req.ayanamsaType, req.lunarNodeMode)

    bundle = compose_full_prediction_bundle(rules_res)
    if not bundle["validation"]["valid"]:
        raise HTTPException(
            status_code=500,
            detail=f"Prediction validation failed: {bundle['validation']['errors']}",
        )
    return _to_native_json(bundle)


@app.post("/internal/engine/predictions/generate", dependencies=[Depends(verify_internal_token)])
def generate_predictions_endpoint(req: PredictionGenerateRequest):
    eph = get_ephemeris()
    return {"ok": True, "data": _generate_single_prediction_bundle(eph, req)}


@app.post("/internal/engine/predictions/generate-batch", dependencies=[Depends(verify_internal_token)])
def generate_predictions_batch_endpoint(req: PredictionBatchRequest):
    """Computes up to 60 prediction periods in one request reusing cached DE440s daily snapshots."""
    eph = get_ephemeris()
    results = []
    for item in req.items:
        results.append(_generate_single_prediction_bundle(eph, item))
    return {"ok": True, "data": {"count": len(results), "bundles": results}}
