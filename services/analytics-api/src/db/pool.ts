import mysql, { type Pool, type PoolConnection, type RowDataPacket, type ResultSetHeader } from 'mysql2/promise';
import type { AnalyticsEnv } from '../config/env.js';

export interface MysqlClient {
  pool: Pool;
  query<T extends RowDataPacket[] = RowDataPacket[]>(sql: string, params?: unknown[]): Promise<T>;
  execute(sql: string, params?: unknown[]): Promise<ResultSetHeader>;
  withTransaction<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T>;
  checkHealth(): Promise<{ connected: boolean; latencyMs: number; serverVersion: string | null; error?: string }>;
  close(): Promise<void>;
}

export function createMysqlClient(env: AnalyticsEnv): MysqlClient {
  const pool = mysql.createPool({
    host: env.MYSQL_HOST,
    port: env.MYSQL_PORT,
    user: env.MYSQL_USER,
    password: env.MYSQL_PASSWORD,
    database: env.MYSQL_DATABASE,
    connectionLimit: env.MYSQL_POOL_LIMIT,
    waitForConnections: true,
    queueLimit: 200,
    timezone: 'Z',
    dateStrings: true,
    charset: 'utf8mb4',
    multipleStatements: false,
  });

  // Ensure every pooled connection stores timestamps in strict UTC
  pool.on('connection', (conn) => {
    conn.query("SET time_zone = '+00:00'");
  });

  return {
    pool,
    async query<T extends RowDataPacket[] = RowDataPacket[]>(sql: string, params: unknown[] = []): Promise<T> {
      const [rows] = await pool.query<T>(sql, params);
      return rows;
    },
    async execute(sql: string, params: unknown[] = []): Promise<ResultSetHeader> {
      const [res] = await pool.execute<ResultSetHeader>(sql, params as never[]);
      return res;
    },
    async withTransaction<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const result = await fn(conn);
        await conn.commit();
        return result;
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    },
    async checkHealth() {
      const t0 = Date.now();
      try {
        const [rows] = await pool.query<RowDataPacket[]>('SELECT VERSION() AS ver');
        return {
          connected: true,
          latencyMs: Date.now() - t0,
          serverVersion: rows[0]?.ver ? String(rows[0].ver) : null,
        };
      } catch (err) {
        return {
          connected: false,
          latencyMs: Date.now() - t0,
          serverVersion: null,
          error: err instanceof Error ? err.message : 'Unable to connect to MySQL database',
        };
      }
    },
    async close() {
      await pool.end();
    },
  };
}
