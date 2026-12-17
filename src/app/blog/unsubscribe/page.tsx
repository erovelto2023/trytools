import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Check, MailX } from "lucide-react";
import { unsubscribeByToken } from "@/lib/subscribers";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Unsubscribe from blog emails",
  robots: { index: false, follow: false },
};

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token = "" } = await searchParams;
  const email = await unsubscribeByToken(token);

  return (
    <div className="mx-auto max-w-xl px-5 py-16 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-brand-50 text-brand-600">
          {email ? <Check className="h-5 w-5" /> : <MailX className="h-5 w-5" />}
        </span>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">
          {email ? "You are off the list" : "This link did not work"}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          {email
            ? `${email} will not get emails about new TryTools posts. You can join again at any time from the blog.`
            : "The unsubscribe link is incomplete or out of date. Use the link in the latest email, or contact us."}
        </p>
        <Link href="/blog" className="btn-secondary mt-6">
          <ArrowLeft className="h-4 w-4" /> Back to the blog
        </Link>
      </div>
    </div>
  );
}
