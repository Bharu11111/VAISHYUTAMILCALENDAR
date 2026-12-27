import { loadAnalyticsEnv } from '../config/env.js';
import { createMysqlClient } from '../db/pool.js';
import { AnalyticsConfigService } from '../services/analyticsConfigService.js';
import { DataRetentionService } from '../services/dataRetentionService.js';

async function run() {
  const env = loadAnalyticsEnv();
  const db = createMysqlClient(env);
  try {
    const cfg = new AnalyticsConfigService(db);
    const retention = new DataRetentionService(db, cfg);
    const res = await retention.runCleanup();
    console.log('Analytics retention cleanup finished:', JSON.stringify(res));
  } finally {
    await db.close();
  }
}

run().catch((err) => {
  console.error('Retention cleanup failed:', err);
  process.exit(1);
});
