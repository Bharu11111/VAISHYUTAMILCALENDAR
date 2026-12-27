# Vaishyu Tamil Calendar — Central Production Backend REST API (`vaishyu-api`)

Production Fastify 5 + TypeScript REST API uniting:
1. **User Website** (`apps/user-web` → Cloud Run `vaishyu-website`)
2. **Admin Panel** (`apps/admin-web` → Cloud Run `vaishyu-admin`)
3. **Android App** (`apps/mobile` Capacitor → `in.vaishyutamilcalendar.app`)

## Architecture
- **Runtime:** Node.js 22 ESM, Fastify 5, TypeScript 5.7, Zod validation
- **Database:** Google Cloud SQL PostgreSQL 16 (`pg.Pool`, parameterized SQL, Cloud SQL Auth Proxy Unix socket support)
- **Authentication:** Firebase Phone OTP (users) & Firebase Email/MFA (staff) via `firebase-admin` `verifyIdToken(..., true)` + server-side PostgreSQL RBAC & immutable `admin_audit_logs`
- **Push Notifications:** Firebase Cloud Messaging (FCM) multicast dispatch with automatic invalid-token cleanup
- **File Storage:** Google Cloud Storage v4 Signed URLs (`vaishyu-public-media`, `vaishyu-private-docs`, `vaishyu-ephemeral-reports`)
- **Security:** Strict CORS allowlist, `@fastify/helmet`, `@fastify/rate-limit`, fail-fast production env checks, Razorpay HMAC-SHA256 webhook verification, timing-safe internal scheduler token checks

## Database Migrations & Master Seed (Phase B1)
Located in `database/migrations/` (`0001`–`0009`):
- `0001_staff_rbac_and_settings.sql` — Staff roles, staff users, audit logs, locations, singleton settings
- `0002_users_auth_and_deletion.sql` — Users, profiles, private birth details, notification prefs, FCM devices, saved records, favorites, 7-day deletion requests, feedback
- `0003_calendar_panchangam_gochara.sql` — Multi-year calendar lifecycle, daily calendar, Panchangam, protected admin overrides, daily Gochara, holidays
- `0004_horoscope_cultural_temples.sql` — 12 Rasi Palan, 27 Nakshatra Palan, Muhurtham, Vratham, Festivals, Gochara transits, Temples
- `0005_astrologers_marketplace.sql` — Verified astrologers, paid ad plans, GCS certificates, click analytics
- `0006_premium_reports_biodata_payments.sql` — Subscriptions, immutable legal payment archive, server entitlements, 7-day ephemeral personalized daily reports, Biodata PDF orders, notification campaigns
- `0007_ads_and_analytics_cloudsql.sql` — Google AdSense/AdMob config, Mithra First-Party Ads Manager, zero-PII anonymous live visitor presence
- `0008_reference_masters_and_date_conversion.sql` — Canonical bilingual masters (12 Tamil months, 12 Rasis, 27 Nakshatras, 30 Tithis, 27 Yogas, 11 Karanas), `english_tamil_date_map`, `chandrashtamam_daily`, `user_notifications`, `astrology_engine_config`
- `0009_indexes_triggers_and_seed_integrity.sql` — Foreign-key indexes and uniform `set_updated_at()` triggers

### Commands
```bash
# Check migration status
DATABASE_URL="postgres://..." node database/migrate.mjs --status

# Apply all pending migrations (0001–0009)
DATABASE_URL="postgres://..." node database/migrate.mjs

# Seed canonical master reference tables (zero fabricated astronomical rows)
DATABASE_URL="postgres://..." node database/seed.mjs

# Typecheck, build & run automated API security/contract tests
cd services/api
npm run typecheck
npm run build
npm test
```
