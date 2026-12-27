# Vaishyu Tamil Calendar — Self-Owned Thirukanitham Astrology Engine

100% self-owned, self-hosted internal astronomical & Vedic astrology calculation microservice (`Python + FastAPI + Skyfield + local NASA JPL DE440s`).

**Zero third-party astrology APIs. Zero per-request fees. Zero outbound runtime calls.**

## Capabilities
1. **Planetary Positions (`app/ephemeris.py`):** All 9 Navagrahas (`SU, MO, MA, ME, JU, VE, SA, RA, KE`) with sidereal longitude, speed (`deg/day`), retrograde detection, Rasi (1–12), Nakshatra (1–27), Pada (1–4), and configurable Ayanamsa (`LAHIRI_CHITRAPAKSHA`, `TRUE_CHITRA`, `KP`, `RAMAN`) + Lunar Node mode (`TRUE_NODE` osculating `r × v` from DE440s or `MEAN_NODE`).
2. **Tamil Solar Calendar & Panchangam (`app/panchangam.py`):** Topocentric Sunrise/Sunset, Moonrise/Moonset, exact Sankranti ingress & Tamil Solar Month/Date (`english_tamil_date_map`), Tithi + exact end time, Nakshatra + exact end time, Yoga + exact end time, Karana, Rahu Kalam, Yamagandam, Kuligai, Nalla Neram, Gowri Nalla Neram, Abhijit Muhurtham, Durmuhurtham, Special Day flags, and Chandrashtamam.
3. **Birth Chart / Jathagam (`app/jathagam.py`):** Exact Lagna (Ascendant), South Indian 12-house Rasi (D1) & Navamsa (D9) charts, and 4-level 120-year Vimshottari Dasha (`Mahadasha → Bhukti → Pratyantardasha → Sookshma Dasha`).
4. **Daily Gochara & Yearly Transits (`app/gochara.py`):** Daily 9-planet South Indian Gochara chart, natal-moon house relationship (`1..12`), and yearly Peyarchi Rasi-ingress detector.
5. **Safe Publishing Gate (`app/db_writer.py`):** All generated year data writes to PostgreSQL tagged `validation_status = 'TEST_UNVALIDATED'` and `calendar_years.status = 'CALCULATED'` (`validation_completed = FALSE`). Nothing is auto-published until Admin validates against Tamil Thirukanitham benchmarks.

## Local Setup & Verification
```bash
# 1. Create isolated virtual environment & install dependencies
python -m venv services/astrology-engine/.venv
services/astrology-engine/.venv/Scripts/pip install -r services/astrology-engine/requirements.txt

# 2. Local NASA JPL DE440s ephemeris (1849–2150, Public Domain, ~32 MB)
# Placed at: services/astrology-engine/data/de440s.bsp

# 3. Run Tamil Thirukanitham benchmark & PostgreSQL integration tests
cd services/astrology-engine
.venv/Scripts/pytest -v
```
