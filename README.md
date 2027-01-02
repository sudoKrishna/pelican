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
- `DODO_PAYMENTS_API_KEY` — Dodo Payments API key. When unset, billing stays mocked for local dev
- `DODO_PAYMENTS_WEBHOOK_SECRET` — Standard Webhooks signing secret for `POST /api/v1/billing/webhook`
- `DODO_PAYMENTS_ENVIRONMENT` — `test_mode` (default) or `live_mode`
- `DODO_PRODUCT_PLUS`, `DODO_PRODUCT_PRO`, `DODO_PRODUCT_PREMIUM` — Dodo subscription product ids
- `NEXT_PUBLIC_API_URL` — web client API URL
- `EXPO_PUBLIC_API_URL` — mobile client API URL, default `http://localhost:4000`

The API and Prisma config load a repo-root `.env` automatically when that file exists. For Expo, set `EXPO_PUBLIC_API_URL` before starting Metro. On a physical phone, `localhost` is the phone itself, so use the laptop LAN IP, for example `http://192.168.0.201:4000`.

## Dodo Payments

Dodo is the primary payment provider when `DODO_PAYMENTS_API_KEY` is set. Test mode uses `https://test.dodopayments.com`; live mode uses `https://live.dodopayments.com`. Checkout supports INR. UPI is available for India (`upi_intent`) when billing country is `IN` and currency is INR.

Dashboard steps:

1. Create three subscription products priced in INR: Plus ₹50/month, Pro ₹150/month, Premium ₹500/month.
2. On each product, set Trial Period Days to `3` and Trial Amount to `500` paise. Dodo paid trials use `trial_amount` on the product price, in paise, and the app charges a ₹5 trial.
3. Copy the three product ids into `DODO_PRODUCT_PLUS`, `DODO_PRODUCT_PRO`, and `DODO_PRODUCT_PREMIUM`.
4. Create a webhook pointing at `<API_URL>/api/v1/billing/webhook` and copy the signing secret into `DODO_PAYMENTS_WEBHOOK_SECRET`.
5. The webhook needs a public URL. For local testing, expose the API with a tunnel such as `cloudflared` or ngrok and use that URL.

Plus stays at ₹50/month for now. Per Dodo's docs (https://docs.dodopayments.com/features/payment-methods/india), an INR payment must be at least ₹5.00, and INR subscriptions must also be at least the equivalent of USD $1.00, so a ₹50 subscription product may be rejected by Dodo. If it is, raise the Plus price in the shared config (`packages/shared/src/billing.ts`). If Dodo checkout creation fails, the API returns HTTP 422 with a readable message and the paywall shows that message.

The paywall opens Dodo checkout in the browser and returns through `pelican://billing/return`. Entitlements update from the webhook, so the app polls `GET /api/v1/billing/me` for about 15 seconds after return.

Store policy: iOS App Store rules generally require in-app purchase for digital subscriptions unlocked inside the app. Web checkout links have region-specific rules. Google Play has its own billing rules, including user-choice billing in India. Do not ship this web checkout as the only unlock path on store builds without checking current store policy.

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

After a face scan, Scan and the scan result open a Concern Map. DeepSeek reports only visible concerns. Remedy text comes from the curated library in `packages/shared`, with a cosmetic-guidance disclaimer. The face view is a 2.5D SVG head with perspective rotateX/rotateY on drag and pinch to zoom. Expo GL is listed for Expo Go on SDK 58, but `three` plus `@react-three/fiber/native` could not be verified on a device in this environment and has known Expo Go rendering failures, so the map does not use that 3D stack.

## AI

DeepSeek is the primary provider (`https://api.deepseek.com`, Chat Completions, `deepseek-flash`). Face scans, Looks Coach, snap-a-meal, and meal plans fall back to OpenAI/xAI when those keys exist, then to deterministic logic. The API never logs keys or photos.

Snap a meal uses two vision stages. Stage 1 describes each item. Stage 2 chooses a `dish_id` from the 30 nearest Indian dishes, or `unknown`. If the match is weak or the dish is not Indian, the scanner names it freely and looks up nutrition in the worldwide USDA table, then Open Food Facts. `MEAL_VISION_PROVIDER` defaults to `gemini` (`gemini-2.5-flash-lite`, escalating to `gemini-2.5-flash` when confidence is low). If Gemini is missing a key or errors, the API falls back to the next configured provider and logs which one ran. `MEAL_VISION_ENSEMBLE=true` runs a second provider when that key is set.

### Meal photo eval

Do not commit meal photos. Build a private folder of your own plates and name each file `<label>__anything.jpg`. Use `+` for more than one dish, for example `aloo-sabzi+poori+suji-halwa__lunch.jpg`.

```bash
pnpm --filter @pelican/api exec tsx scripts/meal-eval.ts --dir /path/to/meal-photos
```

The script prints item-level precision, recall, and top-3 accuracy for the active provider. Without `--dir`, it scores the synthetic fixtures used in CI.

Public Indian food photo sets, with licenses to check before download:

- [Indian Food Images](https://www.kaggle.com/datasets/iamsouravbanerjee/indian-food-images-dataset) on Kaggle. Check the dataset license on the Kaggle page before use.
- [Food-101](https://data.vision.ee.ethz.ch/cvl/datasets_extra/food-101/) includes a few Indian dishes and is released for research use. See the dataset page for terms.

These sets are optional references. The eval is meant to run on the user's own meal photos.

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
