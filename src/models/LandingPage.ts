import mongoose, { Schema, type Document, type Model } from "mongoose";

/**
 * Admin-created landing pages. The public URL is /p/<slug> — the admin
 * can change the slug at any time (the old link then stops working).
 * Inactive pages are hidden from the public site (404).
 */
export interface ILandingPage extends Document {
  title: string;
  slug: string;
  subtitle: string;
  heroImage: string;
  content: string;
  buttonText: string;
  buttonLink: string;
  isActive: boolean;
  /** Shop products featured on the page, in the order the admin picked them. */
  products: mongoose.Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const LandingPageSchema = new Schema<ILandingPage>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    subtitle: { type: String, default: "" },
    heroImage: { type: String, default: "" },
    content: { type: String, default: "" },
    buttonText: { type: String, default: "Shop Now" },
    buttonLink: { type: String, default: "/shop" },
    isActive: { type: Boolean, default: true },
    products: [{ type: Schema.Types.ObjectId, ref: "Product", default: [] }],
  },
  { timestamps: true }
);

export const LandingPage: Model<ILandingPage> =
  mongoose.models.LandingPage ?? mongoose.model<ILandingPage>("LandingPage", LandingPageSchema);
