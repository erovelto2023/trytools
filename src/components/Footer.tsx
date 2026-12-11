import Image from "next/image";
import Link from "next/link";
import { Youtube } from "lucide-react";
import { categories, tools } from "@/lib/tools";

const socials = [
  { label: "YouTube", href: "https://www.youtube.com/@TryToolsCloud", Icon: Youtube },
];

export default function Footer() {
  const year = new Date().getFullYear();
  const topTools = tools.slice(0, 5);

  return (
    <footer className="mt-24 border-t border-slate-200 bg-slate-50/70">
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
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
                <Link href="/tools" className="text-sm text-slate-600 transition hover:text-brand-600">
                  All tools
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
          <p>Built for speed. Your files never leave your browser.</p>
        </div>
      </div>
    </footer>
  );
}
