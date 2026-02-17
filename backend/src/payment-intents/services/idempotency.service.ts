import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'crypto';
import {
  IdempotencyCacheEntry,
  PaymentIntent,
} from '../models/types/payment-intent.type';
import { CreatePaymentIntentDto } from '../models/dtos/create-payment-intent.dto';

/**
 * Cache TTL in milliseconds (24 hours).
 * Entries older than this will be considered expired.
 */
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * API MASTERY: Idempotency (At-Most-Once Semantics)
 *
 * Ensures duplicate requests produce the same result without side effects.
 *
 * BAD PRACTICE: Processing every POST request creates duplicate payments
 * when clients retry due to network timeouts or errors.
 *
 * GOOD PRACTICE: Cache responses by idempotency key and return cached
 * response for duplicate requests. Also validate that the request body
 * matches the original to prevent accidental key reuse.
 *
 * This service provides:
 * 1. In-memory cache for idempotency responses
 * 2. Request hash validation to detect mismatched requests
 * 3. TTL-based cache expiration (24 hours)
 */
@Injectable()
export class IdempotencyService {
  private readonly logger = new Logger(IdempotencyService.name);
  private readonly cache = new Map<string, IdempotencyCacheEntry>();

  /**
   * Retrieves cached entry for an idempotency key.
   * @param idempotencyKey - Unique key for this payment attempt
   * @returns Cached entry or undefined if not found/expired
   */
  getEntry(idempotencyKey: string): IdempotencyCacheEntry | undefined {
    const entry = this.cache.get(idempotencyKey);
    if (!entry) {
      return undefined;
    }
    if (this.isExpired(entry)) {
      this.cache.delete(idempotencyKey);
      this.logCacheEvent('cache_expired', idempotencyKey);
      return undefined;
    }
    return entry;
  }

  /**
   * Stores response in cache with request hash for future validation.
   * @param idempotencyKey - Unique key for this payment attempt
   * @param dto - Original request DTO for hash generation
   * @param response - Payment intent response to cache
   */
  setEntry(
    idempotencyKey: string,
    dto: CreatePaymentIntentDto,
    response: PaymentIntent,
  ): void {
    const entry: IdempotencyCacheEntry = {
      requestHash: this.computeHash(dto),
      response,
      cachedAt: new Date().toISOString(),
    };
    this.cache.set(idempotencyKey, entry);
    this.logCacheEvent('cache_set', idempotencyKey);
  }

  /**
   * Validates that current request matches the cached request.
   * Prevents accidental reuse of idempotency keys with different payloads.
   * @param idempotencyKey - Unique key for this payment attempt
   * @param dto - Current request DTO to validate
   * @returns True if request matches cached request, false otherwise
   */
  isRequestMatch(idempotencyKey: string, dto: CreatePaymentIntentDto): boolean {
    const entry = this.cache.get(idempotencyKey);
    if (!entry) {
      return true;
    }
    const currentHash = this.computeHash(dto);
    const isMatch = entry.requestHash === currentHash;
    if (!isMatch) {
      this.logCacheEvent('cache_mismatch', idempotencyKey);
    }
    return isMatch;
  }

  /**
   * Computes SHA-256 hash of request DTO for comparison.
   * @param dto - Request DTO to hash
   * @returns Hex-encoded hash string
   */
  private computeHash(dto: CreatePaymentIntentDto): string {
    const normalized = JSON.stringify({
      amount: dto.amount,
      currency: dto.currency.toLowerCase(),
      description: dto.description || '',
    });
    return createHash('sha256').update(normalized).digest('hex');
  }

  /**
   * Checks if cache entry has expired based on TTL.
   * @param entry - Cache entry to check
   * @returns True if entry is expired
   */
  private isExpired(entry: IdempotencyCacheEntry): boolean {
    const cachedTime = new Date(entry.cachedAt).getTime();
    const now = Date.now();
    return now - cachedTime > CACHE_TTL_MS;
  }

  /**
   * Logs cache events with structured format.
   * @param event - Event type (cache_set, cache_expired, cache_mismatch)
   * @param idempotencyKey - Associated idempotency key
   */
  private logCacheEvent(event: string, idempotencyKey: string): void {
    this.logger.log(
      JSON.stringify({
        event,
        idempotencyKey,
        cacheSize: this.cache.size,
        timestamp: new Date().toISOString(),
      }),
    );
  }
}
