# Optima Apartments

Rental marketplace and payments platform for Rwanda.

## Stack

Next.js 16 (App Router), TypeScript, Tailwind CSS v4, Prisma 7, PostgreSQL, Auth.js v5, Redis.

## Local setup

1. Install dependencies: `pnpm install`
2. Copy `.env.example` to `.env.local` and fill in the values. Generate `NEXTAUTH_SECRET` and `FIELD_ENCRYPTION_KEY` with `openssl rand -base64 32`.
3. Make sure PostgreSQL is running locally with an `optima_apartments` database owned by an `optima` role that has `CREATEDB` (Prisma needs it for the shadow database used during migrations):
   ```sql
   CREATE ROLE optima WITH LOGIN PASSWORD 'optima' CREATEDB;
   CREATE DATABASE optima_apartments OWNER optima;
   ```
4. Point `REDIS_URL` at a dev Redis database (a free Upstash database works well; use its TCP `rediss://` connection string, not the REST URL/token pair).
5. Run migrations: `pnpm db:migrate`
6. Start the dev server: `pnpm dev`
7. Visit `http://localhost:3000`

## Testing

- Unit tests: `pnpm test`
- End-to-end tests: `pnpm build && pnpm test:e2e` (spins up a production server; needs a working `RESEND_API_KEY` since the register flow sends a real verification email)
- Type check: `pnpm typecheck`
- Lint: `pnpm lint`

## Database

Schema lives in `prisma/schema.prisma`. The generated client outputs to `src/generated/prisma` (gitignored, regenerated via `pnpm db:generate`, also runs automatically on `pnpm install` via the `postinstall` script). Never edit the production database by hand, always go through a migration:

```bash
pnpm exec prisma migrate dev --name describe_the_change
```

Prisma 7 reads the connection string from `prisma.config.ts`, not from `schema.prisma`, and the app connects through the `@prisma/adapter-pg` driver adapter rather than the classic bundled query engine.

## Email

Transactional email goes through Resend. Without a verified sending domain, `RESEND_FROM_EMAIL` falls back to Resend's shared sandbox sender (`onboarding@resend.dev`), which only works when the recipient is also a Resend test address (`delivered@resend.dev`, or `delivered+anything@resend.dev`). Set `RESEND_FROM_EMAIL` to a real address once a sending domain is verified in the Resend dashboard.

## Environment variables

See `.env.example` for the full list and what each one is for. Local values go in `.env.local`, which is gitignored. Staging and production values live in Vercel's environment variable settings, never in the repo.

## Backup strategy

Production Postgres runs on Neon, which takes automatic point-in-time-recovery snapshots. Before any manual migration against production, take a manual snapshot from the Neon dashboard first.
