"use client";

import { useActionState } from "react";
import { requestPasswordResetAction, type ForgotPasswordState } from "./actions";

const initialState: ForgotPasswordState = { error: null, success: false };

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(requestPasswordResetAction, initialState);

  if (state.success) {
    return (
      <p className="text-stone">
        If that email is registered, we&apos;ve sent a link to reset the password. Check your inbox.
      </p>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm text-bistre">
        Email
        <input
          type="email"
          name="email"
          required
          className="rounded-md border border-stone/30 bg-ivory px-3 py-2"
        />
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
