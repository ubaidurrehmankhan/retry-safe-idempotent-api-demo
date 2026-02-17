import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';

/**
 * API MASTERY: Request Correlation (Distributed Tracing)
 *
 * Unique ID per request for log correlation across services.
 *
 * BAD PRACTICE: Logs without correlation make debugging impossible.
 * Example: console.log('Payment created') - which request? which user?
 *
 * GOOD PRACTICE: Every log entry includes requestId, allowing you to
 * trace a single request through all services and log entries.
 *
 * This middleware:
 * 1. Generates a UUID for each incoming request
 * 2. Attaches it to the request object for downstream use
 * 3. Sets it in the response header for client correlation
 */

export const REQUEST_ID_HEADER = 'X-Request-Id';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
    }
  }
}

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    // Use existing request ID from header (for distributed tracing) or generate new one
    const requestId = (req.headers[REQUEST_ID_HEADER.toLowerCase()] as string) || uuidv4();

    // Attach to request object for use in controllers/services
    req.requestId = requestId;

    // Set response header for client correlation
    res.setHeader(REQUEST_ID_HEADER, requestId);

    next();
  }
}
