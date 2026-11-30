"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { formatPrice, paymentMethodLabel } from "@/lib/utils";
import LoadingSpinner from "@/components/LoadingSpinner";

interface OrderItem {
  slug?: string;
  name: string;
  image: string;
  price: number;
  quantity: number;
  variant?: string;
}
interface OrderRow {
  _id: string;
  orderNumber: string;
  total: number;
  subtotal: number;
  shipping: number;
  discount: number;
  status: string;
  paymentMethod: string;
  deliveryArea: string;
  createdAt: string;
  items: OrderItem[];
  shippingAddress?: { address: string; city: string; zip: string; country: string; phone?: string };
}

/** aatrend statuses shown under the screenshot's tab labels. */
const TABS: { key: string; label: string; match: (s: string) => boolean }[] = [
  { key: "all", label: "All Orders", match: () => true },
  { key: "topay", label: "To Pay", match: (s) => s === "Pending" },
  { key: "processing", label: "Processing", match: (s) => s === "Processing" },
  { key: "shipped", label: "Shipped", match: (s) => s === "Shipped" },
  { key: "delivered", label: "Delivered", match: (s) => s === "Delivered" },
  { key: "cancelled", label: "Cancelled", match: (s) => s === "Cancelled" },
];

const STATUS_STYLE: Record<string, string> = {
  Pending: "bg-amber-100 text-amber-800",
  Processing: "bg-blue-100 text-blue-800",
  Shipped: "bg-violet-100 text-violet-800",
  Delivered: "bg-green-100 text-green-800",
  Cancelled: "bg-red-100 text-red-700",
};

const STATUS_STEPS = ["Pending", "Processing", "Shipped", "Delivered"];

/**
 * My Orders (Rokomari-style layout, aatrend's own orders only).
 * Search by order ID, status tabs (only statuses the user actually has,
 * plus All), order cards with items, totals and a Track Order detail
 * view. "Write a Review" links to the product page — only on items whose
 * order stored a product slug (new orders do; older ones may not).
 */
export default function AccountOrdersPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    // 15s timeout: a hung API must never leave the spinner going forever.
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    fetch("/api/orders", { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.orders)) setOrders(d.orders);
        else setError(d.error ?? "Failed to load orders.");
      })
      .catch((e) => {
        if (e?.name !== "AbortError") setError("Failed to load orders.");
        else setError("Loading timed out. Please try again.");
      })
      .finally(() => {
        clearTimeout(t);
        setLoading(false);
      });
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [reloadKey]);

  // Only show tabs for statuses this user actually has (plus All).
  const visibleTabs = useMemo(() => {
    const present = new Set(orders.map((o) => o.status));
    return TABS.filter((t) => t.key === "all" || orders.some((o) => t.match(o.status)) || present.has(t.label));
  }, [orders]);

  const filtered = useMemo(() => {
    const t = TABS.find((x) => x.key === tab) ?? TABS[0];
    const q = query.trim().toLowerCase();
    return orders.filter(
      (o) =>
        t.match(o.status) &&
        (!q || o.orderNumber.toLowerCase().includes(q))
    );
  }, [orders, tab, query]);

  if (loading) {
    return <LoadingSpinner label="Loading your orders..." />;
  }
  if (error) {
    return (
      <div>
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>
        <button
          onClick={() => {
            setError("");
            setLoading(true);
            setReloadKey((k) => k + 1);
          }}
          className="mt-3 rounded-full bg-orange-600 px-5 py-2.5 text-sm font-bold text-white"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-black">My Orders</h1>

      {/* Search by order ID */}
      <div className="relative mt-4">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400">⌕</span>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search orders by ID"
          className="w-full rounded-full border border-zinc-200 bg-white py-3 pl-11 pr-4 text-sm outline-none focus:border-orange-500"
        />
      </div>

      {/* Status tabs — horizontal scroll on mobile */}
      <div className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {visibleTabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold whitespace-nowrap ${
              tab === t.key
                ? "border-orange-600 bg-white text-orange-600 ring-1 ring-orange-600"
                : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {orders.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-zinc-100 bg-white p-10 text-center shadow-sm">
          <p className="text-zinc-500">You haven&apos;t placed any orders yet.</p>
          <Link href="/shop" className="mt-4 inline-block rounded-full bg-orange-600 px-6 py-3 text-sm font-bold text-white">Start Shopping →</Link>
        </div>
      ) : filtered.length === 0 ? (
        <p className="mt-10 text-center text-sm text-zinc-500">No orders match this filter.</p>
      ) : (
        <div className="mt-4 space-y-4">
          {filtered.map((o) => {
            const itemCount = o.items.reduce((s, it) => s + it.quantity, 0);
            const open = openId === o._id;
            return (
              <article key={o._id} className="rounded-2xl border border-zinc-100 bg-white p-4 shadow-sm md:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold">Order #{o.orderNumber}</p>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${STATUS_STYLE[o.status] ?? "bg-zinc-100 text-zinc-700"}`}>
                    {o.status}
                  </span>
                </div>
                <p className="mt-1 text-sm text-zinc-500">
                  Placed on {new Date(o.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                </p>

                <ul className="mt-4 space-y-3">
                  {o.items.map((it, i) => (
                    <li key={i} className="flex items-center gap-3 text-sm">
                      {it.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={it.image} alt={it.name} className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                      ) : (
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-lg">📦</span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{it.name}</span>
                        <span className="text-zinc-500">
                          {it.variant ? `${it.variant} · ` : ""}Qty: {it.quantity}
                        </span>
                      </span>
                      <span className="shrink-0 font-semibold">{formatPrice(it.price * it.quantity)}</span>
                      {it.slug && (
                        <Link href={`/product/${it.slug}`} className="hidden shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold text-zinc-700 hover:border-orange-600 hover:text-orange-600 sm:inline-block">
                          ✎ Write a Review
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-zinc-50 px-4 py-3 text-sm">
                  <span className="text-zinc-600">{itemCount} item{itemCount !== 1 ? "s" : ""}</span>
                  <span>
                    Total <b>{formatPrice(o.total)}</b>
                  </span>
                  <button
                    onClick={() => setOpenId(open ? null : o._id)}
                    className="rounded-full border border-zinc-300 bg-white px-4 py-1.5 text-xs font-bold hover:border-orange-600 hover:text-orange-600"
                  >
                    {open ? "Hide Details" : "▣ Track Order"}
                  </button>
                </div>

                {open && (
                  <div className="mt-4 space-y-4 rounded-xl border border-zinc-100 p-4 text-sm">
                    <div>
                      <p className="font-bold">Delivery status</p>
                      <ol className="mt-2 flex flex-wrap gap-2">
                        {STATUS_STEPS.map((step) => {
                          const idx = STATUS_STEPS.indexOf(o.status);
                          const stepIdx = STATUS_STEPS.indexOf(step);
                          const done = o.status === "Cancelled" ? false : stepIdx <= idx;
                          const current = step === o.status;
                          return (
                            <li
                              key={step}
                              className={`rounded-full px-3 py-1 text-xs font-bold ${
                                current ? "bg-orange-600 text-white" : done ? "bg-green-100 text-green-800" : "bg-zinc-100 text-zinc-500"
                              }`}
                            >
                              {done && !current ? "✓ " : ""}{step}
                            </li>
                          );
                        })}
                        {o.status === "Cancelled" && (
                          <li className="rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700">Cancelled</li>
                        )}
                      </ol>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <p className="font-bold">Payment</p>
                        <p className="mt-1 text-zinc-600">
                          {paymentMethodLabel(o.paymentMethod)} · Subtotal {formatPrice(o.subtotal)}
                          {o.discount > 0 ? ` · Discount −${formatPrice(o.discount)}` : ""} · Shipping {o.shipping === 0 ? "Free" : formatPrice(o.shipping)}
                        </p>
                      </div>
                      <div>
                        <p className="font-bold">Deliver to</p>
                        <p className="mt-1 text-zinc-600">
                          {o.shippingAddress
                            ? `${o.shippingAddress.address}, ${o.shippingAddress.city}${o.shippingAddress.zip ? ` ${o.shippingAddress.zip}` : ""} (${o.deliveryArea === "outside-dhaka" ? "Outside Dhaka" : "Inside Dhaka"})`
                            : "—"}
                        </p>
                      </div>
                    </div>
                    <div className="sm:hidden">
                      {o.items.filter((it) => it.slug).map((it) => (
                        <Link key={it.slug} href={`/product/${it.slug!}`} className="mr-2 mt-1 inline-block rounded-full border px-3 py-1.5 text-xs font-bold text-zinc-700">
                          ✎ Review: {it.name}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
