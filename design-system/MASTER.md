# Mithra Tamil Calendar — Master Design System (`MASTER.md`)

> **Document Type:** Global Design System Source of Truth (UI/UX Pro Max Master Specification)  
> **Product:** Mithra Tamil Calendar (`மித்ரா தமிழ் காலண்டர்`)  
> **Android App ID:** `com.mithra.tamilcalendar`  
> **Platforms:** Native-Like Android App (`apps/mobile`, Capacitor) & Responsive Website (`apps/user-web`)  
> **Scope Note:** Public User Website & Android App only. Admin Panel (`apps/admin-web`) maintains its own operational UI and is strictly excluded from public redesign changes.  
> **Status:** Design Specification Only — No source code modified. Ready for owner review before creating any visual demo.

---

## 1. Brand Identity & Design Philosophy

### 1.1 Aesthetic Direction: *Tamil Temple Heritage × Modern Native Precision*
Mithra Tamil Calendar is a daily cultural companion for Tamil Nadu families and global Tamil users. It must feel neither like a cluttered legacy almanac nor like a sterile Western SaaS template. Instead, it fuses:

1. **Sacred Dravidian Cultural Warmth** — Inspired by Thanjavur & Madurai temple architecture, traditional brass deepams (lamps), kolam geometry, and palm-leaf (ஓலைச்சுவடி) clarity.
2. **Restrained Editorial Luxury** — Deep Emerald Green surfaces anchor authority and calmness, Warm Ivory provides glare-free daily reading comfort, and Antique Gold is reserved purposefully for auspicious highlights, hierarchy dividers, and premium touches.
3. **Modern Native App Usability** — Clean spatial hierarchy, generous Tamil typography, crisp custom vector iconography, effortless thumb-zone navigation, and responsive multi-breakpoint layouts.

### 1.2 UI/UX Pro Max Alignment & Anti-Patterns

| Pillar | Adopted Standard | Strictly Prohibited Anti-Pattern |
| --- | --- | --- |
| **Style Direction** | Trust & Authority + Soft UI Evolution + Accessible Cultural Minimalism | Cluttered newspaper density, neon gradients, harsh dark-black boxes |
| **Iconography** | Consistent 24×24 SVG icon sets (`Lucide` + custom Tamil cultural SVGs) | Random emojis (`🎨`, `🚀`, `🙏`) as UI icons, or English codes (`EK`, `Pr`, `Sa`, `Kar`) |
| **Visual Depth** | Layered warm-ivory elevation + subtle emerald-tinted shadows + gold hairline borders | Flat undifferentiated cards or heavy black drop shadows |
| **Interaction** | `cursor-pointer`, smooth `150–250ms` color/shadow transitions, `>= 44px` tap targets | Layout-shifting `hover:scale-110` on cards, hover-only critical actions |
| **Motion** | Lightweight GPU-only `opacity`/`transform` transitions + `prefers-reduced-motion` | Infinite bouncing/pulsing decorative icons or slow `> 400ms` transitions |
| **Photography** | Real astrologer-uploaded photos or dignified SVG silhouette placeholders | AI-generated fake human faces for real people, or text embedded inside AI images |

### 1.3 Master + Page Overrides Hierarchy
Following the UI/UX Pro Max architecture:
- **`design-system/MASTER.md`** *(this document)* defines all global visual tokens, typography, components, Android & Website rules, and quality gates.
- **`design-system/pages/<page>.md`** *(created on demand per screen)* stores only page-specific layout deviations (e.g., `home.md`, `calendar.md`, `daily-calendar.md`, `astrologers.md`, `biodata-studio.md`). When building a page, page overrides take precedence over `MASTER.md`; everything else inherits `MASTER.md`.

---

## 2. Color System & Semantic Tokens

Every color pairing is engineered for **WCAG 2.1 AA minimum (`>= 4.5:1` for body text, `>= 3:1` for large headings and UI controls)**.

### 2.1 Core Brand Palette

#### Deep Emerald Green (Primary — Authority, Heritage & Navigation)
| Token | Hex | Usage |
| --- | --- | --- |
| `--emerald-950` | `#061E16` | Deepest gradient anchor, high-contrast dark text on gold pills |
| `--emerald-900` | `#08241B` | Hero gradient start, Android dark header accents |
| `--emerald-800` | `#0F3D2E` | **Primary Brand Color** — Top bar, Android status/splash background, primary CTA, headings |
| `--emerald-700` | `#16533F` | Primary CTA hover state, hero gradient end, elevated emerald surfaces |
| `--emerald-600` | `#1F6B52` | Active accent borders, subtle secondary emerald highlights |
| `--emerald-100` | `#E6F2ED` | Selected state tint, auspicious info callout background |
| `--emerald-50` | `#F1F8F5` | Subtle hover fill on white surfaces |

#### Antique Gold (Secondary — Auspiciousness, Framing & Premium Tier)
| Token | Hex | Usage |
| --- | --- | --- |
| `--gold-800` | `#5C4306` | High-contrast dark gold text on light gold cards (`>= 7:1` contrast) |
| `--gold-700` | `#7A5B0B` | **Text-Safe Gold** on Cream/White (`>= 5.4:1` contrast) for labels, subtitles, reset chips |
| `--gold-600` | `#A67C12` | Icon strokes, active dropdown icons, decorative dividers |
| `--gold-500` | `#C59B27` | **Primary Antique Gold** — Ornate card borders, active nav indicator, crown pills, primary accent |
| `--gold-400` | `#DFC066` | Hairline borders on emerald surfaces, subtle temple silhouette strokes |
| `--gold-300` | `#E5C76B` | Subtitle text on Deep Emerald backgrounds (`>= 8.2:1` contrast on `#0F3D2E`) |
| `--gold-100` | `#FBF5E4` | Cream-gold filter inputs, soft highlight pills, active tab chips |

> **Contrast Rule:** Never use `--gold-500` (`#C59B27`) for small body text on white or ivory backgrounds. Always use `--gold-700` (`#7A5B0B`) or `--gold-800` (`#5C4306`) for readable text on light surfaces, and `--gold-300` (`#E5C76B`) on Deep Emerald surfaces.

#### Warm Ivory & Neutrals (Canvas, Surfaces & Readable Ink)
| Token | Hex | Usage |
| --- | --- | --- |
| `--ivory-canvas` | `#FAF7F0` | **App & Website Background Canvas** — glare-free warm paper feel |
| `--surface-card` | `#FFFFFF` | Primary card surface for high legibility |
| `--surface-subtle` | `#F5EFE1` | Recessed segmented controls, inactive pill groups, soft panel strips |
| `--surface-tint` | `#FDFBF4` | Form fields, inner sub-cards, table row alternation |
| `--border-default` | `#E6DEC8` | Standard hairline card border (clearly visible in light mode) |
| `--border-gold` | `#DFC78A` | Elevated/cultural card border, dropdown border |
| `--ink-primary` | `#15241E` | Primary body text (`14.8:1` contrast on ivory/white) |
| `--ink-secondary` | `#3D4E46` | Supporting descriptions & metadata (`8.1:1` contrast) |
| `--ink-muted` | `#5C6B63` | Captions, timestamps, inactive labels (`5.2:1` contrast — never lighter than `#64748B`) |

### 2.2 Semantic & Cultural Calendar Tokens

| Semantic Role | Foreground | Surface Tint | Border | Usage |
| --- | --- | --- | --- | --- |
| **Auspicious / Nalla Neram / Verified** | `#15803D` | `#ECFDF3` | `#BBF7D0` | Nalla Neram, Subha Muhurtham, Verified Astrologer badge |
| **WhatsApp Action CTA** | `#FFFFFF` | `#16A34A` (hover `#15803D`) | `#15803D` | Direct WhatsApp enquiry buttons only |
| **Inauspicious / Rahu Kalam** | `#B91C1C` | `#FEF2F2` | `#FECACA` | Rahu Kalam, Yamagandam, Gulikai, Karinaal alert pills |
| **Caution / Chandrashtamam** | `#9A3412` | `#FFF7ED` | `#FED7AA` | Chandrashtamam star alerts, expiring subscription notices |
| **Vratham / Lunar Observance** | `#1D4ED8` | `#EFF6FF` | `#BFDBFE` | Amavasai, Pournami, Ekadashi, Pradosham, Sashti badges |
| **Festival / Temple Event** | `#854D0E` | `#FEFCE8` | `#FDE68A` | Tamil & Temple festivals, special cultural observances |

---

## 3. Tamil-First Typography System

### 3.1 Font Stack
- **Display & Cultural Headings (`.font-serif`):** `'Noto Serif Tamil', 'Georgia', serif`
  - Conveys classical Tamil literary dignity for dates, Tamil months, temple headers, astrologer names, and section titles.
- **UI & Long-Form Body (Default):** `'Noto Sans Tamil', 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif`
  - Maximum optical clarity on high-DPI Android displays and desktop monitors, especially for dense Panchangam tables and Rasi Palan paragraphs.
- **Tabular Numerals (`.tabular-nums`):** Mandatory on all dates, sunrise/sunset timings, Rahu Kalam slots, prices (`₹30`, `₹10`, `₹500`), and phone numbers so columns never jitter during date transitions.

### 3.2 Tamil Script Legibility Engineering Rules
Tamil glyphs contain tall top loops (`ி`, `ீ`) and wide/deep vowel modifiers (`ெ`, `ே`, `ை`, `ு`, `ூ`) that clip easily under Western CSS defaults:
1. **Generous Line-Height:** Headings `1.35–1.42`; body prose `1.60–1.70`; buttons & badges `1.30`. Never use `leading-none` on Tamil text.
2. **Zero Negative Tracking on Tamil:** Never apply `tracking-tighter` to Tamil headings; keep `letter-spacing: 0` (normal) for Tamil and subtle `-0.01em` only on Latin brand marks.
3. **Minimum Readable Floor:** Primary Tamil body copy must be **`14px`–`15px`** on mobile (`15px`–`16px` desktop). Secondary labels must be **`>= 12px`**. Never shrink essential Tamil content below `11px`.
4. **No Forced Abbreviations:** Display complete Tamil calendar terms (`ஏகாதசி`, `பிரதோஷம்`, `சஷ்டி`, `கரிநாள்`, `சுப முகூர்த்தம்`) — never English codes (`EK`, `Pr`, `Sa`, `Kar`).
5. **Safe Wrapping:** Always apply `min-w-0 break-words` on flex children holding Tamil titles or service lists so long compound Tamil words wrap gracefully instead of overflowing horizontally.

### 3.3 Responsive Type Scale

| Level | Role | Font Family | Mobile (`360–430px`) | Desktop (`1024px+`) | Weight | Line Height |
| --- | --- | --- | --- | --- | --- | --- |
| **Display** | Today's Tamil Date / Hero Number | Noto Serif Tamil | `28px` (`1.75rem`) | `36px` (`2.25rem`) | `800` | `1.25` |
| **H1** | Page Banner Title (e.g. `ஜோதிடர்கள்`) | Noto Serif Tamil | `20px` (`1.25rem`) | `26px` (`1.625rem`) | `800` | `1.35` |
| **H2** | Section Heading (e.g. `இன்றைய பஞ்சாங்கம்`) | Noto Serif Tamil | `17px` (`1.0625rem`) | `20px` (`1.25rem`) | `700` | `1.38` |
| **H3** | Card Title / Astrologer Name | Noto Serif Tamil | `15px` (`0.9375rem`) | `18px` (`1.125rem`) | `700–800` | `1.40` |
| **Body Primary** | Predictions, Descriptions, Panchangam Values | Noto Sans Tamil | `14px` (`0.875rem`) | `15px` (`0.9375rem`) | `400–500` | `1.65` |
| **Body Compact** | Card Metadata Rows (Experience, Location, Services) | Noto Sans Tamil | `12.5px–13px` | `13.5px–14px` | `500–600` | `1.50` |
| **UI Control** | Buttons, Dropdowns, Tabs | Noto Sans Tamil | `13px–14px` | `14px` | `700` | `1.30` |
| **Caption / Pill** | Badges, Date Cell Sub-text, Legal Footnotes | Noto Sans Tamil | `11px` | `11.5px–12px` | `600–700` | `1.35` |

---

## 4. Spacing, Radius, Elevation & Temple-Inspired Borders

### 4.1 Spacing System (4px Base Grid)
| Token | Value | Application |
| --- | --- | --- |
| `space-1` | `4px` | Icon-to-label micro gaps |
| `space-2` | `8px` | Minimum gap between adjacent touch targets (UI/UX Pro Max rule), compact chip grids |
| `space-3` | `12px` | Card internal compact padding (mobile), stacked form field gap |
| `space-4` | `16px` | Standard mobile page horizontal margin (`px-4`), standard card padding, vertical stack gap |
| `space-5` | `20px` | Desktop card padding (`sm:p-5`), major section separation |
| `space-6` | `24px` | Desktop page horizontal padding (`lg:px-6`), large grid gutters |
| `space-8` | `32px` | Major viewport section breathing room on desktop |

### 4.2 Border Radius Ladder
- **Micro Badges / Calendar Cells:** `8px` (`rounded-lg`)
- **Buttons, Dropdowns, Inputs, Photo Frames:** `12px` (`rounded-xl`)
- **Standard Content Cards, Segmented Controls:** `16px` (`rounded-2xl`)
- **Hero Banners, Bottom Sheets, Modals:** `20px`–`24px` (`rounded-[20px]` / `rounded-t-3xl`)
- **Filter Chips, Verified Badges, Rasi Medallions:** `9999px` (`rounded-full`)

### 4.3 Warm Elevation & Shadow Hierarchy
All shadows use a subtle Deep Emerald tint (`rgba(15, 61, 46, ...)`) instead of pure black for a refined paper-and-brass warmth:

| Level | CSS Box Shadow | Usage |
| --- | --- | --- |
| **Elevation 0** | `none` | Ivory page canvas (`#FAF7F0`), recessed control wells |
| **Elevation 1 (Card)** | `0 4px 16px -6px rgba(15, 61, 46, 0.10), 0 1px 3px rgba(15, 61, 46, 0.05)` | Standard white cards, filter controls |
| **Elevation 2 (Featured / Hover)** | `0 10px 26px -10px rgba(15, 61, 46, 0.18), 0 2px 6px rgba(197, 155, 39, 0.12)` | Hover state on desktop cards, featured gold listings |
| **Elevation 3 (Chrome)** | `0 4px 18px -6px rgba(8, 36, 27, 0.40)` (top bar) / `0 -4px 18px -6px rgba(15, 61, 46, 0.10)` (bottom bar) | Sticky header and fixed Android bottom navigation |
| **Elevation 4 (Overlay)** | `0 20px 50px -12px rgba(8, 36, 27, 0.35)` | Bottom sheets, modals, location & year pickers |

### 4.4 Traditional Temple-Inspired Border & Surface Motifs
- **Standard Card Frame:** `1px solid #E6DEC8` on `#FFFFFF`.
- **Ornate Heritage Frame (Hero / Featured / Premium):** `1.5px solid #C59B27` with an optional `3px–4px` top gradient crown bar (`linear-gradient(90deg, #0F3D2E, #C59B27, #0F3D2E)`).
- **Temple Gopuram & Kolam Watermarks:** Strictly decorative SVG silhouettes placed at `8%–14%` opacity behind Deep Emerald hero headers (`pointer-events-none`, `aria-hidden="true"`). Never place busy patterns behind long-form readable Tamil paragraphs.
- **Sacred Divider:** `1px solid #EFE6CE` between internal card sections, or a subtle centered gold diamond ornament between major homepage blocks.

---

## 5. Core Component Design System

### 5.1 Cards
1. **Hero Emerald Banner / Calendar Leaf**
   - Gradient background: `from-[#08241B] via-[#0F3D2E] to-[#16533F]`
   - Border: `1px solid rgba(197, 155, 39, 0.45)`
   - Optional subtle Dravidian Gopuram or Kolam SVG watermark
   - Crisp white primary title + `#E5C76B` Tamil eyebrow/subtitle
2. **Standard Ivory-Framed White Card**
   - `#FFFFFF` background, `rounded-2xl`, `border border-[#E6DEC8]`, Elevation 1
   - Interactive cards add `cursor-pointer transition-shadow duration-200 hover:shadow-[Elevation-2]` (no layout-shifting scale)
3. **Horizontal 3-Section Profile Card (Astrologers & Experts)**
   - **Left:** Rounded-square portrait (`border-2 border-[#C59B27]`, consistent ratio) + green `Verified` badge only for admin-approved profiles
   - **Middle:** Bold Tamil name, designation, icon-prefixed metadata (Experience, District/City, Languages, wrapping Services)
   - **Right:** Two stacked high-contrast contact buttons (WhatsApp Green `#16A34A` + Deep Emerald Call `#0F3D2E`)
4. **Panchangam & Timing Tile**
   - Semantic tint background (Green for Nalla Neram / Gowri, Soft Red for Rahu / Yamagandam / Gulikai) with tabular-numeral time slots and clear full Tamil labels
5. **Loading & Empty States**
   - Skeleton shimmer in warm ivory (`#EFE9DA` → `#F7F3E8`) matching exact card dimensions to prevent CLS (Cumulative Layout Shift)
   - Empty states include a centered gold-tinted icon medallion, concise Tamil/English explanation, and a clear recovery action button (e.g., `வடிகட்டி நீக்கு` / `Reset Filters`)

### 5.2 Buttons & Interactive Controls
Every primary button enforces **`min-h-[44px]`** on mobile (UI/UX Pro Max touch guideline), `cursor-pointer`, visible `focus-visible:ring-2 focus-visible:ring-[#C59B27]`, and `active:scale-[0.98]` tactile tap feedback:

| Variant | Background | Text | Border | Use Case |
| --- | --- | --- | --- | --- |
| **Primary Emerald** | `#0F3D2E` (hover `#16533F`) | `#FAF7F0` | `1px solid rgba(197,155,39,0.45)` | Primary actions, Call (`அழைக்க`), Form submit |
| **Antique Gold CTA** | `#C59B27` (hover `#B38A1C`) | `#08241B` | `1px solid #A67C12` | Premium checkout, Subscribe, High-priority CTAs on Emerald headers |
| **WhatsApp Action** | `#16A34A` (hover `#15803D`) | `#FFFFFF` | `none` | Verified astrologer / enquiry WhatsApp links |
| **Secondary Cream/Gold** | `#FBF5E4` (hover `#F4E7C5`) | `#0F3D2E` | `1.5px solid rgba(197,155,39,0.75)` | Filter dropdowns, Today reset, Secondary actions |
| **Outline Ghost** | `#FFFFFF` (hover `#F5EFE1`) | `#0F3D2E` | `1px solid #E6DEC8` | Share, Back, Cancel, Secondary links |

### 5.3 Form Inputs, Dropdowns & Segmented Controls
- **Cream-Gold Dropdown Filters (e.g. `மாவட்டம்`, `நகரம்`):** `#FBF5E6` fill, `1.5px solid #C59B27/80`, `rounded-xl`, `min-h-[44px]`, leading `#A67C12` icon + custom trailing chevron (`appearance-none`), clear `<label>` above every select.
- **Text & Date Inputs:** `#FFFFFF` fill, `border border-[#DED6C1]`, `rounded-xl` / `rounded-2xl`, `min-h-[44px]`, focus ring `#0F3D2E`.
- **Segmented Controls (Daily/Weekly/Monthly/Yearly, Directory/Register):** Recessed `#EFE9DA` pill container (`p-1 rounded-2xl`), active item in crisp `#FFFFFF` with `#0F3D2E` bold text and subtle shadow.

### 5.4 Cultural & Astrology Visual Components
- **Calendar Event Badges:** Bespoke vector icons (`CalendarEventIcon`) for Amavasai (dark moon), Pournami (luminous full moon), Subha Muhurtham (mangala kalash), Ekadashi (sacred tilak/conch), Pradosham (trishul/crescent), Sashti (Murugan Vel), Karinaal (caution diamond), and Festival (temple deepam). Maximum 2 compact icons inside a monthly date cell to prevent crowding; full Tamil names shown on Daily screen and legend.
- **Solar & Lunar Horizon Arc (`SolarHorizonArc`):** Clean semicircular daylight horizon graphic showing Sunrise, Sunset, Moonrise, and Moonset in tabular numerals.
- **South Indian 12-House Rasi & Gochara Chart (`DailyGocharaChart` / `SouthIndianChart`):** Traditional 4×4 square grid with 12 outer Rasi houses (Meenam top-left clockwise to Kumbam) and a serene center title square showing the selected date and Tamil year. Supports multi-planet stacking inside any house without text overlap down to `360px` width.
- **12 Rasi Medallions & Navagraha Badges:** Circular gold-rimmed emblem tiles (`32px`–`48px`) with distinct symbol silhouettes, active Deep Emerald inversion, and readable Tamil names underneath.

---

## 6. Motion, Animation & Micro-Interaction Guidelines

| Interaction | Duration | Easing | Properties Animated | Notes |
| --- | --- | --- | --- | --- |
| **Page / Tab Reveal** | `180ms` | `ease-out` | `opacity`, `translateY(6px → 0)` | Lightweight native-feeling screen transition |
| **Bottom Sheet / Modal** | `220ms` | `cubic-bezier(0.22, 1, 0.36, 1)` | `opacity`, `translateY(24px → 0)` | Crisp spring-like deceleration without bounce |
| **Button Tap Feedback** | `120ms` | `ease-out` | `transform: scale(0.98)`, `background-color` | Gives Android touchscreens immediate tactile confirmation |
| **Card Hover (Desktop)** | `200ms` | `ease-out` | `box-shadow`, `border-color` | Never scale cards on hover (avoids blurry Tamil text & layout shift) |
| **Expandable Accordion (12 Rasi)** | `200ms` | `ease-out` | `opacity`, chevron `rotate(180deg)` | Smooth reveal for daily Rasi explanations |
| **Reduced Motion Override** | `0ms` | — | Disable all non-essential transforms | Mandatory `@media (prefers-reduced-motion: reduce)` |

---

## 7. Separate Platform Guidelines: Mobile Android vs. Responsive Website

### 7.1 Native-Like Android App Guidelines (`apps/mobile`, `com.mithra.tamilcalendar`)

Target test widths: **`360px`, `375px`, `400px`, `430px`** (Android portrait phones).

1. **System Chrome & Edge-to-Edge Safe Areas**
   - Status bar & splash background: Deep Emerald `#0F3D2E` (`capacitor.config.ts` `android.backgroundColor`).
   - Top app bar applies `pt-[env(safe-area-inset-top)]`; bottom navigation applies `pb-[env(safe-area-inset-bottom)]`; scrolling `<main>` reserves `pb-[calc(76px+env(safe-area-inset-bottom))]` so no content is ever hidden behind the bottom bar.
   - Disable browser-like artifacts: `overscroll-behavior-y: contain`, `-webkit-tap-highlight-color: transparent`, `user-select: none` on buttons/tabs.
2. **Fixed 5-Item Bottom Navigation (Strictly Preserved)**
   - Exact 5 tabs: **1. முகப்பு** (Home) · **2. காலண்டர்** (Calendar) · **3. பஞ்சாங்கம்** (Panchangam) · **4. ராசிபலன்** (Horoscope) · **5. மேலும்** (More).
   - Height: `64px` + bottom safe inset; active tab displays a pill highlight (`#E6F2ED` or gold top indicator) + filled icon + `11px` bold Tamil label.
   - Secondary modules (Astrologers, Muhurtham, Vratham, Festivals, Gochara, Premium, Biodata, Account) live inside Home Service cards and the **மேலும் (More)** menu—never added as a 6th bottom tab.
3. **Compact Mobile Header Branding**
   - Always keep the full app brand visible (`Mithra Tamil Calendar` + `மித்ரா தமிழ் காலண்டர்`) alongside the Mithra emblem.
   - Use compact icon buttons (`40×40px` minimum) for Location, Language (`த/En`), and Notifications to prevent crowding or truncation at `360px`.
4. **Mobile Interaction & Gesture Discipline**
   - Minimum touch target: **`44×44px`** with at least **`8px` (`gap-2`)** spacing between adjacent buttons.
   - Prefer **Bottom Sheets** (anchored to the bottom thumb zone) over centered desktop dialogs for Location Picker, Month/Year Picker, and Language Switcher.
   - Support horizontal swipe **only** inside bounded widgets (Monthly Calendar month switch, Daily Calendar day switch, horizontal snap carousels) with a `>= 55px` threshold so it never fights Android's system edge-back gesture.
   - Wire Android hardware **Back** button to navigate step-by-step through router history before exiting on Home.
   - Keep **Website Footer hidden** inside the native Android runtime (`!isAndroid`).
5. **Mobile Density & Overflow Guardrails**
   - Zero horizontal page scrolling (`document.documentElement.scrollWidth <= window.innerWidth`).
   - Horizontal profile cards (e.g., Astrologers) adapt column widths across `<400px` and `>=400px` so ~2–3 cards remain visible per mobile screen while preserving readable Tamil names and tappable `WhatsApp` + `அழைக்க` buttons.
   - Native Android advertisements use Capacitor AdMob only (never AdSense script) and must never overlap calendar dates, bottom navigation, or interactive buttons.

### 7.2 Responsive Website Guidelines (`apps/user-web`, Tablet & Desktop)

Target breakpoints: **Mobile `<640px`**, **Tablet `768px` (`md:`)**, **Desktop `1024px` (`lg:`)**, **Wide Desktop `1280px–1440px` (`xl:`)**.

1. **Consistent Container & Grid Structure**
   - Single consistent max container width: `max-w-7xl mx-auto` (`1280px`) across header, main viewport, and footer; focused reading/directory pages (e.g. Astrologers, Daily Calendar, Biodata) cap at `max-w-4xl` or `max-w-5xl` for ideal reading line length (`60–75` characters).
   - Mobile-first Tailwind utility progression (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-12`)—never desktop-first overrides.
2. **Desktop Header & Website Footer**
   - Top sticky Deep Emerald header (`64px` height) houses: Left Mithra Logo + Bilingual Brand → Center 5 Primary Nav links inside a refined glass-emerald pill bar → Right Location dropdown, Language switcher, Notification bell, and User Profile avatar.
   - Rich white Website Footer (`hidden lg:block`) with Mithra Digital Solutions branding, Quick Links (Tamil Calendar, Panchangam, Astrology Services, Premium, Privacy, Terms, Refund Policy, Delete Account).
3. **Multi-Column Desktop Layouts**
   - **Home:** 12-column grid (7 cols Hero Tamil Calendar Leaf + 5 cols Panchangam & Solar Arc summary), followed by 6-card Home Services grid (`grid-cols-2 sm:grid-cols-3 lg:grid-cols-6`).
   - **Monthly Calendar:** Spacious 7-column calendar cells displaying English date, Tamil date, and up to 2 crisp vector event icons + clear full-Tamil legend bar below.
   - **Daily Calendar:** 2-column balanced desktop split for Panchangam details + dedicated full-width sections for South Indian Gochara Chart and 12 Rasi Palan grid.
   - **Astrologers Directory:** Centered horizontal 3-section cards (`max-w-4xl`) with generous spacing between portrait photo, full Tamil credentials, and vertical `WhatsApp` + `அழைக்க` buttons.
4. **Keyboard, Pointer & Print Accessibility**
   - Visible `2px` Antique Gold keyboard focus ring (`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B27] focus-visible:ring-offset-2`) on every interactive element.
   - Hover elevation and color transitions (`duration-200`) on all clickable cards and links.
   - Strict single-page A4 `@media print` stylesheet preserved for **Matrimonial Biodata PDF (`₹10`)** generation.

---

## 8. Visual & AI-Generated Asset Strategy

### 8.1 Vector SVG vs. AI-Generated Image Rules
To keep Android APK size fast (`< 10 MB`) and visuals razor-sharp on all displays:

| Asset Category | Format | Where Used | Design & Safety Rules |
| --- | --- | --- | --- |
| **Brand Emblem (`MithraBrandEmblem`)** | Inline SVG | App bar, splash, footer, Biodata header | Crisp emerald/gold sun-temple mark; single source of truth |
| **Temple Gopuram & Kolam Backdrops** | Inline SVG (`8%–14%` opacity) | Hero headers (Home, Astrologers, Panchangam, Gochara) | Zero embedded text; pure architectural silhouettes in `#E5C76B` |
| **Calendar Event Icons, Rasi Medallions, Navagraha Badges** | Inline SVG (`24×24` / `36×36`) | Calendar cells, Horoscope, Gochara, Home Services | Consistent stroke width, accessible contrast, zero emojis |
| **Curated AI-Generated Cultural Artwork** *(Optional Enhancement)* | Optimized **WebP / AVIF** (`< 80 KB` each) | Major Tamil Festival cards (Pongal, Deepavali, Thai Poosam), Premium Hero editorial banner, Temple Panchangam seasonal header | **Prompt rules:** Deep emerald, antique gold & warm ivory lighting; traditional South Indian temple/lamp/kolam aesthetics; **strictly NO text inside images**; always paired with dark emerald scrim overlay when text sits above |
| **Astrologer Profile Photos** | User-uploaded **WebP/JPEG** (`object-cover object-top`) | Astrologers Directory cards | **Never use AI-generated faces for real astrologers.** When no photo exists, render the dignified traditional SVG silhouette placeholder + initials |

### 8.2 Proposed AI-Generated Cultural Asset Manifest *(For Future Approval Only)*
*(None generated yet — listed for review prior to implementation)*

1. **`hero-temple-dawn.webp`** (`16:9`, `< 70 KB`) — Soft golden dawn light over a traditional South Indian temple gopuram silhouette tinted in deep emerald & warm gold; subtle background texture for Home/Premium banners.
2. **`festival-pongal-kolam.webp`** (`16:9`, `< 65 KB`) — Traditional brass pongal pot, sugarcane, and warm kolam motifs on cream stone (zero text).
3. **`festival-deepam-lamp.webp`** (`16:9`, `< 65 KB`) — Traditional Tamil brass kuthuvilakku lamp glow in warm ivory & antique gold for Vratham/Festivals headers.
4. **`astrology-celestial-mandala.webp`** (`1:1`, `< 60 KB`) — Subtle antique gold Vedic zodiac constellation wheel on deep emerald for Premium Daily Report & Gochara hero cards.

---

## 9. Planned Page-Specific Override Roadmap (`design-system/pages/`)

Once this `MASTER.md` is approved, individual page override files can be created only where a screen needs custom rules beyond `MASTER.md`:

- `design-system/pages/home.md` — Today's Tamil Calendar Leaf hierarchy, Solar Arc, 6 Service Cards, Ecosystem Shortcuts
- `design-system/pages/calendar.md` — Monthly cell density budget (max 2 SVG icons/cell), multi-year Bottom Sheet picker, swipe thresholds
- `design-system/pages/daily-calendar.md` — Full Panchangam cards, South Indian Gochara 12-house responsive sizing, expandable 12 Rasi Palan
- `design-system/pages/astrologers.md` — Temple header, `மாவட்டம்`/`நகரம்` cream-gold dropdowns, horizontal 3-section card breakpoints (`360px`–`1280px`)
- `design-system/pages/biodata-studio.md` — 6-step mobile wizard, manual Rasi/Navamsa chart editor, A4 1-page print rules

---

## 10. UI/UX Pro Max Pre-Delivery Quality Gate

Every future UI screen or visual demo must pass this checklist before delivery:

### Visual & Cultural Polish
- [ ] Deep Emerald (`#0F3D2E`), Antique Gold (`#C59B27` / `#7A5B0B`), and Warm Ivory (`#FAF7F0`) tokens used consistently (no random off-brand grays or harsh blacks)
- [ ] Zero emojis used as UI icons; all icons are consistent SVGs
- [ ] Zero abbreviated English codes (`EK`, `Pr`, `Sa`, `Kar`) anywhere in calendar or Panchangam views
- [ ] Real uploaded photos or dignified SVG placeholders used for people (zero fake AI portraits)
- [ ] Zero text embedded inside decorative or AI-generated images

### Tamil Typography & Contrast
- [ ] `Noto Serif Tamil` headings + `Noto Sans Tamil` body with generous line-height (`>= 1.4` headings, `>= 1.6` body)
- [ ] All body text meets WCAG AA `>= 4.5:1` contrast (text-safe `#7A5B0B` gold on light surfaces; `#E5C76B` on Deep Emerald)
- [ ] `tabular-nums` applied to all dates, timings, and prices

### Mobile Android & Responsive Website
- [ ] Tested at `360px`, `375px`, `400px`, `430px` (mobile), `768px` (tablet), and `1280px` (desktop) with **zero horizontal scroll**
- [ ] All touch targets `>= 44×44px` with `>= 8px` spacing between adjacent controls
- [ ] Full app branding visible on mobile; 5-tab bottom navigation preserved intact
- [ ] Safe-area insets respected; no content hidden behind sticky top bar or fixed bottom navigation
- [ ] Admin Panel (`apps/admin-web`), backend, database, and package ID (`com.mithra.tamilcalendar`) untouched

### Interaction & Accessibility
- [ ] All interactive cards/buttons include `cursor-pointer`, smooth `150–250ms` transitions, and keyboard `focus-visible` gold rings
- [ ] Hover states use shadow/color shifts without causing layout shifts
- [ ] All images have descriptive `alt` text; decorative SVGs have `aria-hidden="true"`
- [ ] All inputs/dropdowns have accessible `<label>` associations
- [ ] `@media (prefers-reduced-motion: reduce)` disables non-essential motion
