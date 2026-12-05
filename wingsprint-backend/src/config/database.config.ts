import { join } from 'path';
import { DataSourceOptions } from 'typeorm';
import { EnvironmentVariables } from './env.validation';

type DbEnv = Pick<
  EnvironmentVariables,
  | 'DB_HOST'
  | 'DB_PORT'
  | 'DB_USER'
  | 'DB_PASSWORD'
  | 'DB_NAME'
  | 'DB_SYNCHRONIZE'
  | 'DB_LOGGING'
  | 'DB_MIGRATIONS_RUN'
>;

/** Compiled or source migrations (ts under ts-node, js in dist). */
export const MIGRATIONS_GLOB = join(
  __dirname,
  '..',
  'database',
  'migrations',
  '*.{ts,js}',
);

export function buildDatabaseOptions(env: DbEnv): DataSourceOptions {
  return {
    type: 'postgres',
    host: env.DB_HOST,
    port: env.DB_PORT,
    username: env.DB_USER,
    password: env.DB_PASSWORD || undefined,
    database: env.DB_NAME,
    synchronize: env.DB_SYNCHRONIZE,
    logging: env.DB_LOGGING,
    migrations: [MIGRATIONS_GLOB],
    migrationsRun: env.DB_MIGRATIONS_RUN,
    migrationsTableName: 'migrations',
  };
}
