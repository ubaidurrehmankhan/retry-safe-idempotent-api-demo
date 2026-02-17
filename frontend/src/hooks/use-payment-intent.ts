import { useState, useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import { api } from '../services/api';
import {
  BatchKeyStrategy,
  BatchKeyStrategyType,
  CreatePaymentIntentRequest,
  PaymentAttemptHistoryItem,
  PaymentSimulationOptions,
  PaymentIntentResponse,
  isSuccessResponse,
} from '../types/payment';

/**
 * API MASTERY: Deterministic Retry Behavior
 *
 * BAD PRACTICE: Generating new idempotency key on retry creates
 * duplicate payments when the original request actually succeeded.
 *
 * GOOD PRACTICE: Store idempotency key with the payment attempt,
 * reuse the same key for retries to ensure at-most-once semantics.
 */

/**
 * State for a payment attempt including idempotency key.
 */
interface PaymentAttempt {
  readonly request: CreatePaymentIntentRequest;
  readonly idempotencyKey: string;
  readonly simulationOptions?: PaymentSimulationOptions;
  readonly startedAtMs: number;
}

interface SubmitPaymentInput {
  readonly request: CreatePaymentIntentRequest;
  readonly simulationOptions?: PaymentSimulationOptions;
  readonly idempotencyKeyOverride?: string;
}

interface RunBatchInput {
  readonly request: CreatePaymentIntentRequest;
  readonly simulationOptions?: PaymentSimulationOptions;
  readonly requestCount: number;
  readonly keyStrategy: BatchKeyStrategyType;
  readonly idempotencyKeyOverride?: string;
}

/**
 * Return type for usePaymentIntent hook.
 */
interface UsePaymentIntentResult {
  readonly submitPayment: (input: SubmitPaymentInput) => void;
  readonly runBatch: (input: RunBatchInput) => Promise<void>;
  readonly retry: () => void;
  readonly reset: () => void;
  readonly clearHistory: () => void;
  readonly isLoading: boolean;
  readonly isSuccess: boolean;
  readonly isError: boolean;
  readonly response: PaymentIntentResponse | null;
  readonly idempotencyKey: string | null;
  readonly history: PaymentAttemptHistoryItem[];
}

/**
 * Hook for creating payment intents with idempotency support.
 *
 * API MASTERY: Stable Idempotency Key Per Payment Attempt
 *
 * This hook manages the idempotency key lifecycle:
 * 1. New key generated when submitPayment() is called
 * 2. Same key reused when retry() is called
 * 3. Key cleared when reset() is called for new payment
 *
 * BAD PRACTICE:
 * ```typescript
 * const handleRetry = () => {
 *   const newKey = crypto.randomUUID(); // Wrong! Creates duplicate
 *   mutate({ request, idempotencyKey: newKey });
 * };
 * ```
 *
 * GOOD PRACTICE:
 * ```typescript
 * const handleRetry = () => {
 *   mutate(lastAttempt); // Same key = idempotent retry
 * };
 * ```
 */
export const usePaymentIntent = (): UsePaymentIntentResult => {
  const [currentAttempt, setCurrentAttempt] = useState<PaymentAttempt | null>(
    null
  );
  const [response, setResponse] = useState<PaymentIntentResponse | null>(null);
  const [history, setHistory] = useState<PaymentAttemptHistoryItem[]>([]);
  const [isBatchLoading, setIsBatchLoading] = useState<boolean>(false);

  const mutation = useMutation({
    mutationFn: async (attempt: PaymentAttempt): Promise<PaymentIntentResponse> => {
      return api.createPaymentIntent({
        request: attempt.request,
        idempotencyKey: attempt.idempotencyKey,
        simulationOptions: attempt.simulationOptions,
      });
    },
    onSuccess: (data: PaymentIntentResponse, attempt: PaymentAttempt) => {
      setResponse(data);
      setHistory((previousHistory) => [
        ...previousHistory,
        buildHistoryItem(attempt, data),
      ]);
    },
    onError: () => {
      setResponse(null);
    },
  });

  /**
   * Submit a new payment with a fresh idempotency key.
   */
  const submitPayment = useCallback(
    (input: SubmitPaymentInput): void => {
      const idempotencyKey =
        resolveOptionalIdempotencyKey(input.idempotencyKeyOverride) ??
        api.generateIdempotencyKey();
      const attempt = buildAttempt({
        request: input.request,
        idempotencyKey,
        simulationOptions: input.simulationOptions,
      });
      setCurrentAttempt(attempt);
      setResponse(null);
      mutation.mutate(attempt);
    },
    [mutation]
  );

  const runBatch = useCallback(
    async (input: RunBatchInput): Promise<void> => {
      const normalizedCount = normalizeBatchCount(input.requestCount);
      const customKey = resolveOptionalIdempotencyKey(
        input.idempotencyKeyOverride
      );
      const sharedKey =
        input.keyStrategy === BatchKeyStrategy.SAME_KEY
          ? customKey ?? api.generateIdempotencyKey()
          : undefined;
      const attempts = Array.from({ length: normalizedCount }, () => {
        return buildAttempt({
          request: input.request,
          idempotencyKey: sharedKey ?? api.generateIdempotencyKey(),
          simulationOptions: input.simulationOptions,
        });
      });
      if (attempts.length === 0) {
        return;
      }
      setIsBatchLoading(true);
      setResponse(null);
      setCurrentAttempt(attempts[attempts.length - 1]);
      try {
        const responses = await Promise.all(
          attempts.map(async (attempt): Promise<PaymentIntentResponse> => {
            return api.createPaymentIntent({
              request: attempt.request,
              idempotencyKey: attempt.idempotencyKey,
              simulationOptions: attempt.simulationOptions,
            });
          })
        );
        const historyItems = responses.map((item, index) => {
          return buildHistoryItem(attempts[index], item);
        });
        setHistory((previousHistory) => [...previousHistory, ...historyItems]);
        setResponse(responses[responses.length - 1]);
      } finally {
        setIsBatchLoading(false);
      }
    },
    []
  );

  /**
   * Retry the last payment attempt with the same idempotency key.
   * This ensures duplicate requests return the cached response.
   */
  const retry = useCallback((): void => {
    if (!currentAttempt) {
      return;
    }
    const retryAttempt = buildAttempt({
      request: currentAttempt.request,
      idempotencyKey: currentAttempt.idempotencyKey,
      simulationOptions: currentAttempt.simulationOptions,
    });
    setCurrentAttempt(retryAttempt);
    mutation.mutate(retryAttempt);
  }, [currentAttempt, mutation]);

  /**
   * Reset state for a new payment attempt.
   * Clears the current idempotency key and response.
   */
  const reset = useCallback((): void => {
    setCurrentAttempt(null);
    setResponse(null);
    mutation.reset();
  }, [mutation]);

  const clearHistory = useCallback((): void => {
    setHistory([]);
  }, []);

  const isSuccess = response !== null && isSuccessResponse(response);
  const isError = response !== null && !isSuccessResponse(response);

  return {
    submitPayment,
    runBatch,
    retry,
    reset,
    clearHistory,
    isLoading: mutation.isPending || isBatchLoading,
    isSuccess,
    isError,
    response,
    idempotencyKey: currentAttempt?.idempotencyKey ?? null,
    history,
  };
};

const buildAttempt = (input: {
  readonly request: CreatePaymentIntentRequest;
  readonly idempotencyKey: string;
  readonly simulationOptions?: PaymentSimulationOptions;
}): PaymentAttempt => {
  return {
    request: input.request,
    idempotencyKey: input.idempotencyKey,
    simulationOptions: input.simulationOptions,
    startedAtMs: Date.now(),
  };
};

const buildHistoryItem = (
  attempt: PaymentAttempt,
  response: PaymentIntentResponse
): PaymentAttemptHistoryItem => {
  const completedAtMs = Date.now();
  return {
    attemptedAt: new Date(attempt.startedAtMs).toISOString(),
    completedAt: new Date(completedAtMs).toISOString(),
    latencyMs: completedAtMs - attempt.startedAtMs,
    idempotencyKey: attempt.idempotencyKey,
    request: attempt.request,
    simulationOptions: attempt.simulationOptions,
    response,
  };
};

const normalizeBatchCount = (inputCount: number): number => {
  if (!Number.isFinite(inputCount)) {
    return 2;
  }
  const flooredCount = Math.floor(inputCount);
  if (flooredCount < 2) {
    return 2;
  }
  if (flooredCount > 20) {
    return 20;
  }
  return flooredCount;
};

const resolveOptionalIdempotencyKey = (
  key: string | undefined
): string | undefined => {
  if (!key) {
    return undefined;
  }
  const trimmed = key.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  return trimmed;
};
