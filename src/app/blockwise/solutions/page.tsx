import type { Metadata } from "next";
import CoinNav from "../CoinNav";
import CoinFooter from "../CoinFooter";
import { categories, tools } from "@/lib/tools";

export const metadata: Metadata = { title: { absolute: "Solutions · TryTools" } };

export default function SolutionsPage() {
  return (
    <main className="coin coin-solutions">
      <CoinNav />

      <section className="coin-page-hero">
      <span className="coin-eyebrow">Solutions</span>
      <h1>Built for the way you work.</h1>
      <p>Students, freelancers, teachers and small teams use TryTools for quick jobs in the browser. Pick a tool, get the result, move on.</p>
      <div className="coin-hero-actions">
      <a className="coin-btn coin-btn-primary coin-btn-cta" href="/tools">Browse all tools</a>
      <a className="coin-btn coin-btn-soft" href="/blockwise/contact">Talk to us</a>
      </div>
      </section>
      <section className="coin-cards">
      <article className="coin-feature">
      <span aria-hidden="true" className="coin-feature-icon"><svg height="22" viewBox="0 0 24 24" width="22"><circle cx="9" cy="8" fill="none" r="3.2" stroke="currentColor" strokeWidth="1.7"></circle><path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 6.2a3 3 0 0 1 0 5.6M17.5 19a5.2 5.2 0 0 0-3-4.7" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7"></path></svg></span>
      <span className="coin-feature-eyebrow">Individuals</span>
      <h3>Quick jobs, done</h3>
      <p>Clean text, convert data and resize images without opening a desktop app.</p>
      </article>
      <article className="coin-feature">
      <span aria-hidden="true" className="coin-feature-icon"><svg height="22" viewBox="0 0 24 24" width="22"><path d="M3 9l9-5 9 5M5 9v9M9 9v9M15 9v9M19 9v9M3 20h18" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7"></path></svg></span>
      <span className="coin-feature-eyebrow">Small teams</span>
      <h3>One shared toolbox</h3>
      <p>Give the team the same simple tools for content, data and print work. Nothing to install or manage.</p>
      </article>
      <article className="coin-feature">
      <span aria-hidden="true" className="coin-feature-icon"><svg height="22" viewBox="0 0 24 24" width="22"><rect fill="none" height="16" rx="2" stroke="currentColor" strokeWidth="1.7" width="14" x="5" y="4"></rect><path d="M9 8h6M9 12h6M9 16h3" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7"></path></svg></span>
      <span className="coin-feature-eyebrow">Teachers and creators</span>
      <h3>Print and play</h3>
      <p>Build puzzles, cards and boards for lessons, parties and books. Print at home or export a PDF.</p>
      </article>
      </section>
      <section className="coin-showcase">
      <div className="coin-showcase-copy">
      <span className="coin-eyebrow">Private by design</span>
      <h2>A simple promise: your work stays yours.</h2>
      <p>Every tool that can run locally does. Files stay on your device, and free tools need no account.</p>
      <ul className="coin-check">
      <li>Processed in your browser</li>
      <li>No uploads to a server</li>
      <li>No account for free tools</li>
      <li>Clear plans and no hidden fees</li>
      </ul>
      <a className="coin-btn coin-btn-primary coin-btn-cta" href="/blockwise/product">See how it works</a>
      </div>
      <div className="coin-showcase-art">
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
      <section className="coin-trust coin-trust-band">
      <div className="coin-section-head coin-section-head-center">
      <span className="coin-eyebrow">Why people choose TryTools</span>
      <h2>Quick, private and useful.</h2>
      </div>
      <div className="coin-trust-stats">
      <div className="coin-stat"><span className="coin-num coin-stat-num">{tools.length}</span><em>Browser tools</em></div>
      <div className="coin-stat"><span className="coin-num coin-stat-num">{categories.length}</span><em>Categories</em></div>
      <div className="coin-stat"><span className="coin-num coin-stat-num">0</span><em>Files uploaded</em></div>
      <div className="coin-stat"><span className="coin-num coin-stat-num">3</span><em>Simple plans</em></div>
      </div>
      </section>
      <section className="coin-cta">
      <div className="coin-cta-inner">
      <h2>Find the right tool for your work.</h2>
      <p>Tell us what you need. We will point you to the right tool.</p>
      <div className="coin-cta-actions">
      <a className="coin-btn coin-btn-primary coin-btn-cta" href="/register">Get started</a>
      <a className="coin-btn coin-btn-outline-dark" href="/blockwise/contact">Contact us</a>
      </div>
      </div>
      </section>
      <CoinFooter />
    </main>
  );
}
