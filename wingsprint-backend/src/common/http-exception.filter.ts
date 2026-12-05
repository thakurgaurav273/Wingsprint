import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';

export const REQUEST_ID_HEADER = 'x-request-id';

export interface ErrorEnvelope {
  statusCode: number;
  error: string;
  code: string;
  message: string;
  details?: unknown;
  requestId: string;
}

const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{1,128}$/;

/** Accepts a well-formed incoming X-Request-Id or generates one; echoes it back. */
export function requestIdMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const incoming = req.header(REQUEST_ID_HEADER);
  const id =
    incoming && SAFE_REQUEST_ID.test(incoming) ? incoming : randomUUID();
  (req as Request & { id: string }).id = id;
  res.setHeader(REQUEST_ID_HEADER, id);
  next();
}

const DEFAULT_CODES: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  405: 'METHOD_NOT_ALLOWED',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  422: 'UNPROCESSABLE_ENTITY',
  429: 'RATE_LIMITED',
  501: 'NOT_IMPLEMENTED',
  503: 'SERVICE_UNAVAILABLE',
};

/** Postgres error codes that are the client's fault, not a server failure. */
const PG_ERRORS: Record<
  string,
  { status: number; code: string; message: string }
> = {
  '23505': {
    status: 409,
    code: 'CONFLICT',
    message: 'Resource already exists',
  },
  '23503': {
    status: 409,
    code: 'CONFLICT',
    message: 'Related resource conflict',
  },
  '22P02': {
    status: 400,
    code: 'BAD_REQUEST',
    message: 'Invalid identifier or value',
  },
};

/**
 * Turns every thrown error into the standard envelope.
 * Internal details (stack traces, SQL) are logged, never returned.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('HTTP');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request & { id?: string }>();
    const res = ctx.getResponse<Response>();
    const requestId = req.id ?? randomUUID();
    const body = this.toEnvelope(exception, requestId);

    if (body.statusCode >= 500) {
      this.logger.error(
        `${req.method} ${req.originalUrl} -> ${body.statusCode} [${requestId}]`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }
    res.status(body.statusCode).json(body);
  }

  private toEnvelope(exception: unknown, requestId: string): ErrorEnvelope {
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const response = exception.getResponse();
      const base = {
        statusCode,
        error: httpStatusName(statusCode),
        code:
          DEFAULT_CODES[statusCode] ??
          (statusCode >= 500 ? 'INTERNAL_ERROR' : 'ERROR'),
        requestId,
      };
      if (typeof response === 'string') {
        return { ...base, message: response };
      }
      const r = response as {
        message?: string | string[];
        code?: string;
        details?: unknown;
      };
      // ValidationPipe produces `message: string[]`.
      if (Array.isArray(r.message)) {
        return {
          ...base,
          code: 'VALIDATION_FAILED',
          message: 'Validation failed',
          details: r.message,
        };
      }
      return {
        ...base,
        code: r.code ?? base.code,
        message: r.message ?? exception.message,
        ...(r.details !== undefined ? { details: r.details } : {}),
      };
    }

    if (exception instanceof QueryFailedError) {
      const pgCode = (exception as QueryFailedError & { code?: string }).code;
      const mapped = pgCode ? PG_ERRORS[pgCode] : undefined;
      if (mapped) {
        return {
          statusCode: mapped.status,
          error: httpStatusName(mapped.status),
          code: mapped.code,
          message: mapped.message,
          requestId,
        };
      }
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: 'Internal Server Error',
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong. Please try again.',
      requestId,
    };
  }
}

function httpStatusName(status: number): string {
  const name = HttpStatus[status] as string | undefined;
  if (!name) return 'Error';
  return name
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
