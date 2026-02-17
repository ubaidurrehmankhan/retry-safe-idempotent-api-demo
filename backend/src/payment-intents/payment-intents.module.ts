import { Module } from '@nestjs/common';
import { PaymentIntentsController } from './payment-intents.controller';
import { PaymentIntentsService } from './payment-intents.service';
import { IdempotencyService } from './services/idempotency.service';
import { StripeService } from './services/stripe.service';

/**
 * API MASTERY: Modular Architecture
 *
 * Encapsulates the payment-intents domain with all its dependencies.
 *
 * BAD PRACTICE: Registering services at the app level creates tight
 * coupling and makes it hard to understand module boundaries.
 *
 * GOOD PRACTICE: Each domain module declares its own controllers,
 * services, and dependencies. This enables:
 * - Clear ownership and boundaries
 * - Easy testing with module isolation
 * - Simple refactoring and extraction
 */
@Module({
  controllers: [PaymentIntentsController],
  providers: [PaymentIntentsService, IdempotencyService, StripeService],
  exports: [PaymentIntentsService],
})
export class PaymentIntentsModule {}
