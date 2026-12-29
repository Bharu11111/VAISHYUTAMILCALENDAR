# Phase B4 — Verified Traditional Vakya Sunrise, Sunset & Tamil Calendar Documentation

> **Components Verified & Implemented (Python + TypeScript):**
> - **Component 10 (Sunrise & Sunset Engine — [sunrise_sunset.py](file:///d:/Mithra%20calender/engines/pure-vakya/python/pure_vakya/sunrise_sunset.py) / [sunriseSunset.ts](file:///d:/Mithra%20calender/engines/pure-vakya/typescript/src/sunriseSunset.ts)):** Pure traditional *Palabhā*, *Carakhaṇḍa*, *Carāntara*, *Vākyakaraṇa* Ch. 3 *Ayanāṁśa*, *Udayāntara*, *Bhujāntara*, and *Deśāntara* geometric Sunrise & Sunset, backed by [sunrise-tamil-vakyakarana.v1.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/verified/sunrise-tamil-vakyakarana.v1.json).
> - **Component 11 (Tamil Calendar Engine — [tamil_calendar.py](file:///d:/Mithra%20calender/engines/pure-vakya/python/pure_vakya/tamil_calendar.py) / [tamilCalendar.ts](file:///d:/Mithra%20calender/engines/pure-vakya/typescript/src/tamilCalendar.ts)):** Verified Tamil *Astamaya* (Sunset *Sankrānti*) Rule and canonical 60-year *Prabhava* Samvatsara cycle using Phase B2 exact Vakya *Sankrāntis* + Phase B4 local Vakya Sunset.
> - **Unverified Dependencies Kept Strictly Gated:** The complete 248-entry Vararuci *Chandravākya* table ([chandravakya-248.pending.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/pending/chandravakya-248.pending.json)), 2,075 *Grahavākyas*, and Daily Timings remain strictly behind `PendingVerificationError`.

---

## 1. Verified Primary Constants & Formulas

| Constant / Rule | Verified Value / Formula | Primary Source Title & Edition | Chapter / Page Reference | Verification | Status |
|---|---|---|---|---|---|
| **Gnomon Height (*Śaṅku*)** | **`12.0` *aṅgulas*** | *Āryabhaṭīya*; *Sūrya Siddhānta*; *Vākyakaraṇa* Ch. 3 | Universal *Tripraśna* standard | `Palabhā = 12 × tan(φ)` (`Chennai = 2.7885`, `Pollachi = 2.2587`, `Madurai = 2.0998`) | **`VERIFIED`** |
| ***Parama-krānti* (Obliquity)** | **`24.0°`** | *Āryabhaṭīya Gītikāpāda* v. 8; *Sūrya Siddhānta*; *Vākyakaraṇa* Ch. 3 | *Gītikāpāda* v. 8 | `sin(δ) = sin(24°) · sin(λ_say)` | **`VERIFIED`** |
| ***Vākyakaraṇa* *Ayanāṁśa* (Ch. 3)** | `((K − 3600) − (K − 3600)/121) / 60` deg | *Vākyakaraṇa* Ch. 3 (KSRI Madras, 1962); INSA *IJHS* | Ch. 3, vv. 1–2a | `25.24°` in `2026–2027`, aligning winter solstice within `0.5 day` of Dec 21 | **`VERIFIED`** |
| ***Carakhaṇḍas* & *Carāntara*** | `(10, 8, 10/3) × Palabhā` *vināḻigai*; exact spherical `sin(Cara) = (Palabhā / 12) · tan(δ)` | Traditional *Tripraśna* / *Vākyakaraṇa* | *Tripraśna* (*Cara* & *Dinārdha*) | Solstice *Carakhaṇḍa* sum matches exact spherical *Carāntara* to `< 0.1 min` at Chennai | **`VERIFIED`** |
| ***Deśāntara* & Local Standard Time** | `local_meridian_offset = (λ_std − λ_obs) × 4.0` min (`≡ (λ_std − λ_ref) × 4.0 − desantara_min`) | *Vākyakaraṇa* Ch. 1 (*Deśāntara*) + IST `82.5°E` | Ch. 1 | Exact longitudinal sunrise progression across Tamil Nadu (`Chennai < Madurai < Pollachi < Coimbatore`) | **`VERIFIED`** |
| **Tamil Sunset *Sankrānti* Rule** | `t_sankranti <= t_sunset(local)` → same civil day = Day 1; `t_sankranti > t_sunset(local)` → next civil day = Day 1 | *The Indian Calendar* (Sewell & Dikshit, **1896**, Public Domain); Tamil Vakya Almanacs | Part I, Tamil Solar Month Rule | Verified across all 365 days of *Parabhava* (`2026-04-14..2027-04-13`) with both before-sunset and after-sunset transitions | **`VERIFIED`** |
| **60-Year Tamil Samvatsara Cycle** | Anchor: `Chithirai 1, 1987 = #1 Prabhava` | Canonical South Indian 60-year Jovian cycle | `2026 = #40 Parabhava`, `2027 = #41 Plavanga` | Verified across `1987..2047` boundaries | **`VERIFIED`** |

---

## 2. Verified 2026–2027 Tamil Month Transitions (Before & After Sunset)
- **After-Sunset Rollovers (Next civil day = Day 1):**
  - `Thai 2026`: Sankranti `2026-01-14 18:31:44 IST > Sunset` → `2026-01-14 = Margazhi 30`, **`2026-01-15 = Thai 1`** (*Viswavasu*).
  - `Avani 2026`: Sankranti `2026-08-17 18:38:50 IST > Sunset` → `2026-08-17 = Aadi 32`, **`2026-08-18 = Avani 1`** (*Parabhava*).
  - `Purattasi 2026`: Sankranti `2026-09-17 19:28:51 IST > Sunset` → `2026-09-17 = Avani 31`, **`2026-09-18 = Purattasi 1`** (*Parabhava*).
- **Before-Sunset Transitions (Same civil day = Day 1):**
  - `Chithirai 2026`: `2026-04-14 09:01:08 IST <= Sunset` → **`2026-04-14 = Chithirai 1`** (*Parabhava*, #40).
  - `Margazhi 2026`: `2026-12-16 16:19:22 IST <= Sunset` → **`2026-12-16 = Margazhi 1`**, `2026-12-31 = Margazhi 16`, `2027-01-02 = Margazhi 18` (exact match with Nithra).
  - `Thai 2027`: `2027-01-15 00:44:14 IST <= Sunset` → **`2027-01-15 = Thai 1`** (*Parabhava*).
  - `Chithirai 2027`: `2027-04-14 15:13:38 IST <= Sunset` → **`2027-04-14 = Chithirai 1`** (*Plavanga*, #41).

---

## 3. Explicitly Pending Verification Items
- **Nithra Apparent Horizon Convention:** Phase B4 implements pure classical geometric center-of-disk *Palabhā/Carāntara* Sunrise/Sunset (`0°` horizon, zero modern atmospheric refraction hacks). Confirmation of whether Nithra displays apparent upper-limb sunrise (`~3.5 min` earlier) vs classical geometric sunrise remains tracked as `PENDING_VERIFICATION`.
- **248 Vararuci *Chandravākyas* (Phase B3 Gate), 2,075 *Grahavākyas* (Component 9), & Daily Timings (Component 12):** Remain strictly gated behind `PendingVerificationError`.
