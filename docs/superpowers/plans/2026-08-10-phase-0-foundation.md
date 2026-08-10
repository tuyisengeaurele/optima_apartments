# Phase 0: Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up the Optima Apartments infrastructure: repo, CI, database schema, auth with RBAC, and a restyled component library, so Phase 1 can start writing marketplace features on solid ground.

**Architecture:** Single Next.js 15 App Router + TypeScript app, no monorepo. PostgreSQL via Prisma, Redis for rate limiting, Auth.js v5 with a Credentials provider (JWT sessions, since Auth.js forces JWT for Credentials), field-level AES-256-GCM encryption for national ID and phone number with a separate HMAC lookup hash for exact-match queries.

**Tech Stack:** Next.js 15, TypeScript, Tailwind CSS, Prisma, PostgreSQL, Auth.js v5, `@node-rs/argon2`, Resend, `ioredis` + `rate-limiter-flexible`, shadcn/ui primitives, Framer Motion, Sentry, Vitest, Playwright, GitHub Actions, pnpm.

---

## Branch strategy

All Phase 0 work happens on a feature branch, not directly on `main`. Before Task 1, create and check out `phase-0-foundation`:

```bash
git checkout -b phase-0-foundation
```

Every task's commit lands on this branch. Task 26 opens a pull request into `main` instead of pushing straight to `main`; CI must pass before merge. Commit messages stay short, one plain sentence, no body text.

---

## Deviations from the approved spec (discovered while planning)

1. **Session strategy**: Auth.js does not support database sessions with the Credentials provider — it requires JWT in that combination. We use JWT sessions with a `sessionInvalidatedAt` timestamp on `User`, checked against the token's issued-at time on every request, to preserve "revoke immediately on role change or ban."
2. **Redis client**: swapped `@upstash/ratelimit` (REST-only) for `ioredis` + `rate-limiter-flexible`, because plain Docker Compose Redis doesn't speak Upstash's REST protocol, and this way local dev and Upstash-in-production use the same code path (Upstash also exposes a standard TCP endpoint). One `REDIS_URL` env var instead of `UPSTASH_REDIS_REST_URL`/`TOKEN`.
3. **Phone/national ID lookups**: added `phoneHash` and `nationalIdHash` columns (HMAC-SHA256, deterministic) alongside the AES-GCM encrypted values, because random-IV encryption can't be queried by exact match and phone number doubles as a login identifier.
4. **Auth.js Prisma adapter**: not used. Since Credentials-only auth bypasses the adapter for session/user persistence anyway, we manage `User` directly and skip the standard `Account`/`Session` adapter tables, which only matter once OAuth providers are added.

---

## Task 1: Initialize Next.js project and base tooling

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `.eslintrc.json`, `.prettierrc`, `postcss.config.mjs`

- [ ] **Step 1: Scaffold the app**

Run:
```bash
pnpm dlx create-next-app@latest . --typescript --tailwind --app --eslint --src-dir --import-alias "@/*" --use-pnpm
```
When prompted, decline Turbopack-specific defaults if asked anything unusual; accept the rest.

- [ ] **Step 2: Enable TypeScript strict mode**

Edit `tsconfig.json`, ensure `compilerOptions.strict` is `true` and add:
```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "forceConsistentCasingInFileNames": true
  }
}
```

- [ ] **Step 3: Add Prettier**

Run:
```bash
pnpm add -D prettier eslint-config-prettier
```

Create `.prettierrc`:
```json
{
  "semi": true,
  "singleQuote": false,
  "trailingComma": "es5",
  "printWidth": 100
}
```

Update `.eslintrc.json` to extend `prettier` last:
```json
{
  "extends": ["next/core-web-vitals", "next/typescript", "prettier"]
}
```

- [ ] **Step 4: Add Husky + lint-staged pre-commit hook**

Run:
```bash
pnpm add -D husky lint-staged
pnpm dlx husky init
```

Add to `package.json`:
```json
{
  "lint-staged": {
    "*.{ts,tsx}": ["eslint --fix", "prettier --write"],
    "*.{json,md,css}": ["prettier --write"]
  }
}
```

Replace the contents of `.husky/pre-commit` with:
```bash
pnpm lint-staged
```

- [ ] **Step 5: Add core scripts to package.json**

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test",
    "db:migrate": "prisma migrate dev",
    "db:generate": "prisma generate",
    "db:seed": "tsx prisma/seed.ts"
  }
}
```

- [ ] **Step 6: Verify the app runs**

Run: `pnpm dev`
Expected: server starts on `http://localhost:3000`, default Next.js page loads. Stop the server (Ctrl+C).

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "scaffold next.js app with typescript, tailwind, eslint, husky"
```

---

## Task 2: Git hygiene and brand assets

**Files:**
- Modify: `.gitignore`
- Create: `.env.example`
- Move: `logo nobg.png` → `public/brand/logo-transparent.png`, `logo with  wbg.png` → `public/brand/logo-white-bg.png`

- [ ] **Step 1: Extend .gitignore**

Append to `.gitignore` (create-next-app already ignores `node_modules`, `.next`, etc.):
```
# env
.env
.env.local
.env.*.local

# editors
.vscode/*
!.vscode/extensions.json

# testing
/test-results/
/playwright-report/
```

- [ ] **Step 2: Move brand assets**

```bash
mkdir -p public/brand
git mv "logo nobg.png" "public/brand/logo-transparent.png"
git mv "logo with  wbg.png" "public/brand/logo-white-bg.png"
```

- [ ] **Step 3: Create .env.example**

```env
# Postgres connection string. Local dev points at the native Postgres 17 install.
DATABASE_URL="postgresql://optima:optima@localhost:5432/optima_apartments"

# Auth.js — generate with: openssl rand -base64 32
NEXTAUTH_SECRET=""
NEXTAUTH_URL="http://localhost:3000"

# Resend transactional email — verification links, password reset
RESEND_API_KEY=""

# Redis connection string, used for rate limiting.
# Local dev: your dev Upstash TCP connection string (rediss://...)
# Staging/prod: separate Upstash TCP connection strings, never shared with dev
REDIS_URL=""

# Sentry error tracking DSN
SENTRY_DSN=""

# AES-256-GCM master key for encrypting national ID and phone number at rest.
# Generate with: openssl rand -base64 32 (must decode to exactly 32 bytes)
FIELD_ENCRYPTION_KEY=""
```

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "add gitignore rules and env template, move brand assets"
```

---

## Task 3: Local Postgres and dev Redis

No Docker on this machine. Local Postgres runs on the native PostgreSQL 17 install already present; local Redis uses a dedicated free-tier Upstash database (Redis has no good native Windows build), kept separate from staging/prod Upstash instances so dev traffic never touches real data.

**Files:** none (infra setup, no repo files)

- [ ] **Step 1: Create the local role and database**

Already done for this machine:
```bash
psql -U postgres -h localhost -c "CREATE ROLE optima WITH LOGIN PASSWORD 'optima';"
psql -U postgres -h localhost -c "CREATE DATABASE optima_apartments OWNER optima;"
```

Run: `psql -U optima -h localhost -d optima_apartments -c "SELECT current_user;"` (password `optima`)
Expected: returns `optima`, confirming the role and database are reachable.

- [ ] **Step 2: Create a dev Upstash Redis database**

In the Upstash console, create a new Redis database named something like `optima-dev`. Copy its TCP connection string (starts `rediss://`) into `.env.local` as `REDIS_URL`. This step has no repo file to commit; nothing to check in.

---

## Task 4: Design tokens — Tailwind config and fonts

**Files:**
- Modify: `tailwind.config.ts`, `src/app/layout.tsx`
- Create: `src/app/globals.css` (already exists from scaffold, edit it)

- [ ] **Step 1: Extend Tailwind theme with brand tokens**

`tailwind.config.ts`:
```ts
import type { Config } from "tailwindcss";

export default {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        aurelion: "#FBE311",
        bistre: {
          DEFAULT: "#261606",
          90: "#3A2A18",
          70: "#5C4C3D",
          40: "#9C9086",
        },
        ivory: "#FDFBF4",
        "verified-green": "#2F5233",
        "clay-rust": "#B5502D",
        stone: "#6B5B4D",
      },
      fontFamily: {
        display: ["var(--font-fraunces)", "serif"],
        sans: ["var(--font-inter)", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "monospace"],
      },
    },
  },
  plugins: [],
} satisfies Config;
```

- [ ] **Step 2: Load fonts via next/font**

`src/app/fonts.ts`:
```ts
import { Fraunces, Inter, JetBrains_Mono } from "next/font/google";

export const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  axes: ["opsz", "SOFT"],
});

export const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
});
```

Edit `src/app/layout.tsx` to apply the font variables to `<html>`:
```tsx
import "./globals.css";
import { fraunces, inter, jetbrainsMono } from "./fonts";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="bg-ivory font-sans text-bistre antialiased">{children}</body>
    </html>
  );
}
```

- [ ] **Step 3: Verify tokens render**

Run: `pnpm dev`, temporarily add `<div className="bg-aurelion p-4 font-display text-bistre">Optima</div>` to the home page.
Expected: yellow background, dark text, visibly serif (Fraunces) heading font in the browser.
Remove the temporary div after confirming.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "add design tokens and brand fonts to tailwind config"
```

---

## Task 5: Prisma schema and initial migration

**Files:**
- Create: `prisma/schema.prisma`
- Create: `src/lib/db.ts`

- [ ] **Step 1: Install Prisma**

```bash
pnpm add @prisma/client
pnpm add -D prisma tsx
pnpm dlx prisma init --datasource-provider postgresql
```

- [ ] **Step 2: Write the full schema**

`prisma/schema.prisma`:
```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role {
  TENANT
  LANDLORD
  AGENT
  PROPERTY_MANAGER
  ADMIN
}

enum Language {
  RW
  EN
  FR
}

enum VerificationStatus {
  UNVERIFIED
  PENDING
  VERIFIED
  REJECTED
}

model User {
  id                   String    @id @default(cuid())
  email                String    @unique
  emailVerifiedAt      DateTime?
  phone                String
  phoneHash            String    @unique
  passwordHash         String
  role                 Role
  preferredLanguage    Language  @default(EN)
  nationalIdNumber     String?
  nationalIdHash       String?   @unique
  verificationStatus   VerificationStatus @default(UNVERIFIED)
  sessionInvalidatedAt DateTime  @default(now())
  createdAt            DateTime  @default(now())
  updatedAt            DateTime  @updatedAt

  agencyId                    String?
  agency                      Agency?                     @relation(fields: [agencyId], references: [id])
  propertyManagementAccountId String?
  propertyManagementAccount   PropertyManagementAccount?  @relation(fields: [propertyManagementAccountId], references: [id])

  auditLogs               AuditLog[]
  emailVerificationTokens EmailVerificationToken[]
  passwordResetTokens     PasswordResetToken[]
  listings                Listing[]      @relation("ListingOwner")
  visitRequests           VisitRequest[]
  leasesAsTenant          Lease[]        @relation("LeaseTenant")
  leasesAsLandlord        Lease[]        @relation("LeaseLandlord")
  reviews                 Review[]       @relation("ReviewAuthor")
  savedSearches           SavedSearch[]
  notifications           Notification[]
}

model Agency {
  id        String    @id @default(cuid())
  name      String
  createdAt DateTime  @default(now())
  staff     User[]
  listings  Listing[]
}

model PropertyManagementAccount {
  id        String    @id @default(cuid())
  name      String
  createdAt DateTime  @default(now())
  staff     User[]
  listings  Listing[]
}

model Province {
  id        String     @id @default(cuid())
  name      String     @unique
  districts District[]
}

model District {
  id         String    @id @default(cuid())
  name       String
  provinceId String
  province   Province  @relation(fields: [provinceId], references: [id])
  sectors    Sector[]
  listings   Listing[]

  @@unique([provinceId, name])
}

model Sector {
  id         String    @id @default(cuid())
  name       String
  districtId String
  district   District  @relation(fields: [districtId], references: [id])
  cells      Cell[]
  listings   Listing[]

  @@unique([districtId, name])
}

model Cell {
  id       String    @id @default(cuid())
  name     String
  sectorId String
  sector   Sector    @relation(fields: [sectorId], references: [id])
  listings Listing[]

  @@unique([sectorId, name])
}

enum ListingVerificationStatus {
  UNVERIFIED
  PENDING
  VERIFIED
  REJECTED
}

model Listing {
  id                           String   @id @default(cuid())
  ownerId                      String
  owner                        User     @relation("ListingOwner", fields: [ownerId], references: [id])
  agencyId                     String?
  agency                       Agency?  @relation(fields: [agencyId], references: [id])
  propertyManagementAccountId  String?
  propertyManagementAccount    PropertyManagementAccount? @relation(fields: [propertyManagementAccountId], references: [id])
  title                        String
  description                  String
  districtId                   String
  district                     District @relation(fields: [districtId], references: [id])
  sectorId                     String
  sector                       Sector   @relation(fields: [sectorId], references: [id])
  cellId                       String?
  cell                         Cell?    @relation(fields: [cellId], references: [id])
  latitude                     Float?
  longitude                    Float?
  priceRwf                     Int
  bedrooms                     Int
  bathrooms                    Int
  furnished                    Boolean  @default(false)
  amenities                    String[]
  photos                       String[]
  verificationStatus           ListingVerificationStatus @default(UNVERIFIED)
  createdAt                    DateTime @default(now())
  updatedAt                    DateTime @updatedAt

  visitRequests VisitRequest[]
  leases        Lease[]
  reviews       Review[]
}

enum VisitRequestStatus {
  PENDING
  CONFIRMED
  DECLINED
  CANCELLED
  COMPLETED
}

model VisitRequest {
  id             String   @id @default(cuid())
  listingId      String
  listing        Listing  @relation(fields: [listingId], references: [id])
  tenantId       String
  tenant         User     @relation(fields: [tenantId], references: [id])
  requestedSlots DateTime[]
  confirmedSlot  DateTime?
  status         VisitRequestStatus @default(PENDING)
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt
}

enum LeaseStatus {
  DRAFT
  ACTIVE
  ENDED
  TERMINATED
}

model Lease {
  id               String   @id @default(cuid())
  listingId        String
  listing          Listing  @relation(fields: [listingId], references: [id])
  tenantId         String
  tenant           User     @relation("LeaseTenant", fields: [tenantId], references: [id])
  landlordId       String
  landlord         User     @relation("LeaseLandlord", fields: [landlordId], references: [id])
  startDate        DateTime
  endDate          DateTime
  rentAmountRwf    Int
  depositAmountRwf Int
  status           LeaseStatus @default(DRAFT)
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt

  payments Payment[]
  reviews  Review[]
}

enum PaymentMethod {
  MOMO
  AIRTEL_MONEY
  BANK_CARD
}

enum PaymentStatus {
  PENDING
  SUCCEEDED
  FAILED
  REFUNDED
}

model Payment {
  id                String   @id @default(cuid())
  leaseId           String
  lease             Lease    @relation(fields: [leaseId], references: [id])
  amountRwf         Int
  method             PaymentMethod
  providerReference String?
  status            PaymentStatus @default(PENDING)
  idempotencyKey    String   @unique
  receiptUrl        String?
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt
}

enum ReviewAuthorRole {
  TENANT
  LANDLORD
}

model Review {
  id         String   @id @default(cuid())
  leaseId    String
  lease      Lease    @relation(fields: [leaseId], references: [id])
  listingId  String
  listing    Listing  @relation(fields: [listingId], references: [id])
  authorId   String
  author     User     @relation("ReviewAuthor", fields: [authorId], references: [id])
  authorRole ReviewAuthorRole
  rating     Int
  comment    String
  flagged    Boolean  @default(false)
  createdAt  DateTime @default(now())
}

model SavedSearch {
  id            String   @id @default(cuid())
  userId        String
  user          User     @relation(fields: [userId], references: [id])
  name          String
  filters       Json
  alertsEnabled Boolean  @default(true)
  createdAt     DateTime @default(now())
}

enum NotificationChannel {
  IN_APP
  EMAIL
  SMS
}

enum NotificationStatus {
  PENDING
  SENT
  FAILED
}

model Notification {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  channel   NotificationChannel
  title     String
  body      String
  status    NotificationStatus @default(PENDING)
  readAt    DateTime?
  createdAt DateTime @default(now())
}

model AuditLog {
  id         String   @id @default(cuid())
  userId     String?
  user       User?    @relation(fields: [userId], references: [id])
  action     String
  targetType String
  targetId   String?
  metadata   Json?
  createdAt  DateTime @default(now())
}

model EmailVerificationToken {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  tokenHash String   @unique
  expiresAt DateTime
  createdAt DateTime @default(now())
}

model PasswordResetToken {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  tokenHash String   @unique
  expiresAt DateTime
  createdAt DateTime @default(now())
}
```

- [ ] **Step 3: Create the Prisma client singleton**

`src/lib/db.ts`:
```ts
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
```

- [ ] **Step 4: Run the initial migration**

Ensure local Postgres is running and `.env.local` has `DATABASE_URL` pointing at it.

Run: `pnpm dlx prisma migrate dev --name init`
Expected: migration created under `prisma/migrations/`, applies cleanly, `prisma generate` runs automatically.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "add prisma schema and initial migration"
```

---

## Task 6: Field-level encryption and lookup hashing (TDD)

**Files:**
- Create: `src/server/encryption/keys.ts`
- Create: `src/server/encryption/field-encryption.ts`
- Create: `src/server/encryption/lookup-hash.ts`
- Test: `tests/unit/encryption.test.ts`

- [ ] **Step 1: Write the failing tests**

`tests/unit/encryption.test.ts`:
```ts
import { describe, expect, it, beforeAll } from "vitest";
import { encryptField, decryptField } from "@/server/encryption/field-encryption";
import { hashForLookup } from "@/server/encryption/lookup-hash";

beforeAll(() => {
  process.env.FIELD_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
});

describe("field encryption", () => {
  it("round-trips a plaintext value", () => {
    const encrypted = encryptField("+250788123456");
    expect(encrypted).not.toBe("+250788123456");
    expect(decryptField(encrypted)).toBe("+250788123456");
  });

  it("produces different ciphertext for the same plaintext each time", () => {
    const a = encryptField("+250788123456");
    const b = encryptField("+250788123456");
    expect(a).not.toBe(b);
  });

  it("throws on a tampered payload", () => {
    const encrypted = encryptField("+250788123456");
    const tampered = encrypted.slice(0, -4) + "abcd";
    expect(() => decryptField(tampered)).toThrow();
  });

  it("throws on a malformed payload", () => {
    expect(() => decryptField("not-a-valid-payload")).toThrow("Malformed encrypted field payload");
  });
});

describe("lookup hash", () => {
  it("is deterministic for the same input", () => {
    expect(hashForLookup("+250788123456")).toBe(hashForLookup("+250788123456"));
  });

  it("differs for different input", () => {
    expect(hashForLookup("+250788123456")).not.toBe(hashForLookup("+250788999999"));
  });
});
```

- [ ] **Step 2: Install Vitest and run to confirm failure**

```bash
pnpm add -D vitest vite-tsconfig-paths
```

Create `vitest.config.ts`:
```ts
import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
  },
});
```

Run: `pnpm test`
Expected: FAIL, modules under `src/server/encryption/` don't exist yet.

- [ ] **Step 3: Implement the key derivation module**

`src/server/encryption/keys.ts`:
```ts
import crypto from "node:crypto";

function masterKey(): Buffer {
  const key = process.env.FIELD_ENCRYPTION_KEY;
  if (!key) throw new Error("FIELD_ENCRYPTION_KEY is not set");
  const buf = Buffer.from(key, "base64");
  if (buf.length !== 32) {
    throw new Error("FIELD_ENCRYPTION_KEY must decode to exactly 32 bytes");
  }
  return buf;
}

function derive(info: string): Buffer {
  return Buffer.from(crypto.hkdfSync("sha256", masterKey(), Buffer.alloc(0), info, 32));
}

export function encryptionKey(): Buffer {
  return derive("optima-field-encryption");
}

export function lookupHashKey(): Buffer {
  return derive("optima-lookup-hash");
}
```

- [ ] **Step 4: Implement field encryption**

`src/server/encryption/field-encryption.ts`:
```ts
import crypto from "node:crypto";
import { encryptionKey } from "./keys";

const ALGORITHM = "aes-256-gcm";

export function encryptField(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return [iv, authTag, ciphertext].map((b) => b.toString("base64")).join(".");
}

export function decryptField(payload: string): string {
  const parts = payload.split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed encrypted field payload");
  }
  const [ivB64, authTagB64, ciphertextB64] = parts;
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(authTagB64, "base64");
  const ciphertext = Buffer.from(ciphertextB64, "base64");
  const decipher = crypto.createDecipheriv(ALGORITHM, encryptionKey(), iv);
  decipher.setAuthTag(authTag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plaintext.toString("utf8");
}
```

- [ ] **Step 5: Implement lookup hashing**

`src/server/encryption/lookup-hash.ts`:
```ts
import crypto from "node:crypto";
import { lookupHashKey } from "./keys";

export function hashForLookup(value: string): string {
  return crypto.createHmac("sha256", lookupHashKey()).update(value).digest("hex");
}
```

- [ ] **Step 6: Run tests and confirm pass**

Run: `pnpm test`
Expected: PASS, 6 tests.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "add field-level encryption and lookup hashing for sensitive data"
```

---

## Task 7: Password hashing, tokens, and phone normalization (TDD)

**Files:**
- Create: `src/server/auth/password.ts`, `src/server/auth/tokens.ts`, `src/server/auth/phone.ts`
- Test: `tests/unit/auth-utils.test.ts`

- [ ] **Step 1: Write the failing tests**

`tests/unit/auth-utils.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { generateToken, hashToken } from "@/server/auth/tokens";
import { normalizePhone } from "@/server/auth/phone";

describe("password hashing", () => {
  it("verifies a correct password", async () => {
    const hash = await hashPassword("correct-horse-battery-staple");
    expect(await verifyPassword(hash, "correct-horse-battery-staple")).toBe(true);
  });

  it("rejects an incorrect password", async () => {
    const hash = await hashPassword("correct-horse-battery-staple");
    expect(await verifyPassword(hash, "wrong-password")).toBe(false);
  });
});

describe("token generation", () => {
  it("produces a token whose hash matches hashToken", () => {
    const { token, tokenHash } = generateToken();
    expect(hashToken(token)).toBe(tokenHash);
  });

  it("produces different tokens each call", () => {
    expect(generateToken().token).not.toBe(generateToken().token);
  });
});

describe("normalizePhone", () => {
  it("normalizes a local 07xxxxxxxx number", () => {
    expect(normalizePhone("0788123456")).toBe("+250788123456");
  });

  it("normalizes a number already in +250 format", () => {
    expect(normalizePhone("+250788123456")).toBe("+250788123456");
  });

  it("normalizes a number with spaces", () => {
    expect(normalizePhone("078 812 3456")).toBe("+250788123456");
  });

  it("throws on an unrecognized format", () => {
    expect(() => normalizePhone("12345")).toThrow();
  });
});
```

- [ ] **Step 2: Run to confirm failure**

Run: `pnpm test`
Expected: FAIL, modules don't exist yet.

- [ ] **Step 3: Implement password hashing**

```bash
pnpm add @node-rs/argon2
```

`src/server/auth/password.ts`:
```ts
import { hash, verify } from "@node-rs/argon2";

export async function hashPassword(password: string): Promise<string> {
  return hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  return verify(passwordHash, password);
}
```

- [ ] **Step 4: Implement token generation**

`src/server/auth/tokens.ts`:
```ts
import crypto from "node:crypto";

export function generateToken(): { token: string; tokenHash: string } {
  const token = crypto.randomBytes(32).toString("base64url");
  return { token, tokenHash: hashToken(token) };
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}
```

- [ ] **Step 5: Implement phone normalization**

`src/server/auth/phone.ts`:
```ts
export function normalizePhone(input: string): string {
  const digits = input.replace(/[^\d+]/g, "");
  if (digits.startsWith("+250") && digits.length === 13) return digits;
  if (digits.startsWith("250") && digits.length === 12) return `+${digits}`;
  if (digits.startsWith("0") && digits.length === 10) return `+250${digits.slice(1)}`;
  throw new Error("Enter a Rwandan phone number, for example 078xxxxxxx or +2507xxxxxxxx");
}
```

- [ ] **Step 6: Run tests and confirm pass**

Run: `pnpm test`
Expected: PASS, 8 tests (14 total with Task 6).

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "add password hashing, token generation, and phone normalization"
```

---

## Task 8: RBAC requireRole helper (TDD)

**Files:**
- Create: `src/server/auth/require-role.ts`
- Test: `tests/unit/require-role.test.ts`

- [ ] **Step 1: Write the failing tests**

`tests/unit/require-role.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { requireRole, UnauthorizedError, ForbiddenError } from "@/server/auth/require-role";

describe("requireRole", () => {
  it("returns the user when session exists and role is allowed", () => {
    const session = { user: { id: "u1", role: "ADMIN" } };
    expect(requireRole(session, "ADMIN")).toEqual(session.user);
  });

  it("allows any of multiple permitted roles", () => {
    const session = { user: { id: "u1", role: "AGENT" } };
    expect(requireRole(session, "LANDLORD", "AGENT")).toEqual(session.user);
  });

  it("throws UnauthorizedError when there is no session", () => {
    expect(() => requireRole(null, "ADMIN")).toThrow(UnauthorizedError);
  });

  it("throws UnauthorizedError when session has no user", () => {
    expect(() => requireRole({ user: null }, "ADMIN")).toThrow(UnauthorizedError);
  });

  it("throws ForbiddenError when the role is not permitted", () => {
    const session = { user: { id: "u1", role: "TENANT" } };
    expect(() => requireRole(session, "ADMIN")).toThrow(ForbiddenError);
  });
});
```

- [ ] **Step 2: Run to confirm failure**

Run: `pnpm test`
Expected: FAIL, module doesn't exist.

- [ ] **Step 3: Implement requireRole**

`src/server/auth/require-role.ts`:
```ts
import type { Role } from "@prisma/client";

export class UnauthorizedError extends Error {
  constructor(message = "Not signed in") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends Error {
  constructor(message = "Not permitted") {
    super(message);
    this.name = "ForbiddenError";
  }
}

type MinimalSession = { user: { id: string; role: string } | null } | null;

export function requireRole<T extends MinimalSession>(
  session: T,
  ...allowed: Role[]
): NonNullable<T>["user"] {
  if (!session?.user) {
    throw new UnauthorizedError();
  }
  if (!allowed.includes(session.user.role as Role)) {
    throw new ForbiddenError(`Role ${session.user.role} cannot access this resource`);
  }
  return session.user as NonNullable<T>["user"];
}
```

- [ ] **Step 4: Run tests and confirm pass**

Run: `pnpm test`
Expected: PASS, 5 new tests (19 total).

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "add server-side role authorization helper"
```

---

## Task 9: Audit log helper (TDD)

**Files:**
- Create: `src/server/audit/log.ts`
- Test: `tests/unit/audit-log.test.ts`

- [ ] **Step 1: Write the failing test**

`tests/unit/audit-log.test.ts`:
```ts
import { describe, expect, it, vi } from "vitest";
import { recordAuditLog } from "@/server/audit/log";

describe("recordAuditLog", () => {
  it("writes an audit log row with the given fields", async () => {
    const create = vi.fn().mockResolvedValue({});
    const db = { auditLog: { create } };

    await recordAuditLog(db, {
      userId: "u1",
      action: "user.registered",
      targetType: "User",
      targetId: "u1",
      metadata: { role: "TENANT" },
    });

    expect(create).toHaveBeenCalledWith({
      data: {
        userId: "u1",
        action: "user.registered",
        targetType: "User",
        targetId: "u1",
        metadata: { role: "TENANT" },
      },
    });
  });

  it("allows a null userId for pre-authentication events", async () => {
    const create = vi.fn().mockResolvedValue({});
    const db = { auditLog: { create } };

    await recordAuditLog(db, { userId: null, action: "auth.failed_login", targetType: "User" });

    expect(create).toHaveBeenCalledWith({
      data: {
        userId: null,
        action: "auth.failed_login",
        targetType: "User",
        targetId: undefined,
        metadata: undefined,
      },
    });
  });
});
```

- [ ] **Step 2: Run to confirm failure**

Run: `pnpm test`
Expected: FAIL, module doesn't exist.

- [ ] **Step 3: Implement recordAuditLog**

`src/server/audit/log.ts`:
```ts
import type { PrismaClient, Prisma } from "@prisma/client";

interface AuditLogInput {
  userId: string | null;
  action: string;
  targetType: string;
  targetId?: string;
  metadata?: Prisma.InputJsonValue;
}

export async function recordAuditLog(
  db: Pick<PrismaClient, "auditLog">,
  input: AuditLogInput
): Promise<void> {
  await db.auditLog.create({
    data: {
      userId: input.userId,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      metadata: input.metadata,
    },
  });
}
```

- [ ] **Step 4: Run tests and confirm pass**

Run: `pnpm test`
Expected: PASS, 2 new tests (21 total).

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "add append-only audit log helper"
```

---

## Task 10: Auth.js configuration and security middleware

**Files:**
- Create: `src/lib/auth.config.ts`, `src/lib/auth.ts`, `src/app/api/auth/[...nextauth]/route.ts`, `middleware.ts`, `src/types/next-auth.d.ts`

- [ ] **Step 1: Install Auth.js**

```bash
pnpm add next-auth@beta zod
```

- [ ] **Step 2: Extend the session/JWT types**

`src/types/next-auth.d.ts`:
```ts
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: string;
    } & DefaultSession["user"];
  }
  interface User {
    role: string;
    sessionInvalidatedAt: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: string;
    sessionInvalidatedAt?: string;
  }
}
```

- [ ] **Step 3: Write the edge-safe config**

`src/lib/auth.config.ts`:
```ts
import type { NextAuthConfig } from "next-auth";

export const authConfig = {
  pages: {
    signIn: "/login",
    error: "/login",
  },
  session: { strategy: "jwt" },
  callbacks: {
    authorized({ auth, request }) {
      const isLoggedIn = !!auth?.user;
      const isAppRoute = request.nextUrl.pathname.startsWith("/app");
      return isAppRoute ? isLoggedIn : true;
    },
  },
  providers: [],
} satisfies NextAuthConfig;
```

- [ ] **Step 4: Write the full node config with Credentials provider**

`src/lib/auth.ts`:
```ts
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { authConfig } from "./auth.config";
import { prisma } from "./db";
import { verifyPassword } from "@/server/auth/password";
import { normalizePhone } from "@/server/auth/phone";
import { hashForLookup } from "@/server/encryption/lookup-hash";

const credentialsSchema = z.object({
  identifier: z.string().min(3),
  password: z.string().min(8),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        identifier: { label: "Email or phone", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(rawCredentials) {
        const parsed = credentialsSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;
        const { identifier, password } = parsed.data;

        let user;
        if (identifier.includes("@")) {
          user = await prisma.user.findUnique({ where: { email: identifier.toLowerCase() } });
        } else {
          try {
            const phoneHash = hashForLookup(normalizePhone(identifier));
            user = await prisma.user.findUnique({ where: { phoneHash } });
          } catch {
            return null;
          }
        }

        if (!user || !user.emailVerifiedAt) return null;
        if (!(await verifyPassword(user.passwordHash, password))) return null;

        return {
          id: user.id,
          email: user.email,
          role: user.role,
          sessionInvalidatedAt: user.sessionInvalidatedAt.toISOString(),
        };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.sessionInvalidatedAt = user.sessionInvalidatedAt;
      }
      return token;
    },
    session({ session, token }) {
      const invalidatedAt = token.sessionInvalidatedAt ? new Date(token.sessionInvalidatedAt) : null;
      const issuedAt = token.iat ? new Date(token.iat * 1000) : null;
      if (invalidatedAt && issuedAt && invalidatedAt > issuedAt) {
        session.expires = new Date(0).toISOString();
        return session;
      }
      if (session.user && token.sub) {
        session.user.id = token.sub;
        session.user.role = token.role ?? "";
      }
      return session;
    },
  },
});
```

- [ ] **Step 5: Wire the API route**

`src/app/api/auth/[...nextauth]/route.ts`:
```ts
import { handlers } from "@/lib/auth";

export const { GET, POST } = handlers;
```

- [ ] **Step 6: Write middleware with security headers and route gating**

`middleware.ts` (project root):
```ts
import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";
import { NextResponse } from "next/server";

const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const res = NextResponse.next();
  res.headers.set(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self'"
  );
  res.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  return res;
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
```

- [ ] **Step 7: Add NEXTAUTH_SECRET to .env.local**

Run: `openssl rand -base64 32`, put the result in `.env.local` as `NEXTAUTH_SECRET`.

- [ ] **Step 8: Verify the app still builds**

Run: `pnpm typecheck && pnpm lint`
Expected: no errors.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "add auth.js configuration with credentials provider and security headers"
```

---

## Task 11: Notification email sending

**Files:**
- Create: `src/server/notifications/email.ts`

- [ ] **Step 1: Install Resend**

```bash
pnpm add resend
```

- [ ] **Step 2: Implement the email sender**

`src/server/notifications/email.ts`:
```ts
import { Resend } from "resend";

interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
}

interface EmailSender {
  send(input: SendEmailInput): Promise<void>;
}

class ResendEmailSender implements EmailSender {
  private client: Resend;

  constructor(apiKey: string) {
    this.client = new Resend(apiKey);
  }

  async send(input: SendEmailInput): Promise<void> {
    const { error } = await this.client.emails.send({
      from: "Optima Apartments <no-reply@optima-apartments.rw>",
      to: input.to,
      subject: input.subject,
      html: input.html,
    });
    if (error) throw new Error(`Resend send failed: ${error.message}`);
  }
}

let sender: EmailSender | null = null;

function getEmailSender(): EmailSender {
  if (!sender) {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) throw new Error("RESEND_API_KEY is not set");
    sender = new ResendEmailSender(apiKey);
  }
  return sender;
}

export function sendVerificationEmail(to: string, verifyUrl: string): Promise<void> {
  return getEmailSender().send({
    to,
    subject: "Verify your Optima Apartments account",
    html: `<p>Confirm your email to finish setting up your account.</p><p><a href="${verifyUrl}">Verify email</a></p><p>This link expires in 24 hours.</p>`,
  });
}

export function sendPasswordResetEmail(to: string, resetUrl: string): Promise<void> {
  return getEmailSender().send({
    to,
    subject: "Reset your Optima Apartments password",
    html: `<p>Reset your password using the link below.</p><p><a href="${resetUrl}">Reset password</a></p><p>This link expires in 1 hour. If you didn't request this, ignore this email.</p>`,
  });
}
```

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "add resend-backed transactional email sending"
```

---

## Task 12: Rate limiting for auth endpoints

**Files:**
- Create: `src/server/security/rate-limit.ts`

- [ ] **Step 1: Install ioredis and rate-limiter-flexible**

```bash
pnpm add ioredis rate-limiter-flexible
```

- [ ] **Step 2: Implement the limiter**

`src/server/security/rate-limit.ts`:
```ts
import Redis from "ioredis";
import { RateLimiterRedis } from "rate-limiter-flexible";

const redis = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379", {
  maxRetriesPerRequest: null,
});

const authRateLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: "ratelimit:auth",
  points: 5,
  duration: 60,
});

export class RateLimitExceededError extends Error {
  constructor() {
    super("Too many attempts. Wait a minute and try again.");
    this.name = "RateLimitExceededError";
  }
}

export async function enforceAuthRateLimit(key: string): Promise<void> {
  try {
    await authRateLimiter.consume(key);
  } catch {
    throw new RateLimitExceededError();
  }
}
```

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "add redis-backed rate limiting for auth endpoints"
```

---

## Task 13: Origin check for state-changing API routes

**Files:**
- Create: `src/server/security/origin-check.ts`
- Test: `tests/unit/origin-check.test.ts`

- [ ] **Step 1: Write the failing test**

`tests/unit/origin-check.test.ts`:
```ts
import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { assertTrustedOrigin, UntrustedOriginError } from "@/server/security/origin-check";

const ORIGINAL_URL = process.env.NEXTAUTH_URL;

beforeAll(() => {
  process.env.NEXTAUTH_URL = "https://optima-apartments.rw";
});

afterAll(() => {
  process.env.NEXTAUTH_URL = ORIGINAL_URL;
});

describe("assertTrustedOrigin", () => {
  it("passes when origin matches NEXTAUTH_URL", () => {
    const req = new Request("https://optima-apartments.rw/api/leases", {
      headers: { origin: "https://optima-apartments.rw" },
    });
    expect(() => assertTrustedOrigin(req)).not.toThrow();
  });

  it("throws when origin is missing", () => {
    const req = new Request("https://optima-apartments.rw/api/leases");
    expect(() => assertTrustedOrigin(req)).toThrow(UntrustedOriginError);
  });

  it("throws when origin does not match", () => {
    const req = new Request("https://optima-apartments.rw/api/leases", {
      headers: { origin: "https://evil.example" },
    });
    expect(() => assertTrustedOrigin(req)).toThrow(UntrustedOriginError);
  });
});
```

- [ ] **Step 2: Run to confirm failure**

Run: `pnpm test`
Expected: FAIL, module doesn't exist.

- [ ] **Step 3: Implement the check**

`src/server/security/origin-check.ts`:
```ts
export class UntrustedOriginError extends Error {
  constructor() {
    super("Request origin is not trusted");
    this.name = "UntrustedOriginError";
  }
}

export function assertTrustedOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  const allowed = process.env.NEXTAUTH_URL;
  if (!origin || origin !== allowed) {
    throw new UntrustedOriginError();
  }
}
```

- [ ] **Step 4: Run tests and confirm pass**

Run: `pnpm test`
Expected: PASS, 3 new tests (24 total).

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "add origin verification for state-changing api routes"
```

---

## Task 14: Register flow

**Files:**
- Create: `src/app/(public)/register/actions.ts`, `src/app/(public)/register/page.tsx`, `src/app/(public)/register/register-form.tsx`

- [ ] **Step 1: Write the server action**

`src/app/(public)/register/actions.ts`:
```ts
"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/server/auth/password";
import { normalizePhone } from "@/server/auth/phone";
import { encryptField } from "@/server/encryption/field-encryption";
import { hashForLookup } from "@/server/encryption/lookup-hash";
import { generateToken } from "@/server/auth/tokens";
import { sendVerificationEmail } from "@/server/notifications/email";
import { recordAuditLog } from "@/server/audit/log";
import { enforceAuthRateLimit, RateLimitExceededError } from "@/server/security/rate-limit";

const registerSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  phone: z.string().min(9, "Enter a valid phone number"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["TENANT", "LANDLORD", "AGENT", "PROPERTY_MANAGER"]),
  preferredLanguage: z.enum(["RW", "EN", "FR"]).default("EN"),
});

export type RegisterState = { error: string | null; success: boolean };

export async function registerAction(
  _prev: RegisterState,
  formData: FormData
): Promise<RegisterState> {
  const headerList = await headers();
  const ip = headerList.get("x-forwarded-for") ?? "unknown";

  try {
    await enforceAuthRateLimit(`register:${ip}`);
  } catch (err) {
    if (err instanceof RateLimitExceededError) {
      return { error: err.message, success: false };
    }
    throw err;
  }

  const parsed = registerSchema.safeParse({
    email: formData.get("email"),
    phone: formData.get("phone"),
    password: formData.get("password"),
    role: formData.get("role"),
    preferredLanguage: formData.get("preferredLanguage") ?? "EN",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form and try again", success: false };
  }

  const { email, phone, password, role, preferredLanguage } = parsed.data;

  let normalizedPhone: string;
  try {
    normalizedPhone = normalizePhone(phone);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Invalid phone number", success: false };
  }
  const phoneHash = hashForLookup(normalizedPhone);

  const existing = await prisma.user.findFirst({
    where: { OR: [{ email: email.toLowerCase() }, { phoneHash }] },
  });
  if (existing) {
    return { error: "An account with this email or phone number already exists", success: false };
  }

  const passwordHash = await hashPassword(password);

  const user = await prisma.user.create({
    data: {
      email: email.toLowerCase(),
      phone: encryptField(normalizedPhone),
      phoneHash,
      passwordHash,
      role,
      preferredLanguage,
    },
  });

  const { token, tokenHash } = generateToken();
  await prisma.emailVerificationToken.create({
    data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) },
  });

  const verifyUrl = `${process.env.NEXTAUTH_URL}/verify-email?token=${token}`;
  await sendVerificationEmail(user.email, verifyUrl);

  await recordAuditLog(prisma, {
    userId: user.id,
    action: "user.registered",
    targetType: "User",
    targetId: user.id,
    metadata: { role },
  });

  return { error: null, success: true };
}
```

- [ ] **Step 2: Write the client form**

`src/app/(public)/register/register-form.tsx`:
```tsx
"use client";

import { useActionState } from "react";
import { registerAction, type RegisterState } from "./actions";

const initialState: RegisterState = { error: null, success: false };

const roles = [
  { value: "TENANT", label: "I'm looking for a place to rent" },
  { value: "LANDLORD", label: "I own property to rent out" },
  { value: "AGENT", label: "I list property on behalf of owners" },
  { value: "PROPERTY_MANAGER", label: "I manage property portfolios" },
] as const;

export function RegisterForm() {
  const [state, formAction, pending] = useActionState(registerAction, initialState);

  if (state.success) {
    return (
      <div className="rounded-lg border border-verified-green bg-verified-green/10 p-6 text-center">
        <p className="font-medium text-verified-green">Check your email</p>
        <p className="mt-1 text-sm text-stone">
          We sent a verification link. Click it to activate your account.
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-bistre">I am signing up as</legend>
        {roles.map((role) => (
          <label key={role.value} className="flex items-center gap-2 text-sm text-stone">
            <input type="radio" name="role" value={role.value} required className="accent-aurelion" />
            {role.label}
          </label>
        ))}
      </fieldset>

      <label className="flex flex-col gap-1 text-sm text-bistre">
        Email
        <input
          type="email"
          name="email"
          required
          className="rounded-md border border-stone/30 bg-ivory px-3 py-2"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm text-bistre">
        Phone number
        <input
          type="tel"
          name="phone"
          placeholder="078xxxxxxx"
          required
          className="rounded-md border border-stone/30 bg-ivory px-3 py-2"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm text-bistre">
        Password
        <input
          type="password"
          name="password"
          minLength={8}
          required
          className="rounded-md border border-stone/30 bg-ivory px-3 py-2"
        />
      </label>

      {state.error && <p className="text-sm text-clay-rust">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="mt-2 rounded-full bg-aurelion px-6 py-3 font-medium text-bistre transition hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60"
      >
        {pending ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}
```

- [ ] **Step 3: Write the page**

`src/app/(public)/register/page.tsx`:
```tsx
import { RegisterForm } from "./register-form";

export default function RegisterPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="font-display text-3xl text-bistre">Create your account</h1>
      <p className="mt-2 text-stone">Join Optima Apartments to browse, list, or manage rentals in Kigali.</p>
      <div className="mt-8">
        <RegisterForm />
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Verify manually**

Run: `pnpm dev`, visit `http://localhost:3000/register`, submit the form with a test email you control (or a Resend test address).
Expected: success message shown, `EmailVerificationToken` row exists in the database (check with `pnpm dlx prisma studio`), email sent (check Resend dashboard logs if `RESEND_API_KEY` is set, or check the thrown error if not).

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "add registration flow with role selection and email verification"
```

---

## Task 15: Email verification flow

**Files:**
- Create: `src/server/auth/verify-email.ts`, `src/app/(public)/verify-email/page.tsx`
- Test: `tests/unit/verify-email.test.ts`

- [ ] **Step 1: Write the failing test**

`tests/unit/verify-email.test.ts`:
```ts
import { describe, expect, it, vi } from "vitest";
import { verifyEmailToken } from "@/server/auth/verify-email";
import { hashToken } from "@/server/auth/tokens";

function makeDb(record: { userId: string; tokenHash: string; expiresAt: Date; id: string } | null) {
  return {
    emailVerificationToken: {
      findUnique: vi.fn().mockResolvedValue(record),
      delete: vi.fn().mockResolvedValue({}),
    },
    user: { update: vi.fn().mockResolvedValue({}) },
    $transaction: vi.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };
}

describe("verifyEmailToken", () => {
  it("verifies the user and deletes the token when valid", async () => {
    const db = makeDb({
      id: "t1",
      userId: "u1",
      tokenHash: hashToken("good-token"),
      expiresAt: new Date(Date.now() + 1000 * 60),
    });

    const result = await verifyEmailToken(db as never, "good-token");

    expect(result.ok).toBe(true);
    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { emailVerifiedAt: expect.any(Date) },
    });
  });

  it("fails when the token does not exist", async () => {
    const db = makeDb(null);
    const result = await verifyEmailToken(db as never, "unknown-token");
    expect(result.ok).toBe(false);
  });

  it("fails when the token has expired", async () => {
    const db = makeDb({
      id: "t1",
      userId: "u1",
      tokenHash: hashToken("expired-token"),
      expiresAt: new Date(Date.now() - 1000),
    });
    const result = await verifyEmailToken(db as never, "expired-token");
    expect(result.ok).toBe(false);
    expect(result.message).toContain("expired");
  });
});
```

- [ ] **Step 2: Run to confirm failure**

Run: `pnpm test`
Expected: FAIL, module doesn't exist.

- [ ] **Step 3: Implement verifyEmailToken**

`src/server/auth/verify-email.ts`:
```ts
import type { PrismaClient } from "@prisma/client";
import { hashToken } from "./tokens";

type Db = Pick<PrismaClient, "emailVerificationToken" | "user" | "$transaction">;

export async function verifyEmailToken(
  db: Db,
  token: string
): Promise<{ ok: boolean; message: string }> {
  const tokenHash = hashToken(token);
  const record = await db.emailVerificationToken.findUnique({ where: { tokenHash } });

  if (!record) {
    return { ok: false, message: "This verification link is invalid or has already been used." };
  }
  if (record.expiresAt < new Date()) {
    return { ok: false, message: "This verification link has expired. Request a new one." };
  }

  await db.$transaction([
    db.user.update({ where: { id: record.userId }, data: { emailVerifiedAt: new Date() } }),
    db.emailVerificationToken.delete({ where: { id: record.id } }),
  ]);

  return { ok: true, message: "Email verified. You can now log in." };
}
```

- [ ] **Step 4: Run tests and confirm pass**

Run: `pnpm test`
Expected: PASS, 3 new tests (27 total).

- [ ] **Step 5: Write the page**

`src/app/(public)/verify-email/page.tsx`:
```tsx
import { prisma } from "@/lib/db";
import { verifyEmailToken } from "@/server/auth/verify-email";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  if (!token) {
    return <Result ok={false} message="No verification token provided." />;
  }

  const result = await verifyEmailToken(prisma, token);
  return <Result ok={result.ok} message={result.message} />;
}

function Result({ ok, message }: { ok: boolean; message: string }) {
  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <h1 className="font-display text-2xl text-bistre">{ok ? "Email verified" : "Verification failed"}</h1>
      <p className="mt-2 text-stone">{message}</p>
      {ok && (
        <a
          href="/login"
          className="mt-6 inline-block rounded-full bg-aurelion px-6 py-3 font-medium text-bistre transition hover:scale-[1.02] active:scale-[0.98]"
        >
          Log in
        </a>
      )}
    </div>
  );
}
```

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "add email verification flow"
```

---

## Task 16: Login flow

**Files:**
- Create: `src/app/(public)/login/page.tsx`, `src/app/(public)/login/login-form.tsx`

- [ ] **Step 1: Write the client form using signIn**

`src/app/(public)/login/login-form.tsx`:
```tsx
"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(formData: FormData) {
    setPending(true);
    setError(null);
    const result = await signIn("credentials", {
      identifier: formData.get("identifier"),
      password: formData.get("password"),
      redirect: false,
    });
    setPending(false);
    if (result?.error) {
      setError("Email/phone or password is incorrect, or your email isn't verified yet.");
      return;
    }
    router.push(searchParams.get("from") ?? "/app");
    router.refresh();
  }

  return (
    <form action={handleSubmit} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm text-bistre">
        Email or phone number
        <input
          type="text"
          name="identifier"
          required
          className="rounded-md border border-stone/30 bg-ivory px-3 py-2"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm text-bistre">
        Password
        <input
          type="password"
          name="password"
          required
          className="rounded-md border border-stone/30 bg-ivory px-3 py-2"
        />
      </label>

      {error && <p className="text-sm text-clay-rust">{error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="mt-2 rounded-full bg-aurelion px-6 py-3 font-medium text-bistre transition hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60"
      >
        {pending ? "Signing in…" : "Log in"}
      </button>

      <a href="/forgot-password" className="text-center text-sm text-stone underline">
        Forgot your password?
      </a>
    </form>
  );
}
```

- [ ] **Step 2: Write the page**

`src/app/(public)/login/page.tsx`:
```tsx
import { Suspense } from "react";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="font-display text-3xl text-bistre">Log in</h1>
      <div className="mt-8">
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Add the SessionProvider**

Install: `pnpm add next-auth` (already added in Task 10, this step just wires the provider).

Create `src/app/providers.tsx`:
```tsx
"use client";

import { SessionProvider } from "next-auth/react";

export function Providers({ children }: { children: React.ReactNode }) {
  return <SessionProvider>{children}</SessionProvider>;
}
```

Edit `src/app/layout.tsx` to wrap children:
```tsx
import "./globals.css";
import { fraunces, inter, jetbrainsMono } from "./fonts";
import { Providers } from "./providers";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="bg-ivory font-sans text-bistre antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

- [ ] **Step 4: Verify manually**

Complete registration and email verification for a test user first (Task 14/15), then visit `/login` and sign in.
Expected: redirected to `/app` (dashboard stub lands here in Task 21).

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "add login flow with session provider"
```

---

## Task 17: Forgot and reset password flow

**Files:**
- Create: `src/app/(public)/forgot-password/actions.ts`, `src/app/(public)/forgot-password/page.tsx`, `src/app/(public)/forgot-password/forgot-password-form.tsx`
- Create: `src/server/auth/reset-password.ts`, `src/app/(public)/reset-password/page.tsx`, `src/app/(public)/reset-password/reset-password-form.tsx`
- Test: `tests/unit/reset-password.test.ts`

- [ ] **Step 1: Write the failing test for the reset logic**

`tests/unit/reset-password.test.ts`:
```ts
import { describe, expect, it, vi } from "vitest";
import { resetPasswordWithToken } from "@/server/auth/reset-password";
import { hashToken } from "@/server/auth/tokens";

function makeDb(record: { id: string; userId: string; tokenHash: string; expiresAt: Date } | null) {
  return {
    passwordResetToken: {
      findUnique: vi.fn().mockResolvedValue(record),
      delete: vi.fn().mockResolvedValue({}),
    },
    user: { update: vi.fn().mockResolvedValue({}) },
    $transaction: vi.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };
}

describe("resetPasswordWithToken", () => {
  it("updates the password hash and invalidates existing sessions", async () => {
    const db = makeDb({
      id: "t1",
      userId: "u1",
      tokenHash: hashToken("good-token"),
      expiresAt: new Date(Date.now() + 1000 * 60),
    });

    const result = await resetPasswordWithToken(db as never, "good-token", "new-password-123");

    expect(result.ok).toBe(true);
    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { passwordHash: expect.any(String), sessionInvalidatedAt: expect.any(Date) },
    });
  });

  it("fails on an expired token", async () => {
    const db = makeDb({
      id: "t1",
      userId: "u1",
      tokenHash: hashToken("expired"),
      expiresAt: new Date(Date.now() - 1000),
    });
    const result = await resetPasswordWithToken(db as never, "expired", "new-password-123");
    expect(result.ok).toBe(false);
  });

  it("fails on an unknown token", async () => {
    const db = makeDb(null);
    const result = await resetPasswordWithToken(db as never, "unknown", "new-password-123");
    expect(result.ok).toBe(false);
  });
});
```

- [ ] **Step 2: Run to confirm failure**

Run: `pnpm test`
Expected: FAIL, module doesn't exist.

- [ ] **Step 3: Implement resetPasswordWithToken**

`src/server/auth/reset-password.ts`:
```ts
import type { PrismaClient } from "@prisma/client";
import { hashToken } from "./tokens";
import { hashPassword } from "./password";

type Db = Pick<PrismaClient, "passwordResetToken" | "user" | "$transaction">;

export async function resetPasswordWithToken(
  db: Db,
  token: string,
  newPassword: string
): Promise<{ ok: boolean; message: string }> {
  const tokenHash = hashToken(token);
  const record = await db.passwordResetToken.findUnique({ where: { tokenHash } });

  if (!record) {
    return { ok: false, message: "This reset link is invalid or has already been used." };
  }
  if (record.expiresAt < new Date()) {
    return { ok: false, message: "This reset link has expired. Request a new one." };
  }

  const passwordHash = await hashPassword(newPassword);

  await db.$transaction([
    db.user.update({
      where: { id: record.userId },
      data: { passwordHash, sessionInvalidatedAt: new Date() },
    }),
    db.passwordResetToken.delete({ where: { id: record.id } }),
  ]);

  return { ok: true, message: "Password updated. You can log in with your new password." };
}
```

- [ ] **Step 4: Run tests and confirm pass**

Run: `pnpm test`
Expected: PASS, 3 new tests (30 total).

- [ ] **Step 5: Write the forgot-password request action and form**

`src/app/(public)/forgot-password/actions.ts`:
```ts
"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { generateToken } from "@/server/auth/tokens";
import { sendPasswordResetEmail } from "@/server/notifications/email";
import { enforceAuthRateLimit, RateLimitExceededError } from "@/server/security/rate-limit";

const schema = z.object({ email: z.string().email() });

export type ForgotPasswordState = { error: string | null; success: boolean };

export async function requestPasswordResetAction(
  _prev: ForgotPasswordState,
  formData: FormData
): Promise<ForgotPasswordState> {
  const headerList = await headers();
  const ip = headerList.get("x-forwarded-for") ?? "unknown";

  try {
    await enforceAuthRateLimit(`forgot-password:${ip}`);
  } catch (err) {
    if (err instanceof RateLimitExceededError) return { error: err.message, success: false };
    throw err;
  }

  const parsed = schema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    return { error: "Enter a valid email address", success: false };
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });

  // Always report success, whether or not the account exists, so this endpoint
  // can't be used to enumerate registered emails.
  if (user) {
    const { token, tokenHash } = generateToken();
    await prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
    });
    const resetUrl = `${process.env.NEXTAUTH_URL}/reset-password?token=${token}`;
    await sendPasswordResetEmail(user.email, resetUrl);
  }

  return { error: null, success: true };
}
```

`src/app/(public)/forgot-password/forgot-password-form.tsx`:
```tsx
"use client";

import { useActionState } from "react";
import { requestPasswordResetAction, type ForgotPasswordState } from "./actions";

const initialState: ForgotPasswordState = { error: null, success: false };

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(requestPasswordResetAction, initialState);

  if (state.success) {
    return (
      <p className="text-stone">
        If that email is registered, we've sent a link to reset the password. Check your inbox.
      </p>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm text-bistre">
        Email
        <input type="email" name="email" required className="rounded-md border border-stone/30 bg-ivory px-3 py-2" />
      </label>
      {state.error && <p className="text-sm text-clay-rust">{state.error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-aurelion px-6 py-3 font-medium text-bistre transition hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60"
      >
        {pending ? "Sending…" : "Send reset link"}
      </button>
    </form>
  );
}
```

`src/app/(public)/forgot-password/page.tsx`:
```tsx
import { ForgotPasswordForm } from "./forgot-password-form";

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="font-display text-3xl text-bistre">Reset your password</h1>
      <div className="mt-8">
        <ForgotPasswordForm />
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Write the reset-password form and page**

`src/app/(public)/reset-password/reset-password-form.tsx`:
```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(formData: FormData) {
    setPending(true);
    setError(null);
    const password = formData.get("password") as string;
    const res = await fetch("/api/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    const data = await res.json();
    setPending(false);
    if (!data.ok) {
      setError(data.message);
      return;
    }
    router.push("/login");
  }

  return (
    <form action={handleSubmit} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm text-bistre">
        New password
        <input
          type="password"
          name="password"
          minLength={8}
          required
          className="rounded-md border border-stone/30 bg-ivory px-3 py-2"
        />
      </label>
      {error && <p className="text-sm text-clay-rust">{error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-aurelion px-6 py-3 font-medium text-bistre transition hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60"
      >
        {pending ? "Updating…" : "Update password"}
      </button>
    </form>
  );
}
```

`src/app/(public)/reset-password/page.tsx`:
```tsx
import { ResetPasswordForm } from "./reset-password-form";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  if (!token) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-clay-rust">No reset token provided.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="font-display text-3xl text-bistre">Choose a new password</h1>
      <div className="mt-8">
        <ResetPasswordForm token={token} />
      </div>
    </div>
  );
}
```

- [ ] **Step 7: Write the API route the reset form posts to**

`src/app/api/reset-password/route.ts`:
```ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { resetPasswordWithToken } from "@/server/auth/reset-password";
import { assertTrustedOrigin, UntrustedOriginError } from "@/server/security/origin-check";

const schema = z.object({ token: z.string().min(1), password: z.string().min(8) });

export async function POST(request: Request) {
  try {
    assertTrustedOrigin(request);
  } catch (err) {
    if (err instanceof UntrustedOriginError) {
      return NextResponse.json({ ok: false, message: "Request rejected" }, { status: 403 });
    }
    throw err;
  }

  const body = await request.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, message: "Invalid request" }, { status: 400 });
  }

  const result = await resetPasswordWithToken(prisma, parsed.data.token, parsed.data.password);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
```

- [ ] **Step 8: Verify manually**

Request a reset for a test user, follow the emailed link, set a new password, confirm login works with the new password and fails with the old one.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "add forgot and reset password flow"
```

---

## Task 18: shadcn primitives and restyling pattern

**Files:**
- Create: `components.json`, `src/components/ui/button.tsx`, `src/components/ui/badge.tsx`, `src/components/ui/card.tsx`, `src/components/ui/skeleton.tsx`, `src/components/ui/input.tsx`, `src/components/ui/dialog.tsx`, `src/components/ui/select.tsx`, `src/components/ui/checkbox.tsx`, `src/components/ui/dropdown-menu.tsx`, `src/components/ui/tabs.tsx`, `src/components/ui/avatar.tsx`, `src/components/ui/toast.tsx`, `src/components/ui/tooltip.tsx`

- [ ] **Step 1: Initialize shadcn**

```bash
pnpm dlx shadcn@latest init
```
When prompted: base color `neutral` (we override it immediately after), CSS variables `yes`.

- [ ] **Step 2: Generate the primitives**

```bash
pnpm dlx shadcn@latest add button input select checkbox dialog dropdown-menu tabs badge card avatar skeleton toast tooltip
```

- [ ] **Step 3: Restyle Button (the reference pattern)**

Edit `src/components/ui/button.tsx`, replace the `buttonVariants` `cva` call so the default and outline variants use brand tokens instead of shadcn's default palette, and add a motion wrapper:

```tsx
import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useReducedMotion } from "@/lib/use-reduced-motion";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aurelion focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-aurelion text-bistre hover:bg-aurelion/90",
        outline: "border border-bistre/20 bg-transparent text-bistre hover:bg-bistre/5",
        ghost: "text-bistre hover:bg-bistre/5",
        destructive: "bg-clay-rust text-ivory hover:bg-clay-rust/90",
      },
      size: {
        default: "h-11 px-6 py-2",
        sm: "h-9 px-4 text-sm",
        lg: "h-12 px-8 text-base",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const reducedMotion = useReducedMotion();
    const Comp = asChild ? Slot : motion.button;
    const motionProps = reducedMotion
      ? {}
      : { whileHover: { scale: 1.02 }, whileTap: { scale: 0.98 } };

    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...motionProps}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
```

- [ ] **Step 4: Restyle Badge with a Verified variant**

Edit `src/components/ui/badge.tsx`:
```tsx
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-bistre text-ivory",
        outline: "border-bistre/20 text-bistre",
        verified: "border-transparent bg-verified-green/10 text-verified-green",
        alert: "border-transparent bg-clay-rust/10 text-clay-rust",
      },
    },
    defaultVariants: { variant: "default" },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
```

- [ ] **Step 5: Restyle Card with hover lift**

Edit `src/components/ui/card.tsx`, change the root `Card` component:
```tsx
import * as React from "react";
import { cn } from "@/lib/utils";

const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "rounded-2xl border border-bistre/10 bg-ivory shadow-sm transition-shadow duration-200 hover:shadow-md",
        className
      )}
      {...props}
    />
  )
);
Card.displayName = "Card";

export { Card };
```
Keep the generated `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter` subcomponents as-is except swap any gray-scale text classes for `text-bistre` / `text-stone`.

- [ ] **Step 6: Restyle Skeleton with the WindowMark shimmer**

Edit `src/components/ui/skeleton.tsx`:
```tsx
import { cn } from "@/lib/utils";

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-bistre/10", className)}
      {...props}
    />
  );
}

export { Skeleton };
```

- [ ] **Step 7: Restyle Input**

Edit `src/components/ui/input.tsx`, replace the class string on the root `<input>`:
```tsx
className={cn(
  "flex h-11 w-full rounded-md border border-stone/30 bg-ivory px-3 py-2 text-sm text-bistre placeholder:text-stone/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aurelion disabled:cursor-not-allowed disabled:opacity-50",
  className
)}
```

- [ ] **Step 8: Restyle remaining primitives (Dialog, Select, Checkbox, Dropdown Menu, Tabs, Avatar, Toast, Tooltip)**

Apply the same recipe used above to each generated file: replace any `bg-white`/`bg-black`/`text-gray-*`/`border-gray-*` class with the matching brand token (`bg-ivory`, `bg-bistre`, `text-bistre`, `text-stone`, `border-stone/30`), replace default focus rings with `focus-visible:ring-aurelion`, and give overlay/popover surfaces `rounded-xl` corners and `shadow-lg` to match the Card treatment. No shadcn default gray or blue should remain in any generated file — grep for `gray-` and `blue-` across `src/components/ui/` and replace every match.

Run: `grep -rn "gray-\|blue-" src/components/ui/`
Expected: no matches after restyling.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "add shadcn primitives restyled with brand tokens"
```

---

## Task 19: Reduced-motion hook and micro-interactions

**Files:**
- Create: `src/lib/use-reduced-motion.ts`
- Test: `tests/unit/use-reduced-motion.test.ts`

- [ ] **Step 1: Install Framer Motion**

```bash
pnpm add framer-motion
```

- [ ] **Step 2: Write the failing test**

`tests/unit/use-reduced-motion.test.ts`:
```ts
import { describe, expect, it, vi, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { useReducedMotion } from "@/lib/use-reduced-motion";

afterEach(() => {
  vi.restoreAllMocks();
});

function mockMatchMedia(matches: boolean) {
  window.matchMedia = vi.fn().mockReturnValue({
    matches,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
}

describe("useReducedMotion", () => {
  it("returns true when the user prefers reduced motion", () => {
    mockMatchMedia(true);
    const { result } = renderHook(() => useReducedMotion());
    expect(result.current).toBe(true);
  });

  it("returns false when the user has no preference set", () => {
    mockMatchMedia(false);
    const { result } = renderHook(() => useReducedMotion());
    expect(result.current).toBe(false);
  });
});
```

- [ ] **Step 3: Install testing-library and configure jsdom**

```bash
pnpm add -D @testing-library/react jsdom
```

Update `vitest.config.ts`:
```ts
import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "jsdom",
    include: ["tests/unit/**/*.test.ts", "tests/unit/**/*.test.tsx"],
  },
});
```

- [ ] **Step 4: Run to confirm failure**

Run: `pnpm test`
Expected: FAIL, module doesn't exist.

- [ ] **Step 5: Implement the hook**

`src/lib/use-reduced-motion.ts`:
```ts
"use client";

import { useEffect, useState } from "react";

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const listener = (event: MediaQueryListEvent) => setReduced(event.matches);
    query.addEventListener("change", listener);
    return () => query.removeEventListener("change", listener);
  }, []);

  return reduced;
}
```

- [ ] **Step 6: Run tests and confirm pass**

Run: `pnpm test`
Expected: PASS, 2 new tests (35 total).

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "add prefers-reduced-motion hook used by interactive components"
```

---

## Task 20: WindowMark motif component

**Files:**
- Create: `src/components/brand/window-mark.tsx`

- [ ] **Step 1: Implement the SVG component**

`src/components/brand/window-mark.tsx`:
```tsx
import { cn } from "@/lib/utils";

export function WindowMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={cn("text-bistre/20", className)}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="36" height="36" rx="4" stroke="currentColor" strokeWidth="2" />
      <line x1="20" y1="2" x2="20" y2="38" stroke="currentColor" strokeWidth="2" />
      <line x1="2" y1="20" x2="38" y2="20" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}
```

- [ ] **Step 2: Use it in one empty-state example**

Create `src/components/brand/empty-state.tsx`:
```tsx
import { WindowMark } from "./window-mark";

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <WindowMark className="h-10 w-10" />
      <p className="font-display text-lg text-bistre">{title}</p>
      <p className="max-w-sm text-sm text-stone">{description}</p>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "add window mark motif and reference empty state"
```

---

## Task 21: Component showcase route

**Files:**
- Create: `src/app/dev/components/page.tsx`

- [ ] **Step 1: Build the showcase page**

`src/app/dev/components/page.tsx`:
```tsx
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/brand/empty-state";

export default function ComponentShowcasePage() {
  if (process.env.NODE_ENV === "production") {
    return <p className="p-8 text-stone">Not available in production.</p>;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-10 px-4 py-16">
      <section>
        <h2 className="font-display text-xl text-bistre">Buttons</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button>Default</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive">Destructive</Button>
        </div>
      </section>

      <section>
        <h2 className="font-display text-xl text-bistre">Badges</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          <Badge>Default</Badge>
          <Badge variant="verified">Verified</Badge>
          <Badge variant="alert">Pending review</Badge>
        </div>
      </section>

      <section>
        <h2 className="font-display text-xl text-bistre">Card</h2>
        <Card className="mt-4 max-w-sm">
          <CardHeader>
            <CardTitle>2 bedroom apartment, Kimironko</CardTitle>
          </CardHeader>
          <CardContent className="font-mono text-sm text-stone">280,000 RWF / month</CardContent>
        </Card>
      </section>

      <section>
        <h2 className="font-display text-xl text-bistre">Skeleton</h2>
        <Skeleton className="mt-4 h-32 w-full max-w-sm" />
      </section>

      <section>
        <h2 className="font-display text-xl text-bistre">Input</h2>
        <Input className="mt-4 max-w-sm" placeholder="Search by neighborhood" />
      </section>

      <section>
        <h2 className="font-display text-xl text-bistre">Empty state</h2>
        <EmptyState title="No saved listings yet" description="Listings you save will show up here." />
      </section>
    </div>
  );
}
```

- [ ] **Step 2: Verify manually**

Run: `pnpm dev`, visit `http://localhost:3000/dev/components`.
Expected: all sections render with brand colors and fonts visible, no shadcn default gray/blue anywhere.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "add component showcase route for design system verification"
```

---

## Task 22: Role-based dashboard stubs

**Files:**
- Create: `src/app/(app)/layout.tsx`, `src/app/(app)/app/page.tsx`

- [ ] **Step 1: Write the authenticated layout**

`src/app/(app)/layout.tsx`:
```tsx
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-ivory">
      <header className="flex items-center justify-between border-b border-bistre/10 px-6 py-4">
        <span className="font-display text-lg text-bistre">Optima Apartments</span>
        <span className="rounded-full bg-bistre/5 px-3 py-1 font-mono text-xs text-stone">
          {session.user.role}
        </span>
      </header>
      <main className="p-6">{children}</main>
    </div>
  );
}
```

- [ ] **Step 2: Write the role-routing dashboard entry point**

`src/app/(app)/app/page.tsx`:
```tsx
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";

const dashboardTitles: Record<string, string> = {
  TENANT: "Your rentals",
  LANDLORD: "Your listings",
  AGENT: "Your listings",
  PROPERTY_MANAGER: "Your portfolio",
  ADMIN: "Admin overview",
};

export default async function AppHomePage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const title = dashboardTitles[session.user.role] ?? "Dashboard";

  return (
    <div>
      <h1 className="font-display text-2xl text-bistre">{title}</h1>
      <p className="mt-2 text-stone">
        This is a Phase 0 placeholder. Real dashboard content ships in later phases.
      </p>
    </div>
  );
}
```

- [ ] **Step 3: Verify manually**

Log in as a test user, confirm landing on `/app` shows the role-specific title, and confirm visiting `/app` while logged out redirects to `/login`.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "add role-based dashboard stub"
```

---

## Task 23: Sentry error tracking

**Files:**
- Create: `sentry.client.config.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts`
- Modify: `next.config.ts`

- [ ] **Step 1: Install and run the Sentry wizard**

```bash
pnpm dlx @sentry/wizard@latest -i nextjs
```
When prompted for a DSN, use the value from your Sentry project (create a free account and project first if you don't have one). If the wizard can't run non-interactively, create the three config files manually with the templates below and add `SENTRY_DSN` to `.env.example`.

- [ ] **Step 2: Confirm the config files exist and read the DSN from env**

`sentry.client.config.ts`, `sentry.server.config.ts`, and `sentry.edge.config.ts` should each call `Sentry.init({ dsn: process.env.SENTRY_DSN, tracesSampleRate: 0.1 })`. If the wizard hardcoded the DSN, replace it with `process.env.SENTRY_DSN` so staging and production use different projects.

- [ ] **Step 3: Verify manually**

Temporarily throw an error in a page (`throw new Error("sentry test")`), load the page, confirm the event shows up in the Sentry dashboard, then remove the test throw.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "wire sentry error tracking for client, server, and edge runtimes"
```

---

## Task 24: CI pipeline and Dependabot

**Files:**
- Create: `.github/workflows/ci.yml`, `.github/workflows/audit.yml`, `.github/dependabot.yml`

- [ ] **Step 1: Write the CI workflow**

`.github/workflows/ci.yml`:
```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  build-and-test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16-alpine
        env:
          POSTGRES_USER: optima
          POSTGRES_PASSWORD: optima
          POSTGRES_DB: optima_apartments
        ports: ["5432:5432"]
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
      redis:
        image: redis:7-alpine
        ports: ["6379:6379"]
    env:
      DATABASE_URL: postgresql://optima:optima@localhost:5432/optima_apartments
      REDIS_URL: redis://localhost:6379
      NEXTAUTH_SECRET: ci-test-secret-do-not-use-in-production
      NEXTAUTH_URL: http://localhost:3000
      FIELD_ENCRYPTION_KEY: Y2ktdGVzdC1rZXktMzItYnl0ZXMtZXhhY3RseSEh
    steps:
      - uses: actions/checkout@v4

      - uses: pnpm/action-setup@v4
        with:
          version: 9

      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: pnpm

      - run: pnpm install --frozen-lockfile

      - run: pnpm lint

      - run: pnpm typecheck

      - run: pnpm dlx prisma migrate deploy

      - run: pnpm test

      - run: pnpm dlx playwright install --with-deps chromium

      - run: pnpm build

      - run: pnpm test:e2e
```

- [ ] **Step 2: Write the scheduled audit workflow**

`.github/workflows/audit.yml`:
```yaml
name: Dependency audit

on:
  schedule:
    - cron: "0 6 * * 1"
  workflow_dispatch:

jobs:
  audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with:
          version: 9
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm audit --audit-level high
```

- [ ] **Step 3: Write Dependabot config**

`.github/dependabot.yml`:
```yaml
version: 2
updates:
  - package-ecosystem: "npm"
    directory: "/"
    schedule:
      interval: "weekly"
    open-pull-requests-limit: 10
  - package-ecosystem: "github-actions"
    directory: "/"
    schedule:
      interval: "weekly"
```

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "add ci pipeline, dependency audit workflow, and dependabot config"
```

- [ ] **Step 5: Enable branch protection on GitHub**

After pushing (Task 26), go to the repo's Settings → Branches → Add rule for `main`, require the `build-and-test` status check to pass before merging. This is a manual GitHub UI step, not something committed to the repo.

---

## Task 25: Playwright smoke test

**Files:**
- Create: `playwright.config.ts`, `tests/e2e/auth.spec.ts`

- [ ] **Step 1: Install Playwright**

```bash
pnpm add -D @playwright/test
pnpm dlx playwright install --with-deps chromium
```

- [ ] **Step 2: Write the config**

`playwright.config.ts`:
```ts
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  webServer: {
    command: "pnpm start",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
  },
  use: {
    baseURL: "http://localhost:3000",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
```

- [ ] **Step 3: Write the smoke test**

This test verifies the registration form and role-gated redirect without depending on real email delivery, by verifying the user directly through Prisma the way a test harness reasonably can.

`tests/e2e/auth.spec.ts`:
```ts
import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

test.afterAll(async () => {
  await prisma.$disconnect();
});

test("register, verify, log in, and land on the role dashboard", async ({ page }) => {
  const email = `smoke-${Date.now()}@example.com`;

  await page.goto("/register");
  await page.getByLabel("I own property to rent out").check();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Phone number").fill("0788123456");
  await page.getByLabel("Password").fill("smoke-test-password");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByText("Check your email")).toBeVisible();

  const token = await prisma.emailVerificationToken.findFirstOrThrow({
    where: { user: { email } },
    orderBy: { createdAt: "desc" },
  });
  // The stored value is a hash; the smoke test reads the plaintext token from
  // a test-only escape hatch instead of parsing the sent email.
  const rawToken = process.env.LAST_TEST_VERIFICATION_TOKEN;
  expect(rawToken, "test harness must capture the raw token; see note below").toBeTruthy();

  await page.goto(`/verify-email?token=${rawToken}`);
  await expect(page.getByText("Email verified")).toBeVisible();

  await page.goto("/login");
  await page.getByLabel("Email or phone number").fill(email);
  await page.getByLabel("Password").fill("smoke-test-password");
  await page.getByRole("button", { name: "Log in" }).click();

  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByText("Your listings")).toBeVisible();

  await prisma.user.delete({ where: { email } });
});
```

- [ ] **Step 4: Add the test-only token capture**

The smoke test needs the raw verification token, which is normally only ever emailed, never stored in plaintext. Add a narrow escape hatch used only outside production: in `src/server/notifications/email.ts`, extend `sendVerificationEmail` to also set `process.env.LAST_TEST_VERIFICATION_TOKEN` when `process.env.NODE_ENV !== "production"`, extracting the token from the `verifyUrl` query string. Update the function:

```ts
export function sendVerificationEmail(to: string, verifyUrl: string): Promise<void> {
  if (process.env.NODE_ENV !== "production") {
    const url = new URL(verifyUrl);
    process.env.LAST_TEST_VERIFICATION_TOKEN = url.searchParams.get("token") ?? "";
  }
  return getEmailSender().send({
    to,
    subject: "Verify your Optima Apartments account",
    html: `<p>Confirm your email to finish setting up your account.</p><p><a href="${verifyUrl}">Verify email</a></p><p>This link expires in 24 hours.</p>`,
  });
}
```

Note this only works because Playwright's `webServer` runs in the same process tree as the test in CI; this is acceptable for a Phase 0 smoke test and gets replaced with a proper test-email-inbox (e.g., Mailhog) if e2e coverage grows in later phases.

- [ ] **Step 5: Run the test**

Ensure `.env.local` has a working `RESEND_API_KEY` or temporarily stub `getEmailSender` in test mode; ensure local Postgres and dev Redis are reachable and migrated.

Run: `pnpm build && pnpm test:e2e`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "add playwright smoke test for register, verify, and login"
```

---

## Task 26: README and push to GitHub

**Files:**
- Create: `README.md`

- [ ] **Step 1: Write the README**

`README.md`:
```markdown
# Optima Apartments

Rental marketplace and payments platform for Rwanda.

## Stack

Next.js 15 (App Router), TypeScript, Tailwind CSS, Prisma, PostgreSQL, Auth.js v5, Redis.

## Local setup

1. Install dependencies: `pnpm install`
2. Copy `.env.example` to `.env.local` and fill in the values. Generate `NEXTAUTH_SECRET` and `FIELD_ENCRYPTION_KEY` with `openssl rand -base64 32`.
3. Make sure Postgres is running locally with an `optima_apartments` database owned by an `optima` role, and point `REDIS_URL` at a dev Upstash Redis database.
4. Run migrations: `pnpm db:migrate`
5. Start the dev server: `pnpm dev`
6. Visit `http://localhost:3000`

## Testing

- Unit tests: `pnpm test`
- End-to-end tests: `pnpm test:e2e` (requires `pnpm build` first, or run against `pnpm dev`)
- Type check: `pnpm typecheck`
- Lint: `pnpm lint`

## Database

Schema lives in `prisma/schema.prisma`. Never edit the production database by hand, always go through a migration:

```bash
pnpm dlx prisma migrate dev --name describe_the_change
```

## Environment variables

See `.env.example` for the full list and what each one is for. Local values go in `.env.local`, which is gitignored. Staging and production values live in Vercel's environment variable settings, never in the repo.

## Backup strategy

Production Postgres runs on Neon, which takes automatic point-in-time-recovery snapshots. Before any manual migration against production, take a manual snapshot from the Neon dashboard first.
```

- [ ] **Step 2: Commit**

```bash
git add README.md
git commit -m "add project readme with setup instructions"
```

- [ ] **Step 3: Push the feature branch and open a pull request**

```bash
git push -u origin phase-0-foundation
gh pr create --title "phase 0: foundation" --body "Repo scaffold, auth, RBAC, schema, design system, CI." --base main --head phase-0-foundation
```

Expected: PR opens against `main`, CI workflow runs on it.

- [ ] **Step 4: Enable branch protection**

In GitHub, Settings → Branches → Add branch protection rule for `main`, require the CI status check before merging (per Task 24, Step 5).

- [ ] **Step 5: Merge after CI passes**

Once CI is green, merge the PR (squash merge keeps `main` history to one commit per phase). Confirm with the user before merging if they want to review the diff first.

```bash
gh pr merge phase-0-foundation --squash
```

---

## Final verification checklist

- [ ] `pnpm dev` runs locally against native Postgres and dev Upstash Redis
- [ ] A user can register (choosing a role), verify their email, log in, and land on a role-appropriate dashboard stub
- [ ] `requireRole` rejects a direct call with the wrong role (covered by unit tests)
- [ ] CI runs lint, typecheck, unit tests, and the e2e smoke test, and blocks a failing PR
- [ ] Repo is pushed to `main` on GitHub with `/dev/components` showing the design tokens applied
