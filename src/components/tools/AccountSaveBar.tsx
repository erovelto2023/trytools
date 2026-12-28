"use client";

import Link from "next/link";
import { ArrowRight, Check, Cloud, Loader2, Lock } from "lucide-react";
import type { AccountSaveStatus } from "@/lib/use-account-save";

/**
 * Shown above every data tool, before the tool can save anything. A guest is
 * told that an account is needed and that nothing entered now is stored.
 */
export function AccountSaveBar({
  slug,
  toolName,
  status,
  error,
}: {
  slug: string;
  toolName: string;
  status: AccountSaveStatus;
  error: string;
}) {
  if (status === "guest") {
    return (
      <div className="mb-4 flex flex-wrap items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-700">
          <Lock className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] font-semibold text-amber-900">Sign in to save</p>
          <p className="mt-0.5 text-[12px] leading-5 text-amber-800">
            {toolName} keeps plans and notes in your account. You can try it now, but nothing you enter
            is saved until you sign in.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/register?next=${encodeURIComponent(`/tools/${slug}`)}`} className="btn-primary !px-3 !py-2 text-[12px]">
            Create free account
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link href={`/login?next=${encodeURIComponent(`/tools/${slug}`)}`} className="btn-secondary !px-3 !py-2 text-[12px]">
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  if (status === "loading") {
    return (
      <div className="mb-4 flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-[12px] text-slate-500">
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        Checking your account…
      </div>
    );
  }

  if (status === "error") {
    return (
      <div role="alert" className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-[12px] leading-5 text-rose-800">
        <strong className="font-semibold">Not saved to your account.</strong>{" "}
        {error || "Check your connection and try again."}
      </div>
    );
  }

  return (
    <div className="mb-4 flex flex-wrap items-center gap-1.5 text-[11.5px] text-slate-500" aria-live="polite">
      {status === "saving" ? (
        <>
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          Saving to your account…
        </>
      ) : (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          <Cloud className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          Saved to your account
        </>
      )}
    </div>
  );
}

/**
 * Shown when the saved copy could not be loaded. Editing stays off so a blank
 * page can never replace the data already in the account.
 */
export function AccountLoadError({
  toolName,
  error,
  onRetry,
}: {
  toolName: string;
  error: string;
  onRetry: () => void;
}) {
  return (
    <div className="card p-8 text-center" role="alert">
      <p className="text-sm font-semibold text-slate-900">
        Could not load your saved {toolName} data.
      </p>
      <p className="mx-auto mt-2 max-w-md text-[12.5px] leading-5 text-slate-500">
        {error} Your saved copy is safe. Editing stays off until it loads, so a blank page cannot replace it.
      </p>
      <button type="button" onClick={onRetry} className="btn-primary mt-4">
        Try again
      </button>
    </div>
  );
}
