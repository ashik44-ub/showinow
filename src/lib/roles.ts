/**
 * Role + section rules shared by the Edge middleware and the server code.
 * This file must stay free of Node-only imports (no mongoose, no bcrypt)
 * so the middleware can use it.
 */
export type Role = "customer" | "administration" | "admin";

/** Every admin section, in sidebar order. `key` is what User.permissions stores. */
export interface AdminSection {
  key: string;
  label: string;
  path: string;
}

export const ADMIN_SECTIONS: AdminSection[] = [
  { key: "dashboard", label: "Dashboard", path: "/admin" },
  { key: "products", label: "Products", path: "/admin/products" },
  { key: "orders", label: "Orders", path: "/admin/orders" },
  { key: "shipping", label: "Shipping", path: "/admin/shipping" },
  { key: "free-shipping", label: "Free Shipping", path: "/admin/free-shipping" },
  { key: "payment-settings", label: "Payment Settings", path: "/admin/payment-settings" },
  { key: "purchase-popups", label: "Purchase Popups", path: "/admin/purchase-popups" },
  { key: "customers", label: "Customers", path: "/admin/customers" },
  { key: "users", label: "Users & Roles", path: "/admin/users" },
  { key: "categories", label: "Categories", path: "/admin/categories" },
  { key: "flash-sale", label: "Flash Sale", path: "/admin/flash-sale" },
  { key: "summer-sale", label: "Summer Sale", path: "/admin/summer-sale" },
  { key: "black-friday", label: "Black Friday", path: "/admin/black-friday" },
  { key: "hero-slides", label: "Hero Slides", path: "/admin/hero-slides" },
  { key: "coupons", label: "Coupons", path: "/admin/coupons" },
  { key: "site-content", label: "Site Content", path: "/admin/site-content" },
  { key: "footer", label: "Footer", path: "/admin/footer" },
  { key: "pages", label: "Pages", path: "/admin/pages" },
  { key: "landing-pages", label: "Landing Pages", path: "/admin/landing-pages" },
  { key: "messages", label: "Messages", path: "/admin/messages" },
];

/**
 * Sections the admin may hand to an "administration" user. Dashboard and
 * Users & Roles stay admin-only: a staff user must never be able to grant
 * themselves (or anyone) more access.
 */
export const STAFF_SELECTABLE_SECTIONS = ADMIN_SECTIONS.filter(
  (s) => s.key !== "dashboard" && s.key !== "users"
);

/** Legacy staff set (before per-user permissions): what staff could use. */
export const DEFAULT_ADMINISTRATION_PERMISSIONS = [
  "products",
  "orders",
  "shipping",
  "free-shipping",
  "purchase-popups",
];

/** Admin sections an "administration" user may open. Everything else is admin-only. */
export const ADMINISTRATION_PATHS = [
  "/admin/products",
  "/admin/orders",
  "/admin/shipping",
  "/admin/free-shipping",
  "/admin/purchase-popups",
];

/**
 * The sections a user may actually use. Admin = everything. An
 * "administration" user with no permissions saved yet keeps the legacy
 * default set, so existing staff accounts keep working unchanged.
 */
export function effectivePermissions(role: Role, permissions?: string[] | null): string[] {
  if (role === "admin") return ADMIN_SECTIONS.map((s) => s.key);
  if (role === "administration") {
    const list = (permissions ?? []).filter(Boolean);
    return list.length > 0 ? list : [...DEFAULT_ADMINISTRATION_PERMISSIONS];
  }
  return [];
}

/** Section key for an admin path (longest matching section path wins). */
export function sectionKeyForPath(pathname: string): string | null {
  const path = pathname.split("?")[0].replace(/\/+$/, "") || "/admin";
  let best: AdminSection | null = null;
  for (const s of ADMIN_SECTIONS) {
    const p = s.path.replace(/\/+$/, "") || "/admin";
    if (path === p || path.startsWith(p + "/")) {
      if (!best || p.length > best.path.length) best = s;
    }
  }
  return best?.key ?? null;
}

export function isAdministrationAllowedPath(pathname: string, permissions?: string[] | null): boolean {
  const path = pathname.split("?")[0].replace(/\/+$/, "") || "/admin";
  if (path === "/admin") return false; // dashboard home is admin-only; staff land on their first section
  const key = sectionKeyForPath(path);
  if (!key) return false;
  const allowed = permissions !== undefined ? effectivePermissions("administration", permissions) : DEFAULT_ADMINISTRATION_PERMISSIONS;
  return allowed.includes(key);
}
