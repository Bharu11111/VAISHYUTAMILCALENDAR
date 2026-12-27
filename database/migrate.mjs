/**
 * Vaishyu Tamil Calendar — Cloud SQL PostgreSQL 16 Migration Runner
 *
 * Supports:
 *   1. Direct TCP URL:      DATABASE_URL="postgres://user:pass@127.0.0.1:5432/vaishyu_calendar"
 *   2. Cloud SQL Socket:    CLOUD_SQL_CONNECTION_NAME="proj:asia-south1:inst" DB_USER=... DB_PASSWORD=... DB_NAME=...
 *
 * Flags:
 *   --status   Prints applied vs pending migrations without executing SQL.
 *
 * Safe & idempotent: tracks applied versions in `schema_migrations` inside transactions.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.join(__dirname, 'migrations');

export function buildPgClientConfig() {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  const socketInstance = process.env.CLOUD_SQL_CONNECTION_NAME?.trim();

  if (socketInstance) {
    return {
      host: `/cloudsql/${socketInstance}`,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME || 'vaishyu_calendar',
    };
  }

  if (databaseUrl) {
    const sslMode = process.env.PGSSLMODE?.toLowerCase();
    return {
      connectionString: databaseUrl,
      ...(sslMode === 'require' || sslMode === 'verify-full'
        ? { ssl: { rejectUnauthorized: sslMode === 'verify-full' } }
        : {}),
    };
  }

  return null;
}

async function main() {
  const statusOnly = process.argv.includes('--status');
  const pgConfig = buildPgClientConfig();

  if (!pgConfig) {
    console.error(
      '[migrate] Set DATABASE_URL or CLOUD_SQL_CONNECTION_NAME + DB_USER/DB_PASSWORD/DB_NAME. Aborting safely.'
    );
    process.exit(1);
  }

  let pg;
  try {
    pg = await import('pg');
  } catch {
    try {
      pg = await import('../services/api/node_modules/pg/lib/index.js');
    } catch {
      console.error('[migrate] Install `pg` in services/api first: cd services/api && npm install');
      process.exit(1);
    }
  }

  const Client = pg.default?.Client ?? pg.Client;
  const client = new Client(pgConfig);
  await client.connect();

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const appliedRes = await client.query('SELECT version, applied_at FROM schema_migrations ORDER BY version');
    const appliedMap = new Map(appliedRes.rows.map((r) => [r.version, r.applied_at]));

    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    if (statusOnly) {
      console.log(`[migrate] Found ${files.length} migration files:`);
      for (const file of files) {
        const ts = appliedMap.get(file);
        console.log(`  ${ts ? 'APPLIED ' : 'PENDING '} ${file}${ts ? ` (${new Date(ts).toISOString()})` : ''}`);
      }
      return;
    }

    let appliedCount = 0;
    for (const file of files) {
      if (appliedMap.has(file)) {
        console.log(`[migrate] skip ${file} (already applied)`);
        continue;
      }
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      console.log(`[migrate] applying ${file}...`);
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [file]);
        await client.query('COMMIT');
        appliedCount += 1;
        console.log(`[migrate] applied ${file}`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    }

    console.log(
      `[migrate] Cloud SQL PostgreSQL 16 schema is up to date (${appliedCount} newly applied, ${files.length} total).`
    );
  } finally {
    await client.end();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error('[migrate] Failed:', err);
    process.exit(1);
  });
}
