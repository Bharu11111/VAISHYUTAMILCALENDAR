import { loadAnalyticsEnv } from './config/env.js';
import { buildAnalyticsApp } from './app.js';

async function main() {
  const env = loadAnalyticsEnv();
  const { app, db, livePresence, retention } = await buildAnalyticsApp(env);

  livePresence.startBroadcaster(env.SSE_BROADCAST_INTERVAL_MS);
  if (env.ENABLE_IN_PROCESS_RETENTION) {
    retention.startScheduledCleanup(env.RETENTION_INTERVAL_HOURS, app.log);
  }

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, 'Gracefully shutting down Vaishyu Analytics API...');
    livePresence.stopBroadcaster();
    retention.stopScheduledCleanup();
    await app.close();
    await db.close();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ host: env.ANALYTICS_HOST, port: env.ANALYTICS_PORT });
}

main().catch((err) => {
  console.error('Fatal startup error in Vaishyu Analytics API:', err);
  process.exit(1);
});
