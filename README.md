# RAV GrowthOS / VentureGuide

Production-oriented monorepo for the VentureGuide SaaS platform (React + Express + PostgreSQL + Stripe + OpenAI workflows).

## Prerequisites

- Node.js 20+
- PostgreSQL 14+
- `npm` 10+

## Environment Variables

Copy `.env.example` to `.env` and fill values:

```bash
cp .env.example .env
# then edit .env
```

Minimum required values:

```bash
DATABASE_URL=postgres://postgres:postgres@localhost:5432/ventureguide
SESSION_SECRET=replace-with-a-long-random-secret
OPENAI_API_KEY=sk-...
STRIPE_SECRET_KEY=sk_live_or_test
VITE_STRIPE_PUBLIC_KEY=pk_live_or_test
```

Optional compatibility variables already supported by server routes:

- `AI_INTEGRATIONS_OPENAI_API_KEY` (used if provided, otherwise `OPENAI_API_KEY`)
- `AI_INTEGRATIONS_OPENAI_BASE_URL`
- `REPLIT_DOMAINS` (managed webhook auto-registration)

## Local Setup

```bash
npm install
npm run db:push
npm run dev
```

App serves on `http://localhost:5000`.

## Production Build & Run

```bash
npm run build
npm start
```

## Tests

```bash
npm test
```

## Async Jobs

- Refresh endpoints now support async mode by adding `?async=true`:
  - `POST /api/agents/funding/refresh?async=true`
  - `POST /api/agents/resources/refresh?async=true`
  - `POST /api/agents/compliance/refresh?async=true`
- Query job status:
  - `GET /api/jobs`
  - `GET /api/jobs/:jobId`

## Deployment Notes

- Ensure Postgres is reachable from the app container/VM.
- Set secure `SESSION_SECRET` and production Stripe/OpenAI keys.
- Run schema migrations (`npm run db:push`) before first production start.
- Expose `/api/health` to load balancer health checks.
