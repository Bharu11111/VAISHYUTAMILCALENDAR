import { buildApp } from './app.js';
import { startLocalRollingScheduler } from './services/rollingScheduler.js';

async function start() {
  const { app, db, env, engine } = await buildApp();
  const stopScheduler =
    process.env.ENABLE_LOCAL_SCHEDULER === 'true'
      ? startLocalRollingScheduler(db, engine, app.log)
      : null;

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, 'Gracefully shutting down vaishyu-api');
    stopScheduler?.();
    await app.close();
    await db.close();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ port: env.PORT, host: env.HOST });
}

start().catch((err) => {
  console.error(JSON.stringify({ severity: 'CRITICAL', message: 'vaishyu-api failed to boot', error: String(err) }));
  process.exit(1);
});
