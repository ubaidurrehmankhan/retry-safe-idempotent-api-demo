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
 * Payment intent entity representing a payment attempt.
 *
 * This is the internal domain model used throughout the application.
 * It contains all payment details and tracks the payment lifecycle.
 */
export interface PaymentIntent {
  /** Internal unique identifier (UUID) */
  readonly id: string;

  /** Payment amount in cents */
  readonly amount: number;

  /** ISO 4217 currency code (lowercase) */
  readonly currency: string;

  /** Current payment status */
  readonly status: PaymentIntentStatusType;

  /** Optional payment description */
  readonly description?: string;

  /** Mock Stripe payment intent ID (pi_mock_xxx) */
  readonly stripePaymentIntentId: string;

  /** ISO 8601 timestamp of creation */
  readonly createdAt: string;
}

/**
 * Parameters for creating a new payment intent.
 * Used by PaymentIntentsService.createPaymentIntent().
 */
export interface CreatePaymentIntentParams {
  readonly amount: number;
  readonly currency: string;
  readonly description?: string;
  readonly idempotencyKey: string;
}

/**
 * Response from Mock Stripe service.
 * Simulates the structure of a real Stripe PaymentIntent response.
 */
export interface StripePaymentIntentResponse {
  /** Stripe payment intent ID (pi_mock_xxx) */
  readonly id: string;

  /** Payment status from Stripe */
  readonly status: 'succeeded' | 'requires_payment_method' | 'canceled';

  /** Amount in cents */
  readonly amount: number;

  /** Currency code */
  readonly currency: string;
}

/**
 * Cached idempotency entry storing request hash and response.
 *
 * API MASTERY: Idempotency Cache Structure
 *
 * Stores both the request hash and the response to:
 * 1. Detect mismatched requests with same idempotency key
 * 2. Return cached response for duplicate requests
 */
export interface IdempotencyCacheEntry {
  /** Hash of the original request body for mismatch detection */
  readonly requestHash: string;

  /** Cached API response to return for duplicate requests */
  readonly response: PaymentIntent;

  /** Timestamp when entry was cached */
  readonly cachedAt: string;
}
