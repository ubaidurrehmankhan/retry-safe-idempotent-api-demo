import { ErrorCode } from './error-codes.type';

/**
 * API MASTERY: Stable Response Envelopes
 *
 * Consistent API response structure for success and error cases.
 *
 * BAD PRACTICE: Inconsistent response shapes make client code fragile.
 * Example: { payment: data } for success, { error: "Failed" } for errors.
 *
 * GOOD PRACTICE: Unified envelope with predictable fields:
 * - `success`: boolean flag for quick checking
 * - `data` or `error`: mutually exclusive based on success
 * - `meta`: request correlation and timing info
 */

/**
 * Metadata included in every API response for tracing and debugging.
 */
export interface ApiResponseMeta {
  /** UUID for log correlation across services */
  requestId: string;

  /** ISO 8601 timestamp of response generation */
  timestamp: string;

  /** True if response was returned from idempotency cache */
  idempotent?: boolean;
}

/**
 * Error details for failed requests.
 */
export interface ApiError {
  /** Machine-readable error code */
  code: ErrorCode;

  /** Human-readable error message */
  message: string;

  /** Additional error context (validation errors, etc.) */
  details?: Record<string, unknown>;
}

/**
 * Success response envelope.
 * @template T - Type of the data payload
 */
export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta: ApiResponseMeta;
}

/**
 * Error response envelope.
 */
export interface ApiErrorResponse {
  success: false;
  error: ApiError;
  meta: ApiResponseMeta;
}

/**
 * Unified API response type.
 * @template T - Type of the data payload for success responses
 */
export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

/**
 * Helper function to create a success response.
 */
export function createSuccessResponse<T>(
  data: T,
  requestId: string,
  idempotent = false,
): ApiSuccessResponse<T> {
  return {
    success: true,
    data,
    meta: {
      requestId,
      timestamp: new Date().toISOString(),
      ...(idempotent && { idempotent: true }),
    },
  };
}

/**
 * Helper function to create an error response.
 */
export function createErrorResponse(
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
