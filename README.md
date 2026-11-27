# Community Management

A mobile-first full-stack application for managing community finances, members, charges, payments, expenses, and activity history.

The system gives community managers a clear overview of the community fund and provides simple tools for handling daily financial activity.

## Features

- Community dashboard with:
  - Current balance
  - Open debts
  - Paid income
  - Total expenses
  - Community member count
- Community member management
- Guest management
- Creation of charges for members and guests
- Marking charges as paid
- Displaying each member's real open debt
- Expense creation and deletion
- Financial activity history
- Mobile-first interface
- Shared TypeScript types between the frontend and backend

## Tech Stack

### Frontend

- React
- TypeScript
- Vite
- Ant Design
- TanStack Query
- React Router
- SCSS Modules
- Axios

### Backend

- Node.js
- NestJS
- MongoDB
- Mongoose
- Swagger / OpenAPI
- Class Validator

### Development Tools

- Nx Monorepo
- ESLint
- Git

## Project Structure

```text
community-management/
├── apps/
│   ├── client/          # React frontend
│   ├── server/          # NestJS backend
│   ├── client-e2e/      # Frontend end-to-end tests
│   └── server-e2e/      # Backend end-to-end tests
├── libs/
│   └── shared-types/    # Shared TypeScript types
├── nx.json
├── package.json
└── README.md
```

## Main Business Flow

1. Add a community member or guest.
2. Create a financial charge for that payer.
3. View the open debt in the charges and members screens.
4. Mark the charge as paid.
5. Add or delete community expenses.
6. View the updated financial summary on the dashboard.
7. Review recorded actions in the history screen.

## Requirements

- Node.js **22.23.5**, pinned in `.nvmrc` (supported range: Node 22.13 or newer within Node 22).
- npm **10.9.9**, bundled with the pinned Node release (supported range: npm 10.x).
- A writable MongoDB replica set, or a dedicated replica-set development database with its own credentials. Standalone MongoDB is unsupported by M6.
- Git.

The pinned Node release satisfies the locked dependencies' declared Node requirements. Build/runtime verification is still required on your machine. No MongoDB installation or database reset is performed by these instructions.

## Installation

For a new checkout:

```bash
git clone --branch dev --single-branch https://github.com/ruviRedner/CommunityManagement.git
cd CommunityManagement
```

If you use nvm and the pinned Node version is already installed:

```bash
nvm use
node --version
npm --version
```

Otherwise select/install the exact version from `.nvmrc` using your preferred Node version manager. Install the locked project dependencies when authorized:

```bash
npm ci
```

`npm ci` installs from `package-lock.json` and replaces any existing `node_modules`; it should not update dependency resolutions. Do not use `npm update` as a setup step.

## Environment configuration

From the repository root, copy each example only if the destination does not already exist (POSIX shell):

```bash
if [ ! -e apps/server/.env ]; then cp apps/server/.env.example apps/server/.env; fi
if [ ! -e apps/client/.env ]; then cp apps/client/.env.example apps/client/.env; fi
```

On Windows, copy the same two files manually without overwriting existing settings. The examples contain local placeholders, not credentials. Real `.env` files stay ignored by Git.

| Variable | Required | Example / behavior |
| --- | --- | --- |
| `MONGODB_URI` | Server, outside test mode | `mongodb://127.0.0.1:27017/community_management_dev` |
| `PORT` | No | Server defaults to `3000`; use `3001` for a separate test server |
| `VITE_BASE_URL` | Client | `http://localhost:3000/api`; include `/api` |
| `NODE_ENV` | Only to select test mode explicitly | Set `test` when starting an isolated test server; ordinary Nx development commands need no override |
| `TEST_MONGODB_URI` | Server when `NODE_ENV=test` | Explicit dedicated database, e.g. `mongodb://127.0.0.1:27017/community_management_test` |

The server loads `apps/server/.env`; Vite loads client environment files from `apps/client`. Run commands from the repository root. Exported process variables take precedence over `.env`, so check your terminal configuration if values appear unexpected. Vite mode-specific/local files can also override the base file.

`VITE_*` values are public and included in the browser build: never place passwords or database connection strings there. The API URL must be an absolute HTTP(S) URL without credentials, query parameters, or a fragment. Restart the client after configuration changes; rebuild it when changing a deployed API URL.

## Running the application

Provision a local replica set separately, using only development data. The application does not initialize MongoDB or its topology. Open two terminals at the repository root:

```bash
# Terminal 1: backend
./node_modules/.bin/nx serve server
```

```bash
# Terminal 2: frontend
./node_modules/.bin/nx serve client
```

Default URLs:

- Frontend: http://localhost:4200 (use the printed URL if that port is occupied).
- API: http://localhost:3000/api
- Swagger: http://localhost:3000/api/docs

If the backend port changes, update `VITE_BASE_URL` to match. Client targets are inferred by Nx's Vite plugin. Server development serve uses its development build; production serve uses the production-default build:

```bash
./node_modules/.bin/nx serve server --configuration=production
```

Production serve is a build/runtime configuration, not a production deployment or an access-control boundary. The current application has no authentication; keep this setup local and use synthetic data.

## Development and test database separation

Use `community_management_dev` for development and a separate `community_management_test` database for tests. Never supply a production URI.

When `NODE_ENV=test`, the server requires `TEST_MONGODB_URI` and never falls back to `MONGODB_URI`. The test URI must explicitly name a database ending in `_test`, using letters, digits, underscores or hyphens. It must differ from the development database name. Configuration errors do not print URI values.

The suffix check prevents common configuration mistakes; it is not a permissions boundary. For hosted databases, use separate test credentials restricted to the test database. No setup step seeds, deletes, or cleans any database.

The automated backend tests own a disposable local MongoDB instance and never use the manual test URI above. See Automated tests below. Do not point automated tests at an existing database.

For an explicitly authorized local test instance, after building the server:

```bash
NODE_ENV=test PORT=3001 \
TEST_MONGODB_URI=mongodb://127.0.0.1:27017/community_management_test \
node dist/apps/server/main.js
```

This starts a database connection; use only a disposable local test database. The command is not needed for build or static configuration checks.

## Verification

With dependencies already installed:

```bash
./node_modules/.bin/nx show project client
./node_modules/.bin/nx show project server
./node_modules/.bin/nx run-many -t build -p client,server --skip-nx-cache
./node_modules/.bin/nx run-many -t lint -p client,server
```

Builds write generated output under `dist`; they do not require starting the application or connecting to MongoDB. These commands use local executables and do not implicitly download packages.

When you have explicitly started the local development application, read-only smoke checks are:

```bash
curl --fail http://localhost:3000/api
curl --fail http://localhost:3000/api/dashboard/summary
curl --fail http://localhost:4200/
```

The greeting endpoint alone does not verify database queries. The dashboard check reads the configured database; use only the intended local development instance.

Troubleshooting:

- Missing database configuration: check `apps/server/.env` and process-variable overrides.
- Database connection failure: check that the intended local MongoDB is running; do not substitute production credentials.
- Missing/invalid API URL: check `apps/client/.env`, include `/api`, then restart Vite.
- Unsupported runtime: select `.nvmrc` before dependency installation and verification.
- Existing build/lint/E2E failures should be diagnosed separately; successful setup does not certify all application features.

## Automated tests (M2)

Use Node 22.23.5 and npm 10.9.9 from M1, then install the locked dependencies:

```bash
npm ci
./node_modules/.bin/playwright install chromium
```

Chromium needs its supported OS libraries. If installation reports missing prerequisites, resolve those explicitly; the test commands do not install system packages.

### Backend integration smoke tests

```bash
./node_modules/.bin/jest --config apps/server-e2e/jest.config.cjs --listTests --runInBand
./node_modules/.bin/tsc -p apps/server-e2e/tsconfig.spec.json --noEmit
./node_modules/.bin/nx run server-e2e:e2e --skip-nx-cache
```

Jest starts its own single-member MongoDB 8.0.17 replica set on loopback with a temporary data directory, automatic port, and unique database ending in `_test`. It downloads the pinned binary on the first run and caches it in `node_modules/.cache/mongodb-binaries`. Network access and compatible OS libraries are required for that first download. `npm ci` does not download MongoDB because the project uses `mongodb-memory-server-core`.

The harness replaces externally supplied `MONGODB_URI`, `TEST_MONGODB_URI`, and MongoMemoryServer settings before importing the application. It additionally guards MongoClient connections and checks the active database identity. It does not use a development server, external MongoDB, or fallback database. Startup failure fails the test; it never selects another endpoint.

Tests cover the API greeting, an empty financial summary, and one synthetic member creation/read. They also verify isolation and cleanup after MongoDB startup failure, Nest application creation failure, and interrupted module compilation. Cleanup checks cover owned directories, processes, client connections, and ports. Teardown closes the application and only its owned MongoDB process and temporary resources. No `killPort` or external database cleanup is used. The fixture uses a single-member replica set for financial transaction tests. A separately owned standalone instance is used only to verify safe startup rejection.

This in-process Nest harness applies the production API prefix and ValidationPipe settings. It does not certify all `main.ts` middleware or deployment behavior.

### Mocked UI smoke test

```bash
./node_modules/.bin/nx run client-e2e:e2e --skip-nx-cache
```

Playwright starts a dedicated Vite server on `127.0.0.1:4201`, never reusing an existing server. An occupied port is an error. `BASE_URL` is not used. The server receives an explicit mock API URL, independent of client environment files. Browser HTTP/API requests are intercepted before navigation; unknown API and external HTTP requests are blocked and reported as failures. Service workers are disabled. This is HTTP/API interception, not a complete network sandbox; WebSocket traffic is not intercepted by these routes.

The Chromium smoke test checks dashboard fixture totals, member navigation, and opening the add-member form. It requires no running backend or database and does not submit real writes. This is UI smoke coverage, not full-stack browser integration.

### Reproducibility and quality checks

Run each E2E command twice; each backend run starts empty and teardown asserts that its owned ports close. E2E targets are not cached. No-tests execution fails.

```bash
./node_modules/.bin/nx run-many -t build -p client,server --skip-nx-cache
./node_modules/.bin/nx run-many -t lint -p client,server,client-e2e,server-e2e
```

Build the client with the M1 API configuration present. Test reports and traces may contain synthetic fixture data and should be treated as local diagnostic artifacts. Test failures are not a reason to enable server reuse, bypass isolation checks, or supply real database credentials.

## Core Financial Calculations

The dashboard uses the following calculations:

```text
Balance = Paid income - Expenses
Open debts = Sum of all unpaid charges
Paid income = Sum of all paid charges
Expenses = Sum of all existing expenses
Members count = Community members only
```

Guests are stored separately and are not included in the community member count.

## API Documentation

The backend uses Swagger/OpenAPI to document the available API endpoints.

Start the backend and open the Swagger route configured in the NestJS application.

## Current Status

The MVP includes the main community-management flows:

- Members
- Guests
- Charges
- Payments
- Expenses
- Dashboard summary
- Activity history

## Author

**Reuven Yosef Redner**

- GitHub: [ruviRedner](https://github.com/ruviRedner)
- LinkedIn: [ruvi-redner-685008326](https://www.linkedin.com/in/ruvi-redner-685008326/)

## API validation and error handling (M3)

Creation requests retain the existing field lengths, phone formats, payer rules,
and numeric amount minimum of 1. Required names, titles, notes and descriptions
must contain a non-whitespace character. Optional member notes remain optional.
Expense dates use ISO syntax, calendar and JavaScript Date compatibility validation: impossible dates are rejected;
valid date-only values and ISO timestamps retain the existing JavaScript Date
conversion and UTC persistence semantics, including zero-padded years below 1000.
ISO formats that JavaScript Date cannot persist are rejected. Parser failures
retain safe 400, 413 or 415 responses, including corrupt compression and unsupported
charsets. No rounding or new monetary limits are applied.

Payment and expense-deletion route IDs must be 24 hexadecimal characters.
Malformed IDs return 400; well-formed missing record IDs retain their business
404 messages. Validation failures happen before service execution.

Errors retain the Nest statusCode/message contract, including safe validation
message arrays and business 404 messages. Malformed JSON, malformed URL encoding,
unknown property names and unmatched URLs are not echoed. Unexpected errors use
an Internal server error response and log only a fixed event and numeric status;
raw exceptions, request bodies, URLs and database diagnostics are not logged by
the API filter. New DTO validation messages must be reviewed and added to the
filter's allowlist to remain specific; unrecognized messages are safely generic.
This HTTP boundary does not replace infrastructure/startup logging controls.

M3 regression tests use the unchanged M2 owned temporary database harness.
They compare API-visible records, guest timestamps, history and dashboard state
before and after rejected requests, verify successful flows and date persistence,
and exercise a database-free test application for error/log sanitization.
No existing or externally configured database is used.

With the pinned Node version and dependencies already installed:

```bash
./node_modules/.bin/jest --config apps/server-e2e/jest.config.cjs --runInBand --runTestsByPath apps/server-e2e/src/server/api-validation.spec.ts apps/server-e2e/src/server/api-errors.spec.ts
./node_modules/.bin/nx run server-e2e:e2e --skip-nx-cache
./node_modules/.bin/nx run server-e2e:e2e --skip-nx-cache
./node_modules/.bin/nx run client-e2e:e2e --skip-nx-cache
./node_modules/.bin/tsc -p apps/server-e2e/tsconfig.spec.json --noEmit
./node_modules/.bin/nx run-many -t build -p client,server --skip-nx-cache
./node_modules/.bin/nx run-many -t lint -p client,server,client-e2e,server-e2e --skip-nx-cache
```

M6 makes financial writes and their history transactional. Nonfinancial member/guest creation remains nontransactional. Error sanitization alone does not establish whether a transaction committed.

## Monetary precision (M4)

MongoDB `Number` storage and the public numeric shekel `amount` field remain
unchanged. No `amountMinor` field, migration, read-time rewrite, or history
rewrite is introduced. Stored numbers and JSON are still binary floating point;
only supported application calculations are exact at agora precision.

New amounts must be numbers between ₪1 and ₪999,999,999,999.99 inclusive, with
at most two decimal places in the parsed number's canonical decimal spelling.
The ceiling is a technical safety limit, not a business rule. Values such as
`1.005`, `1.1 + 2.2` (which produces extra decimal digits), numeric strings, and
out-of-range values are rejected without rounding. JSON parsing already removes
lexical distinctions such as `12.340` versus `12.34`; discarded digits cannot be
recovered by validation. Forms use the same rules without silently rounding or
clamping invalid values. OCR suggestions must pass the same form validation.

Shared helpers convert decimal digits into integer agorot and use checked BigInt
arithmetic internally. Individual amounts and aggregate totals are checked;
BigInt never enters the API or database. Zero totals and negative balances are
supported, with the same absolute ceiling. Active UI displays consistently use
`₪12`, `₪12.30`, `₪1,234.56`, `-₪12.30`, and `₪0`. Existing history descriptions
and payment/deletion/history semantics are preserved verbatim.

Dashboard sums stream projected amounts with cursor batches of 100 and explicit
cursor closure, keeping application memory bounded. This transfers more data
than MongoDB-side aggregation and is intended for course-MVP scale. Independent
queries still do not provide a transactionally consistent snapshot during
concurrent writes. No transaction or financial policy beyond precision changes.

Existing unsupported values are never rounded, skipped, or replaced by zero.
They cause dashboard calculation to return a sanitized error; lists remain
unchanged and affected client totals/amounts show an explicit unavailable state.
An overflowing aggregate also fails safely. Supported existing records are only
read. Existing database contents have not been inspected; deployment may require
a separately authorized data assessment and explicit remediation decisions.

Financial verification uses only the unchanged M2-owned temporary database and
mocked browser API. It checks Number storage, response units, unchanged history,
no writes on invalid requests or reads, legacy incompatibility, overflow, cursor
cleanup, and UI formatting/input behavior:

```bash
./node_modules/.bin/jest --config apps/server-e2e/jest.config.cjs --runInBand --runTestsByPath apps/server-e2e/src/server/money-primitives.spec.ts apps/server-e2e/src/server/money.spec.ts
./node_modules/.bin/nx run server-e2e:e2e --skip-nx-cache
./node_modules/.bin/nx run server-e2e:e2e --skip-nx-cache
./node_modules/.bin/nx run client-e2e:e2e --skip-nx-cache
./node_modules/.bin/tsc -p apps/server-e2e/tsconfig.spec.json --noEmit
./node_modules/.bin/nx run-many -t build -p client,server --skip-nx-cache
./node_modules/.bin/nx run-many -t lint -p client,server,client-e2e,server-e2e --skip-nx-cache
```

## Payment retries and concurrency (M5, superseded failure semantics in M6)

`PATCH /api/charges/:id/pay` atomically changes only a `pending` charge to
`paid`. Only the request that wins that conditional update resolves the payer
and creates payment history. First payments retain the existing HTTP 200 charge
response, amounts, history descriptions, and metadata. Already-paid charges
return HTTP 200 with the existing document without changing `paidAt`,
`updatedAt`, or history. Missing and malformed IDs retain their 404/400 behavior.
Unsupported stored statuses fail safely without being overwritten.

Historical M5 behavior (replaced by M6 below): payment and history were **not transactional** in M5. A crash, payer lookup
failure, or history failure after the payment update can leave a paid charge
without history. An ambiguous write failure can also mean history persisted
although the request returned 500. Retries never backfill history or repair
legacy payment records; they return the paid charge without another history
attempt. A concurrent retry can succeed while the winning request is still
writing history. Existing duplicates are not removed. The guarantee assumes no
other writer resets a paid charge to pending; this is at-most-once history
creation by this endpoint, not guaranteed exactly-once completion across failures.

Tests use only M2-owned temporary MongoDB instances. They verify sequential and
concurrent retries, controlled overlap with a paused winner, unchanged timestamps,
raw history counts, financial totals, and failures before/after persistence.
Run the focused tests and then the full backend suite twice:

```bash
./node_modules/.bin/jest --config apps/server-e2e/jest.config.cjs --runInBand --runTestsByPath apps/server-e2e/src/server/payment-idempotency.spec.ts apps/server-e2e/src/server/payment-failures.spec.ts
./node_modules/.bin/nx run server-e2e:e2e --skip-nx-cache
./node_modules/.bin/nx run server-e2e:e2e --skip-nx-cache
```

Run the frontend E2E, build, TypeScript, and lint checks documented above as well.
Transactions or a durable recovery mechanism require a separately approved scope.

## Transactional financial mutations (M6)

Charge creation/payment and expense creation/deletion now use Mongoose
`Connection.transaction` and the installed MongoDB driver's transaction retry
behavior. All participating reads/writes and history inserts share the session;
guest `lastUsedAt` participates in charge creation. Operations run sequentially
inside each transaction. Transactions use primary reads, snapshot read concern,
and majority write concern. `maxCommitTimeMS` is 10 seconds per commit command;
the driver's default convenient-transaction retry window is 120 seconds, not an
HTTP response deadline. Application transaction callbacks may execute again after
an aborted attempt, so method invocation counts are not exactly-once guarantees.

Successful response statuses/shapes, dates, numeric shekel amounts and history
content remain unchanged. Only the pending-to-paid transition winner writes
payment history in an attempt. Concurrent conflicts use driver retries; only one
payment/history pair commits. Already-paid records remain unchanged, including
legacy missing history. Retried creation POST requests are still separate
operations and can create duplicates: transactions do not add request keys.
Concurrent expense deletions retain one success and a 404 for the other caller.

Ordinary pre-commit failures now roll back the financial record and history
(including guest timestamps). Expense deletion history failure preserves the
expense. A failed payment may be retried after rollback. A lost commit response
can leave the caller uncertain even though both writes committed; a 500 does
not universally mean rollback. The driver retries unknown commit results, not
arbitrary application failures. Existing inconsistent data is not repaired.
Dashboard reads still use separate queries, not a transactional snapshot.

### Replica-set setup and deployment gate

A writable replica set with session support is required. Startup runs a read-only
`hello` capability check and returns a fixed safe failure for unsupported topology.
There is no nontransactional fallback. Automatic Mongoose collection/index
creation at startup is disabled: provision collections and existing schema indexes
separately before deployment. No schema changes or migration are introduced.
The test fixture explicitly provisions only its generated disposable database.

For a fresh local development environment, an operator must separately provision
a replica set named `community-dev` on the loopback endpoint shown in
`apps/server/.env.example`, using a dedicated new data directory, then provision
the application's collections/indexes. Do not run initialization against an
existing database or reuse production data. A single-member set suffices for a
course demo, but has no high availability; production should use an appropriately
operated multi-member set. The example is configuration, not authorization to
initialize or convert a database. Managed replica-set connection strings may
already supply discovery settings; use the provider's documented configuration.

Production deployment is NOT approved by this implementation. Actual topology,
permissions and collection/index provisioning require a separate authorized
operational check. Test on isolated staging data before cutover; avoid mixed
M5/M6 writers because old instances can still produce partial writes. Transaction
conflicts/retries increase latency; keep callbacks short. Database failover and
multi-node durability are not established by single-member tests.

Rolling back application code does not undo committed transactions and restores
M5's partial-write risks. Topology conversion/rollback is a separate operational
task. No existing records are rewritten, backfilled or cleaned up.

### M6 verification

The M2 harness owns the replica set, member process, random port, unique database
and temporary directory. It clears externally supplied database settings and
verifies the application connection and replica-set identity. Internal replica-set
initialization is limited to the process it creates. Teardown stops owned members
before deleting owned storage, including failed partial startup. Tests use raw
collection snapshots, history records, controlled overlap, rollback injection,
transient callback retries and simulated ambiguous commit results. Simulated
acknowledgement failures do not reproduce every real network/failover scenario.

```bash
./node_modules/.bin/jest --config apps/server-e2e/jest.config.cjs --runInBand --runTestsByPath apps/server-e2e/src/server/financial-transactions.spec.ts apps/server-e2e/src/server/payment-idempotency.spec.ts apps/server-e2e/src/server/payment-failures.spec.ts apps/server-e2e/src/server/server.spec.ts
./node_modules/.bin/nx run server-e2e:e2e --skip-nx-cache
./node_modules/.bin/nx run server-e2e:e2e --skip-nx-cache
./node_modules/.bin/nx run client-e2e:e2e --skip-nx-cache
./node_modules/.bin/nx run-many -t build -p client,server --skip-nx-cache
./node_modules/.bin/tsc -p apps/server-e2e/tsconfig.spec.json --noEmit
./node_modules/.bin/tsc -p apps/client/tsconfig.app.json --noEmit
./node_modules/.bin/nx run-many -t lint -p client,server,client-e2e,server-e2e --skip-nx-cache
```

## Guest charge workflow reliability (M7)

The UI retains the existing two requests: `POST /guests`, then `POST /charges`.
Guest name, phone and required note are validated against the existing backend
rules before either request. Whitespace-only descriptions are rejected before
creating a guest, and the M4 amount policy is unchanged. Values are not silently
normalized or rounded.

One synchronous form lock covers both requests. While submitting, fields and
submission are disabled and the drawer cannot be dismissed with its close
button, mask or Escape. This protects the active form, not other tabs or clients.

After guest creation is acknowledged, the form keeps that guest's ID and switches
to the existing-guest selection. A charge failure preserves amount/description;
resubmitting uses the acknowledged ID without another guest POST. The retained
guest remains selectable even when the recent-list refresh fails or omits it.
Closing the settled form clears local recovery state. Selecting “new guest” again
is a deliberate new creation, not a retry of the acknowledged guest.

Both creation mutations explicitly disable automatic retries. Query refreshes
run separately from acknowledged POST success; a refresh failure does not turn
successful creation into a mutation failure. Guest-list errors have an explicit
retry action and differ from a successful empty list. Successful charging also
invalidates guest recency, reflecting M6's transactional `lastUsedAt` update.

HTTP 400/404 rejection is distinguished from uncertain network/server outcomes.
On an uncertain result, the UI does not claim nothing was saved and asks the user
to check before retrying. The recent list contains only 20 guests: absence is not
proof that creation failed. Retained IDs are local to the current form and are
not durable recovery records.

Navigating away invalidates pending UI completions. An acknowledged guest response
after abandonment does not initiate a second POST; an already-issued charge
request may still complete. Old completions cannot reset or close a newly opened
form. Navigation and HTTP cancellation do not roll back server writes.

Limitations remain explicit:
- Guest creation/history is still nontransactional; history failure can leave a
  guest despite HTTP 500.
- Guest creation and charge creation are separate operations. A guest can remain
  without a charge, and is never automatically deleted as compensation.
- M6 still atomically commits charge/history/guest timestamp changes.
- Lost responses, reloads, multiple tabs and deliberate retries can create
  duplicate guests or charges. M7 does not provide exactly-once creation.
- Phone/name matching is not used for deduplication. Schemas and APIs are unchanged.

Regression tests use intercepted browser HTTP/API requests and the unchanged
M2/M6-owned replica-set fixture. They cover validation, repeated submissions,
dismissal/edit protection, acknowledged-ID recovery, list errors, ambiguous
results, navigation during both stages, transaction rollback, and the existing
guest-history partial-failure boundary. Run both complete suites twice:

```bash
./node_modules/.bin/jest --config apps/server-e2e/jest.config.cjs --runInBand --runTestsByPath apps/server-e2e/src/server/guest-workflow.spec.ts
./node_modules/.bin/nx run server-e2e:e2e --skip-nx-cache
./node_modules/.bin/nx run server-e2e:e2e --skip-nx-cache
./node_modules/.bin/nx run client-e2e:e2e --skip-nx-cache
./node_modules/.bin/nx run client-e2e:e2e --skip-nx-cache
```

The M6 deployment gate remains in force. Existing review follow-ups—assertions
outside failure callbacks, representative commit errors, awaited session cleanup,
and deterministic DB-conflict coverage—remain future work; M7 does not change
transaction or test-infrastructure behavior.

## API wire contracts and history (M8)

`GET /charges` returns populated payer summaries (or null for missing references).
`POST /charges` and `PATCH /charges/:id/pay` return unpopulated string IDs/null;
these use `ChargeMutationResponse`, separate from the populated `Charge` type.
No response fields, statuses, routes, schemas or stored records are transformed.
Member notes may be null; omitted notes retain the existing empty-string default.

History recognizes all six current actions, including `expense_deleted`. Read
responses remain tolerant of unknown action/entity values and opaque Mixed
metadata. TypeScript types are not runtime JSON validation. The UI preserves
stored titles/descriptions, uses a neutral icon for unknown actions, and labels
missing/invalid dates as unavailable. The history list contains up to 100 records.

Charges whose selected payer cannot be populated remain visible as individual
unavailable-payer cards keyed by charge ID. No identity is inferred, and unrelated
charges are not merged. Existing checked monetary arithmetic and payment behavior
remain unchanged. Missing payer identities cannot be recovered from populated
null references. This is not a data migration or a general response validator.

Contract regressions:
```bash
./node_modules/.bin/jest --config apps/server-e2e/jest.config.cjs --runInBand --runTestsByPath apps/server-e2e/src/server/api-contracts.spec.ts apps/server-e2e/src/server/api-contract-types.spec.ts
./node_modules/.bin/tsc -p apps/server-e2e/tsconfig.spec.json --noEmit
./node_modules/.bin/nx run client-e2e:e2e --skip-nx-cache
```
The HTTP tests use only the existing suite-owned replica set; browser tests mock
API requests. No existing database is required. The M6 production deployment
prerequisites and M7 creation-retry limitations remain unchanged.

## Single-administrator authentication (M9)

All controller routes require an administrator session except `POST /api/auth/login`.
Swagger middleware registration is removed (including JSON/YAML documents).
Authentication is registered through `APP_GUARD`, independent of the main bootstrap.
Business response shapes, database schemas, checked money, and transactions are unchanged.
Anonymous requests now receive 401; authenticated mutations without CSRF protection
receive 403. Parser errors can precede guards without executing protected handlers.

Configure server-only `NODE_ENV`, `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, and
`APP_ORIGIN`. Missing/invalid authentication settings are rejected in the Mongoose
configuration factory before any application database connection. No user/session
collections or indexes are created. Never place credentials in VITE_* variables.
Generate a hash offline with the pinned Node version:
```bash
node tools/hash-admin-password.mjs
```
This requires an interactive terminal, hides input, and accepts no password arguments
or piped input. Use a strong unique 12–128-character passphrase; passwords are not
trimmed or normalized. Store the emitted hash as a secret. The fixed scrypt format
uses N=32768, r=8, p=3, a random 16-byte salt, and a 32-byte key. Verification is
asynchronous with timing-safe derived-key comparison; HTTP timing is not guaranteed
constant. Credential changes require a backend restart.

Production requires `NODE_ENV=production`, an exact HTTPS `APP_ORIGIN` without a
trailing slash, and secure cookies (the default). For explicit loopback development
or isolated tests only, set `AUTH_ALLOW_INSECURE_COOKIE=true`; use the same hostname
for frontend and API, never mix localhost with 127.0.0.1. The examples intentionally
contain no working credentials. Cookies are HttpOnly, SameSite=Strict, Path=/, with
no Domain. Production uses `__Host-community_session`. Logout clears the same cookie.

`POST /api/auth/login` requires JSON, an exact matching Origin, and
`X-Requested-With: CommunityManagement`; success is 200 with a cookie and
`{ username, csrfToken, expiresAt }`. The cookie value is never returned in JSON.
`GET /api/auth/session` returns that same session description or 401.
`POST /api/auth/logout` revokes the session and returns 204; expired sessions return
401. Every authenticated mutation requires matching Origin and `X-CSRF-Token`.
Non-browser callers must supply these headers too. CORS allows only APP_ORIGIN;
CORS is not an authentication substitute. Responses use Cache-Control: no-store.

Sessions use random 32-byte opaque tokens, with SHA-256 lookup digests held only in
bounded process memory. They expire absolutely after one hour, without sliding
renewal. At most 20 sessions are retained; the oldest is evicted at capacity. Login
rotates a supplied valid session. Invalid/duplicate cookies fail closed. Login is
limited to five attempts per socket peer and thirty globally per fifteen minutes,
with at most two simultaneous password calculations and no hashing queue. IP state
is bounded at 1024 entries; new entries fail closed at capacity. Expired entries
are pruned on requests. Forwarded IP headers are not trusted. 429 includes a
conservative Retry-After of 900 seconds, including capacity rejection.

The frontend gates all community queries, stores CSRF only in memory, and never
stores session credentials in web storage. Authentication generations invalidate
late responses and stale 401s; query clients are replaced across boundaries.
Focus revalidates active sessions; credential-free BroadcastChannel notifications
hide data in other open tabs on logout. Unsupported BroadcastChannel environments
still revalidate on focus. Network logout failure hides local data but explicitly
does not claim server revocation. No financial/creation request is replayed after
login. Already-authorized in-flight server operations may finish after logout.

Deployment restrictions:
- Exactly one backend process/worker/replica. Restart logs everyone out and resets
  rate limits. Multiple replicas require a separately designed shared store.
- Use HTTPS and preferably one origin with /api reverse-proxied to the backend.
- The proxy must not cache protected responses or log passwords, cookies, tokens,
  hashes, or request bodies. Forwarded headers do not change cookie security.
- Behind a proxy, socket-peer limiting can group all clients together. Global
  throttling deliberately favors this single-admin MVP and can deny login during
  an attack. Public deployment needs separate proxy/rate-limit review.
- No MFA, recovery, registration, multi-user permissions, or durable session store.
- Existing M6 database-topology/provisioning deployment prerequisites still apply.

Tests use real HTTP login with generated credentials in the M2/M6-owned fixture;
no guard override or environment authentication bypass exists. Browser suites mock
HTTP session/login responses while retaining application route protection.
```bash
./node_modules/.bin/jest --config apps/server-e2e/jest.config.cjs --runInBand --runTestsByPath apps/server-e2e/src/server/auth-service.spec.ts apps/server-e2e/src/server/auth.spec.ts
./node_modules/.bin/playwright test --config apps/client-e2e/playwright.config.mts apps/client-e2e/src/auth.spec.ts
./node_modules/.bin/nx run server-e2e:e2e --skip-nx-cache
./node_modules/.bin/nx run client-e2e:e2e --skip-nx-cache
```
Run complete suites twice before approval. The existing frontend E2E native
CommonJS/import.meta type-check limitation remains; use the documented ES module
command-line override without changing its configuration.

## Complete financial workflow regression (M10)

`apps/server-e2e/src/server/financial-workflow.spec.ts` uses real HTTP authentication
and a fresh M2/M6-owned temporary replica set for each case. No existing database
or externally configured endpoint is used. It reconciles two members, one guest,
three charges (100.10, 50.20, 25.35), two expenses (20.15, 10.10), payment retries,
and expense deletion with literal expectations independent of production helpers.

| Checkpoint | Paid income | Open debts | Expenses | Balance | History rows |
| --- | ---: | ---: | ---: | ---: | ---: |
| People created | 0 | 0 | 0 | 0 | 3 |
| Charges created | 0 | 175.65 | 0 | 0 | 6 |
| Expense A created | 0 | 175.65 | 20.15 | -20.15 | 7 |
| Expense B created | 0 | 175.65 | 30.25 | -30.25 | 8 |
| Member payment | 100.10 | 75.55 | 30.25 | 69.85 | 9 |
| Guest payment | 150.30 | 25.35 | 30.25 | 120.05 | 10 |
| Expense B deleted | 150.30 | 25.35 | 20.15 | 130.15 | 11 |

The final eleven history rows are checked by action/entity identity and original
content against raw persisted history. Sequential and concurrent payment requests
must not duplicate committed history or change timestamps on retries. Anonymous,
CSRF-invalid, invalid-precision, and revoked-session requests must leave the owned
ledger unchanged. Populated-ledger failure injection inserts real transactional
history before throwing for guest charge creation, payment, expense creation, and
expense deletion. Assertions run outside injected callbacks, so an expected HTTP
500 cannot conceal an assertion failure. Recovery follows a proven abort, not an
ambiguous network outcome. Cleanup restores spies, closes clients, and removes only
suite-owned resources through the existing fixture.

`apps/client-e2e/src/financial-workflow.spec.ts` intercepts HTTP/API requests and
retains application authentication protection. Explicit mock states exercise
payment and expense-deletion refreshes of dashboard/history/list caches through
normal navigation, without reloading. Fixed browser Date keeps caches fresh while
real timers continue: natural stale-time expiry cannot mask missing invalidation.
This checks frontend integration, not real browser-to-backend cookie/CORS behavior.

Run with the pinned Node version and existing dependencies/browser binaries:

```bash
./node_modules/.bin/jest --config apps/server-e2e/jest.config.cjs --runInBand --runTestsByPath apps/server-e2e/src/server/financial-workflow.spec.ts
./node_modules/.bin/playwright test --config apps/client-e2e/playwright.config.mts apps/client-e2e/src/financial-workflow.spec.ts
./node_modules/.bin/nx run server-e2e:e2e --skip-nx-cache
./node_modules/.bin/nx run client-e2e:e2e --skip-nx-cache
```

Run both complete suites twice. Existing build/lint/type-check commands and the
frontend E2E ES-module type-check override still apply. This milestone changes no
application code, contracts, schema, security configuration, or dependencies.
Dashboard reconciliation is asserted after writes settle; its separate scans are
not a single concurrent snapshot. Member/guest creation remains nontransactional
with history, and creation POSTs remain non-idempotent after ambiguous failures.
A real HTTPS browser-to-backend smoke test and production topology/proxy checks
remain separate deployment prerequisites; M10 introduces no such infrastructure.
