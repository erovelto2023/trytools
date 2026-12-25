import type { Metadata } from "next";
import CoinNav from "../CoinNav";
import CoinFooter from "../CoinFooter";

export const metadata: Metadata = { title: { absolute: "Product · TryTools" } };

export default function ProductPage() {
  return (
    <main className="coin coin-product">
      <CoinNav />

      <section className="coin-page-hero coin-page-hero-split">
      <div className="coin-page-hero-copy">
      <span className="coin-eyebrow">The TryTools library</span>
      <h1>Every tool you need, in one browser tab.</h1>
      <p>Count words, format data, compress images, and make printable puzzles and cards. TryTools keeps the small jobs fast, private and free of installs.</p>
      <div className="coin-hero-actions">
      <a className="coin-btn coin-btn-primary coin-btn-cta" href="/tools">Browse all tools</a>
      <a className="coin-btn coin-btn-soft" href="/blockwise/pricing">See pricing</a>
      </div>
      </div>
      <div className="coin-page-hero-art">
      <div className="coin-widget">
      <input className="coin-trade-radio" defaultChecked id="coin-trade-product-buy" name="coin-trade-product" type="radio"/>
      <input className="coin-trade-radio" id="coin-trade-product-sell" name="coin-trade-product" type="radio"/>
      <input className="coin-trade-radio" id="coin-trade-product-convert" name="coin-trade-product" type="radio"/>
      <div className="coin-widget-tabs">
      <label htmlFor="coin-trade-product-buy">Count</label>
      <label htmlFor="coin-trade-product-sell">Format</label>
      <label htmlFor="coin-trade-product-convert">Compress</label>
      </div>
      <div className="coin-widget-body">
      <span className="coin-widget-cap">Free tool preview</span>
      <div className="coin-widget-amt coin-num">1,284<span className="coin-widget-cents"> words</span></div>
      <div className="coin-widget-asset">
      <span aria-hidden="true" className="coin-glyph coin-glyph-sm coin-g-btc">Aa</span>
      <span className="coin-widget-asset-name"><strong>Word &amp; Character Counter</strong><em>Text tool</em></span>
      <span className="coin-widget-asset-rate coin-num">Free plan</span>
      </div>
      <div className="coin-widget-meta">
      <span>Runs in browser</span><span className="coin-num">Yes</span>
      </div>
      <div className="coin-widget-meta">
      <span>Files uploaded</span><span>None</span>
      </div>
      <a className="coin-btn coin-btn-primary coin-widget-cta coin-cta-buy" href="/tools/word-counter">Open word counter</a>
      <a className="coin-btn coin-btn-primary coin-widget-cta coin-cta-sell" href="/tools/json-formatter">Open JSON formatter</a>
      <a className="coin-btn coin-btn-primary coin-widget-cta coin-cta-convert" href="/tools/image-compressor">Open image compressor</a>
      </div>
      </div>
      </div>
      </section>
      <section className="coin-cards">
      <article className="coin-feature">
      <span aria-hidden="true" className="coin-feature-icon"><svg height="22" viewBox="0 0 24 24" width="22"><path d="M4 8h13l-3-3M20 16H7l3 3" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"></path></svg></span>
      <span className="coin-feature-eyebrow">Text and writing</span>
      <h3>Clean words, fast</h3>
      <p>Count words, change case, strip stray spaces and build clean URL slugs in a click.</p>
      </article>
      <article className="coin-feature">
      <span aria-hidden="true" className="coin-feature-icon"><svg height="22" viewBox="0 0 24 24" width="22"><rect fill="none" height="13" rx="3" stroke="currentColor" strokeWidth="1.8" width="18" x="3" y="6"></rect><path d="M3 10h18M16 14h2" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8"></path></svg></span>
      <span className="coin-feature-eyebrow">Developer</span>
      <h3>Data without the drudgery</h3>
      <p>Format JSON, encode Base64, hash text and convert CSV. Nothing goes to a server.</p>
      </article>
      <article className="coin-feature">
      <span aria-hidden="true" className="coin-feature-icon"><svg height="22" viewBox="0 0 24 24" width="22"><path d="M4 9a7 7 0 0 1 12-3l2 2M20 15a7 7 0 0 1-12 3l-2-2" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"></path><path d="M18 4v4h-4M6 20v-4h4" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"></path></svg></span>
      <span className="coin-feature-eyebrow">Images</span>
      <h3>Smaller pictures, no upload</h3>
      <p>Compress, resize and convert images on your device. Your pictures stay in your hands.</p>
      </article>
      <article className="coin-feature">
      <span aria-hidden="true" className="coin-feature-icon"><svg height="22" viewBox="0 0 24 24" width="22"><path d="M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"></path></svg></span>
      <span className="coin-feature-eyebrow">Printables</span>
      <h3>Make it, print it, play it</h3>
      <p>Build puzzles, game cards, bingo boards and worksheets, then print at home.</p>
      </article>
      </section>
      <section className="coin-showcase">
      <div className="coin-showcase-copy">
      <span className="coin-eyebrow">One place</span>
      <h2>A dashboard that keeps your tools close.</h2>
      <p>Pin the tools you use often, jump back into recent work, and find the rest by category. Every tool opens in the browser.</p>
      <ul className="coin-check">
      <li>Favourites and recent tools</li>
      <li>Search across every category</li>
      <li>Free tools open without an account</li>
      </ul>
      </div>
      <div className="coin-showcase-art">
      <div className="coin-card coin-card-dark coin-portfolio">
      <div className="coin-portfolio-head">
      <div className="coin-portfolio-bal">
      <span className="coin-card-label">Your tools</span>
      <div className="coin-balance coin-num">12</div>
      <div className="coin-balance-delta coin-flat coin-num">saved and ready to open</div>
      </div>
      <div aria-hidden="true" className="coin-range">
      <span>All</span><span className="coin-range-on">Free</span><span>Pro</span>
      </div>
      </div>
      <div className="coin-chart"><svg aria-hidden="true" className="coin-area" preserveAspectRatio="none" viewBox="0 0 340 140">
      <defs>
      <linearGradient id="coin-grad-product" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stopColor="var(--coin-accent)" stopOpacity="0.34"></stop>
      <stop offset="1" stopColor="var(--coin-accent)" stopOpacity="0"></stop>
      </linearGradient>
      </defs>
      <path d="M0,112 C38,98 62,74 96,78 C130,82 150,46 190,52 C226,57 250,24 288,20 C312,17 330,12 340,8 L340,140 L0,140 Z" fill="url(#coin-grad-product)"></path>
      <path d="M0,112 C38,98 62,74 96,78 C130,82 150,46 190,52 C226,57 250,24 288,20 C312,17 330,12 340,8" fill="none" stroke="var(--coin-accent)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5"></path>
      </svg></div>
      <div className="coin-alloc">
      <div className="coin-alloc-row"><span className="coin-alloc-name">Text</span><span className="coin-alloc-bar"><i style={{ width: '46%' }}></i></span><span className="coin-num coin-alloc-pct">4</span></div>
      <div className="coin-alloc-row"><span className="coin-alloc-name">Developer</span><span className="coin-alloc-bar"><i style={{ width: '28%' }}></i></span><span className="coin-num coin-alloc-pct">3</span></div>
      <div className="coin-alloc-row"><span className="coin-alloc-name">Images</span><span className="coin-alloc-bar"><i style={{ width: '16%' }}></i></span><span className="coin-num coin-alloc-pct">3</span></div>
      <div className="coin-alloc-row"><span className="coin-alloc-name">Printables</span><span className="coin-alloc-bar"><i style={{ width: '10%' }}></i></span><span className="coin-num coin-alloc-pct">2</span></div>
      </div>
      </div>
      </div>
      </section>
      <section className="coin-showcase coin-showcase-flip">
      <div className="coin-showcase-art">
      <div className="coin-card coin-card-light coin-market-mini">
      <div className="coin-mini-head coin-mini-head-light">
      <span className="coin-card-label coin-card-label-light">Recently used</span>
      <span className="coin-live coin-live-light"><i></i> Ready</span>
      </div>
      <div className="coin-mini-row coin-mini-row-light">
      <span aria-hidden="true" className="coin-glyph coin-glyph-sm coin-g-btc">Aa</span>
      <span className="coin-mini-name"><strong>Word counter</strong><em>Text</em></span>
      <span className="coin-mini-spark"><svg aria-hidden="true" className="coin-spark" preserveAspectRatio="none" viewBox="0 0 100 32"><polyline fill="none" points="0,26 13,21 26,24 39,16 52,19 65,11 78,14 91,6 100,4" stroke="var(--coin-up)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5"></polyline></svg></span>
      <span className="coin-mini-price"><b className="coin-num">Free</b><em className="coin-flat coin-num">Open</em></span>
      </div>
      <div className="coin-mini-row coin-mini-row-light">
      <span aria-hidden="true" className="coin-glyph coin-glyph-sm coin-g-eth">{"{}"}</span>
      <span className="coin-mini-name"><strong>JSON formatter</strong><em>Developer</em></span>
      <span className="coin-mini-spark"><svg aria-hidden="true" className="coin-spark" preserveAspectRatio="none" viewBox="0 0 100 32"><polyline fill="none" points="0,23 13,25 26,18 39,21 52,13 65,16 78,8 91,10 100,5" stroke="var(--coin-up)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5"></polyline></svg></span>
      <span className="coin-mini-price"><b className="coin-num">Free</b><em className="coin-flat coin-num">Open</em></span>
      </div>
      <div className="coin-mini-row coin-mini-row-light">
      <span aria-hidden="true" className="coin-glyph coin-glyph-sm coin-g-sol">▣</span>
      <span className="coin-mini-name"><strong>Image compressor</strong><em>Images</em></span>
      <span className="coin-mini-spark"><svg aria-hidden="true" className="coin-spark" preserveAspectRatio="none" viewBox="0 0 100 32"><polyline fill="none" points="0,26 13,21 26,24 39,16 52,19 65,11 78,14 91,6 100,4" stroke="var(--coin-up)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5"></polyline></svg></span>
      <span className="coin-mini-price"><b className="coin-num">Pro</b><em className="coin-flat coin-num">Plan</em></span>
      </div>
      <div className="coin-mini-row coin-mini-row-light">
      <span aria-hidden="true" className="coin-glyph coin-glyph-sm coin-g-link">▦</span>
      <span className="coin-mini-name"><strong>Word search maker</strong><em>Puzzles</em></span>
      <span className="coin-mini-spark"><svg aria-hidden="true" className="coin-spark" preserveAspectRatio="none" viewBox="0 0 100 32"><polyline fill="none" points="0,23 13,25 26,18 39,21 52,13 65,16 78,8 91,10 100,5" stroke="var(--coin-up)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5"></polyline></svg></span>
      <span className="coin-mini-price"><b className="coin-num">Free</b><em className="coin-flat coin-num">Open</em></span>
      </div>
      <div className="coin-mini-row coin-mini-row-light">
      <span aria-hidden="true" className="coin-glyph coin-glyph-sm coin-g-ada">✦</span>
      <span className="coin-mini-name"><strong>QR code generator</strong><em>Generators</em></span>
      <span className="coin-mini-spark"><svg aria-hidden="true" className="coin-spark" preserveAspectRatio="none" viewBox="0 0 100 32"><polyline fill="none" points="0,7 13,9 26,6 39,13 52,10 65,17 78,15 91,22 100,25" stroke="var(--coin-muted)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5"></polyline></svg></span>
      <span className="coin-mini-price"><b className="coin-num">Free</b><em className="coin-flat coin-num">Open</em></span>
      </div>
      </div>
      </div>
      <div className="coin-showcase-copy">
      <span className="coin-eyebrow">Search and find</span>
      <h2>The right tool, before the coffee gets cold.</h2>
      <p>Search by name, or browse 14 focused categories. Each tool does one job well, with no setup and no clutter.</p>
      <ul className="coin-check">
      <li>14 categories, from text and sales to printables</li>
      <li>Free tools need no account</li>
      <li>Pro tools open with a plan</li>
      </ul>
      </div>
      </section>
      <section className="coin-cta">
      <div className="coin-cta-inner">
      <h2>Start with one tool today.</h2>
      <p>No install. No upload. No learning curve.</p>
      <div className="coin-cta-actions">
      <a className="coin-btn coin-btn-primary coin-btn-cta" href="/tools">Browse all tools</a>
      <a className="coin-btn coin-btn-outline-dark" href="/blockwise/pricing">See plans</a>
      </div>
      </div>
      </section>
      <CoinFooter />
    </main>
  );
}
