# Pelican

Full-stack Turborepo for daily milestones, with a Next.js web app, an Expo mobile app, a Hono API, Prisma, and a shared iOS Editorial design system.

## Workspace

| Path | Package | Role |
| --- | --- | --- |
| `apps/web` | `@pelican/web` | Next.js App Router dashboard |
| `apps/mobile` | `mobile` | Expo React Native dashboard |
| `apps/api` | `@pelican/api` | Hono API (`/health`, milestones, progress, `/api/v1` looksmaxxing) |
| `packages/db` | `@pelican/db` | Prisma schema, client singleton, migrations |
| `packages/shared` | `@pelican/shared` | Shared TypeScript types and Zod schemas |
| `packages/ui` | `@pelican/ui` | Shared iOS Editorial React components |
| `packages/typescript-config` | `@pelican/typescript-config` | Shared TypeScript configs |
| `packages/eslint-config` | `@pelican/eslint-config` | Shared ESLint configs |

The web and mobile apps read and toggle milestones through `apps/api`. If the API or database is not running, both clients fall back to local sample data so the UI works immediately.

## Prerequisites

- Node.js 22.12+
- pnpm 10+
- Neon.tech serverless PostgreSQL (primary), or local PostgreSQL 14+ (optional for the first UI preview)

## Setup

```bash
pnpm install
pnpm db:generate
```

`pnpm install` also generates the Prisma client through the database package.

### Environment

Set these in the process environment (or a local `.env` that you create yourself; it is gitignored):

- `DATABASE_URL` — Neon pooled PostgreSQL URL for API runtime queries (`-pooler` host, `sslmode=require`)
- `DIRECT_URL` — Neon direct/unpooled PostgreSQL URL for Prisma CLI migrations (falls back to `DATABASE_URL`)
- `API_PORT`, `API_URL`, `CORS_ORIGIN` — API server settings
- `OPENAI_API_KEY`, `XAI_API_KEY` — optional coach and scan scoring keys
- `PELICAN_STORE=memory` — force the in-memory API store
- `NEXT_PUBLIC_API_URL` — web client API URL
- `EXPO_PUBLIC_API_URL` — mobile client API URL

The API and Prisma config load a repo-root `.env` automatically when that file exists. For the Next.js app, you can also place `NEXT_PUBLIC_API_URL` in `apps/web/.env.local`. For Expo, set `EXPO_PUBLIC_API_URL` before `pnpm --filter mobile start`. On a physical device, use your machine's LAN IP instead of `localhost`.

## Database

Neon.tech is the primary PostgreSQL provider. In the Neon console, copy both connection strings:

1. **Pooled** (`DATABASE_URL`) — hostname includes `-pooler`. Used by the API at runtime.
2. **Direct** (`DIRECT_URL`) — hostname without `-pooler`. Used by Prisma CLI for `prisma migrate deploy` and `prisma migrate dev`.

Keep the SSL query parameters Neon provides, typically `sslmode=require` or `sslmode=require&channel_binding=require`. Example shapes (replace the placeholders with your Neon values):

```bash
DATABASE_URL="postgresql://USER:PASSWORD@HOST-pooler.REGION.aws.neon.tech/DBNAME?sslmode=require&channel_binding=require"
DIRECT_URL="postgresql://USER:PASSWORD@HOST.REGION.aws.neon.tech/DBNAME?sslmode=require&channel_binding=require"
```

Local PostgreSQL still works: set `DATABASE_URL` to your local instance and omit `DIRECT_URL`.

Generate the client and apply the schema:

```bash
pnpm db:generate
pnpm --filter @pelican/db db:migrate:deploy
# or, for local development migrations
pnpm db:migrate
pnpm db:seed
```

Useful Prisma scripts in `@pelican/db`:

- `db:generate` — generate Prisma Client
- `db:push` — push the schema without creating a migration
- `db:migrate` — create and apply a development migration
- `db:migrate:deploy` — apply existing migrations over the direct Neon connection

If `DATABASE_URL` is unset, `PELICAN_STORE=memory`, or Neon/Postgres is unreachable, the API falls back to the in-memory store.

## Run

Start every app:

```bash
pnpm dev
```

Or start services individually:

```bash
pnpm --filter @pelican/api dev
pnpm --filter @pelican/web dev
pnpm --filter mobile start
```

- Web: [http://localhost:3000](http://localhost:3000)
- API: [http://localhost:4000/health](http://localhost:4000/health)
- Mobile: Expo Dev Tools from `pnpm --filter mobile start`

On a fresh clone, `pnpm install && pnpm --filter mobile start` is enough. Metro resolves `@pelican/shared` from `packages/shared/src/index.ts` through the `react-native` export condition, so you do not need a manual shared build before launching Expo Go.

The mobile app opens a looksmaxxing onboarding flow for face aesthetics, leanness, and debloat, then a 4-tab scoreboard (`Today`, `Scan`, `Protocol`, `Coach`). Use **Replay onboarding** on the Coach tab to run the flow again.

## Build, lint, and types

```bash
pnpm build
pnpm lint
pnpm check-types
pnpm test
```

The API serves the looksmaxxing product under `/api/v1`. Authenticate with `POST /api/v1/auth/session`, then send `Authorization: Bearer <token>` or `X-User-Id`. If `DATABASE_URL` is unset or Neon/Postgres is unavailable, the API falls back to an in-memory store.

## Design

The mobile scoreboard uses the Crisp Editorial palette:

- Canvas `#FFFFFF`, surface cards `#F6F6F7`, hairlines `#E5E5EA`
- Primary/selected `#000000`, peach accent `#F08A5D`, obsidian `#111113` for the shareable scorecard

The Dark Obsidian Glide mark ships as `apps/web/public/pelican-logo.jpg` and `apps/mobile/assets/pelican-logo.jpg`.
