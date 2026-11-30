"use client";

import { useEffect, useMemo, useState } from "react";
import { formatPrice } from "@/lib/utils";
import LoadingSpinner from "@/components/LoadingSpinner";

interface PaymentRow {
  orderNumber: string;
  date: string;
  method: string;
  amount: number;
}

interface PointTxn {
  id: string;
  type: string;
  points: number;
  orderNumber: string;
  createdAt: string;
}

const METHOD_LABEL: Record<string, string> = {
  COD: "Cash on Delivery",
  bKash: "bKash",
  Nagad: "Nagad",
  Rocket: "Rocket",
  OnlineBanking: "Online Banking",
  Balance: "aatrend Balance (points)",
};

/**
 * Payment Info (Rokomari-style layout, aatrend's own orders only).
 * Each row is a real payment derived from one of the user's orders:
 * date, payment method as stored (COD / Card demo), reference order ID,
 * type "Payment" and the order total in ৳. There is no refunds system in
 * aatrend, so the Refund filter honestly shows an empty state — no
 * refund rows are ever invented.
 */
export default function AccountPaymentsPage() {
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "payment" | "refund">("all");
  const [pointsBalance, setPointsBalance] = useState(0);
  const [pointsRate, setPointsRate] = useState(1);
  const [pointTxns, setPointTxns] = useState<PointTxn[]>([]);

  useEffect(() => {
    fetch("/api/account/points")
      .then((r) => r.json())
      .then((d) => {
        if (typeof d.pointsBalance === "number") setPointsBalance(d.pointsBalance);
        if (typeof d.pointsRate === "number" && d.pointsRate > 0) setPointsRate(d.pointsRate);
        if (Array.isArray(d.transactions)) setPointTxns(d.transactions);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch("/api/orders")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.orders)) {
          setRows(
            d.orders.map((o: { orderNumber: string; createdAt: string; paymentMethod: string; total: number }) => ({
              orderNumber: o.orderNumber,
              date: o.createdAt,
              method: METHOD_LABEL[o.paymentMethod] ?? o.paymentMethod,
              amount: o.total,
            }))
          );
        } else {
          setError(d.error ?? "Failed to load payments.");
        }
      })
      .catch(() => setError("Failed to load payments."))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (filter === "refund") return []; // aatrend has no refunds — honest empty state
    return rows.filter((r) => !q || r.orderNumber.toLowerCase().includes(q));
  }, [rows, query, filter]);

  if (loading) {
    return <LoadingSpinner label="Loading your payments..." />;
  }
  if (error) {
    return <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>;
  }

  return (
    <div>
      <h1 className="text-2xl font-black">Payment Info</h1>
      <p className="mt-1 text-sm text-zinc-500">
        Your online payments for orders, and refunds sent back to you.
      </p>

      {/* Points balance + history — 1 point = ৳1, earned on orders, spent at checkout. */}
      <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-amber-800">Your points balance</p>
            <p className="mt-1 text-2xl font-black text-amber-700">{pointsBalance} points</p>
            <p className="mt-1 text-xs text-amber-700/80">1 point = ৳{pointsRate} (worth ৳{Math.round(pointsBalance * pointsRate)}). Earn points on every order, then spend them at checkout.</p>
          </div>
          <a href="/shop" className="shrink-0 rounded-full bg-zinc-900 px-4 py-2 text-xs font-bold text-white">Shop now →</a>
        </div>
        {pointTxns.length > 0 && (
          <ul className="mt-4 space-y-1.5 border-t border-amber-200 pt-3 text-sm">
            {pointTxns.slice(0, 5).map((t) => (
              <li key={t.id} className="flex justify-between gap-2">
                <span className="text-zinc-700">
                  {t.type === "earn" ? "Earned" : t.type === "spend" ? "Spent" : t.type === "refund" ? "Refunded" : "Reversed"}
                  {t.orderNumber ? ` · ${t.orderNumber}` : ""}
                </span>
                <span className={`font-bold ${t.type === "earn" || t.type === "refund" ? "text-green-600" : "text-red-600"}`}>
                  {t.type === "earn" || t.type === "refund" ? "+" : "−"}{t.points} points
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Search + filters */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400">⌕</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Order ID  e.g. NT-..."
            className="w-full rounded-full border border-zinc-200 bg-white py-2.5 pl-11 pr-4 text-sm outline-none focus:border-orange-500"
          />
        </div>
        {(["all", "payment", "refund"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full border px-4 py-2 text-sm font-semibold capitalize ${
              filter === f
                ? "border-orange-600 bg-orange-600 text-white"
                : "border-zinc-200 bg-white text-zinc-700"
            }`}
          >
            {f === "all" ? "All" : f === "payment" ? "↘ Payment" : "↗ Refund"}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-zinc-100 bg-white p-10 text-center shadow-sm">
          {filter === "refund" ? (
            <>
              <p className="font-semibold">No refunds yet</p>
              <p className="mt-1 text-sm text-zinc-500">You have no refunds. Refunds will appear here if any are issued.</p>
            </>
          ) : rows.length === 0 ? (
            <>
              <p className="font-semibold">No payments yet</p>
              <p className="mt-1 text-sm text-zinc-500">Payments for your orders will appear here.</p>
            </>
          ) : (
            <p className="text-sm text-zinc-500">No payments match this search.</p>
          )}
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="mt-6 hidden overflow-x-auto rounded-2xl border border-zinc-100 bg-white shadow-sm md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-zinc-50 text-left text-zinc-500">
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Payment method</th>
                  <th className="px-4 py-3 font-semibold">Reference order</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.orderNumber} className="border-b last:border-0">
                    <td className="px-4 py-3">
                      {new Date(r.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                      <span className="block text-xs text-zinc-400">
                        {new Date(r.date).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" })}
                      </span>
                    </td>
                    <td className="px-4 py-3">{r.method}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 font-mono text-xs text-blue-700">▣ {r.orderNumber}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-pink-100 px-3 py-1 text-xs font-bold text-pink-700">Payment</span>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-red-600">− {formatPrice(r.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile stacked cards */}
          <div className="mt-4 space-y-3 md:hidden">
            {filtered.map((r) => (
              <div key={r.orderNumber} className="rounded-2xl border border-zinc-100 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-pink-100 px-3 py-1 text-xs font-bold text-pink-700">Payment</span>
                  <span className="font-bold text-red-600">− {formatPrice(r.amount)}</span>
                </div>
                <p className="mt-3 text-sm"><span className="text-zinc-500">Date: </span>{new Date(r.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} · {new Date(r.date).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" })}</p>
                <p className="mt-1 text-sm"><span className="text-zinc-500">Method: </span>{r.method}</p>
                <p className="mt-1 text-sm"><span className="text-zinc-500">Order: </span><span className="font-mono text-xs text-blue-700">{r.orderNumber}</span></p>
              </div>
            ))}
          </div>

          <p className="mt-4 text-sm text-zinc-500">Showing 1–{filtered.length} of {filtered.length}</p>
        </>
      )}
    </div>
  );
}
