# Pelican

Full-stack Turborepo for a looksmaxxing and leanness app, with a Next.js web app, an Expo mobile app, a Hono API, Prisma, and a shared Crisp Editorial design system.

## Workspace

| Path | Package | Role |
| --- | --- | --- |
| `apps/web` | `@pelican/web` | Next.js App Router dashboard |
| `apps/mobile` | `mobile` | Expo React Native app (Expo Go) |
| `apps/api` | `@pelican/api` | Hono API (`/health`, `/api/v1`) |
| `packages/db` | `@pelican/db` | Prisma schema, client singleton, migrations |
| `packages/shared` | `@pelican/shared` | Shared TypeScript types, nutrition math, plans |
| `packages/ui` | `@pelican/ui` | Shared iOS Editorial React components |
| `packages/typescript-config` | `@pelican/typescript-config` | Shared TypeScript configs |
| `packages/eslint-config` | `@pelican/eslint-config` | Shared ESLint configs |

## Prerequisites

- Node.js 22.12+
- pnpm 10+
- Neon.tech serverless PostgreSQL (primary), or local PostgreSQL 14+ (optional)

## Setup

```bash
pnpm install
pnpm db:generate
```

`pnpm install` also generates the Prisma client through the database package.

### Environment

Set these in the process environment (or a local `.env` that you create yourself; it is gitignored). Do not commit secrets.

- `DATABASE_URL` — Neon pooled PostgreSQL URL for API runtime queries (`-pooler` host, `sslmode=require`)
- `DIRECT_URL` — Neon direct/unpooled PostgreSQL URL for Prisma CLI migrations (falls back to `DATABASE_URL`)
- `API_PORT` — API port, default `4000`
- `API_URL`, `CORS_ORIGIN` — API server settings
- `DEEPSEEK_API_KEY` — DeepSeek API key, server only. Never put this in the mobile app
- `DEEPSEEK_MODEL` — optional model override, default `deepseek-flash`
- `DEEPSEEK_PRO_MODEL` — optional higher-quality model for Premium priority AI
- `OPENAI_API_KEY`, `XAI_API_KEY` — optional fallback coach and scan keys
- `PELICAN_STORE=memory` — force the in-memory API store
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` — optional Razorpay keys for the payment adapter stub. This build still mocks charges
- `NEXT_PUBLIC_API_URL` — web client API URL
- `EXPO_PUBLIC_API_URL` — mobile client API URL, default `http://localhost:4000`

The API and Prisma config load a repo-root `.env` automatically when that file exists. For Expo, set `EXPO_PUBLIC_API_URL` before starting Metro. On a physical phone, `localhost` is the phone itself, so use the laptop LAN IP, for example `http://192.168.0.201:4000`.

Payments in this PR are mocked behind a `PaymentProvider` interface. Real App Store / Play subscriptions need store billing (for example via RevenueCat) before launch. Razorpay keys are read only if you later enable that adapter.

## Database

Neon.tech is the primary PostgreSQL provider. Copy both connection strings:

1. **Pooled** (`DATABASE_URL`) — hostname includes `-pooler`. Used by the API at runtime through `@prisma/adapter-neon`.
2. **Direct** (`DIRECT_URL`) — hostname without `-pooler`. Used by Prisma CLI.

Local PostgreSQL still works with `@prisma/adapter-pg`: set `DATABASE_URL` and omit `DIRECT_URL`.

```bash
pnpm db:generate
pnpm --filter @pelican/db db:migrate:deploy
# or, for local development migrations
pnpm db:migrate
pnpm db:seed
```

If `DATABASE_URL` is unset, `PELICAN_STORE=memory`, or Neon/Postgres is unreachable, the API falls back to the in-memory store.

## Run

API:

```bash
pnpm --filter @pelican/api dev
```

Phone / Expo Go:

```bash
# simulator
EXPO_PUBLIC_API_URL=http://localhost:4000 pnpm --filter mobile start

# physical phone on the same Wi-Fi
EXPO_PUBLIC_API_URL=http://192.168.0.201:4000 pnpm --filter mobile start
```

Then open the project in Expo Go. Create Account calls `POST /api/v1/auth/session` and `PUT /api/v1/profile/onboarding`. If the API is unreachable, the app keeps working from AsyncStorage and deterministic scoring, with a subtle offline note.

The mobile flow is onboarding, a 3-day trial paywall, then the 4-tab scoreboard (`Today`, `Scan`, `Protocol`, `Coach`). Today includes Snap a meal and Your plan today.

## AI

DeepSeek is the primary provider (`https://api.deepseek.com`, Chat Completions, `deepseek-flash`). Face scans, Looks Coach, snap-a-meal, and meal plans fall back to OpenAI/xAI when those keys exist, then to deterministic logic. The API never logs keys or photos.

## Build, lint, and types

```bash
pnpm build
pnpm lint
pnpm check-types
pnpm test
```

## Design

The mobile scoreboard uses the Crisp Editorial palette:

- Canvas `#FFFFFF`, surface cards `#F6F6F7`, hairlines `#E5E5EA`
- Primary/selected `#000000`, peach accent `#F08A5D`, obsidian `#111113` for the shareable scorecard
