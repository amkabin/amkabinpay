# Amkabin Pay

Amkabin Pay is an M-Pesa payment platform owned by Amkabin Technologies Ltd., built on React, Express, PostgreSQL/Prisma and Safaricom Daraja. The customer checkout and the administration dashboard are **separate applications** sharing one backend, database and payment engine.

## Architecture

| App | Path | Local port | Responsibility |
|---|---|---|---|
| Customer | `apps/customer/` | `5173` | Linear phone → amount → processing → outcome → receipt flow. No admin links or controls. |
| Admin | `apps/admin/` | `5174` | Dedicated login, protected routes, KPIs, charts, transactions, customers, receipts, settings, monitoring. |
| API | `apps/server/` | `4000` | Auth, validation, STK Push, callbacks, reconciliation, reporting, PDF receipts. |

All authentication, authorisation and payment state transitions live in the backend. Date filters, charts and reports use East Africa Time (EAT, UTC+3).

## Prerequisites

- Node.js 20+
- PostgreSQL 14+
- Safaricom Daraja sandbox credentials (production requires Safaricom approval)

## Local Setup

```bash
npm install
cp apps/server/.env.example apps/server/.env
```

Fill in `apps/server/.env`:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `SESSION_SECRET` | 32+ random characters for admin session cookie security |
| `ADMIN_EMAIL`, `ADMIN_INITIAL_PASSWORD` | Initial administrator (12+ char password) |
| `DARAJA_ENVIRONMENT` | `sandbox` or `production` |
| `DARAJA_CONSUMER_KEY`, `DARAJA_CONSUMER_SECRET`, `DARAJA_SHORTCODE`, `DARAJA_PASSKEY` | Daraja credentials |
| `DARAJA_TRANSACTION_TYPE` | `CustomerPayBillOnline` (default) or `CustomerBuyGoodsOnline` |
| `DARAJA_CALLBACK_URL` | Public HTTPS URL ending in `/api/callbacks/mpesa` |
| `MAX_PAYMENT_AMOUNT` | Whole KES ceiling, max `250000` |
| `FRONTEND_URL`, `BACKEND_URL`, `ADMIN_URL` | CORS allowlist and public origins |
| `COMPANY_*` | Company details shown on receipts |

Then:

```bash
npm run db:migrate
npm --workspace apps/server run db:generate
npm run db:seed
npm run dev
```

Local URLs: customer `http://localhost:5173`, admin `http://localhost:5174`, API `http://localhost:4000`. The customer dev server proxies `/api` to `http://localhost:4000`; the admin dev server calls `VITE_API_URL` (defaults to `/api`, so set `VITE_API_URL=http://localhost:4000/api` in `apps/admin/.env.local` for local admin development).

## Commands

```bash
npm run dev          # API + customer + admin
npm run typecheck    # all three workspaces
npm run lint         # eslint apps/
npm test             # server + customer test suites
npm run build        # server + customer + admin
npm run db:migrate   # prisma migrate dev
npm run db:deploy    # prisma migrate deploy
npm run db:seed      # provision initial admin from env
```

## Payment Flow and Integrity

- Customer submits a Kenyan phone number and whole KES amount; both frontend and backend validate, and the backend normalises phones to `2547XXXXXXXX` / `2541XXXXXXXX`.
- References (`AMK-YYYYMMDD-NNNNNN`, `AMKNNNNNNNNN`) come from the atomic PostgreSQL `ReferenceCounter`; description is always `AMKABIN M-Pesa Payment`.
- `idempotencyKey` replays return the original transaction; reusing a key with different phone or amount returns `409 CONFLICT`.
- Daraja STK Push acceptance creates a **PENDING** transaction. `CheckoutRequestID` persistence is retried; if it cannot be persisted the request fails with `502` and the transaction is marked `FAILED` (no receipt).
- Callback dedupe key is SHA-256 of `CheckoutRequestID`; raw payloads are saved in `PaymentCallback`. Success callbacks are verified with STK Query before status becomes `SUCCESS`. Terminal states (`SUCCESS`, `FAILED`, `CANCELLED`, `TIMEOUT`) are immutable to ordinary callbacks.
- Internal receipts and the `PAID` stamp exist only for `SUCCESS` transactions with an M-Pesa receipt number from Daraja. Money uses `Decimal(12,2)`.
- `GET /api/payments/:id/poll` reads local state only; admin reconciliation (`POST /api/admin/reconcile`) performs throttled STK Query for `CANCELLED`/`TIMEOUT` results without fabricating receipts.
- Operational events are written to `PaymentEvent` and structured logs without secrets.

## Admin Authentication and Metrics

- Admin login uses bcrypt hashes, HTTP-only sessions backed by `Session` tokens (SHA-256 hashed at rest, 8-hour expiry), login rate limiting and `X-CSRF-Token` double-submit protection on cookie-authenticated mutations.
- Production uses `SameSite=None; Secure` so the separate admin frontend on a different HTTPS subdomain can send credentials cross-origin; CORS is restricted to `FRONTEND_URL` and `ADMIN_URL`.
- KPI definitions: volume is the sum of `confirmedAmount` (fallback `amount`) for `SUCCESS` only; `FAILED`, `CANCELLED`, `TIMEOUT` and `PENDING`/`PROCESSING` are counted separately; success/failure rates and averages are computed over the selected range, while today/week/month volumes are always current in EAT.
