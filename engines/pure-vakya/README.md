# Vaishu Pure Vakya Panchangam Engine (`engines/pure-vakya`)

> **Current Stage:** **Phase A — Architecture, Interfaces, Schemas, Documentation & Structural Tests ONLY.**  
> **Status:** All traditional Vakya numerical tables are explicitly marked `PENDING_VERIFICATION`. Zero astronomical formulas or synthetic table values have been implemented yet.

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

## 13 Modular Architecture Components
1. **Vakya Data Core** (`data_core.py` / `dataCore.ts`)
2. **Ahargana and Epoch Conversion** (`ahargana.py` / `engines.ts`)
3. **Traditional Solar Calculation Engine** (`solar.py` / `engines.ts`)
4. **Traditional Lunar Calculation Engine** (`lunar.py` / `engines.ts`)
5. **Tithi Calculation Engine** (`tithi.py` / `engines.ts`)
6. **Nakshatra Calculation Engine** (`nakshatra.py` / `engines.ts`)
7. **Yoga Calculation Engine** (`yoga.py` / `engines.ts`)
8. **Karana Calculation Engine** (`karana.py` / `engines.ts`)
9. **Nine Planet Calculation Engine** (`planets.py` / `engines.ts`)
10. **Traditional Sunrise and Sunset Engine** (`sunrise_sunset.py` / `engines.ts`)
11. **Tamil Calendar Conversion Engine** (`tamil_calendar.py` / `engines.ts`)
12. **Daily Timings Engine** (`daily_timings.py` / `engines.ts`)
13. **Validation and Testing Engine** (`validation.py` / `validation.ts`)

## Phased Delivery Roadmap
- **Phase A (Current):** Folder structure, 13 module interfaces, JSON data schemas, `PENDING_VERIFICATION` manifests, technical documentation, and structural tests.
- **Phase B (Awaiting Approval & Verified Tables):** Ingest checksum-verified traditional tables and implement pure *Vākyakaraṇa* mathematical algorithms.
- **Phase C:** Complete mirrored Python & TypeScript implementations + cross-language parity test fixtures (`< 1 sec` agreement).
- **Phase D:** Validate against printed Tamil Vakya Panchangams (Pambu / Srirangam) and verified Nithra Tamil Calendar Chennai benchmarks.
- **Phase E:** Integrate into `services/api`, PostgreSQL, `apps/user-web`, `apps/admin-web`, and Capacitor Android only after full Phase D sign-off.
