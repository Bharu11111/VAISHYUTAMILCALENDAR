# Phase B2 — Verified Pure Vakya Solar Calculation Engine Source Documentation

> **Component 3 Status:** **`VERIFIED` & IMPLEMENTED** in Python ([solar.py](file:///d:/Mithra%20calender/engines/pure-vakya/python/pure_vakya/solar.py)) and TypeScript ([solar.ts](file:///d:/Mithra%20calender/engines/pure-vakya/typescript/src/solar.ts)), backed by [solar-arya-vakyakarana.v1.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/verified/solar-arya-vakyakarana.v1.json).  
> **Verbatim KSRI 1962 Sanskrit *Kaṭapayādi* *Sūryavākya* Verse Table:** Explicitly kept **`PENDING_VERIFICATION`** in [suryavakya.pending.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/pending/suryavakya.pending.json) until physical/scan dual-transcription is completed.  
> **Components 4–12 (Lunar, Five Limbs, Nine Planets, Sunrise/Sunset, Tamil Calendar, Daily Timings):** Remain strictly **`PENDING_VERIFICATION`** behind `PendingVerificationError`.

---

## 1. Verified Solar Constants & Primary Source Table

| Constant / Formula | Verified Value | Units | Primary Source Title & Edition | Chapter / Page Reference | Mathematical Verification / Derivation | Status |
|---|---|---|---|---|---|---|
| ***Mahāyuga* Civil Days** | **`1,577,917,500`** | Civil days / *Mahāyuga* | *Āryabhaṭīya* (*Gītikāpāda*, 499 CE); First *Ārya-Siddhānta*; *Vākyakaraṇa* Ch. 1 (1282 CE); *The Indian Calendar* (Sewell & Dikshit, **1896**, Public Domain) | Sewell & Dikshit (1896) Part I, Siddhānta constants table; *Vākyakaraṇa* Ch. 1 (KSRI Madras, 1962) | Exact integer numerator for First *Ārya-Siddhānta* sidereal year. | **`VERIFIED`** |
| ***Mahāyuga* Solar Revolutions** | **`4,320,000`** | Sidereal revolutions / *Mahāyuga* | *Āryabhaṭīya* (*Gītikāpāda*, 499 CE); *Vākyakaraṇa* Ch. 1 | Sewell & Dikshit (1896) Part I | Standard *Mahāyuga* solar revolution count. | **`VERIFIED`** |
| **Sidereal Solar Year (*Saura-varṣa*)** | **`365.25868055555555...`** (`365d 15n 31v 15p` = `365d 06h 12m 30s`) | Civil days | Sewell & Dikshit (*The Indian Calendar*, **1896**); First *Ārya-Siddhānta* / *Vākyakaraṇa* Ch. 1 | Part I, Table of Siddhānta Sidereal Year Lengths (`365d 15g 31p 15vp`) | `1,577,917,500 / 4,320,000 == 365 + 15/60 + 31/3600 + 15/216000` with zero remainder (`< 1e-14`). | **`VERIFIED`** |
| **Mean Daily Solar Motion** | **`0.9856028593696665`** | Deg / civil day | Derived exactly from *Mahāyuga* ratio | `360° / 365.25868055555555...` | Exact sidereal mean Sun rate from Kali epoch (`Ahargaṇa = 0` → `0°`). | **`VERIFIED`** |
| **Solar Apogee (*Sūrya Mandocca*)** | **`78.0°`** (`2s 18° 00'`) | Sidereal degrees | *Āryabhaṭīya* (*Gītikāpāda* v. 7, 499 CE); *Vākyakaraṇa* Ch. 1 (1282 CE) | *Gītikāpāda* v. 7; KSRI Madras (1962) Ch. 1 | Fixed sidereal apogee in First *Ārya-Siddhānta* / Tamil Vakya tradition. | **`VERIFIED`** |
| **Solar *Manda* Epicycle (*Mandaparidhi*)** | **`13.5°`** (`13° 30'` = `3 × 4.5°` out of `360°`) | Degrees of circumference | *Āryabhaṭīya* (*Gītikāpāda* v. 10, 499 CE); *Vākyakaraṇa* Ch. 1 (1282 CE) | *Gītikāpāda* v. 10; KSRI Madras (1962) Ch. 1 | `r / R = 13.5 / 360 = 0.0375`; max *Mandaphala* = `arcsin(0.0375) = 2.149096°` (`2° 08' 56.7"`). | **`VERIFIED`** |
| ***Mandaphala* Equation of Centre** | `arcsin(0.0375 · sin(λ_mean − 78°))` | Degrees | First *Ārya-Siddhānta* / *Vākyakaraṇa* Ch. 1 | *Vākyakaraṇa* Ch. 1 (*Sūrya-sphuṭa*) | True Sun `λ_true = (λ_mean − Mandaphala) mod 360°`; analytical daily motion *Gati* verified to `< 1e-6°/day`. | **`VERIFIED`** |
| ***Bhujāntara* Equation of Time** | **`-4.0 × Mandaphala_deg`** min (`-10.0 × Mandaphala_deg` *vināḻigai*) | Min / deg (*vināḻigai* / deg) | *Vākyakaraṇa* Ch. 1 (*Bhujāntara-saṁskāra*) | KSRI Madras (1962) Ch. 1 | Naturally reproduces *Vākyakaraṇa* Ch. 1 Rāśi-entry *Bhujāntara* (`Vṛṣabha +16v`, `Mithuna +7v`, `Siṁha -15v`, `Kanyā -21v`). | **`VERIFIED`** |

---

## 2. Derived 12 *Rāśi* (*Saura-māsa*) Solar Month Durations
Computed directly from the verified First *Ārya-Siddhānta* / *Vākyakaraṇa* Ch. 1 parameters via 60-step pure bisection (zero external ephemeris; sum = **`365.2586805556 days`** = **`365d 15n 31v 15p`** exact):

| Rāśi # | Rāśi / Tamil Month | Tamil Name | Exact Duration (Days) | Traditional (`d n v`) | Entry *Bhujāntara* (*vināḻigai*) |
|---:|---|---|---:|---:|---:|
| 1 | Mesha / **Chithirai** | சித்திரை | `30.925077` | `30d 55n 30v` | `+21.02v` |
| 2 | Vrishabha / **Vaikasi** | வைகாசி | `31.401007` | `31d 24n 04v` | `+16.37v` *(≈ `+16v`)* |
| 3 | Mithuna / **Aani** | ஆனி | `31.607257` | `31d 36n 26v` | `+6.88v` *(≈ `+7v`)* |
| 4 | Karkata / **Aadi** | ஆடி | `31.467827` | `31d 28n 04v` | `-4.31v` |
| 5 | Simha / **Avani** | ஆவணி | `31.034824` | `31d 02n 05v` | `-14.79v` *(≈ `-15v`)* |
| 6 | Kanya / **Purattasi** | புரட்டாசி | `30.456333` | `30d 27n 23v` | `-20.66v` *(≈ `-21v`)* |
| 7 | Tula / **Aippasi** | ஐப்பசி | `29.903283` | `29d 54n 12v` | `-21.02v` |
| 8 | Vrischika / **Karthigai** | கார்த்திகை | `29.508681` | `29d 30n 31v` | `-16.37v` |
| 9 | Dhanus / **Margazhi** | மார்கழி | `29.350615` | `29d 21n 02v` | `-6.88v` |
| 10 | Makara / **Thai** | தை | `29.456614` | `29d 27n 24v` | `+4.31v` |
| 11 | Kumbha / **Maasi** | மாசி | `29.808313` | `29d 48n 30v` | `+14.79v` |
| 12 | Meena / **Panguni** | பங்குனி | `30.338850` | `30d 20n 20v` | `+20.66v` |
| — | **Total Sidereal Year** | **சௌர வருடம்** | **`365.258681`** | **`365d 15n 31v 15p`** | Sum = `0.00v` |

---

## 3. Independent Verification Against 2026–2027 Tamil Vakya Sankrantis & Nithra Captures
1. **2026–2027 Tamil Vakya Sankrantis (IST, Ujjain `75°46'E` *Audāyika*):**
   - **Makara Sankranti 2026:** `2026-01-14 18:31:44 IST` (after local sunset → **Thai 1 = Jan 15, 2026**, matching Tamil Vakya almanacs).
   - **Mesha Sankranti 2026:** `2026-04-14 09:01:08 IST` → **Chithirai 1 = Apr 14, 2026**.
   - **Makara Sankranti 2027:** `2027-01-15 00:44:14 IST` → **Thai 1 = Jan 15, 2027**.
   - **Kumbha Sankranti 2027:** `2027-02-13 11:41:41 IST` → **Maasi 1 = Feb 13, 2027**.
   - **Meena Sankranti 2027:** `2027-03-15 07:05:47 IST` → **Panguni 1 = Mar 15, 2027**.
   - **Mesha Sankranti 2027:** `2027-04-14 15:13:38 IST` → **Chithirai 1 = Apr 14, 2027**.
2. **Independent Cross-Check vs Verified Nithra Captures (Zero Empirical Tuning):**
   - `2026-12-31 18:21 IST` (Nithra Krishna Ashtami end): Implied Nithra Sun = `255.3966°`; Pure *Āryabhaṭīya / Vākyakaraṇa* Sun = **`255.415°`** (delta **`+1.10'`**).
   - `2027-01-02 18:34 IST` (Nithra Krishna Dasami end): Implied Nithra Sun = `257.4501°`; Pure *Āryabhaṭīya / Vākyakaraṇa* Sun = **`257.469°`** (delta **`+1.15'`**).
   - That tiny `~1.1'` residual is consistent with the meridian/sunrise baseline difference (`~26 min` = `~1.1'` of solar motion) that remains tracked for meridian calibration once the remaining 5 Nithra captures are collected.

---

## 4. Explicitly Remaining `PENDING_VERIFICATION` (NOT Invented in Phase B2)
- **Verbatim KSRI 1962 Sanskrit *Kaṭapayādi* *Sūryavākya* Verse Table:** Remains `PENDING_VERIFICATION` in [suryavakya.pending.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/pending/suryavakya.pending.json) (not invented).
- **248 Vararuci *Chandravākyas* & *Vākyakaraṇa* Moon *Dhruva* / `Q1 / Q2 / Q3` Arcs:** Remain `PENDING_VERIFICATION` in [chandravakya-248.pending.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/pending/chandravakya-248.pending.json) (Phase B3 target).
- **2,075 Appendix III *Grahavākyas*, *Rāhu* Rate, *Carāntara* Sunrise/Sunset, Tamil Sunset Calendar Rule, & Daily Timings:** Remain strictly `PENDING_VERIFICATION` behind `PendingVerificationError`.
