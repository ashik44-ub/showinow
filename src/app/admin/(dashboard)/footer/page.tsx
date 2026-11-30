"use client";

import { useEffect, useState } from "react";
import LoadingSpinner from "@/components/LoadingSpinner";
import { DEFAULT_FOOTER } from "@/lib/siteContent";

const input = "w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-orange-500";
const SIGNOUT_HREF = "__signout__";

/** Pages the admin can pick for a footer link — label + where it goes. */
const PAGE_PRESETS = [
  { label: "Home", href: "/" },
  { label: "All Products", href: "/shop" },
  { label: "New Arrivals", href: "/shop?sort=newest" },
  { label: "Best Sellers", href: "/shop?sort=popular" },
  { label: "Categories", href: "/#categories" },
  { label: "Contact Us", href: "/contact" },
  { label: "About Us", href: "/about" },
  { label: "Terms & Conditions", href: "/terms" },
  { label: "Blog", href: "/blog" },
  { label: "Track My Order", href: "/orders" },
  { label: "Sign In", href: "/login" },
  { label: "Create Account", href: "/register" },
  { label: "Dashboard", href: "/account" },
  { label: "My Orders", href: "/account/orders" },
  { label: "Wishlist", href: "/wishlist" },
  { label: "Cart", href: "/cart" },
  { label: "Compare", href: "/compare" },
  { label: "Sign Out (button)", href: SIGNOUT_HREF },
  { label: "Custom link…", href: "custom" },
];

interface FooterLink {
  label: string;
  href: string;
}

interface FooterColumn {
  title: string;
  type: "links" | "account";
  links: FooterLink[];
  linksLoggedIn: FooterLink[];
}

type LinkList = "links" | "linksLoggedIn";

function defaultColumns(): FooterColumn[] {
  return JSON.parse(JSON.stringify(DEFAULT_FOOTER.columns)) as FooterColumn[];
}

const EMPTY_LINK: FooterLink = { label: "", href: "" };

export default function AdminFooterPage() {
  const [aboutText, setAboutText] = useState(DEFAULT_FOOTER.aboutText);
  const [copyrightText, setCopyrightText] = useState("");
  const [columns, setColumns] = useState<FooterColumn[]>(() => defaultColumns());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.footer) {
          if (typeof d.footer.aboutText === "string") setAboutText(d.footer.aboutText);
          if (typeof d.footer.copyrightText === "string") setCopyrightText(d.footer.copyrightText);
          if (Array.isArray(d.footer.columns) && d.footer.columns.length > 0) {
            setColumns(
              d.footer.columns.map((c: Partial<FooterColumn>) => ({
                title: c.title ?? "",
                type: c.type === "account" ? "account" : "links",
                links: Array.isArray(c.links) ? c.links : [],
                linksLoggedIn: Array.isArray(c.linksLoggedIn) ? c.linksLoggedIn : [],
              }))
            );
          }
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const patchColumn = (i: number, patch: Partial<FooterColumn>) =>
    setColumns((prev) => prev.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  const patchLink = (ci: number, list: LinkList, li: number, patch: Partial<FooterLink>) =>
    setColumns((prev) =>
      prev.map((c, j) =>
        j === ci ? { ...c, [list]: c[list].map((l, k) => (k === li ? { ...l, ...patch } : l)) } : c
      )
    );

  const addLink = (ci: number, list: LinkList) =>
    setColumns((prev) => prev.map((c, j) => (j === ci ? { ...c, [list]: [...c[list], { ...EMPTY_LINK }] } : c)));

  const removeLink = (ci: number, list: LinkList, li: number) =>
    setColumns((prev) => prev.map((c, j) => (j === ci ? { ...c, [list]: c[list].filter((_, k) => k !== li) } : c)));

  const addColumn = () => {
    if (columns.length >= 4) return;
    setColumns((prev) => [...prev, { title: "New Column", type: "links", links: [{ ...EMPTY_LINK }], linksLoggedIn: [] }]);
  };

  const removeColumn = (i: number) => {
    if (columns.length <= 1) return;
    setColumns((prev) => prev.filter((_, j) => j !== i));
  };

  /** Which preset a link matches, or "custom" when its href was typed by hand. */
  const presetOf = (link: FooterLink) =>
    PAGE_PRESETS.some((p) => p.href === link.href && p.href !== "custom") ? link.href : "custom";

  const onPreset = (ci: number, list: LinkList, li: number, value: string) => {
    if (value === "custom") {
      patchLink(ci, list, li, { href: "" });
      return;
    }
    const preset = PAGE_PRESETS.find((p) => p.href === value);
    if (preset) patchLink(ci, list, li, { label: preset.label, href: preset.href });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ footer: { aboutText, copyrightText, columns } }),
    });
    const data = await res.json();
    setSaving(false);
    setMsg(res.ok ? "Footer saved — it shows on the store right away." : data.error ?? "Failed to save.");
  };

  if (loading) return <LoadingSpinner />;

  const linkRows = (ci: number, list: LinkList, title: string) => (
    <div className="mt-3">
      <p className="text-sm font-bold">{title}</p>
      <div className="mt-2 space-y-2">
        {columns[ci][list].map((link, li) => (
          <div key={li} className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-100 bg-zinc-50 p-2">
            <select value={presetOf(link)} onChange={(e) => onPreset(ci, list, li, e.target.value)} className="min-w-40 flex-1 rounded-lg border bg-white px-2 py-2 text-sm outline-none">
              {PAGE_PRESETS.map((p) => (
                <option key={p.href + p.label} value={p.href}>
                  {p.label}
                </option>
              ))}
            </select>
            <input
              value={link.label}
              onChange={(e) => patchLink(ci, list, li, { label: e.target.value })}
              placeholder="Label"
              className="w-32 rounded-lg border bg-white px-2 py-2 text-sm outline-none"
            />
            <input
              value={link.href}
              onChange={(e) => patchLink(ci, list, li, { href: e.target.value })}
              placeholder="/shop or https://…"
              className="min-w-40 flex-1 rounded-lg border bg-white px-2 py-2 text-sm outline-none"
            />
            <button type="button" onClick={() => removeLink(ci, list, li)} className="rounded-full px-2 py-1 text-sm font-bold text-red-600 hover:bg-red-50" aria-label="Remove link">
              ×
            </button>
          </div>
        ))}
      </div>
      {columns[ci][list].length < 10 && (
        <button type="button" onClick={() => addLink(ci, list)} className="mt-2 rounded-full border px-4 py-1.5 text-xs font-bold">
          + Add link
        </button>
      )}
    </div>
  );

  return (
    <div>
      <h1 className="text-2xl font-black">Footer</h1>
      <p className="mt-1 text-sm text-zinc-500">
        The footer at the bottom of every page — brand text, link columns (widgets) and the copyright line. Pick a page from the list for each link, or choose “Custom link…” and type your own label and address.
      </p>

      <form onSubmit={save} className="mt-6 space-y-6">
        <section className="space-y-4 rounded-2xl border border-zinc-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold">Brand &amp; copyright</h2>
          <div>
            <label className="mb-1 block text-sm font-medium">About text (under the logo)</label>
            <textarea rows={3} value={aboutText} onChange={(e) => setAboutText(e.target.value)} placeholder="Shop the latest trending products curated for modern lifestyles." className={input} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Copyright line (bottom of the page)</label>
            <input value={copyrightText} onChange={(e) => setCopyrightText(e.target.value)} placeholder="© 2026 aatrend. All rights reserved." className={input} />
            <p className="mt-1 text-xs text-zinc-500">Empty = the default “© {new Date().getFullYear()} aatrend. All rights reserved.”</p>
          </div>
        </section>

        {columns.map((col, ci) => (
          <section key={ci} className="space-y-4 rounded-2xl border border-zinc-100 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-lg font-bold">Widget {ci + 1}</h2>
              <input
                value={col.title}
                onChange={(e) => patchColumn(ci, { title: e.target.value })}
                placeholder="Column title, e.g. Shop"
                className="min-w-40 flex-1 rounded-lg border px-3 py-2 text-sm font-bold outline-none focus:border-orange-500"
              />
              <select value={col.type} onChange={(e) => patchColumn(ci, { type: e.target.value as "links" | "account" })} className="rounded-lg border px-3 py-2 text-sm outline-none">
                <option value="links">Link list</option>
                <option value="account">My Account (login-aware)</option>
              </select>
              {columns.length > 1 && (
                <button type="button" onClick={() => removeColumn(ci)} className="rounded-full border border-red-200 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50">
                  Remove widget
                </button>
              )}
            </div>
            {col.type === "account" && (
              <p className="text-xs text-zinc-500">
                A login-aware widget shows one list to logged-out visitors and another to logged-in customers. “Sign Out (button)” in the logged-in list renders a real sign-out button.
              </p>
            )}
            {linkRows(ci, "links", col.type === "account" ? "Links when logged out" : "Links")}
            {col.type === "account" && linkRows(ci, "linksLoggedIn", "Links when logged in")}
          </section>
        ))}

        {columns.length < 4 && (
          <button type="button" onClick={addColumn} className="rounded-full border px-5 py-2.5 text-sm font-bold">
            + Add widget
          </button>
        )}

        {msg && <p className={`text-sm ${msg.startsWith("Footer saved") ? "text-green-600" : "text-red-500"}`}>{msg}</p>}
        <button disabled={saving} className="rounded-full bg-orange-600 px-6 py-3 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50">
          {saving ? "Saving…" : "Save Footer"}
        </button>
      </form>
    </div>
  );
}
