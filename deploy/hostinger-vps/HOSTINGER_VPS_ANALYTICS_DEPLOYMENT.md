# Vaishyu Tamil Calendar — Hostinger VPS Deployment Guide (Enterprise Analytics)

This guide deploys the self-hosted **Enterprise Analytics Platform** (Node.js + TypeScript + Fastify + MySQL 8 / MariaDB + SSE) on a **Hostinger Ubuntu 22.04 / 24.04 VPS**, completely independent of Supabase and Firebase Analytics.

---

## 1. VPS System Prerequisites
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git nginx certbot python3-certbot-nginx mysql-server ufw

# Install Node.js 22 LTS + PM2
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2
```

### Firewall Hardening (NEVER Expose MySQL Publicly)
```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw deny 3306/tcp
sudo ufw deny 8086/tcp
sudo ufw enable
```

---

## 2. MySQL 8 / MariaDB Localhost-Only Setup
1. Verify `/etc/mysql/mysql.conf.d/mysqld.cnf` (or `/etc/mysql/mariadb.conf.d/50-server.cnf`) contains:
   ```ini
   bind-address = 127.0.0.1
   default-time-zone = '+00:00'
   ```
2. Restart MySQL and create the dedicated least-privilege database user:
   ```bash
   sudo systemctl restart mysql
   sudo mysql <<'SQL'
   CREATE DATABASE IF NOT EXISTS vaishyu_analytics CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER IF NOT EXISTS 'vaishyu_analytics_app'@'127.0.0.1' IDENTIFIED BY 'REPLACE_WITH_STRONG_PASSWORD';
   GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES ON vaishyu_analytics.* TO 'vaishyu_analytics_app'@'127.0.0.1';
   FLUSH PRIVILEGES;
   SQL
   ```

---

## 3. Application Setup, Environment & Migrations
```bash
cd /var/www/vaishyu-tamil-calendar/services/analytics-api
cp .env.example .env
chmod 600 .env
nano .env
```
Fill in:
- `NODE_ENV=production`
- `ANALYTICS_HOST=127.0.0.1`
- `ANALYTICS_PORT=8086`
- `MYSQL_HOST=127.0.0.1`
- `MYSQL_USER=vaishyu_analytics_app`
- `MYSQL_PASSWORD=<strong-password>`
- `ANALYTICS_HASH_SALT=<openssl rand -hex 32>`
- `ANALYTICS_ADMIN_API_SECRET=<openssl rand -hex 32>`
- `ALLOW_LOCAL_DEV_STAFF_HEADER=false`

Install dependencies, build TypeScript, and run MySQL migrations:
```bash
npm ci
npm run build
set -a && source .env && set +a
npm run migrate:prod
```

---

## 4. PM2 Process Startup & Boot Persistence
```bash
sudo mkdir -p /var/log/vaishyu-analytics
sudo chown -R $USER:$USER /var/log/vaishyu-analytics

cd /var/www/vaishyu-tamil-calendar
pm2 start deploy/hostinger-vps/ecosystem.config.cjs --env production
pm2 save
pm2 startup systemd
```

Verify local health:
```bash
curl -s http://127.0.0.1:8086/health
```

---

## 5. Nginx Reverse Proxy & Let's Encrypt SSL
1. Add DNS `A` record in Hostinger DNS:
   - `analytics.vaishyutamilcalendar.in` → `<VPS_PUBLIC_IPV4>`
2. Install Nginx config & obtain SSL certificate:
   ```bash
   sudo cp /var/www/vaishyu-tamil-calendar/deploy/hostinger-vps/nginx-analytics.conf /etc/nginx/sites-available/vaishyu-analytics
   sudo ln -sf /etc/nginx/sites-available/vaishyu-analytics /etc/nginx/sites-enabled/vaishyu-analytics
   sudo nginx -t && sudo systemctl reload nginx

   sudo certbot --nginx -d analytics.vaishyutamilcalendar.in --redirect --agree-tos -m admin@vaishyutamilcalendar.in
   ```

---

## 6. Automated Daily Backups, Retention Cron & Health Monitoring
Add to root/deploy user crontab (`crontab -e`):
```cron
# Daily gzipped MySQL backup at 02:30 IST (21:00 UTC)
0 21 * * * set -a && . /var/www/vaishyu-tamil-calendar/services/analytics-api/.env && set +a && /var/www/vaishyu-tamil-calendar/deploy/hostinger-vps/scripts/backup-analytics-mysql.sh >> /var/log/vaishyu-analytics/backup.log 2>&1

# Daily raw-event retention cleanup at 03:00 IST (21:30 UTC)
30 21 * * * set -a && . /var/www/vaishyu-tamil-calendar/services/analytics-api/.env && set +a && node /var/www/vaishyu-tamil-calendar/services/analytics-api/dist/scripts/runRetention.js >> /var/log/vaishyu-analytics/retention.log 2>&1

# 5-minute health monitor
*/5 * * * * curl -fsS http://127.0.0.1:8086/health > /dev/null || pm2 restart vaishyu-analytics-api
```

### Restore From Backup
```bash
set -a && source /var/www/vaishyu-tamil-calendar/services/analytics-api/.env && set +a
bash /var/www/vaishyu-tamil-calendar/deploy/hostinger-vps/scripts/restore-analytics-mysql.sh /var/backups/vaishyu-analytics/vaishyu_analytics_YYYYMMDD_HHMMSS.sql.gz
```
