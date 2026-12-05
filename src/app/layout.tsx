import type { Metadata } from "next";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { getCurrentUser } from "@/lib/auth";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "TryTools — Free online tools for text, images and developers",
    template: "%s · TryTools",
  },
  description:
    "Fast, free online tools that run in your browser: word counters, JSON formatters, image compressors, password generators, QR codes and more. No sign-up required.",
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
    title: "TryTools — Free online tools that just work",
    description:
      "A growing collection of quick, private browser tools for text, images, developers and everyday calculations.",
    url: siteUrl,
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "TryTools.cloud" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "TryTools — Free online tools that just work",
    description:
      "A growing collection of quick, private browser tools for text, images, developers and everyday calculations.",
    images: ["/og.jpg"],
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();

  return (
    <html lang="en">
      {/* Browser extensions (e.g. ColorZilla) inject attributes on <body>; React reports
          those as hydration mismatches. This only suppresses that element's attributes. */}
      <body className="flex min-h-screen flex-col bg-white" suppressHydrationWarning>
        <Header user={user} />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
