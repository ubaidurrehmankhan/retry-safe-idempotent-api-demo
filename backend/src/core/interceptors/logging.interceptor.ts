import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Request, Response } from 'express';

/**
 * Structured log entry for request/response logging.
 */
interface RequestLogEntry {
  readonly event: 'request_started';
  readonly requestId: string;
  readonly method: string;
  readonly path: string;
  readonly query: Record<string, unknown>;
  readonly userAgent: string | undefined;
  readonly ip: string | undefined;
  readonly timestamp: string;
}

/**
 * Structured log entry for response logging.
 */
interface ResponseLogEntry {
  readonly event: 'request_completed';
  readonly requestId: string;
  readonly method: string;
  readonly path: string;
  readonly statusCode: number;
  readonly durationMs: number;
  readonly timestamp: string;
}

/**
 * API MASTERY: Structured Logging
 *
 * JSON-formatted logs with consistent fields for log aggregation.
 *
 * BAD PRACTICE: Unstructured string logs make searching and filtering
 * in production impossible.
 * Example: console.log(`Payment ${id} created for ${amount}`)
 *
 * GOOD PRACTICE: Structured JSON logs with consistent fields allow
 * log aggregation tools (ELK, CloudWatch, Datadog) to index and search.
 * Every log entry includes requestId for correlation.
 *
 * @example
 * // Output format:
 * {
 *   "event": "request_completed",
 *   "requestId": "550e8400-e29b-41d4-a716-446655440000",
 *   "method": "POST",
 *   "path": "/v1/payment-intents",
 *   "statusCode": 201,
 *   "durationMs": 45,
 *   "timestamp": "2024-01-15T10:30:00.000Z"
 * }
 */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  /**
   * Intercepts incoming requests and outgoing responses for logging.
   * @param context - Execution context containing request/response
   * @param next - Call handler to proceed with request processing
   * @returns Observable that logs request/response details
   */
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const httpContext = context.switchToHttp();
    const request = httpContext.getRequest<Request>();
    const response = httpContext.getResponse<Response>();
    const startTime = Date.now();
    const requestLog = this.buildRequestLog(request);
    this.logger.log(JSON.stringify(requestLog));
    return next.handle().pipe(
      tap({
        next: (): void => {
          const responseLog = this.buildResponseLog(request, response.statusCode, startTime);
          this.logger.log(JSON.stringify(responseLog));
        },
        error: (error: Error): void => {
          const statusCode = this.extractStatusCode(error);
          const responseLog = this.buildResponseLog(request, statusCode, startTime);
          this.logger.error(JSON.stringify({ ...responseLog, error: error.message }));
        },
      }),
    );
  }

  /**
   * Builds structured log entry for incoming request.
   * @param request - Express request object
   * @returns Structured request log entry
   */
  private buildRequestLog(request: Request): RequestLogEntry {
    return {
      event: 'request_started',
      requestId: request.requestId,
      method: request.method,
      path: request.path,
      query: request.query as Record<string, unknown>,
      userAgent: request.headers['user-agent'],
      ip: request.ip,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Builds structured log entry for outgoing response.
   * @param request - Express request object
   * @param statusCode - HTTP status code of response
   * @param startTime - Request start timestamp for duration calculation
   * @returns Structured response log entry
   */
  private buildResponseLog(request: Request, statusCode: number, startTime: number): ResponseLogEntry {
    return {
      event: 'request_completed',
      requestId: request.requestId,
      method: request.method,
      path: request.path,
      statusCode,
      durationMs: Date.now() - startTime,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Extracts HTTP status code from error object.
   * @param error - Error object that may contain status information
   * @returns HTTP status code (defaults to 500)
   */
  private extractStatusCode(error: unknown): number {
    const DEFAULT_ERROR_STATUS = 500;
    if (error && typeof error === 'object' && 'status' in error) {
      return (error as { status: number }).status;
    }
    return DEFAULT_ERROR_STATUS;
  }
}
