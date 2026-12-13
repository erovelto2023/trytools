import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import RegisterForm from "./RegisterForm";
import { getCurrentUser } from "@/lib/auth";
import { checkoutUrl, isPlanId, plans, type PlanId } from "@/lib/plans";
import { normalizeReferralCode } from "@/lib/referrals";
import { inviteExists } from "@/lib/referrals-db";

export const metadata: Metadata = { title: "Create your account" };
export const dynamic = "force-dynamic";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; next?: string; ref?: string }>;
}) {
  const { plan: planParam, next, ref: refParam } = await searchParams;
  const plan: PlanId | null = isPlanId(planParam) && planParam !== "free" ? planParam : null;
  const destination = next?.startsWith("/") ? next : null;

  const user = await getCurrentUser();
  if (user) redirect(destination ?? (plan ? "/pricing" : "/dashboard"));

  const ref = normalizeReferralCode(refParam);
  const invited = ref ? await inviteExists(ref) : false;

  const url = plan ? checkoutUrl(plan) : null;
  const signInHref = `/login?next=${encodeURIComponent(destination ?? (plan ? "/pricing" : "/dashboard"))}`;

  return (
    <AuthShell
      title={plan ? `Create your account, then get ${plans[plan].name}` : "Create your free account"}
      subtitle={
        plan
          ? `${plans[plan].priceLabel}. Sign up with the email you want the membership on, then finish secure checkout.`
          : "A dashboard, saved favourites and the tools you use most."
      }
      footer={
        <>
          Already have an account?{" "}
          <Link href={signInHref} className="font-semibold text-brand-600 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <RegisterForm
        plan={plan}
        checkoutUrl={url}
        next={destination}
        referralCode={invited ? ref : ""}
      />
    </AuthShell>
  );
}
