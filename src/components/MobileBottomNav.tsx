"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCart, useWishlist } from "@/lib/store";

/**
 * Mobile-only bottom navigation, styled like the floating pill reference:
 * a dark rounded-full bar floating above the content, four icons only
 * (Home / Cart / Wishlist / Profile), the active one in a bright green
 * circle. Fixed to the bottom below the `md` breakpoint; hidden on
 * desktop and on admin pages (the admin has its own mobile nav).
 * Search lives in the mobile header row, so it is not repeated here.
 *
 * Icons are inline SVGs (not emoji): every icon is the same 24px outline
 * drawn in currentColor, so all four render the same size and in white —
 * emoji glyphs rendered at different sizes and in their own colours
 * (blue cart, purple person).
 */
const ICONS: Record<string, React.ReactNode> = {
  home: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden="true">
      <path d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12" />
      <path d="M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75" />
    </svg>
  ),
  cart: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden="true">
      <path d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z" />
    </svg>
  ),
  heart: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden="true">
      <path d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" />
    </svg>
  ),
  user: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden="true">
      <path d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
      <path d="M4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
    </svg>
  ),
};
export default function MobileBottomNav() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { count } = useCart();
  const { slugs } = useWishlist();

  if (pathname?.startsWith("/admin")) return null;

  const profileHref = session?.user ? "/account" : "/login";
  const items = [
    { label: "Home", href: "/", icon: ICONS.home, active: pathname === "/" },
    {
      label: "Cart",
      href: "/cart",
      icon: ICONS.cart,
      active: pathname === "/cart" || pathname === "/checkout",
      badge: count,
    },
    {
      label: "Wishlist",
      href: "/wishlist",
      icon: ICONS.heart,
      active: pathname === "/wishlist",
      badge: slugs.length,
    },
    {
      label: "Profile",
      href: profileHref,
      icon: ICONS.user,
      active:
        pathname === "/account" ||
        pathname?.startsWith("/account") ||
        pathname === "/login" ||
        pathname === "/register" ||
        pathname === "/orders",
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-4 bottom-4 z-40 mx-auto max-w-md rounded-full bg-zinc-900 pb-[env(safe-area-inset-bottom)] shadow-[0_8px_30px_rgba(0,0,0,0.35)] md:hidden"
    >
      <div className="grid grid-cols-4 px-2 py-2">
        {items.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            aria-label={item.label}
            aria-current={item.active ? "page" : undefined}
            className="flex items-center justify-center"
          >
            <span
              className={`relative flex h-11 w-11 items-center justify-center rounded-full leading-none transition-colors ${
                item.active ? "bg-lime-500 text-white" : "text-white hover:text-lime-400"
              }`}
            >
              {item.icon}
              {typeof item.badge === "number" && item.badge > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-orange-600 px-1 text-[10px] font-bold text-white">
                  {item.badge > 99 ? "99+" : item.badge}
                </span>
              )}
            </span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
