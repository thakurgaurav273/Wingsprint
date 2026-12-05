import {
  BadRequestException,
  ExecutionContext,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { QueryFailedError, Repository } from 'typeorm';
import { JwtAuthGuard, RolesGuard } from '../auth/auth.guards';
import { validateEnv } from '../config/env.validation';
import { User, UserRole } from '../user/entities/user.entity';
import { IS_PUBLIC_KEY, ROLES_KEY } from './decorators';
import { AllExceptionsFilter, ErrorEnvelope } from './http-exception.filter';

const SECRET = 'x'.repeat(40);

describe('validateEnv', () => {
  const minimal = { DB_USER: 'u', DB_NAME: 'd', JWT_SECRET: SECRET };

  it('applies defaults and converts types', () => {
    const env = validateEnv({ ...minimal, DB_PORT: '6543' });
    expect(env.PORT).toBe(3000);
    expect(env.DB_PORT).toBe(6543);
    expect(env.DB_SYNCHRONIZE).toBe(false);
    expect(env.NODE_ENV).toBe('development');
    expect(env.AUTH_THROTTLE_LIMIT).toBe(10);
  });

  it('refuses to start without a JWT secret', () => {
    expect(() => validateEnv({ DB_USER: 'u', DB_NAME: 'd' })).toThrow(
      /JWT_SECRET/,
    );
  });

  it('refuses a short JWT secret', () => {
    expect(() => validateEnv({ ...minimal, JWT_SECRET: 'short' })).toThrow(
      /at least 32/,
    );
  });

  it('refuses synchronize in production', () => {
    expect(() =>
      validateEnv({
        ...minimal,
        NODE_ENV: 'production',
        DB_SYNCHRONIZE: 'true',
      }),
    ).toThrow(/DB_SYNCHRONIZE/);
  });
});

describe('AllExceptionsFilter', () => {
  function run(exception: unknown): ErrorEnvelope {
    let body: ErrorEnvelope | undefined;
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn((b: ErrorEnvelope) => {
        body = b;
      }),
    };
    const host = {
      switchToHttp: () => ({
        getRequest: () => ({ id: 'req-1', method: 'GET', originalUrl: '/x' }),
        getResponse: () => res,
      }),
    };
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    new AllExceptionsFilter().catch(exception, host as never);
    expect(res.status).toHaveBeenCalledWith(body!.statusCode);
    return body!;
  }

  it('wraps validation errors with code VALIDATION_FAILED and details', () => {
    const body = run(
      new BadRequestException({ message: ['email must be an email'] }),
    );
    expect(body).toEqual({
      statusCode: 400,
      error: 'Bad Request',
      code: 'VALIDATION_FAILED',
      message: 'Validation failed',
      details: ['email must be an email'],
      requestId: 'req-1',
    });
  });

  it('keeps custom error codes', () => {
    const body = run(
      new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      }),
    );
    expect(body.code).toBe('INVALID_CREDENTIALS');
    expect(body.statusCode).toBe(401);
  });

  it('defaults the code from the status', () => {
    expect(run(new NotFoundException('nope')).code).toBe('NOT_FOUND');
  });

  it('maps a Postgres unique violation to 409 without leaking SQL', () => {
    const err = new QueryFailedError(
      'INSERT INTO users ...',
      [],
      new Error('duplicate key'),
    );
    (err as unknown as { code: string }).code = '23505';
    const body = run(err);
    expect(body.statusCode).toBe(409);
    expect(JSON.stringify(body)).not.toContain('INSERT');
  });

  it('hides internal errors behind a generic 500', () => {
    const body = run(new Error('connection string postgres://secret'));
    expect(body.statusCode).toBe(500);
    expect(body.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(body)).not.toContain('secret');
  });
});

describe('guards', () => {
  function context(
    meta: Record<string, unknown>,
    headers: Record<string, string> = {},
  ) {
    const request: { headers: Record<string, string>; user?: unknown } = {
      headers,
    };
    const reflector = {
      getAllAndOverride: jest.fn((key: string) => meta[key]),
    } as unknown as Reflector;
    const ctx = {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    return { request, reflector, ctx };
  }

  describe('JwtAuthGuard', () => {
    const activeUser = {
      id: 3,
      email: 'a@b.c',
      role: UserRole.USER,
      isActive: true,
    };
    function guard(
      reflector: Reflector,
      verify: jest.Mock,
      user: Partial<User> | null = activeUser,
    ) {
      const jwt = { verifyAsync: verify } as unknown as JwtService;
      const repo = {
        findOne: jest.fn().mockResolvedValue(user),
      } as unknown as Repository<User>;
      return new JwtAuthGuard(reflector, jwt, repo);
    }

    it('rejects a protected route without a token', async () => {
      const { reflector, ctx } = context({});
      await expect(
        guard(reflector, jest.fn()).canActivate(ctx),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('allows a public route without a token', async () => {
      const { reflector, ctx } = context({ [IS_PUBLIC_KEY]: true });
      await expect(guard(reflector, jest.fn()).canActivate(ctx)).resolves.toBe(
        true,
      );
    });

    it('attaches the user loaded from the database', async () => {
      const { reflector, ctx, request } = context(
        {},
        { authorization: 'Bearer good' },
      );
      const verify = jest.fn().mockResolvedValue({ sub: 3 });
      await expect(guard(reflector, verify).canActivate(ctx)).resolves.toBe(
        true,
      );
      expect(request.user).toEqual({
        id: 3,
        email: 'a@b.c',
        role: UserRole.USER,
      });
    });

    it('rejects an invalid token', async () => {
      const { reflector, ctx } = context({}, { authorization: 'Bearer bad' });
      const verify = jest.fn().mockRejectedValue(new Error('bad signature'));
      await expect(guard(reflector, verify).canActivate(ctx)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('rejects a deactivated user even with a valid token', async () => {
      const { reflector, ctx } = context({}, { authorization: 'Bearer good' });
      const verify = jest.fn().mockResolvedValue({ sub: 3 });
      await expect(
        guard(reflector, verify, {
          ...activeUser,
          isActive: false,
        }).canActivate(ctx),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('RolesGuard', () => {
    it('allows routes without @Roles', () => {
      const { reflector, ctx } = context({});
      expect(new RolesGuard(reflector).canActivate(ctx)).toBe(true);
    });

    it('forbids a USER on an ADMIN route', () => {
      const { reflector, ctx, request } = context({
        [ROLES_KEY]: [UserRole.ADMIN],
      });
      request.user = { id: 1, email: 'a', role: UserRole.USER };
      expect(() => new RolesGuard(reflector).canActivate(ctx)).toThrow(
        ForbiddenException,
      );
    });

    it('allows an ADMIN on an ADMIN route', () => {
      const { reflector, ctx, request } = context({
        [ROLES_KEY]: [UserRole.ADMIN],
      });
      request.user = { id: 1, email: 'a', role: UserRole.ADMIN };
      expect(new RolesGuard(reflector).canActivate(ctx)).toBe(true);
    });
  });
});
