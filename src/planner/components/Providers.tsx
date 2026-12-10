"use client";

import { PlannerUserContext, type PlannerUser } from "./usePlannerUser";

export default function Providers({
  children,
  user,
}: {
  children: React.ReactNode;
  user: PlannerUser | null;
}) {
  return <PlannerUserContext.Provider value={user}>{children}</PlannerUserContext.Provider>;
}
