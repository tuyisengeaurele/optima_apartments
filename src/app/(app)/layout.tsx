import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getSessionUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const user = getSessionUser(session);
  if (!user) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-ivory">
      <header className="flex items-center justify-between border-b border-bistre/10 px-6 py-4">
        <span className="font-display text-lg text-bistre">Optima Apartments</span>
        <span className="rounded-full bg-bistre/5 px-3 py-1 font-mono text-xs text-stone">
          {user.role}
        </span>
      </header>
      <main className="p-6">{children}</main>
    </div>
  );
}
