import { NextResponse } from "next/server";
import { hashPassword, isValidEmail, requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { User } from "@/lib/models";
import { isPlanId } from "@/lib/plans";

export async function POST(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const role = body.role === "admin" ? "admin" : "user";
    const plan = isPlanId(body.plan) ? body.plan : "free";

    if (name.length < 2) {
      return NextResponse.json({ error: "Please enter a name." }, { status: 400 });
    }
    if (!isValidEmail(email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json(
        { error: "The temporary password must be at least 8 characters." },
        { status: 400 }
      );
    }

    await dbConnect();

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const user = await User.create({
      name,
      email,
      passwordHash: await hashPassword(password),
      role,
      plan,
      planStatus: "active",
      planSource: "manual",
      favorites: [],
    });

    return NextResponse.json(
      {
        user: {
          id: String(user._id),
          name: user.name,
          email: user.email,
          role: user.role,
          plan: user.plan,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[admin/users POST]", error);
    return NextResponse.json({ error: "Could not create this user." }, { status: 500 });
  }
}
