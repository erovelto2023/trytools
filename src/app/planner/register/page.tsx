import { redirect } from "next/navigation";

/** The planner has no sign-up page of its own. It uses the TryTools one. */
export default function PlannerRegisterPage() {
  redirect("/register?next=%2Fplanner");
}
