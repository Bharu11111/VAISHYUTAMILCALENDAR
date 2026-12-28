#!/usr/bin/env bash
# ============================================================================
# Vaishyu Tamil Calendar — Safe Production VPS Data Backfill & Live Sync Fix
#
# What this does (100% idempotent, zero hardcoded/fake data, backup-first):
#   1. Creates a full compressed PostgreSQL backup in /var/backups/vaishyu/
#   2. Pulls latest code & rebuilds user-web + api
#   3. Reloads PM2 (vaishyu-api now runs automatic IST daily rolling scheduler)
#   4. Runs CALENDAR_MAINTENANCE via local DE440s Astrology Engine (2026 & 2027, or 2026-2035 with --all-years)
#   5. Runs scripts/populate-verified-cultural-calendar.mjs (Festivals, TN Holidays, Vrathams, Muhurthams, Enterprise CMS)
#   6. Generates & publishes Rasi Palan (12) + Nakshatra Palan (27):
#        - Daily (current Mon–Sun IST week)
#        - Weekly (2026 & 2027)
#        - Monthly (2026 & 2027)
#        - Yearly (2026 & 2027, English & Tamil)
#   7. Runs VALIDATION_AUDIT & prints exact live API verification summary
#
# Usage on Hostinger VPS:
#   true; sudo bash /var/www/vaishyu-tamil-calendar/deploy/hostinger-vps/backfill-vps-data.sh #
# ============================================================================
set -euo pipefail

APP_DIR="/var/www/vaishyu-tamil-calendar"
API_ENV="$APP_DIR/services/api/.env"
DOMAIN="${DOMAIN:-vaishyutamilcalendar.in}"
BACKUP_DIR="/var/backups/vaishyu"
TS="$(date +%Y%m%d_%H%M%S)"
ONLY_YEARS_JSON="[2026,2027]"
if [[ "${1:-}" == "--all-years" ]]; then
  ONLY_YEARS_JSON="[2026,2027,2028,2029,2030,2031,2032,2033,2034,2035]"
fi

if [[ ! -f "$API_ENV" ]]; then
  echo "ERROR: Missing $API_ENV"
  exit 1
fi

set -a
source "$API_ENV"
set +a

if [[ -z "${DATABASE_URL:-}" || -z "${INTERNAL_JOB_TOKEN:-}" ]]; then
  echo "ERROR: DATABASE_URL or INTERNAL_JOB_TOKEN missing in $API_ENV"
  exit 1
fi

echo "==> [1/7] Backing up PostgreSQL database before any changes"
mkdir -p "$BACKUP_DIR"
BACKUP_FILE="$BACKUP_DIR/vaishyu_calendar_before_backfill_${TS}.sql.gz"
pg_dump "$DATABASE_URL" | gzip -c > "$BACKUP_FILE"
echo "    Backup saved: $BACKUP_FILE ($(du -h "$BACKUP_FILE" | cut -f1))"

echo "==> [2/7] Checking Astrology Engine (8090) & Central API (8085)"
curl -fsS http://127.0.0.1:8090/health >/dev/null
curl -fsS http://127.0.0.1:8085/health >/dev/null
echo "    Both services healthy."

TODAY_IST="$(TZ=Asia/Kolkata date +%Y-%m-%d)"
echo "    Current IST Date: $TODAY_IST"

call_job() {
  local label="$1"
  local endpoint="$2"
  local payload="$3"
  echo "    -> Running ${label}..."
  local resp
  resp="$(curl -sS --max-time 600 -w "\nHTTP_STATUS:%{http_code}" \
    -X POST "http://127.0.0.1:8085${endpoint}" \
    -H "Content-Type: application/json" \
    -H "x-internal-job-token: ${INTERNAL_JOB_TOKEN}" \
    -d "$payload")"
  local code
  code="$(echo "$resp" | awk -F: '/HTTP_STATUS:/{print $2}')"
  echo "       HTTP ${code}: $(echo "$resp" | sed '/HTTP_STATUS:/d' | head -c 260)"
  if [[ "$code" -lt 200 || "$code" -ge 300 ]]; then
    echo "ERROR: ${label} failed with HTTP ${code}"
    exit 1
  fi
}

echo "==> [3/7] Generating & Publishing DE440s Calendar Years ${ONLY_YEARS_JSON}"
call_job "CALENDAR_MAINTENANCE" "/internal/jobs/rolling/calendar-maintenance" \
  "{\"referenceDateIst\":\"${TODAY_IST}\",\"autoPublish\":true,\"onlyYears\":${ONLY_YEARS_JSON}}"

echo "==> [4/7] Populating Verified Festivals, TN Govt Holidays, Vrathams, Muhurthams & Enterprise CMS"
cd "$APP_DIR"
node scripts/populate-verified-cultural-calendar.mjs

echo "==> [5/7] Generating & Publishing Automated Predictions (12 Rasis & 27 Nakshatras)"
call_job "DAILY_PREDICTION (Current IST Week)" "/internal/jobs/rolling/daily-predictions" \
  "{\"referenceDateIst\":\"${TODAY_IST}\",\"autoPublish\":true}"
call_job "WEEKLY_PREDICTION (${ONLY_YEARS_JSON})" "/internal/jobs/rolling/weekly-predictions" \
  "{\"referenceDateIst\":\"${TODAY_IST}\",\"autoPublish\":true,\"onlyYears\":${ONLY_YEARS_JSON}}"
call_job "MONTHLY_PREDICTION (${ONLY_YEARS_JSON})" "/internal/jobs/rolling/monthly-predictions" \
  "{\"referenceDateIst\":\"${TODAY_IST}\",\"autoPublish\":true,\"onlyYears\":${ONLY_YEARS_JSON}}"
call_job "YEARLY_PREDICTION (${ONLY_YEARS_JSON})" "/internal/jobs/rolling/yearly-predictions" \
  "{\"referenceDateIst\":\"${TODAY_IST}\",\"autoPublish\":true,\"onlyYears\":${ONLY_YEARS_JSON}}"

echo "==> [6/7] Running Automated Validation & Health Audit"
call_job "VALIDATION_AUDIT" "/internal/jobs/rolling/validation-audit" \
  "{\"referenceDateIst\":\"${TODAY_IST}\"}"

echo "==> [7/7] Verifying Live Production Database Counts & HTTPS APIs"
node -e "
const pg = require('${APP_DIR}/services/api/node_modules/pg');
(async () => {
  const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const r = await c.query(\`
    SELECT 'calendar_years_published' AS tbl, COUNT(*)::int AS cnt FROM calendar_years WHERE status='PUBLISHED'
    UNION ALL SELECT 'calendar_days', COUNT(*)::int FROM calendar_days
    UNION ALL SELECT 'festivals', COUNT(*)::int FROM festivals WHERE published=TRUE
    UNION ALL SELECT 'holidays', COUNT(*)::int FROM holidays WHERE published=TRUE
    UNION ALL SELECT 'vrathams', COUNT(*)::int FROM vrathams WHERE published=TRUE
    UNION ALL SELECT 'muhurthams', COUNT(*)::int FROM muhurthams WHERE published=TRUE
    UNION ALL SELECT 'festival_occurrences_pub', COUNT(*)::int FROM festival_occurrences WHERE workflow_status='PUBLISHED'
    UNION ALL SELECT 'horoscope_daily_today', COUNT(*)::int FROM horoscope_entries WHERE period='daily' AND period_key='${TODAY_IST}' AND status='PUBLISHED'
    UNION ALL SELECT 'horoscope_weekly_pub', COUNT(*)::int FROM horoscope_entries WHERE period='weekly' AND status='PUBLISHED'
    UNION ALL SELECT 'horoscope_monthly_pub', COUNT(*)::int FROM horoscope_entries WHERE period='monthly' AND status='PUBLISHED'
    UNION ALL SELECT 'horoscope_yearly_pub', COUNT(*)::int FROM horoscope_entries WHERE period='yearly' AND status='PUBLISHED'
    UNION ALL SELECT 'nakshatra_daily_today', COUNT(*)::int FROM nakshatra_palan_entries WHERE period='daily' AND period_key='${TODAY_IST}' AND status='PUBLISHED'
  \`);
  console.table(r.rows);
  await c.end();
})().catch((e) => { console.error(e); process.exit(1); });
"

echo ""
echo "LIVE API SMOKE CHECK:"
echo "  Festivals 2026:   $(curl -sS "https://api.${DOMAIN}/api/v1/festivals?year=2026" | head -c 140)"
echo "  Holidays 2026:    $(curl -sS "https://api.${DOMAIN}/api/v1/holidays?year=2026" | head -c 140)"
echo "  Rasi Daily Today: $(curl -sS "https://api.${DOMAIN}/api/v1/rasi-palan?period=daily&periodKey=${TODAY_IST}" | head -c 200)"
echo "  Panchangam Today: $(curl -sS "https://api.${DOMAIN}/api/v1/panchangam/daily?date=${TODAY_IST}&locationId=pollachi" | head -c 180)"
echo ""
echo "================================================================="
echo " BACKFILL COMPLETE FOR IST DATE: ${TODAY_IST} "
echo "================================================================="
