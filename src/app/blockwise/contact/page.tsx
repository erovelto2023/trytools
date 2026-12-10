import type { Metadata } from "next";
import CoinNav from "../CoinNav";
import CoinFooter from "../CoinFooter";
import ContactForm from "../ContactForm";

export const metadata: Metadata = { title: { absolute: "Contact · TryTools" } };

export default function ContactPage() {
  return (
    <main className="coin coin-contact">
      <CoinNav />

      <section className="coin-page-hero">
      <span className="coin-eyebrow">Contact</span>
      <h1>Talk to the TryTools team.</h1>
      <p>Need help with a tool, a plan or a bug? Send a message. A person reads every one and replies within one business day.</p>
      <div className="coin-hero-actions">
      <a className="coin-btn coin-btn-primary coin-btn-cta" href="/tools">Browse all tools</a>
      <a className="coin-btn coin-btn-soft" href="#contact-form">Send a message</a>
      </div>
      </section>
      <section className="coin-contact-grid">
      <ContactForm />
      <aside className="coin-contact-aside">
      <div className="coin-contact-card">
      <span aria-hidden="true" className="coin-feature-icon"><svg height="22" viewBox="0 0 24 24" width="22"><path d="M12 3l7 3v6c0 5-3 8-7 9-4-1-7-4-7-9V6z" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.7"></path><path d="M9 12l2 2 4-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"></path></svg></span>
      <strong>Tool support</strong>
      <span>Help with a tool, a result or your plan.</span>
      </div>
      <div className="coin-contact-card">
      <span aria-hidden="true" className="coin-feature-icon"><svg height="22" viewBox="0 0 24 24" width="22"><rect fill="none" height="16" rx="2" stroke="currentColor" strokeWidth="1.7" width="14" x="5" y="4"></rect><path d="M9 8h6M9 12h6M9 16h3" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7"></path></svg></span>
      <strong>Feature requests</strong>
      <span>Tell us what to build next. We read every request.</span>
      </div>
      <div className="coin-contact-card">
      <span aria-hidden="true" className="coin-feature-icon"><svg height="22" viewBox="0 0 24 24" width="22"><circle cx="12" cy="12" fill="none" r="9" stroke="currentColor" strokeWidth="1.7"></circle><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" fill="none" stroke="currentColor" strokeWidth="1.5"></path></svg></span>
      <strong>Help center</strong>
      <span>Plain answers to common questions about tools and plans.</span>
      </div>
      <div className="coin-contact-note">
      <span className="coin-card-label coin-card-label-light">Response time</span>
      <div className="coin-num coin-contact-note-num">&lt; 1 business day</div>
      <p>Every message reaches a person, not a bot.</p>
      </div>
      </aside>
      </section>
      <section className="coin-cta">
      <div className="coin-cta-inner">
      <h2>Ready when you are.</h2>
      <p>Open a free tool and try it. No account and no install.</p>
      <div className="coin-cta-actions">
      <a className="coin-btn coin-btn-primary coin-btn-cta" href="/tools">Browse all tools</a>
      </div>
      </div>
      </section>
      <CoinFooter />
    </main>
  );
}
