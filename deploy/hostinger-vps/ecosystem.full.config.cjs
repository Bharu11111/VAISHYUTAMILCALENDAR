// ============================================================================
// Vaishyu Tamil Calendar — Full Stack Hostinger VPS PM2 Ecosystem Config
// Manages: Central API (8085), Analytics API (8086), Astrology Engine (8090)
// Loads per-service .env files natively via Node fs (PM2 ignores env_file).
// Never put plaintext secrets in this file.
// ============================================================================
const fs = require('node:fs');

function loadEnvFile(filePath) {
  const vars = {};
  if (!fs.existsSync(filePath)) return vars;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    vars[key] = val;
  }
  return vars;
}

const APP_ROOT = '/var/www/vaishyu-tamil-calendar';
const apiEnv = loadEnvFile(`${APP_ROOT}/services/api/.env`);
const analyticsEnv = loadEnvFile(`${APP_ROOT}/services/analytics-api/.env`);
const astroEnv = loadEnvFile(`${APP_ROOT}/services/astrology-engine/.env`);

module.exports = {
  apps: [
    {
      name: 'vaishyu-api',
      cwd: `${APP_ROOT}/services/api`,
      script: 'dist/index.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '768M',
      kill_timeout: 8000,
      env: {
        ...apiEnv,
        NODE_ENV: 'production',
        HOST: '127.0.0.1',
        PORT: '8085',
        ASTROLOGY_ENGINE_URL: 'http://127.0.0.1:8090',
        ENABLE_LOCAL_SCHEDULER: 'true',
        TRUST_PROXY: 'true',
      },
      env_production: {
        ...apiEnv,
        NODE_ENV: 'production',
        HOST: '127.0.0.1',
        PORT: '8085',
        ASTROLOGY_ENGINE_URL: 'http://127.0.0.1:8090',
        ENABLE_LOCAL_SCHEDULER: 'true',
        TRUST_PROXY: 'true',
      },
      out_file: '/var/log/vaishyu/api-out.log',
      error_file: '/var/log/vaishyu/api-error.log',
      merge_logs: true,
      time: true,
    },
    {
      name: 'vaishyu-analytics-api',
      cwd: `${APP_ROOT}/services/analytics-api`,
      script: 'dist/index.js',
      instances: 1, // Preserves in-process SSE broadcaster fan-out
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      kill_timeout: 8000,
      env: {
        ...analyticsEnv,
        NODE_ENV: 'production',
        ANALYTICS_HOST: '127.0.0.1',
        ANALYTICS_PORT: '8086',
        MAIN_API_URL: 'http://127.0.0.1:8085',
        TRUST_PROXY: 'true',
      },
      env_production: {
        ...analyticsEnv,
        NODE_ENV: 'production',
        ANALYTICS_HOST: '127.0.0.1',
        ANALYTICS_PORT: '8086',
        MAIN_API_URL: 'http://127.0.0.1:8085',
        TRUST_PROXY: 'true',
      },
      out_file: '/var/log/vaishyu/analytics-out.log',
      error_file: '/var/log/vaishyu/analytics-error.log',
      merge_logs: true,
      time: true,
    },
    {
      name: 'vaishyu-astrology-engine',
      cwd: `${APP_ROOT}/services/astrology-engine`,
      script: `${APP_ROOT}/services/astrology-engine/.venv/bin/uvicorn`,
      args: 'app.main:app --host 127.0.0.1 --port 8090 --workers 1',
      interpreter: 'none',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        ...astroEnv,
      },
      env_production: {
        ...astroEnv,
      },
      out_file: '/var/log/vaishyu/astrology-out.log',
      error_file: '/var/log/vaishyu/astrology-error.log',
      merge_logs: true,
      time: true,
    },
  ],
};
