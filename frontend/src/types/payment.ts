/**
 * Frontend TypeScript types for Payment Intent API.
 *
 * API MASTERY: Type Safety Across Client-Server Boundary
 *
 * BAD PRACTICE: Using `any` or loosely typed API responses leads to
 * runtime errors and makes refactoring dangerous.
 *
 * GOOD PRACTICE: Define strict types that mirror the API contract,
 * enabling compile-time checks and IDE autocompletion.
 */

/**
 * Possible states of a payment intent.
 */
export const PaymentIntentStatus = {
  PENDING: 'pending',
  SUCCEEDED: 'succeeded',
  FAILED: 'failed',
} as const;

export type PaymentIntentStatusType =
  (typeof PaymentIntentStatus)[keyof typeof PaymentIntentStatus];

/**
 * Payment intent entity returned from API.
 */
export interface PaymentIntent {
  readonly id: string;
  readonly amount: number;
  readonly currency: string;
  readonly status: PaymentIntentStatusType;
  readonly description?: string;
  readonly stripePaymentIntentId: string;
  readonly createdAt: string;
}

/**
 * Request body for creating a payment intent.
 */
export interface CreatePaymentIntentRequest {
  readonly amount: number;
  readonly currency: string;
  readonly description?: string;
}

/**
 * Optional simulation flags for deterministic scenario testing.
 */
export interface PaymentSimulationOptions {
  readonly delayMs?: number;
  readonly forceTimeout?: boolean;
  readonly forceFailure?: boolean;
}

/**
 * Metadata included in every API response.
 */
export interface ApiResponseMeta {
  readonly requestId: string;
  readonly timestamp: string;
  readonly idempotent?: boolean;
}

/**
 * Error details from API.
 */
export interface ApiError {
  readonly code: string;
  readonly message: string;
  readonly details?: Record<string, unknown>;
}

/**
 * Success response envelope.
 */
export interface ApiSuccessResponse<T> {
  readonly success: true;
  readonly data: T;
  readonly meta: ApiResponseMeta;
}

/**
 * Error response envelope.
 */
export interface ApiErrorResponse {
  readonly success: false;
  readonly error: ApiError;
  readonly meta: ApiResponseMeta;
}

/**
 * Unified API response type.
 */
export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

/**
 * Payment intent API response type.
 */
export type PaymentIntentResponse = ApiResponse<PaymentIntent>;

/**
 * Recorded payment attempt for UI history.
 */
export interface PaymentAttemptHistoryItem {
  readonly attemptedAt: string;
  readonly completedAt: string;
  readonly latencyMs: number;
  readonly idempotencyKey: string;
  readonly request: CreatePaymentIntentRequest;
  readonly simulationOptions?: PaymentSimulationOptions;
  readonly response: PaymentIntentResponse;
}

/**
 * Key generation strategy for batch request runs.
 */
export const BatchKeyStrategy = {
  SAME_KEY: 'same-key',
  NEW_KEY_EACH: 'new-key-each',
} as const;

export type BatchKeyStrategyType =
  (typeof BatchKeyStrategy)[keyof typeof BatchKeyStrategy];

/**
 * Error codes returned by the API.
 */
export const ErrorCodes = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  MISSING_IDEMPOTENCY_KEY: 'MISSING_IDEMPOTENCY_KEY',
  IDEMPOTENCY_KEY_MISMATCH: 'IDEMPOTENCY_KEY_MISMATCH',
  PAYMENT_FAILED: 'PAYMENT_FAILED',
  PROVIDER_TIMEOUT: 'PROVIDER_TIMEOUT',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];

/**
 * Type guard to check if response is successful.
 */
export const isSuccessResponse = <T>(
  response: ApiResponse<T>
): response is ApiSuccessResponse<T> => {
  return response.success === true;
};

/**
 * Type guard to check if response is an error.
 */
export const isErrorResponse = <T>(
  response: ApiResponse<T>
): response is ApiErrorResponse => {
  return response.success === false;
};
