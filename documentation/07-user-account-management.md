# Phase 2 Architecture & Database Plan: User Account Management

**Project:** Mithra Tamil Calendar (`mithra-tamil-calendar`)  
**Phase:** Phase 2 — Architecture, Database, API & Security Planning ONLY  
**Status:** Planning Blueprint (Zero cloud resources provisioned, zero Firebase connected, zero frontend files modified, zero migrations executed)  
**Auth Provider:** Firebase Authentication (Phone OTP)  
**Primary Database:** Google Cloud SQL — PostgreSQL 16  
**Retention Alignment:** 7-Day Ephemeral Retention for Personalized Daily Astrology Reports (see [06-personalized-daily-astrology-7day-retention.md](./06-personalized-daily-astrology-7day-retention.md))

---

## 1. Complete Page Map (All 17 Required Pages)

Every user account workflow works consistently across **Website (`apps/user-web`)** and **Android App (`apps/mobile` via Capacitor)** in both **Tamil (Primary)** and **English (Secondary)**.

| # | Page Name | Planned Route | Auth Required | Premium Guard | Purpose & Key Elements |
| :---: | :--- | :--- | :---: | :---: | :--- |
| 1 | **User Registration** | `/auth/register` | No | No | Name (Required), Mobile Number (Required), OTP Trigger; Optional Rasi, Nakshatra, DOB, Location (never forces birth time/place at signup) |
| 2 | **Login using Mobile OTP** | `/auth/login` | No | No | Indian E.164 (`+91`) mobile input, Firebase reCAPTCHA / Play Integrity verification, consent links to Privacy/Terms |
| 3 | **OTP Verification** | `/auth/verify-otp` | Pending | No | 6-digit OTP entry, 60-second resend cooldown, retry counter (max 5 attempts), backend token verification (`/api/v1/auth/verify-token`) |
| 4 | **Forgot / Change Mobile Number** | `/account/change-mobile` | Yes (or Recovery) | No | Two-step flow: re-verify current session/OTP (or support-assisted recovery if SIM lost), verify new mobile OTP via Firebase, check duplicate mobile conflict, revoke old device tokens |
| 5 | **My Profile** | `/account/profile` | Yes | No | Display/edit Name, masked Mobile Number, Language (`ta`/`en`), Default Panchangam Location, Optional Rasi & Nakshatra, Account Created Date |
| 6 | **My Birth Details** | `/account/birth-details` | Yes | No | Progressive private form: DOB, Exact Birth Time, Birth Place (autocomplete -> Lat/Lon/Timezone), Gender; saving triggers natal baseline recalculation |
| 7 | **My Horoscope** | `/account/horoscope` | Yes | Scope-gated | Displays General Rasi, Nakshatra, or Natal Birth Chart overview; explicitly states scope when birth time is not provided |
| 8 | **My Daily Astrology Reports** | `/account/daily-reports` | Yes | **Yes (Server Checked)** | Lists **only non-expired** Personalized Daily Astrology Reports (`expires_at > NOW()`, max 7 days), displays remaining days countdown, optional short-lived PDF download, clear expired notice for older dates |
| 9 | **Subscription & Payment History** | `/account/subscriptions` | Yes | No | Active & expired plans (₹30/30d Daily Horoscope, Personalized Reports, ₹10 Biodata PDFs), renewal status, GST/invoice receipts, transaction status (`SUCCESS`/`FAILED`/`REFUNDED`) |
| 10 | **Account Settings** | `/account/settings` | Yes | No | Language, Default Location, Active Devices list, Sign Out All Devices, Change Mobile link, Delete Account link, Legal Policy links |
| 11 | **Notification Preferences** | `/account/notifications` | Yes | Plan-aware | Granular toggles: Daily Panchangam, Festivals, Vratham, Chandrashtamam, 12:00 AM IST Horoscope, Personalized Report Ready; OS permission check & FCM token sync |
| 12 | **Help & Support** | `/support` | Optional | No | Bilingual FAQs, support ticket form (OTP/Login, Payments, Biodata PDF, Panchangam, Account Deletion), official support email/phone, ticket history for signed-in users |
| 13 | **Logout** | `/account/logout` (Action / Confirm Modal) | Yes | No | Clears local tokens, deactivates current `user_devices` FCM token, optionally revokes refresh tokens across all devices |
| 14 | **Delete Account** | `/account/delete` (and public Web URL for Play Store) | Yes (Fresh OTP) | No | Accessible on **both Website & Android App**; requires fresh OTP re-verification (< 5 min), displays explicit list of deleted personal data vs legally preserved payment records, irreversible confirmation |
| 15 | **Privacy Policy** | `/legal/privacy-policy` | No | No | Bilingual versioned policy: birth data encryption/privacy, 7-day report auto-deletion, explicit location consent, zero PII in analytics |
| 16 | **Terms and Conditions** | `/legal/terms` | No | No | Bilingual versioned terms: Thirukanitham guidance disclaimer, account rules, subscription & marketplace terms |
| 17 | **Refund Policy** | `/legal/refund-policy` | No | No | Bilingual versioned refund/cancellation terms for ₹10 Biodata PDF, ₹30 Subscription, and Astrologer Ads |

---

## 2. End-to-End User Account Page Flow

```mermaid
flowchart TD
    START["Guest User (Web / Android)"] --> CHOICE{"Existing Account?"}
    CHOICE -- "New User" --> REG["1. User Registration\n(Name + Mobile + Optional Rasi/Nakshatra)"]
    CHOICE -- "Returning User" --> LOGIN["2. Login using Mobile OTP"]
    REG --> OTP["3. OTP Verification\n(Firebase Phone Auth + 60s Cooldown)"]
    LOGIN --> OTP
    OTP --> VERIFY["Backend POST /api/v1/auth/verify-token\n(Verify Firebase ID Token -> Upsert Cloud SQL User)"]
    VERIFY --> HUB["My Profile / Account Hub"]

    HUB --> PROF["5. My Profile"]
    HUB --> BIRTH["6. My Birth Details\n(Private DOB/Time/Place)"]
    BIRTH --> HORO["7. My Horoscope\n(Natal Baseline)"]
    HUB --> REPORTS["8. My Daily Astrology Reports\n(Server Entitlement Guard +\nStrict 7-Day Non-Expired Filter)"]
    HUB --> SUBS["9. Subscription & Payment History"]
    HUB --> SETTINGS["10. Account Settings"]
    SETTINGS --> CHANGE_MOB["4. Forgot / Change Mobile Number\n(Fresh OTP + Conflict Check)"]
    SETTINGS --> NOTIF["11. Notification Preferences\n(FCM Device Sync)"]
    SETTINGS --> SUPPORT["12. Help & Support"]
    SETTINGS --> LEGAL["15–17. Privacy / Terms / Refund Policies"]
    SETTINGS --> LOGOUT["13. Logout\n(Revoke Device FCM + Clear Session)"]
    SETTINGS --> DEL["14. Delete Account (Web & Android)\n(Fresh OTP Re-Auth -> Purge PII +\nPreserve Legal Payment Archive)"]
```

---

## 3. Authentication, Session Management & Authorization Architecture

### 3.1 Clean Separation: Firebase Auth vs. Cloud SQL PostgreSQL
- **Firebase Authentication** is the sole authentication identity provider:
  - Handles Phone OTP SMS delivery, anti-abuse protection (reCAPTCHA Enterprise on Web, Play Integrity API on Android via Firebase App Check), and signed RS256 ID tokens (`firebase_uid`).
  - Configured with SMS region allowlist (India `+91` + approved diaspora countries), resend cooldown (60 seconds), max 5 OTP sends per phone per 24h, and GCP billing budget alerts.
- **Cloud SQL PostgreSQL** is the authoritative source for all user profiles, birth details, subscriptions, entitlements, preferences, and reports:
  - Every `users` row maps `1:1` to `firebase_uid TEXT UNIQUE NOT NULL`.
  - No passwords or raw OTP codes are ever stored in Cloud SQL.

### 3.2 Secure Session Management
1. **Token Verification on Every Request:** FastAPI backend middleware verifies the `Authorization: Bearer <firebase_id_token>` header using the Firebase Admin SDK (`auth.verify_id_token(token, check_revoked=...)`).
2. **Short-Lived Access + Revocation Check:**
   - Standard reads use 1-hour Firebase ID tokens.
   - **Sensitive operations** (`PUT /account/birth-details`, `POST /account/change-mobile`, `POST /account/delete-request`, `POST /account/logout-all`) require `check_revoked=True` AND a **recent authentication check (`auth_time` within the last 5 minutes)** so a stolen long-lived device cannot hijack or delete an account.
3. **Android vs. Web Token Handling:**
   - **Website:** Firebase JS SDK in memory / IndexedDB (or optional backend `HttpOnly; Secure; SameSite=Lax` Firebase session cookie). Never store sensitive birth data or secrets in `localStorage`.
   - **Android (Capacitor):** Native Firebase Auth SDK / secure OS keystore via Capacitor bridge.
4. **Device Session Tracking (`user_devices`):** Registers each logged-in Web/Android device with its FCM token so single-device logout disables push only on that device, while "Logout All Devices" calls `auth.revoke_refresh_tokens(firebase_uid)` and deactivates all `user_devices` rows.

### 3.3 Strict Separation: Login Status vs. Premium Access Verification

> **Non-Negotiable Security Rule:** Being logged in (`is_authenticated = true`) **NEVER** unlocks paid features.

- **Authentication Layer (`require_authenticated_user`):** Only verifies *who* the user is (`firebase_uid -> users.id`, `account_status = 'ACTIVE'`). Grants access to Profile, Birth Details, Settings, Support, and Free Calendar/Panchangam features.
- **Premium Entitlement Layer (`require_active_entitlement(plan_code)`):** Runs **independently on the backend** for every paid endpoint (Personalized Daily Reports, Daily Horoscope History, Paid PDF Downloads):
  1. Queries Cloud SQL `user_subscriptions` joined to verified `payment_transactions` (`payment_status = 'SUCCESS'` verified via Razorpay webhook/signature).
  2. Verifies `subscription_status = 'ACTIVE' AND current_period_end_utc > NOW()`.
  3. Returns `403 Forbidden` with `{ "error_code": "SUBSCRIPTION_REQUIRED", "plan_code": "..." }` if unpaid or expired.
  4. Never trusts frontend booleans (`isSubscribed: true`) or unverified client claims.

---

## 4. Account Deletion Workflow & Data Retention Policy (Web & Android)

Google Play strictly requires that any Android app supporting account creation must offer **in-app account deletion** AND a **public web URL** where users can request account deletion without reinstalling the app.

### 4.1 Dual-Channel Deletion Flow (Website & Android App)
1. **Entry Points:**
   - **Android App:** `More -> Account Settings -> Delete Account`
   - **Website (Signed-in):** `My Account -> Account Settings -> Delete Account`
   - **Public Web Deletion Portal (For Play Store Listing):** `https://app.<domain>/account/delete` (prompts OTP login -> lands directly on Delete Account confirmation).
2. **Step-by-Step Safeguards:**
   - **Step 1 (Disclosure Screen):** Clearly explains in Tamil & English what is permanently erased immediately vs. what statutory payment/GST records must be preserved separately by law, and notes that active subscriptions will not auto-renew.
   - **Step 2 (Fresh OTP Re-Authentication):** Requires a fresh Mobile OTP verification (`auth_time <= 5 minutes`).
   - **Step 3 (Explicit Confirmation):** User selects optional reason and confirms irreversible deletion.
   - **Step 4 (Atomic Backend Deletion Pipeline via Cloud Run + Cloud Tasks):**
     1. Records `account_deletion_requests` with `channel` (`WEBSITE` | `ANDROID_APP`) and `status = 'PROCESSING'`.
     2. Revokes Firebase refresh tokens and deletes the Firebase Auth user (`auth.delete_user(firebase_uid)`).
     3. **Permanently deletes personal & astrology data** in Cloud SQL & Cloud Storage:
        - `user_birth_details` (DOB, birth time, birth place, coordinates)
        - `user_natal_horoscopes` (calculated D1/D9 charts & birth dasha)
        - `personalized_daily_astrology_reports` + all GCS PDFs under the user's prefix
        - `biodata_profiles`, `biodata_photos` (including GCS photo & PDF objects)
        - `user_devices` (FCM tokens), `user_notification_preferences`, `user_profiles`, personal reminders/favorites/notes
        - Anonymizes the `users` tombstone row (`firebase_uid = NULL`, `mobile_e164 = NULL`, `account_status = 'DELETED'`, `deleted_at = NOW()`).
     4. **Preserves Legally Required Payment Records Separately:**
        - Copies/maintains statutory invoice records in `payment_records_legal_archive` (which has **NO** `ON DELETE CASCADE` link to `users`).
        - Retains ONLY legal accounting fields: `invoice_number`, `gateway_transaction_id`, `service_type`, `amount_inr`, `tax_amount_inr`, `currency`, `payment_status`, `paid_at_utc`, and a non-reversible `archive_account_ref` hash (zero birth details, zero astrology reports, zero active FCM/profile PII).
     5. Marks `account_deletion_requests.status = 'COMPLETED'` with step-completion booleans and sends a final non-PII completion receipt ID.

### 4.2 Expired Personalized Daily Reports (7-Day Deletion Guarantee)
- Even for active accounts, all `personalized_daily_astrology_reports` rows enforce `expires_at = created_at + INTERVAL '7 days'`.
- Hourly **Cloud Scheduler -> Cloud Run** cleanup job deletes all rows where `expires_at <= NOW()` and purges associated GCS PDFs (backed by a 7-day GCS Object Lifecycle rule).
- On account deletion, any remaining `< 7 day` reports for that user are deleted **immediately** without waiting for day 7.

---

## 5. Complete Database Schema Plan (Cloud SQL PostgreSQL 16)

Full SQL DDL blueprint is created in [user_account_management.sql](file:///d:/Mithra%20calender/database/schemas/user_account_management.sql):

| Table Name | Retention Category | Key Columns & Constraints |
| :--- | :--- | :--- |
| `users` | Tombstoned on Delete | `id UUID PK`, `firebase_uid TEXT UNIQUE`, `mobile_e164 TEXT UNIQUE`, `account_status` (`ACTIVE`/`SUSPENDED`/`DELETION_PENDING`/`DELETED`), `last_login_at`, `created_at`, `deleted_at` |
| `user_profiles` | Purged on Account Delete | `user_id PK/FK`, `display_name`, `preferred_language` (`ta`/`en`), `default_location_id`, `rasi_code` (optional 1–12), `nakshatra_code` (optional 1–27), `gender` (optional) |
| `user_birth_details` | Purged on Account Delete | `user_id PK/FK`, `birth_date`, `birth_time`, `birth_place_name`, `birth_latitude`, `birth_longitude`, `birth_timezone` — strictly private owner-only RLS |
| `user_notification_preferences` | Purged on Account Delete | `user_id PK/FK`, boolean toggles for Daily Panchangam, Festivals, Vratham, Chandrashtamam, Midnight Horoscope, Personalized Daily Report, quiet hours |
| `user_devices` | Purged on Account Delete | `id UUID PK`, `user_id FK`, `platform` (`WEBSITE`/`ANDROID_APP`), `fcm_token UNIQUE`, `device_label`, `is_active`, `last_seen_at` |
| `user_mobile_change_requests` | Short-lived (24h expiry) | `id UUID PK`, `user_id FK`, `old_mobile_e164`, `new_mobile_e164`, `status`, `expires_at` |
| `payment_records_legal_archive` | **PERMANENT (8 Years Statutory)** | `id UUID PK`, `archive_account_ref TEXT` (**NO FK CASCADE to `users`**), `invoice_number UNIQUE`, `gateway_provider`, `gateway_payment_id UNIQUE`, `service_type`, `amount_inr`, `gst_amount_inr`, `payment_status`, `paid_at_utc` |
| `account_deletion_requests` | Audit Record (Non-PII after purge) | `id UUID PK`, `archive_account_ref`, `request_channel` (`WEBSITE`/`ANDROID_APP`), `reason_code`, `otp_reverified_at`, `firebase_deleted`, `profile_purged`, `birth_data_purged`, `reports_purged`, `gcs_files_purged`, `status`, `requested_at`, `completed_at` |
| `support_tickets` | Anonymized on Account Delete | `id UUID PK`, `ticket_number UNIQUE`, `user_id FK ON DELETE SET NULL`, `category`, `subject`, `message`, `status`, `created_at` |
| `legal_policy_versions` & `user_policy_acceptances` | Versioned Audit | Tracks Privacy Policy, Terms & Conditions, and Refund Policy bilingual versions and acceptance timestamps |
| `user_auth_audit_logs` | 90–180 Days Operational | Minimal non-PII security events (login, OTP fail, mobile change, logout-all, deletion requested) |

---

## 6. REST API Specification (`/api/v1`)

### A. Authentication & Mobile Change
| Endpoint | Method | Auth / Guard | Description |
| :--- | :---: | :--- | :--- |
| `/api/v1/auth/verify-token` | `POST` | Firebase ID Token | Verifies Firebase Phone OTP token, creates or loads `users` + `user_profiles`, returns user profile + active entitlement summary (separate flags) |
| `/api/v1/auth/me` | `GET` | Authenticated | Returns current user identity, profile summary, and server-verified entitlement flags |
| `/api/v1/auth/logout` | `POST` | Authenticated | Deactivates the current device's `user_devices` FCM token |
| `/api/v1/auth/logout-all` | `POST` | Authenticated (`check_revoked=True`) | Calls Firebase `revoke_refresh_tokens`, deactivates all `user_devices` |
| `/api/v1/account/change-mobile/initiate` | `POST` | Fresh OTP (`auth_time <= 5m`) | Validates new E.164 mobile is unused and creates a 15-minute change request |
| `/api/v1/account/change-mobile/confirm` | `POST` | Fresh New-Phone Token | Verifies updated Firebase phone number, syncs `users.mobile_e164`, revokes old sessions |

### B. Profile, Birth Details, Horoscope & Daily Reports
| Endpoint | Method | Auth / Guard | Description |
| :--- | :---: | :--- | :--- |
| `/api/v1/account/profile` | `GET` / `PUT` | Authenticated | Read/update Name, Language, Location, Optional Rasi/Nakshatra |
| `/api/v1/account/birth-details` | `GET` / `PUT` / `DELETE` | Authenticated (`check_revoked=True` on write) | Read/update/clear private birth DOB, time, place, lat/lon/TZ; triggers natal baseline recalculation |
| `/api/v1/account/horoscope` | `GET` | Authenticated | Returns user's horoscope matching available data scope (Rasi / Nakshatra / Natal) |
| `/api/v1/account/daily-reports` | `GET` | Authenticated + **Active Premium Entitlement** | Lists only non-expired Personalized Daily Reports (`expires_at > NOW()`, max 7 days) |
| `/api/v1/account/daily-reports/{date_ist}` | `GET` | Authenticated + **Active Premium Entitlement** | Fetches a specific daily report if `expires_at > NOW()`, else `410 Gone` |

### C. Subscriptions, Settings, Notifications, Support & Legal
| Endpoint | Method | Auth / Guard | Description |
| :--- | :---: | :--- | :--- |
| `/api/v1/account/subscriptions` | `GET` | Authenticated | Active/expired subscription status & renewal dates |
| `/api/v1/account/payments` | `GET` | Authenticated | Paginated payment & GST invoice receipt history |
| `/api/v1/account/notifications` | `GET` / `PUT` | Authenticated | Read/update notification preference toggles |
| `/api/v1/account/devices` | `POST` / `DELETE` | Authenticated | Register/remove Web or Android FCM push token |
| `/api/v1/support/tickets` | `GET` / `POST` | Authenticated (or public contact form) | Submit and track support tickets |
| `/api/v1/legal/{policy_type}` | `GET` | Public | Fetch latest bilingual `PRIVACY_POLICY`, `TERMS_CONDITIONS`, or `REFUND_POLICY` |

### D. Account Deletion (Web & Android)
| Endpoint | Method | Auth / Guard | Description |
| :--- | :---: | :--- | :--- |
| `/api/v1/account/delete/preview` | `GET` | Authenticated | Returns summary of active subscriptions, data categories to be permanently deleted, and legal payment archive notice |
| `/api/v1/account/delete` | `POST` | **Fresh OTP (`auth_time <= 5m`, `check_revoked=True`)** | Executes/enqueues full account deletion (accepts `channel: WEBSITE | ANDROID_APP`), purges PII + Firebase user + GCS files, preserves `payment_records_legal_archive` |

---

## 7. Security Rules & Privacy Controls

1. **Firebase Phone Auth Abuse Protection:** Enable Firebase App Check (reCAPTCHA Enterprise for Web, Play Integrity for Android), 60-second resend cooldown, per-IP and per-phone rate limits (Cloud Armor + Redis/PostgreSQL limiter), and GCP SMS budget alerts before launch.
2. **Strict Row Level Security (RLS) on Cloud SQL:** Every user table enforces `user_id = current_setting('app.current_user_id', TRUE)`; `personalized_daily_astrology_reports` additionally enforces `expires_at > NOW()`.
3. **Zero Cross-User Data Exposure:** Backend never accepts `user_id` from request body/query params for account endpoints — always derives `user_id` exclusively from the verified Firebase ID token.
4. **Encrypted Private Birth Data:** Cloud SQL encryption-at-rest (Google-managed or CMEK) + TLS 1.3 in transit + masked logging (birth details and mobile numbers stripped from Cloud Logging).
5. **Immutable Financial Archive:** Application role has `INSERT` + `SELECT` ONLY on `payment_records_legal_archive` (no `DELETE` or `UPDATE` allowed), ensuring account deletions never violate accounting/GST retention laws.

---

## 8. Phase 3 Implementation Checklist (Do Not Start Yet)

- [ ] **Auth & Identity:** Enable Firebase Phone Auth, App Check (reCAPTCHA Enterprise + Play Integrity), SMS region allowlist, and billing alerts.
- [ ] **Database Migrations:** Convert [user_account_management.sql](file:///d:/Mithra%20calender/database/schemas/user_account_management.sql) and [personalized_daily_astrology_7day.sql](file:///d:/Mithra%20calender/database/schemas/personalized_daily_astrology_7day.sql) into Alembic migrations on Cloud SQL PostgreSQL.
- [ ] **Core Account APIs:** Implement FastAPI Firebase token verification middleware, `require_active_entitlement` guard, and all `/api/v1/auth/*` & `/api/v1/account/*` endpoints.
- [ ] **Account Deletion Pipeline:** Implement Cloud Run deletion worker covering Firebase Auth deletion, Cloud SQL PII purge, GCS file deletion, and legal payment archive preservation; register public web deletion URL in Google Play Console.
- [ ] **7-Day Report Cleanup:** Deploy Cloud Scheduler + Cloud Run hourly cleanup job + GCS 7-day lifecycle policy.
- [ ] **Frontend Wiring (After Phase 1 UI Approval):** Connect all 17 frontend pages on Website & Capacitor Android App to live APIs and test OTP login, mobile change, entitlement gating, 7-day report expiry, and full account deletion end to end.
