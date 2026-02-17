import { useState, FormEvent, ChangeEvent } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from './ui/card';
import {
  BatchKeyStrategy,
  BatchKeyStrategyType,
  CreatePaymentIntentRequest,
  PaymentSimulationOptions,
} from '../types/payment';

/**
 * Supported currencies for payment.
 */
const SUPPORTED_CURRENCIES = ['usd', 'eur', 'gbp'] as const;

/**
 * Minimum amount in cents.
 */
const MIN_AMOUNT_CENTS = 50;

/**
 * Form validation errors.
 */
interface FormErrors {
  amount?: string;
  currency?: string;
}

interface PaymentFormSubmission {
  readonly request: CreatePaymentIntentRequest;
  readonly simulationOptions?: PaymentSimulationOptions;
  readonly idempotencyKeyOverride?: string;
}

interface PaymentBatchSubmission extends PaymentFormSubmission {
  readonly requestCount: number;
  readonly keyStrategy: BatchKeyStrategyType;
}

const MAX_BATCH_REQUESTS = 20;

/**
 * PaymentForm component props.
 */
interface PaymentFormProps {
  readonly onSubmit: (submission: PaymentFormSubmission) => void;
  readonly onRunBatch: (submission: PaymentBatchSubmission) => void;
  readonly isLoading: boolean;
  readonly isDisabled?: boolean;
}

/**
 * Payment form component for creating payment intents.
 *
 * API MASTERY: Edge Validation (Fail Fast)
 *
 * BAD PRACTICE: Sending invalid data to API and relying on server validation
 * wastes network requests and provides poor user experience.
 *
 * GOOD PRACTICE: Validate at the form level before submission,
 * providing immediate feedback to users.
 */
export const PaymentForm = ({
  onSubmit,
  onRunBatch,
  isLoading,
  isDisabled = false,
}: PaymentFormProps): JSX.Element => {
  const [amount, setAmount] = useState<string>('');
  const [currency, setCurrency] = useState<string>('usd');
  const [description, setDescription] = useState<string>('');
  const [customIdempotencyKey, setCustomIdempotencyKey] = useState<string>('');
  const [simulatedDelayMs, setSimulatedDelayMs] = useState<string>('');
  const [forceTimeout, setForceTimeout] = useState<boolean>(false);
  const [forceFailure, setForceFailure] = useState<boolean>(false);
  const [requestCount, setRequestCount] = useState<string>('1');
  const [keyStrategy, setKeyStrategy] = useState<BatchKeyStrategyType>(
    BatchKeyStrategy.SAME_KEY
  );
  const [errors, setErrors] = useState<FormErrors>({});

  /**
   * Validate form fields before submission.
   */
  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};
    const amountCents = Math.round(parseFloat(amount) * 100);
    if (!amount || isNaN(amountCents)) {
      newErrors.amount = 'Please enter a valid amount';
    } else if (amountCents < MIN_AMOUNT_CENTS) {
      newErrors.amount = `Minimum amount is $${(MIN_AMOUNT_CENTS / 100).toFixed(2)}`;
    }
    if (!SUPPORTED_CURRENCIES.includes(currency as typeof SUPPORTED_CURRENCIES[number])) {
      newErrors.currency = 'Please select a valid currency';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  /**
   * Handle form submission.
   */
  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (!validateForm()) {
      return;
    }
    const amountCents = Math.round(parseFloat(amount) * 100);
    const request: CreatePaymentIntentRequest = {
      amount: amountCents,
      currency,
      ...(description.trim() && { description: description.trim() }),
    };
    const parsedRequestCount = Number.parseInt(requestCount, 10);
    const normalizedRequestCount = normalizeRequestCount(parsedRequestCount);
    const simulationOptions = buildSimulationOptions();
    const idempotencyKeyOverride = resolveOptionalCustomKey(customIdempotencyKey);
    if (normalizedRequestCount > 1) {
      onRunBatch({
        request,
        simulationOptions,
        requestCount: normalizedRequestCount,
        keyStrategy,
        idempotencyKeyOverride,
      });
      return;
    }
    onSubmit({
      request,
      simulationOptions,
      idempotencyKeyOverride,
    });
  };

  /**
   * Handle amount input change.
   */
  const handleAmountChange = (event: ChangeEvent<HTMLInputElement>): void => {
    const value = event.target.value;
    if (value === '' || /^\d*\.?\d{0,2}$/.test(value)) {
      setAmount(value);
      if (errors.amount) {
        setErrors((prev) => ({ ...prev, amount: undefined }));
      }
    }
  };

  /**
   * Handle currency select change.
   */
  const handleCurrencyChange = (event: ChangeEvent<HTMLSelectElement>): void => {
    setCurrency(event.target.value);
    if (errors.currency) {
      setErrors((prev) => ({ ...prev, currency: undefined }));
    }
  };

  /**
   * Handle description input change.
   */
  const handleDescriptionChange = (event: ChangeEvent<HTMLInputElement>): void => {
    setDescription(event.target.value);
  };

  const handleCustomIdempotencyKeyChange = (
    event: ChangeEvent<HTMLInputElement>
  ): void => {
    setCustomIdempotencyKey(event.target.value);
  };

  const handleSimulatedDelayChange = (
    event: ChangeEvent<HTMLInputElement>
  ): void => {
    setSimulatedDelayMs(event.target.value);
  };

  const handleForceTimeoutChange = (
    event: ChangeEvent<HTMLInputElement>
  ): void => {
    setForceTimeout(event.target.checked);
  };

  const handleForceFailureChange = (
    event: ChangeEvent<HTMLInputElement>
  ): void => {
    setForceFailure(event.target.checked);
  };

  const handleRequestCountChange = (
    event: ChangeEvent<HTMLInputElement>
  ): void => {
    setRequestCount(event.target.value);
  };

  const handleKeyStrategyChange = (
    event: ChangeEvent<HTMLSelectElement>
  ): void => {
    setKeyStrategy(event.target.value as BatchKeyStrategyType);
  };

  const buildSimulationOptions = (): PaymentSimulationOptions | undefined => {
    const parsedDelayMs =
      simulatedDelayMs.trim() === ''
        ? undefined
        : Number.parseInt(simulatedDelayMs, 10);
    const delayMs =
      parsedDelayMs !== undefined && Number.isFinite(parsedDelayMs) && parsedDelayMs >= 0
        ? parsedDelayMs
        : undefined;
    const simulationOptions: PaymentSimulationOptions = {
      ...(delayMs !== undefined ? { delayMs } : {}),
      ...(forceTimeout ? { forceTimeout: true } : {}),
      ...(forceFailure ? { forceFailure: true } : {}),
    };
    if (Object.keys(simulationOptions).length === 0) {
      return undefined;
    }
    return simulationOptions;
  };

  const isFormDisabled = isLoading || isDisabled;
  const parsedRequestCount = Number.parseInt(requestCount, 10);
  const normalizedRequestCount = normalizeRequestCount(parsedRequestCount);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create Payment</CardTitle>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          <div className="flex gap-4">
            <div className="flex-1">
              <Input
                label="Amount"
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                onChange={handleAmountChange}
                error={errors.amount}
                disabled={isFormDisabled}
                aria-label="Payment amount in dollars"
              />
            </div>
            <div className="w-32">
              <label
                htmlFor="currency"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Currency
              </label>
              <select
                id="currency"
                value={currency}
                onChange={handleCurrencyChange}
                disabled={isFormDisabled}
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                tabIndex={0}
                aria-label="Select currency"
              >
                {SUPPORTED_CURRENCIES.map((curr) => (
                  <option key={curr} value={curr}>
                    {curr.toUpperCase()}
                  </option>
                ))}
              </select>
              {errors.currency && (
                <p className="mt-1 text-sm text-red-600" role="alert">
                  {errors.currency}
                </p>
              )}
            </div>
          </div>
          <Input
            label="Description (optional)"
            type="text"
            placeholder="Payment for order #123"
            value={description}
            onChange={handleDescriptionChange}
            disabled={isFormDisabled}
            aria-label="Payment description"
          />
          <Input
            label="Custom Idempotency Key (optional)"
            type="text"
            placeholder="Leave empty to auto-generate"
            value={customIdempotencyKey}
            onChange={handleCustomIdempotencyKeyChange}
            disabled={isFormDisabled}
            aria-label="Custom idempotency key"
          />
          <div className="rounded-md border border-gray-200 p-3 space-y-3 bg-gray-50">
            <h3 className="text-sm font-semibold text-gray-800">
              Scenario Controls (Optional)
            </h3>
            <Input
              label="Simulated Delay (ms)"
              type="number"
              min="0"
              step="100"
              placeholder="e.g. 1500"
              value={simulatedDelayMs}
              onChange={handleSimulatedDelayChange}
              disabled={isFormDisabled}
              aria-label="Simulated backend delay in milliseconds"
            />
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={forceTimeout}
                onChange={handleForceTimeoutChange}
                disabled={isFormDisabled}
                tabIndex={0}
                aria-label="Force provider timeout"
              />
              Force provider timeout
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={forceFailure}
                onChange={handleForceFailureChange}
                disabled={isFormDisabled}
                tabIndex={0}
                aria-label="Force payment failure"
              />
              Force payment failure
            </label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Batch Requests (N)"
                type="number"
                min="1"
                max="20"
                step="1"
                value={requestCount}
                onChange={handleRequestCountChange}
                disabled={isFormDisabled}
                aria-label="Number of requests to run"
              />
              <div>
                <label
                  htmlFor="batch-key-strategy"
                  className="block text-sm font-medium text-gray-700 mb-1"
                >
                  Batch Key Strategy
                </label>
                <select
                  id="batch-key-strategy"
                  value={keyStrategy}
                  onChange={handleKeyStrategyChange}
                  disabled={isFormDisabled}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  tabIndex={0}
                  aria-label="Batch key strategy"
                >
                  <option value={BatchKeyStrategy.SAME_KEY}>Same key</option>
                  <option value={BatchKeyStrategy.NEW_KEY_EACH}>
                    New key each
                  </option>
                </select>
              </div>
            </div>
          </div>
        </CardContent>
        <CardFooter>
          <Button
            type="submit"
            variant="primary"
            isLoading={isLoading}
            disabled={isFormDisabled}
            className="w-full"
          >
            {isLoading
              ? 'Processing...'
              : normalizedRequestCount > 1
                ? 'Run Batch'
                : 'Pay Now'}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
};

const normalizeRequestCount = (parsedValue: number): number => {
  if (!Number.isFinite(parsedValue) || parsedValue < 1) {
    return 1;
  }
  if (parsedValue > MAX_BATCH_REQUESTS) {
    return MAX_BATCH_REQUESTS;
  }
  return parsedValue;
};

const resolveOptionalCustomKey = (input: string): string | undefined => {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  return trimmed;
};
