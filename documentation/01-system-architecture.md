# Mithra Tamil Calendar 2027 — System Architecture & Technical Specification

**Owner:** Mithra Digital Solutions  
**Target Region:** Tamil Nadu, India (Bilingual: Tamil Primary, English Secondary)  
**Cloud Project:** `mithra-tamil-calendar` (Google Cloud Platform + Firebase)  
**Architecture Style:** Modular Monorepo, API-First, Microservice Calculation & Rendering Engines

---

## 1. Full Project Requirements Analysis

Mithra Tamil Calendar 2027 is an integrated **cultural utility, astronomical calculation platform, content subscription product, self-service document generator, and hyperlocal B2C marketplace**.

### Functional Domain Breakdown

| Domain | Core Capabilities | Critical Constraints & Rules |
| :--- | :--- | :--- |
| **Core Calendar & Panchangam** | **Permanent Multi-Year Tamil/English Calendar Platform** (2026, 2027, 2028, 2029 & unlimited future years; auto-detects user's local year/month/timezone), 60-year Tamil Samvatsara cycle, 22-point location-aware daily Panchangam (default: Pollachi, TN), Muhurtham (10 categories), Vratham (9 types), Festivals, Govt/Bank/School holidays, Horai, Karinaal. | Zero hardcoded year-specific calendar/festival/Panchangam values in frontend. Year-partitioned database storage. Future years never auto-publish before Thirukanitham calculation & validation complete. Historical years preserved permanently. |
| **Own Astrology Engine** | Python/FastAPI service implementing **Thirukanitham** + **Lahiri (Chitrapaksha) Ayanamsa**: longitudes, Rasi, Nakshatra, Pada, Panchangam, South Indian Rasi & Navamsa (D9) charts, Vimshottari Dasha/Bhukti, Gochara, Chandrashtamam, 12 dedicated astrology services. | Zero third-party astrology APIs. Persist `engine_version`, `ayanamsa`, `coordinates`, `timezone`, and `calculated_at_utc` on every record. Validate against trusted Tamil Panchangam references before accuracy claims. |
| **Horoscope & Paid Daily Subscription** | Free 12-Rasi × 4-period (Daily/Weekly/Monthly/Yearly) × 10-attribute predictions. Paid Premium Daily Subscription (initial: ₹30 / 30 days) with 10 PM generation, 11 PM validation, 12:00 AM IST FCM push delivery, and 30-day archive. | Clearly distinguish General Rasi vs Nakshatra vs Personalized Birth Chart predictions. Idempotent generation & push delivery via Cloud Scheduler + Cloud Tasks. |
| **Matrimonial Biodata PDF Generator** | Bilingual (Tamil/English) Bride/Groom form, photo upload, configurable fields, **manual South Indian 12-house Rasi & Navamsa chart editor**, watermarked preview, ₹10 backend-verified payment, strict **1-page PDF** with Admin-managed header/deity image. | Do **not** auto-calculate charts in biodata flow. Never generate unlocked PDF prior to verified payment. Never overflow onto page 2. Do not expose private phone numbers by default. |
| **Astrologer Marketplace** | Paid-only directory (Basic starts at ₹500; Basic, Featured, Premium, Celebrity Sponsored). Multi-level geo-targeting (City, District, Multi-District, State, All India). Admin document verification + approval gate. | Only **WhatsApp** and **Call** contact buttons (with click analytics). No audio/video call or booking infra. Payment must **never** auto-publish an unapproved/rejected profile. |
| **User Experience & Identity** | Firebase Phone OTP login (only Name + Mobile + OTP required at signup; progressive birth details when needed). Strict **5-item Bottom Nav** (`Home`, `Calendar`, `Panchangam`, `Horoscope`, `More`) + **6 Home Service Cards** + configurable Mithra Ecosystem shortcuts. | Traditional-modern Tamil visual identity: Deep Green (`#0F3D2E`), Antique Gold (`#C59B27`), Cream/Ivory (`#FDFBF4`), high-legibility Tamil typography. Responsive Web + Capacitor Android app. |
| **Admin Panel & RBAC** | Separate web application (`admin.<domain>`) with 18 operational modules, real-time database KPIs, least-privilege module/action RBAC, audit logs, payment/revenue reporting, and commercial configuration. | Zero fabricated analytics. Critical astronomical settings locked to privileged Super Admin permission. |

---

## 2. Missing Technical & Business Decisions (Decision Register)

Before writing production backend logic (and to finalize Phase 1–2 boundaries), the following decisions require confirmation from Mithra Digital Solutions rather than assuming business rules:

| # | Decision Area | Recommended Default (Pending Approval) | Why It Matters |
| :--- | :--- | :--- | :--- |
| **D1** | **Reference Tamil Panchangam Benchmark** | **Drik / Thirukanitham Standard (Chitrapaksha Lahiri Ayanamsa, Pollachi `10.6582°N, 77.0087°E`)** validated against published Tamil Nadu Thirukanitham almanacs (e.g., *Pambu / Sabari Thirukanitham*). Confirm exact **Tamil Month Sankranti Day-1 rule** (e.g., Sankranti before Sunset vs *Aparahna* rule). | Different Tamil Panchangam publishers occasionally differ by 1 civil day on Tamil month start dates when Surya Sankranti falls near sunset. |
| **D2** | **Ephemeris Astronomical Kernel** | **NASA JPL DE440s Ephemeris via `skyfield` / `jplephem` (MIT/BSD License)** with custom Chitrapaksha Lahiri Ayanamsa & Thirukanitham mathematical layer (instead of `pyswisseph`, which is AGPLv3 unless a ~CHF 750 commercial license is bought). | Avoids AGPLv3 open-sourcing requirements for proprietary commercial software while delivering sub-arcsecond NASA planetary precision. |
| **D3** | **10 PM Daily Premium Horoscope Content Source** | **Hybrid Workflow:** Admin CMS supports bulk CSV/form entry by in-house astrologers **plus** deterministic transit-rule templates (with optional Admin-reviewed draft generation), gated by the **11 PM approval check** and fallback alert. | Clarifies whether predictions are written manually by staff astrologers each evening/week or generated from structured astrological rules. |
| **D4** | **Premium Daily Horoscope Personalization Basis** | Keyed primarily by subscriber's **Rasi + Nakshatra** (with fallback to Rasi if Nakshatra is unset), generating 27 Nakshatra / 12 Rasi daily editions at 10 PM rather than thousands of individual birth-time charts. | Users can register and subscribe without knowing exact birth time; batching by 12 Rasis / 27 Nakshatras makes 10 PM generation fast, deterministic, and human-verifiable by 11 PM. |
| **D5** | **Taxation (GST) & Invoicing Rules** | Admin-configurable tax mode (`INCLUSIVE` vs `EXCLUSIVE` GST) on ₹10 Biodata, ₹30 Subscription, and ₹500+ Astrologer Ad plans, with automated receipt generation. | Determines exact Razorpay order payload amounts and whether Astrologer B2B listings require GSTIN fields on invoices. |
| **D6** | **Paid Service Refund & Re-download Policy** | Biodata PDFs: 7-day re-download window for already generated PDFs (edits after final PDF generation require a new ₹10 generation or 1 grace edit?). Subscriptions: non-refundable mid-cycle, cancel-anytime renewal. | Governs state transitions on `biodata_pdf_generations` and `payment_transactions`. |
| **D7** | **Custom Domains & Ecosystem URLs** | Public Web: `app.mithracalendar.com` (or `mithracalendar.com`), Admin: `admin.mithracalendar.com`, API: `api.mithracalendar.com`, plus initial URLs/icons for Mithra Matrimony, Mithra Shopping, Astro 11, and Mithra Classified. | Needed for CORS, Firebase Hosting targets, Capacitor deep links, and Home Screen ecosystem shortcut seed data. |
| **D8** | **Additional Astrology Services Monetization (Part 12)** | Free interactive screen calculations for standard tools (Planetary Positions, Numerology, Gochara, Dasha) + Admin-configurable paywall toggle for downloadable **PDF Horoscope Report** / **Full Jathagam PDF** / **Marriage Compatibility PDF**. | Ensures Part 12 services support future monetization toggles without code changes. |

---

## 3. Complete System Architecture Document

### 3.1 Monorepo & Polyglot Directory Structure

We use **`pnpm` Workspaces + Turborepo** for TypeScript apps/packages and **`uv` / Python 3.12** workspaces for backend/calculation services inside a single Git repository:

```text
mithra-tamil-calendar/
├── apps/
│   ├── user-web/                 # Public responsive web app (React 19, TS, Vite, Tailwind, TanStack Query, Zustand)
│   ├── admin-web/                # Separate Admin SPA (React 19, TS, Vite, Tailwind, RBAC guards, Recharts/TanStack Table)
│   └── mobile/                   # Capacitor 6 Android project wrapping user-web build + native FCM/Share plugins
│
├── packages/
│   ├── ui/                       # Mithra Design System (Green/Gold/Cream tokens, Tamil typography, South Indian Chart UI)
│   ├── types/                    # Shared TypeScript interfaces & OpenAPI-generated client types
│   ├── validation/               # Shared Zod schemas (auth, biodata, astrologer registration, chart houses)
│   └── shared-utils/             # Tamil numeral/date formatters, i18n dictionaries (ta/en), timezone helpers
│
├── services/
│   ├── api/                      # Core REST API (/api/v1) — Python 3.12, FastAPI, SQLAlchemy 2.0 (asyncpg), Firebase Admin
│   ├── astrology-engine/         # Pure Calculation Service — FastAPI, JPL DE440s/Skyfield, Thirukanitham & Lahiri modules
│   ├── pdf-service/              # 1-Page Tamil/English PDF Renderer — FastAPI, WeasyPrint (Pango/HarfBuzz) + Jinja2 SVG charts
│   └── notification-service/     # Scheduled Jobs & FCM Worker — FastAPI Cloud Tasks receiver, Firebase Cloud Messaging batcher
│
├── database/
│   ├── migrations/               # Alembic versioned PostgreSQL migrations
│   ├── seeds/                    # Non-production dev seeds (clearly flagged is_sample=true) & lookup reference tables
│   └── schemas/                  # SQL reference documentation
│
├── documentation/                # Architecture, Thirukanitham math specs, API docs, GCP deployment runbooks
├── tests/                        # E2E (Playwright), Astrology validation benchmark suites, PDF visual regression tests
├── turbo.json
├── pnpm-workspace.yaml
└── README.md
```

### 3.2 High-Level Component Interaction

```mermaid
flowchart LR
    subgraph Clients["Client Applications"]
        UW["User Web App (React + Vite)"]
        MA["Android App (Capacitor)"]
        AW["Admin Web Panel (Separate SPA)"]
    end

    subgraph CoreBackend["Core Backend Services (Python + FastAPI)"]
        API["Core REST API (/api/v1)"]
        AE["Astrology Engine (Thirukanitham + Lahiri)"]
        PDF["PDF Service (HarfBuzz Tamil 1-Page)"]
        NW["Notification & Cron Worker"]
    end

    subgraph DataAndExternal["Persistence & Managed Integrations"]
        PG[("PostgreSQL (Cloud SQL)")]
        GCS[("Cloud Storage (Photos, Certs, PDFs)")]
        FA["Firebase Auth (Phone OTP)"]
        FCM["Firebase Cloud Messaging"]
        PGW["Payment Gateway Adapter (Razorpay)"]
    end

    UW --> FA
    MA --> FA
    AW --> FA

    UW --> API
    MA --> API
    AW --> API

    API --> FA
    API --> PG
    API --> GCS
    API --> AE
    API --> PDF
    API --> PGW

    NW --> PG
    NW --> AE
    NW --> FCM
    PDF --> GCS
```

### 3.3 Key Architectural Subsystems

1. **Design System (`packages/ui`)**:
   - **Color Tokens**: `--mithra-green-900: #0F3D2E`, `--mithra-green-800: #16533F`, `--mithra-gold-500: #C59B27`, `--mithra-gold-300: #E5C76B`, `--mithra-cream-50: #FDFBF4`, `--mithra-cream-100: #F6F0DF`, `--mithra-kumkum: #B91C1C`.
   - **Typography**: `Noto Serif Tamil` (traditional headings/card headers) + `Noto Sans Tamil` (body/tables/Panchangam timings) + `Plus Jakarta Sans` (English UI & tabular numerals `font-variant-numeric: tabular-nums`).
   - **South Indian Chart Component**: Reusable 4×4 perimeter grid (12 fixed Rasi boxes clockwise from Mesham to Meenam, diagonal Lagna marker `லக்` / `Asc`, center summary panel) used in read-only mode (Jathagam/Navamsa/Gochara) and interactive drag/tap placement mode (Matrimonial Biodata manual editor).
2. **Thirukanitham Astrology Engine (`services/astrology-engine`)**:
   - Stateless, versioned FastAPI service (`ENGINE_VERSION = "1.0.0-thirukanitham"`).
   - Computes topocentric/geocentric ecliptic longitudes in UTC, subtracts **Chitrapaksha (Lahiri) Ayanamsa**, derives Nirayana longitudes, Rasi (`floor(lon / 30)`), Nakshatra (`floor(lon / 13°20')`), Pada (`1..4`), Tithi (`(Moon - Sun) / 12°`), Yoga (`(Moon + Sun) / 13°20'`), Karana (`6°` half-tithi), exact transition timestamps via Brent's root-finding method (`scipy.optimize.brentq`), Sunrise/Sunset/Moonrise/Moonset for arbitrary `(lat, lon, elevation)`, Rahu Kalam / Yamagandam / Kuligai / Nalla Neram / Abhijit / Durmuhurtham / Horai, House Cusps / Lagna, Navamsa (D9), Vimshottari Dasha tree, and Chandrashtamam intervals.
3. **Single-Page Tamil/English PDF Engine (`services/pdf-service`)**:
   - Uses **WeasyPrint (Pango + HarfBuzz text shaping)** with embedded `Noto Serif Tamil` & `Noto Sans Tamil` fonts and inline SVG South Indian Rasi/Navamsa diagrams.
   - **Strict 1-Page Guarantee**: Pre-flight layout pass checks rendered page count (`len(document.pages) == 1`). If long optional fields cause a 2-page spill, the renderer sequentially applies compact density tiers (Tier 1: standard spacing -> Tier 2: compact padding/font-size step-down within legibility floor -> Tier 3: returns HTTP `422 FIELD_LENGTH_OVERFLOW` instructing the user which optional note/address field to trim rather than silently truncating data).

---

## 4. Detailed User App Frontend Page Map

> [!IMPORTANT]
> **Navigation Invariant:** The bottom navigation bar strictly contains **5 items** (`Home`, `Calendar`, `Panchangam`, `Horoscope`, `More`). `Astrologers`, `Muhurtham`, `Vratham`, `Festivals`, and `Premium` are accessed exclusively via the **6 Home Service Cards** and the **More** page.

```mermaid
flowchart TD
    Root["App Launch / Language Gate (தமிழ் / English)"] --> Home["1. Home Tab (/)"]
    Root --> Cal["2. Calendar Tab (/calendar)"]
    Root --> Panch["3. Panchangam Tab (/panchangam)"]
    Root --> Horo["4. Horoscope Tab (/horoscope)"]
    Root --> More["5. More Tab (/more)"]

    subgraph AuthModal["Non-Blocking Progressive Auth (/auth/*)"]
        Login["Mobile OTP Login & Minimal Signup (Name + Phone)"]
        JathagamGate["Birth Details Prompt (Only when Full Jathagam requested)"]
    end

    Home --> S1["Service 1: ஜோதிடர்கள் /astrologers"]
    Home --> S2["Service 2: முகூர்த்தம் /muhurtham"]
    Home --> S3["Service 3: விரதம் /vratham"]
    Home --> S4["Service 4: பண்டிகைகள் /festivals"]
    Home --> S5["Service 5: ஜோதிட சேவைகள் /services"]
    Home --> S6["Service 6: பிரீமியம் /premium"]

    S6 --> P1["Daily Horoscope Subscription (₹30 / 30d)"]
    S6 --> P2["Matrimonial Biodata PDF (₹10 / 1-Page)"]
    S6 --> P3["Astrologer Partner Registration & Ad Plans (₹500+)"]

    Cal --> CalMonth["Monthly Tamil/English Grid"]
    Cal --> CalYear["2027+ Yearly Overview"]
    Cal --> CalDate["Date Details Drawer/Page & Share Card (/calendar/date/:isoDate)"]
```

### Complete User App Route & Screen Directory

| Route | Screen Name | Primary Sections & Actions | Auth Required? |
| :--- | :--- | :--- | :--- |
| `/onboarding` | Language & Location Welcome | Tamil / English toggle, default location confirmation (Pollachi, TN or search city), Skip-to-Home or Sign In. | Public |
| `/auth/login` | Mobile OTP Login / Register | Mobile number + Firebase Phone OTP; New User form: Name (Req), Rasi/Nakshatra/DOB/Location (all Optional). | Public |
| `/` | **Tab 1: Home** | Header (Logo, Date, Location Picker, Bell, Avatar); Today's Tamil Calendar Card; Today's Panchangam Summary; Important Star Card (Current/Next Nakshatra, Chandrashtamam); **6 Main Service Cards**; Today's Special; Upcoming Festivals; Upcoming Muhurthams; Daily Horoscope Preview; Premium Banner; Admin-configured **Mithra Ecosystem Shortcuts** (Matrimony, Shopping, Astro 11, Classified). | Public (Personalized if logged in) |
| `/calendar` | **Tab 2: Calendar** | Month/Year switcher (2027 & dynamic years), Tamil + English dual-date cells, icons for Amavasai, Pournami, Ekadashi, Pradosham, Sashti, Muhurtham, Karinaal, Festivals, Govt/Bank/School Holidays; Filter chips. | Public |
| `/calendar/date/:date` | Date Details & Share | Complete Tamil date, Panchangam, Auspicious/Inauspicious timings, Festival/Vratham/Muhurtham details, Sunrise/Sunset, Rasi/Nakshatra info, WhatsApp/Image Share generator. | Public |
| `/panchangam` | **Tab 3: Panchangam** | Date & Location selector (default Pollachi); all 22 Panchangam attributes grouped cleanly (Core 5 Angas, Sun/Moon Rasi & Rise/Set, Auspicious vs Inauspicious Kalam table, Abhijit/Durmuhurtham, Amritadi Yoga, Chandrashtamam, Sankranti/Ayana transitions, Eclipses). | Public |
| `/horoscope` | **Tab 4: Horoscope** | 12 Rasi selector grid; Period tabs (`Daily`, `Weekly`, `Monthly`, `Yearly`); 10 prediction cards (General, Work, Finance, Family, Marriage, Education, Health, Lucky Number, Lucky Colour, Remedy); Accuracy scope badge (General Rasi vs Nakshatra vs Full Birth Chart). | Public |
| `/more` | **Tab 5: More** | Structured hub linking to Profile, My Jathagam, Reminders, Saved Records, Services, Astrologers, Premium, Holidays (Govt/Bank/School), Reference Guides (Tamil Months, Rasi, Nakshatra, Horai), Language/Notification Settings, Legal & Support. | Public / Mixed |
| `/astrologers` | Astrologer Marketplace | Location filter (City, District, State, All India), Service filter, Tiered cards (Celebrity Sponsored -> Premium -> Featured -> Basic) with Verified badge & **only WhatsApp + Call buttons** (analytics tracked). | Public |
| `/astrologers/:id` | Astrologer Public Profile | Full bio, qualifications, experience, languages, verified badge, service tags, WhatsApp & Call CTAs. | Public |
| `/astrologers/partner` | Astrologer Onboarding & Portal | Step 1: Profile & Cert Upload -> Status Tracker (`Pending Admin Verification`) -> Step 2 (post-approval): Choose Ad Plan & Multi-District Targeting -> Payment -> Click Analytics & Renewal Dashboard. | Authenticated |
| `/muhurtham` | Muhurtham Module | 10 category tabs (Marriage, Engagement, Housewarming, Vehicle, Business, Ear Piercing, Naming, Upanayanam, Bhoomi Pooja, Vastu), Year/Month filter, location-aware timings, share action. | Public |
| `/vratham` | Vratham Calendar | Dedicated views & alert toggles for Amavasai, Pournami, Ekadashi, Pradosham, Sashti, Sankatahara Chaturthi, Krittikai, Shivaratri, Navaratri. | Public |
| `/festivals` | Festival Calendar | Month-wise major & regional temple festivals (Pongal, Tamil New Year, Deepavali, Karthigai Deepam, etc.) with rich descriptions & regional tags. | Public |
| `/gochara` | Gochara (Planetary Transits) | Guru, Sani, Rahu, Ketu, Mars, Sun, Mercury, Venus transits with effective dates and 12-Rasi impact breakdown. | Public |
| `/services` | Astrology Services Hub | Hub & individual routes (`/services/jathagam`, `/marriage-compatibility`, `/numerology`, `/prasannam`, `/planetary-positions`, `/gochara`, `/dasha-bhukti`, `/navamsa`, `/nakshatra-predictions`, `/dosha-analysis`, `/pariharam`, `/pdf-horoscope-report`). Progressive Birth Details prompt where required. | Mixed / Auth for saved reports |
| `/premium` | Premium Hub | Comparison & entry points for Daily Horoscope Subscription, Matrimonial Biodata PDF Generator, and Astrologer Marketplace Listings. | Public |
| `/premium/daily-horoscope` | Paid Daily Horoscope (₹30/30d) | Plan overview, subscribe & checkout, active subscriber daily feed (deep-linked from 12:00 AM IST push notification), 30-day prediction archive, renewal banner. | Authenticated |
| `/premium/biodata` | Matrimonial Biodata Wizard (₹10) | Language (TA/EN) & Bride/Groom toggle -> Photo Crop/Upload -> Personal, Education/Work, Family, Horoscope Details -> **Interactive South Indian Manual Rasi & Navamsa 12-House Chart Editor** -> Watermarked 1-Page Preview -> ₹10 Verified Checkout -> Final 1-Page PDF Download. | Authenticated |
| `/profile/*` | My Profile & My Astrology | `/profile` (Info & Birth Details), `/profile/my-jathagam`, `/profile/chandrashtamam`, `/profile/reminders` (Birthday/Anniversary), `/profile/saved` (Dates, Favorites, Notes), `/profile/history` (Subscriptions, Payments, Biodata PDFs), `/profile/delete-account`. | Authenticated |
| `/reference/*` | Cultural Reference & Holidays | `/holidays` (Govt, Bank, School tabs), `/reference/tamil-months`, `/reference/rasi`, `/reference/nakshatra`, `/reference/horai`, `/legal/privacy`, `/legal/terms`, `/about`, `/support`. | Public |

---

## 5. Complete Admin Panel Page Map (`apps/admin-web`)

Hosted on a dedicated subdomain (`admin.<domain>`) with separate build artifacts, strict Firebase Custom Claims / Admin session validation, and granular **Module × Action RBAC** (`view`, `create`, `edit`, `delete`, `approve`, `publish`, `export`, `manage_payments`).

```mermaid
flowchart LR
    AdminAuth["Admin Login + MFA / Role Check"] --> Dash["1. Executive Dashboard"]
    Dash --> Ops["Content & Calendar Ops (Modules 3, 4, 6, 11, 12, 13)"]
    Dash --> Engine["5. Astrology Engine Console (Super Admin Locked)"]
    Dash --> Revenue["Monetization & Services (Modules 7, 8, 9, 10, 15)"]
    Dash --> Engagement["Users, Push & Reports (Modules 2, 14, 16)"]
    Dash --> Gov["Governance (Modules 17 Staff RBAC, 18 Settings & Audit)"]
```

### All 18 Admin Modules & Sub-Screens

| # | Admin Module | Routes | Key Workflows, Tables & Controls |
| :--- | :--- | :--- | :--- |
| **1** | **Dashboard** | `/dashboard` | Live DB KPIs (Total/Active/DAU users, Active/Expired subscribers, Astrologers & Pending Approvals, Active Ads, Biodata PDF count, Today/Monthly Revenue, Failed Payments, FCM Delivery health), Revenue & Growth charts, Pending Approval queue. |
| **2** | **User Management** | `/users`, `/users/:id`, `/users/deletion-requests` | Search/filter by phone, Rasi, Nakshatra, subscription tier; view activity & payment history (birth details masked unless authorized); suspend/reactivate; process GDPR/DPDP account deletion requests. |
| **3** | **Calendar Management (Multi-Year Lifecycle)** | `/calendar/years`, `/calendar/months`, `/calendar/days`, `/calendar/holidays` | **Permanent Multi-Year Lifecycle Manager**: Create any future year (2028, 2029, 2030+); trigger Thirukanitham + Lahiri calculations; run astronomical validation suite; **Publish** (strictly gated until calculations + validation pass); **Archive** past years (preserving read-only historical records); Tamil month Sankranti verification; year-scoped Holiday & Festival CRUD. |
| **4** | **Panchangam Management** | `/panchangam/records`, `/panchangam/locations`, `/panchangam/logs` | Browse pre-calculated & cached location-date Panchangam rows, manage supported cities/districts (Pollachi default), inspect validation diffs & calculation error logs. |
| **5** | **Astrology Engine Management** | `/engine/config`, `/engine/sandbox`, `/engine/validation` | **Restricted Permission (`engine:configure`)**: View active engine version, Thirukanitham & Lahiri Ayanamsa parameters, run interactive test coordinates against benchmark almanac test cases, view regression validation reports. |
| **6** | **Horoscope Management** | `/horoscope/daily`, `/horoscope/weekly`, `/horoscope/monthly`, `/horoscope/yearly`, `/horoscope/nakshatra` | Bilingual (TA/EN) editor for all 12 Rasis × 10 sections + Nakshatra content; workflow states (`Draft` -> `Reviewed` -> `Published`). |
| **7** | **Daily Horoscope Subscription** | `/subscriptions/config`, `/subscriptions/queue`, `/subscriptions/subscribers`, `/subscriptions/logs` | Configure price/duration (initial ₹30 / 30 days), generation & push cron schedules (10 PM / 11 PM / 12 AM IST), preview & approve next-day batch, retry failed runs, inspect subscriber cohorts & FCM delivery logs. |
| **8** | **Biodata PDF Management** | `/biodata/templates`, `/biodata/branding`, `/biodata/fields`, `/biodata/history` | Upload **Deity/God header image** & brand logo, edit Tamil/English titles (default: *Mithra Tamil Calendar – Matrimonial Biodata*), header bg/text colours, footer/disclaimer; reorder/toggle mandatory vs optional fields; test 1-page live PDF preview; adjust price (initial ₹10); view generation & payment logs. |
| **9** | **Astrologer Management** | `/astrologers/pending`, `/astrologers/directory`, `/astrologers/:id`, `/astrologers/ads` | Review registration & uploaded certificates, verify/approve/reject with reason notes, inspect ad order status, location targeting, WhatsApp/Call click metrics, and renewals. |
| **10** | **Advertisement Plan Management** | `/ad-plans` | CRUD for Basic (starts ₹500), Featured, Premium, Celebrity Sponsored plans: price, duration (days), sort priority, placement slot, geo-targeting scope rules, display badge/crown icon, max slot inventory. |
| **11** | **Muhurtham Management** | `/muhurtham` | Manage 10 ceremony categories, date/time windows, Tithi/Nakshatra/Lagnam metadata, location applicability, draft/published toggle. |
| **12** | **Vratham & Festival Management** | `/vrathams`, `/festivals` | Manage dates, bilingual descriptions, festival banners/images, regional applicability (All TN vs specific districts/temples), automated eve/morning push reminder toggles. |
| **13** | **Gochara Management** | `/gochara` | Configure Guru, Sani, Rahu, Ketu, Mars, Sun, Mercury, Venus transit windows, engine-linked ingress timestamps, and 12-Rasi bilingual prediction articles. |
| **14** | **Notifications Center** | `/notifications/campaigns`, `/notifications/schedules`, `/notifications/reports` | Create targeted FCM push campaigns (by Rasi, Nakshatra, District, Subscription status), configure automated Festival & Chandrashtamam alerts, inspect delivery/open/failure telemetry. |
| **15** | **Payment Management** | `/payments/transactions`, `/payments/reconciliation`, `/payments/gateways` | Unified ledger across Biodata (₹10), Horoscope Subscriptions (₹30), and Astrologer Ads (₹500+); gateway webhook status, transaction ID lookup, refund tracking, gateway credential reference check. |
| **16** | **Reports & Exports** | `/reports` | Filterable date-range reports for Users, Revenue, Subscriptions, Astrologers, Ad Clicks, Biodata Generations, and Push Delivery with CSV / PDF export (`reports:export` permission). |
| **17** | **Staff & Permissions (RBAC)** | `/staff/accounts`, `/staff/roles`, `/staff/audit-logs` | Create staff accounts (Content Editor, Verification Officer, Finance Manager, Support Agent, Super Admin); assign granular `module:action` permissions; immutable Admin activity audit log. |
| **18** | **System Settings** | `/settings/general`, `/settings/ecosystem`, `/settings/legal`, `/settings/flags` | App name, logo, theme tokens, default location (Pollachi), timezone, currency (INR), **Mithra Ecosystem Shortcuts** manager (Matrimony, Shopping, Astro 11, Classified), Terms/Privacy CMS, Feature Toggles, Maintenance Mode. |

---

## 6. PostgreSQL Database Architecture & ER Diagram

Designed according to **PostgreSQL best practices**:
- **Primary Keys**: `UUID` (UUIDv7 time-ordered where supported or `gen_random_uuid()`) across user, transaction, and content entities.
- **Timestamps**: All timestamps use `TIMESTAMPTZ` stored in UTC (`created_at`, `updated_at`, plus soft-delete/retention `deleted_at` where applicable).
- **Money**: Stored in integer minor units (`amount_paise BIGINT`, e.g., ₹10.00 = `1000` paise) alongside `currency CHAR(3) DEFAULT 'INR'` to eliminate floating-point rounding bugs.
- **Bilingual Content**: Structured `_ta` and `_en` columns (or normalized translation rows) with GIN indexes where full-text search is required.
- **Indexing & Constraints**: Explicit B-tree indexes on all foreign keys (Postgres does not auto-index FKs!), partial indexes on active subscriptions (`WHERE status = 'ACTIVE'`) and published astrologer ads, and composite unique constraints for idempotency (`idempotency_key`, `(target_date, rasi_id, language)`).
- **Sensitive Data Isolation**: `user_birth_details` and `biodata_personal_details` are isolated from public profile tables, restricted at API/service layer, and audited on admin read.

### 6.1 Core Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o| USER_PROFILES : "has"
    USERS ||--o| USER_BIRTH_DETAILS : "protects"
    USERS ||--o| USER_PREFERENCES : "configures"
    USERS ||--o{ USER_DEVICES : "registers_fcm"
    USERS ||--o{ USER_SUBSCRIPTIONS : "subscribes"
    USERS ||--o{ BIODATA_PROFILES : "creates"
    USERS ||--o| ASTROLOGER_PROFILES : "applies_as"
    USERS ||--o{ PAYMENT_TRANSACTIONS : "pays"

    CALENDAR_YEARS ||--o{ TAMIL_MONTHS : "contains"
    CALENDAR_YEARS ||--o{ CALENDAR_DAYS : "maps"
    CALENDAR_DAYS ||--o{ FESTIVALS : "features"
    CALENDAR_DAYS ||--o{ VRATHAMS : "observes"
    CALENDAR_DAYS ||--o{ HOLIDAYS : "marks"
    CALENDAR_DAYS ||--o{ SPECIAL_DAYS : "highlights_muhurtham"

    PANCHANGAM_LOCATIONS ||--o{ PANCHANGAM_DAILY : "calculates_for"
    CALCULATION_ENGINE_VERSIONS ||--o{ CALCULATION_RUNS : "versions"
    CALCULATION_RUNS ||--o{ PANCHANGAM_DAILY : "produces"
    PANCHANGAM_DAILY ||--o{ PANCHANGAM_TIMINGS : "has_kalams"

    CALCULATION_ENGINE_VERSIONS ||--o{ ASTROLOGY_CALCULATIONS : "computes"
    ASTROLOGY_CALCULATIONS ||--o| BIRTH_CHARTS : "generates"
    BIRTH_CHARTS ||--o{ PLANETARY_POSITIONS : "lists"
    BIRTH_CHARTS ||--o| RASI_CHARTS : "maps_d1"
    BIRTH_CHARTS ||--o| NAVAMSA_CHARTS : "maps_d9"
    BIRTH_CHARTS ||--o{ DASHA_PERIODS : "projects"

    SUBSCRIPTION_PLANS ||--o{ USER_SUBSCRIPTIONS : "defines"
    USER_SUBSCRIPTIONS ||--o{ SUBSCRIPTION_PAYMENTS : "funded_by"
    DAILY_HOROSCOPES ||--o{ NOTIFICATION_DELIVERY_LOGS : "dispatches"
    HOROSCOPE_GENERATION_LOGS ||--o{ DAILY_HOROSCOPES : "batches"

    BIODATA_TEMPLATES ||--o{ BIODATA_PDF_GENERATIONS : "styles"
    BIODATA_PROFILES ||--o| BIODATA_PERSONAL_DETAILS : "stores"
    BIODATA_PROFILES ||--o| BIODATA_FAMILY_DETAILS : "stores"
    BIODATA_PROFILES ||--o| BIODATA_EDUCATION_DETAILS : "stores"
    BIODATA_PROFILES ||--o| BIODATA_HOROSCOPE_DETAILS : "stores"
    BIODATA_PROFILES ||--o{ BIODATA_CHART_HOUSES : "manual_12_houses"
    BIODATA_PROFILES ||--o| BIODATA_PHOTOS : "embeds"
    BIODATA_PROFILES ||--o{ BIODATA_PDF_GENERATIONS : "renders"
    BIODATA_PROFILES ||--o{ BIODATA_PAYMENTS : "unlocks_via"

    ASTROLOGER_PROFILES ||--o{ ASTROLOGER_SERVICES : "offers"
    ASTROLOGER_PROFILES ||--o{ ASTROLOGER_DOCUMENTS : "uploads"
    ASTROLOGER_PROFILES ||--o{ ASTROLOGER_VERIFICATIONS : "reviewed_in"
    AD_PLANS ||--o{ AD_ORDERS : "tiers"
    ASTROLOGER_PROFILES ||--o{ AD_ORDERS : "purchases"
    AD_ORDERS ||--o{ AD_PAYMENTS : "paid_by"
    AD_ORDERS ||--o{ AD_TARGET_LOCATIONS : "targets_geo"
    AD_ORDERS ||--o{ AD_ANALYTICS : "tracks_clicks"

    STAFF_USERS ||--o{ STAFF_ROLE_ASSIGNMENTS : "assigned"
    ROLES ||--o{ STAFF_ROLE_ASSIGNMENTS : "grants"
    ROLES ||--o{ ROLE_PERMISSIONS : "bundles"
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : "defines"
    STAFF_USERS ||--o{ ADMIN_ACTIVITY_LOGS : "audited_by"
```

### 6.2 Complete Modular Table Inventory (All 9 Schema Groups)

1. **User & Authentication (8 tables)**:
   - `users` (`id UUID PK`, `firebase_uid TEXT UNIQUE NOT NULL`, `phone_e164 TEXT UNIQUE NOT NULL`, `status TEXT`, `deletion_requested_at TIMESTAMPTZ`, `created_at`, `updated_at`)
   - `user_profiles` (`user_id UUID PK/FK`, `full_name TEXT NOT NULL`, `rasi_code SMALLINT`, `nakshatra_code SMALLINT`, `avatar_storage_path TEXT`, `language_code CHAR(2) DEFAULT 'ta'`)
   - `user_birth_details` (`user_id UUID PK/FK`, `dob DATE`, `birth_time TIME`, `birth_time_accurate BOOLEAN`, `birth_place_name TEXT`, `latitude NUMERIC(9,6)`, `longitude NUMERIC(9,6)`, `timezone TEXT`, `gender TEXT`)
   - `user_preferences`, `user_locations`, `user_devices` (FCM tokens + platform), `user_notification_preferences`, `user_saved_records` (reminders, saved dates, favorites, personal notes).
2. **Calendar (8 tables — Year-Partitioned Unlimited Multi-Year Architecture)**:
   - `calendar_years` (`year SMALLINT PK`, `status TEXT CHECK (status IN ('DRAFT','CALCULATING','CALCULATED','VALIDATED','PUBLISHED','ARCHIVED'))`, `tamil_year_start_name`, `tamil_year_end_name`, `calculation_completed BOOLEAN DEFAULT false`, `validation_completed BOOLEAN DEFAULT false`, `engine_version_id UUID FK`, `published_at TIMESTAMPTZ`, `archived_at TIMESTAMPTZ`, `CHECK (status <> 'PUBLISHED' OR (calculation_completed AND validation_completed))`)
   - `tamil_months` (year-scoped `calendar_year SMALLINT FK`, exact Sankranti start/end UTC timestamps), `calendar_days` (indexed & range-partitionable by `calendar_year`, `gregorian_date UNIQUE`, `(calendar_year, month)`), `festivals` (`calendar_year` FK), `vrathams` (`calendar_year` FK), `holidays` (`calendar_year` FK, `GOVT`/`BANK`/`SCHOOL`), `special_days` (`calendar_year` FK, Muhurtham & Karinaal mappings), `calendar_locations`.
   - **Historical Preservation Policy**: `ARCHIVED` years remain permanently queryable read-only via public Calendar/Panchangam APIs and are never purged. `DRAFT`/`CALCULATED`/`VALIDATED` future years are hidden from public endpoints until explicitly transitioned to `PUBLISHED`.
3. **Panchangam (5 tables)**:
   - `panchangam_locations` (seeded with Pollachi `is_default = true` + TN districts/cities & major Indian/global cities), `calculation_engine_versions`, `calculation_runs`, `panchangam_daily` (`UNIQUE (gregorian_date, location_id, engine_version_id)`), `panchangam_timings` (Rahu Kalam, Yamagandam, Kuligai, Nalla Neram, Abhijit, Durmuhurtham, Horai).
4. **Astrology (8 tables)**:
   - `astrology_calculations` (stores `engine_version_id`, `ayanamsa_mode`, `ayanamsa_deg`, `calculated_at_utc`, `lat`, `lon`, `tz`), `birth_charts`, `planetary_positions`, `rasi_charts`, `navamsa_charts`, `dasha_periods`, `gochara_transits`, `horoscope_content` (12 Rasis × Daily/Weekly/Monthly/Yearly × 10 fields in TA & EN, workflow status).
5. **Daily Horoscope Subscription (6 tables)**:
   - `subscription_plans` (configurable `price_paise = 3000`, `duration_days = 30`), `user_subscriptions` (indexed on `(status, expires_at)`), `subscription_payments`, `daily_horoscopes` (`UNIQUE (for_date, rasi_code, nakshatra_code)`), `horoscope_generation_logs` (10 PM / 11 PM job state + idempotency key), `notification_delivery_logs` (12:00 AM IST per-user/topic FCM dispatch tracking).
6. **Matrimonial Biodata (10 tables)**:
   - `biodata_templates` (Admin header logo, **deity_image_storage_path**, `header_title_ta`, `header_title_en`, `header_bg_hex`, `header_text_hex`, footer, disclaimer, `price_paise = 1000`, dynamic field configs JSONB), `biodata_profiles`, `biodata_photos`, `biodata_personal_details`, `biodata_family_details`, `biodata_education_details`, `biodata_horoscope_details`, `biodata_chart_houses` (`chart_type IN ('RASI','NAVAMSA')`, `house_rasi_index 1..12`, `planet_codes TEXT[]`, `is_lagnam BOOLEAN`), `biodata_payments`, `biodata_pdf_generations` (tracks watermarked preview vs verified final PDF GCS path & render density tier).
7. **Astrologer Marketplace (9 tables)**:
   - `astrologer_profiles` (`verification_status IN ('DRAFT','SUBMITTED','APPROVED','REJECTED','SUSPENDED')`), `astrologer_services`, `astrologer_documents`, `astrologer_verifications`, `ad_plans` (Basic ₹500+, Featured, Premium, Celebrity Sponsored; slot caps & geo rules), `ad_orders` (CHECK/trigger enforcing `astrologer_profiles.verification_status = 'APPROVED'` before `status = 'PUBLISHED'`), `ad_payments`, `ad_target_locations` (State, Multi-District array/rows, City, All-India), `ad_analytics` (`action_type IN ('IMPRESSION','WHATSAPP_CLICK','CALL_CLICK')`).
8. **Admin & RBAC (7 tables)**:
   - `admin_users` / `staff_users`, `roles`, `permissions` (`module_key`, `action_key`), `role_permissions`, `staff_role_assignments`, `admin_activity_logs` (append-only before/after JSON diff, actor IP, timestamp).
9. **System & Observability (7 tables)**:
   - `application_settings`, `ecosystem_shortcuts` (Mithra Matrimony, Mithra Shopping, Astro 11, Mithra Classified), `notification_campaigns`, `payment_transactions` (master gateway-agnostic ledger with `idempotency_key UNIQUE`, `gateway_order_id`, `gateway_payment_id`, `signature_verified BOOLEAN`), `audit_logs`, `error_logs`, `feature_flags`.

---

## 7. Backend REST API Specification (`/api/v1`)

**Base URL:** `https://api.<domain>/api/v1`  
**Standard Envelope:**
```json
{
  "success": true,
  "data": {},
  "meta": { "request_id": "req_01J...", "timestamp": "2027-01-14T00:00:00Z", "lang": "ta" },
  "error": null
}
```

### Cross-Cutting API Security Controls
- **Authentication**: `Authorization: Bearer <Firebase_ID_Token>` verified server-side via Firebase Admin SDK.
- **Admin Isolation**: `/api/v1/admin/*` requires verified staff account + active status + granular `require_permission("module", "action")` dependency injection.
- **Idempotency**: All payment creation, webhook verification, PDF unlock, and scheduled generation endpoints require `Idempotency-Key` header or deterministic composite key.
- **Rate Limiting**: Tiered sliding-window limits (e.g., `10 req/min` on heavy `/astrology/*` & `/biodata/*/preview`, `60 req/min` on read endpoints, strict webhook IP/HMAC verification).

### Complete Endpoint Matrix

| Domain | Method & Path | Auth / Permission | Purpose & Key Behaviour |
| :--- | :--- | :--- | :--- |
| **Auth** | `POST /auth/verify-token` | Firebase ID Token | Upserts `users` row from Firebase UID & phone; returns user profile & onboarding flags. |
| | `GET /auth/me` | User Auth | Current user identity, language, active subscription flag, astrologer status. |
| | `POST /auth/logout` | User Auth | Unregisters device FCM token & revokes refresh session where requested. |
| **User & Profile** | `GET /users/me`, `PUT /users/me` | User Auth | Read/update name, optional Rasi/Nakshatra, preferred location, language (`ta`/`en`). |
| | `GET /users/me/birth-details`, `PUT /users/me/birth-details` | User Auth (Owner Only) | Manage private DOB, exact birth time, birth place coordinates, gender. |
| | `GET /users/me/saved-records`, `POST /users/me/saved-records`, `DELETE /users/me/saved-records/{id}` | User Auth | Manage Birthday/Anniversary reminders, saved dates, favorites, personal notes. |
| | `GET /users/me/subscriptions`, `GET /users/me/payments`, `GET /users/me/biodata-history` | User Auth | Unified personal billing and generated PDF history. |
| | `POST /users/me/deletion-request` | User Auth | Initiates compliant account & personal birth/biodata purge workflow. |
| **Home & Config** | `GET /home/feed` | Optional Auth | Aggregated payload for Home Screen (Today's Calendar, Panchangam summary, Star info, Upcoming Festivals/Muhurthams, Horoscope preview, Ecosystem shortcuts) cached by `(date, location_id, lang)`. |
| **Calendar (Multi-Year)** | `GET /calendar/years` | Public | Returns all `PUBLISHED` and `ARCHIVED` (historical) years available for user selection, plus default current year metadata. |
| | `GET /calendar/year/{year}` | Public | Year metadata, Tamil year Samvatsara transition (Chithirai 1), Tamil months, and summary festival/holiday counts (`404` if future year is unpublished). |
| | `GET /calendar/month/{year}/{month}` | Public | Full daily cells with Tamil date, Tithi, Nakshatra, Vratham/Festival/Holiday/Muhurtham badges for any published or archived year. |
| | `GET /calendar/date/{date}` | Public | Deep date detail + location-aware Panchangam + shareable metadata (`?location_id=&lang=`). |
| | `GET /calendar/festivals`, `GET /calendar/vrathams`, `GET /calendar/holidays`, `GET /calendar/muhurthams` | Public | Filterable lists parameterized by `?year=&month=&category=&region=` (zero hardcoded years). |
| **Admin Multi-Year Lifecycle** | `POST /admin/calendar/years`, `POST /admin/calendar/years/{year}/generate`, `POST /admin/calendar/years/{year}/validate`, `POST /admin/calendar/years/{year}/publish`, `POST /admin/calendar/years/{year}/archive` | Staff RBAC (`calendar:create/publish`) | Full multi-year governance pipeline: create future year (`DRAFT`) -> generate 365/366-day Thirukanitham + Lahiri calculations -> validate against astronomical checks -> publish (blocked if unvalidated) -> archive past years preserving history. |
| **Panchangam** | `GET /panchangam/daily`, `GET /panchangam/date/{date}` | Public | Complete 22-element Panchangam for `?location_id=` (defaults to Pollachi). |
| | `GET /panchangam/locations` | Public | Searchable Tamil Nadu cities/districts & global locations with coordinates/timezones. |
| | `POST /panchangam/calculate` | User Auth (Rate Limited) | On-demand calculation via Astrology Engine for custom `(date, lat, lon, tz)`. |
| **Astrology Services** | `POST /astrology/jathagam` | User Auth | Full Thirukanitham birth chart (Rasi D1, Navamsa D9, Planetary table, Dasha summary). |
| | `POST /astrology/marriage-compatibility` | User Auth | South Indian 10-Porutham + Dosha Samya compatibility between Bride & Groom inputs. |
| | `POST /astrology/numerology`, `POST /astrology/prasannam` | User Auth | Dedicated Numerology & Prasannam calculation services. |
| | `POST /astrology/dasha`, `POST /astrology/navamsa`, `POST /astrology/planetary-positions`, `POST /astrology/dosha-analysis` | User Auth | Modular individual service endpoints with engine version provenance. |
| | `GET /astrology/gochara` | Public | Active & upcoming planetary transits (Guru, Sani, Rahu/Ketu, etc.) with 12-Rasi effects. |
| **Horoscope** | `GET /horoscope/daily`, `/weekly`, `/monthly`, `/yearly` | Public | Published 12-Rasi predictions for current/target period (`?lang=ta`). |
| | `GET /horoscope/rasi/{rasi}` | Public | Complete multi-period detail for a specific Rasi (`1..12` or slug). |
| **Premium Horoscope** | `GET /premium/plans` | Public | Active Admin-configured subscription plan(s) (initial ₹30 / 30 days). |
| | `POST /premium/subscribe` | User Auth | Creates backend payment order (`Idempotency-Key` required). |
| | `POST /premium/verify-payment` | User Auth / Webhook | Verifies gateway signature + server-to-server status; activates 30-day entitlement. |
| | `GET /premium/status`, `GET /premium/daily-horoscope`, `GET /premium/history` | Active Subscriber | Today's premium prediction + rolling 30-day subscriber history. |
| **Biodata PDF** | `GET /biodata/config` | Public | Dynamic Admin-configured form fields, labels, active price (₹10), and chart rules. |
| | `POST /biodata`, `GET /biodata/{id}`, `PUT /biodata/{id}` | User Auth (Owner Only) | Create/update biodata draft across Personal, Family, Education, Horoscope sections. |
| | `POST /biodata/{id}/photo` | User Auth (Owner Only) | Validated image upload (MIME/size check) -> private Cloud Storage bucket. |
| | `POST /biodata/{id}/charts` | User Auth (Owner Only) | Save manual South Indian 12-house Rasi & Navamsa planet placements. |
| | `POST /biodata/{id}/preview` | User Auth (Owner Only) | Renders watermarked 1-page preview image/PDF & validates 1-page fit before payment! |
| | `POST /biodata/{id}/payment` | User Auth (Owner Only) | Creates ₹10 payment order; verified via `/payments/webhook` or `/payments/verify`. |
| | `POST /biodata/{id}/generate-pdf` | User Auth (Owner + Paid) | Hard check `payment.status == 'VERIFIED'`; invokes `pdf-service` for clean 1-page PDF. |
| | `GET /biodata/{id}/download` | User Auth (Owner + Paid) | Issues short-lived (15 min) signed Cloud Storage download URL. |
| **Astrologer Marketplace** | `GET /astrologers`, `GET /astrologers/{id}` | Public | Lists **only** `APPROVED` astrologers with active, paid, non-expired `ad_orders` matching user's City/District/State/All-India filter, ordered by Plan Priority. |
| | `POST /astrologers/{id}/track-click` | Public (Rate Limited) | Records `WHATSAPP_CLICK` or `CALL_CLICK` analytics event. |
| | `POST /astrologers/register`, `PUT /astrologers/{id}`, `POST /astrologers/{id}/documents` | User Auth | Astrologer onboarding & certificate uploads. |
| | `GET /astrologers/plans` | User Auth | Lists active Admin-configured Ad Plans (Basic ₹500+, Featured, Premium, Celebrity). |
| | `POST /astrologers/advertisements`, `POST /astrologers/advertisements/payment` | Approved Astrologer | Select plan + multi-district geo targets + complete payment order. |
| | `GET /astrologers/dashboard` | Astrologer Auth | Verification state, active ad expiry countdown, impressions, WhatsApp & Call clicks, renewal CTA. |
| **Payments** | `POST /payments/verify`, `POST /payments/webhooks/{gateway}` | User Auth / HMAC Sig | Unified payment abstraction verification & asynchronous webhook reconciliation. |
| **Internal Jobs** | `POST /internal/jobs/generate-daily-horoscope` | Cloud Scheduler OIDC | `22:00 IST` idempotent next-day generation job. |
| | `POST /internal/jobs/validate-daily-horoscope` | Cloud Scheduler OIDC | `23:00 IST` validation gate & Admin alert trigger on missing/failed items. |
| | `POST /internal/jobs/dispatch-midnight-horoscope` | Cloud Scheduler OIDC | `00:00 IST` enqueues Cloud Tasks FCM batches for active subscribers. |
| | `POST /internal/jobs/expire-subscriptions-and-ads` | Cloud Scheduler OIDC | Hourly/daily sweep marking expired subscriptions & astrologer ads + renewal reminders. |
| **Admin API** | `/admin/dashboard`, `/admin/users/*`, `/admin/calendar/*`, `/admin/panchangam/*`, `/admin/engine/*`, `/admin/horoscope/*`, `/admin/subscriptions/*`, `/admin/biodata/*`, `/admin/astrologers/*` (`/approve`, `/reject`), `/admin/ad-plans/*`, `/admin/muhurtham/*`, `/admin/festivals/*`, `/admin/gochara/*`, `/admin/notifications/*`, `/admin/payments/*`, `/admin/reports/*`, `/admin/staff/*`, `/admin/settings/*`, `/admin/audit-logs` | Staff Auth + Granular RBAC (`module:action`) | Full backend management across all 18 Admin Panel modules with immutable audit logging on every mutating request. |

---

## 8. Google Cloud Deployment Architecture

All infrastructure runs inside **one Google Cloud Project (`mithra-tamil-calendar`)** initially, isolating `dev`, `staging`, and `prod` via Cloud Run service prefixes, separate PostgreSQL databases/users (with strict IAM & backups on `prod`), separate Cloud Storage prefixes/buckets, and Secret Manager secret versions.

```mermaid
flowchart TD
    subgraph EndUsers["Users & Administrators"]
        UApp["Android App (Capacitor) & Mobile/Desktop Web"]
        AdminU["Admin Staff Browser (admin.domain)"]
    end

    subgraph EdgeAndAuth["Firebase & Edge Layer"]
        FH_User["Firebase Hosting Target 1: user-web"]
        FH_Admin["Firebase Hosting Target 2: admin-web"]
        FAuth["Firebase Auth (Phone OTP + App Check)"]
        CArmor["Cloud Armor / HTTPS Load Balancer or Custom Domain"]
    end

    subgraph CloudRun["Cloud Run Serverless Compute (asia-south1 Mumbai/Chennai)"]
        CR_API["mithra-api (Core FastAPI)"]
        CR_Astro["mithra-astrology-engine (Internal Ingress Only)"]
        CR_PDF["mithra-pdf-service (Internal Ingress Only)"]
        CR_Worker["mithra-notification-worker (Internal / OIDC Only)"]
    end

    subgraph DataAndSecrets["Stateful & Security Services"]
        CSQL[("Cloud SQL for PostgreSQL 16")]
        GCS_Pub["Cloud Storage: Public Assets (Deity headers, Festival banners)"]
        GCS_Priv["Cloud Storage: Private Bucket (Biodata Photos, PDFs, Astrologer Certs)"]
        SecMgr["Secret Manager (DB creds, Razorpay keys)"]
    end

    subgraph AsyncAndOps["Scheduling, Messaging & Observability"]
        CSched["Cloud Scheduler (10 PM, 11 PM, 12 AM IST Crons)"]
        CTasks["Cloud Tasks Queue (Idempotent FCM & Retry Batches)"]
        FCM["Firebase Cloud Messaging"]
        CLog["Cloud Logging & Cloud Monitoring + Billing Alerts"]
    end

    UApp --> FH_User
    AdminU --> FH_Admin
    UApp --> FAuth
    AdminU --> FAuth
    UApp --> CArmor --> CR_API
    AdminU --> CArmor

    CR_API --> FAuth
    CR_API --> CSQL
    CR_API --> GCS_Pub
    CR_API --> GCS_Priv
    CR_API --> SecMgr
    CR_API --> CR_Astro
    CR_API --> CR_PDF
    CR_PDF --> GCS_Priv

    CSched --> CR_Worker
    CR_Worker --> CTasks --> CR_Worker
    CR_Worker --> CSQL
    CR_Worker --> CR_Astro
    CR_Worker --> FCM
    CR_API --> CLog
    CR_Astro --> CLog
    CR_PDF --> CLog
    CR_Worker --> CLog
```

### Key GCP Security & Cost-Efficiency Design Choices
1. **Region Selection**: `asia-south1` (Mumbai) for sub-30ms latency across Tamil Nadu (Pollachi, Coimbatore, Chennai, Madurai).
2. **Internal Service-to-Service Auth**: `mithra-astrology-engine`, `mithra-pdf-service`, and `mithra-notification-worker` disallow unauthenticated public internet calls (`--no-allow-unauthenticated`). Only `mithra-api` and `Cloud Scheduler / Cloud Tasks` dedicated IAM Service Accounts hold `roles/run.invoker`.
3. **Least-Privilege Service Accounts**:
   - `sa-mithra-api`: Cloud SQL Client, Secret Accessor (scoped secrets only), Storage Object Creator/Signer on private bucket, Cloud Run Invoker on `astrology-engine` & `pdf-service`.
   - `sa-mithra-astro`: Stateless compute only (zero DB or Storage access needed!).
   - `sa-mithra-pdf`: Read access to template assets + Write access to `biodata-pdfs/` prefix only.
   - `sa-mithra-worker`: Cloud SQL Client, Cloud Tasks Enqueuer, Firebase Messaging Admin.
4. **Scale-to-Zero Discipline**: `min-instances = 0` in `dev`/`staging` and on `pdf-service` / `notification-worker` so idle compute costs ₹0; optional `min-instances = 1` on `prod` `mithra-api` only after public launch if cold starts need elimination.
