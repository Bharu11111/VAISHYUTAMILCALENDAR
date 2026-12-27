# Mithra Tamil Calendar 2027 — Roadmap, Risks, Cloud Costs & Phase 1 Plan

---

## 9. Development Roadmap & Phase Dependencies

Per Part 26 & Part 27 Rule 22, development proceeds through **12 gated phases**. Production databases, live OTP SMS charges, and real payment gateways are **not** connected until the Phase 2 interactive prototype is reviewed and approved.

```mermaid
flowchart TD
    P1["Phase 1: Project Foundation & Design System"] --> P2["Phase 2: Interactive Frontend & Admin Prototype (Labeled Sample Data)"]
    P2 --> Gate1{"Owner Approval Gate"}
    Gate1 --> P3["Phase 3: PostgreSQL Schema, Migrations, Firebase OTP & RBAC"]
    Gate1 --> P5["Phase 5: Own Astrology Engine (Thirukanitham + Lahiri Validation)"]
    P3 --> P4["Phase 4: Calendar 2027+ & 22-Point Location Panchangam APIs"]
    P5 --> P4
    P4 --> P6["Phase 6: Horoscope CMS & ₹30/30d Midnight Subscription Pipeline"]
    P3 --> P7["Phase 7: Matrimonial Biodata Manual Chart Editor & ₹10 1-Page PDF"]
    P3 --> P8["Phase 8: Astrologer Marketplace, Verification & ₹500+ Geo-Targeted Ads"]
    P5 --> P9["Phase 9: Muhurtham, Vratham, Festivals, Gochara & 12 Astrology Services"]
    P4 --> P9
    P6 --> P10["Phase 10: Admin Panel Completion, Reports, Staff RBAC & Audit Logs"]
    P7 --> P10
    P8 --> P10
    P9 --> P10
    P10 --> P11["Phase 11: Full QA, Almanac Validation, Tamil PDF Stress Tests & Security Audit"]
    P11 --> P12["Phase 12: GCP Production Deployment, Capacitor Android Build & Play Store Prep"]
```

### Phase-by-Phase Milestone Deliverables & Dependencies

| Phase | Milestone Focus | Prerequisite | Exit Criteria / Verification Gate |
| :--- | :--- | :--- | :--- |
| **Phase 1** | Monorepo foundation, Git setup, Green/Gold/Cream design system, Tamil typography, User App 5-tab shell, Admin 18-module shell, reusable UI primitives, technical docs. | Blueprint Approval | Both `user-web` and `admin-web` build & run cleanly with responsive bilingual layouts and shared `packages/ui`. |
| **Phase 2** | Complete interactive User Web & Admin Web prototype using realistic, **explicitly badged sample data** (`[SAMPLE PROTOTYPE DATA]`), working South Indian chart editor UI, and simulated flows. | Phase 1 | All user flows (Home, Calendar, Panchangam, Horoscope, Biodata wizard, Astrologer directory, Admin modules) navigable and approved by Owner. |
| **Phase 3** | PostgreSQL schema + Alembic migrations (all 9 groups), FastAPI core setup, Firebase Phone OTP integration, user profile APIs, Staff RBAC middleware. | Phase 2 Approval | Token verification, least-privilege RBAC unit tests, and migration up/down checks pass locally/staging. |
| **Phase 4** | Multi-year Tamil/English Calendar API (2027+), Tamil month mapping, 22-element location-aware Panchangam API (Pollachi default + city selector). | Phase 3 & Core of Phase 5 | Zero hardcoded dates; dynamic API responses match benchmark Panchangam timings for Pollachi & Chennai. |
| **Phase 5** | Dedicated Thirukanitham + Lahiri Astrology Engine (`services/astrology-engine`): planetary longitudes, Rasi/Navamsa charts, Vimshottari Dasha, Gochara, Chandrashtamam. | Phase 1 (can run parallel to Phase 3) | Automated test suite passes against **20+ benchmark dates/times/locations** from published Tamil Thirukanitham Panchangam references. |
| **Phase 6** | 12-Rasi × 4-period Horoscope CMS, ₹30/30-day Subscription checkout, 10 PM generation -> 11 PM validation -> 12:00 AM IST Cloud Tasks + FCM push pipeline. | Phases 3, 4 | Idempotency tests prove zero duplicate generation or double midnight notifications under retry scenarios. |
| **Phase 7** | Matrimonial Biodata generator: dynamic forms, manual 12-house Rasi/Navamsa editor, watermarked preview, ₹10 verified payment unlock, WeasyPrint HarfBuzz 1-page PDF service, Admin Deity/header customization. | Phase 3 | Stress tests with long Tamil names/addresses, missing optional fields, and high-res photos strictly output **1 page** with zero broken Tamil ligatures. |
| **Phase 8** | Astrologer registration, certificate upload, Admin verification workflow, Basic (₹500+)/Featured/Premium/Celebrity ad plans, multi-district targeting, WhatsApp/Call click analytics. | Phase 3 | Unapproved/rejected profiles cannot go live even if a payment webhook arrives; geo-filtering prioritizes paid tiers accurately. |
| **Phase 9** | 10 Muhurtham categories, 9 Vrathams + regional Festivals, 8 Gochara Peyarchi modules, and 12 dedicated Astrology Service screens. | Phases 4, 5 | All modules data-driven from Admin/Engine with native share cards working on mobile/desktop. |
| **Phase 10** | Live Admin Dashboard KPIs, CSV/PDF reports, Staff account & permission matrix UI, Notification campaign builder, Ecosystem shortcut settings, Audit log viewer. | Phases 6, 7, 8, 9 | Every Admin metric queries real database aggregates; unauthorized staff actions return HTTP `403` and log audit events. |
| **Phase 11** | End-to-end Playwright tests, API security & ownership penetration tests (IDOR checks on birth details & biodata PDFs), Razorpay test-mode webhook chaos tests, Android Capacitor device testing. | Phase 10 | 100% critical test pass rate; zero P0/P1 security or calculation defects. |
| **Phase 12** | GCP `mithra-tamil-calendar` prod provisioning, Cloud SQL HA/backups, Secret Manager, Cloud Armor/rate limits, billing alerts, Firebase Hosting + Cloud Run deploy, signed Android `.aab` Play Store bundle. | Phase 11 | Production smoke tests green, monitoring alerts active, Android release signed. |

---

## 10. Technical Risks, Mitigations & Expected Google Cloud Costs

### 10.1 Key Technical & Operational Risks

| Risk | Severity | Root Cause | Architectural Mitigation |
| :--- | :--- | :--- | :--- |
| **1. Firebase Phone Auth SMS Costs & Abuse in India** | **HIGH** | Firebase Phone Auth bills per SMS sent beyond tiny free tiers (often \$0.01–\$0.05/SMS in India = ₹0.85–₹4.20 per OTP). Bot spam or frequent re-logins can erode ₹10/₹30 micro-transaction margins. | Enable **Firebase App Check** (Play Integrity on Android + reCAPTCHA Enterprise on Web), enforce strict per-IP/per-phone resend cooldowns (60s -> 5m -> 24h cap), keep public Calendar/Panchangam accessible **without forced login**, use long-lived refresh sessions (90 days), and configure GCP daily billing alerts from Day 1. |
| **2. Thirukanitham Boundary Discrepancies** | **HIGH** | Minor differences (~1–2 arcminutes in Ayanamsa or Sunrise refraction/disc-center vs upper-limb convention) can shift a Tithi/Nakshatra end-time by 2–4 minutes or shift a Tamil month start date near sunset. | Document exact astronomical constants (Chitrapaksha Lahiri Ayanamsa, atmospheric refraction standard, Pollachi reference coordinates) upfront and validate against trusted Tamil Nadu printed Panchangams across 2026–2028 edge cases before enabling accuracy badges. |
| **3. Ephemeris Open-Source Licensing Trap** | **MEDIUM-HIGH** | `pyswisseph` (Swiss Ephemeris) is licensed under **AGPLv3** unless a commercial license is purchased. | Default to **NASA JPL DE440s Ephemeris + `skyfield` (MIT License)** for planetary state vectors, keeping Mithra's proprietary codebase 100% commercially clean without extra license fees. |
| **4. Broken Tamil Ligatures or 2-Page Spill in Biodata PDFs** | **HIGH** | Standard canvas/PDF libraries mishandle Tamil complex script shaping (கொ, கோ, கை, ஸ்ரீ), and user-entered long addresses can overflow A4 height. | Use **WeasyPrint (Pango + HarfBuzz)** with embedded `Noto Serif Tamil` / `Noto Sans Tamil`, SVG vector charts, and an automated 3-tier density fitter + pre-payment preview check (`len(pages) == 1`). |
| **5. Midnight (12:00 AM IST) Notification Thundering Herd** | **MEDIUM** | Sending tens of thousands of push notifications simultaneously at `00:00 IST` and users opening the app together creates a sharp midnight traffic spike. | Pre-generate & cache daily predictions by `22:00 IST`, validate at `23:00 IST`, use **FCM Topic / Batch fan-out (500 tokens/batch via Cloud Tasks)** at `00:00 IST`, and serve read requests from indexed/cached pre-computed rows (zero live astrology computation at midnight). |
| **6. Micro-Transaction Gateway Fees on ₹10 Biodata** | **LOW-MEDIUM** | Standard card gateways may charge 2% + GST (~₹0.24 on ₹10, acceptable), whereas fixed-fee plans hurt ₹10 tickets. | Prioritize **UPI Intent / UPI QR** (0%–low MDR on Razorpay standard percentage plans) and ensure zero fixed-per-transaction gateway tariff. |

### 10.2 Expected Google Cloud Monthly Cost Estimate (`mithra-tamil-calendar`)

> [!NOTE]
> Estimates below assume `asia-south1` (Mumbai) pay-as-you-go pricing. **Phase 1 and Phase 2 incur \$0 (₹0) in Google Cloud charges** because development and interactive prototyping run locally / on static preview builds without provisioned Cloud SQL or paid SMS traffic.

| GCP / Firebase Service | Dev / Staging (Phases 3–11) | Early Production (~10,000 MAU / 500 Paid Subs) | Growth Scale (~100,000 MAU / 5,000 Paid Subs) |
| :--- | :--- | :--- | :--- |
| **Firebase Hosting** (`user-web` + `admin-web`) | \$0 (Free Spark/Blaze tier) | \$0 – \$2 | \$5 – \$15 |
| **Cloud Run** (`api`, `astrology-engine`, `pdf`, `worker` — scale to zero) | \$0 – \$2 (Free tier: 2M req/mo) | \$5 – \$15 | \$35 – \$80 |
| **Cloud SQL for PostgreSQL** *(Largest fixed baseline once turned on)* | \$0 locally (Use local Docker Postgres in dev; ~\$9–\$15/mo `db-f1-micro` only during staging tests) | ~\$15 – \$28 (`db-f1-micro` / `db-g1-small` shared vCPU + 10–20 GB SSD + backups) | ~\$65 – \$130 (2 vCPU / 4–8 GB RAM dedicated + automated PITR backups) |
| **Cloud Storage** (Photos, Certs, Biodata PDFs with lifecycle rules) | \$0 | \$1 – \$3 | \$8 – \$20 |
| **Cloud Scheduler + Cloud Tasks + Secret Manager** | \$0 – \$1 (Free tier covers 3 jobs + 1M tasks) | \$1 – \$2 | \$3 – \$8 |
| **Firebase Cloud Messaging (FCM Push)** | \$0 (Always free) | \$0 (Always free) | \$0 (Always free) |
| **Cloud Logging & Monitoring** | \$0 (First 50 GiB/mo free) | \$0 – \$3 | \$5 – \$15 |
| **Firebase Phone Auth (SMS OTP)** *(Variable — depends on new logins/month)* | \$0 (Use Firebase Test Phone Numbers during dev/QA!) | ~\$15 – \$60 (assuming 500–1,500 real SMS OTPs/mo with long session persistence) | ~\$150 – \$500 (assuming 5,000–15,000 SMS OTPs/mo; monitor closely) |
| **Estimated Monthly Total** | **\$0 locally / ~\$10–\$18 active staging** | **~\$37 – \$113 / month (₹3,200 – ₹9,600)** | **~\$270 – \$770 / month (₹23,000 – ₹65,000)** |

---

## 11. Required Anti Gravity Skills, Agents & Marketplace Plugins

Following Part 25, we map what is **already installed** in your Anti Gravity environment versus **optional official Marketplace plugins** that will accelerate later cloud/deployment phases:

### Currently Installed & Active Capabilities
- **`supabase-postgres-best-practices` Skill (Installed)**: Used for PostgreSQL schema design, indexing foreign keys, partial indexes, connection pooling for serverless Cloud Run, and data access patterns.
- **`browser` Subagent (Built-in)**: Will be used in Phase 2, Phase 7, and Phase 11 to visually inspect responsive Tamil/English screens, test the interactive South Indian 12-house chart editor, and verify mobile/tablet/desktop viewports.
- **`image-generator` Subagent (Built-in)**: Available to generate high-resolution cultural placeholder illustrations, deity header sample art (clearly labeled for prototype/admin upload testing), and festival banners during Phase 2 prototyping.
- **`research` Subagent (Built-in)**: Available for parallel deep-dives and validation cross-checks during Phase 5 Thirukanitham mathematical verification.

### Recommended Official Marketplace Plugins (For Phase 3 & Phase 12)
No extra MCP servers are required to begin **Phase 1 or Phase 2**. Before Phase 3 (Firebase Auth) and Phase 12 (GCP Deployment), adding the official **Firebase** and **Google Cloud Developer** plugins from the Agent Marketplace (cards provided in chat) will give grounded CLI safety, ADC auth helpers, Firebase Hosting/Auth tooling, and Cloud Run deployment skills.

---

## 12. Phase 1 Implementation Checklist

Once you review this plan and confirm any preferences on the Decision Register (Section 2 of the Architecture specification), we will immediately execute **Phase 1 – Project Foundation** and proceed into **Phase 2 – Interactive Frontend Prototype**:

- [ ] **1.1 Repository & Monorepo Initialization**
  - Initialize Git repository (`.gitignore`, branch conventions, `.editorconfig`) in `d:\Mithra calender`.
  - Configure `pnpm-workspace.yaml` and `turbo.json` for `apps/*` and `packages/*`.
  - Scaffold Python workspace directory layout for `services/api`, `services/astrology-engine`, `services/pdf-service`, `services/notification-service`, `database/`, `documentation/`, and `tests/`.
- [ ] **1.2 Shared Packages (`packages/*`)**
  - `packages/types`: Core TypeScript domain models (Calendar, 22-point Panchangam, 12 Rasis, 27 Nakshatras, Biodata, South Indian Chart Houses, Astrologer Plans, Admin RBAC permissions) with explicit `isSampleData?: boolean` metadata support for Phase 2 prototyping.
  - `packages/validation`: Shared Zod validation schemas (Progressive Registration, Birth Details, Biodata Forms, Astrologer Onboarding).
  - `packages/shared-utils`: Bilingual i18n engine (`ta` primary, `en` secondary), Tamil calendar formatting utilities, Pollachi default location config.
- [ ] **1.3 Mithra Design System (`packages/ui`)**
  - Configure Tailwind CSS theme tokens: Deep Green (`#0F3D2E`), Antique Gold (`#C59B27`), Cream/Ivory (`#FDFBF4`), Kumkum Vermilion (`#B91C1C`), and Google Fonts (`Noto Serif Tamil`, `Noto Sans Tamil`, `Plus Jakarta Sans`).
  - Build core cultural & app components: Premium Ornate Tamil Card, Bilingual Badge, Prototype Sample Data Ribbon, Location Pill, Audio-free Contact Buttons (WhatsApp/Call), and the **South Indian 12-House Chart Component** (Read-Only + Interactive Manual Editor modes).
- [ ] **1.4 User Web Application Foundation (`apps/user-web`)**
  - Scaffold React + TypeScript + Vite + React Router + TanStack Query + Zustand.
  - Build responsive Mobile-First App Shell with Header (Logo, Date, Location Selector, Language Switcher, Notifications, Profile) and **strictly 5 Bottom Navigation Items** (`Home`, `Calendar`, `Panchangam`, `Horoscope`, `More`) + Desktop/Tablet adaptive navigation.
  - Wire route skeletons for all primary tabs, the **6 Home Service Cards**, Progressive OTP Login drawer, and Premium service flows.
- [ ] **1.5 Separate Admin Panel Foundation (`apps/admin-web`)**
  - Scaffold separate React + TypeScript + Vite SPA for `admin.<domain>`.
  - Build grouped sidebar & breadcrumb shell covering all **18 Admin Modules**, Role/Permission UI guard wrappers, and KPI card/data-table primitives.
- [ ] **1.6 Capacitor Android Shell Readiness (`apps/mobile`) & Documentation (`documentation/`)**
  - Prepare Capacitor configuration (`capacitor.config.ts` with app ID `com.mithra.tamilcalendar`) linked to `apps/user-web` build output.
  - Write `README.md` and architecture reference files inside `documentation/`.
  - Verify clean TypeScript compilation, production Vite builds for both `user-web` and `admin-web`, and visual browser verification.
