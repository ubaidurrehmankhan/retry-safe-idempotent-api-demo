# Idempotent Payment Intent Demo (API + UI)

## What Problem This Assignment Solves
When clients retry a payment request because of slow networks, timeouts, or UI refreshes, the backend can accidentally create duplicate payments.

This assignment solves that by implementing **idempotent payment creation**:
- The client sends an `Idempotency-Key` for each payment operation.
- The backend processes the first request and caches the result.
- Repeated requests with the same key and same payload return the cached response instead of creating a duplicate side effect.
- Repeated requests with the same key but different payload are rejected (`422 IDEMPOTENCY_KEY_MISMATCH`).

## Solution Overview
This project contains:
- `backend` (NestJS): idempotency enforcement, validation, error mapping, request tracing, simulation controls.
- `frontend` (React + Vite): payment form, retry flow, history panel, batch-run scenarios.
- `docker-compose.yml`: runs backend and frontend together for local testing.

## Request Flow Diagram
```mermaid
flowchart TD
    A[User submits payment in UI] --> B[PaymentForm -> usePaymentIntent]
    B --> C[Generate or reuse Idempotency-Key]
    C --> D[api.createPaymentIntent sends POST /v1/payment-intents]
    D --> E[Controller + ValidationPipe validate headers/body]

    E --> F{Idempotency-Key present?}
    F -- No --> F1[400 error response]
    F -- Yes --> G{Same key used with different payload?}
    G -- Yes --> G1[422 IDEMPOTENCY_KEY_MISMATCH]
    G -- No --> H{Cached entry exists for key?}

    H -- Yes --> H1[Return cached PaymentIntent<br/>meta.idempotent=true]
    H -- No --> I[Call StripeService with simulation options]

    I --> J{Provider outcome}
    J -- Timeout --> J1[504 PROVIDER_TIMEOUT]
    J -- Declined --> J2[402 PAYMENT_FAILED]
    J -- Success --> K[Build PaymentIntent entity]

    K --> L[Save response in IdempotencyService cache]
    L --> M[Return success<br/>meta.idempotent=false]

    F1 --> N[Frontend shows PaymentStatus + append PaymentHistory]
    G1 --> N
    H1 --> N
    J1 --> N
    J2 --> N
    M --> N
```

## Core Features
- Create payment intent with strict DTO validation.
- Idempotency cache keyed by `Idempotency-Key`.
- Request hash comparison to detect key misuse.
- Stable response envelope for success/error.
- Request correlation ID (`X-Request-Id`) in response and metadata.
- Deterministic simulation controls:
  - delay
  - forced timeout
  - forced payment failure
- UI response history with summary counters (`Attempts`, `Success`, `Errors`, `Cached`, `Unique Keys`).

## API Endpoint
### `POST /v1/payment-intents`
Headers:
- `Idempotency-Key` (required)
- `X-Sim-Delay-Ms` (optional)
- `X-Sim-Force-Timeout` (optional, `true`)
- `X-Sim-Force-Failure` (optional, `true`)

Body:
```json
{
  "amount": 1000,
  "currency": "usd",
  "description": "Order #123"
}
```

Success (`201`):
```json
{
  "success": true,
  "data": {
    "id": "...",
    "amount": 1000,
    "currency": "usd",
    "status": "succeeded",
    "stripePaymentIntentId": "pi_mock_...",
    "createdAt": "..."
  },
  "meta": {
    "requestId": "...",
    "timestamp": "...",
    "idempotent": true
  }
}
```

Error examples:
- `400 VALIDATION_ERROR`
- `422 IDEMPOTENCY_KEY_MISMATCH`
- `402 PAYMENT_FAILED`
- `504 PROVIDER_TIMEOUT`

## How To Run The Application

## Option 1: Docker Compose (Recommended)
From project root:
```bash
docker compose up --build
```

Open:
- Frontend: `http://localhost:5173`
- Backend: `http://localhost:3000`
- Health: `http://localhost:3000/health`

Stop:
```bash
docker compose down
```

## Option 2: Run Locally Without Docker
Requirements:
- Node.js 20+
- npm

Backend:
```bash
cd backend
npm install
npm run start:dev
```

Frontend (new terminal):
```bash
cd frontend
npm install
npm run dev
```

If needed, set frontend API URL:
```bash
# frontend/.env
VITE_API_URL=http://localhost:3000
```

## How To Use The UI
1. Enter `Amount`, choose `Currency`, optional `Description`.
2. Optional: set `Custom Idempotency Key`.
3. Optional: configure scenario controls:
- `Simulated Delay (ms)`
- `Force provider timeout`
- `Force payment failure`
- `Batch Requests (N)`
- `Batch Key Strategy`
4. Submit (`Pay Now` or `Run Batch`).
5. Observe:
- Result card (success/error)
- Idempotency key banner
- Response history and summary counters

For full manual QA steps, see:
- `IDEMPOTENCY_TEST_CHECKLIST.md`

## Real-World Where These Rules Are Applied
Idempotency and retry safety are critical in:
- Payment APIs (charge/create/capture operations)
- Order creation endpoints
- Subscription billing flows
- Wallet debit/credit operations
- Inventory reservation APIs
- Webhook/event processing (deduplication)

Without these rules, repeated requests can create duplicate financial or business side effects.

## API Concepts Covered In This Assignment
- **Idempotency keys** and at-most-once semantics.
- **Request payload hashing** for mismatch protection.
- **Edge validation** with DTO + global validation pipe.
- **Consistent API envelopes** (`success`, `data/error`, `meta`).
- **HTTP semantics** with meaningful status codes.
- **Error normalization** across server and network failures.
- **Request correlation** using request IDs.
- **Deterministic fault injection** for manual testing.
- **Client-side retry strategy** with stable operation keys.
- **Batch/concurrency behavior observation** from UI history.

## Notes / Current Limits
- Idempotency store is currently in-memory; restarting backend clears cache.
- Parallel same-key requests can still race in this implementation (no in-flight lock).
- Intended for learning/demo; production systems should use persistent shared storage and locking.

## Useful Commands
```bash
# run backend tests
cd backend && npm test

# run e2e tests
cd backend && npm run test:e2e

# build frontend
cd frontend && npm run build
```
