#!/usr/bin/env bash
# Restore Vaishyu Enterprise Analytics MySQL Backup
# Usage: MYSQL_PASSWORD=... ./restore-analytics-mysql.sh /var/backups/vaishyu-analytics/vaishyu_analytics_YYYYMMDD.sql.gz
set -euo pipefail

BACKUP_FILE="${1:?Provide path to .sql.gz backup file}"
MYSQL_HOST="${MYSQL_HOST:-127.0.0.1}"
MYSQL_PORT="${MYSQL_PORT:-3306}"
MYSQL_DATABASE="${MYSQL_DATABASE:-vaishyu_analytics}"
MYSQL_USER="${MYSQL_USER:-vaishyu_analytics_app}"
MYSQL_PWD="${MYSQL_PASSWORD:?MYSQL_PASSWORD must be set}"
export MYSQL_PWD

if [ ! -f "$BACKUP_FILE" ]; then
  echo "Backup file not found: $BACKUP_FILE" >&2
  exit 1
fi

echo "Restoring $BACKUP_FILE into $MYSQL_DATABASE on $MYSQL_HOST:$MYSQL_PORT..."
gunzip -c "$BACKUP_FILE" | mysql --host="$MYSQL_HOST" --port="$MYSQL_PORT" --user="$MYSQL_USER" "$MYSQL_DATABASE"
echo "Restore complete."
