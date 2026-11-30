import LoadingSpinner from "@/components/LoadingSpinner";

/**
 * Global route loading UI (Next.js `loading.tsx` convention): shown
 * instantly while a new route segment streams in — e.g. Home / Shop /
 * product pages, which fetch from the database on the server. Client-side
 * fetch pages (account, orders, wishlist, admin) use the same spinner
 * component in their own loading states.
 */
export default function Loading() {
  return <LoadingSpinner className="min-h-[50vh]" label="Loading..." />;
}
