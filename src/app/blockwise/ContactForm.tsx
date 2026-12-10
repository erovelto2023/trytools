"use client";

import { useState } from "react";

export default function ContactForm() {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;

    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const body = {
      name: String(form.get("name") || ""),
      email: String(form.get("email") || ""),
      audience: String(form.get("audience") || ""),
      message: String(form.get("message") || ""),
      website: String(form.get("website") || "")
    };

    setStatus("sending");
    setMessage("");

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || "Could not send your message.");
      setStatus("sent");
      formElement.reset();
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Could not send your message.");
    }
  }

  if (status === "sent") {
    return (
      <div className="coin-contact-form" role="status">
        <div className="coin-contact-success">
          <span className="coin-success-mark" aria-hidden="true">✓</span>
          <h2>Message sent.</h2>
          <p>Thanks. We will reply within one business day.</p>
          <button type="button" className="coin-btn coin-btn-soft" onClick={() => setStatus("idle")}>
            Send another message
          </button>
        </div>
      </div>
    );
  }

  return (
    <form id="contact-form" className="coin-contact-form" onSubmit={submit}>
      <div className="coin-field">
        <label htmlFor="contact-name">Full name</label>
        <input id="contact-name" name="name" className="coin-input" autoComplete="name" maxLength={120} required />
      </div>
      <div className="coin-field">
        <label htmlFor="contact-email">Email</label>
        <input id="contact-email" name="email" type="email" className="coin-input" autoComplete="email" maxLength={200} required />
      </div>
      <div className="coin-field">
        <label htmlFor="contact-audience">I am a…</label>
        <select id="contact-audience" name="audience" className="coin-input coin-input-select" defaultValue="Individual">
          <option>Individual</option>
          <option>Small team</option>
          <option>Teacher or creator</option>
          <option>Business</option>
          <option>Press</option>
          <option>Other</option>
        </select>
      </div>
      <div className="coin-field">
        <label htmlFor="contact-message">How can we help?</label>
        <textarea id="contact-message" name="message" className="coin-input coin-input-area" maxLength={4000} required />
      </div>
      <div className="coin-honeypot" aria-hidden="true">
        <label htmlFor="contact-website">Website</label>
        <input id="contact-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {status === "error" && <p className="coin-form-error" role="alert">{message}</p>}
      <button type="submit" className="coin-btn coin-btn-primary coin-btn-cta coin-contact-submit" disabled={status === "sending"}>
        {status === "sending" ? "Sending…" : "Send message"}
      </button>
      <span className="coin-contact-fine">By submitting, you agree to our privacy policy. We never share your details.</span>
    </form>
  );
}
