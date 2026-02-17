/**
 * API MASTERY: Proper HTTP Status Codes
 *
 * Semantic error codes that convey meaning to API consumers.
 *
 * BAD PRACTICE: Using generic 500 for all errors makes debugging
 * impossible and forces clients to parse error messages.
 *
 * GOOD PRACTICE: Specific error codes allow clients to handle
 * different error types programmatically (retry vs. show user error).
 */

export const ErrorCodes = {
  /** 400 - Invalid request body (amount < 50, invalid currency) */
  VALIDATION_ERROR: 'VALIDATION_ERROR',

  /** 400 - Idempotency-Key header not provided */
  MISSING_IDEMPOTENCY_KEY: 'MISSING_IDEMPOTENCY_KEY',

  /** 422 - Same key used with different request body */
  IDEMPOTENCY_KEY_MISMATCH: 'IDEMPOTENCY_KEY_MISMATCH',

  /** 402 - Payment processor rejected the payment */
  PAYMENT_FAILED: 'PAYMENT_FAILED',

  /** 504 - Payment processor call timed out */
  PROVIDER_TIMEOUT: 'PROVIDER_TIMEOUT',

  /** 500 - Unexpected server error */
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];

/**
 * Maps error codes to their corresponding HTTP status codes.
 * This ensures consistent status code usage across the application.
 */
export const ErrorCodeToHttpStatus: Record<ErrorCode, number> = {
  [ErrorCodes.VALIDATION_ERROR]: 400,
  [ErrorCodes.MISSING_IDEMPOTENCY_KEY]: 400,
  [ErrorCodes.IDEMPOTENCY_KEY_MISMATCH]: 422,
  [ErrorCodes.PAYMENT_FAILED]: 402,
  [ErrorCodes.PROVIDER_TIMEOUT]: 504,
  [ErrorCodes.INTERNAL_ERROR]: 500,
};
