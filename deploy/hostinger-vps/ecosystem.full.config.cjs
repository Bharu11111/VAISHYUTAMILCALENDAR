// ============================================================================
// Vaishyu Tamil Calendar — Full Stack Hostinger VPS PM2 Ecosystem Config
// Manages: Central API (8085), Analytics API (8086), Astrology Engine (8090)
// Never put plaintext secrets in this file — use per-service .env files on VPS.
// ============================================================================
module.exports = {
  apps: [
    {
      name: 'vaishyu-api',
      cwd: '/var/www/vaishyu-tamil-calendar/services/api',
      script: 'dist/index.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '768M',
      kill_timeout: 8000,
      env_file: '/var/www/vaishyu-tamil-calendar/services/api/.env',
      env_production: {
        NODE_ENV: 'production',
        HOST: '127.0.0.1',
        PORT: '8085',
        ASTROLOGY_ENGINE_URL: 'http://127.0.0.1:8090',
        TRUST_PROXY: 'true',
      },
      out_file: '/var/log/vaishyu/api-out.log',
      error_file: '/var/log/vaishyu/api-error.log',
      merge_logs: true,
      time: true,
    },
    {
      name: 'vaishyu-analytics-api',
      cwd: '/var/www/vaishyu-tamil-calendar/services/analytics-api',
      script: 'dist/index.js',
      instances: 1, // Preserves in-process SSE broadcaster fan-out
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      kill_timeout: 8000,
      env_file: '/var/www/vaishyu-tamil-calendar/services/analytics-api/.env',
      env_production: {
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
      cwd: '/var/www/vaishyu-tamil-calendar/services/astrology-engine',
      script: '/var/www/vaishyu-tamil-calendar/services/astrology-engine/.venv/bin/uvicorn',
      args: 'app.main:app --host 127.0.0.1 --port 8090 --workers 1',
      interpreter: 'none',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env_file: '/var/www/vaishyu-tamil-calendar/services/astrology-engine/.env',
      out_file: '/var/log/vaishyu/astrology-out.log',
      error_file: '/var/log/vaishyu/astrology-error.log',
      merge_logs: true,
      time: true,
    },
  ],
};
