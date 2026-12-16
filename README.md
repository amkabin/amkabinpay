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
- `MAX_PAYMENT_AMOUNT` (optional, defaults to `250000`; Daraja ceiling)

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
- Payment references come from a PostgreSQL atomic counter; M-Pesa receipt numbers are stored only from Daraja data.
- Repeating the same `idempotencyKey` returns the original transaction; reusing it with different phone/amount is rejected.
- Success callbacks are verified with STK Query before a transaction becomes `SUCCESS`. A transient query failure is retried on the next callback.
- Receipts and the `PAID` stamp exist only for `SUCCESS` transactions with an M-Pesa receipt number.
- Money is stored as PostgreSQL decimal (`Decimal(12,2)`) and validated as whole KES amounts up to `MAX_PAYMENT_AMOUNT`.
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

## Production Deployment (Free Tier)

Recommended stack: **Render** (backend web service + frontend static site) + **Neon** (free PostgreSQL). All provide public HTTPS and are commercially usable on free tiers.

### 1. Database (Neon)

1. Create a free project at [Neon](https://neon.tech).
2. Copy the production connection string (`DATABASE_URL`).
3. Add it as `DATABASE_URL` in the Render backend service env vars.

### 2. Backend (Render Web Service)

1. Connect your GitHub repository to Render.
2. Create a **Web Service** with:
   - Build command: `npm install && npx prisma generate && npm --workspace server run build`
   - Start command: `npx prisma migrate deploy && npm --workspace server run start`
   - Health check path: `/health`
   - Runtime: Node
3. Set these env vars (values you must supply):

| Variable | Value | Notes |
|---|---|---|
| `NODE_ENV` | `production` | |
| `DATABASE_URL` | `<neon connection string>` | From Neon |
| `FRONTEND_URL` | `https://<frontend>.onrender.com` | Your frontend URL |
| `BACKEND_URL` | `https://<backend>.onrender.com` | Your backend URL |
| `DARAJA_ENVIRONMENT` | `sandbox` | |
| `DARAJA_CONSUMER_KEY` | `<from Safaricom>` | **Required** — see below |
| `DARAJA_CONSUMER_SECRET` | `<from Safaricom>` | **Required** — see below |
| `DARAJA_SHORTCODE` | `174379` | Sandbox shortcode |
| `DARAJA_PASSKEY` | `<from Safaricom>` | Sandbox passkey |
| `DARAJA_TRANSACTION_TYPE` | `CustomerPayBillOnline` | |
| `MAX_PAYMENT_AMOUNT` | `250000` | Daraja ceiling |
| `DARAJA_CALLBACK_URL` | `https://<backend>.onrender.com/api/callbacks/mpesa` | Must be public HTTPS |
| `SESSION_SECRET` | `<32+ random chars>` | `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `ADMIN_EMAIL` | `<your email>` | Initial admin login |
| `ADMIN_INITIAL_PASSWORD` | `<12+ chars>` | Initial admin password |
| `COMPANY_NAME` | `Amkabin Technologies Ltd.` | |
| `COMPANY_EMAIL` | `support@amkabintech.co.ke` | |
| `COMPANY_PHONE` | `+254 700 000 000` | |
| `COMPANY_ADDRESS` | `Nairobi, Kenya` | |

### 3. Frontend (Render Static Site)

1. Create a **Static Site** connected to the same repository.
2. Build command: `npm install && npm --workspace client run build`
3. Publish directory: `client/dist`
4. Set env var:
   - `VITE_API_URL` = `https://<backend>.onrender.com/api`

### 4. Callback URL

Once the backend is live, set `DARAJA_CALLBACK_URL` to:
`https://<backend>.onrender.com/api/callbacks/mpesa`

This is the endpoint Safaricom calls for M-Pesa STK Push callbacks. It is publicly reachable, idempotent, and verifies results via STK Query.

### 5. Initial Administrator

After the backend deploys and migrations run, open the Render shell for the API service and run:

```bash
npx tsx prisma/seed.ts
```

This creates the admin account from `ADMIN_EMAIL` / `ADMIN_INITIAL_PASSWORD`. No public admin registration exists — the admin must be provisioned this way.

### 6. Daraja Credentials (still needed)

Sandbox credentials provided so far:
- Shortcode: `174379`
- Passkey: configured in local `.env` (not committed)

Still **missing** (do not fabricate, do not commit):
- `DARAJA_CONSUMER_KEY`
- `DARAJA_CONSUMER_SECRET`

Enter these in the Render backend service env vars, then redeploy. Sandbox STK Push testing can only be performed after they are configured.

## Free-Tier Notes

- Render free web services spin down after ~15 minutes of inactivity. The first request after spin-down is slow; Daraja callbacks may be retried by Safaricom.
- Neon free databases auto-suspend after inactivity and resume on connection.
- Production payments require Safaricom approval and production Daraja credentials.

