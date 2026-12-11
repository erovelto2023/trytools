import Link from "next/link";
import { AlertTriangle, KeyRound } from "lucide-react";

/** Shown when the YouTube key is missing or the daily quota is used up. */
export default function Notice({
  title,
  message,
  setup = false,
}: {
  title: string;
  message: string;
  setup?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 text-amber-600">
          {setup ? (
            <KeyRound className="h-5 w-5" aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          )}
        </span>
        <div>
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          <p className="mt-1 text-sm text-slate-600">{message}</p>

          {setup && (
            <>
              <ol className="mt-3 list-decimal space-y-1 pl-4 text-sm text-slate-600">
                <li>Open Google Cloud Console and create a project.</li>
                <li>Enable “YouTube Data API v3”.</li>
                <li>Create an API key under Credentials.</li>
                <li>
                  Add{" "}
                  <code className="rounded bg-white px-1 text-[12px]">YOUTUBE_API_KEY</code> to{" "}
                  <code className="rounded bg-white px-1 text-[12px]">.env.local</code> and restart
                  the dev server.
                </li>
              </ol>
              <a
                href="https://console.cloud.google.com/apis/library/youtube.googleapis.com"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary mt-4"
              >
                Open Google Cloud
              </a>
            </>
          )}

          <p className="mt-3 text-sm">
            <Link href="/tools" className="font-medium text-brand-600 hover:underline">
              Browse the tool library
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
