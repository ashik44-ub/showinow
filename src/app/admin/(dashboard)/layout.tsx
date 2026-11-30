import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { ADMIN_SECTIONS, sectionKeyForPath } from "@/lib/roles";
import { connectDB } from "@/lib/db";
import { ContactMessage } from "@/models/ContactMessage";
import { Order } from "@/models/Order";
import NavBadge from "@/components/NavBadge";
import SignOutButton from "@/components/SignOutButton";

export const dynamic = "force-dynamic";

const NAV: { label: string; href: string; section: string; badge?: "messages" | "orders" }[] = [
  { label: "📊 Dashboard", href: "/admin", section: "dashboard" },
  { label: "🛍️ Products", href: "/admin/products", section: "products" },
  { label: "📦 Orders", href: "/admin/orders", section: "orders", badge: "orders" },
  { label: "🚚 Shipping", href: "/admin/shipping", section: "shipping" },
  { label: "🎁 Free Shipping", href: "/admin/free-shipping", section: "free-shipping" },
  { label: "💳 Payment Settings", href: "/admin/payment-settings", section: "payment-settings" },
  { label: "🔔 Purchase Popups", href: "/admin/purchase-popups", section: "purchase-popups" },
  { label: "👥 Customers", href: "/admin/customers", section: "customers" },
  { label: "👤 Users & Roles", href: "/admin/users", section: "users" },
  { label: "🗂️ Categories", href: "/admin/categories", section: "categories" },
  { label: "⚡ Flash Sale", href: "/admin/flash-sale", section: "flash-sale" },
  { label: "☀️ Summer Sale", href: "/admin/summer-sale", section: "summer-sale" },
  { label: "🖤 Black Friday", href: "/admin/black-friday", section: "black-friday" },
  { label: "🖼️ Hero Slides", href: "/admin/hero-slides", section: "hero-slides" },
  { label: "🎟️ Coupons", href: "/admin/coupons", section: "coupons" },
  { label: "✏️ Site Content", href: "/admin/site-content", section: "site-content" },
  { label: "🦶 Footer", href: "/admin/footer", section: "footer" },
  { label: "📄 Pages", href: "/admin/pages", section: "pages" },
  { label: "🚀 Landing Pages", href: "/admin/landing-pages", section: "landing-pages" },
  { label: "✉️ Messages", href: "/admin/messages", section: "messages", badge: "messages" },
  { label: "🌐 View Store", href: "/", section: "view-store" },
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/admin/login");
  if (ctx.role === "customer") redirect("/");
  // Second layer (the edge proxy is the first): re-check the section
  // against the fresh DB permissions. A staff user opening a section they
  // were not given lands on their first allowed section instead.
  if (ctx.role === "administration") {
    const path = (await headers()).get("x-admin-path") ?? "";
    const key = path ? sectionKeyForPath(path) : null;
    if (key && key !== "view-store" && !ctx.permissions.includes(key)) {
      const first = ADMIN_SECTIONS.find((s) => ctx.permissions.includes(s.key));
      redirect(first ? first.path : "/");
    }
  }
  const nav =
    ctx.role === "admin"
      ? NAV
      : NAV.filter((n) => n.section === "view-store" || ctx.permissions.includes(n.section));
  const session = ctx.session;
  // Sidebar badge counts, fresh on every navigation. `viewed: { $ne: true }`
  // counts orders created before the `viewed` field existed as new.
  let badgeCounts = { unreadMessages: 0, newOrders: 0 };
  try {
    await connectDB();
    const [newOrders, unreadMessages] = await Promise.all([
      Order.countDocuments({ viewed: { $ne: true } }),
      ctx.role === "admin" ? ContactMessage.countDocuments({ read: false }) : Promise.resolve(0),
    ]);
    badgeCounts = { unreadMessages, newOrders };
  } catch {
    badgeCounts = { unreadMessages: 0, newOrders: 0 };
  }
  const badgeFor = (n: (typeof NAV)[number]) =>
    n.badge === "messages" ? badgeCounts.unreadMessages : n.badge === "orders" ? badgeCounts.newOrders : 0;
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      {/* Mobile admin nav — the desktop sidebar is hidden on phones, so
          every admin page is reachable from here too. */}
      <nav className="mb-6 flex gap-2 overflow-x-auto pb-1 md:hidden">
        {nav.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className="flex shrink-0 items-center gap-2 rounded-full border bg-white px-4 py-2 text-sm font-semibold hover:border-orange-600 hover:text-orange-700"
          >
            {n.label}
            {n.badge && <NavBadge kind={n.badge} initial={badgeFor(n)} />}
          </Link>
        ))}
      </nav>
      <div className="flex gap-6">
      <aside className="hidden w-56 shrink-0 md:block">
        <div className="sticky top-24 rounded-2xl border border-zinc-100 bg-white p-4 shadow-sm">
          <p className="px-2 text-lg font-black">
            aa<span className="text-orange-600">trend</span> <span className="text-sm font-medium text-zinc-400">Admin</span>
          </p>
          <nav className="mt-4 space-y-1">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-orange-50 hover:text-orange-700">
                {n.label}
                {n.badge && <NavBadge kind={n.badge} initial={badgeFor(n)} />}
              </Link>
            ))}
          </nav>
          <div className="mt-4 border-t pt-4">
            <p className="px-3 text-xs text-zinc-500">{session?.user?.email}</p>
            <p className="px-3 text-xs font-semibold capitalize text-orange-600">{ctx.role}</p>
            <div className="mt-2 px-1"><SignOutButton /></div>
          </div>
        </div>
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
