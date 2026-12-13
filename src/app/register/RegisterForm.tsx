"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, UserPlus } from "lucide-react";
import { ErrorNote } from "@/components/tools/ui";
import { plans, type PlanId } from "@/lib/plans";
import { REFERRAL_DAYS } from "@/lib/referrals";

export default function RegisterForm({
  plan = null,
  checkoutUrl = null,
  next = null,
  referralCode = "",
}: {
  plan?: PlanId | null;
  checkoutUrl?: string | null;
  next?: string | null;
  referralCode?: string;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const continuesToCheckout = Boolean(plan && checkoutUrl);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password,
          ...(referralCode ? { ref: referralCode } : {}),
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error ?? "Could not create your account.");
        setLoading(false);
        return;
      }

      if (continuesToCheckout && checkoutUrl) {
        window.location.assign(checkoutUrl);
        return;
      }

      router.push(next ?? (plan ? "/pricing" : "/dashboard"));
      router.refresh();
    } catch {
      setError("Network error. Check your connection and try again.");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <ErrorNote message={error} />}

      {referralCode && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-3">
          <p className="text-[10px] font-semibold tracking-wider text-emerald-700 uppercase">
            Invite
          </p>
          <p className="mt-0.5 text-[13px] font-semibold text-slate-900">A friend invited you</p>
          <p className="mt-1 text-[11px] leading-5 text-slate-600">
            Join with this link and you both get {REFERRAL_DAYS} days of Pro. No card needed.
          </p>
        </div>
      )}

      {plan && (
        <div className="rounded-xl border border-brand-200 bg-brand-50/60 px-3.5 py-3">
          <p className="text-[10px] font-semibold tracking-wider text-brand-700 uppercase">Selected plan</p>
          <p className="mt-0.5 text-[13px] font-semibold text-slate-900">
            {plans[plan].name} <span className="font-normal text-slate-500">· {plans[plan].priceLabel}</span>
          </p>
          <p className="mt-1 text-[11px] leading-5 text-slate-500">
            {continuesToCheckout
              ? "After you create the account you go straight to secure checkout. Nothing is charged before that."
              : "Create the account first and we will arrange checkout with you."}
          </p>
        </div>
      )}

      <div>
        <label className="label" htmlFor="name">
          Full name
        </label>
        <input
          id="name"
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="field"
          placeholder="Ada Lovelace"
          autoComplete="name"
        />
      </div>

      <div>
        <label className="label" htmlFor="register-email">
          Email
        </label>
        <input
          id="register-email"
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="field"
          placeholder="you@example.com"
          autoComplete="email"
        />
      </div>

      <div>
        <label className="label" htmlFor="register-password">
          Password
        </label>
        <input
          id="register-password"
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="field"
          placeholder="At least 8 characters"
          autoComplete="new-password"
        />
      </div>

      <button type="submit" disabled={loading} className="btn-primary w-full !py-3">
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : continuesToCheckout ? (
          <ArrowRight className="h-4 w-4" />
        ) : (
          <UserPlus className="h-4 w-4" />
        )}
        {loading ? "Creating account…" : continuesToCheckout ? "Create account & continue" : "Create free account"}
      </button>

      <p className="text-center text-[11px] leading-5 text-slate-400">
        {plan
          ? `You can cancel ${plans[plan].name} whenever you like. Your free tools keep working either way.`
          : "No credit card, no trial. Free tools stay free."}
      </p>
    </form>
  );
}
