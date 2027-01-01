import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  File as FileIcon,
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  Library,
  ListChecks,
  Lock,
  LogIn,
  Music,
  Newspaper,
  Package,
  Sparkles,
  Table2,
  Unlock,
  UserPlus,
  Video,
  Wrench,
} from "lucide-react";
import PostVideo from "@/components/blog/PostVideo";
import UnlockCountdown from "@/components/bizbox/UnlockCountdown";
import { getCurrentUser } from "@/lib/auth";
import { plans } from "@/lib/plans";
import { renderMarkdown, readingTime } from "@/lib/markdown";
import { easternDayStart } from "@/lib/daily-date";
import { boxToolLink, hubLinksFor } from "@/lib/bizbox/content";
import { getBizBoxSettings, getMergedBizBoxBySlug } from "@/lib/bizbox/db";
import {
  BIZBOX_LAST_DAY,
  canOpenBox,
  formatDayKey,
  getBaseBySlug,
  getBaseDay,
  isUnlocked,
  nextDay,
  prevDay,
  requiredPlanLabel,
  unlockDateFor,
} from "@/lib/bizbox/release";
import type { BizBoxFileView, MergedBizBox } from "@/lib/bizbox/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const settings = await getBizBoxSettings();
  const base = getBaseBySlug(slug, settings.calendar);
  if (!base) return { title: "Box not found" };
  const viewer = await getCurrentUser();
  const open = isUnlocked(base.day, settings) || viewer?.role === "admin";
  if (!open) {
    return {
      title: `Box ${base.day} opens ${formatDayKey(unlockDateFor(base.day, settings))} — Business in a Box`,
      robots: { index: false, follow: true },
    };
  }
  return {
    title: `${base.title} — Business in a Box`,
    description: `${base.title}: a complete business kit for ${base.whoPays}. 17-step guide, 100 blog titles, 100 video ideas, AI prompts and scripts. ${base.pricing}.`,
    alternates: { canonical: `/business-in-a-box/${base.slug}` },
  };
}

function formatBytes(size: number): string {
  if (!Number.isFinite(size) || size <= 0) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function fileIcon(kind: string) {
  if (kind === "video") return Film;
  if (kind === "image") return ImageIcon;
  if (kind === "audio") return Music;
  if (kind === "sheet") return Table2;
  if (kind === "pdf" || kind === "doc") return FileText;
  return FileIcon;
}

function FilesList({ files }: { files: BizBoxFileView[] }) {
  return (
    <ul className="mt-3 grid gap-2 sm:grid-cols-2">
      {files.map((file) => {
        const Icon = fileIcon(file.kind);
        return (
          <li key={file.id}>
            <a
              href={`/api/bizbox/files/${file.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-brand-200 hover:shadow-sm"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-semibold text-slate-900 group-hover:text-brand-700">
                  {file.name}
                </span>
                {file.description && (
                  <span className="mt-0.5 block text-[12px] leading-5 text-slate-500">{file.description}</span>
                )}
                <span className="mt-1 block text-[11px] text-slate-400">
                  {file.kind.toUpperCase()}
                  {formatBytes(file.size) ? ` · ${formatBytes(file.size)}` : ""}
                </span>
              </span>
              <Download className="mt-1 h-4 w-4 shrink-0 text-slate-400 group-hover:text-brand-600" aria-hidden="true" />
            </a>
          </li>
        );
      })}
    </ul>
  );
}

function InsideList({ box }: { box: MergedBizBox }) {
  const items = [
    { icon: BookOpen, label: "Step-by-step guide (Steps 1–13)", detail: "Concept, audience, keywords, 100 blog titles, 100 video ideas, giveaway, tool, product ladder and first 10 clients", on: box.playbook.trim().length > 0 },
    { icon: Video, label: "Training video lesson", detail: box.videoUrl.trim() ? "Video lesson with a recording script" : "15-minute lesson plan and 6-module map", on: true },
    { icon: ListChecks, label: "30-day launch plan (Step 14)", detail: "One clear task every day for Week 1 to Week 4", on: box.steps.trim().length > 0 },
    { icon: Newspaper, label: "PLR kit and 90-day growth (Steps 15–16)", detail: "Ebook outline, workbook, 4 articles, FAQ and the 90-day plan", on: box.articles.trim().length > 0 },
    { icon: Sparkles, label: "AI prompts, scripts and swipes (Step 17)", detail: "13 copy-paste prompts, DM and email scripts, proposal and 15 post ideas", on: box.scripts.trim().length > 0 },
    { icon: Library, label: "Files and documentation", detail: box.files.length > 0 ? `${box.files.length} ${box.files.length === 1 ? "file" : "files"} ready to download` : "PDFs, workbooks, videos and docs", on: box.files.length > 0 },
  ];
  return (
    <ul className="mt-4 grid gap-2 sm:grid-cols-2">
      {items.map((item) => (
        <li key={item.label} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-brand-600 ring-1 ring-slate-200 ring-inset">
            <item.icon className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-1.5 text-[13px] font-semibold text-slate-900">
              {item.label}
              {item.on ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
              ) : (
                <span className="text-[10px] font-medium tracking-wide text-slate-400 uppercase">coming soon</span>
              )}
            </span>
            <span className="mt-0.5 block text-[12px] leading-5 text-slate-500">{item.detail}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export default async function BusinessBoxPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [settings, viewer] = await Promise.all([getBizBoxSettings(), getCurrentUser()]);
  const base = getBaseBySlug(slug, settings.calendar);
  if (!base) notFound();
  const box = await getMergedBizBoxBySlug(slug, settings.calendar);
  if (!box) notFound();

  const now = new Date();
  const admin = viewer?.role === "admin";
  const viewerLike = viewer ? { signedIn: true, plan: viewer.plan, admin } : null;
  const canOpen = canOpenBox(viewerLike, settings);
  const unlocked = isUnlocked(base.day, settings, now);
  const unlockKey = unlockDateFor(base.day, settings);

  // A sealed box shows nothing but its day number and the unlock time.
  if (!unlocked && !admin) {
    const stamp = easternDayStart(unlockKey);
    const ms = Math.max(0, (stamp ?? now.getTime()) - now.getTime());
    return (
      <div className="mx-auto max-w-3xl px-5 py-12 sm:px-6">
        <Link
          href="/business-in-a-box"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> All boxes
        </Link>
        <div className="card mt-6 p-8 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-500">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="mt-4 text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
            Day {base.day} of {BIZBOX_LAST_DAY}
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            This box opens {formatDayKey(unlockKey)}
          </h1>
          <p className="mx-auto mt-2 max-w-md text-[13.5px] leading-6 text-slate-500">
            A new Business in a Box opens every day at midnight Eastern time. Come back then to open it.
          </p>
          <p className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-[13px] text-slate-600">
            <CalendarClock className="h-4 w-4 text-slate-400" aria-hidden="true" /> Opens in{" "}
            <strong className="font-semibold text-slate-800"><UnlockCountdown ms={ms} /></strong>
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link href="/business-in-a-box" className="btn-primary">
              See the calendar <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const videoFiles = box.files.filter((file) => file.kind === "video");
  const otherFiles = box.files.filter((file) => file.kind !== "video");
  const filesBySection: { section: string; files: BizBoxFileView[] }[] = [];
  for (const file of box.files) {
    const group = filesBySection.find((item) => item.section === file.section);
    if (group) group.files.push(file);
    else filesBySection.push({ section: file.section, files: [file] });
  }

  const prevNumber = prevDay(base.day);
  const nextNumber = nextDay(base.day);
  const prevBase = prevNumber ? getBaseDay(prevNumber, settings.calendar) : null;
  const nextBase = nextNumber ? getBaseDay(nextNumber, settings.calendar) : null;
  const prevOpen = Boolean(prevBase && (admin || isUnlocked(prevBase.day, settings, now)));
  const nextOpen = Boolean(nextBase && (admin || isUnlocked(nextBase.day, settings, now)));
  const hubLinks = hubLinksFor(base.reuse);
  const toolLink = boxToolLink(base);
  const hasPlaybook = box.playbook.trim().length > 0;
  const hasSteps = box.steps.trim().length > 0;
  const hasArticles = box.articles.trim().length > 0;
  const hasScripts = box.scripts.trim().length > 0;
  const hasVideoGuide = box.videoGuide.trim().length > 0;

  const sectionLinks = [
    { id: "video", label: "Training video", on: true },
    { id: "playbook", label: "Step-by-step guide", on: hasPlaybook },
    { id: "steps", label: "30-day plan", on: hasSteps },
    { id: "articles", label: "PLR kit & growth", on: hasArticles },
    { id: "templates", label: "Prompts & scripts", on: hasScripts },
    { id: "resources", label: "Files", on: box.files.length > 0 },
    { id: "tools", label: "Tool stack", on: true },
  ].filter((item) => item.on);

  return (
    <div className="mx-auto max-w-5xl px-5 py-8 sm:px-6">
      <nav className="flex flex-wrap items-center gap-1.5 text-[12px] text-slate-500">
        <Link href="/business-in-a-box" className="transition hover:text-slate-900">
          Business in a Box
        </Link>
        <ChevronRight className="h-3 w-3 text-slate-300" aria-hidden="true" />
        <span className="text-slate-700">Day {base.day}</span>
      </nav>

      <header className="mt-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-[10.5px] font-semibold tracking-wider text-brand-700 uppercase ring-1 ring-brand-200 ring-inset">
            <Package className="h-3 w-3" aria-hidden="true" /> Day {base.day} of {BIZBOX_LAST_DAY}
          </span>
          <span className="chip">{base.category ?? base.theme}</span>
          <span className="chip">
            <CalendarClock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            {formatDayKey(base.date)}
          </span>
          {unlocked ? (
            <span className="chip">
              <Unlock className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" /> Open now
            </span>
          ) : (
            <span className="chip">
              <Lock className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" /> Admin preview — opens{" "}
              {formatDayKey(unlockKey)}
            </span>
          )}
        </div>

        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          {box.title}
        </h1>
        <p className="mt-2 text-[14.5px] leading-7 text-slate-600">
          A complete business in a box for {box.whoPays}.
        </p>

        <div className="mt-5 grid gap-2.5 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
            <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">Who pays</p>
            <p className="mt-1 text-[13.5px] font-medium text-slate-800">{box.whoPays}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
            <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">How they charge</p>
            <p className="mt-1 text-[13.5px] font-medium text-slate-800">{box.pricing}</p>
            {box.retail && (
              <p className="mt-1 text-[11.5px] leading-5 text-slate-500">Suggested retail: {box.retail}</p>
            )}
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
            <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">Custom tool to build</p>
            <p className="mt-1 text-[13.5px] font-medium text-slate-800">{box.tool}</p>
          </div>
        </div>
      </header>

      {toolLink && (
        <Link
          href={toolLink.href}
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-5 py-4 transition hover:border-brand-300"
        >
          <span className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-brand-600 ring-1 ring-brand-200 ring-inset">
              <Wrench className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-[10px] font-semibold tracking-wider text-brand-700 uppercase">
                Free tool for this box
              </span>
              <span className="mt-0.5 block text-[14px] font-semibold text-slate-900">
                {toolLink.name}
              </span>
              <span className="mt-0.5 block text-[12px] leading-5 text-slate-600">
                {toolLink.href.includes("example=")
                  ? "Opens with the first example: side hustles for beginners."
                  : "Pick a business, see the startup cost, get a 7-day plan and your first client message."}
              </span>
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-[13px] font-semibold text-white">
            Open the tool <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </Link>
      )}

      {box.overview.trim() && (
        <section className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/60 p-5">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">The short version</p>
          <div
            className="article mt-2"
            dangerouslySetInnerHTML={{ __html: renderMarkdown(box.overview) }}
          />
        </section>
      )}

      {!canOpen ? (
        <>
          <section className="card mt-6 p-6 sm:p-7">
            <div className="flex items-center gap-2">
              <Library className="h-4 w-4 text-brand-500" aria-hidden="true" />
              <h2 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                What is inside this box
              </h2>
            </div>
            <InsideList box={box} />
          </section>

          <section className="card mt-4 overflow-hidden">
            <div className="bg-linear-to-br from-slate-900 to-slate-800 px-6 py-7 text-center sm:px-8">
              <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-white/10 text-white">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </span>
              {viewer ? (
                <>
                  <h2 className="mt-3 text-xl font-semibold tracking-tight text-white">
                    This box is for {requiredPlanLabel(settings)}
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-6 text-slate-300">
                    Your plan is {plans[viewer.plan].name}. Upgrade to open the full step-by-step
                    guide, the 30-day plan, the prompts, the scripts and every file.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <Link href="/pricing" className="btn-primary">
                      See plans and upgrade <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="mt-3 text-xl font-semibold tracking-tight text-white">
                    Members only
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-6 text-slate-300">
                    Sign in to open this box. Full boxes are for {requiredPlanLabel(settings)}.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <Link
                      href={`/login?next=${encodeURIComponent(`/business-in-a-box/${base.slug}`)}`}
                      className="btn-primary"
                    >
                      <LogIn className="h-4 w-4" aria-hidden="true" /> Sign in
                    </Link>
                    <Link
                      href={`/register?next=${encodeURIComponent(`/business-in-a-box/${base.slug}`)}`}
                      className="btn-secondary !border-white/20 !bg-white/10 !text-white hover:!bg-white/20"
                    >
                      <UserPlus className="h-4 w-4" aria-hidden="true" /> Create account
                    </Link>
                  </div>
                </>
              )}
            </div>
          </section>
        </>
      ) : (
        <>
          <nav
            aria-label="Box sections"
            className="no-scrollbar mt-6 flex gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs"
          >
            {sectionLinks.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="shrink-0 rounded-xl px-3 py-1.5 text-[12px] font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <section id="video" className="mt-8 scroll-mt-24">
            <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900">
              <Video className="h-4.5 w-4.5 text-brand-500" aria-hidden="true" /> Training video
            </h2>
            <p className="mt-1 text-[13px] text-slate-500">
              The lesson for this box. Watch it, then record your own version to sell or share.
            </p>
            {box.videoUrl.trim() ? (
              <div className="mt-3">
                <PostVideo url={box.videoUrl.trim()} title={box.title} />
              </div>
            ) : videoFiles.length > 0 ? (
              <div className="mt-3 space-y-3">
                {videoFiles.map((file) => (
                  <div key={file.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-black">
                    <video controls playsInline preload="metadata" className="aspect-video w-full" aria-label={`Video: ${file.name}`}>
                      <source src={`/api/bizbox/files/${file.id}`} />
                      Your browser cannot play this video.
                    </video>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-3 text-[13px] text-slate-500">
                No recorded video is uploaded yet. Use the lesson plan below to teach the lesson, or
                record your own 15-minute version.
              </p>
            )}
            {hasVideoGuide && (
              <details
                className="mt-3 rounded-2xl border border-slate-200 bg-white p-4"
                open={!box.videoUrl.trim() && videoFiles.length === 0}
              >
                <summary className="cursor-pointer text-[13px] font-semibold text-slate-800">
                  Lesson plan and recording script
                </summary>
                <div
                  className="article mt-2"
                  dangerouslySetInnerHTML={{ __html: renderMarkdown(box.videoGuide) }}
                />
              </details>
            )}
          </section>

          {hasPlaybook && (
            <section id="playbook" className="mt-10 scroll-mt-24">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900">
                    <BookOpen className="h-4.5 w-4.5 text-brand-500" aria-hidden="true" /> Step-by-step guide
                  </h2>
                  <p className="mt-1 text-[13px] text-slate-500">
                    The standard 17-step guide for this business. Steps 1–13. {readingTime(box.playbook)}.
                  </p>
                </div>
              </div>
              <div className="card mt-3 p-6 sm:p-8">
                <div className="article" dangerouslySetInnerHTML={{ __html: renderMarkdown(box.playbook) }} />
              </div>
            </section>
          )}

          {hasSteps && (
            <section id="steps" className="mt-10 scroll-mt-24">
              <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900">
                <ListChecks className="h-4.5 w-4.5 text-brand-500" aria-hidden="true" /> 30-day launch plan (Step 14)
              </h2>
              <p className="mt-1 text-[13px] text-slate-500">
                One task a day. Tick each day off and you will have a running business in a month.
              </p>
              <div className="card mt-3 p-6 sm:p-8">
                <div className="article" dangerouslySetInnerHTML={{ __html: renderMarkdown(box.steps) }} />
              </div>
            </section>
          )}

          {hasArticles && (
            <section id="articles" className="mt-10 scroll-mt-24">
              <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900">
                <Newspaper className="h-4.5 w-4.5 text-brand-500" aria-hidden="true" /> PLR kit and 90-day growth (Steps 15–16)
              </h2>
              <p className="mt-1 text-[13px] text-slate-500">
                What you can rebrand and resell, 4 ready articles, the FAQ and the 90-day plan.
              </p>
              <div className="card mt-3 p-6 sm:p-8">
                <div className="article" dangerouslySetInnerHTML={{ __html: renderMarkdown(box.articles) }} />
              </div>
            </section>
          )}

          {hasScripts && (
            <section id="templates" className="mt-10 scroll-mt-24">
              <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900">
                <Sparkles className="h-4.5 w-4.5 text-brand-500" aria-hidden="true" /> AI prompts, scripts and swipes (Step 17)
              </h2>
              <p className="mt-1 text-[13px] text-slate-500">
                Ready to copy, edit and send. The kit for this box: {box.kit}.
              </p>
              <div className="card mt-3 p-6 sm:p-8">
                <div className="article" dangerouslySetInnerHTML={{ __html: renderMarkdown(box.scripts) }} />
              </div>
            </section>
          )}

          {box.files.length > 0 && (
            <section id="resources" className="mt-10 scroll-mt-24">
              <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900">
                <Library className="h-4.5 w-4.5 text-brand-500" aria-hidden="true" /> Files and resources
              </h2>
              <p className="mt-1 text-[13px] text-slate-500">
                Everything in this box that you can download. Files open for members only.
              </p>
              <div className="mt-4 space-y-4">
                {filesBySection.map((group) => (
                  <div key={group.section} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                    <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                      {group.section}
                    </p>
                    <FilesList files={group.files} />
                  </div>
                ))}
              </div>
              {otherFiles.length > 0 && videoFiles.length > 0 && (
                <p className="mt-3 text-[11.5px] text-slate-400">
                  Videos also play in the Training video section at the top.
                </p>
              )}
            </section>
          )}

          <section id="tools" className="mt-10 scroll-mt-24">
            <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900">
              <Wrench className="h-4.5 w-4.5 text-brand-500" aria-hidden="true" /> Tool stack
            </h2>
            <p className="mt-1 text-[13px] text-slate-500">
              Use TryTools to build, plan and deliver this business. No new software to buy.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="card p-5">
                <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Custom tool for this box
                </p>
                <p className="mt-1 text-[14px] font-semibold text-slate-900">{box.tool}</p>
                <p className="mt-1.5 text-[12px] leading-5 text-slate-500">
                  {toolLink
                    ? "This tool is built and ready to use. Pick a business, see the startup cost and get a 7-day plan."
                    : "Build a simple version with the TryTools in the hubs below. Start with a free calculator or generator and add the rest as clients ask for it."}
                </p>
                <Link
                  href={toolLink ? toolLink.href : "/tools"}
                  className="mt-3 inline-flex items-center gap-1 text-[12.5px] font-semibold text-brand-600 hover:underline"
                >
                  {toolLink ? "Open the tool" : "Browse all tools"}{" "}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
              <div className="card p-5">
                <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Reuse from trytools.cloud
                </p>
                <p className="mt-1 text-[12.5px] leading-6 text-slate-600">{base.reuse}</p>
                {hubLinks.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {hubLinks.map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[12px] font-medium text-slate-700 transition hover:border-brand-200 hover:text-brand-700"
                      >
                        {link.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          <div className="mt-8 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-5 py-4 text-[13px] leading-6 text-emerald-900">
            <strong className="font-semibold">Use it as your own.</strong> This box is PLR-style
            content. Change the name, the look and the price, and use it for your own business,
            clients or products.
          </div>
        </>
      )}

      <nav className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6">
        {prevBase && prevOpen ? (
          <Link
            href={`/business-in-a-box/${prevBase.slug}`}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[13px] font-medium text-slate-700 transition hover:border-brand-200 hover:text-brand-700"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>
              <span className="block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">Previous box</span>
              {prevBase.title}
            </span>
          </Link>
        ) : (
          <span />
        )}
        {nextBase && nextOpen ? (
          <Link
            href={`/business-in-a-box/${nextBase.slug}`}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-right text-[13px] font-medium text-slate-700 transition hover:border-brand-200 hover:text-brand-700"
          >
            <span>
              <span className="block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">Next box</span>
              {nextBase.title}
            </span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        ) : nextBase ? (
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-[12.5px] text-slate-500">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Next box opens {formatDayKey(unlockDateFor(nextBase.day, settings))}
          </span>
        ) : null}
      </nav>

      <div className="mt-6">
        <Link
          href="/business-in-a-box"
          className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-brand-600 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> All 365 boxes
        </Link>
      </div>
    </div>
  );
}
