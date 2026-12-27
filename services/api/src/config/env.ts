import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8085),
  HOST: z.string().default('0.0.0.0'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),

  // PostgreSQL 16 (Cloud SQL Auth Proxy Unix socket or direct DATABASE_URL)
  DATABASE_URL: z.string().optional().default(''),
  CLOUD_SQL_CONNECTION_NAME: z.string().optional().default(''),
  DB_USER: z.string().optional().default(''),
  DB_PASSWORD: z.string().optional().default(''),
  DB_NAME: z.string().optional().default('vaishyu_calendar'),
  PG_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
  PG_STATEMENT_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(10000),
  PGSSLMODE: z.enum(['disable', 'require', 'verify-full']).default('disable'),

  // Firebase Auth & FCM ONLY (local dev staff preview header strictly forbidden in production)
  AUTH_MODE: z.enum(['firebase', 'test-mock']).default('firebase'),
  FIREBASE_PROJECT_ID: z.string().min(1).default('mithra-tamil-calender'),
  ALLOW_LOCAL_DEV_STAFF_HEADER: z
    .preprocess((v) => v === true || v === 'true' || v === '1', z.boolean())
    .default(false),

  // Strict CORS allowlist (http://localhost allowed only in non-production for local Capacitor LAN testing)
  CORS_ALLOWED_ORIGINS: z
    .string()
    .default(
      'https://vaishyutamilcalendar.in,https://www.vaishyutamilcalendar.in,https://admin.vaishyutamilcalendar.in,https://localhost,http://localhost,capacitor://localhost,http://localhost:5173,http://localhost:5174'
    ),

  // Google Cloud Storage Buckets (asia-south1)
  GCS_PUBLIC_MEDIA_BUCKET: z.string().default('vaishyu-public-media'),
  GCS_PRIVATE_DOCS_BUCKET: z.string().default('vaishyu-private-docs'),
  GCS_EPHEMERAL_REPORTS_BUCKET: z.string().default('vaishyu-ephemeral-reports'),

  // Internal services & jobs
  ASTROLOGY_ENGINE_URL: z.string().default('http://127.0.0.1:8090'),
  INTERNAL_JOB_TOKEN: z.string().default(''),

  // Rate limits & payments
  RATE_LIMIT_MAX_PER_MIN: z.coerce.number().int().min(10).max(5000).default(120),
  AUTH_RATE_LIMIT_MAX_PER_MIN: z.coerce.number().int().min(3).max(200).default(10),
  RAZORPAY_WEBHOOK_SECRET: z.string().default(''),
});

export type AppEnv = z.infer<typeof envSchema>;

export function loadEnv(source: Record<string, string | undefined> = process.env): AppEnv {
  const parsed = envSchema.parse(source);

  if (parsed.NODE_ENV === 'production') {
    if (parsed.AUTH_MODE !== 'firebase') {
      throw new Error('SECURITY FATAL: AUTH_MODE must be "firebase" in production.');
    }
    if (parsed.ALLOW_LOCAL_DEV_STAFF_HEADER) {
      throw new Error('SECURITY FATAL: ALLOW_LOCAL_DEV_STAFF_HEADER must NEVER be enabled in production.');
    }
    if (!parsed.DATABASE_URL && !parsed.CLOUD_SQL_CONNECTION_NAME) {
      throw new Error('CONFIG FATAL: Either DATABASE_URL or CLOUD_SQL_CONNECTION_NAME must be set in production.');
    }
    if (!parsed.INTERNAL_JOB_TOKEN || parsed.INTERNAL_JOB_TOKEN.length < 24) {
      throw new Error('SECURITY FATAL: INTERNAL_JOB_TOKEN (>= 24 chars) is required in production.');
    }
  }

  return parsed;
}

export function parseAllowedOrigins(env: AppEnv): Set<string> {
  const list = env.CORS_ALLOWED_ORIGINS.split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (env.NODE_ENV === 'production') {
    return new Set(list.filter((o) => !o.startsWith('http://localhost')));
  }
  return new Set(list);
}
