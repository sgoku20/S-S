import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
  var _drizzleDb: NodePgDatabase<typeof schema> | undefined;
}

function isPostgresUrl(url: string): boolean {
  return url.startsWith('postgres://') || url.startsWith('postgresql://');
}

function buildPoolConfig(): PoolConfig {
  const databaseUrl = process.env['DATABASE_URL']?.trim();
  const hasCloudSql = Boolean(process.env['SQL_HOST']?.trim());

  if (databaseUrl) {
    if (isPostgresUrl(databaseUrl)) {
      const isLocal =
        databaseUrl.includes('localhost') ||
        databaseUrl.includes('127.0.0.1') ||
        databaseUrl.includes('host=/');
      const disableSsl = process.env['DATABASE_SSL'] === 'false';
      return {
        connectionString: databaseUrl,
        ssl: isLocal || disableSsl ? false : { rejectUnauthorized: false },
        max: process.env['VERCEL'] ? 3 : 10,
        idleTimeoutMillis: 10000,
        allowExitOnIdle: true,
        keepAlive: true,
        keepAliveInitialDelayMillis: 10000,
        connectionTimeoutMillis: 20000,
      };
    }

    const scheme = databaseUrl.includes('://') ? databaseUrl.split('://')[0] : 'non-postgres';
    if (hasCloudSql) {
      console.warn(
        `Ignoring DATABASE_URL with unsupported scheme "${scheme}://" for PostgreSQL. Using built-in Cloud SQL.`,
      );
    } else {
      throw new Error(
        `DATABASE_URL uses "${scheme}://", which is not supported by PostgreSQL. Provide a postgres:// or postgresql:// connection string.`,
      );
    }
  }

  return {
    host: process.env['SQL_HOST'],
    user: process.env['SQL_USER'],
    password: process.env['SQL_PASSWORD'],
    database: process.env['SQL_DB_NAME'],
    max: 10,
    idleTimeoutMillis: 10000,
    allowExitOnIdle: true,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
    connectionTimeoutMillis: 20000,
  };
}

function isTransientIdleDisconnect(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string };
  const msg = e.message ?? '';
  return (
    e.code === '57P01' ||
    e.code === '57P02' ||
    e.code === '57P03' ||
    e.code === 'ECONNRESET' ||
    e.code === 'ETIMEDOUT' ||
    e.code === 'EPIPE' ||
    msg.includes('Connection terminated unexpectedly') ||
    msg.includes('Connection terminated due to connection timeout')
  );
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool(buildPoolConfig());

    global._postgresPool.on('error', (err) => {
      if (isTransientIdleDisconnect(err)) {
        // Cloud SQL Developer edition scales to zero when idle; pg.Pool drops
        // the closed client and opens a fresh connection on the next query.
        console.warn('Idle SQL client closed by server; it will reconnect automatically on the next request.');
        return;
      }
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

export const getDb = (): NodePgDatabase<typeof schema> => {
  if (!global._drizzleDb) {
    global._drizzleDb = drizzle(createPool(), { schema });
  }
  return global._drizzleDb;
};
