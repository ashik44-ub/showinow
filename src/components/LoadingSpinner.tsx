/**
 * Shared loading spinner (brand orange), used everywhere a page is
 * waiting on data — route navigation (app/loading.tsx) and the
 * client-side fetch states on account / orders / wishlist / admin pages.
 * A spinner, not just text, so the user can see the page is loading.
 */
export default function LoadingSpinner({
  label = "Loading...",
  className = "",
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-3 py-16 text-center ${className}`}
    >
      <span
        className="h-10 w-10 animate-spin rounded-full border-4 border-zinc-200 border-t-orange-600"
        aria-hidden="true"
      />
      <span className="text-sm text-zinc-500">{label}</span>
    </div>
  );
}
