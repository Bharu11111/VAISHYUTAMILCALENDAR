# Vaishyu Tamil Calendar — Google Cloud Run & Hostinger DNS Deployment Runbook

> **Billing Safety Notice:** This document is a **deployment preparation runbook only**. Do **NOT** run any `gcloud` commands below until you explicitly enable Google Cloud Billing and approve provisioning.

---

## 1. Final Production Architecture Summary

| Service | Runtime / Infrastructure | Domain / Exposure |
|---|---|---|
| **`vaishyu-website`** | Cloud Run (`asia-south1`, Nginx non-root, port `8080`) | `https://vaishyutamilcalendar.in` & `https://www.vaishyutamilcalendar.in` |
| **`vaishyu-admin`** | Cloud Run (`asia-south1`, hardened Nginx `noindex`, port `8080`) | `https://admin.vaishyutamilcalendar.in` |
| **`vaishyu-api`** | Cloud Run (`asia-south1`, Node 22 Fastify 5, port `8080`) | `https://api.vaishyutamilcalendar.in` |
| **`vaishyu-astrology-engine`** | Cloud Run (`asia-south1`, Python 3.12 + Skyfield + local `de440s.bsp`) | **Internal-only** (`--ingress=internal --no-allow-unauthenticated`) |
| **PostgreSQL 16** | Google Cloud SQL (`asia-south1`, `vaishyu-pg16`, Unix socket proxy) | Private / Auth Proxy only |
| **Object Storage** | Google Cloud Storage (`asia-south1`) | 3 buckets (`vaishyu-public-media`, `vaishyu-private-docs`, `vaishyu-ephemeral-reports`) |
| **Secrets & Scheduling** | Google Secret Manager + Cloud Scheduler | IAM-restricted |
| **Firebase (ONLY Auth + Push)** | Firebase Phone OTP Auth + Firebase Cloud Messaging (FCM) | Project ID: `mithra-tamil-calender` (`866462134998`) |
| **Android App** | Capacitor 9 (`in.vaishyutamilcalendar.app` / `Vaishyu Tamil Calendar`) | Connects to `https://api.vaishyutamilcalendar.in` |

*Do NOT use Firebase Hosting or Firebase Realtime/Firestore Databases.*

---

## 2. One-Time GCP Project & IAM Setup (Run Only After Billing Approval)

```bash
export PROJECT_ID="mithra-tamil-calender"
export REGION="asia-south1"

gcloud config set project "$PROJECT_ID"
gcloud config set run/region "$REGION"

# Enable ONLY the required Google Cloud APIs
gcloud services enable \
  run.googleapis.com \
  sqladmin.googleapis.com \
  storage.googleapis.com \
  secretmanager.googleapis.com \
  cloudscheduler.googleapis.com \
  artifactregistry.googleapis.com \
  cloudbuild.googleapis.com \
  logging.googleapis.com \
  monitoring.googleapis.com

# Create Artifact Registry repository for Docker images
gcloud artifacts repositories create vaishyu-containers \
  --repository-format=docker \
  --location="$REGION" \
  --description="Vaishyu Tamil Calendar production containers"

# Create dedicated least-privilege Service Accounts
gcloud iam service-accounts create vaishyu-api-sa --display-name="Vaishyu Central API SA"
gcloud iam service-accounts create vaishyu-engine-sa --display-name="Vaishyu Astrology Engine SA"
gcloud iam service-accounts create vaishyu-scheduler-sa --display-name="Vaishyu Cloud Scheduler SA"

# Grant least-privilege IAM roles to vaishyu-api-sa
gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:vaishyu-api-sa@${PROJECT_ID}.iam.gserviceaccount.com" \
  --role="roles/cloudsql.client"

gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:vaishyu-api-sa@${PROJECT_ID}.iam.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"

gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:vaishyu-api-sa@${PROJECT_ID}.iam.gserviceaccount.com" \
  --role="roles/storage.objectAdmin"
```

---

## 3. Cloud SQL PostgreSQL 16 Provisioning, Migrations & Backups

```bash
# Stage 1 Soft Launch tier: db-f1-micro (~Rs.850-1,100/mo)
# Stage 2 Production tier: db-g1-small (~Rs.2,600-3,200/mo) with PITR
gcloud sql instances create vaishyu-pg16 \
  --database-version=POSTGRES_16 \
  --tier=db-f1-micro \
  --region="$REGION" \
  --storage-type=SSD \
  --storage-size=10GB \
  --storage-auto-increase \
  --backup-start-time=20:30 \
  --retained-backups-count=7 \
  --database-flags=log_min_duration_statement=1000

gcloud sql databases create vaishyu_calendar --instance=vaishyu-pg16
gcloud sql users create vaishyu_app --instance=vaishyu-pg16 --password="<STRONG_RANDOM_PASSWORD>"
```

Run migrations `0001`–`0009` and canonical master seed securely through **Cloud SQL Auth Proxy**:

```bash
# Start Cloud SQL Auth Proxy locally
cloud-sql-proxy "${PROJECT_ID}:${REGION}:vaishyu-pg16" --port=5433

# Apply migrations & idempotent master seed (zero fabricated astronomical rows)
DATABASE_URL="postgres://vaishyu_app:<PASSWORD>@127.0.0.1:5433/vaishyu_calendar" node database/migrate.mjs
DATABASE_URL="postgres://vaishyu_app:<PASSWORD>@127.0.0.1:5433/vaishyu_calendar" node database/seed.mjs
```

---

## 4. Google Cloud Storage (3 Dedicated Buckets)

```bash
# 1. Public Media Bucket (Astrologer photos, Mithra Ad banners, Temple images)
gcloud storage buckets create gs://vaishyu-public-media --location="$REGION" --uniform-bucket-level-access
gcloud storage buckets add-iam-policy-binding gs://vaishyu-public-media \
  --member=allUsers --role=roles/storage.objectViewer

# 2. Private Documents Bucket (Astrologer verification certificates, Biodata source photos)
gcloud storage buckets create gs://vaishyu-private-docs --location="$REGION" --uniform-bucket-level-access

# 3. Ephemeral 7-Day Daily Astrology Report PDFs Bucket (Auto-delete after 7 days)
gcloud storage buckets create gs://vaishyu-ephemeral-reports --location="$REGION" --uniform-bucket-level-access
cat << 'EOF' > /tmp/ephemeral-lifecycle.json
{
  "rule": [
    {
      "action": { "type": "Delete" },
      "condition": { "age": 7 }
    }
  ]
}
EOF
gcloud storage buckets update gs://vaishyu-ephemeral-reports --lifecycle-file=/tmp/ephemeral-lifecycle.json
```

---

## 5. Google Secret Manager

Never pass production secrets as plain `--set-env-vars` or commit them to Git. Store them in Secret Manager:

```bash
printf '%s' '<STRONG_RANDOM_PASSWORD>' | gcloud secrets create vaishyu-db-password --data-file=-
printf '%s' '<32_BYTE_RANDOM_HEX>' | gcloud secrets create vaishyu-internal-job-token --data-file=-
printf '%s' '<RAZORPAY_WEBHOOK_SECRET>' | gcloud secrets create vaishyu-razorpay-webhook-secret --data-file=-
```

---

## 6. Build & Deploy All 4 Cloud Run Services

```bash
REGISTRY="${REGION}-docker.pkg.dev/${PROJECT_ID}/vaishyu-containers"

# 1. Build images
docker build -f services/astrology-engine/Dockerfile -t "${REGISTRY}/vaishyu-astrology-engine:v1" .
docker build -f services/api/Dockerfile -t "${REGISTRY}/vaishyu-api:v1" .
docker build -f apps/user-web/Dockerfile \
  --build-arg VITE_API_BASE_URL=https://api.vaishyutamilcalendar.in \
  --build-arg VITE_FIREBASE_API_KEY="<PUBLIC_FIREBASE_WEB_API_KEY>" \
  --build-arg VITE_FIREBASE_APP_ID="<PUBLIC_FIREBASE_WEB_APP_ID>" \
  -t "${REGISTRY}/vaishyu-website:v1" .
docker build -f apps/admin-web/Dockerfile \
  --build-arg VITE_API_BASE_URL=https://api.vaishyutamilcalendar.in \
  --build-arg VITE_FIREBASE_API_KEY="<PUBLIC_FIREBASE_WEB_API_KEY>" \
  --build-arg VITE_FIREBASE_APP_ID="<PUBLIC_FIREBASE_ADMIN_APP_ID>" \
  -t "${REGISTRY}/vaishyu-admin:v1" .

# Push images
docker push "${REGISTRY}/vaishyu-astrology-engine:v1"
docker push "${REGISTRY}/vaishyu-api:v1"
docker push "${REGISTRY}/vaishyu-website:v1"
docker push "${REGISTRY}/vaishyu-admin:v1"

# 2. Deploy Internal Astrology Engine (NEVER publicly exposed!)
gcloud run deploy vaishyu-astrology-engine \
  --image="${REGISTRY}/vaishyu-astrology-engine:v1" \
  --region="$REGION" \
  --ingress=internal \
  --no-allow-unauthenticated \
  --service-account="vaishyu-engine-sa@${PROJECT_ID}.iam.gserviceaccount.com" \
  --add-cloudsql-instances="${PROJECT_ID}:${REGION}:vaishyu-pg16" \
  --memory=1Gi --cpu=1 --min-instances=0 --max-instances=3 \
  --set-secrets="INTERNAL_JOB_TOKEN=vaishyu-internal-job-token:latest"

# 3. Deploy Central Backend REST API (vaishyu-api)
ENGINE_URL=$(gcloud run services describe vaishyu-astrology-engine --region="$REGION" --format='value(status.url)')

gcloud run deploy vaishyu-api \
  --image="${REGISTRY}/vaishyu-api:v1" \
  --region="$REGION" \
  --allow-unauthenticated \
  --service-account="vaishyu-api-sa@${PROJECT_ID}.iam.gserviceaccount.com" \
  --add-cloudsql-instances="${PROJECT_ID}:${REGION}:vaishyu-pg16" \
  --memory=512Mi --cpu=1 --min-instances=0 --max-instances=10 \
  --set-env-vars="NODE_ENV=production,AUTH_MODE=firebase,FIREBASE_PROJECT_ID=mithra-tamil-calender,CLOUD_SQL_CONNECTION_NAME=${PROJECT_ID}:${REGION}:vaishyu-pg16,DB_USER=vaishyu_app,DB_NAME=vaishyu_calendar,ASTROLOGY_ENGINE_URL=${ENGINE_URL},CORS_ALLOWED_ORIGINS=https://vaishyutamilcalendar.in,https://www.vaishyutamilcalendar.in,https://admin.vaishyutamilcalendar.in,https://localhost,capacitor://localhost" \
  --set-secrets="DB_PASSWORD=vaishyu-db-password:latest,INTERNAL_JOB_TOKEN=vaishyu-internal-job-token:latest,RAZORPAY_WEBHOOK_SECRET=vaishyu-razorpay-webhook-secret:latest"

# 4. Deploy User Website (vaishyu-website) & Admin Panel (vaishyu-admin)
gcloud run deploy vaishyu-website \
  --image="${REGISTRY}/vaishyu-website:v1" \
  --region="$REGION" --allow-unauthenticated --memory=256Mi --cpu=1 --min-instances=0 --max-instances=5

gcloud run deploy vaishyu-admin \
  --image="${REGISTRY}/vaishyu-admin:v1" \
  --region="$REGION" --allow-unauthenticated --memory=256Mi --cpu=1 --min-instances=0 --max-instances=2
```

---

## 7. Cloud Scheduler Automated Jobs (Asia/Kolkata IST)

```bash
API_URL="https://api.vaishyutamilcalendar.in"

# 1. Hourly 7-Day Ephemeral Personalized Daily Astrology Report Purge
gcloud scheduler jobs create http vaishyu-cleanup-daily-reports \
  --location="$REGION" --schedule="15 * * * *" --time-zone="Asia/Kolkata" \
  --uri="${API_URL}/internal/jobs/cleanup-expired-daily-reports" --http-method=POST \
  --headers="X-Internal-Job-Token=<FROM_SECRET_MANAGER>"

# 2. Daily 03:00 IST Account Deletion Grace-Period Purge (Preserves Payment Archive)
gcloud scheduler jobs create http vaishyu-purge-deleted-accounts \
  --location="$REGION" --schedule="0 3 * * *" --time-zone="Asia/Kolkata" \
  --uri="${API_URL}/internal/jobs/purge-due-deleted-accounts" --http-method=POST \
  --headers="X-Internal-Job-Token=<FROM_SECRET_MANAGER>"

# 3. Every 2 Minutes Expire Stale Anonymous Visitor Presence (> 90s)
gcloud scheduler jobs create http vaishyu-expire-live-sessions \
  --location="$REGION" --schedule="*/2 * * * *" --time-zone="Asia/Kolkata" \
  --uri="${API_URL}/internal/jobs/expire-analytics-sessions" --http-method=POST \
  --headers="X-Internal-Job-Token=<FROM_SECRET_MANAGER>"

# ── ROLLING 10-YEAR LIFETIME SYSTEM JOBS (ALL ADVISORY-LOCKED & IDEMPOTENT) ──
# Local development keeps ENABLE_LOCAL_SCHEDULER disabled by default;
# in production, Cloud Scheduler triggers all 6 rolling jobs automatically in IST.

# 4. Daily Prediction Maintenance — 00:15 IST Daily (Exact current Mon–Sun week ONLY; never pre-generates future weeks)
gcloud scheduler jobs create http vaishyu-rolling-daily-predictions \
  --location="$REGION" --schedule="15 0 * * *" --time-zone="Asia/Kolkata" \
  --uri="${API_URL}/internal/jobs/rolling/daily-predictions" --http-method=POST \
  --headers="Content-Type=application/json,X-Internal-Job-Token=<FROM_SECRET_MANAGER>" \
  --message-body='{}'

# 5. Weekly Prediction Maintenance — Sundays 01:00 IST (Full 10-year rolling window)
gcloud scheduler jobs create http vaishyu-rolling-weekly-predictions \
  --location="$REGION" --schedule="0 1 * * 0" --time-zone="Asia/Kolkata" \
  --uri="${API_URL}/internal/jobs/rolling/weekly-predictions" --http-method=POST \
  --headers="Content-Type=application/json,X-Internal-Job-Token=<FROM_SECRET_MANAGER>" \
  --message-body='{}'

# 6. Monthly Prediction Maintenance — 1st of Month 01:30 IST (Full 10-year rolling window)
gcloud scheduler jobs create http vaishyu-rolling-monthly-predictions \
  --location="$REGION" --schedule="30 1 1 * *" --time-zone="Asia/Kolkata" \
  --uri="${API_URL}/internal/jobs/rolling/monthly-predictions" --http-method=POST \
  --headers="Content-Type=application/json,X-Internal-Job-Token=<FROM_SECRET_MANAGER>" \
  --message-body='{}'

# 7. Yearly Prediction Maintenance — Jan 1 02:00 IST (English & Tamil Solar Years across 10-year rolling window)
gcloud scheduler jobs create http vaishyu-rolling-yearly-predictions \
  --location="$REGION" --schedule="0 2 1 1 *" --time-zone="Asia/Kolkata" \
  --uri="${API_URL}/internal/jobs/rolling/yearly-predictions" --http-method=POST \
  --headers="Content-Type=application/json,X-Internal-Job-Token=<FROM_SECRET_MANAGER>" \
  --message-body='{}'

# 8. Calendar Rolling 10-Year Maintenance — Jan 1 00:30 IST (Auto-adds 10th future year; preserves all historical years)
gcloud scheduler jobs create http vaishyu-rolling-calendar-maintenance \
  --location="$REGION" --schedule="30 0 1 1 *" --time-zone="Asia/Kolkata" \
  --uri="${API_URL}/internal/jobs/rolling/calendar-maintenance" --http-method=POST \
  --headers="Content-Type=application/json,X-Internal-Job-Token=<FROM_SECRET_MANAGER>" \
  --message-body='{}'

# 9. Automated Validation & Health Audit — Daily 03:30 IST (Verifies 10-yr coverage, 12/12 Rasis, 27/27 Nakshatras & reaps stale runs)
gcloud scheduler jobs create http vaishyu-rolling-validation-audit \
  --location="$REGION" --schedule="30 3 * * *" --time-zone="Asia/Kolkata" \
  --uri="${API_URL}/internal/jobs/rolling/validation-audit" --http-method=POST \
  --headers="Content-Type=application/json,X-Internal-Job-Token=<FROM_SECRET_MANAGER>" \
  --message-body='{}'
```

---

## 8. Hostinger DNS Configuration (`vaishyutamilcalendar.in`) & Free HTTPS/SSL

Using **Cloud Run Custom Domain Mapping** (`₹0` Load Balancer fee at launch; auto-provisioned & auto-renewed Google-managed TLS certificates):

1. In Google Cloud Console → **Cloud Run → Domain Mappings**, verify ownership of `vaishyutamilcalendar.in` by adding the provided `TXT` record in **Hostinger hPanel → Domains → DNS / Nameservers**.
2. Create four Cloud Run Domain Mappings in `asia-south1`:
   - `vaishyutamilcalendar.in` → `vaishyu-website`
   - `www.vaishyutamilcalendar.in` → `vaishyu-website`
   - `admin.vaishyutamilcalendar.in` → `vaishyu-admin`
   - `api.vaishyutamilcalendar.in` → `vaishyu-api`
3. Add the exact DNS records in **Hostinger DNS Zone Editor**:

| Type | Host / Name | Points To / Value | TTL | Purpose |
|---|---|---|---|---|
| `TXT` | `@` | `google-site-verification=<TOKEN_FROM_GCP>` | `3600` | Domain ownership verification |
| `A` | `@` | `216.239.32.21`, `216.239.34.21`, `216.239.36.21`, `216.239.38.21` | `3600` | Apex domain → `vaishyu-website` |
| `AAAA` | `@` | `2001:4860:4802:32::15`, `::34::15`, `::36::15`, `::38::15` | `3600` | IPv6 apex → `vaishyu-website` |
| `CNAME` | `www` | `ghs.googlehosted.com.` | `3600` | `www` → `vaishyu-website` |
| `CNAME` | `admin` | `ghs.googlehosted.com.` | `3600` | Admin Panel → `vaishyu-admin` |
| `CNAME` | `api` | `ghs.googlehosted.com.` | `3600` | Central REST API → `vaishyu-api` |

4. Wait ~15–30 minutes for Google-managed SSL certificates to turn green, then verify:
   - `https://vaishyutamilcalendar.in/healthz` → `ok`
   - `https://admin.vaishyutamilcalendar.in/healthz` → `ok` (and `/robots.txt` returns `Disallow: /`)
   - `https://api.vaishyutamilcalendar.in/health` → `{ "ok": true, "data": { "service": "vaishyu-api", ... } }`

---

## 9. Firebase Console Security Checklist (Phone OTP & FCM Only)
1. Enable **Phone** provider (for users) and **Email/Password + MFA** (for Staff) in Firebase Console project `mithra-tamil-calender` (`866462134998`).
2. Add authorized domains: `vaishyutamilcalendar.in`, `www.vaishyutamilcalendar.in`, `admin.vaishyutamilcalendar.in`.
3. Enable **Firebase App Check** (Play Integrity for `in.vaishyutamilcalendar.app`, reCAPTCHA Enterprise for Web) and configure a **daily SMS budget alert/cap** to prevent OTP pumping.
4. Register your SHA-1 & SHA-256 signing fingerprints for `in.vaishyutamilcalendar.app` in Firebase Android App settings before building the release Android APK/AAB.
