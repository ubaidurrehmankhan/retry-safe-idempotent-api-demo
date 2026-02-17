import { PaymentForm } from './components/payment-form';
import { PaymentHistory } from './components/payment-history';
import { PaymentStatus } from './components/payment-status';
import { usePaymentIntent } from './hooks/use-payment-intent';

/**
 * Main App component for Payment Intent demo.
 *
 * API MASTERY: Idempotency User Experience
 *
 * This component demonstrates proper idempotency handling:
 * 1. Form submission generates a unique idempotency key
 * 2. Retry uses the SAME key (safe to retry)
 * 3. New Payment generates a FRESH key
 *
 * The UI clearly shows:
 * - Current idempotency key for debugging
 * - Whether response came from cache (idempotent flag)
 */
export const App = (): JSX.Element => {
  const {
    submitPayment,
    runBatch,
    retry,
    reset,
    clearHistory,
    isLoading,
    response,
    idempotencyKey,
    history,
  } = usePaymentIntent();

  const hasResponse = response !== null;

  return (
    <div className="min-h-screen bg-gray-100 py-8 px-4">
      <div className="max-w-2xl mx-auto">
        <header className="text-center mb-8">
          <h1 className="text-2xl font-bold text-gray-900">
            Payment Intent Demo
          </h1>
          <p className="text-sm text-gray-600 mt-2">
            Idempotent payment processing with retry support
          </p>
        </header>
        {!hasResponse ? (
          <PaymentForm
            onSubmit={submitPayment}
            onRunBatch={runBatch}
            isLoading={isLoading}
          />
        ) : (
          <PaymentStatus
            response={response}
            idempotencyKey={idempotencyKey}
            onRetry={retry}
            onNewPayment={reset}
            isLoading={isLoading}
          />
        )}
        {idempotencyKey && (
          <div className="mt-4 p-3 bg-gray-50 rounded-md border border-gray-200">
            <p className="text-xs text-gray-500">
              <span className="font-medium">Idempotency Key:</span>{' '}
              <code className="text-gray-700 break-all">{idempotencyKey}</code>
            </p>
          </div>
        )}
        <PaymentHistory
          history={history}
          onClearHistory={clearHistory}
        />
      </div>
    </div>
  );
};
