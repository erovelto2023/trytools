import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { User } from "@/lib/models";

export const dynamic = "force-dynamic";

/** Addresses that would clash with a page of the site. */
const RESERVED = new Set([
  "admin",
  "api",
  "u",
  "profile",
  "dashboard",
  "pricing",
  "blog",
  "login",
  "tools",
  "daily",
  "share",
  "rsvp",
  "settings",
  "new",
  "register",
]);

const HANDLE = /^[a-z0-9][a-z0-9_-]{2,29}$/;
const BAD_HANDLE =
  "Use 3 to 30 letters, numbers, dashes or underscores. Start with a letter or number.";

function cleanHandle(raw: unknown): string | null {
  const text = String(raw ?? "").trim().toLowerCase();
  if (!text) return "";
  if (!HANDLE.test(text)) return null;
  if (RESERVED.has(text)) return null;
  return text;
}

/** A starting address from the display name, before a number is added. */
function handleBase(name: string): string {
  const base = name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
  return base && HANDLE.test(base) ? base : "player";
}

async function freeHandle(base: string, userId: string): Promise<string> {
  for (let copy = 1; copy <= 20; copy += 1) {
    const candidate = copy === 1 ? base : `${base.slice(0, 26)}-${copy}`;
    if (RESERVED.has(candidate)) continue;
    const taken = await User.findOne({ handle: candidate, _id: { $ne: userId } })
      .select("_id")
      .lean();
    if (!taken) return candidate;
  }
  return `${base.slice(0, 22)}-${Date.now().toString(36).slice(-4)}`;
}

/**
 * Sets the public address and the publish switch. A handle saved on its own
 * stays private, because the switch is set from the same request.
 */
export async function POST(request: Request) {
  const session = await getCurrentUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) {
    return NextResponse.json({ error: "Send the profile settings." }, { status: 400 });
  }

  const hasPublish = typeof body.publicProfile === "boolean";
  const hasHandle = body.handle !== undefined;
  const hasAnonymous = typeof body.anonymousBoards === "boolean";
  if (!hasPublish && !hasHandle && !hasAnonymous) {
    return NextResponse.json({ error: "Send the profile settings." }, { status: 400 });
  }

  const publish = body.publicProfile === true;
  const wanted = hasHandle ? cleanHandle(body.handle) : "";
  if (wanted === null) {
    return NextResponse.json({ error: BAD_HANDLE }, { status: 400 });
  }
  try {
    await dbConnect();

    const record = await User.findById(session.id)
      .select("name handle publicProfile anonymousBoards")
      .lean();
    if (!record) return NextResponse.json({ error: "Account not found." }, { status: 404 });

    let handle = record.handle ?? "";

    if (hasHandle || hasPublish) {
      if (wanted) {
        if (wanted !== handle) {
          const taken = await User.findOne({ handle: wanted, _id: { $ne: session.id } })
            .select("_id")
            .lean();
          if (taken) {
            return NextResponse.json({ error: "That address is taken." }, { status: 409 });
          }
          handle = wanted;
        }
      } else if (!handle && hasPublish) {
        handle = await freeHandle(handleBase(record.name), session.id);
      }
    }

    const anonymous = hasAnonymous
      ? body.anonymousBoards === true
      : Boolean(record.anonymousBoards);

    /* Only the settings in this request change; the others keep their value. */
    const update: Record<string, unknown> = {};
    if (hasHandle || hasPublish) update.handle = handle;
    if (hasPublish) update.publicProfile = publish;
    if (hasAnonymous) update.anonymousBoards = anonymous;
    await User.updateOne({ _id: session.id }, { $set: update });

    return NextResponse.json({
      handle,
      publicProfile: hasPublish ? publish : Boolean(record.publicProfile),
      anonymousBoards: anonymous,
    });
  } catch (cause) {
    const code = (cause as { code?: number } | null)?.code;
    if (code === 11000) {
      return NextResponse.json({ error: "That address is taken." }, { status: 409 });
    }
    console.error("[publish] update failed", cause);
    return NextResponse.json({ error: "Could not save your profile." }, { status: 500 });
  }
}
