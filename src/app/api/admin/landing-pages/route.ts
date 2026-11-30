import { NextResponse } from "next/server";
import { requireSection } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { LandingPage } from "@/models/LandingPage";
import { Product } from "@/models/Product";
import { slugify } from "@/lib/utils";

export const dynamic = "force-dynamic";

function clean(s: unknown): string {
  return String(s ?? "").trim();
}

/** Keep only product IDs that really exist, in the admin's order, no duplicates. */
async function validProductIds(ids: unknown): Promise<string[]> {
  if (!Array.isArray(ids)) return [];
  const wanted = [...new Set(ids.map((v) => String(v)).filter(Boolean))];
  if (wanted.length === 0) return [];
  const found = await Product.find({ _id: { $in: wanted } })
    .select("_id")
    .lean();
  const foundSet = new Set(found.map((p) => String(p._id)));
  return wanted.filter((id) => foundSet.has(id));
}

export async function GET() {
  try {
    if (!(await requireSection("landing-pages"))) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    await connectDB();
    const pages = await LandingPage.find({})
      .sort({ createdAt: -1 })
      .populate("products", "name slug price images")
      .lean();
    return NextResponse.json({ pages });
  } catch (e) {
    console.error("admin landing-pages list error", e);
    return NextResponse.json({ error: "Failed to load landing pages." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    if (!(await requireSection("landing-pages"))) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    const body = await req.json();
    const title = clean(body.title);
    if (!title) return NextResponse.json({ error: "Title is required." }, { status: 400 });
    const slug = slugify(clean(body.slug) || title);
    if (!slug) return NextResponse.json({ error: "Link (slug) is required." }, { status: 400 });
    await connectDB();
    const existing = await LandingPage.findOne({ slug });
    if (existing) {
      return NextResponse.json({ error: "A landing page with this link already exists." }, { status: 409 });
    }
    const page = await LandingPage.create({
      title,
      slug,
      subtitle: clean(body.subtitle),
      heroImage: clean(body.heroImage),
      content: clean(body.content),
      buttonText: clean(body.buttonText) || "Shop Now",
      buttonLink: clean(body.buttonLink) || "/shop",
      isActive: body.isActive !== false,
      products: await validProductIds(body.products),
    });
    return NextResponse.json({ ok: true, page });
  } catch (e) {
    console.error("admin landing-page create error", e);
    return NextResponse.json({ error: "Failed to create landing page." }, { status: 500 });
  }
}
