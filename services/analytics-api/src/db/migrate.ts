import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { loadAnalyticsEnv } from '../config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function runAnalyticsMigrations(): Promise<{ applied: string[]; skipped: string[] }> {
  const env = loadAnalyticsEnv();

  // Ensure target database exists before running schema migrations
  const bootstrapConn = await mysql.createConnection({
    host: env.MYSQL_HOST,
    port: env.MYSQL_PORT,
    user: env.MYSQL_USER,
    password: env.MYSQL_PASSWORD,
    timezone: 'Z',
    multipleStatements: true,
  });

  try {
    const safeDbName = env.MYSQL_DATABASE.replace(/[^a-zA-Z0-9_]/g, '');
    await bootstrapConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${safeDbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await bootstrapConn.query(`USE \`${safeDbName}\``);
    await bootstrapConn.query("SET time_zone = '+00:00'");
    await bootstrapConn.query(`
      CREATE TABLE IF NOT EXISTS analytics_schema_migrations (
        version VARCHAR(64) NOT NULL PRIMARY KEY,
        applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const [existingRows] = await bootstrapConn.query<mysql.RowDataPacket[]>(
      'SELECT version FROM analytics_schema_migrations'
    );
    const appliedSet = new Set(existingRows.map((r) => String(r.version)));

    const migrationsDir = path.resolve(__dirname, '../../migrations');
    const files = (await fs.readdir(migrationsDir))
      .filter((f) => f.endsWith('.sql'))
      .sort((a, b) => a.localeCompare(b));

    const applied: string[] = [];
    const skipped: string[] = [];

    for (const file of files) {
      if (appliedSet.has(file)) {
        skipped.push(file);
        continue;
      }
      const sql = await fs.readFile(path.join(migrationsDir, file), 'utf8');
      await bootstrapConn.query(sql);
      await bootstrapConn.execute(
        'INSERT IGNORE INTO analytics_schema_migrations (version) VALUES (?)',
        [file]
      );
      applied.push(file);
    }

    return { applied, skipped };
  } finally {
    await bootstrapConn.end();
  }
}

// Allow standalone CLI execution (`npm run migrate`)
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  runAnalyticsMigrations()
    .then((res) => {
      console.log('MySQL analytics migrations complete:', res);
      process.exit(0);
    })
    .catch((err) => {
      console.error('MySQL analytics migration failed:', err);
      process.exit(1);
    });
}
