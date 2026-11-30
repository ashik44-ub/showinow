"use client";

import Link from "next/link";
import { useCart } from "@/lib/store";
import { formatPrice } from "@/lib/utils";

export interface LandingCardProduct {
  _id: unknown;
  name: string;
  slug: string;
  price: number;
  images: string[];
  stock: number;
  status?: string;
}

/**
 * A shop product card for a landing page — the same Add to Cart button
 * the shop uses, so the page sells like a whole website instead of
 * just showing pictures. Adding is silent + toast, exactly like the
 * shop; View goes to the product page.
 */
export default function LandingProductCard({ p }: { p: LandingCardProduct }) {
  const { addItem } = useCart();
  const soldOut = p.status === "sold_out" || (p.stock ?? 0) <= 0;
  return (
    <div className="group overflow-hidden rounded-2xl border border-zinc-100 bg-white shadow-sm transition hover:shadow-md">
      <Link href={`/product/${p.slug}`} className="block">
        {p.images?.[0] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={p.images[0]}
            alt={p.name}
            className="aspect-square w-full object-cover transition group-hover:scale-105"
          />
        ) : (
          <div className="flex aspect-square w-full items-center justify-center bg-zinc-100 text-sm text-zinc-400">
            No image
          </div>
        )}
      </Link>
      <div className="p-4">
        <Link href={`/product/${p.slug}`}>
          <p className="font-bold group-hover:text-orange-600">{p.name}</p>
        </Link>
        <p className="mt-1 text-sm font-black text-orange-600">{formatPrice(p.price)}</p>
        <div className="mt-3 flex gap-2">
          <button
            onClick={() =>
              addItem({ slug: p.slug, name: p.name, image: p.images?.[0] ?? "", price: p.price, stock: p.stock })
            }
            disabled={soldOut}
            className="min-h-[44px] flex-1 whitespace-nowrap rounded-full bg-zinc-900 py-2 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-40"
          >
            {soldOut ? "Sold Out" : "Add to Cart"}
          </button>
          <Link
            href={`/product/${p.slug}`}
            className="flex min-h-[44px] items-center justify-center whitespace-nowrap rounded-full border border-zinc-200 px-4 py-2 text-sm font-semibold hover:border-orange-600 hover:text-orange-600"
          >
            View
          </Link>
        </div>
      </div>
    </div>
  );
}
