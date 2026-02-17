import { Module, ValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { CoreModule } from './core/core.module';
import { PaymentIntentsModule } from './payment-intents/payment-intents.module';
import { HealthController } from './health.controller';

/**
 * Root application module.
 *
 * Composes the application from feature modules:
 * - CoreModule: Global middleware, filters, interceptors
 * - PaymentIntentsModule: Payment domain logic
 *
 * Registers global ValidationPipe for DTO validation.
 */
@Module({
  imports: [CoreModule, PaymentIntentsModule],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: {
          enableImplicitConversion: true,
        },
      }),
    },
  ],
})
export class AppModule {}
