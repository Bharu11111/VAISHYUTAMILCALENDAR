# Vaishu Pure Vakya Panchangam Engine (`engines/pure-vakya`)

> **Current Stage:** **Phase B2 Complete — Components 2 (Ahargana) & 3 (Pure Vakya Solar Engine) Verified & Implemented in Python + TypeScript.**  
> **Data Status:** Ahargana constants ([ahargana-constants.v1.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/verified/ahargana-constants.v1.json)) and First *Ārya-Siddhānta* / *Vākyakaraṇa* Ch. 1 Solar constants ([solar-arya-vakyakarana.v1.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/verified/solar-arya-vakyakarana.v1.json)) are **`VERIFIED`**. All remaining Vakya tables (verbatim KSRI 1962 *Kaṭapayādi* *Sūryavākya* verse text, 248 *Chandravākyas*, 2,075 *Grahavākyas*, Daily Timings) remain strictly **`PENDING_VERIFICATION`**.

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
| 4 | **Traditional Lunar Engine** | `lunar.py` / `engines.ts` | `PENDING_VERIFICATION` (Awaiting 248 Vararuci Chandravakyas) |
| 5 | **Tithi Engine** | `tithi.py` / `engines.ts` | `PENDING_VERIFICATION` |
| 6 | **Nakshatra Engine** | `nakshatra.py` / `engines.ts` | `PENDING_VERIFICATION` |
| 7 | **Yoga Engine** | `yoga.py` / `engines.ts` | `PENDING_VERIFICATION` |
| 8 | **Karana Engine** | `karana.py` / `engines.ts` | `PENDING_VERIFICATION` |
| 9 | **Nine Planet Engine** | `planets.py` / `engines.ts` | `PENDING_VERIFICATION` (Awaiting 2,075 Grahavakyas & Rahu) |
| 10 | **Traditional Sunrise & Sunset Engine** | `sunrise_sunset.py` / `engines.ts` | `PENDING_VERIFICATION` |
| 11 | **Tamil Calendar Conversion Engine** | `tamil_calendar.py` / `engines.ts` | `PENDING_VERIFICATION` |
| 12 | **Daily Timings Engine** | `daily_timings.py` / `engines.ts` | `PENDING_VERIFICATION` |
| 13 | **Validation & Testing Engine** | `validation.py` / `validation.ts` | **Phase A/B1 Active** |

## Phased Delivery Roadmap
- **Phase A (Completed, commit `4e56ef7`):** Folder structure, 13 module interfaces, JSON data schemas, `PENDING_VERIFICATION` manifests, technical documentation, and structural tests.
- **Phase B1 (Completed, commit `fca3d7d`):** Verified Ahargana, Julian/Gregorian conversion, *Vākyakaraṇa* `1600984 / 12372 / 3031 / 248` *Khaṇḍa* reduction, and *Deśāntara* in Python & TypeScript with cross-platform parity tests. See [PHASE_B1_AHARGANA_VERIFICATION.md](file:///d:/Mithra%20calender/engines/pure-vakya/docs/PHASE_B1_AHARGANA_VERIFICATION.md).
- **Phase B2 (Completed):** Verified First *Ārya-Siddhānta* / *Vākyakaraṇa* Ch. 1 Solar Engine (`365d 15n 31v 15p`, 78° apogee, 13.5° epicycle, *Mandaphala*, *Bhujāntara*, 12 *Rāśi* solar durations, exact *Sankrānti* solver) in Python & TypeScript with cross-platform parity tests. See [PHASE_B2_SOLAR_VERIFICATION.md](file:///d:/Mithra%20calender/engines/pure-vakya/docs/PHASE_B2_SOLAR_VERIFICATION.md).
- **Phase B3+ (Awaiting Verified Source Tables):** Lunar (248 *Chandravākyas*), Five Limbs, Nine Planets (2,075 *Grahavākyas*), Sunrise/Sunset (*Carāntara*), Tamil Calendar, and Daily Timings.
- **Phase C–E:** Cross-platform full-year parity, printed Vakya + Nithra validation, and production integration only after full Phase D sign-off.
