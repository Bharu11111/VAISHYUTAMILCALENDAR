# API Contract & Mock-to-Production Integration Guide

This frontend prototype uses a clean separation between UI components, state stores, and data providers so Phase 3–12 backend services drop in with minimal refactoring.

## Architecture Pattern
- **Types (`@mithra/types`)**: Mirror the exact PostgreSQL schema and `/api/v1` REST contracts.
- **Validation (`@mithra/validation`)**: Shared Zod schemas used in React Hook Form today and mirrored by FastAPI Pydantic v2 models in Phase 3.
- **Mock Store & Demo Providers (`@mithra/shared-utils`)**: All demo data objects carry `isDemoData: true` and are served through async-ready mock hooks/stores.

## Endpoint Swap Matrix (Phase 3–12)

| Frontend Module | Current Prototype Provider | Future Production Endpoint |
| :--- | :--- | :--- |
| Auth & Profile | `useAppStore` (Mock OTP `123456`) | Firebase Auth + `POST /api/v1/auth/verify-token`, `GET/PUT /api/v1/users/me` |
| Home & Multi-Year Calendar | `getLocalTodayIso()`, `getDemoCalendarMonth(year, month)`, `getDemoHolidaysForYear(year)`, `DEMO_CALENDAR_YEARS` | `GET /api/v1/home/feed`, `GET /api/v1/calendar/years`, `GET /api/v1/calendar/month/{year}/{month}` |
| Admin Calendar Year Lifecycle | `useAdminStore.calendarYears` (Create -> Generate -> Validate -> Publish -> Archive) | `POST /api/v1/admin/calendar/years/{year}/{generate\|validate\|publish\|archive}` |
| Panchangam (22 fields) | `computeDemoPanchangam(date, locationId)` | `GET /api/v1/panchangam/date/{date}?location_id=` |
| Astrology Services | `computeDemoJathagam / Porutham / Numerology` | `POST /api/v1/astrology/*` (Thirukanitham + Lahiri Engine) |
| Horoscope & ₹30 Sub | `useAppStore` + `DEMO_HOROSCOPES` | `GET /api/v1/horoscope/*`, `POST /api/v1/premium/subscribe`, `GET /api/v1/premium/history` |
| Biodata PDF (₹10) | `useBiodataStore` + HTML/Print 1-Page Preview | `POST /api/v1/biodata/*` + `services/pdf-service` (WeasyPrint HarfBuzz) |
| Astrologer Marketplace | `usePrototypeStore.astrologers` | `GET /api/v1/astrologers`, `POST /api/v1/astrologers/register`, `POST .../track-click` |
| Admin Panel (18 Modules) | `useAdminStore` + `AdminFilterBar` + `istDateFilter.ts` | `/api/v1/admin/*?tz=Asia/Kolkata&date_preset=&date_from=&date_to=&page=&page_size=&sort_by=&sort_dir=` |

## Server-Side Pagination, Filtering & PostgreSQL Indexing Plan (Phase 3+)
All Admin Panel filters emit standardized `Asia/Kolkata` inclusive date query parameters via `buildAdminQueryParams()` (`date_from`, `date_to`, `tz=Asia/Kolkata`, `page`, `page_size`, `sort_by`, `sort_dir`). When connecting PostgreSQL in Phase 3:
- Never load full tables into the browser; enforce server-side `LIMIT/OFFSET` or keyset pagination.
- Convert inclusive IST dates `[date_from 00:00:00+05:30, date_to 23:59:59.999+05:30]` to UTC range predicates (`created_at >= $1 AND created_at < $2`) so B-tree indexes are always used!
- Required date-column indexes: `users(created_at DESC)`, `user_activity(activity_date DESC, user_id)`, `panchangam_daily(gregorian_date, location_id)`, `horoscope_content(updated_at DESC, rasi_code, status)`, `notification_campaigns(scheduled_for DESC, status)`, `payment_transactions(created_at DESC, status, service_type)`, `admin_activity_logs(created_at DESC, module, actor_id)`, and `user_feedback(submitted_at DESC, status)`.
- Enforce Row Level Security (RLS) and staff `module:action` RBAC before returning sensitive phone numbers or birth details.
