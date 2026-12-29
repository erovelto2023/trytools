import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { categories, allTools } from "@/lib/tools";
import { slugify } from "@/lib/markdown";

export type ImportRow = {
  slug: string;
  name: string;
  description: string;
  about: string;
  category: string;
  icon: string;
  keywords: string[];
  popular?: boolean;
};

type ImportError = { line: number; message: string };

const CATEGORY_BY_LOWER = new Map(categories.map((item) => [item.name.toLowerCase(), item.name]));
const EXISTING_SLUGS = new Set(allTools.map((tool) => tool.slug));
const REQUIRED_COLUMNS = ["name", "description", "about", "category", "icon", "keywords"];

/** Reads a CSV table. Handles quoted fields, commas inside quotes and doubled quotes. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }

  row.push(field);
  rows.push(row);

  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ""));
}

function parseJsonRows(text: string): { line: number; value: Record<string, unknown> }[] {
  let data: unknown;

  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("The JSON does not parse. Check for a missing comma or bracket.");
  }

  const list = Array.isArray(data)
    ? data
    : data && typeof data === "object" && Array.isArray((data as { tools?: unknown }).tools)
      ? ((data as { tools: unknown[] }).tools)
      : null;

  if (!list) {
    throw new Error("Send a JSON array of tools, or an object with a tools array.");
  }

  return list.map((value, index) => ({
    line: index + 1,
    value: value && typeof value === "object" ? (value as Record<string, unknown>) : {},
  }));
}

function parseCsvRows(text: string): { line: number; value: Record<string, unknown> }[] {
  const table = parseCsv(text);
  if (table.length === 0) throw new Error("The CSV is empty.");

  const header = table[0].map((cell) => cell.trim().toLowerCase());
  const missing = REQUIRED_COLUMNS.filter((column) => !header.includes(column));
  if (missing.length > 0) {
    throw new Error(`The header row is missing: ${missing.join(", ")}.`);
  }

  return table.slice(1).map((cells, index) => {
    const value: Record<string, unknown> = {};
    header.forEach((column, columnIndex) => {
      if (column) value[column] = cells[columnIndex] ?? "";
    });
    return { line: index + 2, value };
  });
}

function textOf(value: unknown): string {
  return typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : "";
}

function keywordsOf(value: unknown): string[] {
  const list = Array.isArray(value)
    ? value.map((item) => textOf(item))
    : textOf(value).split(",").map((item) => item.trim());

  return list.filter(Boolean);
}

function popularOf(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  const text = textOf(value).toLowerCase();
  return text === "true" || text === "yes" || text === "1";
}

export async function POST(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = (await request.json().catch(() => null)) as
      | { format?: unknown; text?: unknown }
      | null;

    if (!body) {
      return NextResponse.json({ error: "Send a JSON body with format and text." }, { status: 400 });
    }

    const format = body.format === "csv" ? "csv" : body.format === "json" ? "json" : null;
    if (!format) {
      return NextResponse.json({ error: "Format must be json or csv." }, { status: 400 });
    }

    const text = typeof body.text === "string" ? body.text : "";
    if (!text.trim()) {
      return NextResponse.json({ error: "Paste some rows first." }, { status: 400 });
    }

    let parsed: { line: number; value: Record<string, unknown> }[];
    try {
      parsed = format === "json" ? parseJsonRows(text) : parseCsvRows(text);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Could not read the rows." },
        { status: 400 }
      );
    }

    if (parsed.length === 0) {
      return NextResponse.json({ error: "No rows found. Paste at least one tool." }, { status: 400 });
    }

    const rows: ImportRow[] = [];
    const errors: ImportError[] = [];
    const duplicates: string[] = [];
    const seen = new Set<string>();

    for (const { line, value } of parsed) {
      const problems: string[] = [];

      const name = textOf(value.name);
      const description = textOf(value.description);
      const about = textOf(value.about);
      const icon = textOf(value.icon);
      const categoryInput = textOf(value.category);
      const category = CATEGORY_BY_LOWER.get(categoryInput.toLowerCase());
      const keywords = keywordsOf(value.keywords);

      if (!name) problems.push("name is required");
      if (!description) problems.push("description is required");
      if (!about) problems.push("about is required");
      if (!icon) problems.push("icon is required");
      if (!categoryInput) {
        problems.push("category is required");
      } else if (!category) {
        problems.push(`category “${categoryInput}” is not one of: ${categories.map((item) => item.name).join(", ")}`);
      }
      if (keywords.length === 0) problems.push("keywords needs at least one word");

      const slug = slugify(textOf(value.slug) || name);
      if (!slug) {
        problems.push("slug is empty — add a name or a slug");
      } else if (EXISTING_SLUGS.has(slug)) {
        duplicates.push(slug);
        problems.push(`slug “${slug}” already exists in the catalog`);
      } else if (seen.has(slug)) {
        duplicates.push(slug);
        problems.push(`slug “${slug}” appears more than once in this import`);
      }

      if (problems.length > 0) {
        errors.push({ line, message: problems.join("; ") });
        continue;
      }

      seen.add(slug);
      const row: ImportRow = {
        slug,
        name,
        description,
        about,
        category: category as string,
        icon,
        keywords,
      };
      if (popularOf(value.popular)) row.popular = true;
      rows.push(row);
    }

    return NextResponse.json({ rows, errors, duplicates: [...new Set(duplicates)] });
  } catch (error) {
    console.error("[admin/tools/import POST]", error);
    return NextResponse.json({ error: "Could not check the rows. Try again." }, { status: 500 });
  }
}
