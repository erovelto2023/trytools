import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { User } from "@/lib/models";
import { createSession, hashPassword, isValidEmail } from "@/lib/auth";
import { applyPendingPurchases } from "@/lib/subscriptions";
import { applyReferral } from "@/lib/referrals-db";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (name.length < 2) {
      return NextResponse.json({ error: "Please enter your name." }, { status: 400 });
    }
    if (!isValidEmail(email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
    }

    await dbConnect();

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists. Try signing in." },
        { status: 409 }
      );
    }

    const role = email === process.env.ADMIN_EMAIL?.toLowerCase() ? "admin" : "user";
    const passwordHash = await hashPassword(password);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role,
      plan: role === "admin" ? "premium" : "free",
      planStatus: "active",
      planSource: "manual",
      favorites: [],
    });

    let plan = user.plan;
    try {
      const upgraded = await applyPendingPurchases(email);
      if (upgraded) {
        plan = upgraded;
        await User.updateOne({ _id: user._id }, { $set: { plan: upgraded } });
      }
    } catch (error) {
      console.error("[register] pending purchases", error);
    }

    /* An invite link gives both accounts their days. It must never block a join. */
    try {
      const invited = await applyReferral(String(user._id), body.ref);
      if (invited.rewarded) {
        const fresh = await User.findById(user._id).select("plan").lean();
        if (fresh?.plan) plan = fresh.plan;
      }
    } catch (error) {
      console.error("[register] referral", error);
    }

    await createSession({
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
      plan,
    });

    return NextResponse.json(
      {
        user: {
          id: String(user._id),
          name: user.name,
          email: user.email,
          role: user.role,
          plan,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[register]", error);
    return NextResponse.json(
      { error: "We could not create your account. Please try again." },
      { status: 500 }
    );
  }
}
