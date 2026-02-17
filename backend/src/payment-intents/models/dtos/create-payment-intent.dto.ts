import {
  IsNumber,
  IsString,
  IsOptional,
  Min,
  MaxLength,
  IsIn,
} from 'class-validator';

/**
 * Supported currency codes (ISO 4217).
 */
const SUPPORTED_CURRENCIES = ['usd', 'eur', 'gbp', 'cad', 'aud'] as const;

/**
 * Minimum payment amount in cents.
 */
const MINIMUM_AMOUNT_CENTS = 50;

/**
 * Maximum description length.
 */
const MAX_DESCRIPTION_LENGTH = 500;

/**
 * API MASTERY: Edge Validation (Fail Fast)
 *
 * Validates input at API boundary before any business logic executes.
 *
 * BAD PRACTICE: Validating deep in business logic wastes resources
 * and makes error handling inconsistent.
 * Example: Processing 50 lines of code before checking if amount < 50.
 *
 * GOOD PRACTICE: Use class-validator decorators to validate at controller level.
 * Invalid requests are rejected immediately with clear error messages.
 *
 * @example
 * // Valid request
 * { "amount": 1000, "currency": "usd", "description": "Order #123" }
 *
 * // Invalid request - rejected at boundary
 * { "amount": 10, "currency": "xyz" }
 * // Response: 400 Bad Request with validation details
 */
export class CreatePaymentIntentDto {
  /**
   * Payment amount in cents.
   * Must be at least 50 cents to cover processing fees.
   */
  @IsNumber({}, { message: 'amount must be a valid number' })
  @Min(MINIMUM_AMOUNT_CENTS, { message: `amount must be at least ${MINIMUM_AMOUNT_CENTS} cents` })
  readonly amount!: number;

  /**
   * ISO 4217 currency code.
   * Supported: usd, eur, gbp, cad, aud.
   */
  @IsString({ message: 'currency must be a string' })
  @IsIn(SUPPORTED_CURRENCIES, {
    message: `currency must be one of: ${SUPPORTED_CURRENCIES.join(', ')}`,
  })
  readonly currency!: string;

  /**
   * Optional payment description.
   * Maximum 500 characters.
   */
  @IsOptional()
  @IsString({ message: 'description must be a string' })
  @MaxLength(MAX_DESCRIPTION_LENGTH, {
    message: `description must not exceed ${MAX_DESCRIPTION_LENGTH} characters`,
  })
  readonly description?: string;
}
