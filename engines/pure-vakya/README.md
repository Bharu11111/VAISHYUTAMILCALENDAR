# Vaishu Pure Vakya Panchangam Engine (`engines/pure-vakya`)

> **Current Stage:** **Phase B5 Complete — All 13 Pure Vakya Architectural Components Implemented in Python + TypeScript (Strict Primary-Table Gates Active).**  
> **Data Status:** Ahargana ([ahargana-constants.v1.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/verified/ahargana-constants.v1.json)), Solar ([solar-arya-vakyakarana.v1.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/verified/solar-arya-vakyakarana.v1.json)), Lunar *Dhruva* / `Q1–Q3` ([lunar-vakyakarana-dhruva.v1.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/verified/lunar-vakyakarana-dhruva.v1.json)), Sunrise & Tamil Calendar ([sunrise-tamil-vakyakarana.v1.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/verified/sunrise-tamil-vakyakarana.v1.json)), Daily Timings ([daily-timings-vakyakarana.v1.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/verified/daily-timings-vakyakarana.v1.json)), and Rahu/Ketu Nodes ([planets-vakyakarana-nodes.v1.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/verified/planets-vakyakarana-nodes.v1.json)) are **`VERIFIED`**. All 4 unverified primary manuscript tables (248 Vararuci *Chandravākyas*, verbatim KSRI 1962 *Sūryavākyas*, 2,075 *Grahavākyas*, Phase A daily-timings archive) remain strictly **`PENDING_VERIFICATION`** behind `PendingVerificationError`.

## Purpose
This standalone module houses Vaishu Tamil Calendar's independent **Traditional Tamil Vakya Panchangam Calculation Engine**, designed for commercial use across the website (`apps/user-web`), Admin Panel (`apps/admin-web`), Backend API (`services/api`), Astrology Service (`services/astrology-engine`), and Capacitor Android App (`apps/mobile`).

## Non-Negotiable Engineering Rules
1. **Pure Traditional Vakya Mathematics Only:** No Drik Ganita, no Swiss Ephemeris (`swisseph`), no Lahiri modern ephemeris substitutions, and no hybrid Drik+Vakya mixing.
2. **Zero Invented or Approximated Tables:** Never fabricate the 248 Vararuci *Chandravākyas*, Ch. 1 *Sūryavākyas*, or Appendix III 2,075 *Grahavākyas*. Every unverified data dependency raises `PendingVerificationError`.
3. **Mandatory Provenance on Every Table & Entry:** Every data table and every transcribed entry must retain:
   - `sourceReference` (original treatise / publication)
   - `edition` (exact edition & publisher)
   - `pageNumber` (exact page / appendix / verse reference)
   - `verificationStatus` (`PENDING_VERIFICATION` | `TRANSCRIBED_UNVERIFIED` | `CHECKSUM_VERIFIED` | `INDEPENDENTLY_CONFIRMED`)
   - `independentTranscriptionConfirmation` (dual-person transcription & mathematical checksum proof)
4. **Identical Cross-Platform Outputs:** Python (`python/pure_vakya`) and TypeScript (`typescript/src`) share the exact same immutable JSON tables and deterministic pure-arithmetic specification.

## 13 Modular Architecture Components & Verification Status
| # | Component | Python / TypeScript | Status |
|---|---|---|---|
| 1 | **Vakya Data Core** | `data_core.py` / `dataCore.ts` | **Phase A Active (Gatekeeper)** |
| 2 | **Ahargana & Epoch Conversion** | `ahargana.py` / `ahargana.ts` | **`VERIFIED` (Phase B1 Complete — Py ↔ TS Parity Passed)** |
| 3 | **Traditional Solar Engine** | `solar.py` / `solar.ts` | **`VERIFIED` (Phase B2 Complete — Py ↔ TS Parity Passed; verbatim KSRI 1962 verse text `PENDING_VERIFICATION`)** |
| 4 | **Traditional Lunar Engine** | `lunar.py` / `lunar.ts` | **`PHASE B3 IMPLEMENTED` (*Dhruva* & `Q1–Q3` `VERIFIED`; 248 Vararuci table `PENDING_VERIFICATION` & gated)** |
| 5 | **Tithi Engine** | `tithi.py` / `limbs.ts` | **`PHASE B3 IMPLEMENTED` (Py ↔ TS Parity Passed; gated on verified 248 table)** |
| 6 | **Nakshatra Engine** | `nakshatra.py` / `limbs.ts` | **`PHASE B3 IMPLEMENTED` (incl. 17th-star Chandrashtamam; gated on verified 248 table)** |
| 7 | **Yoga Engine** | `yoga.py` / `limbs.ts` | **`PHASE B3 IMPLEMENTED` (Py ↔ TS Parity Passed; gated on verified 248 table)** |
| 8 | **Karana Engine** | `karana.py` / `limbs.ts` | **`PHASE B3 IMPLEMENTED` (60-slot full civil-day scan; gated on verified 248 table)** |
| 9 | **Nine Planet Engine** | `planets.py` / `planets.ts` | **`PHASE B5 IMPLEMENTED` (`SU`, `RA`, `KE` `VERIFIED`; `MO` & 5 star planets gated on 248 + 2,075 primary tables)** |
| 10 | **Traditional Sunrise & Sunset Engine** | `sunrise_sunset.py` / `sunriseSunset.ts` | **`VERIFIED` (Phase B4 Complete — Palabhā, Carāntara, Udayāntara, Deśāntara; Py ↔ TS Parity 0 ms)** |
| 11 | **Tamil Calendar Conversion Engine** | `tamil_calendar.py` / `tamilCalendar.ts` | **`VERIFIED` (Phase B4 Complete — Sunset Sankranti Rule & 60-yr Samvatsara; Py ↔ TS Parity Passed)** |
| 12 | **Daily Timings Engine** | `daily_timings.py` / `dailyTimings.ts` | **`VERIFIED` (Phase B5 Complete — Rahu/Yama/Kuligai, Nalla/Gowri, 16-slot Gowri, Abhijit/Durmuhurtham, Amritadi; Py ↔ TS Parity 0 ms)** |
| 13 | **Validation & Testing Engine** | `validation.py` / `validation.ts` | **Phase A/B1 Active** |

## Phased Delivery Roadmap
- **Phase A (Completed, commit `4e56ef7`):** Folder structure, 13 module interfaces, JSON data schemas, `PENDING_VERIFICATION` manifests, technical documentation, and structural tests.
- **Phase B1 (Completed, commit `fca3d7d`):** Verified Ahargana, Julian/Gregorian conversion, *Vākyakaraṇa* `1600984 / 12372 / 3031 / 248` *Khaṇḍa* reduction, and *Deśāntara* in Python & TypeScript with cross-platform parity tests. See [PHASE_B1_AHARGANA_VERIFICATION.md](file:///d:/Mithra%20calender/engines/pure-vakya/docs/PHASE_B1_AHARGANA_VERIFICATION.md).
- **Phase B2 (Completed, commit `90d6d73`):** Verified First *Ārya-Siddhānta* / *Vākyakaraṇa* Ch. 1 Solar Engine (`365d 15n 31v 15p`, 78° apogee, 13.5° epicycle, *Mandaphala*, *Bhujāntara*, 12 *Rāśi* solar durations, exact *Sankrānti* solver) in Python & TypeScript with cross-platform parity tests. See [PHASE_B2_SOLAR_VERIFICATION.md](file:///d:/Mithra%20calender/engines/pure-vakya/docs/PHASE_B2_SOLAR_VERIFICATION.md).
- **Phase B3 (Completed, commit `21f1b66`):** Verified *Vākyakaraṇa* Ch. 1 Moon *Dhruva* (`212° 00' 07"`) & `Q1/Q2/Q3` cyclic arcs (`297° 48' 10"`, `337° 31' 01"`, `27° 44' 06"`), canonical *Kaṭapayādi* decoder, 248-entry table validator, 3-point quadratic lunar interpolator, and full civil-day Tithi / Nakshatra / Chandrashtamam / Namayogam / Karana engines in Python & TypeScript (strictly gated on primary verification of all 248 Vararuci *Chandravākyas*). See [PHASE_B3_LUNAR_VERIFICATION.md](file:///d:/Mithra%20calender/engines/pure-vakya/docs/PHASE_B3_LUNAR_VERIFICATION.md).
- **Phase B4 (Completed, commit `593e87b`):** Verified traditional *Palabhā*, *Carakhaṇḍa*, *Carāntara*, *Vākyakaraṇa* Ch. 3 *Ayanāṁśa*, *Udayāntara*, *Deśāntara* Sunrise/Sunset engine, and Tamil Sunset *Sankrānti* Calendar (with 60-year *Prabhava* cycle) across Python & TypeScript with 48-case Tamil Nadu parity tests. See [PHASE_B4_SUNRISE_TAMIL_CALENDAR_VERIFICATION.md](file:///d:/Mithra%20calender/engines/pure-vakya/docs/PHASE_B4_SUNRISE_TAMIL_CALENDAR_VERIFICATION.md).
- **Phase B5 (Completed):** Verified Traditional Daily Timings (fixed + Sunrise/Sunset-scaled Rahu/Yamagandam/Kuligai, Nalla Neram, Gowri Nalla Neram, 16-slot Gowri Panchangam, 15-Muhurta Abhijit & Durmuhurtham, Sunrise-split Amritadi Yoga, Nethiram, Jeevan, Soolam/Parigaram, Nokku Naal) and Nine-Planet Vakya Engine (`SU`, `RA`, `KE` verified via exact *Vākyakaraṇa* Ch. 1 `1,600,066 / 6,792 / 9K/169,809` matching 2025 & 2026 Tamil Vakya Rahu Peyarchi; `MO` & 5 star planets strictly gated behind `PendingVerificationError`). See [PHASE_B5_DAILY_TIMINGS_AND_PLANETS_VERIFICATION.md](file:///d:/Mithra%20calender/engines/pure-vakya/docs/PHASE_B5_DAILY_TIMINGS_AND_PLANETS_VERIFICATION.md).
- **Next (Primary Table Transcription → Phase C–E):** Dual-transcribe 248 Vararuci *Chandravākyas* & 2,075 KSRI 1962 Appendix III *Grahavākyas* to unlock full 9-planet & daily limb bundle, then validate against printed Tamil Vakya almanacs & Nithra before integration.
- **Phase C–E:** Cross-platform full-year parity, printed Vakya + Nithra validation, and production integration only after full Phase D sign-off.
