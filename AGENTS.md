# Amkabin Pay — Agent Rules

Mandatory for every AI agent and human contributor. These rules override default agent habits. The product brief is the contract: a real, working M-Pesa payment platform (React + Express + PostgreSQL + Safaricom Daraja), not a prototype.

## 1. Read Order

1. Read this file at the start of every task.
2. Read any nested `AGENTS.md`, `README.md`, and migrations before touching that area.
3. Follow existing conventions. Never silently replace them.
4. If a rule conflicts with a direct user instruction, the user wins — state the deviation.

## 2. Mandatory Workflow

```
READ INSTRUCTIONS → IDENTIFY TASK → IDENTIFY + LOAD SKILLS
→ INVESTIGATE EXISTING CODE → PLAN → IMPLEMENT → TEST/VERIFY
→ REVIEW DIFF → COMMIT → REPORT
```

No step is optional, regardless of task size.

## 3. Skills

Before planning, inspect the available skill catalog and load every skill that applies:

| Task | Load |
|---|---|
| UI, pages, design system | frontend design, Tailwind, accessibility skills |
| React / TypeScript | React, TypeScript, React Router skills |
| API / backend | Node.js, Express, API design, security skills |
| Schema / queries | PostgreSQL, Prisma skills |
| Daraja / M-Pesa | API integration, payment, security skills |
| Tests | testing, Vitest, Supertest skills |
| PDF / charts | relevant document and visualization skills |

Check the catalog rather than assuming a skill is absent. If none applies, proceed with established engineering practice and say so.

## 4. Investigate First

- Read the current implementation, schema, and config before editing.
- Check whether the requested feature already exists; reuse working code.
- Map dependencies and regression risk.
- Never modify blindly, duplicate functionality, or rewrite working code for preference.

## 5. Stack and Layout

- `apps/customer/` — React + TypeScript + Vite + Tailwind CSS + React Router + Lucide (customer checkout only).
- `apps/admin/` — separate React + TypeScript + Vite + Tailwind CSS admin application.
- `apps/server/` — Node.js + Express + TypeScript + Prisma + PostgreSQL.
- npm workspaces; no alternate package manager without explicit approval.
- Brand assets: `apps/customer/src/assets/brand/` and `apps/admin/src/assets/brand/` (also copied to `public/brand/`). The official Amkabin logo must be used unmodified; never redraw, recolour, or stretch it. If missing, stop and ask.
- Secrets live only in `apps/server/.env` / hosting env. `.env` is git-ignored; `.env.example` is committed.

| Task | Command |
|---|---|
| Install | `npm install` |
| Dev (API + customer + admin) | `npm run dev` |
| Typecheck | `npm run typecheck` |
| Lint | `npm run lint` |
| Tests (server + customer) | `npm test` |
| Single test | `npm test -- path/to/file.test.ts` |
| File typecheck | `npx tsc --noEmit -p apps/server/tsconfig.json` |
| File lint | `npx eslint path/to/file.ts` |
| Build | `npm run build` |
| Migrate | `npm run db:migrate` |
| Generate client | `npm --workspace apps/server run db:generate` |

Root scripts must exist and do what this table says; update the table if scripts change.

## 6. Engineering Standards

- Strict TypeScript, no `any` escape hatches, no unchecked assertions on external data.
- Validate every request body/query/param at the boundary (Zod) and normalise Kenyan phone numbers to `2547XXXXXXXX` / `2541XXXXXXXX`.
- Route → service → Prisma. No business logic in routes, no raw SQL unless justified.
- Consistent API envelope: `{ success, data | error: { code, message } }`. Central error handler; no stack traces or secrets in responses.
- Money: `Prisma.Decimal(12, 2)`; validate `0 < amount ≤ configured Daraja limit`. Never use floats for money.
- Unique internal references and receipt numbers; M-Pesa receipt numbers come only from Daraja.
- Upsert customers by normalised phone; no duplicate customer rows.
- No dead code, no unused deps, no commented-out blocks, no stray `console.log`.

## 7. Payment Invariants (non-negotiable)

- An accepted STK Push request is **PENDING**, never success. Only a verified callback or STK Query result may move a transaction to `SUCCESS`/`FAILED`/`CANCELLED`/`TIMEOUT`.
- Status transitions are enforced server-side in one service; clients never submit statuses.
- Callbacks are idempotent: dedupe by `CheckoutRequestID`, persist the raw payload in `PaymentCallback`, and process inside a DB transaction with a conditional update (`WHERE status IN ('PENDING','PROCESSING')`).
- Generate the STK password from `shortcode + passkey + timestamp`; never log the passkey, consumer secret, token, or password.
- PAID stamp and receipts exist only for `SUCCESS` with an M-Pesa receipt number. Never fabricate one.
- Poll your own backend, not Daraja. Backend throttles STK Query per transaction.
- No M-Pesa PIN storage, no simulated success responses in application code (mocks belong in tests only and must be labelled).

## 8. Brand and UI

- Navy `#061528` / `#041527`, secondary `#213B52`, cyan `#06CBF6`, white, workspace `#F4F8FB`.
- Green/red/amber only for success/failed/pending states. No purple, orange, or decorative gradients.
- Fintech-calm UI: consistent spacing, real empty/loading/error states, accessible contrast, keyboard-usable forms, mobile → desktop.
- Customer flow stays linear: phone → details → processing → outcome → receipt.

## 9. Security

- HTTP-only session cookies, bcrypt/Argon2 hashes, session expiry, CSRF protection on cookie-authenticated mutations, rate limits on auth and payment endpoints, strict CORS allowlist.
- Authorisation middleware on every `/api/admin/*` route; no admin data in customer responses.
- No secrets, tokens, or PINs in logs, commits, or client bundles.

## 10. Verification Gates

Before claiming completion:

1. `npm run typecheck` and `npm run lint` pass.
2. `npm test` passes — no skipped or silenced failures.
3. `npm run build` succeeds.
4. Changed flow exercised end to end (or blocker stated precisely).
5. No secret, debug artifact, or unrelated file in the diff.

Never say "works" because code was written. If it cannot be verified, report exactly what is unverified and why.

## 11. Git

- Commit after each completed, verified change set. Inspect `git status` and the diff first.
- Stage only task files. Never commit `.env`, `node_modules`, build output, logs, or temp files.
- Conventional subjects: `feat: implement STK Push initiation`, `fix: dedupe duplicate M-Pesa callbacks`.
- **No AI attribution.** No `Co-Authored-By` AI trailers, no "Generated with" footers, no tool names in messages.
- Never revert or overwrite unrelated user work. Never commit with failing tests.

## 12. Scope and Documentation

- Do exactly what was asked; no drive-by refactors or extra features.
- Cross-layer tasks get cross-layer fixes (schema + API + UI + tests), not a fake frontend.
- Documentation must describe only what exists. Update `README.md` when setup, env, or behaviour changes; record real architectural decisions; create no duplicate docs.

## 13. Completion Report

```
Implemented: <what shipped>
Files: <key paths>
Checks: typecheck / lint / test / build — <results>
Commit: <hash> <subject>
Remaining: <blockers, unverified items, external config needed>
```

Report honestly. A known gap is acceptable; a hidden one is not.
