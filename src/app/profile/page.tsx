import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUserRecord } from "@/lib/auth";
import ProfileForm from "@/components/profile/ProfileForm";
import { plans } from "@/lib/plans";

export const metadata: Metadata = { title: "Your profile" };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await getCurrentUserRecord();
  if (!user) redirect("/login?next=/profile");

  const joined = user.createdAt ? new Date(user.createdAt) : null;
  const joinedLabel =
    joined && !Number.isNaN(joined.getTime())
      ? joined.toLocaleDateString("en-US", { month: "long", year: "numeric" })
      : "—";

  return (
    <div className="mx-auto max-w-3xl px-5 py-10 sm:px-6">
      <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Account</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Your profile</h1>
      <p className="mt-1.5 max-w-xl text-sm text-slate-500">
        Keep your details and photo up to date. Your name and photo show in the account menu.
      </p>

      <div className="mt-7">
        <ProfileForm
          initial={{
            name: user.name,
            email: user.email,
            avatar: user.avatar,
            bio: user.bio,
            location: user.location,
            website: user.website,
            company: user.company,
            phone: user.phone,
          }}
        />
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="card p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Plan</p>
          <p className="mt-1 text-sm font-medium text-slate-800">{plans[user.plan].name}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Role</p>
          <p className="mt-1 text-sm font-medium text-slate-800">
            {user.role === "admin" ? "Administrator" : "Member"}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Member since</p>
          <p className="mt-1 text-sm font-medium text-slate-800">{joinedLabel}</p>
        </div>
      </div>
    </div>
  );
}
