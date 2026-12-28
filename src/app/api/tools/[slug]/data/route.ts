import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { ToolSave } from "@/lib/models";
import { MAX_TOOL_SAVE_BYTES, isAccountToolSlug } from "@/lib/account-tools";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string }> };

const unauthorized = () =>
  NextResponse.json({ error: "Sign in to load or save this tool's data." }, { status: 401 });

export async function GET(_request: Request, { params }: Params) {
  const { slug } = await params;
  if (!isAccountToolSlug(slug)) {
    return NextResponse.json({ error: "Unknown tool." }, { status: 404 });
  }

  const user = await getCurrentUser();
  if (!user) return unauthorized();

  try {
    await dbConnect();
    const doc = await ToolSave.findOne({ userId: user.id, slug }).select("data updatedAt").lean();
    return NextResponse.json({
      data: doc?.data ?? null,
      updatedAt: doc?.updatedAt ?? null,
      /* Lets local-first clients tell this user's copy from another account's copy. */
      userId: user.id,
    });
  } catch (error) {
    console.error("[tool-save GET]", error);
    return NextResponse.json({ error: "Could not load your saved data." }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: Params) {
  const { slug } = await params;
  if (!isAccountToolSlug(slug)) {
    return NextResponse.json({ error: "Unknown tool." }, { status: 404 });
  }

  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const body = (await request.json().catch(() => null)) as { data?: unknown } | null;
  if (!body || body.data === undefined || body.data === null) {
    return NextResponse.json({ error: "Send the data to save." }, { status: 400 });
  }
  if (typeof body.data !== "object") {
    return NextResponse.json({ error: "The saved data must be an object or a list." }, { status: 400 });
  }

  let size = 0;
  try {
    size = JSON.stringify(body.data).length;
  } catch {
    return NextResponse.json({ error: "The saved data could not be read." }, { status: 400 });
  }
  if (size > MAX_TOOL_SAVE_BYTES) {
    return NextResponse.json(
      { error: "This is too large to save. Remove some entries or shorten long notes." },
      { status: 413 }
    );
  }

  try {
    await dbConnect();
    const doc = await ToolSave.findOneAndUpdate(
      { userId: user.id, slug },
      { $set: { data: body.data } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    )
      .select("updatedAt")
      .lean();

    return NextResponse.json({ saved: true, updatedAt: doc?.updatedAt ?? new Date().toISOString() });
  } catch (error) {
    console.error("[tool-save PUT]", error);
    return NextResponse.json(
      { error: "Could not save to your account. Your latest change is still open in this tab." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const { slug } = await params;
  if (!isAccountToolSlug(slug)) {
    return NextResponse.json({ error: "Unknown tool." }, { status: 404 });
  }

  const user = await getCurrentUser();
  if (!user) return unauthorized();

  try {
    await dbConnect();
    await ToolSave.deleteOne({ userId: user.id, slug });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("[tool-save DELETE]", error);
    return NextResponse.json({ error: "Could not delete the saved data." }, { status: 500 });
  }
}
