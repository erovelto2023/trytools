import Image from "next/image";
import Link from "next/link";
import { Facebook, Youtube } from "lucide-react";
import { categories, popularTools, tools } from "@/lib/tools";

/* lucide-react has no TikTok mark, so the footer carries this one path. */
function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12.53.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
    </svg>
  );
}

const socials = [
  { label: "Facebook", href: "https://www.facebook.com/trytools.cloud/", Icon: Facebook },
  { label: "TikTok", href: "https://www.tiktok.com/@trytoolscloud", Icon: TikTokIcon },
  { label: "YouTube", href: "https://www.youtube.com/@TryToolsCloud", Icon: Youtube },
];

export default function Footer() {
  const year = new Date().getFullYear();
  const topTools = popularTools().slice(0, 10);

  return (
    <footer className="mt-20 border-t border-slate-200/70 bg-slate-50/70 print:hidden">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Link href="/" aria-label="TryTools home" className="inline-flex items-center gap-2.5">
              <Image
                src="/logo.webp"
                alt="TryTools"
                width={900}
                height={517}
                className="tt-logo-full h-auto w-44"
              />
              <Image src="/logo-mark.webp" alt="" width={480} height={230} className="tt-logo-mark" />
              <span className="tt-logo-word">TryTools</span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-6 text-slate-500">
              Fast browser tools for the small jobs that slow you down. No installs, no uploads, no
              nonsense. Free tools, plus Pro and Premium.
            </p>
            <ul className="mt-5 flex items-center gap-2.5">
              {socials.map(({ label, href, Icon }) => (
                <li key={label}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`TryTools on ${label}`}
                    title={label}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-brand-200 hover:bg-brand-50 hover:text-brand-600"
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">Popular tools</h3>
            <ul className="mt-4 space-y-2.5">
              {topTools.map((tool) => (
                <li key={tool.slug}>
                  <Link href={`/tools/${tool.slug}`} className="text-sm text-slate-600 transition hover:text-brand-600">
                    {tool.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/tools" className="text-sm font-semibold text-brand-600 transition hover:underline">
                  See all {tools.length} tools
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">Categories</h3>
            <ul className="mt-4 space-y-2.5">
              {categories.map((category) => (
                <li key={category.slug}>
                  <Link
                    href={`/categories/${category.slug}`}
                    className="text-sm text-slate-600 transition hover:text-brand-600"
                  >
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">Company</h3>
            <ul className="mt-4 space-y-2.5">
              <li>
                <Link href="/blog" className="text-sm text-slate-600 transition hover:text-brand-600">
                  Blog
                </Link>
              </li>
              <li>
                <Link href="/glossary" className="text-sm text-slate-600 transition hover:text-brand-600">
                  Glossary
                </Link>
              </li>
              <li>
                <Link href="/deals" className="text-sm text-slate-600 transition hover:text-brand-600">
                  Deals
                </Link>
              </li>
              <li>
                <Link href="/tools" className="text-sm text-slate-600 transition hover:text-brand-600">
                  All tools
                </Link>
              </li>
              <li>
                <Link href="/daily" className="text-sm text-slate-600 transition hover:text-brand-600">
                  Daily challenge
                </Link>
              </li>
              <li>
                <Link href="/community" className="text-sm text-slate-600 transition hover:text-brand-600">
                  Weekly challenges
                </Link>
              </li>
              <li>
                <Link href="/business-in-a-box" className="text-sm text-slate-600 transition hover:text-brand-600">
                  Business in a Box
                </Link>
              </li>
              <li>
                <Link href="/reel-signal" className="text-sm text-slate-600 transition hover:text-brand-600">
                  ReelSignal
                </Link>
              </li>
              <li>
                <Link href="/request-tool" className="text-sm text-slate-600 transition hover:text-brand-600">
                  Request a tool
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="text-sm text-slate-600 transition hover:text-brand-600">
                  Pricing
                </Link>
              </li>
              <li>
                <Link href="/advertise" className="text-sm text-slate-600 transition hover:text-brand-600">
                  Advertise with us
                </Link>
              </li>
              <li>
                <a
                  href="https://courses.gg/community/trytools-business-community"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-slate-600 transition hover:text-brand-600"
                >
                  Join our Community
                </a>
              </li>
              <li>
                <Link href="/dashboard" className="text-sm text-slate-600 transition hover:text-brand-600">
                  Dashboard
                </Link>
              </li>
              <li>
                <Link href="/register" className="text-sm text-slate-600 transition hover:text-brand-600">
                  Create free account
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} TryTools. All rights reserved.</p>
          <p>Tools for a more productive day. Your files never leave your browser.</p>
        </div>
      </div>
    </footer>
  );
}
