import type { Metadata } from "next";
import { redirect } from "next/navigation";
import MarketplaceAdminNav from "@/components/admin/marketplace/MarketplaceAdminNav";
import { getCurrentUser } from "@/lib/auth";
import { ensureMarketplaceDefaults } from "@/lib/marketplace/data";
import "../../marketplace/marketplace.css";

export const metadata: Metadata = { title: "Marketplace admin", robots: { index: false, follow: false } };

export default async function MarketplaceAdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin/marketplace");
  if (user.role !== "admin") redirect("/dashboard");
  /* First visit seeds settings and starter categories (database-driven after that). */
  await ensureMarketplaceDefaults().catch(() => {});
  return (
    <div className="mkt-font">
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet" />
      <div className="grid gap-6 lg:grid-cols-[190px_1fr]">
        <MarketplaceAdminNav />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
