import { Button } from './ui/button';
import { Card, CardHeader, CardTitle, CardContent } from './ui/card';
import { PaymentAttemptHistoryItem, isSuccessResponse } from '../types/payment';

interface PaymentHistoryProps {
  readonly history: PaymentAttemptHistoryItem[];
  readonly onClearHistory: () => void;
}

const formatDateTime = (isoString: string): string => {
  return new Date(isoString).toLocaleString();
};

const formatAmount = (amount: number, currency: string): string => {
  return `${(amount / 100).toFixed(2)} ${currency.toUpperCase()}`;
};

const formatSimulation = (entry: PaymentAttemptHistoryItem): string => {
  if (!entry.simulationOptions) {
    return 'default';
  }
  const parts: string[] = [];
  if (entry.simulationOptions.delayMs !== undefined) {
    parts.push(`delay=${entry.simulationOptions.delayMs}ms`);
  }
  if (entry.simulationOptions.forceTimeout) {
    parts.push('force-timeout');
  }
  if (entry.simulationOptions.forceFailure) {
    parts.push('force-failure');
  }
  if (parts.length === 0) {
    return 'default';
  }
  return parts.join(', ');
};

export const PaymentHistory = ({
  history,
  onClearHistory,
}: PaymentHistoryProps): JSX.Element => {
  const entries = [...history].reverse();
  const summary = buildSummary(history);

  return (
    <Card className="mt-6">
      <CardHeader className="flex items-center justify-between gap-3">
        <CardTitle>Response History</CardTitle>
        <Button
          type="button"
          variant="outline"
          onClick={onClearHistory}
          disabled={history.length === 0}
          aria-label="Clear payment response history"
        >
          Clear
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <SummaryBox label="Attempts" value={summary.totalAttempts} />
          <SummaryBox label="Success" value={summary.successCount} />
          <SummaryBox label="Errors" value={summary.errorCount} />
          <SummaryBox label="Cached" value={summary.cachedCount} />
          <SummaryBox label="Unique Keys" value={summary.uniqueKeyCount} />
        </div>
        {entries.length === 0 && (
          <p className="text-sm text-gray-500">
            No attempts yet. Submit a payment to start tracking responses.
          </p>
        )}
        {entries.map((entry, index) => {
          const isSuccess = isSuccessResponse(entry.response);
          const statusLabel = isSuccess
            ? entry.response.data.status.toUpperCase()
            : entry.response.error.code;
          const statusClassName = isSuccess
            ? 'bg-green-100 text-green-800'
            : 'bg-red-100 text-red-800';
          return (
            <div
              key={`${entry.attemptedAt}-${entry.idempotencyKey}-${index}`}
              className="rounded-md border border-gray-200 p-3 bg-white"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-gray-500">
                  {formatDateTime(entry.attemptedAt)}
                </p>
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${statusClassName}`}
                >
                  {statusLabel}
                </span>
              </div>
              <dl className="mt-2 space-y-1">
                <HistoryRow
                  label="Amount"
                  value={formatAmount(entry.request.amount, entry.request.currency)}
                />
                <HistoryRow label="Latency" value={`${entry.latencyMs}ms`} />
                <HistoryRow label="Request ID" value={entry.response.meta.requestId} />
                <HistoryRow label="Key" value={entry.idempotencyKey} />
                <HistoryRow label="Scenario" value={formatSimulation(entry)} />
                {entry.response.meta.idempotent && (
                  <div className="pt-1">
                    <span className="inline-flex items-center rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800">
                      Cached response
                    </span>
                  </div>
                )}
              </dl>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
};

interface HistorySummary {
  readonly totalAttempts: number;
  readonly successCount: number;
  readonly errorCount: number;
  readonly cachedCount: number;
  readonly uniqueKeyCount: number;
}

const buildSummary = (history: PaymentAttemptHistoryItem[]): HistorySummary => {
  const successCount = history.filter((item) => {
    return isSuccessResponse(item.response);
  }).length;
  const errorCount = history.length - successCount;
  const cachedCount = history.filter((item) => {
    return item.response.meta.idempotent === true;
  }).length;
  const uniqueKeyCount = new Set(history.map((item) => item.idempotencyKey)).size;
  return {
    totalAttempts: history.length,
    successCount,
    errorCount,
    cachedCount,
    uniqueKeyCount,
  };
};

interface HistoryRowProps {
  readonly label: string;
  readonly value: string;
}

const HistoryRow = ({ label, value }: HistoryRowProps): JSX.Element => {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-xs text-gray-500">{label}</dt>
      <dd className="max-w-[70%] break-all text-right text-xs font-medium text-gray-800">
        {value}
      </dd>
    </div>
  );
};

interface SummaryBoxProps {
  readonly label: string;
  readonly value: number;
}

const SummaryBox = ({ label, value }: SummaryBoxProps): JSX.Element => {
  return (
    <div className="rounded-md border border-gray-200 bg-gray-50 px-2 py-2">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="text-sm font-semibold text-gray-900">{value}</p>
    </div>
  );
};
