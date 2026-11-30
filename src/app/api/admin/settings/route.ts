import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { SiteSettings } from "@/models/SiteSettings";

export const dynamic = "force-dynamic";

/**
 * Which admin section owns each top-level settings key. A staff user may
 * only save the sections the admin gave them (see requireSection in
 * lib/auth.ts); anything else in the body is rejected with 403.
 */
const SETTINGS_SECTIONS: Record<string, string> = {
  freeShipping: "free-shipping",
  shipping: "shipping",
  flashSale: "flash-sale",
  summerSale: "summer-sale",
  blackFriday: "black-friday",
  payment: "payment-settings",
  heroSlides: "hero-slides",
  announcementBar: "site-content",
  trustBadges: "site-content",
  headings: "site-content",
  footer: "footer",
  promoTiles: "site-content",
};

/** The magic href that renders the Sign Out button in the footer. */
export const FOOTER_SIGNOUT_HREF = "__signout__";

function cleanFooterHref(v: unknown): string {
  const s = String(v ?? "").trim().slice(0, 300);
  if (s === FOOTER_SIGNOUT_HREF) return s;
  if (s.startsWith("/") || s.startsWith("https://") || s.startsWith("http://")) return s;
  return "";
}

function cleanFooterLinks(v: unknown): { label: string; href: string }[] {
  if (!Array.isArray(v)) return [];
  return v
    .slice(0, 10)
    .map((l) => {
      const o = (l ?? {}) as Record<string, unknown>;
      return { label: String(o.label ?? "").trim().slice(0, 60), href: cleanFooterHref(o.href) };
    })
    .filter((l) => l.label && l.href);
}

/** Footer widget columns: at most 4, each with a title and up to 10 links. */
function cleanFooterColumns(v: unknown): { title: string; type: "links" | "account"; links: { label: string; href: string }[]; linksLoggedIn: { label: string; href: string }[] }[] {
  if (!Array.isArray(v)) return [];
  return v.slice(0, 4).map((c) => {
    const o = (c ?? {}) as Record<string, unknown>;
    return {
      title: String(o.title ?? "").trim().slice(0, 60),
      type: o.type === "account" ? ("account" as const) : ("links" as const),
      links: cleanFooterLinks(o.links),
      linksLoggedIn: cleanFooterLinks(o.linksLoggedIn),
    };
  });
}

function cleanDiscountType(v: unknown): "percent" | "fixed" {
  return v === "fixed" ? "fixed" : "percent";
}

function cleanDiscountValue(v: unknown, type: "percent" | "fixed"): number {
  const n = Math.max(0, Math.round(Number(v) || 0));
  return type === "percent" ? Math.min(90, n) : n;
}

function defaultFlashSale() {
  return {
    active: true,
    title: "Flash Sale",
    subtitle: "",
    discountText: "Up To 70% Off",
    discountType: "percent" as const,
    discountValue: 0,
    startsAt: undefined,
    endsAt: new Date(Date.now() + 3 * 86400000),
    buttonText: "Shop Sale Now",
    buttonLink: "/shop?sale=flash",
    bannerImage: "",
    productIds: [] as string[],
    categories: [] as string[],
  };
}

function defaultFreeShipping() {
  return {
    active: false,
    endsAt: undefined,
    allProducts: false,
    productIds: [] as string[],
  };
}

function defaultSummerSale() {
  return {
    active: true,
    title: "Summer Sale",
    subtitle: "Beat the heat with fresh summer styles",
    discountText: "Up To 50% Off",
    discountType: "percent" as const,
    discountValue: 0,
    startsAt: undefined,
    endsAt: new Date(Date.now() + 14 * 86400000),
    buttonText: "Shop Summer Sale",
    buttonLink: "/shop?sale=summer",
    bannerImage: "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?q=80&w=1600&auto=format&fit=crop",
    themeColor: "#f59e0b",
    productIds: [] as string[],
    categories: [] as string[],
  };
}

function defaultBlackFriday() {
  return {
    active: false,
    title: "Black Friday",
    subtitle: "The biggest deals of the year",
    discountText: "Up To 50% Off",
    discountType: "percent" as const,
    discountValue: 0,
    startsAt: undefined,
    endsAt: undefined,
    buttonText: "Shop Black Friday",
    buttonLink: "/shop?sale=black-friday",
    bannerImage: "",
    themeColor: "#111827",
    productIds: [] as string[],
    categories: [] as string[],
  };
}

function cleanStringList(v: unknown, limit = 50): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const x of v) {
    const s = String(x ?? "").trim();
    if (s && !out.includes(s)) out.push(s);
    if (out.length >= limit) break;
  }
  return out;
}

function cleanHex(v: unknown, fallback: string): string {
  const s = String(v ?? "").trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback;
}

function toDateTimeLocal(d?: Date | string | null) {
  if (!d) return "";
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

export function publicSettings(doc: {
  shipping?: Record<string, unknown>;
  freeShipping?: Record<string, unknown>;
  flashSale?: Record<string, unknown>;
  summerSale?: Record<string, unknown>;
  blackFriday?: Record<string, unknown>;
  payment?: Record<string, unknown>;
  heroSlides?: unknown[];
  announcementBar?: Record<string, unknown>;
  trustBadges?: unknown[];
  headings?: Record<string, unknown>;
  footer?: Record<string, unknown>;
  promoTiles?: unknown[];
}) {
  const sh = (doc.shipping ?? {}) as Record<string, unknown>;
  const fr = (doc.freeShipping ?? {}) as Record<string, unknown>;
  const fs = (doc.flashSale ?? {}) as Record<string, unknown>;
  const ss = (doc.summerSale ?? {}) as Record<string, unknown>;
  const bf = (doc.blackFriday ?? {}) as Record<string, unknown>;
  const pm = (doc.payment ?? {}) as Record<string, unknown>;
  const wn = (pm.walletNumbers ?? {}) as Record<string, unknown>;
  const bd = (pm.bankDetails ?? {}) as Record<string, unknown>;
  const ab = (doc.announcementBar ?? {}) as Record<string, unknown>;
  const hd = (doc.headings ?? {}) as Record<string, unknown>;
  const ft = (doc.footer ?? {}) as Record<string, unknown>;
  const saleBlock = (
    raw: Record<string, unknown>,
    fallback: { title: string; discountText: string; buttonText: string; buttonLink: string }
  ) => ({
    active: !!raw.active,
    title: String(raw.title ?? fallback.title),
    subtitle: String(raw.subtitle ?? ""),
    discountText: String(raw.discountText ?? fallback.discountText),
    discountType: raw.discountType === "fixed" ? "fixed" : "percent",
    discountValue: Math.max(0, Number(raw.discountValue ?? 0) || 0),
    startsAt: raw.startsAt ? new Date(raw.startsAt as string).toISOString() : null,
    endsAt: raw.endsAt ? new Date(raw.endsAt as string).toISOString() : null,
    buttonText: String(raw.buttonText ?? fallback.buttonText),
    buttonLink: String(raw.buttonLink ?? fallback.buttonLink),
    productIds: cleanStringList(raw.productIds),
    categories: cleanStringList(raw.categories),
  });
  return {
    shipping: {
      insideDhaka: Math.max(0, Number(sh.insideDhaka ?? 70) || 0),
      outsideDhaka: Math.max(0, Number(sh.outsideDhaka ?? 120) || 0),
    },
    freeShipping: {
      active: !!fr.active,
      endsAt: fr.endsAt ? new Date(fr.endsAt as string).toISOString() : null,
      allProducts: !!fr.allProducts,
      productIds: cleanStringList(fr.productIds),
    },
    flashSale: {
      ...saleBlock(fs, {
        title: "Flash Sale",
        discountText: "Up To 70% Off",
        buttonText: "Shop Sale Now",
        buttonLink: "/shop?sale=flash",
      }),
      bannerImage: String(fs.bannerImage ?? ""),
    },
    summerSale: {
      ...saleBlock(ss, {
        title: "Summer Sale",
        discountText: "Up To 50% Off",
        buttonText: "Shop Summer Sale",
        buttonLink: "/shop?sale=summer",
      }),
      bannerImage: String(ss.bannerImage ?? ""),
      themeColor: cleanHex(ss.themeColor, "#f59e0b"),
    },
    blackFriday: {
      ...saleBlock(bf, {
        title: "Black Friday",
        discountText: "Up To 50% Off",
        buttonText: "Shop Black Friday",
        buttonLink: "/shop?sale=black-friday",
      }),
      bannerImage: String(bf.bannerImage ?? ""),
      themeColor: cleanHex(bf.themeColor, "#111827"),
    },
    payment: {
      pointsRate: Math.min(1000, Math.max(0.01, Math.round((Number(pm.pointsRate ?? 1) || 1) * 100) / 100)),
      walletNumbers: {
        bkash: String(wn.bkash ?? "").trim().slice(0, 30),
        nagad: String(wn.nagad ?? "").trim().slice(0, 30),
        rocket: String(wn.rocket ?? "").trim().slice(0, 30),
      },
      bankDetails: {
        bankName: String(bd.bankName ?? "").trim().slice(0, 80),
        accountName: String(bd.accountName ?? "").trim().slice(0, 80),
        accountNumber: String(bd.accountNumber ?? "").trim().slice(0, 30),
        branch: String(bd.branch ?? "").trim().slice(0, 80),
        routingNumber: String(bd.routingNumber ?? "").trim().slice(0, 30),
      },
    },
    heroSlides: Array.isArray(doc.heroSlides) ? doc.heroSlides : [],
    announcementBar: {
      active: !!ab.active,
      text: String(ab.text ?? ""),
      link: String(ab.link ?? "/shop"),
    },
    trustBadges: Array.isArray(doc.trustBadges) ? doc.trustBadges : [],
    headings: {
      categoriesTitle: String(hd.categoriesTitle ?? "Shop by Categories"),
      newArrivalsTitle: String(hd.newArrivalsTitle ?? "New Arrivals"),
      bestSellersTitle: String(hd.bestSellersTitle ?? "Best Sellers"),
    },
    footer: {
      aboutText: String(ft.aboutText ?? ""),
      copyrightText: String(ft.copyrightText ?? ""),
      columns: cleanFooterColumns(ft.columns),
    },
    promoTiles: Array.isArray(doc.promoTiles) ? doc.promoTiles : [],
  };
}

export { DEFAULT_TRUST_BADGES, DEFAULT_PROMO_TILES } from "@/lib/siteContent";

export async function GET() {
  try {
    // Staff may read settings (their pages need it); writes are filtered
    // by section in PUT. The settings document holds no secrets.
    const ctx = await getAuthContext();
    if (!ctx || (ctx.role !== "admin" && ctx.role !== "administration")) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    await connectDB();
    let doc = await SiteSettings.findOne({ key: "site" }).lean();
    if (!doc) {
      const created = await SiteSettings.create({
        key: "site",
        freeShipping: defaultFreeShipping(),
        flashSale: defaultFlashSale(),
        summerSale: defaultSummerSale(),
        blackFriday: defaultBlackFriday(),
        heroSlides: [],
      });
      doc = created.toObject();
    }
    const local = (d?: Date | string | null) => toDateTimeLocal(d);
    const sale = (key: "flashSale" | "summerSale" | "blackFriday") =>
      (doc as unknown as Record<string, { endsAt?: Date | string; startsAt?: Date | string } | undefined>)[key];
    return NextResponse.json({
      ...publicSettings(doc as unknown as { flashSale?: Record<string, unknown>; summerSale?: Record<string, unknown>; blackFriday?: Record<string, unknown>; heroSlides?: unknown[] }),
      freeShippingEndsAtLocal: local(
        (doc.freeShipping as { endsAt?: Date | string } | undefined)?.endsAt
      ),
      flashSaleEndsAtLocal: local(sale("flashSale")?.endsAt),
      flashSaleStartsAtLocal: local(sale("flashSale")?.startsAt),
      summerSaleEndsAtLocal: local(sale("summerSale")?.endsAt),
      summerSaleStartsAtLocal: local(sale("summerSale")?.startsAt),
      blackFridayEndsAtLocal: local(sale("blackFriday")?.endsAt),
      blackFridayStartsAtLocal: local(sale("blackFriday")?.startsAt),
    });
  } catch (e) {
    console.error("admin settings get error", e);
    return NextResponse.json({ error: "Failed to load settings." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const ctx = await getAuthContext();
    if (!ctx || (ctx.role !== "admin" && ctx.role !== "administration")) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    const body = await req.json();
    // Staff may only save the sections the admin gave them.
    if (ctx.role === "administration") {
      const denied = Object.keys(body).filter(
        (k) => SETTINGS_SECTIONS[k] && !ctx.permissions.includes(SETTINGS_SECTIONS[k])
      );
      if (denied.length > 0) {
        return NextResponse.json(
          { error: `You don't have access to: ${denied.join(", ")}.` },
          { status: 403 }
        );
      }
    }
    await connectDB();
    // Merge sale blocks with the stored values so a partial update (e.g.
    // only the discount text) can never wipe active/endsAt/product picks.
    const stored = await SiteSettings.findOne({ key: "site" }).lean();
    const storedShipping = ((stored?.shipping ?? {}) as Record<string, unknown>);
    const storedFree = ((stored?.freeShipping ?? {}) as Record<string, unknown>);
    const storedFlash = ((stored?.flashSale ?? {}) as Record<string, unknown>);
    const storedSummer = ((stored?.summerSale ?? {}) as Record<string, unknown>);
    const storedBlack = ((stored?.blackFriday ?? {}) as Record<string, unknown>);
    const cleanSaleBlock = (
      incoming: Record<string, unknown> | undefined,
      storedBlock: Record<string, unknown>,
      fallback: { title: string; discountText: string; buttonText: string; buttonLink: string }
    ) => {
      if (!incoming) return undefined;
      const type = cleanDiscountType(incoming.discountType ?? storedBlock.discountType);
      return {
        active: incoming.active !== undefined ? !!incoming.active : !!storedBlock.active,
        title: String(incoming.title ?? storedBlock.title ?? fallback.title),
        subtitle: String(incoming.subtitle ?? storedBlock.subtitle ?? ""),
        discountText: String(incoming.discountText ?? storedBlock.discountText ?? fallback.discountText),
        discountType: type,
        discountValue: cleanDiscountValue(
          incoming.discountValue ?? storedBlock.discountValue,
          type
        ),
        startsAt:
          incoming.startsAt === "" || incoming.startsAt === null
            ? null
            : incoming.startsAt
              ? new Date(incoming.startsAt as string)
              : (storedBlock.startsAt as Date | undefined),
        endsAt:
          incoming.endsAt === "" || incoming.endsAt === null
            ? null
            : incoming.endsAt
              ? new Date(incoming.endsAt as string)
              : (storedBlock.endsAt as Date | undefined),
        buttonText: String(incoming.buttonText ?? storedBlock.buttonText ?? fallback.buttonText),
        buttonLink: String(incoming.buttonLink ?? storedBlock.buttonLink ?? fallback.buttonLink),
        productIds:
          incoming.productIds !== undefined
            ? cleanStringList(incoming.productIds)
            : cleanStringList(storedBlock.productIds),
        categories:
          incoming.categories !== undefined
            ? cleanStringList(incoming.categories)
            : cleanStringList(storedBlock.categories),
      };
    };
    const update: Record<string, unknown> = {};
    if (body.freeShipping) {
      const fr = body.freeShipping as Record<string, unknown>;
      update.freeShipping = {
        active: fr.active !== undefined ? !!fr.active : !!storedFree.active,
        // Empty string clears the end date (campaign runs until switched off).
        // null (not undefined) so $set actually clears the stored value.
        endsAt:
          fr.endsAt === "" || fr.endsAt === null
            ? null
            : fr.endsAt
              ? new Date(fr.endsAt as string)
              : (storedFree.endsAt as Date | undefined),
        allProducts: fr.allProducts !== undefined ? !!fr.allProducts : !!storedFree.allProducts,
        productIds: fr.productIds !== undefined ? cleanStringList(fr.productIds) : cleanStringList(storedFree.productIds),
      };
    }
    if (body.shipping) {
      const sp = body.shipping as Record<string, unknown>;
      update.shipping = {
        insideDhaka:
          sp.insideDhaka !== undefined && sp.insideDhaka !== null && sp.insideDhaka !== ""
            ? Math.max(0, Math.round(Number(sp.insideDhaka)) || 0)
            : Math.max(0, Number(storedShipping.insideDhaka ?? 70) || 0),
        outsideDhaka:
          sp.outsideDhaka !== undefined && sp.outsideDhaka !== null && sp.outsideDhaka !== ""
            ? Math.max(0, Math.round(Number(sp.outsideDhaka)) || 0)
            : Math.max(0, Number(storedShipping.outsideDhaka ?? 120) || 0),
      };
    }
    if (body.flashSale) {
      const built = cleanSaleBlock(body.flashSale as Record<string, unknown>, storedFlash, {
        title: "Flash Sale",
        discountText: "Up To 70% Off",
        buttonText: "Shop Sale Now",
        buttonLink: "/shop?sale=flash",
      });
      if (built) {
        update.flashSale = {
          ...built,
          bannerImage: String(
            (body.flashSale as Record<string, unknown>).bannerImage ?? storedFlash.bannerImage ?? ""
          ).trim(),
        };
      }
    }
    if (body.summerSale) {
      const built = cleanSaleBlock(body.summerSale as Record<string, unknown>, storedSummer, {
        title: "Summer Sale",
        discountText: "Up To 50% Off",
        buttonText: "Shop Summer Sale",
        buttonLink: "/shop?sale=summer",
      });
      if (built) {
        update.summerSale = {
          ...built,
          bannerImage: String(
            (body.summerSale as Record<string, unknown>).bannerImage ?? storedSummer.bannerImage ?? ""
          ).trim(),
          themeColor: cleanHex(
            (body.summerSale as Record<string, unknown>).themeColor ?? (storedSummer.themeColor as string | undefined),
            "#f59e0b"
          ),
        };
      }
    }
    if (body.blackFriday) {
      const built = cleanSaleBlock(body.blackFriday as Record<string, unknown>, storedBlack, {
        title: "Black Friday",
        discountText: "Up To 50% Off",
        buttonText: "Shop Black Friday",
        buttonLink: "/shop?sale=black-friday",
      });
      if (built) {
        update.blackFriday = {
          ...built,
          bannerImage: String(
            (body.blackFriday as Record<string, unknown>).bannerImage ?? storedBlack.bannerImage ?? ""
          ).trim(),
          themeColor: cleanHex(
            (body.blackFriday as Record<string, unknown>).themeColor ?? (storedBlack.themeColor as string | undefined),
            "#111827"
          ),
        };
      }
    }
    if (body.payment) {
      const pm = body.payment as Record<string, unknown>;
      const wn = (pm.walletNumbers ?? {}) as Record<string, unknown>;
      const bd = (pm.bankDetails ?? {}) as Record<string, unknown>;
      const storedPm = ((stored?.payment ?? {}) as Record<string, unknown>);
      const storedWn = ((storedPm.walletNumbers ?? {}) as Record<string, unknown>);
      const storedBd = ((storedPm.bankDetails ?? {}) as Record<string, unknown>);
      const rateRaw =
        pm.pointsRate !== undefined ? Number(pm.pointsRate) : Number(storedPm.pointsRate ?? 1);
      update.payment = {
        pointsRate: Math.min(
          1000,
          Math.max(0.01, Math.round((rateRaw || 1) * 100) / 100)
        ),
        walletNumbers: {
          bkash: String(wn.bkash ?? storedWn.bkash ?? "").trim().slice(0, 30),
          nagad: String(wn.nagad ?? storedWn.nagad ?? "").trim().slice(0, 30),
          rocket: String(wn.rocket ?? storedWn.rocket ?? "").trim().slice(0, 30),
        },
        bankDetails: {
          bankName: String(bd.bankName ?? storedBd.bankName ?? "").trim().slice(0, 80),
          accountName: String(bd.accountName ?? storedBd.accountName ?? "").trim().slice(0, 80),
          accountNumber: String(bd.accountNumber ?? storedBd.accountNumber ?? "").trim().slice(0, 30),
          branch: String(bd.branch ?? storedBd.branch ?? "").trim().slice(0, 80),
          routingNumber: String(bd.routingNumber ?? storedBd.routingNumber ?? "").trim().slice(0, 30),
        },
      };
    }
    if (Array.isArray(body.heroSlides)) {
      update.heroSlides = (body.heroSlides as Record<string, unknown>[])
        .slice(0, 5)
        .map((s, i) => ({
          image: String(s.image ?? "").trim(),
          title: String(s.title ?? ""),
          subtitle: String(s.subtitle ?? ""),
          buttonText: String(s.buttonText ?? "Shop Now"),
          buttonLink: String(s.buttonLink ?? "/shop"),
          order: i,
        }))
        .filter((s) => s.image);
    }
    if (body.announcementBar) {
      const a = body.announcementBar as Record<string, unknown>;
      update.announcementBar = {
        active: !!a.active,
        text: String(a.text ?? ""),
        link: String(a.link ?? "/shop"),
      };
    }
    if (Array.isArray(body.trustBadges)) {
      update.trustBadges = (body.trustBadges as Record<string, unknown>[])
        .slice(0, 4)
        .map((t) => ({
          icon: String(t.icon ?? ""),
          title: String(t.title ?? ""),
          sub: String(t.sub ?? ""),
        }))
        .filter((t) => t.title);
    }
    if (body.headings) {
      const h = body.headings as Record<string, unknown>;
      update.headings = {
        categoriesTitle: String(h.categoriesTitle ?? "Shop by Categories"),
        newArrivalsTitle: String(h.newArrivalsTitle ?? "New Arrivals"),
        bestSellersTitle: String(h.bestSellersTitle ?? "Best Sellers"),
      };
    }
    if (body.footer) {
      const f = body.footer as Record<string, unknown>;
      update.footer = {
        aboutText: String(f.aboutText ?? "").slice(0, 500),
        copyrightText: String(f.copyrightText ?? "").slice(0, 300),
        columns: cleanFooterColumns(f.columns),
      };
    }
    if (Array.isArray(body.promoTiles)) {
      update.promoTiles = (body.promoTiles as Record<string, unknown>[])
        .slice(0, 4)
        .map((t, i) => ({
          image: String(t.image ?? "").trim(),
          title: String(t.title ?? ""),
          subtitle: String(t.subtitle ?? ""),
          buttonText: String(t.buttonText ?? "Shop Now"),
          buttonLink: String(t.buttonLink ?? "/shop"),
          bg: String(t.bg ?? "").trim(),
          active: t.active !== false,
          order: i,
        }))
        .filter((t) => t.title);
    }
    const doc = await SiteSettings.findOneAndUpdate(
      { key: "site" },
      { $set: update },
      { upsert: true, new: true }
    ).lean();
    return NextResponse.json({
      ok: true,
      ...publicSettings(doc as unknown as { flashSale?: Record<string, unknown>; summerSale?: Record<string, unknown>; blackFriday?: Record<string, unknown>; heroSlides?: unknown[] }),
    });
  } catch (e) {
    console.error("admin settings save error", e);
    return NextResponse.json({ error: "Failed to save settings." }, { status: 500 });
  }
}
