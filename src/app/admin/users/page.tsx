import Link from "next/link";
import { KeyRound, Search, UserPlus } from "lucide-react";
import PlanSelect from "@/components/admin/PlanSelect";
import RoleSelect from "@/components/admin/RoleSelect";
import UserActions from "@/components/admin/UserActions";
import { getCurrentUser } from "@/lib/auth";
import { safeDb } from "@/lib/mongodb";
import { User } from "@/lib/models";
import {
  PLAN_IDS,
  PLAN_STATUS_LABEL,
  planBadgeClass,
  plans,
  type PlanId,
  type PlanStatus,
} from "@/lib/plans";

export const dynamic = "force-dynamic";

type SearchParams = { q?: string; plan?: string; state?: string };

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const current = await getCurrentUser();
  const { q = "", plan = "all", state = "all" } = await searchParams;

  const filter: Record<string, unknown> = {};
  if (q.trim()) {
    const pattern = new RegExp(escapeRegex(q.trim()), "i");
    filter.$or = [{ name: pattern }, { email: pattern }];
  }
  if ((PLAN_IDS as string[]).includes(plan)) filter.plan = plan;
  if (state === "suspended") filter.suspended = true;
  if (state === "canceled") filter.planStatus = "canceled";
  if (state === "active") {
    filter.suspended = { $ne: true };
    filter.planStatus = { $in: ["active", "trialing", "past_due"] };
  }

  const users = await safeDb(async () => {
    const docs = await User.find(filter)
      .sort({ createdAt: -1 })
      .limit(200)
      .select(
        "name email role plan planStatus planRenewsAt suspended planSource favorites createdAt lastLoginAt"
      )
      .lean();

    return docs.map((doc) => ({
      id: String(doc._id),
      name: doc.name,
      email: doc.email,
      role: doc.role === "admin" ? ("admin" as const) : ("user" as const),
      plan: (doc.plan ?? "free") as PlanId,
      planStatus: (doc.planStatus ?? "active") as PlanStatus,
      planRenewsAt: doc.planRenewsAt ?? null,
      suspended: Boolean(doc.suspended),
      source: doc.planSource ?? "manual",
      favorites: doc.favorites?.length ?? 0,
      createdAt: (doc.createdAt ?? new Date()).toISOString(),
      lastLoginAt: doc.lastLoginAt ? doc.lastLoginAt.toISOString() : null,
    }));
  }, []);

  const counts = await safeDb(
    async () => {
      const grouped = await User.aggregate<{ _id: PlanId | null; count: number }>([
        { $group: { _id: "$plan", count: { $sum: 1 } } },
      ]);
      const byPlan: Record<PlanId, number> = { free: 0, pro: 0, premium: 0 };
      for (const row of grouped) {
        if (row._id && row._id in byPlan) byPlan[row._id] = row.count;
      }
      const total = await User.countDocuments();
      const suspended = await User.countDocuments({ suspended: true });
      return { total, suspended, byPlan };
    },
    { total: 0, suspended: 0, byPlan: { free: 0, pro: 0, premium: 0 } }
  );

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Users</h1>
          <p className="mt-1 text-sm text-slate-500">
            {counts.total} {counts.total === 1 ? "account" : "accounts"} · {counts.byPlan.free} free ·{" "}
            {counts.byPlan.pro} pro · {counts.byPlan.premium} premium
            {counts.suspended > 0 ? ` · ${counts.suspended} suspended` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/licensing" className="btn-secondary">
            <KeyRound className="h-4 w-4" /> Software licenses
          </Link>
          <Link href="/admin/plans" className="btn-secondary">
            Plans &amp; billing
          </Link>
          <Link href="/admin/users/new" className="btn-primary">
            <UserPlus className="h-4 w-4" /> Add user
          </Link>
        </div>
      </div>

      <form
        method="get"
        className="mt-6 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3"
      >
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search name or email…"
            className="field !pl-9"
          />
        </div>
        <select name="plan" defaultValue={plan} className="field w-auto" aria-label="Filter by plan">
          <option value="all">All plans</option>
          {PLAN_IDS.map((id) => (
            <option key={id} value={id}>
              {plans[id].name}
            </option>
          ))}
        </select>
        <select name="state" defaultValue={state} className="field w-auto" aria-label="Filter by status">
          <option value="all">Any status</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="canceled">Canceled</option>
        </select>
        <button type="submit" className="btn-secondary">
          Apply
        </button>
        {(q || plan !== "all" || state !== "all") && (
          <Link href="/admin/users" className="text-[12px] font-medium text-slate-500 hover:text-slate-800">
            Reset
          </Link>
        )}
      </form>

      <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="hidden grid-cols-[1.5fr_150px_110px_100px_100px_90px] gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 text-[10px] font-semibold tracking-wider text-slate-500 uppercase sm:grid">
          <span>Member</span>
          <span>Plan</span>
          <span>Role</span>
          <span>Joined</span>
          <span>Last sign-in</span>
          <span className="text-right">Actions</span>
        </div>

        {users.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-slate-500">
            No accounts match this filter.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {users.map((user) => (
              <li
                key={user.id}
                className="grid grid-cols-1 gap-3 px-4 py-3.5 sm:grid-cols-[1.5fr_150px_110px_100px_100px_90px] sm:items-center sm:gap-3"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand-50 text-[10px] font-semibold text-brand-700">
                    {user.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-slate-800">{user.name}</p>
                    <p className="truncate text-[11px] text-slate-500">{user.email}</p>
                    {user.suspended && (
                      <p className="mt-0.5 text-[10px] font-semibold text-rose-600">Suspended</p>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <PlanSelect
                    userId={user.id}
                    plan={user.plan}
                    disabled={current?.id === user.id && user.role === "admin"}
                  />
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex w-fit rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset ${planBadgeClass(user.plan)}`}
                    >
                      {plans[user.plan].name}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {PLAN_STATUS_LABEL[user.planStatus]}
                      {user.source !== "manual" ? ` · ${user.source}` : ""}
                    </span>
                  </div>
                  {user.planRenewsAt && (
                    <span className="text-[10px] text-slate-400">
                      Renews {new Date(user.planRenewsAt).toLocaleDateString("en-US")}
                    </span>
                  )}
                </div>

                <RoleSelect
                  userId={user.id}
                  role={user.role}
                  disabled={current?.id === user.id}
                />

                <span className="text-[11px] text-slate-400">
                  {new Date(user.createdAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </span>

                <span className="text-[11px] text-slate-400">
                  {user.lastLoginAt
                    ? new Date(user.lastLoginAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })
                    : "—"}
                </span>

                <div className="flex justify-start sm:justify-end">
                  <UserActions
                    userId={user.id}
                    email={user.email}
                    suspended={user.suspended}
                    isSelf={current?.id === user.id}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="mt-3 text-[11px] text-slate-400">
        Showing up to 200 accounts. Plans changed here are marked as manual and skip billing.
      </p>
    </div>
  );
}
