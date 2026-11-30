"use client";

import { useEffect, useState } from "react";
import LoadingSpinner from "@/components/LoadingSpinner";

const input = "w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-orange-500";

/**
 * Admin → 💳 Payment Settings: the Taka value of one point, the shop's
 * own bKash / Nagad / Rocket numbers, and the bank account for NPSB /
 * online-banking transfers. Checkout reads all of it from the public
 * /api/payment-settings endpoint, so a change here applies to the next
 * checkout right away — no redeploy.
 */
export default function AdminPaymentSettingsPage() {
  const [form, setForm] = useState({
    pointsRate: 1,
    bkash: "",
    nagad: "",
    rocket: "",
    bankName: "",
    accountName: "",
    accountNumber: "",
    branch: "",
    routingNumber: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d) => {
        const p = d.payment ?? {};
        const w = p.walletNumbers ?? {};
        const b = p.bankDetails ?? {};
        setForm({
          pointsRate: Number(p.pointsRate ?? 1) || 1,
          bkash: String(w.bkash ?? ""),
          nagad: String(w.nagad ?? ""),
          rocket: String(w.rocket ?? ""),
          bankName: String(b.bankName ?? ""),
          accountName: String(b.accountName ?? ""),
          accountNumber: String(b.accountNumber ?? ""),
          branch: String(b.branch ?? ""),
          routingNumber: String(b.routingNumber ?? ""),
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        payment: {
          pointsRate: Math.min(1000, Math.max(0.01, Number(form.pointsRate) || 1)),
          walletNumbers: {
            bkash: form.bkash.trim(),
            nagad: form.nagad.trim(),
            rocket: form.rocket.trim(),
          },
          bankDetails: {
            bankName: form.bankName.trim(),
            accountName: form.accountName.trim(),
            accountNumber: form.accountNumber.trim(),
            branch: form.branch.trim(),
            routingNumber: form.routingNumber.trim(),
          },
        },
      }),
    });
    const data = await res.json();
    setSaving(false);
    setMsg(res.ok ? "Payment settings saved — checkout uses them right away." : data.error ?? "Failed to save.");
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div>
      <h1 className="text-2xl font-black">💳 Payment Settings</h1>
      <p className="mt-1 text-sm text-zinc-500">
        Points value, the wallet numbers customers send money to, and the bank account for online-banking (NPSB)
        payments. All of it shows up at checkout as soon as you save.
      </p>
      <form onSubmit={save} className="mt-6 max-w-2xl space-y-4 rounded-2xl border border-zinc-100 bg-white p-6 shadow-sm">
        <div>
          <label className="mb-1 block text-sm font-medium">Points value — Taka for 1 point (৳)</label>
          <input
            type="number"
            min={0.01}
            step={0.01}
            value={form.pointsRate}
            onChange={(e) => setForm({ ...form, pointsRate: Number(e.target.value) })}
            className={input}
          />
          <p className="mt-1 text-xs text-zinc-500">
            Right now: <b>1 point = ৳{form.pointsRate}</b> — this is what &ldquo;Use your points&rdquo; and the aatrend Balance
            payment use at checkout. Example: 100 points are worth ৳{Math.round(100 * (Number(form.pointsRate) || 1))} at this rate.
          </p>
        </div>
        <div className="border-t pt-4">
          <h2 className="text-sm font-bold">Mobile wallet numbers — your numbers, shown at checkout</h2>
          <p className="mt-1 text-xs text-zinc-500">
            When a customer picks bKash, Nagad or Rocket at checkout, this number is shown with the payable amount so they
            know where to send the money. Leave a number empty and that wallet shows no number (only the Transaction ID box).
          </p>
          <div className="mt-3 space-y-3">
            <div>
              <label className="mb-1 block text-sm font-medium">bKash number</label>
              <input
                type="tel"
                value={form.bkash}
                onChange={(e) => setForm({ ...form, bkash: e.target.value })}
                placeholder="01XXXXXXXXX"
                className={input}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Nagad number</label>
              <input
                type="tel"
                value={form.nagad}
                onChange={(e) => setForm({ ...form, nagad: e.target.value })}
                placeholder="01XXXXXXXXX"
                className={input}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Rocket number</label>
              <input
                type="tel"
                value={form.rocket}
                onChange={(e) => setForm({ ...form, rocket: e.target.value })}
                placeholder="01XXXXXXXXX"
                className={input}
              />
            </div>
          </div>
        </div>
        <div className="border-t pt-4">
          <h2 className="text-sm font-bold">Online Banking (NPSB) — your bank account, shown at checkout</h2>
          <p className="mt-1 text-xs text-zinc-500">
            When a customer picks Online Banking at checkout, these details are shown with the payable amount so they
            can transfer the money from their own bank (NPSB / online banking). Leave the account number empty and
            checkout shows a note instead of the details.
          </p>
          <div className="mt-3 space-y-3">
            <div>
              <label className="mb-1 block text-sm font-medium">Bank name</label>
              <input
                type="text"
                value={form.bankName}
                onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                placeholder="e.g. Dutch-Bangla Bank"
                className={input}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Account name</label>
              <input
                type="text"
                value={form.accountName}
                onChange={(e) => setForm({ ...form, accountName: e.target.value })}
                placeholder="Account holder name"
                className={input}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Account number</label>
              <input
                type="text"
                value={form.accountNumber}
                onChange={(e) => setForm({ ...form, accountNumber: e.target.value })}
                placeholder="Your account number"
                className={input}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Branch (optional)</label>
              <input
                type="text"
                value={form.branch}
                onChange={(e) => setForm({ ...form, branch: e.target.value })}
                placeholder="Branch name"
                className={input}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Routing number (optional)</label>
              <input
                type="text"
                value={form.routingNumber}
                onChange={(e) => setForm({ ...form, routingNumber: e.target.value })}
                placeholder="Routing number"
                className={input}
              />
            </div>
          </div>
        </div>
        <p className="rounded-xl bg-orange-50 p-3 text-xs text-zinc-600">
          These are payment instructions only — aatrend has no payment gateway, so no money moves automatically.
          The customer sends the money manually and enters the Transaction ID at checkout; you verify it in Admin → Orders.
        </p>
        {msg && <p className={`text-sm ${msg.startsWith("Payment settings saved") ? "text-green-600" : "text-red-500"}`}>{msg}</p>}
        <button disabled={saving} className="rounded-full bg-orange-600 px-6 py-3 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50">
          {saving ? "Saving…" : "Save Payment Settings"}
        </button>
      </form>
    </div>
  );
}
