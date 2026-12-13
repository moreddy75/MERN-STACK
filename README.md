# ClearLedger — MERN Stack Project, Deliverable & Invoice Workspace

ClearLedger is a full-stack **MERN** (MongoDB, Express.js, React.js, Node.js) application designed for independent consultants and small studios to manage client engagements, deliverables, billable hours, and invoicing in one place.

## Problem & Core Workflows

Independent practitioners frequently split client work across disconnected spreadsheets, task lists, and PDF invoice templates, making it difficult to see unbilled hours or overdue deliverables. ClearLedger unifies those workflows:

1. **Studio Overview**: Real-time MongoDB aggregations display collected revenue, awaiting payment, unbilled billable hours/amount, active engagements, and upcoming/overdue deliverable queues.
2. **Client Projects**: Create, filter, search, edit, and archive hourly or fixed-fee projects with rolled-up deliverable progress and billed totals.
3. **Deliverables & Time Logging**: Break projects into prioritized deliverables, update workflow states (`Backlog` -> `In Progress` -> `In Review` -> `Done`), and log time inline (`+0.5h`, `+1h`).
4. **Invoicing & Audit Integrity**: Generate sequentially numbered invoices (`INV-YYYY-NNN`) from unbilled deliverables or custom line items. Line totals are computed on the server, linked deliverables are locked as invoiced, and issued/paid invoices cannot be accidentally deleted.

## Architecture

- **Database (`server/db.ts`, `server/models/*`)**: Mongoose schemas for `Project`, `Deliverable`, and `Invoice` with strict validation, indexes, and relational references (`ObjectId`). Uses `MONGODB_URI` when configured, or starts an in-memory MongoDB server (`mongodb-memory-server`) automatically for zero-config local execution.
- **Validation & Error Handling (`server/validators/schemas.ts`, `server/middleware/errorHandler.ts`)**: Strict Zod schemas reject malformed inputs and NoSQL operator payloads (`400` with field-level `details`), while centralized error middleware handles `CastError`, `ValidationError`, duplicate keys (`409`), and referential integrity conflicts (`409`).
- **Backend API (`server/app.ts`, `server/routes/*`, `server.ts`)**: Modular Express routers under `/api/summary`, `/api/projects`, `/api/deliverables`, and `/api/invoices`, serving Vite middleware in development and `dist/` in production on port `3000`.
- **Frontend (`src/*`)**: React + TypeScript + Tailwind CSS workspace with a sidebar layout, contextual breadcrumb top bar, tabular numeric alignment, loading skeletons, empty states, and inline field error surfacing.

## Verification & Testing

Run the automated integration test suite (which spins up an isolated `MongoMemoryServer` and Express server):

```bash
npm test
```

Run type-checking and production build:

```bash
npm run lint
npm run build
```

## Known Limitations

- **Default Ephemeral Database**: When `MONGODB_URI` is not set in `.env`, the server uses `mongodb-memory-server`, meaning data resets if the server process restarts. Set `MONGODB_URI` to a persistent MongoDB Atlas or local `mongod` instance for durable storage.
- **Single-Workspace Mode**: Authentication/multi-tenant user accounts are intentionally omitted for a focused single-studio ledger.
- **No Automated Email Dispatch**: Marking an invoice as `Sent` updates its accounting state and provides a printable invoice view (`window.print()`), rather than sending emails via an SMTP provider.
- **Code0 VS Code Extension**: This codebase was authored directly within AI Studio rather than inside a local VS Code session running `frigga.code0`, so Code0 extension usage logs are not generated here.
