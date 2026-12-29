import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AccountNav from "@/components/marketplace/AccountNav";
import { getCurrentUser } from "@/lib/auth";
import "../marketplace/marketplace.css";

export const metadata: Metadata = { title: "My marketplace account", robots: { index: false, follow: false } };

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account/marketplace");
  return (
    <div className="mkt-font mx-auto max-w-6xl px-5 py-8 sm:px-8">
      <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet" />
      <div className="grid gap-8 lg:grid-cols-[210px_1fr]">
        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <div className="px-2">
            <p className="mkt-heading text-base font-bold text-slate-900">My marketplace</p>
            <p className="truncate text-[11px] text-slate-500">{user.email}</p>
          </div>
          <div className="mt-4">
            <AccountNav />
          </div>
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
