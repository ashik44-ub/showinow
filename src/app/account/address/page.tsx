"use client";

import { useEffect, useState } from "react";
import LoadingSpinner from "@/components/LoadingSpinner";

const inputCls =
  "w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm outline-none focus:border-orange-500 focus:bg-white";
const labelCls = "mb-1 block text-sm font-medium text-zinc-700";

interface SavedAddress {
  id: string;
  label: string;
  name: string;
  address: string;
  city: string;
  zip: string;
  country: string;
  phone: string;
  isDefault: boolean;
}

const emptyForm = {
  label: "",
  name: "",
  address: "",
  city: "",
  zip: "",
  country: "Bangladesh",
  phone: "",
  isDefault: false,
};

/**
 * Address & Contact Info — the customer's saved delivery addresses.
 * Add as many as you like, pick a default, and choose one at checkout.
 * Managed through /api/account/addresses (the checkout auto-save feeds
 * the same list).
 */
export default function AccountAddressPage() {
  const [loading, setLoading] = useState(true);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = async () => {
    const res = await fetch("/api/account/addresses");
    const d = await res.json().catch(() => ({}));
    if (Array.isArray(d.addresses)) setAddresses(d.addresses);
    else setError(d.error ?? "Failed to load your addresses.");
  };

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  const startAdd = () => {
    setForm(emptyForm);
    setEditingId(null);
    setShowForm(true);
    setMessage("");
    setError("");
  };

  const startEdit = (a: SavedAddress) => {
    setForm({
      label: a.label,
      name: a.name,
      address: a.address,
      city: a.city,
      zip: a.zip,
      country: a.country || "Bangladesh",
      phone: a.phone,
      isDefault: a.isDefault,
    });
    setEditingId(a.id);
    setShowForm(true);
    setMessage("");
    setError("");
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage("");
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/account/addresses", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { id: editingId, ...form } : form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not save this address.");
        return;
      }
      if (Array.isArray(data.addresses)) setAddresses(data.addresses);
      setMessage(editingId ? "Address updated." : "Address saved.");
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
    } catch {
      setError("Could not save this address. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const setDefault = async (id: string) => {
    setError("");
    const res = await fetch("/api/account/addresses", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isDefault: true }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Could not set the default address.");
      return;
    }
    if (Array.isArray(data.addresses)) setAddresses(data.addresses);
    setMessage("Default address updated.");
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this saved address?")) return;
    setError("");
    const res = await fetch(`/api/account/addresses?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Could not delete this address.");
      return;
    }
    if (Array.isArray(data.addresses)) setAddresses(data.addresses);
    setMessage("Address deleted.");
  };

  if (loading) {
    return <LoadingSpinner label="Loading your addresses..." />;
  }

  return (
    <div>
      <h1 className="text-2xl font-black">Address &amp; Contact Info</h1>
      <p className="mt-1 text-sm text-zinc-500">
        Your saved delivery addresses — pick one at checkout, or add a new one.
      </p>

      {message && <p className="mt-4 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-700">{message}</p>}
      {error && <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>}

      {addresses.length === 0 && !showForm ? (
        <div className="mt-6 rounded-2xl border border-zinc-100 bg-white p-10 text-center shadow-sm">
          <p className="font-semibold">No saved addresses yet</p>
          <p className="mt-1 text-sm text-zinc-500">Add your first delivery address — it will be ready at checkout.</p>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {addresses.map((a) => (
            <div key={a.id} className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold">
                    {a.label || "Saved address"}
                    {a.isDefault && (
                      <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">Default</span>
                    )}
                  </p>
                  <p className="mt-1 text-sm text-zinc-600">
                    {a.name ? `${a.name}, ` : ""}{a.address}, {a.city} {a.zip}
                    {a.phone ? ` — ${a.phone}` : ""}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {!a.isDefault && (
                  <button
                    onClick={() => setDefault(a.id)}
                    className="rounded-full border border-zinc-300 px-4 py-1.5 text-xs font-bold hover:border-orange-600 hover:text-orange-600"
                  >
                    Set as default
                  </button>
                )}
                <button
                  onClick={() => startEdit(a)}
                  className="rounded-full border border-zinc-300 px-4 py-1.5 text-xs font-bold hover:border-orange-600 hover:text-orange-600"
                >
                  Edit
                </button>
                <button
                  onClick={() => remove(a.id)}
                  className="rounded-full border border-red-200 px-4 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {!showForm ? (
        <button
          onClick={startAdd}
          className="mt-6 w-full rounded-full bg-orange-600 py-3 text-sm font-bold text-white hover:bg-orange-700 md:w-auto md:px-10"
        >
          + Add a new address
        </button>
      ) : (
        <form onSubmit={save} className="mt-6 rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold">{editingId ? "Edit address" : "Add a new address"}</h2>
          <div className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ad-label" className={labelCls}>Label (e.g. Home, Office)</label>
                <input id="ad-label" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Home" className={inputCls} />
              </div>
              <div>
                <label htmlFor="ad-name" className={labelCls}>Full name</label>
                <input id="ad-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Your name" className={inputCls} />
              </div>
            </div>
            <div>
              <label htmlFor="ad-address" className={labelCls}>Address</label>
              <textarea id="ad-address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="House, street, area" rows={3} className={inputCls} required />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ad-city" className={labelCls}>City</label>
                <input id="ad-city" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Dhaka" className={inputCls} required />
              </div>
              <div>
                <label htmlFor="ad-postcode" className={labelCls}>Area / Postcode</label>
                <input id="ad-postcode" value={form.zip} onChange={(e) => setForm({ ...form, zip: e.target.value })} placeholder="1200" className={inputCls} />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ad-phone" className={labelCls}>Phone</label>
                <input id="ad-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="01XXXXXXXXX" className={inputCls} />
              </div>
              <div>
                <label htmlFor="ad-country" className={labelCls}>Country</label>
                <input id="ad-country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} placeholder="Bangladesh" className={inputCls} />
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-600">
              <input type="checkbox" checked={form.isDefault} onChange={(e) => setForm({ ...form, isDefault: e.target.checked })} />
              Set as my default address
            </label>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-orange-600 px-10 py-3 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : editingId ? "Update Address" : "Save Address"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
                setForm(emptyForm);
              }}
              className="rounded-full border border-zinc-300 px-6 py-3 text-sm font-bold"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
