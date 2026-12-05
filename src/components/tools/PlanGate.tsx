import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import { plans, type PlanId } from "@/lib/plans";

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

  return (
    <div className="card relative overflow-hidden p-8 text-center sm:p-10">
      <div className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-brand-100/60 blur-3xl" />

      <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-900 text-white">
        <Lock className="h-5 w-5" />
      </span>

      <p className="mt-4 text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
        {required.name} tool
      </p>
      <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-slate-900">
        This one comes with {required.name}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-[13px] leading-6 text-slate-500">
        {required.blurb} You are on the {plans[currentPlan].name} plan, so this tool is locked for now.
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <Link href="/pricing" className="btn-primary">
          See plans <ArrowRight className="h-4 w-4" />
        </Link>
        {!signedIn && (
          <Link href="/login" className="btn-secondary">
            Sign in
          </Link>
        )}
      </div>

      <p className="mt-4 text-[11px] text-slate-400">
        Payments are handled by ScalePay (Stripe / PayPal) and GrooveSell.
      </p>
    </div>
  );
}
