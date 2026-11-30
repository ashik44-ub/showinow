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

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await requireSection("landing-pages"))) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    const { id } = await params;
    const body = await req.json();
    await connectDB();
    const page = await LandingPage.findById(id);
    if (!page) return NextResponse.json({ error: "Landing page not found." }, { status: 404 });

    const patch: Record<string, unknown> = {};
    if (body.title !== undefined) {
      const title = clean(body.title);
      if (!title) return NextResponse.json({ error: "Title is required." }, { status: 400 });
      patch.title = title;
    }
    if (body.slug !== undefined) {
      const slug = slugify(clean(body.slug));
      if (!slug) return NextResponse.json({ error: "Link (slug) is required." }, { status: 400 });
      // The link can be changed freely — only block a slug another page uses.
      const clash = await LandingPage.findOne({ slug, _id: { $ne: id } });
      if (clash) {
        return NextResponse.json({ error: "A landing page with this link already exists." }, { status: 409 });
      }
      patch.slug = slug;
    }
    if (body.subtitle !== undefined) patch.subtitle = clean(body.subtitle);
    if (body.heroImage !== undefined) patch.heroImage = clean(body.heroImage);
    if (body.content !== undefined) patch.content = clean(body.content);
    if (body.buttonText !== undefined) patch.buttonText = clean(body.buttonText) || "Shop Now";
    if (body.buttonLink !== undefined) patch.buttonLink = clean(body.buttonLink) || "/shop";
    if (body.isActive !== undefined) patch.isActive = body.isActive === true;
    if (body.products !== undefined) patch.products = await validProductIds(body.products);

    const updated = await LandingPage.findByIdAndUpdate(id, patch, { new: true });
    return NextResponse.json({ ok: true, page: updated });
  } catch (e) {
    console.error("admin landing-page update error", e);
    return NextResponse.json({ error: "Failed to update landing page." }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await requireSection("landing-pages"))) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    const { id } = await params;
    await connectDB();
    await LandingPage.findByIdAndDelete(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("admin landing-page delete error", e);
    return NextResponse.json({ error: "Failed to delete landing page." }, { status: 500 });
  }
}
