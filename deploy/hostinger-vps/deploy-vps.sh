#!/usr/bin/env bash
# ============================================================================
# Vaishyu Tamil Calendar — Idempotent Hostinger VPS Production Deploy Script
# Usage: sudo bash deploy-vps.sh <domain> <admin-email>
# Example: sudo bash deploy-vps.sh vaishutamilcalendar.in admin@vaishutamilcalendar.in
#
# Safety guarantees:
#   - Backs up existing /etc/nginx/sites-available/vaishyu.conf before changes
#   - Never overwrites unrelated Nginx sites or databases
#   - Verifies required .env files exist before starting PM2 services
#   - Uses HTTP-only ACME bootstrap config for first-time Certbot SSL issuance
#   - Fails loudly if any workspace build fails (zero masked errors)
# ============================================================================
set -euo pipefail

DOMAIN="${1:-vaishutamilcalendar.in}"
EMAIL="${2:-}"
APP_DIR="/var/www/vaishyu-tamil-calendar"
REPO_URL="https://github.com/Bharu11111/VAISHYUTAMILCALENDAR.git"
BACKUP_DIR="/var/backups/vaishyu/$(date +%Y%m%d_%H%M%S)"
NGINX_SITE="/etc/nginx/sites-available/vaishyu.conf"
NGINX_LINK="/etc/nginx/sites-enabled/vaishyu.conf"

if [[ -z "$EMAIL" ]]; then
  echo "Usage: sudo bash deploy-vps.sh <domain> <admin-email>"
  echo "Example: sudo bash deploy-vps.sh vaishutamilcalendar.in admin@vaishutamilcalendar.in"
  exit 1
fi

echo "==> [1/8] Creating backup directory: $BACKUP_DIR"
mkdir -p "$BACKUP_DIR" /var/log/vaishyu /var/www/certbot
if [[ -f "$NGINX_SITE" ]]; then
  cp "$NGINX_SITE" "$BACKUP_DIR/vaishyu.conf.bak"
fi

echo "==> [2/8] Cloning / updating GitHub repo ($REPO_URL)"
if [[ ! -d "$APP_DIR/.git" ]]; then
  mkdir -p "$APP_DIR"
  git clone --branch main "$REPO_URL" "$APP_DIR"
else
  git -C "$APP_DIR" pull --ff-only origin main
fi

echo "==> [3/8] Verifying required production .env files"
MISSING_ENV=0
for env_file in \
  "$APP_DIR/services/api/.env" \
  "$APP_DIR/services/analytics-api/.env" \
  "$APP_DIR/services/astrology-engine/.env"; do
  if [[ ! -f "$env_file" ]]; then
    echo "ERROR: Missing required env file: $env_file"
    MISSING_ENV=1
  fi
done
if [[ "$MISSING_ENV" -eq 1 ]]; then
  echo "Create the missing .env files from their .env.example templates and re-run."
  exit 1
fi

echo "==> [4/8] Building Node workspaces (User Web, Admin Web, Central API, Analytics API)"
cd "$APP_DIR"
npm ci --no-audit --no-fund

VITE_API_BASE_URL="https://api.${DOMAIN}" \
VITE_ANALYTICS_API_URL="https://analytics.${DOMAIN}" \
  npm run build:user

VITE_API_BASE_URL="https://api.${DOMAIN}" \
VITE_ANALYTICS_API_URL="https://analytics.${DOMAIN}" \
  npm run build:admin

npm --workspace=@vaishyu/api run build
npm --workspace=@vaishyu/analytics-api run build

echo "==> [5/8] Ensuring Python Astrology Engine venv"
cd "$APP_DIR/services/astrology-engine"
if [[ ! -d .venv ]]; then
  python3 -m venv .venv
fi
.venv/bin/pip install --quiet --upgrade pip
.venv/bin/pip install --quiet -r requirements.txt

echo "==> [6/8] Configuring Nginx & Let's Encrypt SSL for ${DOMAIN}"
if [[ ! -f "/etc/letsencrypt/live/${DOMAIN}/fullchain.pem" ]]; then
  # Bootstrap HTTP-only ACME config first so Nginx can validate cleanly before cert exists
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

echo "==> [7/8] Starting / Reloading PM2 backend services"
pm2 startOrReload "$APP_DIR/deploy/hostinger-vps/ecosystem.full.config.cjs" --env production
pm2 save

echo "==> [8/8] Live endpoint smoke check"
for url in "https://${DOMAIN}" "https://admin.${DOMAIN}" "https://api.${DOMAIN}/health" "https://analytics.${DOMAIN}/health"; do
  code=$(curl -s -o /dev/null -w "%{http_code}" "$url" || true)
  echo "  $url -> HTTP $code"
done

echo "==> Deployment complete!"
