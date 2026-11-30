import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { SiteSettings } from "@/models/SiteSettings";
import { publicSales, salesFromSettings } from "@/lib/sales";

export const dynamic = "force-dynamic";

/**
 * GET /api/sales — the sales that are live right now, for the storefront.
 * Public: the storefront needs the discount values to show sale prices and
 * to price the cart at checkout. /api/orders still re-prices from the DB,
 * so this is display data only — a forged response cannot change a charge.
 */
export async function GET() {
  try {
    await connectDB();
    const doc = await SiteSettings.findOne({ key: "site" }).lean();
    const sales = salesFromSettings(doc ?? {});
    return NextResponse.json({ sales: publicSales(sales) });
  } catch (e) {
    console.error("sales get error", e);
    return NextResponse.json({ sales: [] });
  }
}
