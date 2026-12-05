import { plainToInstance, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

const toBool = ({ value }: { value: unknown }) =>
  value === true || value === 'true' || value === '1';

/**
 * Every environment variable the backend reads. Validated once at boot:
 * the app refuses to start with a missing or weak secret.
 */
export class EnvironmentVariables {
  @IsIn(['development', 'test', 'production'])
  NODE_ENV: 'development' | 'test' | 'production' = 'development';

  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT = 3000;

  @IsString()
  DB_HOST = 'localhost';

  @Transform(({ value }) => Number(value))
  @IsInt()
  DB_PORT = 5432;

  @IsString()
  DB_USER: string;

  @IsOptional()
  @IsString()
  DB_PASSWORD?: string;

  @IsString()
  DB_NAME: string;

  /** Only ever true for throwaway local databases. Migrations own the schema. */
  @Transform(toBool)
  @IsBoolean()
  DB_SYNCHRONIZE = false;

  @Transform(toBool)
  @IsBoolean()
  DB_LOGGING = false;

  @Transform(toBool)
  @IsBoolean()
  DB_MIGRATIONS_RUN = false;

  @IsString()
  @MinLength(32, { message: 'JWT_SECRET must be at least 32 characters' })
  JWT_SECRET: string;

  @IsString()
  JWT_EXPIRES_IN = '1h';

  /** Comma-separated list of allowed browser origins. */
  @IsString()
  CORS_ORIGINS = 'http://localhost:4200';

  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  THROTTLE_LIMIT = 100;

  /** Stricter per-minute limit for /auth/login and /auth/register. */
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  AUTH_THROTTLE_LIMIT = 10;
}

export function validateEnv(config: Record<string, unknown>) {
  const validated = plainToInstance(EnvironmentVariables, config, {
    exposeDefaultValues: true,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length > 0) {
    const details = errors
      .map((e) => Object.values(e.constraints ?? {}).join(', '))
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  if (validated.NODE_ENV === 'production' && validated.DB_SYNCHRONIZE) {
    throw new Error('DB_SYNCHRONIZE must be false in production');
  }
  return validated;
}
