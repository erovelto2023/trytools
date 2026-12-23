import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { isPlayCode } from "@/lib/play";
import PlayRoom from "@/components/play/PlayRoom";
import FloatingAd from "@/components/FloatingAd";
import { getFloatingAffiliates } from "@/lib/affiliates";

export const metadata: Metadata = {
  title: "Game room",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function PlayRoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code: raw } = await params;
  const code = String(raw ?? "").toLowerCase();
  if (!isPlayCode(code)) notFound();

  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/play/${code}`);
  const affiliates = await getFloatingAffiliates("games");

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-6">
      <Link
        href="/play"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Lobby
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Game room</h1>
          <p className="mt-1 text-xs text-slate-500">
            Moves are checked on the server. Share the link to invite someone, or play a private
            game against the computer.
          </p>
        </div>
      </div>

      <div className="mt-4">
        <PlayRoom code={code} />
      </div>

      <FloatingAd affiliates={affiliates} />
    </div>
  );
}
