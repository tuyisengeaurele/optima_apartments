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
