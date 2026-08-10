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
