import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';

/**
 * Default port for the application.
 */
const DEFAULT_PORT = 3000;

/**
 * Bootstrap the NestJS application.
 *
 * Configures:
 * - CORS for frontend communication
 * - Logging for startup information
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const logger = new Logger('Bootstrap');
  const port = process.env.PORT || DEFAULT_PORT;
  app.enableCors({
    origin: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Idempotency-Key',
      'X-Request-Id',
      'X-Sim-Delay-Ms',
      'X-Sim-Force-Timeout',
      'X-Sim-Force-Failure',
    ],
    exposedHeaders: ['X-Request-Id'],
  });
  await app.listen(port);
  logger.log(`Application running on http://localhost:${port}`);
  logger.log(`Health check: http://localhost:${port}/health`);
}

bootstrap();
