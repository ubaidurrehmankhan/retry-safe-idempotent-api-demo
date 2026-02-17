import { Button } from './ui/button';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from './ui/card';
import {
  PaymentIntentResponse,
  isSuccessResponse,
  PaymentIntentStatus,
} from '../types/payment';

/**
 * PaymentStatus component props.
 */
interface PaymentStatusProps {
  readonly response: PaymentIntentResponse;
  readonly idempotencyKey: string | null;
  readonly onRetry: () => void;
  readonly onNewPayment: () => void;
  readonly isLoading: boolean;
}

/**
 * Format amount from cents to currency display.
 */
const formatAmount = (cents: number, currency: string): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
  }).format(cents / 100);
};

/**
 * Format date string to readable format.
 */
const formatDate = (isoString: string): string => {
  return new Date(isoString).toLocaleString();
};

/**
 * PaymentStatus component displaying payment result.
 *
 * API MASTERY: Deterministic Retry Behavior
 *
 * BAD PRACTICE: Retry button generates new idempotency key,
 * potentially creating duplicate payments.
 *
 * GOOD PRACTICE: Retry reuses the same idempotency key,
 * ensuring the same response is returned for duplicate requests.
 * The `meta.idempotent` flag indicates a cached response.
 */
export const PaymentStatus = ({
  response,
  idempotencyKey,
  onRetry,
  onNewPayment,
  isLoading,
}: PaymentStatusProps): JSX.Element => {
  if (isSuccessResponse(response)) {
    const { data, meta } = response;
    const isSucceeded = data.status === PaymentIntentStatus.SUCCEEDED;
    const isPending = data.status === PaymentIntentStatus.PENDING;

    return (
      <Card>
        <CardHeader>
          <CardTitle>
            {isSucceeded && (
              <span className="flex items-center gap-2 text-green-600">
                <SuccessIcon />
                Payment Successful
              </span>
            )}
            {isPending && (
              <span className="flex items-center gap-2 text-yellow-600">
                <PendingIcon />
                Payment Pending
              </span>
            )}
            {!isSucceeded && !isPending && (
              <span className="flex items-center gap-2 text-red-600">
                <ErrorIcon />
                Payment Failed
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="space-y-3">
            <DetailRow label="Amount" value={formatAmount(data.amount, data.currency)} />
            <DetailRow label="Payment ID" value={data.id} />
            <DetailRow label="Stripe ID" value={data.stripePaymentIntentId} />
            {data.description && (
              <DetailRow label="Description" value={data.description} />
            )}
            <DetailRow label="Created" value={formatDate(data.createdAt)} />
            <DetailRow label="Request ID" value={meta.requestId} />
            {meta.idempotent && (
              <div className="pt-2">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                  Cached Response (Idempotent)
                </span>
              </div>
            )}
          </dl>
        </CardContent>
        <CardFooter>
          <Button
            type="button"
            variant="primary"
            onClick={onNewPayment}
            className="w-full"
            aria-label="Start a new payment"
          >
            New Payment
          </Button>
        </CardFooter>
      </Card>
    );
  }

  const { error, meta } = response;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <span className="flex items-center gap-2 text-red-600">
            <ErrorIcon />
            Payment Error
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="bg-red-50 border border-red-200 rounded-md p-4 mb-4">
          <p className="text-sm font-medium text-red-800">{error.code}</p>
          <p className="text-sm text-red-700 mt-1">{error.message}</p>
          {error.details && (
            <pre className="text-xs text-red-600 mt-2 overflow-auto">
              {JSON.stringify(error.details, null, 2)}
            </pre>
          )}
        </div>
        <dl className="space-y-3">
          <DetailRow label="Request ID" value={meta.requestId} />
          {idempotencyKey && (
            <DetailRow label="Idempotency Key" value={idempotencyKey} />
          )}
        </dl>
      </CardContent>
      <CardFooter className="flex gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={onRetry}
          isLoading={isLoading}
          className="flex-1"
          aria-label="Retry the payment with the same idempotency key"
        >
          Retry
        </Button>
        <Button
          type="button"
          variant="primary"
          onClick={onNewPayment}
          disabled={isLoading}
          className="flex-1"
          aria-label="Start a new payment with a new idempotency key"
        >
          New Payment
        </Button>
      </CardFooter>
    </Card>
  );
};

/**
 * Detail row component for displaying key-value pairs.
 */
interface DetailRowProps {
  readonly label: string;
  readonly value: string;
}

const DetailRow = ({ label, value }: DetailRowProps): JSX.Element => {
  return (
    <div className="flex justify-between">
      <dt className="text-sm text-gray-500">{label}</dt>
      <dd className="text-sm font-medium text-gray-900 text-right break-all max-w-[60%]">
        {value}
      </dd>
    </div>
  );
};

/**
 * Success checkmark icon.
 */
const SuccessIcon = (): JSX.Element => (
  <svg
    className="h-5 w-5"
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M5 13l4 4L19 7"
    />
  </svg>
);

/**
 * Pending clock icon.
 */
const PendingIcon = (): JSX.Element => (
  <svg
    className="h-5 w-5"
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
    />
  </svg>
);

/**
 * Error X icon.
 */
const ErrorIcon = (): JSX.Element => (
  <svg
    className="h-5 w-5"
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M6 18L18 6M6 6l12 12"
    />
  </svg>
);
