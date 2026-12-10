import { getCurrentUser } from "@/lib/auth";

/**
 * The planner uses the TryTools account. There is no second account list.
 * The shape matches what the planner components expect from a session.
 */
export type PlannerSession = {
  user: {
    id: string;
    name: string;
    email: string;
    plan: string;
  };
};

export async function getPlannerSession(): Promise<PlannerSession | null> {
  const user = await getCurrentUser();
  if (!user) return null;

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      plan: user.plan,
    },
  };
}
