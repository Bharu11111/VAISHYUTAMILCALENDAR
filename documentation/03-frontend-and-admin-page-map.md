# Mithra Tamil Calendar 2027 — Implemented Frontend & Admin Page Map

## 1. User Web Application (`apps/user-web` — Port 5173)

### Primary Navigation (Strictly 5 Bottom Navigation Items)
1. **Home** (`/`) — Today's Tamil Calendar Card, Panchangam Summary, Important Star Info, **6 Home Service Cards**, Today's Special, Upcoming Festivals & Muhurtham, Daily Horoscope Preview, Premium Promotion & Admin-configurable Mithra Ecosystem Shortcuts.
2. **Calendar** (`/calendar`) — **Permanent Multi-Year Platform** (auto-detects user's local year, month & timezone; supports 2025 Archived, 2026, 2027, 2028, 2029 & unlimited future published years; Previous/Next Year controls + Year selector + Jump to Today + 60-year Tamil Samvatsara mapping + Date Details & Share modal).
3. **Panchangam** (`/panchangam`) — All 22 Panchangam elements with dynamic location selector (Pollachi default + 10 Tamil Nadu / regional cities).
4. **Horoscope** (`/horoscope`) — All 12 Rasis × 4 Periods (Daily, Weekly, Monthly, Yearly) × 10 life sections + General Rasi accuracy scope disclaimer.
5. **More** (`/more`) — Complete 20-entry directory linking Profile, Jathagam, Reminders, Saved Records, Services, Astrologers, Premium, Holidays, Tamil Month/Rasi/Nakshatra/Horai guides, Language/Notification settings, Privacy, Terms, About & Support.

### Home Service & Sub-Module Routes (Not in Bottom Nav)
- `/astrologers` — Paid-Only Astrologer Marketplace (City/District/Multi-District/All-India filters, **WhatsApp & Call buttons only**, live click counters) + Partner Registration & Ad Plans (`₹500+`).
- `/muhurtham` — All 10 Muhurtham categories with year filter & sharing.
- `/vratham` — All 9 Vrathams with interactive reminder toggles.
- `/festivals` — Major, Temple & Regional Tamil Nadu Festivals.
- `/gochara` — All 8 Planetary Transits (Guru, Sani, Rahu, Ketu, Mars, Sun, Mercury, Venus) × 12 Rasi effects.
- `/services` — All 12 Dedicated Astrology Services with progressive Birth Time/Place inputs.
- `/premium` — Premium Services Hub.
- `/premium/daily-horoscope` — ₹30 / 30-day Daily Horoscope Subscription with mock checkout & 30-day history.
- `/premium/biodata` — 6-step Matrimonial Biodata PDF Studio with **Manual South Indian 12-House Rasi & Navamsa Chart Editor**, watermarked preview, mock ₹10 unlock & strict 1-page printable A4 sheet.
- `/profile`, `/holidays`, `/reference/:topic` — Full User Personalization, Holidays (Govt/Bank/School) & Reference Guides.

---

## 2. Separate Admin Web Panel (`apps/admin-web` — Port 5174)

All 18 modules implemented with live least-privilege RBAC Role Switcher & Audit Logging:
1. `/dashboard` — Executive KPIs, Revenue & Engagement Charts, Pending Tasks
2. `/users` — User Directory, Subscription status & Account Deletion Purge
3. `/calendar` — **Multi-Year Lifecycle Manager** (Create unlimited future years, Generate Thirukanitham + Lahiri Calculations, Validate Data, Publish Year [strictly gated], Archive historical years, plus year-scoped Holiday CRUD & Tamil Month boundaries)
4. `/panchangam` — Location-Aware Panchangam Inspector & Validation Logs
5. `/astrology-engine` — Permission-Locked Thirukanitham/Lahiri Console & Validation Sandbox
6. `/horoscope` — 12 Rasi × 4 Period Bilingual Editor (Draft / Publish)
7. `/subscriptions` — ₹30/30d Plan Config, 10 PM/11 PM/12 AM Batch Approval & Subscribers
8. `/biodata-pdf` — Deity Image Upload, Header Branding, Field Visibility, ₹10 Price & Live 1-Page Preview
9. `/astrologers` — Certificate Verification, Approve/Reject Workflow & Click Analytics
10. `/ad-plans` — Paid Plan CRUD (Basic ₹500+, Featured, Premium, Celebrity Sponsored)
11. `/muhurtham` — 10-Category Muhurtham Management
12. `/vratham-festivals` — Festivals & Vrathams Publication Manager
13. `/gochara` — 8-Planet Gochara Management
14. `/notifications` — Mock FCM Push Campaign Scheduler & Delivery Telemetry
15. `/payments` — Unified Payment Ledger (Biodata, Subscriptions, Ads) & Refund Action
16. `/reports` — 6 Operational Reports with live client-side CSV Export
17. `/staff-permissions` — Staff Accounts, Interactive 18×8 RBAC Matrix & Audit Logs
18. `/settings` — Branding, Default Location, Feature Toggles, Ecosystem Shortcuts & Maintenance Mode
