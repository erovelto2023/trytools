"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Globe, Loader2 } from "lucide-react";
import { ProfileShareLinks } from "./ProfileShareCard";

/** The card that turns the account into a public page at /u/<handle>. */
export default function PublicProfileCard({
  handle,
  name,
  shareText,
  publicProfile,
  anonymousBoards,
  siteUrl,
}: {
  handle: string;
  name: string;
  shareText: string;
  publicProfile: boolean;
  anonymousBoards: boolean;
  siteUrl: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(handle);
  const [published, setPublished] = useState(publicProfile);
  const [saved, setSaved] = useState(handle);
  const [anonymous, setAnonymous] = useState(anonymousBoards);
  const [savingAnon, setSavingAnon] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const profileUrl = saved ? `${siteUrl.replace(/\/$/, "")}/u/${saved}` : "";

  async function save() {
    if (saving) return;
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/account/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle: value.trim(), publicProfile: published }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        handle?: string;
        publicProfile?: boolean;
        error?: string;
      };

      if (!response.ok || !data.handle) {
        throw new Error(data.error || "Could not save your public profile.");
      }

      setValue(data.handle);
      setSaved(data.handle);
      setPublished(Boolean(data.publicProfile));
      setNotice(
        data.publicProfile ? "Your public profile is live." : "Your public profile is private."
      );
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your public profile.");
    } finally {
      setSaving(false);
    }
  }

  async function saveAnonymous(next: boolean) {
    if (savingAnon) return;

    const before = anonymous;
    setAnonymous(next);
    setSavingAnon(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/account/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ anonymousBoards: next }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        anonymousBoards?: boolean;
        error?: string;
      };

      if (!response.ok) throw new Error(data.error || "Could not save this choice.");

      setAnonymous(Boolean(data.anonymousBoards));
      setNotice(
        data.anonymousBoards
          ? "The daily boards will show Anonymous."
          : "The daily boards show a short name."
      );
      router.refresh();
    } catch (cause) {
      setAnonymous(before);
      setError(cause instanceof Error ? cause.message : "Could not save this choice.");
    } finally {
      setSavingAnon(false);
    }
  }

  return (
    <section id="public-profile" className="card scroll-mt-24 p-6 sm:p-8">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
          <Globe className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">Public profile</h2>
          <p className="mt-1 max-w-xl text-xs leading-5 text-slate-500">
            Share one page with your badges, your streak and your best card times. Your email,
            phone and billing details never show there. The daily boards show a short name, such
            as Alex B., even when this profile is private. You can ask for “Anonymous” instead.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
        <label className="block">
          <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Your address
          </span>
          <span className="mt-1.5 flex items-stretch overflow-hidden rounded-lg border border-slate-200 bg-white">
            <span className="truncate border-r border-slate-200 bg-slate-50 px-2.5 py-2 text-[12px] text-slate-400">
              {siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}/u/
            </span>
            <input
              value={value}
              onChange={(event) => setValue(event.target.value.toLowerCase())}
              maxLength={30}
              placeholder="your-name"
              spellCheck={false}
              className="min-w-0 flex-1 px-2.5 py-2 text-[13px] text-slate-800 outline-none"
            />
          </span>
          <span className="mt-1 block text-[11px] text-slate-400">
            3 to 30 letters, numbers, dashes or underscores. Leave it empty and we will make one.
          </span>
        </label>

        <button
          type="button"
          onClick={() => setPublished(!published)}
          aria-pressed={published}
          className={`flex h-10 items-center gap-2 rounded-lg border px-3 text-xs font-semibold ${
            published
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-slate-200 bg-white text-slate-500"
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-2.5 w-2.5 rounded-full ${published ? "bg-emerald-500" : "bg-slate-300"}`}
          />
          {published ? "Public" : "Private"}
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => void save()} disabled={saving} className="btn-primary">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          {saving ? "Saving…" : "Save public profile"}
        </button>

        {published && saved && (
          <Link href={`/u/${saved}`} className="btn-secondary">
            View your profile
          </Link>
        )}
      </div>

      {published && saved && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs font-semibold text-slate-800">Share your record</p>
          <p className="mt-1 text-[11px] leading-4 text-slate-500">
            This link opens your public profile with your streak, badges, tools used and game
            results. Your email, phone and billing details never show there.
          </p>
          <div className="mt-2.5">
            <ProfileShareLinks
              url={profileUrl}
              title={`${name} on TryTools`}
              text={shareText}
            />
          </div>
        </div>
      )}

      <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-800">
              Show me as “Anonymous” on the daily boards
            </p>
            <p className="mt-1 text-[11px] leading-4 text-slate-500">
              Your result still counts and your rank still shows. Every board shows
              “Anonymous” instead of your name. This covers rounds you finished before the
              choice, and it works whether this profile is public or private.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={anonymous}
            aria-label="Show me as Anonymous on the daily boards"
            onClick={() => void saveAnonymous(!anonymous)}
            disabled={savingAnon}
            className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition ${
              anonymous ? "bg-brand-600" : "bg-slate-300"
            } ${savingAnon ? "opacity-60" : ""}`}
          >
            <span
              aria-hidden="true"
              className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition ${
                anonymous ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      </div>

      {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
      {!error && notice && <p className="mt-2 text-xs text-emerald-700">{notice}</p>}
    </section>
  );
}
