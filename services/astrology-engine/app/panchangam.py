"""Tamil Thirukanitham Daily Panchangam, Solar Calendar (Sankranti) & Chandrashtamam Engine."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Callable, Dict, List, Optional, Tuple
from zoneinfo import ZoneInfo

from skyfield import almanac

from .constants import (
    AMIRTHA_KALAM_START_GHATIS,
    DURMUHURTHAM_SLOTS,
    ENGINE_VERSION,
    GOWRI_NALLA_NERAM_SLOTS,
    KARANAS,
    KULIGAI_SLOT,
    NAKSHATRAS,
    NALLA_NERAM_SLOTS,
    RAHU_KALAM_SLOT,
    RASIS,
    TAMIL_MONTHS,
    TITHIS,
    WEEKDAYS,
    YAMAGANDAM_SLOT,
    YOGAS,
    get_amritadi_yoga,
    get_tamil_samvatsara,
)
from .ephemeris import AyanamsaType, EphemerisContext, LunarNodeMode, normalize_deg

IST = timezone(timedelta(hours=5, minutes=30))


def _resolve_tz(tz_name: str):
    if tz_name in ("Asia/Kolkata", "Asia/Calcutta", "IST"):
        return IST
    try:
        return ZoneInfo(tz_name)
    except Exception:
        return IST


def fmt_time_12h(dt_local: datetime) -> str:
    return dt_local.strftime("%I:%M %p")


def fmt_range_12h(start_local: datetime, end_local: datetime, ref_date: Optional[date] = None) -> str:
    s_txt = fmt_time_12h(start_local)
    e_txt = fmt_time_12h(end_local)
    if ref_date is not None:
        if start_local.date() != ref_date:
            s_txt = f"{start_local.strftime('%d %b')}, {s_txt}"
        if end_local.date() != ref_date:
            e_txt = f"{end_local.strftime('%d %b')}, {e_txt}"
    return f"{s_txt} – {e_txt}"


def _bisect_crossing(
    fn_deg: Callable[[float], float],
    target_deg: float,
    jd_start: float,
    jd_end: float,
    iterations: int = 28,
) -> float:
    """Finds exact TT JD in [jd_start, jd_end] where monotonic circular angle fn_deg crosses target_deg."""
    def signed_delta(jd: float) -> float:
        return ((fn_deg(jd) - target_deg + 540.0) % 360.0) - 180.0

    lo, hi = jd_start, jd_end
    d_lo = signed_delta(lo)
    for _ in range(iterations):
        mid = 0.5 * (lo + hi)
        d_mid = signed_delta(mid)
        if (d_lo <= 0 and d_mid <= 0) or (d_lo > 0 and d_mid > 0):
            lo = mid
            d_lo = d_mid
        else:
            hi = mid
    return 0.5 * (lo + hi)


_SUN_RISE_SET_CACHE: Dict[Tuple[date, float, float, int, str], Tuple[datetime, datetime]] = {}


def find_sun_rise_set(
    eph: EphemerisContext,
    target_date: date,
    latitude: float,
    longitude: float,
    elevation_m: float = 0.0,
    tz_name: str = "Asia/Kolkata",
) -> Tuple[datetime, datetime]:
    """Computes exact topocentric Sunrise and Sunset in local timezone for a given calendar date."""
    tz = _resolve_tz(tz_name)
    elev_k = int(round(elevation_m))
    cache_key = (target_date, round(latitude, 4), round(longitude, 4), elev_k, tz_name)
    cached = _SUN_RISE_SET_CACHE.get(cache_key)
    if cached is not None:
        return cached

    loc = eph.observer_topos(latitude, longitude, elevation_m)
    start_local = datetime(target_date.year, target_date.month, target_date.day, 0, 0, 0, tzinfo=tz)
    end_local = start_local + timedelta(days=1)
    t0 = eph.from_datetime_utc(start_local)
    t1 = eph.from_datetime_utc(end_local)

    f = almanac.sunrise_sunset(eph.eph, loc)
    times, events = almanac.find_discrete(t0, t1, f)

    sunrise_local: Optional[datetime] = None
    sunset_local: Optional[datetime] = None
    for ti, ev in zip(times, events):
        dt = ti.utc_datetime().astimezone(tz)
        if ev == 1 and sunrise_local is None:
            sunrise_local = dt
        elif ev == 0 and sunset_local is None:
            sunset_local = dt

    if sunrise_local is None:
        sunrise_local = datetime(target_date.year, target_date.month, target_date.day, 6, 0, tzinfo=tz)
    if sunset_local is None:
        sunset_local = datetime(target_date.year, target_date.month, target_date.day, 18, 0, tzinfo=tz)
    res = (sunrise_local, sunset_local)
    _SUN_RISE_SET_CACHE[cache_key] = res
    return res


_MOON_RISE_SET_CACHE: Dict[Tuple[date, float, float, int, str], Tuple[Optional[datetime], Optional[datetime]]] = {}
_PRELOADED_SUN_YEARS: set = set()
_PRELOADED_MOON_YEARS: set = set()


def preload_year_rise_set(
    eph: EphemerisContext,
    year: int,
    latitude: float,
    longitude: float,
    elevation_m: float = 0.0,
    tz_name: str = "Asia/Kolkata",
    include_moon: bool = True,
) -> None:
    """Vectorized Skyfield precomputation of Sunrise/Sunset (& optionally Moonrise/Moonset) for a full year (cached per year)."""
    lat_k = round(latitude, 4)
    lon_k = round(longitude, 4)
    elev_k = int(round(elevation_m))
    sun_key = (year, lat_k, lon_k, elev_k, tz_name)
    moon_key = (year, lat_k, lon_k, elev_k, tz_name)

    need_sun = sun_key not in _PRELOADED_SUN_YEARS
    need_moon = include_moon and (moon_key not in _PRELOADED_MOON_YEARS)
    if not need_sun and not need_moon:
        return

    tz = _resolve_tz(tz_name)
    loc = eph.observer_topos(latitude, longitude, elevation_m)
    start_local = datetime(year, 1, 1, 0, 0, 0, tzinfo=tz)
    end_local = datetime(year + 1, 1, 2, 0, 0, 0, tzinfo=tz)
    t0 = eph.from_datetime_utc(start_local)
    t1 = eph.from_datetime_utc(end_local)

    if need_sun:
        sf = almanac.sunrise_sunset(eph.eph, loc)
        stimes, sevents = almanac.find_discrete(t0, t1, sf)
        sun_by_day: Dict[date, List[Optional[datetime]]] = {}
        for ti, ev in zip(stimes, sevents):
            dt = ti.utc_datetime().astimezone(tz)
            bucket = sun_by_day.setdefault(dt.date(), [None, None])
            if ev == 1 and bucket[0] is None:
                bucket[0] = dt
            elif ev == 0 and bucket[1] is None:
                bucket[1] = dt
        for d_key, (sr, ss) in sun_by_day.items():
            if sr is not None and ss is not None:
                _SUN_RISE_SET_CACHE[(d_key, lat_k, lon_k, elev_k, tz_name)] = (sr, ss)
        _PRELOADED_SUN_YEARS.add(sun_key)

    if need_moon:
        mf = almanac.risings_and_settings(eph.eph, eph.bodies["MO"], loc)
        mtimes, mevents = almanac.find_discrete(t0, t1, mf)
        moon_by_day: Dict[date, List[Optional[datetime]]] = {}
        cur = date(year, 1, 1)
        end_d = date(year, 12, 31)
        while cur <= end_d:
            moon_by_day[cur] = [None, None]
            cur += timedelta(days=1)
        for ti, ev in zip(mtimes, mevents):
            dt = ti.utc_datetime().astimezone(tz)
            if dt.date() in moon_by_day:
                bucket = moon_by_day[dt.date()]
                if ev == 1 and bucket[0] is None:
                    bucket[0] = dt
                elif ev == 0 and bucket[1] is None:
                    bucket[1] = dt
        for d_key, (mr, ms) in moon_by_day.items():
            _MOON_RISE_SET_CACHE[(d_key, lat_k, lon_k, elev_k, tz_name)] = (mr, ms)
        _PRELOADED_MOON_YEARS.add(moon_key)


def find_moon_rise_set(
    eph: EphemerisContext,
    target_date: date,
    latitude: float,
    longitude: float,
    elevation_m: float = 0.0,
    tz_name: str = "Asia/Kolkata",
) -> Tuple[Optional[datetime], Optional[datetime]]:
    """Computes Moonrise and Moonset in local timezone for the given calendar date."""
    tz = _resolve_tz(tz_name)
    elev_k = int(round(elevation_m))
    cache_key = (target_date, round(latitude, 4), round(longitude, 4), elev_k, tz_name)
    cached = _MOON_RISE_SET_CACHE.get(cache_key)
    if cached is not None:
        return cached

    loc = eph.observer_topos(latitude, longitude, elevation_m)
    start_local = datetime(target_date.year, target_date.month, target_date.day, 0, 0, 0, tzinfo=tz)
    end_local = start_local + timedelta(days=1)
    t0 = eph.from_datetime_utc(start_local)
    t1 = eph.from_datetime_utc(end_local)

    f = almanac.risings_and_settings(eph.eph, eph.bodies["MO"], loc)
    times, events = almanac.find_discrete(t0, t1, f)
    moonrise = None
    moonset = None
    for ti, ev in zip(times, events):
        dt = ti.utc_datetime().astimezone(tz)
        if ev == 1 and moonrise is None:
            moonrise = dt
        elif ev == 0 and moonset is None:
            moonset = dt
    res = (moonrise, moonset)
    _MOON_RISE_SET_CACHE[cache_key] = res
    return res


_SANKRANTI_CACHE: Dict[Tuple[int, float, str], datetime] = {}


def find_sankranti_time_utc(
    eph: EphemerisContext,
    approx_date: date,
    target_sign_deg: float,
    ayanamsa_type: AyanamsaType = "LAHIRI_CHITRAPAKSHA",
) -> datetime:
    """Finds exact UTC timestamp when Sidereal Sun enters target_sign_deg (0, 30, ..., 330)."""
    cache_key = (approx_date.year, float(target_sign_deg), str(ayanamsa_type))
    cached = _SANKRANTI_CACHE.get(cache_key)
    if cached is not None and abs((cached.date() - approx_date).days) <= 10:
        return cached

    t_center = eph.from_datetime_utc(datetime(approx_date.year, approx_date.month, approx_date.day, 12, 0, tzinfo=timezone.utc))
    jd_lo = t_center.tt - 5.0
    jd_hi = t_center.tt + 5.0

    def sun_lon(jd: float) -> float:
        return eph.sidereal_lon("SU", eph.ts.tt_jd(jd), ayanamsa_type)

    # Narrow bracket in 1-day steps first
    step_jd = jd_lo
    while step_jd < jd_hi:
        d0 = ((sun_lon(step_jd) - target_sign_deg + 540.0) % 360.0) - 180.0
        d1 = ((sun_lon(step_jd + 1.0) - target_sign_deg + 540.0) % 360.0) - 180.0
        if d0 <= 0.0 <= d1:
            jd_exact = _bisect_crossing(sun_lon, target_sign_deg, step_jd, step_jd + 1.0, iterations=30)
            result = eph.ts.tt_jd(jd_exact).utc_datetime()
            _SANKRANTI_CACHE[cache_key] = result
            return result
        step_jd += 1.0
    return t_center.utc_datetime()


def compute_tamil_solar_date(
    eph: EphemerisContext,
    target_date: date,
    latitude: float,
    longitude: float,
    ayanamsa_type: AyanamsaType = "LAHIRI_CHITRAPAKSHA",
) -> Dict:
    """Computes authoritative Tamil Month, Tamil Date (1..32), Samvatsara & Sankranti using Thirukanitham rule.

    Tamil Solar Rule (Sunset Sankranti rule):
    If Sidereal Sun enters a new Rasi BEFORE local sunset on day D, Tamil month Day 1 begins on day D;
    if Sankranti occurs AFTER local sunset, Day 1 begins on the next civil day (D + 1).
    """
    _, sunset_today = find_sun_rise_set(eph, target_date, latitude, longitude)
    t_sunset = eph.from_datetime_utc(sunset_today)
    sun_at_sunset = eph.sidereal_lon("SU", t_sunset, ayanamsa_type)
    month_id = int(sun_at_sunset // 30.0) + 1  # 1=Chithirai (0-30) .. 12=Panguni (330-360)
    sign_start_deg = (month_id - 1) * 30.0

    # Estimate how many days ago the Sun entered this Rasi (~1 deg/day)
    deg_into_sign = sun_at_sunset - sign_start_deg
    approx_sankranti_date = target_date - timedelta(days=int(round(deg_into_sign)))
    sankranti_utc = find_sankranti_time_utc(eph, approx_sankranti_date, sign_start_deg, ayanamsa_type)
    sankranti_ist = sankranti_utc.astimezone(IST)
    sankranti_civil = sankranti_ist.date()

    # Compare Sankranti time against local sunset of sankranti_civil
    _, sunset_sankranti_day = find_sun_rise_set(eph, sankranti_civil, latitude, longitude)
    month_start_date = sankranti_civil if sankranti_ist <= sunset_sankranti_day else sankranti_civil + timedelta(days=1)

    tamil_day = (target_date - month_start_date).days + 1
    # Guard edge cases right on month boundary
    if tamil_day < 1:
        prev_month_id = 12 if month_id == 1 else month_id - 1
        prev_sign_deg = (prev_month_id - 1) * 30.0
        prev_approx = target_date - timedelta(days=30)
        sankranti_utc = find_sankranti_time_utc(eph, prev_approx, prev_sign_deg, ayanamsa_type)
        sankranti_ist = sankranti_utc.astimezone(IST)
        sankranti_civil = sankranti_ist.date()
        _, sunset_sankranti_day = find_sun_rise_set(eph, sankranti_civil, latitude, longitude)
        month_start_date = sankranti_civil if sankranti_ist <= sunset_sankranti_day else sankranti_civil + timedelta(days=1)
        tamil_day = (target_date - month_start_date).days + 1
        month_id = prev_month_id

    # Samvatsara switches at Chithirai 1 (month_id == 1)
    chithirai_year = target_date.year if month_id <= 9 or (month_id >= 1 and target_date.month >= 4 and month_id <= 9) else target_date.year - 1
    if target_date.month < 4 or (target_date.month == 4 and month_id == 12):
        chithirai_year = target_date.year - 1
    else:
        chithirai_year = target_date.year

    samvatsara_idx, samvatsara_ta, samvatsara_en = get_tamil_samvatsara(chithirai_year)
    tm = TAMIL_MONTHS[month_id - 1]

    return {
        "gregorianDate": target_date.isoformat(),
        "tamilMonthId": month_id,
        "tamilMonth": {"ta": tm["ta"], "en": tm["en"]},
        "tamilDay": tamil_day,
        "tamilDateLabel": {"ta": f"{tm['ta']} {tamil_day}", "en": f"{tm['en']} {tamil_day}"},
        "tamilYearIndex": samvatsara_idx,
        "tamilYear": {"ta": samvatsara_ta, "en": samvatsara_en},
        "sankrantiUtc": sankranti_utc.isoformat(),
        "isMonthStart": tamil_day == 1,
    }


def _secant_crossing(
    fn_deg: Callable[[float], float],
    target_deg: float,
    jd0: float,
    val0: float,
    jd1: float,
    min_jd: float,
    max_jd: float,
    tol_deg: float = 0.0005,
    max_iter: int = 5,
) -> Optional[float]:
    """Fast 3-iteration secant root finder (<3 seconds astronomical precision vs 24-eval bisection)."""
    err0 = ((val0 - target_deg + 540.0) % 360.0) - 180.0
    if abs(err0) <= tol_deg:
        return jd0
    x0, f0 = jd0, err0
    x1 = max(min_jd, min(max_jd, jd1))
    for _ in range(max_iter):
        f1 = ((fn_deg(x1) - target_deg + 540.0) % 360.0) - 180.0
        if abs(f1) <= tol_deg:
            return x1
        denom = f1 - f0
        if abs(denom) < 1e-9:
            return None
        x_next = x1 - f1 * (x1 - x0) / denom
        if x_next < min_jd - 0.1 or x_next > max_jd + 0.1:
            return None
        x0, f0 = x1, f1
        x1 = max(min_jd, min(max_jd, x_next))
    f_final = ((fn_deg(x1) - target_deg + 540.0) % 360.0) - 180.0
    return x1 if abs(f_final) <= 0.01 else None


def _find_prev_angle_start(
    eph: EphemerisContext,
    fn_deg: Callable[[float], float],
    jd_start: float,
    step_size_deg: float,
    max_hours: float = 36.0,
    tz=IST,
) -> datetime:
    """Finds exact local timestamp when current angular segment began (fast secant with bisection fallback)."""
    cur_deg = fn_deg(jd_start)
    cur_idx = int(cur_deg // step_size_deg)
    start_boundary = (cur_idx * step_size_deg) % 360.0

    # Fast secant estimate (~13.0 deg/day for Moon/Tithi/Yoga/Karana)
    elapsed_deg = (cur_deg - start_boundary) % 360.0
    est_jd = jd_start - (elapsed_deg / 13.0)
    sec = _secant_crossing(
        fn_deg, start_boundary, jd_start, cur_deg, est_jd, jd_start - (max_hours / 24.0), jd_start
    )
    if sec is not None:
        return eph.ts.tt_jd(sec).utc_datetime().astimezone(tz)

    step_hours = 4.0
    step_jd = step_hours / 24.0
    next_jd = jd_start
    d1 = ((cur_deg - start_boundary + 540.0) % 360.0) - 180.0
    for _ in range(int(max_hours / step_hours) + 1):
        prev_jd = next_jd - step_jd
        d0 = ((fn_deg(prev_jd) - start_boundary + 540.0) % 360.0) - 180.0
        if d0 <= 0.0 <= d1:
            jd_exact = _bisect_crossing(fn_deg, start_boundary, prev_jd, next_jd, iterations=15)
            return eph.ts.tt_jd(jd_exact).utc_datetime().astimezone(tz)
        next_jd = prev_jd
        d1 = d0
    return eph.ts.tt_jd(jd_start - max_hours / 24.0).utc_datetime().astimezone(tz)


def _find_next_angle_end(
    eph: EphemerisContext,
    fn_deg: Callable[[float], float],
    jd_start: float,
    step_size_deg: float,
    max_hours: float = 36.0,
    tz=IST,
) -> datetime:
    """Finds exact local timestamp when current angular segment ends (fast secant with bisection fallback)."""
    cur_deg = fn_deg(jd_start)
    cur_idx = int(cur_deg // step_size_deg)
    next_boundary = ((cur_idx + 1) * step_size_deg) % 360.0

    # Fast secant estimate (~13.0 deg/day for Moon/Tithi/Yoga/Karana)
    rem_deg = (next_boundary - cur_deg) % 360.0
    est_jd = jd_start + (rem_deg / 13.0)
    sec = _secant_crossing(
        fn_deg, next_boundary, jd_start, cur_deg, est_jd, jd_start, jd_start + (max_hours / 24.0)
    )
    if sec is not None:
        return eph.ts.tt_jd(sec).utc_datetime().astimezone(tz)

    # Safe bisection fallback
    step_hours = 4.0
    step_jd = step_hours / 24.0
    prev_jd = jd_start
    d0 = ((cur_deg - next_boundary + 540.0) % 360.0) - 180.0
    for _ in range(int(max_hours / step_hours) + 1):
        nxt_jd = prev_jd + step_jd
        d1 = ((fn_deg(nxt_jd) - next_boundary + 540.0) % 360.0) - 180.0
        if d0 <= 0.0 <= d1:
            jd_exact = _bisect_crossing(fn_deg, next_boundary, prev_jd, nxt_jd, iterations=15)
            return eph.ts.tt_jd(jd_exact).utc_datetime().astimezone(tz)
        prev_jd = nxt_jd
        d0 = d1
    return eph.ts.tt_jd(jd_start + max_hours / 24.0).utc_datetime().astimezone(tz)


def _karana_from_half_tithi(half_tithi_idx: int) -> Dict:
    """Maps half-tithi index 0..59 to the 11 classical Karanas (1..11)."""
    if half_tithi_idx == 0:
        return KARANAS[10]  # Kimstughna
    if half_tithi_idx == 57:
        return KARANAS[7]  # Shakuni
    if half_tithi_idx == 58:
        return KARANAS[8]  # Chatushpada
    if half_tithi_idx == 59:
        return KARANAS[9]  # Naga
    movable_idx = (half_tithi_idx - 1) % 7
    return KARANAS[movable_idx]


def calculate_daily_panchangam(
    eph: EphemerisContext,
    target_date: date,
    location_id: str,
    latitude: float,
    longitude: float,
    ayanamsa_type: AyanamsaType = "LAHIRI_CHITRAPAKSHA",
    node_mode: LunarNodeMode = "TRUE_NODE",
    geocentric_cache: Optional[Dict] = None,
    elevation_m: float = 0.0,
    tz_name: str = "Asia/Kolkata",
) -> Dict:
    """Computes full Tamil Thirukanitham Panchangam, exact transitions, Amirtha Kalam & Chandrashtamam."""
    tz = _resolve_tz(tz_name)
    sunrise_ist, sunset_ist = find_sun_rise_set(eph, target_date, latitude, longitude, elevation_m, tz_name)
    moonrise_ist, moonset_ist = find_moon_rise_set(eph, target_date, latitude, longitude, elevation_m, tz_name)
    t_sr = eph.from_datetime_utc(sunrise_ist)

    tamil_solar = compute_tamil_solar_date(eph, target_date, latitude, longitude, ayanamsa_type)
    wd = WEEKDAYS[target_date.weekday()]

    sun_lon = eph.sidereal_lon("SU", t_sr, ayanamsa_type)
    moon_lon = eph.sidereal_lon("MO", t_sr, ayanamsa_type)

    # 1. Tithi (Moon - Sun) / 12° + Next Tithi
    tithi_angle = normalize_deg(moon_lon - sun_lon)
    tithi_code = int(tithi_angle // 12.0) + 1
    next_tithi_code = (tithi_code % 30) + 1
    tithi_info = TITHIS[tithi_code - 1]
    next_tithi_info = TITHIS[next_tithi_code - 1]
    tithi_cache_key = ("tithi", target_date, tithi_code, ayanamsa_type, tz_name)
    if geocentric_cache is not None and tithi_cache_key in geocentric_cache:
        tithi_end_ist = geocentric_cache[tithi_cache_key]
    else:
        tithi_end_ist = _find_next_angle_end(
            eph,
            lambda jd: normalize_deg(eph.sidereal_lon("MO", eph.ts.tt_jd(jd), ayanamsa_type) - eph.sidereal_lon("SU", eph.ts.tt_jd(jd), ayanamsa_type)),
            t_sr.tt,
            12.0,
            tz=tz,
        )
        if geocentric_cache is not None:
            geocentric_cache[tithi_cache_key] = tithi_end_ist

    # 2. Nakshatra (Moon / 13°20') + Next Nakshatra + Start Time (for Amirtha Kalam)
    nak_span = 360.0 / 27.0
    nak_code = int(moon_lon // nak_span) + 1
    next_nak_code = (nak_code % 27) + 1
    nak_info = NAKSHATRAS[nak_code - 1]
    next_nak_info = NAKSHATRAS[next_nak_code - 1]
    nak_cache_key = ("nak", target_date, nak_code, ayanamsa_type, tz_name)
    nak_start_cache_key = ("nak_start", target_date, nak_code, ayanamsa_type, tz_name)
    if geocentric_cache is not None and nak_cache_key in geocentric_cache:
        nak_end_ist = geocentric_cache[nak_cache_key]
    else:
        nak_end_ist = _find_next_angle_end(
            eph,
            lambda jd: eph.sidereal_lon("MO", eph.ts.tt_jd(jd), ayanamsa_type),
            t_sr.tt,
            nak_span,
            tz=tz,
        )
        if geocentric_cache is not None:
            geocentric_cache[nak_cache_key] = nak_end_ist

    if geocentric_cache is not None and nak_start_cache_key in geocentric_cache:
        nak_start_ist = geocentric_cache[nak_start_cache_key]
    else:
        nak_start_ist = _find_prev_angle_start(
            eph,
            lambda jd: eph.sidereal_lon("MO", eph.ts.tt_jd(jd), ayanamsa_type),
            t_sr.tt,
            nak_span,
            tz=tz,
        )
        if geocentric_cache is not None:
            geocentric_cache[nak_start_cache_key] = nak_start_ist

    # Amirtha Kalam (4 Ghatis starting at classical Nakshatra start Ghati out of 60)
    nak_dur_sec = max(3600.0, (nak_end_ist - nak_start_ist).total_seconds())
    amirtha_ghati = AMIRTHA_KALAM_START_GHATIS.get(nak_code, 42.0)
    amirtha_start_ist = nak_start_ist + timedelta(seconds=(amirtha_ghati / 60.0) * nak_dur_sec)
    amirtha_end_ist = amirtha_start_ist + timedelta(seconds=(4.0 / 60.0) * nak_dur_sec)
    amirtha_kalam_str = fmt_range_12h(amirtha_start_ist, amirtha_end_ist, ref_date=target_date)

    # 3. Yoga ((Sun + Moon) / 13°20') + Next Yoga
    yoga_angle = normalize_deg(sun_lon + moon_lon)
    yoga_code = int(yoga_angle // nak_span) + 1
    next_yoga_code = (yoga_code % 27) + 1
    yoga_info = YOGAS[yoga_code - 1]
    next_yoga_info = YOGAS[next_yoga_code - 1]
    yoga_cache_key = ("yoga", target_date, yoga_code, ayanamsa_type, tz_name)
    if geocentric_cache is not None and yoga_cache_key in geocentric_cache:
        yoga_end_ist = geocentric_cache[yoga_cache_key]
    else:
        yoga_end_ist = _find_next_angle_end(
            eph,
            lambda jd: normalize_deg(eph.sidereal_lon("SU", eph.ts.tt_jd(jd), ayanamsa_type) + eph.sidereal_lon("MO", eph.ts.tt_jd(jd), ayanamsa_type)),
            t_sr.tt,
            nak_span,
            tz=tz,
        )
        if geocentric_cache is not None:
            geocentric_cache[yoga_cache_key] = yoga_end_ist

    # 4. Karana (half-tithi = 6°) + Exact End Time + Next Karana
    half_tithi_idx = int(tithi_angle // 6.0)
    karana_info = _karana_from_half_tithi(half_tithi_idx)
    next_karana_info = _karana_from_half_tithi((half_tithi_idx + 1) % 60)
    karana_cache_key = ("karana", target_date, half_tithi_idx, ayanamsa_type, tz_name)
    if geocentric_cache is not None and karana_cache_key in geocentric_cache:
        karana_end_ist = geocentric_cache[karana_cache_key]
    else:
        karana_end_ist = _find_next_angle_end(
            eph,
            lambda jd: normalize_deg(eph.sidereal_lon("MO", eph.ts.tt_jd(jd), ayanamsa_type) - eph.sidereal_lon("SU", eph.ts.tt_jd(jd), ayanamsa_type)),
            t_sr.tt,
            6.0,
            max_hours=24.0,
            tz=tz,
        )
        if geocentric_cache is not None:
            geocentric_cache[karana_cache_key] = karana_end_ist

    # 5. Sun & Moon Rasi + Chandrashtamam (Natal Rasi whose 8th house is transit Moon Rasi,
    # and Natal Nakshatra whose 17th star is transit Moon's Nakshatra)
    sun_rasi_code = int(sun_lon // 30.0) + 1
    moon_rasi_code = int(moon_lon // 30.0) + 1
    chandra_rasi_code = ((moon_rasi_code + 4) % 12) + 1
    chandra_rasi = RASIS[chandra_rasi_code - 1]
    chandra_nak_code = ((nak_code + 10) % 27) + 1  # 17th star counting back from transit nak_code
    chandra_next_nak_code = (chandra_nak_code % 27) + 1
    chandra_nak_info = NAKSHATRAS[chandra_nak_code - 1]
    chandra_next_nak_info = NAKSHATRAS[chandra_next_nak_code - 1]

    # 6. Daytime 8-slice calculations (Rahu Kalam, Yamagandam, Kuligai) from exact Sunrise..Sunset
    daylight_sec = (sunset_ist - sunrise_ist).total_seconds()
    slice_sec = daylight_sec / 8.0
    next_sunrise_ist, _ = find_sun_rise_set(eph, target_date + timedelta(days=1), latitude, longitude, elevation_m, tz_name)
    night_slice_sec = (next_sunrise_ist - sunset_ist).total_seconds() / 8.0

    def slice_window(slot_idx: int) -> str:
        s = sunrise_ist + timedelta(seconds=slot_idx * slice_sec)
        e = sunrise_ist + timedelta(seconds=(slot_idx + 1) * slice_sec)
        return fmt_range_12h(s, e)

    def night_slice_window(slot_idx: int) -> str:
        s = sunset_ist + timedelta(seconds=slot_idx * night_slice_sec)
        e = sunset_ist + timedelta(seconds=(slot_idx + 1) * night_slice_sec)
        return fmt_range_12h(s, e)

    wd_idx = target_date.weekday()
    rahu_kalam = slice_window(RAHU_KALAM_SLOT[wd_idx])
    yamagandam = slice_window(YAMAGANDAM_SLOT[wd_idx])
    kuligai = slice_window(KULIGAI_SLOT[wd_idx])

    # Nalla Neram, classical 8-part Gowri Nalla Neram, Abhijit Muhurtham, Weekday Dur Muhurtham
    (m_s, m_e), (e_s, e_e) = NALLA_NERAM_SLOTS[wd_idx]
    nalla_morning = fmt_range_12h(sunrise_ist + timedelta(hours=m_s), sunrise_ist + timedelta(hours=m_e))
    nalla_evening = fmt_range_12h(sunrise_ist + timedelta(hours=e_s), sunrise_ist + timedelta(hours=e_e))
    gowri_day_slot, gowri_night_slot = GOWRI_NALLA_NERAM_SLOTS[wd_idx]
    gowri_morning = slice_window(gowri_day_slot)
    gowri_evening = night_slice_window(gowri_night_slot)
    amritadi_yoga = get_amritadi_yoga(wd_idx, nak_code)

    solar_noon = sunrise_ist + timedelta(seconds=daylight_sec / 2.0)
    muhurtha_sec = daylight_sec / 15.0
    abhijit = fmt_range_12h(solar_noon - timedelta(seconds=muhurtha_sec / 2.0), solar_noon + timedelta(seconds=muhurtha_sec / 2.0))
    dur_windows = [
        fmt_range_12h(sunrise_ist + timedelta(seconds=s_idx * muhurtha_sec), sunrise_ist + timedelta(seconds=(s_idx + 1) * muhurtha_sec))
        for s_idx in DURMUHURTHAM_SLOTS.get(wd_idx, [3])
    ]
    durmuhurtham = ", ".join(dur_windows)

    # Special Vratam/Lunar flags derived strictly from astronomical Tithi
    paksha_bi = (
        {"ta": "சுக்ல பக்ஷம் (வளர்பிறை)", "en": "Shukla Paksha (Waxing)"}
        if tithi_info["paksha"] == "SHUKLA"
        else {"ta": "கிருஷ்ண பக்ஷம் (தேய்பிறை)", "en": "Krishna Paksha (Waning)"}
    )
    is_amavasai = tithi_code == 30
    is_pournami = tithi_code == 15
    is_ekadashi = tithi_code in (11, 26)
    is_sashti = tithi_code in (6, 21)
    # Pradosham occurs when Trayodashi (13 or 28) prevails at sunset
    t_ss = eph.from_datetime_utc(sunset_ist)
    tithi_at_sunset = int(normalize_deg(eph.sidereal_lon("MO", t_ss, ayanamsa_type) - eph.sidereal_lon("SU", t_ss, ayanamsa_type)) // 12.0) + 1
    is_pradosham = tithi_at_sunset in (13, 28)

    return {
        "dateIst": target_date.isoformat(),
        "locationId": location_id,
        "validationStatus": "TEST_UNVALIDATED",
        "engineVersion": ENGINE_VERSION,
        "calculationMethod": "Thirukanitham",
        "ayanamsaType": ayanamsa_type,
        "ayanamsaDeg": round(eph.ayanamsa_deg(t_sr, ayanamsa_type), 5),
        "lunarNodeMode": node_mode,
        "tamilSolar": tamil_solar,
        "weekday": wd,
        "paksha": paksha_bi,
        "tithiCode": tithi_code,
        "tithi": {"ta": tithi_info["ta"], "en": tithi_info["en"]},
        "tithiEndIst": tithi_end_ist.isoformat(),
        "nextTithiCode": next_tithi_code,
        "nextTithi": {"ta": next_tithi_info["ta"], "en": next_tithi_info["en"]},
        "nakshatraCode": nak_code,
        "nakshatra": {"ta": nak_info["ta"], "en": nak_info["en"]},
        "nextNakshatraCode": next_nak_code,
        "nextNakshatra": {"ta": next_nak_info["ta"], "en": next_nak_info["en"]},
        "nakshatraEndIst": nak_end_ist.isoformat(),
        "yogaCode": yoga_code,
        "yoga": {"ta": yoga_info["ta"], "en": yoga_info["en"]},
        "nextYogaCode": next_yoga_code,
        "nextYoga": {"ta": next_yoga_info["ta"], "en": next_yoga_info["en"]},
        "yogaEndIst": yoga_end_ist.isoformat(),
        "karanaCode": karana_info["code"],
        "karana": {"ta": karana_info["ta"], "en": karana_info["en"]},
        "nextKaranaCode": next_karana_info["code"],
        "nextKarana": {"ta": next_karana_info["ta"], "en": next_karana_info["en"]},
        "karanaEndIst": karana_end_ist.isoformat(),
        "sunRasiCode": sun_rasi_code,
        "sunRasi": {"ta": RASIS[sun_rasi_code - 1]["ta"], "en": RASIS[sun_rasi_code - 1]["en"]},
        "moonRasiCode": moon_rasi_code,
        "moonRasi": {"ta": RASIS[moon_rasi_code - 1]["ta"], "en": RASIS[moon_rasi_code - 1]["en"]},
        "sunrise": fmt_time_12h(sunrise_ist),
        "sunset": fmt_time_12h(sunset_ist),
        "moonrise": fmt_time_12h(moonrise_ist) if moonrise_ist else "—",
        "moonset": fmt_time_12h(moonset_ist) if moonset_ist else "—",
        "rahuKalam": rahu_kalam,
        "yamagandam": yamagandam,
        "kuligai": kuligai,
        "nallaNeramMorning": nalla_morning,
        "nallaNeramEvening": nalla_evening,
        "gowriNallaNeramMorning": gowri_morning,
        "gowriNallaNeramEvening": gowri_evening,
        "abhijitMuhurtham": abhijit,
        "durmuhurtham": durmuhurtham,
        "amirthaKalam": amirtha_kalam_str,
        "amirthaKalamStartIst": amirtha_start_ist.isoformat(),
        "amirthaKalamEndIst": amirtha_end_ist.isoformat(),
        "amritadiYoga": amritadi_yoga,
        "timezone": tz_name,
        "elevationM": elevation_m,
        "chandrashtamam": {
            "rasiCode": chandra_rasi_code,
            "rasi": {"ta": chandra_rasi["ta"], "en": chandra_rasi["en"]},
            "nakshatraCode": chandra_nak_code,
            "nakshatra": {"ta": chandra_nak_info["ta"], "en": chandra_nak_info["en"]},
            "nextNakshatraCode": chandra_next_nak_code,
            "nextNakshatra": {"ta": chandra_next_nak_info["ta"], "en": chandra_next_nak_info["en"]},
            "endsAtIst": nak_end_ist.isoformat(),
        },
        "specialFlags": {
            "isAmavasai": is_amavasai,
            "isPournami": is_pournami,
            "isEkadashi": is_ekadashi,
            "isPradosham": is_pradosham,
            "isSashti": is_sashti,
        },
    }


def calculate_month_calendar_grid(
    eph: EphemerisContext,
    year: int,
    month: int,
    latitude: float = 10.6582,
    longitude: float = 77.0087,
    ayanamsa_type: AyanamsaType = "LAHIRI_CHITRAPAKSHA",
) -> List[Dict]:
    """Ultra-fast (<250ms) monthly calendar grid calculator using Skyfield + NASA JPL DE440s.

    Computes Tamil Solar Date, weekday, sunrise Tithi/Nakshatra/Yoga/Karana/Paksha,
    and astronomical Vratham flags (Amavasai, Pournami, Ekadashi, Pradosham, Sashti)
    for any month in 1850–2149 without running 150+ end-time bisection searches.
    """
    import calendar as py_calendar

    preload_year_rise_set(eph, year, latitude, longitude, include_moon=False)
    _, num_days = py_calendar.monthrange(year, month)
    days_out: List[Dict] = []

    for day_num in range(1, num_days + 1):
        d = date(year, month, day_num)
        sunrise_ist, sunset_ist = find_sun_rise_set(eph, d, latitude, longitude)
        t_sr = eph.from_datetime_utc(sunrise_ist)
        t_ss = eph.from_datetime_utc(sunset_ist)

        sun_sr = eph.sidereal_lon("SU", t_sr, ayanamsa_type)
        moon_sr = eph.sidereal_lon("MO", t_sr, ayanamsa_type)
        diff_sr = normalize_deg(moon_sr - sun_sr)

        tithi_code = int(diff_sr // 12.0) + 1
        tithi_info = TITHIS[tithi_code - 1]
        nak_code = int(moon_sr // (360.0 / 27.0)) + 1
        nak_info = NAKSHATRAS[nak_code - 1]
        yoga_code = int(normalize_deg(sun_sr + moon_sr) // (360.0 / 27.0)) + 1
        yoga_info = YOGAS[yoga_code - 1]
        half_tithi_idx = int(diff_sr // 6.0)
        karana_info = _karana_from_half_tithi(half_tithi_idx)

        paksha_bi = (
            {"ta": "சுக்ல பக்ஷம் (வளர்பிறை)", "en": "Shukla Paksha (Waxing)"}
            if tithi_info["paksha"] == "SHUKLA"
            else {"ta": "கிருஷ்ண பக்ஷம் (தேய்பிறை)", "en": "Krishna Paksha (Waning)"}
        )

        ts = compute_tamil_solar_date(eph, d, latitude, longitude, ayanamsa_type)
        wd = WEEKDAYS[d.weekday()]

        tithi_ss = int(normalize_deg(eph.sidereal_lon("MO", t_ss, ayanamsa_type) - eph.sidereal_lon("SU", t_ss, ayanamsa_type)) // 12.0) + 1
        days_out.append(
            {
                "date_ist": d.isoformat(),
                "calendar_year": year,
                "month_num": month,
                "day_num": day_num,
                "tamil_date": ts["tamilDay"],
                "tamil_month": ts["tamilMonth"],
                "tamil_year": ts["tamilYear"],
                "weekday": wd,
                "paksha": paksha_bi,
                "tithi": {"ta": tithi_info["ta"], "en": tithi_info["en"]},
                "nakshatra": {"ta": nak_info["ta"], "en": nak_info["en"]},
                "yoga": {"ta": yoga_info["ta"], "en": yoga_info["en"]},
                "karana": {"ta": karana_info["ta"], "en": karana_info["en"]},
                "is_amavasai": tithi_code == 30,
                "is_pournami": tithi_code == 15,
                "is_ekadashi": tithi_code in (11, 26),
                "is_pradosham": tithi_ss in (13, 28),
                "is_sashti": tithi_code in (6, 21),
                "is_muhurtham": False,
                "is_karinaal": False,
                "festivals": [],
                "vrathams": [],
                "holidays": [],
                "special_note": None,
                "source_type": "LIVE_ENGINE_ON_DEMAND",
            }
        )

    return days_out
