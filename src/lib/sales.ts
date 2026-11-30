/**
 * Sale pricing engine — shared by server components, route handlers and
 * (via /api/sales) client components. Pure functions only: no mongoose,
 * no Node-only imports, so client code can import this file too.
 *
 * Rules (from the admin's brief):
 * - A sale is live when it is switched on, its start time (if any) has
 *   passed, and its end time (if any) has not passed. A sale with no end
 *   time runs until it is switched off.
 * - A sale covers ONLY the products the admin picked; if no products are
 *   picked, the ticked categories; if neither, it covers nothing.
 * - The discount is a value the admin sets: a percent (1–90) or a fixed
 *   Taka amount. When several live sales cover the same product, the
 *   biggest saving wins.
 * - Sale prices are a display + checkout convenience; /api/orders always
 *   re-prices from the DB with this same engine, so a forged client price
 *   can never change what is charged.
 */

export type SaleDiscountType = "percent" | "fixed";
export type SaleKey = "flash" | "summer" | "black-friday";

export interface SaleDef {
  key: SaleKey;
  active: boolean;
  title: string;
  subtitle: string;
  discountText: string;
  discountType: SaleDiscountType;
  discountValue: number;
  startsAt?: string | Date | null;
  endsAt?: string | Date | null;
  buttonText: string;
  buttonLink: string;
  bannerImage: string;
  themeColor: string;
  productIds: string[];
  categories: string[];
}

export interface SaleProduct {
  slug: string;
  category: string;
  subcategory?: string | null;
  price: number;
}

export function isSaleLive(sale: SaleDef | null | undefined, now = Date.now()): boolean {
  if (!sale?.active) return false;
  if (sale.startsAt && new Date(sale.startsAt).getTime() > now) return false;
  if (sale.endsAt && new Date(sale.endsAt).getTime() <= now) return false;
  return true;
}

export function saleAppliesTo(
  sale: SaleDef,
  product: Pick<SaleProduct, "slug" | "category" | "subcategory">
): boolean {
  const ids = (sale.productIds ?? []).filter(Boolean);
  if (ids.length > 0) return ids.includes(product.slug);
  const cats = (sale.categories ?? []).filter(Boolean);
  if (cats.length > 0) {
    return cats.includes(product.category) || (!!product.subcategory && cats.includes(product.subcategory));
  }
  return false;
}

export function discountFor(price: number, sale: SaleDef): number {
  if (sale.discountType === "fixed") {
    return Math.min(Math.max(0, Math.round(Number(sale.discountValue) || 0)), price);
  }
  const pct = Math.min(90, Math.max(0, Number(sale.discountValue) || 0));
  return Math.round((price * pct) / 100);
}

export function bestSaleFor(
  product: SaleProduct,
  sales: SaleDef[],
  now = Date.now()
): { sale: SaleDef; savings: number } | null {
  let best: { sale: SaleDef; savings: number } | null = null;
  for (const s of sales) {
    if (!isSaleLive(s, now) || !saleAppliesTo(s, product)) continue;
    const savings = discountFor(product.price, s);
    if (savings > 0 && (!best || savings > best.savings)) best = { sale: s, savings };
  }
  return best;
}

export function effectivePrice(
  product: SaleProduct,
  sales: SaleDef[],
  now = Date.now()
): { price: number; saleKey: SaleKey | null; savings: number } {
  const best = bestSaleFor(product, sales, now);
  if (!best) return { price: product.price, saleKey: null, savings: 0 };
  return {
    price: Math.max(0, product.price - best.savings),
    saleKey: best.sale.key,
    savings: best.savings,
  };
}

/** Build the sale list from a SiteSettings document (lean object). */
export function salesFromSettings(doc: {
  flashSale?: unknown;
  summerSale?: unknown;
  blackFriday?: unknown;
}): SaleDef[] {
  const cleanList = (v: unknown): string[] =>
    Array.isArray(v) ? (v as unknown[]).map((x) => String(x ?? "").trim()).filter(Boolean) : [];
  const toSale = (key: SaleKey, raw: Record<string, unknown> | undefined): SaleDef => ({
    key,
    active: !!raw?.active,
    title: String(raw?.title ?? ""),
    subtitle: String(raw?.subtitle ?? ""),
    discountText: String(raw?.discountText ?? ""),
    discountType: raw?.discountType === "fixed" ? "fixed" : "percent",
    discountValue: Math.max(0, Number(raw?.discountValue ?? 0) || 0),
    startsAt: (raw?.startsAt as string | Date | undefined) ?? null,
    endsAt: (raw?.endsAt as string | Date | undefined) ?? null,
    buttonText: String(raw?.buttonText ?? ""),
    buttonLink: String(raw?.buttonLink ?? ""),
    bannerImage: String(raw?.bannerImage ?? ""),
    themeColor: String(raw?.themeColor ?? ""),
    productIds: cleanList(raw?.productIds),
    categories: cleanList(raw?.categories),
  });
  return [
    toSale("flash", doc.flashSale as Record<string, unknown> | undefined),
    toSale("summer", doc.summerSale as Record<string, unknown> | undefined),
    toSale("black-friday", doc.blackFriday as Record<string, unknown> | undefined),
  ];
}

/** Public shape for /api/sales — only what the storefront needs. */
export function publicSales(sales: SaleDef[], now = Date.now()): SaleDef[] {
  return sales.filter((s) => isSaleLive(s, now));
}
