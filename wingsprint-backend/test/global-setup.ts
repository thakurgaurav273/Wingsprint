/**
 * Runs once before the e2e suite: wipes the *test* database schema and applies
 * all migrations, so tests always start from the real migrated schema.
 *
 * Safety: refuses to touch any database whose name does not end in `_test`.
 */
import { execSync } from 'child_process';
import { existsSync } from 'fs';
import { resolve } from 'path';
import { DataSource } from 'typeorm';

export default async function globalSetup() {
  process.env.ENV_FILE = process.env.ENV_FILE ?? '.env.test';
  const envFile = resolve(__dirname, '..', process.env.ENV_FILE);
  if (existsSync(envFile)) process.loadEnvFile(envFile);

  const database = process.env.DB_NAME ?? '';
  if (!database.endsWith('_test')) {
    throw new Error(
      `Refusing to reset "${database}": e2e tests only run against a database whose name ends in _test.`,
    );
  }

  const db = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT ?? 5432),
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD || undefined,
    database,
  });
  await db.initialize();
  await db.query('DROP SCHEMA IF EXISTS public CASCADE');
  await db.query('CREATE SCHEMA public');
  await db.destroy();

  execSync(
    'npx typeorm-ts-node-commonjs -d src/database/data-source.ts migration:run',
    {
      cwd: resolve(__dirname, '..'),
      env: { ...process.env },
      stdio: 'pipe',
    },
  );
}
