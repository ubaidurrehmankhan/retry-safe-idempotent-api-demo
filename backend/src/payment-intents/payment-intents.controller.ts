import {
  Controller,
  Post,
  Body,
  Headers,
  Req,
  HttpStatus,
  HttpCode,
  BadRequestException,
  UnprocessableEntityException,
  HttpException,
  GatewayTimeoutException,
} from '@nestjs/common';
import { Request } from 'express';
import { CreatePaymentIntentDto } from './models/dtos/create-payment-intent.dto';
import { PaymentIntent } from './models/types/payment-intent.type';
import { PaymentIntentsService } from './payment-intents.service';
import {
  PaymentFailedError,
  ProviderTimeoutError,
  StripeSimulationOptions,
} from './services/stripe.service';
import {
  ApiSuccessResponse,
  createSuccessResponse,
} from '../shared/types/api-response.type';
import { ErrorCodes } from '../shared/types/error-codes.type';

/**
 * Idempotency key header name.
 */
const IDEMPOTENCY_KEY_HEADER = 'idempotency-key';
const SIMULATED_DELAY_HEADER = 'x-sim-delay-ms';
const FORCE_TIMEOUT_HEADER = 'x-sim-force-timeout';
const FORCE_FAILURE_HEADER = 'x-sim-force-failure';

/**
 * HTTP status code for payment required (402).
 */
const HTTP_PAYMENT_REQUIRED = 402;

interface SimulationHeaders {
  readonly simulatedDelayMsHeader: string | undefined;
  readonly forceTimeoutHeader: string | undefined;
  readonly forceFailureHeader: string | undefined;
}

/**
 * API MASTERY: Controller Responsibilities
 *
 * The controller handles:
 * 1. Header extraction and validation (Idempotency-Key)
 * 2. Request body validation (via DTO + ValidationPipe)
 * 3. Delegating to service for business logic
 * 4. Mapping service errors to HTTP exceptions
 * 5. Building standardized API responses
 *
 * BAD PRACTICE: Putting business logic in controllers makes code
 * untestable and creates tight coupling.
 *
 * GOOD PRACTICE: Controllers are thin - they validate input, call
 * services, and format output. All business logic lives in services.
 */
@Controller('v1/payment-intents')
export class PaymentIntentsController {
  constructor(private readonly paymentIntentsService: PaymentIntentsService) {}

  /**
   * Creates a new payment intent.
   * @param idempotencyKey - Unique key from header for idempotent requests
   * @param dto - Validated payment intent parameters
   * @param req - Express request for requestId access
   * @returns Standardized API response with payment intent data
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createPaymentIntent(
    @Headers(IDEMPOTENCY_KEY_HEADER) idempotencyKey: string | undefined,
    @Headers(SIMULATED_DELAY_HEADER) simulatedDelayMsHeader: string | undefined,
    @Headers(FORCE_TIMEOUT_HEADER) forceTimeoutHeader: string | undefined,
    @Headers(FORCE_FAILURE_HEADER) forceFailureHeader: string | undefined,
    @Body() dto: CreatePaymentIntentDto,
    @Req() req: Request,
  ): Promise<ApiSuccessResponse<PaymentIntent>> {
    this.validateIdempotencyKey(idempotencyKey);
    this.validateRequestMatch(idempotencyKey, dto);
    const simulationOptions = this.buildSimulationOptions({
      simulatedDelayMsHeader,
      forceTimeoutHeader,
      forceFailureHeader,
    });
    const result = await this.executePaymentCreation(
      idempotencyKey,
      dto,
      simulationOptions,
    );
    return createSuccessResponse(result.paymentIntent, req.requestId, result.isIdempotent);
  }

  /**
   * Validates that idempotency key header is present.
   * @param idempotencyKey - Header value to validate
   * @throws BadRequestException if header is missing
   */
  private validateIdempotencyKey(idempotencyKey: string | undefined): asserts idempotencyKey is string {
    if (!idempotencyKey) {
      throw new BadRequestException({
        message: 'Idempotency-Key header is required',
        error: ErrorCodes.MISSING_IDEMPOTENCY_KEY,
      });
    }
  }

  /**
   * Validates that request matches cached request for same idempotency key.
   * @param idempotencyKey - Key to check
   * @param dto - Current request body
   * @throws UnprocessableEntityException if request doesn't match
   */
  private validateRequestMatch(idempotencyKey: string, dto: CreatePaymentIntentDto): void {
    const isMatch = this.paymentIntentsService.isRequestMatch(idempotencyKey, dto);
    if (!isMatch) {
      throw new UnprocessableEntityException({
        message: 'Idempotency key has already been used with different request parameters',
        error: ErrorCodes.IDEMPOTENCY_KEY_MISMATCH,
      });
    }
  }

  /**
   * Executes payment creation with error mapping.
   * @param idempotencyKey - Idempotency key for request
   * @param dto - Payment parameters
   * @returns Payment creation result
   * @throws HttpException mapped from service errors
   */
  private async executePaymentCreation(
    idempotencyKey: string,
    dto: CreatePaymentIntentDto,
    simulationOptions?: StripeSimulationOptions,
  ): Promise<{ paymentIntent: PaymentIntent; isIdempotent: boolean }> {
    try {
      return await this.paymentIntentsService.createPaymentIntent(
        dto,
        idempotencyKey,
        simulationOptions,
      );
    } catch (error) {
      throw this.mapServiceError(error);
    }
  }

  private buildSimulationOptions(
    headers: SimulationHeaders,
  ): StripeSimulationOptions | undefined {
    const delayMs = this.parseDelayHeader(headers.simulatedDelayMsHeader);
    const forceTimeout = this.parseBooleanHeader(headers.forceTimeoutHeader);
    const forceFailure = this.parseBooleanHeader(headers.forceFailureHeader);
    const options: StripeSimulationOptions = {
      ...(delayMs !== undefined ? { delayMs } : {}),
      ...(forceTimeout ? { forceTimeout: true } : {}),
      ...(forceFailure ? { forceFailure: true } : {}),
    };
    if (Object.keys(options).length === 0) {
      return undefined;
    }
    return options;
  }

  private parseDelayHeader(value: string | undefined): number | undefined {
    if (!value) {
      return undefined;
    }
    const parsed = Number.parseInt(value, 10);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return undefined;
    }
    return parsed;
  }

  private parseBooleanHeader(value: string | undefined): boolean {
    return value?.toLowerCase() === 'true';
  }

  /**
   * Maps service errors to appropriate HTTP exceptions.
   * @param error - Error from service layer
   * @returns Mapped HttpException
   */
  private mapServiceError(error: unknown): HttpException {
    if (error instanceof PaymentFailedError) {
      return new HttpException(
        {
          message: error.message,
          error: ErrorCodes.PAYMENT_FAILED,
        },
        HTTP_PAYMENT_REQUIRED,
      );
    }
    if (error instanceof ProviderTimeoutError) {
      return new GatewayTimeoutException({
        message: error.message,
        error: ErrorCodes.PROVIDER_TIMEOUT,
      });
    }
    throw error;
  }
}
