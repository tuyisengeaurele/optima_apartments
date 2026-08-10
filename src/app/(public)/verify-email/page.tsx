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
      <h1 className="font-display text-2xl text-bistre">
        {ok ? "Email verified" : "Verification failed"}
      </h1>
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
