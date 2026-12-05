import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { User } from "@/lib/models";
import { createSession, verifyPassword } from "@/lib/auth";
import { isPlanId } from "@/lib/plans";
import { applyPendingPurchases } from "@/lib/subscriptions";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }

    await dbConnect();
    const user = await User.findOne({ email }).lean();

    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return NextResponse.json({ error: "Incorrect email or password." }, { status: 401 });
    }

    if (user.suspended) {
      return NextResponse.json(
        { error: "This account is suspended. Contact support to restore access." },
        { status: 403 }
      );
    }

    let plan = isPlanId(user.plan) ? user.plan : "free";
    // A purchase made before sign-up is applied the first time they log in.
    try {
      const upgraded = await applyPendingPurchases(email);
      if (upgraded) plan = upgraded;
    } catch (error) {
      console.error("[login] pending purchases", error);
    }

    await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });

    await createSession({
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
      plan,
    });

    return NextResponse.json({
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        plan,
      },
    });
  } catch (error) {
    console.error("[login]", error);
    return NextResponse.json({ error: "Sign in failed. Please try again." }, { status: 500 });
  }
}
