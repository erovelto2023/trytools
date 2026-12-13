import type { Metadata } from "next";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SiteChrome from "@/components/SiteChrome";
import ActivityBeacon from "@/components/ActivityBeacon";
import BadgeToast from "@/components/BadgeToast";
import { getCurrentUser } from "@/lib/auth";
import { tools } from "@/lib/tools";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "TryTools — Online tools for text, images and developers",
    template: "%s · TryTools",
  },
  description:
    "Fast online tools that run in your browser: word counters, JSON formatters, image compressors, password generators, QR codes and more. Free tools, plus Pro and Premium for heavier jobs.",
  keywords: [
    "free online tools",
    "word counter",
    "json formatter",
    "image compressor",
    "password generator",
    "qr code generator",
    "trytools",
  ],
  openGraph: {
    type: "website",
    siteName: "TryTools",
    title: "TryTools — Online tools that just work",
    description:
      "A growing collection of quick, private browser tools for text, images, developers and everyday calculations.",
    url: siteUrl,
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "TryTools.cloud" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "TryTools — Online tools that just work",
    description:
      "A growing collection of quick, private browser tools for text, images, developers and everyday calculations.",
    images: ["/og.jpg"],
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Sets the saved theme before the first paint, so dark mode does not flash white. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var s=localStorage.getItem("tt-theme");if(s!=="dark"&&s!=="light"){s=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}document.documentElement.dataset.theme=s;}catch(e){document.documentElement.dataset.theme="light";}})();`,
          }}
        />
      </head>
      {/* Browser extensions (e.g. ColorZilla) inject attributes on <body>; React reports
          those as hydration mismatches. This only suppresses that element's attributes. */}
      <body className="flex min-h-screen flex-col bg-white" suppressHydrationWarning>
        <SiteChrome header={<Header user={user} toolCount={tools.length} />} footer={<Footer />}>
          {children}
          <ActivityBeacon signedIn={Boolean(user)} />
          <BadgeToast />
        </SiteChrome>
      </body>
    </html>
  );
}
