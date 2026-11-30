import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import { LandingPage } from "@/models/LandingPage";
import LandingProductCard, { type LandingCardProduct } from "@/components/LandingProductCard";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    await connectDB();
    const page = await LandingPage.findOne({ slug, isActive: true }).lean();
    if (page) {
      return {
        title: `${page.title} | aatrend`,
        description: page.subtitle || page.title,
      };
    }
  } catch {
    // Fall through to the default title.
  }
  return { title: "aatrend" };
}

export default async function LandingPageView({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await connectDB();
  const page = await LandingPage.findOne({ slug, isActive: true })
    .populate("products", "name slug price images stock status")
    .lean();
  if (!page) notFound();
  // Products deleted from the shop since the admin picked them populate
  // as null — drop them so the page never shows a broken card.
  const products = ((page.products ?? []) as unknown[]).filter(
    (p): p is LandingCardProduct => !!p && typeof p === "object" && "slug" in p
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <p className="text-sm text-zinc-500">
        <Link href="/" className="hover:underline">
          Home
        </Link>{" "}
        / <span className="text-zinc-800">{page.title}</span>
      </p>

      {page.heroImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={page.heroImage} alt={page.title} className="mt-4 h-64 w-full rounded-2xl object-cover sm:h-96" />
      ) : null}

      <h1 className="mt-6 text-3xl font-black sm:text-4xl">{page.title}</h1>
      {page.subtitle ? <p className="mt-2 text-lg text-zinc-600">{page.subtitle}</p> : null}
      {page.content ? (
        <p className="mt-4 max-w-3xl whitespace-pre-line leading-relaxed text-zinc-700">{page.content}</p>
      ) : null}

      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href={page.buttonLink || "/shop"}
          className="rounded-full bg-orange-600 px-8 py-3 text-sm font-bold text-white hover:bg-orange-700"
        >
          {page.buttonText || "Shop Now"}
        </Link>
        <Link
          href="/shop"
          className="rounded-full border border-zinc-300 bg-white px-8 py-3 text-sm font-bold text-zinc-700 hover:border-orange-600 hover:text-orange-600"
        >
          View All Products →
        </Link>
      </div>

      {products.length > 0 && (
        <section className="mt-12">
          <h2 className="text-2xl font-black">Featured products</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((p) => (
              <LandingProductCard key={String(p._id)} p={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
