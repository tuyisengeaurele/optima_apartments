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
