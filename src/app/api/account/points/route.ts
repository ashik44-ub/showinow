import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { PointTransaction } from "@/models/PointTransaction";
import { SiteSettings } from "@/models/SiteSettings";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

/**
 * GET /api/account/points — the customer's points balance and their recent
 * points history (earned / spent / refunded / reversed), plus the current
 * Taka value of one point (admin-managed, default 1 point = ৳1).
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; email?: string } | undefined;
    if (!user?.email || user.id === "admin") {
      return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    }
    await connectDB();
    const email = user.email.toLowerCase();
    const [dbUser, txns, settings] = await Promise.all([
      User.findOne({ email }).select("pointsBalance").lean(),
      PointTransaction.find({ userEmail: email }).sort({ createdAt: -1 }).limit(20).lean(),
      SiteSettings.findOne({ key: "site" }).select("payment").lean(),
    ]);
    const rateRaw = Number(
      ((settings?.payment ?? {}) as { pointsRate?: unknown }).pointsRate ?? 1
    );
    return NextResponse.json({
      pointsBalance: Math.max(0, Number(dbUser?.pointsBalance ?? 0) || 0),
      pointsRate: Math.min(1000, Math.max(0.01, Math.round((rateRaw || 1) * 100) / 100)),
      transactions: txns.map((t) => ({
        id: String(t._id),
        type: t.type,
        points: t.points,
        orderNumber: t.orderNumber ?? "",
        createdAt: t.createdAt,
      })),
    });
  } catch (e) {
    console.error("points get error", e);
    return NextResponse.json({ error: "Failed to load points." }, { status: 500 });
  }
}
