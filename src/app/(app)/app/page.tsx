import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getSessionUser } from "@/lib/session";

const dashboardTitles: Record<string, string> = {
  TENANT: "Your rentals",
  LANDLORD: "Your listings",
  AGENT: "Your listings",
  PROPERTY_MANAGER: "Your portfolio",
  ADMIN: "Admin overview",
};

export default async function AppHomePage() {
  const session = await auth();
  const user = getSessionUser(session);
  if (!user) redirect("/login");

  const title = dashboardTitles[user.role] ?? "Dashboard";

  return (
    <div>
      <h1 className="font-display text-2xl text-bistre">{title}</h1>
      <p className="mt-2 text-stone">
        This is a Phase 0 placeholder. Real dashboard content ships in later phases.
      </p>
    </div>
  );
}
