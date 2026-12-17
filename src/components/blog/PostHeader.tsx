import Link from "next/link";
import { ArrowLeft, Eye, Lock, Megaphone } from "lucide-react";
import { lockLabel, normalizeTag, type PostLayout } from "@/lib/blog-query";
import { readingTime } from "@/lib/markdown";

export type PostHeaderPost = {
  title: string;
  excerpt: string;
  content: string;
  tags: string[];
  coverImage: string;
  author: string;
  membersOnly: boolean;
  minPlan?: string | null;
  sponsor?: string;
};

type PostHeaderProps = {
  post: PostHeaderPost;
  layout: PostLayout;
  date: string;
  updatedDate: string;
  views?: number;
  backHref?: string;
  backLabel?: string;
  tagsAsLinks?: boolean;
};

function BackLink({
  href,
  label,
  dark = false,
}: {
  href: string;
  label: string;
  dark?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`inline-flex items-center gap-1.5 text-[12px] font-medium ${
        dark ? "text-white/80 hover:text-white" : "text-slate-500 hover:text-brand-600"
      }`}
    >
      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> {label}
    </Link>
  );
}

function TagList({
  post,
  tagsAsLinks,
  dark = false,
}: {
  post: PostHeaderPost;
  tagsAsLinks: boolean;
  dark?: boolean;
}) {
  if (post.tags.length === 0 && !post.membersOnly) return null;

  const chip = dark
    ? "rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white ring-1 ring-white/20 ring-inset transition hover:bg-white/20"
    : "rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-brand-700 ring-1 ring-brand-100 ring-inset transition hover:bg-brand-50";

  return (
    <div className="flex flex-wrap gap-2">
      {post.membersOnly && (
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
            dark ? "bg-white text-slate-900" : "bg-slate-900 text-white"
          }`}
        >
          <Lock className="h-3 w-3" aria-hidden="true" /> {lockLabel(post)}
        </span>
      )}
      {post.tags.map((tag) =>
        tagsAsLinks ? (
          <Link key={tag} href={`/blog/tag/${normalizeTag(tag)}`} className={chip}>
            {tag}
          </Link>
        ) : (
          <span key={tag} className={chip}>
            {tag}
          </span>
        )
      )}
    </div>
  );
}

function Meta({
  post,
  date,
  updatedDate,
  views,
  dark = false,
  center = false,
}: {
  post: PostHeaderPost;
  date: string;
  updatedDate: string;
  views?: number;
  dark?: boolean;
  center?: boolean;
}) {
  return (
    <>
      <div
        className={`mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] ${
          center ? "justify-center" : ""
        } ${dark ? "text-slate-300" : "text-slate-500"}`}
      >
        <span className={`font-medium ${dark ? "text-white" : "text-slate-700"}`}>
          {post.author}
        </span>
        <span>{date}</span>
        <span>{readingTime(post.content)}</span>
        {typeof views === "number" && (
          <span className="flex items-center gap-1">
            <Eye className="h-3.5 w-3.5" aria-hidden="true" /> {views.toLocaleString()} views
          </span>
        )}
      </div>
      {updatedDate !== date && (
        <p
          className={`mt-2 text-[11px] text-slate-400 ${center ? "text-center" : ""}`}
        >
          Updated {updatedDate}
        </p>
      )}
    </>
  );
}

/** The post header and cover area. The design changes with the post layout. */
export default function PostHeader({
  post,
  layout,
  date,
  updatedDate,
  views,
  backHref = "/blog",
  backLabel = "All articles",
  tagsAsLinks = false,
}: PostHeaderProps) {
  if (layout === "feature") {
    return (
      <header className="relative overflow-hidden bg-slate-900">
        {post.coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.coverImage}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover opacity-55"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-linear-to-br from-slate-950 via-slate-900 to-indigo-900"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-linear-to-t from-slate-950 via-slate-950/65 to-slate-950/25"
        />
        <div className="relative mx-auto flex min-h-[420px] max-w-6xl flex-col px-5 pt-8 pb-12 sm:min-h-[520px] sm:px-6 sm:pt-10 sm:pb-16">
          <BackLink href={backHref} label={backLabel} dark />
          <div className="mt-auto max-w-3xl pt-16">
            <TagList post={post} tagsAsLinks={tagsAsLinks} dark />
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-[46px] sm:leading-[1.1]">
              {post.title}
            </h1>
            {post.excerpt && (
              <p className="mt-4 text-[17px] leading-8 text-slate-200">{post.excerpt}</p>
            )}
            <Meta post={post} date={date} updatedDate={updatedDate} views={views} dark />
          </div>
        </div>
      </header>
    );
  }

  if (layout === "guide") {
    return (
      <header className="bg-linear-to-b from-brand-50/80 via-white to-white">
        <div className="mx-auto max-w-6xl px-5 pt-10 pb-2 sm:px-6">
          <BackLink href={backHref} label={backLabel} />
          <div className="mt-5">
            <TagList post={post} tagsAsLinks={tagsAsLinks} />
          </div>
          <h1 className="mt-4 max-w-4xl text-3xl font-semibold tracking-tight text-slate-900 sm:text-[44px] sm:leading-[1.1]">
            {post.title}
          </h1>
          {post.excerpt && (
            <p className="mt-3 max-w-2xl text-[17px] leading-8 text-slate-600">{post.excerpt}</p>
          )}
          <Meta post={post} date={date} updatedDate={updatedDate} views={views} />
          {post.coverImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={post.coverImage}
              alt={post.title}
              className="mt-8 h-52 w-full rounded-3xl border border-slate-200 object-cover sm:h-80"
            />
          )}
        </div>
      </header>
    );
  }

  if (layout === "review") {
    return (
      <header className="border-b border-slate-100 bg-linear-to-br from-amber-50/80 via-white to-slate-50/70">
        <div className="mx-auto max-w-6xl px-5 py-10 sm:px-6">
          <BackLink href={backHref} label={backLabel} />
          <div
            className={`mt-5 grid items-center gap-8 ${
              post.coverImage ? "lg:grid-cols-[minmax(0,1fr)_360px]" : ""
            }`}
          >
            <div className="max-w-3xl">
              <TagList post={post} tagsAsLinks={tagsAsLinks} />
              <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900 sm:text-[42px] sm:leading-[1.12]">
                {post.title}
              </h1>
              {post.excerpt && (
                <p className="mt-3 text-[16px] leading-7 text-slate-600">{post.excerpt}</p>
              )}
              <Meta post={post} date={date} updatedDate={updatedDate} views={views} />
            </div>
            {post.coverImage && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={post.coverImage}
                alt={post.title}
                className="aspect-[4/3] w-full rounded-3xl border border-slate-200 bg-white object-cover shadow-xl shadow-slate-900/10"
              />
            )}
          </div>
        </div>
      </header>
    );
  }

  if (layout === "advertorial") {
    const sponsor = (post.sponsor ?? "").trim();
    return (
      <>
        <header className="border-b border-slate-200 bg-white">
          <div className="bg-slate-900">
            <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3 sm:px-6">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-white uppercase">
                <Megaphone className="h-3.5 w-3.5" aria-hidden="true" /> Advertorial
              </span>
              <span className="text-[11px] text-white/75">
                {sponsor
                  ? `Sponsored content from ${sponsor}`
                  : "Sponsored content from a TryTools partner"}
              </span>
            </div>
          </div>
          <div className="mx-auto max-w-5xl px-5 pt-8 pb-10 sm:px-6">
            <BackLink href={backHref} label={backLabel} />
            <div className="mx-auto mt-6 max-w-3xl text-center">
              <div className="flex justify-center">
                <TagList post={post} tagsAsLinks={tagsAsLinks} />
              </div>
              <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900 sm:text-[44px] sm:leading-[1.12]">
                {post.title}
              </h1>
              {post.excerpt && (
                <p className="mx-auto mt-4 max-w-2xl text-[17px] leading-8 text-slate-600">
                  {post.excerpt}
                </p>
              )}
              <Meta post={post} date={date} updatedDate={updatedDate} views={views} center />
            </div>
          </div>
        </header>
        {post.coverImage && (
          <div className="mx-auto max-w-5xl px-5 pt-8 sm:px-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={post.coverImage}
              alt={post.title}
              className="aspect-[16/7] w-full rounded-3xl border border-slate-200 object-cover"
            />
          </div>
        )}
      </>
    );
  }

  if (layout === "brief") {
    return (
      <header className="border-b border-slate-100 bg-white">
        <div className="mx-auto max-w-2xl px-5 py-8 sm:px-6">
          <BackLink href={backHref} label={backLabel} />
          <div className="mt-4">
            <TagList post={post} tagsAsLinks={tagsAsLinks} />
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 sm:text-[32px] sm:leading-tight">
            {post.title}
          </h1>
          {post.excerpt && (
            <p className="mt-2 text-[14px] leading-6 text-slate-500">{post.excerpt}</p>
          )}
          <Meta post={post} date={date} updatedDate={updatedDate} views={views} />
        </div>
      </header>
    );
  }

  return (
    <>
      <header className="border-b border-slate-100 bg-slate-50/60">
        <div className="mx-auto max-w-3xl px-5 py-10 sm:px-6">
          <BackLink href={backHref} label={backLabel} />
          <div className="mt-5">
            <TagList post={post} tagsAsLinks={tagsAsLinks} />
          </div>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900 sm:text-[40px] sm:leading-[1.15]">
            {post.title}
          </h1>
          {post.excerpt && (
            <p className="mt-3 text-[16px] leading-7 text-slate-600">{post.excerpt}</p>
          )}
          <Meta post={post} date={date} updatedDate={updatedDate} views={views} />
        </div>
      </header>
      {post.coverImage && (
        <div className="mx-auto max-w-3xl px-5 pt-8 sm:px-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={post.coverImage}
            alt={post.title}
            className="w-full rounded-2xl border border-slate-200 object-cover"
          />
        </div>
      )}
    </>
  );
}
