# Phase C — Pure Traditional Vakya Panchangam Engine Production Readiness Report

> **Engine Version:** `0.7.0-phase-c-unified-api`  
> **Branch:** `feature/pure-vakya-engine` (Isolated from `main`; production UI, backend, database, and VPS untouched)  
> **Overall Status:** **`PARTIAL_PENDING_PRIMARY_TABLES`** — All 13 architectural modules and the unified single-call API are implemented and bit-for-bit verified across Python and TypeScript; full production cutover remains **STRICTLY GATED** until the missing primary Vakya tables (248 Vararuci *Chandravākyas* & 2,075 KSRI 1962 Appendix III *Grahavākyas*) are independently transcribed and verified.

---

## 1. Completed & Verified Pure Vakya Calculations (Live in Unified API)
All verified calculations run on **pure traditional Vakya arithmetic** with **zero Drik Ganita, zero Swiss Ephemeris, and zero runtime third-party astronomy libraries**:
1. **Ahargaṇa & Epoch Conversion (`ahargana.py` / `ahargana.ts`):** Proleptic Julian/Gregorian ↔ JDN, Kali Epoch (`JDN 588,466`, Fri 18 Feb 3102 BCE Julian), *Audāyika* / *Ardharātrika*, *Vākyakaraṇa Śodhya* (`1,600,984`), Euclidean `12,372 / 3,031 / 248` *Khaṇḍa* reduction, and *Deśāntara* (`4.0 min/deg`).
2. **Traditional Solar Engine (`solar.py` / `solar.ts`):** First *Ārya-Siddhānta* / *Vākyakaraṇa* Ch. 1 (`365d 15n 31v 15p`, apogee `78°`, epicycle `13.5°`), *Mandaphala*, *Bhujāntara* (`-4.0 min/deg`), analytical *Sūrya-gati*, all 12 *Rāśi* solar month durations, and 60-step bisection *Sankrānti* solver.
3. **Traditional Sunrise & Sunset (`sunrise_sunset.py` / `sunriseSunset.ts`):** *Palabhā* (`12 tan φ`), *Carakhaṇḍas* (`10, 8, 10/3 × Palabhā`), *Vākyakaraṇa* Ch. 3 *Ayanāṁśa* `((K − 3600) − (K − 3600)/121)/60`, Siddhāntic `24°` obliquity declination, spherical *Carāntara*, *Udayāntara*, *Bhujāntara*, and *Deśāntara*.
4. **Tamil Solar Calendar (`tamil_calendar.py` / `tamilCalendar.ts`):** Verified Tamil *Astamaya* (Sunset *Sankrānti*) Rule handling both before-sunset and after-sunset month transitions, plus 60-year *Prabhava* Samvatsara cycle verified across 2025–2030.
5. **Traditional Daily Timings (`daily_timings.py` / `dailyTimings.ts`):** Fixed 6 AM–6 PM AND Sunrise/Sunset-scaled Rahu Kalam, Yamagandam (Day & Night), Kuligai; 7-weekday Nalla Neram & Gowri Nalla Neram; complete 16-slot Gowri Panchangam (8 Day + 8 Night); 15-Muhurta Abhijit Muhurtham (omitted Wed) & Durmuhurtham; Soolam & Parigaram; plus Sunrise-split Amritadi Yoga, Nethiram, Jeevan, and Nokku Naal (activated automatically once the 248 lunar table is verified).
6. **Lunar Framework & Limb Engines (`lunar.py` / `lunar.ts`, `tithi.py`, `nakshatra.py`, `yoga.py`, `karana.py`, `limbs.ts`):** Verified *Vākyakaraṇa* Ch. 1 Moon *Dhruva* (`212° 00' 07"`) & `Q1/Q2/Q3` arcs (`297° 48' 10"`, `337° 31' 01"`, `27° 44' 06"`), canonical *Kaṭapayādi* decoder, 248-entry *Bhavet-Sukham* validator, 3-point quadratic interpolator, and full civil-day (`00:00–24:00 IST`) 40-step bisection scanners for Tithi, Nakshatra + 17th-star Chandrashtamam, Namayogam, and 60-slot Karana.
7. **Nine-Planet Engine (`planets.py` / `planets.ts`):** Live verified **Sun (`SU`)**, **Rahu (`RA`)**, and **Ketu (`KE`)** via exact *Vākyakaraṇa* Ch. 1 `1,600,066 / 6,792 / 9K/169,809` (`6,792.36` days exact, matching 2025-04-26 & 2026-11-13 Tamil Vakya Rahu Peyarchi), plus `GrahavakyaTable` validator & synodic interpolator ready for Appendix III star planets.

---

## 2. Remaining Unavailable Primary Source Data (Strictly `PENDING_VERIFICATION`)

| Table ID | Data File | Missing / Expected | Primary Source Required | Unlocks |
|---|---|---:|---|---|
| `vararuci_chandravakya_248` | [chandravakya-248.pending.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/pending/chandravakya-248.pending.json) | **248 / 248** | *Vākyakaraṇa* Ch. 1 / App. I–II (KSRI Madras, 1962) or *Candravākyas of Vararuci* (Adyar Library, 1948) | Live `MO`, Tithi, Nakshatra, Chandrashtamam, Namayogam, Karana, Amritadi Yoga, Nethiram, Jeevan, Nokku Naal |
| `vakyakarana_grahavakya_nine_planets` | [grahavakya-nine-planets.pending.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/pending/grahavakya-nine-planets.pending.json) | **2,075 / 2,075** (`MA 570, ME 528, JU 231, VE 195, SA 551`) | *Vākyakaraṇa* Appendix III, pp. 135–249 (KSRI Madras, 1962) | Live `MA`, `ME`, `JU`, `VE`, `SA` Navagraha positions |
| `vakyakarana_suryavakya_ch1` | [suryavakya.pending.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/pending/suryavakya.pending.json) | **12 / 12** verbatim Sanskrit verses | *Vākyakaraṇa* Ch. 1 (KSRI Madras, 1962) | Archival verbatim *Kaṭapayādi* verse provenance (analytical First *Ārya-Siddhānta* Sun already live) |
| `tamil_traditional_daily_timings` | [daily-timings-rules.pending.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/pending/daily-timings-rules.pending.json) | **Varjyam / Amirtha Kalam** + 5 remaining Chennai 2027 Nithra captures | Printed Tamil Vakya almanac + 5 remaining Nithra captures (`15-01`, `01-02`, `15-02`, `01-03`, `15-03-2027`) | `amirthaKalam` field + final Phase D Nithra meridian/horizon/Namayogam calibration |

---

## 3. Unified Single-Call API Usage Examples

### Python (`services/astrology-engine`)
```python
import sys
sys.path.insert(0, "engines/pure-vakya/python")
from pure_vakya import calculate_daily_panchangam

result = calculate_daily_panchangam(
    gregorian_date="2027-01-15",
    latitude=13.0827,
    longitude=80.2707,
    timezone="Asia/Kolkata",
    location_id="chennai",
    location_name_en="Chennai",
    location_name_ta="சென்னை",
)
# result["tamilCalendar"] -> Parabhava, Thai 1 (isMonthStart=True)
# result["sunriseSunset"] -> Palabha/Carantara local Sunrise & Sunset
# result["dailyTimings"]  -> Rahu/Yama/Kuligai (fixed + sunrise-scaled), 16-slot Gowri, Abhijit, Durmuhurtham
# result["planets"]       -> SU, RA, KE verified; MO/MA/ME/JU/VE/SA in pendingPlanets
```

### TypeScript (`apps/user-web`, `apps/mobile`, `services/api`)
```ts
import { calculateDailyPanchangam } from '../../engines/pure-vakya/typescript/src/index.js';

const result = calculateDailyPanchangam({
  date: '2027-01-15',
  latitude: 13.0827,
  longitude: 80.2707,
  timezone: 'Asia/Kolkata',
  locationId: 'chennai',
  locationNameEn: 'Chennai',
  locationNameTa: 'சென்னை',
});
```

---

## 4. Measured Performance & Test Results
- **Automated Tests:** **49/49 Pytest PASSED** (`2.84s`), **5/5 Phase A Node & strict `tsc --noEmit` PASSED**, **Phase B1–B5 & C Cross-Platform Parity PASSED** (including **72 unified API responses** across 6 Tamil Nadu cities × 12 dates spanning `2025–2030`: max float delta `5.68e-14`, all timestamps exact **`0 ms`**).
- **365-Day Full-Year Benchmark (Chennai 2027, `calculate_daily_panchangam` / `calculateDailyPanchangam`):**
  - **TypeScript (Web & Offline Capacitor Android):** **`91.8 ms` / 365 days** (`0.251 ms/day`, ~`3,976` days/sec).
  - **Python (Backend Astrology Service):** **`2,132.8 ms` / 365 days** (`5.843 ms/day`, ~`171` days/sec).

---

## 5. Integration Roadmap for Existing Vaishu Tamil Calendar Application (Phase D → E)
**Do NOT cut over production until `overallStatus === "COMPLETE_VERIFIED"`:**
1. **Transcribe & Promote Primary Tables:** Populate `data/pending/chandravakya-248.pending.json` (248 Vararuci entries) and `data/pending/grahavakya-nine-planets.pending.json` (2,075 Appendix III entries), run `decode_katapayadi_rdm()` + `validate_chandravakya_entries()`, and set `verificationStatus: "INDEPENDENTLY_CONFIRMED"`.
2. **Phase D Benchmark Sign-Off:** Complete the 5 remaining Chennai 2027 Nithra benchmark captures in `data/benchmarks/chennai-2026-2027-template.json` and confirm `<= 1–2 min` alignment across all 15 fields.
3. **Backend Integration (`services/astrology-engine`):** Wire `calculate_daily_panchangam()` behind a feature flag (`PANCHANGAM_ENGINE=pure_vakya`) in the FastAPI astrology service while keeping the existing fallback intact during staged QA.
4. **Offline Web & Android Integration (`apps/user-web` & `apps/mobile`):** Import `calculateDailyPanchangam` directly from `engines/pure-vakya/typescript/src` into the frontend offline Panchangam provider so web and Capacitor Android execute the **exact same Pure Vakya engine offline** with zero network calls and `< 0.5 ms/day` latency.
5. **Merge & Deploy:** Only after Phase D sign-off on `feature/pure-vakya-engine`, merge to `main`, regenerate cached calendar datasets, rebuild Android APK, and deploy to VPS.
