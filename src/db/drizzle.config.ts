import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

function isPostgresUrl(url: string): boolean {
  return url.startsWith('postgres://') || url.startsWith('postgresql://');
}

function buildCredentials() {
  const databaseUrl = process.env['DATABASE_URL']?.trim();
  const sqlHost = process.env['SQL_HOST'];
  const sqlDbName = process.env['SQL_DB_NAME'];
  const user = process.env['SQL_ADMIN_USER'];
  const password = process.env['SQL_ADMIN_PASSWORD'];

  if (databaseUrl) {
    if (isPostgresUrl(databaseUrl)) {
      const isLocal =
        databaseUrl.includes('localhost') ||
        databaseUrl.includes('127.0.0.1') ||
        databaseUrl.includes('host=/');
      const disableSsl = process.env['DATABASE_SSL'] === 'false';
      return {
        url: databaseUrl,
        ssl: isLocal || disableSsl ? false : ('require' as const),
      };
    }

    const scheme = databaseUrl.includes('://') ? databaseUrl.split('://')[0] : 'non-postgres';
    if (!sqlHost) {
      throw new Error(
        `DATABASE_URL uses "${scheme}://", which is not supported by Drizzle PostgreSQL. Provide a postgres:// or postgresql:// connection string.`,
      );
    }
    console.warn(
      `Ignoring DATABASE_URL with unsupported scheme "${scheme}://" — falling back to built-in Cloud SQL.`,
    );
  }

  if (!sqlHost) throw new Error('DATABASE_URL or SQL_HOST must be set in environment variables.');
  if (!sqlDbName) throw new Error('DATABASE_URL or SQL_DB_NAME must be set in environment variables.');
  if (!user) throw new Error('DATABASE_URL or SQL_ADMIN_USER must be set in environment variables.');
  if (!password) {
    throw new Error('DATABASE_URL or SQL_ADMIN_PASSWORD must be set in environment variables.');
  }

  return {
    host: sqlHost,
    user,
    password,
    database: sqlDbName,
    ssl: false,
  };
}

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials: buildCredentials(),
  verbose: true,
});
