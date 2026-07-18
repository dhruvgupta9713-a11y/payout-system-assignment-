# User Payout Management System

A full-stack affiliate sales payout management system with advance payouts, reconciliation, withdrawal management, and failed payout recovery.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js + Express.js |
| Database | MongoDB (Mongoose ODM) — Atlas-ready |
| Frontend | Next.js 14 (App Router) + Tailwind CSS + shadcn/ui |
| Scheduler | node-cron |
| Testing | Jest + Supertest + mongodb-memory-server |
| Validation | Joi |

## Architecture Overview

```
┌─────────────────────┐     ┌──────────────────────────────────────────────┐
│     Next.js 14      │     │              Express.js Backend              │
│   Frontend (3000)   │────▶│                  (5000)                      │
│                     │     │                                              │
│  • Sales Table      │     │  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  • Reconcile UI     │     │  │  Routes   │─▶│Controllers│─▶│ Services │   │
│  • Balance View     │     │  └──────────┘  └──────────┘  └──────────┘   │
│  • Withdrawal Form  │     │                                    │         │
└─────────────────────┘     │              ┌─────────────────────┘         │
                            │              ▼                               │
                            │  ┌──────────────────────┐                   │
                            │  │   Mongoose Models     │                   │
                            │  │  (MongoDB / Atlas)    │                   │
                            │  └──────────────────────┘                   │
                            │                                              │
                            │  ┌──────────────────────┐                   │
                            │  │  node-cron Jobs       │                   │
                            │  │  (Advance Payout)     │                   │
                            │  └──────────────────────┘                   │
                            └──────────────────────────────────────────────┘
```

## ER Diagram

```mermaid
erDiagram
    User ||--o{ Sale : "has many"
    User ||--o{ WithdrawalRequest : "has many"
    User ||--o{ PayoutLedger : "has many"
    Sale ||--o| AdvancePayoutTransaction : "has one"
    Sale ||--o{ PayoutLedger : "referenced by"
    WithdrawalRequest ||--o{ PayoutLedger : "referenced by"

    User {
        ObjectId _id PK
        String name
        String email UK
        Integer withdrawableBalance "paise - cached"
        Date lastWithdrawalAt "nullable"
    }

    Sale {
        ObjectId _id PK
        ObjectId userId FK
        String brand
        Integer earnings "paise"
        String status "pending|approved|rejected"
        Integer advanceAmount "paise"
        Date advancePaidAt "nullable - idempotency guard"
        Date reconciledAt "nullable - re-reconcile guard"
    }

    AdvancePayoutTransaction {
        ObjectId _id PK
        ObjectId saleId FK_UK "unique - one per sale"
        ObjectId userId FK
        Integer amount "paise"
        String status "completed"
    }

    PayoutLedger {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId saleId FK "nullable"
        ObjectId withdrawalId FK "nullable"
        String type "advance|final_adjustment|withdrawal|recovery"
        Integer amount "paise - positive=credit negative=debit"
        String description
        String status "completed"
    }

    WithdrawalRequest {
        ObjectId _id PK
        ObjectId userId FK
        Integer amount "paise"
        String status "pending|processing|completed|failed|cancelled|rejected"
        Date completedAt "nullable"
        ObjectId ledgerEntryId FK "for recovery guard"
    }
```

## Setup Instructions

### Prerequisites
- Node.js 18+ 
- MongoDB (local or Atlas)
- npm

### 1. Clone & Install

```bash
# Backend
cd backend
cp .env.example .env
# Edit .env with your MongoDB connection string
npm install

# Frontend
cd ../frontend
cp .env.example .env.local
npm install
```

### 2. Configure Environment

**Backend `.env`:**
```env
MONGODB_URI=mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/payout-system
PORT=5000
NODE_ENV=development
ADVANCE_PAYOUT_CRON=0 0 * * *
FRONTEND_URL=http://localhost:3000
```

**Frontend `.env.local`:**
```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1
```

### 3. Seed the Database

```bash
cd backend
npm run seed
```

### 4. Start Development

```bash
# Terminal 1 — Backend
cd backend
npm run dev

# Terminal 2 — Frontend  
cd frontend
npm run dev
```

- Backend: http://localhost:5000
- Frontend: http://localhost:3000
- Health: http://localhost:5000/api/v1/health

### 5. Run Tests

```bash
cd backend
npm test
```

Tests use an in-memory MongoDB (mongodb-memory-server), no external DB needed.

## API Reference

| Method | Endpoint | Description | Body |
|--------|----------|-------------|------|
| `GET` | `/api/v1/health` | Health check | — |
| `GET` | `/api/v1/users` | List all users | — |
| `GET` | `/api/v1/users/:id/balance` | User balance + ledger summary | — |
| `GET` | `/api/v1/users/:id/ledger` | Transaction history (paginated) | — |
| `POST` | `/api/v1/sales` | Create a sale | `{ userId, brand, earnings }` |
| `GET` | `/api/v1/sales` | List sales (filterable) | Query: `userId`, `status`, `page`, `limit` |
| `POST` | `/api/v1/payouts/advance/run` | Trigger advance payout job | — |
| `POST` | `/api/v1/sales/:id/reconcile` | Reconcile sale | `{ status: "approved"|"rejected" }` |
| `POST` | `/api/v1/withdrawals` | Request withdrawal | `{ userId, amount }` |
| `POST` | `/api/v1/webhooks/payout-status` | Gateway webhook | `{ withdrawalId, status }` |

> **Note:** All monetary `amount` / `earnings` fields are in **paise** (integer). Responses include `*Rupees` display fields.

## Business Rules

### 1. Sale Lifecycle
Every sale starts as `pending`. Admin reconciles to `approved` or `rejected`.

### 2. Advance Payout (10%)
- Runs via cron (configurable) OR manual API trigger
- **Idempotent**: Uses atomic `findOneAndUpdate({ advancePaidAt: null })` — if already paid, update matches zero docs → skip
- Additional DB-level guard via unique `saleId` on `AdvancePayoutTransaction`

### 3. Final Payout on Reconciliation
- **Approved**: `finalPayout = earnings - advancePaid` (credited to balance)
- **Rejected**: `adjustment = -advancePaid` (debited from balance as clawback)
- **No advance**: Full earnings (approved) or zero adjustment (rejected)

### 4. Withdrawal Restrictions
- **One withdrawal per 24 hours** per user (`lastWithdrawalAt` check)
- Returns `429` with `retryAfter` timestamp if within window
- Amount cannot exceed `withdrawableBalance` (returns `400`)

### 5. Failed Payout Recovery
- Webhook updates withdrawal status to `failed`/`cancelled`/`rejected`
- Credits amount back to user's balance via recovery ledger entry
- **Resets `lastWithdrawalAt`** to last *successful* withdrawal (not the failed one)
- Guards against double-crediting via status transition validation

## Design Decisions & Trade-offs

### Ledger-Based Balance Tracking
**Decision:** `User.withdrawableBalance` is a **denormalized cache** updated atomically with every `PayoutLedger` entry. The ledger is the source of truth.

**Trade-off:** Slight redundancy vs. O(1) balance reads. The alternative (compute from ledger on every read) is purer but requires aggregation on every balance query, which degrades at scale.

### Integer Paise for Currency
**Decision:** All monetary values stored as integers (paise). Conversion to rupees happens only at the API response boundary.

**Trade-off:** API consumers must send paise values (slightly less intuitive) but eliminates all floating-point arithmetic bugs (e.g., `0.1 + 0.2 ≠ 0.3`).

### Atomic Idempotency vs. Distributed Locks
**Decision:** Advance payout uses `findOneAndUpdate` with a null-check condition instead of distributed locks or separate idempotency tokens.

**Trade-off:** Simpler implementation, works for single-instance deployments. For multi-node deployments, the MongoDB atomic operation still prevents double-payment, but a distributed lock would provide stronger guarantees for the full workflow.

### Negative Balances
**Decision:** `withdrawableBalance` can go negative when rejected sale adjustments exceed available balance. Withdrawals are blocked when balance ≤ 0. Future approved sales will offset the negative naturally.

**Trade-off:** Simplicity over immediate recovery. An alternative would be to cap adjustments at zero and track the remainder separately, but this adds complexity without business value since the debt resolves through future earnings.

### MongoDB Transactions for Withdrawals
**Decision:** Withdrawals use MongoDB transactions (multi-document) to atomically debit balance + create withdrawal + update lastWithdrawalAt.

**Trade-off:** Requires a replica set (MongoDB Atlas provides this). For local development without replica set, the withdrawal flow may not work transactionally. Tests use mongodb-memory-server which supports replica sets.

## Folder Structure

```
payout-system/
├── backend/
│   ├── src/
│   │   ├── config/          # DB connection, env config
│   │   ├── models/          # Mongoose schemas
│   │   ├── services/        # Business logic (testable, no req/res)
│   │   ├── controllers/     # Request/response handlers
│   │   ├── routes/          # Express routers (/api/v1)
│   │   ├── jobs/            # node-cron definitions
│   │   ├── middlewares/     # Error handling, Joi validation
│   │   ├── utils/           # Money math, AppError
│   │   └── app.js           # Express app setup
│   ├── tests/               # Jest + Supertest test suites
│   ├── seed.js              # Database seeder
│   ├── server.js            # Entry point
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── app/             # Next.js App Router pages
│   │   ├── components/      # UI components
│   │   └── lib/             # API client, utilities
│   └── package.json
├── api-tests.http           # Manual API testing
└── README.md
```

## License

MIT
