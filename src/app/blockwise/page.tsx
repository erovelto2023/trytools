import type { Metadata } from "next";
import CoinNav from "./CoinNav";
import CoinFooter from "./CoinFooter";
import { categories, tools } from "@/lib/tools";
import { plans } from "@/lib/plans";

export const metadata: Metadata = { title: { absolute: "Home · TryTools" } };

const categoryGlyph: Record<string, string> = {
  Text: "Aa",
  Developer: "{}",
  Converters: "⇄",
  Calculators: "%",
  Images: "▣",
  Video: "●",
  Security: "✓",
  Generators: "✦",
  Games: "▶",
  Puzzles: "▦",
  Cards: "♠",
  Boards: "▤",
  Marketing: "◈",
  Planner: "♥",
};

const toneCycle = ["coin-g-btc", "coin-g-eth", "coin-g-sol", "coin-g-ada", "coin-g-link", "coin-g-matic"];

const categoryCounts = new Map(
  categories.map((category) => [category.name, tools.filter((tool) => tool.category === category.name).length]),
);

const tickerCategories = [...categories, ...categories];

const popular = [
  { name: "Word counter", type: "Text", glyph: "Aa", tone: "coin-g-btc" },
  { name: "JSON formatter", type: "Developer", glyph: "{}", tone: "coin-g-eth" },
  { name: "Word search maker", type: "Puzzles", glyph: "▦", tone: "coin-g-sol" },
];

const marketTools = [
  { slug: "word-counter", name: "Word & Character Counter", note: "Text tool", glyph: "Aa", tone: "coin-g-btc", category: "Text", plan: "Free" },
  { slug: "json-formatter", name: "JSON Formatter", note: "Developer tool", glyph: "{}", tone: "coin-g-eth", category: "Developer", plan: "Free" },
  { slug: "image-compressor", name: "Image Compressor", note: "Image tool", glyph: "▣", tone: "coin-g-sol", category: "Images", plan: "Pro" },
  { slug: "word-search-maker", name: "Word Search Maker", note: "Puzzle tool", glyph: "▦", tone: "coin-g-ada", category: "Puzzles", plan: "Free" },
  { slug: "password-generator", name: "Password Generator", note: "Security tool", glyph: "✓", tone: "coin-g-link", category: "Security", plan: "Free" },
  { slug: "qr-code", name: "QR Code Generator", note: "Generator tool", glyph: "✦", tone: "coin-g-matic", category: "Generators", plan: "Free" },
  { slug: "csv-json", name: "CSV to JSON Converter", note: "Developer tool", glyph: "⇄", tone: "coin-g-avax", category: "Developer", plan: "Pro" },
  { slug: "adventure-game-studio", name: "Adventure Game Studio", note: "Game tool", glyph: "▶", tone: "coin-g-usdc", category: "Games", plan: "Pro" },
];

export default function Page() {
  return (
    <main className="coin coin-home">
      <CoinNav dark />

      <section className="coin-hero">
      <div className="coin-hero-inner">
      <div className="coin-hero-copy">
      <span className="coin-eyebrow coin-eyebrow-dark">{tools.length} tools · free and paid</span>
      <h1>Every little tool you need, right in your browser.</h1>
      <p>Convert, clean, compress and calculate without installing anything. Your files never leave your device.</p>
      <div className="coin-hero-actions">
      <a className="coin-btn coin-btn-primary coin-btn-cta" href="/tools">Browse all tools</a>
      <a className="coin-btn coin-btn-outline-dark" href="/blockwise/product">See how it works</a>
      </div>
      <div className="coin-hero-meta">
      <span>Free tools need no account</span>
      <span className="coin-dotsep"></span>
      <span>Works in any modern browser</span>
      </div>
      </div>
      <div className="coin-hero-art">
      <div className="coin-card coin-card-dark coin-portfolio">
      <div className="coin-portfolio-head">
      <div className="coin-portfolio-bal">
      <span className="coin-card-label">Tools in the library</span>
      <div className="coin-balance coin-num">{tools.length}</div>
      <div className="coin-balance-delta coin-flat coin-num">{categories.length} categories · Free and paid</div>
      </div>
      <div aria-hidden="true" className="coin-range">
      <span className="coin-range-on">All</span><span>Free</span><span>Pro</span>
      </div>
      </div>
      <div className="coin-chart"><svg aria-hidden="true" className="coin-area" preserveAspectRatio="none" viewBox="0 0 340 140">
      <defs>
      <linearGradient id="coin-grad-hero" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stopColor="var(--coin-accent)" stopOpacity="0.34"></stop>
      <stop offset="1" stopColor="var(--coin-accent)" stopOpacity="0"></stop>
      </linearGradient>
      </defs>
      <path d="M0,112 C38,98 62,74 96,78 C130,82 150,46 190,52 C226,57 250,24 288,20 C312,17 330,12 340,8 L340,140 L0,140 Z" fill="url(#coin-grad-hero)"></path>
      <path d="M0,112 C38,98 62,74 96,78 C130,82 150,46 190,52 C226,57 250,24 288,20 C312,17 330,12 340,8" fill="none" stroke="var(--coin-accent)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5"></path>
      </svg></div>
      <div className="coin-alloc">
      {[
        { name: "Text", count: categoryCounts.get("Text") ?? 0, width: 46 },
        { name: "Developer", count: categoryCounts.get("Developer") ?? 0, width: 28 },
        { name: "Images", count: categoryCounts.get("Images") ?? 0, width: 16 },
        { name: "Puzzles", count: categoryCounts.get("Puzzles") ?? 0, width: 10 },
      ].map((row) => (
      <div key={row.name} className="coin-alloc-row"><span className="coin-alloc-name">{row.name}</span><span className="coin-alloc-bar"><i style={{ width: `${row.width}%` }}></i></span><span className="coin-num coin-alloc-pct">{row.count}</span></div>
      ))}
      </div>
      </div>
      <div className="coin-card coin-card-dark coin-hero-mini">
      <div className="coin-mini-head">
      <span className="coin-card-label">Popular this week</span>
      <span className="coin-live"><i></i> Free to use</span>
      </div>
      {popular.map((tool) => (
      <div key={tool.name} className="coin-mini-row">
      <span aria-hidden="true" className={`coin-glyph coin-glyph-sm ${tool.tone}`}>{tool.glyph}</span>
      <span className="coin-mini-name"><strong>{tool.name}</strong><em>{tool.type}</em></span>
      <span className="coin-mini-spark"><svg aria-hidden="true" className="coin-spark" preserveAspectRatio="none" viewBox="0 0 100 32"><polyline fill="none" points="0,26 13,21 26,24 39,16 52,19 65,11 78,14 91,6 100,4" stroke="var(--coin-up)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5"></polyline></svg></span>
      <span className="coin-mini-price"><b className="coin-num">Free</b><em className="coin-flat coin-num">No sign-up</em></span>
      </div>
      ))}
      </div>
      </div>
      </div>
      </section>
      <div aria-hidden="true" className="coin-ticker">
      <div className="coin-ticker-track">
      {tickerCategories.map((category, index) => (
      <span key={`${category.name}-${index}`} className="coin-tick"><span className={`coin-glyph coin-glyph-xs ${toneCycle[index % toneCycle.length]}`}>{categoryGlyph[category.name]}</span><b>{category.name}</b> <span className="coin-num">{categoryCounts.get(category.name) ?? 0} tools</span> <em>Free</em></span>
      ))}
      </div>
      </div>
      <section className="coin-trust">
      <div className="coin-trust-stats">
      <div className="coin-stat"><span className="coin-num coin-stat-num">{tools.length}</span><em>Browser tools</em></div>
      <div className="coin-stat"><span className="coin-num coin-stat-num">{categories.length}</span><em>Categories</em></div>
      <div className="coin-stat"><span className="coin-num coin-stat-num">{plans.free.price === 0 ? "Free" : plans.free.priceLabel}</span><em>Everyday tools</em></div>
      <div className="coin-stat"><span className="coin-num coin-stat-num">0</span><em>Files uploaded</em></div>
      </div>
      </section>
      <section className="coin-market">
      <div className="coin-section-head">
      <div>
      <span className="coin-eyebrow">The toolbox</span>
      <h2>Explore the tools people use every day.</h2>
      </div>
      <p>Search by name or category. Free tools open right away. Pro tools unlock with a plan.</p>
      </div>
      <div className="coin-market-panel">
      <input className="coin-mkt-radio" defaultChecked id="tt-mkt-all" name="tt-mkt" type="radio"/>
      <input className="coin-mkt-radio" id="tt-mkt-free" name="tt-mkt" type="radio"/>
      <input className="coin-mkt-radio" id="tt-mkt-pro" name="tt-mkt" type="radio"/>
      <div className="coin-market-tabs">
      <label htmlFor="tt-mkt-all">All tools</label>
      <label htmlFor="tt-mkt-free">Free</label>
      <label htmlFor="tt-mkt-pro">Pro</label>
      </div>
      <div className="coin-market-list">
      <div className="coin-asset coin-asset-head">
      <span className="coin-asset-id">Tool</span>
      <span className="coin-asset-price">Category</span>
      <span className="coin-asset-change">Plan</span>
      <span className="coin-asset-spark">In browser</span>
      <span className="coin-asset-trade-h"></span>
      </div>
      {marketTools.map((tool) => (
      <div key={tool.slug} className={`coin-asset ${tool.plan === "Free" ? "tt-asset-free" : "tt-asset-pro"}`}>
      <div className="coin-asset-id">
      <span aria-hidden="true" className={`coin-glyph ${tool.tone}`}>{tool.glyph}</span>
      <span className="coin-asset-name"><strong>{tool.name}</strong><em>{tool.note}</em></span>
      </div>
      <span className="coin-asset-price coin-num">{tool.category}</span>
      <span className={`coin-asset-change ${tool.plan === "Free" ? "coin-up" : "coin-flat"} coin-num`}>{tool.plan}</span>
      <span className="coin-asset-spark">Yes</span>
      <a className="coin-btn coin-btn-soft coin-asset-trade" href={`/tools/${tool.slug}`}>Open</a>
      </div>
      ))}
      </div>
      </div>
      </section>
      <section className="coin-security">
      <div className="coin-security-copy">
      <span className="coin-eyebrow">Private by default</span>
      <h2>Your files never leave your device.</h2>
      <p>Most TryTools tools run fully in your browser. Images, text and data are processed on your computer. Nothing is uploaded, stored or shared.</p>
      <ul className="coin-check">
      <li>Images compressed on your device</li>
      <li>No uploads to a server</li>
      <li>Free tools need no account</li>
      <li>Your files are never kept</li>
      </ul>
      <a className="coin-btn coin-btn-soft" href="/blockwise/product">See how it works</a>
      </div>
      <div className="coin-security-art">
      <div className="coin-card coin-card-dark coin-vault">
      <div className="coin-vault-head">
      <span aria-hidden="true" className="coin-shield">
      <svg height="26" viewBox="0 0 24 28" width="22"><path d="M12 1 22 5v9c0 7-4.3 11-10 13C6.3 25 2 21 2 14V5z" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.6"></path><path d="M8 14l3 3 5-6" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"></path></svg>
      </span>
      <div>
      <span className="coin-card-label">Local processing</span>
      <strong className="coin-vault-title">Runs in your browser</strong>
      </div>
      </div>
      <div className="coin-vault-stat">
      <div><span className="coin-num coin-vault-num">100%</span><em>processed on your device</em></div>
      <div><span className="coin-num coin-vault-num">0</span><em>files uploaded</em></div>
      </div>
      <div className="coin-vault-rows">
      <div className="coin-vault-row"><span>Text and images</span><span className="coin-vault-on">Local</span></div>
      <div className="coin-vault-row"><span>Account for free tools</span><span className="coin-vault-on">Not needed</span></div>
      <div className="coin-vault-row"><span>Data kept</span><span className="coin-vault-on">None</span></div>
      </div>
      </div>
      </div>
      </section>
      <section className="coin-earn">
      <div className="coin-section-head coin-section-head-center">
      <span className="coin-eyebrow">Memberships</span>
      <h2>Free for everyday work. More when you need it.</h2>
      <p>Start with free tools. Add Pro for images, developer tools and the game studio. Add Premium for the AI studios.</p>
      </div>
      <div className="coin-earn-grid">
      <article className="coin-earn-card">
      <span aria-hidden="true" className="coin-glyph coin-g-eth">Aa</span>
      <h3>{plans.free.name}</h3>
      <div className="coin-apy coin-num">${plans.free.price}<em>/mo</em></div>
      <p>Text, developer, puzzle, card and board tools. Every free tool stays free.</p>
      <a className="coin-btn coin-btn-soft coin-earn-cta" href="/blockwise/pricing">Browse free tools</a>
      </article>
      <article className="coin-earn-card coin-earn-featured">
      <span aria-hidden="true" className="coin-glyph coin-g-sol">{"{}"}</span>
      <h3>{plans.pro.name}</h3>
      <div className="coin-apy coin-num">${plans.pro.price}<em>/mo</em></div>
      <p>Image tools, CSV, hashing, UUIDs and the Adventure Game Studio.</p>
      <a className="coin-btn coin-btn-primary coin-earn-cta" href="/blockwise/pricing">See Pro</a>
      </article>
      <article className="coin-earn-card">
      <span aria-hidden="true" className="coin-glyph coin-g-usdc">✦</span>
      <h3>{plans.premium.name}</h3>
      <div className="coin-apy coin-num">${plans.premium.price}<em>/mo</em></div>
      <p>The AI campaign studio, the book builder, API access and priority support.</p>
      <a className="coin-btn coin-btn-soft coin-earn-cta" href="/blockwise/pricing">See Premium</a>
      </article>
      </div>
      </section>
      <section className="coin-start">
      <div className="coin-start-copy">
      <span className="coin-eyebrow">Get started</span>
      <h2>Your first tool is one click away.</h2>
      <p>Open a tool, use it, then close the tab. Free tools need no account and no install.</p>
      <ol className="coin-steps">
      <li><span className="coin-step-n coin-num">1</span><div><strong>Pick a tool</strong><em>Search by name or category, or start with a popular tool.</em></div></li>
      <li><span className="coin-step-n coin-num">2</span><div><strong>Use it right away</strong><em>Free tools run in your browser. No upload and no sign-up.</em></div></li>
      <li><span className="coin-step-n coin-num">3</span><div><strong>Save what you like</strong><em>Create a free account to keep favourites and a dashboard.</em></div></li>
      </ol>
      <a className="coin-btn coin-btn-primary coin-btn-cta" href="/register">Create free account</a>
      </div>
      <div className="coin-start-art">
      <div className="coin-widget">
      <input className="coin-trade-radio" defaultChecked id="coin-trade-home-buy" name="coin-trade-home" type="radio"/>
      <input className="coin-trade-radio" id="coin-trade-home-sell" name="coin-trade-home" type="radio"/>
      <input className="coin-trade-radio" id="coin-trade-home-convert" name="coin-trade-home" type="radio"/>
      <div className="coin-widget-tabs">
      <label htmlFor="coin-trade-home-buy">Count</label>
      <label htmlFor="coin-trade-home-sell">Format</label>
      <label htmlFor="coin-trade-home-convert">Compress</label>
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
      <section className="coin-cta">
      <div className="coin-cta-inner">
      <h2>Every tool you need, one tab away.</h2>
      <p>Join the people who use TryTools for quick, private work in the browser.</p>
      <div className="coin-cta-actions">
      <a className="coin-btn coin-btn-primary coin-btn-cta" href="/register">Get started</a>
      <a className="coin-btn coin-btn-outline-dark" href="/tools">Browse the toolbox</a>
      </div>
      </div>
      </section>
      <CoinFooter />
    </main>
  );
}
