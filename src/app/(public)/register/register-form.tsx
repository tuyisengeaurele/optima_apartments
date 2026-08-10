"use client";

import { useActionState } from "react";
import { registerAction, type RegisterState } from "./actions";

const initialState: RegisterState = { error: null, success: false };

const roles = [
  { value: "TENANT", label: "I'm looking for a place to rent" },
  { value: "LANDLORD", label: "I own property to rent out" },
  { value: "AGENT", label: "I list property on behalf of owners" },
  { value: "PROPERTY_MANAGER", label: "I manage property portfolios" },
] as const;

export function RegisterForm() {
  const [state, formAction, pending] = useActionState(registerAction, initialState);

  if (state.success) {
    return (
      <div className="rounded-lg border border-verified-green bg-verified-green/10 p-6 text-center">
        <p className="font-medium text-verified-green">Check your email</p>
        <p className="mt-1 text-sm text-stone">
          We sent a verification link. Click it to activate your account.
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-bistre">I am signing up as</legend>
        {roles.map((role) => (
          <label key={role.value} className="flex items-center gap-2 text-sm text-stone">
            <input
              type="radio"
              name="role"
              value={role.value}
              required
              className="accent-aurelion"
            />
            {role.label}
          </label>
        ))}
      </fieldset>

      <label className="flex flex-col gap-1 text-sm text-bistre">
        Email
        <input
          type="email"
          name="email"
          required
          className="rounded-md border border-stone/30 bg-ivory px-3 py-2"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm text-bistre">
        Phone number
        <input
          type="tel"
          name="phone"
          placeholder="078xxxxxxx"
          required
          className="rounded-md border border-stone/30 bg-ivory px-3 py-2"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm text-bistre">
        Password
        <input
          type="password"
          name="password"
          minLength={8}
          required
          className="rounded-md border border-stone/30 bg-ivory px-3 py-2"
        />
      </label>

      {state.error && <p className="text-sm text-clay-rust">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="mt-2 rounded-full bg-aurelion px-6 py-3 font-medium text-bistre transition hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60"
      >
        {pending ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}
