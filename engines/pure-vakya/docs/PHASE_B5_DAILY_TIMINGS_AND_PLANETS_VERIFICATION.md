# Phase B5 — Daily Timings & Pure Vakya Nine-Planet Engine Verification Report

> **Components Verified & Implemented (Python + TypeScript):**
> - **Component 12 (Traditional Tamil Daily Timings Engine — [daily_timings.py](file:///d:/Mithra%20calender/engines/pure-vakya/python/pure_vakya/daily_timings.py) / [dailyTimings.ts](file:///d:/Mithra%20calender/engines/pure-vakya/typescript/src/dailyTimings.ts)):** Backed by [daily-timings-vakyakarana.v1.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/verified/daily-timings-vakyakarana.v1.json). Implements fixed 6 AM–6 PM AND Sunrise/Sunset-scaled Rahu Kalam, Yamagandam (Day & Night), Kuligai, Nalla Neram, Gowri Nalla Neram, complete 16-slot Gowri Panchangam (8 Day + 8 Night), 15-Muhurta Abhijit Muhurtham (omitted Wed) & Durmuhurtham, Sunrise-split Amritadi Yoga, Nethiram, Jeevan, Soolam/Parigaram, and Nokku Naal.
> - **Component 9 (Nine-Planet Vakya Engine — [planets.py](file:///d:/Mithra%20calender/engines/pure-vakya/python/pure_vakya/planets.py) / [planets.ts](file:///d:/Mithra%20calender/engines/pure-vakya/typescript/src/planets.ts)):** Backed by [planets-vakyakarana-nodes.v1.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/verified/planets-vakyakarana-nodes.v1.json). Sun (`SU`), Rahu (`RA`), and Ketu (`KE`) are **`VERIFIED` & operational**; Moon (`MO`) and the 5 star planets (`MA, ME, JU, VE, SA`) remain strictly gated behind `PendingVerificationError` until primary tables are verified (zero fabrication).

---

## 1. Verified *Vākyakaraṇa* Ch. 1 Rahu & Ketu Algorithm (Zero Curve-Fitting)

| Parameter | Verified Value | Primary Source | Independent Proof |
|---|---|---|---|
| **Rahu *Śodhya* (`RAHU_SHODHYADINA`)** | **`1,600,066`** Kali days | *Vākyakaraṇa* Ch. 1 (*Rāhu-ānayana*); K. Chandra Hari, *IJHS* Vol. 36 (INSA, 2001) | Zero Dhruva (Mean Rahu = `0°` at Kali day `1,600,066`). |
| **Base Cycle & *Rāśi* Divisor** | **`6,792` days** (`12 × 566` days/*Rāśi*) | *Vākyakaraṇa* Ch. 1; INSA *IJHS* 2001 | Exact `12 × 566 = 6,792`. |
| **Day Correction Ratio** | `K_corr = K − (9·K) / 169,809` | *Vākyakaraṇa* Ch. 1; INSA *IJHS* 2001 | Exact algebraic identity: `6792 × 169809 / 169800 == 6,792.36 days` (`-0.05300072°/day` = `-3' 10.80"/day`). |
| **Empirical Tamil Vakya Transit Proof** | **2025-04-26** (`Meena → Kumbha`, `330.00°`) & **2026-11-13** (`Kumbha → Makara`, `300.00°`) | Thirunageswaram & Keezhaperumpallam Tamil Nadu Vakya Rahu Peyarchi dates | Zero-fitted 1282 CE formula reproduces BOTH 2025 and 2026 Tamil Vakya Rahu transits to the exact calendar day (`< 1e-9°` solver precision). |
| **Ketu (`KE`)** | `(Rahu + 180°) mod 360°` | *Āryabhaṭīya*; *Vākyakaraṇa* Ch. 1 | Exact 180° opposite descending node. |

---

## 2. Verified Traditional Daily Timings Coverage
1. **Rahu Kalam, Yamagandam (Day & Night), Kuligai:** Exposed in BOTH traditional fixed 6 AM–6 PM Tamil almanac `:00/:30` format (exact match to verified Nithra Thu `2026-12-31` & Sat `2027-01-02` captures) AND exact Sunrise/Sunset-scaled 1/8th daytime/nighttime intervals using Phase B4 local Vakya Sunrise, Sunset, and next-day Sunrise.
2. **Nalla Neram & Gowri Nalla Neram:** Full 7-weekday Tamil almanac morning & evening table.
3. **Complete 16-Slot Gowri Panchangam:** 8 daytime slots dividing `[Sunrise, Sunset]` and 8 nighttime slots dividing `[Sunset, NextSunrise]` across all 8 classical Tamil states (`Uthi`, `Amirdha`, `Rogam`, `Laabam`, `Dhanam`, `Sugam`, `Soram`, `Visham` — 5 auspicious, 3 inauspicious).
4. **15-Muhurta Daytime System:**
   - **Abhijit Muhurtham:** 8th daytime Muhurta (`[7/15, 8/15]` of `[Sunrise, Sunset]`), omitted (`None`) on Wednesday per classical Muhurta Shastra.
   - **Durmuhurtham:** Classical 7-weekday daytime Muhurta slots (`Sun: 14`, `Mon: 9 & 12`, `Tue: 4`, `Wed: 8`, `Thu: 6 & 12`, `Fri: 4 & 12`, `Sat: 1 & 2` — matching Saturday `2027-01-02` sunrise double-muhurta window).
5. **Auxiliary Tamil Almanac Indicators:** Sunrise-split Amritadi Yoga (`previous weekday` before local Sunrise, `current weekday` from Sunrise onward, splitting again on intra-day Nakshatra transitions), Nethiram, Jeevan, Soolam/Parigaram, and Nokku Naal.

---

## 3. Remaining External Primary Source Dependencies (Strictly Gated — Zero Fabrication)
1. **248 Vararuci *Chandravākyas* ([chandravakya-248.pending.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/pending/chandravakya-248.pending.json)):** Unlocks live production `MO` (Moon) and live Tithi, Nakshatra, Yoga, and Karana transition calculations. Required primary source: *Vākyakaraṇa* (KSRI Madras, 1962, Ch. 1 / Appendices I–II) or *Candravākyas of Vararuci* (C. Kunhan Raja, Adyar Library Series No. 63, Madras, 1948).
2. **2,075 Appendix III *Grahavākyas* ([grahavakya-nine-planets.pending.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/pending/grahavakya-nine-planets.pending.json)):** Unlocks live production `MA` (570), `ME` (528), `JU` (231), `VE` (195), and `SA` (551) via the implemented `GrahavakyaTable` validator & synodic interpolator. Required primary source: *Vākyakaraṇa* (KSRI Madras, 1962, Appendix III, pp. 135–249).
3. **Verbatim KSRI 1962 Sanskrit *Kaṭapayādi* *Sūryavākya* Verse Text ([suryavakya.pending.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/pending/suryavakya.pending.json)):** Analytical First *Ārya-Siddhānta* solar engine is live; verbatim verse text remains tracked separately.
4. **Nakshatra *Amirtha Kalam / Varjyam* Table & Remaining 5 Chennai 2027 Nithra Captures:** `amirtha_kalam` remains explicitly `None` (uninvented); remaining 5 captures are needed for final Phase D Nithra meridian/horizon/Namayogam reconciliation.
