import { Injectable, Logger } from '@nestjs/common';
import { StripePaymentIntentResponse } from '../models/types/payment-intent.type';

/**
 * Simulated processing delay in milliseconds.
 */
const SIMULATED_DELAY_MS = 100;

/**
 * Probability of payment failure (10%).
 */
const FAILURE_PROBABILITY = 0.1;

/**
 * Probability of timeout (5%).
 */
const TIMEOUT_PROBABILITY = 0.05;

/**
 * Simulated timeout duration in milliseconds.
 */
const TIMEOUT_DURATION_MS = 5000;
const MAX_SIMULATED_DELAY_MS = 30000;

/**
 * Input parameters for creating a Stripe payment intent.
 */
interface CreateStripePaymentIntentParams {
  readonly amount: number;
  readonly currency: string;
  readonly idempotencyKey: string;
  readonly simulationOptions?: StripeSimulationOptions;
}

export interface StripeSimulationOptions {
  readonly delayMs?: number;
  readonly forceTimeout?: boolean;
  readonly forceFailure?: boolean;
}

/**
 * Custom error for payment failures.
 */
export class PaymentFailedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PaymentFailedError';
  }
}

/**
 * Custom error for provider timeouts.
 */
export class ProviderTimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProviderTimeoutError';
  }
}

/**
 * API MASTERY: Third-Party Integration Safety
 *
 * Mock Stripe service simulating real payment processor behavior.
 *
 * BAD PRACTICE: Calling external APIs without timeout handling or
 * error mapping leads to hung requests and inconsistent error responses.
 *
 * GOOD PRACTICE: Wrap external calls with:
 * 1. Timeout handling to prevent hung requests
 * 2. Error mapping to translate provider errors to app error codes
 * 3. Idempotency key forwarding for safe retries
 *
 * This mock simulates:
 * - Normal successful payments (85%)
 * - Payment failures/declines (10%)
 * - Provider timeouts (5%)
 */
@Injectable()
export class StripeService {
  private readonly logger = new Logger(StripeService.name);

  /**
   * Creates a mock Stripe payment intent.
   * Simulates real Stripe behavior with random failures and timeouts.
   * @param params - Payment parameters including amount, currency, idempotencyKey
   * @returns Mock Stripe payment intent response
   * @throws PaymentFailedError if payment is declined
   * @throws ProviderTimeoutError if request times out
   */
  async createPaymentIntent(
    params: CreateStripePaymentIntentParams,
  ): Promise<StripePaymentIntentResponse> {
    this.logRequest(params);
    await this.simulateNetworkDelay(this.resolveDelayMs(params.simulationOptions));
    if (params.simulationOptions?.forceTimeout) {
      this.throwForcedTimeout(params.idempotencyKey);
    }
    if (params.simulationOptions?.forceFailure) {
      this.throwForcedFailure(params.idempotencyKey);
    }
    if (!this.hasDeterministicOverrides(params.simulationOptions)) {
      this.checkForTimeout(params.idempotencyKey);
      this.checkForFailure(params.idempotencyKey);
    }
    const response = this.buildSuccessResponse(params);
    this.logResponse(params.idempotencyKey, response);
    return response;
  }

  /**
   * Simulates network latency.
   */
  private async simulateNetworkDelay(delayMs: number): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  private resolveDelayMs(simulationOptions?: StripeSimulationOptions): number {
    if (simulationOptions?.delayMs === undefined) {
      return SIMULATED_DELAY_MS;
    }
    return Math.min(simulationOptions.delayMs, MAX_SIMULATED_DELAY_MS);
  }

  private hasDeterministicOverrides(
    simulationOptions?: StripeSimulationOptions,
  ): boolean {
    if (!simulationOptions) {
      return false;
    }
    return (
      simulationOptions.delayMs !== undefined ||
      simulationOptions.forceTimeout === true ||
      simulationOptions.forceFailure === true
    );
  }

  private throwForcedTimeout(idempotencyKey: string): never {
    this.logger.warn(
      JSON.stringify({
        event: 'stripe_timeout_forced',
        idempotencyKey,
        timeoutMs: TIMEOUT_DURATION_MS,
        timestamp: new Date().toISOString(),
      }),
    );
    throw new ProviderTimeoutError(
      `Stripe request timed out after ${TIMEOUT_DURATION_MS}ms`,
    );
  }

  private throwForcedFailure(idempotencyKey: string): never {
    this.logger.warn(
      JSON.stringify({
        event: 'stripe_payment_declined_forced',
        idempotencyKey,
        reason: 'forced_decline',
        timestamp: new Date().toISOString(),
      }),
    );
    throw new PaymentFailedError('Payment was declined by the card issuer');
  }

  /**
   * Randomly triggers timeout based on probability.
   * @param idempotencyKey - Key for logging
   * @throws ProviderTimeoutError with configured probability
   */
  private checkForTimeout(idempotencyKey: string): void {
    if (Math.random() < TIMEOUT_PROBABILITY) {
      this.logger.warn(
        JSON.stringify({
          event: 'stripe_timeout',
          idempotencyKey,
          timeoutMs: TIMEOUT_DURATION_MS,
          timestamp: new Date().toISOString(),
        }),
      );
      throw new ProviderTimeoutError(
        `Stripe request timed out after ${TIMEOUT_DURATION_MS}ms`,
      );
    }
  }

  /**
   * Randomly triggers payment failure based on probability.
   * @param idempotencyKey - Key for logging
   * @throws PaymentFailedError with configured probability
   */
  private checkForFailure(idempotencyKey: string): void {
    if (Math.random() < FAILURE_PROBABILITY) {
      this.logger.warn(
        JSON.stringify({
          event: 'stripe_payment_declined',
          idempotencyKey,
          reason: 'card_declined',
          timestamp: new Date().toISOString(),
        }),
      );
      throw new PaymentFailedError('Payment was declined by the card issuer');
    }
  }

  /**
   * Builds successful payment intent response.
   * @param params - Original payment parameters
   * @returns Mock Stripe response
   */
  private buildSuccessResponse(
    params: CreateStripePaymentIntentParams,
  ): StripePaymentIntentResponse {
    return {
      id: `pi_mock_${this.generateMockId()}`,
      status: 'succeeded',
      amount: params.amount,
      currency: params.currency.toLowerCase(),
    };
  }

  /**
   * Generates random mock ID for Stripe payment intent.
   * @returns Random alphanumeric string
   */
  private generateMockId(): string {
    return Math.random().toString(36).substring(2, 15);
  }

  /**
   * Logs outgoing Stripe request.
   * @param params - Request parameters
   */
  private logRequest(params: CreateStripePaymentIntentParams): void {
    const simulationOptions = params.simulationOptions;
    this.logger.log(
      JSON.stringify({
        event: 'stripe_request',
        idempotencyKey: params.idempotencyKey,
        amount: params.amount,
        currency: params.currency,
        ...(simulationOptions?.delayMs !== undefined
          ? { simulatedDelayMs: simulationOptions.delayMs }
          : {}),
        ...(simulationOptions?.forceTimeout ? { forceTimeout: true } : {}),
        ...(simulationOptions?.forceFailure ? { forceFailure: true } : {}),
        timestamp: new Date().toISOString(),
      }),
    );
  }

  /**
   * Logs Stripe response.
   * @param idempotencyKey - Request idempotency key
   * @param response - Stripe response
   */
  private logResponse(
    idempotencyKey: string,
    response: StripePaymentIntentResponse,
  ): void {
    this.logger.log(
      JSON.stringify({
        event: 'stripe_response',
        idempotencyKey,
        stripePaymentIntentId: response.id,
        status: response.status,
        timestamp: new Date().toISOString(),
      }),
    );
  }
}
