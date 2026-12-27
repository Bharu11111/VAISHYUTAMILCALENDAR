import crypto from 'node:crypto';
import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { z } from 'zod';
import type { AnalyticsEnv } from './config/env.js';
import { createMysqlClient, type MysqlClient } from './db/pool.js';
import { createAnalyticsAdminGuards } from './middleware/adminAuth.js';
import { AnalyticsConfigService } from './services/analyticsConfigService.js';
import { VisitorTrackingService } from './services/visitorTrackingService.js';
import { SessionManagementService } from './services/sessionManagementService.js';
import { PageViewService } from './services/pageViewService.js';
import { EventProcessingService } from './services/eventProcessingService.js';
import { LivePresenceService } from './services/livePresenceService.js';
import { ReportGenerationService } from './services/reportGenerationService.js';
import { DataRetentionService } from './services/dataRetentionService.js';

const ANON_ID_RE = /^[a-zA-Z0-9_-]{8,64}$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const collectPayloadSchema = z.object({
  type: z.enum(['heartbeat', 'pageview', 'event', 'session_end']),
  eventId: z.string().max(80).optional(),
  visitorId: z.string().regex(ANON_ID_RE),
  sessionId: z.string().regex(ANON_ID_RE),
  platform: z.enum(['WEBSITE', 'ANDROID_APP']).default('WEBSITE'),
  installId: z.string().max(64).nullable().optional(),
  appVersion: z.string().max(32).nullable().optional(),
  routePath: z.string().max(255).default('/'),
  pageName: z.string().max(120).default('Home'),
  referrerDomain: z.string().max(160).default(''),
  trafficSource: z.string().max(48).default('DIRECT'),
  utmSource: z.string().max(80).default(''),
  utmMedium: z.string().max(80).default(''),
  utmCampaign: z.string().max(120).default(''),
  deviceCategory: z.enum(['MOBILE', 'TABLET', 'DESKTOP']).default('MOBILE'),
  osCategory: z.string().max(48).default('Unknown'),
  browserCategory: z.string().max(48).default('Unknown'),
  isReturning: z.boolean().default(false),
  isLanding: z.boolean().default(false),
  isAdminOrStaff: z.boolean().default(false),
  consentGranted: z.boolean().default(true),
  eventName: z.string().max(64).optional(),
  eventCategory: z.string().max(48).default('general'),
  metadata: z.record(z.string(), z.unknown()).nullable().optional(),
  countryCode: z.string().max(8).optional(),
  stateName: z.string().max(80).optional(),
  cityName: z.string().max(80).optional(),
});

const dateQuerySchema = z.object({
  preset: z
    .enum(['today', 'yesterday', 'last_7_days', 'last_30_days', 'this_month', 'last_month', 'this_year', 'custom'])
    .default('today'),
  from: z.string().regex(ISO_DATE_RE).optional(),
  to: z.string().regex(ISO_DATE_RE).optional(),
  platform: z.enum(['ALL', 'WEBSITE', 'ANDROID_APP']).default('ALL'),
});

export interface AnalyticsAppBundle {
  app: FastifyInstance;
  db: MysqlClient;
  livePresence: LivePresenceService;
  retention: DataRetentionService;
}

export async function buildAnalyticsApp(env: AnalyticsEnv): Promise<AnalyticsAppBundle> {
  const app = Fastify({
    logger: env.NODE_ENV !== 'test',
    trustProxy: env.TRUST_PROXY,
    bodyLimit: 256 * 1024,
  });

  const db = createMysqlClient(env);
  const configService = new AnalyticsConfigService(db);
  const visitorService = new VisitorTrackingService(configService);
  const sessionService = new SessionManagementService(db);
  const pageViewService = new PageViewService();
  const eventService = new EventProcessingService();
  const livePresence = new LivePresenceService(db, configService, sessionService);
  const reportService = new ReportGenerationService(db);
  const retention = new DataRetentionService(db, configService);
  const guards = createAnalyticsAdminGuards(env);

  const allowedOrigins = env.CORS_ALLOWED_ORIGINS.split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  await app.register(helmet, {
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });

  await app.register(cors, {
    origin(origin, cb) {
      if (!origin || env.NODE_ENV !== 'production') return cb(null, true);
      if (allowedOrigins.includes(origin) || allowedOrigins.includes('*')) return cb(null, true);
      return cb(new Error('CORS_ORIGIN_BLOCKED'), false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  });

  await app.register(rateLimit, {
    max: 300,
    timeWindow: '1 minute',
  });

  // Consistent error handler (never leaks DB credentials or raw stack traces)
  app.setErrorHandler((err, _req, reply) => {
    const e = err as { statusCode?: number; code?: string; message?: string; issues?: unknown };
    if (err instanceof z.ZodError) {
      return reply.code(400).send({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid request payload', details: err.issues },
      });
    }
    const status = e.statusCode && e.statusCode >= 400 && e.statusCode < 600 ? e.statusCode : 500;
    const isDbError = /ECONNREFUSED|ER_|PROTOCOL_|ETIMEDOUT|Access denied/i.test(String(e.message ?? ''));
    return reply.code(isDbError ? 503 : status).send({
      ok: false,
      error: {
        code: isDbError ? 'DATABASE_UNAVAILABLE' : e.code || 'INTERNAL_ERROR',
        message: isDbError
          ? 'Analytics MySQL database is currently unreachable.'
          : status < 500
            ? e.message || 'Request failed'
            : 'Internal analytics server error.',
      },
    });
  });

  // ==========================================================================
  // 1. PUBLIC HEALTH & TRACKING CONFIG
  // ==========================================================================
  app.get('/health', async (_req, reply) => {
    const dbHealth = await db.checkHealth();
    const status = dbHealth.connected ? 200 : 503;
    return reply.code(status).send({
      ok: dbHealth.connected,
      service: 'vaishyu-analytics-api',
      database: dbHealth.connected ? 'CONNECTED' : 'DISCONNECTED',
      databaseEngine: 'MySQL/MariaDB',
      serverVersion: dbHealth.serverVersion,
      latencyMs: dbHealth.latencyMs,
      sseClients: livePresence.getConnectedClientCount(),
      error: dbHealth.error ?? null,
    });
  });

  app.get('/api/analytics/v1/public/config', async () => {
    const cfg = await configService.getSettings();
    return {
      ok: true,
      data: {
        websiteTrackingEnabled: cfg.websiteTrackingEnabled,
        androidTrackingEnabled: cfg.androidTrackingEnabled,
        heartbeatIntervalSeconds: cfg.heartbeatIntervalSeconds,
        onlineThresholdSeconds: cfg.onlineThresholdSeconds,
        sessionTimeoutMinutes: cfg.sessionTimeoutMinutes,
        respectConsentMode: cfg.respectConsentMode,
        ga4OptionalEnabled: cfg.ga4OptionalEnabled,
        ga4MeasurementId: cfg.ga4OptionalEnabled ? cfg.ga4MeasurementId : '',
      },
    };
  });

  // ==========================================================================
  // 2. PUBLIC COLLECT ENDPOINT (Website + Capacitor Android App)
  // ==========================================================================
  app.post(
    '/api/analytics/v1/collect',
    { config: { rateLimit: { max: 180, timeWindow: '1 minute' } } },
    async (req) => {
      const body = collectPayloadSchema.parse(req.body);
      const gate = await visitorService.evaluateTrafficGate(req, body.platform, {
        isAdminOrStaff: body.isAdminOrStaff,
        consentGranted: body.consentGranted,
        countryCode: body.countryCode,
        stateName: body.stateName,
        cityName: body.cityName,
      });

      if (!gate.allowed) {
        return { ok: true, data: { accepted: false, ignoredReason: gate.reason } };
      }

      const now = new Date();
      const isOnline = body.type !== 'session_end';

      const outcome = await db.withTransaction(async (conn) => {
        const vis = await visitorService.upsertVisitor(conn, {
          visitorId: body.visitorId,
          platform: body.platform,
          installId: body.installId,
          appVersion: body.appVersion,
          deviceCategory: body.deviceCategory,
          osCategory: body.osCategory,
          browserCategory: body.browserCategory,
          isReturning: body.isReturning,
          countryCode: gate.geo.countryCode,
          stateName: gate.geo.stateName,
          cityName: gate.geo.cityName,
          now,
        });

        const sess = await sessionService.upsertSession(conn, {
          sessionId: body.sessionId,
          visitorId: body.visitorId,
          platform: body.platform,
          installId: body.installId,
          appVersion: body.appVersion,
          routePath: body.routePath,
          pageName: body.pageName,
          referrerDomain: body.referrerDomain,
          trafficSource: body.trafficSource,
          utmSource: body.utmSource,
          utmMedium: body.utmMedium,
          utmCampaign: body.utmCampaign,
          deviceCategory: body.deviceCategory,
          osCategory: body.osCategory,
          browserCategory: body.browserCategory,
          countryCode: gate.geo.countryCode,
          stateName: gate.geo.stateName,
          cityName: gate.geo.cityName,
          isReturning: vis.isReturningEffective,
          isOnline,
          now,
        });

        let deduplicated = false;
        if (body.type === 'pageview') {
          const pv = await pageViewService.recordPageView(conn, {
            eventId: body.eventId,
            sessionId: body.sessionId,
            visitorId: body.visitorId,
            platform: body.platform,
            routePath: body.routePath,
            pageName: body.pageName,
            referrerDomain: body.referrerDomain,
            trafficSource: body.trafficSource,
            deviceCategory: body.deviceCategory,
            osCategory: body.osCategory,
            browserCategory: body.browserCategory,
            countryCode: gate.geo.countryCode,
            stateName: gate.geo.stateName,
            cityName: gate.geo.cityName,
            isLanding: body.isLanding || sess.isNewSession,
            isReturning: vis.isReturningEffective,
            now,
          });
          deduplicated = pv.deduplicated;
        } else if (body.type === 'event') {
          const ev = await eventService.recordEvent(conn, {
            eventId: body.eventId,
            sessionId: body.sessionId,
            visitorId: body.visitorId,
            platform: body.platform,
            eventName: body.eventName || 'custom_event',
            eventCategory: body.eventCategory,
            routePath: body.routePath,
            pageName: body.pageName,
            appVersion: body.appVersion,
            metadata: body.metadata ?? null,
            now,
          });
          deduplicated = ev.deduplicated;
        }

        return { isNewSession: sess.isNewSession, deduplicated };
      });

      // Push live presence update to connected Admin SSE subscribers (throttled)
      void livePresence.broadcastNow(true);

      return {
        ok: true,
        data: {
          accepted: true,
          type: body.type,
          isNewSession: outcome.isNewSession,
          deduplicated: outcome.deduplicated,
        },
      };
    }
  );

  // ==========================================================================
  // 3. ADMIN LIVE PRESENCE (SSE STREAM + REST POLLING FALLBACK)
  // ==========================================================================
  app.get(
    '/api/analytics/v1/admin/live/overview',
    { preHandler: guards.requireAnalyticsPermission('view') },
    async (req) => {
      const q = z.object({ platform: z.enum(['ALL', 'WEBSITE', 'ANDROID_APP']).default('ALL') }).parse(req.query);
      const snapshot = await livePresence.getLiveSnapshot(q.platform);
      return { ok: true, data: snapshot };
    }
  );

  app.get(
    '/api/analytics/v1/admin/live/stream',
    { preHandler: guards.requireAnalyticsPermission('view') },
    async (req, reply) => {
      const q = z.object({ platform: z.enum(['ALL', 'WEBSITE', 'ANDROID_APP']).default('ALL') }).parse(req.query);
      const origin = req.headers.origin;

      reply.raw.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
        ...(origin ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Credentials': 'true' } : {}),
      });
      reply.raw.write('retry: 5000\n\n');

      const clientId = crypto.randomUUID();
      livePresence.registerSseClient(clientId, reply, q.platform);

      try {
        const initial = await livePresence.getLiveSnapshot(q.platform);
        reply.raw.write(`event: live_update\ndata: ${JSON.stringify(initial)}\n\n`);
      } catch (err) {
        reply.raw.write(
          `event: live_error\ndata: ${JSON.stringify({ message: err instanceof Error ? err.message : 'Database unreachable' })}\n\n`
        );
      }

      const keepAlive = setInterval(() => {
        try {
          reply.raw.write(': keepalive\n\n');
        } catch {
          clearInterval(keepAlive);
          livePresence.removeSseClient(clientId);
        }
      }, 25_000);

      req.raw.on('close', () => {
        clearInterval(keepAlive);
        livePresence.removeSseClient(clientId);
      });

      return reply;
    }
  );

  // ==========================================================================
  // 4. ADMIN ENTERPRISE REPORTS & EXPORTS (IST Date Filters + Platform Filter)
  // ==========================================================================
  app.get(
    '/api/analytics/v1/admin/reports/traffic',
    { preHandler: guards.requireAnalyticsPermission('view') },
    async (req) => {
      const q = dateQuerySchema.parse(req.query);
      const data = await reportService.getTrafficAndPagesReport(q.preset, q.from, q.to, q.platform);
      return { ok: true, data };
    }
  );

  app.get(
    '/api/analytics/v1/admin/reports/platforms',
    { preHandler: guards.requireAnalyticsPermission('view') },
    async (req) => {
      const q = dateQuerySchema.parse(req.query);
      const data = await reportService.getWebsiteVsAndroidReport(q.preset, q.from, q.to);
      return { ok: true, data };
    }
  );

  app.get(
    '/api/analytics/v1/admin/reports/devices',
    { preHandler: guards.requireAnalyticsPermission('view') },
    async (req) => {
      const q = dateQuerySchema.parse(req.query);
      const data = await reportService.getDeviceReport(q.preset, q.from, q.to, q.platform);
      return { ok: true, data };
    }
  );

  app.get(
    '/api/analytics/v1/admin/reports/locations',
    { preHandler: guards.requireAnalyticsPermission('view') },
    async (req) => {
      const q = dateQuerySchema.parse(req.query);
      const data = await reportService.getLocationReport(q.preset, q.from, q.to, q.platform);
      return { ok: true, data };
    }
  );

  app.get(
    '/api/analytics/v1/admin/reports/timeseries',
    { preHandler: guards.requireAnalyticsPermission('view') },
    async (req) => {
      const q = dateQuerySchema.parse(req.query);
      const data = await reportService.getTimeSeriesReport(q.preset, q.from, q.to, q.platform);
      return { ok: true, data };
    }
  );

  app.get(
    '/api/analytics/v1/admin/reports/export',
    { preHandler: guards.requireAnalyticsPermission('export') },
    async (req, reply) => {
      const q = dateQuerySchema
        .extend({
          reportType: z.enum(['traffic', 'platforms', 'devices', 'locations', 'timeseries']).default('traffic'),
          format: z.enum(['csv', 'excel', 'pdf']).default('csv'),
        })
        .parse(req.query);

      const exp = await reportService.generateExport(q.reportType, q.format, q.preset, q.from, q.to, q.platform);
      return reply
        .header('Content-Type', exp.contentType)
        .header('Content-Disposition', `attachment; filename="${exp.filename}"`)
        .send(exp.body);
    }
  );

  // ==========================================================================
  // 5. ADMIN ANALYTICS SETTINGS, EXCLUDED IPS, HEALTH & RETENTION (Super Admin)
  // ==========================================================================
  app.get(
    '/api/analytics/v1/admin/settings',
    { preHandler: guards.requireAnalyticsPermission('view') },
    async () => {
      const [settings, excludedIps, health, auditLogs] = await Promise.all([
        configService.getSettings(true),
        configService.listExcludedIps(),
        db.checkHealth(),
        configService.listAuditLogs(25),
      ]);
      return {
        ok: true,
        data: {
          settings,
          excludedIps,
          health: {
            ...health,
            sseClients: livePresence.getConnectedClientCount(),
            mysqlHost: env.MYSQL_HOST,
            mysqlDatabase: env.MYSQL_DATABASE,
          },
          auditLogs,
        },
      };
    }
  );

  app.put(
    '/api/analytics/v1/admin/settings',
    { preHandler: guards.requireAnalyticsPermission('configure') },
    async (req) => {
      const patch = z
        .object({
          websiteTrackingEnabled: z.boolean().optional(),
          androidTrackingEnabled: z.boolean().optional(),
          heartbeatIntervalSeconds: z.coerce.number().int().min(10).max(300).optional(),
          onlineThresholdSeconds: z.coerce.number().int().min(30).max(900).optional(),
          adminRefreshSeconds: z.coerce.number().int().min(5).max(120).optional(),
          sessionTimeoutMinutes: z.coerce.number().int().min(5).max(240).optional(),
          dataRetentionDays: z.coerce.number().int().min(7).max(1825).optional(),
          excludeAdminTraffic: z.boolean().optional(),
          excludeStaffTraffic: z.boolean().optional(),
          botFilteringEnabled: z.boolean().optional(),
          locationTrackingEnabled: z.boolean().optional(),
          respectConsentMode: z.boolean().optional(),
          anonymizeIpEnabled: z.boolean().optional(),
          ga4OptionalEnabled: z.boolean().optional(),
          ga4MeasurementId: z.string().max(32).optional(),
        })
        .parse(req.body);

      const updated = await configService.updateSettings(patch, req.adminAuth!);
      return { ok: true, data: updated };
    }
  );

  app.post(
    '/api/analytics/v1/admin/excluded-ips',
    { preHandler: guards.requireAnalyticsPermission('configure') },
    async (req, reply) => {
      const body = z
        .object({
          ipOrCidr: z.string().min(3).max(64),
          label: z.string().max(120).default(''),
          exclusionType: z.enum(['ADMIN', 'STAFF', 'OFFICE', 'BOT', 'CUSTOM']).default('ADMIN'),
        })
        .parse(req.body);
      const created = await configService.addExcludedIp(
        body.ipOrCidr,
        body.label,
        body.exclusionType,
        req.adminAuth!
      );
      return reply.code(201).send({ ok: true, data: created });
    }
  );

  app.delete(
    '/api/analytics/v1/admin/excluded-ips/:id',
    { preHandler: guards.requireAnalyticsPermission('configure') },
    async (req) => {
      const { id } = z.object({ id: z.coerce.number().int().positive() }).parse(req.params);
      const deleted = await configService.removeExcludedIp(id, req.adminAuth!);
      return { ok: true, data: { deleted, id } };
    }
  );

  app.post(
    '/api/analytics/v1/admin/retention/run',
    { preHandler: guards.requireAnalyticsPermission('configure') },
    async () => {
      const result = await retention.runCleanup();
      return { ok: true, data: result };
    }
  );

  return { app, db, livePresence, retention };
}
