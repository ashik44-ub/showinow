"use client";

import { useEffect, useState } from "react";
import { formatPrice } from "@/lib/utils";

const input = "w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-orange-500";

interface PickProduct {
  _id: string;
  name: string;
  slug: string;
  price: number;
  category: string;
  images: string[];
}

interface PickCategory {
  _id: string;
  name: string;
  group: string;
  active: boolean;
}

/**
 * Product + category picker shared by the Flash Sale, Summer Sale and
 * Black Friday admin pages. Same rule everywhere: picked products win;
 * otherwise the ticked categories. Only the picked products/categories
 * get the sale's discount.
 */
export default function SaleProductPicker({
  productIds,
  categories,
  onProductsChange,
  onCategoriesChange,
}: {
  productIds: string[];
  categories: string[];
  onProductsChange: (ids: string[]) => void;
  onCategoriesChange: (cats: string[]) => void;
}) {
  const [pq, setPq] = useState("");
  const [results, setResults] = useState<PickProduct[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<PickProduct[]>([]);
  const [allCats, setAllCats] = useState<PickCategory[]>([]);

  useEffect(() => {
    fetch("/api/admin/categories")
      .then((r) => r.json())
      .then((d) => setAllCats(Array.isArray(d.categories) ? d.categories : []))
      .catch(() => setAllCats([]));
  }, []);

  // Load the selected products' details (names/prices) for display.
  useEffect(() => {
    if (productIds.length === 0) {
      setSelected([]);
      return;
    }
    // Resolve names via the admin products search (matches name/slug/category).
    const load = async () => {
      const found: PickProduct[] = [];
      for (const slug of productIds) {
        try {
          const r = await fetch(`/api/admin/products?q=${encodeURIComponent(slug)}&page=1`);
          const d = await r.json();
          const p = (d.products ?? []).find((x: PickProduct) => x.slug === slug);
          if (p) found.push(p);
        } catch {
          /* keep going */
        }
      }
      setSelected(found);
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productIds.join(",")]);

  const searchProducts = async () => {
    setSearching(true);
    try {
      const r = await fetch(`/api/admin/products?q=${encodeURIComponent(pq)}&page=1`);
      const d = await r.json();
      setResults((d.products ?? []).slice(0, 10));
    } catch {
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  const toggleProduct = (p: PickProduct) => {
    const has = productIds.includes(p.slug);
    onProductsChange(
      has ? productIds.filter((s) => s !== p.slug) : [...productIds, p.slug]
    );
    setSelected((prev) => (has ? prev.filter((x) => x.slug !== p.slug) : [...prev, p]));
  };

  const toggleCategory = (name: string) => {
    onCategoriesChange(
      categories.includes(name) ? categories.filter((c) => c !== name) : [...categories, name]
    );
  };

  return (
    <div>
      <div className="border-t pt-4">
        <p className="text-sm font-bold">Products in this sale</p>
        <p className="mt-1 text-xs text-zinc-500">
          Pick products below, or tick whole categories. If any products are picked, only those are in the sale; otherwise the ticked categories are used.
        </p>
        <div className="mt-3 flex gap-2">
          <input
            value={pq}
            onChange={(e) => setPq(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                searchProducts();
              }
            }}
            placeholder="Search products by name…"
            className={input}
          />
          <button type="button" onClick={searchProducts} disabled={searching} className="shrink-0 rounded-full bg-zinc-800 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-50">
            {searching ? "…" : "Search"}
          </button>
        </div>
        {results.length > 0 && (
          <div className="mt-3 max-h-56 space-y-1 overflow-y-auto rounded-xl border p-2">
            {results.map((p) => {
              const on = productIds.includes(p.slug);
              return (
                <label key={p.slug} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-orange-50">
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => toggleProduct(p)}
                    className="h-4 w-4 accent-orange-600"
                  />
                  {p.images?.[0] && <img src={p.images[0]} alt="" className="h-10 w-10 rounded-lg object-cover" />}
                  <span className="flex-1 font-medium">{p.name}</span>
                  <span className="text-xs text-zinc-500">{p.category}</span>
                  <span className="font-bold">{formatPrice(p.price)}</span>
                </label>
              );
            })}
          </div>
        )}
        {selected.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {selected.map((p) => (
              <span key={p.slug} className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-800">
                {p.name}
                <button type="button" onClick={() => toggleProduct(p)} aria-label={`Remove ${p.name}`} className="ml-1 font-black hover:text-red-600">
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
        {productIds.length > 0 && selected.length === 0 && (
          <p className="mt-2 text-xs text-zinc-500">{productIds.length} product(s) selected.</p>
        )}
      </div>

      <div className="border-t pt-4">
        <p className="text-sm font-bold">Whole categories (used when no products are picked)</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {allCats.filter((c) => c.active).map((c) => {
            const on = categories.includes(c.name);
            return (
              <button
                key={c._id}
                type="button"
                onClick={() => toggleCategory(c.name)}
                className={`rounded-full border px-4 py-2 text-xs font-bold ${on ? "border-orange-600 bg-orange-600 text-white" : "bg-white text-zinc-600 hover:border-orange-600"}`}
              >
                {c.name} <span className="opacity-70">({c.group === "subcategory" ? "sub" : "main"})</span>
              </button>
            );
          })}
          {allCats.length === 0 && <p className="text-xs text-zinc-500">No categories yet — add some in Categories first.</p>}
        </div>
      </div>
    </div>
  );
}
