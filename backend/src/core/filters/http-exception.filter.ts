import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ApiErrorResponse } from '../../shared/types/api-response.type';
import { ErrorCode, ErrorCodes } from '../../shared/types/error-codes.type';

/**
 * Structure for validation error details from class-validator.
 */
interface ValidationErrorDetail {
  readonly field: string;
  readonly constraints: Record<string, string>;
}

/**
 * Structure for exception response body.
 */
interface ExceptionResponseBody {
  readonly message?: string | string[];
  readonly error?: string;
  readonly statusCode?: number;
}

/**
 * API MASTERY: Stable Response Envelopes
 *
 * Transforms all exceptions into a consistent API response structure.
 *
 * BAD PRACTICE: Inconsistent error shapes make client error handling fragile.
 * Example: Sometimes { error: "msg" }, sometimes { message: "msg" }, sometimes plain string.
 *
 * GOOD PRACTICE: Every error response follows the same envelope structure:
 * { success: false, error: { code, message, details? }, meta: { requestId, timestamp } }
 *
 * This filter catches ALL HttpExceptions and transforms them to the standard format,
 * ensuring clients can reliably parse error responses.
 */
@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  /**
   * Catches and transforms HttpExceptions into standardized API error responses.
   * @param exception - The caught HttpException
   * @param host - Arguments host containing request/response context
   */
  catch(exception: HttpException, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();
    const status = exception.getStatus();
    const exceptionResponse = exception.getResponse();
    const errorCode = this.mapStatusToErrorCode(status);
    const message = this.extractMessage(exceptionResponse);
    const details = this.extractValidationDetails(exceptionResponse);
    const errorResponse = this.buildErrorResponse(
      errorCode,
      message,
      request.requestId,
      details,
    );
    this.logError(request, status, message, exception);
    response.status(status).json(errorResponse);
  }

  /**
   * Maps HTTP status code to application error code.
   * @param status - HTTP status code
   * @returns Corresponding application error code
   */
  private mapStatusToErrorCode(status: number): ErrorCode {
    const statusToErrorCode: Record<number, ErrorCode> = {
      [HttpStatus.BAD_REQUEST]: ErrorCodes.VALIDATION_ERROR,
      [HttpStatus.UNPROCESSABLE_ENTITY]: ErrorCodes.IDEMPOTENCY_KEY_MISMATCH,
      [HttpStatus.PAYMENT_REQUIRED]: ErrorCodes.PAYMENT_FAILED,
      [HttpStatus.GATEWAY_TIMEOUT]: ErrorCodes.PROVIDER_TIMEOUT,
    };
    return statusToErrorCode[status] || ErrorCodes.INTERNAL_ERROR;
  }

  /**
   * Extracts human-readable message from exception response.
   * @param exceptionResponse - Raw exception response (string or object)
   * @returns Human-readable error message
   */
  private extractMessage(exceptionResponse: string | object): string {
    if (typeof exceptionResponse === 'string') {
      return exceptionResponse;
    }
    const body = exceptionResponse as ExceptionResponseBody;
    if (Array.isArray(body.message)) {
      return body.message.join(', ');
    }
    return body.message || body.error || 'An unexpected error occurred';
  }

  /**
   * Extracts validation error details from class-validator response.
   * @param exceptionResponse - Raw exception response
   * @returns Validation details or undefined if not a validation error
   */
  private extractValidationDetails(
    exceptionResponse: string | object,
  ): Record<string, ValidationErrorDetail[]> | undefined {
    if (typeof exceptionResponse === 'string') {
      return undefined;
    }
    const body = exceptionResponse as ExceptionResponseBody;
    if (!Array.isArray(body.message)) {
      return undefined;
    }
    return { validationErrors: this.parseValidationMessages(body.message) };
  }

  /**
   * Parses validation messages into structured format.
   * @param messages - Array of validation error messages
   * @returns Array of structured validation error details
   */
  private parseValidationMessages(messages: string[]): ValidationErrorDetail[] {
    return messages.map((msg) => ({
      field: this.extractFieldFromMessage(msg),
      constraints: { message: msg },
    }));
  }

  /**
   * Extracts field name from validation message.
   * @param message - Validation error message
   * @returns Field name or 'unknown'
   */
  private extractFieldFromMessage(message: string): string {
    const firstWord = message.split(' ')[0];
    return firstWord?.toLowerCase() || 'unknown';
  }

  /**
   * Builds standardized API error response.
   * @param code - Application error code
   * @param message - Human-readable error message
   * @param requestId - Request correlation ID
   * @param details - Optional error details
   * @returns Standardized API error response
   */
  private buildErrorResponse(
    code: ErrorCode,
    message: string,
    requestId: string,
    details?: Record<string, unknown>,
  ): ApiErrorResponse {
    return {
      success: false,
      error: {
        code,
        message,
        ...(details && { details }),
      },
      meta: {
        requestId,
        timestamp: new Date().toISOString(),
      },
    };
  }

  /**
   * Logs error with structured format for observability.
   * @param request - Express request object
   * @param status - HTTP status code
   * @param message - Error message
   * @param exception - Original exception
   */
  private logError(
    request: Request,
    status: number,
    message: string,
    exception: HttpException,
  ): void {
    const logEntry = {
      event: 'exception_caught',
      requestId: request.requestId,
      method: request.method,
      path: request.path,
      statusCode: status,
      message,
      stack: exception.stack,
      timestamp: new Date().toISOString(),
    };
    this.logger.error(JSON.stringify(logEntry));
  }
}
