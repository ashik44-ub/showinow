import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { SiteSettings } from "@/models/SiteSettings";

export const dynamic = "force-dynamic";

/**
 * Public payment settings — the points rate, the shop's wallet numbers and
 * the bank account for NPSB / online-banking transfers. Read by checkout
 * (so customers see the current rate and where to send money) and by the
 * admin invoice (so the payment destination is on the record). No auth
 * needed: all of it is shown to customers anyway.
 */
export async function GET() {
  try {
    await connectDB();
    const doc = await SiteSettings.findOne({ key: "site" }).lean();
    const pm = ((doc?.payment ?? {}) as Record<string, unknown>);
    const wn = ((pm.walletNumbers ?? {}) as Record<string, unknown>);
    const bd = ((pm.bankDetails ?? {}) as Record<string, unknown>);
    const rate = Number(pm.pointsRate ?? 1) || 1;
    return NextResponse.json({
      pointsRate: Math.min(1000, Math.max(0.01, Math.round(rate * 100) / 100)),
      walletNumbers: {
        bkash: String(wn.bkash ?? "").trim().slice(0, 30),
        nagad: String(wn.nagad ?? "").trim().slice(0, 30),
        rocket: String(wn.rocket ?? "").trim().slice(0, 30),
      },
      bankDetails: {
        bankName: String(bd.bankName ?? "").trim().slice(0, 80),
        accountName: String(bd.accountName ?? "").trim().slice(0, 80),
        accountNumber: String(bd.accountNumber ?? "").trim().slice(0, 30),
        branch: String(bd.branch ?? "").trim().slice(0, 80),
        routingNumber: String(bd.routingNumber ?? "").trim().slice(0, 30),
      },
    });
  } catch (e) {
    console.error("payment settings error", e);
    return NextResponse.json({
      pointsRate: 1,
      walletNumbers: { bkash: "", nagad: "", rocket: "" },
      bankDetails: { bankName: "", accountName: "", accountNumber: "", branch: "", routingNumber: "" },
    });
  }
}
