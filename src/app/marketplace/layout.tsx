import type { Metadata } from "next";
import "./marketplace.css";
import MarketplaceNav from "@/components/marketplace/MarketplaceNav";
import { getSettings } from "@/lib/marketplace/data";

export const metadata: Metadata = {
  title: {
    default: "TryTools Marketplace — Digital products that help you create and grow",
    template: "%s · TryTools Marketplace",
  },
  description:
    "Discover digital products that help you create, learn, build, organize and grow: ebooks, courses, templates, graphics, software and bundles. Instant delivery after secure checkout.",
};

export default async function MarketplaceLayout({ children }: { children: React.ReactNode }) {
  let storeName = "TryTools Marketplace";
  try {
    const settings = await getSettings();
    storeName = settings.storeName || storeName;
  } catch {
    /* database offline: navigation still renders */
  }
  return (
    <div className="mkt-font min-h-screen">
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet" />
      <MarketplaceNav storeName={storeName} />
      <main>{children}</main>
    </div>
  );
}
