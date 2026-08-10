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

export function sendPasswordResetEmail(to: string, resetUrl: string): Promise<void> {
  return getEmailSender().send({
    to,
    subject: "Reset your Optima Apartments password",
    html: `<p>Reset your password using the link below.</p><p><a href="${resetUrl}">Reset password</a></p><p>This link expires in 1 hour. If you didn't request this, ignore this email.</p>`,
  });
}
