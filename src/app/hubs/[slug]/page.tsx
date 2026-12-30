import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Layers } from "lucide-react";
import { ToolIcon } from "@/components/ToolIcon";
import { HUBS, getHub } from "@/lib/hubs";
import { getTool } from "@/lib/tools";

export function generateStaticParams() {
  return HUBS.filter((hub) => !hub.custom).map((hub) => ({ slug: hub.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const hub = getHub(slug);
  if (!hub || hub.custom) return { title: "Hub not found" };
  return {
    title: `${hub.name} — free online tools`,
    description: hub.description,
    alternates: { canonical: `/hubs/${hub.slug}` },
  };
}

export default async function HubPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const hub = getHub(slug);
  if (!hub || hub.custom) notFound();

  const items = hub.slugs
    .map((item) => getTool(item))
    .filter((tool): tool is NonNullable<typeof tool> => Boolean(tool));
  const otherHubs = HUBS.filter((other) => other.slug !== hub.slug);

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
      <Link href="/hubs" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-brand-600">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> All hubs
      </Link>

      <div className="mt-6 max-w-3xl">
        <span
          className={`grid h-12 w-12 place-items-center rounded-2xl bg-linear-to-br ${hub.gradient} text-white shadow-sm shadow-slate-900/10`}
        >
          <ToolIcon name={hub.icon} className="h-6 w-6" />
        </span>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">{hub.name}</h1>
        <p className="mt-2 text-[15px] leading-7 text-slate-600">{hub.description}</p>
        <p className="mt-3 text-sm text-slate-500">
          {items.length} free {items.length === 1 ? "tool" : "tools"} · no sign-in needed
        </p>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((tool) => (
          <Link
            key={tool.slug}
            href={`/tools/${tool.slug}`}
            className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-900/5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white">
                <ToolIcon name={tool.icon} className="h-5 w-5" />
              </span>
              {tool.status === "new" ? (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-emerald-700 uppercase ring-1 ring-emerald-200 ring-inset">
                  New
                </span>
              ) : null}
            </div>
            <h2 className="mt-3.5 text-[15px] font-semibold text-slate-900">{tool.name}</h2>
            <p className="mt-1.5 flex-1 text-[13px] leading-6 text-slate-500">{tool.description}</p>
            <span className="mt-4 inline-flex items-center gap-1 text-[12px] font-semibold text-brand-600">
              Open tool <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </Link>
        ))}
      </div>

      <section aria-labelledby="more-hubs" className="mt-14">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-brand-600 uppercase">
          <Layers className="h-3.5 w-3.5" aria-hidden="true" /> More hubs
        </p>
        <h2 id="more-hubs" className="mt-2 text-xl font-semibold tracking-tight text-slate-900">
          Keep exploring
        </h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {otherHubs.map((other) => (
            <Link
              key={other.slug}
              href={other.href}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[12.5px] font-medium text-slate-700 transition hover:border-brand-300 hover:text-brand-700"
            >
              {other.name}
              <span className="text-[11px] text-slate-400">{other.slugs.length}</span>
            </Link>
          ))}
        </div>
      </section>

      <p className="mt-10 text-[12px] leading-5 text-slate-500">
        Looking for something else?{" "}
        <Link href="/hubs" className="font-semibold text-brand-600 hover:underline">
          See all hubs
        </Link>{" "}
        or{" "}
        <Link href="/tools" className="font-semibold text-brand-600 hover:underline">
          browse all tools A–Z
        </Link>
        .
      </p>
    </div>
  );
}
