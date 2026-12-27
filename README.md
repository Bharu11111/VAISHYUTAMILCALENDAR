# Mithra Tamil Calendar 2027

**Owner:** Mithra Digital Solutions  
**Region:** Tamil Nadu, India (Bilingual: Tamil Primary / English Secondary)  
**Current Stage:** Phase 1 & 2 — Interactive Frontend & Admin Panel Prototype (DEMO DATA Only)

## Strict Phase 1 Scope Notice
This prototype runs **100% locally with DEMO DATA, mock authentication, and mock payments**.
- No Firebase SDKs or credentials are connected.
- No Google Cloud services, Cloud SQL, Cloud Storage, or Cloud Run deployments are configured.
- No live OTP SMS or live Razorpay payment gateways are invoked.
- Every service adapter is architected behind clean TypeScript interfaces (`@mithra/shared-utils`) so Phase 3–12 backend APIs (`/api/v1`), Firebase Auth, and Google Cloud services plug in cleanly without redesigning the UI.

## Repository Structure

```text
mithra-tamil-calendar/
├── apps/
│   ├── user-web/            # Public Responsive Web App (Port 5173) — 5 Bottom Nav Tabs + All Modules
│   ├── admin-web/           # Separate Admin Panel SPA (Port 5174) — All 18 Admin Modules + RBAC
│   └── mobile/              # Capacitor Android configuration targeting user-web dist/
├── packages/
│   ├── types/               # Shared TypeScript domain & API DTO interfaces
│   ├── validation/          # Shared Zod validation schemas
│   ├── shared-utils/        # Bilingual TA/EN i18n, Tamil Calendar utils, DEMO DATA & Mock API adapters
│   └── ui/                  # Deep Green / Antique Gold / Cream Design System + South Indian Chart Editor
├── services/                # Future Python/FastAPI microservices (Phase 3–12 placeholders)
│   ├── api/
│   ├── astrology-engine/
│   ├── notification-service/
│   └── pdf-service/
├── database/                # Future PostgreSQL / Alembic migrations (Phase 3 placeholder)
├── documentation/           # Architecture, Design System, Page Maps, API-to-Mock Mapping, Roadmap
└── tests/                   # Prototype QA checklist & future E2E / Almanac validation suites
```

## Quick Start (Prototype)

```bash
npm install
npm run dev:user     # Launch User App on http://localhost:5173
npm run dev:admin    # Launch Admin Panel on http://localhost:5174
npm run build        # Typecheck & production build both applications
```
