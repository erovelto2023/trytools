import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { EngagementResponse, Post, PostHelpful } from "@/lib/models";
import { sanitizeEngagements } from "@/lib/engagement";
import type { EngagementAnswer, EngagementQuestion } from "@/lib/engagement";

type ResponseRow = {
  engagementId?: string;
  voter?: string;
  answers?: unknown;
  createdAt?: Date;
};

function cell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function answerText(question: EngagementQuestion | undefined, value: unknown): string {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) {
    return value
      .map((item) =>
        typeof item === "number" && question ? question.options[item] ?? String(item) : String(item)
      )
      .join("; ");
  }
  if (typeof value === "number" && question && question.type === "single") {
    return question.options[value] ?? String(value);
  }
  return String(value);
}

function voterType(voter: unknown): string {
  return typeof voter === "string" && voter.startsWith("user:") ? "member" : "guest";
}

/** Downloads every poll, survey, quiz and helpful answer for one post as a CSV file. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;

  try {
    await dbConnect();
    const doc = await Post.findById(id).lean();
    if (!doc) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }

    const slug = doc.slug;
    const engagements = sanitizeEngagements(doc.engagements);
    const byId = new Map(engagements.map((engagement) => [engagement.id, engagement]));

    const responses = (await EngagementResponse.find({ postSlug: slug })
      .select("engagementId voter answers createdAt")
      .sort({ createdAt: 1 })
      .limit(10000)
      .lean()) as unknown as ResponseRow[];
    const helpfulVotes = await PostHelpful.find({ slug })
      .select("voter helpful createdAt")
      .sort({ createdAt: 1 })
      .lean();

    const lines = ["engagement,kind,submitted_at,voter_type,question,answer"];

    for (const response of responses) {
      const engagement = byId.get(response.engagementId ?? "");
      const answers: EngagementAnswer[] = Array.isArray(response.answers)
        ? (response.answers as EngagementAnswer[])
        : [];
      const submittedAt = response.createdAt ? new Date(response.createdAt).toISOString() : "";
      const kind = engagement?.kind ?? "poll";
      const title = engagement?.title ?? response.engagementId ?? "";

      if (answers.length === 0) {
        lines.push(
          [cell(title), cell(kind), cell(submittedAt), cell(voterType(response.voter)), cell(""), cell("")].join(
            ","
          )
        );
        continue;
      }

      for (const answer of answers) {
        const question = engagement?.questions.find((item) => item.id === answer.questionId);
        lines.push(
          [
            cell(title),
            cell(kind),
            cell(submittedAt),
            cell(voterType(response.voter)),
            cell(question?.prompt ?? answer.questionId),
            cell(answerText(question, answer.value)),
          ].join(",")
        );
      }
    }

    for (const vote of helpfulVotes) {
      lines.push(
        [
          cell("__helpful__"),
          cell("helpful"),
          cell(vote.createdAt ? new Date(vote.createdAt).toISOString() : ""),
          cell(voterType(vote.voter)),
          cell("Was this helpful?"),
          cell(vote.helpful ? "yes" : "no"),
        ].join(",")
      );
    }

    return new NextResponse(`${lines.join("\n")}\n`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${slug}-results.csv"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[admin/posts results export]", error);
    return NextResponse.json({ error: "Could not export results." }, { status: 500 });
  }
}
