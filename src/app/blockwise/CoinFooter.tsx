import Image from "next/image";

// Shared TryTools footer.
export default function CoinFooter() {
  return (
    <footer className="coin-footer">
    <div className="coin-footer-inner">
    <div className="coin-footer-brand">
    <a className="coin-brand" href="/blockwise" aria-label="TryTools home">
    <Image alt="TryTools" className="coin-brand-logo coin-brand-logo-footer tt-logo-full" height={517} src="/logo.webp" width={900} />
    <Image alt="" className="tt-logo-mark" height={230} src="/logo-mark.webp" width={480} />
    <span className="tt-logo-word">TryTools</span>
    </a>
    <p>Every little tool you need, right in your browser. Convert, clean, compress and create without uploading a file.</p>
    <div className="coin-footer-badges">
    <span className="coin-badge">Browser-based</span>
    <span className="coin-badge">No uploads</span>
    <span className="coin-badge">Free tools</span>
    </div>
    </div>
    <div className="coin-footer-cols">
    <div>
    <h4>Tools</h4>
    <a href="/tools">All tools</a><a href="/categories/text">Text tools</a><a href="/categories/developer">Developer tools</a><a href="/categories/images">Image tools</a><a href="/categories/puzzles">Puzzles and printables</a>
    </div>
    <div>
    <h4>Learn</h4>
    <a href="/blog">Blog</a><a href="/blockwise/product">How it works</a><a href="/blockwise/solutions">Who it is for</a><a href="/request-tool">Request a tool</a>
    </div>
    <div>
    <h4>Company</h4>
    <a href="/blockwise/contact">Contact</a><a href="/blockwise/solutions">About</a><a href="/blockwise/pricing">Memberships</a><a href="/blockwise/contact">Press</a>
    </div>
    <div>
    <h4>Support</h4>
    <a href="/blockwise/contact">Help center</a><a href="/blockwise/contact">Contact us</a><a href="/blockwise/pricing">Pricing</a><a href="/login">Sign in</a>
    </div>
    </div>
    </div>
    <div className="coin-footer-legal">
    <span>© 2026 TryTools. All rights reserved.</span>
    <span>Free tools need no account. Your files stay on your device.</span>
    </div>
    </footer>
  );
}
