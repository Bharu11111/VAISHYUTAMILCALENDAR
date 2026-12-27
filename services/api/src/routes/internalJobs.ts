import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DatabaseClient } from '../db/pool.js';
import type { createAuthGuards } from '../middleware/auth.js';
import type { AstrologyEngineClient } from '../services/astrologyEngine.js';
import type { FirebaseService } from '../services/firebase.js';
import type { StorageService } from '../services/gcs.js';
import { runAstrologerSubscriptionExpirySweep } from '../services/astrologerExpiryService.js';
import {
  retryPredictionGenerationJob,
  runPredictionGenerationJob,
} from '../services/predictionOrchestrator.js';
import {
  retryRollingMaintenanceRun,
  runCalendarRollingMaintenanceJob,
  runDailyCurrentWeekJob,
  runMonthlyRollingJob,
  runValidationHealthAuditJob,
  runWeeklyRollingJob,
  runYearlyRollingJob,
} from '../services/rollingScheduler.js';
import { AppError, isoDateSchema, ok, parseOrThrow, todayIstDate } from '../utils/http.js';

function shiftIstDate(baseIso: string, deltaDays: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function registerInternalJobRoutes(
  app: FastifyInstance,
  db: DatabaseClient,
  guards: ReturnType<typeof createAuthGuards>,
  firebase: FirebaseService,
  storage: StorageService,
  engine?: AstrologyEngineClient
) {
  // 1. Automated 7-Day Ephemeral Personalized Daily Astrology Report Cleanup (Cloud Scheduler Hourly)
  app.post(
    '/internal/jobs/cleanup-expired-daily-reports',
    { preHandler: guards.requireInternalJobAuth },
    async () => {
      try {
        const deleted = await db.query<{ gcs_pdf_object_path: string | null }>(
          `DELETE FROM personalized_daily_astrology_reports
           WHERE expires_at <= NOW()
           RETURNING gcs_pdf_object_path`
        );

        for (const row of deleted.rows) {
          if (row.gcs_pdf_object_path) {
            await storage.deleteObject('ephemeral_reports', row.gcs_pdf_object_path).catch(() => {});
          }
        }

        const deletedCount = deleted.rows.length;
        await db.query(
          `INSERT INTO daily_report_cleanup_logs (deleted_row_count, status) VALUES ($1, 'SUCCESS')`,
          [deletedCount]
        );
        return ok({ deletedRowCount: deletedCount });
      } catch (err) {
        await db
          .query(`INSERT INTO daily_report_cleanup_logs (deleted_row_count, status) VALUES (0, 'FAILED')`)
          .catch(() => {});
        throw err;
      }
    }
  );

  // 2. Automated 7-Day Account Deletion Grace-Period Purge (Preserves Statutory Payment Archive)
  app.post(
    '/internal/jobs/purge-due-deleted-accounts',
    { preHandler: guards.requireInternalJobAuth },
    async () => {
      const due = await db.query<{ id: string; user_id: string | null; firebase_uid: string | null }>(
        `SELECT r.id, r.user_id, u.firebase_uid
         FROM user_account_deletion_requests r
         LEFT JOIN users u ON u.id = r.user_id
         WHERE r.status = 'GRACE_PERIOD' AND r.scheduled_purge_at <= NOW()
         LIMIT 100`
      );

      let purgedCount = 0;
      for (const row of due.rows) {
        await db.withTransaction(async (tx) => {
          await tx.query(
            `UPDATE user_account_deletion_requests SET status = 'COMPLETED', completed_at = NOW() WHERE id = $1`,
            [row.id]
          );
          if (row.user_id) {
            await tx.query(`DELETE FROM users WHERE id = $1`, [row.user_id]);
          }
        });
        if (row.firebase_uid) {
          await firebase.deleteUser(row.firebase_uid).catch(() => {});
        }
        purgedCount += 1;
      }

      return ok({ purgedAccounts: purgedCount });
    }
  );

  // 3. Expire Stale Anonymous Visitor Presence Sessions (> 90s since last heartbeat)
  app.post(
    '/internal/jobs/expire-analytics-sessions',
    { preHandler: guards.requireInternalJobAuth },
    async () => {
      const res = await db.query(
        `UPDATE analytics_active_sessions
         SET is_online = FALSE
         WHERE is_online = TRUE AND last_heartbeat_at < NOW() - INTERVAL '90 seconds'`
      );
      return ok({ expiredSessions: res.rowCount ?? 0 });
    }
  );

  // 4. Automated Daily Rasi (12) & Nakshatra (27) Prediction Generation (Cloud Scheduler IST)
  app.post(
    '/internal/jobs/generate-predictions/daily',
    { preHandler: guards.requireInternalJobAuth },
    async (req) => {
      if (!engine) throw new AppError(503, 'ASTROLOGY_ENGINE_UNAVAILABLE', 'Astrology engine client not configured');
      const body = parseOrThrow(
        z.object({
          targetDate: isoDateSchema.optional(),
          ayanamsaType: z.enum(['LAHIRI_CHITRAPAKSHA', 'TRUE_CHITRA', 'KP', 'RAMAN']).default('LAHIRI_CHITRAPAKSHA'),
          autoPublish: z.boolean().default(true),
        }),
        req.body ?? {}
      );
      // Default to tomorrow IST so scheduled jobs generate in advance
      const targetDate = body.targetDate ?? shiftIstDate(todayIstDate(), 1);
      const result = await runPredictionGenerationJob(db, engine, {
        period: 'daily',
        targetDate,
        ayanamsaType: body.ayanamsaType,
        autoPublish: body.autoPublish,
        triggerSource: 'SCHEDULER',
      });
      return ok(result);
    }
  );

  // 5. Automated Weekly (Mon–Sun IST) Rasi & Nakshatra Prediction Generation
  app.post(
    '/internal/jobs/generate-predictions/weekly',
    { preHandler: guards.requireInternalJobAuth },
    async (req) => {
      if (!engine) throw new AppError(503, 'ASTROLOGY_ENGINE_UNAVAILABLE', 'Astrology engine client not configured');
      const body = parseOrThrow(
        z.object({
          targetDate: isoDateSchema.optional(),
          ayanamsaType: z.enum(['LAHIRI_CHITRAPAKSHA', 'TRUE_CHITRA', 'KP', 'RAMAN']).default('LAHIRI_CHITRAPAKSHA'),
          autoPublish: z.boolean().default(true),
        }),
        req.body ?? {}
      );
      const targetDate = body.targetDate ?? shiftIstDate(todayIstDate(), 7);
      const result = await runPredictionGenerationJob(db, engine, {
        period: 'weekly',
        targetDate,
        ayanamsaType: body.ayanamsaType,
        autoPublish: body.autoPublish,
        triggerSource: 'SCHEDULER',
      });
      return ok(result);
    }
  );

  // 6. Automated Monthly (English + Tamil Solar Month) Rasi & Nakshatra Prediction Generation
  app.post(
    '/internal/jobs/generate-predictions/monthly',
    { preHandler: guards.requireInternalJobAuth },
    async (req) => {
      if (!engine) throw new AppError(503, 'ASTROLOGY_ENGINE_UNAVAILABLE', 'Astrology engine client not configured');
      const today = todayIstDate();
      const [curY, curM] = today.split('-').map(Number);
      const nextY = curM === 12 ? curY + 1 : curY;
      const nextM = curM === 12 ? 1 : curM + 1;
      const body = parseOrThrow(
        z.object({
          year: z.coerce.number().int().min(2020).max(2149).default(nextY),
          month: z.coerce.number().int().min(1).max(12).default(nextM),
          ayanamsaType: z.enum(['LAHIRI_CHITRAPAKSHA', 'TRUE_CHITRA', 'KP', 'RAMAN']).default('LAHIRI_CHITRAPAKSHA'),
          autoPublish: z.boolean().default(true),
        }),
        req.body ?? {}
      );
      const result = await runPredictionGenerationJob(db, engine, {
        period: 'monthly',
        year: body.year,
        month: body.month,
        ayanamsaType: body.ayanamsaType,
        autoPublish: body.autoPublish,
        triggerSource: 'SCHEDULER',
      });
      return ok(result);
    }
  );

  // 7. Automated Yearly (English Year & Tamil Solar Year) Rasi & Nakshatra Prediction Generation
  app.post(
    '/internal/jobs/generate-predictions/yearly',
    { preHandler: guards.requireInternalJobAuth },
    async (req) => {
      if (!engine) throw new AppError(503, 'ASTROLOGY_ENGINE_UNAVAILABLE', 'Astrology engine client not configured');
      const curY = Number(todayIstDate().slice(0, 4));
      const body = parseOrThrow(
        z.object({
          year: z.coerce.number().int().min(2020).max(2149).default(curY + 1),
          calendarSystem: z.enum(['ENGLISH', 'TAMIL']).default('ENGLISH'),
          ayanamsaType: z.enum(['LAHIRI_CHITRAPAKSHA', 'TRUE_CHITRA', 'KP', 'RAMAN']).default('LAHIRI_CHITRAPAKSHA'),
          autoPublish: z.boolean().default(true),
        }),
        req.body ?? {}
      );
      const result = await runPredictionGenerationJob(db, engine, {
        period: 'yearly',
        year: body.year,
        calendarSystem: body.calendarSystem,
        ayanamsaType: body.ayanamsaType,
        autoPublish: body.autoPublish,
        triggerSource: 'SCHEDULER',
      });
      return ok(result);
    }
  );

  // 8. Retry Failed Automated Prediction Generation Job
  app.post(
    '/internal/jobs/generate-predictions/retry/:jobId',
    { preHandler: guards.requireInternalJobAuth },
    async (req) => {
      if (!engine) throw new AppError(503, 'ASTROLOGY_ENGINE_UNAVAILABLE', 'Astrology engine client not configured');
      const { jobId } = parseOrThrow(z.object({ jobId: z.string().uuid() }), req.params);
      const result = await retryPredictionGenerationJob(db, engine, jobId, null);
      return ok(result);
    }
  );

  // ── ROLLING 10-YEAR LIFETIME SYSTEM — 6 ADVISORY-LOCKED SCHEDULER JOBS ───

  const rollingJobBodySchema = z.object({
    referenceDateIst: isoDateSchema.optional(),
    ayanamsaType: z.enum(['LAHIRI_CHITRAPAKSHA', 'TRUE_CHITRA', 'KP', 'RAMAN']).default('LAHIRI_CHITRAPAKSHA'),
    autoPublish: z.boolean().default(true),
    forceRegenerate: z.boolean().default(false),
    maxItems: z.coerce.number().int().min(1).max(600).optional(),
    onlyYears: z.array(z.coerce.number().int().min(2020).max(2149)).max(30).optional(),
  });

  // Job 1: Daily Prediction Maintenance (Exact current Mon–Sun 7 days ONLY; never pre-generates future weeks)
  app.post(
    '/internal/jobs/rolling/daily-predictions',
    { preHandler: guards.requireInternalJobAuth },
    async (req) => {
      if (!engine) throw new AppError(503, 'ASTROLOGY_ENGINE_UNAVAILABLE', 'Astrology engine client not configured');
      const body = parseOrThrow(rollingJobBodySchema, req.body ?? {});
      const result = await runDailyCurrentWeekJob(db, engine, { ...body, triggerSource: 'SCHEDULER' });
      return ok(result);
    }
  );

  // Job 2: Weekly Prediction Maintenance (Full Rolling 10-Year Window)
  app.post(
    '/internal/jobs/rolling/weekly-predictions',
    { preHandler: guards.requireInternalJobAuth },
    async (req) => {
      if (!engine) throw new AppError(503, 'ASTROLOGY_ENGINE_UNAVAILABLE', 'Astrology engine client not configured');
      const body = parseOrThrow(rollingJobBodySchema, req.body ?? {});
      const result = await runWeeklyRollingJob(db, engine, { ...body, triggerSource: 'SCHEDULER' });
      return ok(result);
    }
  );

  // Job 3: Monthly Prediction Maintenance (Full Rolling 10-Year Window)
  app.post(
    '/internal/jobs/rolling/monthly-predictions',
    { preHandler: guards.requireInternalJobAuth },
    async (req) => {
      if (!engine) throw new AppError(503, 'ASTROLOGY_ENGINE_UNAVAILABLE', 'Astrology engine client not configured');
      const body = parseOrThrow(rollingJobBodySchema, req.body ?? {});
      const result = await runMonthlyRollingJob(db, engine, { ...body, triggerSource: 'SCHEDULER' });
      return ok(result);
    }
  );

  // Job 4: Yearly Prediction Maintenance (Full Rolling 10-Year Window — English & Tamil Years)
  app.post(
    '/internal/jobs/rolling/yearly-predictions',
    { preHandler: guards.requireInternalJobAuth },
    async (req) => {
      if (!engine) throw new AppError(503, 'ASTROLOGY_ENGINE_UNAVAILABLE', 'Astrology engine client not configured');
      const body = parseOrThrow(rollingJobBodySchema, req.body ?? {});
      const result = await runYearlyRollingJob(db, engine, { ...body, triggerSource: 'SCHEDULER' });
      return ok(result);
    }
  );

  // Job 5: Calendar Rolling 10-Year Maintenance (Generates & validates missing future years; preserves history)
  app.post(
    '/internal/jobs/rolling/calendar-maintenance',
    { preHandler: guards.requireInternalJobAuth },
    async (req) => {
      if (!engine) throw new AppError(503, 'ASTROLOGY_ENGINE_UNAVAILABLE', 'Astrology engine client not configured');
      const body = parseOrThrow(rollingJobBodySchema, req.body ?? {});
      const result = await runCalendarRollingMaintenanceJob(db, engine, { ...body, triggerSource: 'SCHEDULER' });
      return ok(result);
    }
  );

  // Job 6: Automated Validation & Health Audit
  app.post(
    '/internal/jobs/rolling/validation-audit',
    { preHandler: guards.requireInternalJobAuth },
    async (req) => {
      const body = parseOrThrow(
        z.object({ referenceDateIst: isoDateSchema.optional() }),
        req.body ?? {}
      );
      const result = await runValidationHealthAuditJob(db, engine, {
        referenceDateIst: body.referenceDateIst,
        triggerSource: 'SCHEDULER',
      });
      return ok(result);
    }
  );

  // Retry Failed Rolling Maintenance Run
  app.post(
    '/internal/jobs/rolling/retry/:runId',
    { preHandler: guards.requireInternalJobAuth },
    async (req) => {
      if (!engine) throw new AppError(503, 'ASTROLOGY_ENGINE_UNAVAILABLE', 'Astrology engine client not configured');
      const { runId } = parseOrThrow(z.object({ runId: z.string().uuid() }), req.params);
      const result = await retryRollingMaintenanceRun(db, engine, runId, null);
      return ok(result);
    }
  );

  // Job 7: Automated Astrologer Subscription & Paid Placement Expiry Sweep (Cloud Scheduler every 15m/hourly)
  app.post(
    '/internal/jobs/expire-astrologer-subscriptions',
    { preHandler: guards.requireInternalJobAuth },
    async () => {
      const result = await runAstrologerSubscriptionExpirySweep(db, 'INTERNAL_JOB', null);
      return ok(result);
    }
  );
}
