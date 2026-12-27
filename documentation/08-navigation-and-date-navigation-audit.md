# Mithra Tamil Calendar — Complete Navigation & Date Navigation Audit & Plan

**Phase:** Phase 2 — Navigation Audit, Architecture & Planning ONLY  
**Status:** Audit Complete — Awaiting Approval Before Modifying Phase 1 Frontend  
**Scope:** Website (`apps/user-web`) & Android App (`apps/mobile` Capacitor)  
**Restrictions Honored:** Zero Phase 1 frontend edits made, zero Firebase/GCP connections, zero databases or production APIs created.

---

## 1. Website Navigation Map

Desktop & tablet web preserves the Mithra Deep Green / Antique Gold / Cream identity while providing clear, non-duplicated access to all **12 primary Website destinations** and **10 Footer links**.

### 1.1 Desktop Header Navigation (12 Core Destinations — Grouped Cleanly to Avoid Clutter)

```mermaid
flowchart LR
    LOGO["Mithra Tamil Calendar Logo -> /"] --> NAV["Website Main Navigation (12 Items)"]
    NAV --> N1["1. Home -> /"]
    NAV --> N2["2. Tamil Calendar -> /calendar"]
    NAV --> N3["3. Daily Calendar -> /calendar/day/:today"]
    NAV --> N4["4. Panchangam -> /panchangam"]
    NAV --> N5["5. Rasi Palan -> /horoscope"]
    NAV --> N6["6. Gochara Palan -> /gochara"]
    NAV --> MORE_DD["Services & Premium Dropdown"]
    MORE_DD --> N7["7. Personalized Daily Reports -> /account/daily-reports"]
    MORE_DD --> N8["8. My Horoscope -> /account/horoscope"]
    MORE_DD --> N9["9. Biodata Studio -> /premium/biodata"]
    MORE_DD --> N10["10. Astrologers -> /astrologers"]
    MORE_DD --> N11["11. Premium Subscription -> /premium"]
    NAV --> N12["12. My Account -> /account/profile (or /auth/login)"]
```

- **Header Right Utility Icons (Preserved):** Location Dropdown (`Pollachi` default), Language Switcher (`தமிழ் / English`), Notifications Drawer, Account/Profile Menu.
- **Active Menu Highlighting:** Every active route highlights its corresponding top-level item (or parent dropdown).

### 1.2 Website Footer Navigation (10 Required Links — Currently Missing)

| Column | Footer Links | Target Route |
| :--- | :--- | :--- |
| **Calendar & Astrology** | Tamil Calendar · Panchangam · Astrology Services · Premium Subscription | `/calendar`, `/panchangam`, `/services`, `/premium` |
| **Company & Support** | About Us · Contact Us | `/reference/about`, `/support` |
| **Legal & Account Safety** | Privacy Policy · Terms & Conditions · Refund Policy · Delete Account | `/legal/privacy-policy`, `/legal/terms`, `/legal/refund-policy`, `/account/delete` |

---

## 2. Android App Navigation Map (Capacitor Mobile UI)

### 2.1 Bottom Navigation Bar (Strictly 5 Primary Items)

| Slot | Label (English / Tamil) | Route | Active Match |
| :---: | :--- | :--- | :--- |
| 1 | **Home** / முகப்பு | `/` | Exact `/` |
| 2 | **Calendar** / காலண்டர் | `/calendar` | `/calendar` & `/calendar/day/*` |
| 3 | **Panchangam** / பஞ்சாங்கம் | `/panchangam` | `/panchangam` & `/panchangam/*` |
| 4 | **Predictions** / பலன்கள் | `/horoscope` | `/horoscope`, `/gochara` |
| 5 | **More** / மேலும் | `/more` | `/more`, `/account/*`, `/services`, `/astrologers`, `/premium/*`, `/legal/*` |

### 2.2 Android `More` Menu Structure (Secondary & Account Features)

```mermaid
flowchart TD
    MORE["More Tab (/more)"] --> G1["Astrology & Services"]
    G1 --> M1["Gochara Palan -> /gochara"]
    G1 --> M2["My Horoscope -> /account/horoscope"]
    G1 --> M3["Premium Reports (7-Day) -> /account/daily-reports"]
    G1 --> M4["Biodata Studio -> /premium/biodata"]
    G1 --> M5["Astrologers -> /astrologers"]
    G1 --> M6["Subscription -> /premium"]
    G1 --> M7["Muhurtham / Vratham / Festivals / 12 Services"]

    MORE --> G2["Account & Preferences"]
    G2 --> A1["My Profile -> /account/profile"]
    G2 --> A2["My Birth Details -> /account/birth-details"]
    G2 --> A3["Notifications -> /account/notifications"]
    G2 --> A4["Account Settings -> /account/settings"]
    G2 --> A5["Help & Support -> /support"]
    G2 --> A6["Privacy Policy -> /legal/privacy-policy"]
    G2 --> A7["Delete Account -> /account/delete"]
    G2 --> A8["Logout (Action with Confirm) -> /account/logout"]
```

- **Android Hardware/System Back Behavior:** Capacitor `App.addListener('backButton')` checks `window.history.length` and React Router stack: returns cleanly to the exact previous page (e.g., Daily Calendar → exact Monthly Calendar month/year; Home → exit confirmation toast).

---

## 3. Calendar Date Navigation Flow (Monthly, Daily & Panchangam)

### 3.1 Synchronized Date State & URL Architecture

```mermaid
flowchart TD
    MC["Monthly Calendar\n/calendar?year=YYYY&month=MM\n[← Prev Year] [Year Select] [Next Year →]\n[← Prev Month] [Month Select] [Next Month →] [Today]"]
    DC["Daily Calendar\n/calendar/day/YYYY-MM-DD\n[← Back to Calendar]\n[← Prev Day] [Selected Date] [Next Day →] [Today]"]
    PN["Daily Panchangam\n/panchangam/YYYY-MM-DD (or /panchangam?date=YYYY-MM-DD)\n[← Prev Day] [Date Picker] [Next Day →] [Today]"]
    RP["Daily Rasi Palan\n/horoscope?period=daily&date=YYYY-MM-DD\n[← Prev Day] [Date] [Next Day →] [Today] + 12 Rasis"]

    MC -- "Tap any date cell\n(syncs store + URL)" --> DC
    DC -- "← Prev Day / Next Day →\n(Pure UTC calendar arithmetic)" --> DC
    DC -- "Today button\n(jumps to IST today)" --> DC
    DC -- "Back to Calendar / Browser Back /\nAndroid System Back" --> MC
    DC -- "Open Full 22-Point Panchangam\n(preserves YYYY-MM-DD)" --> PN
    PN -- "← Prev Day / Next Day → / Today" --> PN
    PN -- "Back / Switch to Calendar\n(preserves YYYY-MM-DD)" --> MC
    DC -- "Explore Full Rasi Palan" --> RP
```

### 3.2 Strict Date-Transition Engineering Rules
1. **Pure UTC Calendar Arithmetic (`shiftIsoDateUtc`)**: Compute `new Date(Date.UTC(y, m - 1, d + deltaDays))` to guarantee zero off-by-one bugs across:
   - Month-end transitions (`Jan 31 -> Feb 1`, `Apr 30 -> May 1`)
   - Year-end transitions (`2026-12-31 -> 2027-01-01`, `2027-01-01 -> 2026-12-31`)
   - Leap-year transitions (`2028-02-28 -> 2028-02-29 -> 2028-03-01` vs non-leap `2027-02-28 -> 2027-03-01`)
2. **Available Date Range Boundaries**:
   - Derive `minDate = `${minPublishedYear}-01-01`` and `maxDate = `${maxPublishedYear}-12-31`` from published/archived years in `availableYears`.
   - Disable `← Previous Day` at `minDate` and `Next Day →` at `maxDate`, with a clear bilingual tooltip/banner if a deep link targets an unpublished date.
3. **URL-First Source of Truth**:
   - Opening `/calendar/day/2027-01-14` directly (deep link or browser refresh) validates the ISO date, loads `2027-01-14`, and synchronizes `useUserStore.selectedDate`.
   - Returning to `/calendar?year=2027&month=1` restores the exact month, year, and highlighted date.
   - Browser Back/Forward updates React Router params and refreshes Tamil date, English date, Tithi, Nakshatra, Yoga, Karana, Panchangam, special-day SVG icons, Festivals, Daily Gochara, and Daily 12 Rasi Palan together.
4. **Today Button Guarantee**: Always computes the current date in `Asia/Kolkata` (or user's local timezone per Multi-Year Calendar spec) and navigates immediately to that exact date/month.

---

## 4. Complete Planned Route List (`apps/user-web`)

| Category | Route | Status in Phase 1 | Notes |
| :--- | :--- | :--- | :--- |
| **Core Public** | `/` | Exists | Home Screen |
| | `/calendar` (supports `?year=YYYY&month=MM`) | Exists (missing URL params) | Monthly & Yearly Calendar |
| | `/calendar/day/:date` | Exists (missing Today btn & bounds) | Dedicated Daily Calendar |
| | `/daily` | **Missing** | Redirects to `/calendar/day/<today>` |
| | `/panchangam` & `/panchangam/:date` | Partial (`:date` missing) | 22-Element Daily Panchangam |
| | `/horoscope` | Exists (missing daily date nav) | 12 Rasi Palan (General) |
| | `/gochara` | Exists | Planetary Transits |
| | `/more` | Exists (missing secondary links) | Mobile & Secondary Menu Hub |
| **Services & Cultural** | `/muhurtham`, `/vratham`, `/festivals` | Exists | Cultural Modules |
| | `/astrologers`, `/services` | Exists | Marketplace & 12 Astrology Services |
| | `/holidays` | Exists | Govt, Bank & School Holidays |
| | `/reference/:topic` | Exists | Tamil Months, Rasi, Nakshatra, Horai, About |
| **Premium** | `/premium` | Exists | Premium Hub & Subscription Plans |
| | `/premium/daily-horoscope` | Exists | ₹30 / 30-Day Daily Horoscope |
| | `/premium/biodata` | Exists | ₹10 Matrimonial Biodata PDF Studio |
| **Auth (Logged-Out)** | `/auth/login` | **Missing (Modal only)** | Dedicated Login + `?redirect=` return URL |
| | `/auth/register` | **Missing (Modal only)** | Dedicated Registration page |
| | `/auth/verify-otp` | **Missing (Modal only)** | Dedicated OTP Verification page |
| **Account (Logged-In)** | `/account/profile` (alias `/profile`) | Partial (tab-sync bug) | My Profile |
| | `/account/birth-details` | **Missing (combined in tab)** | Private Birth Details page |
| | `/account/horoscope` | **Missing** | My Horoscope (Natal/Rasi/Nakshatra) |
| | `/account/daily-reports` & `/account/daily-reports/:date` | **Missing** | Personalized Daily Reports (7-Day Retention + Entitlement Guard) |
| | `/account/subscriptions` | **Missing (combined in tab)** | Subscription & Payment History |
| | `/account/notifications` | **Missing (combined in tab)** | Notification Preferences |
| | `/account/settings` | **Missing (combined in tab)** | Account Settings & Active Devices |
| | `/account/change-mobile` | **Missing** | Forgot / Change Mobile Number |
| | `/account/delete` | **Missing (combined in tab)** | Delete Account (Web & Android + Play Store URL) |
| | `/account/logout` | **Missing (button only)** | Logout / Logout All Devices confirmation |
| **Support & Legal** | `/support` | **Missing (uses `/reference/support`)** | Dedicated Help & Support page |
| | `/legal/privacy-policy` | **Missing (uses `/reference/privacy`)** | Versioned Privacy Policy |
| | `/legal/terms` | **Missing (uses `/reference/terms`)** | Versioned Terms & Conditions |
| | `/legal/refund-policy` | **Missing Completely** | Bilingual Refund Policy |
| **Fallback** | `*` (404 Not Found Page) | Partial (silent redirect to `/`) | Replace silent redirect with clean 404 page + Home/Back button |

---

## 5. Missing & Broken Navigation Audit Report (Inspected from Actual Phase 1 Code)

| # | Severity | Area / File | Exact Finding |
| :---: | :---: | :--- | :--- |
| **1** | **High** | [DailyCalendarPage.tsx](file:///d:/Mithra%20calender/apps/user-web/src/pages/DailyCalendarPage.tsx) | **Missing "Today" button** and **centered selected-date display** between `← Prev Day` and `Next Day →` in the top date bar. |
| **2** | **High** | [DailyCalendarPage.tsx](file:///d:/Mithra%20calender/apps/user-web/src/pages/DailyCalendarPage.tsx) | **No date-range boundary check** — clicking Prev/Next past `minYear`/`maxYear` allows navigating into unpublished years without disabling or showing an unavailable-date notice. Also `shiftIsoDate` uses local `new Date(y, m-1, d+delta)` instead of DST-safe UTC arithmetic. |
| **3** | **High** | [PanchangamPage.tsx](file:///d:/Mithra%20calender/apps/user-web/src/pages/PanchangamPage.tsx) | **Missing Previous Day (`←`), Next Day (`→`), and Today controls**, and no URL date parameter (`/panchangam/:date`), so refreshing resets or fails to deep-link a date. |
| **4** | **High** | [AppShell.tsx](file:///d:/Mithra%20calender/apps/user-web/src/components/AppShell.tsx) | **Website Footer Navigation is completely missing** (all 10 required footer links including Refund Policy & Delete Account). Desktop header only shows 5 items instead of structured access to all 12 Website items. |
| **5** | **High** | [ProfileAndReferencePages.tsx](file:///d:/Mithra%20calender/apps/user-web/src/pages/ProfileAndReferencePages.tsx) | **Tab Navigation Bug on `/profile?tab=...`:** `activeTab` is initialized once via `useState(initialTab)` without a `useEffect` listening to `searchParams`, so navigating between `/profile?tab=jathagam` and `/profile?tab=settings` while on `/profile` fails to switch tabs! |
| **6** | **High** | [App.tsx](file:///d:/Mithra%20calender/apps/user-web/src/App.tsx) | **Missing dedicated Account, Auth, Personalized Daily Reports, Refund Policy & 404 routes**, no post-login return URL (`?redirect=...`), and no separate `<RequirePremiumEntitlement>` route guard. |
| **7** | **Medium** | [CalendarPage.tsx](file:///d:/Mithra%20calender/apps/user-web/src/pages/CalendarPage.tsx) | Missing **Month dropdown selector** (only arrows exist) and URL query sync (`?year=YYYY&month=MM`) so Browser Back/Forward and page refresh restore the exact viewed month. |
| **8** | **Medium** | [MorePage.tsx](file:///d:/Mithra%20calender/apps/user-web/src/pages/MorePage.tsx) | Missing direct menu items for **Biodata Studio**, **Personalized Daily Reports**, **My Horoscope**, **Account Settings**, **Delete Account**, and **Logout**. |
| **9** | **Medium** | [HoroscopePage.tsx](file:///d:/Mithra%20calender/apps/user-web/src/pages/HoroscopePage.tsx) | Daily Rasi Palan view lacks date navigation (`← Prev / Today / Next →`) and a clear CTA distinguishing General Rasi Palan from Personalized Daily Astrology Reports. |
| **10** | **Low** | [AppShell.tsx](file:///d:/Mithra%20calender/apps/user-web/src/components/AppShell.tsx) | Bottom nav label #4 currently says `Horoscope` (`ராசி பலன்`) instead of `Predictions` (`பலன்கள்`), and dynamic `document.title` updates per route are not yet implemented. |

---

## 6. Comprehensive Navigation & Date Testing Checklist

- [ ] **1. Daily Prev/Next Day:** Verify `←` and `→` update URL (`/calendar/day/YYYY-MM-DD`), Tamil date, English date, Panchangam, special-day icons, festivals, Gochara chart, and 12 Rasi Palan.
- [ ] **2. Monthly Prev/Next Month & Month/Year Dropdowns:** Verify switching months and years updates calendar grid, Tamil month span, and URL `?year=YYYY&month=MM`.
- [ ] **3. Month-End & Year-End Transitions:** Test `2026-12-31 → 2027-01-01`, `2027-01-01 → 2026-12-31`, `2027-01-31 → 2027-02-01`, `2027-04-30 → 2027-05-01`.
- [ ] **4. Leap-Year Transitions:** Test `2028-02-28 → 2028-02-29 → 2028-03-01` and non-leap `2027-02-28 → 2027-03-01`.
- [ ] **5. Today Button:** Verify Today on Monthly Calendar, Daily Calendar, Panchangam, and Daily Rasi Palan jumps accurately to the current date.
- [ ] **6. Monthly → Daily → Back Preservation:** Open any date (e.g., `2027-04-14`) from Monthly Calendar, navigate Prev/Next day, press Back, and confirm Monthly Calendar restores April 2027 with the selected date highlighted.
- [ ] **7. Date-Range Boundary Handling:** Confirm Prev Day disables at `minDate` (`2025-01-01`), Next Day disables at `maxDate` (`2029-12-31`), and out-of-range deep links show a clear unavailable-date notice.
- [ ] **8. Browser Back/Forward & Page Refresh:** Refresh `/calendar/day/2027-01-14` and `/panchangam/2027-01-14`; verify selected date persists and Browser Back/Forward work cleanly.
- [ ] **9. Android System Back:** Test Capacitor Android hardware back from Daily Calendar → Monthly Calendar → Home without exiting unexpectedly.
- [ ] **10. Login / Logout & Return URL:** Open a protected page while logged out → login → confirm automatic return to originally requested page; logout → confirm protected pages block access.
- [ ] **11. Premium Entitlement Isolation:** Logged-in non-subscribed user visiting `/account/daily-reports` sees upgrade gate (not premium report content); subscribed user gains access.
- [ ] **12. Desktop & Mobile Website Navigation:** Verify all 12 Website main links and active highlighting at desktop (`1280px`) and mobile (`360px`–`430px`) with zero horizontal scroll.
- [ ] **13. Android Bottom Navigation & More Menu:** Verify all 5 bottom tabs and every secondary item inside `/more` work with zero dead/placeholder buttons.
- [ ] **14. Footer Links & 404 Page:** Click all 10 Website footer links and verify an invalid URL renders a clean 404 page with Home/Back controls.

---

## 7. Phased Implementation Plan (Ready for Your Approval Before Editing Code)

### Step A — Shared Date Navigation Utilities (`packages/shared-utils`)
- Add pure UTC-safe `shiftIsoDateUtc(isoDate, deltaDays)`, `isDateWithinRange(isoDate, minDate, maxDate)`, and `parseValidIsoDate(raw)` helpers used consistently across Monthly Calendar, Daily Calendar, Panchangam, and Daily Rasi Palan.

### Step B — Calendar, Daily Calendar, Panchangam & Rasi Palan Date Navigation
- **Daily Calendar:** Add centered selected-date bar (`← Prev Day | Selected Date | Next Day → | Today`), range boundary disabling/unavailable banner, and smart Back navigation preserving exact Month/Year.
- **Monthly Calendar:** Add Month dropdown alongside Year dropdown and synchronize `?year=YYYY&month=MM` query params.
- **Panchangam:** Add `← Prev Day | Date Picker | Next Day → | Today` bar and support `/panchangam/:date` deep links.
- **Rasi Palan:** Add daily date navigation controls and clear separation link to Personalized Daily Reports.

### Step C — Website Main Nav (12 Items), Website Footer (10 Links) & Android More Menu
- Extend Desktop Header in `AppShell.tsx` with clean structured access to all 12 Website items without altering the mobile 2-row header or 5-tab bottom bar.
- Add responsive Website Footer with all 10 required links (hidden inside native Android Capacitor runtime).
- Update `MorePage.tsx` with all required secondary & account links (Biodata Studio, Premium Reports, My Horoscope, Account Settings, Delete Account, Logout).

### Step D — User Account Routes, Return-URL Login & Entitlement Guard (Prototype UI Ready for Phase 3)
- Fix `/profile?tab=...` query-sync bug and add dedicated route aliases/pages for Auth (`/auth/login`, `/auth/register`, `/auth/verify-otp`), Account (`/account/profile`, `/account/birth-details`, `/account/horoscope`, `/account/daily-reports`, `/account/subscriptions`, `/account/notifications`, `/account/settings`, `/account/change-mobile`, `/account/delete`), Support (`/support`), Legal (`/legal/privacy-policy`, `/legal/terms`, `/legal/refund-policy`), and a clean 404 page.
- Add `<RequireAuth>` (with `?redirect=` return-to-page flow) and `<RequirePremiumEntitlement>` (strictly separate from login status) plus dynamic per-route page `<title>` updates.
- Add Capacitor Android `backButton` navigation handler in `AppShell.tsx` (safe no-op on Web).
