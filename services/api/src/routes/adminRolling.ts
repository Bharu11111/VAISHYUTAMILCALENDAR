import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DatabaseClient } from '../db/pool.js';
import { type createAuthGuards, writeAdminAuditLog } from '../middleware/auth.js';
import type { AstrologyEngineClient } from '../services/astrologyEngine.js';
import {
  getRollingMonitoringStatus,
  retryRollingMaintenanceRun,
  runRollingJobByType,
  type RollingJobType,
} from '../services/rollingScheduler.js';
import { AppError, isoDateSchema, ok, parseOrThrow } from '../utils/http.js';

const ROLLING_JOB_TYPES = [
  'DAILY_PREDICTION',
  'WEEKLY_PREDICTION',
  'MONTHLY_PREDICTION',
  'YEARLY_PREDICTION',
  'CALENDAR_MAINTENANCE',
  'VALIDATION_AUDIT',
] as const;

export function registerAdminRollingRoutes(
  app: FastifyInstance,
  db: DatabaseClient,
  guards: ReturnType<typeof createAuthGuards>,
  engine?: AstrologyEngineClient
) {
  // 1. Admin Rolling 10-Year & Prediction Monitoring Status Dashboard
  app.get(
    '/api/v1/admin/rolling/status',
    { preHandler: guards.requireStaffPermission('calendar', 'view') },
    async (req) => {
      const q = parseOrThrow(
        z.object({ referenceDateIst: isoDateSchema.optional() }),
        req.query
      );
      const status = await getRollingMonitoringStatus(db, engine, q.referenceDateIst);
      return ok(status);
    }
  );

  // 2. Manual Admin Trigger for Any of the 6 Rolling Maintenance Jobs
  app.post(
    '/api/v1/admin/rolling/run/:jobType',
    { preHandler: guards.requireStaffPermission('calendar', 'publish') },
    async (req) => {
      if (!engine) {
        throw new AppError(503, 'ASTROLOGY_ENGINE_UNAVAILABLE', 'Astrology engine client not configured');
      }
      const { jobType } = parseOrThrow(
        z.object({ jobType: z.enum(ROLLING_JOB_TYPES) }),
        req.params
      );
      const body = parseOrThrow(
        z.object({
          referenceDateIst: isoDateSchema.optional(),
          ayanamsaType: z.enum(['LAHIRI_CHITRAPAKSHA', 'TRUE_CHITRA', 'KP', 'RAMAN']).default('LAHIRI_CHITRAPAKSHA'),
          autoPublish: z.boolean().default(true),
          forceRegenerate: z.boolean().default(false),
          maxItems: z.coerce.number().int().min(1).max(600).optional(),
          onlyYears: z.array(z.coerce.number().int().min(2020).max(2149)).max(30).optional(),
        }),
        req.body ?? {}
      );

      const result = await runRollingJobByType(db, engine, jobType as RollingJobType, {
        referenceDateIst: body.referenceDateIst,
        ayanamsaType: body.ayanamsaType,
        autoPublish: body.autoPublish,
        forceRegenerate: body.forceRegenerate,
        maxItems: body.maxItems,
        onlyYears: body.onlyYears,
        triggerSource: 'ADMIN_MANUAL',
        triggeredByStaffId: req.staffAuth!.staffId,
      });

      await writeAdminAuditLog(
        db,
        req.staffAuth!,
        'calendar',
        `ROLLING_JOB_${jobType}`,
        `Triggered rolling job ${jobType} (${result.status}, runId=${result.runId}, generated=${result.itemsGenerated}, skipped=${result.itemsSkipped})`,
        'SUCCESS'
      );

      return ok(result);
    }
  );

  // 3. Retry Failed Rolling Maintenance Run
  app.post(
    '/api/v1/admin/rolling/runs/:runId/retry',
    { preHandler: guards.requireStaffPermission('calendar', 'publish') },
    async (req) => {
      if (!engine) {
        throw new AppError(503, 'ASTROLOGY_ENGINE_UNAVAILABLE', 'Astrology engine client not configured');
      }
      const { runId } = parseOrThrow(z.object({ runId: z.string().uuid() }), req.params);
      const result = await retryRollingMaintenanceRun(db, engine, runId, req.staffAuth!.staffId);

      await writeAdminAuditLog(
        db,
        req.staffAuth!,
        'calendar',
        'RETRY_ROLLING_JOB',
        `Retried rolling run ${runId} (${result.jobType} -> ${result.status}, newRunId=${result.runId})`,
        'SUCCESS'
      );

      return ok(result);
    }
  );
}
