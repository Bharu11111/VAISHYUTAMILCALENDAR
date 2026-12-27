import pg from 'pg';
import type { AppEnv } from '../config/env.js';

// Return PostgreSQL DATE (OID 1082) as raw 'YYYY-MM-DD' strings so Node.js never shifts IST dates to UTC midnight!
pg.types.setTypeParser(1082, (val: string) => val);

export interface QueryResultLike<T extends pg.QueryResultRow = pg.QueryResultRow> {
  rows: T[];
  rowCount: number | null;
}

export interface DbExecutor {
  query<T extends pg.QueryResultRow = pg.QueryResultRow>(
    text: string,
    params?: unknown[]
  ): Promise<QueryResultLike<T>>;
}

export interface DatabaseClient extends DbExecutor {
  withTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  tryWithAdvisoryLock?<T>(
    lockKey: number,
    fn: () => Promise<T>
  ): Promise<{ acquired: boolean; result?: T }>;
  healthCheck(): Promise<{ ok: boolean; latencyMs: number; contentVersion: number | null }>;
  close(): Promise<void>;
}

export function createPgDatabase(env: AppEnv): DatabaseClient {
  const poolConfig: pg.PoolConfig = env.CLOUD_SQL_CONNECTION_NAME
    ? {
        host: `/cloudsql/${env.CLOUD_SQL_CONNECTION_NAME}`,
        user: env.DB_USER,
        password: env.DB_PASSWORD,
        database: env.DB_NAME,
        max: env.PG_POOL_MAX,
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 5_000,
        statement_timeout: env.PG_STATEMENT_TIMEOUT_MS,
      }
    : {
        connectionString: env.DATABASE_URL || undefined,
        max: env.PG_POOL_MAX,
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 5_000,
        statement_timeout: env.PG_STATEMENT_TIMEOUT_MS,
        ...(env.PGSSLMODE !== 'disable'
          ? { ssl: { rejectUnauthorized: env.PGSSLMODE === 'verify-full' } }
          : {}),
      };

  const pool = new pg.Pool(poolConfig);

  pool.on('error', (err) => {
    // Prevent unhandled pool errors from crashing Cloud Run container
    console.error(JSON.stringify({ severity: 'ERROR', component: 'pg-pool', message: err.message }));
  });

  return {
    async query<T extends pg.QueryResultRow = pg.QueryResultRow>(text: string, params?: unknown[]) {
      const res = await pool.query<T>(text, params);
      return { rows: res.rows, rowCount: res.rowCount };
    },

    async withTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const tx: DbExecutor = {
          query: async <R extends pg.QueryResultRow = pg.QueryResultRow>(
            text: string,
            params?: unknown[]
          ) => {
            const res = await client.query<R>(text, params);
            return { rows: res.rows, rowCount: res.rowCount };
          },
        };
        const result = await fn(tx);
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },

    async tryWithAdvisoryLock<T>(
      lockKey: number,
      fn: () => Promise<T>
    ): Promise<{ acquired: boolean; result?: T }> {
      const client = await pool.connect();
      let acquired = false;
      try {
        const res = await client.query<{ locked: boolean }>(
          'SELECT pg_try_advisory_lock($1::bigint) AS locked',
          [lockKey]
        );
        acquired = Boolean(res.rows[0]?.locked);
        if (!acquired) {
          return { acquired: false };
        }
        const result = await fn();
        return { acquired: true, result };
      } finally {
        if (acquired) {
          await client.query('SELECT pg_advisory_unlock($1::bigint)', [lockKey]).catch(() => {});
        }
        client.release();
      }
    },

    async healthCheck() {
      const start = Date.now();
      const res = await pool.query<{ content_version: string }>(
        'SELECT content_version FROM system_settings WHERE id = 1'
      );
      const version = res.rows[0] ? Number(res.rows[0].content_version) : null;
      return { ok: true, latencyMs: Date.now() - start, contentVersion: version };
    },

    async close() {
      await pool.end();
    },
  };
}
