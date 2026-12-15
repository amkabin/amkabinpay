# Amkabin Pay

Amkabin Pay is a working M-Pesa payment platform with a customer checkout flow and an admin dashboard.

- `client/` — React + TypeScript + Vite + Tailwind CSS + React Router
- `server/` — Node.js + Express + TypeScript + Prisma + PostgreSQL + Safaricom Daraja

## What Works

- Customer flow: phone number -> payment details -> STK Push request -> polling -> success/failure page -> PDF receipt for successful payments.
- M-Pesa STK Push initiation via Daraja (server-side only).
- Callback endpoint (`POST /api/callbacks/mpesa`) verifies/records callback payloads, is idempotent by `CheckoutRequestID`, and only marks transactions `SUCCESS` when a valid M-Pesa receipt number is present.
- Status polling endpoint (`GET /api/payments/:transactionId/poll`) checks local transaction state and throttled Daraja STK Query; it does not trust the client.
- Admin auth with HTTP-only session cookie, bcrypt password hashes, CSRF protection for cookie-authenticated mutations, and admin-only API routes.
- Admin dashboard pages for stats, transactions, customers, receipts, settings, and profile.

## Prerequisites

- Node.js 20+
- PostgreSQL
- Safaricom Daraja credentials (sandbox or production)

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create server env file:

```bash
cp server/.env.example server/.env
```

Fill in real values. Required:

- `DATABASE_URL`
- `SESSION_SECRET` (32+ chars)
- `ADMIN_EMAIL`
- `ADMIN_INITIAL_PASSWORD`
- Daraja values (`DARAJA_*`) for real STK Push

`DARAJA_CALLBACK_URL` must be a public HTTPS URL ending with `/api/callbacks/mpesa` for Safaricom callbacks.

3. Run migrations and generate Prisma client:

```bash
npm run db:migrate
npm --workspace server run db:generate
```

4. Seed the initial admin (uses `ADMIN_EMAIL` / `ADMIN_INITIAL_PASSWORD`):

```bash
npm run db:seed
```

5. Start dev servers:

```bash
npm run dev
```

- Web: `http://localhost:5173`
- API: `http://localhost:4000`

## Scripts

```bash
npm run dev          # run client + server
npm run typecheck    # typecheck server + client
npm run lint         # eslint
npm test             # server + client tests
npm run build        # server + client build
npm run db:migrate   # prisma migrate dev (server workspace)
npm run db:seed      # seed admin
```

## Payment Notes

- Accepted STK Push requests are stored as `PENDING` until Safaricom confirms via callback/STK query result.
- Receipt numbers are generated internally; M-Pesa receipt numbers are stored only from Daraja callback/query data.
- Money is stored as PostgreSQL decimal (`Decimal(12,2)`) and validated as whole KES amounts (1..250000).
- Do not commit `.env` or secrets.

## Verification

Run before shipping changes:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

Live Daraja end-to-end testing also requires valid Daraja credentials, a reachable public callback URL, and a running PostgreSQL database.
