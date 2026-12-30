# Traditional Tamil Vakya Calculation Conventions

## 1. Civil-Day Window & Timezone
- **Timezone:** `Asia/Kolkata` (IST, `UTC+05:30`, fixed offset with zero DST).
- **Full Civil-Day Transition Scanning (`00:00:00 IST` – `23:59:59 IST`):**
  - Every daily limb (Tithi, Nakshatra, Yoga, Karana) MUST scan from `00:00:00 IST` through `23:59:59 IST` so pre-sunrise transitions (such as `02-01-2027` *Vanija* Karana ending at `06:23 AM` before `06:30 AM` Sunrise) are **never dropped**.
  - Simultaneously compute the **Sunrise-prevailing (*Udaya*)** Tithi & Nakshatra for monthly calendar grid labels, whole-day Nethiram, and whole-day Jeevan.

## 2. Traditional Corrections Sequence
1. **Ahargaṇa (`ah`) — `VERIFIED` (Phase B1):** Elapsed Kali Yuga civil days from Kali epoch (Friday, 18 Feb 3102 BCE Julian, `JDN = 588,466`, `Audāyika` sunrise `JD_LMT = 588,465.75` / `Ardharātrika` midnight `JD_LMT = 588,465.50`).
2. **Khaṇḍa Reduction — `VERIFIED` (Phase B1):** `k = ah - 1,600,984` (Friday, 22 May 1282 CE Julian, `JDN = 2,189,450`) -> Euclidean floor division by `12,372` (`Q1`), `3,031` (`Q2`), `248` (`Q3`), remainder `r3 in [0..247]` (`0` = exact cycle boundary; `1..247` = Vararuci 1-based sentence index).
3. **Deśāntara — `VERIFIED` Formula (Phase B1); Nithra Baseline Meridian `PENDING_VERIFICATION`:** Longitude adjustment `4.0 min/deg` (`1/6 nāḻigai/deg`) relative to configurable prime meridian (default Ujjain `75°46'E = 75.766667°E`).
4. **Bhujāntara — `VERIFIED` Formula (Phase B2):** Equation of time `-4.0 × Mandaphala_deg` minutes (`-10.0 × Mandaphala_deg` *vināḻigai*) derived from verified First *Ārya-Siddhānta* / *Vākyakaraṇa* Ch. 1 solar apogee (`78°`) and epicycle (`13.5°`).
5. **Carāntara — `VERIFIED` Geometric Formula (Phase B4):** Latitude-dependent ascensional difference via *Palabhā* (`12 tan φ`), *Vākyakaraṇa* Ch. 3 *Ayanāṁśa* `((K − 3600) − (K − 3600)/121)/60`, Siddhāntic `24°` obliquity, and *Udayāntara* for local geometric Sunrise & Sunset.

## 3. Tamil Calendar Date Conversion (Sunset Sankranti Rule)
- Compute exact **Vakya Sankranti** (when Vakya Sun enters `0°, 30°, ..., 330°`) in the observer's timezone (never hardcoded `IST` and never fixed `jd - 0.0008` approximation).
- **Tamil Sunset Rule:** If Sankranti occurs **at or before** local Vakya Sunset, that civil day is Tamil Month Day 1; if **after** local Vakya Sunset, the next civil day is Tamil Month Day 1.

## 4. Nithra-Aligned Tamil Daily Conventions
- **Rahu Kalam, Yamagandam (Day & Night), Kuligai:** Provided in BOTH fixed 1.5-hour `:00/:30` Tamil almanac windows (verified exact match against Nithra `31-12-2026` & `02-01-2027`) AND local Vakya Sunrise/Sunset-scaled 1/8th daytime/nighttime intervals.
- **Nalla Neram, Gowri Nalla Neram & 16-Slot Gowri Panchangam:** 7-weekday Tamil almanac windows plus complete 8-Day + 8-Night Sunrise/Sunset-scaled Gowri Panchangam matrix (`Uthi`, `Amirdha`, `Rogam`, `Laabam`, `Dhanam`, `Sugam`, `Soram`, `Visham`).
- **Abhijit Muhurtham & Durmuhurtham:** Classical 15-Muhurta daytime division `(Sunset - Sunrise) / 15`; Abhijit = 8th Muhurta (omitted on Wednesday); Durmuhurtham verified across all 7 weekdays (`Sat = 1st & 2nd Muhurtas`).
- **Amritadi Yoga:** Split at **local Sunrise** (previous weekday + prevailing Nakshatra before sunrise; current weekday + prevailing Nakshatra after sunrise; transitions again at Nakshatra end time).
- **Chandrashtamam:** 17th-star rule (`((nakCode - 1 + 11) % 27) + 1` — verified against Nithra `31-12-2026` Hasta→Sathayam / Chithirai→Poorattathi and `02-01-2027` Swathi→Uthirattathi / Visakam→Revathi), switching at the exact Nakshatra transition time.
- **Nethiram & Jeevan:** Reported as full-day Sunrise-anchored values (`இன்று முழுவதும் ...`).

## 5. Open Empirical Verification Items (Must Be Confirmed Before Locking Phase B Constants)
1. **Namayogam (`~25–27'` Offset):** On both `31-12-2026` and `02-01-2027`, Nithra's Namayogam ended `~25–27'` earlier than `M_nak + S_tithi`. Must be verified against KSRI 1962 Ch. 1 + 5 remaining Jan–Mar 2027 Nithra captures.
2. **Sunrise Horizon Convention:** Confirm whether Nithra uses apparent Tamil Nadu sunrise (~`06:29–06:30 AM` on Dec 31–Jan 2) vs classical geometric *Carāntara* sunrise.
3. **Amirtha Kalam, Durmuhurtham & Moonrise/Moonset:** Confirm display conventions from the remaining 5 Nithra captures.
