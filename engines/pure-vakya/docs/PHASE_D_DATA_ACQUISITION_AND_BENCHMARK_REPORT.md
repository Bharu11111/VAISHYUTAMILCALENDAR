# Phase D — Primary Vakya Data Acquisition, Validation & Engine Readiness Report

**Engine:** Vaishu Pure Traditional Tamil Vakya Panchangam Engine (`engines/pure-vakya/`)  
**Git Branch:** `feature/pure-vakya-engine` (`main` untouched at `bc8a1ca`; `stash@{0}` preserved)  
**Standard:** Pure Traditional Tamil *Vākyakaraṇa* (zero Drik Ganita, zero Swiss Ephemeris, zero curve-fitting)

---

## 1. Original Primary Sources Located

| Source | Bibliographic Details | Digital Archive Access & Licensing | Pages Verified |
|---|---|---|---|
| **Primary Source A (Acquired & Verified)** | *Vākyakaraṇa with the commentary Laghuprakāśikā by Sundararāja*, edited by **T. S. Kuppanna Sastri & K. V. Sarma**, Kuppuswami Sastri Research Institute (**KSRI**), Madras, **1962** | Internet Archive: `vakyakaranawithlaghuparkasikasudararajaed.kuppannasastrit.s.sarmak.v._865_t` — **CC0 1.0 Public Domain** (339-page complete high-resolution PDF, `11,159,128` bytes, unrestricted commercial use) | **Appendix II pp. 125–134** (PDF pp. 162–171, all 248 Vararuci *Candravākyas*); **Appendix III pp. 135–249** (PDF pp. 172–286, all 2,075 *Grahavākyas* page map & colophon); **Ch. 1–3 Translation pp. 250–271** (PDF pp. 287–308, incl. Verses `I.12–14a`, Example 2, Example 3, Example 5) |
| **Primary Source B (Located)** | *Haricarita* of Parameśvara Bhaṭṭa (incorporating the **248 *Candravākyas* of Vararuci**), edited by V. Krishnamacharya with Preface by **C. Kunhan Raja**, Adyar Library Series No. 63, Madras, **1948** | Internet Archive: `in.ernet.dli.2015.326212` (Digital Library of India scan, PDF available; DjVu text endpoint returned HTTP 500 during automated fetch) | Cataloged as secondary print witness |

---

## 2. Authentic Entries Obtained & Validated

### A. 248 Vararuci *Candravākyas* — **248 / 248 OBTAINED & INDEPENDENTLY CONFIRMED**

- **Verified Dataset**: `engines/pure-vakya/data/verified/chandravakya-248.v1.json` (Draft 2020-12 schema-compliant, full 5-field provenance + exact KSRI 1962 printed & PDF page number + original Sanskrit Devanagari & IAST *Kaṭapayādi* verse on every entry).
- **Offline TypeScript Mirror**: `engines/pure-vakya/typescript/src/verifiedChandravakya248.ts` (12.3 KB, zero runtime filesystem dependency — runs identically in Node.js, web browsers, and offline Capacitor Android).
- **Automated Validation Results (Zero Errors)**:
  - **Count & Sequence**: Exact `248` entries, contiguous `1..248`, `0` duplicates.
  - **Sanskrit *Kaṭapayādi* Decoding**: **248 / 248 exact matches** (`0` mismatches) via `decode_katapayadi_rdm` in both Python and TypeScript.
  - **Vararuci *Bhavet-Sukham* Symmetry (KSRI p. 134)**: **123 / 123 complementary pairs** satisfy $V[n] + V[248-n] \equiv V[248] = 0^\text{r} 27^\circ 44'$ with **`0.0000'` exact zero error**.
  - **Middle-Entry Rule**: $V[124] = 6^\text{r} 13^\circ 52' = 180^\circ + V[248]/2$ with **`0.0000'` exact zero error**.
  - **Daily Lunar Speed**: All 248 steps strictly inside $[12.0167^\circ, 14.3333^\circ]\text{/day} \subset [11.0^\circ, 15.5^\circ]\text{/day}$.
  - **Primary Print Erratum Caught & Documented**: On KSRI 1962 p. 130 (PDF p. 167), entry `#148` prints `4 26 17` in the numeric column (a 1-digit typesetter erratum), while the Sanskrit *Kaṭapayādi* verse printed beside it (`साम्प्रतं रविः` / `sāmprataṁ raviḥ`) decodes to **`4r 26° 27'`** and *Bhavet-Sukham* symmetry $V[100]\ (8^\text{r} 01^\circ 17') + V[148]\ (4^\text{r} 26^\circ 27') = 0^\text{r} 27^\circ 44'$ proves `4r 26° 27'` to `0.0000'`.
  - **KSRI 1962 Chapter 1 Anomaly-Drift Rule Verified**: Verses `I.12–14a` (p. 254, PDF p. 291) $\Delta\lambda'' = (g_\text{day} - 13^\circ 11')(32 q_3 - 8 q_2)$ verified and enabled in both Python & TypeScript.
  - **KSRI 1962 Worked Example 3 (p. 254, Kali day `1,844,004`)**: Reproduced to **`0"` exact zero arcsecond residual** (`Dhruva = 8r 19° 26' 01"`, `V[154] = 7r 21° 48'`, `anom = +3' 31"`, `True Moon = 4r 11° 17' 32"`).
  - **KSRI 1962 Worked Example 5 (p. 256, Kali day `1,844,004`)**: True Rahu `1r 01° 06' 34"` reproduced within `< 1.5"`.

### B. 2,075 Appendix III *Grahavākyas* — **0 / 2,075 POPULATED (EXACT KSRI 1962 PAGE MAP VERIFIED; STRICTLY GATED)**

Primary CC0 1.0 source scans are downloaded and exact printed/PDF page ranges, synodic cycles, revolution counts, and column layouts (including Venus's dual *Saṁskāra-varṇa* columns) have been verified directly from KSRI 1962 Appendix III (pp. 135–249, PDF pp. 172–286; colophon on p. 249):

| Planet | Code | Revolutions × Vākyas | Expected Entries | Synodic Cycle | KSRI 1962 Printed Pages | PDF Pages | Populated | Status |
|---|---:|---|---:|---:|---|---|---:|---|
| Mars (*Kuja*) | `MA` | 15 × 38 (`अस्थेशः`) | **570** | 780 days | pp. 135–164 | 172–201 (30 pp) | 0 | `PENDING_VERIFICATION` |
| Mercury (*Budha*) | `ME` | 22 × 24 (`दारेशः`) | **528** | 116 days | pp. 165–193 | 202–230 (29 pp) | 0 | `PENDING_VERIFICATION` |
| Jupiter (*Guru*) | `JU` | 11 × 21 (`योगीन्द्रः`) | **231** | 399 days | pp. 194–206 | 231–243 (13 pp) | 0 | `PENDING_VERIFICATION` |
| Venus (*Śukra*) | `VE` | 5 × 39 (dual *Saṁskāra*) | **195** | 544 days | pp. 207–217 | 244–254 (11 pp) | 0 | `PENDING_VERIFICATION` |
| Saturn (*Śani*) | `SA` | 29 × 19 (`कामेश्वः`) | **551** | 378 days | pp. 218–249 | 255–286 (32 pp) | 0 | `PENDING_VERIFICATION` |
| **Total** | | | **2,075** | | **pp. 135–249** | **115 pages** | **0** | **`PENDING_VERIFICATION`** |

*Data-Integrity Decision:* Raw DjVu OCR contains Devanagari/digit corruption (e.g., `570→670`, `528→5४२८`, `195→165`), so blind OCR ingestion was strictly refused. All 2,075 entries remain cleanly gated (`entries: []`) until visually transcribed page-by-page with *Kaṭapayādi* verse-vs-RDM self-checksums.

---

## 3. Remaining Missing Entries Summary

| Table ID | Expected | Verified | Missing | Impact on Engine |
|---|---:|---:|---:|---|
| `vararuci_chandravakya_248` | 248 | **248** | **0** | **UNLOCKED LIVE:** Moon (`MO`), Tithi, Nakshatra, Chandrashtamam, Namayogam, Karana, Amritadi Yoga, Nethiram, Jeevan, Nokku Naal |
| `vakyakarana_grahavakya_nine_planets` | 2,075 | 0 | **2,075** | Blocks only 5 star planets (`MA, ME, JU, VE, SA`); `SU, MO, RA, KE` are live |
| `vakyakarana_suryavakya_ch1` (verbatim archival table) | 12 | 0 | 12 | Archival schema only; verified Solar engine (`solar-arya-vakyakarana.v1.json`) is live and matches KSRI Ch. 1 & Nithra Sun within `1.1'` |
| `tamil_traditional_daily_timings` (Amirtha Kalam / Varjyam) | 7 | 0 | 7 | Blocks only `amirthaKalam` (returns `null`); Rahu/Yama/Kuligai, Nalla/Gowri, 16-slot Gowri, Abhijit, Durmuhurtham, Amritadi, Nethiram, Jeevan, Soolam, Nokku Naal are all live |

---

## 4. Honest Nithra Chennai Benchmark Validation (Zero Curve-Fitting)

Compared live unlocked `calculate_daily_panchangam()` output for Chennai (`13.0827°N, 80.2707°E, Asia/Kolkata`) against `data/benchmarks/chennai-2026-2027-template.json`:

### A. Verified Exact Matches (2026-12-31 Thu & 2027-01-02 Sat + 2027 Sankrantis)
- **Tamil Calendar Dates**: `Parabhava Margazhi 16` (`2026-12-31`), `Parabhava Margazhi 18` (`2027-01-02`), `Parabhava Thai 1` (`2027-01-15`), `Parabhava Panguni 1` (`2027-03-15`) — **100% exact match**.
- **Solar Longitude (Implied from Nithra Tithi & Nakshatra)**: Pure Vakya Sun matches Nithra's implied Sun to **`-1.10'`** (`2026-12-31`) and **`-1.15'`** (`2027-01-02`).
- **Limb Names & Daily Sequences**: Exact match on **Tithi** (`Ashtami→Navami`; `Dashami→Ekadashi`), **Nakshatra** (`Hastham→Chithirai`; `Swathi`), **Chandrashtamam** (`Sathayam→Poorattathi`; `Uthirattathi`), **Namayogam** (`Sobhanam→Athigandam`; `Sukarmam→Dhrithi`), and **Karana** (`Balava→Kaulava→Taitula`; `Vanija→Vishti/Bhadra→Bava`).
- **Daily Timings & Auxiliary Indicators**: Exact match on **Rahu Kalam**, **Yamagandam (Day & Night)**, **Kuligai**, **Gowri Nalla Neram Evening (Thu)**, **Nethiram (`1 Eye`)**, and **Jeevan (`Half Life`)**.

### B. Documented Numerical Differences (Not Force-Fitted)
| Field | Date | Pure *Vākyakaraṇa* (KSRI 1962) | Nithra Capture | Delta | Root Mathematical Cause |
|---|---|---|---:|---:|---|
| **Tithi end** | `2026-12-31` | `19:10 IST` | `18:21 IST` | `+49 min` | Pure 1282 CE *Vākyakaraṇa* Moon trails Nithra's implied Moon by exactly `-24.0'` (`0.40°`) |
| **Tithi end** | `2027-01-02` | `19:25 IST` | `18:34 IST` | `+51 min` | Same constant `-24.2'` lunar longitude offset (744-yr secular *bīja* / regional printed Panchangam convention) |
| **Nakshatra end** | `2026-12-31` | `22:36 IST` | `21:50 IST` | `+46 min` | Same `-24.0'` Moon longitude offset (`24' / 13.2° × 1440m ≈ 44m`) |
| **Nakshatra end** | `2027-01-02` | `~00:08 IST (+1d)` | `23:20 IST` | `+48 min` | Same `-24.2'` Moon longitude offset crosses midnight |
| **Karana 1 end** | `2026-12-31` / `2027-01-02` | `07:25` / `07:10` | `06:40` / `06:23` | `+45` / `+47 min` | Same `-24'` Moon longitude offset |
| **Namayogam end** | `2026-12-31` / `2027-01-02` | `18:46` / `16:29` | `17:27` / `15:04` | `+79` / `+85 min` | `-24'` Moon offset PLUS an internal **`-25'` Yoga offset inside Nithra itself** (proven algebraically below) |
| **Sunrise** | `2026-12-31` / `2027-01-02` | `06:35:32` / `06:36:21` | `06:29` / `06:30` | `+6.5 min` | Traditional Ch. 3 *Palabhā/Carāntara* computes geometric disk center without `~50'` refraction+semi-diameter (`~3.5 min`) or almanac horizon offset |
| **Saturday Nalla / Gowri Morning** | `2027-01-02` | `07:45–08:45` / `10:45–11:45` | `07:30–08:30` / `10:30–11:30` | `+15 min` | Standard Tamil printed *Pambu/Srirangam* `:45` vs Nithra's rounded `:30` convention |

### C. Missing Benchmark Data
- 5 Jan–Mar 2027 Chennai dates (`2027-01-15`, `2027-02-01`, `2027-02-15`, `2027-03-01`, `2027-03-15`) still lack primary Nithra screen captures for limbs and daily timings (our engine now computes live values for all 7 dates).
- `sunset`, `11_amirthaKalam`, `12_durmuhurtham`, `14_moonriseAndMoonset`, and `15_rasiAndPlanetaryInfo.navagrahaRasis` remain uncaptured in the Nithra benchmark fixture.

### D. Proprietary Conventions That Cannot Be Established Without Force-Fitting
1. **Nithra's Regional *Bīja* Offset (`+24.0'` Moon)**: Pure 1282 CE *Vākyakaraṇa* (`Dhruva + Q1/Q2/Q3 + Vararuci 248 + I.12–14a`) matches KSRI 1962 Example 3 to **`0"`**; the consistent `+24.0'` offset in Nithra reflects whichever modern regional Tamil Vakya press (e.g., *Pāmbu / Srirangam / Arcot*) Nithra licenses. We strictly refuse to inject an unverified `+24'` fudge factor.
2. **Nithra's Internal Namayogam Offset (`-24.73'` on Dec 31, `-27.23'` on Jan 2)**: Algebraically reconstructing `(Sun, Moon)` solely from Nithra's own Karana, Tithi, and Nakshatra timestamps yields `M + S` off from Nithra's own printed Yoga end time by `-25'` on both dates — proving Nithra's Yoga uses a non-standard/proprietary convention that cannot be deduced from `(M + S)`.

---

## 5. Full Automated Test & Parity Results

| Suite | Scope | Result | Max Drift / Performance |
|---|---|---|---:|
| **Pytest (`Phase A–D`)** | 54 automated tests across 7 test modules | **54 / 54 PASSED** | `9.55 s` total |
| **Phase A Node Structural & Strict `tsc --noEmit`** | Structure, 0 TS errors, provenance, zero Drik tokens, Git safety | **5 / 5 PASSED** | `0` compiler errors |
| **Phase B1–B5 Py ↔ TS Parity** | Ahargana, Solar, Lunar, Sunrise/Tamil (48 pairs), Daily Timings (28×16 Gowri) & Planets (`SU, MO, RA, KE`) | **ALL PASSED** | `≤ 4.83e-13 deg`, `0–1 ms` |
| **Phase C Py ↔ TS Parity & 365-Day Live Benchmark** | 6 TN cities × 12 dates (72 full live API responses) + full 365-day Chennai 2027 run (all 4 live limb scans) | **ALL PASSED** | `5.68e-14`, `0 ms`; TS **`647.2 ms`** (`1.773 ms/day`), Py **`8,872.2 ms`** (`24.307 ms/day`) |
| **Phase D Py ↔ TS Parity** | 248/248 Vararuci *Candravākyas* + KSRI Ex. 3 (`0"`) + 7 live Chennai benchmark dates | **ALL PASSED** | `3.98e-13 deg` Moon, `≤ 1 ms` limb transitions |

---

## 6. Integration Readiness Assessment

- **READY FOR PHASE E INTEGRATION (Daily Panchangam & Calendar Core)**:
  - **100% Unlocked & Live (Python + Offline TypeScript)**: Ahargana, Solar, **True Moon (`MO`)**, **Tithi**, **Nakshatra**, **Chandrashtamam (17th-star)**, **Namayogam**, **Karana**, Sunrise & Sunset, Tamil Calendar (Sunset *Sankrānti* + 60-year cycle), Rahu Kalam, Yamagandam, Kuligai, Nalla Neram, Gowri Nalla Neram, 16-slot Gowri Panchangam, Abhijit Muhurtham, Durmuhurtham, Sunrise-split **Amritadi Yoga**, **Nethiram**, **Jeevan**, **Nokku Naal**, Soolam/Parigaram, and **4 verified planets (`SU, MO, RA, KE`)**.
- **STILL GATED BY REMAINING PRIMARY DATA (Explicitly Marked `PENDING_VERIFICATION`)**:
  1. **5 Star Planets (`MA, ME, JU, VE, SA`)** — requires verified page-by-page *Kaṭapayādi* transcription of KSRI 1962 Appendix III (`pp. 135–249`, 2,075 entries; CC0 1.0 PDF already acquired locally).
  2. **Amirtha Kalam / Varjyam** (`dailyTimings.amirthaKalam`) — requires verified Nakshatra *ghati* offset table.
  3. **User Policy Decision Before Phase E**: Confirm whether Vaishu Tamil Calendar should publish **pure canonical KSRI 1962 *Vākyakaraṇa*** (zero regional *bīja*, exact KSRI 1962 compliance) or additionally adopt a documented modern regional Tamil *Vākya* *bīja* after obtaining a printed Parabhava/Plavanga (*Pāmbu/Srirangam*) *Pañcāṅgam* reference.
