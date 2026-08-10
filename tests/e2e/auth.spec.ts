import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "@playwright/test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";

const TEST_TOKEN_FILE = join(process.cwd(), ".test-verification-token");

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

test.afterAll(async () => {
  await prisma.$disconnect();
});

test("register, verify, log in, and land on the role dashboard", async ({ page }) => {
  const runId = Date.now();
  // delivered+*@resend.dev is Resend's sandbox test address; it accepts mail
  // without a verified sending domain and always simulates a successful
  // delivery, unlike arbitrary example.com addresses which Resend rejects.
  const email = `delivered+smoke${runId}@resend.dev`;
  // Unique per run so a phone number left over from a failed run doesn't
  // collide with the next run's registration via the unique phoneHash.
  const phone = `078${String(runId).slice(-7)}`;

  try {
    await page.goto("/register");
    await page.getByLabel("I own property to rent out").check();
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Phone number").fill(phone);
    await page.getByLabel("Password").fill("smoke-test-password");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByText("Check your email")).toBeVisible();

    const rawToken = readFileSync(TEST_TOKEN_FILE, "utf8").trim();
    expect(rawToken, "test harness must capture the raw token; see note in email.ts").toBeTruthy();

    await page.goto(`/verify-email?token=${rawToken}`);
    await expect(page.getByRole("heading", { name: "Email verified" })).toBeVisible();

    await page.goto("/login");
    await page.getByLabel("Email or phone number").fill(email);
    await page.getByLabel("Password").fill("smoke-test-password");
    await page.getByRole("button", { name: "Log in" }).click();

    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("heading", { name: "Your listings" })).toBeVisible();
  } finally {
    await prisma.user.deleteMany({ where: { email } });
  }
});
