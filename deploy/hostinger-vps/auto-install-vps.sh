#!/usr/bin/env bash
# ============================================================================
# Vaishyu Tamil Calendar — One-Command Full-Stack Hostinger KVM 2 VPS Installer
#
# Installs & configures everything automatically on Ubuntu 22.04 / 24.04:
#   - Node.js 20 LTS, PM2, PostgreSQL 16, MariaDB, Python 3 venv, Nginx, Certbot
#   - Random strong DB passwords & tokens (stored ONLY in chmod 600 .env files)
#   - Clones / updates https://github.com/Bharu11111/VAISHYUTAMILCALENDAR.git
#   - Downloads NASA JPL de440s.bsp locally for Skyfield Astrology Engine
#   - Runs PostgreSQL migrations (0001..0016), seed, and MariaDB migration
#   - Builds User Web, Admin Web, Central API, and Analytics API
#   - Bootstraps HTTP Nginx -> Issues Let's Encrypt SSL -> Enables Full HTTPS
#   - Starts & persists PM2 services across reboots
#
# Usage (in Hostinger hPanel -> VPS -> Browser Terminal):
#   curl -fsSL https://raw.githubusercontent.com/Bharu11111/VAISHYUTAMILCALENDAR/main/deploy/hostinger-vps/auto-install-vps.sh | sudo bash -s -- vaishyutamilcalendar.in <your-email>
# ============================================================================
set -euo pipefail

DOMAIN="${1:-}"
EMAIL="${2:-}"
APP_DIR="/var/www/vaishyu-tamil-calendar"
REPO_URL="https://github.com/Bharu11111/VAISHYUTAMILCALENDAR.git"
NGINX_SITE="/etc/nginx/sites-available/vaishyu.conf"
NGINX_LINK="/etc/nginx/sites-enabled/vaishyu.conf"
BACKUP_DIR="/var/backups/vaishyu/$(date +%Y%m%d_%H%M%S)"

if [[ -z "$DOMAIN" || -z "$EMAIL" ]]; then
  echo "Usage: sudo bash auto-install-vps.sh <domain> <admin-email>"
  echo "Example: sudo bash auto-install-vps.sh vaishyutamilcalendar.in admin@vaishyutamilcalendar.in"
  exit 1
fi

if [[ "$EUID" -ne 0 ]]; then
  echo "ERROR: Please run this script with sudo / as root."
  exit 1
fi

echo "==> [1/10] Creating backup & log directories"
mkdir -p "$BACKUP_DIR" /var/log/vaishyu /var/www/certbot
if [[ -f "$NGINX_SITE" ]]; then
  cp "$NGINX_SITE" "$BACKUP_DIR/vaishyu.conf.bak"
fi

echo "==> [2/10] Installing system packages (Node.js 20, PostgreSQL, MariaDB, Python3, Nginx, Certbot)"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq ca-certificates curl gnupg git openssl ufw \
  postgresql postgresql-contrib mariadb-server \
  python3 python3-venv python3-pip \
  nginx certbot python3-certbot-nginx

if ! command -v node >/dev/null 2>&1 || [[ "$(node -v | sed 's/v//' | cut -d. -f1)" -lt 20 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash - >/dev/null
  apt-get install -y -qq nodejs
fi
if ! command -v pm2 >/dev/null 2>&1; then
  npm install -g pm2 --silent
fi

# Safe firewall configuration (never lock out SSH)
ufw allow OpenSSH >/dev/null 2>&1 || true
ufw allow 'Nginx Full' >/dev/null 2>&1 || true

echo "==> [3/10] Enabling PostgreSQL & MariaDB (localhost-only)"
systemctl enable --now postgresql
systemctl enable --now mariadb

echo "==> [4/10] Cloning / updating repository from GitHub"
if [[ ! -d "$APP_DIR/.git" ]]; then
  mkdir -p "$APP_DIR"
  git clone --branch main "$REPO_URL" "$APP_DIR"
else
  git -C "$APP_DIR" fetch origin main
  git -C "$APP_DIR" checkout -- package-lock.json 2>/dev/null || true
  git -C "$APP_DIR" pull --ff-only origin main
fi

echo "==> [5/10] Creating databases & secure .env files (idempotent, never prints secrets)"
API_ENV="$APP_DIR/services/api/.env"
ANALYTICS_ENV="$APP_DIR/services/analytics-api/.env"
ASTRO_ENV="$APP_DIR/services/astrology-engine/.env"

if [[ ! -f "$API_ENV" ]]; then
  PG_PASS="$(openssl rand -hex 20)"
  JOB_TOKEN="$(openssl rand -hex 32)"

  sudo -u postgres psql -v ON_ERROR_STOP=1 <<SQL >/dev/null
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'vaishyu_app') THEN
    CREATE ROLE vaishyu_app LOGIN PASSWORD '${PG_PASS}';
  ELSE
    ALTER ROLE vaishyu_app WITH PASSWORD '${PG_PASS}';
  END IF;
END
\$\$;
SQL
  if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='vaishyu_calendar'" | grep -q 1; then
    sudo -u postgres createdb -O vaishyu_app vaishyu_calendar
  fi

  cat > "$API_ENV" <<EOF
NODE_ENV=production
PORT=8085
HOST=127.0.0.1
LOG_LEVEL=info
DATABASE_URL=postgres://vaishyu_app:${PG_PASS}@127.0.0.1:5432/vaishyu_calendar
PGSSLMODE=disable
AUTH_MODE=firebase
FIREBASE_PROJECT_ID=mithra-tamil-calender
ALLOW_LOCAL_DEV_STAFF_HEADER=false
CORS_ALLOWED_ORIGINS=https://${DOMAIN},https://www.${DOMAIN},https://admin.${DOMAIN},https://localhost,capacitor://localhost
ASTROLOGY_ENGINE_URL=http://127.0.0.1:8090
INTERNAL_JOB_TOKEN=${JOB_TOKEN}
RATE_LIMIT_MAX_PER_MIN=120
AUTH_RATE_LIMIT_MAX_PER_MIN=10
EOF
  chmod 600 "$API_ENV"
fi

if [[ ! -f "$ANALYTICS_ENV" ]]; then
  MYSQL_PASS="$(openssl rand -hex 20)"
  ADMIN_SECRET="$(openssl rand -hex 32)"
  HASH_SALT="$(openssl rand -hex 32)"

  mysql -u root <<SQL >/dev/null
CREATE DATABASE IF NOT EXISTS vaishyu_analytics CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'vaishyu_analytics_app'@'127.0.0.1' IDENTIFIED BY '${MYSQL_PASS}';
ALTER USER 'vaishyu_analytics_app'@'127.0.0.1' IDENTIFIED BY '${MYSQL_PASS}';
GRANT ALL PRIVILEGES ON vaishyu_analytics.* TO 'vaishyu_analytics_app'@'127.0.0.1';
FLUSH PRIVILEGES;
SQL

  cat > "$ANALYTICS_ENV" <<EOF
NODE_ENV=production
ANALYTICS_HOST=127.0.0.1
ANALYTICS_PORT=8086
TRUST_PROXY=true
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_DATABASE=vaishyu_analytics
MYSQL_USER=vaishyu_analytics_app
MYSQL_PASSWORD=${MYSQL_PASS}
MYSQL_POOL_LIMIT=15
CORS_ALLOWED_ORIGINS=https://${DOMAIN},https://www.${DOMAIN},https://admin.${DOMAIN},https://localhost,capacitor://localhost
MAIN_API_URL=http://127.0.0.1:8085
ANALYTICS_ADMIN_API_SECRET=${ADMIN_SECRET}
ALLOW_LOCAL_DEV_STAFF_HEADER=false
ANALYTICS_HASH_SALT=${HASH_SALT}
ENABLE_IN_PROCESS_RETENTION=true
RETENTION_INTERVAL_HOURS=12
SSE_BROADCAST_INTERVAL_MS=10000
EOF
  chmod 600 "$ANALYTICS_ENV"
fi

if [[ ! -f "$ASTRO_ENV" ]]; then
  PG_URL="$(grep '^DATABASE_URL=' "$API_ENV" | cut -d= -f2-)"
  cat > "$ASTRO_ENV" <<EOF
DATABASE_URL=${PG_URL}
EPHEMERIS_DIR=${APP_DIR}/services/astrology-engine/data
EPHEMERIS_FILE=de440s.bsp
EOF
  chmod 600 "$ASTRO_ENV"
fi

echo "==> [6/10] Installing dependencies & building all workspaces"
cd "$APP_DIR"
npm install --no-audit --no-fund --no-package-lock
VITE_API_BASE_URL="https://api.${DOMAIN}" \
VITE_ANALYTICS_API_URL="https://analytics.${DOMAIN}" \
  npm run build:user
VITE_API_BASE_URL="https://api.${DOMAIN}" \
VITE_ANALYTICS_API_URL="https://analytics.${DOMAIN}" \
  npm run build:admin

echo "==> [6b/10] Installing & building Central API (services/api)"
npm --prefix "$APP_DIR/services/api" install --no-audit --no-fund --no-package-lock
npm --prefix "$APP_DIR/services/api" run build

echo "==> [6c/10] Installing & building Analytics API (services/analytics-api)"
npm --prefix "$APP_DIR/services/analytics-api" install --no-audit --no-fund --no-package-lock
npm --prefix "$APP_DIR/services/analytics-api" run build

echo "==> [7/10] Setting up Python Astrology Engine & NASA JPL de440s.bsp"
cd "$APP_DIR/services/astrology-engine"
mkdir -p data
if [[ ! -d .venv ]]; then
  python3 -m venv .venv
fi
.venv/bin/pip install --quiet --upgrade pip
.venv/bin/pip install --quiet -r requirements.txt
if [[ ! -f data/de440s.bsp ]]; then
  curl -fSL "https://ssd.jpl.nasa.gov/ftp/eph/planets/bsp/de440s.bsp" -o data/de440s.bsp || \
  curl -fSL "https://naif.jpl.nasa.gov/pub/naif/generic_kernels/spk/planets/de440s.bsp" -o data/de440s.bsp
fi

echo "==> [8/10] Running PostgreSQL migrations, seed & MariaDB analytics schema"
cd "$APP_DIR"
set -a; source "$API_ENV"; set +a
node database/migrate.mjs
node database/seed.mjs || true
set -a; source "$ANALYTICS_ENV"; set +a
MYSQL_PWD="$MYSQL_PASSWORD" mariadb -h 127.0.0.1 -P "${MYSQL_PORT:-3306}" -u "$MYSQL_USER" "$MYSQL_DATABASE" \
  < "$APP_DIR/services/analytics-api/migrations/0001_enterprise_analytics_mysql.sql"

echo "==> [9/10] Configuring Nginx & issuing Let's Encrypt SSL/HTTPS"
if [[ ! -f "/etc/letsencrypt/live/${DOMAIN}/fullchain.pem" ]]; then
  cat > "$NGINX_SITE" <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name ${DOMAIN} www.${DOMAIN} admin.${DOMAIN} api.${DOMAIN} analytics.${DOMAIN};

    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }

    location / {
        return 200 'Vaishyu Tamil Calendar SSL bootstrap ready';
        add_header Content-Type text/plain;
    }
}
EOF
  ln -sf "$NGINX_SITE" "$NGINX_LINK"
  nginx -t
  systemctl reload nginx

  certbot certonly --webroot -w /var/www/certbot \
    -d "$DOMAIN" -d "www.$DOMAIN" -d "admin.$DOMAIN" -d "api.$DOMAIN" -d "analytics.$DOMAIN" \
    --email "$EMAIL" --agree-tos --no-eff-email --non-interactive
fi

sed "s/{{DOMAIN}}/${DOMAIN}/g" "$APP_DIR/deploy/hostinger-vps/nginx-vaishyu.conf" > "$NGINX_SITE"
ln -sf "$NGINX_SITE" "$NGINX_LINK"
nginx -t
systemctl reload nginx

echo "==> [10/10] Starting PM2 services & verifying live HTTPS endpoints"
pm2 startOrReload "$APP_DIR/deploy/hostinger-vps/ecosystem.full.config.cjs" --env production
pm2 save
pm2 startup systemd -u root --hp /root >/dev/null 2>&1 || true

sleep 3
for url in "https://${DOMAIN}" "https://admin.${DOMAIN}" "https://api.${DOMAIN}/health" "https://analytics.${DOMAIN}/health" "http://127.0.0.1:8090/health"; do
  code=$(curl -s -o /dev/null -w "%{http_code}" "$url" || true)
  echo "  $url -> HTTP $code"
done

echo "==> [10b/10] Running idempotent DE440s Calendar, Cultural & Predictions Backfill"
DOMAIN="$DOMAIN" bash "$APP_DIR/deploy/hostinger-vps/backfill-vps-data.sh" || echo "WARN: Backfill can be re-run manually with: sudo bash $APP_DIR/deploy/hostinger-vps/backfill-vps-data.sh"

echo ""
echo "================================================================="
echo " VAISHYU TAMIL CALENDAR IS LIVE ON https://${DOMAIN} "
echo " Admin Panel: https://admin.${DOMAIN}"
echo " Central API: https://api.${DOMAIN}/health"
echo " Analytics:   https://analytics.${DOMAIN}/health"
echo "================================================================="
