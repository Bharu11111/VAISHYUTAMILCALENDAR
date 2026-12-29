# Architecture Specification — Vaishu Pure Vakya Panchangam Engine

## 1. End-to-End 13-Component Pipeline

```mermaid
flowchart TD
    DC["1. Vakya Data Core<br/>Provenance & Checksum Gatekeeper"]
    AH["2. Ahargana & Epoch Conversion<br/>Civil Date IST -> Kali Days & Khanda"]
    SR["10. Traditional Sunrise & Sunset Engine<br/>Palabha, Carantara, Bhujantara, Desantara"]
    SO["3. Traditional Solar Engine<br/>Suryavakya 12-Rasi & Solar Longitude"]
    LU["4. Traditional Lunar Engine<br/>248 Vararuci Chandravakyas"]
    TI["5. Tithi Engine<br/>(Moon - Sun) / 12 deg"]
    NA["6. Nakshatra Engine<br/>Moon / 13d 20m"]
    YO["7. Yoga Engine<br/>(Sun + Moon) / 13d 20m"]
    KA["8. Karana Engine<br/>Half-Tithi (6 deg) Full Civil-Day Scan"]
    PL["9. Nine Planet Engine<br/>Grahavakyas (5 Planets) + Sun, Moon, Rahu, Ketu"]
    TC["11. Tamil Calendar Conversion Engine<br/>Vakya Sankranti + Sunset Rule"]
    DT["12. Daily Timings Engine<br/>Rahu, Yama, Kuligai, Nalla, Gowri, Amritadi, Nethiram, Jeevan"]
    VA["13. Validation & Testing Engine<br/>Provenance Gate, Checksums, Benchmark & Py-TS Parity"]

    DC --> AH
    DC --> SO
    DC --> LU
    DC --> PL
    DC --> DT
    AH --> SO
    AH --> LU
    AH --> PL
    SO --> SR
    SR --> SO
    SR --> LU
    SO --> TI
    LU --> TI
    LU --> NA
    SO --> YO
    LU --> YO
    SO --> KA
    LU --> KA
    SO --> TC
    SR --> TC
    SR --> DT
    TI --> DT
    NA --> DT
    TI --> VA
    NA --> VA
    YO --> VA
    KA --> VA
    PL --> VA
    TC --> VA
    DT --> VA
```

## 2. Module Responsibilities & Dependency Boundaries

| # | Component | Python Module | TypeScript Module | Primary Input -> Output |
|---|---|---|---|---|
| 1 | Vakya Data Core | `data_core.py` | `dataCore.ts` | Manifest & verified JSON files -> Validated immutable tables |
| 2 | Ahargana & Epoch Conversion | `ahargana.py` | `engines.ts` | Civil date + time + location -> Kali *Ahargaṇa*, *Khaṇḍaśeṣa* (`Q1, Q2, Q3, r3`) |
| 3 | Traditional Solar Engine | `solar.py` | `engines.ts` | *Ahargaṇa* + *Sūryavākya* -> Vakya Sun longitude, daily motion, *Bhujāntara* |
| 4 | Traditional Lunar Engine | `lunar.py` | `engines.ts` | *Ahargaṇa* + 248 *Chandravākyas* + *Bhujāntara* -> Vakya Moon longitude & speed |
| 5 | Tithi Engine | `tithi.py` | `engines.ts` | Civil day (`00:00–23:59 IST`) + Solar/Lunar engines -> Ordered Tithi segments |
| 6 | Nakshatra Engine | `nakshatra.py` | `engines.ts` | Civil day (`00:00–23:59 IST`) + Lunar engine -> Ordered Nakshatra + Chandrashtamam |
| 7 | Yoga Engine | `yoga.py` | `engines.ts` | Civil day (`00:00–23:59 IST`) + Solar/Lunar engines -> Ordered Namayogam segments |
| 8 | Karana Engine | `karana.py` | `engines.ts` | Civil day (`00:00–23:59 IST`) + Solar/Lunar engines -> All 2–3 Karana transitions |
| 9 | Nine Planet Engine | `planets.py` | `engines.ts` | *Ahargaṇa* + *Grahavākya* tables -> 9-planet Vakya longitudes, Rasis & retrograde state |
| 10 | Traditional Sunrise & Sunset Engine | `sunrise_sunset.py` | `engines.ts` | Date + `(lat, lon, tz)` + Vakya Sun -> Sunrise, Sunset, *Carāntara*, *Dinārdha* |
| 11 | Tamil Calendar Conversion Engine | `tamil_calendar.py` | `engines.ts` | Date + location + Solar/Sunrise engines -> Tamil Year, Month, Day, Sankranti |
| 12 | Daily Timings Engine | `daily_timings.py` | `engines.ts` | Weekday + Sunrise/Sunset + Tithi + Nakshatra -> Rahu, Yama (D/N), Kuligai, Nalla, Gowri, Amirtha Kalam, Durmuhurtham, Amritadi, Nethiram, Jeevan, Soolam, Nokku Naal |
| 13 | Validation & Testing Engine | `validation.py` | `validation.ts` | Manifest + Benchmarks + Engine outputs -> Pass/Fail provenance, checksum & parity report |

## 3. Cross-Platform Python <-> TypeScript Parity Guarantee (Phase C)
- **Single Immutable Table Asset:** Both Python and TypeScript read the exact same verified JSON table files under `engines/pure-vakya/data/`.
- **Zero External Astronomy Libraries:** Pure IEEE-754 64-bit arithmetic (`+`, `-`, `*`, `/`, `floor`, table lookups, classical trigonometry) guarantees identical rounding behavior across Python 3.12 and Node/V8/Chrome.
- **Strict Isolation During Development:** No existing file under `services/astrology-engine/app/`, `services/api/`, `packages/shared-utils/`, or `apps/` imports `engines/pure-vakya` until Phase E approval.
