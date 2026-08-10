import { RegisterForm } from "./register-form";

export default function RegisterPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="font-display text-3xl text-bistre">Create your account</h1>
      <p className="mt-2 text-stone">
        Join Optima Apartments to browse, list, or manage rentals in Kigali.
      </p>
      <div className="mt-8">
        <RegisterForm />
      </div>
    </div>
  );
}
