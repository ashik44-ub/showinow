"use client";

import { useEffect, useState } from "react";
import LoadingSpinner from "@/components/LoadingSpinner";

const input = "w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-orange-500";

export default function AdminPurchasePopupsPage() {
  const [form, setForm] = useState({ enabled: true, intervalMinutes: 5, intervalSeconds: 0, displaySeconds: 8 });
  const [recentOrderCount, setRecentOrderCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    fetch("/api/admin/purchase-popups")
      .then((r) => r.json())
      .then((d) => {
        if (d.purchasePopup) {
          const p = d.purchasePopup;
          setForm({
            enabled: !!p.enabled,
            intervalMinutes: Math.min(60, Math.max(0, Math.round(Number(p.intervalMinutes) || 0))),
            intervalSeconds: Math.min(59, Math.max(0, Math.round(Number(p.intervalSeconds) || 0))),
            displaySeconds: Math.min(30, Math.max(3, Math.round(Number(p.displaySeconds) || 8))),
          });
        }
        if (typeof d.recentOrderCount === "number") setRecentOrderCount(d.recentOrderCount);
      })
      .finally(() => setLoading(false));
  }, []);

  const totalIntervalSec = form.intervalMinutes * 60 + form.intervalSeconds;
  const totalLabel =
    totalIntervalSec < 60
      ? `${totalIntervalSec} sec`
      : `${Math.floor(totalIntervalSec / 60)} min${totalIntervalSec % 60 ? ` ${totalIntervalSec % 60} sec` : ""}`;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    const intervalMinutes = Math.min(60, Math.max(0, Math.round(Number(form.intervalMinutes) || 0)));
    const intervalSeconds = Math.min(59, Math.max(0, Math.round(Number(form.intervalSeconds) || 0)));
    const displaySeconds = Math.min(30, Math.max(3, Math.round(Number(form.displaySeconds) || 8)));
    const res = await fetch("/api/admin/purchase-popups", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ purchasePopup: { enabled: form.enabled, intervalMinutes, intervalSeconds, displaySeconds } }),
    });
    const data = await res.json();
    setSaving(false);
    if (res.ok) {
      const p = data.purchasePopup;
      setForm({
        enabled: !!p.enabled,
        intervalMinutes: p.intervalMinutes,
        intervalSeconds: p.intervalSeconds,
        displaySeconds: p.displaySeconds,
      });
      if (typeof data.recentOrderCount === "number") setRecentOrderCount(data.recentOrderCount);
      setMsg("Purchase popup settings saved.");
    } else {
      setMsg(data.error ?? "Failed to save.");
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div>
      <h1 className="text-2xl font-black">Purchase Popups</h1>
      <p className="mt-1 text-sm text-zinc-500">
        Show visitors a small popup at the bottom-right of the store whenever someone buys — social
        proof that real people are shopping here. The first popup appears about 15 seconds after a
        page loads, then repeats at the interval below.
      </p>
      <form onSubmit={save} className="mt-6 max-w-2xl space-y-4 rounded-2xl border border-zinc-100 bg-white p-6 shadow-sm">
        <label className="flex cursor-pointer items-center gap-3 text-sm font-bold">
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
            className="h-5 w-5 accent-orange-600"
          />
          Purchase popup is ON
        </label>
        <div>
          <p className="mb-1 block text-sm font-medium">Show a popup every</p>
          <div className="flex items-end gap-3">
            <label className="flex-1">
              <span className="mb-1 block text-xs text-zinc-500">Minutes</span>
              <input
                type="number"
                min={0}
                max={60}
                value={form.intervalMinutes}
                onChange={(e) => setForm({ ...form, intervalMinutes: Number(e.target.value) })}
                className={input}
              />
            </label>
            <label className="flex-1">
              <span className="mb-1 block text-xs text-zinc-500">Seconds</span>
              <input
                type="number"
                min={0}
                max={59}
                value={form.intervalSeconds}
                onChange={(e) => setForm({ ...form, intervalSeconds: Number(e.target.value) })}
                className={input}
              />
            </label>
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            Total interval: <span className="font-bold text-zinc-700">{totalLabel}</span> (0–60 min +
            0–59 sec, at least 10 sec in total. Default is 5 min.)
          </p>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Show each popup for (seconds)</label>
          <input
            type="number"
            min={3}
            max={30}
            value={form.displaySeconds}
            onChange={(e) => setForm({ ...form, displaySeconds: Number(e.target.value) })}
            className={input}
          />
          <p className="mt-1 text-xs text-zinc-500">How long one popup stays on screen. Between 3 and 30 seconds. Default is 8 seconds.</p>
        </div>
        <div className="rounded-xl bg-orange-50 p-4 text-sm text-zinc-700">
          <p className="font-bold">What visitors will see</p>
          <p className="mt-1">
            {recentOrderCount === null
              ? "Loading order count…"
              : recentOrderCount === 0
                ? "No orders in the last 30 days yet — the popup stays hidden until the first real order comes in."
                : `${recentOrderCount} real order(s) from the last 30 days will rotate in the popup (buyer first name + area, product name + photo, and how long ago).`}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Only real orders are ever shown — no fake buyers or made-up purchases. Cancelled orders are skipped.
          </p>
        </div>
        {msg && <p className={`text-sm ${msg === "Purchase popup settings saved." ? "text-green-600" : "text-red-500"}`}>{msg}</p>}
        <button disabled={saving} className="rounded-full bg-orange-600 px-6 py-3 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50">
          {saving ? "Saving…" : "Save Purchase Popup"}
        </button>
      </form>
    </div>
  );
}
