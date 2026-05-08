# CashFlow Nexus

An advanced **MERN-stack SME business suite** with AI/ML-powered predictive intelligence: GST-compliant invoicing, real-time inventory, multi-tenant RBAC, and actionable insights.

## Features

- **GST-compliant invoicing** — Create invoices, auto PDF generation, payment tracking, email-ready
- **Real-time inventory** — Auto stock deductions on sale, low-stock alerts, manual adjustments
- **Multi-tenant RBAC** — Roles: owner, accountant, viewer
- **Dashboard** — Revenue summary, receivables aging, revenue trends, customer statements
- **AI/ML insights** — Payment probability per invoice, 30/60/90-day cash forecast, reorder recommendations, anomaly detection for transactions

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS
- **Backend:** Node.js, Express
- **Database:** MongoDB (Mongoose)
- **Real-time:** Socket.io
- **Auth:** JWT

## Quick Start

### Prerequisites

- Node.js 18+
- MongoDB (local or Atlas)

### Backend

```bash
cd backend
cp .env.example .env
# Edit .env: set MONGODB_URI and JWT_SECRET
npm install
npm run dev
```

Runs at **http://localhost:5000**.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Runs at **http://localhost:5173** with API proxy to the backend.

### Environment (backend)

| Variable      | Description                |
|---------------|----------------------------|
| `PORT`        | Server port (default 5000)  |
| `MONGODB_URI` | MongoDB connection string   |
| `JWT_SECRET`   | Secret for JWT signing      |
| `JWT_EXPIRE`  | e.g. `7d`                  |
| `CLIENT_URL`  | Frontend origin for CORS   |

## API Overview

- `POST /api/auth/register` — Register (optional `tenantName` for new business)
- `POST /api/auth/login` — Login
- `GET /api/auth/me` — Current user (requires Bearer token)
- `GET/POST /api/invoices` — List, create invoices
- `GET /api/invoices/:id/pdf` — Download invoice PDF
- `PATCH /api/invoices/:id/send` — Mark as sent
- `POST /api/invoices/:id/payment` — Record payment
- `GET/POST/PATCH/DELETE /api/customers` — Customers CRUD
- `GET/POST/PATCH/DELETE /api/products` — Products CRUD
- `GET /api/inventory/low-stock` — Products at or below reorder threshold
- `POST /api/inventory/adjust` — Adjust stock (quantity can be negative)
- `GET /api/dashboard/summary` — Revenue, outstanding, overdue
- `GET /api/dashboard/receivables-aging` — Aging buckets
- `GET /api/dashboard/revenue-trends` — Monthly revenue
- `GET /api/ml/payment-probability/:invoiceId` — Payment probability & risk
- `GET /api/ml/cash-forecast` — 30/60/90 day projection
- `GET /api/ml/reorder-recommendations` — Suggested order quantities
- `GET /api/ml/anomalies` — Flagged transactions

## Socket.io (optional)

Connect with `auth: { token: '<jwt>' }`. After connect, join room `tenant:<tenantId>`. Events:

- `invoice:created`, `invoice:updated` — Invoice changes
- `inventory:updated` — Stock change

## License

MIT.
