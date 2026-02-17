import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { RequestIdMiddleware } from './middlewares/request-id.middleware';
import { LoggingInterceptor } from './interceptors/logging.interceptor';
import { HttpExceptionFilter } from './filters/http-exception.filter';

/**
 * API MASTERY: Core Module Pattern
 *
 * Centralizes registration of global cross-cutting concerns:
 * - Middleware (request ID generation)
 * - Interceptors (logging)
 * - Filters (exception handling)
 *
 * BAD PRACTICE: Registering middleware/filters scattered across multiple modules
 * makes it hard to understand the request processing pipeline.
 *
 * GOOD PRACTICE: Single CoreModule that clearly shows all global handlers,
 * making the request lifecycle transparent and maintainable.
 */
@Module({
  providers: [
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: LoggingInterceptor,
    },
  ],
})
export class CoreModule implements NestModule {
  /**
   * Configures middleware for all routes.
   * @param consumer - Middleware consumer for registration
   */
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
