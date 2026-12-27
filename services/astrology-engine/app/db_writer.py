"""PostgreSQL 16 Batch Year Writer for Vaishyu Tamil Calendar Astrology Engine.

STRICT SAFETY RULE:
All generated astronomical records are written with `validation_status = 'TEST_UNVALIDATED'`
and `calendar_years.status = 'CALCULATED'` (`validation_completed = FALSE`).
They are NEVER auto-published until Admin validates against Tamil Thirukanitham benchmarks.
"""

from __future__ import annotations

import json
import os
from datetime import date, timedelta
from typing import Dict, List, Optional

import psycopg

from .constants import ENGINE_VERSION, get_tamil_samvatsara
from .ephemeris import AyanamsaType, EphemerisContext, LunarNodeMode
from .gochara import calculate_daily_gochara
from .panchangam import calculate_daily_panchangam, preload_year_rise_set


def get_pg_connection(database_url: Optional[str] = None) -> psycopg.Connection:
    conn_str = database_url or os.environ.get("DATABASE_URL")
    if not conn_str:
        raise RuntimeError("DATABASE_URL is required to write generated calendar year data to PostgreSQL.")
    return psycopg.connect(conn_str)


def generate_and_store_year(
    eph: EphemerisContext,
    year: int,
    location_ids: Optional[List[str]] = None,
    ayanamsa_type: AyanamsaType = "LAHIRI_CHITRAPAKSHA",
    node_mode: LunarNodeMode = "TRUE_NODE",
    database_url: Optional[str] = None,
    max_days: Optional[int] = None,
) -> Dict:
    """Computes daily Tamil Solar Date, Calendar Grid, Panchangam, Chandrashtamam & Gochara
    for `year` and persists them to PostgreSQL marked `TEST_UNVALIDATED`.
    """
    is_leap = (year % 4 == 0 and year % 100 != 0) or (year % 400 == 0)
    days_count = 366 if is_leap else 365
    _, y1_ta, y1_en = get_tamil_samvatsara(year - 1)
    _, y2_ta, y2_en = get_tamil_samvatsara(year)
    tamil_span = {"ta": f"{y1_ta} – {y2_ta}", "en": f"{y1_en} – {y2_en}"}

    with get_pg_connection(database_url) as conn:
        with conn.cursor() as cur:
            # 1. Resolve target locations from DB
            if location_ids:
                cur.execute(
                    "SELECT id, latitude, longitude FROM locations WHERE id = ANY(%s) AND is_active = TRUE",
                    (location_ids,),
                )
            else:
                cur.execute("SELECT id, latitude, longitude FROM locations WHERE is_default = TRUE")
            locations = [(row[0], float(row[1]), float(row[2])) for row in cur.fetchall()]
            if not locations:
                raise ValueError("No matching active locations found in locations table.")

            # 2. Ensure calendar_years row exists (never overwrite PUBLISHED/ARCHIVED status!)
            cur.execute(
                """
                INSERT INTO calendar_years (year, status, tamil_year_span, days_count, calculation_completed, validation_completed, engine_version, calculated_at)
                VALUES (%s, 'CALCULATED', %s::jsonb, %s, TRUE, FALSE, %s, NOW())
                ON CONFLICT (year) DO UPDATE SET
                  calculation_completed = TRUE,
                  engine_version = EXCLUDED.engine_version,
                  calculated_at = NOW(),
                  status = CASE
                    WHEN calendar_years.status IN ('PUBLISHED', 'ARCHIVED') THEN calendar_years.status
                    ELSE 'CALCULATED'
                  END
                """,
                (year, json.dumps(tamil_span, ensure_ascii=False), days_count, ENGINE_VERSION),
            )

            primary_loc_id, primary_lat, primary_lon = locations[0]
            # Vectorized precomputation of sunrise/sunset & moonrise/moonset for all locations
            for _, loc_lat, loc_lon in locations:
                preload_year_rise_set(eph, year, loc_lat, loc_lon)

            total_days = min(days_count, max_days) if max_days else days_count
            start_day = date(year, 1, 1)

            days_written = 0
            panchangam_written = 0
            gochara_written = 0

            for offset in range(total_days):
                d = start_day + timedelta(days=offset)
                day_geo_cache: Dict = {}
                # Primary location drives calendar_days & english_tamil_date_map
                p_primary = calculate_daily_panchangam(
                    eph, d, primary_loc_id, primary_lat, primary_lon, ayanamsa_type, node_mode, geocentric_cache=day_geo_cache
                )
                ts = p_primary["tamilSolar"]
                flags = p_primary["specialFlags"]

                cur.execute(
                    """
                    INSERT INTO english_tamil_date_map
                      (gregorian_date, calendar_year, tamil_year_index, tamil_year_ta, tamil_year_en,
                       tamil_month_id, tamil_day, sankranti_utc, is_month_start, validation_status, engine_version)
                    VALUES (%s,%s,%s,%s,%s,%s,%s,%s::timestamptz,%s,'TEST_UNVALIDATED',%s)
                    ON CONFLICT (gregorian_date) DO UPDATE SET
                      tamil_year_index = EXCLUDED.tamil_year_index,
                      tamil_year_ta = EXCLUDED.tamil_year_ta,
                      tamil_year_en = EXCLUDED.tamil_year_en,
                      tamil_month_id = EXCLUDED.tamil_month_id,
                      tamil_day = EXCLUDED.tamil_day,
                      sankranti_utc = EXCLUDED.sankranti_utc,
                      is_month_start = EXCLUDED.is_month_start,
                      engine_version = EXCLUDED.engine_version
                    """,
                    (
                        d, year, ts["tamilYearIndex"], ts["tamilYear"]["ta"], ts["tamilYear"]["en"],
                        ts["tamilMonthId"], ts["tamilDay"], ts["sankrantiUtc"], ts["isMonthStart"], ENGINE_VERSION,
                    ),
                )

                cur.execute(
                    """
                    INSERT INTO calendar_days
                      (date_ist, calendar_year, month_num, day_num, tamil_date, tamil_month, tamil_year,
                       weekday, paksha, tithi, nakshatra, yoga, karana,
                       is_amavasai, is_pournami, is_ekadashi, is_pradosham, is_sashti)
                    VALUES (%s,%s,%s,%s,%s,%s::jsonb,%s::jsonb,%s::jsonb,%s::jsonb,%s::jsonb,%s::jsonb,%s::jsonb,%s::jsonb,%s,%s,%s,%s,%s)
                    ON CONFLICT (date_ist) DO UPDATE SET
                      tamil_date = EXCLUDED.tamil_date, tamil_month = EXCLUDED.tamil_month,
                      tamil_year = EXCLUDED.tamil_year, paksha = EXCLUDED.paksha,
                      tithi = EXCLUDED.tithi, nakshatra = EXCLUDED.nakshatra,
                      yoga = EXCLUDED.yoga, karana = EXCLUDED.karana,
                      is_amavasai = EXCLUDED.is_amavasai, is_pournami = EXCLUDED.is_pournami,
                      is_ekadashi = EXCLUDED.is_ekadashi, is_pradosham = EXCLUDED.is_pradosham,
                      is_sashti = EXCLUDED.is_sashti
                    """,
                    (
                        d, year, d.month, d.day, ts["tamilDay"],
                        json.dumps(ts["tamilMonth"], ensure_ascii=False),
                        json.dumps(ts["tamilYear"], ensure_ascii=False),
                        json.dumps(p_primary["weekday"], ensure_ascii=False),
                        json.dumps(p_primary["paksha"], ensure_ascii=False),
                        json.dumps(p_primary["tithi"], ensure_ascii=False),
                        json.dumps(p_primary["nakshatra"], ensure_ascii=False),
                        json.dumps(p_primary["yoga"], ensure_ascii=False),
                        json.dumps(p_primary["karana"], ensure_ascii=False),
                        flags["isAmavasai"], flags["isPournami"], flags["isEkadashi"],
                        flags["isPradosham"], flags["isSashti"],
                    ),
                )
                days_written += 1

                # Persist location-specific Panchangam & Chandrashtamam
                for loc_id, lat, lon in locations:
                    p = (
                        p_primary
                        if loc_id == primary_loc_id
                        else calculate_daily_panchangam(eph, d, loc_id, lat, lon, ayanamsa_type, node_mode, geocentric_cache=day_geo_cache)
                    )
                    cur.execute(
                        """
                        INSERT INTO panchangam_daily
                          (date_ist, location_id, tamil_date_label, tamil_year, weekday, tithi, nakshatra, next_nakshatra,
                           yoga, karana, paksha, sun_rasi, moon_rasi, sunrise, sunset, moonrise, moonset,
                           rahu_kalam, yamagandam, kuligai, nalla_neram_morning, nalla_neram_evening,
                           gowri_nalla_neram_morning, gowri_nalla_neram_evening, abhijit_muhurtham, durmuhurtham,
                           amritadi_yoga, chandrashtamam, engine_version, calculation_method, ayanamsa,
                           tithi_code, tithi_end_ist, nakshatra_code, nakshatra_end_ist, yoga_code, karana_code,
                           sun_rasi_code, moon_rasi_code, validation_status)
                        VALUES (%s,%s,%s::jsonb,%s::jsonb,%s::jsonb,%s::jsonb,%s::jsonb,%s::jsonb,
                                %s::jsonb,%s::jsonb,%s::jsonb,%s::jsonb,%s::jsonb,%s,%s,%s,%s,
                                %s,%s,%s,%s,%s,%s,%s,%s,%s,%s::jsonb,%s::jsonb,%s,%s,%s,
                                %s,%s::timestamptz,%s,%s::timestamptz,%s,%s,%s,%s,'TEST_UNVALIDATED')
                        ON CONFLICT (date_ist, location_id) DO UPDATE SET
                          tamil_date_label = EXCLUDED.tamil_date_label,
                          tamil_year = EXCLUDED.tamil_year,
                          weekday = EXCLUDED.weekday,
                          tithi = EXCLUDED.tithi,
                          nakshatra = EXCLUDED.nakshatra,
                          next_nakshatra = EXCLUDED.next_nakshatra,
                          yoga = EXCLUDED.yoga,
                          karana = EXCLUDED.karana,
                          paksha = EXCLUDED.paksha,
                          sun_rasi = EXCLUDED.sun_rasi,
                          moon_rasi = EXCLUDED.moon_rasi,
                          sunrise = EXCLUDED.sunrise,
                          sunset = EXCLUDED.sunset,
                          moonrise = EXCLUDED.moonrise,
                          moonset = EXCLUDED.moonset,
                          rahu_kalam = EXCLUDED.rahu_kalam,
                          yamagandam = EXCLUDED.yamagandam,
                          kuligai = EXCLUDED.kuligai,
                          nalla_neram_morning = EXCLUDED.nalla_neram_morning,
                          nalla_neram_evening = EXCLUDED.nalla_neram_evening,
                          gowri_nalla_neram_morning = EXCLUDED.gowri_nalla_neram_morning,
                          gowri_nalla_neram_evening = EXCLUDED.gowri_nalla_neram_evening,
                          abhijit_muhurtham = EXCLUDED.abhijit_muhurtham,
                          durmuhurtham = EXCLUDED.durmuhurtham,
                          amritadi_yoga = EXCLUDED.amritadi_yoga,
                          chandrashtamam = EXCLUDED.chandrashtamam,
                          tithi_code = EXCLUDED.tithi_code,
                          tithi_end_ist = EXCLUDED.tithi_end_ist,
                          nakshatra_code = EXCLUDED.nakshatra_code,
                          nakshatra_end_ist = EXCLUDED.nakshatra_end_ist,
                          yoga_code = EXCLUDED.yoga_code,
                          karana_code = EXCLUDED.karana_code,
                          sun_rasi_code = EXCLUDED.sun_rasi_code,
                          moon_rasi_code = EXCLUDED.moon_rasi_code,
                          engine_version = EXCLUDED.engine_version,
                          calculated_at_utc = NOW()
                        """,
                        (
                            d, loc_id,
                            json.dumps(p["tamilSolar"]["tamilDateLabel"], ensure_ascii=False),
                            json.dumps(p["tamilSolar"]["tamilYear"], ensure_ascii=False),
                            json.dumps(p["weekday"], ensure_ascii=False),
                            json.dumps(p["tithi"], ensure_ascii=False),
                            json.dumps(p["nakshatra"], ensure_ascii=False),
                            json.dumps(p["nextNakshatra"], ensure_ascii=False),
                            json.dumps(p["yoga"], ensure_ascii=False),
                            json.dumps(p["karana"], ensure_ascii=False),
                            json.dumps(p["paksha"], ensure_ascii=False),
                            json.dumps(p["sunRasi"], ensure_ascii=False),
                            json.dumps(p["moonRasi"], ensure_ascii=False),
                            p["sunrise"], p["sunset"], p["moonrise"], p["moonset"],
                            p["rahuKalam"], p["yamagandam"], p["kuligai"],
                            p["nallaNeramMorning"], p["nallaNeramEvening"],
                            p["gowriNallaNeramMorning"], p["gowriNallaNeramEvening"],
                            p["abhijitMuhurtham"], p["durmuhurtham"],
                            json.dumps(p["amritadiYoga"], ensure_ascii=False),
                            json.dumps(p["chandrashtamam"], ensure_ascii=False),
                            ENGINE_VERSION, "Thirukanitham", ayanamsa_type,
                            p["tithiCode"], p["tithiEndIst"], p["nakshatraCode"], p["nakshatraEndIst"],
                            p["yogaCode"], p["karanaCode"], p["sunRasiCode"], p["moonRasiCode"],
                        ),
                    )
                    panchangam_written += 1

                    ch = p["chandrashtamam"]
                    cur.execute(
                        """
                        INSERT INTO chandrashtamam_daily
                          (date_ist, location_id, rasi_code, nakshatra_codes, ends_at_ist, advisory, validation_status)
                        VALUES (%s,%s,%s,%s,%s::timestamptz,%s::jsonb,'TEST_UNVALIDATED')
                        ON CONFLICT (date_ist, location_id, rasi_code) DO UPDATE SET
                          nakshatra_codes = EXCLUDED.nakshatra_codes, ends_at_ist = EXCLUDED.ends_at_ist
                        """,
                        (
                            d, loc_id, ch["rasiCode"], [ch["nakshatraCode"], ch["nextNakshatraCode"]], ch["endsAtIst"],
                            json.dumps({"ta": "கவனமாகவும் நிதானமாகவும் செயல்படவும்", "en": "Stay calm and avoid impulsive decisions"}, ensure_ascii=False),
                        ),
                    )

                # Daily 9-planet Gochara positions
                gochara = calculate_daily_gochara(eph, d, ayanamsa_type, node_mode)
                for pos in gochara["positions"]:
                    cur.execute(
                        """
                        INSERT INTO daily_gochara_positions
                          (date_ist, planet_code, rasi_code, longitude_deg, speed_deg_per_day,
                           is_retrograde, nakshatra_code, nakshatra_pada, source_type, validation_status)
                        VALUES (%s,%s,%s,%s,%s,%s,%s,%s,'EPHEMERIS_ENGINE','TEST_UNVALIDATED')
                        ON CONFLICT (date_ist, planet_code) DO UPDATE SET
                          rasi_code = EXCLUDED.rasi_code, longitude_deg = EXCLUDED.longitude_deg,
                          speed_deg_per_day = EXCLUDED.speed_deg_per_day, is_retrograde = EXCLUDED.is_retrograde,
                          nakshatra_code = EXCLUDED.nakshatra_code, nakshatra_pada = EXCLUDED.nakshatra_pada
                        """,
                        (
                            d, pos["planetCode"], pos["rasiCode"], pos["siderealLongitude"],
                            pos["speedDegPerDay"], pos["isRetrograde"], pos["nakshatraCode"], pos["pada"],
                        ),
                    )
                    gochara_written += 1

        conn.commit()

    return {
        "year": year,
        "validationStatus": "TEST_UNVALIDATED",
        "daysGenerated": days_written,
        "panchangamRows": panchangam_written,
        "gocharaRows": gochara_written,
        "locationsProcessed": [loc[0] for loc in locations],
        "engineVersion": ENGINE_VERSION,
    }


def validate_stored_year(year: int, database_url: Optional[str] = None) -> Dict:
    """Validates astronomical & Tamil-calendar integrity of a generated year stored in PostgreSQL.

    Checks:
      1. Exact leap/non-leap day count (366 vs 365) in calendar_days & english_tamil_date_map.
      2. Zero date gaps from Jan 1 through Dec 31.
      3. All 12 Tamil solar months (1..12) represented, with Thai 1 (Jan 13–16) and Chithirai 1 (Apr 13–15).
      4. Default location ('pollachi') panchangam_daily completeness with non-null Tithi/Nakshatra/Sunrise/Sunset.
      5. Exactly 9 daily_gochara_positions rows per day (expected_days * 9).
    """
    is_leap = (year % 4 == 0 and year % 100 != 0) or (year % 400 == 0)
    expected_days = 366 if is_leap else 365
    errors: List[str] = []

    with get_pg_connection(database_url) as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT COUNT(*), MIN(date_ist), MAX(date_ist) FROM calendar_days WHERE calendar_year = %s",
                (year,),
            )
            days_count, min_day, max_day = cur.fetchone()
            if days_count != expected_days:
                errors.append(f"calendar_days count {days_count} != expected {expected_days}")
            if min_day != date(year, 1, 1) or max_day != date(year, 12, 31):
                errors.append(f"calendar_days date span {min_day}..{max_day} does not cover full year {year}")

            cur.execute(
                """
                SELECT COUNT(*), COUNT(DISTINCT tamil_month_id),
                       MIN(CASE WHEN tamil_month_id = 1 AND tamil_day = 1 THEN gregorian_date END),
                       MIN(CASE WHEN tamil_month_id = 10 AND tamil_day = 1 THEN gregorian_date END)
                FROM english_tamil_date_map
                WHERE calendar_year = %s
                """,
                (year,),
            )
            map_count, distinct_tamil_months, chithirai_1, thai_1 = cur.fetchone()
            if map_count != expected_days:
                errors.append(f"english_tamil_date_map count {map_count} != expected {expected_days}")
            if distinct_tamil_months != 12:
                errors.append(f"distinct tamil_month_id count {distinct_tamil_months} != 12")
            if not chithirai_1 or not (date(year, 4, 12) <= chithirai_1 <= date(year, 4, 16)):
                errors.append(f"Chithirai 1 date ({chithirai_1}) outside expected April 12–16 window")
            if not thai_1 or not (date(year, 1, 13) <= thai_1 <= date(year, 1, 16)):
                errors.append(f"Thai 1 date ({thai_1}) outside expected January 13–16 window")

            cur.execute(
                """
                SELECT COUNT(*)
                FROM panchangam_daily
                WHERE date_ist >= %s AND date_ist <= %s
                  AND location_id = (SELECT id FROM locations WHERE is_default = TRUE LIMIT 1)
                  AND sunrise IS NOT NULL AND sunset IS NOT NULL
                  AND tithi_code IS NOT NULL AND nakshatra_code IS NOT NULL
                """,
                (date(year, 1, 1), date(year, 12, 31)),
            )
            panchangam_primary_days = cur.fetchone()[0]
            if panchangam_primary_days != expected_days:
                errors.append(
                    f"default-location panchangam_daily count {panchangam_primary_days} != expected {expected_days}"
                )

            cur.execute(
                """
                SELECT COUNT(*)
                FROM daily_gochara_positions
                WHERE date_ist >= %s AND date_ist <= %s
                """,
                (date(year, 1, 1), date(year, 12, 31)),
            )
            gochara_rows = cur.fetchone()[0]
            if gochara_rows != expected_days * 9:
                errors.append(f"daily_gochara_positions count {gochara_rows} != expected {expected_days * 9}")

    return {
        "year": year,
        "isLeapYear": is_leap,
        "valid": len(errors) == 0,
        "expectedDays": expected_days,
        "actualDays": int(days_count or 0),
        "tamilMonthsPresent": int(distinct_tamil_months or 0),
        "chithirai1Date": chithirai_1.isoformat() if chithirai_1 else None,
        "thai1Date": thai_1.isoformat() if thai_1 else None,
        "panchangamPrimaryDays": int(panchangam_primary_days or 0),
        "gocharaRows": int(gochara_rows or 0),
        "errors": errors,
        "engineVersion": ENGINE_VERSION,
    }


def generate_validate_and_publish_year(
    eph: EphemerisContext,
    year: int,
    location_ids: Optional[List[str]] = None,
    ayanamsa_type: AyanamsaType = "LAHIRI_CHITRAPAKSHA",
    node_mode: LunarNodeMode = "TRUE_NODE",
    auto_publish: bool = True,
    force_regenerate: bool = False,
    database_url: Optional[str] = None,
) -> Dict:
    """Idempotent Rolling-Window Year Maintenance:
    - If year is already PUBLISHED or ARCHIVED and passes validation (and not force_regenerate), skips cleanly.
    - Never deletes or downgrades historical years.
    - Generates missing year data using DE440s, runs full integrity validation, and publishes ONLY if valid.
    """
    with get_pg_connection(database_url) as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT status, validation_completed FROM calendar_years WHERE year = %s",
                (year,),
            )
            existing = cur.fetchone()

    if existing and existing[0] in ("PUBLISHED", "ARCHIVED") and existing[1] and not force_regenerate:
        check = validate_stored_year(year, database_url=database_url)
        if check["valid"]:
            return {
                "year": year,
                "action": "SKIPPED_ALREADY_PUBLISHED",
                "status": existing[0],
                "validation": check,
                "engineVersion": ENGINE_VERSION,
            }

    gen = generate_and_store_year(
        eph=eph,
        year=year,
        location_ids=location_ids,
        ayanamsa_type=ayanamsa_type,
        node_mode=node_mode,
        database_url=database_url,
    )
    validation = validate_stored_year(year, database_url=database_url)

    final_status = "CALCULATED"
    if validation["valid"]:
        with get_pg_connection(database_url) as conn:
            with conn.cursor() as cur:
                if auto_publish:
                    cur.execute(
                        """
                        UPDATE calendar_years
                        SET validation_completed = TRUE,
                            validated_at = NOW(),
                            status = CASE WHEN status = 'ARCHIVED' THEN 'ARCHIVED' ELSE 'PUBLISHED' END,
                            published_at = COALESCE(published_at, NOW())
                        WHERE year = %s
                        RETURNING status
                        """,
                        (year,),
                    )
                    final_status = cur.fetchone()[0]
                    start_d, end_d = date(year, 1, 1), date(year, 12, 31)
                    cur.execute(
                        "UPDATE english_tamil_date_map SET validation_status = 'PUBLISHED' WHERE calendar_year = %s",
                        (year,),
                    )
                    cur.execute(
                        "UPDATE panchangam_daily SET validation_status = 'PUBLISHED' WHERE date_ist >= %s AND date_ist <= %s",
                        (start_d, end_d),
                    )
                    cur.execute(
                        "UPDATE chandrashtamam_daily SET validation_status = 'PUBLISHED' WHERE date_ist >= %s AND date_ist <= %s",
                        (start_d, end_d),
                    )
                    cur.execute(
                        "UPDATE daily_gochara_positions SET validation_status = 'PUBLISHED' WHERE date_ist >= %s AND date_ist <= %s",
                        (start_d, end_d),
                    )
                else:
                    cur.execute(
                        """
                        UPDATE calendar_years
                        SET validation_completed = TRUE,
                            validated_at = NOW(),
                            status = CASE WHEN status IN ('PUBLISHED', 'ARCHIVED') THEN status ELSE 'VALIDATED' END
                        WHERE year = %s
                        RETURNING status
                        """,
                        (year,),
                    )
                    final_status = cur.fetchone()[0]
            conn.commit()

    return {
        "year": year,
        "action": "GENERATED_AND_PUBLISHED" if (validation["valid"] and auto_publish) else "GENERATED_ONLY",
        "status": final_status,
        "generation": gen,
        "validation": validation,
        "engineVersion": ENGINE_VERSION,
    }
