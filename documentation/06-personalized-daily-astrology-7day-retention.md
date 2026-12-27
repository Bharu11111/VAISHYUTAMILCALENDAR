# Phase 2 Architecture & Database Plan: Personalized Daily Astrology Report (7-Day Retention)

**Project:** Mithra Tamil Calendar (`mithra-tamil-calendar`)  
**Phase:** Phase 2 — Architecture & Database Planning ONLY  
**Status:** Planning Blueprint (No Google Cloud resources provisioned, no billing enabled, no live database or services created)  
**Timezone Standard:** UTC stored internally (`TIMESTAMPTZ`), evaluated & displayed in `Asia/Kolkata` (IST)

---

## 1. Module Purpose & Scope

This module delivers a **deeply personalized daily astrology report** calculated uniquely for each subscriber who has provided complete birth details (Date of Birth, Exact Birth Time, and Birth Place).

> **Clear Distinction:** Unlike the General 12-Rasi or 27-Nakshatra daily horoscopes (which are shared across all users of a sign), this module combines each user's **individual natal chart**, **4-level Vimshottari Dasha**, and **daily planetary transits (Gochara)** on the target IST date.

To protect user privacy, keep Cloud SQL storage lean, and prevent unbounded historical table bloat, every generated personalized daily report follows a **strict 7-day rolling retention policy** (`expires_at = created_at + 7 days`), while permanent user birth data, natal charts, payment records, and astrology rules remain untouched forever.

---

## 2. Multi-Factor Astrology Calculation Engine Architecture

All calculations are executed exclusively by Mithra's own Python/FastAPI **Astrology Engine** (`services/astrology-engine`, Thirukanitham + Chitrapaksha Lahiri Ayanamsa — zero third-party astrology APIs).

### 2.1 Combined Input Factors (Mandatory Before Report Generation)

```mermaid
flowchart TD
    A["Permanent User Birth Details\n(DOB, Time, Lat/Lon, TZ)"] --> B["Permanent Natal Horoscope Baseline\n(D1 Rasi, D9 Navamsa, Natal Moon,\nHouse Lordships, Birth Dasha Balance)"]
    C["Target Date (report_date_ist)\n& User Current Location"] --> D["Daily Ephemeris Engine\n(Thirukanitham + Lahiri Ayanamsa)"]

    B --> E["4-Level Vimshottari Dasha Resolver\n1. Mahadasha\n2. Bhukti / Antardasha\n3. Pratyantardasha\n4. Sookshma Dasha (incl. intra-day shift)"]
    D --> F["Daily Planetary Transits (Gochara)\n(9 Grahas: Rasi, Nakshatra, Pada, Retrograde)"]
    D --> G["Daily Panchangam & Muhurtham Windows\n(Nalla Neram, Gowri, Rahu, Yamagandam, Hora)"]

    B --> H["Natal × Transit Relationship Analyzer\n(House from Natal Moon & Lagna,\nChandrashtamam, Vedha, Aspects/Drishti,\nFunctional Benefic/Malefic Dasha Lords)"]
    F --> H
    E --> H

    H --> I["Deterministic Rule & Synthesis Engine\n(Permanent Astrology Rule Templates)"]
    G --> I
    I --> J["17-Section Bilingual Daily Report\n(Tamil Primary + English Secondary)"]
    J --> K["Cloud SQL PostgreSQL\ncreated_at & expires_at = +7 Days\nUNIQUE(user_id, report_date_ist)"]
    J -. "Optional on-demand PDF" .-> L["Google Cloud Storage\n7-Day Lifecycle Auto-Delete"]
```

### 2.2 Calculation Steps
1. **Natal Baseline Retrieval (Permanent):** Load cached natal planetary longitudes, Lagna, Moon Nakshatra/Pada, D1/D9 charts, and birth Dasha balance from `user_natal_horoscopes` (recomputed only if the user updates birth details or `engine_version` upgrades).
2. **4-Level Vimshottari Dasha Resolution:** Compute exact active Dasha hierarchy at sunrise (`06:00 IST`) and detect any intra-day **Sookshma Dasha** transition window on `report_date_ist`:
   - Level 1: **Mahadasha** (6–20 years)
   - Level 2: **Bhukti / Antardasha**
   - Level 3: **Pratyantardasha**
   - Level 4: **Sookshma Dasha** (fine-grained daily/hourly sub-period influencing favourable/avoidable timings)
3. **Daily Gochara (Transits):** Compute sidereal (Lahiri) positions for Surya, Chandra, Chevvai, Budhan, Guru, Sukran, Sani, Rahu, and Ketu on `report_date_ist`.
4. **Natal × Transit Relationship Synthesis:**
   - Transit house placement relative to **Natal Moon (Chandra Lagna)** and **Natal Lagna**.
   - Classical transit conditions: **Chandrashtamam** (Moon in 8th from Natal Moon), **Vedha** (obstruction cancellation), Guru Bala, Sade Sati / Ashtama Sani, Rahu-Ketu axis impact.
   - Transit aspects (*Drishti*) onto natal planets and active Mahadasha/Bhukti/Pratyantardasha/Sookshma lords.
   - Functional benefic vs malefic strength of active Dasha lords for the user's Lagna.
5. **17-Section Bilingual Synthesis:** Map the combined astrological score vector against permanent, astrologer-approved Tamil & English rule templates (`astrology_daily_interpretation_rules`).

### 2.3 Exact 17 Daily Report Sections (Structured Schema)

Every generated report stores all 17 required sections cleanly in bilingual (`ta` / `en`) format:

| # | Section Key | Content Description |
| :---: | :--- | :--- |
| 1 | `general` | Overall daily outlook combining Dasha + Gochara + Natal relationship |
| 2 | `career` | Job, workplace, superiors, promotions, interviews (10th house & Dasha lord) |
| 3 | `business` | Trade, partnerships, client deals, risk caution (7th/11th house & Budhan/Guru) |
| 4 | `finance` | Cashflow, expenses, investment caution (2nd/11th/12th house & Dhana yogas) |
| 5 | `family` | Domestic harmony, parents, elders, home matters (2nd/4th house & Chandra) |
| 6 | `marriage` | Spouse harmony, relationships, alliances (7th house & Sukran/Guru) |
| 7 | `education` | Studies, exams, focus, research (4th/5th house & Budhan) |
| 8 | `health` | Energy, stress, digestion/sleep caution (1st/6th/8th house & Lagna lord) |
| 9 | `fortune` | Luck, spiritual grace, unexpected gains (9th house & Bhagya lord) |
| 10 | `lucky_number` | Auspicious daily number(s) derived from active benefic lords & Tara Bala |
| 11 | `lucky_colour` | Auspicious daily colour(s) aligned with supportive planetary lords |
| 12 | `avoid_number` | Number(s) associated with afflicted/Chandrashtamam/8th-lord influences |
| 13 | `avoid_colour` | Colour(s) to avoid for major meetings or decisions today |
| 14 | `daily_remedy` | Practical daily Vedic/Tamil observance (e.g., lighting lamp, charity, fasting tip) |
| 15 | `temple_remedy` | Specific deity/Navagraha temple darshan recommendation |
| 16 | `mantra` | Short daily Tamil/Sanskrit sloka or Gayatri mantra with repetition guidance |
| 17 | `favourable_avoidable_times` | Combined Favourable windows (Nalla Neram, Gowri, Abhijit, supportive Sookshma Dasha) & Avoidable windows (Rahu Kalam, Yamagandam, Kuligai, Durmuhurtham, afflicted Sookshma window) |

---

## 3. Data Separation: Permanent vs. 7-Day Ephemeral Data

| Category | Tables / Storage | Retention Rule | Deletion Behavior |
| :--- | :--- | :--- | :--- |
| **PERMANENT (Protected)** | `users`, `user_birth_details`, `user_natal_horoscopes` | Retained until user requests account deletion | **NEVER deleted** by the 7-day cleanup job |
| **PERMANENT (Financial)** | `user_subscriptions`, `payment_transactions`, `subscription_payments` | Retained per accounting & statutory tax policy | **NEVER deleted** by the 7-day cleanup job |
| **PERMANENT (Astrology Rules)** | `astrology_daily_interpretation_rules`, `calculation_engine_versions` | Retained permanently (versioned) | **NEVER deleted** by the 7-day cleanup job |
| **EPHEMERAL (7-Day Reports)** | `personalized_daily_astrology_reports` | **Exactly 7 days** (`expires_at = created_at + INTERVAL '7 days'`) | Hard-deleted automatically once `expires_at <= NOW()` |
| **EPHEMERAL (7-Day PDFs)** | GCS Bucket `gs://mithra-daily-reports-ephemeral/` | **Exactly 7 days** from object creation | Auto-deleted by GCS Object Lifecycle rule (`age: 7`) **and** cleanup job |
| **MINIMAL OPERATIONAL LOGS** | `daily_report_retention_logs` | 90–180 days (operational audit only) | Stores **ONLY** counts, durations, and job status — **zero PII, zero user IDs, zero report content** |

---

## 4. Database Design & Constraints (Cloud SQL PostgreSQL 16)

Full SQL DDL blueprint is prepared in [personalized_daily_astrology_7day.sql](file:///d:/Mithra%20calender/database/schemas/personalized_daily_astrology_7day.sql).

### Key Guarantees Enforced at the Database Layer
1. **Exact 7-Day Expiry Invariant:**
   - Every row in `personalized_daily_astrology_reports` has `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()` and `expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days')`.
   - Enforced with a table constraint:
     `CHECK (expires_at = created_at + INTERVAL '7 days')`
2. **Duplicate Prevention (Idempotency):**
   - `UNIQUE (user_id, report_date_ist)` prevents duplicate reports for the same user and IST date even under concurrent requests or retry storms.
   - Additional `idempotency_key` column supports safe `INSERT ... ON CONFLICT (user_id, report_date_ist) DO NOTHING`.
3. **Zero Foreign-Key Cascade Risk to Permanent Data:**
   - `personalized_daily_astrology_reports` references `users(id)` and `user_natal_horoscopes(id)` via outbound FKs (`ON DELETE CASCADE` only if the user deletes their account). Deleting a report row **never** touches `user_birth_details`, `user_natal_horoscopes`, or `payment_transactions`.
4. **High-Efficiency Cleanup & Read Indexing:**
   - `idx_pdr_expires_at` B-tree index on `(expires_at ASC)` allows the hourly Cloud Run cleanup job to locate expired rows in milliseconds without full-table scans.
   - `idx_pdr_user_date_active` composite index on `(user_id, report_date_ist DESC, expires_at)` optimizes user 7-day history queries.
5. **Database-Level Expiry Access Block (RLS):**
   - Row Level Security policy on `personalized_daily_astrology_reports` enforces:
     `user_id = current_user_id AND expires_at > NOW()`
   - Even if an application bug omits the `expires_at > NOW()` filter, PostgreSQL itself refuses to return expired reports.

---

## 5. Automated 7-Day Deletion Architecture (Cloud Scheduler + Cloud Run + GCS)

```mermaid
sequenceDiagram
    participant CS as Cloud Scheduler\n(Hourly at :15 IST)
    participant CR as Cloud Run Cleanup Job\n(sa-report-cleanup)
    participant SQL as Cloud SQL PostgreSQL
    participant GCS as Cloud Storage Bucket\n(7-Day Lifecycle Rule)
    participant LOG as daily_report_retention_logs\n(Non-PII Metrics Only)

    CS->>CR: Authenticated OIDC POST /internal/jobs/cleanup-expired-daily-reports
    loop Batches of 1,000 rows until 0 remain
        CR->>SQL: DELETE FROM personalized_daily_astrology_reports\nWHERE ctid IN (SELECT ctid ... WHERE expires_at <= NOW() LIMIT 1000)\nRETURNING pdf_gcs_object_path
        SQL-->>CR: Deleted row count + optional PDF object paths
        opt If PDF paths were returned
            CR->>GCS: Batch delete expired PDF objects
        end
    end
    Note over GCS: GCS Object Lifecycle Policy (age >= 7 days -> Delete)\nacts as an automatic cloud-native safety net for any orphaned PDFs
    CR->>LOG: INSERT run_id, deleted_row_count, deleted_pdf_count, duration_ms, status\n(NO user_id, NO birth details, NO report text)
    CR-->>CS: 200 OK (Summary counts)
```

### Why Both Cloud Run Cleanup + GCS Lifecycle Policy?
1. **Cloud SQL Deletion (Primary):** Running hourly in bounded batches (`LIMIT 1000` per transaction) guarantees expired report content is purged within ~1 hour of `expires_at` without causing long database locks or VACUUM spikes.
2. **GCS 7-Day Object Lifecycle Policy (Defense-in-Depth):**
   ```json
   {
     "lifecycle": {
       "rule": [
         {
           "action": { "type": "Delete" },
           "condition": {
             "age": 7,
             "matchesPrefix": ["daily-reports/"]
           }
         }
       ]
     }
   }
   ```
   Even if a Cloud Run cleanup run encounters a transient GCS network error, Google Cloud Storage natively deletes any PDF object at day 7 with zero extra compute cost.
3. **IAM Least Privilege:** The cleanup service account (`sa-report-cleanup`) receives **only**:
   - `DELETE` on `personalized_daily_astrology_reports`
   - `INSERT` on `daily_report_retention_logs`
   - `storage.objects.delete` scoped strictly to the ephemeral reports bucket
   - **Zero** `DELETE` or `UPDATE` permissions on `user_birth_details`, `user_natal_horoscopes`, `payment_transactions`, or `astrology_daily_interpretation_rules`.

---

## 6. API Access Control & Expiry Enforcement (Phase 3 Contract)

All endpoints live under `/api/v1/astrology/personalized-daily` and require a verified Firebase ID token + active subscription check:

| Endpoint | Method | Behavior & Expiry Guarantee |
| :--- | :---: | :--- |
| `/api/v1/astrology/personalized-daily/today` | `GET` | Fetches today's (`Asia/Kolkata`) report where `expires_at > NOW()`. Triggers idempotent on-demand generation if subscribed & birth details are complete. |
| `/api/v1/astrology/personalized-daily/history` | `GET` | Returns **only** the user's non-expired reports (`expires_at > NOW()`, max 7 days) ordered by `report_date_ist DESC`, including `expires_at` so the UI can show *"Available for X more days"*. |
| `/api/v1/astrology/personalized-daily/{report_date}` | `GET` | Returns the specific IST date report **only** if `expires_at > NOW()`. If expired or deleted, returns **`410 Gone`** with a clear message (*"Daily astrology reports are retained for 7 days and have expired."*). |
| `/api/v1/astrology/personalized-daily/{report_date}/pdf` | `GET` | Generates (on-demand) or fetches a short-lived GCS Signed URL whose expiration is strictly `MIN(15 minutes, expires_at - NOW())` — never valid after the 7-day report expiry. |
| `/internal/jobs/cleanup-expired-daily-reports` | `POST` | Internal Cloud Run endpoint restricted to Cloud Scheduler OIDC token (not exposed to public API Gateway). |

---

## 7. Operational Logging & Privacy Rules

- **Allowed in `daily_report_retention_logs`:** `run_id`, `started_at`, `finished_at`, `deleted_report_count`, `deleted_pdf_count`, `batches_executed`, `status` (`SUCCESS` / `PARTIAL` / `FAILED`), `error_code` (generic code only).
- **Strictly Forbidden in Logs (Cloud Logging & SQL logs):**
  - User names, mobile numbers, or emails
  - Date of birth, birth time, birth place, or natal coordinates
  - Any personalized prediction text, remedies, mantras, or PDF signed URLs

---

## 8. Phase 2 Planning Checklist & Open Decisions Before Phase 3

| # | Decision Needed Before Implementation | Recommended Default |
| :---: | :--- | :--- |
| **P1** | **PDF Generation Strategy** | Generate PDFs **on-demand** when the user taps "Download PDF" (and cache in GCS for the remaining days of the 7-day window) rather than pre-generating PDFs for every user every night — saves ~80% Cloud Run CPU & GCS cost. |
| **P2** | **Sookshma Dasha Intra-Day Shifts** | When a user's Sookshma Dasha changes mid-day (e.g., at 14:20 IST), store both the primary morning period and the shift timestamp inside `active_dasha_snapshot` so `favourable_avoidable_times` reflects both windows accurately. |
| **P3** | **Relationship to Existing 30-Day Subscription** | Confirm whether the existing ₹30 / 30-day Rasi/Nakshatra Horoscope keeps its 30-day history while **Personalized Birth-Chart Daily Reports** strictly use this **7-day retention** policy (recommended: keep them clearly separated in schema and UI). |
| **P4** | **Single Database Platform Alignment** | Confirm **Cloud SQL PostgreSQL** (per Master Blueprint & this prompt) as the primary database before Phase 3 provisioning begins. |
