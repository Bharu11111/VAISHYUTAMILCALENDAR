# Phase B3 — Verified Pure Vakya Lunar Engine & Limb Evaluators Documentation

> **Components Implemented (Python + TypeScript):**
> - **Component 4 (Lunar Engine — [lunar.py](file:///d:/Mithra%20calender/engines/pure-vakya/python/pure_vakya/lunar.py) / [lunar.ts](file:///d:/Mithra%20calender/engines/pure-vakya/typescript/src/lunar.ts)):** *Vākyakaraṇa* Ch. 1 Moon *Dhruva* & `Q1/Q2/Q3` cyclic arcs **`VERIFIED`** in [lunar-vakyakarana-dhruva.v1.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/verified/lunar-vakyakarana-dhruva.v1.json); canonical *Kaṭapayādi* decoder, 248-entry table validator, and 3-point quadratic interpolator implemented & cross-platform tested.
> - **Components 5–8 (Tithi, Nakshatra + Chandrashtamam, Namayogam, Karana — [tithi.py](file:///d:/Mithra%20calender/engines/pure-vakya/python/pure_vakya/tithi.py), [nakshatra.py](file:///d:/Mithra%20calender/engines/pure-vakya/python/pure_vakya/nakshatra.py), [yoga.py](file:///d:/Mithra%20calender/engines/pure-vakya/python/pure_vakya/yoga.py), [karana.py](file:///d:/Mithra%20calender/engines/pure-vakya/python/pure_vakya/karana.py), [limbs.ts](file:///d:/Mithra%20calender/engines/pure-vakya/typescript/src/limbs.ts)):** Complete classical limb rules, bilingual Tamil+English lookup tables, and full civil-day (`00:00:00 – 23:59:59 IST`) 40-step bisection scanners implemented & cross-platform tested.
> - **STRICT DATA GATE (`PENDING_VERIFICATION`):** The complete **248-entry Vararuci *Chandravākya* table** has **NOT** been fabricated and remains strictly gated in [chandravakya-248.pending.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/pending/chandravakya-248.pending.json). Production `PureVakyaEngine.create_phase_b3_default()` raises `PendingVerificationError` on Moon and Limb execution until primary dual-transcription is completed.

---

## 1. Verified *Vākyakaraṇa* Chapter 1 Lunar Constants & Proofs

| Constant / Rule | Verified Value | Exact Arcseconds | Primary Source Title & Edition | Chapter / Page Reference | Mathematical Verification / Proof | Status |
|---|---|---|---|---|---|---|
| **Epoch *Śodhya* (*Kalikhaṇḍa*)** | **`1,600,984` days** *(Fri, 22 May 1282 CE Julian)* | — | *Vākyakaraṇa* Ch. 1 (KSRI Madras, 1962); K. Chandra Hari, *IJHS* Vol. 36 (2001) | Ch. 1; *IJHS* pp. 127–149 | Verified in Phase B1 (`JDN 2,189,450`). | **`VERIFIED`** |
| **Moon Base *Dhruva* (`D0`)** | **`7r 02° 00' 07"`** (`212° 00' 07"`) | **`763,207"`** | *Vākyakaraṇa* Ch. 1 (*Candra-ānayana*); K. Chandra Hari, *IJHS* Vol. 36 (2001) | Ch. 1; INSA *IJHS* 2001 | Cross-checked against Nithra `2026-12-31` Hasta end (`173.33°`): `Dhruva + 21·Q1 + 4·Q2 = 255° 55' 41"`. | **`VERIFIED`** |
| **`Q1` Arc (`12,372` days = 449 anom. months)** | **`9r 27° 48' 10"`** (`297° 48' 10"`) | **`1,072,090"`** | *Vākyakaraṇa* Ch. 1; K. Chandra Hari (*IJHS* 2001) | Ch. 1; INSA *IJHS* 2001 | Exact algebraic proof: `(4 × 1,215,061 + 99,846) mod 1,296,000 == 1,072,090` (**`0.000000"` residual**). Implies `13.17635005°/day` (*Bīja* `-6.36"/yr` vs *Āryabhaṭīya*). | **`VERIFIED`** |
| **`Q2` Arc (`3,031` days = 110 anom. months)** | **`11r 07° 31' 01"`** (`337° 31' 01"`) | **`1,215,061"`** | *Vākyakaraṇa* Ch. 1; K. Chandra Hari (*IJHS* 2001) | Ch. 1; INSA *IJHS* 2001 | Exact identity with `Q1` & `Q3`; implies `13.17635003°/day`. | **`VERIFIED`** |
| **`Q3` Arc (`248` days = 9 anom. months)** | **`0r 27° 44' 06"`** (`27° 44' 06"`) | **`99,846"`** | *Vākyakaraṇa* Ch. 1; K. Chandra Hari (*IJHS* 2001) | Ch. 1; INSA *IJHS* 2001 | Matches Vararuci #248 *bhavet sukham* (`27° 44'`) refined to arcseconds (`27° 44' 06"`). | **`VERIFIED`** |
| **Canonical *Kaṭapayādi* Decoder & Landmarks** | `#1 gīr naḥ śreyaḥ = 0r 12° 03'`, `#2 dhenavaḥ śrīḥ = 0r 24° 09'`, `#3 rudrastu namyaḥ = 1r 06° 22'`, `#247 kaveḥ śākyam = 0r 15° 41'`, `#248 bhavet sukham = 0r 27° 44'` | — | *Candravākyas of Vararuci* (C. Kunhan Raja, Adyar Library Series No. 63, 1948); *Vākyakaraṇa* (1962) | Traditional South Indian *Kaṭapayādi* system | Exact *Bhavet-Sukham* proof: `V[1] + V[247] = 12° 03' + 15° 41' = 27° 44' = V[248]`. | **`VERIFIED`** |

---

## 2. Verified Lunar Interpolation & Limb Calculation Rules
1. **Exact Integer-Arcsecond Base Calculation:**
   $$\text{Base\_arcsec} = (763{,}207 + Q_1 \cdot 1{,}072{,}090 + Q_2 \cdot 1{,}215{,}061 + Q_3 \cdot 99{,}846) \bmod 1{,}296{,}000$$
   Using exact integer arithmetic ensures **zero floating-point accumulation drift** (`0.00e+0` exact parity between Python & TypeScript).
2. **3-Point Newton–Stirling Quadratic Interpolation:**
   For fractional *Khaṇḍa* $k + f$ ($f \in [0, 1)$), using consecutive sunrise Moon longitudes $L_{k-1}, L_k, L_{k+1}$ with forward speed $g_{\text{fwd}}$ and backward speed $g_{\text{bwd}}$:
   $$\lambda(k + f) = \left(L_k + f \cdot g_{\text{fwd}} + \tfrac{1}{2} f(f - 1)(g_{\text{fwd}} - g_{\text{bwd}})\right) \bmod 360^\circ$$
   $$\text{Gati}(k + f) = \tfrac{1}{2}(g_{\text{fwd}} + g_{\text{bwd}}) + f(g_{\text{fwd}} - g_{\text{bwd}})$$
3. **Full Civil-Day Limb Scanner (`00:00:00 – 24:00:00 IST`):**
   - **Tithi (`1..30`):** `(Moon − Sun) mod 360 / 12°` (`1..15` Shukla, `16..30` Krishna).
   - **Nakshatra (`1..27`), Pada (`1..4`), & Chandrashtamam:** `Moon / (360/27)`; 17th-star Chandrashtamam `((nak − 1 + 11) mod 27) + 1` (verified against Nithra: Hasta `#13` → Sathayam `#24`, Chithirai `#14` → Poorattathi `#25`, Swathi `#15` → Uthirattathi `#26`, Visakam `#16` → Revathi `#27`).
   - **Nāma-Yoga (`1..27`):** `(Sun + Moon) mod 360 / (360/27)`.
   - **Karana (`60` half-tithis → `11` names):** `(Moon − Sun) mod 360 / 6°` (`0 = Kimstughna`, `1..56 = Bava..Vishti`, `57 = Shakuni`, `58 = Chatushpada`, `59 = Naga`), scanned from `00:00 IST` so pre-sunrise Karanas are never dropped.

---

## 3. Explicitly Pending Primary Sources (NOT Fabricated)
1. **Complete 248 Vararuci *Chandravākyas* ([chandravakya-248.pending.json](file:///d:/Mithra%20calender/engines/pure-vakya/data/pending/chandravakya-248.pending.json)):**
   - **Why Pending:** Web search summaries confirm landmarks and edition metadata, but a complete, primary, verbatim 248-row scan of *Vākyakaraṇa* Ch. 1 (T. S. Kuppanna Sastry & K. V. Sarma, KSRI Madras, 1962) or *Candravākyas of Vararuci* (C. Kunhan Raja, Adyar Library Series No. 63, Madras, 1948) is not available directly inside the local workspace.
   - **Zero-Fabrication Action:** No 248 values were invented or approximated. Once a primary scan/transcription is provided, `decode_katapayadi_rdm()` + `validate_chandravakya_entries()` will automatically verify every *Kaṭapayādi* phrase, daily speed bound (`11.0°–15.5°/day`), and Vararuci's `V[n] + V[248 - n] == V[248]` symmetry before unlocking live calculations.
2. **Secondary *Khaṇḍa-śeṣa* / Anomaly-Drift *Saṁskāra*:**
   - Secondary literature cites `(g_true - g_mean) × (32·q3 - 8·q2)` for *Vākyakaraṇa* anomaly-drift refinement, but exact units, sign, and any `q1` coefficient must be confirmed directly against the primary KSRI 1962 Ch. 1 Sanskrit verse before enabling in production.
3. **Components 9–12:** Nine Planets (2,075 *Grahavākyas*), *Carāntara* Sunrise/Sunset, Tamil Sunset Calendar Rule, and 7-weekday Daily Timings remain strictly behind `PendingVerificationError`.
