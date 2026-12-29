# Traditional Tamil Vakya Calculation Conventions

## 1. Civil-Day Window & Timezone
- **Timezone:** `Asia/Kolkata` (IST, `UTC+05:30`, fixed offset with zero DST).
- **Full Civil-Day Transition Scanning (`00:00:00 IST` – `23:59:59 IST`):**
  - Every daily limb (Tithi, Nakshatra, Yoga, Karana) MUST scan from `00:00:00 IST` through `23:59:59 IST` so pre-sunrise transitions (such as `02-01-2027` *Vanija* Karana ending at `06:23 AM` before `06:30 AM` Sunrise) are **never dropped**.
  - Simultaneously compute the **Sunrise-prevailing (*Udaya*)** Tithi & Nakshatra for monthly calendar grid labels, whole-day Nethiram, and whole-day Jeevan.

## 2. Traditional Corrections Sequence (Phase B Implementation Contract)
1. **Ahargaṇa (`ah`):** Elapsed Kali Yuga civil days from Kali epoch (Feb 18, 3102 BCE sunrise) to target date/time.
2. **Khaṇḍa Reduction:** `k = ah - 1,600,984` -> sequential division by `12,372` (`Q1`), `3,031` (`Q2`), `248` (`Q3`), remainder `r3 in [1..248]`.
3. **Deśāntara:** Longitude adjustment from classical prime meridian (Ujjain/Lanka) to observer longitude (`4 min/deg`).
4. **Bhujāntara:** Equation of time from Vakya solar anomaly applied consistently to Sun & Moon longitudes.
5. **Carāntara:** Latitude-dependent ascensional difference via *Palabhā* (`12 tan φ`) and solar declination for local sunrise/sunset & sunrise-anchored longitudes.

## 3. Tamil Calendar Date Conversion (Sunset Sankranti Rule)
- Compute exact **Vakya Sankranti** (when Vakya Sun enters `0°, 30°, ..., 330°`) in the observer's timezone (never hardcoded `IST` and never fixed `jd - 0.0008` approximation).
- **Tamil Sunset Rule:** If Sankranti occurs **at or before** local Vakya Sunset, that civil day is Tamil Month Day 1; if **after** local Vakya Sunset, the next civil day is Tamil Month Day 1.

## 4. Nithra-Aligned Tamil Daily Conventions
- **Rahu Kalam, Yamagandam (Day & Night), Kuligai:** Fixed 1.5-hour `:00/:30` weekday table (verified exact match against Nithra `31-12-2026` & `02-01-2027`).
- **Nalla Neram & Gowri Nalla Neram:** Fixed 1-hour `:30/:30` weekday table (verified exact match against Nithra `31-12-2026` & `02-01-2027`).
- **Amritadi Yoga:** Split at **local Sunrise** (previous weekday + prevailing Nakshatra before sunrise; current weekday + prevailing Nakshatra after sunrise; transitions again at Nakshatra end time).
- **Chandrashtamam:** 17th Nakshatra counting back from transit Moon's Nakshatra (`((nakCode + 10) % 27) + 1`), switching at the exact Nakshatra transition time.
- **Nethiram & Jeevan:** Reported as full-day Sunrise-anchored values (`இன்று முழுவதும் ...`).

## 5. Open Empirical Verification Items (Must Be Confirmed Before Locking Phase B Constants)
1. **Namayogam (`~25–27'` Offset):** On both `31-12-2026` and `02-01-2027`, Nithra's Namayogam ended `~25–27'` earlier than `M_nak + S_tithi`. Must be verified against KSRI 1962 Ch. 1 + 5 remaining Jan–Mar 2027 Nithra captures.
2. **Sunrise Horizon Convention:** Confirm whether Nithra uses apparent Tamil Nadu sunrise (~`06:29–06:30 AM` on Dec 31–Jan 2) vs classical geometric *Carāntara* sunrise.
3. **Amirtha Kalam, Durmuhurtham & Moonrise/Moonset:** Confirm display conventions from the remaining 5 Nithra captures.
