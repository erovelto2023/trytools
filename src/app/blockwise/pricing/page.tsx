import type { Metadata } from "next";
import CoinNav from "../CoinNav";
import CoinFooter from "../CoinFooter";
import { plans } from "@/lib/plans";

export const metadata: Metadata = { title: { absolute: "Pricing · TryTools" } };

export default function PricingPage() {
  return (
    <main className="coin coin-pricing">
      <CoinNav />

      <section className="coin-page-hero">
      <span className="coin-eyebrow">Pricing</span>
      <h1>Simple, transparent pricing.</h1>
      <p>Free covers everyday tools. Pro adds images, developer tools and the game studio. Premium adds the AI studios. Pay monthly and cancel anytime.</p>
      <div className="coin-hero-actions">
      <a className="coin-btn coin-btn-primary coin-btn-cta" href="/register">Create free account</a>
      <a className="coin-btn coin-btn-soft" href="/blockwise/contact">Contact us</a>
      </div>
      </section>
      <section className="coin-plans">
      <article className="coin-plan">
      <span className="coin-plan-eyebrow">{plans.free.name}</span>
      <div className="coin-price coin-num">${plans.free.price}<em>/mo</em></div>
      <p>Everything you need for everyday jobs.</p>
      <ul>
      <li>Every free text, developer and converter tool</li>
      <li>Puzzles, cards and boards with print-ready PDFs</li>
      <li>Files stay on your device</li>
      <li>Community support</li>
      </ul>
      <a className="coin-btn coin-btn-soft coin-plan-cta" href="/register">Get started free</a>
      </article>
      <article className="coin-plan coin-plan-featured">
      <span className="coin-plan-flag">Most popular</span>
      <span className="coin-plan-eyebrow coin-plan-eyebrow-on">{plans.pro.name}</span>
      <div className="coin-price coin-num">${plans.pro.price}<em>/mo</em></div>
      <p>The producer toolkit for bigger jobs.</p>
      <ul>
      <li>Everything in Free</li>
      <li>Image, hashing, UUID and CSV tools</li>
      <li>Adventure Game Studio with HTML export</li>
      <li>20 studio projects</li>
      <li>Email support</li>
      </ul>
      <a className="coin-btn coin-btn-primary coin-plan-cta" href="/register?plan=pro">Choose Pro</a>
      </article>
      <article className="coin-plan">
      <span className="coin-plan-eyebrow">{plans.premium.name}</span>
      <div className="coin-price coin-num">${plans.premium.price}<em>/mo</em></div>
      <p>The full studio for campaigns and books.</p>
      <ul>
      <li>Everything in Pro</li>
      <li>ClickCampaigns AI Studio</li>
      <li>KDP Book Studio and Book Builder</li>
      <li>Unlimited projects and briefs</li>
      <li>API access and priority support</li>
      </ul>
      <a className="coin-btn coin-btn-soft coin-plan-cta" href="/register?plan=premium">Choose Premium</a>
      </article>
      </section>
      <section className="coin-fees">
      <div className="coin-section-head">
      <div>
      <span className="coin-eyebrow">Plan details</span>
      <h2>Know exactly what each plan includes.</h2>
      </div>
      <p>No metered fees and no surprise charges. The plan you pick is the price you pay.</p>
      </div>
      <div className="coin-fee-table">
      <div className="coin-fee-row coin-fee-head">
      <span>Feature</span><span>Free</span><span>Pro</span><span>Premium</span>
      </div>
      <div className="coin-fee-row">
      <span>Free browser tools</span><span className="coin-num">Yes</span><span className="coin-num">Yes</span><span className="coin-num">Yes</span>
      </div>
      <div className="coin-fee-row">
      <span>Image and developer tools</span><span className="coin-num">—</span><span className="coin-num">Yes</span><span className="coin-num">Yes</span>
      </div>
      <div className="coin-fee-row">
      <span>Adventure Game Studio</span><span className="coin-num">—</span><span className="coin-num">Yes</span><span className="coin-num">Yes</span>
      </div>
      <div className="coin-fee-row">
      <span>AI campaign studio</span><span className="coin-num">—</span><span className="coin-num">—</span><span className="coin-num">Yes</span>
      </div>
      <div className="coin-fee-row">
      <span>Book builder</span><span className="coin-num">—</span><span className="coin-num">—</span><span className="coin-num">Yes</span>
      </div>
      <div className="coin-fee-row">
      <span>API access</span><span className="coin-num">—</span><span className="coin-num">—</span><span className="coin-num">Yes</span>
      </div>
      </div>
      </section>
      <section className="coin-promise">
      <p><strong>One simple price.</strong> Start free, upgrade when a paid tool helps your work, and cancel whenever you like.</p>
      </section>
      <section className="coin-cta">
      <div className="coin-cta-inner">
      <h2>Start free. Upgrade when it pays off.</h2>
      <p>Open a free tool now. Add a plan when you need more.</p>
      <div className="coin-cta-actions">
      <a className="coin-btn coin-btn-primary coin-btn-cta" href="/register">Get started</a>
      <a className="coin-btn coin-btn-outline-dark" href="/tools">Browse all tools</a>
      </div>
      </div>
      </section>
      <CoinFooter />
    </main>
  );
}
