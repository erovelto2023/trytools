import type { Metadata } from "next";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SiteChrome from "@/components/SiteChrome";
import ActivityBeacon from "@/components/ActivityBeacon";
import BannerAd from "@/components/BannerAd";
import BadgeToast from "@/components/BadgeToast";
import { getCurrentUser } from "@/lib/auth";
import { getBannerAffiliates } from "@/lib/affiliates";
import { nextBannerIndex } from "@/lib/affiliate-pages";
import { popularTools, tools } from "@/lib/tools";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `TryTools — ${tools.length} free online tools for text, images, PDF, puzzles and more`,
    template: "%s · TryTools",
  },
  description:
    "Fast online tools that run in your browser: word counters, JSON formatters, image and PDF converters, QR codes, invoices, printable puzzles, cards and boards, games, planners and eating-habit tools. Free tools, plus Pro and Premium for heavier jobs.",
  keywords: [
    "free online tools",
    "word counter",
    "json formatter",
    "image compressor",
    "pdf converter",
    "password generator",
    "qr code generator",
    "printable puzzles",
    "word search maker",
    "habit tracker",
    "bad eating habits",
    "trytools",
  ],
  openGraph: {
    type: "website",
    siteName: "TryTools",
    title: `TryTools — ${tools.length} tools that just work`,
    description:
      "Quick, private browser tools for text, images, PDF and every day, plus printable puzzles, cards, boards, games and eating-habit planners.",
    url: siteUrl,
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "TryTools.cloud" }],
  },
  twitter: {
    card: "summary_large_image",
    title: `TryTools — ${tools.length} tools that just work`,
    description:
      "Quick, private browser tools for text, images, PDF and every day, plus printable puzzles, cards, boards, games and eating-habit planners.",
    images: ["/og.jpg"],
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [user, banners] = await Promise.all([getCurrentUser(), getBannerAffiliates()]);
  const bannerIndex = nextBannerIndex(banners.length);
  /* A short list for the empty state of the command palette. */
  const suggestions = popularTools()
    .slice(0, 5)
    .map((tool) => ({
      slug: tool.slug,
      name: tool.name,
      description: tool.description,
      category: tool.category,
      icon: tool.icon,
    }));

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link
          rel="alternate"
          type="application/rss+xml"
          title="TryTools Blog"
          href="/blog/rss.xml"
        />
        {/* Sets the saved theme before the first paint, so dark mode does not flash white. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var s=localStorage.getItem("tt-theme");if(s!=="dark"&&s!=="light"){s="dark";}document.documentElement.dataset.theme=s;}catch(e){document.documentElement.dataset.theme="dark";}})();`,
          }}
        />
      </head>
      {/* Browser extensions (e.g. ColorZilla) inject attributes on <body>; React reports
          those as hydration mismatches. This only suppresses that element's attributes. */}
      <body className="flex min-h-screen flex-col bg-white" suppressHydrationWarning>
        <SiteChrome
          header={<Header user={user} toolCount={tools.length} suggestions={suggestions} />}
          footer={<Footer />}
          banner={<BannerAd banners={banners} initialIndex={bannerIndex} />}
        >
          {children}
          <ActivityBeacon signedIn={Boolean(user)} />
          <BadgeToast />
        </SiteChrome>
      </body>
    </html>
  );
}
