#!/usr/bin/env bash
# Automated Daily MySQL Backup for Vaishyu Enterprise Analytics
# Cron example (02:30 IST = 21:00 UTC): 0 21 * * * /var/www/vaishyu-tamil-calendar/deploy/hostinger-vps/scripts/backup-analytics-mysql.sh
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/vaishyu-analytics}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
MYSQL_HOST="${MYSQL_HOST:-127.0.0.1}"
MYSQL_PORT="${MYSQL_PORT:-3306}"
MYSQL_DATABASE="${MYSQL_DATABASE:-vaishyu_analytics}"
MYSQL_USER="${MYSQL_USER:-vaishyu_analytics_app}"
MYSQL_PWD="${MYSQL_PASSWORD:?MYSQL_PASSWORD must be set in environment or ~/.my.cnf}"
export MYSQL_PWD

mkdir -p "$BACKUP_DIR"
STAMP="$(date -u +%Y%m%d_%H%M%S)"
OUT_FILE="${BACKUP_DIR}/${MYSQL_DATABASE}_${STAMP}.sql.gz"

mysqldump \
  --host="$MYSQL_HOST" \
  --port="$MYSQL_PORT" \
  --user="$MYSQL_USER" \
  --single-transaction \
  --quick \
  --routines \
  --triggers \
  --set-gtid-purged=OFF \
  "$MYSQL_DATABASE" | gzip -9 > "$OUT_FILE"

chmod 600 "$OUT_FILE"
find "$BACKUP_DIR" -name "${MYSQL_DATABASE}_*.sql.gz" -mtime +"$RETENTION_DAYS" -delete
echo "[$(date -u +%FT%TZ)] Backup completed: $OUT_FILE ($(du -h "$OUT_FILE" | cut -f1))"
