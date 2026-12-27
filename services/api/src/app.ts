import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import Fastify, { type FastifyInstance } from 'fastify';
import { loadEnv, parseAllowedOrigins, type AppEnv } from './config/env.js';
import { createPgDatabase, type DatabaseClient } from './db/pool.js';
import { createAuthGuards } from './middleware/auth.js';
import { registerAdminContentRoutes } from './routes/adminContent.js';
import { registerAdminCoreRoutes } from './routes/adminCore.js';
import { registerAdminMonetizationRoutes } from './routes/adminMonetization.js';
import { registerAdminRollingRoutes } from './routes/adminRolling.js';
import { registerAuthAndUserRoutes } from './routes/authAndUsers.js';
import { registerAstrologerMarketplaceRoutes } from './routes/astrologerMarketplace.js';
import { registerEnterpriseFestivalRoutes } from './routes/enterpriseFestivals.js';
import { registerHomeServicesRoutes } from './routes/homeServices.js';
import { registerInternalJobRoutes } from './routes/internalJobs.js';
import { registerMarketplaceAndAdsRoutes } from './routes/marketplaceAndAds.js';
import { registerPublicAstrologyRoutes } from './routes/publicAstrology.js';
import { registerPublicCalendarRoutes } from './routes/publicCalendar.js';
import { createAstrologyEngineClient, type AstrologyEngineClient } from './services/astrologyEngine.js';
import { createFirebaseService, type FirebaseService } from './services/firebase.js';
import { createGcsStorageService, type StorageService } from './services/gcs.js';
import { AppError, ok } from './utils/http.js';

export interface BuildAppDependencies {
  env?: AppEnv;
  db?: DatabaseClient;
  firebase?: FirebaseService;
  storage?: StorageService;
  engine?: AstrologyEngineClient;
}

export async function buildApp(deps: BuildAppDependencies = {}): Promise<{
  app: FastifyInstance;
  db: DatabaseClient;
  env: AppEnv;
  engine: AstrologyEngineClient;
}> {
  const env = deps.env ?? loadEnv();
  const db = deps.db ?? createPgDatabase(env);
  const firebase = deps.firebase ?? createFirebaseService(env);
  const storage = deps.storage ?? createGcsStorageService(env);
  const engine = deps.engine ?? createAstrologyEngineClient(env);
  const allowedOrigins = parseAllowedOrigins(env);

  const app = Fastify({
    bodyLimit: 1024 * 1024, // 1 MB default JSON body limit
    trustProxy: true, // Required behind Cloud Run / Google Cloud Load Balancer
    logger:
      env.NODE_ENV === 'test'
        ? false
        : {
            level: env.LOG_LEVEL,
            messageKey: 'message',
            redact: ['req.headers.authorization', 'req.headers.cookie', 'req.headers["x-internal-job-token"]'],
          },
  });

  // 1. Security Headers
  await app.register(helmet, {
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });

  // 2. Strict CORS Allowlist (Never reflect arbitrary origins with credentials)
  await app.register(cors, {
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders:
      env.NODE_ENV === 'production'
        ? ['Content-Type', 'Authorization', 'X-Vaishyu-Platform', 'X-Mithra-Platform', 'X-Mithra-Session-Id']
        : [
            'Content-Type',
            'Authorization',
            'X-Vaishyu-Platform',
            'X-Mithra-Platform',
            'X-Mithra-Session-Id',
            'X-Mithra-Staff-Id',
          ],
    origin(origin, cb) {
      if (!origin) return cb(null, true); // Native Android / server-to-server / curl without Origin
      if (allowedOrigins.has(origin)) return cb(null, true);
      return cb(new AppError(403, 'CORS_ORIGIN_DENIED', `Origin ${origin} is not allowed`), false);
    },
  });

  // 3. Global Rate Limiting (with per-route stricter overrides)
  await app.register(rateLimit, {
    max: env.RATE_LIMIT_MAX_PER_MIN,
    timeWindow: '1 minute',
    allowList: (req) => req.url === '/health',
  });

  // 4. OpenAPI 3.1 Specification Generator
  await app.register(swagger, {
    openapi: {
      openapi: '3.1.0',
      info: {
        title: 'Vaishyu Tamil Calendar — Central Production REST API',
        version: '2.0.0',
        description:
          'Unified Cloud Run + Cloud SQL PostgreSQL 16 + Firebase Auth/FCM backend for Website, Android App (in.vaishyutamilcalendar.app), and Admin Panel.',
      },
      servers: [{ url: 'https://api.vaishyutamilcalendar.in', description: 'Production (Google Cloud Run asia-south1)' }],
    },
  });

  // 5. Global Structured Error Handler
  app.setErrorHandler((err, req, reply) => {
    if (err instanceof AppError) {
      return reply.code(err.statusCode).send({
        ok: false,
        error: {
          code: err.code,
          message: err.message,
          details: err.details,
          requestId: req.id,
        },
      });
    }

    const fastifyErr = err as { statusCode?: number; code?: string; message?: string };
    const status = fastifyErr.statusCode && fastifyErr.statusCode >= 400 ? fastifyErr.statusCode : 500;
    if (status >= 500) {
      req.log.error({ err, route: req.url }, 'Unhandled API error');
    }

    return reply.code(status).send({
      ok: false,
      error: {
        code: fastifyErr.code || (status === 429 ? 'RATE_LIMITED' : 'INTERNAL_ERROR'),
        message: status >= 500 && env.NODE_ENV === 'production' ? 'Internal server error' : fastifyErr.message || 'Error',
        requestId: req.id,
      },
    });
  });

  // 6. Health & OpenAPI Spec Routes
  app.get('/health', async (_req, reply) => {
    try {
      const dbHealth = await db.healthCheck();
      return ok({
        service: 'vaishyu-api',
        version: '2.0.0',
        environment: env.NODE_ENV,
        firebaseProjectId: env.FIREBASE_PROJECT_ID,
        database: dbHealth,
      });
    } catch {
      return reply.code(503).send({
        ok: false,
        error: { code: 'DATABASE_UNAVAILABLE', message: 'PostgreSQL readiness check failed' },
      });
    }
  });

  if (env.NODE_ENV !== 'production') {
    app.get('/openapi.json', async () => app.swagger());
  }

  // 7. Register Domain Route Modules
  const guards = createAuthGuards(db, firebase, env);
  registerPublicCalendarRoutes(app, db, engine);
  registerPublicAstrologyRoutes(app, db, engine);
  registerAuthAndUserRoutes(app, db, guards, firebase, storage, env.AUTH_RATE_LIMIT_MAX_PER_MIN);
  registerMarketplaceAndAdsRoutes(app, db, env);
  registerAstrologerMarketplaceRoutes(app, db, guards);
  registerEnterpriseFestivalRoutes(app, db, guards);
  registerAdminCoreRoutes(app, db, guards, firebase, storage);
  registerAdminContentRoutes(app, db, guards, engine);
  registerAdminRollingRoutes(app, db, guards, engine);
  registerAdminMonetizationRoutes(app, db, guards, firebase);
  registerHomeServicesRoutes(app, db, guards);
  registerInternalJobRoutes(app, db, guards, firebase, storage, engine);

  return { app, db, env, engine };
}
