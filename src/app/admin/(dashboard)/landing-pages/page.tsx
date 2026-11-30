"use client";

import { useEffect, useState } from "react";
import LoadingSpinner from "@/components/LoadingSpinner";
import ImageUpload from "@/components/ImageUpload";
import { formatPrice } from "@/lib/utils";

const input = "w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-orange-500";

interface PickedProduct {
  _id: string;
  name: string;
  slug: string;
  price: number;
  images: string[];
}

interface LandingPage {
  _id: string;
  title: string;
  slug: string;
  subtitle: string;
  heroImage: string;
  content: string;
  buttonText: string;
  buttonLink: string;
  isActive: boolean;
  products?: PickedProduct[];
}

interface LandingPageForm {
  title: string;
  slug: string;
  subtitle: string;
  heroImage: string;
  content: string;
  buttonText: string;
  buttonLink: string;
  isActive: boolean;
  products: string[];
}

const EMPTY: LandingPageForm = {
  title: "",
  slug: "",
  subtitle: "",
  heroImage: "",
  content: "",
  buttonText: "Shop Now",
  buttonLink: "/shop",
  isActive: true,
  products: [],
};

function toSlug(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function AdminLandingPagesPage() {
  const [pages, setPages] = useState<LandingPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState("");
  // Products picked for this page, in display order (any number).
  const [picked, setPicked] = useState<PickedProduct[]>([]);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PickedProduct[]>([]);
  const [searching, setSearching] = useState(false);

  const load = () =>
    fetch("/api/admin/landing-pages")
      .then((r) => r.json())
      .then((d) => setPages(d.pages ?? []));

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  // Product search — debounced, against the shop's own products.
  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      return;
    }
    setSearching(true);
    const t = setTimeout(() => {
      fetch(`/api/admin/products?q=${encodeURIComponent(q)}`)
        .then((r) => r.json())
        .then((d) => setResults(d.products ?? []))
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const set = (patch: Partial<LandingPageForm>) => setForm((f) => ({ ...f, ...patch }));

  const addProduct = (p: PickedProduct) => {
    if (form.products.includes(p._id)) return;
    setPicked((list) => [...list, p]);
    setForm((f) => ({ ...f, products: [...f.products, p._id] }));
  };

  const removeProduct = (id: string) => {
    setPicked((list) => list.filter((p) => p._id !== id));
    setForm((f) => ({ ...f, products: f.products.filter((x) => x !== id) }));
  };

  const startEdit = (p: LandingPage) => {
    setEditing(p._id);
    setForm({
      title: p.title,
      slug: p.slug,
      subtitle: p.subtitle,
      heroImage: p.heroImage,
      content: p.content,
      buttonText: p.buttonText,
      buttonLink: p.buttonLink,
      isActive: p.isActive,
      products: (p.products ?? []).map((x) => x._id),
    });
    setPicked(p.products ?? []);
    setSlugTouched(true);
    setQuery("");
    setResults([]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancel = () => {
    setEditing(null);
    setForm(EMPTY);
    setSlugTouched(false);
    setPicked([]);
    setQuery("");
    setResults([]);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    const url = editing ? `/api/admin/landing-pages/${editing}` : "/api/admin/landing-pages";
    const res = await fetch(url, {
      method: editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setMsg(data.error ?? "Failed to save.");
      return;
    }
    setMsg(editing ? "Landing page updated — the new link works right away." : "Landing page created — it is live right away.");
    cancel();
    load();
  };

  const remove = async (id: string, title: string) => {
    if (!confirm(`Delete landing page "${title}"? Its link will stop working.`)) return;
    await fetch(`/api/admin/landing-pages/${id}`, { method: "DELETE" });
    load();
  };

  const toggleActive = async (p: LandingPage) => {
    await fetch(`/api/admin/landing-pages/${p._id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !p.isActive }),
    });
    load();
  };

  const copyLink = async (slug: string) => {
    const url = `${window.location.origin}/p/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Clipboard API unavailable — fall back to selecting the text.
      window.prompt("Copy the link:", url);
      return;
    }
    setCopied(slug);
    setTimeout(() => setCopied(""), 2000);
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div>
      <h1 className="text-2xl font-black">Landing Pages</h1>
      <p className="mt-1 text-sm text-zinc-500">
        Create a page, give it any link you like — it goes live at /p/your-link right away. Change the link any
        time from the same form; the old link stops working, so update anywhere you shared it.
      </p>

      {/* Create / edit form */}
      <form onSubmit={save} className="mt-6 rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
        <p className="font-bold">{editing ? "Edit landing page" : "New landing page"}</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium">Title</label>
            <input
              value={form.title}
              onChange={(e) => {
                const title = e.target.value;
                set({ title });
                if (!editing && !slugTouched) set({ slug: toSlug(title) });
              }}
              placeholder="Summer Sale — Up To 50% Off"
              className={input}
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium">Page link</label>
            <div className="flex items-center gap-2">
              <span className="shrink-0 rounded-lg bg-zinc-100 px-3 py-2.5 text-sm text-zinc-500">/p/</span>
              <input
                value={form.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  set({ slug: toSlug(e.target.value) });
                }}
                placeholder="summer-sale"
                className={input}
                required
              />
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              {form.slug ? (
                <>
                  Live link: <span className="font-semibold text-zinc-700">/p/{form.slug}</span>
                  {editing ? " — changing it breaks the old link." : ""}
                </>
              ) : (
                "Only letters, numbers and hyphens. The link is made from the title until you edit it."
              )}
            </p>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium">Subtitle</label>
            <input
              value={form.subtitle}
              onChange={(e) => set({ subtitle: e.target.value })}
              placeholder="Short line under the title"
              className={input}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium">Hero image — upload a banner photo</label>
            <ImageUpload
              label=""
              name="landing-hero"
              onUpload={(url) => set({ heroImage: url })}
            />
            {form.heroImage && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={form.heroImage} alt="" className="mt-2 h-32 w-full rounded-lg object-cover" />
            )}
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium">
              Products on this page <span className="font-normal text-zinc-500">(optional — as many as you like)</span>
            </label>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search shop products by name…"
              className={input}
            />
            {searching && <p className="mt-1 text-xs text-zinc-500">Searching…</p>}
            {!searching && query.trim() && results.length === 0 && (
              <p className="mt-1 text-xs text-zinc-500">No products match that name.</p>
            )}
            {results.length > 0 && (
              <ul className="mt-2 divide-y rounded-lg border">
                {results.map((p) => {
                  const added = form.products.includes(p._id);
                  return (
                    <li key={p._id} className="flex items-center gap-3 px-3 py-2 text-sm">
                      {p.images?.[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.images[0]} alt="" className="h-10 w-10 rounded-lg object-cover" />
                      ) : (
                        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-100 text-xs text-zinc-400">
                          —
                        </span>
                      )}
                      <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                      <span className="shrink-0 text-zinc-500">{formatPrice(p.price)}</span>
                      <button
                        type="button"
                        disabled={added}
                        onClick={() => addProduct(p)}
                        className="shrink-0 rounded-full border px-3 py-1 text-xs font-bold hover:border-orange-600 hover:text-orange-600 disabled:opacity-40"
                      >
                        {added ? "Added ✓" : "Add"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {picked.length > 0 && (
              <ul className="mt-2 space-y-2">
                {picked.map((p) => (
                  <li key={p._id} className="flex items-center gap-3 rounded-lg border border-orange-200 bg-orange-50 px-3 py-2 text-sm">
                    {p.images?.[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.images[0]} alt="" className="h-10 w-10 rounded-lg object-cover" />
                    ) : (
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-xs text-zinc-400">
                        —
                      </span>
                    )}
                    <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                    <span className="shrink-0 text-zinc-500">{formatPrice(p.price)}</span>
                    <button
                      type="button"
                      onClick={() => removeProduct(p._id)}
                      className="shrink-0 rounded-full border border-red-200 px-3 py-1 text-xs font-bold text-red-600 hover:bg-red-50"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium">Content</label>
            <textarea
              value={form.content}
              onChange={(e) => set({ content: e.target.value })}
              placeholder="Write the offer, the story, anything the visitor should read…"
              rows={5}
              className={input}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Button text</label>
            <input value={form.buttonText} onChange={(e) => set({ buttonText: e.target.value })} className={input} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Button link</label>
            <input
              value={form.buttonLink}
              onChange={(e) => set({ buttonLink: e.target.value })}
              placeholder="/shop"
              className={input}
            />
          </div>
          <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => set({ isActive: e.target.checked })}
              className="h-4 w-4 accent-orange-600"
            />
            Live (turn off to hide the page without deleting it)
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            disabled={saving}
            className="rounded-full bg-orange-600 px-6 py-3 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50"
          >
            {saving ? "Saving…" : editing ? "Save Changes" : "Create Landing Page"}
          </button>
          {editing && (
            <button type="button" onClick={cancel} className="rounded-full border px-5 py-2.5 text-sm font-bold">
              Cancel
            </button>
          )}
          {msg && <p className={`text-sm ${msg.includes("Failed") || msg.includes("already exists") ? "text-red-500" : "text-green-600"}`}>{msg}</p>}
        </div>
      </form>

      {/* List */}
      <div className="mt-6 space-y-3">
        {pages.length === 0 ? (
          <p className="rounded-2xl border border-zinc-100 bg-white p-8 text-center text-sm text-zinc-500">
            No landing pages yet — create the first one above.
          </p>
        ) : (
          pages.map((p) => (
            <div key={p._id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-zinc-100 bg-white p-4 shadow-sm">
              <div className="min-w-0 flex-1">
                <p className="font-bold">{p.title}</p>
                <p className="mt-0.5 text-sm text-zinc-500">
                  <a href={`/p/${p.slug}`} target="_blank" rel="noreferrer" className="text-orange-600 hover:underline">
                    /p/{p.slug}
                  </a>
                  <span
                    className={`ml-2 rounded-full px-2 py-0.5 text-xs font-bold ${
                      p.isActive ? "bg-green-100 text-green-800" : "bg-zinc-100 text-zinc-600"
                    }`}
                  >
                    {p.isActive ? "Live" : "Draft"}
                  </span>
                  {(p.products?.length ?? 0) > 0 && (
                    <span className="ml-2 text-xs">
                      {p.products!.length} product{p.products!.length === 1 ? "" : "s"}
                    </span>
                  )}
                </p>
              </div>
              <button
                onClick={() => copyLink(p.slug)}
                className="rounded-full border px-4 py-2 text-xs font-bold hover:border-orange-600 hover:text-orange-600"
              >
                {copied === p.slug ? "Copied ✓" : "Copy link"}
              </button>
              <button
                onClick={() => toggleActive(p)}
                className="rounded-full border px-4 py-2 text-xs font-bold hover:border-orange-600 hover:text-orange-600"
              >
                {p.isActive ? "Hide" : "Publish"}
              </button>
              <button
                onClick={() => startEdit(p)}
                className="rounded-full border px-4 py-2 text-xs font-bold hover:border-orange-600 hover:text-orange-600"
              >
                Edit
              </button>
              <button
                onClick={() => remove(p._id, p.title)}
                className="rounded-full border border-red-200 px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-50"
              >
                Delete
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
