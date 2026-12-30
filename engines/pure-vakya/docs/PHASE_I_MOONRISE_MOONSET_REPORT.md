# Phase I (Additional Task) — Moonrise & Moonset Engine Audit & Proposal Report

**Project**: Vaishu Tamil Calendar  
**Git Branch**: `feature/pure-vakya-engine`  
**Base Commit**: `8eda6ee` (end of Phase H)  
**Audit Date**: 2026-12-31 (IST)  
**Status**: **NOT ACTIVATED — Kept honestly unavailable (`null` in API, `'—'` in UI) pending user approval of proposed separate module**

---

## 1. Root Cause — Why Moonrise & Moonset Currently Display `'—'`

- In `apps/user-web/src/lib/pureVakyaAdapter.ts`, `moonrise` and `moonset` are deliberately set to `'—'` (and `moonriseIst` / `moonsetIst` are omitted from `sunriseSunset` in `@mithra/pure-vakya`) because of the Phase G primary-source audit finding: **KSRI 1962 *Vākyakaraṇa* does not contain a complete Moonrise/Moonset (*Chandrodaya / Chandrāstamaya*) calculation method.**
- Per project integrity rules, modern astronomy / Swiss Ephemeris was **never** silently substituted into the canonical Pure Vakya engine.

## 2. Source References & Three-Way Method Distinction

### A. Canonical KSRI 1962 *Vākyakaraṇa* (PDF pp. 306–314, printed pp. 269–277)

| What KSRI 1962 **Does** Provide | What KSRI 1962 **Omits** (Blockers for Pure Vakya Moonrise/Moonset) |
| :--- | :--- |
| • Ecliptic *Rāśimāna*, *Lagna*, and *Iṣṭalagnakāla* (Ch. III, vv. III.9–19, pp. 269–273)<br>• True Lunar Declination `δ_true = δ_ecliptic + Vikṣepa` (Ch. III, vv. III.19A–20, p. 273, Ex. 28) | • *Chandrodaya / Chandrāstamaya* (lunar horizon rising/setting) procedure<br>• *Āyana-dṛkkarma* and *Akṣa-dṛkkarma* (latitude-to-horizon rising-point shifts)<br>• Lunar horizontal parallax (`~57'`, variable `54'–61'`)<br>• Atmospheric refraction (`~34'`) and lunar semi-diameter (`~15'`)<br>• *(Note: Ch. IV covers eclipses; Ch. V `Udayāsta` covers heliacal visibility of the 5 star planets, not daily lunar rise/set.)* |

### B. Regional Tamil Vakya Conventions
- Commercial printed Tamil *Vākya Pañcāṅgams* either **omit** daily Moonrise/Moonset entirely, print **coarse rounded approximations**, or supplement their Vakya limb tables with a **separate modern topocentric astronomical ephemeris** for lunar rise/set.

### C. Proposed Separate Astronomical Supplement (`ASTRONOMICAL_TOPOCENTRIC_SUPPLEMENT` — **NOT Activated**)
- Kept strictly **outside** `engines/pure-vakya/` so the canonical Pure Vakya engine remains 100% pure KSRI 1962 with zero modern astronomy dependencies (`test_phase_a_structure.{py,mjs}` forbidden-token checks remain intact).
- Every API response and UI badge for Moonrise/Moonset would be explicitly labelled **`ASTRONOMICAL_TOPOCENTRIC_SUPPLEMENT`** (distinct from `PURE_TRADITIONAL_VAKYA`).

## 3. Proposed Calculation Method, Formula & Assumptions (Awaiting Approval)

Using Meeus (*Astronomical Algorithms*, 2nd ed., Ch. 15 & Ch. 47) over each local IST civil day `[00:00, 24:00]` (`Asia/Kolkata`, `+05:30`):

1. **Inputs**: Gregorian date `YYYY-MM-DD`, observer `(latitude, longitude)`, timezone (`Asia/Kolkata`).
2. **Geocentric Lunar Coordinates at instant `t`**: Apparent ecliptic longitude `λ`, ecliptic latitude `β`, equatorial horizontal parallax `π` (from Meeus Ch. 47 truncated ELP2000 periodic series — or alternatively `Vikṣepa` if paired with approved parallax model).
3. **Equatorial Coordinates**: Convert `(λ, β)` with true obliquity `ε` to right ascension `α` and declination `δ`.
4. **Topocentric Apparent Horizon Altitude**:
   - Local hour angle `H = GMST(t) + λ_obs - α`.
   - Geocentric altitude `sin(h_geo) = sin(φ) sin(δ) + cos(φ) cos(δ) cos(H)`.
   - Upper-limb Moonrise/Moonset target altitude (combining horizontal parallax `π`, refraction `-34'`, and semi-diameter `-15'`):
     $$h_0 = 0.7275\,\pi - 0.5667^\circ \approx +0.125^\circ$$
5. **Root Finding & Local Date Rollover**:
   - Sample `f(t) = h_geo(t) - h_0` at 30-minute intervals across `[00:00, 24:00]` IST.
   - Detect upward zero-crossings (`f < 0 → f ≥ 0`) for **Moonrise** and downward zero-crossings (`f > 0 → f ≤ 0`) for **Moonset**; refine each crossing with bisection to `< 1 second`.
   - **Missing-event handling**: Because the Moon moves ~50 minutes later each solar day, roughly **once per ~29.5-day synodic month** there is **no Moonrise** (and once **no Moonset**) within a local 24-hour calendar day. On those dates return `null` (UI: `"No Moonrise"` / `"No Moonset"` — never invent a timestamp).
6. **Known Accuracy & Assumptions**:
   - Typical accuracy vs JPL Horizons / USNO: **±1–2 minutes** (standard sea-level atmosphere, `P = 1010 hPa`, `T = 10°C`, flat horizon, zero terrain elevation obstruction).
   - Fully offline capable (zero network calls, identical math in Python and TypeScript).

## 4. Implemented Files & Activation Status

- **Zero code activated** in `engines/pure-vakya/` or `apps/user-web/` for Moonrise/Moonset, strictly honoring: *"Do not activate it without documenting and approving the method."*
- **Proposed Isolated File Layout (upon user approval)**:
  - Python: `engines/astronomical-supplement/python/moonrise_supplement.py`
  - TypeScript: `engines/astronomical-supplement/typescript/src/moonriseSupplement.ts`
  - Tests: `engines/astronomical-supplement/tests/test_moonrise_parity.mjs`
  - UI Integration (opt-in, visibly badged): Daily Panchangam, Monthly Calendar day details, and Detailed Panchangam screen (`apps/user-web/src/lib/pureVakyaAdapter.ts` + existing UI cards).
- All verified historical Vakya tables (`chandravakya-248.v1.json`, `suryavakya-ch1.v1.json`, and all 5 Appendix III Grahavakya tables = `2,075` entries) remain **100% untouched**.

## 5. Test Results (Canonical Honesty Verification)

- **Python Pytest (`engines/pure-vakya/tests`)**: **`81 / 81 PASSED`** (verifies `moonriseIst` / `moonsetIst` remain absent from canonical `sunriseSunset` payload — zero fabricated data — and all 8 target dates `2027-01-01`, `01-12`, `01-14`, `02-01`, `04-14`, `08-15`, `11-01`, `12-31` + all 6 Tamil Nadu cities compute cleanly).
- **Node/TypeScript Suites (`test_phase_i_nithra_parity.mjs`, `test_phase_a_structure.mjs`)**: **`PASSED`** (`0` forbidden Drik/Swiss tokens inside `engines/pure-vakya/`, strict `tsc --noEmit` green).
- **Offline Android Debug APK (`app-debug.apk`, Phase H)**: Verified `moonrise === '—'` and `moonset === '—'` honestly across all 7 tested 2027 dates with `networkCalls: 0`.

## 6. Known Limitations

1. **No Pure Vakya Source for Daily Moonrise/Moonset**: KSRI 1962 *Vākyakaraṇa* lacks *dṛkkarma* and lunar horizontal parallax procedures.
2. **Terrain & Weather**: Sea-level refraction assumption (`h_0 ≈ +0.125°`) ignores local hills, buildings, and non-standard atmospheric pressure/temperature.
3. **No-Event Days**: Roughly 1 day per month naturally has no Moonrise or no Moonset inside `[00:00, 24:00]` IST.

## 7. Approval Decision Required

Please confirm which option you prefer before any Moonrise/Moonset code is activated:

1. **Option A (Recommended for complete calendar UX)**: Approve implementing and activating the **separately isolated** `ASTRONOMICAL_TOPOCENTRIC_SUPPLEMENT` module (`engines/astronomical-supplement/`), displaying real local IST Moonrise/Moonset (including honest `"No Moonrise"` / `"No Moonset"` on skip days) in Daily Panchangam, Monthly Calendar day details, and Detailed Panchangam — clearly labelled separately from `Pure Vakya` calculations.
2. **Option B (Strict Pure-Vakya-Only)**: Keep Moonrise & Moonset displayed as `'—'` permanently until a verified traditional manuscript source with *dṛkkarma* + parallax rules is acquired.
