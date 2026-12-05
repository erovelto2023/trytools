import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { User } from "@/lib/models";
import { isPlanId, isPlanStatus } from "@/lib/plans";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const updates: Record<string, unknown> = {};

    if ("role" in body) {
      const role = body.role === "admin" ? "admin" : "user";
      if (id === admin.id && role !== "admin") {
        return NextResponse.json({ error: "You cannot remove your own admin access." }, { status: 400 });
      }
      updates.role = role;
    }

    if ("plan" in body) {
      if (!isPlanId(body.plan)) {
        return NextResponse.json({ error: "Unknown membership plan." }, { status: 400 });
      }
      updates.plan = body.plan;
      updates.planSource = "manual";
      updates.planStatus = body.plan === "free" ? "canceled" : "active";
      updates.planRenewsAt = null;
      updates.cancelAtPeriodEnd = false;
    }

    if ("planStatus" in body) {
      if (!isPlanStatus(body.planStatus)) {
        return NextResponse.json({ error: "Unknown membership status." }, { status: 400 });
      }
      updates.planStatus = body.planStatus;
    }

    if ("suspended" in body) {
      const suspended = Boolean(body.suspended);
      if (id === admin.id && suspended) {
        return NextResponse.json({ error: "You cannot suspend your own account." }, { status: 400 });
      }
      updates.suspended = suspended;
    }

    if ("planRenewsAt" in body) {
      if (body.planRenewsAt === null || body.planRenewsAt === "") {
        updates.planRenewsAt = null;
      } else {
        const date = new Date(String(body.planRenewsAt));
        if (Number.isNaN(date.getTime())) {
          return NextResponse.json({ error: "Invalid renewal date." }, { status: 400 });
        }
        updates.planRenewsAt = date;
      }
    }

    if ("cancelAtPeriodEnd" in body) {
      updates.cancelAtPeriodEnd = Boolean(body.cancelAtPeriodEnd);
    }

    if ("notes" in body) {
      updates.notes = String(body.notes ?? "").slice(0, 1000);
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
    }

    await dbConnect();
    const doc = await User.findByIdAndUpdate(id, { $set: updates }, { new: true })
      .select("name email role plan planStatus planRenewsAt cancelAtPeriodEnd suspended notes")
      .lean();

    if (!doc) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    return NextResponse.json({
      user: {
        id: String(doc._id),
        name: doc.name,
        email: doc.email,
        role: doc.role,
        plan: doc.plan,
        planStatus: doc.planStatus,
        planRenewsAt: doc.planRenewsAt ?? null,
        cancelAtPeriodEnd: doc.cancelAtPeriodEnd,
        suspended: doc.suspended,
        notes: doc.notes ?? "",
      },
    });
  } catch (error) {
    console.error("[admin/users PATCH]", error);
    return NextResponse.json({ error: "Could not update this user." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;
  if (id === admin.id) {
    return NextResponse.json({ error: "You cannot delete your own account." }, { status: 400 });
  }

  try {
    await dbConnect();
    const deleted = await User.findByIdAndDelete(id).select("email").lean();
    if (!deleted) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, email: deleted.email });
  } catch (error) {
    console.error("[admin/users DELETE]", error);
    return NextResponse.json({ error: "Could not delete this user." }, { status: 500 });
  }
}
