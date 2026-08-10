# Phase 0: Foundation — Design

Status: approved
Date: 2026-08-10

## Context

Optima Apartments is a Rwanda-based rental marketplace and payments platform, built in phases. This spec covers Phase 0 only: the infrastructure every later phase depends on. Phases 1 through 4 (marketplace MVP, payments, property management tools, trust and growth layer) each get their own spec once the previous phase is verified working.

Nothing in Phase 0 ships end-user features. It exists so Phase 1 can start writing listing pages against a working auth system, a real schema, and CI that catches mistakes before they reach `main`.

## Decisions made during brainstorming

- **Hosting**: Vercel for the app, Neon for managed Postgres, Upstash for managed Redis (staging and production). Local dev uses Docker Compose for Postgres and Redis so nothing touches hosted services during development.
- **Auth**: Auth.js v5 (NextAuth) with the Prisma adapter and a Credentials provider, not a hand-rolled session system.
- **Component base**: shadcn/ui primitives, copied into the repo as source and fully restyled. No shadcn visual defaults survive; Radix's accessibility handling (focus traps, aria wiring) is what we keep.
- **Package manager**: pnpm.
- **Transactional email**: Resend.

## Repo structure

Single Next.js 15 (App Router) + TypeScript app. No monorepo. Split into a separate service later only if something specific (payment webhook processing was the example given) genuinely needs independent scaling, and if that happens the reasoning gets written down at the time.

```
optima-apartments/
  src/
    app/
      (public)/          route group: marketing + browse, server-rendered
      (app)/              route group: authenticated dashboards
      api/                 API routes
    components/
      ui/                  restyled shadcn primitives
      brand/               logo, motif components (WindowMark, etc.)
    lib/                   db client, auth config, validation schemas, adapters
    server/                RBAC guards, audit logging helpers, encryption helpers
  prisma/
    schema.prisma
    migrations/
  public/brand/            logo files
  tests/
    unit/
    e2e/
  .github/
    workflows/
    dependabot.yml
```

Tooling: pnpm, ESLint + Prettier, TypeScript strict mode, Husky + lint-staged pre-commit hook. Vitest for unit tests, Playwright configured with one smoke test (deeper e2e coverage lands in later phases as features exist to test).

## Environment & config

Three environments, never sharing data:

- **Local**: `.env.local` (gitignored), Docker Compose Postgres and Redis.
- **Staging**: Vercel environment variables, separate Neon database and Upstash instance from production.
- **Production**: Vercel environment variables, its own Neon database and Upstash instance.

`.env.example` is checked in with placeholder values and a comment on each variable explaining what it's for. `.gitignore` excludes `.env*` (except `.env.example`) from the first commit.

Phase 0 environment variables:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string |
| `NEXTAUTH_SECRET` | Auth.js session/token signing |
| `NEXTAUTH_URL` | Auth.js callback base URL |
| `RESEND_API_KEY` | Transactional email (verification, password reset) |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Rate limiting |
| `SENTRY_DSN` | Error tracking |
| `FIELD_ENCRYPTION_KEY` | AES-256-GCM key for encrypting national ID / phone at rest |

Payment provider keys, Maps keys, and Africa's Talking keys are added in later phases when something actually uses them.

## Database schema

The full baseline schema is scaffolded now rather than growing incrementally per phase, since Prisma migrations are additive and this avoids rewriting migration history twice. Tables that stay empty until Phase 1 or 2 cost nothing to have in place early.

- **Location hierarchy**: `Province`, `District`, `Sector`, `Cell` as real tables (not enums or freeform strings), seeded with Kigali's actual administrative divisions in Phase 1.
- **`User`**: role enum (`TENANT`, `LANDLORD`, `AGENT`, `PROPERTY_MANAGER`, `ADMIN`), email, phone, password hash (argon2), preferred language enum (`RW`, `EN`, `FR`), national ID fields (encrypted), verification status enum, timestamps.
- **`Agency`** and **`PropertyManagementAccount`**: staff sub-account relations to `User`, for agents and property management companies managing multiple listings/landlords.
- **`Listing`**, **`VisitRequest`**, **`Lease`**, **`Payment`**, **`Review`**, **`SavedSearch`**, **`Notification`**: created now per the data model in the project brief, populated starting Phase 1 (Listing, VisitRequest) and Phase 2 (Payment).
- **`AuditLog`**: append-only. `userId`, `action`, `targetType`, `targetId`, `metadata` (JSON), `createdAt`. No `updatedAt`, no delete path anywhere in application code.

National ID number and phone number get field-level encryption (AES-256-GCM) via a Prisma Client extension that encrypts on write and decrypts on read, keyed off `FIELD_ENCRYPTION_KEY`. A server-side helper restricts national ID decryption to admin-role callers; this is enforced in code, not left to callers to self-police.

## Auth & RBAC

Auth.js v5, Prisma adapter, Credentials provider accepting email or phone number plus password. Database session strategy (not JWT), trading one extra DB read per request for the ability to revoke a session immediately on role change or ban.

Flows:
- Register (asks role at signup, routes toward role-specific onboarding, built out fully in Phase 1) → login → logout.
- Email verification: signed link via Resend, expires in 24 hours.
- Forgot/reset password: signed link, expires in 1 hour, invalidates existing sessions on reset.
- Rate limiting on `/api/auth/*` via Upstash Redis (`@upstash/ratelimit`), sliding window keyed by IP and email.

Authorization: a `requireRole()` server-side helper called at the top of every API route and server action. `middleware.ts` handles the coarse redirect (unauthenticated users can't reach `(app)` routes), but the real check always happens again in the route handler, so a spoofed or replayed request is rejected server-side even if middleware were somehow bypassed.

Every login, role change, and failed auth attempt writes an `AuditLog` row.

## Design system & component library

Tailwind config extended with the brand tokens as named colors (`aurelion`, `bistre`, `ivory`, `verified-green`, `clay-rust`, `stone`), plus computed Bistre 90/70/40 tints for secondary dark surfaces and disabled states. Fraunces (variable) and Inter loaded via `next/font`, JetBrains Mono for prices, reference numbers, and receipts. Both provided logo files moved into `public/brand/`.

Components built in Phase 0 (shadcn primitives as the headless/accessible base, fully restyled): Button, Input, Select, Checkbox, Dialog, Dropdown Menu, Tabs, Badge (including a Verified badge in `verified-green`), Card, Avatar, Skeleton, Toast, Tooltip. Each has hover/press micro-interactions via Framer Motion (subtle scale/elevation, not just a color swap), routed through a shared `useReducedMotion` wrapper so `prefers-reduced-motion` is respected everywhere at once rather than per component.

The 4-pane window motif ships as one reusable `<WindowMark />` SVG component, used in Phase 0 only as the reference example on one empty/skeleton state. Broader use across the product is a later-phase decision, made deliberately rather than by copy-paste.

No full pages beyond a `/dev/components` showcase route (removed or gated before production) get built in Phase 0. Homepage, listing pages, and dashboards start in Phase 1.

## CI/CD, security baseline, testing

**CI**: GitHub Actions on every push and pull request — install (pnpm, cached), lint, type-check, `prisma migrate diff` drift check, unit tests, Playwright smoke test. Branch protection blocks merging to `main` on failure. A separate scheduled workflow runs `pnpm audit`; Dependabot is configured via `.github/dependabot.yml`.

**Security middleware**: `middleware.ts` sets CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` on every response. CSRF protection via Auth.js's built-in double-submit cookie on auth actions, plus origin-checking as a second layer on all state-changing API routes.

**Error tracking**: `@sentry/nextjs` wired for client and server, capturing unhandled exceptions from the first deploy. Requires a Sentry account and DSN, which the user provides; not something that gets created automatically.

**Testing**: Vitest unit tests cover the RBAC helper, the field-encryption Prisma extension, and password/token utilities. One Playwright smoke test covers register → verify email (test inbox stub) → log in → land on the correct role-based dashboard stub.

## Explicitly out of scope for Phase 0

Deferred to later phases because nothing in Phase 0 needs them yet:

- BullMQ / job queue (no async work exists yet; email sends go out inline via Resend)
- Maps integration
- Payment provider adapter
- SMS / Africa's Talking
- Actual listing, dashboard, or marketing page UI beyond the component showcase and dashboard stubs

## Success criteria

Phase 0 is done when: `pnpm dev` runs locally against Docker Compose Postgres/Redis; a user can register (choosing a role), verify their email, log in, and land on a role-appropriate dashboard stub; RBAC rejects a direct API call from the wrong role; CI runs lint/type-check/tests and blocks a failing PR; the repo is pushed to `main` on GitHub with the design system tokens visible on `/dev/components`.
