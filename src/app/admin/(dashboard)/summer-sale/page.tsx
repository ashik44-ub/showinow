"use client";

import { useEffect, useState } from "react";
import ImageUpload from "@/components/ImageUpload";
import LoadingSpinner from "@/components/LoadingSpinner";
import SaleProductPicker from "@/components/SaleProductPicker";

const input = "w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-orange-500";

export default function AdminSummerSalePage() {
  const [form, setForm] = useState({
    active: true,
    title: "Summer Sale",
    subtitle: "Beat the heat with fresh summer styles",
    discountText: "Up To 50% Off",
    discountType: "percent" as "percent" | "fixed",
    discountValue: "",
    startsAt: "",
    endsAt: "",
    buttonText: "Shop Summer Sale",
    buttonLink: "/shop?sale=summer",
    bannerImage: "",
    themeColor: "#f59e0b",
    productIds: [] as string[],
    categories: [] as string[],
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.summerSale) {
          const ss = d.summerSale;
          setForm({
            active: ss.active,
            title: ss.title ?? "Summer Sale",
            subtitle: ss.subtitle ?? "",
            discountText: ss.discountText ?? "Up To 50% Off",
            discountType: ss.discountType === "fixed" ? "fixed" : "percent",
            discountValue: ss.discountValue ? String(ss.discountValue) : "",
            startsAt: d.summerSaleStartsAtLocal ?? "",
            endsAt: d.summerSaleEndsAtLocal ?? "",
            buttonText: ss.buttonText ?? "Shop Summer Sale",
            buttonLink: ss.buttonLink ?? "/shop?sale=summer",
            bannerImage: ss.bannerImage ?? "",
            themeColor: ss.themeColor ?? "#f59e0b",
            productIds: Array.isArray(ss.productIds) ? ss.productIds : [],
            categories: Array.isArray(ss.categories) ? ss.categories : [],
          });
        }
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
        summerSale: {
          active: form.active,
          title: form.title,
          subtitle: form.subtitle,
          discountText: form.discountText,
          discountType: form.discountType,
          discountValue: form.discountValue ? Number(form.discountValue) : 0,
          startsAt: form.startsAt || undefined,
          endsAt: form.endsAt || undefined,
          buttonText: form.buttonText,
          buttonLink: form.buttonLink,
          bannerImage: form.bannerImage,
          themeColor: form.themeColor,
          productIds: form.productIds,
          categories: form.categories,
        },
      }),
    });
    const data = await res.json();
    setSaving(false);
    setMsg(res.ok ? "Summer sale saved — it shows on the home page right away." : data.error ?? "Failed to save.");
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div>
      <h1 className="text-2xl font-black">Summer Sale</h1>
      <p className="mt-1 text-sm text-zinc-500">
        The sunny summer-sale banner on the home page. Turn it off, or set a past end time, and the banner disappears.
      </p>
      <form onSubmit={save} className="mt-6 max-w-2xl space-y-4 rounded-2xl border border-zinc-100 bg-white p-6 shadow-sm">
        <label className="flex cursor-pointer items-center gap-3 text-sm font-bold">
          <input
            type="checkbox"
            checked={form.active}
            onChange={(e) => setForm({ ...form, active: e.target.checked })}
            className="h-5 w-5 accent-orange-600"
          />
          Show summer sale banner on the home page
        </label>
        <div>
          <label className="mb-1 block text-sm font-medium">Small label (e.g. Summer Sale)</label>
          <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={input} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Discount text (big headline)</label>
          <input value={form.discountText} onChange={(e) => setForm({ ...form, discountText: e.target.value })} placeholder="Up To 50% Off" className={input} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Subtitle (optional)</label>
          <input value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} placeholder="Beat the heat with fresh summer styles" className={input} />
        </div>
        <div className="rounded-xl bg-orange-50 p-4">
          <p className="text-sm font-bold">Discount — this is what customers actually pay</p>
          <p className="mt-1 text-xs text-zinc-500">
            Only the products picked below get this discount. Leave it at 0 and the sale is a banner only.
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">Discount type</label>
              <select
                value={form.discountType}
                onChange={(e) => setForm({ ...form, discountType: e.target.value as "percent" | "fixed" })}
                className={input}
              >
                <option value="percent">Percent (%) off</option>
                <option value="fixed">Fixed Taka (৳) off</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">
                {form.discountType === "percent" ? "Discount % (1–90)" : "Discount amount (৳)"}
              </label>
              <input
                type="number"
                step="1"
                min={0}
                max={form.discountType === "percent" ? 90 : undefined}
                value={form.discountValue}
                onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
                placeholder="0"
                className={input}
              />
            </div>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium">Sale starts at (date + time, optional)</label>
            <input
              type="datetime-local"
              value={form.startsAt}
              onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
              className={input}
            />
            <p className="mt-1 text-xs text-zinc-500">Empty = starts as soon as it is switched on.</p>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Sale ends at (date + time, optional)</label>
            <input
              type="datetime-local"
              value={form.endsAt}
              onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
              className={input}
            />
            <p className="mt-1 text-xs text-zinc-500">Empty = runs until switched off. After it passes, the banner hides itself.</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium">Button text</label>
            <input value={form.buttonText} onChange={(e) => setForm({ ...form, buttonText: e.target.value })} className={input} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Button link</label>
            <input value={form.buttonLink} onChange={(e) => setForm({ ...form, buttonLink: e.target.value })} placeholder="/shop?sale=summer" className={input} />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Banner image (optional) — upload a photo</label>
          <ImageUpload
            label=""
            name="summer-sale-banner"
            onUpload={(url) => setForm({ ...form, bannerImage: url })}
          />
          {form.bannerImage && (
            <img src={form.bannerImage} alt="Summer sale banner preview" className="mt-2 h-36 w-full rounded-xl object-cover" />
          )}
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Theme color</label>
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={form.themeColor}
              onChange={(e) => setForm({ ...form, themeColor: e.target.value })}
              className="h-10 w-14 cursor-pointer rounded-lg border"
              aria-label="Summer sale theme color"
            />
            <input
              value={form.themeColor}
              onChange={(e) => setForm({ ...form, themeColor: e.target.value })}
              className={input}
            />
          </div>
        </div>

        <SaleProductPicker
          productIds={form.productIds}
          categories={form.categories}
          onProductsChange={(ids) => setForm({ ...form, productIds: ids })}
          onCategoriesChange={(cats) => setForm({ ...form, categories: cats })}
        />

        {msg && <p className={`text-sm ${msg.startsWith("Summer sale saved") ? "text-green-600" : "text-red-500"}`}>{msg}</p>}
        <button disabled={saving} className="rounded-full bg-orange-600 px-6 py-3 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50">
          {saving ? "Saving…" : "Save Summer Sale"}
        </button>
      </form>
    </div>
  );
}
