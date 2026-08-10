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
