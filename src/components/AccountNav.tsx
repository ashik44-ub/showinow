"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Account-area navigation — the Rokomari-style sidebar, aatrend's own
 * sections only (no eBook Library, Bookshelf, Balance, Points or bKash).
 *
 * Desktop: a white-card sidebar on the left. Mobile (<768px): the same
 * links as a horizontal scrollable tab bar above the content — no
 * horizontal page overflow, nothing hidden behind the bottom nav.
 */
const ITEMS = [
  { label: "My Account", href: "/account", icon: "👤" },
  { label: "My Orders", href: "/account/orders", icon: "📦" },
  { label: "Address & Contact Info", href: "/account/address", icon: "📍" },
  { label: "My Wishlist", href: "/wishlist", icon: "♡" },
  { label: "Payment Info", href: "/account/payments", icon: "💳" },
];

export function accountNavItems() {
  return ITEMS;
}

export default function AccountNav() {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/account" ? pathname === "/account" : pathname === href || pathname?.startsWith(href + "/");

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden md:block">
        <div className="sticky top-24 overflow-hidden rounded-2xl border border-zinc-100 bg-white shadow-sm">
          <p className="border-b px-5 py-4 text-sm font-bold text-zinc-500">My Account</p>
          <nav className="p-2">
            {ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                  isActive(item.href)
                    ? "bg-orange-50 text-orange-700"
                    : "text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                <span className="w-5 text-center text-base">{item.icon}</span>
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </aside>

      {/* Mobile tab bar — horizontal scroll, same links (static: the site
          header is already sticky, so a sticky bar here would slide under it). */}
      <nav
        aria-label="Account sections"
        className="-mx-4 flex gap-2 overflow-x-auto bg-white px-4 py-2 md:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive(item.href) ? "page" : undefined}
            className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold whitespace-nowrap ${
              isActive(item.href)
                ? "border-orange-600 bg-orange-600 text-white"
                : "border-zinc-200 bg-white text-zinc-700"
            }`}
          >
            {item.icon} {item.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
