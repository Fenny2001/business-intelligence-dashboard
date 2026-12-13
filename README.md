# AI Business Intelligence Dashboard — AI Analyst Agent

**Suggested GitHub repo description:** AI Analyst Agent for small businesses — ask sales questions in plain English, a tool-calling agent queries Postgres and answers with grounded numbers + next actions. React/Netlify, Express/Render, Neon, optional LLM.

A full-stack sales analytics dashboard with a tool-calling **AI Analyst Agent**, built as a portfolio project by **Mihir Sanjeevan Peddi**, a Data Analyst drawing on UMass Boston MSIS coursework in Database Management, Business Intelligence, Big Data, Machine Learning, and Systems Analysis and Design.

## The Problem

Small and mid-size businesses collect sales data but often cannot afford a full-time data analyst. Managers wait days for reports, or decide on gut feeling — so revenue drops, unprofitable regions/products, and demand changes are spotted too late.

## Who It's For

Owners and managers of small/mid-size retail, e-commerce, or distribution businesses who need answers like *"Where are we losing money?"* or *"What should I focus on this month?"* without hiring an analyst or learning SQL/BI tools.

## The Solution

A dashboard plus an **AI Analyst Agent** you can ask in plain English. The agent plans which data tools to call (KPIs, region/category breakdowns, top products, forecast, anomaly detection), executes them against the database, and synthesizes a grounded answer — ending with a practical suggested next action. Anomaly detection acts as an early-warning system, and a next-month forecast supports inventory/staffing planning.

## Impact: Time-to-Insight

- **Before:** email an analyst / build a spreadsheet, wait hours-to-days, numbers may be stale.
- **With this:** ask a question, get a grounded answer with the agent's tool steps shown, in seconds.
- **Early warning:** anomalous months/categories are flagged automatically instead of at month-end review.

> **Sample data notice:** Every figure in this project comes from a synthetic sample/demo dataset generated in code (530 sample orders across 2025). It does not represent any real company, customer, or transaction.

## Live Demo

- Frontend (Netlify): https://business-intelligence-dashboard-1j2o.netlify.app/
- Backend API (Render): https://business-intelligence-dashboard-api.onrender.com/ (health: `/api/health`)
- Database: Neon Postgres (AWS US East), seeded automatically on first boot with the synthetic sample dataset
- **Demo account:** `demo@businessiq.app` / `demo1234` — a public demo login (also one-click on the login page). Or create your own free account.

## Product Experience

The app is branded **BusinessIQ** with a dark, editorial "analyst's desk" identity
(deep charcoal, warm amber, Fraunces serif display type, film grain, animated
chart-line hero, marquee, scroll-reveal motion) — deliberately distinct from the
light retail look of the companion RetailIQ project.

- **Landing page** (`#/`) — explains the problem, what the product does, how the
  agent works, sample questions with sample answers, stack, and honest
  sample-data/pricing notes (free portfolio demo, not a paid SaaS).
- **Sign up / Log in** (`#/signup`, `#/login`) — real accounts against the backend
  (see Auth below), validation and error states, one-click demo account.
- **Dashboard** (`#/app`, login required) — KPIs, filters, charts, top products,
  and the AI Analyst chat, restyled to match; top bar shows your email + log out.

## Auth

- `POST /api/auth/signup` `{name, email, password}` → `{token, user}` (409 on duplicate email)
- `POST /api/auth/login` `{email, password}` → `{token, user}` (generic 401 on bad credentials)
- `GET /api/auth/me` with `Authorization: Bearer <token>` → `{user}`
- Passwords are hashed with Node `crypto` **scrypt** + per-user salt; sessions are
  HMAC-SHA256 signed tokens (7-day expiry). Set **`AUTH_SECRET`** in Render for
  production; without it a dev fallback secret is used and a warning is logged.
- Users live in the Neon `users` table (auto-created on boot, demo account seeded
  insert-only). Without `DATABASE_URL`, an in-memory store (with the same demo
  account) keeps local/demo auth working. Plain passwords are never stored or logged.

## Screenshots

<!-- TODO: add screenshots after deployment, e.g. ![Dashboard](docs/screenshot-dashboard.png) -->

_Screenshots to be added after deployment._

## Features

- **Landing page + real auth** — public marketing page explaining the product, sign-up/log-in against the backend (scrypt-hashed passwords, signed tokens), one-click demo account, login-gated dashboard
- **Ask the AI Analyst (agent chat)** — plain-English questions, suggested manager prompts, expandable "Agent steps" showing every tool call, and a practical suggested next action in each answer

- **KPI cards** — total revenue, total profit and margin, order count, units sold, and average order value
- **Monthly sales trend chart** — revenue vs. profit across 12 months
- **Revenue by category** bar chart and **revenue by region** donut chart
- **Region and category filters** that update every KPI, chart, and table
- **Top products table** ranked by revenue
- **Graceful sample-data fallback** — if the API is unreachable or `VITE_API_URL` is not set, the frontend renders the bundled sample dataset so the demo always works
- **Database-optional API** — the backend reads from Neon Postgres when `DATABASE_URL` is set and serves the same sample dataset in-memory when it is not
- **LLM-optional agent** — with `LLM_API_KEY` set, an OpenAI-compatible model drives a real function/tool-calling loop; without a key, deterministic planning + templated synthesis answers fully, so the demo costs nothing to run

## AI Analyst Agent Architecture

```text
User question
  -> PLAN    agent decides which tools are needed
  -> ACT     tools execute over the data layer (Neon Postgres or sample fallback)
  -> OBSERVE tool results are collected (shown in the UI as "Agent steps")
  -> ANSWER  synthesis grounded ONLY in tool results + a suggested next action
```

**Tools:** `get_kpis`, `get_sales_trend`, `get_category_breakdown`, `get_region_breakdown`, `get_top_products`, `forecast_next_month` (OLS linear-trend forecast with slope and R²), `detect_anomalies` (z-score over monthly revenue and category margins).

**Modes:** `llm` (model picks tools via function calling, results are fed back, loop repeats up to 4 steps) or `agent-fallback` (deterministic intent planning + templated synthesis). The frontend also has a labelled `client-fallback` so the Netlify demo answers even if the API is unreachable. Numbers always come from tool execution, never from model memory — the core anti-hallucination design.

### AI engineering concepts demonstrated

- Tool / function calling with a typed tool registry and argument validation
- Agent planning loop (plan → act → observe → answer) with a step cap
- Grounded synthesis: answers cite only executed tool results
- Prompt/context construction (system prompt, tool schemas, tool-result messages)
- Graceful fallback design (LLM → deterministic agent → client-side agent)
- Statistical tools alongside the LLM (linear-regression forecast, z-score anomaly detection)

### Example questions

- "Where are we losing money?"
- "What should I focus on this month?"
- "Any warning signs in sales?"
- "Forecast next month and tell me how to prepare"
- "Which region is most profitable?"

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite, Recharts |
| Backend | Node.js, Express |
| AI agent | Tool-calling agent; optional OpenAI-compatible LLM (`LLM_API_KEY`, `LLM_MODEL`, `LLM_BASE_URL`) with deterministic fallback |
| Database | Neon Postgres (`pg`) |
| Frontend hosting | Netlify |
| Backend hosting | Render |

## Project Structure

```text
business-intelligence-dashboard/
├── frontend/          # Vite + React app (Netlify)
│   └── src/
│       ├── components/  # KpiCard, AgentChat
│       ├── data/      # bundled sample dataset (fallback)
│       └── lib/       # API client + aggregation helpers
├── backend/           # Node + Express API (Render)
│   ├── src/           # index.js (API), agent.js (AI Analyst Agent), analytics.js, db.js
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
| POST | `/api/agent/chat` | AI Analyst Agent. Body: `{ "message": "Where are we losing money?" }`. Returns `{ answer, toolsUsed, dataSource, mode, suggestions }` |

Example: `GET /api/sales?region=East&category=Electronics`

Agent example:

```bash
curl -X POST http://localhost:4000/api/agent/chat \
  -H 'Content-Type: application/json' \
  -d '{"message":"Which region is most profitable?"}'
```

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
| `LLM_API_KEY` | Render (backend) | Optional. Enables LLM tool-calling mode; agent works without it |
| `LLM_MODEL` | Render (backend) | Optional, default `gpt-4o-mini` |
| `LLM_BASE_URL` | Render (backend) | Optional, default `https://api.openai.com/v1` (any OpenAI-compatible provider) |
| `PORT` | Render (backend) | Provided by Render automatically; defaults to `4000` locally |
| `VITE_API_URL` | Netlify (frontend) | Base URL of the Render API |

Never commit real `.env` files or connection strings — only the `.env.example` templates are in the repo.

## Limitations

- All data is a synthetic sample/demo dataset — connect a real sales database for real use.
- The forecast is a basic linear trend: it ignores seasonality, promotions, and external factors.
- Anomaly flags are statistical (z-score), not proof of a business problem.
- Agent suggestions are informational only and are not financial advice.
- Without `LLM_API_KEY`, answers use deterministic planning/templates rather than a language model.

## Author

**Mihir Sanjeevan Peddi** — Data Analyst, Boston, MA.
