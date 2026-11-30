import { NextResponse } from "next/server";
import { requireSection } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Order } from "@/models/Order";
import { PointTransaction } from "@/models/PointTransaction";
import { Product } from "@/models/Product";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

const STATUSES = ["Pending", "Processing", "Shipped", "Delivered", "Cancelled"];

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await requireSection("orders"))) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    const { id } = await params;
    await connectDB();
    const order = await Order.findById(id).lean();
    if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    return NextResponse.json({ order });
  } catch (e) {
    console.error("admin order get error", e);
    return NextResponse.json({ error: "Failed to load order." }, { status: 500 });
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await requireSection("orders"))) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    const { id } = await params;
    const body = await req.json();
    await connectDB();
    // Marking an order as viewed (admin opened the detail page) is separate
    // from its fulfilment status — a viewed order can still be Pending.
    if (body.viewed === true) {
      const order = await Order.findByIdAndUpdate(id, { viewed: true }, { new: true }).lean();
      if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
      return NextResponse.json({ ok: true, viewed: true });
    }
    const { status } = body;
    if (!STATUSES.includes(status)) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }
    const before = await Order.findById(id).lean();
    if (!before) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    const order = await Order.findByIdAndUpdate(id, { status }, { new: true }).lean();
    if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    // Cancelling unwinds the order exactly once: stock comes back, points
    // the customer spent are refunded, and points the order earned are
    // removed. Moving a cancelled order back to another status does NOT
    // re-deduct (cancel only when sure).
    if (status === "Cancelled" && before.status !== "Cancelled") {
      for (const it of order.items ?? []) {
        await Product.updateOne(
          { _id: it.productId },
          { $inc: { stock: it.quantity, sold: -it.quantity } }
        );
      }
      const used = Math.max(0, Number(order.pointsUsed ?? 0) || 0);
      const earned = Math.max(0, Number(order.pointsEarned ?? 0) || 0);
      if (used > 0 || earned > 0) {
        const customer = await User.findOne({ email: order.customerEmail.toLowerCase() });
        if (customer) {
          customer.pointsBalance = Math.max(
            0,
            Number(customer.pointsBalance ?? 0) + used - earned
          );
          await customer.save();
          const txns = [];
          if (used > 0) txns.push({ userEmail: order.customerEmail.toLowerCase(), type: "refund", points: used, orderNumber: order.orderNumber });
          if (earned > 0) txns.push({ userEmail: order.customerEmail.toLowerCase(), type: "reversal", points: earned, orderNumber: order.orderNumber });
          if (txns.length > 0) await PointTransaction.insertMany(txns);
        }
      }
    }
    return NextResponse.json({ ok: true, status: order.status });
  } catch (e) {
    console.error("admin order update error", e);
    return NextResponse.json({ error: "Failed to update order." }, { status: 500 });
  }
}
