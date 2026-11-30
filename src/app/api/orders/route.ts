import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Coupon, couponDiscount, couponUsable } from "@/models/Coupon";
import { Order } from "@/models/Order";
import { PointTransaction } from "@/models/PointTransaction";
import { Product } from "@/models/Product";
import { SiteSettings } from "@/models/SiteSettings";
import { User } from "@/models/User";
import { effectivePrice, salesFromSettings } from "@/lib/sales";
import {
  cartCoveredByFreeShipping,
  DEFAULT_SHIPPING_RATES,
  formatPrice,
  shippingChargeFor,
} from "@/lib/utils";

export const dynamic = "force-dynamic";

export const PAYMENT_METHODS = ["COD", "bKash", "Nagad", "Rocket", "OnlineBanking", "Balance"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

function orderNumber(): string {
  return `NT-${Date.now().toString(36).toUpperCase()}${Math.floor(Math.random() * 900 + 100)}`;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      customerName,
      customerEmail,
      items,
      couponCode,
      paymentMethod,
      paymentTxnId,
      pointsUsed: rawPointsUsed,
      savePaymentMethod,
      saveAddress,
      shippingAddress,
      deliveryArea,
    } = body;
    if (!customerName || !customerEmail || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Customer details and at least one item are required." }, { status: 400 });
    }
    if (!shippingAddress?.address || !shippingAddress?.city) {
      return NextResponse.json({ error: "Shipping address is required." }, { status: 400 });
    }
    // Checkout is for logged-in users only — the checkout page sends
    // guests to /login first, so an order without a session is rejected.
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Please sign in to place an order." }, { status: 401 });
    }
    const area = deliveryArea === "outside-dhaka" ? "outside-dhaka" : "inside-dhaka";
    const method: PaymentMethod = (PAYMENT_METHODS as readonly string[]).includes(paymentMethod)
      ? (paymentMethod as PaymentMethod)
      : "COD";
    const txnId = String(paymentTxnId ?? "").trim().slice(0, 100);
    await connectDB();

    // Re-price from the DB so the client cannot forge prices. A live sale
    // discount applies here — the same engine the storefront shows.
    const settings = await SiteSettings.findOne({ key: "site" }).lean();
    const sales = salesFromSettings(settings ?? {});
    let subtotal = 0;
    let pointsEarned = 0;
    const orderItems = [];
    const orderSlugs: string[] = [];
    for (const it of items) {
      const p = await Product.findOne({ slug: it.slug }).lean();
      if (!p) return NextResponse.json({ error: `Product not found: ${it.slug}` }, { status: 400 });
      const qty = Math.max(1, Math.min(Number(it.quantity) || 1, p.stock || 99));
      const eff = effectivePrice(
        { slug: p.slug, category: p.category, subcategory: p.subcategory ?? null, price: p.price },
        sales
      );
      subtotal += eff.price * qty;
      pointsEarned += Math.max(0, Number(p.points ?? 0) || 0) * qty;
      orderSlugs.push(p.slug);
      orderItems.push({
        productId: String(p._id),
        slug: p.slug,
        name: p.name,
        image: p.images?.[0] ?? "",
        price: eff.price,
        quantity: qty,
        variant: it.variant || "",
      });
    }

    let discount = 0;
    let code: string | undefined;
    let appliedCouponId: string | undefined;
    if (couponCode) {
      const coupon = await Coupon.findOne({ code: couponCode.toUpperCase().trim() });
      if (coupon) {
        const blocked = couponUsable(coupon);
        if (blocked) return NextResponse.json({ error: blocked }, { status: 400 });
        if (coupon.minOrder > 0 && subtotal < coupon.minOrder) {
          return NextResponse.json(
            { error: `Minimum order ${formatPrice(coupon.minOrder)} required for this coupon.` },
            { status: 400 }
          );
        }
        code = coupon.code;
        appliedCouponId = String(coupon._id);
        discount = couponDiscount(coupon, subtotal);
      }
    }
    // Shipping is computed server-side from the admin-managed rates —
    // the client only picks the delivery area, never the amount.
    // Free shipping: ৳0 only when the campaign is live AND every item in
    // the cart is covered (all-products, or all slugs among the picks).
    const rates = (settings?.shipping ?? {}) as { insideDhaka?: unknown; outsideDhaka?: unknown };
    const fr = (settings?.freeShipping ?? {}) as {
      active?: unknown;
      endsAt?: unknown;
      allProducts?: unknown;
      productIds?: unknown;
    };
    const freeShipping = cartCoveredByFreeShipping(
      orderSlugs,
      {
        active: !!fr.active,
        endsAt: fr.endsAt ? new Date(fr.endsAt as string).toISOString() : null,
        allProducts: !!fr.allProducts,
        productSlugs: Array.isArray(fr.productIds)
          ? (fr.productIds as unknown[]).map((s) => String(s)).filter(Boolean)
          : [],
      }
    );
    const shipping = freeShipping
      ? 0
      : shippingChargeFor(area, {
          insideDhaka: Number(rates.insideDhaka ?? DEFAULT_SHIPPING_RATES.insideDhaka) || 0,
          outsideDhaka: Number(rates.outsideDhaka ?? DEFAULT_SHIPPING_RATES.outsideDhaka) || 0,
        });
    const totalBeforePoints = Math.max(0, subtotal - discount + shipping);

    // Points: the Taka value of one point comes from the admin-managed
    // rate (default 1 point = ৳1). The customer can spend at most their
    // balance and at most the total. "Balance" as the payment method means
    // the whole total comes from points.
    const pointsRate = Math.min(
      1000,
      Math.max(0.01, Math.round((Number((settings?.payment as { pointsRate?: unknown } | undefined)?.pointsRate ?? 1) || 1) * 100) / 100)
    );
    const pointsToCover = Math.ceil(totalBeforePoints / pointsRate);
    const customer = await User.findOne({ email: session.user.email.toLowerCase() });
    const balance = Math.max(0, Number(customer?.pointsBalance ?? 0) || 0);
    let pointsUsed = 0;
    if (method === "Balance") {
      if (balance < pointsToCover) {
        return NextResponse.json(
          { error: `Not enough points — you have ${balance} points but this order needs ${pointsToCover} points (1 point = ৳${pointsRate}).` },
          { status: 400 }
        );
      }
      pointsUsed = pointsToCover;
    } else {
      pointsUsed = Math.min(
        Math.max(0, Math.floor(Number(rawPointsUsed) || 0)),
        balance,
        pointsToCover
      );
    }
    // Whole-Taka discount: the rate can be fractional (e.g. ৳0.5/point),
    // so round once here — checkout rounds the same way, so the totals match.
    const pointsDiscount = Math.min(Math.round(pointsUsed * pointsRate), totalBeforePoints);
    const total = Math.max(0, totalBeforePoints - pointsDiscount);

    const order = await Order.create({
      orderNumber: orderNumber(),
      customerName: customerName.trim(),
      customerEmail: customerEmail.toLowerCase().trim(),
      items: orderItems,
      subtotal,
      discount,
      shipping,
      freeShipping,
      deliveryArea: area,
      total,
      couponCode: code,
      paymentMethod: method,
      paymentTxnId: txnId,
      pointsUsed,
      pointsDiscount,
      pointsEarned,
      shippingAddress,
      status: "Pending",
    });

    // Decrement stock + increment sold.
    for (const it of orderItems) {
      await Product.updateOne(
        { _id: it.productId },
        { $inc: { stock: -it.quantity, sold: it.quantity } }
      );
    }
    // Track coupon usage.
    if (appliedCouponId) {
      await Coupon.updateOne({ _id: appliedCouponId }, { $inc: { usedCount: 1 } });
    }
    // Points movement + audit trail.
    if (customer) {
      const nextBalance = Math.max(0, balance - pointsUsed + pointsEarned);
      customer.pointsBalance = nextBalance;
      if (savePaymentMethod) customer.preferredPaymentMethod = method;
      // Save the delivery address for next time (dedupe by address+city+zip+phone).
      if (saveAddress !== false && shippingAddress?.address && shippingAddress?.city) {
        const clean = {
          label: "",
          name: String(customerName).trim().slice(0, 100),
          address: String(shippingAddress.address).trim().slice(0, 300),
          city: String(shippingAddress.city).trim().slice(0, 100),
          zip: String(shippingAddress.zip ?? "").trim().slice(0, 20),
          country: String(shippingAddress.country ?? "Bangladesh").trim().slice(0, 60) || "Bangladesh",
          phone: String(shippingAddress.phone ?? "").trim().slice(0, 30),
        };
        const dup = (customer.addresses ?? []).some(
          (a) =>
            a.address.toLowerCase() === clean.address.toLowerCase() &&
            a.city.toLowerCase() === clean.city.toLowerCase() &&
            (a.zip || "").toLowerCase() === clean.zip.toLowerCase() &&
            (a.phone || "").toLowerCase() === clean.phone.toLowerCase()
        );
        if (!dup) {
          if ((customer.addresses ?? []).length === 0) {
            customer.addresses.push({ ...clean, isDefault: true });
            customer.address = clean.address;
            customer.city = clean.city;
            customer.postcode = clean.zip;
            if (clean.phone) customer.mobile = clean.phone;
          } else {
            customer.addresses.push({ ...clean, isDefault: false });
          }
        }
      }
      await customer.save();
      const email = customer.email.toLowerCase();
      const txns = [];
      if (pointsUsed > 0) txns.push({ userEmail: email, type: "spend", points: pointsUsed, orderNumber: order.orderNumber });
      if (pointsEarned > 0) txns.push({ userEmail: email, type: "earn", points: pointsEarned, orderNumber: order.orderNumber });
      if (txns.length > 0) await PointTransaction.insertMany(txns);
    }

    return NextResponse.json({
      ok: true,
      orderNumber: order.orderNumber,
      total,
      pointsUsed,
      pointsDiscount,
      pointsEarned,
    });
  } catch (e) {
    console.error("order create error", e);
    return NextResponse.json({ error: "Failed to place order." }, { status: 500 });
  }
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    }
    await connectDB();
    const orders = await Order.find({ customerEmail: session.user.email.toLowerCase() })
      .sort({ createdAt: -1 })
      .lean();
    return NextResponse.json({ orders });
  } catch (e) {
    console.error("orders list error", e);
    return NextResponse.json({ error: "Failed to load orders." }, { status: 500 });
  }
}
