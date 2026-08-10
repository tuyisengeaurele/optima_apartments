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
    return {
      error: parsed.error.issues[0]?.message ?? "Check the form and try again",
      success: false,
    };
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
