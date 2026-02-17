import { Injectable, Logger } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { CreatePaymentIntentDto } from './models/dtos/create-payment-intent.dto';
import {
  PaymentIntent,
  PaymentIntentStatus,
} from './models/types/payment-intent.type';
import { IdempotencyService } from './services/idempotency.service';
import {
  StripeService,
  StripeSimulationOptions,
} from './services/stripe.service';

/**
 * Result of payment intent creation.
 */
interface CreatePaymentIntentResult {
  readonly paymentIntent: PaymentIntent;
  readonly isIdempotent: boolean;
}

/**
 * API MASTERY: Service Orchestration
 *
 * Orchestrates the payment intent creation flow:
 * 1. Check idempotency cache for existing response
 * 2. Validate request matches cached request (if exists)
 * 3. Call Stripe to create payment intent
 * 4. Cache successful response
 * 5. Return result with idempotency flag
 *
 * BAD PRACTICE: Mixing idempotency logic, Stripe calls, and response
 * building in the controller makes code untestable and hard to maintain.
 *
 * GOOD PRACTICE: Service layer orchestrates the flow, delegating to
 * specialized services (IdempotencyService, StripeService).
 */
@Injectable()
export class PaymentIntentsService {
  private readonly logger = new Logger(PaymentIntentsService.name);

  constructor(
    private readonly idempotencyService: IdempotencyService,
    private readonly stripeService: StripeService,
  ) {}

  /**
   * Creates a new payment intent or returns cached response.
   * @param dto - Payment intent creation parameters
   * @param idempotencyKey - Unique key for idempotency
   * @returns Payment intent with idempotency flag
   * @throws PaymentFailedError if payment is declined
   * @throws ProviderTimeoutError if Stripe times out
   */
  async createPaymentIntent(
    dto: CreatePaymentIntentDto,
    idempotencyKey: string,
    simulationOptions?: StripeSimulationOptions,
  ): Promise<CreatePaymentIntentResult> {
    const cachedEntry = this.idempotencyService.getEntry(idempotencyKey);
    if (cachedEntry) {
      return this.handleCachedResponse(cachedEntry.response, idempotencyKey);
    }
    const paymentIntent = await this.processNewPayment(
      dto,
      idempotencyKey,
      simulationOptions,
    );
    this.idempotencyService.setEntry(idempotencyKey, dto, paymentIntent);
    return { paymentIntent, isIdempotent: false };
  }

  /**
   * Validates that request matches cached request.
   * @param idempotencyKey - Key to check
   * @param dto - Current request to validate
   * @returns True if request matches or no cache exists
   */
  isRequestMatch(idempotencyKey: string, dto: CreatePaymentIntentDto): boolean {
    return this.idempotencyService.isRequestMatch(idempotencyKey, dto);
  }

  /**
   * Handles returning cached response with idempotent flag.
   * @param cachedResponse - Previously cached payment intent
   * @param idempotencyKey - Key for logging
   * @returns Cached result marked as idempotent
   */
  private handleCachedResponse(
    cachedResponse: PaymentIntent,
    idempotencyKey: string,
  ): CreatePaymentIntentResult {
    this.logger.log(
      JSON.stringify({
        event: 'idempotent_response',
        idempotencyKey,
        paymentIntentId: cachedResponse.id,
        timestamp: new Date().toISOString(),
      }),
    );
    return { paymentIntent: cachedResponse, isIdempotent: true };
  }

  /**
   * Processes a new payment through Stripe.
   * @param dto - Payment parameters
   * @param idempotencyKey - Key for Stripe idempotency
   * @returns Created payment intent
   */
  private async processNewPayment(
    dto: CreatePaymentIntentDto,
    idempotencyKey: string,
    simulationOptions?: StripeSimulationOptions,
  ): Promise<PaymentIntent> {
    const stripeResponse = await this.stripeService.createPaymentIntent({
      amount: dto.amount,
      currency: dto.currency,
      idempotencyKey,
      simulationOptions,
    });
    return this.buildPaymentIntent(dto, stripeResponse.id);
  }

  /**
   * Builds payment intent entity from DTO and Stripe response.
   * @param dto - Original request parameters
   * @param stripePaymentIntentId - ID from Stripe response
   * @returns Complete payment intent entity
   */
  private buildPaymentIntent(
    dto: CreatePaymentIntentDto,
    stripePaymentIntentId: string,
  ): PaymentIntent {
    return {
      id: uuidv4(),
      amount: dto.amount,
      currency: dto.currency.toLowerCase(),
      status: PaymentIntentStatus.SUCCEEDED,
      description: dto.description,
      stripePaymentIntentId,
      createdAt: new Date().toISOString(),
    };
  }
}
