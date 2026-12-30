# Phase H — Android APK Testing & Release Preparation Report

**Project**: Vaishu Tamil Calendar (`VAISHYU TAMIL CALENDAR`)  
**Git Branch**: `feature/pure-vakya-engine`  
**Base Commit**: `f59030f` (end of Phase G)  
**Test Date**: 2026-12-31 (IST)  
**Build Type**: **DEBUG APK ONLY** (no signed release AAB generated; no Play Store upload; no merge to `main`)

---

## 1. Git Branch & Commit Inspection

- Active branch: `feature/pure-vakya-engine` tracking `origin/feature/pure-vakya-engine`.
- Base commit verified: `f59030f` (`feat(pure-vakya): verify Ch. I Suryavakya, complete 2027 6-city audit & Phase G report`).
- Working tree prior to Phase H: **100% clean**.
- `main`: untouched at `bc8a1ca` (`origin/main`).
- Backup stash intact: `stash@{0}: On feature/pure-vakya-engine: pre-vakya-local-backup`.

## 2. Web Application Build Results (`apps/user-web`)

- TypeScript typecheck (`tsc --noEmit`): **PASSED (`0` errors)**.
- Vite production build (`vite build`): **PASSED (`✓ 2052 modules transformed`, built in `13.29s`)**.
- Output bundle: `apps/user-web/dist/assets/index-CYYUjV6I.js` (`2,188,279` bytes, `627.13 kB` gzip).
- SHA-256: `3ffc18b6b67de928e487e5d2be02300b333bf2fffdd266a29983c2befa1120e2`.
- Pure Vakya module/table presence verified in built JS bundle (`8 / 8` `True`):
  - `vararuci_chandravakya_248`: `True`
  - `kuja_grahavakya_570`: `True`
  - `budha_grahavakya_528`: `True`
  - `guru_grahavakya_231`: `True`
  - `shukra_grahavakya_195`: `True`
  - `shani_grahavakya_551`: `True`
  - `vakyakarana_solar_arya_ch1`: `True`
  - `vakyakarana_planets_rahu_ketu_ch1`: `True`

## 3. Capacitor Android Sync Results (`apps/mobile`)

- Config inspected: `apps/mobile/capacitor.config.ts` (`appId: in.vaishyutamilcalendar.app`, `appName: Vaishyu Tamil Calendar`, `webDir: ../user-web/dist`, `androidScheme: https`, `cleartext: false`).
- `capacitor sync android`: **PASSED (`Sync finished in 0.303s`)**.
  - Copied web assets from `dist` to `android/app/src/main/assets/public` in `87.78 ms`.
  - Synced asset SHA-256 verified identical to `dist`: `3ffc18b6b67de928e487e5d2be02300b333bf2fffdd266a29983c2befa1120e2`.
  - Android Capacitor plugins detected (2):
    - `@capacitor-firebase/authentication@9.0.0`
    - `@capacitor/push-notifications@9.0.3`
  - Note: Capacitor CLI emitted a harmless trailing `EPERM` attempting to write its user-level config file (`C:\Users\ASUS\AppData\Roaming\capacitor\Config\sysconfig.json`) inside the sandbox **after** sync completed successfully.
- Permissions checked (`AndroidManifest.xml`): `android.permission.INTERNET` only — retained legitimately for optional Firebase Cloud Messaging push notifications, Firebase Phone Auth, and live Rasi Palan / marketplace API features (NOT required by Pure Vakya calculations).

## 4. Android Gradle Debug Build Results

- Toolchain: Android Studio JBR (`C:\Program Files\Android\Android Studio\jbr`), Android SDK (`C:\Users\ASUS\AppData\Local\Android\Sdk`).
- Command: `.\gradlew.bat assembleDebug --no-daemon` (from `apps/mobile/android`).
- Result: **`BUILD SUCCESSFUL in 28s` (`121 actionable tasks: 3 executed, 118 up-to-date`)**.
- Warning noted (non-blocking): Gradle 9.8.2 reported deprecated Gradle features incompatible with future Gradle 10.
- Existing Android project, package ID, plugins, and `google-services.json` were preserved without modification or regeneration.

## 5. Debug APK Output Path

- **Exact Path**: `d:\Mithra calender\apps\mobile\android\app\build\outputs\apk\debug\app-debug.apk`
- **APK Bundle Integrity Verified**:
  - Contained JS entry: `assets/public/assets/index-CYYUjV6I.js` (`2,188,279` bytes)
  - SHA-256 inside APK: `3ffc18b6b67de928e487e5d2be02300b333bf2fffdd266a29983c2befa1120e2` (**byte-for-byte match** with `apps/user-web/dist/assets/index-CYYUjV6I.js`)
  - All 8 / 8 Pure Vakya table IDs verified `True` inside the APK zip.

## 6. APK File Size

- **`52,178,990` bytes (`49.76 MB`)**

## 7. Version Name, Version Code & Package Identity

- **Application ID**: `in.vaishyutamilcalendar.app`
- **App Name** (`strings.xml`): `VAISHYU TAMIL CALENDAR`
- **Version Name**: `1.0`
- **Version Code**: `1`
- **minSdkVersion**: `26`
- **compileSdkVersion**: `37`
- **targetSdkVersion** (`variables.gradle`): `37` *(note: not explicitly wired inside `defaultConfig` of `apps/mobile/android/app/build.gradle` — see Section 12)*

## 8. Offline Functionality Test Results

- **Physical Android Device Check (`adb devices`)**: **No physical device or emulator attached** (`List of devices attached` empty).
- **Automated Offline Engine Verification (Zero Network)**: Executed `pureVakyaAdapter.ts` (the exact code bundled in `app-debug.apk`) with `globalThis.fetch` overridden to throw on any network call:
  - **`networkCalls: 0`** — **PASSED** (`246.2 ms` for all 7 dates + corresponding monthly calendars).
  - Home/Daily Panchangam, Monthly Calendar, Good Times, 16-slot Gowri Panchangam (8 day + 8 night), all 9/9 Navagraha positions, Sunrise/Sunset, Rahu Kalam, Yamagandam, Kuligai: **PASSED**.
  - Honestly unavailable fields verified NOT fabricated: `amirthaKalam === undefined`, `moonrise === '—'`, `moonset === '—'`.
- **Tests Requiring Manual Verification on a Physical Android Device**:
  1. Installing `app-debug.apk` and cold-launching in Airplane Mode.
  2. Visual rendering of Home Page, Daily Panchangam, Monthly Calendar, Good Times, and 16-slot Gowri Panchangam.
  3. Confirming zero crash / smooth fallback when optional online features (Rasi Palan / Ads / Push) cannot reach the network.

## 9. Date Validation Results (2027, Chennai, Zero Network)

All 7 required dates validated via `computePureVakyaDayBundle` + `computePureVakyaMonthDays` vs `@mithra/pure-vakya` (`calculateDailyPanchangam`): **7 / 7 EXACT MATCH** (`networkCalls: 0`, `246.2 ms`).

| Date | Tamil Date (Parabhava/Plavanga) | Tithi | Nakshatra | Yoga | Karana | Sunrise / Sunset | Rahu Kalam | Yamagandam | Kuligai |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **2027-01-01** | Parabhava Margazhi 17 | Krishna Navami | Chithirai | Athigandam | Taitula | 06:36 AM / 05:50 PM | 10:30 AM – 12:00 PM | 03:00 PM – 04:30 PM | 07:30 AM – 09:00 AM |
| **2027-01-14** | Parabhava Margazhi 30 | Shukla Shashthi | Uthirattathi | Parigam | Taitula | 06:40 AM / 05:58 PM | 01:30 PM – 03:00 PM | 06:00 AM – 07:30 AM | 09:00 AM – 10:30 AM |
| **2027-02-01** | Parabhava Thai 18 | Krishna Dashami | Anusham | Dhruvam | Vanija | 06:40 AM / 06:07 PM | 07:30 AM – 09:00 AM | 10:30 AM – 12:00 PM | 01:30 PM – 03:00 PM |
| **2027-04-14** | Plavanga Chithirai 1 | Shukla Ashtami | Punarpoosam | Sukarmam | Vishti | 06:00 AM / 06:19 PM | 12:00 PM – 01:30 PM | 07:30 AM – 09:00 AM | 10:30 AM – 12:00 PM |
| **2027-08-15** | Plavanga Aadi 30 | Shukla Trayodashi | Uthiradam | Preethi | Taitula | 06:00 AM / 06:26 PM | 04:30 PM – 06:00 PM | 12:00 PM – 01:30 PM | 03:00 PM – 04:30 PM |
| **2027-11-01** | Plavanga Aippasi 15 | Shukla Tritiya | Anusham | Sowbhagyam | Taitula | 06:05 AM / 05:37 PM | 07:30 AM – 09:00 AM | 10:30 AM – 12:00 PM | 01:30 PM – 03:00 PM |
| **2027-12-31** | Plavanga Margazhi 15 | Shukla Tritiya | Thiruvonam | Harshanam | Garija | 06:35 AM / 05:49 PM | 10:30 AM – 12:00 PM | 03:00 PM – 04:30 PM | 07:30 AM – 09:00 AM |

All 9/9 Navagraha positions (`SU`, `MO`, `MA`, `ME`, `JU`, `VE`, `SA`, `RA`, `KE`) populated with `pendingPlanets: []` on every date (including retrograde states for `MA`, `ME`, `JU`, `SA`, `RA`, `KE`). Monthly calendar day matched daily bundle identically on all 7 dates.

## 10. Android Compatibility Findings

- **Verified by configuration**: `minSdkVersion 26` (Android 8.0+), `compileSdkVersion 37`, `androidScheme: 'https'`, `cleartext: false`, `allowMixedContent: false`, `launchMode="singleTask"`, full `configChanges` declared to prevent WebView reload on orientation/keyboard/font changes.
- **Requires manual physical-device check** (no device/emulator attached): different Android screen sizes, portrait layout, hardware/gesture back button navigation, date picker, calendar month navigation, Tamil font rendering, text overflow, loading states, and cold-start timing on device hardware.

## 11. Remaining Issues

1. **No physical device/emulator attached** during this session — manual Airplane-Mode install & UI/UX QA checklist pending on phone.
2. **Release signing not configured** — intentionally deferred until explicit user approval to create/configure an upload keystore.
3. **Explicit `targetSdkVersion` line** — add `targetSdkVersion rootProject.ext.targetSdkVersion` inside `defaultConfig` of `apps/mobile/android/app/build.gradle` before generating the Play Store release AAB (currently relies on AGP/variables default).
4. **Bundle size optimization (non-blocking)** — Vite reports `index-CYYUjV6I.js` (`2.19 MB` minified / `627 kB` gzip) above the `500 kB` chunk warning; consider code-splitting before Play Store optimization.
5. **Traditional data pending (carried from Phase G)** — `Amirtha Kalam / Varjyam` and `Moonrise / Moonset` intentionally withheld (`PENDING_VERIFICATION`).

## 12. Release Readiness Checklist

| Item | Status | Notes |
| :--- | :---: | :--- |
| Application ID (`in.vaishyutamilcalendar.app`) | PASS | Verified in `build.gradle`, `strings.xml`, `capacitor.config.ts` |
| App Name (`VAISHYU TAMIL CALENDAR`) | PASS | Verified in `strings.xml` |
| `versionCode` / `versionName` (`1` / `1.0`) | PASS | Ready for initial release (increment on subsequent uploads) |
| Launcher Icons (`ic_launcher*`) | PASS | 20 mipmap/drawable icon files present |
| Splash Screens (`splash*`) | PASS | 12 portrait/landscape splash drawables present |
| `google-services.json` (FCM & Auth) | PASS | Present at `apps/mobile/android/app/google-services.json` |
| `minSdkVersion 26` / `compileSdkVersion 37` | PASS | Play Store compatible |
| Explicit `targetSdkVersion` in `app/build.gradle` | PENDING | Defined in `variables.gradle` (`37`); add explicit line before AAB |
| `minifyEnabled true` + ProGuard rules | REVIEW | Test release build shrinker once signing is configured |
| Release Signing Keystore (`signingConfigs.release`) | PENDING | Not created (awaiting explicit user approval) |
| Signed Release AAB (`bundleRelease`) | DEFERRED | Not generated per Phase H instructions |
| Physical Device Airplane-Mode QA | PENDING | Attach phone and install `app-debug.apk` |
