module.exports = {
  apps: [
    {
      name: 'vaishyu-analytics-api',
      cwd: '/var/www/vaishyu-tamil-calendar/services/analytics-api',
      script: 'dist/index.js',
      instances: 1, // Single instance preserves in-process SSE broadcaster fan-out cleanly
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
        TRUST_PROXY: 'true',
      },
      out_file: '/var/log/vaishyu-analytics/out.log',
      error_file: '/var/log/vaishyu-analytics/error.log',
      merge_logs: true,
      time: true,
    },
  ],
};
