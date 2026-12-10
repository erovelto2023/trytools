import Link from "next/link";
import { ArrowRight, Check, Lock } from "lucide-react";
import { planBadgeClass, plans, type PlanId } from "@/lib/plans";

export default function PlanGate({
  requiredPlan,
  currentPlan,
  signedIn,
}: {
  requiredPlan: PlanId;
  currentPlan: PlanId;
  signedIn: boolean;
}) {
  const required = plans[requiredPlan];
  const current = plans[currentPlan];
  const premium = requiredPlan === "premium";

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-7 shadow-xs sm:p-10">
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-56 ${
          premium
            ? "bg-linear-to-b from-violet-50 via-violet-50/50 to-transparent"
            : "bg-linear-to-b from-brand-50 via-brand-50/50 to-transparent"
        }`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-16 -right-12 h-48 w-48 rounded-full blur-3xl ${
          premium ? "bg-violet-200/40" : "bg-brand-200/40"
        }`}
      />

      <div className="relative mx-auto max-w-md text-center">
        <span
          className={`mx-auto grid h-14 w-14 place-items-center rounded-2xl text-white shadow-lg shadow-slate-900/10 ${
            premium
              ? "bg-linear-to-br from-violet-500 to-purple-600"
              : "bg-linear-to-br from-brand-500 to-indigo-600"
          }`}
        >
          <Lock className="h-6 w-6" />
        </span>

        <span
          className={`mt-5 inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-wider uppercase ring-1 ring-inset ${planBadgeClass(requiredPlan)}`}
        >
          {required.name} tool
        </span>

        <h2 className="mt-3 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
          This one comes with {required.name}
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-[13.5px] leading-6 text-slate-600">
          {required.blurb} You are on the {current.name} plan, so this tool is locked for now.
        </p>

        <ul className="mx-auto mt-6 grid max-w-sm gap-2 text-left">
          {required.highlights.slice(0, 3).map((highlight) => (
            <li
              key={highlight}
              className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-[12.5px] leading-5 text-slate-600"
            >
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
              {highlight}
            </li>
          ))}
        </ul>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
          <Link href="/pricing" className="btn-primary">
            See {required.name} plans <ArrowRight className="h-4 w-4" />
          </Link>
          {!signedIn && (
            <Link href="/login" className="btn-secondary">
              Sign in
            </Link>
          )}
        </div>

        <p className="mt-5 text-[11px] leading-5 text-slate-400">
          Payments are handled by ScalePay (Stripe or PayPal) and GrooveSell. Your plan starts
          automatically after checkout.
        </p>
      </div>
    </div>
  );
}
