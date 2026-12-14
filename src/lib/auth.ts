import { cache } from "react";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { dbConnect } from "./mongodb";
import { User, type UserRole } from "./models";
import { effectivePlan, isPlanId, type PlanId, type PlanStatus } from "./plans";

export const SESSION_COOKIE = "trytools_session";
const SESSION_DAYS = 30;

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  plan: PlanId;
  /** Small profile photo, when the user added one. */
  avatar?: string;
};

export function sessionSecret(): Uint8Array {
  return new TextEncoder().encode(
    process.env.JWT_SECRET || "trytools-insecure-development-secret-change-me"
  );
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 11);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSession(user: SessionUser): Promise<void> {
  const token = await new SignJWT({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    plan: user.plan,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(sessionSecret());

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * SESSION_DAYS,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

/* The layout and the page both ask for the user. cache() reads the cookie and
 * the record once per request instead of once per caller. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  let base: SessionUser | null = null;
  try {
    const { payload } = await jwtVerify(token, sessionSecret());
    if (!payload.id) return null;
    base = {
      id: String(payload.id),
      name: String(payload.name ?? ""),
      email: String(payload.email ?? ""),
      role: payload.role === "admin" ? "admin" : "user",
      plan: isPlanId(payload.plan) ? payload.plan : "free",
      avatar: "",
    };
  } catch {
    return null;
  }

  // The cookie is issued at sign-in, so read the live record for plan changes
  // made by billing webhooks or an admin. If the database is down we still
  // trust the signed cookie.
  try {
    await dbConnect();
    const record = await User.findById(base.id)
      .select("name email role plan planStatus planRenewsAt suspended avatar")
      .lean();
    if (!record) return null;
    if (record.suspended) return null;

    return {
      id: base.id,
      name: record.name,
      email: record.email,
      role: record.role,
      plan: effectivePlan(record),
      avatar: record.avatar ?? "",
    };
  } catch {
    return base;
  }
});

export const getCurrentUserRecord = cache(async () => {
  const session = await getCurrentUser();
  if (!session) return null;

  try {
    await dbConnect();
    const record = await User.findById(session.id).lean();
    if (!record || record.suspended) return null;
    return {
      id: String(record._id),
      name: record.name,
      email: record.email,
      role: record.role,
      plan: effectivePlan(record),
      storedPlan: record.plan ?? ("free" as PlanId),
      planStatus: (record.planStatus ?? "active") as PlanStatus,
      planRenewsAt: record.planRenewsAt ?? null,
      cancelAtPeriodEnd: Boolean(record.cancelAtPeriodEnd),
      favorites: record.favorites ?? [],
      avatar: record.avatar ?? "",
      characterId: record.characterId ?? "",
      bio: record.bio ?? "",
      location: record.location ?? "",
      website: record.website ?? "",
      company: record.company ?? "",
      phone: record.phone ?? "",
      handle: record.handle ?? "",
      publicProfile: Boolean(record.publicProfile),
      anonymousBoards: Boolean(record.anonymousBoards),
      createdAt: record.createdAt,
    };
  } catch {
    return null;
  }
});

export async function requireAdmin(): Promise<SessionUser | null> {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return null;
  return user;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}
