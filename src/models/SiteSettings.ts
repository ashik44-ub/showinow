import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IHeroSlide {
  image: string;
  title: string;
  subtitle: string;
  buttonText: string;
  buttonLink: string;
  order: number;
}

export interface IFlashSale {
  active: boolean;
  title: string;
  subtitle: string;
  discountText: string;
  /** Discount the admin sets for this sale: percent (1–90) or fixed Taka. */
  discountType: "percent" | "fixed";
  discountValue: number;
  /** Optional start — empty means the sale starts as soon as it is switched on. */
  startsAt?: Date;
  endsAt?: Date;
  buttonText: string;
  buttonLink: string;
  /** Banner photo shown on the right of the home-page banner (empty = text only). */
  bannerImage: string;
  /** Product slugs hand-picked for the sale (empty = use categories). */
  productIds: string[];
  /** Whole categories/subcategories in the sale (used when productIds is empty). */
  categories: string[];
}

export interface ISummerSale {
  active: boolean;
  title: string;
  subtitle: string;
  discountText: string;
  /** Discount the admin sets for this sale: percent (1–90) or fixed Taka. */
  discountType: "percent" | "fixed";
  discountValue: number;
  /** Optional start — empty means the sale starts as soon as it is switched on. */
  startsAt?: Date;
  endsAt?: Date;
  buttonText: string;
  buttonLink: string;
  bannerImage: string;
  themeColor: string;
  /** Product slugs hand-picked for the sale (empty = use categories). */
  productIds: string[];
  /** Whole categories/subcategories in the sale (used when productIds is empty). */
  categories: string[];
}

/** Black Friday — the same shape as Summer Sale (banner, products, discount, time). */
export interface IBlackFridaySale extends ISummerSale {}

export interface ITrustBadge {
  icon: string;
  title: string;
  sub: string;
}

export interface IPromoTile {
  image: string;
  title: string;
  subtitle: string;
  buttonText: string;
  buttonLink: string;
  bg: string;
  active: boolean;
  order: number;
}

export interface IShipping {
  /** Delivery charge inside Dhaka (Taka). */
  insideDhaka: number;
  /** Delivery charge outside Dhaka (Taka). */
  outsideDhaka: number;
}

export interface IFreeShipping {
  active: boolean;
  /** Optional end date/time — empty means the campaign runs until switched off. */
  endsAt?: Date;
  /** When true, every product ships free. */
  allProducts: boolean;
  /** Product slugs that ship free (used when allProducts is false). */
  productIds: string[];
}

export interface IPurchasePopup {
  /** Show the "someone just bought" popup on the storefront. */
  enabled: boolean;
  /** Minutes between popup appearances (0–60). */
  intervalMinutes: number;
  /** Extra seconds added to the interval (0–59). Total interval is minutes*60 + seconds, min 10s. */
  intervalSeconds: number;
  /** How long one popup stays visible, in seconds (3–30). */
  displaySeconds: number;
}

/** Payment settings the admin manages: points value + wallet numbers + bank account. */
export interface IPaymentSettings {
  /** Taka value of one point at checkout (default 1 — "1 point = ৳1"). */
  pointsRate: number;
  /** The shop's own wallet numbers — customers send money to these. */
  walletNumbers: { bkash: string; nagad: string; rocket: string };
  /** The shop's bank account — customers pay to it via NPSB / online banking. */
  bankDetails: { bankName: string; accountName: string; accountNumber: string; branch: string; routingNumber: string };
}

export interface IFooterLink {
  label: string;
  /** Internal path ("/shop", "/shop?sort=newest") or full URL — or "__signout__" for the Sign Out button. */
  href: string;
}

export interface IFooterColumn {
  title: string;
  /** "links" = plain list; "account" = session-aware (links for logged-out visitors, linksLoggedIn for logged-in customers). */
  type: "links" | "account";
  links: IFooterLink[];
  linksLoggedIn: IFooterLink[];
}

export interface ISiteSettings extends Document {
  key: string;
  shipping: IShipping;
  freeShipping: IFreeShipping;
  purchasePopup: IPurchasePopup;
  flashSale: IFlashSale;
  summerSale: ISummerSale;
  blackFriday: IBlackFridaySale;
  payment: IPaymentSettings;
  heroSlides: IHeroSlide[];
  announcementBar: { active: boolean; text: string; link: string };
  trustBadges: ITrustBadge[];
  headings: { categoriesTitle: string; newArrivalsTitle: string; bestSellersTitle: string };
  footer: { aboutText: string; copyrightText: string; columns: IFooterColumn[] };
  promoTiles: IPromoTile[];
}

const ShippingSchema = new Schema<IShipping>(
  {
    insideDhaka: { type: Number, default: 70 },
    outsideDhaka: { type: Number, default: 120 },
  },
  { _id: false }
);

const FreeShippingSchema = new Schema<IFreeShipping>(
  {
    active: { type: Boolean, default: false },
    endsAt: { type: Date },
    allProducts: { type: Boolean, default: false },
    productIds: { type: [String], default: [] },
  },
  { _id: false }
);

const PurchasePopupSchema = new Schema<IPurchasePopup>(
  {
    enabled: { type: Boolean, default: true },
    intervalMinutes: { type: Number, default: 5 },
    intervalSeconds: { type: Number, default: 0 },
    displaySeconds: { type: Number, default: 8 },
  },
  { _id: false }
);

const PaymentSettingsSchema = new Schema<IPaymentSettings>(
  {
    pointsRate: { type: Number, default: 1 },
    walletNumbers: {
      type: new Schema(
        {
          bkash: { type: String, default: "" },
          nagad: { type: String, default: "" },
          rocket: { type: String, default: "" },
        },
        { _id: false }
      ),
      default: () => ({ bkash: "", nagad: "", rocket: "" }),
    },
    bankDetails: {
      type: new Schema(
        {
          bankName: { type: String, default: "" },
          accountName: { type: String, default: "" },
          accountNumber: { type: String, default: "" },
          branch: { type: String, default: "" },
          routingNumber: { type: String, default: "" },
        },
        { _id: false }
      ),
      default: () => ({ bankName: "", accountName: "", accountNumber: "", branch: "", routingNumber: "" }),
    },
  },
  { _id: false }
);

const HeroSlideSchema = new Schema<IHeroSlide>(
  {
    image: { type: String, required: true },
    title: { type: String, default: "" },
    subtitle: { type: String, default: "" },
    buttonText: { type: String, default: "Shop Now" },
    buttonLink: { type: String, default: "/shop" },
    order: { type: Number, default: 0 },
  },
  { _id: false }
);

const FlashSaleSchema = new Schema<IFlashSale>(
  {
    active: { type: Boolean, default: true },
    title: { type: String, default: "Flash Sale" },
    subtitle: { type: String, default: "" },
    discountText: { type: String, default: "Up To 70% Off" },
    discountType: { type: String, enum: ["percent", "fixed"], default: "percent" },
    discountValue: { type: Number, default: 0 },
    startsAt: { type: Date },
    endsAt: { type: Date },
    buttonText: { type: String, default: "Shop Sale Now" },
    buttonLink: { type: String, default: "/shop?sale=flash" },
    bannerImage: { type: String, default: "" },
    productIds: { type: [String], default: [] },
    categories: { type: [String], default: [] },
  },
  { _id: false }
);

const SummerSaleSchema = new Schema<ISummerSale>(
  {
    active: { type: Boolean, default: true },
    title: { type: String, default: "Summer Sale" },
    subtitle: { type: String, default: "" },
    discountText: { type: String, default: "Up To 50% Off" },
    discountType: { type: String, enum: ["percent", "fixed"], default: "percent" },
    discountValue: { type: Number, default: 0 },
    startsAt: { type: Date },
    endsAt: { type: Date },
    buttonText: { type: String, default: "Shop Summer Sale" },
    buttonLink: { type: String, default: "/shop?sale=summer" },
    bannerImage: { type: String, default: "" },
    themeColor: { type: String, default: "#f59e0b" },
    productIds: { type: [String], default: [] },
    categories: { type: [String], default: [] },
  },
  { _id: false }
);

const BlackFridaySchema = new Schema<IBlackFridaySale>(
  {
    active: { type: Boolean, default: false },
    title: { type: String, default: "Black Friday" },
    subtitle: { type: String, default: "" },
    discountText: { type: String, default: "Up To 50% Off" },
    discountType: { type: String, enum: ["percent", "fixed"], default: "percent" },
    discountValue: { type: Number, default: 0 },
    startsAt: { type: Date },
    endsAt: { type: Date },
    buttonText: { type: String, default: "Shop Black Friday" },
    buttonLink: { type: String, default: "/shop?sale=black-friday" },
    bannerImage: { type: String, default: "" },
    themeColor: { type: String, default: "#111827" },
    productIds: { type: [String], default: [] },
    categories: { type: [String], default: [] },
  },
  { _id: false }
);

const TrustBadgeSchema = new Schema<ITrustBadge>(
  {
    icon: { type: String, default: "" },
    title: { type: String, default: "" },
    sub: { type: String, default: "" },
  },
  { _id: false }
);

const PromoTileSchema = new Schema<IPromoTile>(
  {
    image: { type: String, default: "" },
    title: { type: String, default: "" },
    subtitle: { type: String, default: "" },
    buttonText: { type: String, default: "Shop Now" },
    buttonLink: { type: String, default: "/shop" },
    bg: { type: String, default: "" },
    active: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { _id: false }
);

const SiteSettingsSchema = new Schema<ISiteSettings>(
  {
    key: { type: String, required: true, unique: true },
    shipping: { type: ShippingSchema, default: () => ({}) },
    freeShipping: { type: FreeShippingSchema, default: () => ({}) },
    purchasePopup: { type: PurchasePopupSchema, default: () => ({}) },
    flashSale: { type: FlashSaleSchema, default: () => ({}) },
    summerSale: { type: SummerSaleSchema, default: () => ({}) },
    blackFriday: { type: BlackFridaySchema, default: () => ({}) },
    payment: { type: PaymentSettingsSchema, default: () => ({}) },
    heroSlides: { type: [HeroSlideSchema], default: [] },
    announcementBar: {
      type: new Schema(
        { active: { type: Boolean, default: false }, text: { type: String, default: "" }, link: { type: String, default: "/shop" } },
        { _id: false }
      ),
      default: () => ({ active: false, text: "", link: "/shop" }),
    },
    trustBadges: { type: [TrustBadgeSchema], default: [] },
    headings: {
      type: new Schema(
        {
          categoriesTitle: { type: String, default: "Shop by Categories" },
          newArrivalsTitle: { type: String, default: "New Arrivals" },
          bestSellersTitle: { type: String, default: "Best Sellers" },
        },
        { _id: false }
      ),
      default: () => ({}),
    },
    footer: {
      type: new Schema(
        {
          aboutText: { type: String, default: "" },
          copyrightText: { type: String, default: "" },
          columns: {
            type: [
              new Schema(
                {
                  title: { type: String, default: "" },
                  type: { type: String, enum: ["links", "account"], default: "links" },
                  links: {
                    type: [new Schema({ label: { type: String }, href: { type: String } }, { _id: false })],
                    default: [],
                  },
                  linksLoggedIn: {
                    type: [new Schema({ label: { type: String }, href: { type: String } }, { _id: false })],
                    default: [],
                  },
                },
                { _id: false }
              ),
            ],
            default: [],
          },
        },
        { _id: false }
      ),
      default: () => ({}),
    },
    promoTiles: { type: [PromoTileSchema], default: [] },
  },
  { timestamps: true }
);

export const SiteSettings: Model<ISiteSettings> =
  mongoose.models.SiteSettings ??
  mongoose.model<ISiteSettings>("SiteSettings", SiteSettingsSchema);
