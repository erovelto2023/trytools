import Image from "next/image";
import ThemeToggle from "@/components/ThemeToggle";

// Shared TryTools navigation. Sticky at the top of every page.
// The dark bar (home page) uses the logo icon with white text.
export default function CoinNav({ dark = false }: { dark?: boolean }) {
  return (
    <div className="coin-nav-shell">
    <header className="coin-nav">
    <a className="coin-brand" href="/blockwise" aria-label="TryTools home">
    {dark ? (
      <>
        <Image alt="" className="coin-brand-mark" height={230} priority src="/logo-mark.webp" width={480} />
        <span className="coin-brand-word">TryTools</span>
      </>
    ) : (
      <>
        <Image alt="TryTools" className="coin-brand-logo" height={517} priority src="/logo.webp" width={900} />
        <Image alt="" className="tt-logo-mark" height={230} priority src="/logo-mark.webp" width={480} />
        <span className="tt-logo-word">TryTools</span>
      </>
    )}
    </a>
    <nav aria-label="Main" className="coin-navlinks">
    <a href="/tools">Tools</a>
    <a href="/blockwise/product">Product</a>
    <a href="/blockwise/solutions">Solutions</a>
    <a href="/blockwise/pricing">Pricing</a>
    <a href="/blog">Blog</a>
    <a href="/blockwise/contact">Contact</a>
    </nav>
    <div className="coin-nav-cta">
    <ThemeToggle className="coin-theme-toggle" />
    <a className="coin-mobile-blog" href="/blog">Blog</a>
    <a className="coin-signin" href="/login">Sign in</a>
    <a className="coin-btn coin-btn-primary" href="/register">Get started</a>
    </div>
    </header>
    </div>
  );
}
