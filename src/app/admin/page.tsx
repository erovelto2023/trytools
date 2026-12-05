import Link from "next/link";
import { ArrowUpRight, FileText, Megaphone, MousePointerClick, PenLine, Plus, Users } from "lucide-react";
import { safeDb } from "@/lib/mongodb";
import { Affiliate, Post, User } from "@/lib/models";
import { serializePost } from "@/lib/serialize";
import { PLAN_IDS, planBadgeClass, plans, type PlanId } from "@/lib/plans";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const data = await safeDb(
    async () => {
      const [posts, published, affiliates, users, clicks, recentPosts, topAffiliates] = await Promise.all([
        Post.countDocuments(),
        Post.countDocuments({ published: true }),
        Affiliate.countDocuments(),
        User.countDocuments(),
        Affiliate.aggregate<{ total: number }>([{ $group: { _id: null, total: { $sum: "$clicks" } } }]),
        Post.find().sort({ updatedAt: -1 }).limit(4).lean(),
        Affiliate.find().sort({ clicks: -1 }).limit(3).lean(),
      ]);

      return {
        posts,
        published,
        affiliates,
        users,
        clicks: clicks[0]?.total ?? 0,
        recentPosts: recentPosts.map(serializePost),
        topAffiliates: topAffiliates.map((item) => ({
          id: String(item._id),
          name: item.name,
          clicks: item.clicks ?? 0,
          active: Boolean(item.active),
        })),
      };
    },
    {
      posts: 0,
      published: 0,
      affiliates: 0,
      users: 0,
      clicks: 0,
      recentPosts: [] as ReturnType<typeof serializePost>[],
      topAffiliates: [] as { id: string; name: string; clicks: number; active: boolean }[],
    }
  );

  const membership = await safeDb(
    async () => {
      const rows = await User.aggregate<{ _id: PlanId | null; count: number }>([
        { $group: { _id: "$plan", count: { $sum: 1 } } },
      ]);
      const byPlan: Record<PlanId, number> = { free: 0, pro: 0, premium: 0 };
      for (const row of rows) {
        if (row._id && row._id in byPlan) byPlan[row._id] = row.count;
      }
      return byPlan;
    },
    { free: 0, pro: 0, premium: 0 } as Record<PlanId, number>
  );

  const cards = [
    { label: "Blog posts", value: data.posts, note: `${data.published} published`, icon: FileText },
    { label: "Affiliates", value: data.affiliates, note: "active partnerships", icon: Megaphone },
    { label: "Affiliate clicks", value: data.clicks, note: "all time", icon: MousePointerClick },
    { label: "Users", value: data.users, note: "registered accounts", icon: Users },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Overview</h1>
          <p className="mt-1 text-sm text-slate-500">
            Everything you publish and promote, in one place.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/blog/new" className="btn-primary">
            <PenLine className="h-4 w-4" /> Write a post
          </Link>
          <Link href="/admin/affiliates" className="btn-secondary">
            <Plus className="h-4 w-4" /> Add affiliate
          </Link>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="card p-5">
            <div className="flex items-start justify-between">
              <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                {card.label}
              </p>
              <card.icon className="h-4 w-4 text-slate-300" />
            </div>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
              {card.value.toLocaleString()}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">{card.note}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {PLAN_IDS.map((id) => (
          <Link
            key={id}
            href={`/admin/users?plan=${id}`}
            className="card flex items-center justify-between gap-3 p-5 transition hover:border-brand-200"
          >
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                {plans[id].name} members
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
                {membership[id].toLocaleString()}
              </p>
            </div>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset ${planBadgeClass(id)}`}
            >
              {plans[id].priceLabel}
            </span>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-800">Recent posts</h2>
            <Link href="/admin/blog" className="text-[11px] font-semibold text-brand-600 hover:underline">
              Manage all →
            </Link>
          </div>

          {data.recentPosts.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm text-slate-500">No posts yet.</p>
              <Link href="/admin/blog/new" className="btn-primary mt-3">
                Write your first post
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recentPosts.map((post) => (
                <li key={post.id}>
                  <Link
                    href={`/admin/blog/${post.id}`}
                    className="flex items-center justify-between gap-3 px-5 py-3 transition hover:bg-slate-50/70"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-slate-800">{post.title}</p>
                      <p className="text-[11px] text-slate-400">
                        {post.published ? "Published" : "Draft"} · {post.views} views
                      </p>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-800">Top affiliates</h2>
            <Link href="/admin/affiliates" className="text-[11px] font-semibold text-brand-600 hover:underline">
              Manage →
            </Link>
          </div>

          {data.topAffiliates.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm text-slate-500">No affiliates added yet.</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.topAffiliates.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-slate-800">{item.name}</p>
                    <p className="text-[11px] text-slate-400">{item.active ? "Active" : "Paused"}</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    {item.clicks} clicks
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
