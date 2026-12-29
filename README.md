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

## Public Deployment

AmkabinPay is deployed with free-tier services and provider subdomains — no custom domain required. The backend stays as Express + TypeScript + Prisma (it is **not** migrated to Cloudflare Workers, because the standard pg driver, `pdfkit`, and Express `app.listen` are incompatible with Workers).

### Hosting architecture

| Component | Provider | Public URL (example) |
|---|---|---|
| Customer frontend | Cloudflare Pages | `https://amkabinpay.pages.dev` |
| Admin frontend | Cloudflare Pages | `https://amkabinpay-admin.pages.dev` |
| Backend API | Render | `https://amkabin-pay-api.onrender.com` |
| PostgreSQL | Neon | `*.neon.tech` |
| Uptime monitoring | UptimeRobot | — |

Subdomain availability must be confirmed when you create the Pages projects.

### Required accounts (create these yourself)

- **Cloudflare** — for two Pages projects (customer, admin)
- **Render** — for the backend web service
- **Neon** — for the PostgreSQL database
- **UptimeRobot** — for uptime monitoring
- **Safaricom Daraja developer portal** — for sandbox callback URL registration (credentials unchanged)

### Neon database setup

1. Create a Neon project and a database.
2. Copy the **pooled** connection string (`...-pooler...`) as `DATABASE_URL` for application runtime.
3. Copy the **direct** (non-pooled) connection string as `DIRECT_URL` for Prisma migrations (DDL cannot run through PgBouncer).
4. Never expose either value in source control.

### Render backend deployment

1. Create a new **Web Service** on Render, connect the GitHub repo, and apply `render.yaml` (or create the service manually with the same settings).
2. Build command: `npm install --include=dev && npx prisma generate --schema apps/server/prisma/schema.prisma && npm --workspace apps/server run build`
3. Start command: `npm --workspace apps/server run start`
4. Health check path: `/health` (returns HTTP 200, read-only, does not initiate payments or modify transactions).
5. Set all backend environment variables (see table below) as manual env vars / secrets in Render. Mark sensitive values as secret.
6. In the Render shell, run:
   - `npx prisma generate --schema apps/server/prisma/schema.prisma`
   - `npx prisma migrate deploy --schema apps/server/prisma/schema.prisma`
   - `npx tsx prisma/seed.ts`
7. The seed command creates the initial admin from `ADMIN_EMAIL` and `ADMIN_INITIAL_PASSWORD`. The password is not logged.

### Cloudflare Pages frontend deployment

Create one Pages project per app, connect the same GitHub repo:

- **Customer**: build command `npm install --include=dev && npm --workspace apps/customer run build`, publish directory `apps/customer/dist`, env var `VITE_API_URL=https://<render-api>.onrender.com/api`
- **Admin**: build command `npm install --include=dev && npm --workspace apps/admin run build`, publish directory `apps/admin/dist`, env var `VITE_API_URL=https://<render-api>.onrender.com/api`

Both apps must point at the same backend so they share one database and payment flow.

### Environment variables

| Variable | Where | Notes |
|---|---|---|
| `NODE_ENV` | Backend | `production` |
| `PORT` | Backend | Render supplies this |
| `DATABASE_URL` | Backend + Neon | Pooled Neon connection string (runtime) |
| `DIRECT_URL` | Backend + Neon | Direct Neon connection string (migrations only) |
| `FRONTEND_URL` | Backend | Customer Pages URL (CORS allowlist) |
| `ADMIN_URL` | Backend | Admin Pages URL (CORS allowlist) |
| `DARAJA_ENVIRONMENT` | Backend | `sandbox` |
| `DARAJA_CONSUMER_KEY` | Backend secret | Existing sandbox key, unchanged |
| `DARAJA_CONSUMER_SECRET` | Backend secret | Existing sandbox secret, unchanged |
| `DARAJA_SHORTCODE` | Backend | Sandbox shortcode |
| `DARAJA_PASSKEY` | Backend secret | Existing sandbox passkey, unchanged |
| `DARAJA_TRANSACTION_TYPE` | Backend | `CustomerPayBillOnline` |
| `MAX_PAYMENT_AMOUNT` | Backend | `250000` |
| `DARAJA_CALLBACK_URL` | Backend + Daraja portal | `https://<render-api>.onrender.com/api/callbacks/mpesa`; register in the Daraja developer portal |
| `SESSION_SECRET` | Backend secret | 32+ random characters |
| `ADMIN_EMAIL` | Backend | Initial admin email |
| `ADMIN_INITIAL_PASSWORD` | Backend secret | 12+ characters, used once by `db:seed` |
| `COMPANY_NAME`, `COMPANY_EMAIL`, `COMPANY_PHONE`, `COMPANY_ADDRESS` | Backend | Shown on receipts |
| `VITE_API_URL` | Customer + Admin Pages | Backend API URL ending in `/api` |

Never commit `.env` or credentials. `.env` is gitignored; `.env.example` is committed without real values.

### Daraja sandbox callback

The callback route is `POST /api/callbacks/mpesa` on the backend. Set `DARAJA_CALLBACK_URL` to `https://<render-api>.onrender.com/api/callbacks/mpesa` and register that same URL in the Safaricom Daraja developer portal for your sandbox app. Do not use `localhost` or a tunnel as the permanent callback URL. Do not claim the callback is registered until you have done it in the portal.

### Uptime monitoring (UptimeRobot)

1. Create a UptimeRobot monitor (HTTP type) targeting `https://<render-api>.onrender.com/health`.
2. Use the shortest interval available on your UptimeRobot plan (free plan is typically 5 minutes).
3. Configure downtime notifications (email) in UptimeRobot.
4. The `/health` endpoint is read-only: it never initiates payments or modifies transactions.

### Render inactivity and Neon cold start limitations

- **Render free tier**: web services can spin down after a period of inactivity. External monitoring (e.g. UptimeRobot every 5 minutes) may keep the service awake, but this is not guaranteed by Render. The first request after spin-down has a cold start (tens of seconds). The monitoring system remains useful for detecting downtime even when the service sleeps.
- **Neon free tier**: compute can suspend after inactivity, causing a cold start (typically under a second to a few seconds) on the first database query. Consider disabling scale-to-zero or setting a minimum compute in Neon if you need lower latency for payment processing.
- **Paid upgrade**: if you need guaranteed availability, upgrade the Render web service to a paid type (no spin-down) and/or Neon to a paid compute with scale-to-zero disabled.

Do not implement mechanisms intended to bypass provider restrictions. Monitoring is for downtime detection, not for guaranteeing uptime on free infrastructure.

## Verification before declaring readiness

Run locally (or after deploy):
```
npm run typecheck
npm run lint
npm test
npm run build
```
Then test the public URLs: API health, customer payment initiation, admin login/dashboard, database connectivity, Daraja sandbox STK Push, callback processing, idempotency, receipt generation, and uptime monitor alerting. Do not simulate successful payments or claim a real callback test succeeded without evidence.
