import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Download,
  ListChecks,
  MessageSquare,
  Star,
} from "lucide-react";
import { safeDb } from "@/lib/mongodb";
import { EngagementResponse, Post } from "@/lib/models";
import { serializePost } from "@/lib/serialize";
import { getHelpfulCounts } from "@/lib/helpful";
import {
  ENGAGEMENT_LABELS,
  summarizeResponses,
  type EngagementAnswer,
  type EngagementKind,
  type EngagementResults,
  type PostEngagement,
  type QuestionResult,
  type StoredResponse,
} from "@/lib/engagement";

export const dynamic = "force-dynamic";

export const metadata = { title: "Post results" };

type ResponseRow = {
  engagementId?: string;
  answers?: unknown;
  voter?: string;
  createdAt?: Date;
};

const KIND_ICONS: Record<EngagementKind, typeof Star> = {
  poll: BarChart3,
  rating: Star,
  survey: ListChecks,
  quiz: CheckCircle2,
};

function storedResponses(rows: ResponseRow[]): StoredResponse[] {
  return rows.map((row) => ({
    answers: Array.isArray(row.answers) ? (row.answers as EngagementAnswer[]) : [],
  }));
}

function textAnswers(rows: ResponseRow[], questionId: string) {
  const out: { text: string; when: string }[] = [];
  for (const row of rows) {
    const answers = Array.isArray(row.answers) ? (row.answers as EngagementAnswer[]) : [];
    const hit = answers.find((answer) => answer.questionId === questionId);
    if (hit && typeof hit.value === "string" && hit.value.trim()) {
      out.push({
        text: hit.value.trim(),
        when: row.createdAt
          ? new Date(row.createdAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })
          : "",
      });
    }
    if (out.length >= 50) break;
  }
  return out;
}

function ResultBars({
  labels,
  counts,
  total,
}: {
  labels: string[];
  counts: number[];
  total: number;
}) {
  return (
    <ul className="mt-2 space-y-2">
      {labels.map((label, index) => {
        const count = counts[index] ?? 0;
        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
        return (
          <li key={`${label}-${index}`}>
            <div className="flex items-center justify-between gap-3 text-[12.5px]">
              <span className="text-slate-700">{label}</span>
              <span className="shrink-0 text-slate-500">
                {count} · {pct}%
              </span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function QuestionView({
  engagement,
  question,
  result,
  rows,
}: {
  engagement: PostEngagement;
  question: PostEngagement["questions"][number];
  result: QuestionResult | undefined;
  rows: ResponseRow[];
}) {
  if (!result) return null;

  if (question.type === "text") {
    const answers = textAnswers(rows, question.id);
    return (
      <div>
        <p className="text-[13px] font-medium text-slate-800">{question.prompt}</p>
        <p className="mt-1 text-[12px] text-slate-500">
          {answers.length === 1 ? "1 written answer" : `${answers.length} written answers`}
          {answers.length === 50 ? " (latest 50 shown)" : ""}
        </p>
        {answers.length > 0 && (
          <ul className="mt-2 space-y-2">
            {answers.map((answer, index) => (
              <li
                key={index}
                className="rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5"
              >
                <p className="text-[12.5px] leading-6 whitespace-pre-wrap text-slate-700">
                  {answer.text}
                </p>
                {answer.when && <p className="mt-1 text-[10.5px] text-slate-400">{answer.when}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  if (question.type === "scale") {
    const counts = result.counts ?? [0, 0, 0, 0, 0];
    return (
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-[13px] font-medium text-slate-800">{question.prompt}</p>
          {typeof result.average === "number" && (
            <p className="text-[12px] font-semibold text-brand-700">
              Average {result.average} / 5
            </p>
          )}
        </div>
        <ResultBars
          labels={["5", "4", "3", "2", "1"]}
          counts={[counts[4] ?? 0, counts[3] ?? 0, counts[2] ?? 0, counts[1] ?? 0, counts[0] ?? 0]}
          total={result.answered}
        />
        {(question.minLabel || question.maxLabel) && (
          <div className="mt-1 flex justify-between text-[10.5px] text-slate-400">
            <span>1 · {question.minLabel || "Low"}</span>
            <span>5 · {question.maxLabel || "High"}</span>
          </div>
        )}
      </div>
    );
  }

  const counts = result.counts ?? question.options.map(() => 0);
  return (
    <div>
      <p className="text-[13px] font-medium text-slate-800">
        {question.prompt}
        {engagement.kind === "survey" && question.type === "multiple" && (
          <span className="ml-2 text-[11px] font-normal text-slate-400">Several answers allowed</span>
        )}
      </p>
      <ResultBars labels={question.options} counts={counts} total={result.answered} />
    </div>
  );
}

export default async function AdminPostResultsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const data = await safeDb(async () => {
    const doc = await Post.findById(id).lean();
    if (!doc) return null;
    const post = serializePost(doc);
    const rows = await EngagementResponse.find({ postSlug: post.slug })
      .select("engagementId answers voter createdAt")
      .sort({ createdAt: -1 })
      .limit(5000)
      .lean();
    return { post, rows: rows as unknown as ResponseRow[] };
  }, null);

  if (!data) notFound();
  const { post, rows } = data;
  const helpful = await getHelpfulCounts(post.slug);

  const byEngagement = new Map<string, ResponseRow[]>();
  for (const row of rows) {
    const key = row.engagementId ?? "";
    const list = byEngagement.get(key) ?? [];
    list.push(row);
    byEngagement.set(key, list);
  }

  const summaries: {
    engagement: PostEngagement;
    rows: ResponseRow[];
    results: EngagementResults;
  }[] = post.engagements.map((engagement) => {
    const own = byEngagement.get(engagement.id) ?? [];
    return {
      engagement,
      rows: own,
      results: summarizeResponses(engagement, storedResponses(own)),
    };
  });

  const totalAnswers = rows.length;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-4">
        <Link
          href={`/admin/blog/${post.id}`}
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-500 hover:text-brand-600"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Edit post
        </Link>
        <Link
          href="/admin/blog"
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-500 hover:text-brand-600"
        >
          All blog posts
        </Link>
      </div>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
            Polls, surveys and quiz results
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            {post.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Answers from readers on <span className="text-slate-700">/blog/{post.slug}</span>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/admin/comments?post=${post.slug}`} className="btn-secondary">
            <MessageSquare className="h-4 w-4" aria-hidden="true" /> Comments
          </Link>
          <a
            href={`/api/admin/posts/${post.id}/results/export`}
            className="btn-primary"
            download
          >
            <Download className="h-4 w-4" aria-hidden="true" /> Download CSV
          </a>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <div className="card p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Total answers
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{totalAnswers}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Said it helped
          </p>
          <p className="mt-1 text-2xl font-semibold text-emerald-700">{helpful.yes}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Said it did not help
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-700">{helpful.no}</p>
        </div>
      </div>
      <p className="mt-2 text-[11px] leading-5 text-slate-400">
        Each reader answers each item once. The CSV has every answer, one row per question. Member
        and guest answers are counted apart, but no names or email addresses are in the file.
      </p>

      {summaries.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-14 text-center">
          <h2 className="text-base font-semibold text-slate-900">No polls or surveys yet</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-slate-500">
            Open the editor and add a poll, rating, survey or quiz below the post text.
          </p>
          <Link href={`/admin/blog/${post.id}`} className="btn-primary mt-5">
            Open the editor
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          {summaries.map(({ engagement, rows: ownRows, results }) => {
            const Icon = KIND_ICONS[engagement.kind];
            return (
              <section
                key={engagement.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 bg-slate-50/60 px-4 py-3.5 sm:px-5">
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-[10.5px] font-semibold tracking-wider text-brand-700 uppercase ring-1 ring-brand-100 ring-inset">
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      {ENGAGEMENT_LABELS[engagement.kind]}
                    </span>
                    <h2 className="mt-2 text-base font-semibold tracking-tight text-slate-900">
                      {engagement.title}
                    </h2>
                    {engagement.intro && (
                      <p className="mt-0.5 text-[12px] leading-5 text-slate-500">
                        {engagement.intro}
                      </p>
                    )}
                  </div>
                  <p className="shrink-0 text-[12px] text-slate-500">
                    <span className="font-semibold text-slate-900">{results.total}</span>{" "}
                    {results.total === 1 ? "answer" : "answers"}
                  </p>
                </div>

                <div className="space-y-5 px-4 py-4 sm:px-5">
                  {results.total === 0 ? (
                    <p className="text-[13px] text-slate-500">
                      No answers yet. The questions show on the live post for readers.
                    </p>
                  ) : (
                    <>
                      {engagement.kind === "quiz" && typeof results.averageScore === "number" && (
                        <p className="rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-2.5 text-[12.5px] font-medium text-brand-700">
                          Average score: {results.averageScore} out of {engagement.questions.length}
                        </p>
                      )}
                      {engagement.questions.map((question) => (
                        <QuestionView
                          key={question.id}
                          engagement={engagement}
                          question={question}
                          result={results.questions.find(
                            (item) => item.questionId === question.id
                          )}
                          rows={ownRows}
                        />
                      ))}
                    </>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
