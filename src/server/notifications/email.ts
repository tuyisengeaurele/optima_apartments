import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { Resend } from "resend";

// `next start` always sets NODE_ENV=production, including under the Playwright
// webServer used for e2e tests, so we can't gate this on NODE_ENV. Playwright
// sets ENABLE_TEST_HOOKS explicitly instead. The token is written to a file,
// not process.env, because the test runner and the Next.js server are
// separate OS processes that don't share a live environment.
const TEST_TOKEN_FILE = join(process.cwd(), ".test-verification-token");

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
    // Falls back to Resend's shared sandbox sender, which works without a
    // verified domain. Set RESEND_FROM_EMAIL once optima-apartments.rw (or
    // whatever domain is used) is verified in the Resend dashboard.
    const from = process.env.RESEND_FROM_EMAIL ?? "Optima Apartments <onboarding@resend.dev>";
    const { error } = await this.client.emails.send({
      from,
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
  if (process.env.ENABLE_TEST_HOOKS === "true") {
    const url = new URL(verifyUrl);
    writeFileSync(TEST_TOKEN_FILE, url.searchParams.get("token") ?? "");
  }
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
