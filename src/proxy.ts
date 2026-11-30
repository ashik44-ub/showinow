import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

/**
 * Role enforcement at the edge, before any admin page or API runs.
 * The dashboard layout + each API route re-check the section server-side
 * (fresh from the DB), so this is the first of two layers.
 *
 * - No token → /admin/login (pages) or 401 (APIs).
 * - customer → storefront "/" (pages) or 403 (APIs).
 * - administration → through to /admin/* and /api/admin/*; the layout and
 *   the API routes enforce the per-user section list (the edge token
 *   cannot know it — permissions live in the DB and change without a
 *   re-login, so the edge must not hard-code which sections staff may use).
 * - admin → everything.
 *
 * (Proxy is an optimistic check, not the authorization itself — see the
 * Next.js Proxy guide: it must not be the full session/permission check.
 * The layout + routes are the real enforcement.)
 */
export async function proxy(req: NextRequest) {
  const pathname = req.nextUrl.pathname;
  const isApi = pathname.startsWith("/api/admin");
  const token = await getToken({ req, secret: process.env.AUTH_SECRET });
  const role = (token?.role as string) ?? "";

  const denyApi = (status: number) =>
    NextResponse.json({ error: status === 401 ? "Unauthorized." : "Forbidden." }, { status });
  const denyPage = (url: string) => NextResponse.redirect(new URL(url, req.url));

  // The login page itself is always reachable; signed-in staff go to their landing page.
  if (pathname === "/admin/login") {
    if (role === "admin") return denyPage("/admin");
    if (role === "administration") return denyPage("/admin/products");
    return NextResponse.next();
  }

  // Customer account area (/account/*): signed-in only. The account layout
  // re-checks server-side, but this keeps the redirect a clean 307 from
  // the edge — without it, the root loading.tsx wraps nested layouts in
  // Suspense, so a redirect inside that boundary would stream a 200 shell
  // with a spinner first and only redirect client-side.
  if (pathname === "/account" || pathname.startsWith("/account/")) {
    if (!token) return denyPage(`/login?callbackUrl=${encodeURIComponent(pathname)}`);
    return NextResponse.next();
  }

  if (!token) return isApi ? denyApi(401) : denyPage("/admin/login");
  if (role !== "admin" && role !== "administration") {
    return isApi ? denyApi(403) : denyPage("/");
  }

  // Pass the current path to server components so the dashboard layout can
  // re-check the section server-side (defense in depth).
  const headers = new Headers(req.headers);
  headers.set("x-admin-path", pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*", "/account/:path*"],
};
