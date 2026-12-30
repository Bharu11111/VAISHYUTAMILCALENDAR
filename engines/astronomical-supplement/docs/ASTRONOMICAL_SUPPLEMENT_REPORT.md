# `ASTRONOMICAL_TOPOCENTRIC_SUPPLEMENT` — Implementation & Verification Report

**Project**: Vaishu Tamil Calendar  
**Branch**: `feature/pure-vakya-engine`  
**Base Commit**: `27cfecd` (end of Phase I Audit)  
**Date**: 2026-12-31 (IST)  
**Module Path**: `engines/astronomical-supplement/` (**completely isolated** from `engines/pure-vakya/`)

---

## 1. Module Architecture & Strict Separation from Pure Vakya

- **Zero edits** were made to `engines/pure-vakya/python/`, `engines/pure-vakya/typescript/`, or `engines/pure-vakya/data/`. All verified KSRI 1962 constants, tables (`248` Chandravakyas + `2,075` Grahavakyas + Ch. I Suryavakya), and formulas remain **100% untouched**.
- **Isolated Module Files**:
  - Python: [`engines/astronomical-supplement/python/astronomical_supplement/moonrise.py`](../python/astronomical_supplement/moonrise.py), [`__init__.py`](../python/astronomical_supplement/__init__.py)
  - TypeScript: [`engines/astronomical-supplement/typescript/src/moonrise.ts`](../typescript/src/moonrise.ts), [`index.ts`](../typescript/src/index.ts)
  - Tests: [`engines/astronomical-supplement/tests/test_moonrise_supplement.py`](../tests/test_moonrise_supplement.py), [`test_moonrise_parity.mjs`](../tests/test_moonrise_parity.mjs)
- **AST Isolation Check**: Automated test confirms zero imports of `pure_vakya` inside the supplement, and `test_phase_a_structure.{py,mjs}` confirms zero forbidden Drik/Swiss tokens inside `engines/pure-vakya/`.
- **Separate API & Type Contracts**:
  - `packages/types/src/index.ts`: added optional `astronomicalSupplement` object on `PanchangamDailyRecord` (`moduleName: 'ASTRONOMICAL_TOPOCENTRIC_SUPPLEMENT'`, `methodLabel: { ta: 'வானியல் கணிதம்', en: 'Astronomical Calculation' }`).
  - `services/astrology-engine/app/pure_vakya_bridge.py`: attaches `astronomicalSupplement` at the **top level** of the API response (strictly **outside** Pure Vakya's `sunriseSunset` dict).
  - `apps/user-web/src/lib/pureVakyaAdapter.ts`: calls `calculateAstronomicalMoonriseMoonset` via `@mithra/astronomical-supplement` using the **exact same location** (`lat`, `lon`, `timezone`, `timezoneOffsetMinutes`) as Pure Vakya.

## 2. Scientific Reference & Calculation Method

Implemented identically in Python and TypeScript from **Jean Meeus, *Astronomical Algorithms* (2nd ed., Willmann-Bell, 1998)**:
- **Ch. 7 (JD)**, **Ch. 10 (Espenak–Meeus `ΔT`)**, **Ch. 12 Eq. 12.4 (`GMST`)**, **Ch. 22 Eq. 22.2 (`ε0`)**, **Ch. 47 Tables 47.A/47.B** (truncated ELP-2000/82 lunar longitude `Σl`, distance `Σr`, latitude `Σb`).
- **Equatorial horizontal parallax**: `π = arcsin(6378.14 / Δ_km)`.
- **Upper-limb apparent horizon target altitude** (Ch. 15, p. 102, combining parallax, `-34'` refraction, and `-15'` semi-diameter):
  $$h_0 = 0.7275\,\pi - 0.5667^\circ$$
- **Root-finding**: Scans `[00:00:00, 24:00:00)` local time in 96 intervals (15-min steps); detects upward (`<0 → ≥0`, Moonrise) and downward (`≥0 → <0`, Moonset) crossings and bisects 30 iterations (`< 0.001 s`).
- **No-event days**: Returns `hasMoonrise: false` / `moonriseIst: null` (UI: `"No Moonrise"`) and `hasMoonset: false` / `moonsetIst: null` (UI: `"No Moonset"`) — **never** fabricates or reuses a previous day's timestamp.
- **Zero arbitrary sunrise correction**: Pure Vakya Sunrise/Sunset remain unchanged KSRI 1962 Ch. III geometric values.

## 3. Full-Year 2027 Three-City Verification & No-Event Counts (`1,095` Pairs)

Tested all **365 days of 2027** across **Chennai** (`13.0827° N, 80.2707° E`), **Pollachi** (`10.6580° N, 77.0080° E`), and **Coimbatore** (`11.0168° N, 76.9558° E`):

| City | Days Tested | `no_moonrise` Days | `no_moonset` Days | Status |
| :--- | :---: | :---: | :---: | :---: |
| **Chennai** | 365 | **12** | **12** | **PASS** |
| **Pollachi** | 365 | **12** | **12** | **PASS** |
| **Coimbatore** | 365 | **12** | **12** | **PASS** |
| **Total** | **1,095** | **36** | **36** | **PASS** |

- **Chennai 8-date sample outputs (IST)**:
  - `2027-01-01`: Rise `12:56 AM` | Set `12:50 PM`
  - `2027-01-12`: Rise `09:29 AM` | Set `09:38 PM`
  - `2027-01-14`: Rise `10:41 AM` | Set `11:14 PM`
  - `2027-02-01`: Rise `02:18 AM` | Set `01:46 PM`
  - `2027-04-14`: Rise `12:23 PM` | Set `12:40 AM`
  - `2027-08-15`: Rise `05:15 PM` | Set `04:08 AM`
  - `2027-11-01`: Rise `08:26 AM` | Set `07:58 PM`
  - `2027-12-31`: Rise `08:57 AM` | Set `08:50 PM`
- **East-to-west longitudinal shift** on `2027-01-12` verified (`Pollachi` & `Coimbatore` rise `8–18 min` later than `Chennai`).

## 4. Python ↔ TypeScript Parity & Performance

- **`test_moonrise_parity.mjs`** (1,095 day-city pairs): **`PASSED`** — **`max delta = 0 ms`** across every single rise/set event and exact boolean agreement on all `36` no-rise and `36` no-set days.
- **Performance**: TypeScript **`392.2 ms` (`0.358 ms/day`)** | Python **`4,744.0 ms` (`4.332 ms/day`)**.

## 5. Location Consistency Audit

- `packages/shared-utils/src/indiaLocations.ts`: `DEFAULT_TAMIL_NADU_COORDS` is **Chennai (`13.0827° N, 80.2707° E`)**; `DEFAULT_POLLACHI_COORDS` is retained only as a named constant, **not** the active default.
- `apps/user-web/src/store/useUserStore.ts`: Initial state defaults to `locationId: 'chennai'` (`getDefaultIndiaLocation()`). Persist migration (lines 748–757) automatically upgrades legacy un-customized `DEFAULT` Pollachi entries to Chennai while preserving any manually selected city (including manual Pollachi/Coimbatore/Madurai) or GPS coordinates.
- `apps/user-web/src/components/AppShell.tsx` (line 95): `selectedLocation ?? LOCATIONS.find((l) => l.id === locationId) ?? LOCATIONS[0]` (Chennai).
- `apps/user-web/src/lib/calendarQueries.ts` & `pureVakyaAdapter.ts`: Both `@mithra/pure-vakya` (`calculateDailyPanchangam`) and `@mithra/astronomical-supplement` (`calculateAstronomicalMoonriseMoonset`) receive the **exact same resolved coordinates** `(loc.lat, loc.lon, loc.timezone)` — never silently replaced with Pollachi.

## 6. UI Labelling & Offline Android Verification

- **`PanchangamPage.tsx`**: Displays `(Astronomical Calculation)` / `(வானியல் கணிதம்)` directly below Moonrise & Moonset.
- **`DailyCalendarPage.tsx`**: Displays `Moonrise / Moonset: Astronomical Calculation (separate from Pure Vakya)` below `SolarHorizonArc`.
- **Web Build (`apps/user-web`)**: `tsc --noEmit` + `vite build` **PASSED** (`✓ 2054 modules transformed`, `16.11s`, `dist/assets/index-CeSlI08A.js`).
- **`apps/admin-web` Typecheck**: `tsc --noEmit` **PASSED** (`0` errors, `18s`).
- **Capacitor Android Sync**: `Sync finished in 0.352s`.
- **Debug APK Rebuild**: `.\gradlew.bat assembleDebug --no-daemon` **`BUILD SUCCESSFUL in 27s`** (`121` tasks). Exact APK verification (SHA-256 & bundled strings) confirmed in the closing Phase I summary. *(Physical device Airplane-Mode QA remains manual since no phone/emulator is attached.)*

## 7. Complete Regression Test Results

- **Pytest (`engines/pure-vakya/tests` + `engines/astronomical-supplement/tests`)**: **`83 / 83 PASSED`** (`55.38s`).
- **Node/TS Structural (`test_phase_a_structure.mjs`)**: **`5 / 5 PASSED`** (zero Drik/Swiss tokens inside `engines/pure-vakya/`, strict `tsc --noEmit`, Git safety).
- **Phase E Offline Adapter Integration (`test_phase_e_app_integration.mjs`)**: **`PASSED (194.9 ms offline)`** (updated single assertion to verify `astronomicalSupplement.moduleName === 'ASTRONOMICAL_TOPOCENTRIC_SUPPLEMENT'`).
- **Supplement Parity (`test_moonrise_parity.mjs`)**: **`PASSED` (`1,095` pairs, `max delta = 0 ms`)**.
