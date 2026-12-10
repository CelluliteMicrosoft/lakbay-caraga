import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';
import { STATUS_CODES } from 'http';

interface ErrorEnvelope {
  statusCode: number;
  error: string;
  message: string;
  details?: unknown;
  path: string;
  timestamp: string;
}

interface NormalizedError {
  statusCode: number;
  message: string;
  details?: unknown;
}

/**
 * Global filter: every error leaves the API in one uniform envelope
 * { statusCode, error, message, path, timestamp } (+ `details` for validation errors).
 * Stack traces, SQL, and Prisma internals are logged server-side only.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    const { statusCode, message, details } = this.normalize(exception);
    this.log(exception, statusCode, request);

    const body: ErrorEnvelope = {
      statusCode,
      error: STATUS_CODES[statusCode] ?? 'Error',
      message,
      ...(details !== undefined ? { details } : {}),
      path: request.originalUrl.split('?')[0],
      timestamp: new Date().toISOString(),
    };

    response.status(statusCode).json(body);
  }

  private normalize(exception: unknown): NormalizedError {
    if (exception instanceof HttpException) {
      return this.fromHttpException(exception);
    }
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      return this.fromPrismaKnownError(exception);
    }
    if (exception instanceof Prisma.PrismaClientValidationError) {
      return { statusCode: HttpStatus.BAD_REQUEST, message: 'Invalid data supplied.' };
    }
    if (exception instanceof Prisma.PrismaClientInitializationError) {
      return { statusCode: HttpStatus.SERVICE_UNAVAILABLE, message: 'Service temporarily unavailable.' };
    }
    return { statusCode: HttpStatus.INTERNAL_SERVER_ERROR, message: 'Internal server error.' };
  }

  private fromHttpException(exception: HttpException): NormalizedError {
    const statusCode = exception.getStatus();
    const res = exception.getResponse();

    if (typeof res === 'string') {
      return { statusCode, message: res };
    }

    const body = res as { message?: string | string[]; details?: unknown };
    // Default ValidationPipe output: message is a string[]
    if (Array.isArray(body.message)) {
      return { statusCode, message: 'Validation failed', details: body.message };
    }
    return {
      statusCode,
      message: body.message ?? exception.message,
      details: body.details,
    };
  }

  private fromPrismaKnownError(error: Prisma.PrismaClientKnownRequestError): NormalizedError {
    switch (error.code) {
      case 'P2002': // unique constraint violation
        return { statusCode: HttpStatus.CONFLICT, message: 'A record with the same unique value already exists.' };
      case 'P2025': // record not found
        return { statusCode: HttpStatus.NOT_FOUND, message: 'The requested resource was not found.' };
      case 'P2003': // foreign key constraint violation
        return {
          statusCode: HttpStatus.CONFLICT,
          message: 'The operation conflicts with related records (a referenced record is missing or still in use).',
        };
      case 'P2000': // value too long for the column
        return { statusCode: HttpStatus.BAD_REQUEST, message: 'One of the supplied values is too long.' };
      case 'P2004': // database constraint (e.g. CHECK) failed
        return { statusCode: HttpStatus.BAD_REQUEST, message: 'The supplied data violates a database rule.' };
      default:
        return { statusCode: HttpStatus.INTERNAL_SERVER_ERROR, message: 'Internal server error.' };
    }
  }

  private log(exception: unknown, statusCode: number, request: Request): void {
    const route = `${request.method} ${request.originalUrl.split('?')[0]}`;
    if (statusCode >= 500) {
      const stack = exception instanceof Error ? exception.stack : String(exception);
      this.logger.error(`${route} -> ${statusCode}`, stack);
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      this.logger.warn(`${route} -> ${statusCode} (Prisma ${exception.code})`);
    }
  }
}
