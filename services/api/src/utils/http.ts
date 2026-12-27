import { z } from 'zod';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function ok<T>(data: T, meta?: Record<string, unknown>) {
  return meta ? { ok: true as const, data, meta } : { ok: true as const, data };
}

export function parseOrThrow<T extends z.ZodTypeAny>(schema: T, input: unknown): z.infer<T> {
  const res = schema.safeParse(input);
  if (!res.success) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid request input', res.error.flatten());
  }
  return res.data;
}

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD date in Asia/Kolkata (IST)');

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export function toPaginationMeta(page: number, limit: number, total: number) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

/**
 * Returns current date in Asia/Kolkata (IST, UTC+05:30) as YYYY-MM-DD.
 */
export function todayIstDate(nowMs = Date.now()): string {
  const ist = new Date(nowMs + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

/**
 * Resolves Admin Global Date Filter presets into inclusive [fromDateIst, toDateIst] bounds in IST.
 */
export function resolveIstDateRange(
  preset: string | undefined,
  customFrom?: string,
  customTo?: string
): { fromDateIst: string; toDateIst: string } {
  const today = todayIstDate();
  const [y, m, d] = today.split('-').map(Number);

  const fmt = (dt: Date) => dt.toISOString().slice(0, 10);
  const utcToday = new Date(Date.UTC(y, m - 1, d));

  switch (preset) {
    case 'today':
      return { fromDateIst: today, toDateIst: today };
    case 'yesterday': {
      const yest = new Date(utcToday.getTime() - 86_400_000);
      const s = fmt(yest);
      return { fromDateIst: s, toDateIst: s };
    }
    case 'last_7_days': {
      const start = new Date(utcToday.getTime() - 6 * 86_400_000);
      return { fromDateIst: fmt(start), toDateIst: today };
    }
    case 'this_month':
      return { fromDateIst: fmt(new Date(Date.UTC(y, m - 1, 1))), toDateIst: today };
    case 'last_month': {
      const firstPrev = new Date(Date.UTC(y, m - 2, 1));
      const lastPrev = new Date(Date.UTC(y, m - 1, 0));
      return { fromDateIst: fmt(firstPrev), toDateIst: fmt(lastPrev) };
    }
    case 'this_year':
      return { fromDateIst: `${y}-01-01`, toDateIst: today };
    case 'custom': {
      if (customFrom && customTo && /^\d{4}-\d{2}-\d{2}$/.test(customFrom) && /^\d{4}-\d{2}-\d{2}$/.test(customTo)) {
        if (customTo < customFrom) {
          throw new AppError(400, 'INVALID_DATE_RANGE', 'to date cannot precede from date');
        }
        return { fromDateIst: customFrom, toDateIst: customTo };
      }
      throw new AppError(400, 'INVALID_DATE_RANGE', 'Custom date range requires valid from and to (YYYY-MM-DD)');
    }
    default:
      return { fromDateIst: fmt(new Date(Date.UTC(y, m - 1, 1))), toDateIst: today };
  }
}
