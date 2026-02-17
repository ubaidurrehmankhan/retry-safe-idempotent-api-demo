import axios, { AxiosError, AxiosInstance } from 'axios';
import {
  CreatePaymentIntentRequest,
  PaymentSimulationOptions,
  PaymentIntent,
  ApiSuccessResponse,
  ApiErrorResponse,
  PaymentIntentResponse,
} from '../types/payment';

/**
 * API MASTERY: Centralized API Client Configuration
 *
 * BAD PRACTICE: Scattered axios calls with duplicated configuration
 * across components leads to inconsistent error handling and headers.
 *
 * GOOD PRACTICE: Single API client instance with centralized config,
 * interceptors for common concerns, and typed request/response methods.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

/**
 * Configured Axios instance for API requests.
 */
const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

/**
 * API MASTERY: Idempotency Key Generation
 *
 * BAD PRACTICE: Generating new UUID on every request causes duplicate
 * payments when client retries due to network issues.
 *
 * GOOD PRACTICE: Generate idempotency key once per payment attempt,
 * reuse the same key for retries to ensure at-most-once semantics.
 */
export const generateIdempotencyKey = (): string => {
  return crypto.randomUUID();
};

/**
 * Parameters for creating a payment intent.
 */
export interface CreatePaymentIntentParams {
  readonly request: CreatePaymentIntentRequest;
  readonly idempotencyKey: string;
  readonly simulationOptions?: PaymentSimulationOptions;
}

/**
 * API MASTERY: Typed API Methods with Proper Error Handling
 *
 * BAD PRACTICE: Swallowing errors or returning untyped responses
 * makes debugging difficult and leads to runtime crashes.
 *
 * GOOD PRACTICE: Strongly typed methods that preserve API response
 * structure, allowing callers to handle success/error uniformly.
 */
export const createPaymentIntent = async (
  params: CreatePaymentIntentParams
): Promise<PaymentIntentResponse> => {
  const { request, idempotencyKey, simulationOptions } = params;
  try {
    const response = await apiClient.post<ApiSuccessResponse<PaymentIntent>>(
      '/v1/payment-intents',
      request,
      {
        headers: {
          'Idempotency-Key': idempotencyKey,
          ...buildSimulationHeaders(simulationOptions),
        },
      }
    );
    return response.data;
  } catch (error) {
    return handleApiError(error);
  }
};

/**
 * API MASTERY: Error Response Normalization
 *
 * BAD PRACTICE: Different error shapes for network errors vs API errors
 * forces callers to handle multiple error formats.
 *
 * GOOD PRACTICE: Normalize all errors to the standard API error envelope,
 * providing consistent handling regardless of error source.
 */
const handleApiError = (error: unknown): ApiErrorResponse => {
  if (error instanceof AxiosError && error.response?.data) {
    return error.response.data as ApiErrorResponse;
  }
  if (error instanceof AxiosError && error.code === 'ECONNABORTED') {
    return {
      success: false,
      error: {
        code: 'PROVIDER_TIMEOUT',
        message: 'Request timed out. Please try again.',
      },
      meta: {
        requestId: 'unknown',
        timestamp: new Date().toISOString(),
      },
    };
  }
  if (error instanceof AxiosError && !error.response) {
    return {
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Network error. Please check your connection.',
      },
      meta: {
        requestId: 'unknown',
        timestamp: new Date().toISOString(),
      },
    };
  }
  return {
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred.',
    },
    meta: {
      requestId: 'unknown',
      timestamp: new Date().toISOString(),
    },
  };
};

const buildSimulationHeaders = (
  simulationOptions?: PaymentSimulationOptions
): Record<string, string> => {
  if (!simulationOptions) {
    return {};
  }
  const headers: Record<string, string> = {};
  if (simulationOptions.delayMs !== undefined) {
    headers['X-Sim-Delay-Ms'] = String(simulationOptions.delayMs);
  }
  if (simulationOptions.forceTimeout) {
    headers['X-Sim-Force-Timeout'] = 'true';
  }
  if (simulationOptions.forceFailure) {
    headers['X-Sim-Force-Failure'] = 'true';
  }
  return headers;
};

export const api = {
  createPaymentIntent,
  generateIdempotencyKey,
};
