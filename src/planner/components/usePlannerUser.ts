"use client";

import { createContext, useContext } from "react";
import type { PlannerSession } from "@/planner/auth";

export type PlannerUser = PlannerSession["user"];

export const PlannerUserContext = createContext<PlannerUser | null>(null);

/** The workspace layout renders this only for a signed-in user. */
export function usePlannerUser(): PlannerUser {
  const user = useContext(PlannerUserContext);
  if (!user) {
    throw new Error("usePlannerUser needs a signed-in planner page");
  }
  return user;
}
