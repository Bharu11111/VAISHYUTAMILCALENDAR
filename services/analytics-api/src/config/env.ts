import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  ANALYTICS_HOST: z.string().default('127.0.0.1'),
  ANALYTICS_PORT: z.coerce.number().int().min(1).max(65535).default(8086),
  TRUST_PROXY: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),

  MYSQL_HOST: z.string().default('127.0.0.1'),
  MYSQL_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
  MYSQL_DATABASE: z.string().min(1).default('vaishyu_analytics'),
  MYSQL_USER: z.string().min(1).default('root'),
  MYSQL_PASSWORD: z.string().default(''),
  MYSQL_POOL_LIMIT: z.coerce.number().int().min(2).max(100).default(15),

  CORS_ALLOWED_ORIGINS: z
    .string()
    .default(
      'http://localhost:5173,http://localhost:5174,http://127.0.0.1:5173,http://127.0.0.1:5174,http://localhost,capacitor://localhost,https://vaishyutamilcalendar.in,https://www.vaishyutamilcalendar.in,https://admin.vaishyutamilcalendar.in'
    ),

  MAIN_API_URL: z.string().default('http://127.0.0.1:8085'),
  ANALYTICS_ADMIN_API_SECRET: z.string().default(''),
  ALLOW_LOCAL_DEV_STAFF_HEADER: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),

  ANALYTICS_HASH_SALT: z.string().default('vaishyu-local-dev-analytics-salt-change-in-prod'),

  ENABLE_IN_PROCESS_RETENTION: z
    .string()
    .optional()
    .transform((v) => v !== 'false' && v !== '0'),
  RETENTION_INTERVAL_HOURS: z.coerce.number().int().min(1).max(168).default(12),
  SSE_BROADCAST_INTERVAL_MS: z.coerce.number().int().min(2000).max(60000).default(10000),
});

export type AnalyticsEnv = z.infer<typeof envSchema>;

export function loadAnalyticsEnv(raw: NodeJS.ProcessEnv = process.env): AnalyticsEnv {
  const parsed = envSchema.parse(raw);
  if (parsed.NODE_ENV === 'production') {
    if (!parsed.MYSQL_PASSWORD) {
      throw new Error('MYSQL_PASSWORD is required in production mode.');
    }
    if (parsed.ANALYTICS_HASH_SALT.includes('local-dev')) {
      throw new Error('ANALYTICS_HASH_SALT must be set to a strong secret in production mode.');
    }
  }
  return parsed;
}
