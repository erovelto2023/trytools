import { NextResponse } from "next/server";
import { getCurrentUser, isValidEmail } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { ReelSignalProject, ReelSignalSave, User, UserApiKey } from "@/lib/models";

const clean = (value: unknown, max: number) => String(value ?? "").trim().slice(0, max);

/** Accepts a small image data URL or an https address. */
function safeAvatar(value: string): boolean {
  if (!value) return true;
  if (value.length > 280000) return false;
  return (
    /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(value) ||
    /^https:\/\/[^\s]+$/.test(value)
  );
}

/** Accepts an empty value or a web address, and adds https:// when it is missing. */
function normalizeWebsite(value: string): string | null {
  if (!value) return "";
  const text = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(text);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString().slice(0, 200);
  } catch {
    return null;
  }
}

export async function PATCH(request: Request) {
  const session = await getCurrentUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send the profile fields." }, { status: 400 });

  const name = clean(body.name, 80);
  const email = clean(body.email, 160).toLowerCase();
  const bio = clean(body.bio, 500);
  const location = clean(body.location, 80);
  const company = clean(body.company, 80);
  const phone = clean(body.phone, 40);
  const avatar = String(body.avatar ?? "").replace(/\s+/g, "");

  if (name.length < 2) return NextResponse.json({ error: "Add your name." }, { status: 400 });
  if (!isValidEmail(email)) {
    return NextResponse.json({ error: "That email address is not valid." }, { status: 400 });
  }
  if (!safeAvatar(avatar)) {
    return NextResponse.json(
      { error: "That photo is too large or not an image. Use a JPG, PNG or WebP file." },
      { status: 400 }
    );
  }

  const website = normalizeWebsite(clean(body.website, 200));
  if (website === null) {
    return NextResponse.json({ error: "That website address is not valid." }, { status: 400 });
  }

  try {
    await dbConnect();

    const taken = await User.findOne({ email, _id: { $ne: session.id } })
      .select("_id")
      .lean();
    if (taken) {
      return NextResponse.json(
        { error: "Another account already uses that email address." },
        { status: 409 }
      );
    }

    const before = await User.findById(session.id).select("email").lean();

    await User.updateOne(
      { _id: session.id },
      { $set: { name, email, avatar, bio, location, website, company, phone } }
    );

    /* Saved keys and research are stored by email, so they move with the account. */
    if (before && before.email !== email) {
      const old = before.email;
      const moves = [
        UserApiKey.updateMany({ userEmail: old }, { $set: { userEmail: email } }),
        ReelSignalSave.updateMany({ userEmail: old }, { $set: { userEmail: email } }),
        ReelSignalProject.updateMany({ userEmail: old }, { $set: { userEmail: email } }),
      ];
      /* A duplicate saved item can stop one move; the email change still stands. */
      await Promise.allSettled(moves);
    }

    return NextResponse.json({
      profile: { name, email, avatar, bio, location, website, company, phone },
    });
  } catch (cause) {
    console.error("[profile] update failed", cause);
    return NextResponse.json({ error: "Could not save your profile." }, { status: 500 });
  }
}
