/**
 * DataSource used only by the TypeORM CLI (migration:run / revert / generate).
 * The running app builds its connection in AppModule from the same options.
 *
 * Env file: ENV_FILE (default `.env`), e.g. `ENV_FILE=.env.test npm run migration:run`.
 */
import { existsSync } from 'fs';
import { join, resolve } from 'path';
import { DataSource } from 'typeorm';
import { buildDatabaseOptions } from '../config/database.config';
import { validateEnv } from '../config/env.validation';

const envFile = resolve(process.cwd(), process.env.ENV_FILE ?? '.env');
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const env = validateEnv(process.env);

export default new DataSource({
  ...buildDatabaseOptions(env),
  // The CLI never synchronizes and never auto-runs migrations.
  synchronize: false,
  migrationsRun: false,
  entities: [join(__dirname, '..', '**', '*.entity.{ts,js}')],
});
