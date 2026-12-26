import type { ReactNode } from "react";
import { Check, Lock, Zap } from "lucide-react";
import Logo from "./Logo";

export default function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl items-center gap-12 px-5 py-10 sm:px-6 lg:grid-cols-[1.05fr_0.95fr]">
      <div className="tt-auth-panel relative hidden overflow-hidden rounded-3xl bg-slate-900 p-10 lg:block">
        <div className="pointer-events-none absolute -top-24 -right-16 h-80 w-80 rounded-full bg-brand-500/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -left-16 h-72 w-72 rounded-full bg-violet-500/25 blur-3xl" />

        <div className="relative">
          <Logo tone="light" />

          <h2 className="mt-14 max-w-sm text-[32px] leading-tight font-semibold tracking-tight text-white">
            One dashboard for every little job.
          </h2>
          <p className="tt-auth-muted mt-3 max-w-sm text-sm leading-6">
            Save the tools you reach for, pick up where you left off and keep everything in one
            place.
          </p>

          <ul className="mt-8 space-y-3 text-[13px] text-slate-200">
            {[
              { icon: Zap, text: "22 browser tools, no installs" },
              { icon: Lock, text: "Files never leave your device" },
              { icon: Check, text: "Free account, no card required" },
            ].map((item) => (
              <li key={item.text} className="flex items-center gap-2.5">
                <span className="grid h-6 w-6 place-items-center rounded-lg bg-white/10">
                  <item.icon className="h-3.5 w-3.5" />
                </span>
                {item.text}
              </li>
            ))}
          </ul>

          <div className="mt-12 rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="tt-auth-muted text-[12px] leading-6">
              “I replaced four bookmarked tool sites with TryTools. Everything is just… there.”
            </p>
            <p className="tt-auth-muted mt-2 text-[11px]">— Early user feedback</p>
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-sm">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
        <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
        <div className="mt-7">{children}</div>
        <div className="mt-6 text-center text-[13px] text-slate-500">{footer}</div>
      </div>
    </div>
  );
}
