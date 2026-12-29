# Phase B1 — Verified Ahargana & Epoch Conversion Source Documentation

> **Component 2 Status:** **`VERIFIED` & IMPLEMENTED** in Python ([ahargana.py](file:///d:/Mithra%20calender/engines/pure-vakya/python/pure_vakya/ahargana.py)) and TypeScript ([ahargana.ts](file:///d:/Mithra%20calender/engines/pure-vakya/typescript/src/ahargana.ts)), backed by [ahargana-constants.v1.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/verified/ahargana-constants.v1.json).  
> **All Other Vakya Data Tables (248 Chandravakyas, Suryavakya, Grahavakyas, Daily Timings):** Remain strictly **`PENDING_VERIFICATION`**.

---

## 1. Verified Constants & Primary Source Table

| Constant / Rule | Verified Value | Units | Primary Source Title & Edition | Chapter / Page Reference | Mathematical Verification / Derivation | Status |
|---|---|---|---|---|---|---|
| **Kali Yuga Epoch Civil Date** | **Friday, 18 Feb 3102 BCE** *(Proleptic Julian `-3101-02-18`)* | Civil Date (Julian) | *The Indian Calendar* — Robert Sewell & S. B. Dikshit, Swan Sonnenschein, London, **1896** *(Public Domain)*; *Āryabhaṭīya* (499 CE) | Part I, Table I & Kali Epoch chronological notes | Proleptic Julian `JDN(-3101, 2, 18) = 588,466`; `588,466 mod 7 = 4` → **Friday**. | **`VERIFIED`** |
| **Kali Epoch Julian Day Number (`KALI_EPOCH_JDN`)** | **`588,466`** | Integer JDN (at 12:00 UT) | *The Indian Calendar* (Sewell & Dikshit, **1896**) | Part I (end of 588,465th day / beginning of 588,466th day of Julian Period) | `Ahargaṇa_int(Y, M, D) = JDN(Y, M, D) − 588,466` (0 on 18 Feb 3102 BCE; 1,600,984 on 22 May 1282 CE). | **`VERIFIED`** |
| **Ardharātrika Midnight Epoch (`KALI_EPOCH_JD_LMT_MIDNIGHT`)** | **`588,465.50`** | Julian Day (LMT at Prime Meridian) | *Āryabhaṭīya* (*Ardharātrika*); Sewell & Dikshit (**1896**) | Part I, midnight vs. sunrise epoch convention | Julian Day begins at 12:00 noon, so `00:00 LMT` is `588,466 − 0.5 = 588,465.50`. | **`VERIFIED`** |
| **Audāyika Mean Sunrise Epoch (`KALI_EPOCH_JD_LMT_SUNRISE`)** | **`588,465.75`** | Julian Day (LMT at Prime Meridian) | *Vākyakaraṇa* Ch. 1 (*Audāyika* default); KSRI Madras, **1962** | Chapter 1; Sewell & Dikshit (1896) Part I | Mean sunrise (`06:00 LMT`) is `0.25 day` after `00:00 LMT`: `588,465.50 + 0.25 = 588,465.75`. In UTC: `588,465.75 − λ_ref / 360`. | **`VERIFIED`** |
| ***Vākyakaraṇa Śodhya / Kalikhaṇḍa* (`VAKYAKARANA_SHODHYADINA`)** | **`1,600,984`** *(Kaṭapayādi: `vededdhajñānatuṣṭaḥ`)* | Civil Days | *Vākyakaraṇa* (ed. T. S. Kuppanna Sastry & K. V. Sarma, KSRI Madras, **1962**); K. Chandra Hari, *IJHS* Vol. 36 (3–4), **2001** | Chapter 1 (*Candra-ānayana*); IJHS pp. 127–149 | Kaṭapayādi digits `(4,8,9,0,0,6,1)` reversed = `1,600,984`. `588,466 + 1,600,984 = JDN 2,189,450` = **Friday, 22 May 1282 CE (Julian)** (`1,600,984 mod 7 == 0`). | **`VERIFIED`** |
| **Khaṇḍa Divisors (`12372 / 3031 / 248`)** | **`12,372`**, **`3,031`**, **`248`** | Civil Days | *Vākyakaraṇa* Ch. 1 (KSRI Madras, **1962**); K. Chandra Hari (*IJHS* **2001**) | Chapter 1; IJHS pp. 127–149 | Exact anomalistic multiples: `12,372 / 449 = 27.55457d`, `3,031 / 110 = 27.55455d`, `248 / 9 = 27.55556d`. Euclidean identity: `k = 12372·Q1 + 3031·Q2 + 248·Q3 + r3`, `0 ≤ r3 ≤ 247`. | **`VERIFIED`** |
| **Mean Solar *Deśāntara* Rate (`DESANTARA_MIN_PER_DEG`)** | **`4.0`** (`1/6` *nāḻigai*/deg) | Minutes / Degree Longitude | *Vākyakaraṇa* Ch. 1 (*Deśāntara-saṁskāra*) + universal spherical rotation | Chapter 1 | `1,440 min / 360° = 4.0 min/deg`; `60 nāḻigai / 360° = 1/6 nāḻigai/deg`. Positive East of reference meridian. | **`VERIFIED`** |
| **Standard Geodetic Meridians** | Ujjain **`75°46'E`** (`75.766667°`); IST **`82°30'E`** (`82.5°`); Kanchipuram **`79°45'E`** (`79.75°`) | Degrees East | *Indian Astronomical Ephemeris / Rashtriya Panchang* (Govt. of India); KSRI **1962** Intro | Standard Indian meridian definitions | Provided as explicit injectable configuration (`reference_meridian_deg`); zero hidden magic offsets. | **`VERIFIED`** |

---

## 2. Counting Convention & Edge-Case Rules (Verified)
1. **Calendar Conversion:** Pure integer Fliegel–Van Flandern algorithms for both Proleptic Gregorian and Proleptic Julian calendars, plus `historical_to_jdn()` enforcing Julian through **Thursday 1582-10-04 (`JDN 2,299,160`)**, Gregorian from **Friday 1582-10-15 (`JDN 2,299,161`)**, and rejecting non-existent gap dates `1582-10-05..14`.
2. **Weekday Invariant:** `weekday_index = JDN mod 7` (`0 = Mon, …, 4 = Fri, 5 = Sat, 6 = Sun`), independently verifying Friday on `3102 BCE Feb 18` (`JDN 588,466`) and Friday on `1282 CE May 22` (`JDN 2,189,450`).
3. **Vararuci *Candravākya* Cycle Boundary (`r3 == 0`):**
   - Euclidean floor division ensures `0 ≤ r3 ≤ 247` even for dates prior to `1282-05-22`.
   - `r3 = 0` denotes an exact 248-day cycle boundary (`0` elapsed days into the new cycle, e.g. `1282-05-22` where `k = 0, Q1 = Q2 = Q3 = r3 = 0` and Moon is at *Dhruva* without adding `V[248]`).
   - `r3 ∈ [1..247]` indexes Vararuci *Candravākya* entries `#1..#247`, while entry `#248` (*Bhavet sukham*) provides the cycle arc multiplied by `Q3`.

---

## 3. Explicitly Remaining `PENDING_VERIFICATION` (NOT Assumed in Phase B1)
- **Nithra Proprietary Baseline Meridian (`nithraProprietaryMeridianLonDeg`):** Remains `null` (`PENDING_VERIFICATION`) until 5 remaining Jan–Mar 2027 Nithra Chennai captures are analyzed.
- ***Vākyakaraṇa* *Dhruva* & `Q1 / Q2 / Q3` Angular Arcs + 248 Vararuci *Candravākyas*:** Remain `PENDING_VERIFICATION` in [chandravakya-248.pending.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/pending/chandravakya-248.pending.json).
- **Ch. 1 *Sūryavākya* (12 *Saura-māsa* durations, *Manda*, *Bhujāntara*):** Remains `PENDING_VERIFICATION` in [suryavakya.pending.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/pending/suryavakya.pending.json).
- **Appendix III 2,075 *Grahavākyas* & Ch. 1 *Rāhu* Rate:** Remains `PENDING_VERIFICATION` in [grahavakya-nine-planets.pending.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/pending/grahavakya-nine-planets.pending.json).
