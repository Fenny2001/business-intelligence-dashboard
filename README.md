# Business Intelligence Dashboard

A full-stack sales analytics dashboard built as a portfolio project by **Mihir Sanjeevan Peddi**, a Data Analyst drawing on UMass Boston MSIS coursework in Database Management, Business Intelligence, Big Data, Machine Learning, and Systems Analysis and Design.

> **Sample data notice:** Every figure in this project comes from a synthetic sample/demo dataset generated in code (530 sample orders across 2025). It does not represent any real company, customer, or transaction.

## Live Demo

- Frontend (Netlify): `<!-- TODO: add Netlify URL after deployment -->`
- Backend API (Render): `<!-- TODO: add Render URL after deployment -->`
- Database: Neon Postgres

## Screenshots

<!-- TODO: add screenshots after deployment, e.g. ![Dashboard](docs/screenshot-dashboard.png) -->

_Screenshots to be added after deployment._

## Features

- **KPI cards** — total revenue, total profit and margin, order count, units sold, and average order value
- **Monthly sales trend chart** — revenue vs. profit across 12 months
- **Revenue by category** bar chart and **revenue by region** donut chart
- **Region and category filters** that update every KPI, chart, and table
- **Top products table** ranked by revenue
- **Graceful sample-data fallback** — if the API is unreachable or `VITE_API_URL` is not set, the frontend renders the bundled sample dataset so the demo always works
- **Database-optional API** — the backend reads from Neon Postgres when `DATABASE_URL` is set and serves the same sample dataset in-memory when it is not

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite, Recharts |
| Backend | Node.js, Express |
| Database | Neon Postgres (`pg`) |
| Frontend hosting | Netlify |
| Backend hosting | Render |

## Project Structure

```text
business-intelligence-dashboard/
├── frontend/          # Vite + React app (Netlify)
│   └── src/
│       ├── components/
│       ├── data/      # bundled sample dataset (fallback)
│       └── lib/       # API client + aggregation helpers
├── backend/           # Node + Express API (Render)
│   ├── src/
│   └── scripts/       # Neon seed script
├── db/
│   ├── schema.sql     # Neon Postgres schema
│   └── seed.sql       # sample-data seed
├── netlify.toml
└── render.yaml
```

## Run Locally

Prerequisites: Node.js 18+ and npm.

**Backend** (terminal 1):

```bash
cd backend
npm install
npm run dev
# API at http://localhost:4000 — try http://localhost:4000/api/health
```

Without `DATABASE_URL`, the API serves in-memory sample data. To use Neon locally, copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL` to your Neon connection string.

**Frontend** (terminal 2):

```bash
cd frontend
npm install
cp .env.example .env   # set VITE_API_URL=http://localhost:4000 to use the local API
npm run dev
# App at http://localhost:5173
```

Leaving `VITE_API_URL` empty runs the UI entirely on bundled sample data.

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/health` | Service and database-configuration status |
| GET | `/api/kpis` | KPI totals; accepts `?region=` and `?category=` |
| GET | `/api/sales` | Summary, monthly trend, category/region/segment breakdowns, and rows; accepts `?region=` and `?category=` |
| GET | `/api/products/top` | Top products by revenue; accepts `?limit=`, `?region=`, `?category=` |

Example: `GET /api/sales?region=East&category=Electronics`

## Deployment

### 1. Database — Neon

1. Create a project at [neon.tech](https://neon.tech) and copy the connection string.
2. Seed the sample data, either by running `db/schema.sql` then `db/seed.sql` in the Neon SQL editor, or from your machine:

   ```bash
   cd backend
   DATABASE_URL="postgres://USER:PASSWORD@HOST/DATABASE?sslmode=require" npm run seed
   ```

### 2. Backend — Render

1. In Render, create a **Web Service** from this repository (or use **New → Blueprint** to pick up `render.yaml`).
2. Settings: root directory `backend`, build command `npm install`, start command `npm start`, health check path `/api/health`.
3. Add the environment variable `DATABASE_URL` with your Neon connection string. The API also works before this is set, serving in-memory sample data.
4. Note the service URL, e.g. `https://business-intelligence-dashboard-api.onrender.com`, and verify `GET /api/health`.

### 3. Frontend — Netlify

1. In Netlify, import this repository. `netlify.toml` already sets base directory `frontend`, build command `npm run build`, and publish directory `dist`.
2. Add the environment variable `VITE_API_URL` set to your Render service URL (no trailing slash), then deploy.
3. The SPA redirect in `netlify.toml` handles client-side routing. If the API is ever unreachable, the UI falls back to bundled sample data automatically.

## Environment Variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Render (backend) | Neon Postgres connection string |
| `PORT` | Render (backend) | Provided by Render automatically; defaults to `4000` locally |
| `VITE_API_URL` | Netlify (frontend) | Base URL of the Render API |

Never commit real `.env` files or connection strings — only the `.env.example` templates are in the repo.

## Author

**Mihir Sanjeevan Peddi** — Data Analyst, Boston, MA.
