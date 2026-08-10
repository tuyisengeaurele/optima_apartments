import { ForgotPasswordForm } from "./forgot-password-form";

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="font-display text-3xl text-bistre">Reset your password</h1>
      <div className="mt-8">
        <ForgotPasswordForm />
      </div>
    </div>
  );
}
