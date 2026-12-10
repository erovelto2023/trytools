import { redirect } from "next/navigation";

/** The planner has no sign-in page of its own. It uses the TryTools one. */
export default function PlannerLoginPage() {
  redirect("/login?next=%2Fplanner");
}
