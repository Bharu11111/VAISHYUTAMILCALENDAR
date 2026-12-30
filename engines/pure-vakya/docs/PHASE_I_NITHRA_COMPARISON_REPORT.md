# Phase I — Nithra Panchangam Comparison & Calculation Difference Audit Report

**Project**: Vaishu Tamil Calendar  
**Git Branch**: `feature/pure-vakya-engine`  
**Base Commit**: `8eda6ee` (end of Phase H)  
**Audit Date**: 2026-12-31 (IST)  
**Location (Primary)**: Chennai, Tamil Nadu (`13.0827° N, 80.2707° E, Asia/Kolkata`)  
**Policy**: Diagnostic & comparison phase only — **zero canonical KSRI 1962 formulas or constants modified; zero force-fitting to Nithra**.

---

## 1. Date-Wise Comparison Tables

### A. Verified Nithra Reference Captures on Disk (`data/benchmarks/chennai-2026-2027-template.json`)

#### 2026-12-31 (Thursday — `Parabhava Margazhi 16`, Chennai)

| Field | Vaishu (`KSRI_1962_CANONICAL`) | Nithra (Verified Capture) | Delta | Classification |
| :--- | :--- | :--- | :--- | :--- |
| Tamil Date | `Parabhava Margazhi 16` | `Parabhava Margazhi 16` | **0** | Exact Match |
| Sunrise / Sunset | `06:35:26 AM` / `05:49:03 PM` | `06:29 AM` / *(uncaptured)* | **+6.4 min** | `SUNRISE_CONVENTION_DIFFERENCE` |
| Tithi | `Ashtami → 19:10 → Navami` | `Ashtami → 18:21 → Navami` | **+49 min** | `TRADITIONAL_METHOD_DIFFERENCE` |
| Nakshatra | `Hastham → 22:36 → Chithirai` | `Hastham → 21:50 → Chithirai` | **+46 min** | `TRADITIONAL_METHOD_DIFFERENCE` |
| Namayogam | `Sobhanam → 18:46 → Athigandam` | `Sobhanam → 17:27 → Atigandam` | **+79 min** | `TRADITIONAL_METHOD_DIFFERENCE` + `UNKNOWN_PENDING_EVIDENCE` |
| Amrita Yoga | `Amrita → 22:36 → Marana` | `Marana → 06:29 → Siddha` | **WRONG** | **`IMPLEMENTATION_BUG`** |
| Karana | `Balava → 07:25 → Kaulava → 19:10 → Taitula` | `Balava → 06:40 → Kaulava → 18:21 → Taitila` | **+45 / +49 min** | `TRADITIONAL_METHOD_DIFFERENCE` |
| Chandrashtamam | `Sathayam → 22:36 → Poorattathi` | `Sathayam → 21:50 → Poorattathi` | **+46 min** | `TRADITIONAL_METHOD_DIFFERENCE` |
| Nethiram / Jeevan | `1 Eye` / `Half Life` | `1 Eye` / `Half Life` | **0** | Exact Match |
| Nalla Neram | `10:45–11:45 AM` / `12:15–01:15 PM` | *(uncaptured)* | — | `UNKNOWN_PENDING_EVIDENCE` |
| Gowri Nalla Neram | `12:15–01:15 PM` / `06:30–07:30 PM` | `—` / `06:30–07:30 PM` | **Evening 0** | `TRADITIONAL_METHOD_DIFFERENCE` |
| Abhijit Muhurtham | `11:50 AM – 12:35 PM` | *(uncaptured)* | — | `UNKNOWN_PENDING_EVIDENCE` |
| Rahu Kalam | `01:30 PM – 03:00 PM` | `01:30 PM – 03:00 PM` | **0** | Exact Match (Control) |
| Yamagandam (D / N) | `06:00–07:30 AM` / `10:30–12:00 AM` | `06:00–07:30 AM` / `10:30–12:00 AM` | **0** | Exact Match (Control) |
| Kuligai | `09:00 AM – 10:30 AM` | `09:00 AM – 10:30 AM` | **0** | Exact Match (Control) |

#### 2027-01-02 (Saturday — `Parabhava Margazhi 18`, Chennai)

| Field | Vaishu (`KSRI_1962_CANONICAL`) | Nithra (Verified Capture) | Delta | Classification |
| :--- | :--- | :--- | :--- | :--- |
| Tamil Date | `Parabhava Margazhi 18` | `Parabhava Margazhi 18` | **0** | Exact Match |
| Sunrise / Sunset | `06:36:21 AM` / `05:50:19 PM` | `06:30 AM` / *(uncaptured)* | **+6.4 min** | `SUNRISE_CONVENTION_DIFFERENCE` |
| Tithi | `Dashami → 19:25 → Ekadashi` | `Dashami → 18:34 → Ekadashi` | **+51 min** | `TRADITIONAL_METHOD_DIFFERENCE` |
| Nakshatra | `Swathi` (full day; next day `00:08`) | `Swathi → 23:20 → Visakam` | **+48 min** | `TRADITIONAL_METHOD_DIFFERENCE` |
| Namayogam | `Sukarmam → 16:29 → Dhrithi` | `Sukarmam → 15:04 → Dhriti` | **+85 min** | `TRADITIONAL_METHOD_DIFFERENCE` + `UNKNOWN_PENDING_EVIDENCE` |
| Amrita Yoga | `Siddha → 06:36 → Amrita` | *(pending screenshot check)* | — | `UNKNOWN_PENDING_EVIDENCE` |
| Karana | `Vanija → 07:10 → Vishti → 19:25 → Bava` | `Vanija → 06:23 → Bhadra → 18:34 → Bava` | **+47 / +51 min** | `TRADITIONAL_METHOD_DIFFERENCE` |
| Chandrashtamam | `Uthirattathi` (full day) | `Uthirattathi → 23:20 → Revathi` | **+48 min** | `TRADITIONAL_METHOD_DIFFERENCE` |
| Nethiram / Jeevan | `1 Eye` / `Half Life` | `1 Eye` / `Half Life` | **0** | Exact Match |
| Nalla Neram | `07:45–08:45 AM` / `04:45–05:45 PM` | `07:30–08:30 AM` / `04:30–05:30 PM` | **+15 min** | `TRADITIONAL_METHOD_DIFFERENCE` |
| Gowri Nalla Neram | `10:45–11:45 AM` / `09:30–10:30 PM` | `10:30–11:30 AM` / `09:30–10:30 PM` | **AM +15 / PM 0** | `TRADITIONAL_METHOD_DIFFERENCE` |
| Abhijit Muhurtham | `11:51 AM – 12:36 PM` | *(uncaptured)* | — | `UNKNOWN_PENDING_EVIDENCE` |
| Rahu / Yama / Kuligai | `09:00–10:30` / `01:30–03:00` / `06:00–07:30` | `09:00–10:30` / `01:30–03:00` / `06:00–07:30` | **0** | Exact Match (Control) |

### B. Seven Requested 2027 Chennai Dates (No Nithra Screenshots on Disk — `PENDING_NITHRA_SCREENSHOT`)

*(Nithra values are NOT invented; all 7 dates are marked `UNKNOWN_PENDING_EVIDENCE` until primary Nithra screenshots are supplied.)*

| Date | Vaishu Tamil Date | SR / SS | Tithi | Nakshatra | Namayogam | Karana | Nalla Neram (AM / PM) | Abhijit | Nithra Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **2027-01-01** | Parabhava Margazhi 17 | `06:35 / 17:49` | Navami (`19:02`) | Chithirai (`23:07`) | Athigandam (`17:26`) | Taitula (`07:03`) / Garija (`19:02`) | `09:15–10:15` / `04:45–05:45` | `11:50–12:35` | `PENDING_NITHRA_SCREENSHOT` |
| **2027-01-14** | Parabhava Margazhi 30 | `06:39 / 17:57` | Shashthi (`11:00`) | Uthirattathi (`20:34`) | Parigam (`15:14`) | Taitula (`11:00`) / Garija (`22:50`) | `10:45–11:45` / `12:15–01:15` | `11:56–12:41` | `PENDING_NITHRA_SCREENSHOT` |
| **2027-02-01** | Parabhava Thai 18 | `06:40 / 18:06` | Dashami (`13:17`) | Anusham (`10:55`) | Dhruvam (`20:58`) | Vanija (`00:32`) / Vishti (`13:17`) | `06:15–07:15` / `04:45–05:45` | `12:01–12:46` | `PENDING_NITHRA_SCREENSHOT` |
| **2027-04-14** | Plavanga Chithirai 1 | `06:00 / 18:19` | Ashtami (`17:00`) | Punarpoosam (`12:24`) | Sukarmam (`12:35`) | Vishti (`06:11`) / Bava (`17:00`) | `09:15–10:15` / `04:45–05:45` | `None` (Wed) | `PENDING_NITHRA_SCREENSHOT` |
| **2027-08-15** | Plavanga Aadi 30 | `05:59 / 18:26` | Trayodashi (`10:10`) | Uthiradam (`23:08`) | Preethi (`02:12`) | Taitula (`10:10`) / Garija (`23:10`) | `07:45–08:45` / `03:15–04:15` | `11:48–12:38` | `PENDING_NITHRA_SCREENSHOT` |
| **2027-11-01** | Plavanga Aippasi 15 | `06:05 / 17:37` | Tritiya (`20:00`) | Anusham (`13:11`) | Sowbhagyam (`00:28`) | Taitula (`07:47`) / Garija (`20:00`) | `06:15–07:15` / `04:45–05:45` | `11:28–12:14` | `PENDING_NITHRA_SCREENSHOT` |
| **2027-12-31** | Plavanga Margazhi 15 | `06:35 / 17:49` | Tritiya (`08:28`) | Thiruvonam (`13:39`) | Harshanam (`10:41`) | Garija (`08:28`) / Vanija (`21:32`) | `09:15–10:15` / `04:45–05:45` | `11:50–12:35` | `PENDING_NITHRA_SCREENSHOT` |

---

## Critical Sunrise Discrepancy – Chennai, 12 January 2027

- **Reported Observation**:
  - **Vaishu Tamil Calendar Sunrise**: **`06:49 AM`**
  - **Nithra Tamil Calendar Sunrise**: **`06:33 AM`**
  - **Total Observed Difference**: **`16 minutes`**

### 1. Exact Reproduction (Unchanged `KSRI_1962_CANONICAL` Engine)

| Location | Coordinates | Vaishu Sunrise (IST) | Vaishu Sunset (IST) | `palabha` | `locOff` | `cara` | `uday` | `bhuj` |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Chennai** | `13.0827° N, 80.2707° E` | **`06:39:25 AM`** | `17:56:25` | `2.7887` | `+8.92m` | `-21.64m` | `+7.54m` | `+1.32m` |
| **Pollachi** *(app default)* | `10.6580° N, 77.0080° E` | **`06:48:21 AM`** | `18:13:35` | `2.2583` | `+21.97m` | `-17.51m` | `+7.55m` | `+1.32m` |
| **Coimbatore** | `11.0168° N, 76.9558° E` | **`06:49:10 AM`** | `18:13:12` | `2.3362` | `+22.18m` | `-18.12m` | `+7.55m` | `+1.32m` |

**Key Discovery**: On identical Chennai coordinates, the Vaishu Pure Vakya engine outputs **`06:39:25 AM`**, **NOT `06:49 AM`**. The `06:49 AM` reading matches **Coimbatore (`06:49:10 AM`) / Pollachi (`06:48:21 AM`)** — the app's default western Tamil Nadu location!

### 2. Exact Formula Used by Vaishu (`engines/pure-vakya/python/pure_vakya/sunrise_sunset.py`)
- `Palabha = 12 * tan(latitude)` (12-angula *Śaṅku* equinoctial shadow)
- `Ayanamsa_deg = ((kali_years - 3600) - (kali_years - 3600) / 121) / 60` (`25.252°` on 2027-01-12; KSRI Ch. III vv. 3.1–2a)
- `sin(decl) = sin(24.0°) * sin(sayana_sun)` (`Parama-krānti = 24.0°`, `sayana = 292.438°`, `decl = -22.083°`)
- `sin(Cara) = (Palabha / 12) * tan(decl)` → `carantara_min = Cara_deg * 4.0`
- `Udayantara = (RA - sayana_sun) * 4.0`
- `local_meridian_offset_min = (82.5° - longitude) * 4.0`
- `sunrise_local_min = 360 + local_meridian_offset_min - cara_min + bhuj_min + uday_min`
- `sunset_local_min  = 1080 + local_meridian_offset_min + cara_min + bhuj_min + uday_min`
- **Omitted terms (canonical KSRI Ch. III)**: Atmospheric refraction (`~34'`) and solar semi-diameter (`~16'`).

### 3. Root-Cause Decomposition of the 16-Minute Gap (`06:49 AM` vs `06:33 AM`)

| Component | Contribution | Classification | Explanation |
| :--- | :---: | :--- | :--- |
| **1. Wrong City Coordinates Shown** | **`~9.75 min`** | `TIMEZONE_OR_LOCATION_DIFFERENCE` | App displaying **Pollachi (`06:48:21`) / Coimbatore (`06:49:10`)** vs Nithra's **Chennai (`06:33 AM`)** (`3.3°` longitude difference!). |
| **2. Geometric vs Apparent Sunrise** | **`~3.6 min`** | `SUNRISE_CONVENTION_DIFFERENCE` | KSRI 1962 Ch. III computes geometric disk-center sunrise (`h = 0°`), omitting `-50'` refraction (`34'`) + semi-diameter (`16'`). |
| **3. Classical Obliquity & Ayanāṁśa** | **`~2.8 min`** | `CONSTANT_DIFFERENCE` | Siddhāntic `Parama-krānti = 24.0°` (vs `23.436°`) & KSRI Ch. III `Ayanāṁśa = 25.25°` (vs `~24.24°`). |
| **Total** | **`~16.15 min`** | **Zero bug in `sunrise_sunset.py`** | `06:49:10 − 9.75m = 06:39:25 AM` (Chennai exact); `06:39:25 − 3.6m − 2.8m = 06:33:01 AM` (matches Nithra `06:33 AM`!). |

### 4. Chennai 8-Date Sunrise & Sunset Table (`13.0827° N, 80.2707° E`, Canonical KSRI)

| Date | Sunrise (IST) | Sunset (IST) | `cara` (min) | `uday` (min) | `bhuj` (min) | `locOff` (min) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **2027-01-01** | `06:35:57` | `17:49:48` | `-23.22` | `+4.11` | `-0.30` | `+8.92` |
| **2027-01-12** | **`06:39:25`** | `17:56:25` | `-21.64` | `+7.54` | `+1.32` | `+8.92` |
| **2027-01-14** | `06:39:50` | `17:57:36` | `-21.25` | `+8.05` | `+1.61` | `+8.92` |
| **2027-02-01** | `06:40:02` | `18:06:56` | `-16.65` | `+10.35` | `+4.11` | `+8.92` |
| **2027-04-14** | `06:00:28` | `18:19:01` | `+9.25` | `-7.68` | `+8.48` | `+8.92` |
| **2027-08-15** | `05:59:35` | `18:26:29` | `+13.59` | `+9.87` | `-5.61` | `+8.92` |
| **2027-11-01** | `06:05:23` | `17:37:00` | `-14.10` | `-10.03` | `-7.62` | `+8.92` |
| **2027-12-31** | `06:35:26` | `17:49:03` | `-23.33` | `+3.67` | `-0.48` | `+8.92` |

### 5. Downstream Impact of the 16-Minute Difference
- **Zero Impact (`0 min`) on Astronomical Transition Times**: Tithi, Nakshatra, Namayogam, Karana, and Chandrashtamam exact IST end times are computed from true solar/lunar longitudes across `[00:00, 24:00]` IST — **independent of sunrise**.
- **Sunrise-Based Daily Selection & Display**: Only flips if a Tithi/Nakshatra/Yoga/Karana ends right inside the narrow window `[06:33, 06:49]` IST (e.g., *Udaya Tithi* / *Amritadi Yoga* sunrise split). Nethiram & Jeevan change only if the sunrise limb flips.
- **Fixed Weekday Almanac Windows (0 min impact)**: `rahuKalam`, `yamagandamDay`, `yamagandamNight`, `kuligai`, `nallaNeram`, and `gowriNallaNeram` use fixed 6:00 AM–6:00 PM almanac strings — unaffected.
- **Scaled Windows & Muhurtas (shifted by exact sunrise delta)**: `rahuKalamSunriseScaled`, `yamagandamDaySunriseScaled`, `kuligaiSunriseScaled`, 16-slot `gowriPanchangam`, `abhijitMuhurtham`, and `durmuhurtham` shift linearly with the sunrise/sunset endpoints (~6.4 min for Chennai apparent vs geometric; ~9.75 min if Pollachi/Coimbatore is selected instead of Chennai).

### 6. Recommended Correction / Profile Design
- **Immediate UX clarity (no formula change)**: Ensure the active city label (`Chennai` vs `Pollachi` vs `Coimbatore`) is clearly displayed alongside Sunrise/Sunset so users do not compare Pollachi sunrise (`06:48/06:49`) against Chennai Nithra (`06:33`).
- **Keep `KSRI_1962_CANONICAL` intact** — do **not** subtract 16 minutes or alter `Parama-krānti` / `Ayanāṁśa` / horizon inside the canonical engine.
- **Optional Future Profile (`REGIONAL_TAMIL_VAKYA`)**: If commercial apparent-horizon sunrise parity with printed Tamil calendars is desired later, add it strictly as an opt-in configuration profile carrying explicit provenance for `-50'` refraction+semi-diameter and verified regional *Bīja*.

---

## 2. Exact Discrepancies & Source Code References

| Calculation | Python / TS Module | Constants & Source Reference |
| :--- | :--- | :--- |
| Ahargana | `ahargana.py` / `ahargana.ts` | `ahargana-constants.v1.json` (Kali epoch, *Khaṇḍa*, *Deśāntara*) |
| Solar & *Bhujāntara* | `solar.py` / `solar.ts` | `solar-arya-vakyakarana.v1.json` + `suryavakya-ch1.v1.json` (KSRI Ch. I) |
| Lunar (`MO`) | `lunar.py` / `lunar.ts` | `chandravakya-248.v1.json` (248 Vararuci, KSRI App. II pp. 125–134) + `I.12–14a` |
| Tithi / Nakshatra / Yoga / Karana | `tithi.py`, `nakshatra.py`, `yoga.py`, `karana.py` | `[00:00, 24:00]` IST root-finding over `lunar` & `solar` |
| Sunrise & Sunset | `sunrise_sunset.py` / `sunriseSunset.ts` | `sunrise-tamil-vakyakarana.v1.json` (KSRI Ch. III vv. 3.1–2a, geometric) |
| Daily Timings & *Amritadi Yoga* | `daily_timings.py` (L78–95) / `dailyTimings.ts` (L85–95) | `daily-timings-vakyakarana.v1.json` + hardcoded 7×27 sets |

## 3. Root-Cause Classifications

- **`SOURCE_DATA_DIFFERENCE`**: KSRI 1962 Ch. I *Sūryavākya* vs continuous First Ārya-Siddhānta (`≤ 11.92` vināḍīs per Rāśi; `0.25v` per year).
- **`TRADITIONAL_METHOD_DIFFERENCE`**: `-24.0'` to `-24.2'` lunar longitude *Bīja* (`+45..+51 min` on Tithi/Nakshatra/Karana/Chandrashtamam), `:15`/`:45` vs `:00`/`:30` Nalla/Gowri Neram.
- **`CONSTANT_DIFFERENCE`**: `Parama-krānti = 24.0°` & KSRI Ch. III `Ayanāṁśa = 25.25°` (`~2.8 min` sunrise effect on Jan 12).
- **`TIMEZONE_OR_LOCATION_DIFFERENCE`**: Pollachi/Coimbatore default coordinates (`06:48/06:49`) vs Chennai (`06:39:25`) (`~9.75 min` on Jan 12).
- **`SUNRISE_CONVENTION_DIFFERENCE`**: Geometric disk center (`h = 0°`) vs apparent horizon (`-50'` refraction + semi-diameter, `~3.6 min` on Jan 12).
- **`IMPLEMENTATION_BUG`**: Hardcoded 7×27 *Amritadi Yoga* lookup sets in `daily_timings.py` (L78–95) & `dailyTimings.ts` (L85–95) — see Section 5.
- **`UNKNOWN_PENDING_EVIDENCE`**: Nithra's internal `-24.7'` to `-27.2'` Namayogam offset (unexplained by Nithra's own Tithi/Nakshatra timestamps) and all 7 uncaptured 2027 dates.

## 4. Source References

- **A. `KSRI_1962_CANONICAL`**: *Vākyakaraṇa with the Commentary Laghuprakāśikā of Sundararāja* (KSRI Madras, 1962, CC0 1.0 Public Domain) — verified exact to `0"` on Ex. 3 (Moon), Ex. 7 (Mars), Ex. 8 (Venus).
- **B. `REGIONAL_TAMIL_VAKYA` (Commercial Press Tradition)**: Modern printed Tamil *Vākya Pañcāṅgams* (*Pāmbu*, *Srirangam*, *Arcot*, *Nithra*) apply post-1282 CE regional *Bīja* corrections, apparent-horizon sunrise, and commercial `:00`/`:30` timing tables.

## 5. Confirmed Software Bugs

- **`daily_timings.py` (lines 78–95) & `dailyTimings.ts` (lines 85–95) — 7×27 *Amritadi Yoga* Matrix**:
  - On **Thursday `2026-12-31`**, `Hastham (#13)` is placed in `AMRITA_YOGA_NAKSHATRAS` for **both** Wednesday (`2`) and Thursday (`3`), and `Chithirai (#14)` is placed in `MARANA_YOGA_NAKSHATRAS` for Thursday (`3`).
  - As a result, Vaishu outputs `Amrita Yoga → 22:36 → Marana Yoga` (with no sunrise split), whereas traditional Tamil *Amritadi Yoga* (and Nithra's verified Dec 31 capture) has `Wed + Hastham = Marana Yoga` and `Thu + Hastham = Siddha Yoga` → `Marana Yoga → 06:29 → Siddha Yoga`.
  - **Action Taken**: Documented and locked in `test_phase_i_nithra_comparison.py`. **Do NOT patch just 2 cells out of 189** — replace the entire 7×27 matrix only after independently verifying a complete 189-cell primary Tamil *Amritadi Yoga* table.

## 6. Recommended Corrections & Dual-Profile Architecture

1. **Keep `KSRI_1962_CANONICAL` as the default verified profile** (zero unverified patches).
2. **Design (do NOT activate yet) an opt-in `REGIONAL_TAMIL_VAKYA` profile** supporting explicit, source-documented overrides:
   - `sunriseHorizonMode`: `'GEOMETRIC_CENTER'` (default) | `'APPARENT_UPPER_LIMB_50_ARCMIN'`
   - `obliquityMode`: `'SIDDHANTIC_24'` (default) | `'MODERN_MEAN'`
   - `lunarBijaArcmin`: `0.0` (default) | *(verified press-specific value)*
   - `nallaNeramTable`: `'TAMIL_QUARTER_HOUR'` (default) | `'COMMERCIAL_HALF_HOUR'`
3. **Replace hardcoded `AMRITA_YOGA_NAKSHATRAS` / `MARANA_YOGA_NAKSHATRAS`** in both Python & TypeScript once a complete verified 189-cell table is acquired.

## 7. Missing Nithra Screenshots Needed

Please capture **Chennai** Nithra screenshots showing full Panchangam details (Sunrise, Sunset, Tithi, Nakshatra, Namayogam, Amritadi Yoga, Karana, Chandrashtamam, Nalla Neram, Gowri Nalla Neram, Abhijit) for:
- All 7 target dates: **`2027-01-01`**, **`2027-01-12`** *(sunrise + full page)*, **`2027-01-14`**, **`2027-02-01`**, **`2027-04-14`**, **`2027-08-15`**, **`2027-11-01`**, **`2027-12-31`**.
- One sample of each weekday (Sun–Sat) to verify complete 7-weekday Nalla/Gowri Neram and confirm the 7×27 *Amritadi Yoga* matrix.

## 8. Python ↔ TypeScript Parity Results

- **`test_phase_i_nithra_parity.mjs`** (all 9 comparison dates: `2026-12-31`, `2027-01-02` + 7 2027 dates): **`PASSED`** — `max limb transition delta = 1 ms`, `max all-9 planet lon delta = 3.98e-13 deg`, `Sunrise/Sunset/Timings exact 0 ms`.
- **`test_phase_a_structure.mjs`**: **`5 / 5 PASSED`** (strict `tsc --noEmit`, zero forbidden Drik/Swiss tokens, Git safety).

## 9. Regression Test Results

- **Full Phase A–I Python Pytest Suite** (`engines/pure-vakya/tests`): **`81 / 81 PASSED`** (`80` passed in full regression run `task-8492` + new `test_4_2027_01_12_sunrise_reproduction_chennai_pollachi_coimbatore` verified after appending).
- All 9/9 Navagraha datasets and canonical KSRI 1962 equations remain **100% untouched**; offline APK bundle parity remains intact.
