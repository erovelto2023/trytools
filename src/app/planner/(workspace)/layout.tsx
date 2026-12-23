import { redirect } from "next/navigation";
import { getPlannerSession } from "@/planner/auth";
import Sidebar from "@/planner/components/Sidebar";
import FloatingAd from "@/components/FloatingAd";
import { getFloatingAffiliates } from "@/lib/affiliates";

/** A TryTools account is needed for the planner. Sign in on the site page. */
export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const session = await getPlannerSession();
  if (!session) redirect("/login?next=%2Fplanner");
  const affiliates = await getFloatingAffiliates("planner");

  return (
    <div className="app-layout">
      <Sidebar />
      <main className="main-content">
        {children}
        <FloatingAd affiliates={affiliates} />
      </main>
    </div>
  );
}
