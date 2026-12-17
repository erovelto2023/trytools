import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { listSubscribers } from "@/lib/subscribers";

function cell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

/** Downloads the blog email list as a CSV file. */
export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const rows = await listSubscribers(5000);
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://trytools.cloud").replace(/\/$/, "");
  const lines = ["email,status,source,joined,unsubscribe_url"];
  for (const row of rows) {
    const unsubscribeUrl = row.token
      ? `${siteUrl}/blog/unsubscribe?token=${encodeURIComponent(row.token)}`
      : "";
    lines.push(
      [
        cell(row.email),
        cell(row.status),
        cell(row.source),
        cell(row.createdAt.slice(0, 10)),
        cell(unsubscribeUrl),
      ].join(",")
    );
  }

  return new NextResponse(`${lines.join("\n")}\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="trytools-subscribers-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
