import { Controller, Get } from '@nestjs/common';

/**
 * Health check response structure.
 */
interface HealthCheckResponse {
  readonly status: string;
  readonly timestamp: string;
}

/**
 * Health check controller for monitoring and verification.
 */
@Controller('health')
export class HealthController {
  /**
   * Returns application health status.
   * @returns Health check response with status and timestamp
   */
  @Get()
  getHealth(): HealthCheckResponse {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }
}
