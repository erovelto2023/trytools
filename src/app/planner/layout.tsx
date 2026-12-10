import type { Metadata } from "next";
import { getPlannerSession } from "@/planner/auth";
import Providers from "@/planner/components/Providers";
import "@/planner/planner.css";

export const metadata: Metadata = {
  title: "AURA Wedding Planner",
  description: "Plan a whole wedding: budget, guests, vendors, seating and the day itself.",
};

/** The planner used to be its own app. Its styles are scoped to .planner-app. */
export default async function PlannerLayout({ children }: { children: React.ReactNode }) {
  const session = await getPlannerSession();

  return (
    <Providers user={session?.user ?? null}>
      <div className="planner-app">{children}</div>
    </Providers>
  );
}
